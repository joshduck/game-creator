# Your first script

Open Cozy Cats. Tap the cat, then Python. Check the Cat heading. Choose Recipe → Points for jumping. Tap Run, wait for the cat to land and tap Jump. Can you change the bonus to five?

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
- Use on_jump() on a platform player. An object can respond to on_tap() or on_collision(other). The built-in behaviors still apply. Use Still to implement your own rules.
- On the player, current level or game, on_collect(other) receives the pickup. Check other.name to distinguish coins from hearts.
- Use on_update() sparingly. It runs on every simulation step. Prefer an event for a specific action.
- Call self.jump(400) for the Player behavior, play_sound("win"), self.destroy(), level.spawn("Star", 120, 80), level.restart() or game.load_level("Sunset Grove") to request an action.

Use `game.send("points", 4)` for one receiver or `level.broadcast("party", 8)` for objects in this level. Add **When I get a message**. The message name is yours to choose. The second input is None for no value, a single value for one input or a tuple for several.

On Game in Cozy Cats, try this script.

```python
def on_start():
    level.broadcast("party", 8)

def on_message(message, value):
    if message == "points":
        self.score += value
```

Select Cat to write a reply.

```python
def on_message(message, value):
    if message == "party":
        game.send("points", value + 1)
```

The game receives nine points. A receiver with an on_message handler uses that for every message. Projects without it still use their existing named functions. Timers and built-in events continue to call their own functions.

Pause to inspect properties and recent events. Message entries show the sender, recipient, event and values. A send accepts simple values like numbers, text and booleans. Each reply runs on a later simulation step. The runtime stops a chain after 120 replies or more than 512 queued deliveries in a step. An independent send on every update starts a new chain. Stop returns to your design. Changes made while playing never change saved starting values.

## Runtime notes

