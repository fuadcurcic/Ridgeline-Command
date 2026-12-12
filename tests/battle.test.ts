import { Battle, canHit, key } from '../src/engine/battle';
import type { Level } from '../src/data/levels';
import { DAMAGE, UNITS, type Team, type UnitType } from '../src/data/rules';

const open = '.'.repeat(16);
const road = '='.repeat(16);
/** Build a test level: a list of map rows (padded to 11 rows) and units. */
function level(rows: string[], units: [UnitType, number, number, Team][]): Level {
  const map = [...rows, ...Array(11 - rows.length).fill(open)];
  return { name: 'test', palette: 'grass', brief: '', map, units };
}

describe('movement', () => {
  it('infantry crosses 3 field tiles and 4 road tiles', () => {
    const b = new Battle(level([open, road], [['rifle', 0, 0, 0], ['rifle', 0, 1, 1]]));
    expect(b.reachable(b.units[0]).has(key(3, 0))).toBe(true);
    expect(b.reachable(b.units[0]).has(key(4, 0))).toBe(false);
    b.units[0].y = 5; // move out of the way
    expect(b.reachable(b.units[1]).has(key(4, 1))).toBe(true);
  });

  it('tanks go 5 on road but only 2 on field', () => {
    const b = new Battle(level([road, open], [['tank', 0, 0, 0], ['tank', 0, 1, 0]]));
    const [onRoad, onField] = b.units;
    expect(b.reachable(onRoad).has(key(5, 0))).toBe(true);
    expect(b.reachable(onRoad).has(key(6, 0))).toBe(false);
    const fieldOnly = [...b.reachable(onField).values()].filter(s => s.y === 1).map(s => s.x);
    expect(Math.max(...fieldOnly)).toBe(2);
  });

  it('vehicles cannot enter mountains, aircraft fly over them', () => {
    const b = new Battle(level(['.M..............'], [['car', 0, 0, 0], ['fighter', 0, 5, 0]]));
    expect(b.reachable(b.units[0]).has(key(1, 0))).toBe(false);
    b.units[1].y = 1;
    expect(b.reachable(b.units[1]).has(key(1, 0))).toBe(true);
  });

  it('enemies block movement, friends can be passed but not stopped on', () => {
    const b = new Battle(level([road], [['tank', 0, 0, 0], ['rifle', 1, 0, 0], ['rifle', 3, 0, 1]]));
    const r = b.reachable(b.units[0]);
    expect(r.get(key(1, 0))?.canEnd).toBe(false);
    expect(r.get(key(2, 0))?.canEnd).toBe(true);
    expect(r.has(key(4, 0))).toBe(false);
  });
});

