/**
 * Kretanje vozila – dijeli ga Node skripta (raspored, provjera preklapanja) i Remotion (crtanje).
 * Bez importa s ekstenzijama da radi i u webpacku.
 */
import type { Pt, VVehicle } from './types';

export const easeOutCubic = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

/** Prijeđeni put (duljina luka) u trenutku t. */
export function sAt(v: Pick<VVehicle, 'sStop' | 'tEnter' | 'tArrive' | 'tGo' | 'vmax' | 'accel' | 'cum'>, t: number): number {
  const total = v.cum[v.cum.length - 1] ?? 0;
  if (t <= v.tEnter) return 0;
  if (t < v.tArrive) return v.sStop * easeOutCubic((t - v.tEnter) / (v.tArrive - v.tEnter));
  if (v.tGo === null || t <= v.tGo) return v.sStop;
  const dt = t - v.tGo;
  const tAcc = v.vmax / v.accel;
  const d = dt < tAcc ? 0.5 * v.accel * dt * dt : 0.5 * v.vmax * tAcc + v.vmax * (dt - tAcc);
  return Math.min(total, v.sStop + d);
}

/** Točka i smjer (u stupnjevima, matematički) na duljini luka s. */
export function pointAt(path: Pt[], cum: number[], s: number): { p: Pt; heading: number } {
  if (path.length < 2) return { p: path[0] ?? [0, 0], heading: 0 };
  let lo = 0;
  let hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid]! <= s) lo = mid;
    else hi = mid;
  }
  const a = path[lo]!;
  const b = path[hi]!;
  const seg = cum[hi]! - cum[lo]! || 1;
  const f = Math.min(1, Math.max(0, (s - cum[lo]!) / seg));
  const p: Pt = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  // smjer: gledaj malo naprijed/natrag radi glatkoće
  const back = pointRaw(path, cum, Math.max(0, s - 4));
  const fwd = pointRaw(path, cum, Math.min(cum[cum.length - 1]!, s + 4));
  const heading = (Math.atan2(fwd[1] - back[1], fwd[0] - back[0]) * 180) / Math.PI;
  return { p, heading };
}

function pointRaw(path: Pt[], cum: number[], s: number): Pt {
  let i = 1;
  while (i < cum.length - 1 && cum[i]! < s) i++;
  const a = path[i - 1]!;
  const b = path[i]!;
  const seg = cum[i]! - cum[i - 1]! || 1;
  const f = Math.min(1, Math.max(0, (s - cum[i - 1]!) / seg));
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

export function cumulative(path: Pt[]): number[] {
  const c = [0];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    c.push(c[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return c;
}

/** Krugovi koji pokrivaju tijelo vozila (za provjeru preklapanja). */
export function bodyCircles(v: VVehicle, t: number): { c: Pt; r: number }[] {
  const { p, heading } = pointAt(v.path, v.cum, sAt(v, t));
  const r = v.wid / 2 + 1;
  const n = Math.max(2, Math.ceil(v.len / v.wid) + 1);
  const hx = Math.cos((heading * Math.PI) / 180);
  const hy = Math.sin((heading * Math.PI) / 180);
  const out: { c: Pt; r: number }[] = [];
  for (let i = 0; i < n; i++) {
    const k = -v.len / 2 + r + ((v.len - 2 * r) * i) / (n - 1);
    out.push({ c: [p[0] + hx * k, p[1] + hy * k], r });
  }
  return out;
}
