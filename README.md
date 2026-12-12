# Ridgeline Command

A turn-based army tactics game for the browser, written in TypeScript.

## Getting started in VS Code

1. Install [Node.js](https://nodejs.org) 20 or newer.
2. Open this folder in VS Code (**File > Open Folder**). Accept the recommended extensions when asked (Vitest test explorer).
3. Open a terminal (**Terminal > New Terminal**) and run `npm install` once.
4. Run `npm run dev` and open the address it prints (http://localhost:5173). The page reloads every time you save a file.

Or press **F5** and pick **Play in Chrome (debug)** to play with breakpoints working in your TypeScript.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Play the game with live reload |
| `npm test` | Run all rule, level and AI tests once |
| `npm run test:watch` | Re-run tests whenever you save |
| `npm run sim` | Computer vs computer on every level, 3 AI styles each side; prints winners and survivors |
| `npm run sim -- 3` | Same, only level 3 |
| `npm run matchups` | Damage table: what every unit deals to every other unit and takes back |
| `npm run typecheck` | Check types without building |
| `npm run build` | Make a static site in `dist/` that you can upload anywhere |

All of these are also under **Terminal > Run Task**, and the Testing panel shows each test.

## Where things live

```
src/
  data/rules.ts      every balance number: unit health, the damage table (who hits whom for how much), move costs
  data/levels.ts     the four maps and starting armies (16 x 11 tiles)
  engine/battle.ts   the rules engine: movement, combat, turns, winner. No browser code.
  engine/ai.ts       the computer opponent, with tuning knobs (AiTuning)
  render/            canvas drawing: terrain, units, effects, colour palettes
  ui/main.ts         input, animation and the side panel
tests/               Vitest tests for rules, levels and AI
scripts/             planning tools: simulate.ts and matchups.ts
```

The engine is separate from the screen, so the tests and the simulator play real games with no browser.

## Planning and balancing

1. Change numbers in `src/data/rules.ts` (for example a tank's `health`, or `DAMAGE.car.bomber`, what a scout car does to a bomber). Every hit takes exactly the `DAMAGE[shooter][target]` number off the target, and 0 means it can't hit; terrain only changes movement.
2. `npm run matchups` shows the new damage table.
3. `npm run sim` replays every level to show whether a side now wins too easily.
4. `npm test` checks the core rules still hold (for example scout cars hit aircraft hardest, and the defender fires back).

## Making a new level

Add an entry to `LEVELS` in `src/data/levels.ts`. Map letters:
`.` field, `=` road, `b` bridge, `f` forest, `M` mountain, `~` water.
Units are `[type, x, y, team]`, team 0 is you. `npm test` tells you if a unit is placed on a tile it can't stand on.
