// Browser front end: input, animation, side panel. All rules come from ../engine.
import { LEVELS, MAP_H, MAP_W } from '../data/levels';
import { CAPTURE_TURNS, DAMAGE, DIFFICULTY, DIFFICULTY_ORDER, MOVE_COST, TERRAIN, UNITS, UNIT_ORDER, type Difficulty, type Team, type Tile, type UnitType } from '../data/rules';
import { Battle, DIRS, canCapture, canHit, inBounds, isAir, key, type Building, type Reach, type Unit } from '../engine/battle';
import { nextAction } from '../engine/ai';
import { PALETTES, TEAM_COLORS, TILE as T, type Colors } from '../render/palette';
import { drawWaterShimmer, paintTerrain } from '../render/terrain';
import { drawUnit, unitIcon } from '../render/units';
import { Effects, label } from '../render/effects';
import { circle, roundRect } from '../render/shapes';
import { buildingIcon, drawBuilding, drawCapture, drawHqFlag } from '../render/buildings';
import { BOMB_FALL, boomSound, fireSound, moveSound, setSound, soundOn, unlockAudio } from './sound';
import { sideAt } from './aim';
import { clearSave, freshSave, loadSave, mapId, writeSave, type Mode, type SavedBattle } from './save';

type Phase = 'idle' | 'select' | 'act' | 'busy' | 'ai' | 'over';
interface View { px: number; py: number; face: number }

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const canvas = $<HTMLCanvasElement>('c');
const g = canvas.getContext('2d')!;
const bg = document.createElement('canvas');
bg.width = MAP_W * T; bg.height = MAP_H * T;
/** The board shows VIEW_W x VIEW_H squares at the usual size; the rest of the map is a scroll away. */
const VIEW_W = 16, VIEW_H = 11;
const scroller = $('scroller');
scroller.style.aspectRatio = `${VIEW_W} / ${VIEW_H}`;
canvas.width = MAP_W * T; canvas.height = MAP_H * T;
canvas.style.width = `${Math.max(1, MAP_W / VIEW_W) * 100}%`;
/** Overview of the whole battlefield in the side panel, above the battle buttons, and its terrain (painted once per battle). */
const mini = $<HTMLCanvasElement>('mini');
const MINI = 16; // overview canvas pixels per square; it shows a little smaller, so it stays sharp
mini.width = MAP_W * MINI; mini.height = MAP_H * MINI;
const mg = mini.getContext('2d')!;
const miniBg = document.createElement('canvas');
miniBg.width = mini.width; miniBg.height = mini.height;

/** The browser's localStorage, or null where it is blocked (the game then runs without saving). */
const store = (() => { try { return localStorage } catch { return null } })();
/** Progress and settings. Written to the browser whenever play comes to rest (see persist). */
let save = loadSave(store) ?? freshSave();
/** Off until the player answers the start screen, so just opening the page saves nothing. */
let saving = false;

let battle: Battle;
let level = 0;
let colors: Colors;
let mode: Mode = save.mode;
let phase: Phase = 'idle';
let sel: Unit | null = null;
let reach: Reach | null = null;
let targets = new Set<Unit>(); // enemies the selected unit can reach and hurt
let acts: Unit[] = []; // enemies it can fire on after moving
let origin = { x: 0, y: 0 };
let inspect: Unit | null = null;
let inspectReach: Reach | null = null;
/** Tile under the pointer, plus where in that tile it is (fx, fy from 0 to 1). */
let hover: { x: number; y: number; fx: number; fy: number } | null = null;
let logLines: string[] = [];
const views = new Map<number, View>();
const fx = new Effects();
/** Copies of units the engine has removed, drawn until their explosion ends. */
const dying = new Map<number, Unit>();

/** Chosen on the start screen and kept for every battle (and the next visit). */
let difficulty: Difficulty = save.difficulty;
setSound(save.sound);

const human = () => mode === '2p' || battle.turn === 0;
const view = (u: Unit) => views.get(u.id)!;

/* ---------- tweening ---------- */
interface Tween { t0: number; d: number; fn: (p: number) => void; done: () => void }
const tweens: Tween[] = [];
const tween = (d: number, fn: (p: number) => void) => new Promise<void>(done => tweens.push({ t0: performance.now(), d, fn, done }));
const sleep = (ms: number) => tween(ms, () => {});

/* ---------- scrolling ---------- */
/** Size of one square on screen, in CSS pixels. */
const squarePx = () => canvas.clientWidth / MAP_W;
/** Whether square x, y is fully in view. */
function inView(x: number, y: number) {
  const sq = squarePx(), l = scroller.scrollLeft, t = scroller.scrollTop;
  return x * sq >= l - 1 && (x + 1) * sq <= l + scroller.clientWidth + 1 && y * sq >= t - 1 && (y + 1) * sq <= t + scroller.clientHeight + 1;
}

/** Scroll smoothly until these squares are in view with a square to spare, unless they already are. */
async function showTiles(tiles: [number, number][]) {
  const sq = squarePx(), fromX = scroller.scrollLeft, fromY = scroller.scrollTop;
  const fit = (lo: number, hi: number, from: number, size: number, max: number) => {
    const a = (lo - 1) * sq, b = (hi + 2) * sq;
    return Math.max(0, Math.min(max, a < from ? a : b > from + size ? b - size : from));
  };
  const xs = tiles.map(t => t[0]), ys = tiles.map(t => t[1]);
  const toX = fit(Math.min(...xs), Math.max(...xs), fromX, scroller.clientWidth, scroller.scrollWidth - scroller.clientWidth);
  const toY = fit(Math.min(...ys), Math.max(...ys), fromY, scroller.clientHeight, scroller.scrollHeight - scroller.clientHeight);
  if (Math.abs(toX - fromX) < 1 && Math.abs(toY - fromY) < 1) return;
  await tween(300, p => {
    const e = p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2; // ease in and out
    scroller.scrollLeft = fromX + (toX - fromX) * e; scroller.scrollTop = fromY + (toY - fromY) * e;
  });
}

