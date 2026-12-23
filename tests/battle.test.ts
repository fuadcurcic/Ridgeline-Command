import { Battle, canHit, isAir, isRanged, isSea, key, repairCost } from '../src/engine/battle';
import { MAP_H, MAP_W, type Level } from '../src/data/levels';
import { CAPTURE_TURNS, DAMAGE, DIFFICULTY, DIFFICULTY_ORDER, INCOME, OIL_INCOME, REPAIR_SHARE, RIG_CAPTURE_TURNS, STARTING_FUNDS, UNITS, UNIT_ORDER, type Team, type UnitType } from '../src/data/rules';

const open = '.'.repeat(MAP_W);
const road = '='.repeat(MAP_W);
/** Build a test level: a list of map rows (each padded with field to full width, then padded to full height) and units. */
function level(rows: string[], units: [UnitType, number, number, Team][], buildings: Level['buildings'] = []): Level {
  const map = [...rows.map(r => r.padEnd(MAP_W, '.')), ...Array(MAP_H - rows.length).fill(open)];
  return { name: 'test', palette: 'grass', brief: '', map, units, buildings };
}

describe('heavy tank', () => {
  it('has more health, costs more and moves less than a battle tank', () => {
    expect(UNITS.heavytank.health).toBeGreaterThan(UNITS.tank.health);
    expect(UNITS.heavytank.cost).toBeGreaterThan(UNITS.tank.cost);
    expect(UNITS.heavytank.mp).toBeLessThan(UNITS.tank.mp);
  });

  it('out-guns a battle tank both ways, and cannot hit aircraft', () => {
    expect(DAMAGE.heavytank.tank).toBeGreaterThan(DAMAGE.tank.tank);
    expect(DAMAGE.tank.heavytank).toBeLessThan(DAMAGE.tank.tank);
    for (const t of UNIT_ORDER.filter(isAir)) expect(DAMAGE.heavytank[t], t).toBe(0);
  });

  it('wins a tank duel it starts: 45 dealt, 25 back', () => {
    const b = new Battle(level([open], [['heavytank', 0, 0, 0], ['tank', 1, 0, 1]]));
    const [heavy, tank] = b.units;
    const res = b.attack(heavy, tank);
    expect(res.dealt).toBe(DAMAGE.heavytank.tank);
    expect(res.back).toBe(DAMAGE.tank.heavytank);
    expect(heavy.hp).toBe(UNITS.heavytank.health - DAMAGE.tank.heavytank);
  });
});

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

  it('heavy tanks are slower than battle tanks: 4 on road, 2 on field, 1 in forest', () => {
    const b = new Battle(level([road, open, 'f'.repeat(MAP_W)], [['heavytank', 0, 0, 0], ['heavytank', 0, 1, 0], ['heavytank', 0, 2, 0]]));
    const furthest = (u: number, y: number) => Math.max(...[...b.reachable(b.units[u]).values()].filter(s => s.y === y).map(s => s.x));
    expect(furthest(0, 0)).toBe(4);
    expect(furthest(1, 1)).toBe(2);
    expect(furthest(2, 2)).toBe(1);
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

  it('anti-aircraft (scout cars, flak boats) deals an aircraft more than it takes back, whoever fires first', () => {
    for (const aa of ['car', 'flakboat'] as UnitType[]) for (const plane of UNIT_ORDER.filter(isAir)) {
      expect(DAMAGE[aa][plane], `${aa} on ${plane}`).toBeGreaterThan(DAMAGE[plane][aa]);
      const map = aa === 'flakboat' ? ['~~~~~~'] : [open];
      for (const [first, second] of [[aa, plane], [plane, aa]]) {
        const b = new Battle(level(map, [[first, 0, 0, 0], [second, 1, 0, 1]]));
        const f = b.forecast(b.units[0], b.units[1]);
        const [toAA, toPlane] = first === aa ? [f.back, f.dealt] : [f.dealt, f.back];
        expect(toPlane, `${first} fires on ${second}`).toBeGreaterThan(toAA);
      }
    }
  });

  it('rocket teams hit every vehicle and boat harder than infantry, and still cannot reach aircraft', () => {
    const infantry = UNIT_ORDER.filter(t => UNITS[t].mc === 'foot');
    const worstOnInfantry = Math.max(...infantry.map(t => DAMAGE.rocket[t]));
    for (const t of UNIT_ORDER.filter(t => UNITS[t].mc === 'wheel' || UNITS[t].mc === 'tread' || isSea(t))) {
      expect(DAMAGE.rocket[t], t).toBeGreaterThan(worstOnInfantry);
    }
    for (const t of UNIT_ORDER.filter(isAir)) expect(DAMAGE.rocket[t], t).toBe(0);
  });

  it('rifle squads hit rocket teams harder than any other target, and scout cars hit infantry harder than armour', () => {
    for (const t of UNIT_ORDER.filter(t => t !== 'rocket')) expect(DAMAGE.rifle.rocket, t).toBeGreaterThan(DAMAGE.rifle[t]);
    for (const inf of UNIT_ORDER.filter(t => UNITS[t].mc === 'foot')) {
      for (const armour of ['car', 'tank'] as UnitType[]) expect(DAMAGE.car[inf], `${inf} vs ${armour}`).toBeGreaterThan(DAMAGE.car[armour]);
      expect(DAMAGE.car[inf], inf).toBeLessThan(UNITS[inf].health); // still two hits, not one
    }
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

describe('funds and factories', () => {
  // Azure's factory at 0,0 and Ember's at 10,0.
  const withFactories = (units: [UnitType, number, number, Team][]): Level => ({ ...level([open], units), factories: [[0, 0, 0], [10, 0, 1]] });
  const armies: [UnitType, number, number, Team][] = [['tank', 5, 5, 0], ['tank', 15, 5, 1]];

  it('each side is paid after every round, from round 2 on', () => {
    const b = new Battle(withFactories(armies));
    expect(b.funds).toEqual([STARTING_FUNDS, STARTING_FUNDS]);
    b.endTurn(); // Ember's first turn: round 1 is not over yet
    expect(b.funds).toEqual([STARTING_FUNDS, STARTING_FUNDS]);
    b.endTurn(); // round 2: Azure is paid
    expect(b.funds).toEqual([STARTING_FUNDS + INCOME, STARTING_FUNDS]);
    b.endTurn(); // and Ember
    expect(b.funds).toEqual([STARTING_FUNDS + INCOME, STARTING_FUNDS + INCOME]);
  });

  it('building spends the price and puts the unit on the factory, where it waits for its next turn', () => {
    const b = new Battle(withFactories(armies));
    b.funds = [250, 0];
    const f = b.factoryAt(0, 0)!;
    const u = b.build(f, 'tank');
    expect(b.funds[0]).toBe(250 - UNITS.tank.cost);
    expect(u).toMatchObject({ type: 'tank', team: 0, x: 0, y: 0, hp: UNITS.tank.health, done: true });
    expect(b.unitAt(0, 0)).toBe(u);
    expect(new Set(b.units.map(x => x.id)).size).toBe(b.units.length); // a fresh id
    b.endTurn(); b.endTurn();
    expect(b.ready()).toContain(u); // moves on Azure's next turn
  });

  it('a rifle squad costs 50 and a tank 200', () => {
    expect(UNITS.rifle.cost).toBe(50);
    expect(UNITS.tank.cost).toBe(200);
  });

  it('builds only on its own free factory, in its own turn, with enough funds', () => {
    const b = new Battle(withFactories([...armies, ['rifle', 10, 0, 0]])); // an Azure rifle squad blocks Ember's factory
    b.funds = [100, 500];
    const mine = b.factoryAt(0, 0)!, theirs = b.factoryAt(10, 0)!;
    expect(b.canBuild(mine, 'rifle')).toBe(true);
    expect(b.canBuild(mine, 'tank')).toBe(false); // 100 is not enough
    expect(b.canBuild(theirs, 'rifle')).toBe(false); // not Azure's factory
    expect(() => b.build(mine, 'tank')).toThrow();
    b.build(mine, 'rifle');
    expect(b.canBuild(mine, 'rifle')).toBe(false); // one at a time: the new unit stands on it
    expect(b.canBuildAny()).toBe(false);
    b.endTurn();
    expect(b.canBuild(theirs, 'rifle')).toBe(false); // blocked by the enemy on it
    expect(b.canBuildAny()).toBe(false);
  });

  it('nothing is built once the battle is over', () => {
    const b = new Battle(withFactories([['tank', 5, 5, 0]]));
    b.funds = [500, 500];
    expect(b.winner()).toBe(0);
    expect(b.canBuild(b.factoryAt(0, 0)!, 'rifle')).toBe(false);
  });

  it('snapshot and restore keep the funds, and new units never reuse an id', () => {
    const b = new Battle(withFactories(armies));
    b.funds = [120, 80];
    b.build(b.factoryAt(0, 0)!, 'rifle');
    const copy = new Battle(withFactories(armies));
    copy.restore(b.snapshot());
    expect(copy.funds).toEqual([70, 80]);
    copy.units.find(u => u.x === 0 && u.y === 0)!.x = 1; // move the new rifle squad off the factory
    const u = copy.build(copy.factoryAt(0, 0)!, 'rifle');
    expect(new Set(copy.units.map(x => x.id)).size).toBe(copy.units.length);
    expect(u.id).toBeGreaterThan(Math.max(...b.units.map(x => x.id)));
  });
});

describe('repairs', () => {
  /** An Azure `type` with `hp` health at 5,5, against an Ember tank, in Azure's turn. */
  const hurt = (type: UnitType, hp: number) => {
    const b = new Battle(level([open], [[type, 5, 5, 0], ['tank', 15, 5, 1]]));
    b.units[0].hp = hp;
    return b;
  };

  it('puts health back for funds, and that is the unit\'s turn', () => {
    const b = hurt('tank', 30);
    b.funds = [200, 0];
    const u = b.units[0], cost = b.repair(u, 70);
    expect(cost).toBe(70);
    expect(u.hp).toBe(UNITS.tank.health);
    expect(b.funds[0]).toBe(130);
    expect(u.done).toBe(true);
  });

  it('a full repair always costs less than a new unit: at most half its price', () => {
    for (const t of UNIT_ORDER) {
      const S = UNITS[t], worst = repairCost(t, S.health - 1); // a unit with 1 health left
      expect(worst, t).toBeLessThan(S.cost);
      expect(worst, t).toBeLessThanOrEqual(Math.ceil(S.cost * REPAIR_SHARE / 5) * 5);
      expect(repairCost(t, 5), t).toBeGreaterThan(0);
    }
    expect(repairCost('tank', 60)).toBe(60); // the example in the instructions
  });

  it('offers half the unit\'s health back and a full repair, or only the full one when little is missing or the half costs as much', () => {
    const b = hurt('tank', 30), u = b.units[0];
    expect(b.repairOptions(u)).toEqual([{ amount: 50, cost: 50, full: false }, { amount: 70, cost: 70, full: true }]);
    u.hp = 80;
    expect(b.repairOptions(u)).toEqual([{ amount: 20, cost: 20, full: true }]);
    const rifles = hurt('rifle', 20); // half back (+25) would cost the same $15 as all of it (+30)
    expect(rifles.repairOptions(rifles.units[0])).toEqual([{ amount: 30, cost: 15, full: true }]);
    u.hp = UNITS.tank.health;
    expect(b.repairOptions(u)).toEqual([]);
  });

  it('only in its own side\'s turn, before it has had its turn, with the funds, and never past full health', () => {
    const b = hurt('tank', 30), u = b.units[0], enemy = b.units[1];
    b.funds = [60, 500];
    expect(b.canRepair(u, 50)).toBe(true);
    expect(b.canRepair(u, 70)).toBe(false); // $70 is more than it has
    expect(() => b.repair(u, 70)).toThrow();
    expect(b.canRepair(u, 80)).toBe(false); // past full health
    expect(b.canRepair(u, 0)).toBe(false);
    enemy.hp = 50;
    expect(b.canRepair(enemy, 10)).toBe(false); // not Ember's turn
    b.finish(u);
    expect(b.canRepair(u, 50)).toBe(false); // it has had its turn
  });

  it('a unit can move first, out of danger, and be repaired instead of firing', () => {
    const b = hurt('tank', 30), u = b.units[0];
    b.funds = [100, 0];
    b.move(u, 4, 5);
    b.repair(u, 70);
    expect(b.ready()).not.toContain(u);
    expect(b.unitAt(4, 5)).toBe(u);
  });
});

describe('rocket artillery', () => {
  it('costs the same as a tank', () => {
    expect(UNITS.artillery.cost).toBe(UNITS.tank.cost);
    expect(isRanged('artillery')).toBe(true);
    expect(UNIT_ORDER.filter(isRanged)).toEqual(['artillery', 'missileboat']);
  });

  it('fires on units 2 to 6 squares away, counted like moves, but not on one next to it', () => {
    const b = new Battle(level([open], [['artillery', 5, 5, 0], ['tank', 6, 5, 1], ['tank', 9, 7, 1], ['tank', 5, 11, 1], ['rifle', 12, 5, 1], ['car', 5, 3, 1]]));
    // 1 away, 4 + 2 = 6 away, 6 away, 7 away, 2 away
    expect(b.targetsFrom(b.units[0]).map(u => `${u.x},${u.y}`).sort()).toEqual(['5,11', '5,3', '9,7']);
  });

  it('cannot hit aircraft', () => {
    const b = new Battle(level([open], [['artillery', 5, 5, 0], ['bomber', 5, 8, 1], ['fighter', 8, 5, 1]]));
    expect(b.targetsFrom(b.units[0])).toEqual([]);
  });

  it('cannot fire in a turn it has moved, and can again in its next turn', () => {
    const b = new Battle(level([open], [['artillery', 5, 5, 0], ['tank', 5, 9, 1]]));
    const art = b.units[0], tank = b.units[1];
    expect(b.targetsFrom(art)).toEqual([tank]);
    b.move(art, 5, 4); // still in range, 5 away
    expect(b.targetsFrom(art)).toEqual([]);
    expect(() => b.attack(art, tank)).toThrow();
    b.endTurn(); b.endTurn();
    expect(b.targetsFrom(art)).toEqual([tank]);
  });

  it('staying where it is does not count as moving', () => {
    const b = new Battle(level([open], [['artillery', 5, 5, 0], ['tank', 5, 9, 1]]));
    const art = b.units[0];
    b.move(art, 5, 5);
    expect(b.targetsFrom(art)).toHaveLength(1);
  });

  it('takes half the full health off any ground unit, so 50 off a tank', () => {
    for (const t of UNIT_ORDER) expect(DAMAGE.artillery[t], t).toBe(isAir(t) ? 0 : UNITS[t].health / 2);
    expect(DAMAGE.artillery.tank).toBe(50);
  });

  it('tanks, scout cars and aircraft destroy it in one hit, rocket teams take 30 off it, everything else half its health', () => {
    const oneHit: UnitType[] = ['tank', 'heavytank', 'car', 'fighter', 'bomber'];
    for (const t of UNIT_ORDER) expect(DAMAGE[t].artillery, t).toBe(t === 'rocket' ? 30 : UNITS.artillery.health / (oneHit.includes(t) ? 1 : 2));
  });

  it('nothing fires back at it, and it never fires back', () => {
    const b = new Battle(level([open], [['artillery', 5, 5, 0], ['tank', 5, 9, 1], ['rifle', 6, 5, 1]]));
    const [art, tank, rifle] = b.units;
    const shot = b.attack(art, tank);
    expect(shot).toMatchObject({ dealt: 50, back: 0 });
    expect(art.hp).toBe(UNITS.artillery.health);
    b.endTurn(); // Ember: the rifle squad next to it fires, and the artillery cannot answer
    expect(b.attack(rifle, art)).toMatchObject({ dealt: 20, back: 0 });
    const car = new Battle(level([open], [['artillery', 5, 5, 0], ['car', 6, 5, 1]]));
    car.endTurn();
    expect(car.attack(car.units[1], car.units[0])).toMatchObject({ kills: true }); // one hit from a scout car
  });
});

describe('boats', () => {
  const sea = '~'.repeat(MAP_W);

  it('sail 6 squares on water, but never onto land', () => {
    const b = new Battle(level([sea, open], [['gunboat', 0, 0, 0]]));
    const r = b.reachable(b.units[0]);
    expect(r.has(key(6, 0))).toBe(true);
    expect(r.has(key(7, 0))).toBe(false);
    expect(r.has(key(0, 1))).toBe(false);
  });

  it('sail under a bridge, every kind of boat, but cannot stop there', () => {
    for (const type of ['gunboat', 'missileboat', 'flakboat'] as const) {
      const b = new Battle(level(['~~~b~~~~'], [[type, 0, 0, 0]]));
      const boat = b.units[0], r = b.reachable(boat);
      expect(r.get(key(3, 0))?.canEnd, type).toBe(false); // under the bridge
      expect(r.get(key(4, 0))?.canEnd, type).toBe(true); // out the other side
      expect(() => b.move(boat, 3, 0, r)).toThrow();
      expect(b.move(boat, 5, 0, r)).toEqual([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]]);
    }
  });

  it('pass under a unit standing on the bridge, even an enemy, though an enemy boat on open water blocks them', () => {
    const bridge = new Battle(level(['~~~b~~~~'], [['gunboat', 0, 0, 0], ['tank', 3, 0, 1]]));
    expect(bridge.reachable(bridge.units[0]).get(key(4, 0))?.canEnd).toBe(true); // under the tank and out
    const water = new Battle(level(['~~~~~~~~'], [['gunboat', 0, 0, 0], ['flakboat', 3, 0, 1]]));
    expect(water.reachable(water.units[0]).has(key(4, 0))).toBe(false);
  });

  it('land units cannot go out to sea', () => {
    const b = new Battle(level(['..~~'], [['tank', 1, 0, 0]]));
    expect(b.reachable(b.units[0]).has(key(2, 0))).toBe(false);
  });

  // Azure's factory at 1,0 has water only to the east (2,0); Ember's at 10,5 is inland.
  const harbour = (units: [UnitType, number, number, Team][] = []): Level => ({ ...level(['..~~~~~~', open, open, open, open], units), factories: [[1, 0, 0], [10, 5, 1]] });

  it('a factory by the sea launches boats onto the water next to it, and puts the rest on the factory', () => {
    const b = new Battle(harbour([['rifle', 0, 4, 0], ['rifle', 15, 15, 1]]));
    b.funds[0] = 1000;
    const f = b.factoryAt(1, 0)!;
    expect(b.docks(f)).toEqual([{ x: 2, y: 0 }]);
    const boat = b.build(f, 'gunboat');
    expect([boat.x, boat.y, boat.done]).toEqual([2, 0, true]);
    expect(b.canBuild(f, 'flakboat')).toBe(false); // its only water square is taken
    const tank = b.build(f, 'tank'); // land units still go on the factory
    expect([tank.x, tank.y]).toEqual([1, 0]);
    expect(b.funds[0]).toBe(1000 - UNITS.gunboat.cost - UNITS.tank.cost);
  });

  it('builds nothing, boats included, while a unit stands on the factory', () => {
    const b = new Battle(harbour([['rifle', 1, 0, 0], ['rifle', 15, 15, 1]]));
    b.funds[0] = 1000;
    const f = b.factoryAt(1, 0)!;
    expect(b.launchSpot(f, 'gunboat')).toBeNull();
    expect(b.canBuild(f, 'gunboat')).toBe(false);
    expect(b.canBuildAny()).toBe(false);
  });

  it('a factory away from the sea builds no boats', () => {
    const b = new Battle(harbour([['rifle', 0, 4, 0], ['rifle', 15, 15, 1]]));
    b.endTurn();
    b.funds[1] = 1000;
    const f = b.factoryAt(10, 5)!;
    expect(b.docks(f)).toEqual([]);
    for (const t of UNIT_ORDER) expect(b.canBuild(f, t), t).toBe(UNITS[t].mc !== 'sea');
  });

  it('a level can limit what its factories build: on open sea, boats and aircraft only', () => {
    const b = new Battle({ ...harbour([['gunboat', 4, 0, 0], ['rifle', 15, 15, 1]]), buildable: ['fighter', 'bomber', 'gunboat'] });
    b.funds[0] = 1000;
    const f = b.factoryAt(1, 0)!;
    for (const t of UNIT_ORDER) expect(b.canBuild(f, t), t).toBe(['fighter', 'bomber', 'gunboat'].includes(t));
    expect(() => b.build(f, 'tank')).toThrow();
    b.funds[0] = UNITS.rifle.cost; // enough for a rifle squad, which it cannot build, and for nothing it can
    expect(b.canBuildAny()).toBe(false);
  });

  it('a side with two factories can build at both in one turn', () => {
    const b = new Battle({ ...harbour([['rifle', 0, 4, 0], ['rifle', 15, 15, 1]]), factories: [[1, 0, 0], [4, 3, 0], [10, 5, 1]] });
    b.funds[0] = 1000;
    b.build(b.factoryAt(1, 0)!, 'tank');
    expect(b.canBuildAny()).toBe(true);
    b.build(b.factoryAt(4, 3)!, 'tank');
    expect(b.units.filter(u => u.type === 'tank').map(u => [u.x, u.y])).toEqual([[1, 0], [4, 3]]);
  });

  it('gunboats fire on what is next to them, ashore too, and take fire back', () => {
    const b = new Battle(level([sea, open], [['gunboat', 4, 0, 0], ['rifle', 4, 1, 1]]));
    expect(b.attack(b.units[0], b.units[1])).toMatchObject({ dealt: DAMAGE.gunboat.rifle, back: DAMAGE.rifle.gunboat });
  });

  it('missile boats fire 2 to 6 squares away, onto land too, not after moving, and nothing fires back', () => {
    const b = new Battle(level([sea, sea, open, open, open], [['missileboat', 5, 0, 0], ['tank', 5, 4, 1], ['gunboat', 6, 0, 1]]));
    const [boat, tank] = b.units;
    expect(b.targetsFrom(boat)).toEqual([tank]); // the gunboat next to it is too close
    expect(b.forecast(boat, tank)).toMatchObject({ dealt: 50, back: 0 });
    b.move(boat, 4, 0);
    expect(b.targetsFrom(boat)).toEqual([]);
  });

  it('flak boats bring any aircraft down in two hits, harder than anything else hits them', () => {
    for (const t of UNIT_ORDER.filter(isAir)) {
      expect(DAMAGE.flakboat[t] * 2, t).toBeGreaterThanOrEqual(UNITS[t].health);
      expect(Math.max(...UNIT_ORDER.filter(a => a !== 'flakboat').map(a => DAMAGE[a][t])), t).toBeLessThan(DAMAGE.flakboat[t]);
    }
  });
});

describe('oil rigs', () => {
  // Azure (team 0) owns two rigs, Ember one, and nobody the one at 6,5. The rigs at 10,0 and 12,0 are at sea.
  const oilfield = (units: [UnitType, number, number, Team][]): Level => ({
    ...level(['~~~~~~~~~~~~~~', open, open, open, open, open], units),
    rigs: [[0, 5, 0], [2, 5, 0], [4, 5, 1], [6, 5, null], [10, 0, null], [12, 0, 1]],
  });
  const far: [UnitType, number, number, Team][] = [['rifle', 0, 15, 0], ['rifle', 19, 15, 1]];
  const turns = (b: Battle, n: number) => { for (let i = 0; i < n; i++) b.endTurn() };

  it(`earn their owner $${OIL_INCOME} a round, on top of the income`, () => {
    const b = new Battle(oilfield(far));
    expect(b.income(0)).toBe(INCOME + 2 * OIL_INCOME);
    expect(b.income(1)).toBe(INCOME + 2 * OIL_INCOME);
    turns(b, 2); // round 2: Azure is paid
    expect(b.funds[0]).toBe(STARTING_FUNDS + INCOME + 2 * OIL_INCOME);
  });

  it(`go to a ground unit that ends ${RIG_CAPTURE_TURNS} of its turns in a row on one`, () => {
    const b = new Battle(oilfield([['rifle', 6, 5, 0], ...far]));
    const rig = b.rigAt(6, 5)!;
    b.endTurn(); // Azure's turn ends with the rifle squad on it
    expect([rig.team, b.rigProgress(rig)]).toEqual([null, 1]);
    expect(b.rigNews).toEqual([rig]);
    b.endTurn(); // Ember's turn ending does not stop Azure's capture
    expect(b.rigProgress(rig)).toBe(1);
    b.endTurn();
    expect([rig.team, rig.progress, rig.by]).toEqual([0, 0, null]);
    expect(b.income(0)).toBe(INCOME + 3 * OIL_INCOME);
  });

  it("take the enemy's rig too, which then earns for the side that took it", () => {
    const b = new Battle(oilfield([['tank', 4, 5, 0], ...far]));
    turns(b, 3);
    expect(b.rigAt(4, 5)!.team).toBe(0);
    expect(b.income(1)).toBe(INCOME + OIL_INCOME);
  });

  it('boats capture the rigs at sea; aircraft capture nothing', () => {
    const b = new Battle(oilfield([['gunboat', 10, 0, 0], ['bomber', 6, 5, 0], ...far]));
    turns(b, 3);
    expect(b.rigAt(10, 0)!.team).toBe(0);
    expect(b.rigAt(6, 5)!.team).toBeNull();
  });

  it('a capture stops when the unit moves off or is destroyed, and starts over', () => {
    const b = new Battle(oilfield([['rifle', 6, 5, 0], ['tank', 7, 5, 1], ['rifle', 19, 15, 1]]));
    const rig = b.rigAt(6, 5)!, [rifle, tank] = b.units;
    b.endTurn();
    b.attack(tank, rifle); // 30 of the rifle squad's 50
    b.endTurn();
    b.move(rifle, 6, 4); // steps off
    b.endTurn();
    expect([rig.progress, rig.by]).toEqual([0, null]);
    expect(b.rigNews).toEqual([rig]);
    b.endTurn();
    b.move(rifle, 6, 5); // back on: the count starts again from 1
    b.endTurn();
    expect(b.rigProgress(rig)).toBe(1);
    b.attack(tank, rifle); // destroyed
    expect(b.rigProgress(rig)).toBe(0);
    b.endTurn();
    expect([rig.team, rig.by]).toEqual([null, null]);
  });

  it('nothing happens on a rig its side already owns', () => {
    const b = new Battle(oilfield([['rifle', 0, 5, 0], ...far]));
    turns(b, 4);
    expect(b.rigAt(0, 5)).toMatchObject({ team: 0, progress: 0, by: null });
    expect(b.rigNews).toEqual([]);
  });

  it('owners and captures under way survive a snapshot and restore', () => {
    const b = new Battle(oilfield([['rifle', 6, 5, 0], ...far]));
    b.endTurn();
    const copy = new Battle(oilfield([['rifle', 6, 5, 0], ...far]));
    copy.restore(b.snapshot());
    expect(copy.rigs).toEqual(b.rigs);
    copy.endTurn(); copy.endTurn();
    expect(copy.rigAt(6, 5)!.team).toBe(0);
  });
});
