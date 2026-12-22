# Game Studio

A touch-first 2D game maker for learning Python by building games. Start with a blank canvas or remix a Cozy Cats level. A playable platformer should need no code. Code should let you change the rules.

**Open Game Studio** to edit Cozy Cats or start with Files → Blank game. Tap an object, then tap the canvas. Select it to edit this placement or every copy. Paint terrain, add levels, undo changes and export a .gamestudio backup in Files. Autosave is local to each site and browser.

Open **Game → Performance lab** to play Sunny Meadow using the arrow keys and Space or the on-screen controls. Collect stars, switch level size, scrub to the far end or add 400 butterflies. Read [how the measurements work](docs/performance.md). See the [delivery plan](docs/product.md).

## Work locally

Use Node 24, npm and rustup. The pinned toolchain includes WebAssembly, rustfmt and Clippy. From this checkout run

```sh
npm ci
npx playwright install --with-deps chromium webkit
npm run dev
```

Run `npm run engine` after editing Rust during development. Run `npm run check` to lint, run tests, type-check, bundle and exercise the production build in desktop Chromium and touch WebKit. With only system Chromium available, use `CHROMIUM_PATH=/usr/bin/chromium npm run check` for both viewport sizes. Report the substitution. WebKit emulation cannot validate a real iPad's keyboard, memory limits or speed.

Read [AGENTS.md](AGENTS.md), [the PR workflow](CONTRIBUTING.md), [product and design](docs/product.md) and [engine decisions](docs/architecture.md) before implementing a change.
