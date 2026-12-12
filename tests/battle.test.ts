import { Battle, canHit, key } from '../src/engine/battle';
import { MAP_H, MAP_W, type Level } from '../src/data/levels';
import { CAPTURE_TURNS, DAMAGE, DIFFICULTY, DIFFICULTY_ORDER, UNITS, type Team, type UnitType } from '../src/data/rules';

const open = '.'.repeat(MAP_W);
const road = '='.repeat(MAP_W);
/** Build a test level: a list of map rows (each padded with field to full width, then padded to full height) and units. */
function level(rows: string[], units: [UnitType, number, number, Team][], buildings: Level['buildings'] = []): Level {
  const map = [...rows.map(r => r.padEnd(MAP_W, '.')), ...Array(MAP_H - rows.length).fill(open)];
  return { name: 'test', palette: 'grass', brief: '', map, units, buildings };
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

describe('difficulty', () => {
  it('scales only the computer\'s damage, never the player\'s', () => {
    for (const d of DIFFICULTY_ORDER) {
      const b = new Battle(level([open], [['tank', 0, 0, 0], ['tank', 1, 0, 1]]), d);
      const [mine, theirs] = b.units;
      expect(b.damage(mine, theirs)).toBe(DAMAGE.tank.tank);
      expect(b.damage(theirs, mine)).toBe(Math.round(DAMAGE.tank.tank * DIFFICULTY[d].enemyDamage));
    }
  });

  it('easy is gentler than moderate, which is gentler than hard', () => {
    expect(DIFFICULTY.easy.enemyDamage).toBeLessThan(DIFFICULTY.moderate.enemyDamage);
    expect(DIFFICULTY.moderate.enemyDamage).toBeLessThan(DIFFICULTY.hard.enemyDamage);
  });

  it('hard is the game as designed, and the default', () => {
    expect(DIFFICULTY.hard.enemyDamage).toBe(1);
    const b = new Battle(level([open], [['tank', 0, 0, 0], ['tank', 1, 0, 1]]));
    expect(b.difficulty).toBe('hard');
    expect(b.damage(b.units[1], b.units[0])).toBe(DAMAGE.tank.tank);
  });

  it('scaled return fire is used in forecasts too', () => {
    const b = new Battle(level([open], [['tank', 0, 0, 0], ['tank', 1, 0, 1]]), 'easy');
    expect(b.forecast(b.units[0], b.units[1]).back).toBe(Math.round(DAMAGE.tank.tank * DIFFICULTY.easy.enemyDamage));
  });

  it('a weak enemy hit never rounds down to nothing', () => {
    const b = new Battle(level([open], [['rifle', 0, 0, 0], ['fighter', 1, 0, 1]]), 'easy');
    expect(b.damage(b.units[1], b.units[0])).toBeGreaterThan(0);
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

describe('headquarters', () => {
  // Azure's headquarters at 0,0 and Ember's at 10,0. Each test puts units where it needs them.
  const hqs: Level['buildings'] = [[0, 0, 0], [10, 0, 1]];
  const fullTurn = (b: Battle) => { b.endTurn(); b.endTurn() }; // the capturing side's turn, then the other side's

  it('infantry captures the enemy headquarters after ending 3 turns on it, and that side loses', () => {
    const b = new Battle(level([open], [['rifle', 10, 0, 0], ['tank', 15, 5, 1]], hqs));
    const h = b.buildingAt(10, 0)!;
    for (let t = 1; t < CAPTURE_TURNS; t++) {
      fullTurn(b);
      expect(b.captureProgress(h)).toBe(t);
      expect(b.winner()).toBeNull();
    }
    expect(b.endTurn()).toEqual([h]);
    expect(b.winner()).toBe(0);
    expect(b.turn).toBe(0); // battle over: the turn does not pass
  });

  it('a rocket team captures too', () => {
    const b = new Battle(level([open], [['rocket', 10, 0, 0], ['tank', 15, 5, 1]], hqs));
    for (let t = 0; t < CAPTURE_TURNS; t++) fullTurn(b);
    expect(b.winner()).toBe(0);
  });

  it('vehicles and aircraft cannot capture', () => {
    for (const type of ['tank', 'car', 'fighter', 'bomber'] as UnitType[]) {
      const b = new Battle(level([open], [[type, 10, 0, 0], ['tank', 15, 5, 1]], hqs));
      for (let t = 0; t < 5; t++) fullTurn(b);
      expect(b.winner(), type).toBeNull();
    }
  });

  it('the count starts over when the infantry steps off', () => {
    const b = new Battle(level([open], [['rifle', 10, 0, 0], ['tank', 15, 5, 1]], hqs));
    fullTurn(b); fullTurn(b);
    const [rifle] = b.units, h = b.buildingAt(10, 0)!;
    expect(b.captureProgress(h)).toBe(2);
    rifle.x = 11; // steps off
    expect(b.captureProgress(h)).toBe(0);
    fullTurn(b);
    rifle.x = 10; // and back on
    fullTurn(b);
    expect(b.captureProgress(h)).toBe(1);
  });

  it('the count starts over when the capturing unit is destroyed, even if another takes its place', () => {
    const b = new Battle(level([open], [['rifle', 10, 0, 0], ['rifle', 11, 0, 0], ['tank', 15, 5, 1]], hqs));
    fullTurn(b); fullTurn(b);
    const h = b.buildingAt(10, 0)!;
    b.units = b.units.slice(1); // the first rifle squad is gone
    b.units[0].x = 10; // the second steps on
    fullTurn(b);
    expect(b.captureProgress(h)).toBe(1);
  });

  it('only counts at the end of the capturing side\'s own turn', () => {
    const b = new Battle(level([open], [['rifle', 10, 0, 0], ['tank', 15, 5, 1]], hqs));
    b.endTurn(); // Azure's turn ends: 1
    b.endTurn(); // Ember's turn ends: still 1
    expect(b.captureProgress(b.buildingAt(10, 0)!)).toBe(1);
  });

  it('infantry on its own headquarters does nothing to it', () => {
    const b = new Battle(level([open], [['rifle', 0, 0, 0], ['tank', 15, 5, 1]], hqs));
    for (let t = 0; t < 5; t++) fullTurn(b);
    expect(b.winner()).toBeNull();
  });

  it('units can walk onto headquarters, which never block movement', () => {
    const b = new Battle(level([open], [['rifle', 8, 0, 0], ['tank', 15, 5, 1]], hqs));
    expect(b.reachable(b.units[0]).get(key(10, 0))?.canEnd).toBe(true);
  });

  it('snapshot and restore keep the capture count', () => {
    const b = new Battle(level([open], [['rifle', 10, 0, 0], ['tank', 15, 5, 1]], hqs));
    fullTurn(b);
    const copy = new Battle(level([open], [['rifle', 10, 0, 0], ['tank', 15, 5, 1]], hqs));
    copy.restore(b.snapshot());
    expect(copy.captureProgress(copy.buildingAt(10, 0)!)).toBe(1);
    copy.endTurn(); copy.endTurn(); copy.endTurn();
    expect(copy.winner()).toBe(0);
    expect(b.winner()).toBeNull(); // the original is untouched
  });
});
