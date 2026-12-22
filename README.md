# comet-kart-cup

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/ChelLenk/comet-kart-cup/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/ChelLenk/comet-kart-cup/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Comet Kart Cup** — a pseudo-3D kart racer in the browser: **8 karts on the
grid, 3 laps of a sunset circuit, 5 items, drift boosts, coins and boost
pads.** Race Pippa, Bruno, Vega, Sol, Mimi, Rocco and Nova through the Sunset
Sweep, Crystal Esses, Comet Crest and the Moonpeel Hairpin, past grandstands,
hot-air balloons, mushroom cottages and floating isles.

Item boxes roll a **Comet Boost**, **Bubble Shield**, **Star Magnet**,
**Moon Peel** or homing **Seeker Spark** — trailing karts draw stronger items,
so comebacks are always on. Drift with Shift to charge a mini-boost (hold it
longer for the super tier), collect coins (every 10 is a boost), ride the cyan
boost pads, and mind the peels rivals drop in your line. Live standings, lap
counter and times, a progress rail with every kart on it, synthesized engine
and item sounds, pause/help/mute, and a confetti podium at the finish.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server. Controls: ↑/W drive, ←→/AD
steer, ↓/S brake, Shift drift, Space/E use item, mouse hold steers, P pause,
M mute, H help, R restart.

Source: `game/src/track.js` (circuit), `game/src/draw.js` (all vector art),
`game/src/audio.js` (synthesized sound), `game/src/main.js` (race logic, HUD,
screens). No libraries, no network requests, no image or audio files.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
