# Key Quest

Open `/ux9/` on a development preview. This is a two-level experiment independent of the editor and the earlier sheet lab. Build with `npm run build`, or use `npm run quest-lab` on an existing build. Test with `npm run e2e -- tests/quest.spec.ts`.

**One game sheet** uses a single list across both levels. **Sheet per level** starts with two independent copies, with the keypad event only in Moon Gate. Switching modes never copies or merges edits. The lists are saved in this browser on this origin. Play always starts fresh, and editing stops a run.

Choose a key and an object type. Each matching live instance gets one call per press. Try A with two Cats and watch the two entries in the log. The six inputs are Left, Right, Up, Down, A and B on both touch and keyboard. Left and Right also move Cat 1 while held. In the sample, A jumps, B swings the sword, Down drops the key and Up is free to assign. Earlier local drafts keep their Python. Old numbered key targets become type targets. The previous draft stays in its own storage slot. Touch events receive the two participants, code entry receives a keypad and text, and level start receives the current level. Named instances are accessible through the level, for example `level.door_1`.

Hold Right to collect the key. Press B before reaching the guard, or jump over it. Carry the key to the door. In Moon Gate enter 314 before touching the door. Step away and return to retry a touch.

The experiment uses the existing opaque sandbox with a small build-specific MicroPython simulation. Only the lab build substitutes the Python library. It uses a fixed scene, a 30 Hz tick and a 48-object limit. The door sequence is a timed effect in the simulation. There is no async Python scheduler or full static checker. Script edits are local to the lab and cannot be imported as editor projects.
