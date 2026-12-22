# Game Studio

A touch-first 2D game maker for learning Python by building games. Start with a blank canvas or remix a Cozy Cats level. A playable platformer should need no code. Code should let you change the rules.

**Current milestone** — the foundations preview checks the browser's canvas, WebAssembly, worker support and a temporary IndexedDB transaction. See the [delivery plan](docs/product.md) for what's coming.

## Work locally

Use Node 24 and npm. From this checkout run

```sh
npm ci
npx playwright install --with-deps chromium webkit
npm run dev
```

Run `npm run check` to lint, run tests, type-check, bundle and exercise the production build in desktop Chromium and touch WebKit. With only system Chromium available, use `CHROMIUM_PATH=/usr/bin/chromium npm run check` for both viewport sizes. Report the substitution. WebKit emulation cannot validate a real iPad's keyboard, memory limits or speed.

Read [AGENTS.md](AGENTS.md), [the PR workflow](CONTRIBUTING.md), [product and design](docs/product.md) and [engine decisions](docs/architecture.md) before implementing a change.
