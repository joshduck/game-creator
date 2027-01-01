# Your first script

Open **Cozy Cats**, choose **Edit Code**, then pick **Star** from the menu at the top. You can see the game, the current level, and object types in that level. Each row counts behaviours and events separately.

On **Touches → Player → Collect**, try changing the green number from 1 to 7. Press **Play level** and walk right. The first star should give you seven points. Stop, then choose **Edit as Python**. The number is now part of your script. Change it to 10 or add a sound. **Undo** takes you back to the preset.

The event header picks the object that triggers this code. The editor creates the function line underneath and protects the number of parameters.

```python
def on_touch(self, other):
    game.stars += 7
    play_sound("collect")
    self.destroy()
```

## What goes inside the parentheses?

Type `self.can_move_by(` on an object's sheet. The highlighted **x** tells you to give a distance across. Type `2,` and **y** lights up for the distance down. Try `self.can_move_by(2, 0)` to check whether you can move two pixels right. Tap inside a call to see its hints again.

Type `randint` and choose **random.randint(a, b)**. The editor adds `import random` at the top of this sheet and fills in `random.randint(1, 6)`. Change the numbers to choose the smallest and biggest results. Try `math.sqrt(25)` to find the square root of 25. Accepting a suggestion adds the import. If you type a whole call yourself, write the import too.

To change the object in `level.create("Star", 120, 80)`, tap **Star** in the code and pick a new type from the editor’s list. You can also type part of a name between the quotes or tap **Suggest**. Objects in this level appear first. For a **Touches** event, choose the other object in the event header.

The editor underlines calls that need a fix before you press Play. For example, `self.can_move_by(2)` is missing **y**. Tap the warning to find the line. The editor checks the number of arguments, names like `x=`, and simple values like numbers and text. It leaves calculations and unknown values for the game to check during play.

## Whose code am I editing?

- **Game** runs its Start events once per playthrough. Put information shared between levels here.
- **Level** runs its Start events each time you enter that level.
- **Object type** has one sheet. Each placed instance runs it separately. When Star 7 touches the cat, `self` is Star 7 and `other` is the cat. Instance names can contain spaces.
- Hazard calls `player.flash(1.25)` to blink for 1¼ seconds. The same rule sets `player.safe_until = level.time + 1.25`. All hazards check this deadline. Each level starts its clock at zero and pausing stops the clock.
- `game`, `level`, `controls` and `player` are available throughout. Player behaviours assign `level.player = self` in Start. Assign a different instance to change who the camera follows, or set `level.player = None` to clear it. Without a player, `if player:` skips its code and objects aiming at `player.x, player.y` wait where they are.
- On a button with **Go to level**, or an object with **Exit**, `self.target` is text. **Go to** saves a level ID so renaming that level is safe. The text `"Next"` means the following level in the list. You can also write `game.load_level("Sunny Meadow")`.

Choose **Add behaviour** for a preset or **Add Python event** to write your own Python. Several blocks can listen for the same event. The editor runs them from top to bottom, even when two functions have the same name. This is a feature of the studio. In an ordinary Python file, a second definition would replace the first.

Set new properties in Start, or use **Add property** to give them values in the editor. You can use numbers, text and True or False. Complete `self` at the start of a statement to see suggestions after the dot. Comparisons such as `other == player` keep the name on its own. If two Start blocks set the same property, check which one runs last.

## Walking and falling

Tick **Gravity** on the object type to make it fall. Try this patrol on a platform.

```python
def on_start(self):
    self.step = 1

def on_update(self):
    if self.is_at_wall(self.step) or self.is_at_edge(self.step):
        self.step = -self.step
        self.flip()
    if not self.is_at_edge(self.step):
        self.move_by(self.step, 0)
```

The world updates 60 times per game second. Positive x goes right and positive y goes down. With **Select** active, point at the map to see x and y. The middle of the object's feet is `self.x, self.y`. Use `self.left`, `self.right`, `self.top` and `self.bottom` for the edges of its picture. Try `self.left = level.left` to line it up against the left edge.

