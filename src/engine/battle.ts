// Pure game rules: no DOM, no timers. The UI, the tests and the simulator all drive this class.
import { DAMAGE, MOVE_COST, UNITS, type Team, type Tile, type UnitType } from '../data/rules';
import { MAP_H, MAP_W, type Level } from '../data/levels';

export interface Unit { id: number; type: UnitType; team: Team; x: number; y: number; hp: number; done: boolean }
export interface Step { x: number; y: number; cost: number; prev: number | null; canEnd: boolean }
export type Reach = Map<number, Step>;
export interface Forecast { dealt: number; back: number; kills: boolean }
export interface AttackResult extends Forecast { attacker: Unit; defender: Unit; attackerDestroyed: boolean }

export const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const key = (x: number, y: number) => y * MAP_W + x;
export const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
export const isAir = (t: UnitType) => UNITS[t].mc === 'air';
/** Whether an `a` unit's weapons can reach a `d` unit at all. */
export const canHit = (a: UnitType, d: UnitType) => DAMAGE[a][d] > 0;

export class Battle {
  map: string[];
  units: Unit[];
  turn: Team = 0;
  round = 1;
  private nextId = 1;

  constructor(level: Level) {
    this.map = level.map;
    this.units = level.units.map(([type, x, y, team]) => ({ id: this.nextId++, type, team, x, y, hp: UNITS[type].health, done: false }));
  }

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

  /** Damage `a` deals to `d` with one hit, from the DAMAGE table (0 if it can't reach `d`). */
  damage(a: Unit, d: Unit) { return DAMAGE[a.type][d.type] }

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

  endTurn() {
    this.turn = (1 - this.turn) as Team;
    if (this.turn === 0) this.round++;
    for (const u of this.units) u.done = false;
  }

  winner(): Team | null {
    const alive = [this.unitsOf(0).length > 0, this.unitsOf(1).length > 0];
    if (alive[0] && alive[1]) return null;
    return alive[0] ? 0 : 1;
  }
}
