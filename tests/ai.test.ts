import { Battle, canHit, distance, key } from '../src/engine/battle';
import { ZONE, applyAction, chooseBuild, danger, nextAction, playTurn } from '../src/engine/ai';
import { LEVELS } from '../src/data/levels';
import { MAP_H, MAP_W, type Level } from '../src/data/levels';
import { UNITS } from '../src/data/rules';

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

  // A battle that stalls runs all 80 turns while both sides keep buying, and the computer slows as its army grows:
  // Ember capital takes about 10 s, so these get more than the default 5 s.
  it.each(LEVELS.map(l => [l.name, l] as const))('only ever makes legal moves through a whole battle on %s', (_, level) => {
    const b = new Battle(level);
    for (let i = 0; i < 80 && b.winner() === null; i++) playTurn(b); // move() and attack() throw on illegal actions
    expect(b.round).toBeGreaterThan(1);
  }, 30_000);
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

describe('computer opponent and its factory', () => {
  // The computer plays Ember (team 1), with its factory at 15,5. Azure's is at 2,5.
  const withFactories = (units: Level['units']): Level => ({ ...lvl(units), factories: [[2, 5, 0], [15, 5, 1]] });
  const enemyTurn = (b: Battle, funds: number) => { b.endTurn(); b.funds[1] = funds; return b };
  const factory = (b: Battle) => b.factoryAt(15, 5)!;
  const azure: Level['units'] = [['tank', 2, 10, 0], ['rifle', 3, 10, 0], ['rocket', 4, 10, 0]];

  it('buys anti-air against aircraft', () => {
    const b = enemyTurn(new Battle(withFactories([['bomber', 2, 10, 0], ['bomber', 3, 10, 0], ['rifle', 17, 10, 1]])), 500);
    const t = chooseBuild(b, factory(b))!;
    expect(['car', 'fighter']).toContain(t);
    expect(canHit(t, 'bomber')).toBe(true);
  });

  it('saves up for the unit it wants rather than buying something cheap', () => {
    // nothing in the Azure army can hit a bomber well: that is what Ember wants
    const b = enemyTurn(new Battle(withFactories([...azure, ['tank', 17, 10, 1], ['rifle', 17, 11, 1], ['rifle', 17, 12, 1], ['rocket', 17, 13, 1]])), 100);
    expect(chooseBuild(b, factory(b))).toBeNull();
    b.funds[1] = 250;
    expect(chooseBuild(b, factory(b))).toBe('bomber');
  });

  it('buys what it can afford now when it has fewer units than the enemy', () => {
    const b = enemyTurn(new Battle(withFactories([...azure, ['tank', 17, 10, 1]])), 100);
    const t = chooseBuild(b, factory(b));
    expect(t).not.toBeNull();
    expect(UNITS[t!].cost).toBeLessThanOrEqual(100);
  });

  it('cannot build while something stands on its factory', () => {
    const b = enemyTurn(new Battle(withFactories([...azure, ['tank', 15, 5, 1]])), 1000);
    expect(chooseBuild(b, factory(b))).toBeNull();
  });

  it('spends its funds at the end of its turn', () => {
    const b = enemyTurn(new Battle(withFactories([...azure, ['tank', 17, 10, 1]])), 300);
    playTurn(b);
    expect(b.unitsOf(1).length).toBe(2);
    expect(b.funds[1]).toBeLessThan(300);
  });
});

describe('computer opponent and repairs', () => {
  /** Ember's turn, its tank far from the Azure tank (nothing to fire on), with `hp` health and `funds`. */
  const ember = (hp: number, funds: number) => {
    const b = new Battle(lvl([['tank', 2, 2, 0], ['tank', 17, 14, 1]]));
    b.endTurn();
    b.units[1].hp = hp; b.funds[1] = funds;
    return b;
  };

  it('repairs a badly hurt unit that has nothing worth firing on, if it can pay for a full repair', () => {
    const b = ember(40, 100), u = b.units[1];
    const a = nextAction(b)!;
    expect(a.unit).toBe(u);
    expect(a.repair).toBe(60);
    applyAction(b, a);
    expect(u.hp).toBe(UNITS.tank.health);
    expect(b.funds[1]).toBe(40);
    expect(u.done).toBe(true);
  });

  it('does not repair above half health, or without the funds for a full repair', () => {
    expect(nextAction(ember(60, 500))!.repair).toBeUndefined();
    expect(nextAction(ember(40, 50))!.repair).toBeUndefined();
  });

  it('fires rather than repairs when it has a good shot', () => {
    const b = new Battle(lvl([['rifle', 10, 10, 0], ['tank', 12, 10, 1]]));
    b.endTurn();
    b.units[0].hp = 20; // one hit finishes it
    b.units[1].hp = 40; b.funds[1] = 500;
    const a = nextAction(b)!;
    expect(a.target).toBe(b.units[0]);
    expect(a.repair).toBeUndefined();
  });
});

