# Kampung Derby — Soccer Game

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Nr1414-dev/soccer-kampung-derby/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Nr1414-dev/soccer-kampung-derby/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete, original 5v5 soccer game that plays offline in a desktop
browser from static files. Harimau FC (red) takes on Elang FC (blue) in a
two-minute kampung derby: pass, sprint, shoot, tackle, and win the match
before the clock runs out.

## How to play

Serve `game/` with any static server and open `game/index.html`:

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

- `WASD` / arrow keys — move (you control the Harimau player nearest the ball)
- `Shift` — sprint (drains stamina, shown bottom-left)
- `X` — pass to the best-placed teammate
- `Space` / `Z` — shoot at the Elang goal (shots rise; the keeper dives)
- `P` — pause, `M` — mute, `Enter` / click — kick off or play again

No network is used; all art is drawn with canvas primitives and all sound
is synthesized with WebAudio.

## The match

- Full pitch: striped grass, halfway line, centre circle, penalty boxes,
  six-yard boxes, penalty spots and arcs, corner arcs, two goals.
- Scoreboard and clock up top (Harimau vs Elang, 02:00 countdown, BABAK 1/2).
- Teammates make runs, opponents press the carrier and tackle, keepers hold
  the line and dive at fast shots — and catch what they reach.
- A goal brings a GOOOL! banner, confetti, and a crowd that jumps.
  Full time shows the result and the match stats (passes, shots, tackles).

## Files

- `game/index.html` — the page; `game/src/` — one job per file:
  `config.js` (tuning), `random.js` (seeded RNG), `input.js` (keyboard),
  `world.js` (simulation + AI), `render.js` (all drawing), `shots.js`
  (screenshot staging), `sound.js` (synthesized audio), `main.js` (loop).
- `screenshots/` — 4 real renders of the game's own code: match (cover),
  kickoff, goal, full time.
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.

Entry for the make.fun "Make the best soccer game" bounty.
