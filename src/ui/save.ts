// Saved progress, kept in the browser (localStorage) under one key, so "Clear saved progress" has one entry to remove.
import { LEVELS } from '../data/levels';
import { CAPTURE_TURNS, DIFFICULTY_ORDER, MOVE_COST, RIG_CAPTURE_TURNS, STARTING_FUNDS, UNITS, UNIT_ORDER, type Difficulty, type Tile, type UnitType } from '../data/rules';
import { inBounds, type BattleState, type Building, type Rig, type Unit } from '../engine/battle';

export const SAVE_KEY = 'ridgeline-save';
/** Keys from before this save format: read once to carry progress over, and removed by writeSave and clearSave. */
const OLD_PROGRESS = 'ridgeline-progress', OLD_DIFFICULTY = 'ridgeline-difficulty';

export type Mode = 'ai' | '2p';
export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
/** A battle in progress: which battlefield (and the mapId of its map), the engine's state and the battle log (newest first). */
export interface SavedBattle extends BattleState { level: number; map: string; log: string[] }
export interface Save {
  difficulty: Difficulty;
  mode: Mode;
  sound: boolean;
  /** Battlefield to open when no battle is in progress. */
  level: number;
  /** Battles won against the computer, by difficulty: won.easy[2] is battle 3 on Easy. */
  won: Record<Difficulty, boolean[]>;
  battle: SavedBattle | null;
}

export const freshSave = (): Save => ({ difficulty: 'hard', mode: 'ai', sound: true, level: 0, won: { easy: [], moderate: [], hard: [] }, battle: null });

/** The saved progress, or null if there is none (first visit, after clearing, storage blocked or unreadable). */
export function loadSave(store: Store | null): Save | null {
  try {
    const raw = store?.getItem(SAVE_KEY);
    return raw ? check(JSON.parse(raw)) : migrate(store);
  } catch {
    return null;
  }
}

export function writeSave(store: Store | null, s: Save) {
  try {
    store?.setItem(SAVE_KEY, JSON.stringify(s));
    store?.removeItem(OLD_PROGRESS);
    store?.removeItem(OLD_DIFFICULTY);
  } catch { /* storage full or blocked: play on without saving */ }
}

export function clearSave(store: Store | null) {
  try { for (const k of [SAVE_KEY, OLD_PROGRESS, OLD_DIFFICULTY]) store?.removeItem(k) } catch { /* storage blocked */ }
}

/** Short fingerprint of a battlefield's map and headquarters. A saved battle is only continued if they have not changed since. */
export function mapId(level: number) {
  let h = 5381;
  for (const c of LEVELS[level].map.join('/') + JSON.stringify(LEVELS[level].buildings)) h = (h * 33 + c.charCodeAt(0)) | 0;
  return (h >>> 0).toString(36);
}

const isLevel = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < LEVELS.length;
const isDifficulty = (d: unknown): d is Difficulty => DIFFICULTY_ORDER.includes(d as Difficulty);
const wins = (a: unknown) => Array.isArray(a) ? a.slice(0, LEVELS.length).map(Boolean) : [];

/** Copy over every field that holds a sensible value; anything else keeps its fresh default. */
function check(d: any): Save {
  const s = freshSave();
  if (!d || typeof d !== 'object') return s;
  if (isDifficulty(d.difficulty)) s.difficulty = d.difficulty;
  if (d.mode === 'ai' || d.mode === '2p') s.mode = d.mode;
  if (typeof d.sound === 'boolean') s.sound = d.sound;
  if (isLevel(d.level)) s.level = d.level;
  for (const k of DIFFICULTY_ORDER) s.won[k] = wins(d.won?.[k]);
  s.battle = checkBattle(d.battle);
  return s;
}

/**
 * A saved battle, if its battlefield's map is unchanged, every unit still makes sense on it (a known type, on the map,
 * on ground it can stand on, one unit per square, health within its maximum), its headquarters match the level with a
 * capture count below CAPTURE_TURNS, its oil rigs stand where the level has them with an owner and a capture count below
 * RIG_CAPTURE_TURNS, both sides are still in it, and its funds are whole numbers of 0 or more. A save from before funds
 * starts both sides on STARTING_FUNDS, and one from before oil rigs gives them the owners the level starts them with.
 * Otherwise null, and the battle starts over.
 */