/** At the start of a turn: if none of the side's waiting units is in view, scroll to the nearest one. */
function focusTurn() {
  const mine = battle.ready();
  if (!mine.length || mine.some(u => inView(u.x, u.y))) return;
  const sq = squarePx(), cx = (scroller.scrollLeft + scroller.clientWidth / 2) / sq, cy = (scroller.scrollTop + scroller.clientHeight / 2) / sq;
  const off = (u: Unit) => Math.hypot(u.x + 0.5 - cx, u.y + 0.5 - cy);
  const u = mine.reduce((a, b) => off(a) <= off(b) ? a : b);
  void showTiles([[u.x, u.y]]);
}

/** The mouse at any edge of the board scrolls the map that way, faster the closer it gets. */
function edgeScroll(dt: number) {
  if (!mouse || $('ov').classList.contains('on')) return;
  const r = scroller.getBoundingClientRect(), sq = squarePx();
  const band = 0.4 * sq; // under half a square, so pointing at a unit on the edge does not scroll
  const push = (near: number, far: number) => near < band ? -(1 - Math.max(0, near) / band) : far < band ? 1 - Math.max(0, far) / band : 0;
  const step = (p: number) => Math.sign(p) * (0.4 + 0.6 * Math.abs(p)) * 8 * sq * dt; // up to 8 squares a second
  const px = push(mouse.x - r.left, r.right - mouse.x), py = push(mouse.y - r.top, r.bottom - mouse.y);
  if (px) scroller.scrollLeft += step(px);
  if (py) scroller.scrollTop += step(py);
}

/** Centre the view on the overview point under the pointer. */
function jumpTo(e: PointerEvent) {
  const r = mini.getBoundingClientRect(), sq = squarePx();
  scroller.scrollLeft = (e.clientX - r.left) / r.width * MAP_W * sq - scroller.clientWidth / 2;
  scroller.scrollTop = (e.clientY - r.top) / r.height * MAP_H * sq - scroller.clientHeight / 2;
}
mini.addEventListener('pointerdown', e => { mini.setPointerCapture(e.pointerId); jumpTo(e) });
mini.addEventListener('pointermove', e => { if (e.buttons & 1) jumpTo(e) });

const STEP_MS = 95; // time to cross one square

async function walk(u: Unit, path: [number, number][]) {
  const v = view(u);
  if (path.length > 1) moveSound(u.type, path.length - 1, STEP_MS / 1000);
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1], [bx, by] = path[i];
    if (bx !== ax) v.face = bx > ax ? 1 : -1;
    await tween(STEP_MS, p => { v.px = (ax + (bx - ax) * p) * T; v.py = (ay + (by - ay) * p) * T });
  }
}

async function shootFx(a: Unit, d: Unit) {
  if (d.x !== a.x) view(a).face = d.x > a.x ? 1 : -1;
  const ax = a.x * T + T / 2, ay = a.y * T + T / 2, dx = d.x * T + T / 2, dy = d.y * T + T / 2;
  const fall = a.type === 'bomber' ? BOMB_FALL * 1000 : 0; // bombs burst when the whistle ends
  if (fall) for (let i = 0; i < 3; i++) fx.boom(dx - 8 + i * 8, dy - 4 + (i % 2) * 8, 12, fall + i * 90, 450);
  else { fx.shot(ax + (dx - ax) * 0.3, ay + (dy - ay) * 0.3 - 4, dx, dy, a.type === 'rocket' ? '#ffcf6a' : '#fff3b0'); fx.boom(dx, dy, 7, 120) }
  fireSound(a.type);
  await sleep(fall + 420);
}

/* ---------- flow ---------- */
/** Open battlefield `i`: a new battle, or the saved one in `state`. */
function loadLevel(i: number, state?: SavedBattle) {
  // Stop whatever the last battle had running: its moves wait on tweens, which now never finish.
  tweens.length = 0; clearTimeout(aiTimer); clearTimeout(autoEnd);
  level = i;
  const L = LEVELS[i];
  battle = new Battle(L, mode === 'ai' ? difficulty : 'hard');
  if (state) battle.restore(state);
  colors = PALETTES[L.palette];
  views.clear(); dying.clear();
  for (const u of battle.units) views.set(u.id, { px: u.x * T, py: u.y * T, face: u.team ? -1 : 1 });
  phase = 'idle'; sel = null; reach = null; acts = []; targets = new Set(); inspect = null; inspectReach = null;
  fx.clear();
  const bgc = bg.getContext('2d')!;
  paintTerrain(bgc, L.map, colors);
  for (const h of battle.buildings) drawBuilding(bgc, h.x, h.y, h.team);
  paintOverview();
  // start with the side about to play in view, and its own headquarters too where they fit on the board together
  const team = mode === '2p' ? battle.turn : 0, side = battle.unitsOf(team), sq = squarePx();
  if (side.length) {
    const pts = [...side, ...battle.buildings.filter(h => h.team === team)];
    const centre = (c: (p: { x: number; y: number }) => number, view: number) => {
      const lo = Math.min(...pts.map(c)), hi = Math.max(...pts.map(c)) + 1;
      return hi - lo <= view ? (lo + hi) / 2 : side.reduce((s, u) => s + c(u) + 0.5, 0) / side.length;
    };
    scroller.scrollLeft = centre(p => p.x, VIEW_W) * sq - scroller.clientWidth / 2;
    scroller.scrollTop = centre(p => p.y, VIEW_H) * sq - scroller.clientHeight / 2;
  }
  $('ov').classList.remove('on');
  if (state) { logLines = state.log; showLog() }
  else { logLines = []; log(`Battle ${i + 1}: ${L.name}${mode === 'ai' ? ` (${DIFFICULTY[difficulty].name})` : ''}. ${L.brief}`) }
  save.level = i;
  drawLevelButtons(); banner(L.name, TEAM_COLORS[0].main); updatePanel();
  persist();
}

