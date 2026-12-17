// Pure game rules: no DOM, no timers. The UI, the tests and the simulator all drive this class.
import { CAPTURE_TURNS, DAMAGE, DIFFICULTY, INCOME, MOVE_COST, OIL_INCOME, REPAIR_SHARE, RIG_CAPTURE_TURNS, STARTING_FUNDS, UNITS, UNIT_ORDER, type Difficulty, type Team, type Tile, type UnitType } from '../data/rules';
import { MAP_H, MAP_W, type Level } from '../data/levels';

export interface Unit {
  id: number; type: UnitType; team: Team; x: number; y: number; hp: number; done: boolean;
  /** Set once it has moved this turn (and cleared when its side's turn ends): rocket artillery cannot fire then. */
  moved?: boolean;
}
export interface Step { x: number; y: number; cost: number; prev: number | null; canEnd: boolean }
export type Reach = Map<number, Step>;
export interface Forecast { dealt: number; back: number; kills: boolean }
export interface AttackResult extends Forecast { attacker: Unit; defender: Unit; attackerDestroyed: boolean }
/**
 * A headquarters. It never moves and any unit may stand on it. An enemy infantry unit that ends CAPTURE_TURNS of its
 * side's turns on it in a row captures it, and the headquarters' side loses.
 */
export interface Building { x: number; y: number; team: Team; /** Turns the capturing unit has ended here so far. */ progress: number; /** Id of the unit capturing it. */ by: number | null }
/**
 * A factory. It never moves and cannot be captured. Its side builds units on it, one at a time: a unit standing on it
 * (either side's) blocks it. A factory by the sea (water on a side) also builds boats: they go on a free water square
 * next to it (see Battle.launchSpot).
 */
export interface Factory { x: number; y: number; team: Team }
/**
 * An oil rig. It never moves and any unit that can go there may stand on it: on land, a pumpjack; at sea, a platform.
 * It earns its owner OIL_INCOME every round. Any unit but an aircraft that ends RIG_CAPTURE_TURNS of its side's turns
 * in a row on it captures it, from nobody or from the other side, and from then on it earns for that side.
 */
export interface Rig { x: number; y: number; /** Its owner, null for nobody. */ team: Team | null; /** Turns the capturing unit has ended here so far. */ progress: number; /** Id of the unit capturing it. */ by: number | null }
/** Everything that changes during a battle. The map and the factories come from the level. */
export interface BattleState { turn: Team; round: number; units: Unit[]; buildings: Building[]; rigs: Rig[]; /** Each side's funds, by team. */ funds: [number, number] }

export const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const key = (x: number, y: number) => y * MAP_W + x;
export const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
export const isAir = (t: UnitType) => UNITS[t].mc === 'air';
/** Boats sail on water only. */
export const isSea = (t: UnitType) => UNITS[t].mc === 'sea';
/**
 * Whether a `t` can end its move on `tile`: anywhere it can enter, except that boats only pass under a bridge. A square
 * holds one unit, and a bridge's belongs to the land units crossing it, so a boat parked under one would block the road.
 */
export const canStop = (t: UnitType, tile: Tile) => MOVE_COST[UNITS[t].mc][tile] > 0 && !(isSea(t) && tile === 'b');
/** Whether an `a` unit's weapons can reach a `d` unit at all. */
export const canHit = (a: UnitType, d: UnitType) => DAMAGE[a][d] > 0;
/** Units that fire from more than one square away (rocket artillery, missile boats). They cannot fire after moving, and no shot to or from them is answered. */
export const isRanged = (t: UnitType) => UNITS[t].range[1] > 1;
/** Squares between two points, counted like moves: across plus up and down. */
export const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
/** Infantry (rifle squads and rocket teams) can capture headquarters. */
export const canCapture = (t: UnitType) => UNITS[t].mc === 'foot';
/** Anything but an aircraft can capture an oil rig it can stand on: land units the ones on land, boats the ones at sea. */
export const canTakeRig = (t: UnitType) => UNITS[t].mc !== 'air';
/** What putting `amount` health back on a `type` costs: REPAIR_SHARE of its price per point of its full health, rounded up to $5. */
export const repairCost = (type: UnitType, amount: number) => Math.ceil(amount / UNITS[type].health * UNITS[type].cost * REPAIR_SHARE / 5) * 5;
/** A repair on offer: `amount` health back for `cost`. `full` if that brings the unit back to full health. */
export interface RepairOption { amount: number; cost: number; full: boolean }

