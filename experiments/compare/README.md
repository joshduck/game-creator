# Key Quest sheet comparison

All four views share one editable local draft. The older experiments and saved projects have their own storage. Open a development preview at one of these routes.

| Route                 | Organisation    | Editing                |
| --------------------- | --------------- | ---------------------- |
| `/ux11/#global-cards` | Game sheet      | Individual event cards |
| `/ux11/#global-code`  | Game sheet      | One scrolling editor   |
| `/ux11/#object-cards` | Selected object | Individual event cards |
| `/ux11/#object-code`  | Selected object | One scrolling editor   |

Choose an object in **Per object**, then select **Add event**. On the global sheet choose **Add event** first, then the object. Only the visible events change. All handlers still run in either mode. Player follows the active character across levels. Cat and Bunny events run only for matching instances.

**Key pressed**, **Key held** and **Key released** pass the instance and the lowercase key name. For example, change the Player jump check from `"a"` to `"up"`, press Play and tap ↑. The other values are `"left"`, `"right"`, `"down"` and `"b"`. Controls is also available for input without a receiver. Its functions take just the key.

**One editor** keeps one selection, toolbar and undo history while editing a document. Numbered comments separate event functions and are protected. Each function is still compiled separately by the sandbox, allowing multiple objects to use the same event name. Use **Cards** to change a trigger or remove an event. Opening a different document starts a fresh code undo history. The panel undo restores the previous draft edit.

Build with `npm run compare-lab` on an existing build, or `npm run build`. Run `npm run e2e -- tests/compare.spec.ts`.