function log(s: string) {
  logLines = [s, ...logLines].slice(0, 30);
  showLog();
}
function showLog() { $('log').replaceChildren(...logLines.map(l => Object.assign(document.createElement('li'), { textContent: l }))) }

/** Save progress: settings, battles won, and the battle unless it is over. Call when play is at rest (nothing half done). */
function persist() {
  if (!saving) return;
  Object.assign(save, { difficulty, mode, sound: soundOn });
  save.battle = phase === 'over' ? null : { level, map: mapId(level), ...battle.snapshot(), log: logLines };
  writeSave(store, save);
}

let bannerTimer = 0;
function banner(text: string, col: string) {
  const b = $('ban'); b.textContent = text; b.style.color = col; b.classList.add('on');
  clearTimeout(bannerTimer); bannerTimer = window.setTimeout(() => b.classList.remove('on'), 1100);
}

function select(u: Unit) {
  sel = u; inspect = null; inspectReach = null; phase = 'select'; origin = { x: u.x, y: u.y };
  reach = battle.reachable(u);
  targets = new Set();
  for (const e of battle.units) {
    if (e.team === u.team || !canHit(u.type, e.type)) continue;
    if (DIRS.some(([dx, dy]) => reach!.get(key(e.x + dx, e.y + dy))?.canEnd && inBounds(e.x + dx, e.y + dy))) targets.add(e);
  }
  updatePanel();
}

function clearSelection() { sel = null; reach = null; acts = []; targets = new Set(); inspect = null; inspectReach = null }
function deselect() { clearSelection(); phase = 'idle'; updatePanel() }

async function moveTo(u: Unit, x: number, y: number) {
  phase = 'busy';
  const r = reach!; reach = null; targets = new Set();
  const path = battle.move(u, x, y, r);
  await walk(u, path);
  afterMove(u);
}

function afterMove(u: Unit) {
  acts = battle.targetsFrom(u);
  if (acts.length) { phase = 'act'; reach = null; targets = new Set(); updatePanel() }
  else finish(u);
}

function finish(u: Unit) { battle.finish(u); clearSelection(); phase = 'idle'; updatePanel(); persist(); checkAllDone() }

function undoMove() {
  if (phase !== 'act' || !sel) return;
  const u = sel;
  u.x = origin.x; u.y = origin.y;
  Object.assign(view(u), { px: u.x * T, py: u.y * T });
  acts = []; select(u);
}

/**
 * Tile next to `e` the selected unit fires from. Pointing near one of the enemy's edges picks that side, if the
 * unit can stop there. Otherwise: stay put if already next to it, else the side that is cheapest to reach.
 */
function attackTile(u: Unit, e: Unit): [number, number] | null {
  const side = hover && hover.x === e.x && hover.y === e.y ? sideAt(hover.fx, hover.fy) : null;
  let best: { x: number; y: number; s: number } | null = null;
  for (const [dx, dy] of DIRS) {
    const x = e.x + dx, y = e.y + dy;
    if (!inBounds(x, y)) continue;
    const s = reach?.get(key(x, y));
    if (!s || !s.canEnd) continue;
    if (side && side[0] === dx && side[1] === dy) return [x, y];
    const score = (x === u.x && y === u.y ? 100 : 0) - s.cost;
    if (!best || score > best.s) best = { x, y, s: score };
  }
  return best && [best.x, best.y];
}

async function moveAndAttack(u: Unit, e: Unit) {
  const at = attackTile(u, e);
  if (!at) return;
  phase = 'busy';
  const r = reach!; reach = null; targets = new Set();
  await walk(u, battle.move(u, at[0], at[1], r));
  await attack(u, e);
}

async function attack(a: Unit, d: Unit) {
  phase = 'busy'; acts = []; updatePanel();
  dying.set(a.id, { ...a }); dying.set(d.id, { ...d });
  const res = battle.attack(a, d);
  fx.text(d.x * T + T / 2, d.y * T + 6, `-${res.dealt}`);
  await shootFx(a, d);
  let msg = `${TEAM_COLORS[a.team].name} ${UNITS[a.type].name} hits ${UNITS[d.type].name} for ${res.dealt}`;
  if (res.kills) { await explode(d); msg += ', destroyed it' }
  else if (res.back) {
    await sleep(150);
    fx.text(a.x * T + T / 2, a.y * T + 6, `-${res.back}`);
    await shootFx(d, a);
    msg += `, takes ${res.back} back`;
    if (res.attackerDestroyed) { await explode(a); msg += ' and was destroyed' }
  }
  log(msg + '.');
  dying.clear();
  clearSelection(); phase = 'idle'; updatePanel();
  if (!checkEnd()) checkAllDone();
  persist();
}

async function explode(u: Unit) {
  fx.boom(u.x * T + T / 2, u.y * T + T / 2, 24, 0, 650); boomSound();
  await sleep(250); views.delete(u.id); dying.delete(u.id); await sleep(300);
}

