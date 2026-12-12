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
      ['rifle', 17, 9, 1], ['rifle', 18, 13, 1], ['car', 19, 11, 1], ['car', 16, 10, 1], ['rocket', 18, 8, 1]],
    buildings: [[1, 4, 0], [18, 4, 1]],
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
      ['rifle', 17, 9, 1], ['rocket', 18, 11, 1], ['tank', 19, 12, 1], ['bomber', 18, 8, 1], ['rifle', 15, 13, 1], ['car', 18, 10, 1]],
    buildings: [[1, 4, 0], [18, 4, 1]],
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
      ['tank', 19, 11, 1], ['tank', 18, 11, 1], ['rocket', 18, 10, 1], ['rifle', 18, 12, 1], ['fighter', 19, 9, 1], ['car', 17, 9, 1], ['rifle', 17, 13, 1]],
    buildings: [[1, 4, 0], [18, 4, 1]],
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
    units: [['tank', 9, 16, 0], ['tank', 10, 16, 0], ['rifle', 3, 15, 0], ['rifle', 16, 15, 0], ['rocket', 8, 15, 0], ['car', 2, 14, 0], ['fighter', 3, 16, 0], ['bomber', 16, 16, 0],
      ['tank', 9, 6, 1], ['tank', 10, 6, 1], ['rifle', 3, 7, 1], ['rifle', 16, 7, 1], ['rocket', 11, 7, 1], ['car', 17, 8, 1], ['fighter', 3, 6, 1], ['bomber', 16, 6, 1], ['rifle', 8, 7, 1]],
    buildings: [[8, 16, 0], [10, 3, 1]],
  },
];
