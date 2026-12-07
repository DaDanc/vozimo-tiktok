/**
 * Generira data/scenarios.json (120 validiranih scenarija), data/signs.json (pitanja o znakovima),
 * data/rejected.json i review/review.html.
 * Pokretanje: npm run generate
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { solve } from '../src/engine/engine.js';
import { LAW, type RuleId } from '../src/engine/law.js';
import { BASES } from '../src/scenarios/bases.js';
import { buildVariant, hashStr, parseExpect, rng } from '../src/scenarios/build.js';
import { answerText, articlesOf, explain, makeOptions } from '../src/scenarios/text.js';
import type { Scenario, Rejected } from '../src/scenarios/schema.js';
import { renderReview } from '../src/review/render.js';
import { buildSignQuestions } from '../src/scenarios/signs.js';

const TARGET = 120;
const VARIANTS_PER_BASE = 4;
const QUESTION = 'Kojim redoslijedom prolaze?';

const sameGroups = (a: string[][], b: string[][]) =>
  JSON.stringify(a.map((g) => [...g].sort())) === JSON.stringify(b.map((g) => [...g].sort()));

const valid = new Map<string, Omit<Scenario, 'id'>[]>();
const rejected: Rejected[] = [];

for (const base of BASES) {
  for (let n = 0; n < VARIANTS_PER_BASE; n++) {
    const variant = buildVariant(base, n);
    const s = variant.situation;
    const exp = parseExpect(variant.expect);
    const res = solve(s);
    const ref = `${base.id}#${n}`;
    const reject = (reason: string) =>
      rejected.push({ ref, baseId: base.id, topic: base.topic, reason, expected: base.expect, situation: s, engine: res });

    if (res.status === 'unsupported') {
      reject(`Engine ne podržava situaciju: ${res.reason}`);
      continue;
    }
    if (res.status === 'deadlock') {
      reject(
        exp.deadlock
          ? 'Pravila ne daju redoslijed (kružno propuštanje). ZSPC ne propisuje „sporazumijevanje“ – ne objavljuje se dok se ne provjeri.'
          : `NEPOKLAPANJE: ručni odgovor "${base.expect}", engine: nema rješenja.`,
      );
      continue;
    }
    if (exp.deadlock) {
      reject(`NEPOKLAPANJE: ručni odgovor DEADLOCK, engine: ${JSON.stringify(res.groups)}.`);
      continue;
    }
    if (!sameGroups(exp.groups, res.groups) || JSON.stringify(exp.stopped) !== JSON.stringify([...res.stopped].sort())) {
      reject(
        `NEPOKLAPANJE: ručni odgovor "${base.expect}", engine ${JSON.stringify(res.groups)} stoje ${JSON.stringify(res.stopped)}.`,
      );
      continue;
    }

    const r = rng(hashStr(ref + ':opts'));
    const { options, correctIndex } = makeOptions(s, exp.groups, exp.stopped, r);
    const rules = new Set<RuleId>([...res.edges.flatMap((e) => e.rules), ...res.notes]);
    const scen: Omit<Scenario, 'id'> = {
      ref,
      baseId: base.id,
      topic: base.topic,
      difficulty: base.difficulty,
      format: 'raskrizje',
      ...s,
      question: QUESTION,
      options,
      correctIndex,
      answer: { groups: exp.groups, stopped: exp.stopped, text: answerText(s, exp.groups, exp.stopped) },
      explanation: explain(s, res),
      articles: articlesOf(res),
      citations: [...rules].map((id) => ({ rule: id, source: LAW[id].source })),
      engine: { groups: res.groups, stopped: res.stopped, edges: res.edges, notes: res.notes },
    };
    if (!valid.has(base.id)) valid.set(base.id, []);
    valid.get(base.id)!.push(scen);
  }
}

// Odabir: krug po krug kroz osnovne situacije; u kasnijim krugovima prednost težima.
const chosen: Omit<Scenario, 'id'>[] = [];
const byBase = [...valid.entries()];
for (let round = 0; chosen.length < TARGET && round < VARIANTS_PER_BASE; round++) {
  const order = round < 2 ? byBase : [...byBase].reverse();
  for (const [, list] of order) {
    if (chosen.length >= TARGET) break;
    if (list[round]) chosen.push(list[round]!);
  }
}
if (chosen.length < TARGET) throw new Error(`Samo ${chosen.length} valjanih scenarija, treba ${TARGET}.`);

// Sortiraj po težini; unutar iste težine izbjegavaj istu temu dvaput zaredom.
chosen.sort((a, b) => a.difficulty - b.difficulty || a.ref.localeCompare(b.ref));
const ordered: typeof chosen = [];
for (let d = 1; d <= 5; d++) {
  const bucket = chosen.filter((c) => c.difficulty === d);
  while (bucket.length) {
    const last = ordered.at(-1)?.topic;
    const idx = Math.max(0, bucket.findIndex((c) => c.topic !== last));
    ordered.push(bucket.splice(idx, 1)[0]!);
  }
}
const scenarios: Scenario[] = ordered.map((s, i) => ({ id: `s${String(i + 1).padStart(3, '0')}`, ...s }));

mkdirSync('data', { recursive: true });
mkdirSync('review', { recursive: true });
writeFileSync('data/scenarios.json', JSON.stringify(scenarios, null, 2) + '\n');
writeFileSync('data/rejected.json', JSON.stringify(rejected, null, 2) + '\n');
const signs = buildSignQuestions();
writeFileSync('data/signs.json', JSON.stringify(signs, null, 2) + '\n');
writeFileSync('review/review.html', renderReview(scenarios, rejected, signs));

const mismatches = rejected.filter((r) => r.reason.startsWith('NEPOKLAPANJE'));
console.log(`Scenariji: ${scenarios.length}, odbijeni: ${rejected.length} (nepoklapanja: ${mismatches.length})`);
const perDiff = [1, 2, 3, 4, 5].map((d) => `${d}:${scenarios.filter((s) => s.difficulty === d).length}`);
console.log(`Po težini: ${perDiff.join(' ')}`);
console.log(`Pitanja o znakovima: ${signs.length}`);
for (const m of mismatches) console.log(`  ✗ ${m.ref}: ${m.reason}`);
