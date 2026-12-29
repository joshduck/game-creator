# Design decisions

These are contracts for the editor and runtime. Track implementation separately in the delivery plan.

## Game → Level → Object

Game owns project-wide definitions, global properties, and ordered levels. The first level opens the game. A Level owns its properties, local placements, terrain and cameras. A title screen is a level. World layers scroll, screen layers use anchors for controls, text, buttons and property displays. Terrain is painted collision and tile data. Every placeable sprite is an object, including scenery. An object can combine one movement role with multiple independent touch behaviors. Older Decoration entries become Still objects on load.

Every new object creates a reusable definition with a stable ID, art reference, property defaults, behavior configuration and one Python script. A placement stores its own ID, definition ID, transform and explicit overrides. Renames and cross-level paste preserve identity of the definition. Duplicate shares the type. A numbered instance exposes position, orientation, screen placement and custom property overrides. Behaviour selection, movement settings, touch effects, art and Python belong to the type. Preserve existing saved overrides when opening a project. When a shared behaviour value is edited, remove older overrides of that key in the same undo step. Do not copy script text per placement.

Declare number, text and boolean properties on any scope. Reject names that shadow API members. Instantiate fresh values from defaults plus overrides before start events. A slime with five hearts keeps that override even when other slimes have three. Running code can change a value without changing the design. Level changes reset local state. Cross-level state lives on Game or in explicitly persistent objects matched by ID. Prevent duplicate players on entry. Playtesting always uses an isolated snapshot.

## When to call and when to send

A function call is immediate and can return a value. Prefer it for a known operation like jumping or asking about the ground. Behaviors contribute methods and events with collision checks on names. Only objects with the relevant behavior offer jump. Hearts are a learner property. Keep platformer knowledge out of the base object API.

Script version 6 passes the receiver explicitly as the first event argument. Built-in events have fixed names. Broadcasts and timer expiries deliver data to `on_message(self, message, value)`. A message never chooses an event by name in a new project. Ordinary Python functions handle immediate local calls. `show_message` and `play_sound` are standalone functions. Saved versions 1–5 retain their older event calling convention and methods without rewriting user code.

A message schedules a handler call. Use it when the sender should be able to finish even if nobody listens. Broadcasts reach listeners on Game, the current Level and its instances. Scripts through version 5 retain their original directed sends and object-only broadcasts. No implicit bubbling or cross-level delivery. Show the sender, event name, value and receivers in the debugger. Example scripts for two different scopes follow.

```python
# Player object. The script can read and change the hearts property.
def on_collision(self, other):
    if other.name == "Fish":
        level.broadcast("fish_bonus", self.hearts)
```

```python
# Game. The runtime binds self to the current receiver.
def on_message(self, message, value):
    if message == "fish_bonus":
        self.stars += value
```

Dispatch in FIFO order at the next simulation tick, with receivers in stable creation order. Snapshot recipients and simple payloads on send. Drop deleted targets and stale level generations. New sends wait for the following tick. Stop and explain event storms with a trace and a bounded backlog. Resolve competing transitions once per tick. Trigger collision entry once per contact. Test ordering, level changes, missing listeners and cycles. Compile shared code once and keep each receiver's state isolated.

## Runtime boundaries and scale

The default entry loads the editor in `src/workspace`. The game toolbar, map tools, inspector, editors and replay share a project session. The classic layout at `/?classic=1` uses the same project storage and runtime. Experiments reuse workspace components with their own entry points and isolated storage. Keep experimental seeds, feedback and runtime substitutions out of the live application.

React and TypeScript own editor tools, commands and inspectors. Rust owns portable fixed-step simulation and spatial queries. WebAssembly is a browser adapter. Pass input and compact batches of visible transforms across that boundary. Avoid a React node, Python callback or physics body for every decorative tile. Use sparse chunks, cached atlases, indexed listeners and sleeping distant actors where semantics allow. Timers and explicitly global events must still work offscreen. Load levels and art on demand.