export class Battle {
  map: string[];
  units: Unit[];
  buildings: Building[];
  factories: Factory[];
  /** What its factories can build (Level.buildable): every kind of unit unless the level says otherwise. */
  buildable: UnitType[];
  rigs: Rig[];
  /** The oil rigs whose capture moved on, stopped or finished in the last endTurn(), for the battle log. */
  rigNews: Rig[] = [];
  /** Each side's funds, by team. */
  funds: [number, number] = [STARTING_FUNDS, STARTING_FUNDS];
  turn: Team = 0;
  round = 1;
  /** The side whose headquarters was captured, which loses the battle. */
  lost: Team | null = null;
  /** The side that defends: the computer's (team 1) in a campaign mission (Level.campaign), nobody in a skirmish. */
  readonly defender: Team | null;
  /**
   * Where each unit the defender starts with stands guard: its square at the start of the battle, by unit id. Units
   * built later have none. Ids carry over into a saved battle, so these stay right after restore().
   */
  readonly posts = new Map<number, { x: number; y: number }>();
  private nextId = 1;

  /** `difficulty` scales the damage team 1 (the computer) deals. Use 'hard' for two players: no scaling. */
  constructor(level: Level, readonly difficulty: Difficulty = 'hard') {
    this.map = level.map;
    this.units = level.units.map(([type, x, y, team]) => ({ id: this.nextId++, type, team, x, y, hp: UNITS[type].health, done: false }));
    this.defender = level.campaign ? 1 : null;
    for (const u of this.units) if (u.team === this.defender) this.posts.set(u.id, { x: u.x, y: u.y });
    this.buildings = level.buildings.map(([x, y, team]) => ({ x, y, team, progress: 0, by: null }));
    this.factories = (level.factories ?? []).map(([x, y, team]) => ({ x, y, team }));
    this.buildable = level.buildable ?? UNIT_ORDER;
    this.rigs = (level.rigs ?? []).map(([x, y, team]) => ({ x, y, team, progress: 0, by: null }));
  }

  /** A copy of the battle's state, for saving. */
  snapshot(): BattleState {
    return { turn: this.turn, round: this.round, units: this.units.map(u => ({ ...u })), buildings: this.buildings.map(h => ({ ...h })), rigs: this.rigs.map(r => ({ ...r })), funds: [...this.funds] };
  }

  /** Carry on from a state that snapshot() gave, on the same level. */
  restore(s: BattleState) {
    this.turn = s.turn;
    this.round = s.round;
    this.units = s.units.map(u => ({ ...u }));
    this.buildings = s.buildings.map(h => ({ ...h }));
    this.rigs = s.rigs.map(r => ({ ...r }));
    this.funds = [...s.funds];
    // new units get ids no unit (or capture) of the saved battle uses
    this.nextId = Math.max(0, ...this.units.map(u => u.id), ...this.buildings.map(h => h.by ?? 0), ...this.rigs.map(r => r.by ?? 0)) + 1;
  }

  buildingAt(x: number, y: number) { return this.buildings.find(h => h.x === x && h.y === y) }
  factoryAt(x: number, y: number) { return this.factories.find(f => f.x === x && f.y === y) }
  rigAt(x: number, y: number) { return this.rigs.find(r => r.x === x && r.y === y) }

