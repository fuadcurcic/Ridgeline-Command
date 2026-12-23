// All balance numbers live here. Change them, then run `npm run sim` and `npm run matchups`.

export type Tile = '.' | '=' | 'b' | 'f' | 'M' | '~';
export type MoveClass = 'foot' | 'wheel' | 'tread' | 'air' | 'sea';
export type UnitType = 'rifle' | 'rocket' | 'car' | 'tank' | 'heavytank' | 'artillery' | 'fighter' | 'bomber' | 'gunboat' | 'missileboat' | 'flakboat';
export type Team = 0 | 1;

export interface TerrainInfo { name: string }
export interface UnitStats {
  name: string;
  health: number; // health at the start of a battle (and the most it can have)
  mp: number; // move points per turn
  mc: MoveClass;
  blurb: string;
  value: number; // how much the AI cares about this unit
  cost: number; // price at a factory
  /**
   * Squares away it fires at, [nearest, farthest], counted like moves (across plus up and down). [1, 1] is next to it.
   * A unit that fires from farther away (see isRanged in engine/battle.ts: rocket artillery and missile boats) cannot fire
   * in a turn it has moved, and nothing fires back at it, nor does it fire back.
   */
  range: [number, number];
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
  // boats: open water, and under bridges, where they pass but cannot stop (see canStop in engine/battle.ts)
  sea: { '=': 0, b: 2, '.': 0, f: 0, M: 0, '~': 2 },
};

export const UNITS: Record<UnitType, UnitStats> = {
  rifle: { name: 'Rifle squad', health: 50, mp: 9, mc: 'foot', blurb: 'Cheap infantry with submachine guns. Hits rocket teams hard; barely scratches aircraft.', value: 1, cost: 50, range: [1, 1] },
  rocket: { name: 'Rocket team', health: 40, mp: 7, mc: 'foot', blurb: 'Anti-tank rockets: hits vehicles and boats harder than infantry. Fragile: rifle squads and scout cars hit it hard, and it cannot hit aircraft.', value: 1.1, cost: 75, range: [1, 1] },
  car: { name: 'Scout car', health: 60, mp: 12, mc: 'wheel', blurb: 'Fast. Its guns cut down infantry, and hit aircraft harder than aircraft hit it.', value: 1.4, cost: 100, range: [1, 1] },
  tank: { name: 'Battle tank', health: 100, mp: 10, mc: 'tread', blurb: 'Heavy armour and a big gun. Cannot hit aircraft.', value: 2, cost: 200, range: [1, 1] },
  heavytank: { name: 'Heavy tank', health: 150, mp: 8, mc: 'tread', blurb: 'Thicker armour and a bigger gun than the battle tank, but slower and dearer. Shrugs off rifles and scout cars; rocket teams and rocket artillery hit it hard. Cannot hit aircraft.', value: 3, cost: 350, range: [1, 1] },
  artillery: { name: 'Rocket artillery', health: 40, mp: 8, mc: 'wheel', blurb: 'Fires 2 to 6 squares away, but not in a turn it moves. Tanks, scout cars and aircraft destroy it in one hit.', value: 1.8, cost: 200, range: [2, 6] },
  fighter: { name: 'Fighter', health: 70, mp: 16, mc: 'air', blurb: 'Air-to-air cannon. Deadly to aircraft, weak against ground units.', value: 1.8, cost: 150, range: [1, 1] },
  bomber: { name: 'Bomber', health: 80, mp: 12, mc: 'air', blurb: 'Bombs hit anything on the ground or at sea, not in the air. Keep it away from scout cars and flak boats.', value: 2, cost: 250, range: [1, 1] },
  gunboat: { name: 'Gunboat', health: 80, mp: 12, mc: 'sea', blurb: 'Deck gun for boats and anything on the shore next to it. Barely scratches aircraft.', value: 1.8, cost: 175, range: [1, 1] },
  missileboat: { name: 'Missile boat', health: 50, mp: 10, mc: 'sea', blurb: 'Fires 2 to 6 squares away, at sea or ashore, but not in a turn it moves. Cannot hit aircraft.', value: 1.9, cost: 225, range: [2, 6] },
  flakboat: { name: 'Flak boat', health: 70, mp: 12, mc: 'sea', blurb: 'Anti-aircraft guns: two hits bring down any aircraft. Weak against everything else.', value: 1.5, cost: 150, range: [1, 1] },
};

export const UNIT_ORDER: UnitType[] = ['rifle', 'rocket', 'car', 'tank', 'heavytank', 'artillery', 'fighter', 'bomber', 'gunboat', 'missileboat', 'flakboat'];
/** Boats, which sail on water only and are built at a factory by the sea (see Battle.launchSpot). */
export const BOATS: UnitType[] = UNIT_ORDER.filter(t => UNITS[t].mc === 'sea');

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

