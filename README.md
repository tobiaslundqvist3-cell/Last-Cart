# The Last Cart

A top-down 2D pixel-art survival journey for phones, played in landscape: haul a wooden handcart through a dark, corrupted forest.

## Get the game on an Android phone

1. On the phone, open the [latest release](../../releases/latest).
2. Download `TheLastCart.apk` and open it.
3. Android asks once whether your browser may install apps: allow it, then install.

Every push to `main` or to a `claude/` branch builds a new release automatically. A newer build installs over the old one and keeps the save.

## What is here

- `game/`: the game itself. Plain canvas and JavaScript, no libraries. Open `index.html` in a browser to play without installing.
  - `index.html`: page, HUD and menu
  - `art.js`: baked pixel pictures (ground, props, items)
  - `rig.js`: the hero, the cart, the creatures and the animals
  - `fx.js`: light and weather
  - `game.js`: the world and all the rules
  - `fonts/`: Jersey 15 (SIL Open Font License)
- `android/`: the Android app, a Capacitor shell that runs `game/` full screen, locked to landscape.
- `.github/workflows/android.yml`: builds the app on every push and publishes it as a release.
- `NOTES.md`: the working log of design decisions.
- `docs/`: design sheets and the app icon.

## Build it yourself

Needs Node 22, Java 21 and the Android SDK.

```
npm ci
npm run android
```

The app lands in `android/app/build/outputs/apk/debug/app-debug.apk`.

Test builds are signed with `android/app/testing.keystore`, a throwaway key kept in the repository on purpose. A store release needs its own private key.
