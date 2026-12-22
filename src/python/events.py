# Executed only inside the isolated interpreter.
import json
import sys
import io

nodes = {}
spaces = {}
pending = []
updates = []
commands = []
trace = []
compiled = {}


def emit(*parts):
    if len(commands) >= 1024:
        raise ValueError("Too many actions in one frame")
    commands.append(parts)


class Receiver:
    def __init__(self, record):
        self._id, self.name, self._props, self._source, self._kind = record

    def __getattr__(self, key):
        if key in self._props:
            return self._props[key]
        raise AttributeError(self.name + " has no property " + key)

    def __setattr__(self, key, value):
        if key in ("_id", "name", "_props", "_source", "_kind"):
            object.__setattr__(self,key,value)
            return
        if key not in self._props:
            raise AttributeError("Add " + key + " in Properties first")
        if type(value) not in (int, float, str, bool):
            raise ValueError("Use a number, text or True or False")
        self._props[key] = value
        emit("set", self._id, key, value)

    def send(self, event, *values):
        enqueue(self, event, values)

    def broadcast(self, event, *values):
        for receiver in nodes.values():
            if receiver._kind not in ("Game", "Level"):
                enqueue(receiver, event, values)

    def play_sound(self, sound):
        emit("sound", self._id, sound)

    def destroy(self):
        emit("destroy", self._id)

    def jump(self, power=None):
        if self._kind != "Player":
            raise ValueError("Add the Player behavior to jump")
        emit("jump", self._id, power or self._props.get("jump_strength", 330))

    def load_level(self, name):
        emit("load", self._id, name)

    def restart(self):
        emit("restart", self._id)

    def spawn(self, name, x, y):
        emit("spawn", self._id, name, x, y)


def enqueue(obj, event, values):
    if "on_" + event in spaces.get(obj._id, {}):
        if len(pending) >= 512:
            raise ValueError("Too many messages at once")
        pending.append((obj, event, values))


def handle(obj, event, args):
    space = spaces.get(obj._id)
    if not space:
        return
    handler = space.get("on_" + event)
    if handler:
        if event != "update":
            trace.append(obj.name + " → " + event)
        handler(*args)


def advance(raw):
    global pending, commands, trace, spaces, nodes, updates, compiled
    commands, trace = [], []
    packet = json.loads(raw)
    if packet.get("init"):
        pending, spaces, nodes, updates, compiled = [], {}, {}, [], {}
    for key in packet.get("gone", ()):
        nodes.pop(key, None)
        spaces.pop(key, None)
    for record in packet["records"]:
        key = record[0]
        if key in nodes:
            nodes[key]._props.update(record[2])
        else:
            nodes[key] = Receiver(record)
    game = nodes[packet["game"]]
    level = nodes[packet["level"]]
    player = nodes.get(packet["player"])
    for key, node in nodes.items():
        if not node._source or key in spaces:
            continue
        scope = {"self": node, "game": game, "level": level, "player": player,
                 "play_sound": node.play_sound}
        spaces[key] = scope
        if node._source not in compiled:
            compiled[node._source] = compile(node._source, node.name, "exec")
        exec(compiled[node._source], scope)
        if "on_update" in scope:
            updates.append(node)
    inbox, pending = pending, []
    for obj, event, values in inbox:
        if obj._id in nodes:
            handle(obj, event, values)
    for event in packet["events"]:
        key, name, other = event
        if key in nodes:
            handle(nodes[key], name, (nodes[other],) if other in nodes else ())
    if packet.get("tick"):
        for obj in updates:
            handle(obj, "update", ())
    return json.dumps([commands, trace[-10:], len(pending), len(updates)])


def run_frame(raw):
    try:
        return advance(raw)
    except Exception as error:
        output = io.StringIO()
        sys.print_exception(error, output)
        return json.dumps(output.getvalue()[-900:])
