# The Last Cart

A top-down 2D pixel-art survival journey for phones (landscape): haul a wooden handcart through a dark, corrupted forest.

## What is here

- `prototype/game/` — the playable web prototype. Plain canvas and JavaScript, no libraries, no build step. Open `index.html` in a browser (a phone in landscape, or a desktop with keyboard).
  - `index.html` — page, HUD and menu
  - `art.js` — baked pixel pictures (ground, props, items)
  - `rig.js` — the hero, the cart, the creatures and the animals, drawn from simple 3D rigs
  - `fx.js` — light and weather
  - `game.js` — the world and all the rules
- `prototype/NOTES.md` — the working log: design decisions, what was built when, and why.
- `prototype/previews/` — design sheets (hero, creatures, horse, outback animals, sand).

The prototype is for finding the game. The plan is to rebuild it later with Phaser, TypeScript and Capacitor for Android and iOS.
