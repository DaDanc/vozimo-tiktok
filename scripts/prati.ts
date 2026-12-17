/**
 * Generira data/prati.json – vožnje formata „Prati žuti Audi / bijeli BMW“ s internim odgovorom (broj grešaka
 * i obrazloženje). Odgovor se NE objavljuje (ni u videu, ni u opisu, ni u komentaru) – služi samo za provjeru.
 *   npx tsx scripts/prati.ts [broj=120]
 * Postojeće vožnje se ne mijenjaju: Audi i sve što je već u used.json ostaje kako jest; ponovno se slažu samo
 * BMW vožnje koje još nisu objavljene ni zakazane (i nove do zadanog broja).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { answerText, buildPrati } from '../src/prati/build.js';

type Entry = { id: string; car: 'audi' | 'bmw'; mistakes: number; steps: unknown[]; answer: string };
const N = Number(process.argv[2] ?? 120);
// raspored točnih odgovora da se ne ponavlja isti broj; Audi 1–3, BMW 4–8
const TARGETS = { audi: [2, 1, 3, 1, 2, 3], bmw: [5, 4, 7, 6, 8, 5] } as const;
const LIMITS = { audi: [1, 3], bmw: [4, 8] } as const;
const old: Entry[] = existsSync('data/prati.json') ? JSON.parse(readFileSync('data/prati.json', 'utf8')) : [];
const used = JSON.parse(readFileSync('used.json', 'utf8')) as { objavljeno: { id: string }[]; preskoceno: { id: string }[] };
const usedIds = new Set([...used.objavljeno.map((e) => e.id), ...used.preskoceno.map((e) => e.id)]);

const out = Array.from({ length: N }, (_, i): Entry => {
  const car = i % 2 ? 'bmw' : 'audi';
  const k = Math.floor(i / 2);
  // a001/b001 su objavljeni sa starijom verzijom generatora – serija kreće od 002
  const id = `${car[0]}${String(k + 2).padStart(3, '0')}`;
  const prev = old.find((x) => x.id === id);
  if (prev && (car === 'audi' || usedIds.has(id))) return prev;
  const want = TARGETS[car][k % 6]!;
  const [lo, hi] = LIMITS[car];
  let b;
  for (const t of [want, want - 1, want + 1].filter((t) => t >= lo && t <= hi)) {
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
