# Make the first jump easy

Game Studio is a web app for a beginner who already knows Scratch and wants to build bigger games. Give her a first win in five minutes. Start on a blank canvas, with the option to remix a starter level. Keep the same creation tools available for the entire example game.

## First experience

1. Choose a cat from Object → Library and tap to place it. Paint a floor and platforms. Tap Play level. Movement, forgiving jumps, camera, touch controls and collision come with the platformer behavior.
2. Add a hazard, a collectible and an exit. Adjust their settings. Duplicate a slime, change the new instance’s position, then edit the shared speed and art on the object type. Make the scope of each action obvious.
3. Try an event example, change a number and test instantly. Offer optional challenges and editable equivalents of built-in behaviors. Show the failing line, a short explanation, current values and a way to undo. Never require code to finish the starter adventure.
4. Make another level, copy objects between them and link a door. Create title and win screens with text and buttons on a screen layer. Test just this level or start at the title.
5. Reopen the project, recover an earlier version or export a backup. A later export should make a standalone game without the editor.

## Interaction

Use a light, warm workspace, strong contrast, generous space and color accents. Separate the editor identity from each game's art. Put the canvas first. Collapse the library and inspector on smaller displays. Support pinch zoom, two-finger pan, snap, free positioning, tap-to-place, multi-step undo and redo. Never hide a required action behind hover or a context menu. Use text and shape with color.

Prioritize landscape for creation and support portrait play. Respect safe areas. Let play expand to the available screen even without a fullscreen API. Scale the logical resolution with crisp pixel art. Include configurable virtual controls with simultaneous movement and jump.

Give Python its own roomy view above the software keyboard. Provide a symbol and indentation row, autocomplete, event navigation and examples tied to available behaviors. Insert ordinary code with editable names. Test selection, indentation, paste and cursor movement on real iPad Safari before committing to an editor library.

## Delivery plan

| Phase                    | Exit test                                                                                               |
| ------------------------ | ------------------------------------------------------------------------------------------------------- |
| 0. Foundations           | A small PR builds, tests, publishes a working Pages preview and passes the queue                        |
| 1. Performance prototype | Run, jump and scroll in a large world. Compare Python startup, event cost and recovery on a real tablet |
| 2. Editor                | Create, edit, undo, save, reload and export a small level by touch                                      |
| 3. Game building         | Configure terrain, cameras, enemies and collectibles without code                                       |
| 4. Python                | Change the rules using properties, events, messages, examples and friendly errors                       |
| 5. Complete games        | Link multiple levels, HUD, title and win screens with reusable objects                                  |
| 6. Cozy Cats             | Ship an original cozy pixel-art adventure with three levels, backgrounds, animations and sound effects  |
| 7. Resilience            | Verify offline install, backups, migrations, recovery and standalone export                             |
| 8. Later                 | Pixel editor, other genres, optional cloud sync and potential native iOS host                           |

Start storage safety and performance work in the first features that need them. Defer accounts, analytics, online multiplayer and public publishing. Never depend on an external AI service for the learning experience.