function checkEnd() {
  const w = battle.winner();
  if (w === null) return false;
  phase = 'over';
  const next: OverlayAction[] = level < 3 ? [['Next battle', () => loadLevel(level + 1)]] : [];
  if (mode === 'ai') {
    const won = w === 0;
    if (won) { save.won[difficulty][level] = true; save.level = Math.min(level + 1, LEVELS.length - 1) } // next visit opens the next battle
    const how = battle.lost !== null ? (won ? 'You captured the enemy headquarters. ' : 'Enemy infantry captured your headquarters. ') : '';
    showOverlay(won ? 'Victory' : 'Defeat',
      how + (won ? (level < 3 ? `${LEVELS[level].name} is yours in ${battle.round} rounds on ${DIFFICULTY[difficulty].name}.` : `All four battlefields taken on ${DIFFICULTY[difficulty].name}. Ridgeline is yours.`) : battle.lost !== null ? 'Regroup and try again.' : 'Your army was wiped out. Regroup and try again.'),
      won ? [...next, ['Replay', () => loadLevel(level)]] : [['Play again', () => loadLevel(level)]],
      TEAM_COLORS[won ? 0 : 1].main);
  } else {
    showOverlay(`${TEAM_COLORS[w].name} wins`, `${TEAM_COLORS[w].name} ${battle.lost !== null ? `captured the ${TEAM_COLORS[battle.lost].name} headquarters and ` : ''}took ${LEVELS[level].name} in ${battle.round} rounds.`,
      [['Rematch', () => loadLevel(level)], ...next], TEAM_COLORS[w].main);
  }
  drawLevelButtons(); updatePanel();
  return true;
}

type OverlayAction = [label: string, run: () => void, hint?: string];
let overlayClosable = false;

/**
 * Popup over the map. End-of-battle popups end with "Back to options", which closes them so the side panel can be used.
 * The start screen passes closable = false: the player has to pick a difficulty.
 */
function showOverlay(title: string, text: string, actions: OverlayAction[], col: string, closable = true, focus = 0, closeLabel = 'Back to options') {
  $('ovT').textContent = title; $('ovT').style.color = col; $('ovP').textContent = text;
  const all = closable ? [...actions, [closeLabel, closeOverlay] as OverlayAction] : actions;
  const buttons = all.map(([label, run, hint]) => {
    const b = Object.assign(document.createElement('button'), { onclick: run });
    if (hint) b.append(Object.assign(document.createElement('b'), { textContent: label }), Object.assign(document.createElement('small'), { textContent: hint }));
    else b.textContent = label;
    return b;
  });
  $('ovBtns').replaceChildren(...buttons);
  $('ovBtns').classList.toggle('stack', actions.some(a => a[2]));
  overlayClosable = closable;
  $('ov').classList.add('on'); buttons[focus].focus();
}

/** Close the popup and leave the finished battle on screen, with focus on the battle list. */
function closeOverlay() {
  $('ov').classList.remove('on');
  document.querySelector<HTMLButtonElement>('#lv button.cur')?.focus();
}

const panel = document.querySelector<HTMLElement>('aside.panel')!;

/**
 * Start screen: carry on with the saved battle, or pick the difficulty every battle against the computer uses
 * (which starts the shown battle over). `note` goes in front of the text.
 */
function startScreen(note = '') {
  const where = `Battle ${level + 1}: ${LEVELS[level].name}`;
  const picks = DIFFICULTY_ORDER.map(d => [DIFFICULTY[d].name, () => setDifficulty(d), DIFFICULTY[d].blurb] as OverlayAction);
  if (save.battle) {
    showOverlay('Ridgeline Command', `${note}A game by 3boys&dad. Welcome back! Continue your battle, or choose a difficulty to start it over.`,
      [['Continue', play, `${where} · round ${battle.round} · ${mode === 'ai' ? DIFFICULTY[difficulty].name : 'two players'}`], ...picks], 'var(--kh)', false);
  } else {
    showOverlay('Ridgeline Command', `${note}A game by 3boys&dad. ${save.level ? `Next up: ${where}. ` : ''}Choose a difficulty: it applies to every battle against the computer. You can change it later in the side panel.`,
      picks, 'var(--kh)', false, DIFFICULTY_ORDER.indexOf(difficulty));
  }
  panel.inert = true; // the side panel waits for an answer
}

/** Leave the start screen. From here on progress is saved. */
function play() {
  saving = true; panel.inert = false;
  closeOverlay(); persist(); turnBanner();
  if (mode === 'ai' && battle.turn === 1) aiTimer = window.setTimeout(aiTurn, 700); // saved during the enemy's turn
  else checkAllDone();
}

/** Use `d` from now on, remember it, and restart the current battle with it. */
function setDifficulty(d: Difficulty) {
  difficulty = d;
  saving = true; panel.inert = false;
  $<HTMLSelectElement>('diff').value = d;
  loadLevel(level);
}

function confirmClear() {
  showOverlay('Clear saved progress?', 'This forgets the battles you have won on every difficulty, the battle in progress and your settings. It cannot be undone.',
    [['Clear progress', clearProgress]], 'var(--em)', true, 1, 'Cancel');
}

/** Forget everything saved and go back to the start screen, as on a first visit. */
function clearProgress() {
  clearSave(store);
  save = freshSave(); saving = false;
  difficulty = save.difficulty; mode = save.mode; setSound(save.sound);
  showSettings();
  loadLevel(0);
  startScreen('Saved progress cleared. ');
}

