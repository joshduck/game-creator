# Projects, version 1

A .gamestudio project is a stored ZIP containing game.json and optional scripts/<id>.py entries. A new import gets its own project ID. Built-in art uses stable identifiers, custom art uses 24 × 24 hexadecimal colors with empty strings for transparent pixels. Props are plain numbers, strings or booleans. Validate schema, identity and placement references before switching the open project. The editor limits imported archives to 32 MiB and rejects compressed entries, paths outside the format and duplicate names.

Coordinates are logical pixels measured from the upper left. Object positions refer to the center of their feet. Each level is 216 pixels tall and at least 384 wide. Screen placements stay relative to the viewport. Terrain keys encode column × 16 + row, with 16 pixel tiles.

The studio-projects database commits the current snapshot and a recent-project pointer atomically. It keeps up to ten prior snapshots at roughly minute intervals while editing. Recovering a snapshot creates a copy. The current revision timestamp guards against concurrent overwrites. A failed transaction should leave the project open for export. Keep snapshots before migrating. Browser storage can be evicted.