export function checkBattle(b: any): SavedBattle | null {
  if (!b || typeof b !== 'object' || !isLevel(b.level) || b.map !== mapId(b.level) || (b.turn !== 0 && b.turn !== 1)
    || !Number.isInteger(b.round) || b.round < 1 || !Array.isArray(b.units)) return null;
  const map = LEVELS[b.level].map, ids = new Set<number>(), squares = new Set<string>(), units: Unit[] = [];
  for (const u of b.units) {
    if (!u || !UNIT_ORDER.includes(u.type)) return null;
    const S = UNITS[u.type as UnitType];
    const ok = Number.isInteger(u.id) && !ids.has(u.id) && (u.team === 0 || u.team === 1)
      && Number.isInteger(u.x) && Number.isInteger(u.y) && inBounds(u.x, u.y) && !squares.has(`${u.x},${u.y}`)
      && MOVE_COST[S.mc][map[u.y][u.x] as Tile] > 0
      && Number.isInteger(u.hp) && u.hp >= 1 && u.hp <= S.health && typeof u.done === 'boolean' && (u.moved === undefined || typeof u.moved === 'boolean');
    if (!ok) return null;
    ids.add(u.id); squares.add(`${u.x},${u.y}`);
    units.push({ id: u.id, type: u.type, team: u.team, x: u.x, y: u.y, hp: u.hp, done: u.done, ...(u.moved ? { moved: true } : {}) });
  }
  if (!units.some(u => u.team === 0) || !units.some(u => u.team === 1)) return null;
  const want = LEVELS[b.level].buildings;
  if (!Array.isArray(b.buildings) || b.buildings.length !== want.length) return null;
  const buildings: Building[] = [];
  for (const [i, [x, y, team]] of want.entries()) {
    const h = b.buildings[i];
    const ok = h && h.x === x && h.y === y && h.team === team && Number.isInteger(h.progress) && h.progress >= 0 && h.progress < CAPTURE_TURNS
      && (h.by === null ? h.progress === 0 : Number.isInteger(h.by));
    if (!ok) return null;
    buildings.push({ x, y, team, progress: h.progress, by: h.by });
  }
  const wantRigs = LEVELS[b.level].rigs ?? [];
  const savedRigs = b.rigs === undefined ? wantRigs.map(([x, y, team]) => ({ x, y, team, progress: 0, by: null })) : b.rigs;
  if (!Array.isArray(savedRigs) || savedRigs.length !== wantRigs.length) return null;
  const rigs: Rig[] = [];
  for (const [i, [x, y]] of wantRigs.entries()) {
    const r = savedRigs[i];
    const ok = r && r.x === x && r.y === y && (r.team === null || r.team === 0 || r.team === 1)
      && Number.isInteger(r.progress) && r.progress >= 0 && r.progress < RIG_CAPTURE_TURNS && (r.by === null ? r.progress === 0 : Number.isInteger(r.by));
    if (!ok) return null;
    rigs.push({ x, y, team: r.team, progress: r.progress, by: r.by });
  }
  const funds: [number, number] = b.funds === undefined ? [STARTING_FUNDS, STARTING_FUNDS] : b.funds;
  if (!Array.isArray(funds) || funds.length !== 2 || !funds.every(n => Number.isInteger(n) && n >= 0)) return null;
  const log = Array.isArray(b.log) ? b.log.filter((l: unknown) => typeof l === 'string').slice(0, 30) : [];
  return { level: b.level, map: b.map, turn: b.turn, round: b.round, units, buildings, rigs, funds: [funds[0], funds[1]], log };
}

/** Progress saved by an earlier version: battles won (on the difficulty it had saved) and that difficulty. */
function migrate(store: Store | null): Save | null {
  const won = store?.getItem(OLD_PROGRESS), diff = store?.getItem(OLD_DIFFICULTY);
  if (won == null && diff == null) return null;
  const s = freshSave();
  if (isDifficulty(diff)) s.difficulty = diff;
  try { s.won[s.difficulty] = wins(JSON.parse(won ?? '[]')) } catch { /* unreadable: start without wins */ }
  return s;
}