Target 60 Hz on an approximately three-year-old iPad. Track cold and warm startup, input latency, p95 frame time, visible and total objects, resident assets, memory pressure and restart time. Test sparse worlds up to 100,000 placements, a dense visible group, Python fan-out and repeated level switches separately. These are workloads, never project caps. Report what each test actually simulates. Fixed-step catch-up must be bounded after backgrounding. A desktop browser run cannot certify tablet performance.

Compare MicroPython WASM and Pyodide on the same scripts before adopting one. Measure compatibility, payload, cold start, memory and event throughput. Batch Python events. Avoid per-frame interpreter work for idle objects. Provide a small allowlisted API with typed data. Run scripts in a terminable worker inside an isolated, network-restricted execution context without privileged browser bindings. Workers alone can access storage and network. Limit resources, validate messages, terminate runaway code and restore a playable snapshot. Never execute imported Python automatically.

## Durable projects

Separate design, play session and saved progress. Use a versioned JSON manifest with stable IDs and relative asset references. Bundle manifest, UTF-8 Python files and original assets in a .gamestudio ZIP. Bound decompression and reject unsafe paths, unsupported versions or broken references before importing a new copy. Test round trips and migrations against fixtures.

Commit autosaves atomically in IndexedDB. Keep previous known-good snapshots, request persistent storage where available and visibly report quota failures. Never claim a successful save without transaction completion. Safari may evict data. Offer explicit export to Files and import on every platform. Where filesystem handles are supported, reopen with permission, detect competing edits and preserve both versions on conflict. Keep storage adapters independent of a future sync provider. Cache app assets for offline use separately from projects.

