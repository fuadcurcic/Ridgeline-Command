import { Battle, key } from '../src/engine/battle';
import { applyAction, nextAction, playTurn } from '../src/engine/ai';
import { LEVELS } from '../src/data/levels';
import { MAP_H, MAP_W, type Level } from '../src/data/levels';

const open = '.'.repeat(MAP_W);
const lvl = (units: Level['units'], buildings: Level['buildings'] = []): Level => ({ name: 't', palette: 'grass', brief: '', map: Array(MAP_H).fill(open), units, buildings });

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

describe('computer opponent and headquarters', () => {
  // The computer plays Ember (team 1). Ember's headquarters at 15,5, Azure's at 2,5.
  const hqs: Level['buildings'] = [[2, 5, 0], [15, 5, 1]];
  const enemyTurn = (b: Battle) => { b.endTurn(); return b };

  it('sends infantry that can reach the enemy headquarters onto it', () => {
    const b = enemyTurn(new Battle(lvl([['tank', 10, 10, 0], ['rifle', 4, 5, 1]], hqs)));
    const a = nextAction(b)!;
    expect([a.unit.type, a.x, a.y]).toEqual(['rifle', 2, 5]);
  });

  it('keeps capturing once it has started, rather than leaving to fight', () => {
    const b = enemyTurn(new Battle(lvl([['rifle', 4, 5, 0], ['rifle', 2, 5, 1]], hqs)));
    const a = nextAction(b)!;
    expect([a.unit.type, a.x, a.y]).toEqual(['rifle', 2, 5]);
  });

  it('shoots infantry that is capturing its headquarters before anything else', () => {
    // Ember's tank could hit the Azure tank or the Azure rifle squad on Ember's headquarters.
    const b = enemyTurn(new Battle(lvl([['tank', 13, 8, 0], ['rifle', 15, 5, 0], ['tank', 14, 7, 1]], hqs)));
    const a = nextAction(b)!;
    expect(a.target?.type).toBe('rifle');
  });

  it('steps onto its own headquarters when enemy infantry gets close', () => {
    const b = enemyTurn(new Battle(lvl([['rifle', 12, 5, 0], ['tank', 15, 7, 1]], hqs)));
    const a = nextAction(b)!;
    expect([a.unit.type, a.x, a.y]).toEqual(['tank', 15, 5]);
    applyAction(b, a);
    expect(b.reachable(b.units[0]).get(key(15, 5))?.canEnd ?? false).toBe(false); // Azure's rifle squad can no longer get on
  });
});
