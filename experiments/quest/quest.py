# Separate MicroPython simulation for the event sheet lab, one tick per call.
import json, sys, io

class Controls:
    def is_key_down(self, key):
        return key.lower() in self.down

def bind_player(obj):
    global player
    player = obj
    for scope in scopes:
        scope["player"] = obj

class Game:
    def finish(self):
        self.next = True
        self.finished = True
    def next_level(self):
        self.next = True
    def restart_level(self):
        self.restart = True

class Level:
    def create_object(self, kind, x, y):
        if kind not in ("Cat","Bunny","Guard","Key","Door","Sword","Keypad"):
            raise ValueError("Unknown object " + kind)
        if len(objects) >= 48:
            raise ValueError("Too many objects for this demo")
        i = self.count.get(kind,0)+1
        self.count[kind]=i
        obj = Object()
        obj.kind, obj.name = kind, kind + "_" + str(i)
        obj.x, obj.y = x, y
        obj.health, obj.speed, obj.v = 3, 1, 0
        obj.carrying = obj.parent = None
        obj.swing_time = obj.opening = obj.entering = 0
        obj.alive, obj.locked = True, False
        if roles and kind in roles["types"]:
            if player is not None:
                raise ValueError("Only one Player per level. "+player.name+" already has Player behaviour.")
            bind_player(obj)
        setattr(self, obj.name.lower(), obj)
        objects.append(obj)
        if roles:
            pending.append(obj)
        return obj

class Object:
    def follow(self, other, x=0, y=0):
        self.parent, self.dx, self.dy = other, x, y
    def stop_following(self):
        self.parent = None
        self.x, self.y = (self.x + 30 if self.x < 120 else self.x - 30), 176
    def move_left(self):
        self.x = max(12,self.x-3)
    def move_right(self):
        self.x = min(372,self.x+3)
    def jump(self, power=9):
        self.v = -power
    def is_on_platform(self):
        return self.y == 176
    def destroy(self):
        self.alive = False
        if self is player:
            bind_player(None)
    def swing(self):
        self.swing_time = 15
    def bounce_back(self):
        self.x = max(12, self.x-35)
        self.jump(6)
    def open(self):
        self.opening = 1
    def enter(self, door):
        self.entering = 1
        self.dest = door

def show_message(text):
    game.note = str(text)
    game.delay = 75

def record(text):
    log.insert(0,str(text)[:140])
    del log[5:]

def matches(target, obj):
    return obj is player if target == "Player" else target == obj.kind

def send_input(kind, key):
    # Each object receives a single key value. Newly created objects wait for the next input.
    receivers = objects[:]
    for idx,rule,fn in handlers:
        if rule["when"] != kind:
            continue
        if rule["target"] == "Controls":
            invoke_input(idx,fn,kind,key,None)
        else:
            for obj in receivers:
                if obj.alive and matches(rule["target"],obj):
                    invoke_input(idx,fn,kind,key,obj)

def invoke_input(idx,fn,kind,key,obj):
    global current
    current = idx
    if kind != "inputHold":
        label = obj.name.replace("_"," ") if obj else "Controls"
        record(str(idx)+" · "+label+" · "+key+(" released" if kind=="inputRelease" else ""))
    if obj:
        fn(obj,key.lower())
    else:
        fn(key.lower())

def dispatch(kind, a=None, b=None):
    global current
    for idx,r,fn in handlers:
        if kind != r["when"]:
            continue
        if kind in ("key","pressed","held","released") and b != r["key"]:
            continue
        if kind in ("key","touch","created","tapped") and not matches(r["target"],a):
            continue
        if kind == "touch" and not matches(r["other"],b):
            continue
        if kind == "interval" and frame % max(1,round(r["seconds"]*30)):
            continue
        current = idx
        if kind not in ("update","held"):
            label = a.name.replace("_"," ") if a else r["target"]
            if kind == "touch":
                label += " + "+b.name.replace("_"," ")
            elif kind in ("key","pressed","released"):
                label += " · "+b
                if roles and player:
                    label += " → "+player.name.replace("_"," ")
            else:
                label += " · "+kind
            record(str(idx)+" · "+label)
        if kind in ("touch","enter"):
            fn(a,b)
        elif a is None:
            fn()
        else:
            fn(a)

