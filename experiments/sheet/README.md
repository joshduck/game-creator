# Event sheets

Open `/ux8/` on a development preview. List, Pairs and Scene edit the same local draft. Play starts the selected level from scratch. Auto run holds Right until the door. Stop before selecting objects on the map.

Choose **Add event** and a trigger first. Touches takes two object types. Tapped and Appears take one. Jumps uses the player. Each event has a complete editable Python function. Keep the event name and number of arguments, and rename parameters as needed. The sheet checks the signature before play. Click inside the editor for line suggestions, indentation and undo. Previous body-only drafts on this origin are wrapped in functions and saved separately on the next edit.

Choose the two types on a collision row. The short names in the editor refer to the two participants. For example, `coin.destroy()` removes the coin Cat touched. `level.coin_2` picks a particular placement even when another coin triggered the event. The numbers over the coins indicate their names. The scene is fixed, with the same named placements in both levels.

New events apply to the selected level. Whole game shares one rule across both levels and resolves named placements in the current run. Movement settings belong to a type across all levels unless you choose This level only. Returning to Use game settings removes that override.

Try switching the first event to coin_1 and entering the following code.

```python
def on_touch(cat, coin):
    coin.destroy()
    level.coin_2.y = 80
    game.coins += 1
```

The second coin moves out of reach. Try changing the event scope, switching levels and running again. The event log shows which instances participated.

The lab compiles enabled rows into handlers in the existing isolated Python interpreter. Matching rows for the same trigger execute in sheet order. Level aliases are installed before start events. Event code is never run on open. The playground does not change the editor, project file format or numbered editions.

Build with `npm run build` and check with `npm run e2e -- tests/sheet.spec.ts`.
