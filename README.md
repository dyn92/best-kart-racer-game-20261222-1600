# Lantern Bay Kart Cup

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/dyn92/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/dyn92/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A complete pseudo-3D kart racer in plain canvas and ES modules — no build
step, no network, no assets. Eight karts (you plus seven rivals with their
own pace and temperaments) race three laps around Lantern Bay, a circuit
that runs through four districts in one lap: Dawn Harbor, the Bamboo Grove
esses, the Ember Dunes climb and drop, and the Neon Night Market. Sky,
hills, ground, road paint and roadside props all change as you cross each
district, so the lap never looks the same for long.

## How it plays

- **Drift to boost**: hold Shift/Space through a corner to charge, release
  for a boost — a long drift charges a stronger one.
- **Lantern item boxes** float in rows of three. What you get favours
  whoever is behind: 🌶 Chili Boost, 🫧 Bubble shield (eats one hit),
  🥥 Coconut dropped behind you, 🪁 Kite Glide over the rough stuff.
- **Boost pads** glow on fast corner exits; a boosting kart spins a rival
  it catches exactly once, unless their bubble eats it.
- **A dirt shortcut** hugs the inside of the Bamboo Grove — narrow, blind,
  and it does not slow you like the grass does.
- Menu with kart paint and three rival difficulties (Sunday / Cup /
  Typhoon), countdown, live standings, minimap, lap and best-lap timing,
  results table, pause, and a procedural WebAudio soundtrack (engine putter
  plus a marimba race tune — no audio files).

Controls: ↑/W accelerate, ↓/S brake, ←→/AD steer (mouse position leans
too), Shift/Space drift, E or click use item, P pause, M mute.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Hand-in (writes the make.fun dossier): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

Source layout: `game/src/config.js` (districts, racers, items),
`track.js` (the circuit), `karts.js` (physics, rival AI, items),
`render.js` (projection, sprites, HUD, screens), `input.js`, `audio.js`,
`main.js` (loop and screen flow). `vendor/makefun-game.ts` is the kit's
dossier library, unchanged.

<sub>Entered on [make.fun](https://make.fun/?ref=dyn92&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
