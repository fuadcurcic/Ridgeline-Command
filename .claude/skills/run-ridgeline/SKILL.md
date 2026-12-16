---
name: run-ridgeline
description: Start Ridgeline Command (the Vite dev server in this repo) on this Windows machine and drive the game in headless Edge to screenshot it. Use when asked to run, start, launch, play-test or screenshot the game, or to confirm a change works in the real browser rather than only in tests.
---

# Run Ridgeline Command

The game is a static Vite app: `npm run dev` serves it at http://localhost:5173. There is no backend. "Running" it means
the dev server plus a browser on the page. Use headless Edge over the Chrome DevTools Protocol, through `drive.mjs` next
to this file. It needs Node 22 or later and no npm packages.

## 1. Node is not on PATH

Node is installed at `C:\Program Files\nodejs` but the agent shells don't have it on PATH. Prefix every command:

- Bash: `PATH="/c/Program Files/nodejs:$PATH" npm run dev`
- PowerShell: `$env:Path = "C:\Program Files\nodejs;" + $env:Path; npm.cmd run dev`

## 2. Start the dev server (or reuse one)

Check first. A second server would fail on `--strictPort`, or without it would quietly take another port.

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:5173/   # 200 = already running: skip the start
```

Otherwise start it with the Bash tool, `run_in_background: true`, from the repo root (the folder holding `package.json`):

```bash
PATH="/c/Program Files/nodejs:$PATH" npm run dev -- --port 5173 --strictPort
```

Then wait for it. Don't sleep blindly:

```bash
for i in $(seq 1 30); do curl -s -o /dev/null -w "%{http_code}" http://localhost:5173/ && break; sleep 1; done
```

## 3. Drive it and look

```bash
PATH="/c/Program Files/nodejs:$PATH" node .claude/skills/run-ridgeline/drive.mjs --out "<scratchpad>/run"
```

Options: `--difficulty easy|moderate|hard` (default easy), `--url` (default http://localhost:5173/), and `--steps file.mjs`
(see 4). The driver:

1. Starts Edge headless with a **fresh profile** each time: no saved battle, so the start screen always shows.
2. Waits until the start screen (`#ov.on`) is up and the battle list is filled. A cold Vite start re-optimizes
   dependencies and reloads the page, so a fixed wait is not enough.
3. Saves `1-start.png`, clicks the chosen difficulty, presses `N` to select the next unit, and saves `2-selected.png`
   with that unit's reach in blue.
4. Prints a JSON report (level, round, each side's units and funds, the selected unit, console errors) and exits 1 if
   the page never got ready or logged an error.

**Open the PNGs with Read and look at them.** A blank board or a black overview map means it did not run, whatever the
report says. A good run shows Battle 1, River crossing: the river with three bridges, blue units on the left, a tank
selected with blue squares around it.

## 4. Checking a particular change: `--steps`

Write a module that default-exports `async (h) => { ... }`. It runs after step 3 with the battle under way. `h` holds:

| helper | does |
|---|---|
| `ev(expr)` | evaluates JS in the page (promises awaited) and returns the value |
| `shot(name)` | saves `<out>/<name>.png` |
| `click(x, y, button?)` | clicks viewport pixels; `'right'` opens the repair menu |
| `square(x, y)` | viewport pixels of the centre of **map** square (x, y), or `null` if it is scrolled out of view |
| `key(k)` | presses a game key: `'n'` next unit, `'e'` end turn, `' '` hold, `'r'` repair, `'Escape'` |
| `send(method, params)` | raw CDP call |
| `sleep(ms)` | waits |

Example: move the selected tank on River crossing two squares along the road:

```js
export default async ({ square, click, shot, sleep }) => {
  const [x, y] = await square(4, 11);
  await click(x, y); await sleep(900);
  await shot('3-moved');
};
```

Print to `console.error` in steps: stdout is the JSON report.

## Gotchas

- **Map vs view coordinates.** Maps are bigger than the board, which shows 16 x 11 squares and scrolls (never zooms).
  River crossing starts scrolled 4 rows down, so map row 4 is the top row on screen. Use `square()` and don't work out
  pixels by hand. It returns `null` for squares out of view; scroll with `ev("document.getElementById('scroller').scrollTop = ...")`.
- **Keys:** CDP `keyDown` with `text: 'Escape'` never reaches the page. `key()` sends `rawKeyDown` plus
  `windowsVirtualKeyCode`, which works. Focus the canvas (`#c`) first; the driver does this before pressing `N`.
- **Right-click** fires `contextmenu` only over the visible part of the board (the canvas is bigger than its scroller).
- **A saved battle:** progress lives in localStorage key `ridgeline-save`. In the page, `await import('/src/ui/save.ts')`
  gives `mapId` for building one. Plant it with `ev`, then reload.
- **Escaping:** in JS passed to `ev` from inside a template literal, write `\\n`, not `\n`.
- **Other battles:** set `#set` to `campaign` (or `skirmish`) with `ev` and dispatch `change`. That opens the set's
  first battle not yet won. For a given one, set `#lv` to its `LEVELS` index and dispatch `change`.

- **Leftover Edge.** The driver quits Edge over the protocol, kills its process tree and deletes its profile. A run
  cut off part-way (Ctrl+C, a tool timeout) can leave headless Edge's GPU and renderer processes spinning, and they
  eat enough CPU to make the whole-battle AI tests time out. Find them in PowerShell with
  `Get-CimInstance Win32_Process -Filter "Name = 'msedge.exe'" | ? CommandLine -match 'ridgeline-edge-'`, then stop
  the main one (its command line has `--headless`) with `taskkill /PID <id> /T /F`. Leave every other Edge alone:
  it is the user's.

## Stopping

Stop only the dev server you started, by its background task id. If the user opened it to play, leave it running and
give them http://localhost:5173.
