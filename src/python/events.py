# Executed only inside the isolated interpreter.
import json
import math
import sys
import io

nodes = {}
spaces = {}
pending = []
queued = 0
updates = []
subscriptions = {}
current = None
depth = 0
commands = []
cause = 0
local_cause = 0
trace = []
source_slot = None
recording = False
compiled = {}
held = ()
behavior_defaults = {}
version = 1
templates = {}
serial = 0
top_down = False
controlled = None
terrain = {}
scene = None
starting = False
headings = {"right": (1, 0, "left"), "left": (-1, 0, "right"),
            "up": (0, -1, "down"), "down": (0, 1, "up")}


def emit(*parts):
    if len(commands) >= 1024:
        raise ValueError("Too many actions in one frame")
    # Keep the calling sheet even when this command changes a different object.
    if source_slot and parts[0] not in ("move", "wall"):
        commands.append((cause, parts, source_slot))
    else:
        commands.append((cause, parts))


# Dictionaries preserve level order and give new lookups the same handles
# passed to touch events. Snapshot lists are safe to iterate while destroying.
by_type = {}
by_name = {}

def index_node(node, remove=False):
    if node._type_id is None:
        return
    for table, name in ((by_name, node._instance_name), (by_type, node.name)):
        if remove:
            bucket = table.get(name)
            if bucket:
                bucket.pop(node._id, None)
                if not bucket:
                    del table[name]
        else:
            table.setdefault(name, {})[node._id] = node

# The host stores a compact snapshot for replay. Python keeps the actual
# mutable value so aliases and in-place edits work across event callbacks.
fields = {}
collections = {}
dirty = {}
def validate_value(value, depth=0):
    if depth > 5:
        raise ValueError("Use at most five layers of lists or dictionaries.")
    if type(value) is dict:
        for k in value:
            if type(k) is not str:
                raise ValueError("Use text for dictionary keys, like 'coins'.")
            validate_value(value[k], depth+1)
    elif type(value) is list:
        for v in value:
            validate_value(v, depth+1)
    elif type(value) not in (str, int, float, bool) or (type(value) is float and not math.isfinite(value)):
        raise ValueError("Store numbers, text or True and False. For objects, store their instance names.")

def save_collections():
    for (id, key), pair in dirty.items():
        value, before = pair
        validate_value(value)
        text = json.dumps(value, separators=(",",":"))
        if len(text)>4096:
            raise ValueError(key + " is too big. Keep a list or dictionary under 4096 characters.")
        if text != before:
            emit("collection", id, key, text, "list" if type(value) is list else "dictionary")
            pair[1] = text
    dirty.clear()

def _intersects(a,b,edge=True):
    tolerance = 0.0000001 if edge else -0.0000001
    for q in (a,b):
        for n in range(4):
            x,y = q[n]
            u,v = q[(n+1)%4]
            p = [i*(v-y)-j*(u-x) for i,j in a]
            r = [i*(v-y)-j*(u-x) for i,j in b]
            if max(p)+tolerance < min(r) or max(r)+tolerance < min(p):
                return False
    return True


