# Studio Lab round four

Open `/ux4/` to choose a placement experiment. Each starts with its own copy of Island Run, a three-level project. Switch with A, B and C in the header. Saves stay in this browser, in a separate IndexedDB database per experiment.

## Compare adding stars

Select Star 1 on the map or select the Star type in the tree. The main half of **+ Add** becomes **+ Star**. Each new instance starts from the type defaults. Choose the arrow to switch types.

| Demo           | Tap + Star                                                                  | Try it                                                                 |
| -------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [A](./?demo=A) | Tap the map once. The new star becomes the selection.                       | Change that star’s points and check that the others keep their values. |
| [B](./?demo=B) | Tap several spots, then Done. The Star type stays selected.                 | Make a trail above a platform.                                         |
| [C](./?demo=C) | Place a star immediately near the selection or near the centre of the view. | Move it with a drag or choose Select → Move by tap.                    |

C checks for space around objects and tiles. If it cannot find a free spot, it waits for a tap. Drawing a new type and bringing one in from the library also let you pick its first position.

## Shared controls

- The level name opens a picker with thumbnails, ordering and level actions. Play game starts at the top of the list.
- **Pan**, **Select**, **+ Add**, **Map**, **Erase** and **Background** stay above the map. Map opens a tile picker. Tap or drag to paint. Tap an object or tile with Erase. When both overlap, the object goes first. Undo restores the last edit.
- The tree shows object types with their numbered instances. Select one to replace the tree with its properties. Close properties to bring the tree back. Edit type changes the shared behaviour cards.
- Python takes the place of the map. Close with × or Escape. The current selection stays open. Pixels also keeps an unfinished drawing when you return to the map.

## Build and check

Run `npm run build` then `npm run preview`. To rebuild only this round use `npm run add-lab`. Serve over HTTPS with `/bin/player.txt` for game exports and `/ux3/`, `/ux2/` and `/ux/` for earlier experiments. The experiment is built after the editor's offline manifest and uses the shared lab components, assets and runtime. See `tests/add-lab.spec.ts` for the mouse and touch checks. Run `npm run check` for the full suite.