Open existing projects without rewriting them. Checkpoint the original on the first edit. Preserve optional format additions and reject unsupported versions before writing. Keep secondary recovery files in origin-private storage when available. The local database and private files share a site boundary. For a browser or domain change use the [portable library backup](projects.md#back-up-to-icloud-drive). Validate the complete library and import as new projects in one transaction.

## Replay a playtest

Only the editor records a run. A replay holds the original editor revision, each level visit, initial values and changes by copy ID. A 60 Hz tick index spans visits. Replay reads recorded data without executing Python, making sounds, running physics or changing a project. The inspector shows end-of-tick values. Repeated writes to one property in the same tick share a sample. Visits keep separate camera and sprite state. The editor discards the recording on project change or reload. Backups and exported games contain no recordings.

The live log and replay group events with the same cause on the same tick. The Python bridge returns that cause with each command. Two contacts in one tick stay separate. The live log keeps 200 entries. The replay retains the most recent 2,000 events plus up to 200 between trims. Property changes last for the full run. Movement is recorded only when positions change. Above 400,000 samples, progressively thin paths, preserving their endpoints. A long, busy game can show coarser movement. This budget covers motion, not total memory. More spawned copies, visits and property writes still cost memory.

### Event sheets

The main editor reads top-level handlers from each owner’s saved Python. CodeMirror renders the event controls over one-line decorators and protects the generated definition. Changing events rewrites the header and keeps the body. The sheet has no separate state to migrate or reconcile during undo or project import.

`@touch("object-id")` filters by stable type ID, with `"*"` for any type. `@timer(0.5)` repeats in simulation time. Each instance registers its functions during script initialization so multiple definitions with the same name run independently. Numeric timer slots are distinct from named message timers. The runtime rebuilds registrations on level changes. Older collision and second handlers retain their original dispatch.

### Converting built-in rules

Conversion emits editable Python into the owning type’s sheet in a single undo step. It removes the automatic contact effects together so a successful stomp can return before damage. The generated code checks the player, changes the project’s own properties, plays effects and controls lifetime. The engine still provides basic spatial operations and tile collisions. Converted players retain camera and physics ownership, with Python supplying velocity. Drift keeps velocity integration in physics and uses on_edge for the scripted response. Older converted drifters keep their own integration. Player movement listens to key events. Walking checks the path in on_update. Conversion does not pass behaviour names to a runtime dispatcher.

### Player selection

The player presets claim the first available player slot in Start. A converted type keeps its physics role but owns the Python assignment, so deleting that line removes its claim. A saved controller ID still selects its original instance. The editor predicts the initial player for suggestions. During play, assigning level.player updates the Python alias in every scope and moves camera and control ownership. A missing player is false in a condition, returns the caller's coordinates to a pursuer and never participates in contact dispatch.

### Flat maps and drawing order

The editor, runtime, Python and replay share screen-aligned world pixels. Level.grid provides the initial tile palette. The Map menu switches palettes without changing the level. Objects move freely. Tile painting selects the cell containing the pointer.

One sparse `ground` map keeps the original square keys and a separate numeric range for 32 × 16 stamps. A stamp stores its horizontal centre and top. Rows are 8 pixels apart and alternate a 16 pixel horizontal offset. The renderer finds visible rows, sorts by paint order and blits the original artwork. Changing grid leaves existing tiles and objects alone. Solid diamond tiles use the existing convex obstacle solver with the native diamond outline. Only tiles in reach of the player enter the solver. Python movement tests query the same outline by grid location.

On import, projected maps convert once to pixel positions. A nonempty alternate map becomes a separate level with fresh instance IDs. The camera retains the old opening centre if there is no player. Custom square artwork is centred unchanged in a wide tile when needed. User Python is preserved, so check literal coordinates, Z and any former reliance on diamond tile walls.

A type shares one hitbox across its frames. An absent shape means the full picture. Older convex outlines keep their original geometry until painted. A mask stores binary rows in sprite coordinates. The editor merges adjacent pixels into rectangles and caches the decomposition. Each part follows flips, rotation and instance scale. An empty mask disables object contact. The editor still selects the picture. Player contact includes the boundary, while other pairs need positive overlap. Rust clips player motion against each solid part using separating axes. The platform tile controller scales its own movement probes separately. Python receives the same transformed parts for point and object tests.

Within each drawing layer, higher `z` draws in front. Automatic order starts with the lowest transformed hitbox edge at equal Depth. It compares sloping edges at the midpoint of shared horizontal coverage, then draws dependencies first. Saved stack ranks break ties. Screen elements keep manual stacking at equal Z. Rendering and hit testing follow the same order without changing event dispatch order. All frames use one-based numbers and the sample Python chooses the picture explicitly.

### Map placement and replay

The sparse ground map keeps old cell keys. A missing paint order uses the original row ordering. New paint records a serial per placement. A free tile stores its top left and width separately so exact pixel positions and partly covered tiles can coexist at a grid location. Picking tests alpha. Painting discards a neighbour only when newer opaque pixels together cover it. Runtime changes stay on the play copy and replay reapplies paint operations by time. The log folds consecutive matching rows for the same participants without deleting timestamps.

A free placement uses a key above all regular cells and must have a matching position and artwork width. Loading drops unused placement metadata and restores a missing paint counter from the greatest saved order or free placement. Repeating the most recent placement at the same position in Python leaves collisions and replay unchanged. Replay records changes in player ownership separately from the camera so a rewind can restore the previous player.

### Live artwork and replay source links

The main workspace stores a drawing target by identity and reads artwork from the current project revision. A completed stroke, frame operation or hitbox edit is a single undoable project edit. The selected tool, ink, frame and clipboard stay local. A mask-only change keeps built-in animation data intact. The classic layout and experiments retain explicit artwork saving.

During editor play, the interpreter records the receiver, scope and callback index for each handler. The bridge maps each slot to its source in the expanded play copy, using the generated line ranges to link presets and subtracting their length for the author's Python. Repeated handlers can therefore link to different places. The destination travels with the cause of a change even when the command writes to another object. Navigation pauses playback and keeps the existing recording mounted. Deleted or changed scripts require another run for fresh links. Source locations stay out of saved projects.
