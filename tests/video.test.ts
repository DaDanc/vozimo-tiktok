import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Scenario } from '../src/scenarios/schema.js';
import { buildSignQuestions } from '../src/scenarios/signs.js';
import { bodyCircles, pointAt, sAt } from '../src/video/motion.js';
import { buildIntersectionProps, buildSignProps, estimateTts, pedPos, signSpoken, spokenTexts } from '../src/videoplan/build.js';

const scenarios: Scenario[] = JSON.parse(readFileSync('data/scenarios.json', 'utf8'));
/** Vidljivi dio scene (Scene.tsx VIEW = 145). */
const VIEW = 145;
const visible = (c: readonly number[]) => Math.abs(c[0]!) < VIEW + 10 && Math.abs(c[1]!) < VIEW + 10;

describe('animacija raskrižja', () => {
  for (const s of scenarios) {
    it(`${s.id}: vozila se ne preklapaju, svi koji prolaze izađu iz kadra, video ≤ 25 s`, () => {
      const p = buildIntersectionProps(s, estimateTts(spokenTexts(s, 3)), 3);
      const vs = p.scene!.vehicles;
      const peds = p.scene!.peds;
      const end = p.durationInFrames / p.fps;
      expect(end).toBeLessThanOrEqual(25);
      for (let t = 0; t < end; t += 1 / 15) {
        const circles = vs.map((v) => bodyCircles(v, t).filter((c) => visible(c.c)));
        for (let i = 0; i < vs.length; i++)
          for (let j = i + 1; j < vs.length; j++)
            for (const a of circles[i]!)
              for (const b of circles[j]!) {
                const d = Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]);
                if (d < a.r + b.r - 0.5) throw new Error(`${vs[i]!.label} i ${vs[j]!.label} se preklapaju u t=${t.toFixed(2)} s`);
              }
        for (const ped of peds) {
          const pp = pedPos(ped, t);
          for (let i = 0; i < vs.length; i++)
            for (const a of circles[i]!)
              if (Math.hypot(a.c[0] - pp[0], a.c[1] - pp[1]) < a.r + 5) throw new Error(`${vs[i]!.label} udara pješaka u t=${t.toFixed(2)} s`);
        }
      }
      for (const v of vs) {
        if (v.tGo === null) continue;
        const { p: pos } = pointAt(v.path, v.cum, sAt(v, end));
        expect(visible(pos), `${v.label} je još u kadru na kraju`).toBe(false);
      }
    });
  }
});

describe('format "Što znači ovaj znak?"', () => {
  for (const q of buildSignQuestions()) {
    it(`${q.id} (${q.code}): video ≤ 25 s, točan odgovor među ponuđenima`, () => {
      // zadnji pokušaj u scripts/render.ts: razina 2 i govor +15% (≈ 1,1× brže od +5%)
      const p = buildSignProps(q, estimateTts(signSpoken(q, 2), 1.1), [], 2);
      expect(p.durationInFrames / p.fps).toBeLessThanOrEqual(25);
      expect(q.options[q.correctIndex]).toBe(q.name);
      expect(new Set(q.options).size).toBe(3);
    });
  }
});
