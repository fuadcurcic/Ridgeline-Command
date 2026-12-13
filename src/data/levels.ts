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
   * Factories, [x, y, team], where a side spends its funds on new units. Next to its headquarters. One with water on a
   * side (up, down, left or right) also builds boats, which go on that water.
   */
  factories?: [number, number, Team][];
  /**
   * Oil rigs, [x, y, owner], owner null for a rig nobody owns yet. Each earns its owner OIL_INCOME a round; see
   * RIG_CAPTURE_TURNS in rules.ts. On open field (a pumpjack) or at sea (a platform, which only boats can capture).
   */
  rigs?: [number, number, Team | null][];
}

export const MAP_W = 20;
export const MAP_H = 17;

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
      ['tank', 18, 11, 1], ['rifle', 17, 7, 1], ['rocket', 17, 13, 1], ['artillery', 19, 10, 1]],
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
      ['tank', 18, 12, 1], ['rifle', 18, 3, 1], ['rocket', 19, 10, 1], ['artillery', 19, 11, 1]],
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
      ['tank', 1, 11, 0], ['rifle', 2, 3, 0], ['car', 0, 12, 0], ['artillery', 4, 8, 0],
      ['tank', 19, 11, 1], ['tank', 18, 11, 1], ['rocket', 18, 10, 1], ['rifle', 18, 12, 1], ['fighter', 19, 9, 1], ['car', 17, 9, 1], ['rifle', 17, 13, 1],
      ['rifle', 17, 3, 1], ['bomber', 19, 13, 1], ['rocket', 19, 12, 1], ['artillery', 19, 10, 1]],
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
      ['rocket', 8, 6, 1], ['car', 2, 8, 1], ['tank', 12, 8, 1], ['artillery', 8, 5, 1]],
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
      ['bomber', 19, 12, 1]],
    buildings: [[1, 9, 0], [18, 9, 1]],
    factories: [[2, 8, 0], [17, 8, 1]],
    // each side owns a rig at sea; two more at sea and two ashore belong to nobody
    rigs: [[2, 4, 0], [17, 4, 1], [7, 6, null], [12, 6, null], [5, 10, null], [14, 10, null]],
  },
];
