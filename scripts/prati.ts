/**
 * Generira data/prati.json – vožnje formata „Prati bijeli auto“ (p001…) s točnim odgovorom za prvi komentar.
 *   npx tsx scripts/prati.ts [broj=30]
 */
import { writeFileSync } from 'node:fs';
import { answerText, buildPrati } from '../src/prati/build.js';

const N = Number(process.argv[2] ?? 30);
// raspored točnih odgovora (0–4) da se ne ponavlja isti broj
// a… = žuti Audi (1–3 greške), b… = bijeli BMW (3–5 grešaka), naizmjence
const TARGETS = { audi: [2, 1, 3, 1, 2, 3], bmw: [4, 3, 5, 4, 5, 3] } as const;
const out = Array.from({ length: N }, (_, i) => {
  const car = i % 2 ? 'bmw' : 'audi';
  const k = Math.floor(i / 2);
  const id = `${car[0]}${String(k + 1).padStart(3, '0')}`;
  const b = buildPrati(id, TARGETS[car][k % 6]!, car);
  return { id, car, mistakes: b.scenario.mistakes, steps: b.scenario.steps, answer: answerText(b.scenario) };
});
writeFileSync('data/prati.json', JSON.stringify(out, null, 1) + '\n');
console.log(`data/prati.json: ${out.length} vožnji`);
