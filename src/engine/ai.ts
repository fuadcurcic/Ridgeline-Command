// Computer opponent. `nextAction` looks at the battle and returns one move (plus optional attack).
// It only marks units that can never reach a target as done; call `applyAction` (or animate it) to carry out the rest.
// Headquarters come first: keep capturing, start a capture, guard its own headquarters. Then units already capturing an
// oil rig stay on it, then it fights, then it sends a unit onto a free oil rig, then it advances.
// A badly hurt unit that moves without firing gets repaired (see withRepair). When its units are done, `chooseBuild`
// picks what to buy at each factory.
// In a campaign mission the computer defends: each unit it started with keeps within ZONE squares of its post (see
// postOf), fights what it can reach from there, and goes back to its post when no enemy is near.
import { DAMAGE, MOVE_COST, UNITS, UNIT_ORDER, type UnitType } from '../data/rules';
import { MAP_H, MAP_W } from '../data/levels';
import { Battle, DIRS, canCapture, canHit, canStop, canTakeRig, distance, inBounds, isAir, isRanged, key, repairCost, type Building, type Factory, type Reach, type Unit } from './battle';

/** Where a unit of the side whose turn it is can go: Battle.reachable, worked out once per decision. */
type ReachOf = (u: Unit) => Reach;

/** Move `unit` to x, y, then fire on `target`, or else have `repair` health put back (or just stop there). */
export interface Action { unit: Unit; x: number; y: number; reach: Reach; target?: Unit; repair?: number; score: number }

export interface AiTuning {
  /** Minimum score before the AI bothers attacking. */
  attackThreshold: number;
  /** Bonus multiplier for finishing a unit off. */
  killBonus: number;
  /** How much the AI fears return fire (1 = equal to damage dealt). */
  caution: number;
  /**
   * Bonus for hitting infantry standing on its own headquarters, times (1 + turns they have already been capturing).
   * Half of it for a unit capturing one of its oil rigs.
   */
  defend: number;
}
export const DEFAULT_AI: AiTuning = { attackThreshold: 5, killBonus: 30, caution: 0.9, defend: 40 };

/** How far, in squares counted like moves, a defending unit goes from its post (Battle.posts) to fight. */
export const ZONE = 4;

/**
 * The square `u` guards, if it is a defending unit with a post. While enemy infantry stands on its side's headquarters,
 * nobody keeps to a post: everything goes to save the headquarters.
 */
export function postOf(b: Battle, u: Unit) {
  const p = b.posts.get(u.id);
  if (!p) return undefined;
  const raided = b.buildings.some(h => {
    const e = h.team === u.team ? b.unitAt(h.x, h.y) : undefined;
    return !!e && e.team !== u.team && canCapture(e.type);
  });
  return raided ? undefined : p;
}
/** Whether `u` may end a move at x, y: anywhere, unless it keeps to a post (postOf): then within ZONE of it. */
const mayStand = (b: Battle, u: Unit, x: number, y: number) => { const p = postOf(b, u); return !p || distance(p, { x, y }) <= ZONE };

/** Enemy infantry close enough to get onto headquarters `h` by their next turn (roughly: as far as they go on a road, plus one). */
const threatened = (b: Battle, h: Building) =>
  b.units.some(e => e.team !== h.team && canCapture(e.type) && distance(e, h) <= Math.floor(UNITS[e.type].mp / 2) + 1);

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
/** Move `u` to x, y and take a shot from there if one trades well; if it does not fire, it may be repaired there. */
function goTo(b: Battle, u: Unit, x: number, y: number, reach: Reach, t: AiTuning): Action {
  const shot = shotFrom(b, u, x, y, t);
  return withRepair(b, { unit: u, x, y, reach, target: shot?.e, score: shot?.s ?? 0 });
}

/** A unit that is not firing gets a full repair if it is down to half its health or less and its side can pay for it. */
export function withRepair(b: Battle, a: Action): Action {
  const u = a.unit, missing = UNITS[u.type].health - u.hp;
  if (a.target || u.hp > UNITS[u.type].health / 2 || b.funds[u.team] < repairCost(u.type, missing)) return a;
  return { ...a, repair: missing };
}

