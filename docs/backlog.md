# Game Studio backlog

## Future features

These are ideas for a later release. Keep the first [production promotion](../production/README.md) on the tested RC3 archive.

- [ ] **Sprite emitters.** Start with Fire (flames and rising smoke) and Fountain (water droplets). Let designers choose sprites, preview the effect and change the emission rate. Cap active particles and check performance on iPad.
- [ ] **Sound menu and library.** Expand the sound effects and group them by use, such as movement, impacts and rewards. Let designers preview a sound and add it to their game. Offer added names in Python completions for `game.play_sound("splash")`. Include selected sounds in offline saves, project exports and playable ZIPs. Preserve existing `play_sound` scripts.
- [ ] **Music and looping.** Include original default music for the sample games. Support `game.play_sound("garden", loop=True)` with one-shot playback by default. Stop loops on game exit and restart. Check for doubled tracks and test playback after a tap on iPad.
- [ ] **Object transparency.** Set transparency from 0% (fully opaque) to 100% (invisible). Check 50% in the editor, play, replay and exported games. Consider replacing the Visible checkbox while keeping saved visibility settings and existing `self.visible` scripts working.
- [ ] **On Touch Map.** Let an object respond when it first touches map terrain. Offer the event in **Add Python event** alongside object contacts. Test landing, staying on a tile and touching it again after leaving. Staying in contact should fire only once.
- [ ] **Automatic math import.** Add `import math` when someone types or pastes a call such as `math.sqrt(25)`, just as accepting a suggestion does. Skip comments and strings, respect existing imports and avoid duplicate imports.

## Editor and play fixes

- [ ] **Keep Game properties across `level.restart()`.** Restarting the level currently rolls Game properties back to their values on level entry. Keep their latest values while resetting level state. Test with `game.lives` starting at 3. Subtract one life and call `level.restart()` twice, once per loss. Expect 2 lives after the first retry and 1 after the second. Confirm `game.restart()` restores 3.
- [ ] **Player sometimes goes missing after `level.restart()`.** Retry a level repeatedly, including after a fall and after entering from another level. On each retry, check that the assigned player appears at the starting position, responds to input and is in view when the camera follows the player. If it happens again, record the player ID, position, visibility and camera position.
- [ ] **Reveal the blue bar while coding.** When the top bar is hidden, scrolling up in the code editor should bring it back without closing the sheet or losing the cursor position. Check with the iPad keyboard open.
- [ ] **Restore Reset on the game screen.** Make the restart control easy to find and tap during normal and full-screen play. Verify that it restarts the level without leaving play or changing the saved project.

## Physical iPad checks

- [ ] Install from a pinned production URL in Safari using Add to Home Screen. Check full-screen launch, offline reopening, editing, saving, playing and restoring a backup from Files. Use a disposable test project.
- [ ] Profile large painted hitboxes and scaled players, including at 30 Hz in Low Power Mode. See [performance checks](performance.md).
