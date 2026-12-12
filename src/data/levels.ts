import type { Team, UnitType } from './rules';

export type Palette = 'grass' | 'pine' | 'sand' | 'snow';
export interface Level {
  name: string;
  palette: Palette;
  brief: string;
  /** 11 rows of 16 tiles: . field, = road, b bridge, f forest, M mountain, ~ water */
  map: string[];
  units: [UnitType, number, number, Team][];
}

export const MAP_W = 16;
export const MAP_H = 11;

export const LEVELS: Level[] = [
  {
    name: 'River crossing', palette: 'grass',
    brief: 'Push across the river. Rocket teams make short work of scout cars.',
    map: ['ff......~~..ffMM', 'f..M....~~....fM', '..MM.f..~~..f...', '...f....~~......', '........~~...f..', '========bb======', '..f=....~~..=.f.', '...=.f..~~..=...', '...=====bb====..', 'M.f.....~~..f.ff', 'MM..f...~~...fff'],
    units: [['tank', 0, 5, 0], ['rifle', 1, 3, 0], ['rifle', 2, 7, 0], ['rocket', 1, 6, 0], ['car', 0, 8, 0],
      ['rifle', 13, 3, 1], ['rifle', 14, 7, 1], ['car', 15, 5, 1], ['car', 12, 4, 1], ['rocket', 14, 2, 1]],
  },
  {
    name: 'Pine valley', palette: 'pine',
    brief: 'An enemy bomber covers the pass. Keep your fighter close to your tank.',
    map: ['MMfff...ffMMMfff', 'Mff.....fffMM.f.', 'f...ff.....M...f', '..f.MM..f.......', '....======......', '....=.MM.=......', '=====.~~.=======', '..f...~~~..f.M..', '.ff..f.~...ff.MM', 'ffM.....f..fff.M', 'fMMM..ff...ffMMM'],
    units: [['tank', 0, 6, 0], ['rifle', 1, 3, 0], ['rifle', 1, 7, 0], ['rocket', 2, 5, 0], ['car', 2, 6, 0], ['fighter', 0, 4, 0],
      ['rifle', 13, 3, 1], ['rocket', 14, 5, 1], ['tank', 15, 6, 1], ['bomber', 14, 2, 1], ['rifle', 12, 7, 1], ['car', 14, 4, 1]],
  },
  {
    name: 'Red canyon', palette: 'sand',
    brief: 'The canyon road splits the mesas. Hold the crossroads and use your air power.',
    map: ['MMM....==....MMM', 'MM.....==.....MM', 'M..f...==...f..M', '...MM..==..MM...', '..MMM..==..MMM..', '================', '..MMM..==..MMM..', '...MM..==..MM...', 'M...~..==..~...M', 'MM..~~.==.~~..MM', 'MMM....==....MMM'],
    units: [['tank', 0, 5, 0], ['rifle', 1, 6, 0], ['rifle', 2, 7, 0], ['rocket', 1, 4, 0], ['car', 2, 3, 0], ['bomber', 0, 3, 0], ['fighter', 1, 7, 0],
      ['tank', 15, 5, 1], ['tank', 14, 5, 1], ['rocket', 14, 4, 1], ['rifle', 14, 6, 1], ['fighter', 15, 3, 1], ['car', 13, 3, 1], ['rifle', 13, 7, 1]],
  },
  {
    name: 'Frozen line', palette: 'snow',
    brief: 'Three bridges cross the frozen river. The enemy holds the north bank in force.',
    map: ['fff.MM.==.MM.fff', 'ff...M.==..M..ff', '..============..', '..=..f.=..f..=..', '.f=....=MM...=f.', '~~b~~~~b~~~~~b~~', '.f=....=MM...=..', '..=..f.=..f..=..', '..============..', 'ff...M.==..M..ff', 'fff.MM.==.MM.fff'],
    units: [['tank', 7, 10, 0], ['tank', 8, 10, 0], ['rifle', 3, 9, 0], ['rifle', 12, 9, 0], ['rocket', 6, 9, 0], ['car', 2, 8, 0], ['fighter', 3, 10, 0], ['bomber', 12, 10, 0],
      ['tank', 7, 0, 1], ['tank', 8, 0, 1], ['rifle', 3, 1, 1], ['rifle', 12, 1, 1], ['rocket', 9, 1, 1], ['car', 13, 2, 1], ['fighter', 3, 0, 1], ['bomber', 12, 0, 1], ['rifle', 6, 1, 1]],
  },
];