describe('combat', () => {
  it('each unit starts with its own health', () => {
    const b = new Battle(level([open], [['tank', 0, 0, 0], ['rifle', 1, 0, 1]]));
    expect(b.units[0].hp).toBe(UNITS.tank.health);
    expect(b.units[1].hp).toBe(UNITS.rifle.health);
  });

  it('every hit takes exactly the damage-table number off the target', () => {
    const b = new Battle(level([open], [['rifle', 0, 0, 0], ['tank', 1, 0, 1]]));
    const [rifle, tank] = b.units;
    const res = b.attack(rifle, tank);
    expect(res.dealt).toBe(DAMAGE.rifle.tank);
    expect(tank.hp).toBe(UNITS.tank.health - DAMAGE.rifle.tank);
  });

  it('defender fires back with its own damage when it survives', () => {
    const b = new Battle(level([open], [['tank', 0, 0, 0], ['tank', 1, 0, 1]]));
    const [a, d] = b.units;
    const res = b.attack(a, d);
    expect(res.back).toBe(DAMAGE.tank.tank);
    expect(a.hp).toBe(UNITS.tank.health - DAMAGE.tank.tank);
    expect(a.done).toBe(true);
  });

  it('damage depends on who shoots whom', () => {
    // scout cars hit aircraft harder than ground units
    expect(DAMAGE.car.fighter).toBeGreaterThan(DAMAGE.car.rifle);
    expect(DAMAGE.car.bomber).toBeGreaterThan(DAMAGE.car.tank);
    // rifle squads can hit aircraft, but only a little
    expect(canHit('rifle', 'fighter')).toBe(true);
    expect(canHit('rifle', 'bomber')).toBe(true);
    expect(DAMAGE.rifle.fighter).toBeLessThan(DAMAGE.rifle.rifle);
    expect(DAMAGE.rifle.bomber).toBeLessThan(DAMAGE.car.bomber);
    // fighters can hit ground units, but only a little
    expect(canHit('fighter', 'tank')).toBe(true);
    expect(DAMAGE.fighter.tank).toBeLessThan(DAMAGE.fighter.bomber);
    expect(DAMAGE.fighter.rifle).toBeLessThan(DAMAGE.fighter.fighter);
  });

  it('some weapons still cannot reach aircraft', () => {
    expect(canHit('tank', 'bomber')).toBe(false);
    expect(canHit('rocket', 'fighter')).toBe(false);
    expect(canHit('bomber', 'fighter')).toBe(false);
  });

  it('a fighter strafing infantry takes a little fire back', () => {
    const b = new Battle(level([open], [['fighter', 0, 0, 0], ['rifle', 1, 0, 1]]));
    expect(b.forecast(b.units[0], b.units[1])).toEqual({ dealt: DAMAGE.fighter.rifle, back: DAMAGE.rifle.fighter, kills: false });
  });

  it('no return fire when the defender cannot hit the attacker', () => {
    const b = new Battle(level([open], [['bomber', 0, 0, 0], ['tank', 1, 0, 1]]));
    const res = b.attack(b.units[0], b.units[1]);
    expect(res.back).toBe(0);
  });

  it('destroyed units leave the battle and end it', () => {
    const b = new Battle(level([open], [['tank', 0, 0, 0], ['car', 1, 0, 1]]));
    b.units[1].hp = 5;
    const res = b.attack(b.units[0], b.units[1]);
    expect(res.kills).toBe(true);
    expect(b.units).toHaveLength(1);
    expect(b.winner()).toBe(0);
  });

  it('terrain does not change damage', () => {
    const b = new Battle(level(['..f.............', open], [['tank', 1, 0, 0], ['rifle', 2, 0, 1], ['rifle', 1, 1, 1]]));
    const [tank, inForest, inField] = b.units;
    expect(b.damage(tank, inForest)).toBe(b.damage(tank, inField));
  });

  it('hurt units still hit for full damage', () => {
    const b = new Battle(level([open], [['tank', 0, 0, 0], ['tank', 1, 0, 1]]));
    b.units[0].hp = 10;
    expect(b.damage(b.units[0], b.units[1])).toBe(DAMAGE.tank.tank);
  });

  it('a hit never takes more health than the target has left', () => {
    const b = new Battle(level([open], [['tank', 0, 0, 0], ['rifle', 1, 0, 1]]));
    b.units[1].hp = 7;
    expect(b.forecast(b.units[0], b.units[1])).toEqual({ dealt: 7, back: 0, kills: true });
  });

  it('forecast matches the real result', () => {
    const b = new Battle(level([open], [['rifle', 0, 0, 0], ['rifle', 1, 0, 1]]));
    const f = b.forecast(b.units[0], b.units[1]);
    expect(b.attack(b.units[0], b.units[1])).toMatchObject(f);
  });
});

describe('turns', () => {
  it('alternates sides and counts rounds', () => {
    const b = new Battle(level([open], [['tank', 0, 0, 0], ['tank', 5, 0, 1]]));
    b.finish(b.units[0]);
    b.endTurn();
    expect(b.turn).toBe(1);
    expect(b.units[0].done).toBe(false);
    b.endTurn();
    expect(b.turn).toBe(0);
    expect(b.round).toBe(2);
  });
});