let autoEnd = 0, aiTimer = 0;
function checkAllDone() {
  if (phase === 'over' || !human()) return;
  if (!battle.ready().length) {
    clearTimeout(autoEnd);
    autoEnd = window.setTimeout(() => { if (phase === 'idle' && human()) endTurn() }, 500);
  }
}

function endTurn() {
  if (phase === 'busy' || phase === 'over' || phase === 'ai') return;
  clearSelection();
  const side = battle.turn;
  for (const h of battle.endTurn()) logCapture(h, side);
  if (checkEnd()) { persist(); return } // a headquarters was captured
  phase = 'idle';
  turnBanner(); updatePanel(); persist();
  if (mode === 'ai' && battle.turn === 1) aiTimer = window.setTimeout(aiTurn, 700);
  else focusTurn();
}

/** Battle log line for a headquarters whose capture moved on (or stopped) at the end of `side`'s turn. */
function logCapture(h: Building, side: Team) {
  const p = battle.captureProgress(h), owner = TEAM_COLORS[h.team].name;
  if (p >= CAPTURE_TURNS) log(`${TEAM_COLORS[side].name} captured the ${owner} headquarters!`);
  else if (p) log(`${TEAM_COLORS[side].name} infantry is capturing the ${owner} headquarters: ${p} of ${CAPTURE_TURNS} turns.`);
  else log(`The ${owner} headquarters is safe again.`);
}

function turnBanner() {
  const t = battle.turn;
  banner(mode === 'ai' ? (t ? 'Enemy turn' : `Round ${battle.round}, your move`) : `${TEAM_COLORS[t].name}, round ${battle.round}`, TEAM_COLORS[t].main);
}

async function aiTurn() {
  if (phase === 'over' || mode !== 'ai' || battle.turn !== 1) return;
  phase = 'ai'; updatePanel();
  for (let a = nextAction(battle); a; a = nextAction(battle)) {
    await showTiles([[a.unit.x, a.unit.y], [a.x, a.y], ...(a.target ? [[a.target.x, a.target.y] as [number, number]] : [])]); // keep the enemy's move in view
    await sleep(180);
    const path = battle.move(a.unit, a.x, a.y, a.reach);
    await walk(a.unit, path);
    if (a.target) { await sleep(100); await attack(a.unit, a.target); if ((phase as Phase) === 'over') return; phase = 'ai' }
    else { battle.finish(a.unit); persist() }
  }
  phase = 'idle';
  endTurn();
}

function nextUnit() {
  if (!human() || !['idle', 'select', 'act'].includes(phase)) return;
  if (phase === 'act' && sel) finish(sel);
  const mine = battle.ready();
  if (!mine.length) return;
  const i = sel ? mine.indexOf(sel) : -1;
  select(mine[(i + 1) % mine.length]);
}
function hold() { if (sel && (phase === 'select' || phase === 'act')) finish(sel) }

/* ---------- input ---------- */
/** Last mouse position over the map (client pixels), or null. Kept so the hovered square stays right while the map scrolls. */
let mouse: { x: number; y: number } | null = null;
/** The square at client point cx, cy, plus where in that square it is (fx, fy from 0 to 1). */
function pointAt(cx: number, cy: number) {
  const r = canvas.getBoundingClientRect();
  const gx = (cx - r.left) / r.width * MAP_W, gy = (cy - r.top) / r.height * MAP_H;
  const x = Math.floor(gx), y = Math.floor(gy);
  return { x, y, fx: gx - x, fy: gy - y };
}
function hoverAt(cx: number, cy: number) {
  const t = pointAt(cx, cy), newTile = !hover || hover.x !== t.x || hover.y !== t.y;
  hover = t; // kept fresh inside a tile too: the attack side follows the pointer
  if (newTile) updatePanel();
}

canvas.addEventListener('click', e => {
  if (!human() || !['idle', 'select', 'act'].includes(phase)) return;
  hover = pointAt(e.clientX, e.clientY); // a tap may arrive without a mousemove first
  const { x, y } = hover;
  if (!inBounds(x, y)) return;
  const u = battle.unitAt(x, y);
  if (phase === 'act' && sel) {
    if (u && acts.includes(u)) void attack(sel, u);
    else if (u === sel) finish(sel);
    return;
  }
  if (phase === 'select' && sel) {
    if (u === sel) return deselect(); // put it down again: it has not moved, so it can still be picked
    if (u && u.team !== battle.turn && targets.has(u)) return void moveAndAttack(sel, u);
    if (!u && reach?.get(key(x, y))?.canEnd) return void moveTo(sel, x, y);
  }
  if (u && u.team === battle.turn && !u.done) return select(u);
  if (u) { clearSelection(); phase = 'idle'; inspect = u; inspectReach = battle.reachable(u); updatePanel(); return }
  deselect();
});
canvas.addEventListener('contextmenu', e => { e.preventDefault(); if (phase === 'act') undoMove(); else if (phase === 'select' || phase === 'idle') deselect() });
canvas.addEventListener('pointermove', e => {
  mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null; // edge scrolling is for a mouse; on a touch screen the overview moves the view
  hoverAt(e.clientX, e.clientY);
});
canvas.addEventListener('pointerleave', () => { mouse = null; hover = null; updatePanel() });
scroller.addEventListener('scroll', () => { if (mouse) hoverAt(mouse.x, mouse.y) }); // the map moved under the mouse
document.addEventListener('keydown', e => {
  if ((e.target as HTMLElement).tagName === 'SELECT') return;
  if ($('ov').classList.contains('on')) { if (e.key === 'Escape' && overlayClosable) closeOverlay(); return } // no game keys behind a popup
  if (e.key === 'Escape') { if (phase === 'act') undoMove(); else if (phase === 'select') deselect() }
  else if (e.key.toLowerCase() === 'n') nextUnit();
  else if (e.key === ' ' && (document.activeElement === canvas || document.activeElement === document.body)) { e.preventDefault(); hold() }
  else if (e.key.toLowerCase() === 'e' && human()) endTurn();
});
$('next').onclick = nextUnit;
$('wait').onclick = hold;
$('end').onclick = () => { if (human()) endTurn() };
$('restart').onclick = () => loadLevel(level);
$('clear').onclick = confirmClear;
$('snd').onclick = () => {
  setSound(!soundOn); showSettings();
  save.sound = soundOn; if (saving) writeSave(store, save); // only the setting: the battle may be mid-move
};
$<HTMLSelectElement>('mode').onchange = e => {
  mode = (e.target as HTMLSelectElement).value as Mode;
  showSettings();
  loadLevel(level);
};
$('diff').replaceChildren(...DIFFICULTY_ORDER.map(d => Object.assign(document.createElement('option'), { value: d, textContent: `Difficulty: ${DIFFICULTY[d].name.toLowerCase()}` })));
$<HTMLSelectElement>('diff').onchange = e => setDifficulty((e.target as HTMLSelectElement).value as Difficulty);
// Browsers start sound only after the player clicks or presses a key.
for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, unlockAudio, { once: true });

