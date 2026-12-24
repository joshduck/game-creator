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

## Exploring who owns the code

Open `/ux7/#Full` or choose **New styles F–J**. These five alternatives use the same examples, with independent drafts for each object type.

| Style             | What the learner edits                                                                                | A comparison to try                                                                                |
| ----------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| F · All code      | Python declares the starting values and events.                                                       | Set health to an expression in Cat's `on_start`. Try a second jump in midair.                      |
| G · Convert       | Set values on a behaviour and convert it once to an editable script.                                  | Change the damage on Slime. Convert, edit and reset. Reset restores the converted Python snapshot. |
| H · Class helpers | A helper supplies properties and methods. The sample calls them from visible events.                  | Add Greeting. No event changes. Call `self.say_hello()` from an event to show the greeting.        |
| I · Starter code  | Start empty. Ask a helper for missing events or explicitly add a call to a compatible existing event. | Add Cat's starter code, then enable Counter. Review the lines and add them to the jump event.      |
| J · Look inside   | Toggle a Python behaviour, adjust it and view its live source.                                        | Open the patrol code. Adjust the stride and move the wall.                                         |

Try the same jump in all five styles. The key test asks when to act, the floor sensor asks whether jumping is possible, and the method says what happens next. In H and I, tap a method name for its Python definition. Toggling a helper changes the available members and suggestions without editing the learner's events.

The lab reserves property slots for direct assignments such as `self.health = 3`. The sandbox evaluates the expression on each instance. Built-in coordinates, tile sensors, input, animation rendering and gravity come from the scene. Quick door trials supply two stars after startup to skip walking across the level. **Play** uses the normal starting state.

Starter code can also set up untouched supporting objects in the same scene. Clear the checkbox for just the selected type. Existing functions are preserved. A separate insertion is offered for matching multiline handlers with standard parameters and indentation. Review the proposed lines before adding them. Code undo works within the selected document.

Run `npm run e2e -- tests/python-lab.spec.ts tests/python-paths.spec.ts` to check both sets of alternatives.
