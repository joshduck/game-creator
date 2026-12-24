# Python playground

Open `/ux7/` on a PR preview or run `npm run build` and `npm run preview`. The playground is independent of the editor and excluded from numbered editions. Drafts are per browser origin, style and object type in localStorage. The shareable URL carries the example and style only. Play always starts a new sandbox.

Use **Example** to choose a task. **Play** starts at the beginning of the scene. **Try** sets up one interaction with ordinary game inputs. Type the keypad digits yourself. Select another object above the code to follow its part of the same interaction. Changing the style, object or script stops the run.

| Style       | What the learner edits                                                | A comparison to try                                                    |
| ----------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| A · Mix     | Toggle a behaviour and write extra event code.                        | Turn off Collect. The message still runs and the star stays.           |
| B · Reveal  | Adjust a setting, then take over the generated Python.                | Change the damage, edit the message and switch back to compare.        |
| C · Events  | Write the body of a prepared event.                                   | Make each star worth two and inspect the full script.                  |
| D · Helpers | Call a small function, inspect its definition and edit both together. | Follow the door messages through opening, entering and changing level. |
| E · Python  | Own the complete event scripts.                                       | Change the secret string, then try the old and new codes.              |

Mix uses the studio's Player, Collect and Bounce rules. The remaining presets are scripts local to this experiment. All styles use the studio's sandbox, physics, player input and existing art. The lab provides the scene data and starting properties, including the guard's two tile sensors. The scene renderer reads properties for the sword, lights and door animations. They are examples of a possible API and do not add methods to saved games.

The twelve examples cover six small scenes. A single scene can teach several ideas. In Beacon hill, for example, one switch sends a message to two beacons. Restarting its timer prevents an old timer switching them off early. The same approach works for a temporary power-up.

Run `npm run e2e -- tests/python-lab.spec.ts` against the built site. Also try holding an arrow while jumping, tapping the switch a second time, moving the patrol wall and changing the number of stars needed to enter the door.
