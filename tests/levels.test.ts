import { LEVELS, MAP_H, MAP_W } from '../src/data/levels';
import { BOATS, MOVE_COST, UNITS, type Tile } from '../src/data/rules';

describe.each(LEVELS.map((l, i) => [i + 1, l] as const))('level %i', (_, level) => {
  it('has a full-size map with known tiles', () => {
    expect(level.map).toHaveLength(MAP_H);
    for (const row of level.map) {
      expect(row).toHaveLength(MAP_W);
      expect(row).toMatch(/^[.=bfM~]+$/);
    }
  });

  it('places every unit on a tile it can stand on, one per tile', () => {
    const seen = new Set<string>();
    for (const [type, x, y] of level.units) {
      expect(MOVE_COST[UNITS[type].mc][level.map[y][x] as Tile], `${type} at ${x},${y}`).toBeGreaterThan(0);
      expect(seen.has(`${x},${y}`), `two units at ${x},${y}`).toBe(false);
      seen.add(`${x},${y}`);
    }
  });

  it('gives each side one headquarters, on open ground infantry can stand on, not under a unit', () => {
    expect(level.buildings.map(b => b[2]).sort()).toEqual([0, 1]);
    for (const [x, y] of level.buildings) {
      expect(MOVE_COST.foot[level.map[y][x] as Tile], `headquarters at ${x},${y}`).toBeGreaterThan(0);
      expect(level.units.some(u => u[1] === x && u[2] === y), `unit on headquarters at ${x},${y}`).toBe(false);
    }
  });

  it('gives both armies units, rocket artillery among them', () => {
    expect(level.units.some(u => u[3] === 0)).toBe(true);
    expect(level.units.some(u => u[3] === 1)).toBe(true);
    expect(level.units.some(u => u[0] === 'artillery' && u[3] === 0)).toBe(true);
    expect(level.units.some(u => u[0] === 'artillery' && u[3] === 1)).toBe(true);
  });
});

describe.each(LEVELS.map((l, i) => [i + 1, l] as const))('level %i factories', (_, level) => {
  it('gives each side one factory, next to its own headquarters, on a free square any ground unit can use', () => {
    const factories = level.factories ?? [];
    expect(factories.map(f => f[2]).sort()).toEqual([0, 1]);
    for (const [x, y, team] of factories) {
      const [hx, hy] = level.buildings.find(b => b[2] === team)!;
      expect(Math.max(Math.abs(x - hx), Math.abs(y - hy)), `factory at ${x},${y} is not next to its headquarters`).toBe(1);
      expect('.='.includes(level.map[y][x]), `factory at ${x},${y} on '${level.map[y][x]}'`).toBe(true);
      expect(level.units.some(u => u[1] === x && u[2] === y), `unit on factory at ${x},${y}`).toBe(false);
    }
  });

  it('puts both factories by the sea if either side has boats, so both can build them', () => {
    if (!level.units.some(u => UNITS[u[0]].mc === 'sea')) return;
    for (const [x, y] of level.factories ?? []) {
      const water = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => level.map[y + dy]?.[x + dx] === '~');
      expect(water.length, `factory at ${x},${y} has no water next to it`).toBeGreaterThan(0);
    }
  });
});

describe('the sea battle', () => {
  const coast = LEVELS.find(l => l.name === 'Coral coast')!;
  it('gives both sides the same army on mirror-image shores, and Ember a second bomber', () => {
    for (const row of coast.map) expect(row).toBe([...row].reverse().join(''));
    const side = (team: number) => coast.units.filter(u => u[3] === team).map(([t, x, y]) => `${t} ${team ? 19 - x : x},${y}`).sort();
    expect(side(1)).toEqual([...side(0), 'bomber 0,12'].sort());
    for (const t of BOATS) expect(coast.units.some(u => u[0] === t), t).toBe(true); // every kind of boat
  });
});

describe.each(LEVELS.map((l, i) => [i + 1, l] as const))('level %i oil rigs', (_, level) => {
  const rigs = level.rigs ?? [];
  it('has oil rigs: each side owns one, and some belong to nobody', () => {
    expect(rigs.filter(r => r[2] === 0).length).toBeGreaterThan(0);
    expect(rigs.filter(r => r[2] === 1).length).toBeGreaterThan(0);
    expect(rigs.filter(r => r[2] === null).length).toBeGreaterThan(0);
  });

  it('puts every rig on open field, or at sea only where both sides can build boats, on a square of its own', () => {
    const taken = new Set([...level.units, ...level.buildings.map(b => [, ...b]), ...(level.factories ?? []).map(f => [, ...f])].map(u => `${u[1]},${u[2]}`));
    const seaFactories = (level.factories ?? []).every(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => level.map[y + dy]?.[x + dx] === '~'));
    for (const [x, y] of rigs) {
      const t = level.map[y]?.[x];
      expect(t === '.' || (t === '~' && seaFactories), `rig at ${x},${y} on '${t}'`).toBe(true);
      expect(taken.has(`${x},${y}`), `something already at ${x},${y}`).toBe(false);
      taken.add(`${x},${y}`);
    }
  });

  it('lets infantry from either headquarters walk to every rig on land, so it can be captured', () => {
    for (const [hx, hy] of level.buildings) {
      const seen = new Set([`${hx},${hy}`]), queue = [[hx, hy]];
      while (queue.length) {
        const [x, y] = queue.pop()!;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const t = level.map[y + dy]?.[x + dx];
          if (t && MOVE_COST.foot[t as Tile] && !seen.has(`${x + dx},${y + dy}`)) { seen.add(`${x + dx},${y + dy}`); queue.push([x + dx, y + dy]) }
        }
      }
      for (const [x, y] of rigs) if (level.map[y][x] !== '~') expect(seen.has(`${x},${y}`), `rig at ${x},${y} from ${hx},${hy}`).toBe(true);
    }
  });
});
