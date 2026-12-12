import { Battle } from '../src/engine/battle';
import { nextAction, playTurn } from '../src/engine/ai';
import { LEVELS } from '../src/data/levels';
import type { Level } from '../src/data/levels';

const open = '.'.repeat(16);
const lvl = (units: Level['units']): Level => ({ name: 't', palette: 'grass', brief: '', map: Array(11).fill(open), units });

describe('computer opponent', () => {
  it('finishes off a weak enemy in reach', () => {
    const b = new Battle(lvl([['tank', 5, 5, 0], ['tank', 6, 5, 1], ['car', 4, 6, 0]]));
    b.endTurn(); // enemy's turn
    b.units[2].hp = 10;
    const a = nextAction(b)!;
    expect(a.target?.type).toBe('car');
  });

  it('moves closer when nothing is in reach', () => {
    const b = new Battle(lvl([['tank', 0, 5, 0], ['tank', 15, 5, 1]]));
    b.endTurn();
    const a = nextAction(b)!;
    expect(a.x).toBeLessThan(15);
    expect(a.target).toBeUndefined();
  });

  it('only ever makes legal moves through a whole battle', () => {
    for (const level of LEVELS) {
      const b = new Battle(level);
      for (let i = 0; i < 80 && b.winner() === null; i++) playTurn(b); // move() and attack() throw on illegal actions
      expect(b.round).toBeGreaterThan(1);
    }
  });
});