/** Headquarters moves: keep capturing, start a capture, or guard its own headquarters. */
function headquartersAction(b: Battle, mine: Unit[], t: AiTuning, reachOf: ReachOf): Action | null {
  const theirs = b.buildings.filter(h => h.team !== b.turn), ours = b.buildings.filter(h => h.team === b.turn);
  // infantry already capturing stays put
  for (const u of mine) if (canCapture(u.type) && theirs.some(h => h.x === u.x && h.y === u.y)) return goTo(b, u, u.x, u.y, reachOf(u), t);
  // infantry that can get onto an enemy headquarters this turn starts capturing
  for (const u of mine) {
    if (!canCapture(u.type)) continue;
    const reach = reachOf(u);
    const h = theirs.find(h => reach.get(key(h.x, h.y))?.canEnd);
    if (h) return goTo(b, u, h.x, h.y, reach, t);
  }
  // own headquarters with enemy infantry close by: stay on it, or step onto it, so they cannot
  for (const h of ours) {
    if (!threatened(b, h)) continue;
    const guard = mine.find(u => u.x === h.x && u.y === h.y);
    if (guard) return goTo(b, guard, h.x, h.y, reachOf(guard), t);
    if (b.unitAt(h.x, h.y)) continue;
    let best: { u: Unit; reach: Reach; cost: number } | null = null;
    for (const u of mine) {
      const reach = reachOf(u), s = reach.get(key(h.x, h.y));
      if (s?.canEnd && (!best || s.cost < best.cost)) best = { u, reach, cost: s.cost };
    }
    if (best) return goTo(b, best.u, h.x, h.y, best.reach, t);
  }
  return null;
}

/** A unit standing on an oil rig its side does not own, which it can capture: it stays there until the rig is taken. */
function keepDrilling(b: Battle, mine: Unit[], t: AiTuning, reachOf: ReachOf): Action | null {
  const u = mine.find(u => canTakeRig(u.type) && b.rigAt(u.x, u.y) && b.rigAt(u.x, u.y)!.team !== u.team);
  return u ? goTo(b, u, u.x, u.y, reachOf(u), t) : null; // and fires from there if a shot trades well
}

/** Send a unit onto an oil rig its side does not own that nobody stands on: of those that can get there this turn, the one it values least. */
function takeRig(b: Battle, mine: Unit[], t: AiTuning, reachOf: ReachOf): Action | null {
  let best: { u: Unit; reach: Reach; x: number; y: number; v: number } | null = null;
  for (const u of mine) {
    if (!canTakeRig(u.type)) continue;
    const reach = reachOf(u);
    for (const r of b.rigs) {
      if (r.team === u.team || !reach.get(key(r.x, r.y))?.canEnd || !mayStand(b, u, r.x, r.y)) continue;
      const v = UNITS[u.type].value + reach.get(key(r.x, r.y))!.cost / 100;
      if (!best || v < best.v) best = { u, reach, x: r.x, y: r.y, v };
    }
  }
  return best ? goTo(b, best.u, best.x, best.y, best.reach, t) : null;
}

function bestAttack(b: Battle, mine: Unit[], t: AiTuning, reachOf: ReachOf): Action | null {
  let best: Action | null = null;
  for (const u of mine) {
    const reach = reachOf(u);
    for (const s of reach.values()) {
      if (!s.canEnd || !mayStand(b, u, s.x, s.y)) continue;
      for (const e of b.targetsFrom(u, s.x, s.y)) {
        const f = b.forecast(u, e);
        const h = b.buildingAt(e.x, e.y), raider = h && h.team === u.team && canCapture(e.type); // capturing our headquarters
        const r = b.rigAt(e.x, e.y), driller = r && r.team === u.team && canTakeRig(e.type); // capturing our oil rig
        const score = f.dealt * UNITS[e.type].value + (f.kills ? t.killBonus * UNITS[e.type].value : 0)
          - f.back * UNITS[u.type].value * t.caution - s.cost * 0.1 + (raider ? t.defend * (1 + b.captureProgress(h)) : 0)
          + (driller ? t.defend / 2 * (1 + b.rigProgress(r)) : 0);
        if (!best || score > best.score) best = { unit: u, x: s.x, y: s.y, reach, target: e, score };
      }
    }
  }
  return best && best.score > t.attackThreshold ? best : null;
}

/**
 * Cost-to-arrive field toward tiles next to the enemies this unit hurts most (at least half its best damage), or only
 * toward enemy infantry capturing its headquarters if there are any. Infantry also head for the enemy headquarters,
 * and infantry and boats for oil rigs their side does not own (and none of its units is on).
 * Rocket artillery heads for tiles it could fire on them from (2 to 6 squares away), so it stops as far off as it can.
 * A defending unit with a post (postOf) goes only for enemies it could fire on from within ZONE of its post; with none
 * there it heads back to its post, and once on it there is nowhere to go (null).
 */
