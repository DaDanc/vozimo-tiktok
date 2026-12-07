import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { solve } from '../src/engine/engine.js';
import { chordsCross, entryPoint, exitPoint, sideOf } from '../src/engine/geometry.js';
import type { Arm, Situation, Vehicle } from '../src/engine/types.js';
import { BASES } from '../src/scenarios/bases.js';
import { buildVariant, parseExpect } from '../src/scenarios/build.js';
import type { Scenario } from '../src/scenarios/schema.js';

const cross = (over: Record<string, Partial<Arm>> = {}): Arm[] =>
  ([['S', 270], ['E', 0], ['N', 90], ['W', 180]] as const).map(([id, angle]) => ({
    id,
    angle,
    sign: 'none',
    ...over[id],
  }));
const veh = (id: string, arm: string, movement: Vehicle['movement'], extra: Partial<Vehicle> = {}): Vehicle => ({
  id,
  type: 'auto',
  color: 'plavi',
  arm,
  movement,
  indicator: 'none',
  ...extra,
});
const sit = (arms: Arm[], vehicles: Vehicle[], extra: Partial<Situation> = {}): Situation => ({
  intersection: { type: 'cross', arms },
  vehicles,
  pedestrians: [],
  ...extra,
});
const groups = (s: Situation) => {
  const r = solve(s);
  if (r.status !== 'ok') return r.status;
  return r.groups.map((g) => [...g].sort().join(',')).join('>');
};

describe('geometrija', () => {
  const arms = cross();
  const [S, E, N, W] = arms as [Arm, Arm, Arm, Arm];
  it('desna strana: za vozilo s juga je istok desno, zapad lijevo, sjever nasuprot', () => {
    expect(sideOf(S, E)).toBe('right');
    expect(sideOf(S, W)).toBe('left');
    expect(sideOf(S, N)).toBe('opposite');
    expect(sideOf(W, S)).toBe('right');
  });
  it('dva lijeva skretanja iz suprotnih smjerova se ne sijeku (čl. 63/3)', () => {
    expect(chordsCross(entryPoint(S), exitPoint(W), entryPoint(N), exitPoint(E))).toBe(false);
  });
  it('ravno + ravno iz suprotnih smjerova se ne sijeku, poprečno se sijeku', () => {
    expect(chordsCross(entryPoint(S), exitPoint(N), entryPoint(N), exitPoint(S))).toBe(false);
    expect(chordsCross(entryPoint(S), exitPoint(N), entryPoint(E), exitPoint(W))).toBe(true);
  });
});

describe('pravila', () => {
  it('čl. 57/1 – desna strana', () => {
    expect(groups(sit(cross(), [veh('A', 'S', 'straight'), veh('B', 'E', 'straight')]))).toBe('B>A');
  });
  it('čl. 57/2 – lijevo propušta ravno iz suprotnog smjera', () => {
    expect(groups(sit(cross(), [veh('A', 'S', 'left'), veh('B', 'N', 'straight')]))).toBe('B>A');
  });
  it('čl. 57/3 – tramvaj s lijeva ima prednost', () => {
    const arms = cross({ W: { tramTrack: true }, E: { tramTrack: true } });
    expect(groups(sit(arms, [veh('T', 'W', 'straight', { type: 'tramvaj' }), veh('B', 'S', 'straight')]))).toBe('T>B');
  });
  it('čl. 57/3 iznimka – tramvaj sa znakom B01 propušta glavnu cestu', () => {
    const arms = cross({
      W: { tramTrack: true, sign: 'B01' },
      E: { tramTrack: true, sign: 'B01' },
      N: { sign: 'C06' },
      S: { sign: 'C06' },
    });
    expect(groups(sit(arms, [veh('T', 'W', 'straight', { type: 'tramvaj' }), veh('B', 'S', 'straight')]))).toBe('B>T');
  });
  it('B01/B02 – sporedna propušta glavnu', () => {
    const arms = cross({ N: { sign: 'B02' }, S: { sign: 'B02' }, E: { sign: 'C06' }, W: { sign: 'C06' } });
    expect(groups(sit(arms, [veh('A', 'N', 'straight'), veh('B', 'E', 'straight')]))).toBe('B>A');
  });
  it('interventno vozilo s rotirkom i sirenom prolazi prvo', () => {
    expect(
      groups(sit(cross(), [veh('H', 'S', 'straight', { type: 'hitna', emergencySignals: true }), veh('B', 'E', 'straight')])),
    ).toBe('H>B');
  });
  it('aktivni semafor je ispred znakova (čl. 34/2): B01 na zelenom kraku se ignorira', () => {
    const arms = cross({
      S: { sign: 'B01', light: 'green' },
      N: { sign: 'B01', light: 'green' },
      E: { sign: 'C06', light: 'red' },
      W: { sign: 'C06', light: 'red' },
    });
    const r = solve(sit(arms, [veh('A', 'S', 'straight'), veh('B', 'E', 'straight')]));
    expect(r.status).toBe('ok');
    if (r.status === 'ok') {
      expect(r.groups).toEqual([['A']]);
      expect(r.stopped).toEqual(['B']);
    }
  });
  it('žuto trepćuće – vrijede znakovi', () => {
    const arms = cross({
      S: { sign: 'B01', light: 'yellow_flashing' },
      N: { sign: 'B01', light: 'yellow_flashing' },
      E: { sign: 'C06', light: 'yellow_flashing' },
      W: { sign: 'C06', light: 'yellow_flashing' },
    });
    expect(groups(sit(arms, [veh('A', 'S', 'straight'), veh('B', 'W', 'straight')]))).toBe('B>A');
  });
  it('pješaci na prijelazu imaju prednost pred vozilom koje skreće (čl. 134/1)', () => {
    const arms = cross({ E: { crosswalk: true } });
    expect(groups(sit(arms, [veh('A', 'S', 'right'), veh('B', 'N', 'straight')], { pedestrians: [{ id: 'P', crossingArm: 'E' }] }))).toBe(
      'B,P>A',
    );
  });
  it('četiri vozila ravno na jednakim cestama – nema rješenja', () => {
    expect(
      groups(sit(cross(), [veh('A', 'S', 'straight'), veh('B', 'E', 'straight'), veh('C', 'N', 'straight'), veh('D', 'W', 'straight')])),
    ).toBe('deadlock');
  });
});

