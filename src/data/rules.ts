// All balance numbers live here. Change them, then run `npm run sim` and `npm run matchups`.

export type Tile = '.' | '=' | 'b' | 'f' | 'M' | '~';
export type MoveClass = 'foot' | 'wheel' | 'tread' | 'air';
export type UnitType = 'rifle' | 'rocket' | 'car' | 'tank' | 'fighter' | 'bomber';
export type Team = 0 | 1;

export interface TerrainInfo { name: string }
export interface UnitStats {
  name: string;
  health: number; // health at the start of a battle (and the most it can have)
  mp: number; // move points per turn
  mc: MoveClass;
  blurb: string;
  value: number; // how much the AI cares about this unit
}

export const TERRAIN: Record<Tile, TerrainInfo> = {
  '.': { name: 'Field' },
  '=': { name: 'Road' },
  b: { name: 'Bridge' },
  f: { name: 'Forest' },
  M: { name: 'Mountain' },
  '~': { name: 'Water' },
};

/** Move points to enter a tile. 0 = cannot enter. */
export const MOVE_COST: Record<MoveClass, Record<Tile, number>> = {
  foot: { '=': 2, b: 2, '.': 3, f: 4, M: 5, '~': 0 },
  wheel: { '=': 2, b: 2, '.': 4, f: 6, M: 0, '~': 0 },
  tread: { '=': 2, b: 2, '.': 4, f: 5, M: 0, '~': 0 },
  air: { '=': 2, b: 2, '.': 2, f: 2, M: 2, '~': 2 },
};

export const UNITS: Record<UnitType, UnitStats> = {
  rifle: { name: 'Rifle squad', health: 50, mp: 9, mc: 'foot', blurb: 'Cheap infantry with submachine guns. Barely scratches aircraft.', value: 1 },
  rocket: { name: 'Rocket team', health: 40, mp: 7, mc: 'foot', blurb: 'Fragile, but its rockets hit hard. Cannot hit aircraft.', value: 1.1 },
  car: { name: 'Scout car', health: 60, mp: 12, mc: 'wheel', blurb: 'Fast, with an anti-air gun. Hits aircraft hardest.', value: 1.4 },
  tank: { name: 'Battle tank', health: 100, mp: 10, mc: 'tread', blurb: 'Heavy armour and a big gun. Cannot hit aircraft.', value: 2 },
  fighter: { name: 'Fighter', health: 70, mp: 16, mc: 'air', blurb: 'Air-to-air cannon. Deadly to aircraft, weak against ground units.', value: 1.8 },
  bomber: { name: 'Bomber', health: 80, mp: 12, mc: 'air', blurb: 'Bombs hit anything on the ground, not in the air.', value: 2 },
};

export const UNIT_ORDER: UnitType[] = ['rifle', 'rocket', 'car', 'tank', 'fighter', 'bomber'];

/** Difficulty against the computer. It scales every hit the computer's units deal (attacking and firing back). */
export type Difficulty = 'easy' | 'moderate' | 'hard';
export interface DifficultyInfo { name: string; enemyDamage: number; blurb: string }
export const DIFFICULTY: Record<Difficulty, DifficultyInfo> = {
  easy: { name: 'Easy', enemyDamage: 0.5, blurb: 'Enemy hits do half damage.' },
  moderate: { name: 'Moderate', enemyDamage: 0.75, blurb: 'Enemy hits do three quarters of their damage.' },
  hard: { name: 'Hard', enemyDamage: 1, blurb: 'Enemy hits do full damage.' },
};
export const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'moderate', 'hard'];

/** Turns in a row an infantry unit (rifle squad or rocket team) must end on the enemy headquarters to capture it. Capturing wins the battle. */
export const CAPTURE_TURNS = 3;

/**
 * Health one hit takes off the target: DAMAGE[shooter][target]. 0 = cannot hit it.
 * Always the same number: terrain and the shooter's own health make no difference.
 */
export const DAMAGE: Record<UnitType, Record<UnitType, number>> = {
  rifle: { rifle: 20, rocket: 20, car: 20, tank: 20, fighter: 5, bomber: 5 },
  rocket: { rifle: 30, rocket: 30, car: 30, tank: 30, fighter: 0, bomber: 0 },
  car: { rifle: 20, rocket: 20, car: 20, tank: 20, fighter: 35, bomber: 35 },
  tank: { rifle: 30, rocket: 30, car: 30, tank: 30, fighter: 0, bomber: 0 },
  fighter: { rifle: 10, rocket: 10, car: 10, tank: 10, fighter: 30, bomber: 30 },
  bomber: { rifle: 35, rocket: 35, car: 35, tank: 35, fighter: 0, bomber: 0 },
};