describe('computer opponent and rocket artillery', () => {
  it('fires from where it stands when a target is in range', () => {
    const b = new Battle(lvl([['tank', 10, 9, 0], ['artillery', 10, 5, 1]]));
    b.endTurn();
    const a = nextAction(b)!;
    expect(a).toMatchObject({ unit: b.units[1], x: 10, y: 5, target: b.units[0] });
    applyAction(b, a);
    expect(b.units[0].hp).toBe(UNITS.tank.health - 50);
  });

  it('keeps out of squares where an enemy could destroy it next turn', () => {
    // an Azure fighter can reach anything within 9 squares; the rifle squad is what the artillery wants to fire on
    const b = new Battle(lvl([['fighter', 2, 10, 0], ['rifle', 2, 12, 0], ['artillery', 13, 10, 1]]));
    b.endTurn();
    const art = b.units[2], a = nextAction(b)!;
    expect(a.unit).toBe(art);
    expect(danger(b, art).has(key(a.x, a.y))).toBe(false);
    expect(distance({ x: a.x, y: a.y }, b.units[0])).toBeGreaterThan(9);
  });
});

describe('computer opponent and boats', () => {
  // Sea in the top four rows. Ember (team 1, the computer) has a factory by the sea at 15,4 and one inland at 15,12.
  const sea = '~'.repeat(MAP_W);
  const coast = (units: Level['units']): Level => ({ ...lvl(units), map: [sea, sea, sea, sea, ...Array(MAP_H - 4).fill(open)], factories: [[2, 4, 0], [15, 4, 1], [15, 12, 1]] });

  it('builds boats only at a factory by the sea', () => {
    // against aircraft a flak boat is the best buy, but only the factory by the sea can launch one
    const b = new Battle(coast([['fighter', 2, 10, 0], ['fighter', 3, 10, 0], ['rifle', 17, 10, 1]]));
    b.endTurn(); b.funds[1] = 1000;
    expect(chooseBuild(b, b.factoryAt(15, 4)!)).toBe('flakboat');
    const inland = chooseBuild(b, b.factoryAt(15, 12)!)!;
    expect(UNITS[inland].mc).not.toBe('sea');
    expect(canHit(inland, 'fighter')).toBe(true);
  });

  it('does not buy what cannot reach the enemy: no tanks against boats out at sea', () => {
    const b = new Battle(coast([['gunboat', 8, 1, 0], ['gunboat', 10, 1, 0], ['rifle', 17, 10, 1]]));
    b.endTurn(); b.funds[1] = 1000;
    const t = chooseBuild(b, b.factoryAt(15, 12)!)!;
    expect(['bomber', 'fighter', 'artillery']).toContain(t); // aircraft, or rocket artillery firing from the shore
  });

  it('sails its boats at enemy boats and fires', () => {
    const b = new Battle(coast([['gunboat', 4, 1, 0], ['rifle', 2, 12, 0], ['gunboat', 9, 1, 1]]));
    b.endTurn();
    const a = nextAction(b)!;
    expect(a.unit.type).toBe('gunboat');
    expect(a.target?.type).toBe('gunboat');
  });

  it('a boat with nothing it can reach waits, and the turn still ends', () => {
    const lake = { ...lvl([['tank', 2, 12, 0], ['gunboat', 10, 1, 1]]), map: [sea, ...Array(MAP_H - 1).fill(open)] };
    const b = new Battle(lake);
    b.endTurn();
    playTurn(b);
    expect(b.turn).toBe(0);
    expect(b.unitsOf(1)[0]).toMatchObject({ x: 10, y: 1 });
  });
});