describe('nepodržano (ide na popis za provjeru)', () => {
  it('kružni tok bez B01 na ulazima', () => {
    const s: Situation = {
      intersection: { type: 'roundabout', arms: cross() },
      vehicles: [veh('R', 'S', 'straight', { exit: 'E', inRoundabout: true }), veh('A', 'S', 'straight', { exit: 'N' })],
      pedestrians: [],
    };
    expect(solve(s).status).toBe('unsupported');
  });
  it('interventno vozilo na aktivnom semaforu', () => {
    const arms = cross({ S: { light: 'green' }, N: { light: 'green' }, E: { light: 'red' }, W: { light: 'red' } });
    expect(
      solve(sit(arms, [veh('H', 'E', 'straight', { type: 'hitna', emergencySignals: true }), veh('A', 'S', 'straight')])).status,
    ).toBe('unsupported');
  });
  it('pješaci preko kraka koji ima zeleno', () => {
    const arms = cross({ S: { light: 'green', crosswalk: true }, N: { light: 'green' }, E: { light: 'red' }, W: { light: 'red' } });
    expect(
      solve(sit(arms, [veh('A', 'N', 'straight'), veh('B', 'S', 'right')], { pedestrians: [{ id: 'P', crossingArm: 'S' }] })).status,
    ).toBe('unsupported');
  });
  it('zeleno za krakove koji se križaju', () => {
    const arms = cross({ S: { light: 'green' }, E: { light: 'green' }, N: { light: 'red' }, W: { light: 'red' } });
    expect(solve(sit(arms, [veh('A', 'S', 'straight'), veh('B', 'E', 'straight')])).status).toBe('unsupported');
  });
});

describe('ručno izvedeni odgovori (bases.ts) = rule engine, u svim rotacijama', () => {
  for (const base of BASES) {
    it(base.id, () => {
      for (let n = 0; n < 4; n++) {
        const v = buildVariant(base, n);
        const exp = parseExpect(v.expect);
        const r = solve(v.situation);
        if (exp.deadlock) {
          expect(r.status).toBe('deadlock');
          continue;
        }
        expect(r.status, JSON.stringify(r)).toBe('ok');
        if (r.status !== 'ok') return;
        expect(r.groups.map((g) => [...g].sort())).toEqual(exp.groups);
        expect([...r.stopped].sort()).toEqual(exp.stopped);
      }
    });
  }
});

describe('data/scenarios.json', () => {
  const scenarios: Scenario[] = JSON.parse(readFileSync('data/scenarios.json', 'utf8'));
  it('ima 120 scenarija s jedinstvenim id-om, poredanih od lakših prema težima', () => {
    expect(scenarios).toHaveLength(120);
    expect(new Set(scenarios.map((s) => s.id)).size).toBe(120);
    for (let i = 1; i < scenarios.length; i++)
      expect(scenarios[i]!.difficulty).toBeGreaterThanOrEqual(scenarios[i - 1]!.difficulty);
  });
  it('svaki odgovor u JSON-u se poklapa s engineom i ponuđenim odgovorom', () => {
    for (const s of scenarios) {
      const r = solve({ intersection: s.intersection, vehicles: s.vehicles, pedestrians: s.pedestrians });
      expect(r.status).toBe('ok');
      if (r.status !== 'ok') continue;
      expect(r.groups.map((g) => [...g].sort())).toEqual(s.answer.groups);
      expect(s.options).toHaveLength(3);
      expect(new Set(s.options).size).toBe(3);
      expect(s.options[s.correctIndex]).toBe(s.answer.text);
      expect(s.explanation.length).toBeGreaterThan(20);
      expect(s.articles.length).toBeGreaterThan(0);
    }
  });
});

describe('data/approved.json', () => {
  it('sadrži samo postojeće scenarije i pitanja o znakovima', () => {
    const ids = new Set([
      ...(JSON.parse(readFileSync('data/scenarios.json', 'utf8')) as Scenario[]).map((s) => s.id),
      ...(JSON.parse(readFileSync('data/signs.json', 'utf8')) as { id: string }[]).map((s) => s.id),
    ]);
    const a = JSON.parse(readFileSync('data/approved.json', 'utf8')) as { approved: string[]; rejected: string[] };
    for (const id of [...a.approved, ...a.rejected]) expect(ids.has(id), id).toBe(true);
  });
});
