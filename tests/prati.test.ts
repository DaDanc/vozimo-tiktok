import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildPrati, estimate, withAudio } from '../src/prati/build.js';

const data = JSON.parse(readFileSync('data/prati.json', 'utf8')) as { id: string; car: 'audi' | 'bmw'; mistakes: number; steps: { key: string; mistake: boolean }[] }[];

describe('Prati bijeli auto', () => {
  it('data/prati.json odgovara generatoru (broj grešaka i dionice)', () => {
    for (const d of data) {
      const b = buildPrati(d.id, d.mistakes, d.car);
      expect(b.scenario.steps.map((s) => s.key)).toEqual(d.steps.map((s) => s.key));
      expect(b.scenario.steps.filter((s) => s.mistake).length).toBe(d.mistakes);
    }
  });

  it('svaka vožnja: bez sudara, video ≤ 25 s, Audi 1–3 i BMW 3–5 grešaka', () => {
    for (const d of data) {
      const b = buildPrati(d.id, d.mistakes, d.car); // baca grešku kod sudara
      expect(d.mistakes).toBeGreaterThanOrEqual(d.car === 'audi' ? 1 : 3);
      expect(d.mistakes).toBeLessThanOrEqual(d.car === 'audi' ? 3 : 5);
      const p = withAudio(b, estimate(b.hookText), estimate(b.ctaText));
      expect(p.durationInFrames / p.fps).toBeLessThanOrEqual(25);
    }
  });
});
