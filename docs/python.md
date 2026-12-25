# Your first script

Open Cozy Cats. Choose **Object**, pick Cat, then tap **Done** and **Edit Code**. Tap **New Event…** and choose `on_jump(self)`. Replace the sound line with the one below. Tap **Play level**, wait for the cat to land and tap Jump. Can you change the bonus to five?

```python
def on_jump(self):
    game.stars += 2
```

Use Suggest for names and the shortcut row for punctuation. An event is a function Python calls when something happens. Choose the event above the function to change it. Game Studio writes the first line for you. Edit the indented lines below it. You can add several Touches events and timers. Other events have one function each. Python uses indentation to group lines. Use four spaces for the lines inside a function. Press Tab to indent a line or selection and Shift+Tab to move it back. On a touch screen, use Indent. To leave the editor using the keyboard, press Escape then Tab.

After a pause in typing, Python checks your script without running it. A red underline shows where it had trouble. Tap **Check line** to go there. For example, if Python asks for a colon, the first line above needs to end in `:`. The underline goes away when you fix it.

## Who owns a script?

- Game keeps values such as `stars` across levels. Add number properties named `stars` and `shields` to count points and protection automatically. Collect adds the pickup’s points to stars. Each hazard hit or fall costs a shield. Healing restores shields. Both numbers appear in the game when present. Choose other names for values you control in your script.
- Level owns the current scene. Changing levels creates fresh local values.
- Each object has a shared script. Each copy gets a separate namespace and property values. Use Edit Type to add a property, then choose one numbered copy to override its starting value.

Write `self` first in an event definition. Game Studio supplies it for you. When you call `self.jump(400)`, Python supplies `self` too. Ordinary functions like `play_sound("win")` and `show_message("Ready!")` need no object.

Use `self` for the receiver, `game` for the project, `level` for this scene and `player` for the controlled object. A menu can have no player. Check for that before using it. Put durable state in properties. The runtime rebuilds script namespaces on level change.

## Events and messages

- Use on_start(self) to set up a game, level or placement. Game gets this once per run.
- Use on_jump(self) on a platform player. An object can respond to on_tap(self) or on_touch(self, other). The built-in behaviors still apply. Use Still to implement your own rules.
- On Cat, choose **Touches** and pick Star. In `on_touch(self, other)`, `self` is the cat and `other` is the particular star it touched. Pick **Any object** to respond to every type. Older `on_collision` scripts still work.
- Use on_update(self) sparingly. It runs on every simulation step. Prefer an event for a specific action.
- Call self.jump(400) for the Player behavior, play_sound("win"), self.destroy(), level.create("Star", 120, 80), level.restart() or game.load_level("Sunset Grove") to request an action.

Use `level.broadcast("party", 8)` to reach the game, the current level and every object here with **Message received**. The value is `None` if omitted. Send two or more values to receive them together, as in Mini Sudoku. Follow the link below a script to see where another sheet checks the message name.

On Game in Cozy Cats, try this script.

```python
def on_start(self):
    level.broadcast("party", 8)

def on_message(self, message, value):
    if message == "points":
        self.stars += value
```

Select Cat to write a reply.

```python
def on_message(self, message, value):
    if message == "party":
        level.broadcast("points", value + 1)
```

The game receives nine points. Broadcasts and named timers go to `on_message`. Check `message` to decide what to do. To call a function you wrote, use its name and parentheses, like `check_answer("Z")`. Older saves keep working with their original event names.

Pause to inspect properties and recent events. Message entries show the sender, recipient, event and values. A broadcast accepts simple values like numbers, text and booleans. Each reply runs on a later simulation step. The runtime stops a chain after 120 replies or more than 512 queued deliveries in a step. An independent send on every update starts a new chain. Stop returns to your design. Changes made while playing never change saved starting values.

## Runtime notes