/** Show the current settings in the side panel. */
function showSettings() {
  $<HTMLSelectElement>('mode').value = mode;
  $<HTMLSelectElement>('diff').value = difficulty;
  $<HTMLSelectElement>('diff').disabled = mode === '2p'; // difficulty only changes the computer opponent
  $('snd').textContent = 'Sound: ' + (soundOn ? 'on' : 'off');
}

/* ---------- side panel ---------- */
function drawLevelButtons() {
  const won = save.won[difficulty];
  $('lv').replaceChildren(...LEVELS.map((L, i) => {
    const b = document.createElement('button');
    b.textContent = `${i + 1}. ${L.name}${won[i] ? ' ✓' : ''}`;
    b.className = i === level ? 'cur' : '';
    b.onclick = () => loadLevel(i);
    return b;
  }));
  $('prog').textContent = `Won on ${DIFFICULTY[difficulty].name}: ${LEVELS.filter((_, i) => won[i]).length} of ${LEVELS.length}. Progress is saved in this browser.`;
}

function updatePanel() {
  const t = battle.turn;
  $('chip').style.background = TEAM_COLORS[t].main;
  $('turnT').textContent = phase === 'over' ? 'Battle over'
    : mode === 'ai' ? (t ? `Round ${battle.round} · Enemy moving` : `Round ${battle.round} · Your turn`)
    : `Round ${battle.round} · ${TEAM_COLORS[t].name}'s turn`;
  const count = (team: Team) => battle.unitsOf(team).length;
  $('count').innerHTML = ([0, 1] as Team[]).map(k => `<span style="color:${TEAM_COLORS[k].light}">${TEAM_COLORS[k].name}: ${count(k)} unit${count(k) === 1 ? '' : 's'}</span>`).join('');
  const left = battle.ready().length;
  $('end').classList.toggle('glow', human() && left === 0 && phase !== 'over');

  const hovered = hover && inBounds(hover.x, hover.y) ? battle.unitAt(hover.x, hover.y) ?? null : null;
  const u = sel || inspect || hovered;
  const box = $('info');
  const hq = hover && inBounds(hover.x, hover.y) ? battle.buildingAt(hover.x, hover.y) : undefined;
  if (!u && hq) {
    const name = TEAM_COLORS[hq.team].name;
    box.innerHTML = `<div class="info"><span id="ic"></span><b>${name} headquarters</b><span style="color:${TEAM_COLORS[hq.team].light};font-size:15px">Cannot move</span></div>
      <p class="hint" style="margin-top:6px">Enemy infantry (a rifle squad or rocket team) that ends ${CAPTURE_TURNS} turns in a row here captures it, and ${name} loses the battle. Any ${name} unit standing on it keeps them off.</p>`;
    $('ic').replaceWith(buildingIcon(hq.team, 28));
    return;
  }
  if (!u) {
    box.innerHTML = `<p class="hint">${phase === 'ai' ? 'The enemy is moving.' : human() ? `${left} of your units still to move. Click one to see where it can go.` : ''}</p>`;
    return;
  }
  const on = battle.buildingAt(u.x, u.y);
  const hqLine = !on ? '' : `<p class="hint" style="margin-top:6px"><b style="font-size:15px">${on.team === u.team ? 'Guarding its headquarters: enemy infantry cannot step on it.'
    : canCapture(u.type) ? `Capturing the ${TEAM_COLORS[on.team].name} headquarters: ${battle.captureProgress(on)} of ${CAPTURE_TURNS} turns done.`
    : `On the ${TEAM_COLORS[on.team].name} headquarters. Only infantry can capture it.`}</b></p>`;
  const S = UNITS[u.type], tiles = (c: number) => Math.floor(S.mp / c);
  const hpPct = u.hp / S.health * 100;
  const hpCol = hpPct > 60 ? '#7bd35a' : hpPct > 30 ? '#e2c44a' : '#e2553a';
  box.innerHTML = `<div class="info"><span id="ic"></span><b>${S.name}</b><span style="color:${TEAM_COLORS[u.team].light};font-size:15px">${TEAM_COLORS[u.team].name}${u.done ? ' · moved' : ''} · on ${isAir(u.type) ? 'the air' : TERRAIN[battle.tile(u.x, u.y)].name.toLowerCase()}</span></div>
    <div class="hp"><i style="width:${hpPct}%;background:${hpCol}"></i></div>
    <div class="stats"><span>Health <b>${u.hp}/${S.health}</b></span><span>Damage <b>${damageRange(u.type, false)}</b> ground · <b>${damageRange(u.type, true)}</b> air</span><span>Move <b>${S.mc === 'air' ? tiles(2) : tiles(MOVE_COST[S.mc]['.']) + '–' + tiles(2)}</b></span></div>
    <p class="hint" style="margin-top:6px">${S.blurb}</p>${hqLine}${forecastHtml(hovered)}${phase === 'act' && u === sel ? '<p class="hint" style="margin-top:6px">Click a red-ringed enemy to fire, or Hold. Esc takes the move back.</p>' : ''}${phase === 'select' && u === sel ? '<p class="hint" style="margin-top:6px">Point at an edge of a red-ringed enemy to choose the side you attack from. Click this unit again to put it down.</p>' : ''}`;
  $('ic').replaceWith(unitIcon(u.type, u.team, 28));
}

