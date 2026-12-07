import type { Arm, Intersection, IntersectionType, Situation, Vehicle, VehicleType } from '../engine/types.js';
import type { Base } from './bases.js';

/** Determinističan PRNG (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hashStr = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
export function shuffle<T>(arr: T[], r: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const LAYOUT: Record<IntersectionType, [string, number][]> = {
  cross: [['S', 270], ['E', 0], ['N', 90], ['W', 180]],
  roundabout: [['S', 270], ['E', 0], ['N', 90], ['W', 180]],
  T: [['S', 270], ['E', 0], ['W', 180]],
  Y: [['S', 270], ['E', 30], ['W', 150]],
};

const ROT: Record<string, string> = { S: 'E', E: 'N', N: 'W', W: 'S' };
const rotId = (id: string, k: number) => {
  let x = id;
  for (let i = 0; i < k; i++) x = ROT[x] ?? x;
  return x;
};

export const COLORS = ['plavi', 'crveni', 'zeleni', 'žuti', 'bijeli', 'narančasti', 'ljubičasti', 'sivi'];
const GENERIC: VehicleType[] = ['auto', 'auto', 'auto', 'kamion', 'motor', 'bicikl'];
const EMERGENCY: VehicleType[] = ['hitna', 'policija', 'vatrogasci'];

export interface Variant {
  situation: Situation;
  /** Mapiranje id iz base → id vozila u situaciji. */
  expect: string;
  rotation: number;
}

export function buildVariant(base: Base, variantNo: number): Variant {
  const r = rng(hashStr(`${base.id}#${variantNo}`));
  const rotation = variantNo % 4;

  const arms: Arm[] = LAYOUT[base.type].map(([id, angle]) => {
    const o = base.arms?.[id] ?? {};
    return {
      id: rotId(id, rotation),
      angle: (angle + 90 * rotation) % 360,
      sign: o.sign ?? 'none',
      ...(o.light ? { light: o.light } : {}),
      ...(o.crosswalk ? { crosswalk: true } : {}),
      ...(o.tramTrack ? { tramTrack: true } : {}),
      ...(o.bikeLane ? { bikeLane: true } : {}),
    };
  });
  const intersection: Intersection = { type: base.type, arms };
  if (base.mainRoad) intersection.mainRoad = base.mainRoad.map((x) => rotId(x, rotation)) as [string, string];

  const colors = shuffle(COLORS, r);
  let ci = 0;
  const vehicles: Vehicle[] = base.vehicles.map((bv) => {
    let type: VehicleType;
    if (bv.type === 'E') type = EMERGENCY[Math.floor(r() * EMERGENCY.length)]!;
    else if (bv.type === 'tramvaj') type = 'tramvaj';
    else if (bv.type === 'bicikl') type = 'bicikl';
    else type = GENERIC[Math.floor(r() * GENERIC.length)]!;
    const v: Vehicle = {
      id: bv.id,
      type,
      color: type === 'hitna' || type === 'policija' || type === 'vatrogasci' ? 'interventno' : colors[ci++]!,
      arm: rotId(bv.arm, rotation),
      movement: bv.mv ?? 'straight',
      indicator: bv.mv === 'left' ? 'left' : bv.mv === 'right' ? 'right' : 'none',
    };
    if (bv.exit) v.exit = rotId(bv.exit, rotation);
    if (bv.ring) v.inRoundabout = true;
    if (bv.bikeLane) v.onBikeLane = true;
    if (bv.type === 'E') v.emergencySignals = true;
    return v;
  });
  // Kružni tok: smjer i žmigavac iz izlaza (žmigavac desno samo pri izlasku na sljedećem kraku)
  if (base.type === 'roundabout') {
    for (const v of vehicles) {
      v.movement = 'straight';
      const order = ['S', 'E', 'N', 'W'];
      const from = order.indexOf(v.arm);
      const to = order.indexOf(v.exit!);
      const steps = (to - from + 4) % 4;
      v.indicator = (v.inRoundabout ? steps === 0 : steps === 1) ? 'right' : 'none';
      v.movement = steps === 1 ? 'right' : steps === 2 ? 'straight' : 'left';
    }
  }
  const pedestrians = (base.peds ?? []).map((a) => ({ id: 'P', crossingArm: rotId(a, rotation) }));
  return { situation: { intersection, vehicles, pedestrians }, expect: base.expect, rotation };
}

export interface Expected {
  deadlock: boolean;
  groups: string[][];
  stopped: string[];
}
export function parseExpect(e: string): Expected {
  if (e.trim() === 'DEADLOCK') return { deadlock: true, groups: [], stopped: [] };
  const [order, stop] = e.split('~').map((x) => x.trim());
  const groups = order!.split('>').map((g) => g.split(',').map((x) => x.trim()).sort());
  const stopped = stop ? stop.split(',').map((x) => x.trim()).sort() : [];
  return { deadlock: false, groups, stopped };
}
