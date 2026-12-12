// Pure game rules: no DOM, no timers. The UI, the tests and the simulator all drive this class.
import { CAPTURE_TURNS, DAMAGE, DIFFICULTY, MOVE_COST, UNITS, type Difficulty, type Team, type Tile, type UnitType } from '../data/rules';
import { MAP_H, MAP_W, type Level } from '../data/levels';

export interface Unit { id: number; type: UnitType; team: Team; x: number; y: number; hp: number; done: boolean }
export interface Step { x: number; y: number; cost: number; prev: number | null; canEnd: boolean }
export type Reach = Map<number, Step>;
export interface Forecast { dealt: number; back: number; kills: boolean }
export interface AttackResult extends Forecast { attacker: Unit; defender: Unit; attackerDestroyed: boolean }
/**
 * A headquarters. It never moves and any unit may stand on it. An enemy infantry unit that ends CAPTURE_TURNS of its
 * side's turns on it in a row captures it, and the headquarters' side loses.
 */
export interface Building { x: number; y: number; team: Team; /** Turns the capturing unit has ended here so far. */ progress: number; /** Id of the unit capturing it. */ by: number | null }
/** Everything that changes during a battle. The map comes from the level. */
export interface BattleState { turn: Team; round: number; units: Unit[]; buildings: Building[] }

export const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const key = (x: number, y: number) => y * MAP_W + x;
export const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
export const isAir = (t: UnitType) => UNITS[t].mc === 'air';
/** Whether an `a` unit's weapons can reach a `d` unit at all. */
export const canHit = (a: UnitType, d: UnitType) => DAMAGE[a][d] > 0;
/** Infantry (rifle squads and rocket teams) can capture headquarters. */
export const canCapture = (t: UnitType) => UNITS[t].mc === 'foot';

export class Battle {
  map: string[];
  units: Unit[];
  buildings: Building[];
  turn: Team = 0;
  round = 1;
  /** The side whose headquarters was captured, which loses the battle. */
  lost: Team | null = null;
  private nextId = 1;

  /** `difficulty` scales the damage team 1 (the computer) deals. Use 'hard' for two players: no scaling. */
  constructor(level: Level, readonly difficulty: Difficulty = 'hard') {
    this.map = level.map;
    this.units = level.units.map(([type, x, y, team]) => ({ id: this.nextId++, type, team, x, y, hp: UNITS[type].health, done: false }));
    this.buildings = level.buildings.map(([x, y, team]) => ({ x, y, team, progress: 0, by: null }));
  }

  /** A copy of the battle's state, for saving. */
  snapshot(): BattleState {
    return { turn: this.turn, round: this.round, units: this.units.map(u => ({ ...u })), buildings: this.buildings.map(h => ({ ...h })) };
  }

  /** Carry on from a state that snapshot() gave, on the same level. */
  restore(s: BattleState) {
    this.turn = s.turn;
    this.round = s.round;
    this.units = s.units.map(u => ({ ...u }));
    this.buildings = s.buildings.map(h => ({ ...h }));
  }

  buildingAt(x: number, y: number) { return this.buildings.find(h => h.x === x && h.y === y) }

  /** How far the capture of `h` has got: 0 unless the unit capturing it is still standing on it. */
  captureProgress(h: Building) { return h.by !== null && this.unitAt(h.x, h.y)?.id === h.by ? h.progress : 0 }

  tile(x: number, y: number): Tile { return this.map[y][x] as Tile }
  unitAt(x: number, y: number) { return this.units.find(u => u.x === x && u.y === y) }
  unitsOf(team: Team) { return this.units.filter(u => u.team === team) }
  ready(team: Team = this.turn) { return this.units.filter(u => u.team === team && !u.done) }

  /** Every tile the unit can reach this turn (Dijkstra over move points). */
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
        const step = MOVE_COST[mc][this.tile(nx, ny)];
        if (!step) continue;
        const other = this.unitAt(nx, ny);
        if (other && other.team !== u.team) continue; // enemies block
        const nc = cost + step;
        if (nc > mp) continue;
        const seen = best.get(key(nx, ny));
        if (!seen || nc < seen.cost) {
          best.set(key(nx, ny), { x: nx, y: ny, cost: nc, prev: key(x, y), canEnd: true });
          queue.push([nc, nx, ny]);
        }
      }
    }
    for (const s of best.values()) { const o = this.unitAt(s.x, s.y); s.canEnd = !o || o === u }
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

  /** Enemies `u` could fire on if it stood at x,y. */
  targetsFrom(u: Unit, x = u.x, y = u.y) {
    const out: Unit[] = [];
    for (const [dx, dy] of DIRS) {
      const o = this.unitAt(x + dx, y + dy);
      if (o && o.team !== u.team && canHit(u.type, o.type)) out.push(o);
    }
    return out;
  }

  /** What would happen if `a` fired on `d`. Does not change state. Where they stand makes no difference. */
  forecast(a: Unit, d: Unit): Forecast {
    const dealt = Math.min(d.hp, this.damage(a, d));
    const left = d.hp - dealt;
    const back = left > 0 ? Math.min(a.hp, this.damage(d, a)) : 0;
    return { dealt, back, kills: left <= 0 };
  }

  move(u: Unit, x: number, y: number, reach = this.reachable(u)) {
    const s = reach.get(key(x, y));
    if (!s || !s.canEnd) throw new Error(`${u.type} #${u.id} cannot move to ${x},${y}`);
    const path = Battle.path(reach, x, y);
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
   * If that captures one, the battle is over and the turn does not pass.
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
    this.turn = (1 - this.turn) as Team;
    if (this.turn === 0) this.round++;
    for (const u of this.units) u.done = false;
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