  /** What `team` gets at the start of each of its turns from round 2 on: INCOME, plus OIL_INCOME for each oil rig it owns. */
  income(team: Team) { return INCOME + OIL_INCOME * this.rigs.filter(r => r.team === team).length }

  /** How far the capture of oil rig `r` has got: 0 unless the unit capturing it is still standing on it. */
  rigProgress(r: Rig) { return r.by !== null && this.unitAt(r.x, r.y)?.id === r.by ? r.progress : 0 }

  /** Water squares next to factory `f`, where its boats go. None for a factory away from the sea, which cannot build boats. */
  docks(f: Factory) {
    return DIRS.map(([dx, dy]) => ({ x: f.x + dx, y: f.y + dy })).filter(p => inBounds(p.x, p.y) && this.tile(p.x, p.y) === '~');
  }

  /**
   * Where a new `type` from factory `f` would go, or null if it cannot go anywhere now. Nothing is built while a unit
   * stands on the factory, nor what the level does not let its factories build (buildable). Land units and aircraft go
   * on the factory; boats on its first free water square (east, west, south, north), and a factory away from the sea
   * builds none.
   */
  launchSpot(f: Factory, type: UnitType): { x: number; y: number } | null {
    if (this.unitAt(f.x, f.y) || !this.buildable.includes(type)) return null;
    if (UNITS[type].mc !== 'sea') return { x: f.x, y: f.y };
    return this.docks(f).find(p => !this.unitAt(p.x, p.y)) ?? null;
  }

  /** Whether the side whose turn it is can build a `type` at factory `f` now: its own factory, somewhere to put it (see launchSpot), and enough funds. */
  canBuild(f: Factory, type: UnitType) {
    return this.winner() === null && f.team === this.turn && this.funds[f.team] >= UNITS[type].cost && this.launchSpot(f, type) !== null;
  }

  /** Whether `team` can build anything now: some unit it can pay for has somewhere to go at one of its factories. */
  canBuildAny(team: Team = this.turn) {
    return this.factories.some(f => f.team === team && UNIT_ORDER.some(t => this.funds[team] >= UNITS[t].cost && this.launchSpot(f, t)));
  }

  /** Spend the cost of a `type` and put a new one where launchSpot says. It has done its turn: it can move from its side's next turn. */
  build(f: Factory, type: UnitType): Unit {
    if (!this.canBuild(f, type)) throw new Error(`team ${this.turn} cannot build ${type} at ${f.x},${f.y}`);
    const at = this.launchSpot(f, type)!;
    this.funds[f.team] -= UNITS[type].cost;
    const u: Unit = { id: this.nextId++, type, team: f.team, x: at.x, y: at.y, hp: UNITS[type].health, done: true };
    this.units.push(u);
    return u;
  }

  /**
   * The repairs `u` can be offered: a full repair, and before it half its full health back when it is missing more than
   * that and the half costs less. None at full health.
   */
  repairOptions(u: Unit): RepairOption[] {
    const max = UNITS[u.type].health, missing = max - u.hp, half = max / 2;
    if (missing <= 0) return [];
    const full = { amount: missing, cost: repairCost(u.type, missing), full: true };
    const part = { amount: half, cost: repairCost(u.type, half), full: false };
    return missing > half && part.cost < full.cost ? [part, full] : [full];
  }

  /** Whether `u` can have `amount` health put back now: its side's turn, it has not had its turn yet (it may have moved), and its side can pay. */
  canRepair(u: Unit, amount: number) {
    return this.winner() === null && u.team === this.turn && !u.done && this.units.includes(u)
      && amount > 0 && u.hp + amount <= UNITS[u.type].health && this.funds[u.team] >= repairCost(u.type, amount);
  }

