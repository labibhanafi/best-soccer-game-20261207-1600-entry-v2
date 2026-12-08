[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/labibhanafi/best-soccer-game-20261207-1600-entry-v2/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/labibhanafi/best-soccer-game-20261207-1600-entry-v2/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Senja Strikers — Dusk Derby

A 5-a-side soccer game played at dusk: **Ember FC** (orange) against **Tide FC**
(teal), two minutes on the clock, one derby to win. Everything is drawn
procedurally on canvas — no image, font, or sound files, no network requests.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). You captain Ember FC's number 5.

- **WASD / arrow keys** — move
- **Shift** — sprint (drains stamina; tired legs run slower and shoot weaker)
- **Space** — pass to the best-placed teammate
- **X** — shoot (aims at the far corner; chained passes raise FLOW and sharpen it)
- **Q** — switch to the Ember player nearest the ball
- **Click** — pass toward that spot, or run there when off the ball
- **R** — play again after full time

## What is in the game

- A full match: kick-off, a running clock, goals with a crowd that jumps to its
  feet, and a full-time result.
- Passing, pressing, shooting, and stamina that reward building an attack
  instead of chasing the ball — consecutive completed passes raise the FLOW
  meter and tighten your shots.
- Shots that rise off the turf with a shrinking shadow and a motion trail;
  goalkeepers who track the ball and dive at close shots.
- Teammates who hold shape and offer passing lanes; opponents who press the
  carrier and mark the space between the ball and their goal.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with `vendor/makefun-game.ts`.
- `game/index.html` — the page; `game/src/` holds the game in one file per job:
  `config.js` (tuning), `rng.js` (seeded random), `input.js` (keyboard + mouse),
  `physics.js` (ball and bodies), `ai.js` (teammates, opponents, goalkeepers),
  `render.js` (sky, stands, pitch, players, scoreboard), `audio.js`
  (synthesized WebAudio sounds), `main.js` (match state and loop).
- `screenshots/` — four real renders of the game: kick-off, attack, goal, full time.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
