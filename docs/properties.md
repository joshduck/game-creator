# Property panel conventions

A child should be able to tell what is selected, which copies an edit affects and where to find the same control next time.

## One panel for every selection

Use `PropertyPanel` in `src/workspace/PropertyPanel.tsx` for Game, Level, object and tile types, instances and new artwork. It owns the heading, scroll area and footer. Pass content into its slots in this order.

1. Identify the selection with its kind, name and picture. Use a single Close button when there is a parent to go back to.
2. For shared changes put one amber reminder directly below the heading, before the editor buttons. On an instance, use the outlined `TypeLink` button to open the shared type. Object shortcuts must say **Edit Type Code** or **Edit Type Pixels**. Tile instances link to the type without a pixel shortcut. Code, Pixels and the panel share one selection. Use the instance you opened a type from only to restore selection on close.
3. Game puts level navigation first. Show the Code summary above Instances on levels and object types. Object types start with the name in its own section, then Physics, Type properties and Code. Keep **Instances can have code** in Code even when there are no Python events. List every instance, put the player first and use a fixed thumbnail column. Let names wrap. The panel owns vertical scrolling. Avoid nested scroll areas or pagination.
4. Group related fields in `Section` with a short sentence-case title and icon. A type describes custom properties and their kinds. The instance edits their values.
5. Put Duplicate, Reset and Delete actions in the footer with explicit labels. Keep it reachable while scrolling. On short screens let it scroll with the fields.

## One value column

Keep inline edits local until blur or Enter, then commit each valid change in one undo step. Escape cancels the edit. Preserve the last valid value with a clear error if validation fails. Commit before a canvas selection replaces the panel.

Use `Field` from `src/editor/ui.tsx` for ordinary inputs. Use `ButtonField` for paired buttons such as Flip or Shape. For other custom rows, use the same `.field` structure with a label on the left and a single control or named group on the right. Put one field per row, including Width, Height, X and Y. Give related buttons equal space within the group.

`src/workspace/properties.css` owns widths, gaps and touch sizes. The value column follows the panel width. Start checkboxes and `.fieldHint` text on the same edge. Only reserve space for an edit or reset button when present. Keep buttons at least 44 CSS pixels across and tall. A checkbox has a full-row label. Give icons accessible names and expose selection via `aria-pressed`.

For a secondary choice, use `ControlFlyout`. Provide a labelled trigger, a tap alternative for dragging, Escape and an explicit close button. Opening or dismissing a picker leaves the value unchanged.

## Checks

Run `npm run focus -- tests/property-layout.spec.ts` while designing. Run the same file on the built site in both Playwright projects before merging. Extend its geometry assertions when adding fields. Check the Level Button, Little Farm’s last instance, a tile in each shape and the pixel toolbar with more frames than fit. Test a narrow screen and 1024 × 768 landscape.

## Python sheets

Keep the two add actions in equal columns, including when only Python is available. Each choice gives an example of what a player could do or see. Text and Button are objects with an editable `text` property. Show only real actions such as Go to level in the behaviour count.

Use the same anchored flyout for Add behaviour and Add Python event. Keep touch and keyboard selection available, show only applicable choices and return focus on dismissal. A new hint appears inside the editor for five seconds and folds into a button. Keep it open when the learner reopens the hint. Hints explain. Offer names and suggested fixes inside the code editor. A hint must never edit the code. Feedback must not resize the sheet or push down properties.
