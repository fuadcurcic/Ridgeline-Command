import type { Team, UnitType } from './rules';

export type Palette = 'grass' | 'pine' | 'sand' | 'snow';
export interface Level {
  name: string;
  palette: Palette;
  brief: string;
  /** 17 rows of 20 tiles, drawn as a picture of the map: . field, = road, b bridge, f forest, M mountain, ~ water */
  map: string[];
  units: [UnitType, number, number, Team][];
  /** Headquarters, [x, y, team]. Units can stand on them; see CAPTURE_TURNS in rules.ts. */
  buildings: [number, number, Team][];
  /**
   * Factories, [x, y, team], where a side spends its funds on new units: one or two a side, at least one of them next
   * to its headquarters. One with water on a side (up, down, left or right) also builds boats, which go on that water.
   */
  factories?: [number, number, Team][];
  /** The only units its factories build, if not every kind: on a map of open sea, boats and aircraft. */
  buildable?: UnitType[];
  /**
   * Oil rigs, [x, y, owner], owner null for a rig nobody owns yet. Each earns its owner OIL_INCOME a round; see
   * RIG_CAPTURE_TURNS in rules.ts. On open field (a pumpjack) or at sea (a platform, which only boats can capture).
   */
  rigs?: [number, number, Team | null][];
  /**
   * A campaign mission rather than a skirmish battle: played against the computer only, which defends. Each unit the
   * computer (team 1) starts with guards the ground round its starting square (see ZONE in engine/ai.ts); what it builds
   * hunts as usual. The player (team 0) attacks and has no headquarters: it wins by capturing the computer's or
   * destroying its army, and loses if its own army is destroyed.
   */
  campaign?: boolean;
}

export const MAP_W = 20;
export const MAP_H = 17;

/** The two sets of levels: skirmish battles, against the computer or a friend, and campaign missions, against the computer only. */
export type LevelSet = 'skirmish' | 'campaign';
export const setOf = (l: Level): LevelSet => l.campaign ? 'campaign' : 'skirmish';
/** Indexes into LEVELS of the levels in set `s`, in order. */
export const levelsIn = (s: LevelSet) => LEVELS.flatMap((l, i) => setOf(l) === s ? [i] : []);

