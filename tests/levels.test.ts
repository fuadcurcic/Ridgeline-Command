import { LEVELS, MAP_H, MAP_W } from '../src/data/levels';
import { MOVE_COST, UNITS, type Tile } from '../src/data/rules';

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

  it('gives both armies units', () => {
    expect(level.units.some(u => u[3] === 0)).toBe(true);
    expect(level.units.some(u => u[3] === 1)).toBe(true);
  });
});