/** Damage a unit deals to ground (or air) targets: "20", "20–30", or "–" if it can't hit them. */
function damageRange(t: UnitType, air: boolean) {
  const v = UNIT_ORDER.filter(d => isAir(d) === air).map(d => DAMAGE[t][d]).filter(n => n > 0);
  if (!v.length) return '–';
  const lo = Math.min(...v), hi = Math.max(...v);
  return lo === hi ? `${lo}` : `${lo}–${hi}`;
}

function firingSpot(target: Unit): [number, number] | null {
  if (!sel) return null;
  if (phase === 'act' && acts.includes(target)) return [sel.x, sel.y];
  if (phase === 'select' && targets.has(target)) return attackTile(sel, target);
  return null;
}

function forecastHtml(target: Unit | null) {
  if (!sel || !target || target.team === sel.team) return '';
  const at = firingSpot(target);
  if (!at) return canHit(sel.type, target.type) ? '' : `<div class="fc">${UNITS[sel.type].name} cannot hurt a ${UNITS[target.type].name.toLowerCase()}.</div>`;
  const f = battle.forecast(sel, target);
  return `<div class="fc">Fire on ${UNITS[target.type].name.toLowerCase()}: deal <b>${f.dealt}</b>${f.kills ? ' (destroys it)' : `, take <b>${f.back}</b> back`}</div>`;
}

/* ---------- render loop ---------- */
function tint(r: Reach, fill: string, edge: string) {
  for (const s of r.values()) {
    if (!s.canEnd) continue;
    g.fillStyle = fill; g.fillRect(s.x * T + 1, s.y * T + 1, T - 2, T - 2);
    g.strokeStyle = edge; g.lineWidth = 1.5; g.strokeRect(s.x * T + 2.5, s.y * T + 2.5, T - 5, T - 5);
  }
}

let lastFrame = 0;
function frame(now: number) {
  edgeScroll(Math.min(0.05, (now - (lastFrame || now)) / 1000));
  lastFrame = now;
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i], p = Math.min(1, (now - tw.t0) / tw.d);
    tw.fn(p);
    if (p >= 1) { tweens.splice(i, 1); tw.done() }
  }
  g.drawImage(bg, 0, 0);
  drawWaterShimmer(g, battle.map, colors, now);
  const pulse = 0.5 + 0.5 * Math.sin(now / 220);
  if (reach && phase === 'select') tint(reach, 'rgba(80,160,255,.32)', 'rgba(220,240,255,.7)');
  if (inspectReach && inspect) tint(inspectReach, 'rgba(255,130,60,.25)', 'rgba(255,200,160,.5)');

  // path preview
  if (phase === 'select' && sel && hover && reach && inBounds(hover.x, hover.y)) {
    const hu = battle.unitAt(hover.x, hover.y);
    const end = hu ? (targets.has(hu) ? attackTile(sel, hu) : null) : reach.get(key(hover.x, hover.y))?.canEnd ? [hover.x, hover.y] as [number, number] : null;
    if (end && (end[0] !== sel.x || end[1] !== sel.y)) {
      const p = Battle.path(reach, end[0], end[1]);
      g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = 0.85;
      g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x * T + T / 2, y * T + T / 2) : g.moveTo(x * T + T / 2, y * T + T / 2)); g.stroke();
      g.globalAlpha = 1; circle(g, end[0] * T + T / 2, end[1] * T + T / 2, 6, '#fff');
    }
  }

  const rings = phase === 'act' ? acts : phase === 'select' ? [...targets] : [];
  for (const e of rings) { g.strokeStyle = `rgba(255,60,40,${0.6 + 0.4 * pulse})`; g.lineWidth = 3; g.strokeRect(e.x * T + 3, e.y * T + 3, T - 6, T - 6) }

  // units: everything that still has a view (dying units keep theirs until the explosion ends)
  const sorted = battle.units.filter(u => views.has(u.id)).sort((a, b) => (Number(isAir(a.type)) - Number(isAir(b.type))) || view(a).py - view(b).py);
  for (const u of sorted) {
    const v = view(u), cx = v.px + T / 2, cy = v.py + T / 2;
    const greyed = u.done && phase !== 'over' && u.team === battle.turn;
    if (u === sel) { g.strokeStyle = '#ffe066'; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, cy + 14, 19 + pulse * 2, 7 + pulse, 0, 0, Math.PI * 2); g.stroke() }
    if (greyed) { g.save(); g.filter = 'grayscale(.85) brightness(.8)' }
    drawUnit(g, u.type, cx, cy, u.team, v.face, now);
    if (greyed) g.restore();
    const left = Math.max(0, u.hp) / UNITS[u.type].health;
    if (left < 1) {
      roundRect(g, v.px + 8, v.py + T - 7, T - 16, 5, 2, '#000a');
      roundRect(g, v.px + 9, v.py + T - 6, (T - 18) * left, 3, 1.5, left > 0.6 ? '#7bd35a' : left > 0.3 ? '#e2c44a' : '#ff5a3a');
    }
    if (!u.done && u.team === battle.turn && human() && phase !== 'over' && u !== sel) circle(g, v.px + T - 7, v.py + 7, 4, '#ffe066');
  }
  // units removed by the engine but still exploding
  for (const [id, v] of views) if (!battle.units.some(u => u.id === id)) {
    const ghost = dying.get(id);
    if (ghost) drawUnit(g, ghost.type, v.px + T / 2, v.py + T / 2, ghost.team, v.face, now);
  }
  // headquarters with a unit on them: their flag, plus ring and turns captured so far for enemy infantry
  for (const h of battle.buildings) {
    const on = battle.unitAt(h.x, h.y);
    if (on) drawHqFlag(g, h.x, h.y, h.team);
    if (on && on.team !== h.team && canCapture(on.type)) drawCapture(g, h.x, h.y, battle.captureProgress(h), CAPTURE_TURNS, on.team, pulse);
  }
  fx.draw(g, now);

  if (sel && hover && inBounds(hover.x, hover.y) && phase !== 'busy') {
    const hu = battle.unitAt(hover.x, hover.y);
    const at = hu && firingSpot(hu);
    if (hu && at) {
      const f = battle.forecast(sel, hu);
      const k = MAP_W * T / canvas.clientWidth; // map pixels per screen pixel: keep the label inside the part in view
      const above = hu.y * T - 24;
      label(g, f.kills ? `-${f.dealt}  destroys` : `-${f.dealt}  back -${f.back}`, hu.x * T + T / 2, above >= scroller.scrollTop * k ? above : hu.y * T + T + 2,
        scroller.scrollLeft * k, (scroller.scrollLeft + scroller.clientWidth) * k);
    }
  }
  drawOverview();
  requestAnimationFrame(frame);
}

