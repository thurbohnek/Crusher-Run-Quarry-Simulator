# Crusher Run: Quarry Simulator

© 2026 Ørjan Grane (Studio.grane). All rights reserved. See [LICENSE](LICENSE).

A 2D side-view quarry game by Studio.grane. Run a jaw crusher with realistic rock physics: tip loads from the bench, break oversize blocks, keep the motor out of the red and sell crushed aggregate.

## Play

Open `index.html` in a browser. The whole game is one self-contained HTML file.

## Build

The source is in `src/`. To bundle it into a single HTML file:

```
node build.js
```

This writes `rock-crusher.html` (fonts embedded, nothing loaded from other sites). Copy it to `index.html` to update the playable version.

The Studio.grane logo intro (the same as in Stable Stack) is not part of the game: `node build.js` ends by running the shared
studio kit (`studio-kit/`, a copy of `thurbohnek/studio-kit`; settings in `studio.config.json`, so far only
`"modules": ["intro"]`), which puts the intro into `rock-crusher.html`. The Android launch screen is #0E1330, the intro's
background. The intro does not show in automated browsers (Playwright); `?intro=1` forces it, `?nointro` skips it.

## Apps

| | |
|---|---|
| App / bundle ID | `app.grane.crusherrun` (iPhone, iPad and Android) |
| Android | `app/android` (Capacitor). Actions → **Android app** builds a test APK, and a signed AAB for Google Play when the `CR_KEY*` secrets exist |
| Icon | `app/icon` (`icon.svg` source, 1024 App Store, 512 Google Play, Android mipmaps in `app/android/res`) |
| Store texts | `app/store/` |
| Privacy policy | `app/web/privacy.html` (to be published at studio.grane.app/crusher-run/privacy.html) |

## Source layout

| File | Contents |
|---|---|
| `src/util.js` | Helpers, formatting, currencies |
| `src/phys.js` | Rigid-body physics (convex polygons, island sleeping) |
| `src/rocks.js` | Rock materials, shapes, sprites, fracture |
| `src/machine.js` | Jaw crusher geometry, tiers, teeth and wear |
| `src/sim.js` | Plant simulation: loads, feeder, chamber, belts, piles |
| `src/career.js` | Economy, orders, upgrades, goals |
| `src/audio.js` | Synthesised sound |
| `src/render.js` | Canvas rendering |
| `src/game.js` | UI, input and game flow |
| `src/shell.html` | Page shell and CSS |

## Tests

The scripts in `test/` run headless with Node and Playwright, for example:

```
node test/balance_test.js   # mass balance
node test/err.js            # page errors
node test/perf_browser.js   # frame and step times
node test/e2e_leave.js      # leaving the app mid-shift (Continue, Shift interrupted)
```

## Copyright and licence

Copyright © 2026 Ørjan Grane (Studio.grane). All rights reserved.

This is **not** open-source software. The code is published here for viewing
only. You may not copy, modify, redistribute or publish the game, its code or
its assets without written permission. See [LICENSE](LICENSE) for the full
terms and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for the fonts the
game uses.

Permissions and enquiries: studio.grane@gmail.com
