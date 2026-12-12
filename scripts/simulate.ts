// Plays every level computer-vs-computer and reports who wins, so you can check balance.
// Usage: npm run sim            (all levels)
//        npm run sim -- 2       (only level 2)
import { LEVELS } from '../src/data/levels';
import { UNITS } from '../src/data/rules';
import { Battle } from '../src/engine/battle';
import { DEFAULT_AI, playTurn, type AiTuning } from '../src/engine/ai';

const MAX_ROUNDS = 40;
const only = Number(process.argv[2]) || 0;

/** Slightly different AI personalities, so each battle is played several ways. */
const styles: Record<string, AiTuning> = {
  standard: DEFAULT_AI,
  bold: { ...DEFAULT_AI, caution: 0.5, attackThreshold: 0 },
  careful: { ...DEFAULT_AI, caution: 1.3 },
};

const rows: Record<string, string | number>[] = [];
LEVELS.forEach((level, i) => {
  if (only && only !== i + 1) return;
  for (const [blue, blueAi] of Object.entries(styles)) for (const [red, redAi] of Object.entries(styles)) {
    const b = new Battle(level);
    while (b.winner() === null && b.round <= MAX_ROUNDS) playTurn(b, b.turn === 0 ? blueAi : redAi);
    const w = b.winner();
    rows.push({
      level: `${i + 1}. ${level.name}`, you: blue, enemy: red,
      winner: w === 0 ? 'you' : w === 1 ? 'enemy' : 'draw',
      rounds: Math.min(b.round, MAX_ROUNDS),
      survivors: b.units.map(u => `${u.team ? 'E' : 'Y'}:${UNITS[u.type].name}(${u.hp}/${UNITS[u.type].health})`).join(' '),
    });
  }
});
console.table(rows);

for (const [i, level] of LEVELS.entries()) {
  const r = rows.filter(x => x.level === `${i + 1}. ${level.name}`);
  if (!r.length) continue;
  const wins = r.filter(x => x.winner === 'you').length;
  console.log(`${level.name}: player side wins ${wins}/${r.length} computer-vs-computer games`);
}