export function approachField(b: Battle, u: Unit): number[] | null {
  const mc = UNITS[u.type].mc, post = postOf(b, u);
  const dist = new Array<number>(MAP_W * MAP_H).fill(Infinity);
  let foes = b.units.filter(e => e.team !== u.team && canHit(u.type, e.type));
  const raiders = foes.filter(e => b.buildingAt(e.x, e.y)?.team === u.team && canCapture(e.type));
  if (raiders.length) foes = raiders;
  const goals: { x: number; y: number }[] = [];
  if (post) {
    foes = foes.filter(e => distance(e, post) <= ZONE + UNITS[u.type].range[1]);
    if (!foes.length) { if (u.x === post.x && u.y === post.y) return null; goals.push(post) }
  } else {
    if (canCapture(u.type)) goals.push(...b.buildings.filter(h => h.team !== u.team));
    if (mc === 'foot' || mc === 'sea') goals.push(...b.rigs.filter(r => r.team !== u.team && b.unitAt(r.x, r.y)?.team !== u.team));
  }
  if (!foes.length && !goals.length) return null;
  const best = Math.max(...foes.map(e => DAMAGE[u.type][e.type]));
  foes = foes.filter(e => DAMAGE[u.type][e.type] >= best / 2);
  const queue: [number, number, number][] = [];
  // each tile once, and only where it can stop: not under a bridge for a boat, which only passes there
  const seed = (x: number, y: number) => { if (inBounds(x, y) && canStop(u.type, b.tile(x, y)) && dist[key(x, y)]) { dist[key(x, y)] = 0; queue.push([0, x, y]) } };
  const [near, far] = UNITS[u.type].range;
  for (const e of foes) {
    if (!isRanged(u.type)) { for (const [dx, dy] of DIRS) seed(e.x + dx, e.y + dy); continue }
    for (let dy = -far; dy <= far; dy++) for (let dx = -far; dx <= far; dx++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d >= near && d <= far) seed(e.x + dx, e.y + dy);
    }
  }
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

/**
 * Squares where an enemy could fire on `u` next turn: next to any square an enemy that can hurt it can move to, or in
 * range of enemy rocket artillery where it stands. Rocket artillery, which one hit from a tank, scout car or aircraft
 * destroys, keeps out of them when it can.
 */
export function danger(b: Battle, u: Unit): Set<number> {
  const out = new Set<number>();
  for (const e of b.units) {
    if (e.team === u.team || !canHit(e.type, u.type)) continue;
    if (isRanged(e.type)) {
      const [near, far] = UNITS[e.type].range;
      for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) { const d = distance(e, { x, y }); if (d >= near && d <= far) out.add(key(x, y)) }
      continue;
    }
    for (const s of b.reachable(e).values()) {
      if (!s.canEnd) continue;
      for (const [dx, dy] of DIRS) if (inBounds(s.x + dx, s.y + dy)) out.add(key(s.x + dx, s.y + dy));
    }
  }
  return out;
}

export function nextAction(b: Battle, t: AiTuning = DEFAULT_AI): Action | null {
  const mine = b.ready();
  if (!mine.length) return null;
  const reaches = new Map<Unit, Reach>(); // nothing moves while it decides, so each unit's reach is worked out once
  const reachOf: ReachOf = u => { let r = reaches.get(u); if (!r) reaches.set(u, r = b.reachable(u)); return r };
  const hq = headquartersAction(b, mine, t, reachOf) ?? keepDrilling(b, mine, t, reachOf);
  if (hq) return hq;
  const attack = bestAttack(b, mine, t, reachOf) ?? takeRig(b, mine, t, reachOf);
  if (attack) return attack;

  // Nothing worth hitting now: advance the unit that is closest to a fight.
  let pick: (Action & { d: number }) | null = null;
  for (const u of mine) {
    const field = approachField(b, u);
    if (!field) { b.finish(u); continue } // nothing it can ever hurt: hold
    const reach = reachOf(u);
    let to: { x: number; y: number; s: number } | null = null;
    // rocket artillery stays out of squares the enemy could hit it on next turn when it can, and among equally good
    // squares keeps as far from the enemy as it can
    const risky = isRanged(u.type) ? danger(b, u) : null;
    const away = (x: number, y: number) => isRanged(u.type) ? Math.min(...b.units.filter(e => e.team !== u.team).map(e => distance(e, { x, y }))) / 100 : 0;
    // a defender keeps within its zone, unless it is outside it already (it left to save its headquarters): then it heads back
    const post = postOf(b, u), keepIn = post && distance(post, u) <= ZONE;
    for (const s of reach.values()) {
      if (!s.canEnd || (keepIn && !mayStand(b, u, s.x, s.y))) continue;
      const score = field[key(s.x, s.y)] - away(s.x, s.y) + (risky?.has(key(s.x, s.y)) ? 1000 : 0);
      if (!to || score < to.s) to = { x: s.x, y: s.y, s: score };
    }
    const d = field[key(u.x, u.y)];
    if (to && (!pick || d < pick.d)) pick = { unit: u, x: to.x, y: to.y, reach, score: 0, d };
  }
  if (!pick) return nextAction(b, t);
  return goTo(b, pick.unit, pick.x, pick.y, pick.reach, t); // after moving, take a shot if it trades well
}

