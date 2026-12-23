# Studio Lab round five

Open `/ux5/` for the comparison. Both versions use the repeated stamp interaction from Round 4B. Use A and B on the game bar to switch without losing a selection, the current level or undo history. They share a local experiment database prefixed with `tool-shelf-v1-`. The primary editor and earlier demos keep their own projects.

- **A · Flyout** opens a compact palette over the map. Choose an object or tile to close it and start stamping or painting.
- **B · Tool bar** keeps a horizontal palette directly under the map tools. Change types between taps. Scroll sideways through longer lists. Draw New and Library stay available beside the object list.

The full-width game bar shows the game name, save status, file actions, Undo, Redo, replay and play controls. The canvas column starts with the level picker, Pan, Select, + Add, Map, Erase and Background. The picker opens, adds and reorders levels. Select a level to change its dimensions, make a copy or delete it in properties.

## Compare the two menus

1. Pick a star on the map, tap **+ Star** and place a trail. Aim with the translucent stamp using a mouse or by holding and sliding a finger. Switch to the gem using the arrow or the open palette. Tap Done.
2. Try Map, choose a tile, paint and erase. The preview follows the tile grid. Erase highlights the target in red. Tap Undo.
3. Tap an instance and use **Edit Code** or **Edit Pixels** in properties. Code and art belong to the type. Use × to return. Games and levels have code. Tiles have pixels.
4. Change the order of two levels and open one. Change Width, copy it and run Play level. Switch menus and repeat.

Build with `npm run build` and serve with `npm run preview`. After an initial build use `npm run shelf-lab` for this experiment alone. Run `npx playwright test tests/shelf-lab.spec.ts` for targeted checks or `npm run check` for the whole project. This lab reuses the previous labs’ editor, game runtime and original artwork, and runs after the main offline manifest is generated.
