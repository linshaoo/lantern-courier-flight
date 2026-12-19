# Lantern Courier — Dawn Archipelago

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/linshaoo/lantern-courier-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/linshaoo/lantern-courier-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/linshaoo/lantern-courier-flight/blob/main/LICENSE)

A complete, original flight game that runs in a desktop browser from static
files — no build step, no network requests, no external assets.

You are the dawn courier of a lantern-lit archipelago. Thread **five harbour
gates** strung over pine ridges, reefs and a lighthouse coast, watch your
**fuel, throttle and stall speed**, drop the parcel over Home Island, then
bring the little coral-and-cream plane down on the **home runway**.

## Play

Serve the folder and open the game:

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static file server.

## Controls

| Input | Action |
| --- | --- |
| `W` / `S` or `↑` / `↓` | Pitch (climb / descend) |
| `A` / `D` or `←` / `→` | Bank and turn |
| `Shift` / `Ctrl` | Throttle up / down |
| Mouse | Steer by position; wheel trims throttle |
| `Space` | Drop the parcel (bonus over Home Island, after the gates) |
| `C` | Chase / cockpit camera |
| `P` | Pause · `R` restart · `M` mute |

## The sortie

- **Five gates**, each worth 250 points and +18 s of fuel — Harbour, Pine
  Ridge, Lantern Peak, West Reef and Homeward.
- **Flight that bites back**: climbing bleeds speed, slow flight stalls and
  drops the nose, banked turns need throttle discipline, and fuel drains
  faster at full power.
- **A real landing**: aligned, gentle and slow on the strip after the gates,
  or the courier plane ends up bent. Rolling take-offs work if you land early.
- **Instruments**: compass ribbon, speed and altitude tapes with AGL,
  attitude indicator, throttle / fuel / hull gauges, vertical speed,
  objective arrow and a live archipelago minimap.
- **The world**: a projected height-field of seven islands at dawn — sea,
  sand, grass, pine forest, rock and snow — with villages, lantern posts,
  sailing boats, a sweeping lighthouse beam, clouds, gulls and approach
  lights sequenced down the runway.
- **Sound**: procedural WebAudio engine hum tied to the throttle and gate
  chimes. No audio files.

## Structure

- `game/index.html` — the page; everything it loads lives under `game/`.
- `game/src/config.js` — world constants, gates, islands, palette.
- `game/src/world.js` — terrain height field and deterministic scenery.
- `game/src/flight.js` — flight model, missions, fuel, stall, landing.
- `game/src/render.js` — sky, terrain mesh, runway, gates, aircraft, cockpit.
- `game/src/hud.js` — instruments, minimap, title and result screens.
- `game/src/input.js` / `game/src/audio.js` — controls and procedural sound.
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes the
  dossier with the vendored make.fun library).
- `screenshots/` — four real renders of the game.

MIT licensed. Built for the make.fun "best flight game" bounty.
