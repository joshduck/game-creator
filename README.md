# Game Studio

A touch-first 2D game maker for learning Python by building games. Start with a blank canvas or remix a Cozy Cats level. A playable platformer should need no code. Code should let you change the rules.

[Open Game Studio](https://studio.game-creator-4gb.pages.dev/) to edit Cozy Cats or start with Files → Blank game. Use Object to choose a type, then tap the map once for each instance. Tap Done when you finish. Select an instance to change its position or choose Edit Type Code to change how every instance behaves. Paint terrain, add levels, undo changes and export a .gamestudio backup in Files. Autosave is local to each site and browser.

**Keep your version.** The original Game Studio link stays on the familiar build. Development previews are separate. Numbered editions are published only on request. For a new installation use the numbered production link from [Release Game Creator](https://github.com/joshduck/game-creator/actions/workflows/production.yml). Save the complete address including the version. Opening another version is optional. [Publishing and restoring editions](CONTRIBUTING.md#numbered-ipad-releases).

On iPad, open the link in Safari and choose Share → Add to Home Screen before starting a project. Always launch from that icon. Use Files → Keep a copy → Back up all games and save the ZIP to iCloud Drive after each session. Moving from another address? Back up there first, then choose Files → Open project file here. See [saving and recovery](docs/projects.md#back-up-to-icloud-drive).

Open the [performance lab](https://studio-dev.game-creator-4gb.pages.dev/?lab) to play Sunny Meadow using the arrow keys and Space or the on-screen controls. Collect stars, switch level size, scrub to the far end or add 400 butterflies. Read [how the measurements work](docs/performance.md). See the [delivery plan](docs/product.md).

[Production setup and RC3 promotion](production/README.md) · [Feature backlog and device checks](docs/backlog.md)

## Work locally

Use Node 24, npm and rustup. The pinned toolchain includes WebAssembly, rustfmt and Clippy. From this checkout run

```sh
npm ci
npx playwright install --with-deps chromium webkit
npm run dev
```

Use `npm run quick` while designing. It runs Node tests and two desktop browser checks against current sources. Run `npm run focus -- tests/workspace.spec.ts -g 'short landscape'` for one case. Use `npm run engine` after editing Rust in a running dev server.

Use `npm run stack` for a production build and cross-browser integration checks, or `npm run check` for the full suite. `CHROMIUM_PATH` selects a system desktop browser. Tablet checks always require WebKit. Emulation cannot verify physical iPad performance. See [the workflow](CONTRIBUTING.md).

Read [AGENTS.md](AGENTS.md), [the PR workflow](CONTRIBUTING.md), [product and design](docs/product.md) and [engine decisions](docs/architecture.md) before implementing a change.

## Play your project

Play level starts the selected level. Play game begins at the first level in the list. Each run gets a fresh copy of the design. Use the arrow keys or WASD, Space to jump, or hold two on-screen controls together. Stop to return to editing. Select the expand icon for a larger play area.

Choose Files → Cozy Cats for the latest adventure. It includes title and victory screens, three worlds, enemies, pickups, springboards and checkpoints. The sound effects and pixel art are original. Existing saves keep their own levels when an updated starter ships.

Add a Player behaviour to the type you want to control. Its Start code sets `level.player = self` if nobody has claimed the role yet. The first copy takes control. A menu or puzzle can have no player. Use **Edit Type Code → Add behaviour** to switch between **Player - Platform** and **Player - Free Movement**. Rock stops movement, while grass, wood and clouds support jumping from below. On a Door or Button choose a named destination or Next level. Use **Pin to screen** for a fixed title or button. Mark the player persistent to carry property values between levels with the same player definition.

Read [Your first script](docs/python.md) for examples, supported events and runtime boundaries.

## Flip or turn an object

Choose a placed object on the map. Use **Flip** to mirror it left to right or top to bottom. Type an exact angle in **Rotation**, or open its dial and tap or drag to any whole degree. Up is 0°. The dial snaps within 5° of a quarter turn. Tap a labelled angle for an exact quarter turn. X and Y stay at the bottom centre. Choose **Reset direction** to restore the starting pose. These controls affect only the selected instance. Turn **Visible** off to hide it in play. The editing map shows it at 25% opacity so you can still select and move it. Edit Pixels opens the original pixels. Play, replay and exported games use the same orientation. Both player movement presets keep their standard movement hitbox.

## Make your own art

Choose **Object → Draw New**. Paint on the 24 × 24 grid or import a PNG, JPEG or WebP. **Brush size** gives Draw and Erase a round tip 1, 3, 5 or 7 pixels across. Open **Colour** to pick a swatch or tap **All colours**. Tap **Pick** and a pixel to draw with its colour. Picking an empty pixel selects Erase. Each completed stroke, frame or hitbox edit goes into project history. Undo and Redo still work after you close Pixels. Fill colors a connected area at any brush size. Below the canvas, choose **Options… → Duplicate** to add a matching frame. The same menu lets you import an image, clear the drawing or remove a frame. Tap the play icon beside the frames to preview the animation at twice its pixel size in the bottom left. Tap the square to stop. Close Pixels, then tap the level to place your new object. Select a placement → Edit Type Pixels to change all copies. Close with × to return to the map. You can play your changes immediately, even with Pixels open.

To reuse art, select a numbered frame and tap **Options… → Copy frame**. Open another object’s **Edit Pixels** and choose **Options… → Paste as new frame**. The clipboard holds one frame until you copy another or reload the tab. If the sizes differ, the editor aligns the frames at the bottom centre and pads with transparent pixels. A larger canvas can change the object’s collision bounds. **Undo** restores the previous frames and size. Changes save automatically.

Files → Garden Trail is a top-down starter using the same engine and object system. Explore with four directional buttons instead of gravity and jumping. Find the fish and reach the door.

See [the native motion interface](native/README.md) to build Rust libraries for iOS devices and Apple silicon simulators.

## Build your first platformer

Open **Files → Blank game**. Choose **Object → Library → Cat**. Tap the canvas to place it and choose **Done**. Select the cat and choose **Add grass floor**. Add a Star from the library. Tap the game name, choose **Add property** and create a number called `stars`. Each Star you collect adds its points to that number. You can also use `shields` for health.

Select the cat, then choose **Edit Type Code → Add Python event → Jumped**. Replace the sound line with `game.stars += 2`, keeping the four spaces at the start. Press Play level and jump.

Tap the game name to find Touch controls and the level list. Use the arrows to reorder levels. Play level tests the selected level. Play game and exported games begin at the top of the list. Choose a level to edit its name, code, size and properties, copy it or delete it.

In **Files**, choose a download for what you want to do.

| Goal            | Choose             | Use the file                                                                                                      |
| --------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Keep editing    | Back up project    | Open the .gamestudio backup with Open project file.                                                               |
| Play offline    | Save playable game | Open the HTML in a browser that runs local files.                                                                 |
| Share a website | Export website     | Upload the ZIP to a static website host. If it asks for a folder, unzip it and choose the folder with index.html. |

Test with **Play game** before sharing. All downloads include artwork and Python code. Check for private details first. Game Studio does not publish files for you.

For iPad backups, use Files → Save to Files and choose iCloud Drive. If Safari only offers downloads, choose Back up project and move the download in the Files app. See [backups and recovery](docs/projects.md) before changing devices.

## Cozy Cats library

In **Object → Library**, use **Game style** to narrow the collection, then choose a category or search by name or behavior. Built-in art uses whole pixels and transparent silhouettes at the exact size drawn in the level. Pixel Studio creates new art on a 24 × 24 grid and keeps the native size of existing sprites, including all animation frames. Older projects gain missing designs when opened, while existing definitions, placements and edits keep their IDs. The artwork in src/pack is original to Game Studio.

## Draw map tiles

Choose **Map** and switch between **Square** and **Diamond** tiles. Each one shows how it works. Make a maze with Hedge and Path, a town with Brick and Crossing, or a space station with Steel and Girder. Tap a tile to change how it works or use **Edit Pixels** to change its art.

Choose **Map → Draw New**. Name the tile and draw on the 16 × 16 square or 32 × 16 diamond grid. Close Pixels, then tap or drag across the canvas to paint. Choose a tile in Map to open its settings. Each tile has its own settings. **Solid** blocks every side, **Platform** on square tiles lets you jump through from below, and **Scenery** lets you walk through it. With **Player - Free Movement**, platforms block movement from every side.

**Edit Pixels** changes every use of that tile across levels. **Duplicate tile** starts a separate design with the same pixels and settings. You can reset a built-in tile or delete a custom one. Undo restores erased tiles and their artwork.

## Make a top-down game

Try **Files → Garden Trail**. Choose **Background** and try Garden grass, Sand dunes, Shallows, Snowfield, Dungeon, Cabin floor, Space deck or Game board. These backgrounds scroll with the map and never block the player. Use **Map** for walls and paths. To move in four directions, give the player object the **Player - Free Movement** behaviour.

### Slide around obstacles

For top-down or isometric games, select the player and open **Edit Type Code**. Keep **Player - Free Movement** and choose **Add behaviour → Slide around obstacles** on the same type. Hold one direction near a corner. The player uses part of its movement to step sideways if a clear path is within four pixels. This works with map walls and solid objects, including diamond hitboxes. A wide wall still stops the player. Diagonal input and platform movement keep their usual controls. [See both behaviours together](docs/slide-around-obstacles.png).

If a player starts inside a wall or a solid object, the game gently moves them toward a clear edge, up to one pixel per physics tick. Walkers do the same inside solid map tiles. Recovery works automatically, even without the slide behaviour.

## Scroll in every direction

Tap **Game** above the map, select a level, then enter Width and Height in level properties. A faint grid shows each 16 × 16 tile. Use Pan to move the view or drag with two fingers. Pinch to zoom. The minimap shows where you are in a scrolling world. Choose Map to paint. With **Map → Erase tiles**, tap or drag to erase painted tiles. Objects and the backdrop stay in place. To remove an object, select it and tap Delete.

Choose **Background** to apply a scene preset to this level. Existing custom layer mixes are preserved until you choose a new preset. To adjust individual layers, open the classic editor from Files.

Use Add property on a game, level or object to give it a number, text or a yes/no value. To remove a custom property, choose **Edit → Delete → Delete property**. For a type, this removes the value on every instance too. Undo brings those values back. Update any Python that refers to the deleted name. Two optional Game numbers have automatic rules. Collect adds points to `stars`. Hazards and falls cost one `shields`, and healing pickups restore them. Reaching zero ends the run. Both numbers appear during play when present. Other properties are available to your code. Try Python events with the keyboard or screen controls. During play choose Replay to read recent activity, or add a log call in Python. Script errors link to their source line when available.

## Make an object chase the player

Select a Slime or Security Bot on the map. In **Edit Type Code → Add behaviour** choose **Walk towards player** to replace Patrol. Set Speed in pixels per second. In a platformer, the walker lands on the ground and turns towards the player. It stops at a wall or ledge and cannot jump. In a top-down game it moves on both axes and stops at solid tiles. It follows the player directly, so it can get stuck behind obstacles.

Choose **Move towards player** to cross gaps and pass through walls. Both choices keep other behaviours such as Hazard and Stomp. Use **Pin to screen** for buttons or labels that stay in place as the map scrolls. Leave it off for objects that move around the map. The level needs a Player or Explorer. In Python use `on_touch(self, other)` to react to contact. Check Replay to see why a walker stopped.

## Playtest starters

Choose Files to create an editable starter or use a direct link. Direct links reopen that browser’s saved example. Files creates a fresh copy. Tap Play to start and Stop to edit.

- [Outpost Dash](https://studio.game-creator-4gb.pages.dev/?starter=outpost) · Hold right to reach the gate. Try Z to fire. Select Bouncing Pad to change its power in Behaviours. Open Power Cell → Python to see a custom collision.
- [Mini Sudoku](https://studio.game-creator-4gb.pages.dev/?starter=sudoku) · Tap teal squares to cycle 1–4 and blank. Open Square → Python to see how every copy sends its own position and value.
- [Honey Run](https://studio-dev.game-creator-4gb.pages.dev/?starter=honey) · Guide the bunny through the hedges and collect all 12 jars. Every third jar freezes the bees for three seconds. Try changing the freeze duration in Honey. [Screenshot](docs/honey.png)
- [Orbit Salvage](https://studio-dev.game-creator-4gb.pages.dev/?starter=orbit) · Turn with Left and Right, thrust with Up and brake with Down or B (X). Fire with A (Z). Break the four rocks and steer into the purple cores. Edit Shuttle to change the thrust. [Screenshot](docs/orbit.png)
- [Sky Orchard](https://studio-dev.game-creator-4gb.pages.dev/?starter=orchard) · Move the frog left and right. Hold A (Z) to fire seeds. Hold B (X) to catch falling apples and restore baskets. Clear all ten rays before they descend. Edit Sky Ray to change the flight pattern. [Screenshot](docs/orchard.png)
- [Star Sweep](https://studio.game-creator-4gb.pages.dev/?starter=sweep) · Fly to catch three stars. Tap Z to blast rocks and tap the satellite to reverse it. Choose Star in Objects to try Drift. Change how fast it moves or what happens at the level edge. Open Levels → Python to adjust how often rocks fall.
- [Relay Hunt](https://studio.game-creator-4gb.pages.dev/?starter=relay) · Collect five crystals. Each one resets the clock and changes position.
- [Signal Shift](https://studio.game-creator-4gb.pages.dev/?starter=signals) · Repeat the sequence on a static screen using taps, Z or X.
- [Cozy Cats](https://studio.game-creator-4gb.pages.dev/?starter=cats) and [Garden Trail](https://studio.game-creator-4gb.pages.dev/?starter=garden) · Try different player movement and collision rules.

[The tutorial comparison and playtest notes](docs/tutorials.md) cover the GameMaker and MakeCode Arcade concepts exercised in these examples.

## Edit properties and code

Tap **Game** or the game name for game properties. Tap **Level** beside **Game** for the current level’s settings, or tap an object on the map for that instance. Closing properties returns to Game. Level properties list every instance in that level. See [Property panel conventions](docs/properties.md) for the shared layout and checks. The object type lists property names and data types, along with the instances of that type in the current level. Select one to edit its position, direction and custom values. Tap the type name for shared settings or use **Edit Type Code** or **Edit Type Pixels** to open its editor directly. Closing it returns to that instance unless you select another sheet. **Duplicate** creates another instance of the same type.

On the code sheet, **Add behaviour** offers movement, touch effects and other presets. Before replacing a movement, the editor shows which behaviours will stay. A Security Bot can have Patrol, Hazard and Stomp together. These settings and their values belong to the type. Opening an older project preserves saved per-instance behaviour values. Editing a setting on the type replaces that value everywhere and can be undone.

Game, level and object type properties have **Edit Code**. Object types with artwork and map tiles have **Edit Pixels**. Each editor replaces the map. The properties stay on the right. Use **×** to return to the map. In Files, the classic editor remains available for older workflows. Both layouts use the same local projects and backups.

During a playtest, tap **Replay** to stop the game and open the full recording. **Stop** returns to the editor. Use **Replay** in the editor toolbar to see the last run. Press Play or Pause, or drag the time slider. Tap an event to pause there. Property changes use **Game**, the level name or the instance name to show whose value changed. A touch, its behaviour and the resulting property changes appear together. Tap the contact to inspect both objects. Tap either name to follow just that copy. Tap the game picture to clear the selection and restore the recorded camera.

Use **Show code** on a recorded event to see the matching preset or Python handler. Close the sheet to return to the paused replay. If the code has changed, run the game again to refresh the links. The replay keeps your latest playtest in this tab. Starting another run replaces it. Changing projects or reloading clears it. An error with a line number can take you back to Python.

Each placed copy has a number in its level, such as Cat 1 and Cat 2. Change Instance name to give one copy a name like Blue Cat. Read it with `self.instance_name`. Its object type is Cat. Use `self.type_name` for the shared type name and `level.create()` to make a new instance. The play log shows the copy's picture, name, action and, where available, the event or settings that explain it.

Select an object type and choose **Duplicate type** to make an independent copy with its own artwork, properties, behaviours and Python. Existing instances stay with the original. Place the new type from **Object**.

**Object** lists the types in your game, including scripted objects that appear during play. **Library** opens the full collection. Choose a type and press Done without placing it to keep it available for later.

## Keyboard shortcuts

Press Ctrl or Command with Enter to run a level, or add Shift to play from the start. Escape stops play or returns to the map. V selects, H moves the map and E erases. Arrow keys nudge a selected instance and Shift moves ten pixels. Use Ctrl or Command with C, V or D to copy, paste or duplicate. Delete removes the selected instance. Ctrl or Command with Z undoes, Shift Z redoes. Project edits save automatically. In Python, Tab and Shift+Tab indent and unindent. Ctrl or Command with Shift+F searches methods.

Choose an object, level or Game to edit Python. The editor keeps one horizontal line for each line of Python. Events receive `self` first. For instance, `on_touch(self, other)` receives the two objects. Named timers use `on_timer(self, timer)`. Messages use `on_message(self, message, value)`. Call `play_sound("jump")` or `show_message("Go!")` directly. See the [Python guide](docs/python.md) for examples.

### Individual objects

On an object type, turn on **Instances can have code**. Buttons start with this on. Turning it off keeps existing scripts and pauses them. Select a placed object, then choose **Edit Instance Code** to add events for just that copy. Open **Shared code** to see the type's events. For example, let every button play a sound when tapped and let only Play open the first level. The shared handlers run first, then the instance's own handlers, with the same `self`. Duplicate copies the instance's script. Behaviours belong to the type.

Use **Stacking order** on an instance to move it one place or all the way to the front or back of its layer. The order affects drawing and which overlapping object receives a tap. It preserves positions, event order and instance numbers.

Enable **Solid** on the object type to block the moving player. The player can slide along the sides or stand on top. Set `self.solid = False` to open a gate during play. A solid screen button does not block the game world.

### Make an isometric game

Try **Files → Little Farm**, **Dream Room** or **Crystal Village**. Use the Map menu to mix both tile shapes in any level.

- Choose **Map → Diamond**. Each row starts halfway across the previous row. Switch to **Square** to paint square tiles. Both kinds stay on the same map. New tiles go on top. A tile disappears when all its painted pixels are covered. **Select** or **Erase tiles** picks the visible tile under your finger, even through a transparent corner. Change the X or Y of one **Tile Instance**, or tap its **Type** row to change them all.
- Diamond maps use automatic drawing order by default. Walk around a tree to see the player pass behind it and then in front. At equal depth on the same layer, the lower edge of the hitbox appears in front. For sloping walls, the editor checks the edge where the objects overlap.
- **Object → Library** has Platform, Top down, Isometric and All filters. Try a tree, cottage or planter. Place and drag objects freely on either grid.
- Choose **Solid** on a diamond tile to block the player along its sloping edges. **Tile shape** makes a copy in the other shape and preserves the original. For objects, open **Physics** in type properties. **Solid** blocks the player and **Gravity** pulls the object down. Choose **Edit Type Pixels → Hitbox** and use **Paint** or **Erase**. Red pixels touch other objects. Brush size works in both modes. Use **Clear** to start empty. All instances and frames of this type share the mask. Close Pixels when finished.
- Select an instance and set **Scale** under **Appearance**. Try 50% for half size or 200% for double. In Python, these are 0.5 and 2. The picture and hitbox resize together around the bottom centre. Other instances keep their sizes.
- Give the player **Player - Free Movement**. Right always increases `x` and down always increases `y`. Look at the farmer’s Python to see how each key chooses a numbered frame. In Dream Room, tap the chair to turn it.
- Use **Depth** on an instance or set `self.z` in Python. Within a layer higher numbers always draw in front. Changing Z leaves the picture and hitbox in place.

**Opening an older isometric project?** Export a backup first. The editor converts the old view to pixel positions and recovers a second painted map as an extra level. Check scripts that use fixed coordinates or Z for height. Check that walls are set to **Solid**.
