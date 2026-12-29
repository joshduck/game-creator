# Projects, version 1

A .gamestudio project is a stored ZIP containing game.json and optional scripts/<id>.py entries. A new import gets its own project ID. Built-in art uses stable identifiers, custom art uses 24 × 24 hexadecimal colors with empty strings for transparent pixels. Props are plain numbers, strings or booleans. Validate schema, identity and placement references before switching the open project. The editor limits imported archives to 32 MiB and rejects compressed entries, paths outside the format and duplicate names.

Coordinates are logical pixels measured from the upper left. Object positions refer to the center of their feet. The viewport is 384 × 216. Levels can extend along both axes. Older saves without height open at 216. Screen placements stay relative to the viewport. Tiles are 16 pixels square. Rows below index 16 in numeric order keep the original column × 16 + row key. For row indices 16 and above use 16777216 + (row − 16) × 625000 + column. Use cell and decodeCell for conversions.

Map cells refer to a built-in tile name or a stable custom tile ID. Optional game-wide `tileTypes` entries hold a display name, a collision choice and custom artwork. A custom tile needs exactly 256 pixels in row order. An empty string is transparent. The collision choice applies to the full cell. Unmodified built-ins keep their existing appearance and physics.

New palette designs use stable custom tile IDs. Painting a design stores its 256 pixels and collision rule with the game in the same edit. Earlier editors can play these tiles. A top-down preset adds an optional `backdrop.floor` with a blank sky and no parallax layers. Older builds render the plain background and preserve the floor for the next time the game opens in a newer editor. Choosing a different preset replaces that background.

The editor draws the tile grid in world coordinates. Grid lines and the Snap to grid preference stay out of saved levels and exported games. Earlier projects may have a top-level `music` flag on each level. The editor ignores it on load and omits it when saving again. A custom property named `music` inside `props` still works. Keep the original backup if you need to open the project in an older build that required the flag.

The studio-projects database commits the current snapshot and a recent-project pointer atomically. Opening a saved game changes only the pointer. The first edit keeps the original snapshot before replacing it. Studio keeps up to ten prior snapshots, normally about a minute apart. Recovering a snapshot creates a copy. The current revision timestamp guards against concurrent overwrites. After a save conflict, choose Save a copy to keep both games.

An update may introduce optional fields on the game, a level, an object type, an instance or a tile definition. Preserve those fields through load, edit and export. Retired fields such as level music are removed explicitly. For a breaking change, introduce a new format version, migrate the supported older versions in memory and test both old and new files. A project or script version newer than this reader supports must leave the stored original intact. Keep the file and open it with an up-to-date editor.

The project format has a separate optional `scriptVersion`. New projects use version 6. Events take an explicit first argument called `self`. Timers and broadcasts deliver a name and optional data through `on_message(self, message, value)`. Sound and onscreen text are standalone functions. Older scripts keep their previous calling conventions. Versions 1–3 retain delivery of the old `on_collect` event. In new games use `on_collision(self, other)` on the pickup. Projects from before version 2 can still end a game with the former single-call result API. Projects from before version 3 can still run their original Python behavior calls. The editor upgrades the exact unchanged example scripts for Security Bot and Bouncing Pad to visual settings. It leaves custom scripts intact.

Game, level and object properties keep their starting values in `props`. A Game number named `stars` or `shields` opts into the corresponding pickup or damage rule and appears in play. The property dialog only asks for the name, type and value. The optional `propertySettings` field stores earlier rules and project-specific labels. Earlier games keep their chosen labels and links. The old opening level moves to the front on load. Subsequent edits keep `entry` equal to the first level ID for compatibility. Reordering preserves named and ID-based destinations. Next follows the new order.

## File sync and standalone games

Use Files → Keep a copy → Back up project for a portable backup, including on iPad. Import always creates a copy. On browsers with the File System Access API, Link new file saves subsequent edits to a chosen file as well. Open & sync reads a local file as a new working copy and links edits back to it. Handles stay in IndexedDB. The last working project reopens automatically. Devices may require renewed permission.

