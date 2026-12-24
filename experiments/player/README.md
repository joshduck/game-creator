# Player lab

Open `/ux10/` on a development preview. This standalone Key Quest variant shares the earlier lab's stage and sandbox. It has its own browser draft. It does not change editor projects or publish an edition.

- Choose **Add event**, an object or system, then a trigger. Every row is global. The editor checks the function name and argument count. Parameter names can change.
- In the sample, both Cat and Bunny have Player behaviour. Orchard contains one Cat and Moon Gate contains one Bunny. Change the counts per level and the behaviours per type. Two matching instances block Play. With no match, `player` is `None`. Try a timer or tap the Guard.
- **Controls** offers Left, Right, Up, Down, A and B, with pressed, held and released events. **Timer** runs every simulation frame or at a repeating interval. Blank events start with `pass`. Click in the editor for line suggestions.
- All handlers receive the same `game`, `level`, `controls` and `player` bindings. Try `log(player.name)` with a player present or `show_message(level.name)` anywhere. A Player contact matches the current instance. A Cat contact matches any Cat.
- Hold Right and pick up the key. A jumps, B swings the sword and Down drops the key. Defeat the guard or jump over it. Take the key to the door. In Moon Gate enter 314 before reaching the second door.

The simulation targets 30 ticks per second. Only simple numeric, text and boolean game properties carry across the transition. The demo has fixed terrain, two configurable actor types and a 48-object limit. Timed sequences use the demo's animation logic. Full static property checking is deferred.

Build with `npm run build` or rebuild the lab alone with `npm run player-lab`. Run `npm run e2e -- tests/player-lab.spec.ts tests/quest.spec.ts` to exercise both variants.
