import { LEVELS, MAP_H, MAP_W, levelsIn, setOf } from '../src/data/levels';
import { BOATS, MOVE_COST, UNITS, type Tile } from '../src/data/rules';
import { canStop } from '../src/engine/battle';

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** Whether the square at x,y has water right next to it (up, down, left or right): a factory there builds boats. */
const byTheSea = (map: string[], x: number, y: number) => SIDES.some(([dx, dy]) => map[y + dy]?.[x + dx] === '~');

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
      expect(canStop(type, level.map[y][x] as Tile), `${type} at ${x},${y}`).toBe(true); // and no boat under a bridge
      expect(seen.has(`${x},${y}`), `two units at ${x},${y}`).toBe(false);
      seen.add(`${x},${y}`);
    }
  });

  it('gives each side one headquarters (in a campaign mission only the defending computer), on open ground infantry can stand on, not under a unit', () => {
    expect(level.buildings.map(b => b[2]).sort()).toEqual(level.campaign ? [1] : [0, 1]);
    for (const [x, y] of level.buildings) {
      expect(MOVE_COST.foot[level.map[y][x] as Tile], `headquarters at ${x},${y}`).toBeGreaterThan(0);
      expect(level.units.some(u => u[1] === x && u[2] === y), `unit on headquarters at ${x},${y}`).toBe(false);
    }
  });

  it('gives both armies units, rocket artillery among them where the factories build it', () => {
    expect(level.units.some(u => u[3] === 0)).toBe(true);
    expect(level.units.some(u => u[3] === 1)).toBe(true);
    if (level.buildable && !level.buildable.includes('artillery')) return;
    expect(level.units.some(u => u[0] === 'artillery' && u[3] === 0)).toBe(true);
    expect(level.units.some(u => u[0] === 'artillery' && u[3] === 1)).toBe(true);
  });

  it('starts every unit as something its factories could build', () => {
    for (const [type] of level.units) if (level.buildable) expect(level.buildable, type).toContain(type);
  });

  it('gives each army at least seven vehicles: tanks, scout cars, rocket artillery and boats', () => {
    const vehicle = (type: keyof typeof UNITS) => ['wheel', 'tread', 'sea'].includes(UNITS[type].mc);
    for (const team of [0, 1]) expect(level.units.filter(u => u[3] === team && vehicle(u[0])).length, `team ${team}`).toBeGreaterThanOrEqual(7);
  });
});

describe.each(LEVELS.map((l, i) => [i + 1, l] as const))('level %i factories', (_, level) => {
  const factories = level.factories ?? [];
  it('gives each side one or two factories, one next to its own headquarters if it has one, on free squares any ground unit can use', () => {
    for (const team of [0, 1]) {
      const own = factories.filter(f => f[2] === team);
      expect(own.length).toBeGreaterThanOrEqual(1);
      expect(own.length).toBeLessThanOrEqual(2);
      const hq = level.buildings.find(b => b[2] === team);
      if (!hq) continue;
      const [hx, hy] = hq;
      expect(own.some(([x, y]) => Math.max(Math.abs(x - hx), Math.abs(y - hy)) === 1), `no factory next to headquarters ${hx},${hy}`).toBe(true);
    }
    for (const [x, y] of factories) {
      expect('.='.includes(level.map[y][x]), `factory at ${x},${y} on '${level.map[y][x]}'`).toBe(true);
      expect(level.units.some(u => u[1] === x && u[2] === y), `unit on factory at ${x},${y}`).toBe(false);
      expect(level.buildings.some(b => b[0] === x && b[1] === y), `headquarters on factory at ${x},${y}`).toBe(false);
    }
  });

  it('gives both sides the same number of factories, and a factory by the sea each if either side has boats (a campaign mission: a side that has boats)', () => {
    const boats = (team: number) => level.units.some(u => u[3] === team && UNITS[u[0]].mc === 'sea');
    if (level.campaign) {
      for (const team of [0, 1]) if (boats(team)) expect(factories.some(([x, y, t]) => t === team && byTheSea(level.map, x, y)), `team ${team}`).toBe(true);
      return;
    }
    expect(factories.filter(f => f[2] === 0).length).toBe(factories.filter(f => f[2] === 1).length);
    if (!boats(0) && !boats(1)) return;
    for (const team of [0, 1]) expect(factories.some(([x, y, t]) => t === team && byTheSea(level.map, x, y)), `team ${team}`).toBe(true);
  });
});

describe('the sea battle', () => {
  const coast = LEVELS.find(l => l.name === 'Coral coast')!;
  it('gives both sides the same army on mirror-image shores, and Ember a second bomber', () => {
    for (const row of coast.map) expect(row).toBe([...row].reverse().join(''));
    const side = (team: number) => coast.units.filter(u => u[3] === team).map(([t, x, y]) => `${t} ${team ? 19 - x : x},${y}`).sort();
    expect(side(1)).toEqual([...side(0), 'bomber 1,14'].sort());
    for (const t of BOATS) expect(coast.units.some(u => u[0] === t), t).toBe(true); // every kind of boat
  });
});