| What I want                                   | Python                                              |
| --------------------------------------------- | --------------------------------------------------- |
| Pause my picture while I keep moving          | `self.pause_animation()`                            |
| Hold frame 2 (the first frame is 1)           | `self.go_to_frame(2)`                               |
| Continue from this frame                      | `self.play_animation()`                             |
| Blink for half a second                       | `self.flash(0.5)`                                   |
| Check if I am moving down                     | `self.is_falling()`                                 |
| Take one step                                 | `self.move_by(2, 0)`                                |
| Check whether a step fits                     | `self.can_move_by(2, 0)`                            |
| Go to a spot immediately                      | `self.move_to(120, 80)`                             |
| Fly through walls at 90 pixels per second     | `self.move_towards(120, 80, 90)`                    |
| Measure distance in pixels                    | `self.distance_to(120, 80)`                         |
| Keep moving right at 60 pixels per second     | `self.speed_x = 60`                                 |
| Launch upwards                                | `self.speed_y = -330`                               |
| Switch gravity off                            | `self.gravity = False`                              |
| Check the ground or a specific object         | `self.is_on_ground()` or `self.is_touching(player)` |
| Hide the picture while the code keeps running | `self.visible = False`                              |
| Mirror the picture                            | `self.flip()` or `self.flipped = True`              |
| Point right                                   | `self.rotate_to(90)` or `self.rotate_to("right")`   |
| Turn clockwise a quarter turn                 | `self.rotate_by(90)`                                |

Call `self.slide_around_obstacles()` in `on_start` to enable **Slide around obstacles** for a free-moving player. It lasts for the level and works with either keyboard or touch controls. The movement behaviour still supplies the speed and direction.

Patrol looks ahead before moving. `self.is_at_wall(step)` checks for a wall, and `self.is_at_edge(step)` checks for a drop. If a wall stops you, **Touches wall** runs once for that approach. A wall can be a solid tile or a side of the level.

```python
def on_touch_wall(self, side):
    self.flash(0.5)
    log("Wall on the", side)
```

Pick **Drift - Bounce**, **Drift - Wrap**, **Drift - Stop** or **Drift - Disappear** to move through tiles. The Python uses `on_update` to compare the picture’s edges to the level. Checking the direction of travel avoids double bounces.

**Checkpoint** remembers the flag position when the player touches it. Its Update checks for a fall below the level and calls `player.move_to(level.respawn_x, level.respawn_y)`. Before you reach a flag, those coordinates are where the player started.

Physics applies speed and gravity between updates. A call to `move_by` adds a separate step. Setting a speed and taking a step in the same direction will make you move further. Rotation starts at 0° up and increases clockwise. Turning the picture leaves speed unchanged.

## Buttons and landing

If you place two cats with **Player - Platform** or **Player - Free Movement**, the first one to set `level.player` gets the key events. This still works after **Edit as Python**. Other object types can listen for keys too.

Use **Key down** for a single press, **Key held** to keep moving while a key is down, and **Key up** for the release. The names are `left`, `right`, `up`, `down`, `a` and `b`. Try `controls.is_key_down("left")` in Update.

```python
def on_key_down(self, key):
    if key == "up" and self.is_on_ground():
        self.speed_y = -330

def on_land(self):
    play_sound("jump")
```

## Make a shot and reload

Add Shoot to the player and choose a projectile type. A plain object without movement or touch rules works well. The new instance is ready to change immediately.

```python
def on_start(self):
    self.ready = True

def on_key_down(self, key):
    if key == "b" and self.ready:
        shot = level.create("Mushroom", self.x, self.y)
        shot.speed_x = 220
        shot.rotate_to("right")
        self.ready = False
        self.start_timer("reload", 0.35)

def on_timer(self, timer):
    if timer == "reload":
        self.ready = True
```

A timer belongs to the instance that started it. Starting the same name again replaces that countdown. Use `self.stop_timer("reload")` to cancel it. For a regular beat choose **Repeat every**, set the seconds in the header and write `def on_every(self):`. See the falling rocks in **Star Sweep**. Timers pause with play and reset on level changes.

## Send a message