The first implementation uses the MIT-licensed MicroPython WebAssembly PyScript distribution. It supports Python syntax with a smaller standard library than CPython. A local [browser experiment](https://github.com/joshduck/game-creator/pull/2#issuecomment-7935146695) favored its startup time. Reassess interpreter choice after measuring iPad memory and event throughput.

Only explicit play starts the interpreter. A sandboxed iframe with opaque origin owns a terminable worker. A restrictive content policy permits the in-memory interpreter data URL. The editor accepts a small vocabulary of actions against a disposable game copy. A timeout stops runaway handlers. The runtime limits queued events and command batches. Use trusted projects only during private development. Resource limits, worker isolation and browser policies still need an independent security review before public sharing.

## Change a collision

Choose Files → Cozy Cats, then Objects → Bunny → Python. The example runs once when the cat reaches the bunny.

```python
def on_collision(other):
    if other is player:
        game.score += 5
        play_sound("win")
        self.destroy()
```

Here `self` is Bunny. The other object may be the player, a slime or another object. Try changing 5 to 8 and running right. With the first star your score should reach 9. In Garden Trail the turtle changes `other.hearts` instead.

For a no-code response select the object type, then choose On contact. Options include Bounce up and Do nothing. These replace that object's usual collision response and pause its collision function. Python only keeps the object's motion and runs just its contact script. The first option restores the built-in behavior alongside any collision function. Each side of a collision gets its own response. A new event needs separation and contact again. All world objects can receive contact events. Fixed screen items receive taps.

Event settings and code apply to every copy. Use Make unique on a single placement to change just that one. Open Edit Type → Artwork for the player’s Look setting. This changes the shared artwork while keeping the player’s name, behavior and properties.

## Controls, timers and behaviors

Use `on_key_press(key)` and `on_key_release(key)` for a single press and release. Test `is_pressed("right")` inside `on_update()` to keep moving while held. Arrow keys and WASD give left, right, up and down. Space gives jump. Z and X give action and extra. Other letters arrive in lowercase. Key handlers also enable Z and X on touch screens. Use `on_screen_tap(x, y)` for screen coordinates, or `on_tap()` on one object.

Use `on_second()` for a repeating game clock. Use `self.after(2, "alarm")` with `def on_alarm():` for a one-off callback. The timer belongs to the current level. A non-player object can call `self.fly(120, 0, 3)` to travel right for three seconds and disappear. Check `player.touching("Door")` for current player contact.

Use `game.show_message("Ready!")` to show text for three seconds while play continues. A new message replaces the last one. Use `game.finish()` to stop without a message. To show a result, put both calls together.

```python
game.show_message("Solved!")
game.finish()
```

Each copy has its own set of behaviors. For example, try this on a Still object.

```python
def on_start():
    self.add_behavior("Patrol", speed=28, range=40)
    self.add_behavior("Hazard")

def on_tap():
    if self.has_behavior("Hazard"):
        self.remove_behavior("Hazard")
        log("Safe to touch")
```

Use `self.run_behavior("Bounce")` to run an existing contact action in a collision function with the same power setting as the inspector. Choose Python only to avoid applying a contact action twice. Player, Explorer and screen roles are set before play. Runtime edits affect only the playtest.

Open What happened? for a recent history of collisions, events, messages, behaviors, changes and your own `log("ready")` calls. The most recent event appears first. See values and full log shows property values and coordinates. Fix line jumps back to the script when Python reports a source location.

In Canvas, choose Game, a level or an object type. Its Code section opens Python and links to each event in that script. Tap an event card to add working code. Choose Tools to browse methods, example arguments and hints. A dot opens suggestions for the current object. Inside a guard such as `if other is player:`, suggestions use the player’s properties. Inside `if other.name == "Star":`, they use Star’s properties. Outside a guard, hints identify possible owners. This is contextual assistance for the studio API, not a general Python type checker.

## Find a rule without running the game

In Canvas, choose an object. The inspector lists configured behaviors, then **From Python** for direct calls to `self.add_behavior`, `self.remove_behavior` and `self.run_behavior`. Try Security Bot in Outpost Dash. Its start event adds Patrol, Hazard and Stomp. Change speed from 26 to 50, then tap the Patrol rule. The editor jumps to the corresponding line. The number is part of the shared script, so all three bots use it. Undo reverses that edit.

**My events** lists the active script’s top-level `on_...` functions, including custom messages and timers. Tap an entry to find it. **Add an event** offers unused events for this object. Choose a game, level, object type or copy on the left to switch scripts.

Use **Search all code** on the right (Ctrl or Cmd + Shift + F) to look up methods, properties and functions. Try “Security Bot 2 pause”, “Power Cell on_collision” and “level spawn”. Selecting a function jumps to its line. Selecting a tool opens its explanation. A numbered copy uses the shared script for its type.

**Tools** and autocomplete show which behavior supplies a name. For instance, Patrol gives you `self.speed`, `self.range`, `self.pause_patrol()` and `self.resume_patrol()`. Pausing holds the current position along the path. Resuming continues from that point. **From Patrol** means the editor found Patrol in the settings or startup code. **If Patrol** means you should check `self.has_behavior("Patrol")` before using it.

Try typing `play_sound("`, `level.spawn("` or `self.add_behavior("`. Choose from the suggestions or tap inside an existing name and use the picker below the code. It keeps the surrounding arguments. A new spawn call starts at x = 120, y = 80 when coordinates are missing. Use the same picker for level names, key names, `other.name`, touching and behavior checks. When suitable handlers exist, send, broadcast and timer calls offer their names. Check the handler’s inputs before sending a message.

The Python parser reads source without executing it. It can spot duplicate events, familiar events with the wrong input count, unknown names and conflicting touch rules. A warning about a double bounce lets you choose **Use Python only**. This keeps your code and stops the automatic touch reaction. The original settings remain available under On contact.

The inspector only edits simple numeric keyword literals. An expression such as `speed=base+10` stays in Python. A conditional call can be skipped, a name may come from a variable, and functions can be called indirectly. The list describes what the script says. Play, then check Log to see what actually happened.
