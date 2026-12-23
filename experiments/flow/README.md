# Studio Lab round six

Open `/ux6/` for the chosen flyout layout. It opens directly on the map and game properties. Saves use the separate `game-properties-v1-` browser database. Use Files to move projects between the different labs.

- Choose a level from game properties or the first map tool. Both support reordering and adding levels. Choose the game name or tap empty space with Select to return to game properties. Close properties for the tree.
- Move and Select act immediately. Object opens a picker every time, including when an instance is selected. Pick a type, tap several places to stamp, then choose Done. Map offers tiles and Background offers presets.
- An instance offers Edit type, Duplicate and Delete. Every instance of a type uses the same code and artwork. Choose Edit type to reach Edit Code and Edit Pixels. Games and levels have Edit Code. Tiles have Edit Pixels.
- Code and Pixels use the map area, keeping the properties panel in place. Close with × to return. An unfinished drawing can be reopened from the game bar.

Use `npm run build` and `npm run preview`. Rebuild just this lab with `npm run flow-lab`. The targeted checks are in `tests/flow-lab.spec.ts`. Run `npm run check` for all checks.