Try `broadcast_message("door", 2)` to tell the game, the current level and the objects in it about a door. Choose **Message received** on the sheet that should respond.

```python
def on_message(self, message, value):
    if message == "door" and value == 2:
        game.load_level("Sunset Grove")
```

A message with no extra value gives the listener `None`. Several values arrive together as a tuple. A reply runs on a later step. The name is data and never selects a function. **Mini Sudoku** uses this to connect the board, the puzzle rules and the hints.

## When something goes wrong

Use `log("My position", self.x)`, pause and look at the recent events. Replay lets you select an instance in the log and watch its properties over time. Check the event header and the selected object type if the code never runs. Choose **Fix line** on a Python error to go back to the script. Changes during play only affect the play copy.

Use `show_message("You did it!")` to show text. Call `game.finish()` separately to end play.

## Compatibility

Older projects keep their existing movement and timer APIs. Original native rules keep running until you edit them. New behaviour presets expand on the play copy, leaving saved scripts editable. Drift uses the engine for edge handling until conversion. The event sheet stores touch targets and repeating intervals with their functions so the same code works in an exported game.

## Runtime notes

The first implementation uses the MIT-licensed MicroPython WebAssembly PyScript distribution. It supports Python syntax with a smaller standard library than CPython. A local [browser experiment](https://github.com/joshduck/game-creator/pull/2#issuecomment-7935146695) favored its startup time. Reassess interpreter choice after measuring iPad memory and event throughput.

The editor runs a separate compile-only instance to find syntax mistakes. Only explicit play executes project code. A sandboxed iframe with opaque origin owns a terminable worker. A restrictive content policy permits the in-memory interpreter data URL. The editor accepts a small vocabulary of actions against a disposable game copy. A timeout stops runaway handlers. The runtime limits queued events and command batches. Use trusted projects only during private development. Resource limits, worker isolation and browser policies still need an independent security review before public sharing.

## Finding instances

Use `self.type_name` for the shared object type (Cat) and `self.instance_name` for one copy (Cat 1). Old scripts can still read `self.name`.

```python
def on_start(self):
    cat = level.get_object("Cat 1")
    if cat:
        cat.flash(1)

    for star in level.get_objects("Star"):
        star.rotate_by(90)
```

One lookup returns the instance or `None`. Give each copy a different name so the game knows which one you mean. A group lookup gives you a list of the matching instances at that moment. With empty parentheses you get everyone. You can remove instances in that loop.

Use `level.restart()` to retry this level, `game.restart()` to start over from the first level, and `game.next_level()` to go forward. The [method catalogue](../src/python/catalogue.ts) supplies the editor's examples, argument names and help.

## Aiming and pictures

`self.angle_to(player.x, player.y)` gives the angle towards the player. Use `self.set_speed(angle, 120)` to travel that way at 120 pixels per second. Up is 0°, right is 90°. Turning the picture is separate. `self.stop()` zeroes both speeds. Gravity still applies.

`self.is_touching_point(x, y)` tests a point against the shared hitbox, including gaps between painted pixels, in the same coordinate system. `self.frame` and `self.frame_count` tell you which picture is showing and how many there are. Change pictures with `go_to_frame`. Set `self.opacity` from 0 to 100 or `self.scale` from 0.1 to 8. Scaling also changes the area that touches other objects.

Choose Patrol - Side to side to turn at walls and drops, Patrol - Up and down to move vertically, or Patrol - All directions to try each direction in clockwise order. Each shows its own Python.

Set `self.z = 12` to draw an object in front of lower numbers on the same layer. Its position and hitbox stay put. The editor calls this **Depth**. At equal depth, Automatic starts with the bottom of each hitbox and compares the local edges where sloping bases overlap. On both grids, `x` increases to the right and `y` increases down the screen.

## Give a sign or button its own words

Choose **Object** and place **Text** or **Button**. Select the instance on the map and edit **Text**. Tap outside the field to save it. Two signs of the same type can say different things. To change the words during play, add a Python event to the type. For example, this sign reveals a clue when tapped.

```python
def on_tap(self):
    self.text = "Look under the bridge!"
```

## Pick a destination

Place **Level Button** twice. Tap each instance and set **Go to** to a different level. **Button** starts without a destination. Add **Go to level** on its type's code sheet for the same behaviour. Converting keeps each button's target.

In **Add property**, choose **Colour** for a string like `"#224466"`. **Level name**, **Instance name** and **Object type name** also give Python strings. For example, set an instance name property called `door_name` and use `door = level.get_object(self.door_name)`. Check `if door is not None:` before changing it. Renaming through properties updates typed choices. A missing choice stays visible for you to replace.

Use **Rotation** on an instance to choose an angle by number or tap the dial. Zero points up, 90 points right. In Python, change `self.rotation` without changing the direction of travel.

## Find a message

Use a direct change like `door.visible = False` when you have the exact door. A broadcast lets several objects react together. Try putting this on a switch.

```python
def on_tap(self):
    broadcast_message("lights", True)
```

Give each lamp this event. You can leave the value out of the broadcast if you only need the name.

```python
def on_message(self, message, value):
    if message == "lights":
        self.visible = value
```

Tap the link above the switch code to jump to a listener. Tap **sent by** above the lamp code to jump back. Links use message names written in quotes. When a message name is calculated as the game runs, the editor may not know where it goes.

Tap a warning to find its line. **Use** applies the suggested edit. Check the result and undo if needed. The editor checks simple calls, spelling and level-specific names without running your game. A missing instance may still be created later during play.

## Inventories, locks and puzzles

Choose **List** in **Add property** and call it `bag`. Start with `[]` or `["key", "map"]`. Every instance starts with its own copy. A list keeps things in order and counts positions from zero.

```python
def on_touch(self, other):
    if other.type_name == "Star":
        self.bag.append("star")
        other.destroy()
    if "key" in self.bag:
        show_message("You have a key!")
```

For a combination lock, set up a list in Start instead. The button is a string. **Key down** runs once for each press.

```python
def on_start(self):
    self.keys = []

def on_key_down(self, key):
    self.keys.append(key)
    if self.keys == ["a", "b", "a"]:
        show_message("Unlocked!")
    if len(self.keys) == 3:
        self.keys.clear()
```

A **Dictionary** looks up values by name. A game property called `puzzle` could start as `{"digits": [1, 2], "tries": 0}`. Use double quotes in the property panel. In Python, try `game.puzzle["digits"].append(3)` and `game.puzzle["tries"] += 1`. Loop over names and values with `for name, value in game.puzzle.items():`. Use `enumerate` to loop with positions, `sorted` for an ordered copy and `sum` to add numbers.

Collections store text, finite numbers, booleans and other collections. Use text for dictionary keys. A saved value fits in 4,096 characters and five layers. Play starts with the saved values. Changes during play appear in replay and stay separate from your project. Game values travel between levels.

## Link two objects

Choose **Object reference** to link directly to a particular instance, for example a switch’s `door`. The picker sets the link. In code, change the target itself.

```python
def on_tap(self):
    if self.door is not None:
        self.door.visible = False
```

The link follows the same instance through renames. Duplicating a target leaves existing links pointing at the original. Duplicating a level redirects its local links to the copies. Game links keep their original targets. A deleted, destroyed or off-level target reads as `None`. Another object with the same name does not take its place. Choose **Instance name** when you want text for a lookup such as `level.get_object(self.door_name)`.

In **Replay**, open **Behaviours at start** to see which presets each instance began with. Rows such as **Cozy Cats set stars = 7** record the new value. Tap the row to inspect it at that moment. Linked objects show their instance names or `None` if absent.

### Painting the map during play

Pick a tile name from the suggestions after typing `level.draw_tile("`. The default places it on its square or diamond grid. For exact placement, give the top left in pixels and use the named option.

```python
def on_start(self):
    level.draw_tile("Grass", 32, 48)
    level.draw_tile("Rock", 77, 33, snap_to_pixel=True)
```

Later tiles appear above earlier ones. The tile type controls whether the player can pass through. Replay remembers each change. Stopping play restores your original map.