describe('the two sets of levels', () => {
  it('has ten skirmish battles first, then the campaign missions, numbered apart', () => {
    expect(levelsIn('skirmish')).toEqual([...Array(10).keys()]);
    expect(levelsIn('campaign').length).toBeGreaterThanOrEqual(7);
    expect(levelsIn('campaign').every(i => i >= 10)).toBe(true); // saved wins are by place in LEVELS: new ones go at the end
    expect(LEVELS.map(setOf).filter(s => s === 'campaign')).toHaveLength(levelsIn('campaign').length);
  });
});

describe.each(levelsIn('campaign').map(i => [LEVELS[i].name, LEVELS[i]] as const))('campaign mission %s', (_, level) => {
  const army = (team: number) => level.units.filter(u => u[3] === team);
  const cost = (team: number) => army(team).reduce((s, u) => s + UNITS[u[0]].cost, 0);

  it('gives the defending computer a bigger army than the attacker, and the attacker a factory but no headquarters', () => {
    expect(army(1).length).toBeGreaterThan(army(0).length);
    expect(cost(1)).toBeGreaterThan(cost(0));
    expect(level.buildings.some(b => b[2] === 0)).toBe(false);
    expect((level.factories ?? []).some(f => f[2] === 0)).toBe(true);
  });

  it('lets infantry from the attacker\'s factory walk to the enemy headquarters (unless it is a sea mission, with no infantry)', () => {
    const infantry = (type: keyof typeof UNITS) => UNITS[type].mc === 'foot';
    if (level.buildable && !level.buildable.some(infantry)) {
      expect(level.units.some(u => infantry(u[0]))).toBe(false); // so the only way to win is to destroy Ember's army
      return;
    }
    const [fx, fy] = level.factories!.find(f => f[2] === 0)!, [hx, hy] = level.buildings[0];
    const seen = new Set([`${fx},${fy}`]), queue = [[fx, fy]];
    while (queue.length) {
      const [x, y] = queue.pop()!;
      for (const [dx, dy] of SIDES) {
        const t = level.map[y + dy]?.[x + dx];
        if (t && MOVE_COST.foot[t as Tile] && !seen.has(`${x + dx},${y + dy}`)) { seen.add(`${x + dx},${y + dy}`); queue.push([x + dx, y + dy]) }
      }
    }
    expect(seen.has(`${hx},${hy}`)).toBe(true);
  });

  it('starts the attackers together in one corner, away from the enemy headquarters', () => {
    const [hx, hy] = level.buildings[0];
    const near = (u: typeof level.units[number]) => Math.abs(u[1] - hx) + Math.abs(u[2] - hy);
    expect(Math.min(...army(0).map(near))).toBeGreaterThan(Math.max(MAP_W, MAP_H) - 2);
  });
});

describe('the later chapters', () => {
  const later = levelsIn('skirmish').slice(5).map(i => LEVELS[i]);
  const mirrored = (l: typeof later[number]) => l.map.every(row => row === [...row].reverse().join(''))
    || l.map.every((row, y) => row === l.map[l.map.length - 1 - y]);

  it('has five, each a mirror image with two factories a side and armies at most one unit apart', () => {
    expect(later).toHaveLength(5);
    for (const l of later) {
      expect(mirrored(l), l.name).toBe(true);
      for (const team of [0, 1]) expect(l.factories!.filter(f => f[2] === team), `${l.name} team ${team}`).toHaveLength(2);
      const army = (team: number) => l.units.filter(u => u[3] === team).map(u => u[0]);
      const left = [...army(0)];
      const extra = army(1).filter(t => { const i = left.indexOf(t); if (i < 0) return true; left.splice(i, 1); return false });
      expect(extra.length + left.length, l.name).toBeLessThanOrEqual(1);
    }
  });

  it('has a map of open sea for boats and aircraft only, with one-square islands to steer round', () => {
    const ocean = LEVELS.find(l => l.name === 'Open ocean')!;
    expect([...ocean.buildable!].sort()).toEqual([...BOATS, 'bomber', 'fighter'].sort());
    for (const [type] of ocean.units) expect(['sea', 'air']).toContain(UNITS[type].mc);
    const land = ocean.map.flatMap((row, y) => [...row].map((t, x) => [t, x, y] as const)).filter(([t]) => t !== '~');
    expect(land.length / (MAP_W * MAP_H)).toBeLessThan(0.15);
    const islets = land.filter(([, x, y]) => SIDES.every(([dx, dy]) => (ocean.map[y + dy]?.[x + dx] ?? '~') === '~'));
    expect(islets.length).toBeGreaterThanOrEqual(6);
  });

  it('has a map of mountains, mostly mountains', () => {
    const peaks = LEVELS.find(l => l.name === 'Granite peaks')!;
    const mountains = peaks.map.join('').split('').filter(t => t === 'M').length;
    expect(mountains / (MAP_W * MAP_H)).toBeGreaterThan(0.4);
    expect(Math.max(...LEVELS.filter(l => l !== peaks).map(l => l.map.join('').split('M').length - 1))).toBeLessThan(mountains / 2);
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
    const seaFactories = [0, 1].every(team => (level.factories ?? []).some(([x, y, t]) => t === team && byTheSea(level.map, x, y)));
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