export const LEVELS: Level[] = [
  {
    name: 'River crossing', palette: 'grass',
    brief: 'Push across the river. Rocket teams make short work of scout cars.',
    map: [
      'MMf.......~~....ffMM',
      'M...f.....~~.......M',
      '..f...ff..~~..f..f..',
      '....f.....~~........',
      '.=========bb=======.',
      '..f....f..~~...f....',
      'ff........~~....ffMM',
      'f..M......~~......fM',
      '..MM.f....~~....f...',
      '...f......~~........',
      '..........~~.....f..',
      '==========bb========',
      '..f=......~~....=.f.',
      '...=.f....~~....=...',
      '...=======bb======..',
      'M.f.......~~....f.ff',
      'MM..f.....~~.....fff',
    ],
    units: [['tank', 0, 11, 0], ['rifle', 1, 9, 0], ['rifle', 2, 13, 0], ['rocket', 1, 12, 0], ['car', 0, 14, 0],
      ['tank', 1, 11, 0], ['rifle', 2, 7, 0], ['rocket', 3, 13, 0], ['artillery', 4, 9, 0],
      ['rifle', 17, 9, 1], ['rifle', 18, 13, 1], ['car', 19, 11, 1], ['car', 16, 10, 1], ['rocket', 18, 8, 1],
      ['tank', 18, 11, 1], ['rifle', 17, 7, 1], ['rocket', 17, 13, 1], ['artillery', 19, 10, 1],
      // more vehicles: a battle tank, a scout car and rocket artillery a side
      ['tank', 2, 11, 0], ['car', 3, 14, 0], ['artillery', 1, 10, 0],
      ['tank', 18, 10, 1], ['car', 15, 13, 1], ['artillery', 18, 7, 1]],
    buildings: [[1, 4, 0], [18, 4, 1]],
    factories: [[1, 5, 0], [18, 5, 1]],
    rigs: [[3, 2, 0], [16, 2, 1], [7, 8, null], [12, 8, null]],
  },
  {
    name: 'Pine valley', palette: 'pine',
    brief: 'An enemy bomber covers the pass. Keep your fighter close to your tank.',
    map: [
      'MMMMff....fffff..MMM',
      'Mff.......ff.......M',
      'f...ff..~~~....f...f',
      '..f....~~~~.....f...',
      '.======.......=====.',
      '..f..f...ff.....f...',
      'MMfffff...ffMMMMMfff',
      'Mfff......fffMMMM.f.',
      'f.....ff.....MM....f',
      '..ff..MM..f.........',
      '......======........',
      '......=.MM.=........',
      '=======.~~.=========',
      '..ff....~~~..ff..M..',
      '.fff...f.~...ffff.MM',
      'ffMM......f..fffff.M',
      'fMMMMM..ff...ffffMMM',
    ],
    units: [['tank', 0, 12, 0], ['rifle', 1, 9, 0], ['rifle', 1, 13, 0], ['rocket', 2, 11, 0], ['car', 2, 12, 0], ['fighter', 0, 10, 0],
      ['tank', 1, 12, 0], ['rifle', 1, 3, 0], ['rocket', 3, 10, 0], ['artillery', 4, 11, 0],
      ['rifle', 17, 9, 1], ['rocket', 18, 11, 1], ['tank', 19, 12, 1], ['bomber', 18, 8, 1], ['rifle', 15, 13, 1], ['car', 18, 10, 1],
      ['tank', 18, 12, 1], ['rifle', 18, 3, 1], ['rocket', 19, 10, 1], ['artillery', 19, 11, 1],
      // more vehicles: a battle tank, a scout car and rocket artillery a side
      ['tank', 3, 12, 0], ['car', 4, 12, 0], ['artillery', 2, 10, 0],
      ['tank', 17, 10, 1], ['car', 16, 10, 1], ['artillery', 18, 9, 1]],
    buildings: [[1, 4, 0], [18, 4, 1]],
    factories: [[1, 5, 0], [18, 5, 1]],
    rigs: [[4, 3, 0], [15, 3, 1], [7, 16, null], [12, 16, null]],
  },
  {
    name: 'Red canyon', palette: 'sand',
    brief: 'The canyon road splits the mesas. Hold the crossroads and use your air power.',
    map: [
      'MMMM.....==.....MMMM',
      'MM.......==.......MM',
      'M..f.....==.....f..M',
      '...MM....==....MM...',
      '.==================.',
      '..M......==......M..',
      'MMM......==......MMM',
      'MM.......==.......MM',
      'M..f.....==.....f..M',
      '...MM....==....MM...',
      '..MMM....==....MMM..',
      '====================',
      '..MMM....==....MMM..',
      '...MM....==....MM...',
      'M...~....==....~...M',
      'MM..~~~..==..~~~..MM',
      'MMM......==......MMM',
    ],
    units: [['tank', 0, 11, 0], ['rifle', 1, 12, 0], ['rifle', 2, 13, 0], ['rocket', 1, 10, 0], ['car', 2, 9, 0], ['bomber', 0, 9, 0], ['fighter', 1, 13, 0],
      ['tank', 1, 11, 0], ['rifle', 2, 3, 0], ['car', 0, 12, 0], ['artillery', 5, 9, 0],
      ['tank', 19, 11, 1], ['tank', 18, 11, 1], ['rocket', 18, 10, 1], ['rifle', 18, 12, 1], ['fighter', 19, 9, 1], ['car', 17, 9, 1], ['rifle', 17, 13, 1],
      ['rifle', 17, 3, 1], ['bomber', 19, 13, 1], ['rocket', 19, 12, 1], ['artillery', 19, 10, 1],
      // more vehicles: a battle tank, a scout car and rocket artillery a side
      ['tank', 2, 11, 0], ['car', 1, 9, 0], ['artillery', 1, 14, 0],
      ['tank', 14, 10, 1], ['car', 16, 6, 1], ['artillery', 17, 14, 1]],
    buildings: [[1, 4, 0], [18, 4, 1]],
    factories: [[1, 5, 0], [18, 5, 1]],
    rigs: [[2, 7, 0], [17, 7, 1], [7, 10, null], [12, 10, null]],
  },
  {
    name: 'Frozen line', palette: 'snow',
    brief: 'Three bridges cross the frozen river. The enemy holds the north bank in force.',
    map: [
      'ff..MM...==...MM..ff',
      'f.....f..==..f.....f',
      '..ff.....==.....ff..',
      '.....MM.====.MM.....',
      '.f.......==.......f.',
      '...ff....==....ff...',
      'fff.MMMM.==.MMMM.fff',
      'ff....MM.==...MM..ff',
      '..================..',
      '..=...ff.=..ff...=..',
      '.f=......=MM.....=f.',
      '~~b~~~~~~b~~~~~~~b~~',
      '.f=......=MM.....=..',
      '..=...ff.=..ff...=..',
      '..================..',
      'ff....MM.==...MM..ff',
      'fff.MMMM.==.MMMM.fff',
    ],
    units: [['tank', 9, 16, 0], ['tank', 10, 16, 0], ['rifle', 3, 15, 0], ['rifle', 16, 15, 0], ['rocket', 11, 15, 0], ['car', 2, 14, 0], ['fighter', 3, 16, 0], ['bomber', 16, 16, 0],
      ['rifle', 8, 14, 0], ['car', 17, 14, 0], ['tank', 5, 15, 0], ['artillery', 14, 13, 0],
      ['tank', 9, 6, 1], ['tank', 10, 6, 1], ['rifle', 3, 7, 1], ['rifle', 16, 7, 1], ['rocket', 11, 7, 1], ['car', 17, 8, 1], ['fighter', 3, 6, 1], ['bomber', 16, 6, 1], ['rifle', 8, 7, 1],
      ['car', 8, 6, 1], ['car', 2, 8, 1], ['tank', 12, 8, 1], ['artillery', 8, 5, 1],
      // more vehicles: a battle tank, a scout car and rocket artillery a side
      ['tank', 7, 14, 0], ['car', 13, 14, 0], ['artillery', 11, 16, 0],
      ['tank', 7, 8, 1], ['car', 13, 8, 1], ['artillery', 11, 6, 1]],
    buildings: [[8, 16, 0], [10, 3, 1]],
    factories: [[8, 15, 0], [11, 4, 1]],
    rigs: [[12, 15, 0], [7, 4, 1], [5, 12, null], [14, 10, null]],
  },
  {
    name: 'Coral coast', palette: 'grass',
    brief: 'Open sea between two shores, and Ember has two bombers. Your factory by the water builds boats too: keep a flak boat close to whatever the bombers go for.',
    // both halves are mirror images, Ember's units standing at 19 - x, except for Ember's second bomber
    map: [
      'fM.~~~~~~~~~~~~~~.Mf',
      'f..~~~~~~~~~~~~~~..f',
      '..~~~~~~~~~~~~~~~~..',
      '.~~~~f~~~~~~~~f~~~~.',
      '~~~~~~~~f..f~~~~~~~~',
      '~~~~~~~~.MM.~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '..~~~~~~~~~~~~~~~~..',
      'f..~~~~~~~~~~~~~~..f',
      '.....~~~~~~~~~~.....',
      'f=....~~~~~~~~....=f',
      '.=..f...~~~~...f..=.',
      'M=.....f~~~~f.....=M',
      '.==================.',
      '..f..M........M..f..',
      'f..ff..MM..MM..ff..f',
      'MMf....ffffff....fMM',
    ],
    units: [['tank', 1, 11, 0], ['tank', 2, 12, 0], ['rifle', 0, 9, 0], ['rifle', 3, 10, 0], ['rifle', 2, 11, 0], ['rocket', 3, 11, 0],
      ['car', 3, 12, 0], ['artillery', 0, 11, 0], ['bomber', 2, 10, 0], ['gunboat', 4, 8, 0], ['missileboat', 3, 7, 0], ['flakboat', 5, 9, 0],
      ['tank', 18, 11, 1], ['tank', 17, 12, 1], ['rifle', 19, 9, 1], ['rifle', 16, 10, 1], ['rifle', 17, 11, 1], ['rocket', 16, 11, 1],
      ['car', 16, 12, 1], ['artillery', 19, 11, 1], ['bomber', 17, 10, 1], ['gunboat', 15, 8, 1], ['missileboat', 16, 7, 1], ['flakboat', 14, 9, 1],
      ['bomber', 18, 14, 1],
      // more vehicles: a battle tank, a scout car and rocket artillery a side
      ['tank', 2, 13, 0], ['car', 3, 13, 0], ['artillery', 0, 13, 0],
      ['tank', 17, 13, 1], ['car', 16, 13, 1], ['artillery', 19, 13, 1]],
    buildings: [[1, 9, 0], [18, 9, 1]],
    factories: [[2, 8, 0], [17, 8, 1]],
    // each side owns a rig at sea; two more at sea and two ashore belong to nobody
    rigs: [[2, 4, 0], [17, 4, 1], [7, 6, null], [12, 6, null], [5, 10, null], [14, 10, null]],
  },
  {
    name: 'Twin harbours', palette: 'grass',
    brief: 'Each side has two factories: one by its headquarters, one in its harbour on the northern sea. Hold the road, and fight for the oil off the point.',
    map: [
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '..~~~~~~~..~~~~~~~..',
      'f..~~~~~....~~~~~..f',
      '...~~~~..ff..~~~~...',
      'f.=~~~~......~~~~=.f',
      '..=..~~.f..f.~~..=..',
      '..=....f....f....=..',
      'M.=..f........f..=.M',
      '..=..............=..',
      '..================..',
      '..f..............f..',
      'M...f..M....M..f...M',
      '...MM....ff....MM...',
      '.f....f......f....f.',
      'MM..f...MMMM...f..MM',
      'MMf....fMMMMf....fMM',
    ],
    // Ember has a bomber more than Azure, since Azure moves first
    units: [['tank', 3, 9, 0], ['tank', 4, 11, 0], ['rifle', 0, 9, 0], ['rifle', 4, 7, 0], ['rifle', 1, 12, 0], ['rocket', 3, 11, 0],
      ['car', 5, 9, 0], ['artillery', 0, 11, 0], ['fighter', 0, 13, 0], ['gunboat', 4, 5, 0], ['missileboat', 5, 4, 0], ['flakboat', 3, 2, 0],
      ['tank', 16, 9, 1], ['tank', 15, 11, 1], ['rifle', 19, 9, 1], ['rifle', 15, 7, 1], ['rifle', 18, 12, 1], ['rocket', 16, 11, 1],
      ['car', 14, 9, 1], ['artillery', 19, 10, 1], ['fighter', 19, 13, 1], ['gunboat', 15, 5, 1], ['missileboat', 14, 4, 1], ['flakboat', 16, 2, 1], ['bomber', 19, 14, 1],
      // more vehicles: a battle tank, a scout car and rocket artillery a side
      ['tank', 3, 10, 0], ['car', 4, 10, 0], ['artillery', 1, 8, 0],
      ['tank', 15, 10, 1], ['car', 16, 10, 1], ['artillery', 19, 11, 1]],
    buildings: [[1, 10, 0], [18, 10, 1]],
    factories: [[1, 11, 0], [2, 4, 0], [18, 11, 1], [17, 4, 1]],
    rigs: [[2, 13, 0], [17, 13, 1], [11, 12, null], [8, 12, null], [9, 0, null], [10, 0, null]],
  },
  {
    name: 'Granite peaks', palette: 'pine',
    brief: 'Mountains everywhere: tanks and scout cars keep to the two valley roads and the pass between them. Only infantry climbs to the oil in the high pockets.',
    map: [
      'MMf..=MMMMMMMM.=f.MM',
      'MM...=.MMMMMM..=...M',
      'M..f.=.MMMMMM..=..MM',
      'MM...=MMMMMMMM.=...M',
      'M.f..=MM.MM.MM.=.f.M',
      'MM...=MMMMMMMMM=...M',
      'M..f.=MMM..MMM.=f.MM',
      'MM...=MM.f..MM.=...M',
      'M....===========...M',
      'MM...=MM.f..MM.=...M',
      'M..f.=MMM..MMM.=f.MM',
      'MM...=MMMMMMMMM=...M',
      'M.f..=MM.MM.MM.=.f.M',
      'MM...=MMMMMMMM.=...M',
      'M..f.=.MMMMMM..=..MM',
      'MM...=.MMMMMM..=...M',
      'MMf..=MMMMMMMM.=f.MM',
    ],
    // Ember has a tank more than Azure, since Azure moves first
    units: [['tank', 5, 14, 0], ['tank', 15, 12, 0], ['rifle', 2, 14, 0], ['rifle', 4, 13, 0], ['rifle', 16, 10, 0], ['rifle', 17, 13, 0],
      ['rocket', 3, 11, 0], ['rocket', 14, 10, 0], ['car', 14, 13, 0], ['artillery', 4, 16, 0], ['fighter', 17, 15, 0], ['bomber', 13, 15, 0],
      ['tank', 5, 2, 1], ['tank', 15, 4, 1], ['rifle', 2, 2, 1], ['rifle', 4, 3, 1], ['rifle', 16, 6, 1], ['rifle', 17, 3, 1],
      ['rocket', 3, 5, 1], ['rocket', 14, 6, 1], ['car', 14, 3, 1], ['artillery', 4, 2, 1], ['fighter', 17, 1, 1], ['bomber', 13, 1, 1], ['tank', 15, 1, 1],
      // more vehicles: a battle tank, a scout car and rocket artillery a side
      ['tank', 5, 12, 0], ['car', 15, 11, 0], ['artillery', 4, 10, 0],
      ['tank', 5, 5, 1], ['car', 14, 7, 1], ['artillery', 2, 6, 1]],
    buildings: [[3, 15, 0], [3, 1, 1]],
    factories: [[4, 15, 0], [16, 14, 0], [4, 1, 1], [16, 2, 1]],
    rigs: [[3, 13, 0], [3, 3, 1], [8, 4, null], [8, 12, null], [10, 10, null], [10, 6, null]],
  },
  {
    name: 'Open ocean', palette: 'grass',
    brief: 'Nothing but sea, a few rocks and two island bases. Both factories build boats and aircraft only. Sink or shoot down everything Ember has.',
    buildable: ['fighter', 'bomber', 'gunboat', 'missileboat', 'flakboat'],
    map: [
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~f~~~~~~~~~~~~f~~~',
      '~~~~~~~~f~~f~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~M~~~~~~~~M~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~...~~~f~~~~f~~~...~',
      '~...~~~~~~~~~~~~...~',
      '~...~~~~~~~~~~~~...~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~f~~~~~~f~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~M~~~~~ff~~~~~M~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
    ],
    // Azure has a gunboat more than Ember: at sea, moving first is no help, as the first to close in is the first fired on
    units: [['gunboat', 5, 7, 0], ['gunboat', 5, 9, 0], ['missileboat', 4, 8, 0], ['missileboat', 4, 11, 0], ['flakboat', 6, 8, 0], ['flakboat', 4, 5, 0],
      ['fighter', 1, 7, 0], ['bomber', 2, 9, 0], ['gunboat', 14, 7, 1], ['gunboat', 14, 9, 1], ['missileboat', 15, 8, 1], ['missileboat', 15, 11, 1],
      ['flakboat', 13, 8, 1], ['flakboat', 15, 5, 1], ['fighter', 18, 7, 1], ['bomber', 17, 9, 1], ['gunboat', 5, 8, 0],
      // more vehicles: one of each boat a side
      ['gunboat', 6, 10, 0], ['missileboat', 4, 10, 0], ['flakboat', 6, 6, 0],
      ['gunboat', 14, 12, 1], ['missileboat', 16, 11, 1], ['flakboat', 13, 4, 1]],
    buildings: [[2, 8, 0], [17, 8, 1]],
    factories: [[3, 7, 0], [3, 9, 0], [16, 7, 1], [16, 9, 1]],
    rigs: [[1, 5, 0], [18, 5, 1], [8, 4, null], [11, 4, null], [11, 12, null], [8, 12, null]],
  },
  {
    name: 'Dune sea', palette: 'sand',
    brief: 'Open desert between the mesas, and two roads across it. Your second factory sits at the end of the southern road: keep it free, and keep Ember off it.',
    map: [
      'MMM....M....M....MMM',
      'M.......MMMM.......M',
      '...==============...',
      '...=..MM....MM..=...',
      '...=...M....M...=...',
      'M..=............=..M',
      'MM.=..f..~~..f..=.MM',
      '...=....f~~f....=...',
      '...=.MM..~~..MM.=...',
      '...=............=...',
      'M..=..M......M..=..M',
      '...=..MM....MM..=...',
      '...==============...',
      'M..................M',
      '..f..MM......MM..f..',
      'M......M....M......M',
      'MMM....MMMMMM....MMM',
    ],
    units: [['tank', 2, 5, 0], ['tank', 4, 9, 0], ['rifle', 0, 4, 0], ['rifle', 2, 8, 0], ['rifle', 4, 6, 0], ['rocket', 1, 10, 0],
      ['rocket', 4, 13, 0], ['car', 2, 11, 0], ['car', 4, 3, 0], ['artillery', 0, 7, 0], ['fighter', 1, 13, 0], ['bomber', 0, 1, 0],
      ['tank', 17, 5, 1], ['tank', 15, 9, 1], ['rifle', 19, 4, 1], ['rifle', 17, 8, 1], ['rifle', 15, 6, 1], ['rocket', 18, 10, 1],
      ['rocket', 15, 13, 1], ['car', 17, 11, 1], ['car', 15, 3, 1], ['artillery', 19, 7, 1], ['fighter', 18, 13, 1], ['bomber', 19, 1, 1],
      // more vehicles: a battle tank, a scout car and rocket artillery a side
      ['tank', 3, 9, 0], ['car', 4, 12, 0], ['artillery', 1, 8, 0],
      ['tank', 18, 11, 1], ['car', 16, 15, 1], ['artillery', 18, 9, 1]],
    buildings: [[1, 3, 0], [18, 3, 1]],
    factories: [[2, 4, 0], [2, 12, 0], [17, 4, 1], [17, 12, 1]],
    rigs: [[2, 6, 0], [17, 6, 1], [12, 5, null], [7, 5, null], [13, 15, null], [6, 15, null]],
  },
  {
    name: 'Glacier bay', palette: 'snow',
    brief: 'A frozen coast round a deep bay. Build boats in your harbour to hold the water, and push along the northern road.',
    map: [
      'ff...MMf....fMM...ff',
      'f.....f......f.....f',
      '..================..',
      '..=...MM....MM...=..',
      'f.=......ff......=.f',
      '..=..f........f..=..',
      'M.=....MM..MM....=.M',
      '..=..............=..',
      'f.=..f........f..=.f',
      '..=..~~~~~~~~~~..=..',
      'M.=.~~~~~~~~~~~~.=.M',
      '..==~~~~f~~f~~~~==..',
      '.f..~~~~~~~~~~~~..f.',
      '...~~~~~~~~~~~~~~...',
      'M..~~~~~~~~~~~~~~..M',
      'MM.~~~~~~~~~~~~~~.MM',
      'MMM~~~~~~~~~~~~~~MMM',
    ],
    units: [['tank', 3, 4, 0], ['tank', 1, 6, 0], ['rifle', 0, 3, 0], ['rifle', 3, 7, 0], ['rifle', 4, 9, 0], ['rocket', 1, 8, 0],
      ['car', 3, 5, 0], ['artillery', 0, 7, 0], ['fighter', 1, 0, 0], ['bomber', 0, 1, 0], ['gunboat', 5, 10, 0], ['missileboat', 4, 12, 0],
      ['flakboat', 5, 12, 0], ['tank', 16, 4, 1], ['tank', 18, 6, 1], ['rifle', 19, 3, 1], ['rifle', 16, 7, 1], ['rifle', 15, 9, 1],
      ['rocket', 18, 8, 1], ['car', 16, 5, 1], ['artillery', 19, 7, 1], ['fighter', 18, 0, 1], ['bomber', 19, 1, 1], ['gunboat', 14, 10, 1],
      ['missileboat', 15, 12, 1], ['flakboat', 14, 12, 1],
      // more vehicles: a battle tank, a scout car and rocket artillery a side
      ['tank', 2, 7, 0], ['car', 2, 4, 0], ['artillery', 1, 4, 0],
      ['tank', 18, 4, 1], ['car', 13, 2, 1], ['artillery', 16, 2, 1]],
    buildings: [[1, 2, 0], [18, 2, 1]],
    factories: [[2, 1, 0], [3, 11, 0], [17, 1, 1], [16, 11, 1]],
    rigs: [[0, 5, 0], [19, 5, 1], [12, 5, null], [7, 5, null], [9, 14, null], [10, 14, null]],
  },
  // ---------- campaign: the computer (Ember) defends, you attack ----------
  {
    name: 'River line', palette: 'pine', campaign: true,
    brief: 'Ember holds everything south and east of the river, and its guns cover all four bridges. Break through and take its headquarters in the far corner.',
    map: [
      'M.f...f..MM....ff.MM',
      '..........f......f..',
      '.==================.',
      '.=..f..=..f~~b~~b~~~',
      '.=..M..=...~.=..=...',
      '.=.....=...~.=M.=.f.',
      '.=....~b~~~~.=..=...',
      '.=....~=.....=..=...',
      '.=..f.~=..M..=..=.M.',
      '~b~~~~~=....M=..=...',
      '.=..f..=..ff.=..=...',
      '.=.M...=.M...=.M=.f.',
      '.================...',
      'M.f..M..f..MM...=..M',
      'MM...f..M.....f.=..M',
      'MMM..M...ff...M....M',
      'MMMMf...MMM..ff..MMM',
    ],
    units: [
      // Azure, the attackers, in the north-west corner
      ['tank', 2, 3, 0], ['tank', 3, 2, 0], ['tank', 5, 2, 0], ['rifle', 0, 4, 0], ['rifle', 2, 5, 0], ['rifle', 3, 6, 0],
      ['rocket', 1, 3, 0], ['rocket', 4, 5, 0], ['car', 6, 3, 0], ['artillery', 0, 2, 0], ['artillery', 2, 1, 0], ['fighter', 1, 0, 0], ['bomber', 5, 0, 0],
      // Ember, the defenders: a group at each bridge, a reserve, and the headquarters guard
      ['tank', 1, 11, 1], ['rifle', 2, 10, 1], ['artillery', 3, 13, 1],
      ['rocket', 7, 8, 1], ['tank', 8, 9, 1], ['artillery', 8, 10, 1],
      ['tank', 13, 6, 1], ['rifle', 12, 5, 1], ['car', 14, 7, 1],
      ['rocket', 16, 5, 1], ['rifle', 17, 4, 1], ['artillery', 15, 8, 1],
      ['tank', 10, 12, 1], ['rifle', 5, 12, 1],
      ['tank', 17, 13, 1], ['rifle', 18, 14, 1], ['car', 15, 13, 1], ['rocket', 14, 12, 1], ['bomber', 18, 15, 1], ['fighter', 12, 14, 1],
      // more vehicles: a battle tank, a scout car and rocket artillery a side
      ['tank', 4, 2, 0], ['car', 7, 2, 0], ['artillery', 1, 1, 0],
      ['tank', 13, 9, 1], ['car', 16, 12, 1], ['artillery', 17, 10, 1]],
    buildings: [[17, 14, 1]],
    factories: [[3, 1, 0], [16, 14, 1]],
    rigs: [[4, 7, 0], [18, 13, 1], [14, 0, null], [9, 8, null], [18, 6, null]],
  },
  {
    name: 'Delta landing', palette: 'grass', campaign: true,
    brief: 'Four islands round a bay, joined by bridges. You land on the south-east island; Ember holds the other three, with its headquarters in the north-west. Your factory by the bay builds boats too.',
    map: [
      'MMf...f.M~~.f...f.MM',
      'M...f....~~.....f..M',
      '..=======bb======...',
      '.f=...f..~~...f.=.f.',
      '..=....~~~~~~...=...',
      'M.=..f~~~~~~~~..=.fM',
      '..=..~~~~~~~~~~.=...',
      '..=.~~~~~ff~~~~~=...',
      '~~b~~~~~~ff~~~~~b~~~',
      '..=.~~~~~ff~~~~~=...',
      '..=..~~~~~~~~~~.=...',
      'M.=..f~~~~~~~~..=.fM',
      '..=....~~~~~~...=...',
      '.f=...f..~~...f.=.f.',
      '..=======bb======...',
      'M...f....~~.....f..M',
      'MMf...f.M~~.f...f.MM',
    ],
    units: [
      // Azure, the attackers, on the south-east island and the water next to it
      ['tank', 16, 12, 0], ['tank', 17, 13, 0], ['rifle', 15, 11, 0], ['rifle', 17, 10, 0], ['rifle', 12, 14, 0], ['rocket', 15, 13, 0],
      ['rocket', 13, 15, 0], ['car', 18, 12, 0], ['artillery', 14, 12, 0], ['bomber', 18, 15, 0], ['fighter', 17, 16, 0],
      ['gunboat', 12, 11, 0], ['missileboat', 11, 12, 0], ['flakboat', 13, 10, 0],
      // Ember, the defenders: the north-west island with its headquarters
      ['tank', 2, 1, 1], ['rifle', 0, 2, 1], ['tank', 8, 1, 1], ['rocket', 7, 3, 1], ['artillery', 5, 1, 1],
      ['rifle', 2, 6, 1], ['artillery', 4, 5, 1], ['car', 3, 4, 1], ['fighter', 6, 2, 1], ['bomber', 4, 0, 1],
      // the north-east island
      ['tank', 13, 3, 1], ['rifle', 16, 4, 1], ['rocket', 16, 6, 1], ['artillery', 18, 4, 1], ['car', 14, 4, 1],
      // the south-west island
      ['tank', 3, 13, 1], ['rifle', 8, 14, 1], ['rocket', 2, 10, 1], ['artillery', 5, 15, 1], ['car', 4, 12, 1],
      // the bay
      ['gunboat', 7, 6, 1], ['missileboat', 6, 5, 1], ['flakboat', 8, 4, 1],
      // more vehicles: a battle tank, a scout car and rocket artillery a side
      ['tank', 16, 13, 0], ['car', 16, 11, 0], ['artillery', 17, 12, 0],
      ['tank', 2, 4, 1], ['car', 16, 3, 1], ['artillery', 1, 12, 1]],
    buildings: [[1, 1, 1]],
    factories: [[13, 12, 0], [1, 2, 1], [6, 4, 1]],
    rigs: [[19, 12, 0], [0, 4, 1], [18, 6, null], [0, 10, null]],
  },
  {
    name: 'Mesa fort', palette: 'sand', campaign: true,
    brief: 'Ember\'s fort sits on a mesa walled by cliffs, with a gate on the north road and one on the west road, and guns behind both. Shell the gates from outside with your rocket artillery, then break in.',
    map: [
      'MM....f.....MMM....M',
      'M.......M.........MM',
      '..============....M.',
      '..=....f.....=..f...',
      '..=..MM......=......',
      '..=..M...~~..=...MM.',
      '..=......~~..=......',
      'f.=...f......=..f...',
      '..=.......MMM=MMMMMM',
      '..=..MM...M..=.....M',
      '..=...M...M..=.....M',
      '..=.......M..=.....M',
      '..===============..M',
      'M.f.......M.......MM',
      'MM....f...M.......MM',
      'MMM.......M.......MM',
      'MMMM...f..MMMMMMMMMM',
    ],
    units: [
      // Azure, the attackers, in the north-west corner
      ['tank', 3, 2, 0], ['tank', 4, 2, 0], ['tank', 5, 2, 0], ['car', 6, 2, 0], ['car', 2, 4, 0],
      ['artillery', 1, 1, 0], ['artillery', 0, 3, 0], ['artillery', 1, 5, 0], ['rifle', 0, 2, 0], ['rifle', 1, 3, 0], ['rifle', 3, 4, 0],
      ['rocket', 2, 5, 0], ['rocket', 4, 3, 0], ['fighter', 1, 0, 0], ['bomber', 3, 0, 0],
      // Ember, the defenders: a picket at the oasis
      ['tank', 12, 5, 1], ['rifle', 8, 6, 1], ['artillery', 11, 3, 1], ['car', 12, 7, 1],
      // the north gate, with a rifle squad up on the wall
      ['tank', 13, 9, 1], ['artillery', 15, 10, 1], ['rocket', 12, 9, 1], ['rifle', 14, 8, 1],
      // the west gate
      ['tank', 11, 12, 1], ['artillery', 12, 14, 1], ['rocket', 10, 11, 1], ['rifle', 9, 12, 1],
      // the headquarters guard
      ['tank', 17, 13, 1], ['car', 15, 12, 1], ['rifle', 16, 14, 1], ['artillery', 17, 10, 1], ['fighter', 17, 9, 1], ['bomber', 18, 11, 1],
      // more vehicles: rocket artillery behind the north gate, a tank behind the west gate, a scout car on the north road
      ['artillery', 14, 10, 1], ['tank', 12, 12, 1], ['car', 13, 4, 1]],
    buildings: [[16, 13, 1]],
    factories: [[2, 1, 0], [15, 13, 1]],
    rigs: [[1, 6, 0], [13, 14, 1], [8, 4, null], [17, 4, null], [5, 13, null]],
  },
  {
    name: 'Deep forest', palette: 'pine', campaign: true,
    brief: 'Thick forest hides Ember\'s army. Vehicles keep to the two roads round the lake; infantry can cut through the trees. Ember\'s headquarters stands in a clearing in the north-east.',
    map: [
      'Mffff..fff..ffff.MMM',
      'fff..f..ffff..f...MM',
      'ff..fff..ff...f...f.',
      'f..ff..f.ff.f...=.ff',
      'ff..f....========.ff',
      'f..ffff..=ff..f.=.ff',
      'ff..f..f.=..fff.=.f.',
      'f.ff..ff.=.~~~f.=..f',
      '..========~~~~f.=.ff',
      'f.=..ff..f~~~~..=.f.',
      'f.=.ff..ff.~~f..=..f',
      '..=..f.ff..f..ff=.ff',
      'f.=.f..ff.f..f..=..f',
      '..=....f..ff.f..=.f.',
      '..===============.f.',
      'f....f..ff...ff..fff',
      'MMf..ff...fff..ffMMM',
    ],
    units: [
      // Azure, the attackers, in the south-west corner
      ['tank', 2, 12, 0], ['tank', 2, 11, 0], ['tank', 4, 14, 0], ['car', 5, 14, 0], ['car', 2, 15, 0],
      ['artillery', 0, 13, 0], ['artillery', 1, 14, 0], ['artillery', 3, 15, 0], ['rifle', 1, 11, 0], ['rifle', 3, 12, 0], ['rifle', 0, 14, 0],
      ['rocket', 1, 12, 0], ['rocket', 4, 13, 0], ['fighter', 0, 16, 0], ['bomber', 4, 16, 0],
      // Ember, the defenders: the western road where it leaves the lake
      ['tank', 9, 6, 1], ['rocket', 8, 7, 1], ['artillery', 12, 5, 1], ['rifle', 7, 8, 1], ['car', 10, 4, 1],
      // the eastern road
      ['tank', 16, 10, 1], ['rocket', 15, 10, 1], ['artillery', 17, 8, 1], ['rifle', 17, 11, 1], ['car', 14, 13, 1],
      // infantry hiding in the trees
      ['rifle', 5, 10, 1], ['rocket', 11, 12, 1],
      // the headquarters guard
      ['tank', 16, 3, 1], ['rifle', 15, 2, 1], ['car', 15, 4, 1], ['artillery', 17, 1, 1], ['fighter', 19, 2, 1], ['bomber', 14, 1, 1],
      // more vehicles: a tank and rocket artillery on each road
      ['tank', 9, 5, 1], ['artillery', 11, 6, 1], ['tank', 16, 7, 1], ['artillery', 18, 10, 1]],
    buildings: [[16, 2, 1]],
    factories: [[3, 13, 0], [17, 2, 1]],
    rigs: [[1, 15, 0], [17, 3, 1], [6, 6, null], [12, 2, null], [12, 15, null]],
  },
  {
    name: 'Snow pass', palette: 'snow', campaign: true,
    brief: 'The road climbs through the mountains in three valleys, and Ember holds every bend. Its headquarters waits at the top. Infantry can climb the ridges between the valleys to get round the guns.',
    map: [
      'MM..f...ff.....f..MM',
      'M......f.....M.....M',
      '..================..',
      '..=....ff.......f...',
      '..=MMMMMMMMMMMMMMMMM',
      '..=..MMM..MMMM..MMMM',
      'f.=.....f....f.....M',
      '..=..ff.....~~~...f.',
      '..================..',
      'f...f.....~~...f.=..',
      'MMMMMMMMMMMMMMMM.=..',
      'MMMMM..MMMMMMMMM.=.f',
      'f......f.......f.=..',
      '..ff.....f....f..=..',
      '.=================..',
      '...f......ff.....f.M',
      'MM....ff.....MMM..MM',
    ],
    units: [
      // Azure, the attackers, at the foot of the pass in the south-west
      ['tank', 1, 14, 0], ['tank', 3, 14, 0], ['tank', 5, 14, 0], ['car', 7, 14, 0], ['car', 4, 13, 0],
      ['artillery', 0, 15, 0], ['artillery', 2, 16, 0], ['artillery', 4, 15, 0], ['rifle', 0, 12, 0], ['rifle', 1, 13, 0], ['rifle', 5, 12, 0],
      ['rocket', 3, 12, 0], ['rocket', 6, 15, 0], ['fighter', 0, 14, 0], ['bomber', 5, 16, 0],
      // Ember, the defenders: the first bend, in the south-east
      ['tank', 17, 12, 1], ['artillery', 19, 9, 1], ['rocket', 18, 11, 1], ['rifle', 16, 12, 1], ['car', 18, 13, 1],
      // the middle valley
      ['tank', 9, 8, 1], ['artillery', 11, 6, 1], ['rocket', 8, 7, 1], ['rifle', 6, 9, 1], ['car', 13, 9, 1],
      // the second bend, in the north-west
      ['tank', 2, 5, 1], ['artillery', 0, 3, 1], ['rifle', 1, 6, 1], ['rocket', 3, 4, 1],
      // lookouts up on the ridges
      ['rifle', 10, 10, 1], ['rocket', 6, 4, 1],
      // the headquarters guard
      ['tank', 16, 2, 1], ['car', 15, 3, 1], ['artillery', 17, 0, 1], ['rifle', 17, 3, 1], ['fighter', 14, 0, 1], ['bomber', 12, 1, 1],
      // more vehicles: a tank at the first bend, rocket artillery in the middle valley
      ['tank', 17, 9, 1], ['artillery', 12, 9, 1]],
    buildings: [[17, 1, 1]],
    factories: [[2, 15, 0], [18, 2, 1]],
    rigs: [[4, 16, 0], [19, 3, 1], [3, 6, null], [14, 12, null], [9, 1, null]],
  },
  {
    name: 'Cape harbour', palette: 'grass', campaign: true,
    brief: 'Ember\'s headquarters is at the tip of a long cape, with guns along it and a harbour on the bay. March up the cape road, or build boats at your factory on the bay and come round by sea.',
    map: [
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~..f~~~~',
      '~~~f~~~~~~~~..M..~~~',
      '~~~~~~~~~~~f.==..f~~',
      '~~~~~~~~~~~..=...~~~',
      '~~~~~~~~~~~~.=.f.~~~',
      '~~~~~f~~~~~~.=..~~~~',
      '~~~~~~~~~~~~f=.~~~~~',
      '..~~~~~~~~~~.=..~~~~',
      '...~~~~~~~~..=.f.~~~',
      'f...~~~~~~~..=...~~~',
      '..f..~~~~~~f.=..f~~~',
      '......~~~~..f=....~~',
      '.=============....~~',
      '..f....f..M....f..~~',
      'M....ff.....f.....~~',
      'MM..f....MM....f.~~~',
    ],
    units: [
      // Azure, the attackers, on the mainland in the south-west, with boats in the bay
      ['tank', 1, 13, 0], ['tank', 2, 13, 0], ['tank', 3, 13, 0], ['car', 4, 13, 0], ['car', 0, 12, 0],
      ['artillery', 1, 14, 0], ['artillery', 3, 15, 0], ['artillery', 2, 12, 0], ['rifle', 0, 10, 0], ['rifle', 1, 11, 0], ['rifle', 4, 14, 0],
      ['rocket', 3, 11, 0], ['rocket', 0, 14, 0], ['gunboat', 4, 9, 0], ['missileboat', 5, 10, 0], ['flakboat', 6, 11, 0],
      ['fighter', 1, 15, 0], ['bomber', 2, 16, 0],
      // Ember, the defenders: the neck of the cape
      ['tank', 13, 12, 1], ['artillery', 15, 12, 1], ['rocket', 12, 10, 1], ['rifle', 14, 11, 1], ['car', 14, 13, 1], ['tank', 16, 14, 1],
      // halfway up the cape
      ['tank', 13, 8, 1], ['artillery', 14, 9, 1], ['rifle', 12, 6, 1], ['rocket', 14, 6, 1],
      // the headquarters at the tip, with coastal guns
      ['tank', 13, 4, 1], ['rifle', 15, 3, 1], ['artillery', 12, 4, 1], ['car', 14, 3, 1], ['artillery', 13, 2, 1],
      // the harbour's boats, and aircraft
      ['gunboat', 10, 6, 1], ['missileboat', 9, 3, 1], ['flakboat', 11, 7, 1], ['fighter', 15, 5, 1], ['bomber', 16, 5, 1]],
    buildings: [[16, 2, 1]],
    factories: [[5, 12, 0], [16, 3, 1], [12, 8, 1]],
    rigs: [[2, 15, 0], [14, 4, 1], [8, 4, null], [17, 14, null], [1, 8, null]],
  },
  {
    name: 'Ember capital', palette: 'snow', campaign: true,
    brief: 'Ember\'s capital stands behind a moat with two bridges, and it has two factories and its biggest army yet. Clear the roads to the bridges, then take its headquarters.',
    map: [
      'MM..f....f.~f......f',
      'M.....ff...~.f....f.',
      '..f........~........',
      '....ff.....~..M..M..',
      '===========b====....',
      '..f..f.....~.f..=..f',
      'f.....M....~....=...',
      '..M.f......~.M..=.M.',
      '.f.........~....=...',
      '...........~~~~~b~~~',
      '..f...f.....f...=...',
      '.....M.....f....=..f',
      'f..f......f.....=...',
      '=================...',
      '..f....M.....f....f.',
      'M....f....ff....M...',
      'MM......f.....f..MMM',
    ],
    units: [
      // Azure, the attackers, in the south-west
      ['tank', 0, 13, 0], ['tank', 1, 13, 0], ['tank', 2, 13, 0], ['tank', 3, 13, 0], ['car', 4, 13, 0], ['car', 5, 13, 0],
      ['artillery', 1, 15, 0], ['artillery', 2, 15, 0], ['artillery', 1, 12, 0], ['rifle', 0, 14, 0], ['rifle', 3, 14, 0], ['rifle', 2, 12, 0],
      ['rocket', 4, 14, 0], ['rocket', 3, 15, 0], ['fighter', 0, 16, 0], ['bomber', 4, 16, 0],
      // Ember, the defenders: the west bridge
      ['tank', 12, 4, 1], ['artillery', 13, 2, 1], ['rocket', 12, 3, 1], ['rifle', 10, 3, 1], ['rifle', 10, 5, 1],
      // the south bridge
      ['tank', 16, 8, 1], ['artillery', 17, 8, 1], ['rocket', 15, 8, 1], ['rifle', 16, 10, 1],
      // the crossroads south-east of the city
      ['tank', 15, 13, 1], ['car', 17, 12, 1], ['artillery', 17, 14, 1], ['rifle', 14, 12, 1],
      // out on the west road
      ['tank', 7, 4, 1], ['car', 6, 5, 1], ['rifle', 8, 3, 1], ['rocket', 8, 5, 1],
      // the headquarters guard
      ['tank', 16, 5, 1], ['rifle', 15, 4, 1], ['car', 18, 5, 1], ['artillery', 17, 6, 1], ['fighter', 18, 2, 1], ['bomber', 14, 1, 1],
      // more vehicles: a tank and rocket artillery behind each bridge
      ['tank', 13, 4, 1], ['artillery', 12, 6, 1], ['tank', 16, 11, 1], ['artillery', 14, 8, 1]],
    buildings: [[16, 4, 1]],
    factories: [[1, 14, 0], [17, 4, 1], [14, 6, 1]],
    rigs: [[3, 16, 0], [19, 1, 1], [8, 8, null], [5, 2, null], [19, 12, null]],
  },
  {
    name: 'Ember fleet', palette: 'grass', campaign: true,
    brief: 'The capital has fallen, but Ember\'s fleet still holds the open sea round its island headquarters in the north-east. Both sides build boats and aircraft only, and nobody can land infantry: sink or shoot down everything Ember has.',
    buildable: ['fighter', 'bomber', 'gunboat', 'missileboat', 'flakboat'],
    map: [
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~f..~~',
      '~~~~~~~~~~~~~~~...f~',
      '~~.f.~~~~~~~~~~...~~',
      '~~.M.~~~~~~~~f~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~.ff.~~~~~~~~',
      '~~~~~~~~f..M~~~~~~~~',
      '~~~~~~~~~..~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~M~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~f.~~~',
      '~f..~~~~~~~~~~~..~~~',
      '~...~~~~~~~~M~~~~~~~',
      '~.f.~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
    ],
    units: [
      // Azure, the attackers: a fleet round the island base in the south-west
      ['gunboat', 4, 12, 0], ['gunboat', 5, 13, 0], ['gunboat', 4, 14, 0], ['missileboat', 2, 12, 0], ['missileboat', 0, 13, 0],
      ['missileboat', 4, 11, 0], ['flakboat', 3, 12, 0], ['flakboat', 5, 14, 0], ['fighter', 2, 14, 0], ['bomber', 1, 14, 0], ['bomber', 2, 15, 0],
      // Ember, the defenders: the headquarters island
      ['gunboat', 16, 4, 1], ['flakboat', 14, 3, 1], ['missileboat', 18, 1, 1], ['fighter', 17, 2, 1], ['bomber', 15, 2, 1],
      // round the middle island
      ['gunboat', 7, 8, 1], ['gunboat', 12, 8, 1], ['missileboat', 10, 6, 1], ['flakboat', 9, 10, 1],
      // the eastern lane, by the south-east island
      ['gunboat', 14, 12, 1], ['missileboat', 17, 11, 1], ['flakboat', 16, 14, 1],
      // the north-western island
      ['gunboat', 6, 3, 1], ['missileboat', 3, 6, 1],
      // more boats round the middle island, picked with npm run sim: without them Azure won 9 of 9 on Hard
      ['missileboat', 13, 7, 1], ['missileboat', 12, 10, 1], ['gunboat', 11, 9, 1]],
    buildings: [[16, 2, 1]],
    factories: [[3, 13, 0], [17, 3, 1]],
    rigs: [[5, 15, 0], [18, 4, 1], [7, 12, null], [11, 3, null], [13, 9, null]],
  },
  {
    name: 'Island chain', palette: 'pine', campaign: true,
    brief: 'Nine islands, joined by bridges over narrow channels. Ember holds eight of them, with its headquarters on the north-east island and a group at every crossing. Boats of every kind sail under the bridges, so the channels go everywhere.',
    map: [
      'ff..~~~~..ff~~~Mf..~',
      'f....~~...f..~~....~',
      '...f.~~..====bb===.~',
      '..=.f~~f.=..f~~f.=.~',
      '~.=..~~..=.~~~~..=f~',
      '~~b~~~~~~b~~~~~~~b~~',
      '~~b~~~~~~b~~~~~~~b~~',
      'f.=..~~.f=..f~~..=f.',
      '..===bb======bb===..',
      '.f=.~~~.f.=f.~~f...f',
      '~~b~~~~~~~b~~~~~~~~~',
      '~~b~~~~~~~b~~~~~~~~~',
      '..=.~~~.f.=.~~~~.f..',
      'f.=..~~...=f.~~.f...',
      '..===bb======bb==..f',
      '.f..f~~.ff..f~~..f..',
      'MM..~~~~..f.~~~.ffMM',
    ],
    units: [
      // Azure, the attackers, on the south-west island, with boats in the channels next to it
      ['tank', 2, 14, 0], ['tank', 3, 14, 0], ['tank', 4, 14, 0], ['car', 2, 13, 0], ['car', 2, 12, 0],
      ['artillery', 1, 14, 0], ['artillery', 3, 15, 0], ['rifle', 1, 12, 0], ['rifle', 0, 14, 0], ['rifle', 4, 13, 0],
      ['rocket', 1, 13, 0], ['rocket', 3, 13, 0], ['fighter', 2, 16, 0], ['bomber', 3, 16, 0],
      ['gunboat', 5, 12, 0], ['missileboat', 4, 16, 0], ['flakboat', 5, 15, 0],
      // Ember, the defenders: the west island, over the bridge from you
      ['tank', 2, 8, 1], ['rocket', 3, 9, 1],
      // the south island
      ['tank', 8, 14, 1], ['rocket', 7, 15, 1], ['car', 10, 13, 1], ['artillery', 11, 15, 1],
      // the middle island, where four bridges meet
      ['tank', 8, 8, 1], ['artillery', 11, 7, 1], ['rifle', 7, 7, 1], ['rocket', 12, 9, 1],
      // the east island
      ['tank', 15, 8, 1], ['artillery', 18, 8, 1], ['rifle', 16, 9, 1],
      // the north island
      ['tank', 9, 3, 1], ['artillery', 11, 1, 1], ['rocket', 8, 4, 1],
      // the headquarters island
      ['tank', 17, 2, 1], ['rifle', 17, 1, 1], ['car', 16, 3, 1], ['artillery', 16, 1, 1], ['fighter', 15, 1, 1], ['bomber', 17, 0, 1],
      // boats in the channels
      ['gunboat', 6, 7, 1], ['missileboat', 13, 4, 1], ['flakboat', 14, 10, 1], ['gunboat', 19, 5, 1],
      // a tank more on the west and south islands, picked with npm run sim: without them Azure won 5 of 9 on Hard
      ['tank', 3, 8, 1], ['tank', 9, 13, 1]],
    buildings: [[18, 1, 1]],
    factories: [[3, 12, 0], [18, 2, 1]],
    rigs: [[0, 15, 0], [18, 3, 1], [1, 1, null], [18, 13, null], [6, 5, null]],
  },
  {
    name: 'Oil fields', palette: 'sand', campaign: true,
    brief: 'A desert oil field, criss-crossed by roads. Ember owns three of its pumpjacks and they pay for a new unit nearly every round, so the longer you wait, the more it has. Take the free rigs and Ember\'s, then its headquarters in the north-east.',
    map: [
      'MMM...f......f...MMM',
      'M.....MM........f..M',
      '..f........M.....=..',
      '..================.f',
      'M.=..MM...=...M..=..',
      '..=..M..f.=f....M=.M',
      'M.=f...M..=.MM...=..',
      '..=..f...M=...f..=f.',
      'f.================.M',
      '..=.M...f.=..~~.f=..',
      'M.=.M.f...=f~~~..=.M',
      '..=....MM.=..~.M.=..',
      '..=f.....f=.M....=M.',
      '..=..f....=...f..=..',
      '..================.M',
      '.....f....MM.....fMM',
      'MM......f.....M..MMM',
    ],
    units: [
      // Azure, the attackers, in the south-west corner
      ['tank', 2, 14, 0], ['tank', 3, 14, 0], ['tank', 4, 14, 0], ['car', 5, 14, 0], ['car', 2, 13, 0],
      ['artillery', 0, 15, 0], ['artillery', 2, 16, 0], ['artillery', 1, 12, 0], ['rifle', 0, 14, 0], ['rifle', 3, 15, 0], ['rifle', 1, 13, 0],
      ['rocket', 2, 15, 0], ['rocket', 4, 15, 0], ['fighter', 3, 16, 0], ['bomber', 4, 16, 0],
      // Ember, the defenders: a picket on the west road
      ['tank', 2, 6, 1], ['rifle', 1, 7, 1],
      // the north-west field
      ['tank', 7, 4, 1], ['rifle', 8, 5, 1], ['artillery', 6, 6, 1], ['rocket', 9, 7, 1],
      // the crossroads in the middle
      ['tank', 11, 8, 1], ['car', 10, 9, 1], ['rocket', 9, 8, 1],
      // the south-east field
      ['tank', 16, 12, 1], ['artillery', 16, 10, 1], ['rifle', 14, 12, 1], ['car', 17, 13, 1],
      // the north-east field and the headquarters
      ['tank', 16, 4, 1], ['artillery', 15, 6, 1], ['rifle', 18, 1, 1], ['tank', 18, 3, 1], ['car', 12, 4, 1],
      ['fighter', 19, 2, 1], ['bomber', 19, 4, 1], ['rocket', 17, 5, 1]],
    buildings: [[18, 2, 1]],
    factories: [[1, 15, 0], [17, 2, 1]],
    rigs: [[0, 13, 0], [8, 6, 1], [13, 5, 1], [15, 12, 1], [6, 11, null], [4, 5, null], [12, 13, null], [8, 1, null]],
  },
];
