// Browser front end: input, animation, side panel. All rules come from ../engine.
import { LEVELS, MAP_H, MAP_W } from '../data/levels';
import { DAMAGE, MOVE_COST, TERRAIN, UNITS, UNIT_ORDER, type Team, type Tile, type UnitType } from '../data/rules';
import { Battle, DIRS, canHit, inBounds, isAir, key, type Reach, type Unit } from '../engine/battle';
import { nextAction } from '../engine/ai';
import { PALETTES, TEAM_COLORS, TILE as T, type Colors } from '../render/palette';
import { drawWaterShimmer, paintTerrain } from '../render/terrain';
import { drawUnit, unitIcon } from '../render/units';
import { Effects, label } from '../render/effects';
import { circle, roundRect } from '../render/shapes';
import { sfx, toggleSound } from './sound';

type Phase = 'idle' | 'select' | 'act' | 'busy' | 'ai' | 'over';
interface View { px: number; py: number; face: number }

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const canvas = $<HTMLCanvasElement>('c');
const g = canvas.getContext('2d')!;
const bg = document.createElement('canvas');
bg.width = MAP_W * T; bg.height = MAP_H * T;

let battle: Battle;
let level = 0;
let colors: Colors;
let mode: 'ai' | '2p' = 'ai';
let phase: Phase = 'idle';
let sel: Unit | null = null;
let reach: Reach | null = null;
let targets = new Set<Unit>(); // enemies the selected unit can reach and hurt
let acts: Unit[] = []; // enemies it can fire on after moving
let origin = { x: 0, y: 0 };
let inspect: Unit | null = null;
let inspectReach: Reach | null = null;
let hover: { x: number; y: number } | null = null;
let logLines: string[] = [];
const views = new Map<number, View>();
const fx = new Effects();
/** Copies of units the engine has removed, drawn until their explosion ends. */
const dying = new Map<number, Unit>();

let progress: number[] = [];
try { progress = JSON.parse(localStorage.getItem('ridgeline-progress') || '[]') } catch { /* storage blocked */ }

const human = () => mode === '2p' || battle.turn === 0;
const view = (u: Unit) => views.get(u.id)!;

/* ---------- tweening ---------- */
interface Tween { t0: number; d: number; fn: (p: number) => void; done: () => void }
const tweens: Tween[] = [];
const tween = (d: number, fn: (p: number) => void) => new Promise<void>(done => tweens.push({ t0: performance.now(), d, fn, done }));
const sleep = (ms: number) => tween(ms, () => {});

async function walk(u: Unit, path: [number, number][]) {
  const v = view(u);
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1], [bx, by] = path[i];
    if (bx !== ax) v.face = bx > ax ? 1 : -1;
    if (!isAir(u.type)) sfx('step');
    await tween(95, p => { v.px = (ax + (bx - ax) * p) * T; v.py = (ay + (by - ay) * p) * T });
  }
}

async function shootFx(a: Unit, d: Unit) {
  if (d.x !== a.x) view(a).face = d.x > a.x ? 1 : -1;
  const ax = a.x * T + T / 2, ay = a.y * T + T / 2, dx = d.x * T + T / 2, dy = d.y * T + T / 2;
  if (a.type === 'bomber') for (let i = 0; i < 3; i++) fx.boom(dx - 8 + i * 8, dy - 4 + (i % 2) * 8, 12, i * 90, 450);
  else { fx.shot(ax + (dx - ax) * 0.3, ay + (dy - ay) * 0.3 - 4, dx, dy, a.type === 'rocket' ? '#ffcf6a' : '#fff3b0'); fx.boom(dx, dy, 7, 120) }
  sfx('shot');
  await sleep(420);
}

/* ---------- flow ---------- */
function loadLevel(i: number) {
  level = i;
  const L = LEVELS[i];
  battle = new Battle(L);
  colors = PALETTES[L.palette];
  views.clear(); dying.clear();
  for (const u of battle.units) views.set(u.id, { px: u.x * T, py: u.y * T, face: u.team ? -1 : 1 });
  phase = 'idle'; sel = null; reach = null; acts = []; targets = new Set(); inspect = null; inspectReach = null;
  logLines = []; fx.clear();
  paintTerrain(bg.getContext('2d')!, L.map, colors);
  $('ov').classList.remove('on');
  log(`Battle ${i + 1}: ${L.name}. ${L.brief}`);
  drawLevelButtons(); banner(L.name, TEAM_COLORS[0].main); updatePanel();
}

