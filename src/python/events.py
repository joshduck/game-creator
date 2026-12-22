# Executed only inside the isolated interpreter.
import json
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
compiled = {}
held = ()
behavior_defaults = {}


def emit(*parts):
    if len(commands) >= 1024:
        raise ValueError("Too many actions in one frame")
    commands.append((cause, parts))


class Receiver:
    def __init__(self, record):
        self._id, self.name, self._props, self._source, self._kind = record[:5]
        self._touches = record[6] if len(record) > 6 else []
        self._parts = list(record[5]) if len(record) > 5 else []

    def __getattr__(self, key):
        if key in ("add_behavior", "remove_behavior", "has_behavior", "run_behavior"):
            raise AttributeError("Choose Add behaviour in this object’s settings.")
        if key in self._props:
            return self._props[key]
        raise AttributeError(self.name + " has no property " + key)

    def __setattr__(self, key, value):
        if key in ("_id", "name", "_props", "_source", "_kind", "_parts", "_touches"):
            object.__setattr__(self, key, value)
            return
        if key not in self._props:
            raise AttributeError("Add " + key + " in Properties first")
        if type(value) not in (int, float, str, bool):
            raise ValueError("Use a number, text or True or False")
        self._props[key] = value
        emit("set", self._id, key, value)

    def touching(self, name):
        return name in self._touches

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

    def every(self, seconds, event):
        if type(seconds) not in (int, float) or seconds <= 0:
            raise ValueError("Use a positive number of seconds, like 0.5")
        if not isinstance(event, str) or not event:
            raise ValueError('Give the timer a name, like self.every(2, "drop")')
        if "on_" + event not in spaces.get(self._id, {}):
            raise ValueError("Add def on_" + event + "(): to " + self.name + " for this timer")
        emit("every", self._id, seconds, event)

    def cancel_timer(self, event):
        if not isinstance(event, str):
            raise ValueError('Use the timer name, like self.cancel_timer("drop")')
        emit("cancel_timer", self._id, event)

    def after(self, seconds, event):
        emit("after", self._id, seconds, event)

    def finish(self):
        emit("finish", self._id)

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


# Existing saves can still run the original call without rewriting their Python.
class LegacyBehaviorReceiver(Receiver):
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


def is_pressed(key):
    return key in held


def log(*values):
    emit("log", current._id, " ".join(str(v) for v in values)[:150])


def enqueue(receivers, event, values):
    global queued
    queued += len(receivers)
    if queued > 512:
        raise ValueError("Too many messages at once")
    # An independent update starts at zero. Count replies in one chain.
    if depth >= 120:
        raise ValueError("A message keeps triggering itself. Check on_" + event)
    for value in values:
        if type(value) not in (int, float, str, bool):
            raise ValueError("Send a number, text, True or False")
    sender = current._id if current else "Script"
    pending.append((receivers, event, values, sender, depth + 1))


def describe(entry):
    receiver, event, args, sender, message, origin = entry
    other = args[0]._id if args and isinstance(args[0], Receiver) else None
    values = "" if other else ", ".join(str(v)[:30] for v in args)
    return [receiver, event, other, values, sender, message, origin]


def handle(obj, event, args, sender=None, hops=0, origin=None):
    global current, depth, cause, local_cause
    space = spaces.get(obj._id)
    if not space:
        return
    message = sender is not None and "on_message" in space
    handler = space.get("on_message" if message else "on_" + event)
    if handler:
        # Host events have positive identifiers. Messages and updates begin
        # independent chains on the Python side, even on a shared tick.
        if origin is None:
            local_cause -= 1
            origin = local_cause
        cause = origin
        current, depth = obj, hops
        if sender is not None or event != "update":
            trace.append((obj._id, event, args, sender, message, cause))
        if message:
            value = args if len(args) > 1 else (args[0] if args else None)
            handler(event, value)
        else:
            handler(*args)
        current, depth, cause = None, 0, 0


def advance(raw):
    global pending, queued, commands, trace, spaces, nodes, updates, compiled
    global subscriptions, current, depth, held, behavior_defaults, local_cause, cause
    commands, trace = [], []
    packet = json.loads(raw)
    if "checkSyntax" in packet:
        # Editor checks run in their own sandbox. Never execute the compiled script.
        compile(packet["checkSyntax"], "editor", "exec")
        return json.dumps(None)
    held = packet.get("held", ())
    if packet.get("init"):
        behavior_defaults = packet.get("behaviorDefaults", {})
        pending, spaces, nodes, updates, compiled = [], {}, {}, [], {}
        local_cause = 0
        subscriptions, current, depth = {}, None, 0
    for key in packet.get("gone", ()):
        removed = nodes.pop(key, None)
        if removed in updates:
            updates.remove(removed)
        for name in spaces.pop(key, {}):
            if name.startswith("on_"):
                listeners = subscriptions.get(name[3:])
                if listeners and removed in listeners:
                    listeners.remove(removed)
    version = packet.get("scriptVersion", 1)
    receiver_type = Receiver if version >= 3 else LegacyBehaviorReceiver if version == 2 else LegacyReceiver
    created = []
    for record in packet["records"]:
        key = record[0]
        if key in nodes:
            nodes[key]._props.update(record[2])
            if len(record) > 5:
                nodes[key]._parts = list(record[5])
                nodes[key]._touches = record[6]
        else:
            nodes[key] = receiver_type(record)
            if record[3]:
                created.append(nodes[key])
    game = nodes[packet["game"]]
    level = nodes[packet["level"]]
    player = nodes.get(packet["player"])
    for node in created:
        key = node._id
        scope = {"self": node, "game": game, "level": level, "player": player,
                 "play_sound": node.play_sound, "is_pressed": is_pressed, "log": log}
        spaces[key] = scope
        source_key = (node.name, node._source)
        if source_key not in compiled:
            compiled[source_key] = compile(node._source, node.name, "exec")
        local_cause -= 1
        current, cause = node, local_cause
        exec(compiled[source_key], scope)
        current, cause = None, 0
        if "on_update" in scope:
            updates.append(node)
        if node._kind not in ("Game", "Level"):
            for name in scope:
                if name.startswith("on_"):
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
            handle(obj, "update", ())
    return json.dumps([commands, [describe(t) for t in trace[-200:]], queued, len(updates)])


def run_frame(raw):
    try:
        return advance(raw)
    except Exception as error:
        output = io.StringIO()
        sys.print_exception(error, output)
        return json.dumps(output.getvalue()[-900:])
