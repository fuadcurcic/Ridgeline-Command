import { Battle } from '../src/engine/battle';
import { LEVELS } from '../src/data/levels';
import { SAVE_KEY, checkBattle, clearSave, freshSave, loadSave, mapId, writeSave, type Save } from '../src/ui/save';

/** Stand-in for the browser's localStorage. */
function memory(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

/** A save with battle 2 under way: one move made, one unit hurt. */
function midBattle(): Save {
  const b = new Battle(LEVELS[1], 'moderate');
  b.units[0].done = true;
  b.units[1].hp -= 10;
  const s = freshSave();
  s.difficulty = 'moderate'; s.level = 1; s.won.moderate[0] = true;
  s.battle = { level: 1, map: mapId(1), ...b.snapshot(), log: ['Battle 2 starts.'] };
  return s;
}

describe('saving progress', () => {
  it('has nothing on a first visit', () => {
    expect(loadSave(memory())).toBeNull();
    expect(loadSave(null)).toBeNull(); // storage blocked
  });

  it('brings back settings, wins and the battle in progress', () => {
    const store = memory(), s = midBattle();
    writeSave(store, s);
    const back = loadSave(store)!;
    expect(back.difficulty).toBe('moderate');
    expect(back.won.moderate).toEqual([true]);
    expect(back.battle).toEqual(s.battle);

    const b = new Battle(LEVELS[back.battle!.level], back.difficulty);
    b.restore(back.battle!);
    expect(b.units).toEqual(s.battle!.units);
    expect(b.units[0].done).toBe(true);
    expect(b.units[1].hp).toBe(s.battle!.units[1].hp);
  });

  it('ignores a damaged save', () => {
    expect(loadSave(memory({ [SAVE_KEY]: '{not json' }))).toBeNull();
    const s = loadSave(memory({ [SAVE_KEY]: JSON.stringify({ difficulty: 'toString', mode: 'x', level: 99, won: { hard: 'yes' } }) }))!;
    expect(s).toEqual(freshSave());
  });

  it('starts the battle over if a saved unit no longer makes sense', () => {
    const ok = midBattle().battle!;
    const bad = (change: (u: Record<string, unknown>) => void) => {
      const b = structuredClone(ok);
      change(b.units[0] as unknown as Record<string, unknown>);
      return checkBattle(b);
    };
    expect(checkBattle(ok)).toEqual(ok);
    expect(bad(u => { u.type = 'dragon' })).toBeNull();
    expect(bad(u => { u.hp = 999 })).toBeNull();
    expect(bad(u => { u.x = -1 })).toBeNull();
    expect(bad(u => { u.x = ok.units[1].x; u.y = ok.units[1].y })).toBeNull(); // two units on one square
    expect(ok.units[0].type).toBe('tank');
    const wy = LEVELS[1].map.findIndex(r => r.includes('~')), wx = LEVELS[1].map[wy].indexOf('~');
    expect(bad(u => { u.x = wx; u.y = wy })).toBeNull(); // a tank in the lake
    expect(checkBattle({ ...ok, units: ok.units.filter(u => u.team === 0) })).toBeNull(); // battle already won
    expect(checkBattle({ ...ok, map: 'older-map' })).toBeNull(); // the battlefield was redrawn since
    expect(checkBattle({ ...ok, buildings: [] })).toBeNull(); // headquarters missing
    expect(checkBattle({ ...ok, buildings: ok.buildings.map(h => ({ ...h, progress: 3, by: 1 })) })).toBeNull(); // already captured
    expect(checkBattle({ ...ok, buildings: ok.buildings.map(h => ({ ...h, x: h.x + 1 })) })).toBeNull(); // moved
    const capturing = { ...ok, buildings: ok.buildings.map((h, i) => i ? { ...h, progress: 2, by: ok.units[0].id } : h) };
    expect(checkBattle(capturing)).toEqual(capturing); // a capture under way comes back
    expect(new Set(LEVELS.map((_, i) => mapId(i))).size).toBe(LEVELS.length);
  });

  it('carries over wins saved by the earlier version', () => {
    const store = memory({ 'ridgeline-progress': '[1,null,1]', 'ridgeline-difficulty': 'easy' });
    const s = loadSave(store)!;
    expect(s.difficulty).toBe('easy');
    expect(s.won.easy).toEqual([true, false, true]);
    writeSave(store, s);
    expect([...store.m.keys()]).toEqual([SAVE_KEY]); // old keys tidied away
  });

  it('clearing removes everything', () => {
    const store = memory({ 'ridgeline-progress': '[1]', other: 'kept' });
    writeSave(store, midBattle());
    store.setItem('ridgeline-progress', '[1]');
    clearSave(store);
    expect(loadSave(store)).toBeNull();
    expect([...store.m.keys()]).toEqual(['other']);
  });
});
