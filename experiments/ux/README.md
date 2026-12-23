# Studio Lab

This is a separate, single-screen UX experiment. The gallery and its ten editors live in one self-contained file. Game Studio has no link to it. The editor bundle, its offline manifest and its project database are independent of the lab.

## Compare

Open `/ux/` on the preview. Pick a pair and try both versions. To reduce practice effects, try B first for every other pair. Give Slime 1 Patrol and Bounce, then Play and hold Right. A successful run launches the cat without a jump input. The task checklist tracks configuration and starting Play. Watch the game to judge the result.

Try a second task without instructions. Add a spring, move it by tapping, change its bounce height, undo and play. Notice where a child looks first, when they need help, and whether they can explain what will happen before pressing Play. Use Rate to record a short note and a score. Tap the heart for favourites. Compare lists all ten with favourites first and ratings within each group.

| Pair         | A                                                            | B                                                            |
| ------------ | ------------------------------------------------------------ | ------------------------------------------------------------ |
| Canvas first | `1A` **Side panels** with a persistent inspector             | `1B` **Bottom dock** with a tabbed tray                      |
| Direct touch | `2A` **Action wheel** with a fan of categories               | `2B` **Floating toolbar** with one-tap behaviours            |
| Event logic  | `3A` **Event sheet** with editable cells for the whole scene | `3B` **Trigger cards** with conditions and actions by object |
| Play first   | `4A` **Live simulator** with adjacent controls               | `4B` **Freeze frame** with tap-to-pause editing              |
| Guided build | `5A` **Step by step** with one decision at a time            | `5B` **Recipe shelf** with editable combinations             |

Use a hash such as `/ux/#4B` to go straight to a demo. The top switch changes variants. Each demo owns its own game and feedback in this browser under `studio-lab-v1-<id>`. No account, analytics, or server storage. Undo history is only for the open editor. Reset restores the original game in that demo and retains ratings.

## Scope

- One original Island Run scene with a fixed player, editable objects, six backdrops and twelve object choices. Each copy is independent. The focus is discovering, combining, tweaking and testing behaviours. There is no full project management, tile editing or publishing workflow.
- The live simulators run built-in behaviours and restart on edits. Use Play for the full runtime with Python and sound. Python examples run only on an explicit playtest. The lab shares the repository's original pixel art, Rust physics, MicroPython bridge and player. It uses DM Sans and Lucide from existing dependencies. The HTML embeds third-party notices.
- [MakeCode Arcade](https://arcade.makecode.com/tutorials/barrel-dodger) informed the simulator and short steps. [Game Creator triggers](https://docs.gamecreator.io/gamecreator/visual-scripting/triggers/) informed the object inspector and trigger cards. [Construct's event sheet](https://www.construct.net/en/make-games/manuals/construct-3/interface/event-sheet-view) informed the layout and editable rule table. The interaction designs and visual treatment are original.

## Build and verify

Run `npm run build` followed by `npm run preview` and open `/ux/`. For later lab-only edits, `npm run lab` rebuilds only `dist/ux/index.html` using the existing engine build. The HTML also works by itself on static hosting. Run `npx playwright test tests/ux-lab.spec.ts` against a built checkout or `npm run check` for the full suite.