The first implementation uses the MIT-licensed MicroPython WebAssembly PyScript distribution. It supports Python syntax with a smaller standard library than CPython. A local [browser experiment](https://github.com/joshduck/game-creator/pull/2#issuecomment-7935146695) favored its startup time. Reassess interpreter choice after measuring iPad memory and event throughput.

The editor runs a separate compile-only instance to find syntax mistakes. Only explicit play executes project code. A sandboxed iframe with opaque origin owns a terminable worker. A restrictive content policy permits the in-memory interpreter data URL. The editor accepts a small vocabulary of actions against a disposable game copy. A timeout stops runaway handlers. The runtime limits queued events and command batches. Use trusted projects only during private development. Resource limits, worker isolation and browser policies still need an independent security review before public sharing.

## Change a collision

Choose Files → Cozy Cats, then Objects → Bunny → Python. The example runs once when the cat reaches the bunny.

```python
def on_collision(self, other):
    if other is player:
        game.stars += 5
        play_sound("win")
        self.destroy()
```

Here `self` is Bunny. The other object may be the player, a slime or another object. Try changing 5 to 8 and running right. With the first star your score should reach 9. In Garden Trail the turtle changes `game.shields` instead.

Choose **Add behaviour** on an object type to make it bounce the player, give a reward or hurt the player. Remove a behaviour to stop that action. Adding a collision event keeps all the selected behaviours. To handle contact entirely in Python, remove those behaviours and write the rules in `on_collision(self, other)`. Each side of a collision gets its own response. A new event needs separation and contact again. All world objects can receive contact events. Fixed screen items receive taps.

Event settings and code apply to every copy. Use Make unique on a single placement to change just that one. Open Edit Type → Artwork for the player’s Look setting. This changes the shared artwork while keeping the player’s name, behavior and properties.

## Controls, timers and behaviors

Use `on_key_press(self, key)` and `on_key_release(self, key)` for a single press and release. Test `controls.is_key_down("right")` inside `on_update(self)` to keep moving while held. Arrow keys give left, right, up and down. The A and B buttons give `"a"` and `"b"`. Older games can still use Z and X for action and extra. Use `on_screen_tap(self, x, y)` for screen coordinates, or `on_tap(self)` on one object.

Choose **Timer** on the game, a level or an object type. Enter the time in seconds. For example, 0.5 runs `on_timer(self)` twice a second. `self.after(2, "alarm")` sends one message to `self` after two seconds. `self.every(1.5, "drop")` repeats a message every 1.5 seconds. Start it once in `on_start(self)`. Starting the same repeating timer again replaces it. Use `self.cancel_timer("drop")` to stop pending timers with that name. Timers pause with play and reset on level change. They use game time in steps of 1/60 second.

A non-player object can call `self.fly(120, 0, 3)` to travel right for three seconds and disappear. Check `player.touching("Door")` for current player contact.

Try this in **Levels → Python** with an Asteroid object in the project.

```python
import random

def on_start(self):
    self.every(1.5, "drop")

def on_message(self, message, value):
    if message == "drop":
        x = random.randint(40, 344)
        level.create("Asteroid", x, 22)
```

### Moving objects with Drift

Choose the Asteroid type, add **Drift**, set **Right (vx)** to 0 and **Down (vy)** to 35. Set **Change vy (ay)** to 60. Every second, the rock moves 60 pixels per second faster. Choose **Disappear** so it goes away when it reaches the bottom. A negative speed goes left or up. You can use different numbers on each copy. The maximum speed is 960 pixels per second on each axis.

Drift ignores tiles and moves through the whole level, even outside the camera. Choose **Bounce back** to reverse the speed at an edge, **Wrap** to come in at the opposite edge or **Stop** to stop moving in that direction. This is separate from the Bounce effect, which launches the player. Use the level layer for moving objects.

Here is a script for a bouncing Star. Tap to change speed. On a corner hit, the horizontal edge arrives first. You can check for `"left"`, `"right"`, `"top"` or `"bottom"`. The edge event sees the speed after the bounce.

```python
def on_tap(self):
    self.set_velocity(80, -20)

def on_edge(self, side):
    if side == "top":
        play_sound("jump")
```

Try changing `self.speed_x`, `self.speed_y`, `self.ax` and `self.ay` directly in a script. The Python hints show which properties come from Drift. Open Log after playing to see how a speed changed.

Use `show_message("Ready!")` to show text for three seconds while play continues. A new message replaces the last one. Use `game.finish()` to stop without a message. To show a result, put both calls together.

```python
show_message("Solved!")
game.finish()
```

Choose an object in Canvas and use **Behaviours** to set up movement and touch actions. On a placed copy, choose **Edit Type** first. Try adding Patrol and Hazard to one type. Change speed and range inside Patrol. Remove Hazard to keep the movement without the hazard. Set different values on a single copy in its Properties.

Python can use the names supplied by those settings. For example, try this on a type that has Patrol.

```python
def on_tap(self):
    self.pause_patrol()
    self.after(2, "walk")

def on_message(self, message, value):
    if message == "walk":
        self.resume_patrol()
```

Open What happened? for a recent history of collisions, events, messages, behaviors, changes and your own `log("ready")` calls. The most recent event appears first. See values and full log shows property values and coordinates. Fix line jumps back to the script when Python reports a source location.

Choose **Edit Code** on the game, a level or an object type. The menu at the top switches between the game, the current level and its object types. Look for the object’s picture. Green counts built-in behaviours and purple counts Python events. Stay still and Choose an effect are empty choices and count as zero. Use **New Event…** below the script to add another event.

## Find a rule without running the game

In Outpost Dash, choose Security Bot in the Objects list. Its type has Patrol, Hazard and Stomp. Open Edit Code. Change speed from 26 to 50 under Patrol and play to see all three bots move faster. Choose Undo to restore the original speed. Open the Power Cell script to see a collision custom to the game.

Choose **Convert to code** to replace a built-in behaviour with Python. On the Security Bot, convert Patrol to see how `on_update` checks for obstacles and changes direction. Convert Hazard and Stomp together to put their shared rule in `on_touch`. Watch the counts change from three behaviours to two Python events. Undo restores the previous configuration.

Press Ctrl or Cmd + Shift + F for **Search methods**. On a touch screen tap **Suggest** to explore names while coding.

**Search methods** and autocomplete show which behavior supplies a name. For instance, Patrol gives you `self.speed`, `self.range`, `self.pause_patrol()` and `self.resume_patrol()`. Pausing holds the current position along the path. Resuming continues from that point. **From Patrol** means Patrol is configured on the type. Its settings appear under its heading above the Python events.

Try typing `play_sound("`, `level.create("` or `game.load_level("`. Choose from the suggestions or tap inside an existing name and use the picker below the code. It keeps the surrounding arguments. A new `level.create` call starts at x = 120, y = 80 when coordinates are missing. Use the same picker for level names, key names, `other.name`, and touching checks. Broadcast and timer calls suggest names from message checks on the receiver.

The Python parser reads source without executing it. It can spot duplicate events, familiar events with the wrong input count, unknown names and calls to retired methods. After playing, open Log and tap an event to pause at that moment. Tap a name in the log to follow one copy. Tap the replay to clear your selection. Drag the timeline or use the arrow keys on it to compare values. Several calls can happen in the same frame. The replay shows the values at the end of that frame.

## Create and change an instance

Keep the result of `level.create` in a variable. The new instance sees your edits when its start event runs.

```python
def on_start(self):
    prize = level.create("Star", 140, 90)
    prize.points = 5
    prize.rotate_by(90)
```

Use `prize.rotation = 45` to set a clockwise angle from the artwork or `prize.rotate_by(-15)` to turn left by another 15 degrees. The picture turns around its centre. The collision box stays aligned with the map.

## Build a rule from smaller steps

In Cozy Cats, open Star’s sheet and convert Collect. The score change is ordinary Python. Double it by changing the line to `game.stars += self.points * 2`. The next line plays a sound, then `self.destroy()` removes just this star.

For a flying object, put `self.move_towards(player)` inside `if player:` in an Update event. Change the target to `self.move_towards(100, 60)` to fly towards a fixed point instead. A third number sets the speed in pixels per second. For movement against walls, use `self.move(2, 0)` to move two pixels right. Set `gravity=True` to fall onto tiles and `avoid_gaps=True` to stop before walking off a platform. Check `self.blocked` on the next update.

## Make an object walk

Every object has a `direction` and a `speed`. Choose a direction in the type’s Direction section or set it in Python. Try `"right"`, `"left"`, `"up"` or `"down"`. An object with no settings starts facing right with a speed of 60 pixels per second. It stays still until something moves it.

```python
def on_start(self):
    self.direction = "left"
    self.speed = 40

def on_update(self):
    if self.blocked:
        self.turn_around()
    self.move_forward()
```

Set the starting direction once so the object remembers each turn. Try `self.move_by(100)` for a faster step without changing the saved speed. Horizontal steps on a platform use gravity and stop at gaps. On a top-down map you can move in all four directions. Walls stop a step and make `self.blocked` true for the next update. Use `self.move_towards(x, y)` to fly directly to a point.

## Will I fall or bump into something?

`self.x` is the centre of the object from the left. `self.y` is the bottom of the object measured down from the top. Each update is 1/60 of a second. A step at 120 pixels per second moves two pixels.

```python
def on_update(self):
    if self.is_on_ground() and not self.can_move_forward():
        self.turn_around()
        self.flip()
    self.move_by(self.speed)
```

The checks read the position and speed at the beginning of this update. They leave the object in place. For a new object, use them in its own Start or Update event. A horizontal walking step also lets an airborne object fall. Keep taking steps while falling. The built-in Player has its own continuous gravity.

`self.flip()` mirrors the picture. `self.flipped` tells you whether that mirror is on. Try `self.rotate_to("up")` to point a right-facing picture up. Use `self.rotate_by(90)` to turn it clockwise another quarter turn. These change the picture while keeping its movement and collision box the same.

For a particular instance use `self.is_touching(player)`. This checks overlap now. A Touches event runs once when the two meet. Touching another object does not turn it into a wall. Use wall tiles to block movement.

```python
def on_touch(self, other):
    if other == player and player.speed_y > 0:
        player.speed_y = -400
```

This spring launches a falling player. Down is positive so a negative vertical speed sends the player up. A flying object can ignore tiles with `self.move_towards(player)` or head for a fixed point with `self.move_towards(120, 80, 90)`.