def setup(data):
    global game,level,objects,handlers,current,contacts,log
    global roles,player,controls,frame,scopes,pending
    roles,player,scopes,pending = data.get("roles"),None,[],[]
    frame = 0
    controls = Controls()
    controls.down = []
    game, level = Game(),Level()
    game.finished = False
    if roles:
        game.score = 0
        for key,value in (data.get("state") or {}).items():
            setattr(game,key,value)
    level.count={}
    game.note,game.delay = "",0
    game.next,game.restart = False,False
    objects,handlers,contacts,log = [],[],set(),[]
    night = data["place"] == 1
    level.name,level.pin = ("Moon Gate" if night else "Orchard"),"314"
    if roles:
        for i,kind in enumerate(roles["actors"]):
            level.create_object(kind,28+i*29,176)
    else:
        level.create_object("Cat",28,176)
        if data["two"]:
            level.create_object("Cat",58,176)
    level.create_object("Key",90,176)
    level.create_object("Guard",185,176)
    level.create_object("Door",348,176).locked = night
    if night:
        level.create_object("Keypad",274,176)
    for i,r in enumerate(data["rules"]):
        current = i+1
        scope = dict(game=game, level=level, show_message=show_message)
        if roles:
            scope.update(dict(controls=controls, player=player, log=record))
            scopes.append(scope)
        exec(r["code"],scope)
        fn = scope.get(r["fn"])
        if not callable(fn):
            raise ValueError("Use def "+r["fn"]+" for this trigger")
        handlers.append((current,r,fn))
    if handlers:
        if roles and data.get("state") is None:
            dispatch("game")
        dispatch("start",level)

def run_inputs(data):
    global frame,pending
    frame += 1
    controls.down = [k.lower() for k in data["down"]]
    created,pending = pending,[]
    for obj in created:
        if obj.alive:
            dispatch("created",obj)
    for key in data["keys"]:
        if key.lower() not in controls.down:
            controls.down.append(key.lower())
        dispatch("pressed",None,key)
        send_input("inputPress",key)
    for key in data["down"]:
        dispatch("held",None,key)
        send_input("inputHold",key)
    # A tap can start and end between ticks. Give it one update before release.
    dispatch("update")
    controls.down = [k.lower() for k in data["down"]]
    for key in data["released"]:
        dispatch("released",None,key)
        send_input("inputRelease",key)
    for x,y in data["taps"]:
        for obj in reversed(objects):
            if obj.alive and abs(obj.x-x)<=16 and obj.y-36<=y<=obj.y+3:
                dispatch("tapped",obj)
                break
    dispatch("interval")

def saved_state():
    # Only simple game properties cross the worker boundary between levels.
    internal = ("delay","note","next","restart","finished")
    return {k:getattr(game,k) for k in dir(game) if not k.startswith("_") and k not in internal
            and isinstance(getattr(game,k),(str,int,float,bool))}

def advance(data):
    global contacts
    if "rules" in data:
        setup(data)
    if not game.next:
        if roles:
            run_inputs(data)
        else:
            for key in data["keys"]:
                for o in objects[:]:
                    if o.alive:
                        dispatch("key",o,key)
        if data["pin"] and hasattr(level,"keypad_1"):
            dispatch("enter",level.keypad_1,data["pin"])
    for o in objects:
        if not o.alive:
            continue
        if o.opening:
            o.opening = min(20,o.opening+1)
        if o.entering:
            o.entering += 1
            if o.entering > 20:
                o.x += (o.dest.x-o.x)*0.18
        elif o.parent:
            o.x, o.y = o.parent.x+o.dx, o.parent.y+o.dy
        elif not game.next:
            if o.kind == "Guard":
                o.x += o.speed
                if o.x >= 216 or o.x <= 158:
                    o.speed = -o.speed
            if not roles and o.name == "Cat_1":
                o.x = max(12,min(372,o.x+data["move"]*3))
            if o.y < 176 or o.v:
                o.y = min(176,o.y+o.v)
                o.v = 0 if o.y==176 else o.v+0.65
        if o.swing_time:
            o.swing_time -= 1
            if o.swing_time == 0:
                o.destroy()
    touching=set()
    if not game.next:
        for a in objects[:]:
            for b in objects[:]:
                if a is b or not a.alive or not b.alive or (a.parent and a.kind!="Sword") or (b.parent and b.kind!="Sword"):
                    continue
                if abs(a.x-b.x)<19 and abs(a.y-b.y)<22:
                    pair=(a.name,b.name)
                    touching.add(pair)
                    if pair not in contacts:
                        dispatch("touch",a,b)
    contacts = touching
    for obj in objects[:]:
        if obj.kind=="Sword" and not obj.alive:
            objects.remove(obj)
            delattr(level,obj.name.lower())
    game.delay -= 1
    return dict(items=[[o.kind,o.x,o.y,o.swing_time,o.opening,o.entering,o.name] for o in objects if o.alive],
        note=game.note if game.delay>0 else "", log=log, hp=player.health if player else (0 if roles else level.cat_1.health),
        playerName=player.name.replace("_"," ") if player else "",
        state=saved_state() if roles and game.next else None, finished=game.finished,
        restart=game.restart, done=game.next and not any(0<o.entering<46 for o in objects))

current=0
def run_frame(raw):
    try:
        return json.dumps(advance(json.loads(raw)))
    except Exception as error:
        out=io.StringIO()
        sys.print_exception(error,out)
        if roles and player is None and isinstance(error,AttributeError) and "NoneType" in str(error):
            return json.dumps({"error":"Event "+str(current)+" · No player here. Turn on Player for one placed type or check if player before using it."})
        return json.dumps({"error":"Event "+str(current)+" · "+out.getvalue()[-420:]})