/** Funds each side has when a battle starts. */
export const STARTING_FUNDS = 50;
/** Funds each side gets after every round: at the start of each of its turns from round 2 on. Spent at its factory (see UNITS cost). */
export const INCOME = 50;
/** Funds each oil rig earns its owner after every round, paid with INCOME. */
export const OIL_INCOME = 30;
/** Turns in a row a unit (anything but an aircraft) must end on an oil rig to capture it for its side. */
export const RIG_CAPTURE_TURNS = 2;
/**
 * A repair costs this share of the unit's price for each point of health it puts back, rounded up to $5. So a full
 * repair always costs less than a new unit: at most half its price, for a unit that is nearly destroyed.
 */
export const REPAIR_SHARE = 0.5;

/**
 * Health one hit takes off the target: DAMAGE[shooter][target]. 0 = cannot hit it.
 * Always the same number: terrain and the shooter's own health make no difference.
 * Rocket artillery takes half the full health off any ground unit or boat (50 off a tank) and cannot hit aircraft. Tanks,
 * scout cars, fighters and bombers destroy it in one hit, rocket teams take 30 off it, and everything else takes half
 * its health. Missile boats hit like rocket artillery. Flak boats are the anti-aircraft ships: 55 off a fighter, 60 off
 * a bomber.
 * Anti-aircraft (scout cars, flak boats) always hits an aircraft harder than the aircraft hits it, so it comes out ahead
 * whoever fires first. Rocket teams are anti-tank: they hit every vehicle and boat harder than infantry.
 * Rocket teams are in turn weak against rifle squads, which hit them harder than any other target (30, not 20), and
 * against scout cars, whose guns hit infantry harder than armour (30 to rifle squads and rocket teams, 20 to tanks and
 * scout cars).
 * Heavy tanks out-gun battle tanks (45 dealt, 25 taken back) and shrug off rifle squads (10) and scout cars (15), but rocket
 * teams (35) still hurt them, and rocket artillery and missile boats take half their health (75). They cannot hit aircraft,
 * and like battle tanks they destroy rocket artillery in one hit.
 */
export const DAMAGE: Record<UnitType, Record<UnitType, number>> = {
  rifle: { rifle: 20, rocket: 30, car: 20, tank: 20, heavytank: 10, artillery: 20, fighter: 5, bomber: 5, gunboat: 10, missileboat: 10, flakboat: 10 },
  rocket: { rifle: 25, rocket: 25, car: 40, tank: 40, heavytank: 35, artillery: 30, fighter: 0, bomber: 0, gunboat: 40, missileboat: 40, flakboat: 40 },
  car: { rifle: 30, rocket: 30, car: 20, tank: 20, heavytank: 15, artillery: 40, fighter: 40, bomber: 40, gunboat: 20, missileboat: 20, flakboat: 20 },
  tank: { rifle: 30, rocket: 30, car: 30, tank: 30, heavytank: 25, artillery: 40, fighter: 0, bomber: 0, gunboat: 30, missileboat: 30, flakboat: 30 },
  heavytank: { rifle: 35, rocket: 35, car: 40, tank: 45, heavytank: 40, artillery: 40, fighter: 0, bomber: 0, gunboat: 40, missileboat: 40, flakboat: 40 },
  artillery: { rifle: 25, rocket: 20, car: 30, tank: 50, heavytank: 75, artillery: 20, fighter: 0, bomber: 0, gunboat: 40, missileboat: 25, flakboat: 35 },
  fighter: { rifle: 10, rocket: 10, car: 10, tank: 10, heavytank: 5, artillery: 40, fighter: 30, bomber: 30, gunboat: 10, missileboat: 10, flakboat: 10 },
  bomber: { rifle: 35, rocket: 35, car: 20, tank: 35, heavytank: 30, artillery: 40, fighter: 0, bomber: 0, gunboat: 40, missileboat: 40, flakboat: 40 },
  gunboat: { rifle: 30, rocket: 30, car: 30, tank: 25, heavytank: 20, artillery: 20, fighter: 5, bomber: 5, gunboat: 35, missileboat: 40, flakboat: 35 },
  missileboat: { rifle: 25, rocket: 20, car: 30, tank: 50, heavytank: 75, artillery: 20, fighter: 0, bomber: 0, gunboat: 40, missileboat: 25, flakboat: 35 },
  flakboat: { rifle: 15, rocket: 15, car: 15, tank: 10, heavytank: 5, artillery: 20, fighter: 55, bomber: 60, gunboat: 15, missileboat: 15, flakboat: 15 },
};
