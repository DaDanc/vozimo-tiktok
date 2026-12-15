/**
 * Kretanje u formatu „Prati bijeli auto“ – dijele ga Node skripta (izgradnja, provjere) i Remotion (crtanje).
 * Bez importa s ekstenzijama da radi i u webpacku.
 */
import type { Actor, Feature, Key } from './prati-types';

const smooth = (u: number) => u * u * (3 - 2 * u);

/** Položaj glumca u trenutku t: s, x i smjer (stupnjevi, 0 = prema gore, + = udesno). */
export function actorAt(a: Pick<Actor, 'keys' | 'heading'>, t: number): { s: number; x: number; v: number; heading: number } {
  const k = a.keys;
  if (!k.length) return { s: 0, x: 0, v: 0, heading: a.heading };
  if (t <= k[0]!.t) return { s: k[0]!.s, x: k[0]!.x, v: 0, heading: a.heading };
  const last = k[k.length - 1]!;
  if (t >= last.t) {
    const s = last.s + last.v * (t - last.t);
    return { s, x: last.x, v: last.v, heading: last.v < -1 ? 180 : a.heading };
  }
  let i = 0;
  while (i < k.length - 2 && k[i + 1]!.t <= t) i++;
  const p = k[i]!;
  const q = k[i + 1]!;
  const dt = q.t - p.t || 1e-6;
  const u = (t - p.t) / dt;
  // kubni Hermite za s
  const h00 = 2 * u ** 3 - 3 * u ** 2 + 1;
  const h10 = u ** 3 - 2 * u ** 2 + u;
  const h01 = -2 * u ** 3 + 3 * u ** 2;
  const h11 = u ** 3 - u ** 2;
  const s = h00 * p.s + h10 * dt * p.v + h01 * q.s + h11 * dt * q.v;
  const d00 = 6 * u ** 2 - 6 * u;
  const d10 = 3 * u ** 2 - 4 * u + 1;
  const d01 = -6 * u ** 2 + 6 * u;
  const d11 = 3 * u ** 2 - 2 * u;
  const v = (d00 * p.s + d10 * dt * p.v + d01 * q.s + d11 * dt * q.v) / dt;
  const x = p.x + (q.x - p.x) * smooth(u);
  const vx = ((q.x - p.x) * 6 * u * (1 - u)) / dt;
  const speed = Math.hypot(v, vx);
  let heading = a.heading;
  if (speed > 8) {
    // stvarni auto se pri prestrojavanju zakrene puno manje nego što bi dala putanja – prigušeno
    const raw = (Math.atan2(vx, v) * 180) / Math.PI;
    heading = Math.abs(raw) <= 90 ? raw * 0.45 : 180 + (((raw + 360) % 360) - 180) * 0.45;
  }
  // pješaci i vozila koja voze unatrag ne okreću se – smjer im je zadan
  return { s, x, v, heading };
}

/** Koji je pokazivač smjera upaljen (bez treptanja). */
export function blinkAt(a: Pick<Actor, 'blinks'>, t: number): 'left' | 'right' | 'both' | null {
  for (const b of a.blinks) if (t >= b.from && t < b.to) return b.side;
  return null;
}

/** Boja semafora u trenutku t. */
export function lightAt(f: Extract<Feature, { type: 'light' }>, t: number) {
  let c = f.changes[0]!.color;
  for (const ch of f.changes) if (t >= ch.t) c = ch.color;
  return c;
}

/** Krugovi koji pokrivaju tijelo vozila (provjera sudara). */
export function bodyCircles(a: Actor, t: number): { s: number; x: number; r: number }[] {
  const { s, x, heading } = actorAt(a, t);
  if (a.kind === 'pjesak') return [{ s, x, r: a.wid / 2 }];
  const r = a.wid / 2;
  const n = Math.max(2, Math.ceil(a.len / a.wid) + 1);
  const hx = Math.sin((heading * Math.PI) / 180);
  const hs = Math.cos((heading * Math.PI) / 180);
  const out: { s: number; x: number; r: number }[] = [];
  for (let i = 0; i < n; i++) {
    const k = -a.len / 2 + r + ((a.len - 2 * r) * i) / (n - 1);
    out.push({ s: s + hs * k, x: x + hx * k, r });
  }
  return out;
}
