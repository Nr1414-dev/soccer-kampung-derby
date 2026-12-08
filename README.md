# Kampung Derby — Soccer Game

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Nr1414-dev/soccer-kampung-derby/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Nr1414-dev/soccer-kampung-derby/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete, original 5v5 soccer game that plays offline in a desktop
browser from static files. Harimau FC (red) takes on Elang FC (blue) in a
two-minute kampung derby under the floodlights: pass, shoot, tackle, and
win the match before the clock runs out. Presented like a TV broadcast —
a high side camera, striped grass, a packed stand, and pitch-side boards
for kampung sponsors (Warung Kopi Mbah Slamet, Toko Kelontong Bu RT).

## How to play

Serve `game/` with any static server and open `game/index.html`:

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

- `WASD` / arrow keys — move (you control the Harimau player nearest the ball)
- `X` (hold) — charge a pass: hold to fill the power bar, release to pass harder (a quick tap = a normal pass)
- `Space` / `Z` (hold) — charge a shot: hold to fill the power bar, release to shoot harder, with a little extra spread at full power (a quick tap = a normal shot)
- `C` — stepover: a quick sidestep that makes the nearest defender stumble (he can't tackle for ~0.5 s); 2 s cooldown, costs a little stamina
- `Shift` (hold) — sprint burst: run ~1.4x faster while held, drains stamina ~2x faster
- `P` — pause, `M` — mute, `Enter` / click — kick off or play again

No network is used; all art is drawn with canvas primitives and all sound
is synthesized with WebAudio.

## The match

- Night stadium: striped grass with mowing bands, halfway line, centre
  circle, penalty boxes, six-yard boxes, penalty spots and arcs, corner
  arcs, two goals with nets — a packed stand behind the far touchline
  (HARIMAU FC and KAMPUNG DERBY banners), floodlight glow, and ad boards
  for kampung sponsors along both touchlines.
- Broadcast HUD: small score bug top-left (HAR 1-0 ELA + clock), player
  nameplate bottom-left, controlled player marked with a gold ring and
  chevron. Full-figure players (jersey with number, shorts, running legs,
  shadows) — keepers in yellow.
- Teammates make runs, opponents press the carrier and tackle, keepers hold
  the line, rush out at close carriers, and dive at fast shots — and catch
  what they reach.
- A goal brings a modern lower-third GOOOL! banner, confetti, and a crowd
  that jumps. Full time shows the result and the match stats (passes,
  shots, tackles).

## Files

- `game/index.html` — the page; `game/src/` — one job per file:
  `config.js` (tuning), `random.js` (seeded RNG), `input.js` (keyboard),
  `world.js` (simulation + AI), `render.js` (all drawing), `shots.js`
  (screenshot staging), `sound.js` (synthesized audio), `main.js` (loop).
- `screenshots/` — 4 real renders of the game's own code: goal moment
  (cover), kickoff, the away team's reply goal, full time.
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.

Entry for the make.fun "Make the best soccer game" bounty.
