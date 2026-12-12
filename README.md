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
  data/levels.ts     the four maps, starting armies and headquarters (20 x 17 tiles; the board shows 16 x 11 and scrolls)
  engine/battle.ts   the rules engine: movement, combat, turns, winner. No browser code.
  engine/ai.ts       the computer opponent, with tuning knobs (AiTuning)
  render/            canvas drawing: terrain, units, effects, colour palettes
  ui/main.ts         input, animation and the side panel
  ui/save.ts         saved progress (settings, battles won, the battle in progress)
  ui/sound.ts        every sound, made in the browser: each unit type has its own move and fire sound
tests/               Vitest tests for rules, levels and AI
scripts/             planning tools: simulate.ts and matchups.ts
```

The engine is separate from the screen, so the tests and the simulator play real games with no browser.

## Planning and balancing

1. Change numbers in `src/data/rules.ts` (for example a tank's `health`, or `DAMAGE.car.bomber`, what a scout car does to a bomber). Every hit takes exactly the `DAMAGE[shooter][target]` number off the target, and 0 means it can't hit; terrain only changes movement.
2. `npm run matchups` shows the new damage table.
3. `npm run sim` replays every level to show whether a side now wins too easily.
4. `npm test` checks the core rules still hold (for example scout cars hit aircraft hardest, and the defender fires back).

## Difficulty

Players pick Easy, Moderate or Hard on the start screen (and can change it in the side panel). It applies to every battle against the computer and is remembered between visits. Difficulty scales every hit the computer's units deal, set by `DIFFICULTY` in `src/data/rules.ts`: Easy 50%, Moderate 75%, Hard 100% (the game as designed). Two-player games always use Hard. `npm run sim` prints win rates for all three.

## Headquarters

Each side has a headquarters (a small fort flying its colour). Any unit can stand on one; it never moves and cannot be shot. A rifle squad or rocket team that ends `CAPTURE_TURNS` (3, in `src/data/rules.ts`) of its side's turns in a row on the enemy headquarters captures it, and that side loses at once. If the infantry leaves or is destroyed, the count starts again. A unit standing on its own headquarters keeps enemy infantry off it. The computer keeps capturing once it has started, sends infantry that can reach your headquarters onto it, shoots first at infantry on its own, and blocks its headquarters when your infantry gets close.

## Saving

The game saves itself in the browser (localStorage, key `ridgeline-save`) every time a unit finishes its move, a turn ends or a battle starts or ends. The next visit opens with **Continue**, which picks up the battle exactly where it was, enemy turn included. Also saved: battles won on each difficulty (ticks on the battle buttons), the difficulty, opponent and sound setting. **Clear saved progress** at the bottom of the side panel asks first, then forgets all of it and goes back to the start screen. Progress is per browser: another browser or computer starts fresh.

## Sound

All sounds are made in the browser with the Web Audio API, so there are no audio files. Each unit type has its own sound in `MOVE` (moving) and `FIRE` (firing) in `src/ui/sound.ts`: footsteps for infantry, engines for the scout car and tank (with clanking tracks), a jet for the fighter, propellers for the bomber, and a different gun for each. The **Sound** button turns them off.

## Making a new level

Add an entry to `LEVELS` in `src/data/levels.ts`. Map letters:
`.` field, `=` road, `b` bridge, `f` forest, `M` mountain, `~` water.
Units are `[type, x, y, team]`, team 0 is you. Each side also needs one headquarters in `buildings`, as `[x, y, team]`.
`npm test` tells you if a unit or headquarters is placed on a tile it can't stand on.

## Developers

Ridgeline Command is designed and built by **3boys&dad**.