function log(s: string) {
  logLines = [s, ...logLines].slice(0, 30);
  $('log').replaceChildren(...logLines.map(l => Object.assign(document.createElement('li'), { textContent: l })));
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

function finish(u: Unit) { battle.finish(u); clearSelection(); phase = 'idle'; updatePanel(); checkAllDone() }

function undoMove() {
  if (phase !== 'act' || !sel) return;
  const u = sel;
  u.x = origin.x; u.y = origin.y;
  Object.assign(view(u), { px: u.x * T, py: u.y * T });
  acts = []; select(u);
}

/** Best tile next to `e` for the selected unit to fire from. */
function attackTile(u: Unit, e: Unit): [number, number] | null {
  let best: { x: number; y: number; s: number } | null = null;
  for (const [dx, dy] of DIRS) {
    const x = e.x + dx, y = e.y + dy;
    if (!inBounds(x, y)) continue;
    const s = reach?.get(key(x, y));
    if (!s || !s.canEnd) continue;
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
}

async function explode(u: Unit) {
  fx.boom(u.x * T + T / 2, u.y * T + T / 2, 24, 0, 650); sfx('boom');
  await sleep(250); views.delete(u.id); dying.delete(u.id); await sleep(300);
}

function checkEnd() {
  const w = battle.winner();
  if (w === null) return false;
  phase = 'over';
  const next: OverlayAction[] = level < 3 ? [['Next battle', () => loadLevel(level + 1)]] : [];
  if (mode === 'ai') {
    const won = w === 0;
    if (won) { progress[level] = 1; try { localStorage.setItem('ridgeline-progress', JSON.stringify(progress)) } catch { /* ignore */ } }
    showOverlay(won ? 'Victory' : 'Defeat',
      won ? (level < 3 ? `${LEVELS[level].name} is yours in ${battle.round} rounds.` : 'All four battlefields taken. Ridgeline is yours.') : 'Your army was wiped out. Regroup and try again.',
      won ? [...next, ['Replay', () => loadLevel(level)]] : [['Play again', () => loadLevel(level)]],
      TEAM_COLORS[won ? 0 : 1].main);
  } else {
    showOverlay(`${TEAM_COLORS[w].name} wins`, `${TEAM_COLORS[w].name} took ${LEVELS[level].name} in ${battle.round} rounds.`,
      [['Rematch', () => loadLevel(level)], ...next], TEAM_COLORS[w].main);
  }
  drawLevelButtons(); updatePanel();
  return true;
}

type OverlayAction = [label: string, run: () => void];

/** End-of-battle popup. It always ends with "Back to options", which closes it so the side panel can be used. */
function showOverlay(title: string, text: string, actions: OverlayAction[], col: string) {
  $('ovT').textContent = title; $('ovT').style.color = col; $('ovP').textContent = text;
  const buttons = [...actions, ['Back to options', closeOverlay] as OverlayAction]
    .map(([label, run]) => Object.assign(document.createElement('button'), { textContent: label, onclick: run }));
  $('ovBtns').replaceChildren(...buttons);
  $('ov').classList.add('on'); buttons[0].focus();
}

/** Close the popup and leave the finished battle on screen, with focus on the battle list. */
function closeOverlay() {
  $('ov').classList.remove('on');
  document.querySelector<HTMLButtonElement>('#lv button.cur')?.focus();
}

let autoEnd = 0;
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
  battle.endTurn();
  phase = 'idle';
  const t = battle.turn;
  banner(mode === 'ai' ? (t ? 'Enemy turn' : `Round ${battle.round}, your move`) : `${TEAM_COLORS[t].name}, round ${battle.round}`, TEAM_COLORS[t].main);
  updatePanel();
  if (mode === 'ai' && t === 1) setTimeout(aiTurn, 700);
}

async function aiTurn() {
  if (phase === 'over') return;
  phase = 'ai'; updatePanel();
  for (let a = nextAction(battle); a; a = nextAction(battle)) {
    await sleep(180);
    const path = battle.move(a.unit, a.x, a.y, a.reach);
    await walk(a.unit, path);
    if (a.target) { await sleep(100); await attack(a.unit, a.target); if ((phase as Phase) === 'over') return; phase = 'ai' }
    else battle.finish(a.unit);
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
function tileAt(e: MouseEvent) {
  const r = canvas.getBoundingClientRect();
  return { x: Math.floor((e.clientX - r.left) / r.width * MAP_W), y: Math.floor((e.clientY - r.top) / r.height * MAP_H) };
}

canvas.addEventListener('click', e => {
  if (!human() || !['idle', 'select', 'act'].includes(phase)) return;
  const { x, y } = tileAt(e);
  if (!inBounds(x, y)) return;
  const u = battle.unitAt(x, y);
  if (phase === 'act' && sel) {
    if (u && acts.includes(u)) void attack(sel, u);
    else if (u === sel) finish(sel);
    return;
  }
  if (phase === 'select' && sel) {
    if (u === sel) return afterMove(sel);
    if (u && u.team !== battle.turn && targets.has(u)) return void moveAndAttack(sel, u);
    if (!u && reach?.get(key(x, y))?.canEnd) return void moveTo(sel, x, y);
  }
  if (u && u.team === battle.turn && !u.done) return select(u);
  if (u) { clearSelection(); phase = 'idle'; inspect = u; inspectReach = battle.reachable(u); updatePanel(); return }
  deselect();
});
canvas.addEventListener('contextmenu', e => { e.preventDefault(); if (phase === 'act') undoMove(); else if (phase === 'select' || phase === 'idle') deselect() });
canvas.addEventListener('mousemove', e => { const t = tileAt(e); if (!hover || hover.x !== t.x || hover.y !== t.y) { hover = t; updatePanel() } });
canvas.addEventListener('mouseleave', () => { hover = null; updatePanel() });
document.addEventListener('keydown', e => {
  if ((e.target as HTMLElement).tagName === 'SELECT') return;
  if (e.key === 'Escape') { if ($('ov').classList.contains('on')) closeOverlay(); else if (phase === 'act') undoMove(); else if (phase === 'select') deselect() }
  else if (e.key.toLowerCase() === 'n') nextUnit();
  else if (e.key === ' ' && (document.activeElement === canvas || document.activeElement === document.body)) { e.preventDefault(); hold() }
  else if (e.key.toLowerCase() === 'e' && human()) endTurn();
});
$('next').onclick = nextUnit;
$('wait').onclick = hold;
$('end').onclick = () => { if (human()) endTurn() };
$('restart').onclick = () => loadLevel(level);
$('snd').onclick = () => { $('snd').textContent = 'Sound: ' + (toggleSound() ? 'on' : 'off') };
$<HTMLSelectElement>('mode').onchange = e => { mode = (e.target as HTMLSelectElement).value as 'ai' | '2p'; loadLevel(level) };

/* ---------- side panel ---------- */
function drawLevelButtons() {
  $('lv').replaceChildren(...LEVELS.map((L, i) => {
    const b = document.createElement('button');
    b.textContent = `${i + 1}. ${L.name}${progress[i] ? ' ✓' : ''}`;
    b.className = i === level ? 'cur' : '';
    b.onclick = () => loadLevel(i);
    return b;
  }));
}

function updatePanel() {
  const t = battle.turn;
  $('chip').style.background = TEAM_COLORS[t].main;
  $('turnT').textContent = phase === 'over' ? 'Battle over'
    : mode === 'ai' ? (t ? `Round ${battle.round} · Enemy moving` : `Round ${battle.round} · Your turn`)
    : `Round ${battle.round} · ${TEAM_COLORS[t].name}'s turn`;
  const count = (team: Team) => battle.unitsOf(team).length;
  $('count').innerHTML = ([0, 1] as Team[]).map(k => `<span style="color:${TEAM_COLORS[k].light}">${TEAM_COLORS[k].name}: ${count(k)} units</span>`).join('');
  const left = battle.ready().length;
  $('end').classList.toggle('glow', human() && left === 0 && phase !== 'over');

  const hovered = hover && inBounds(hover.x, hover.y) ? battle.unitAt(hover.x, hover.y) ?? null : null;
  const u = sel || inspect || hovered;
  const box = $('info');
  if (!u) {
    box.innerHTML = `<p class="hint">${phase === 'ai' ? 'The enemy is moving.' : human() ? `${left} of your units still to move. Click one to see where it can go.` : ''}</p>`;
    return;
  }
  const S = UNITS[u.type], tiles = (c: number) => Math.floor(S.mp / c);
  const hpPct = u.hp / S.health * 100;
  const hpCol = hpPct > 60 ? '#7bd35a' : hpPct > 30 ? '#e2c44a' : '#e2553a';
  box.innerHTML = `<div class="info"><span id="ic"></span><b>${S.name}</b><span style="color:${TEAM_COLORS[u.team].light};font-size:15px">${TEAM_COLORS[u.team].name}${u.done ? ' · moved' : ''} · on ${isAir(u.type) ? 'the air' : TERRAIN[battle.tile(u.x, u.y)].name.toLowerCase()}</span></div>
    <div class="hp"><i style="width:${hpPct}%;background:${hpCol}"></i></div>
    <div class="stats"><span>Health <b>${u.hp}/${S.health}</b></span><span>Damage <b>${damageRange(u.type, false)}</b> ground · <b>${damageRange(u.type, true)}</b> air</span><span>Move <b>${S.mc === 'air' ? tiles(2) : tiles(MOVE_COST[S.mc]['.']) + '–' + tiles(2)}</b></span></div>
    <p class="hint" style="margin-top:6px">${S.blurb}</p>${forecastHtml(hovered)}${phase === 'act' && u === sel ? '<p class="hint" style="margin-top:6px">Click a red-ringed enemy to fire, or Hold. Esc takes the move back.</p>' : ''}`;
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

function frame(now: number) {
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
  fx.draw(g, now);

  if (sel && hover && inBounds(hover.x, hover.y) && phase !== 'busy') {
    const hu = battle.unitAt(hover.x, hover.y);
    const at = hu && firingSpot(hu);
    if (hu && at) {
      const f = battle.forecast(sel, hu);
      label(g, f.kills ? `-${f.dealt}  destroys` : `-${f.dealt}  back -${f.back}`, hu.x * T + T / 2, hu.y > 0 ? hu.y * T - 24 : hu.y * T + T + 2, MAP_W * T);
    }
  }
  requestAnimationFrame(frame);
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
loadLevel(0);
requestAnimationFrame(frame);
