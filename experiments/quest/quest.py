# Separate MicroPython simulation for the event sheet lab, one tick per call.
import json, sys, io

class Game:
    def next_level(self):
        self.next = True
    def restart_level(self):
        self.restart = True

class Level:
    def create_object(self, kind, x, y):
        if kind not in ("Cat","Guard","Key","Door","Sword","Keypad"):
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
        setattr(self, obj.name.lower(), obj)
        objects.append(obj)
        return obj

class Object:
    def follow(self, other, x=0, y=0):
        self.parent, self.dx, self.dy = other, x, y
    def stop_following(self):
        self.parent = None
        self.x, self.y = (self.x + 30 if self.x < 120 else self.x - 30), 176
    def jump(self, power):
        self.v = -power
    def is_on_platform(self):
        return self.y == 176
    def destroy(self):
        self.alive = False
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

def dispatch(kind, a, b=None):
    global current
    for idx,r,fn in handlers:
        if kind != r["when"]:
            continue
        if kind == "key" and (b != r["key"] or r["target"] not in (a.name,a.kind)):
            continue
        if kind == "touch" and (r["target"] != a.kind or r["other"] != b.kind):
            continue
        current = idx
        log.insert(0, str(idx)+" · "+a.name.replace("_"," ") + (" + "+b.name.replace("_"," ") if kind=="touch" else " · "+b if kind=="key" else ""))
        del log[5:]
        if kind in ("touch","enter"):
            fn(a,b)
        else:
            fn(a)

def setup(data):
    global game,level,objects,handlers,current,contacts,log
    game, level = Game(),Level()
    level.count={}
    game.note,game.delay = "",0
    game.next,game.restart = False,False
    objects,handlers,contacts,log = [],[],set(),[]
    night = data["place"] == 1
    level.name,level.pin = ("Moon Gate" if night else "Orchard"),"314"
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
        exec(r["code"],scope)
        fn = scope.get(r["fn"])
        if not callable(fn):
            raise ValueError("Use def "+r["fn"]+" for this trigger")
        handlers.append((current,r,fn))
    if handlers:
        dispatch("start",level)

def advance(data):
    global contacts
    if "rules" in data:
        setup(data)
    if not game.next:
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
            if o.name == "Cat_1":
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
        note=game.note if game.delay>0 else "", log=log, hp=level.cat_1.health,
        restart=game.restart, done=game.next and not any(0<o.entering<46 for o in objects))

current=0
def run_frame(raw):
    try:
        return json.dumps(advance(json.loads(raw)))
    except Exception as error:
        out=io.StringIO()
        sys.print_exception(error,out)
        return json.dumps({"error":"Event "+str(current)+" · "+out.getvalue()[-420:]})
