/**
 * Generira data/prati.json – vožnje formata „Prati bijeli auto“ (p001…) s točnim odgovorom za prvi komentar.
 *   npx tsx scripts/prati.ts [broj=30]
 */
import { writeFileSync } from 'node:fs';
import { answerText, buildPrati } from '../src/prati/build.js';

const N = Number(process.argv[2] ?? 30);
// raspored točnih odgovora (0–4) da se ne ponavlja isti broj
// a… = žuti Audi (1–3 greške), b… = bijeli BMW (4–10 grešaka), naizmjence
const TARGETS = { audi: [2, 1, 3, 1, 2, 3], bmw: [5, 4, 7, 6, 8, 5] } as const;
const out = Array.from({ length: N }, (_, i) => {
  const car = i % 2 ? 'bmw' : 'audi';
  const k = Math.floor(i / 2);
  // a001/b001 su objavljeni sa starijom verzijom generatora – nova serija kreće od 002
  const id = `${car[0]}${String(k + 2).padStart(3, '0')}`;
  const want = TARGETS[car][k % 6]!;
  let b;
  for (const t of [want, want - 1, want + 1]) {
    try {
      b = buildPrati(id, t, car);
      break;
    } catch {
      /* probaj susjedni broj grešaka */
    }
  }
  if (!b) throw new Error(`${id}: ne mogu složiti vožnju`);
  return { id, car, mistakes: b.scenario.mistakes, steps: b.scenario.steps, answer: answerText(b.scenario) };
});
writeFileSync('data/prati.json', JSON.stringify(out, null, 1) + '\n');
console.log(`data/prati.json: ${out.length} vožnji`);
