import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bmwWrongBlink, buildPrati, estimate, withAudio } from '../src/prati/build.js';

type Entry = { id: string; car: 'audi' | 'bmw'; mistakes: number; steps: { key: string; mistake: boolean; text: string }[]; answer: string };
const data = JSON.parse(readFileSync('data/prati.json', 'utf8')) as Entry[];
const used = JSON.parse(readFileSync('used.json', 'utf8')) as { objavljeno: { id: string }[] };
const usedIds = new Set(used.objavljeno.map((e) => e.id));
/** b001–b003 su objavljeni sa starim generatorom (BMW je tada ponekad dao žmigavac) */
const legacy = (d: Entry) => d.car === 'bmw' && Number(d.id.slice(1)) <= 3;
const signalStep = (k: string) => k.endsWith('-bez-zmigavca') || k.endsWith('-krivi-zmigavac');

describe('Prati žuti Audi / bijeli BMW', () => {
  it('data/prati.json odgovara generatoru; bez sudara; ≤ 25 s; Audi 1–3, BMW 4–8 grešaka; prvih 25 Audi i 25 BMW', { timeout: 600_000 }, () => {
    const audi = data.filter((d) => d.car === 'audi' && !usedIds.has(d.id)).slice(0, 25);
    const bmw = data.filter((d) => d.car === 'bmw' && !legacy(d) && !usedIds.has(d.id)).slice(0, 25);
    expect(audi).toHaveLength(25);
    expect(bmw).toHaveLength(25);
    for (const d of [...audi, ...bmw]) {
      const b = buildPrati(d.id, d.mistakes, d.car); // baca grešku ako se vožnja ne da složiti bez sudara
      expect(b.scenario.steps.map((s) => s.key)).toEqual(d.steps.map((s) => s.key));
      expect(b.scenario.steps.filter((s) => s.mistake).length).toBe(d.mistakes);
      expect(d.mistakes).toBeGreaterThanOrEqual(d.car === 'audi' ? 1 : 4);
      expect(d.mistakes).toBeLessThanOrEqual(d.car === 'audi' ? 3 : 8);
      // interni odgovor je točan: broj ❌ = broj grešaka
      expect((d.answer.match(/❌/g) ?? []).length).toBe(d.mistakes);
      expect(d.answer).toContain(`${d.mistakes} greš`);
      const p = withAudio(b, estimate(b.hookText), estimate(b.ctaText));
      expect(p.durationInFrames / p.fps).toBeLessThanOrEqual(25);
    }
  });

  it('BMW nikad nema ispravan žmigavac; krivi najviše jednom po videu, u svakom drugom videu; najviše jedna žmigavac-greška po manevru', { timeout: 600_000 }, () => {
    const bmw = data.filter((d) => d.car === 'bmw' && !legacy(d));
    expect(bmw.length).toBeGreaterThanOrEqual(50);
    let wrongVideos = 0;
    for (const d of bmw) {
      const b = buildPrati(d.id, d.mistakes, d.car);
      const hero = b.props.actors.find((a) => a.hero)!;
      const signals = hero.blinks.filter((x) => x.side !== 'both');
      // jedini žmigavac koji BMW ikad upali je krivi (suprotna strana od manevra)
      expect(signals.length).toBeLessThanOrEqual(1);
      if (signals.length) {
        expect(b.wrongBlink).toBeDefined();
        expect(signals[0]!.side).toBe(b.wrongBlink!.shown);
        expect(b.wrongBlink!.shown).not.toBe(b.wrongBlink!.intended);
        expect(signals[0]!.to - signals[0]!.from).toBeGreaterThanOrEqual(2.39); // jasno se vidi (≈ 2,4 s)
        expect(signals[0]!.from).toBeLessThan(b.props.endStart - 1);
      }
      expect(!!b.wrongBlink).toBe(bmwWrongBlink(d.id));
      if (b.wrongBlink) wrongVideos++;
      const steps = b.scenario.steps;
      expect(steps.filter((s) => s.key.endsWith('-krivi-zmigavac'))).toHaveLength(b.wrongBlink ? 1 : 0);
      // najviše jedna žmigavac-greška po manevru: dodatni korak (ključ manevra + nastavak) nikad uz manevar čija je greška već žmigavac
      for (let i = 1; i < steps.length; i++) {
        const prev = steps[i - 1]!.key;
        if (steps[i]!.key === `${prev}-bez-zmigavca` || steps[i]!.key === `${prev}-krivi-zmigavac`) expect(signalStep(prev)).toBe(false);
      }
      for (const s of steps.filter((s) => signalStep(s.key))) expect(s.mistake).toBe(true);
      // nijedan tekst ne tvrdi da je BMW dao žmigavac
      for (const s of steps) expect(s.text).not.toMatch(/sa žmigavcem|dao je žmigavac/);
    }
    expect(wrongVideos).toBe(Math.floor(bmw.length / 2));
  });
});