/**
 * Whether a `type` could fire on enemy `e` from some square it can move on: a boat cannot reach a tank far inland, nor a
 * tank a boat out at sea. Aircraft always count as in reach, both ways: they fly over land and sea alike.
 */
export function inReach(b: Battle, type: UnitType, e: Unit) {
  const { mc, range: [near, far] } = UNITS[type];
  if (mc === 'air' || isAir(e.type)) return true;
  for (let dy = -far; dy <= far; dy++) for (let dx = -far; dx <= far; dx++) {
    const d = Math.abs(dx) + Math.abs(dy);
    if (d >= near && d <= far && inBounds(e.x + dx, e.y + dy) && canStop(type, b.tile(e.x + dx, e.y + dy))) return true;
  }
  return false;
}

/**
 * How well a new `type` would do against the enemy army as it stands: the damage it deals to the enemies it can reach
 * (weighted by how much the AI cares about each target) times its health, over the damage the enemy deals to it. Per
 * unit of cost, this is what the AI shops by: it buys anti-air when it faces aircraft, and saves up for a bomber when
 * nothing can shoot one down.
 */
export function buildValue(b: Battle, type: UnitType) {
  let dealt = 0, taken = 10;
  for (const e of b.units) {
    if (e.team === b.turn) continue;
    if (inReach(b, type, e)) dealt += DAMAGE[type][e.type] * UNITS[e.type].value;
    taken += DAMAGE[e.type][type];
  }
  return dealt * UNITS[type].health / taken / UNITS[type].cost * (isRanged(type) ? 2 : 1); // nothing fires back at ranged units
}

/**
 * What the side whose turn it is builds at factory `f`, or null to build nothing. Of what the factory can put somewhere
 * now (boats only by the sea), it wants the best value for its money (see buildValue) and saves up for it, unless it has
 * fewer units than the enemy: then it buys the best it can afford now.
 */
export function chooseBuild(b: Battle, f: Factory): UnitType | null {
  if (f.team !== b.turn) return null;
  const ranked = UNIT_ORDER.filter(t => b.launchSpot(f, t)).sort((x, y) => buildValue(b, y) - buildValue(b, x));
  if (!ranked.length) return null; // a unit stands on the factory
  if (buildValue(b, ranked[0]) <= 0) return null; // nothing it could build would hurt the enemy
  const outnumbered = b.unitsOf(b.turn).length < b.units.length - b.unitsOf(b.turn).length;
  const want = outnumbered ? ranked.find(t => b.canBuild(f, t)) : ranked[0];
  return want && b.canBuild(f, want) ? want : null;
}

/** Spend the funds of the side whose turn it is, as chooseBuild decides. Returns the units built. */
export function buildUnits(b: Battle): Unit[] {
  const built: Unit[] = [];
  for (const f of b.factories) {
    const t = chooseBuild(b, f);
    if (t) built.push(b.build(f, t));
  }
  return built;
}

/** Carry out an action instantly (used by tests and the simulator). */
export function applyAction(b: Battle, a: Action) {
  b.move(a.unit, a.x, a.y, a.reach);
  if (a.target) b.attack(a.unit, a.target);
  else if (a.repair) b.repair(a.unit, a.repair);
  else b.finish(a.unit);
}

/** Let the AI play a whole turn for the side whose turn it is: move every unit (repairing some), then build, then end the turn. */
export function playTurn(b: Battle, t: AiTuning = DEFAULT_AI) {
  let a: Action | null;
  while (b.winner() === null && (a = nextAction(b, t))) applyAction(b, a);
  if (b.winner() === null) { buildUnits(b); b.endTurn() }
}