  /** Pay for `amount` health and put it back on `u`. That is its turn: it cannot fire after a repair. Returns the price paid. */
  repair(u: Unit, amount: number) {
    if (!this.canRepair(u, amount)) throw new Error(`${u.type} #${u.id} cannot be repaired by ${amount}`);
    const cost = repairCost(u.type, amount);
    this.funds[u.team] -= cost;
    u.hp += amount;
    u.done = true;
    return cost;
  }

  /** How far the capture of `h` has got: 0 unless the unit capturing it is still standing on it. */
  captureProgress(h: Building) { return h.by !== null && this.unitAt(h.x, h.y)?.id === h.by ? h.progress : 0 }

  tile(x: number, y: number): Tile { return this.map[y][x] as Tile }
  unitAt(x: number, y: number) { return this.units.find(u => u.x === x && u.y === y) }
  unitsOf(team: Team) { return this.units.filter(u => u.team === team) }
  ready(team: Team = this.turn) { return this.units.filter(u => u.team === team && !u.done) }

  /**
   * Every tile the unit can reach this turn (Dijkstra over move points). It can end its move on those with canEnd: not
   * where another unit stands, and for a boat not under a bridge (see canStop).
   */
  reachable(u: Unit): Reach {
    const { mc, mp } = UNITS[u.type];
    const best: Reach = new Map([[key(u.x, u.y), { x: u.x, y: u.y, cost: 0, prev: null, canEnd: true }]]);
    const queue: [number, number, number][] = [[0, u.x, u.y]];
    while (queue.length) {
      queue.sort((a, b) => a[0] - b[0]);
      const [cost, x, y] = queue.shift()!;
      if (best.get(key(x, y))!.cost < cost) continue;
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy;
        if (!inBounds(nx, ny)) continue;
        const tile = this.tile(nx, ny), step = MOVE_COST[mc][tile];
        if (!step) continue;
        const other = this.unitAt(nx, ny);
        if (other && other.team !== u.team && !(mc === 'sea' && tile === 'b')) continue; // enemies block, but a boat sails under one on a bridge
        const nc = cost + step;
        if (nc > mp) continue;
        const seen = best.get(key(nx, ny));
        if (!seen || nc < seen.cost) {
          best.set(key(nx, ny), { x: nx, y: ny, cost: nc, prev: key(x, y), canEnd: true });
          queue.push([nc, nx, ny]);
        }
      }
    }
    for (const s of best.values()) { const o = this.unitAt(s.x, s.y); s.canEnd = o === u || (!o && canStop(u.type, this.tile(s.x, s.y))) }
    return best;
  }

  static path(reach: Reach, x: number, y: number): [number, number][] {
    const out: [number, number][] = [];
    let k: number | null = key(x, y);
    while (k != null) { const s: Step = reach.get(k)!; out.unshift([s.x, s.y]); k = s.prev }
    return out;
  }

  /** Damage `a` deals to `d` with one hit: the DAMAGE table number (0 if it can't reach `d`), scaled down by difficulty for team 1. */
  damage(a: Unit, d: Unit) {
    const base = DAMAGE[a.type][d.type];
    if (!base || a.team === 0) return base;
    return Math.max(1, Math.round(base * DIFFICULTY[this.difficulty].enemyDamage));
  }

  /**
   * Enemies `u` could fire on if it stood at x,y: next to it, or for rocket artillery and missile boats 2 to 6 squares
   * away, and only from where it is, before it has moved this turn.
   */
  targetsFrom(u: Unit, x = u.x, y = u.y) {
    if (isRanged(u.type)) {
      if (u.moved || x !== u.x || y !== u.y) return [];
      const [near, far] = UNITS[u.type].range;
      return this.units.filter(o => o.team !== u.team && canHit(u.type, o.type) && distance(o, u) >= near && distance(o, u) <= far);
    }
    const out: Unit[] = [];
    for (const [dx, dy] of DIRS) {
      const o = this.unitAt(x + dx, y + dy);
      if (o && o.team !== u.team && canHit(u.type, o.type)) out.push(o);
    }
    return out;
  }

  /**
   * What would happen if `a` fired on `d`. Does not change state. Where they stand makes no difference. The defender
   * fires back if it survives, unless either of them fires from afar (rocket artillery, missile boats: they cannot hit
   * what is next to them).
   */
  forecast(a: Unit, d: Unit): Forecast {
    const dealt = Math.min(d.hp, this.damage(a, d));
    const left = d.hp - dealt;
    const back = left > 0 && !isRanged(a.type) && !isRanged(d.type) ? Math.min(a.hp, this.damage(d, a)) : 0;
    return { dealt, back, kills: left <= 0 };
  }

  move(u: Unit, x: number, y: number, reach = this.reachable(u)) {
    const s = reach.get(key(x, y));
    if (!s || !s.canEnd) throw new Error(`${u.type} #${u.id} cannot move to ${x},${y}`);
    const path = Battle.path(reach, x, y);
    if (x !== u.x || y !== u.y) u.moved = true;
    u.x = x; u.y = y;
    return path;
  }

  attack(a: Unit, d: Unit): AttackResult {
    if (!this.targetsFrom(a).includes(d)) throw new Error(`${a.type} #${a.id} cannot hit ${d.type} #${d.id}`);
    const f = this.forecast(a, d);
    d.hp -= f.dealt;
    a.hp -= f.back;
    this.units = this.units.filter(u => u.hp > 0);
    a.done = true;
    return { ...f, attacker: a, defender: d, attackerDestroyed: a.hp <= 0 };
  }

  finish(u: Unit) { u.done = true }

  /**
   * End the turn of the side whose turn it is. First its infantry standing on enemy headquarters move their capture on
   * a step (and a capture that was interrupted starts over). Returns the headquarters whose capture changed.
   * If that captures one, the battle is over and the turn does not pass. Its units on oil rigs it does not own move
   * their capture on too, and take the rig after RIG_CAPTURE_TURNS (see rigNews). From round 2 on, the side whose turn
   * starts gets its income (see income()): so each side is paid after every full round.
   */
  endTurn(): Building[] {
    const side = this.turn, changed: Building[] = [];
    for (const h of this.buildings) {
      if (h.team === side) continue;
      const u = this.unitAt(h.x, h.y);
      if (u && u.team === side && canCapture(u.type)) {
        h.progress = h.by === u.id ? h.progress + 1 : 1;
        h.by = u.id;
        changed.push(h);
        if (h.progress >= CAPTURE_TURNS) this.lost = h.team;
      } else if (h.by !== null) {
        h.progress = 0; h.by = null;
        changed.push(h);
      }
    }
    if (this.lost !== null) return changed;
    this.rigNews = [];
    for (const r of this.rigs) {
      const u = this.unitAt(r.x, r.y);
      if (u && u.team === side && r.team !== side && canTakeRig(u.type)) {
        r.progress = r.by === u.id ? r.progress + 1 : 1;
        r.by = u.id;
        if (r.progress >= RIG_CAPTURE_TURNS) { r.team = side; r.progress = 0; r.by = null }
        this.rigNews.push(r);
      } else if (r.by !== null && u?.id !== r.by) { // the unit capturing it moved off or was destroyed
        r.progress = 0; r.by = null;
        this.rigNews.push(r);
      }
    }
    this.turn = (1 - this.turn) as Team;
    if (this.turn === 0) this.round++;
    if (this.round > 1) this.funds[this.turn] += this.income(this.turn);
    for (const u of this.units) { u.done = false; delete u.moved }
    return changed;
  }

  /** The winning side: it captured the other's headquarters or destroyed its whole army. Null while the battle goes on. */
  winner(): Team | null {
    if (this.lost !== null) return (1 - this.lost) as Team;
    const alive = [this.unitsOf(0).length > 0, this.unitsOf(1).length > 0];
    if (alive[0] && alive[1]) return null;
    return alive[0] ? 0 : 1;
  }
}
