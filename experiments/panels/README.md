# Studio Lab, round two

Open `/ux2/` on the Pages deployment or built preview. Choose one of the ten editors. For a direct link use a query like `/ux2/?demo=1A`. The earlier exercise remains at `/ux/`. This experiment is separate from the Game Studio homepage.

## Compare one decision at a time

All ten start from Island Run. Each one has the same three initial levels, with the same Slime type used five times. In landscape the game tree sits above the property panel to the right of the canvas. In tablet portrait the tree and properties sit side by side below the canvas. Tap the game, a level or a numbered instance to inspect it. Drag the divider, tap it, or use the resize button. Hide the tree to compare against a single inspector.

The toolbar above the map is shared by all ten editors. **Add object** opens the types in this game. Pick One, Stamp or Row, choose a type and tap the map. There are also options for the library and new art. **Draw map** opens brushes, shape tools and tile settings. **Background** opens the backdrop picker. **Levels** opens a list with previews, a new level button and reorder arrows. Moving a level to the top changes where Play game begins. Play level always starts in the current level.

In each pair the A editor keeps a tray below the canvas for quick access. The B editor leaves more room for the map and uses the toolbar, with a temporary count control when building rows. Python replaces the canvas. Pixels and replay use the full workspace.

| Focus      | A                                                   | B                                      | Try it                                                                                    |
| ---------- | --------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------- |
| Scope      | 1A Scope tabs with labelled instances on the canvas | 1B Instances grouped by type per level | Set a type speed. Override Slime 2. Edit the shared speed again, then reset the override. |
| Placement  | 2A Repeat stamps                                    | 2B A row between two taps              | Place four stars, move one, then change the points for the type.                          |
| Behaviours | 3A Events reveal relevant actions                   | 3B Actions create event cards          | Give the slimes Patrol and Bounce. Change one bounce height and test by running right.    |
| Terrain    | 4A Brush and persistent tile tray                   | 4B Two corners for blocks and outlines | Draw a bridge, erase a section, make a custom tile and change the backdrop.               |
| Project    | 5A Level filmstrip                                  | 5B Expandable project outline          | Copy a level, move it to the start and rename the game. Compare Play level and Play game. |

Try the other editor in a pair via the tabs at the top. Use Rate and the heart, then Compare in the gallery. For a child-led session, try B first for alternate pairs and let the child narrate what they expect a tap to change before offering help.

## Scope and storage

- Selecting an instance shows its numbered name, local position, artwork transform and overrides. Editing a shared trigger switches to the type. The type owns the rule set, Python, art and default values. Make unique creates a new type for the selected instance. Copy and paste between levels preserves the original type and local overrides. Numbering is per type per level.
- The build routes the existing storage module through a different IndexedDB database per demo. The database includes its own files, recent selection, recovery snapshots and file links. Each editor is a separate page load. Ratings are in local storage on the same origin. Projects and ratings stay local. Use Files to move an editable backup between editors. The lab does not register an offline worker.
- This is a prototype built around the existing project schema, canvas, code and pixel editors, library, backdrops, settings, files, player and replay. It uses the repository’s original art, Rust engine and existing MicroPython, DM Sans and Lucide dependencies. No new third-party art. It extends round one’s Game Creator trigger cards and Construct layout approach, with MakeCode-style immediate testing.

## Build and verify

`npm run build` emits the lab after the original offline manifest and first experiment. After the first build, run `npm run panels` to rebuild just this site, then serve via `npm run preview`. For static hosting the game export feature needs the existing `/bin/player.txt` and the Round 1 link uses `/ux/`. Open over HTTPS or localhost. Run `npx playwright test tests/panel-lab.spec.ts` or the complete `npm run check` against the documented toolchain.
