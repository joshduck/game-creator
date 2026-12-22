# Projects, version 1

A .gamestudio project is a stored ZIP containing game.json and optional scripts/<id>.py entries. A new import gets its own project ID. Built-in art uses stable identifiers, custom art uses 24 × 24 hexadecimal colors with empty strings for transparent pixels. Props are plain numbers, strings or booleans. Validate schema, identity and placement references before switching the open project. The editor limits imported archives to 32 MiB and rejects compressed entries, paths outside the format and duplicate names.

Coordinates are logical pixels measured from the upper left. Object positions refer to the center of their feet. The viewport is 384 × 216. Levels can extend along both axes. Older saves without height open at 216. Screen placements stay relative to the viewport. Tiles are 16 pixels square. Rows below index 16 in numeric order keep the original column × 16 + row key. For row indices 16 and above use 16777216 + (row − 16) × 625000 + column. Use cell and decodeCell for conversions.

Map cells refer to a built-in tile name or a stable custom tile ID. Optional game-wide `tileTypes` entries hold a display name, a collision choice and custom artwork. A custom tile needs exactly 256 pixels in row order. An empty string is transparent. The collision choice applies to the full cell. Unmodified built-ins keep their existing appearance and physics.

The editor draws the tile grid in world coordinates. Grid lines and the Snap to grid preference stay out of saved levels and exported games. Earlier projects may have a top-level `music` flag on each level. The editor ignores it on load and omits it when saving again. A custom property named `music` inside `props` still works. Keep the original backup if you need to open the project in an older build that required the flag.

The studio-projects database commits the current snapshot and a recent-project pointer atomically. It keeps up to ten prior snapshots at roughly minute intervals while editing. Recovering a snapshot creates a copy. The current revision timestamp guards against concurrent overwrites. A failed transaction should leave the project open for export. Keep snapshots before migrating. Browser storage can be evicted.

The project format has a separate optional `scriptVersion`. New projects use version 4. Earlier games retain delivery of the old `on_collect` event. In new games use `on_collision(other)` on the pickup. Projects from before version 2 can still end a game with the former single-call result API. Projects from before version 3 can still run their original Python behavior calls. The editor upgrades the exact unchanged example scripts for Security Bot and Bouncing Pad to visual settings. It leaves custom scripts intact.

Game, level and object properties keep their starting values in `props`. An optional `propertySettings` entry supplies a play label or links a number to rewards or damage. Earlier games keep their chosen labels and links. The old opening level moves to the front on load. Subsequent edits keep `entry` equal to the first level ID for compatibility. Reordering preserves named and ID-based destinations. Next follows the new order.

## File sync and standalone games

Use Files → Export project for a portable backup, including on iPad. Import always creates a copy. On browsers with the File System Access API, Link new file saves subsequent edits to a chosen file as well. Open & sync reads a local file as a new working copy and links edits back to it. Handles stay in IndexedDB. The last working project reopens automatically. Devices may require renewed permission.

Use a folder synced by the operating system if you want an off-device copy. Before each write Studio checks file modification time and size. A mismatch pauses file writes and preserves local edits. To reconcile, export a local backup, unlink and open the external version separately. This check cannot detect replacements preserving both metadata fields or simultaneous writes in another program. Keep independent backups.

Export website downloads a file named after your game ending in -website.zip. It contains one index.html at the root. Upload the ZIP to a static host that accepts ZIPs, such as Cloudflare Pages Direct Upload. If the host takes a folder, extract the ZIP first. No build command or server is needed. Test the published link with Play game. It should start at the first level. The site works under a subfolder and includes all its own files. The host must allow JavaScript, WebAssembly and workers created from blobs.

Keep a separate editable backup. Website ZIPs and HTML files are for playing. Only the .gamestudio and .gamestudio.zip formats can be imported. All exports include the current project data, including code and unused objects. Check it before sharing publicly. Saved versions, file links and playtest recordings stay on your device.

Export game creates a playable HTML file with the project, Rust engine, interpreter and artwork embedded. It starts only after Play game. Only open shared HTML files from trusted sources. Some mobile file viewers block scripts. Use Safari and the web editor with project import on those devices.

Install the site from the browser or choose Share → Add to Home Screen in Safari. Open it online first and check Files for offline readiness. Only app files are precached. The browser checks each file against the build before installing an update. A partial deployment leaves the previous app available. Reopen online to retry. Close other Studio tabs and reopen to pick up a waiting update. Projects stay in IndexedDB, separate from the app cache. Each PR, device and browser has its own local projects.

## Back up to iCloud Drive

Open Files → Save to Files if the browser supports sharing ZIP files. In the device share sheet choose Save to Files, select iCloud Drive, choose a folder and save. The .gamestudio.zip contains the editable project, including Python and custom sprites. Leave the ZIP intact and use Import project to restore a separate copy. If the option is missing, choose Export project and move the .gamestudio download from Downloads to iCloud Drive in the Files app. The contents are identical. The browser cannot verify that the operating system finished uploading the file.

Backups on iPad are manual. Save a new one after editing. Where supported, Ask browser to keep saves requests persistent local storage. It cannot protect against device loss or manually clearing browser data. Projects stay in this browser unless you explicitly export or link a file. If saving fails, cancel the warning before switching projects and export the current design first.