describe('computer opponent and oil rigs', () => {
  // Ember (team 1) is the computer. Azure is far off in the bottom left corner.
  const field = (units: Level['units'], rigs: Level['rigs']): Level => ({ ...lvl(units), rigs });

  it('sends a unit onto a free oil rig when there is nothing to fire on, the one it values least', () => {
    const b = new Battle(field([['rifle', 0, 16, 0], ['tank', 14, 5, 1], ['rifle', 16, 5, 1]], [[15, 3, null]]));
    b.endTurn();
    const a = nextAction(b)!;
    expect([a.unit.type, a.x, a.y]).toEqual(['rifle', 15, 3]);
  });

  it('keeps a unit on a rig until it is captured', () => {
    const b = new Battle(field([['rifle', 0, 16, 0], ['rifle', 15, 3, 1]], [[15, 3, 0]]));
    b.endTurn();
    playTurn(b); playTurn(b); playTurn(b);
    expect(b.rigAt(15, 3)!.team).toBe(1);
  });

  it('marches infantry and boats toward rigs it does not own', () => {
    const sea = '~'.repeat(MAP_W);
    const b = new Battle({ ...field([['rifle', 0, 16, 0], ['rifle', 15, 12, 1], ['gunboat', 18, 0, 1]], [[3, 12, null], [2, 1, 0]]), map: [sea, sea, sea, ...Array(MAP_H - 3).fill(open)] });
    b.endTurn();
    playTurn(b);
    const [rifle, boat] = b.unitsOf(1);
    expect(rifle.x).toBeLessThan(15);
    expect(boat.x).toBeLessThan(18);
  });

  it('goes after an enemy capturing one of its rigs', () => {
    // a tank hitting a rifle squad trades badly (30 dealt, 20 back), so it leaves one in the open alone,
    // but not one that has ended a turn on Ember's rig
    const open = new Battle(field([['rifle', 10, 6, 0], ['rifle', 0, 16, 0], ['tank', 13, 5, 1]], [[10, 5, 1]]));
    open.endTurn();
    expect(nextAction(open)?.target).toBeUndefined();
    const b = new Battle(field([['rifle', 10, 5, 0], ['rifle', 0, 16, 0], ['tank', 13, 5, 1]], [[10, 5, 1]]));
    b.endTurn();
    expect(b.rigProgress(b.rigAt(10, 5)!)).toBe(1);
    expect(nextAction(b)?.target).toMatchObject({ x: 10, y: 5 });
  });
});

describe('computer opponent defending a campaign mission', () => {
  // The computer plays Ember (team 1) and defends: each unit it starts with guards its starting square. Its
  // headquarters is at 18,8 and its factory at 18,9; Azure has neither.
  const mission = (units: Level['units']): Level => ({ ...lvl(units, [[18, 8, 1]]), factories: [[1, 1, 0], [18, 9, 1]], campaign: true });
  const enemyTurn = (b: Battle) => { b.endTurn(); return b };

  it('posts every unit it starts with on its starting square, and no Azure unit', () => {
    const b = new Battle(mission([['tank', 2, 8, 0], ['tank', 12, 8, 1], ['rifle', 13, 9, 1]]));
    expect(b.defender).toBe(1);
    expect([...b.posts.values()]).toEqual([{ x: 12, y: 8 }, { x: 13, y: 9 }]);
    expect(new Battle(lvl([['tank', 2, 8, 0], ['tank', 12, 8, 1]])).posts.size).toBe(0); // a skirmish has no posts
  });

  it('holds its post while no enemy is near', () => {
    const b = enemyTurn(new Battle(mission([['tank', 2, 8, 0], ['tank', 12, 8, 1]])));
    expect(nextAction(b)).toBeNull();
    expect(b.units[1]).toMatchObject({ x: 12, y: 8, done: true });
  });

  it('fires on an enemy that comes within reach of its zone', () => {
    const b = enemyTurn(new Battle(mission([['tank', 9, 8, 0], ['tank', 12, 8, 1]])));
    const a = nextAction(b)!;
    expect(a.target?.type).toBe('tank');
    expect(distance(a, { x: 12, y: 8 })).toBeLessThanOrEqual(ZONE);
  });

  it('does not chase an enemy out of its zone, and goes back to its post', () => {
    const b = new Battle(mission([['tank', 6, 8, 0], ['tank', 12, 8, 1]]));
    b.units[1].x = 9; // it has come forward; the Azure tank can only be hit from 7,8, five squares from its post
    enemyTurn(b);
    const a = nextAction(b)!;
    expect(a.target).toBeUndefined();
    expect(a.x).toBeGreaterThan(9);
  });

  it('leaves its post to save its headquarters', () => {
    const b = new Battle(mission([['rifle', 18, 8, 0], ['tank', 12, 8, 1]]));
    enemyTurn(b); // the rifle squad has ended a turn on Ember's headquarters
    const a = nextAction(b)!;
    expect(a.x).toBeGreaterThan(12);
  });

  it('sends what it builds after the enemy, as in a skirmish', () => {
    const b = enemyTurn(new Battle(mission([['tank', 2, 8, 0], ['tank', 12, 8, 1]])));
    b.funds[1] = UNITS.tank.cost;
    const built = b.build(b.factoryAt(18, 9)!, 'tank');
    b.endTurn(); b.endTurn(); // round 2: it can move now
    playTurn(b);
    expect(b.units.find(u => u.id === built.id)!.x).toBeLessThan(18);
    expect(b.units[1]).toMatchObject({ x: 12, y: 8 });
  });

  it('keeps its posts in a saved battle', () => {
    const b = new Battle(mission([['tank', 2, 8, 0], ['tank', 12, 8, 1]]));
    b.units[1].x = 10;
    const again = new Battle(mission([['tank', 2, 8, 0], ['tank', 12, 8, 1]]));
    again.restore(b.snapshot());
    expect(again.posts.get(again.units[1].id)).toEqual({ x: 12, y: 8 });
  });
});