class Receiver:
    def __init__(self, record):
        self._destroyed = False
        self._id, self.name, self._props, self._source, self._kind = record[:5]
        if len(record)>6:
            self._props.setdefault("start_x", self._props["x"])
            self._props.setdefault("start_text", self._props.get("text", ""))
        self._touches = record[6] if len(record) > 6 else []
        self._parts = list(record[5]) if len(record) > 5 else []
        self._instance_name = record[8] if len(record)>8 else None
        self._frame_count = record[10] if len(record)>10 else 1
        self._sensors = record[9] if len(record)>9 else None
        self._type_id = record[7] if len(record) > 7 else None
        self._fields = fields.get(self._type_id or self._id)
        if self._fields:
            for k, kind in self._fields.items():
                if kind in ("list","dictionary") and k in self._props:
                    text = self._props[k]
                    item = json.loads(text)
                    if type(item) is not (list if kind=="list" else dict):
                        raise ValueError("Check the starting value of " + k)
                    collections.setdefault(self._id,{})[k] = [item,json.dumps(item, separators=(",",":"))]

    def __getattr__(self, key):
        if key == "player" and self is scene:
            return controlled or missing_player
        if self._type_id is not None and key not in self._props:
            if key == "speed_x":
                return self._props["vx"]
            if key == "speed_y":
                return self._props["vy"]
            if key == "left":
                return self.x + self._props.get("_left",-self.width/2)
            if key == "right":
                return self.left + self.width
            if key == "top":
                return self.y + self._props.get("_top",-self.height)
            if key == "bottom":
                return self.top + self.height
        if self._kind == "Level" and key not in self._props:
            if key in ("top", "left"):
                return 0
            if key == "right":
                return self.width
            if key == "bottom":
                return self.height
        if key == "frame_count" and self._type_id is not None:
            return self._frame_count
        if key == "type_name" and self._type_id is not None:
            return self.name
        if key == "instance_name" and key not in self._props:
            return self._instance_name
        if key == "send":
            raise AttributeError('Use broadcast_message("hello") and check message in on_message.')
        if key in ("add_behavior", "remove_behavior", "has_behavior", "run_behavior"):
            raise AttributeError("Add behaviours in Edit Code on the object type.")
        if key in ("show_message", "play_sound"):
            raise AttributeError("Use " + key + "() on its own, without a dot")
        if collections and self._id in collections and key in collections[self._id]:
            pair = collections[self._id][key]
            dirty[(self._id,key)] = pair
            return pair[0]
        if self._fields and self._fields.get(key)=="reference":
            target = nodes.get(self._props.get(key))
            return target if target and not target._destroyed else None
        if key in self._props:
            return self._props[key]
        raise AttributeError(self.name + " has no property " + key)

    def __setattr__(self, key, value):
        if key == "player" and self is scene:
            if value is None or value is missing_player:
                value = None
            elif not isinstance(value, Receiver) or not value._type_id or value._destroyed or nodes.get(value._id) is not value:
                raise ValueError("Choose an object in this level. Try level.player = self in an object's Start event.")
            if value:
                value._props.setdefault("safe_until", 0)
            select_player(value)
            emit("player", self._id, value._id if value else "")
            return
        if key in ("_destroyed", "_id", "name", "_props", "_fields", "_source", "_kind", "_parts", "_touches", "_type_id", "_instance_name", "_sensors", "_frame_count"):
            object.__setattr__(self, key, value)
            return
        if self._type_id is not None and key not in self._props:
            if key == "speed_x":
                key = "vx"
            elif key == "speed_y":
                key = "vy"
            elif key in ("left", "right"):
                value += self.x - (self.left if key == "left" else self.right)
                key = "x"
            elif key in ("top", "bottom"):
                value += self.y - (self.top if key == "top" else self.bottom)
                key = "y"
        if self._type_id and key == "z" and type(value) not in (int,float):
            raise ValueError("Use a number for z, like self.z = 10.")
        if self._type_id and key in ("frame","frame_count","type_name","instance_name"):
            raise AttributeError("Use go_to_frame(number) to change the frame." if key == "frame" else key + " is read only.")
        if self._kind == "Level" and key == "time" and "time" not in self._props:
            raise AttributeError("level.time is read only.")
        if key not in self._props and not (starting and current is self and not key.startswith("_")):
            raise AttributeError("Add " + key + " in Properties first")
        if self._fields and self._fields.get(key)=="reference":
            raise ValueError("Choose the linked object in Properties. Change its own properties in code.")
        previous = collections.get(self._id,{}).get(key) if collections else None
        if previous or type(value) in (list,dict):
            if previous and type(previous[0]) is not type(value):
                raise ValueError("Keep the same kind of collection in " + key)
            if not previous and key in self._props:
                raise ValueError("Add a list or dictionary property first.")
            pair = [value, None]
            collections.setdefault(self._id,{})[key] = pair
            dirty[(self._id,key)] = pair
            self._props[key] = ""
            return
        if type(value) not in (int, float, str, bool):
            raise ValueError("Use a number, text, True or False, a list or a dictionary")
        if key == "scale" and self._type_id and "_quad" in self._props:
            if type(value) not in (float,int) or not 0.1 <= value <= 8:
                raise ValueError("Use a scale from 0.1 to 8.")
            ratio = value/self._props.get("scale",1)
            def resize(q):
                return [(x*ratio,y*ratio) for x,y in q]
            self._props["_quad"] = resize(self._props["_quad"])
            if "_pixels" in self._props:
                self._props["_pixels"] = [resize(q) for q in self._props["_pixels"]]
            for field in ("width","height","_left","_top"):
                self._props[field] *= ratio
        self._props[key] = value
        emit("set", self._id, key, value, starting and current is self)

    def _heading(self):
        if self.direction not in headings:
            raise ValueError('Set direction to "left", "right", "up" or "down".')
        return headings[self.direction]

    def turn_around(self):
        self.direction = self._heading()[2]

    def move_forward(self, speed=None):
        if speed is None:
            speed = self.speed
        if type(speed) not in (int, float) or not 0 <= speed <= 600:
            raise ValueError("Choose a speed from 0 to 600 pixels per second.")
        dx, dy, _ = self._heading()
        self.move(dx * speed / 60, dy * speed / 60, avoid_gaps=self.avoid_gaps and not top_down and dy == 0)

    def _tile(self, x, y):
        return terrain.get(str(int(x // 16)) + "," + str(int(y // 16)), 0)

    def _shapes(self,x,y):
        for q in self._props.get("_pixels", (self._props["_quad"],)):
            yield [(x+i,y+j) for i,j in q]

    def _clear(self, x, y):
        w, h = self.width / 2, self.height
        if self is controlled and obstacles:
            for body in self._shapes(x,y):
                for solid in obstacles:
                    if _intersects(body,solid,False):
                        return False
        if terrain.get("diamonds"):
            left = x+self.left-self.x
            top = y+self.top-self.y
            for row in range(int(top//8)-1, int((top+h)//8)+1):
                v = row*8
                for col in range(int(left//16)-1,int((left+2*w)//16)+2):
                    u = col*16
                    if terrain.get("d"+str(u)+","+str(v)) and any(_intersects(body,[(u,v),(u+16,v+8),(u,v+16),(u-16,v+8)],False) for body in self._shapes(x,y)):
                        return False
        x += self.left - self.x + w
        y += self.bottom - self.y
        if x < w or x + w > scene.width or y < h or y > scene.height:
            return False
        for row in range(int((y-h)//16), int((y-0.001)//16)+1):
            for col in range(int((x-w)//16), int((x+w-0.001)//16)+1):
                if terrain.get(str(col)+","+str(row)) == 2:
                    return False
        return True

    def _travel(self, x, y):
        if type(x) not in (int, float) or type(y) not in (int, float):
            raise ValueError("Use two distances in pixels, like self.move_by(2, 0).")
        if max(abs(x),abs(y)) > 4096:
            raise ValueError("Use move_to for distances over 4096 pixels.")
        steps = int(max(abs(x), abs(y)) / 8) + 1
        for i in range(1, steps + 1):
            px, py = self.x + x * i / steps, self.y + y * i / steps
            if y > 0 and int((py-0.001) // 16) > int((py - y / steps-0.001) // 16):
                edge = self.width / 2 - 0.01
                center = px + self.left - self.x + self.width / 2
                if self._tile(center - edge, py) or self._tile(center + edge, py):
                    return (i-1) / steps
            if not self._clear(px, py):
                return (i-1) / steps
        return 1

    def can_move_by(self, x, y):
        return self._travel(x, y) == 1

    def is_at_wall(self, step=1):
        return not self.can_move_by(step, 0)

    def is_at_edge(self, step=1):
        toe = self.width / 2 - 0.01
        x = self.x + step
        return not top_down and bool(self._tile(self.x,self.y)) and not (self._tile(x,self.y) and self._tile(x + (toe if step >= 0 else -toe), self.y))

    def move_by(self, x, y=None):
        if y is None:
            return self.move_forward(x)
        amount = self._travel(x, y)
        if amount < 1 and x and self.is_at_wall(x):
            emit("wall", self._id, "left" if x < 0 else "right")
        if x and amount:
            self.x += x * amount
        if y and amount:
            self.y += y * amount

    def move_to(self, x, y):
        self.x, self.y = x, y

    def distance_to(self, x, y):
        return ((self.x-x)**2 + (self.y-y)**2)**0.5

    def start_timer(self, name, seconds):
        if not isinstance(name,str) or not name or type(seconds) not in (int,float) or not 0.01 <= seconds <= 86400:
            raise ValueError('Use a timer name and seconds, like self.start_timer("reload", 2).')
        emit("start_timer",self._id,name,seconds)

    def stop_timer(self, name):
        emit("stop_timer",self._id,name)

    def pause_animation(self):
        emit("pause_animation", self._id)

    def go_to_frame(self, num):
        if type(num) is not int or not 1 <= num <= self._frame_count:
            if self._frame_count == 1:
                raise ValueError(self.name + " has only frame 1. Use Duplicate in Edit Pixels to add another frame.")
            raise ValueError("Choose a frame from 1 to " + str(self._frame_count) + " for " + self.name + ".")
        self._props["frame"] = num
        emit("go_to_frame", self._id, num)

    def play_animation(self):
        emit("play_animation", self._id)

    def flash(self, seconds=1):
        if type(seconds) not in (int,float) or not 0 <= seconds <= 60:
            raise ValueError("Use 0 to 60 seconds, like self.flash(1).")
        emit("flash", self._id, seconds)

    def is_falling(self):
        return self.speed_y > 0

    def is_on_ground(self):
        if self._sensors is None:
            raise ValueError("Check the ground in the new object's on_start or on_update.")
        return bool(self._sensors & 16)

    def can_move_forward(self):
        if self._sensors is None:
            raise ValueError("Check the path in the new object's on_start or on_update.")
        self._heading()
        return bool(self._sensors & {"right": 1, "left": 2, "up": 4, "down": 8}[self.direction])

    def angle_to(self, x, y):
        if x == self.x and y == self.y:
            return 0
        return math.degrees(math.atan2(x-self.x, self.y-y)) % 360

    def set_speed(self, angle, speed):
        if type(angle) not in (int,float) or type(speed) not in (int,float) or speed < 0:
            raise ValueError("Give an angle in degrees and a positive speed.")
        radians = math.radians(angle)
        self.speed_x = round(speed * math.sin(radians), 5)
        self.speed_y = round(-speed * math.cos(radians), 5)

    def stop(self):
        self.speed_x = 0
        self.speed_y = 0

    def is_touching_point(self, x, y):
        return any(self._point_in(q,x,y) for q in self._shapes(self.x,self.y))

    def _point_in(self,q,x,y):
        sides = []
        for n in range(4):
            u,v = q[n]
            i,j = q[(n+1)%4]
            sides.append((x-u)*(j-v)-(y-v)*(i-u))
        return min(sides) >= -0.0000001 or max(sides) <= 0.0000001

    def is_touching(self, obj):
        if obj is None or obj is missing_player or obj is self:
            return False
        if not isinstance(obj, Receiver) or obj._type_id is None:
            raise ValueError("Use an object like self.is_touching(player).")
        if self._id not in nodes or obj._id not in nodes:
            return False
        for a in self._shapes(self.x,self.y):
            for b in obj._shapes(obj.x,obj.y):
                if _intersects(a,b,self is controlled or obj is controlled):
                    return True
        return False

    def move_towards(self, x, y=None, speed=None):
        if isinstance(x, Receiver) and x._type_id is not None:
            if y is not None:
                speed = y
            x, y = x.x, x.y
        if type(x) not in (int, float) or type(y) not in (int, float):
            raise ValueError("Use two coordinates, like self.move_towards(120, 80).")
        if speed is not None and type(speed) not in (int, float):
            raise ValueError("Choose a number for speed, like 60.")
        if speed is None:
            speed = self._props.get("speed", 60)
        dx, dy = x - self.x, y - self.y
        distance = (dx * dx + dy * dy) ** 0.5
        if distance > 0:
            step = min(1, max(0, speed) / 60 / distance)
            self.move_to(self.x + dx * step, self.y + dy * step)

    def move(self, dx, dy, gravity=False, avoid_gaps=False):
        if type(dx) not in (int, float) or type(dy) not in (int, float):
            raise ValueError("Use two distances, like self.move(2, 0).")
        emit("move", self._id, dx, dy, [gravity, avoid_gaps])

    def touching(self, name):
        return name in self._touches

    def slide_around_obstacles(self):
        emit("slide_around_obstacles", self._id)

    def pause_patrol(self):
        if "Patrol" not in self._parts:
            raise ValueError("Add Patrol before calling pause_patrol()")
        emit("pause_patrol", self._id, True)

    def resume_patrol(self):
        if "Patrol" not in self._parts:
            raise ValueError("Add Patrol before calling resume_patrol()")
        emit("pause_patrol", self._id, False)

    def fly(self, vx, vy, seconds=3):
        emit("fly", self._id, vx, vy, seconds)

    def set_velocity(self, vx, vy):
        if "Drift" not in self._parts:
            raise ValueError("Add Drift in Behaviours before using set_velocity()")
        if type(vx) not in (int, float) or type(vy) not in (int, float):
            raise ValueError("Use two numbers, like self.set_velocity(60, 0)")
        self._props["vx"], self._props["vy"] = vx, vy
        emit("set_velocity", self._id, vx, vy)

    def every(self, seconds, message):
        schedule(self, seconds, message, "every")

    def cancel_timer(self, event):
        if not isinstance(event, str):
            raise ValueError('Use the timer name, like self.cancel_timer("drop")')
        emit("cancel_timer", self._id, event)

    def after(self, seconds, message):
        schedule(self, seconds, message, "after")

    def finish(self):
        emit("finish", self._id)

    def broadcast(self, message, *values):
        listeners = subscriptions.get("message", ())
        if listeners:
            enqueue(listeners, message, values)

    def destroy(self):
        self._destroyed = True
        index_node(self, True)
        emit("destroy", self._id)

    def jump(self, power=None):
        if self._kind != "Player":
            raise ValueError("Add the Player behavior to jump")
        emit("jump", self._id, power or self._props.get("jump_strength", 330))

    def load_level(self, name):
        if dirty:
            save_collections()
        emit("load", self._id, name)

    def restart(self):
        if dirty:
            save_collections()
        emit("restart", self._id)

    def next_level(self):
        self.load_level("Next")

    def get_object(self, name):
        if self is not scene or not isinstance(name, str):
            raise ValueError('Use level.get_object("Front Door") with an instance name.')
        found = by_name.get(name, {})
        if len(found) > 1:
            raise ValueError('More than one object is called "' + name + '". Give each a different instance name.')
        return next(iter(found.values()), None)

    def get_objects(self, type_name=None):
        if self is not scene or (type_name is not None and not isinstance(type_name, str)):
            raise ValueError('Use level.get_objects("Slime") with an object type name.')
        if type_name is None:
            return [o for o in nodes.values() if o._type_id is not None and not o._destroyed]
        return list(by_type.get(type_name, {}).values())

    def draw_tile(self, name, x, y, *, snap_to_pixel=False):
        if self is not scene or not isinstance(name, str):
            raise ValueError('Choose a tile from Map, like level.draw_tile("Grass", 32, 48).')
        if type(x) not in (int, float) or type(y) not in (int, float):
            raise ValueError("Use numbers for x and y.")
        if type(snap_to_pixel) is not bool:
            raise ValueError("Use True or False for snap_to_pixel.")
        emit("draw_tile", self._id, name, x, y, snap_to_pixel)

    def create(self, name, x, y):
        global serial
        if self._kind != "Level":
            raise ValueError('Use level.create("Star", 120, 80)')
        if not isinstance(name, str) or name not in templates:
            raise ValueError("Choose an object type from the list, like Star.")
        if type(x) not in (int, float) or type(y) not in (int, float):
            raise ValueError("Use numbers for x and y.")
        serial += 1
        key = "@created" + str(serial)
        template = templates[name]
        template[4] += 1
        props = dict(template[1])
        props["x"], props["y"] = x, y
        props.setdefault("rotation", 0)
        props.setdefault("frame", 1)
        node = type(self)((key, name, props, None, template[2], template[3], [],
                          template[0], name + " " + str(template[4]), None, template[5]))
        nodes[key] = node
        index_node(node)
        emit("create", self._id, name, x, y, key)
        return node

    def flip(self):
        self.flipped = not self.flipped

    def rotate_to(self, direction):
        angles = {"up": 0, "right": 90, "down": 180, "left": 270}
        if type(direction) in (int, float):
            self.rotation = direction % 360
        elif direction in angles:
            self.rotation = angles[direction]
        else:
            raise ValueError('Use "left", "right", "up", "down" or an angle in degrees.')

    def rotate(self, degrees):
        self.rotate_by(degrees)

    def rotate_by(self, degrees):
        if type(degrees) not in (int, float) or self._type_id is None:
            raise ValueError("Rotate an object by a number of degrees, like star.rotate_by(90).")
        self.rotation = (self.rotation + degrees) % 360

    def spawn(self, name, x, y):
        emit("spawn", self._id, name, x, y)


def schedule(obj, seconds, message, operation):
    if type(seconds) not in (int, float) or seconds <= 0:
        raise ValueError("Use a positive number of seconds, like 0.5")
    if not isinstance(message, str) or not message:
        raise ValueError('Give the timer a message, like self.every(2, "drop")')
    scope = spaces.get(obj._id, {})
    if "on_message" not in scope and (version >= 5 or "on_" + message not in scope):
        raise ValueError("Add def on_message(self, message, value): to " + obj.name + ' to receive "' + message + '"')
    emit(operation, obj._id, seconds, message)


def play_sound(sound):
    emit("sound", current._id, sound)


def show_message(text):
    if not isinstance(text, str):
        raise ValueError('Use text, like show_message("Ready!")')
    emit("show_message", current._id, text[:120])


# A missing player is never a collision target. A pursuer aims at its own
# position, so it waits in place until an object claims the role.
class MissingPlayer:
    def __bool__(self):
        return False

    def __getattr__(self, key):
        if key in ("x", "y", "top", "bottom", "left", "right"):
            return getattr(current, key, 0) if current and current._type_id else 0
        if key in ("name", "type_name", "instance_name"):
            return "No player"
        if key in ("speed_x", "speed_y", "immunity", "width", "height"):
            return 0
        if key.startswith("is_") or (not key.startswith("_") and hasattr(Receiver, key)):
            return self._ignore
        raise AttributeError("Add a Player behaviour before using player." + key)

    def _ignore(self, *args):
        return False

    def __setattr__(self, key, value):
        pass

missing_player = MissingPlayer()

def select_player(value):
    global controlled
    controlled = value
    for scope in spaces.values():
        scope["player"] = value or missing_player
        if "_local" in scope:
            scope["_local"]["player"] = scope["player"]


class VersionFive(Receiver):
    def send(self, message, *values):
        if "on_message" in spaces.get(self._id, {}):
            enqueue((self,), message, values)


class LegacyEvents(Receiver):
    def show_message(self, text):
        if not isinstance(text, str):
            raise ValueError('Use text, like game.show_message("Ready!")')
        emit("show_message", self._id, text[:120])

    def send(self, event, *values):
        scope = spaces.get(self._id, {})
        if "on_message" in scope or "on_" + event in scope:
            enqueue((self,), event, values)

    def broadcast(self, event, *values):
        listeners = subscriptions.get("message", ())
        named = subscriptions.get(event, ())
        # An object that implements both styles receives a message once.
        receivers = tuple(listeners) + tuple(obj for obj in named
                                             if "on_message" not in spaces.get(obj._id, {}))
        if receivers:
            enqueue(receivers, event, values)

    def play_sound(self, sound):
        emit("sound", self._id, sound)


# Existing saves can still run the original call without rewriting their Python.
class LegacyBehaviorReceiver(LegacyEvents):
    def has_behavior(self, name):
        return name in self._parts

    def add_behavior(self, name, **settings):
        if name not in self._parts:
            self._parts.append(name)
        for key, value in behavior_defaults.get(name, {}).items():
            if key not in self._props and not (name == "Collect" and "healing" in self._props):
                self._props[key] = value
        self._props.update(settings)
        emit("part", self._id, name, True, settings)

    def remove_behavior(self, name):
        if name in self._parts:
            self._parts.remove(name)
        emit("part", self._id, name, False, {})

    def run_behavior(self, *names):
        emit("react", self._id, names)


class LegacyReceiver(LegacyBehaviorReceiver):
    def finish(self, message=None):
        if message:
            self.show_message(message)
        super().finish()


def per_tick(amount):
    if type(amount) not in (int, float):
        raise ValueError("Use a number per second, like per_tick(60).")
    return amount / 60


def step_towards(start, target, speed):
    if type(start) not in (int, float) or type(target) not in (int, float):
        raise ValueError("Use two positions and a speed, like step_towards(10, 50, 60).")
    step = max(0, per_tick(speed))
    return max(-step, min(step, target - start))


def is_pressed(key):
    return key in held or (key in ("up", "a") and "jump" in held) or (key == "action" and "a" in held) or (key == "extra" and "b" in held)


def log(*values):
    emit("log", current._id, " ".join(str(v) for v in values)[:150])


def enqueue(receivers, event, values):
    global queued
    if not isinstance(event, str) or not event:
        raise ValueError('Give your message a name, like broadcast_message("ready")')
    queued += len(receivers)
    if queued > 512:
        raise ValueError("Too many messages at once")
    # An independent update starts at zero. Count replies in one chain.
    if depth >= 120:
        raise ValueError('A message keeps triggering itself. Check on_message for "' + event + '"')
    for value in values:
        if type(value) not in (int, float, str, bool):
            raise ValueError("Send a number, text, True or False")
    sender = current._id if current else "Script"
    pending.append((receivers, event, values, sender, depth + 1))


def describe(entry):
    receiver, event, args, sender, message, origin, local, slot = entry
    other = args[0]._id if args and isinstance(args[0], Receiver) else None
    values = "" if other else ", ".join(str(v)[:30] for v in args)
    return [receiver, event, other, values, sender, message, origin, local, slot]


# Decorators capture each handler before Python rebinds the next function
# of the same name. Timer slots are separate from user message names.
def touch(target):
    space = spaces[current._id]
    def register(fn):
        space.setdefault("_contacts", []).append((target, fn))
        return fn
    return register

def timer(seconds):
    if type(seconds) not in (int, float) or not 0.01 <= seconds <= 86400:
        raise ValueError("Set a timer between 0.01 and 86400 seconds.")
    node = current
    def register(fn):
        callbacks = spaces[node._id].setdefault("_timers", [])
        emit("sheet_timer", node._id, seconds, len(callbacks) + spaces[node._id].get("_offset",0))
        callbacks.append(fn)
        return fn
    return register

class Controls:
    def is_key_down(self, key):
        return is_pressed(key)

controls = Controls()

def handle(obj, event, args, sender=None, hops=0, origin=None):
    space = spaces.get(obj._id)
    if not space:
        return
    deliver(space, obj, event, args, sender, hops, origin)
    if "_local" in space and not obj._destroyed:
        deliver(space["_local"], obj, event, args, sender, hops, origin)

def deliver(space, obj, event, args, sender, hops, origin):
    local = space.get("_instance", False)
    if sender is None and event == "@sheet_timer":
        index = args[0]
        offset = space.get("_offset", 0)
        if index < offset or index >= offset + len(space.get("_timers", ())):
            return
        fn = space["_timers"][index-offset]
        invoke(obj, "@sheet_timer", (), sender, hops, origin, False, fn, True, local, index-offset)
        return
    if sender is None and event == "collision" and "on_touch" in space:
        other = args[0]
        for slot, (target, fn) in enumerate(space.get("_contacts", (("*", space["on_touch"]),))):
            if obj._destroyed:
                break
            if target == "*" or target == other._type_id or (target=="@player" and other is controlled):
                invoke(obj, "touch", args, sender, hops, origin, False, fn, True, local, slot)
    timer = sender is None and event == "@timer"
    if timer:
        event, args = args[0], ()
    # Player messages are data, never names of functions to invoke.
    message = timer or sender is not None
    if message and version < 5:
        message = "on_message" in space and (not timer or "on_" + event not in space)
    handler = space.get("on_message" if message else "on_" + event)
    if handler:
        explicit = version >= 5 or ("on_message" if message else "on_" + event) in space.get("_explicit", ())
        # A plain index avoids allocating a tuple per listener on every frame.
        slot = 0
        for callback in space.get("__events",{}).get("on_message" if message else "on_"+event,(handler,)):
            invoke(obj, event, args, sender, hops, origin, message, callback, explicit, local, slot)
            slot += 1


def invoke(obj, event, args, sender, hops, origin, message, handler, explicit, local, slot):
    global source_slot, current, depth, cause, local_cause, starting
    # Host events have positive identifiers. Messages and updates begin
    # independent chains on the Python side, even on a shared tick.
    if origin is None:
        local_cause -= 1
        origin = local_cause
    cause = origin
    current, depth = obj, hops
    starting = event == "start" and not message
    if message or sender is not None or event not in ("update", "key_pressed"):
        trace.append((obj._id, event, args, sender, message, cause, local, slot))
    if recording:
        source_slot = (obj._id, "message" if message else event, local, slot)
    if message:
        value = args if len(args) > 1 else (args[0] if args else None)
        args = (event, value)
    if explicit:
        handler(obj, *args)
    else:
        handler(*args)
    if dirty:
        save_collections()
    starting = False
    source_slot = None
    current, depth, cause = None, 0, 0


def advance(raw):
    global top_down, controlled, terrain, scene, recording
    global obstacles
    global pending, queued, commands, trace, spaces, nodes, updates, compiled, version, templates, serial
    global subscriptions, current, depth, held, behavior_defaults, local_cause, cause
    commands, trace = [], []
    packet = json.loads(raw)
    if "checkSyntax" in packet:
        # Editor checks run in their own sandbox. Never execute the compiled script.
        compile(packet["checkSyntax"], "editor", "exec")
        return json.dumps(None)
    held = packet.get("held", ())
    if "terrain" in packet:
        terrain = packet["terrain"]
    if packet.get("init"):
        recording = packet.get("replay", False)
        terrain = packet.get("terrain", {})
        templates, serial = packet.get("templates", {}), 0
        behavior_defaults = packet.get("behaviorDefaults", {})
        fields.clear()
        fields.update(packet.get("fields",{}))
        collections.clear()
        dirty.clear()
        by_type.clear()
        by_name.clear()
        pending, spaces, nodes, updates, compiled = [], {}, {}, [], {}
        local_cause = 0
        subscriptions, current, depth = {}, None, 0
    for key in packet.get("gone", ()):
        collections.pop(key,None)
        removed = nodes.pop(key, None)
        if removed:
            index_node(removed, True)
        if removed in updates:
            updates.remove(removed)
        for name in spaces.pop(key, {}):
            if name.startswith("on_"):
                listeners = subscriptions.get(name[3:])
                if listeners and removed in listeners:
                    listeners.remove(removed)
    obstacles = packet.get("obstacles")
    version = packet.get("scriptVersion", 1)
    if version >= 6:
        receiver_type = Receiver
    elif version == 5:
        receiver_type = VersionFive
    elif version >= 3:
        receiver_type = LegacyEvents
    elif version == 2:
        receiver_type = LegacyBehaviorReceiver
    else:
        receiver_type = LegacyReceiver
    created = []
    local_sources = {}
    for record in packet["records"]:
        key = record[0]
        if key in nodes:
            # Keep the handle returned by create(). Install its script only after
            # the host has applied all changes from the creating callback.
            if nodes[key]._source is None:
                nodes[key]._source = record[3]
                nodes[key]._instance_name = record[8]
                if record[3]:
                    created.append(nodes[key])
            nodes[key]._props.update(record[2])
            if len(record) > 5:
                nodes[key]._parts = list(record[5])
                nodes[key]._touches = record[6]
                nodes[key]._sensors = record[9] if len(record)>9 else None
        else:
            nodes[key] = receiver_type(record)
            if packet.get("index"):
                index_node(nodes[key])
            if len(record)>11 and record[11]:
                local_sources[key] = record[11]
            if record[3] or key in local_sources:
                created.append(nodes[key])
    game = nodes[packet["game"]]
    level = nodes[packet["level"]]
    scene = level
    top_down = level._props.get("top_down", False)
    previous_player = controlled
    player = nodes.get(packet["player"])
    controlled = player
    if player is None and version >= 6:
        player = missing_player
    if controlled is not previous_player:
        for scope in spaces.values():
            scope["player"] = player
            if "_local" in scope:
                scope["_local"]["player"] = player
    for node in created:
        key = node._id
        scope = {"__events": {}, "self": node, "game": game, "level": level, "player": player,
                 "play_sound": play_sound, "show_message": show_message,
                 "per_tick": per_tick, "step_towards": step_towards,
                 "is_pressed": is_pressed, "log": log, "controls": controls,
                 "touch": touch, "timer": timer, "broadcast_message": level.broadcast}
        if version < 5:
            # A new event can be added to an older, unmodified project.
            explicit = []
            for line in node._source.split("\n"):
                if line.startswith("def on_") and "(" in line:
                    name, params = line[4:].split("(", 1)
                    if params.split(",")[0].split(")")[0].strip() == "self":
                        explicit.append(name.strip())
            scope["_explicit"] = explicit
        # Each sheet has its own globals and decorators but shares one receiver.
        local = dict(scope) if key in local_sources else None
        spaces[key] = scope
        source_key = (node.name, node._source)
        if source_key not in compiled:
            compiled[source_key] = compile(node._source, node.name, "exec")
        local_cause -= 1
        current, cause = node, local_cause
        exec(compiled[source_key], scope)
        if version >= 5 and "def on_timer(self):" in node._source and "on_timer" in scope and "_timers" not in scope:
            timer(1)(scope["on_timer"])
        if local is not None:
            local["__events"] = {}
            local["_instance"] = True
            local["_offset"] = len(scope.get("_timers", ()))
            spaces[key] = local
            exec(compile(local_sources[key], "instance-" + key, "exec"), local)
            spaces[key] = scope
            scope["_local"] = local
        current, cause = None, 0
        if "on_update" in scope or (local and "on_update" in local):
            updates.append(node)
        if version >= 6 or node._kind not in ("Game", "Level"):
            for name in (set(scope) | set(local) if local else scope):
                if name == "on_message" or (version < 5 and name.startswith("on_")):
                    subscriptions.setdefault(name[3:], []).append(node)
    inbox, pending, queued = pending, [], 0
    for receivers, event, values, sender, hops in inbox:
        for obj in receivers:
            if obj._id in nodes:
                handle(obj, event, values, sender, hops)
    for event in packet["events"]:
        key, name, other = event[:3]
        if key in nodes:
            handle(nodes[key], name, (nodes[other],) if other in nodes else tuple(event[4:]), origin=event[3])
    if packet.get("tick"):
        for obj in updates:
            if not obj._destroyed:
                handle(obj, "update", ())
    return json.dumps([commands, [describe(t) for t in trace[-200:]], queued, len(updates)])


def run_frame(raw):
    try:
        return advance(raw)
    except Exception as error:
        output = io.StringIO()
        sys.print_exception(error, output)
        return json.dumps(output.getvalue()[-900:])
