// Computer opponent. `nextAction` looks at the battle and returns one move (plus optional attack).
// It only marks units that can never reach a target as done; call `applyAction` (or animate it) to carry out the rest.
// Headquarters come first: keep capturing, start a capture, guard its own headquarters, then fight and advance.
import { DAMAGE, MOVE_COST, UNITS } from '../data/rules';
import { MAP_H, MAP_W } from '../data/levels';
import { Battle, DIRS, canCapture, canHit, inBounds, key, type Building, type Reach, type Unit } from './battle';

export interface Action { unit: Unit; x: number; y: number; reach: Reach; target?: Unit; score: number }

export interface AiTuning {
  /** Minimum score before the AI bothers attacking. */
  attackThreshold: number;
  /** Bonus multiplier for finishing a unit off. */
  killBonus: number;
  /** How much the AI fears return fire (1 = equal to damage dealt). */
  caution: number;
  /** Bonus for hitting infantry standing on its own headquarters, times (1 + turns they have already been capturing). */
  defend: number;
}
export const DEFAULT_AI: AiTuning = { attackThreshold: 5, killBonus: 30, caution: 0.9, defend: 40 };

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
/** Enemy infantry close enough to get onto headquarters `h` by their next turn (roughly: as far as they go on a road, plus one). */
const threatened = (b: Battle, h: Building) =>
  b.units.some(e => e.team !== h.team && canCapture(e.type) && dist(e, h) <= Math.floor(UNITS[e.type].mp / 2) + 1);

/** The best shot `u` could take standing at x, y, if one trades well. */
function shotFrom(b: Battle, u: Unit, x: number, y: number, t: AiTuning) {
  let shot: { e: Unit; s: number } | null = null;
  for (const e of b.targetsFrom(u, x, y)) {
    const f = b.forecast(u, e);
    const s = f.dealt * UNITS[e.type].value - f.back * UNITS[u.type].value * t.caution;
    if (s > 0 && (!shot || s > shot.s)) shot = { e, s };
  }
  return shot;
}
/** Move `u` to x, y and take a shot from there if one trades well. */
function goTo(b: Battle, u: Unit, x: number, y: number, reach: Reach, t: AiTuning): Action {
  const shot = shotFrom(b, u, x, y, t);
  return { unit: u, x, y, reach, target: shot?.e, score: shot?.s ?? 0 };
}

/** Headquarters moves: keep capturing, start a capture, or guard its own headquarters. */
function headquartersAction(b: Battle, mine: Unit[], t: AiTuning): Action | null {
  const theirs = b.buildings.filter(h => h.team !== b.turn), ours = b.buildings.filter(h => h.team === b.turn);
  // infantry already capturing stays put
  for (const u of mine) if (canCapture(u.type) && theirs.some(h => h.x === u.x && h.y === u.y)) return goTo(b, u, u.x, u.y, b.reachable(u), t);
  // infantry that can get onto an enemy headquarters this turn starts capturing
  for (const u of mine) {
    if (!canCapture(u.type)) continue;
    const reach = b.reachable(u);
    const h = theirs.find(h => reach.get(key(h.x, h.y))?.canEnd);
    if (h) return goTo(b, u, h.x, h.y, reach, t);
  }
  // own headquarters with enemy infantry close by: stay on it, or step onto it, so they cannot
  for (const h of ours) {
    if (!threatened(b, h)) continue;
    const guard = mine.find(u => u.x === h.x && u.y === h.y);
    if (guard) return goTo(b, guard, h.x, h.y, b.reachable(guard), t);
    if (b.unitAt(h.x, h.y)) continue;
    let best: { u: Unit; reach: Reach; cost: number } | null = null;
    for (const u of mine) {
      const reach = b.reachable(u), s = reach.get(key(h.x, h.y));
      if (s?.canEnd && (!best || s.cost < best.cost)) best = { u, reach, cost: s.cost };
    }
    if (best) return goTo(b, best.u, h.x, h.y, best.reach, t);
  }
  return null;
}

