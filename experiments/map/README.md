# Studio Lab round three

Open `/ux3/` for the gallery, or `/ux3/?demo=2A` for the tree that returns when you close properties. This is an isolated design experiment. The main editor and both earlier labs remain available at their original addresses.

## Compare four decisions

Each of the six presets has a separate browser project. **Compare** changes the layout of the current project in place, even with an editor open. The resulting URL records the layout. Sharing it does not share any project data.

| Decision                                      | Choices                                                                                                                                                                                                     |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Level selection                               | Choose the current level name to see thumbnails or keep numbered level tabs above the tools. The Levels menu supports moving, adding, copying and deleting levels. Play game starts at the top of the list. |
| Place objects, paint tiles and choose a scene | A opens a flyout. B keeps a submenu above the map. Pan and Select always have quick submenus.                                                                                                               |
| Object navigation                             | 1 keeps a game tree above properties. 2 shows the current level’s types and instances when properties close. 3 gives the space back to the map. Select → Object types works in all layouts.                 |
| Exit from Python and Pixels                   | 1 and 2 start with a close button. 3 uses a Map tab. Escape returns to the map in both designs. An unfinished drawing stays in memory until saved or discarded.                                             |

For a mixed link, start from a preset and change the URL using Compare. The parameters are `panel` (0 for split tree, 1 for tree on close and 2 for map only), `levels` (1 for tabs), `shelf` (1 for submenus) and `tabs` (1 for editor tabs). The preset ID determines the save database. Each experiment uses the same original Island Run project and trigger model from Round 2.

## Suggested playtest

1. Choose Slime 2, change Speed, then Edit type. Add Bounce under When the player touches me. Check whether the other slime shares the new behaviour and keeps its own speed.
2. Place a row of four stars. Change the tile and draw a bridge. Change the background and switch levels. Find your way back without using Undo.
3. Open Python, close it, then draw in Pixels. Return to the map without saving and reopen the drawing. Save the artwork and run the game.
4. Use Compare to change one setting at a time. Repeat the same task with the same project. Keep the URL of a favourite configuration.

All map controls are above the canvas or in their flyouts. The inspector contains only the selected item and related properties and actions. Type defaults, instance overrides and behaviour cards are editable there. Code and drawing controls stay inside their respective editors.

## Verification

Run `npm run build` once. `npm run map-lab` rebuilds only this experiment, after the main offline manifest. Serve the built directory with `npm run preview`. Run `npx playwright test tests/map-lab.spec.ts` for the six presets, portrait switching, draft art, camera controls, level management and play. The full suite is `npm run check`.

The build reuses local assets, fonts, Rust, MicroPython, storage and editor components. Round 3 uses an IndexedDB name prefixed with `map-lab-v1-`. No project is imported from another lab or from the main editor. For standalone hosting, serve the built page over HTTPS with `/bin/player.txt` for website exports and `/ux2/` and `/ux/` for the earlier galleries.
