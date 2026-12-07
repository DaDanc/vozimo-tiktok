import type { Arm, Intersection, Movement, Vehicle } from './types.js';

/**
 * Topološki model raskrižja: svaki krak ima ulaznu i izlaznu točku na kružnici oko raskrižja
 * (desni promet: ulazna traka je desno od vozača koji ulazi, tj. na kutu kraka + DELTA).
 * Putanja vozila je tetiva od ulazne točke do izlazne točke; dvije putanje su u sukobu ako
 * se tetive sijeku ili završavaju u istoj izlaznoj traci.
 */
export const DELTA = 12;

export const norm = (a: number): number => ((a % 360) + 360) % 360;

/** Kut u (-180, 180]. */
export const signed = (a: number): number => {
  const n = norm(a);
  return n > 180 ? n - 360 : n;
};

export const entryPoint = (arm: Arm): number => norm(arm.angle + DELTA);
export const exitPoint = (arm: Arm): number => norm(arm.angle - DELTA);

/** Je li x strogo unutar luka od `from` do `to` u pozitivnom smjeru (suprotno kazaljci). */
export function inOpenArc(x: number, from: number, to: number): boolean {
  const d = norm(x - from);
  const span = norm(to - from);
  return d > 0 && d < span;
}

export function chordsCross(a1: number, b1: number, a2: number, b2: number): boolean {
  if (a1 === a2 || a1 === b2 || b1 === a2 || b1 === b2) return false;
  return inOpenArc(a2, a1, b1) !== inOpenArc(b2, a1, b1);
}

export type Side = 'right' | 'left' | 'opposite';

/** Gdje je krak `other` u odnosu na vozača koji dolazi s kraka `me`. */
export function sideOf(me: Arm, other: Arm): Side {
  const r = norm(other.angle - me.angle);
  if (r >= 150 && r <= 210) return 'opposite';
  return r < 150 ? 'right' : 'left';
}

/** Skretanje s kraka `from` na krak `to`: pozitivno = lijevo, negativno = desno. */
export function turnAngle(from: Arm, to: Arm): number {
  return signed(to.angle - (from.angle + 180));
}

export function movementOf(from: Arm, to: Arm): Movement | null {
  const t = turnAngle(from, to);
  if (Math.abs(t) < 30) return 'straight';
  if (t >= 30 && t <= 150) return 'left';
  if (t <= -30 && t >= -150) return 'right';
  return null; // polukružno okretanje – ne podržavamo
}

export function armById(ix: Intersection, id: string): Arm {
  const a = ix.arms.find((x) => x.id === id);
  if (!a) throw new Error(`Nepoznat krak: ${id}`);
  return a;
}

/** Izlazni krak vozila (eksplicitan ili izveden iz smjera kretanja). */
export function resolveExit(ix: Intersection, v: Vehicle): Arm | null {
  if (v.exit) return armById(ix, v.exit);
  const from = armById(ix, v.arm);
  const candidates = ix.arms.filter((a) => a.id !== from.id && movementOf(from, a) === v.movement);
  return candidates.length === 1 ? candidates[0]! : null;
}

/** Kružni tok: vozilo u toku nalazi se malo prije ulaza kraka `arm` i kreće se suprotno kazaljci. */
export const RING_OFFSET = 30;
export function ringArc(ix: Intersection, v: Vehicle): [number, number] {
  const arm = armById(ix, v.arm);
  const exit = resolveExit(ix, v)!;
  const start = v.inRoundabout ? norm(arm.angle - RING_OFFSET) : entryPoint(arm);
  return [start, exitPoint(exit)];
}
