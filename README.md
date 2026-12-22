# Comet Cove Kart

[![make.fun competition](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/imusic-487/comet-cove-kart-20261223/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/imusic-487/comet-cove-kart-20261223/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

Eight racers. Three laps. One very rude dirt shortcut.

A complete top-down kart racer that runs as a static page — no build step,
no dependencies, no network requests, all art drawn on canvas and all sound
synthesised with WebAudio.

![Starting grid](screenshots/01-cover-grid.jpg)

## The race

- **8 racers** on a two-by-four starting grid (you start 5th), countdown,
  3 laps, live places, lap/total timing, results table, restart.
- **The cove circuit**: sweeping bends with red/white curbs, sand traps
  outside three corners, grass that bogs you down, orange boost pads, and a
  signed **dirt shortcut** cutting the eastern hairpin — shorter, but the
  grip is poor and two boulders pinch the line. Two rivals gamble on it too.
- **Driving**: acceleration, braking/reverse, steering, **drift** (hold
  Shift while turning) that charges a mini-boost you release for a surge,
  kart-to-kart shoving, skid marks, smoke, dust and speed lines.
- **Items** from the `?` box rows (they respawn; trailing racers draw
  stronger tools):
  - **Chilli Comet** — fiery boost (boosting into a rival spins them once).
  - **Bubble Aegis** — a shield that eats one hit.
  - **Bramble Jam** — drop a slick; whoever touches it spins exactly once.
  - **Magnet Star** — surge while a gentle pull drags you to the racing line.
- **HUD**: place, lap, race clock with last-lap split, speed, held item,
  live standings, drift-charge bar and a minimap with every kart.
- **Rivals** follow personal racing lines, brake for curvature, swerve
  around jam slicks, pick up and use items, and rubber-band just enough to
  keep the pack honest — but they are beatable.

## Controls

| Input | Action |
| --- | --- |
| W / ↑ | Accelerate |
| S / ↓ | Brake / reverse |
| A D / ← → | Steer |
| Shift (while steering) | Drift; release for a mini-boost |
| Space / E / quick click | Use item |
| Mouse hold | Steer toward the pointer |
| P / Esc | Pause |
| R | Restart |
| M | Mute |

## Run it locally

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
python3 -m http.server --directory game 8000
# then visit http://localhost:8000/
```

Deterministic scenes for screenshots: `index.html?shot=grid|race|item|finish`.
`index.html?auto=1` lets the player kart drive itself (smoke test).

## Layout

- `game/index.html` — page shell and HUD structure.
- `game/src/track.js` — circuit spline, surfaces, shortcut, scenery scatter.
- `game/src/karts.js` — racer definitions, driving physics, rival AI.
- `game/src/items.js` — the item set and item-box rows.
- `game/src/race.js` — countdown, laps, places, collisions, item effects.
- `game/src/render.js` — canvas renderer and minimap.
- `game/src/audio.js` — synthesised engine and effects (WebAudio).
- `game/src/main.js` — input, HUD wiring, game loop.
- `main.ts` — copies `game/` and `screenshots/` to the output directory and
  writes `dossier.json` via the vendored `vendor/makefun-game.ts`.
- `screenshots/` — real renders of the game in a headless browser.

## License

MIT — see [LICENSE](LICENSE).