function bestAttack(b: Battle, mine: Unit[], t: AiTuning): Action | null {
  let best: Action | null = null;
  for (const u of mine) {
    const reach = b.reachable(u);
    for (const s of reach.values()) {
      if (!s.canEnd) continue;
      for (const e of b.targetsFrom(u, s.x, s.y)) {
        const f = b.forecast(u, e);
        const h = b.buildingAt(e.x, e.y), raider = h && h.team === u.team && canCapture(e.type); // capturing our headquarters
        const score = f.dealt * UNITS[e.type].value + (f.kills ? t.killBonus * UNITS[e.type].value : 0)
          - f.back * UNITS[u.type].value * t.caution - s.cost * 0.1 + (raider ? t.defend * (1 + b.captureProgress(h)) : 0);
        if (!best || score > best.score) best = { unit: u, x: s.x, y: s.y, reach, target: e, score };
      }
    }
  }
  return best && best.score > t.attackThreshold ? best : null;
}

/**
 * Cost-to-arrive field toward tiles next to the enemies this unit hurts most (at least half its best damage), or only
 * toward enemy infantry capturing its headquarters if there are any. Infantry also head for the enemy headquarters.
 */
export function approachField(b: Battle, u: Unit): number[] | null {
  const mc = UNITS[u.type].mc;
  const dist = new Array<number>(MAP_W * MAP_H).fill(Infinity);
  let foes = b.units.filter(e => e.team !== u.team && canHit(u.type, e.type));
  const raiders = foes.filter(e => b.buildingAt(e.x, e.y)?.team === u.team && canCapture(e.type));
  if (raiders.length) foes = raiders;
  const goals = canCapture(u.type) ? b.buildings.filter(h => h.team !== u.team) : [];
  if (!foes.length && !goals.length) return null;
  const best = Math.max(...foes.map(e => DAMAGE[u.type][e.type]));
  foes = foes.filter(e => DAMAGE[u.type][e.type] >= best / 2);
  const queue: [number, number, number][] = [];
  const seed = (x: number, y: number) => { if (inBounds(x, y) && MOVE_COST[mc][b.tile(x, y)]) { dist[key(x, y)] = 0; queue.push([0, x, y]) } };
  for (const e of foes) for (const [dx, dy] of DIRS) seed(e.x + dx, e.y + dy);
  for (const h of goals) seed(h.x, h.y);
  while (queue.length) {
    queue.sort((a, c) => a[0] - c[0]);
    const [d, x, y] = queue.shift()!;
    if (d > dist[key(x, y)]) continue;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny) || !MOVE_COST[mc][b.tile(nx, ny)]) continue;
      const nd = d + MOVE_COST[mc][b.tile(x, y)];
      if (nd < dist[key(nx, ny)]) { dist[key(nx, ny)] = nd; queue.push([nd, nx, ny]) }
    }
  }
  return dist;
}

export function nextAction(b: Battle, t: AiTuning = DEFAULT_AI): Action | null {
  const mine = b.ready();
  if (!mine.length) return null;
  const hq = headquartersAction(b, mine, t);
  if (hq) return hq;
  const attack = bestAttack(b, mine, t);
  if (attack) return attack;

  // Nothing worth hitting now: advance the unit that is closest to a fight.
  let pick: (Action & { d: number }) | null = null;
  for (const u of mine) {
    const field = approachField(b, u);
    if (!field) { b.finish(u); continue } // nothing it can ever hurt: hold
    const reach = b.reachable(u);
    let to: { x: number; y: number; s: number } | null = null;
    for (const s of reach.values()) {
      if (!s.canEnd) continue;
      const score = field[key(s.x, s.y)];
      if (!to || score < to.s) to = { x: s.x, y: s.y, s: score };
    }
    const d = field[key(u.x, u.y)];
    if (to && (!pick || d < pick.d)) pick = { unit: u, x: to.x, y: to.y, reach, score: 0, d };
  }
  if (!pick) return nextAction(b, t);
  return goTo(b, pick.unit, pick.x, pick.y, pick.reach, t); // after moving, take a shot if it trades well
}

/** Carry out an action instantly (used by tests and the simulator). */
export function applyAction(b: Battle, a: Action) {
  b.move(a.unit, a.x, a.y, a.reach);
  if (a.target) b.attack(a.unit, a.target);
  else b.finish(a.unit);
}

/** Let the AI play a whole turn for the side whose turn it is, then end the turn. */
export function playTurn(b: Battle, t: AiTuning = DEFAULT_AI) {
  let a: Action | null;
  while (b.winner() === null && (a = nextAction(b, t))) applyAction(b, a);
  if (b.winner() === null) b.endTurn();
}
