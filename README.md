# Game Studio

A touch-first 2D game maker for learning Python by building games. Start with a blank canvas or remix a Cozy Cats level. A playable platformer should need no code. Code should let you change the rules.

**Open Game Studio** to edit Cozy Cats or start with Files → Blank game. Tap an object, then tap the canvas. Select it to edit this placement or every copy. Paint terrain, add levels, undo changes and export a .gamestudio backup in Files. Autosave is local to each site and browser.

Open the [performance lab](https://studio-dev.game-creator-4gb.pages.dev/?lab) to play Sunny Meadow using the arrow keys and Space or the on-screen controls. Collect stars, switch level size, scrub to the far end or add 400 butterflies. Read [how the measurements work](docs/performance.md). See the [delivery plan](docs/product.md).

## Work locally

Use Node 24, npm and rustup. The pinned toolchain includes WebAssembly, rustfmt and Clippy. From this checkout run

```sh
npm ci
npx playwright install --with-deps chromium webkit
npm run dev
```

Run `npm run engine` after editing Rust during development. Run `npm run check` to lint, run tests, type-check, bundle and exercise the production build in desktop Chromium and touch WebKit. With only system Chromium available, use `CHROMIUM_PATH=/usr/bin/chromium npm run check` for both viewport sizes. Report the substitution. WebKit emulation cannot validate a real iPad's keyboard, memory limits or speed.

Read [AGENTS.md](AGENTS.md), [the PR workflow](CONTRIBUTING.md), [product and design](docs/product.md) and [engine decisions](docs/architecture.md) before implementing a change.

## Play your project

Play level starts the selected level. Play from start begins at the first level in the list. Each run gets a fresh copy of the design. Use the arrow keys or WASD, Space to jump, or hold two on-screen controls together. Stop to return to editing. Select the expand icon for a larger play area.

Choose Files → Cozy Cats for the latest adventure. It includes title and victory screens, three worlds, enemies, pickups, springboards and checkpoints. The sound effects and pixel art are original. Existing saves keep their own levels when an updated starter ships.

Use the shared behavior selector to switch a cat from Player (platformer) to Explorer (free movement). The first player in a level receives controls. Rock stops movement, while grass, wood and clouds support jumping from below. On a Door or Button choose a named destination or Next level. Use the screen layer for a fixed title or button. Mark the player persistent to carry property values between levels with the same player definition.

Read [Your first script](docs/python.md) for examples, supported events and runtime boundaries.

## Flip or turn an object

Choose a placed object on the map. In **Flip & rotate** use **Left/right**, **Up/down** or **Turn 90°**. X and Y stay at the bottom centre. Choose **Use type’s direction** to remove the override. Select the object type to change the default for all copies without overrides. Edit artwork still opens the original pixels. Play, replay and exported games use the same orientation. The Player and Explorer keep their standard movement hitbox.

## Make your own art

Choose **Create new** in Objects. Paint on the 24 × 24 grid or import a PNG, JPEG or WebP. Copy the current frame and edit the new one to animate. Save artwork, then tap the level to place it. Select a placement → Edit Type → Edit artwork to change all copies. Make unique first to keep a separate design.

Files → Garden Trail is a top-down starter using the same engine and object system. Explore with four directional buttons instead of gravity and jumping. Find the fish and reach the door.

See [the native motion interface](native/README.md) to build Rust libraries for iOS devices and Apple silicon simulators.

## Build your first platformer

Open Files → Blank game. In Objects → Add from library, choose Cat, tap the canvas to place it and choose Add grass floor. Add Star from the library. Select Game → Add property and create a number called `stars`. Pick up a Star to raise it. Add a second number, `shields`, starting at 3 if you want the player to survive three hits.

Choose Cat in Objects, then Python → + Event → `on_jump(self)`. Replace the sound line with `game.stars += 2`, keeping the four spaces at the start. Press Run and jump.

Open Game → Touch controls to move or enlarge the buttons. Choose Levels to reorder scenes with Move up and Move down. In a game with several levels, Play level tests the selected level. Play from start and exported games begin at the top of the list. With a single level, just choose Play.

In **Files**, choose a download for what you want to do.

| Goal            | Choose         | Use the file                                                                                                      |
| --------------- | -------------- | ----------------------------------------------------------------------------------------------------------------- |
| Keep editing    | Export project | Open the .gamestudio backup with Import project.                                                                  |
| Play offline    | Export game    | Open the HTML in a browser that runs local files.                                                                 |
| Share a website | Export website | Upload the ZIP to a static website host. If it asks for a folder, unzip it and choose the folder with index.html. |

Test with **Play from start** before sharing. All downloads include artwork and Python code. Check for private details first. Game Studio does not publish files for you.

For iPad backups, use Files → Save to Files and choose iCloud Drive. If Safari only offers downloads, choose Export project and move the download in the Files app. See [backups and recovery](docs/projects.md) before changing devices.

## Cozy Cats library

Use Category in Objects → Add from library to pick a family or search across the library by name or behavior. Built-in art uses whole pixels and transparent silhouettes at the exact size drawn in the level. Pixel Studio creates new art on a 24 × 24 grid and keeps the native size of existing sprites, including all animation frames. Older projects gain missing designs when opened, while existing definitions, placements and edits keep their IDs. The artwork in src/pack is original to Game Studio.

## Draw map tiles

Choose **Map → Create new**. Name the tile and draw on the 16 × 16 grid. Choose **Save tile**, then tap or drag across the canvas to paint. Select a tile in the palette or use Select to pick a painted tile. Each tile has its own settings. **Solid** blocks every side, **Platform** lets you jump through from below, and **Scenery** lets you walk through it. In a top-down level, platforms are solid.

**Edit artwork** changes every use of that tile across levels. **Copy tile** starts a separate design with the same pixels and settings. You can reset a built-in tile or delete a custom one. Undo restores erased tiles and their artwork.

## Scroll in every direction

Choose Levels and select a level on the left. In Level settings on the right, enter Width and Height. A faint grid shows each 16 × 16 tile while editing. Enable Snap to grid to align objects with it. The grid disappears during play. Use the hand tool, a two-finger drag at 100% or the scroll bars to travel around the map. A mini-map appears at the top right as you scroll or zoom. Its white box marks the part you can see. Choose Hand (H) to keep it open and tap or drag there to jump around. Switch tools to edit underneath it. The camera follows the player on both axes. The screen layer stays pinned to the viewport. Pause to see the player and camera coordinates. Try climbing Sunset Grove on springs or walking all four directions in Garden Trail.

Tap an object in the library to see its behaviors before placing it. Add behaviour → Patrol makes it walk back and forth. Add Hazard too to hurt the player on contact. Remove just Hazard to keep a friendly moving object. Select a numbered copy in the sidebar or tap it on the map to set its position and override default properties. Reset an override to follow the type again. Open **Edit Type** for artwork, behaviors, code and default values shared across levels. Choose **Back to** to return to that copy. Select a placed object and choose Make unique to change it independently. Choose Python to see the selected object's events and code. Use `on_collision(self, other)` to react to a touch in Python. Remove any built-in touch behaviours you no longer want.

Open Backdrops to choose a scene. Search by scene or layer name. Try Village with the windmill and cottage, Ruins with the rune gate, Wilds with a waterfall, Space with the rover, Foundry with Security Bot, Crystal cave with amethyst, Volcano with lava vents or Lagoon with the canoe. The eight scenes and their 24 original layers are drawn in `src/pack/scenes.ts`. Mix layers lets each level combine a sky, a far scene, a near scene and a repeating picture. Choose anything you drew in Objects. Change its size, height, spacing and scroll speed. Background pictures are visual only. Paint platforms in Map.

Use Add property on a game, level or object to give it a number, text or a yes/no value. Two optional Game numbers have automatic rules. Collect adds points to `stars`. Hazards and falls cost one `shields`, and healing pickups restore them. Reaching zero ends the run. Both numbers appear during play when present. Other properties are available to your code. Try Python events with the keyboard or screen controls. During play choose What happened? to read recent activity, or add a log call in Python. Script errors link to their source line when available.

## Make an object chase the player

Select Slime or Security Bot under Objects. In Add behaviour choose **Walk towards player** to replace Patrol. Set Speed in pixels per second. In a platformer, the walker lands on the ground and turns towards the player. It stops at a wall or ledge and cannot jump. In a top-down game it moves on both axes and stops at solid tiles. It follows the player directly, so it can get stuck behind obstacles.

Choose **Fly towards player** to cross gaps and pass through walls. Both choices keep other behaviours such as Hazard and Stomp. Turn off Screen layer on a placed copy to let it move. The level needs a Player or Explorer. In Python use `self.speed` to change speed or `on_collision(self, other)` to react to contact. Check Log to see why a walker stopped.

## Playtest starters

Choose Files to create an editable starter or use a direct link. Direct links reopen that browser’s saved example. Files creates a fresh copy. Tap Play to start and Stop to edit.

- [Outpost Dash](https://studio-dev.game-creator-4gb.pages.dev/?starter=outpost) · Hold right to reach the gate. Try Z to fire. Select Bouncing Pad to change its power in Behaviours. Open Power Cell → Python to see a custom collision.
- [Mini Sudoku](https://studio-dev.game-creator-4gb.pages.dev/?starter=sudoku) · Tap teal squares to cycle 1–4 and blank. Open Square → Python to see how every copy sends its own position and value.
- [Star Sweep](https://studio-dev.game-creator-4gb.pages.dev/?starter=sweep) · Fly to catch three stars. Tap Z to blast rocks and tap the satellite to reverse it. Choose Star in Objects to try Drift. Change how fast it moves or what happens at the level edge. Open Levels → Python to adjust how often rocks fall.
- [Relay Hunt](https://studio-dev.game-creator-4gb.pages.dev/?starter=relay) · Collect five crystals. Each one resets the clock and changes position.
- [Signal Shift](https://studio-dev.game-creator-4gb.pages.dev/?starter=signals) · Repeat the sequence on a static screen using taps, Z or X.
- [Cozy Cats](https://studio-dev.game-creator-4gb.pages.dev/?starter=cats) and [Garden Trail](https://studio-dev.game-creator-4gb.pages.dev/?starter=garden) · Try different player movement and collision rules.

[The tutorial comparison and playtest notes](docs/tutorials.md) cover the GameMaker and MakeCode Arcade concepts exercised in these examples.

## Edit properties and code

In Canvas, select Game or Levels. The right panel shows the selected name, Code and properties. Game properties are available in every level. Each level has its own values. Choose Open Python to edit that script, or tap an event in Code to jump to the matching line.

## Switch workspaces

Use Canvas, Python, Pixels and Log at the top. Tap an object before switching to Python or Pixels to work on it. Each view has one tab. The Python tab keeps the editor open while you check the level. In Pixels, the dot means there is an unfinished drawing. Switching tabs keeps it in memory. Choose Save artwork to include it in playtests and backups.

After playing, choose **Stop → Log** or **What happened? → Stop & open log**. Press Play or Pause, or drag the time slider. Tap an event to pause there. A touch, its behaviour and the resulting property changes appear together. Tap the contact to inspect both objects. Tap either name to follow just that copy. Tap the game picture to clear the selection and restore the recorded camera.

The replay keeps your latest playtest in this tab. Starting another run replaces it. Changing projects or reloading clears it. An error with a line number can take you back to Python.

Select an object name in the sidebar to see **Add behaviour**. Pick one movement and combine effects. A Security Bot can patrol, hurt the player on contact and let the player defeat it by jumping on top. Use **Edit Type** to change shared code or behaviours from a numbered copy. Choose **Make unique** first if you want it to have its own code and behaviours.

Each placed copy has a number in its level, such as Cat 1 and Cat 2. Its object type is Cat. Python still uses the shared name in `self.name`, collision checks and spawn calls. The play log shows the copy's picture, name, action and, where available, the event or settings that explain it.

Objects shows types used anywhere in this project, including scripted objects that appear during play. Choose a type to list numbered copies in this level. Select a copy to view its own position and settings. Edit Type changes the shared type. Add from library opens the full collection and lets you keep a type available without placing it.

## Keyboard shortcuts

Use 1–4 for Canvas, Python, Pixels and Log. Use Ctrl or Command with Enter to run, or Shift as well to start from the opening level. Escape stops play. In Canvas, V selects, H pans, E erases and G switches grid snapping. Arrow keys nudge the selected copy and Shift moves ten pixels. Use Ctrl or Command with C, X, V or D to copy, cut, paste or duplicate. Delete removes the selected copy. Ctrl or Command with Z undoes, Shift Z redoes and S saves a pixel draft. Project edits save automatically. In Python press Tab or Shift+Tab to indent or outdent. Use Ctrl or Command with Shift and F to search methods. Press Escape before Tab to leave the script with the keyboard.

Choose an object, level or Game to edit Python. The editor keeps one horizontal line for each line of Python. Events receive `self` first. For instance, `on_collision(self, other)` receives the two objects. Timers and messages use `on_message(self, message, value)`. Call `play_sound("jump")` or `show_message("Go!")` directly. See the [Python guide](docs/python.md) for examples.
