// Computer opponent. `nextAction` looks at the battle and returns one move (plus optional attack).
// It only marks units that can never reach a target as done; call `applyAction` (or animate it) to carry out the rest.
import { DAMAGE, MOVE_COST, UNITS } from '../data/rules';
import { MAP_H, MAP_W } from '../data/levels';
import { Battle, DIRS, canHit, inBounds, key, type Reach, type Unit } from './battle';

export interface Action { unit: Unit; x: number; y: number; reach: Reach; target?: Unit; score: number }

export interface AiTuning {
  /** Minimum score before the AI bothers attacking. */
  attackThreshold: number;
  /** Bonus multiplier for finishing a unit off. */
  killBonus: number;
  /** How much the AI fears return fire (1 = equal to damage dealt). */
  caution: number;
}
export const DEFAULT_AI: AiTuning = { attackThreshold: 5, killBonus: 30, caution: 0.9 };

function bestAttack(b: Battle, mine: Unit[], t: AiTuning): Action | null {
  let best: Action | null = null;
  for (const u of mine) {
    const reach = b.reachable(u);
    for (const s of reach.values()) {
      if (!s.canEnd) continue;
      for (const e of b.targetsFrom(u, s.x, s.y)) {
        const f = b.forecast(u, e);
        const score = f.dealt * UNITS[e.type].value + (f.kills ? t.killBonus * UNITS[e.type].value : 0)
          - f.back * UNITS[u.type].value * t.caution - s.cost * 0.1;
        if (!best || score > best.score) best = { unit: u, x: s.x, y: s.y, reach, target: e, score };
      }
    }
  }
  return best && best.score > t.attackThreshold ? best : null;
}

/** Cost-to-arrive field toward tiles next to the enemies this unit hurts most (at least half its best damage). */
export function approachField(b: Battle, u: Unit): number[] | null {
  const mc = UNITS[u.type].mc;
  const dist = new Array<number>(MAP_W * MAP_H).fill(Infinity);
  let foes = b.units.filter(e => e.team !== u.team && canHit(u.type, e.type));
  if (!foes.length) return null;
  const best = Math.max(...foes.map(e => DAMAGE[u.type][e.type]));
  foes = foes.filter(e => DAMAGE[u.type][e.type] >= best / 2);
  const queue: [number, number, number][] = [];
  for (const e of foes) for (const [dx, dy] of DIRS) {
    const x = e.x + dx, y = e.y + dy;
    if (inBounds(x, y) && MOVE_COST[mc][b.tile(x, y)]) { dist[key(x, y)] = 0; queue.push([0, x, y]) }
  }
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

  // After moving, take a shot if it trades well.
  let shot: { e: Unit; s: number } | null = null;
  for (const e of b.targetsFrom(pick.unit, pick.x, pick.y)) {
    const f = b.forecast(pick.unit, e);
    const s = f.dealt * UNITS[e.type].value - f.back * UNITS[pick.unit.type].value * t.caution;
    if (s > 0 && (!shot || s > shot.s)) shot = { e, s };
  }
  return { unit: pick.unit, x: pick.x, y: pick.y, reach: pick.reach, target: shot?.e, score: shot?.s ?? 0 };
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
