/** Putanje vozila u svjetskim koordinatama (iste kao skica u review.html; y prema gore). */
import { armById, resolveExit } from '../engine/geometry.js';
import type { Arm, Intersection, Vehicle } from '../engine/types.js';
import type { Pt } from '../video/types';

export const LANE_OFF = 12; // središte prometne trake od osi ceste
export const BIKE_OFF = 36;
export const MOUTH = 46; // rub raskrižja (bez kružnog toka)
export const RING_R = 74; // polumjer vožnje u kružnom toku
export const RB_STOP = 104; // crta ulaska u kružni tok
export const FAR = 300;

const rad = (d: number) => (d * Math.PI) / 180;
export const P = (r: number, deg: number): Pt => [r * Math.cos(rad(deg)), r * Math.sin(rad(deg))];
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
export const inLane = (arm: Arm, r: number, off = LANE_OFF) => add(P(r, arm.angle), P(off, arm.angle + 90));
export const outLane = (arm: Arm, r: number, off = LANE_OFF) => add(P(r, arm.angle), P(off, arm.angle - 90));

/** Udaljenost prednjeg branika od središta kad vozilo stoji na crti zaustavljanja. */
export function stopFront(arm: Arm, ix: Intersection): number {
  if (ix.type === 'roundabout') return RB_STOP;
  if (arm.crosswalk) return MOUTH + 28;
  if (arm.light || arm.sign === 'B01' || arm.sign === 'B02') return MOUTH + 8;
  return MOUTH + 4;
}

function line(a: Pt, b: Pt, step = 3): Pt[] {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
  return Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as Pt);
}
function quad(a: Pt, c: Pt, b: Pt, n = 28): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]] as Pt;
  });
}
/** Catmull-Rom kroz zadane točke. */
function catmull(pts: Pt[], per = 10): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[Math.min(pts.length - 1, i + 2)]!;
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]!);
  return out;
}

function lineIntersect(p1: Pt, d1: Pt, p2: Pt, d2: Pt): Pt | null {
  const det = d1[0] * -d2[1] - d1[1] * -d2[0];
  if (Math.abs(det) < 1e-6) return null;
  const k = ((p2[0] - p1[0]) * -d2[1] - (p2[1] - p1[1]) * -d2[0]) / det;
  return [p1[0] + d1[0] * k, p1[1] + d1[1] * k];
}

const dedupe = (pts: Pt[]) => pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]) > 0.01);

/**
 * Putanja vozila: od ulaska u kadar, kroz crtu zaustavljanja, kroz raskrižje, do izlaska iz kadra.
 * Vraća i duljinu luka do točke zaustavljanja (središte vozila) i do točke "raskrižje oslobođeno".
 */
export function vehiclePath(ix: Intersection, v: Vehicle, len: number): { path: Pt[]; stopCenterR: number; clearIndex: number } {
  const from = armById(ix, v.arm);
  const to = resolveExit(ix, v)!;
  const off = v.onBikeLane ? BIKE_OFF : LANE_OFF;

  if (ix.type === 'roundabout') {
    let a0 = v.inRoundabout ? from.angle - 30 : from.angle + 24;
    let a1 = to.angle - 24;
    while (a1 <= a0 + 5) a1 += 360;
    const ring: Pt[] = [];
    for (let a = a0; a <= a1; a += 12) ring.push(P(RING_R, a));
    ring.push(P(RING_R, a1));
    const tail = [outLane(to, 100), outLane(to, 130), outLane(to, FAR)];
    if (v.inRoundabout) {
      const path = dedupe(catmull([...ring, ...tail], 8));
      return { path, stopCenterR: 0, clearIndex: path.length - 1 };
    }
    const stopC = RB_STOP + len / 2;
    const head = [inLane(from, FAR), inLane(from, stopC), inLane(from, 100)];
    const pts = dedupe([...line(head[0]!, head[1]!), ...catmull([head[1]!, head[2]!, ...ring, ...tail], 8).slice(1)]);
    return { path: pts, stopCenterR: stopC, clearIndex: pts.length - 1 };
  }

  const stopC = stopFront(from, ix) + len / 2;
  const a = inLane(from, MOUTH, off);
  const b = outLane(to, MOUTH, off);
  let turn: Pt[];
  if (v.movement === 'straight') turn = line(a, b);
  else {
    const c = lineIntersect(a, P(1, from.angle + 180), b, P(1, to.angle)) ?? [0, 0];
    // lijevo skretanje: kontrolna točka bliže središtu → vozila iz suprotnih smjerova se mimoilaze desnim stranama
    const ctrl: Pt = v.movement === 'left' ? [c[0] * 0.3, c[1] * 0.3] : c;
    turn = quad(a, ctrl, b);
  }
  const head = line(inLane(from, FAR, off), a);
  const tail = line(b, outLane(to, FAR, off));
  const path = dedupe([...head, ...turn.slice(1), ...tail.slice(1)]);
  // "oslobođeno": stražnji kraj vozila je izašao iz raskrižja
  const clearR = MOUTH + len + 6;
  const exitStart = head.length + turn.length - 2;
  let clearIndex = exitStart;
  for (let i = exitStart; i < path.length; i++) {
    const p = path[i]!;
    if (Math.hypot(p[0], p[1]) >= clearR) {
      clearIndex = i;
      break;
    }
  }
  return { path, stopCenterR: stopC, clearIndex };
}
