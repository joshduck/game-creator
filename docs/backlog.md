# Game Studio backlog

## Future features

These are ideas for a later release. Keep the first [production promotion](../production/README.md) on the tested RC3 archive.

- [ ] **Sprite emitters.** Start with Fire (flames and rising smoke) and Fountain (water droplets). Let designers choose sprites, preview the effect and change the emission rate. Cap active particles and check performance on iPad.
- [ ] **Sound menu and library.** Add more sound effects. Let designers preview a sound and add it to their game. Offer added names in Python completions for `game.play_sound("splash")`. Include selected sounds in offline saves, project exports and playable ZIPs. Preserve existing `play_sound` scripts.
- [ ] **Music and looping.** Include original default music for the sample games. Support `game.play_sound("garden", loop=True)` with one-shot playback by default. Stop loops on game exit and restart. Check for doubled tracks and test playback after a tap on iPad.

## Physical iPad checks

- [ ] Install from a pinned production URL in Safari using Add to Home Screen. Check full-screen launch, offline reopening, editing, saving, playing and restoring a backup from Files. Use a disposable test project.
- [ ] Profile large painted hitboxes and scaled players, including at 30 Hz in Low Power Mode. See [performance checks](performance.md).
