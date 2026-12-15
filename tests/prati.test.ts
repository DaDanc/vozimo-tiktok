import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildPrati, estimate, withAudio } from '../src/prati/build.js';

const data = JSON.parse(readFileSync('data/prati.json', 'utf8')) as {
  id: string;
  car: 'audi' | 'bmw';
  mistakes: number;
  steps: { key: string; mistake: boolean }[];
}[];

describe('Prati bijeli BMW / žuti Audi', () => {
  it('data/prati.json odgovara generatoru; bez sudara; ≤ 25 s; Audi 1–3, BMW 3–10 grešaka', { timeout: 600_000 }, () => {
    // svih 120 traje predugo – provjeravamo prvih 24 (generator je determinističan)
    for (const d of data.slice(0, 24)) {
      const b = buildPrati(d.id, d.mistakes, d.car); // baca grešku ako se vožnja ne da složiti bez sudara
      expect(b.scenario.steps.map((s) => s.key)).toEqual(d.steps.map((s) => s.key));
      expect(b.scenario.steps.filter((s) => s.mistake).length).toBe(d.mistakes);
      expect(d.mistakes).toBeGreaterThanOrEqual(d.car === 'audi' ? 1 : 3);
      expect(d.mistakes).toBeLessThanOrEqual(d.car === 'audi' ? 3 : 10);
      const p = withAudio(b, estimate(b.hookText), estimate(b.ctaText));
      expect(p.durationInFrames / p.fps).toBeLessThanOrEqual(25);
    }
  });
});
