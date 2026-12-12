// Prints how much damage each unit deals to each other unit at full health, and what comes back. Run after changing numbers in src/data/rules.ts.
import { Battle } from '../src/engine/battle';
import { UNITS, UNIT_ORDER, type UnitType } from '../src/data/rules';

const open = '.'.repeat(16);
const table: Record<string, Record<string, string>> = {};
for (const a of UNIT_ORDER) {
  table[UNITS[a].name] = {};
  for (const d of UNIT_ORDER) {
    const b = new Battle({ name: '', palette: 'grass', brief: '', map: Array(11).fill(open), units: [[a, 0, 0, 0], [d as UnitType, 1, 0, 1]] });
    const f = b.forecast(b.units[0], b.units[1]);
    table[UNITS[a].name][UNITS[d].name] = f.dealt ? `${f.dealt}${f.kills ? '!' : ''} / ${f.back}` : '–';
  }
}
console.log('Rows attack columns. "dealt / taken back" at full health. ! = destroyed in one hit.');
console.table(table);