Use a folder synced by the operating system if you want an off-device copy. Before writing, Studio compares the modification time and size, plus a SHA-256 digest for files linked or written by this version. It verifies the written content before updating the link. Renew access with Resume sync. A mismatch pauses file writes and preserves local edits. To reconcile, export a local backup, unlink and open the external version separately. Another program could still write between the check and the save. Keep independent backups.

Export website downloads a file named after your game ending in -website.zip. It contains one index.html at the root. Upload the ZIP to a static host that accepts ZIPs, such as Cloudflare Pages Direct Upload. If the host takes a folder, extract the ZIP first. No build command or server is needed. Test the published link with Play game. It should start at the first level. The site works under a subfolder and includes all its own files. The host must allow JavaScript, WebAssembly and workers created from blobs.

Keep a separate editable backup. Website ZIPs and HTML files are for playing. Only the .gamestudio and .gamestudio.zip formats can be imported. All exports include the current project data, including code and unused objects. Check it before sharing publicly. Saved versions, file links and playtest recordings stay on your device.

Save playable game creates a playable HTML file with the project, Rust engine, interpreter and artwork embedded. It starts only after Play game. Only open shared HTML files from trusted sources. Some mobile file viewers block scripts. Use Safari and the web editor with project import on those devices.

Install the site from the browser or choose Share → Add to Home Screen in Safari. Open it online first and check Files for offline readiness. Only app files are precached. The browser checks each file against the build before installing an update. A partial deployment leaves the previous app available. Reopen online to retry. Close other Studio tabs and reopen to pick up a waiting update. Projects stay in IndexedDB, separate from the app cache. Each PR, device and browser has its own local projects.

## Back up to iCloud Drive

1. In Safari, visit [Game Studio](https://studio.game-creator-4gb.pages.dev/). If you want an icon, choose Share → Add to Home Screen before creating games. Keep using the same icon. A Home Screen app and a Safari tab can have separate local saves.
2. In Studio, choose Files → Keep a copy → Back up all games. For just the current game, use Save to Files. In the share sheet choose Save to Files → iCloud Drive and save the ZIP. If sharing is unavailable, move the downloaded ZIP or the single-game Back up project file from Downloads in the Files app.
3. Before switching to a different address, browser or device, make a fresh backup on the original site. Verify the file is in Files. At the new address choose Files → Open project file and select the unopened backup. Confirm to restore all games as editable copies. Check that your latest work is there before removing anything. On older builds without Back up all games, export each game separately.

Backups on iPad are manual. Save a new one after editing. Where supported, Ask browser to keep saves requests persistent local storage. It cannot protect against device loss or manually clearing browser data. Projects stay in this browser unless you explicitly export or link a file. If saving fails, cancel the warning before switching projects and export the current design first.

## Device recovery and library format

Where available, a worker writes a second local snapshot in the origin-private file system after edits settle. It keeps the latest two revisions per game. Files → Storage → Find recovery copies can retrieve a game even if the project database lost its record. These files share the site's storage and can disappear if the browser removes site data. An interrupted session may lack the newest recovery copy. A successful device save confirms the database write only.

A library backup is a stored .gamestudio.zip containing one games.json with format GameStudioLibrary, version 1 and a games array. It includes the latest editable game designs, custom art and Python. The active project is first. Version history, permissions, file links and playtests stay on the device. The limit is 1,000 games and 96 MiB per library. Studio validates the collection before restoring any game and stores all copies in one transaction. An incompatible game or a failed restore leaves the existing library intact.

### If a game won’t open

A newer or unreadable project stays on disk. The temporary game shown in its place stays unsaved, even after editing, undo or redo. Use **Files → Save a copy** to keep that work separately. A temporary connection failure can clear when you reopen Files. Avoid clearing browser data to troubleshoot.

If two tabs have the same project open, a stale tab cannot replace the newer revision. Choose Duplicate game before closing that tab. Reopen Files to refresh the list of saved versions.
