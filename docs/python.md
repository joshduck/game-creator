# Your first script

Open Cozy Cats. Tap the cat, then Python. Check that the dropdown says Object · Cat. Choose Recipe → A jump bonus. Tap Run, wait for the cat to land and tap Jump. Can you change the bonus to five?

```python
def on_jump():
    game.score += 2
```

Use Suggest for names and the shortcut row for punctuation. An event is a function Python calls when something happens. Event looks for an existing function before inserting a new one. Keep one function per event. Python uses indentation to group lines. Use four spaces for the lines inside a function.

## Who owns a script?

- Game keeps values such as score across levels.
- Level owns the current scene. Changing levels creates fresh local values.
- Each object has a shared script. Each copy gets a separate namespace and property values. Tap All in the inspector to add a property, then This one to override its starting value.

Use `self` for the receiver, `game` for the project, `level` for this scene and `player` for the controlled object. A menu can have no player. Check for that before using it. Put durable state in properties. The runtime rebuilds script namespaces on level change.

## Events and messages

- Use on_start() to set up a game, level or placement. Game gets this once per run.
- Use on_jump() and on_hurt() on the player. An object can respond to on_tap() or on_collision(other). The built-in behaviors still apply. Use Still to implement your own rules.
- On the player, current level or game, on_collect(other) receives the pickup. Check other.name to distinguish coins from hearts.
- Use on_update() sparingly. It runs on every simulation step. Prefer an event for a specific action.
- Call self.jump(400) for the Player behavior, play_sound("win"), self.destroy(), level.spawn("Star", 120, 80), level.restart() or game.load_level("Sunset Grove") to request an action.

Send a message when a receiver should react later. Use level.broadcast("party") for objects listening in this level, or game.send("bonus", 4) for a single destination. A send has no return value. The receiver handles it on a subsequent tick.

```python
def on_bonus(amount):
    self.score += amount
```

In a new Cozy Cats game, try putting this script on Game.

```python
def on_start():
    level.broadcast("party", 8)

def on_bonus(amount):
    self.score += amount
```

Now choose Object · Cat and add a reply.

```python
def on_party(points):
    game.send("bonus", points + 1)
```

Run Sunny Meadow. Game starts the party, Cat adds one and Game receives nine. Change the eight and predict the new score. Try attaching the reply to another object too.

Pause to inspect properties and recent events. Message entries show the sender, recipient, event and values. A send accepts simple values like numbers, text and booleans. Each reply runs on a later simulation step. The runtime stops a chain after 120 replies or more than 512 queued deliveries in a step. An independent send on every update starts a new chain. Stop returns to your design. Changes made while playing never change saved starting values.

## Runtime notes

The first implementation uses the MIT-licensed MicroPython WebAssembly PyScript distribution. It supports Python syntax with a smaller standard library than CPython. A local [browser experiment](https://github.com/joshduck/game-creator/pull/2#issuecomment-7935146695) favored its startup time. Reassess interpreter choice after measuring iPad memory and event throughput.

Only explicit play starts the interpreter. A sandboxed iframe with opaque origin owns a terminable worker. A restrictive content policy permits the in-memory interpreter data URL. The editor accepts a small vocabulary of actions against a disposable game copy. A timeout stops runaway handlers. The runtime limits queued events and command batches. Use trusted projects only during private development. Resource limits, worker isolation and browser policies still need an independent security review before public sharing.
