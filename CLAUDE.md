# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

A clone of the classic arcade game **Asteroids**, implemented in pure HTML5 Canvas with vanilla JavaScript (ES6+). No frameworks, no bundler, no dependencies, no package.json.

## Running the game

Open `index.html` directly in a browser, or serve it locally:

```bash
npx serve .
```

There is no build step, linter, or test suite — the entire game logic lives in `game.js` and runs straight in the browser.

## Architecture

Everything lives in three files:
- `index.html` — canvas element (800x600) and page shell; loads `game.js` directly via `<script src>` (no modules).
- `game.js` — the entire game: input handling, entity classes, game state, update loop, and rendering.
- `favicon.svg` — tab icon.

`game.js` structure (in file order):
- **Input**: raw `keydown`/`keyup` listeners fill a `keys` map (held state) and a `justPressed` map (edge-triggered, consumed via `pressed(code)` — used for single-fire actions like shooting or restarting so holding the key doesn't repeat-fire).
- **Utils**: `wrap` (toroidal position wrapping), `dist`, `rand`, `randInt`.
- **Entity classes** — `Bullet`, `Asteroid`, `Ship`, `Particle`. Each has its own `update(dt)` and `draw()`; entities mark themselves `dead = true` and get filtered out of their array afterward rather than removed in place.
- **Module-level game state**: `ship`, `bullets`, `asteroids`, `particles`, `score`, `lives`, `level`, `state` (`'playing' | 'dead' | 'gameover'`), `deadTimer`. All plain top-level `let` bindings, not wrapped in a class/object — reassigned wholesale (e.g. `bullets = bullets.filter(...)`) rather than mutated in place.
- **`update(dt)`**: branches on `state` first. Handles shooting, per-entity updates, bullet-vs-asteroid and ship-vs-asteroid collision (brute-force O(n·m), fine at this scale), asteroid splitting, and level completion (`asteroids.length === 0` triggers `nextLevel()`).
- **`draw()`**: clears the canvas, draws entities back-to-front (particles → asteroids → bullets → ship), then HUD/overlays.
- **Main loop**: a single `requestAnimationFrame` loop (`loop(ts)`) computes `dt` in seconds (clamped to 0.05s max to avoid physics blowups on tab-switch lag) and calls `update(dt)` then `draw()`.

Key gameplay constants (asteroid sizes, speeds, points, ship thrust/rotation/drag, bullet speed/TTL) are defined as local constants near the class that uses them — check there before adding new tunables rather than introducing a separate config module.

Game space is toroidal: everything wraps at the canvas edges via `wrap()`.

Text/UI strings (HUD labels, game over message) are in Spanish.

## Notes

- The README describes power-ups and a "shooting star" asteroid type; these were removed from the game in a later commit and the README was not updated to match — don't treat that section of the README as current behavior.