/** The overview's fixed part, once per battle: the terrain, shrunk, and a marker for each headquarters. */
function paintOverview() {
  const c = miniBg.getContext('2d')!, s = MINI;
  c.imageSmoothingQuality = 'high';
  c.drawImage(bg, 0, 0, miniBg.width, miniBg.height);
  for (const h of battle.buildings) {
    roundRect(c, h.x * s, h.y * s, s, s, 3, '#fff');
    roundRect(c, h.x * s + 2.5, h.y * s + 2.5, s - 5, s - 5, 2, TEAM_COLORS[h.team].main);
  }
}

/** The overview: the whole battlefield, a dot per unit, and a frame round the part the board shows. */
function drawOverview() {
  const s = MINI, sq = squarePx();
  mg.drawImage(miniBg, 0, 0);
  for (const u of battle.units) {
    const v = views.get(u.id), x = (v ? v.px / T : u.x) + 0.5, y = (v ? v.py / T : u.y) + 0.5;
    circle(mg, x * s, y * s, s * 0.38, '#000c');
    circle(mg, x * s, y * s, s * 0.27, u === sel ? '#ffe066' : TEAM_COLORS[u.team].main);
  }
  mg.strokeStyle = '#ffe066'; mg.lineWidth = 3;
  mg.strokeRect(scroller.scrollLeft / sq * s + 1.5, scroller.scrollTop / sq * s + 1.5, VIEW_W * s - 3, VIEW_H * s - 3);
}


/* ---------- field manual ---------- */
function buildManual() {
  const most = Math.max(...UNIT_ORDER.map(t => UNITS[t].health));
  $('cards').innerHTML = UNIT_ORDER.map(t => {
    const S = UNITS[t];
    return `<div class="card"><span data-ic="${t}"></span><div><h4>${S.name}</h4><p>${S.blurb}</p></div><div class="bars">` +
      `<div class="bar"><span>Health</span><div><i style="width:${S.health / most * 100}%;background:#7bd35a"></i></div><b>${S.health}</b></div></div></div>`;
  }).join('');
  document.querySelectorAll<HTMLElement>('[data-ic]').forEach(s => {
    const c = unitIcon(s.dataset.ic as Unit['type'], 0, 32);
    c.style.background = PALETTES.grass.f1;
    s.replaceWith(c);
  });
  const cols: Tile[] = ['=', '.', 'f', 'M', '~'];
  $('dmg').innerHTML = `<tr><th>Shooter</th>${UNIT_ORDER.map(t => `<th>${UNITS[t].name}</th>`).join('')}</tr>` +
    UNIT_ORDER.map(a => `<tr><td>${UNITS[a].name}</td>${UNIT_ORDER.map(d => DAMAGE[a][d] ? `<td>${DAMAGE[a][d]}</td>` : '<td class="no">–</td>').join('')}</tr>`).join('');
  $('terr').innerHTML = `<tr><th>Unit</th>${cols.map(t => `<th>${TERRAIN[t].name}</th>`).join('')}</tr>` +
    UNIT_ORDER.map(t => {
      const S = UNITS[t];
      return `<tr><td>${S.name}</td>${cols.map(k => { const c = MOVE_COST[S.mc][k]; return c ? `<td>${Math.floor(S.mp / c)}</td>` : '<td class="no">no</td>' }).join('')}</tr>`;
    }).join('');
}

buildManual();
showSettings();
if (save.battle) loadLevel(save.battle.level, save.battle);
else loadLevel(save.level);
startScreen();
requestAnimationFrame(frame);
