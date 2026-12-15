// Plays every level computer-vs-computer and reports who wins, so you can check balance.
// Usage: npm run sim             (all levels, details for hard)
//        npm run sim -- 2        (only level 2)
//        npm run sim -- easy     (details for easy; also works with moderate)
//        npm run sim -- 2 easy   (both)
// The summary at the end always covers all three difficulties.
import { LEVELS } from '../src/data/levels';
import { DIFFICULTY, DIFFICULTY_ORDER, UNITS, type Difficulty } from '../src/data/rules';
import { Battle } from '../src/engine/battle';
import { DEFAULT_AI, playTurn, type AiTuning } from '../src/engine/ai';

const MAX_ROUNDS = 40;
const args = process.argv.slice(2);
const only = Number(args.find(a => /^\d+$/.test(a))) || 0;
const shown = (args.find(a => a in DIFFICULTY) ?? 'hard') as Difficulty;

/** Slightly different AI personalities, so each battle is played several ways. */
const styles: Record<string, AiTuning> = {
  standard: DEFAULT_AI,
  bold: { ...DEFAULT_AI, caution: 0.5, attackThreshold: 0 },
  careful: { ...DEFAULT_AI, caution: 1.3 },
};

/** "3. Red canyon", or "11. River line (campaign)": the level's place in LEVELS, which `npm run sim -- 11` takes. */
const label = (i: number) => `${i + 1}. ${LEVELS[i].name}${LEVELS[i].campaign ? ' (campaign)' : ''}`;
type Row = { level: string; you: string; enemy: string; winner: string; rounds: number; survivors: string };
function play(difficulty: Difficulty): Row[] {
  const rows: Row[] = [];
  LEVELS.forEach((level, i) => {
    if (only && only !== i + 1) return;
    for (const [blue, blueAi] of Object.entries(styles)) for (const [red, redAi] of Object.entries(styles)) {
      const b = new Battle(level, difficulty);
      while (b.winner() === null && b.round <= MAX_ROUNDS) playTurn(b, b.turn === 0 ? blueAi : redAi);
      const w = b.winner();
      rows.push({
        level: label(i), you: blue, enemy: red,
        winner: (w === 0 ? 'you' : w === 1 ? 'enemy' : 'draw') + (b.lost !== null ? ' (HQ)' : ''), // (HQ): won by capturing the headquarters
        rounds: Math.min(b.round, MAX_ROUNDS),
        survivors: b.units.map(u => `${u.team ? 'E' : 'Y'}:${UNITS[u.type].name}(${u.hp}/${UNITS[u.type].health})`).join(' '),
      });
    }
  });
  return rows;
}

const results = Object.fromEntries(DIFFICULTY_ORDER.map(d => [d, play(d)])) as Record<Difficulty, Row[]>;
console.log(`Details on ${DIFFICULTY[shown].name}:`);
console.table(results[shown]);

console.log('Player side wins, computer vs computer:');
for (const i of LEVELS.keys()) {
  const name = label(i);
  if (!results.hard.some(r => r.level === name)) continue;
  const parts = DIFFICULTY_ORDER.map(d => {
    const r = results[d].filter(x => x.level === name);
    return `${DIFFICULTY[d].name} ${r.filter(x => x.winner.startsWith('you')).length}/${r.length}`;
  });
  console.log(`  ${name}: ${parts.join(' · ')}`);
}
