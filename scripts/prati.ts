/**
 * Generira data/prati.json – vožnje formata „Prati bijeli auto“ (p001…) s točnim odgovorom za prvi komentar.
 *   npx tsx scripts/prati.ts [broj=30]
 */
import { writeFileSync } from 'node:fs';
import { answerText, buildPrati } from '../src/prati/build.js';

const N = Number(process.argv[2] ?? 30);
// raspored točnih odgovora (0–4) da se ne ponavlja isti broj
const TARGETS = [2, 1, 3, 2, 0, 3, 1, 4, 2, 1, 3, 2];
const out = Array.from({ length: N }, (_, i) => {
  const id = `p${String(i + 1).padStart(3, '0')}`;
  const b = buildPrati(id, TARGETS[i % TARGETS.length]!);
  return { id, mistakes: b.scenario.mistakes, steps: b.scenario.steps, answer: answerText(b.scenario) };
});
writeFileSync('data/prati.json', JSON.stringify(out, null, 1) + '\n');
console.log(`data/prati.json: ${out.length} vožnji`);
