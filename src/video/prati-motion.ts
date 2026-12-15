/**
 * Kretanje u formatu „Prati bijeli auto“ – dijele ga Node skripta (izgradnja, provjere) i Remotion (crtanje).
 * Bez importa s ekstenzijama da radi i u webpacku.
 */
import type { Actor, Feature, Frame, Key, Pt } from './prati-types';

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

// ---------------------------------------------------------------- svijet (okviri, putanje)

const RC = 540; // ROAD_C (bez importa vrijednosti radi kružnih ovisnosti)
const cumCache = new WeakMap<Pt[], number[]>();
export function trackCum(track: Pt[]): number[] {
  let c = cumCache.get(track);
  if (!c) {
    c = [0];
    for (let i = 1; i < track.length; i++) c.push(c[i - 1]! + Math.hypot(track[i]![0] - track[i - 1]![0], track[i]![1] - track[i - 1]![1]));
    cumCache.set(track, c);
  }
  return c;
}

const segAng = (a: Pt, b: Pt) => (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI;
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
/** Kut u vrhu putanje: sredina susjednih segmenata (na povratku unatrag – kut dolaznog segmenta). */
function vertexAng(track: Pt[], j: number, own: number): number {
  const n = track.length;
  if (j <= 0 || j >= n - 1) return own;
  const a = segAng(track[j - 1]!, track[j]!);
  const b = segAng(track[j]!, track[j + 1]!);
  const d = wrap(b - a);
  // vrh gdje auto mijenja smjer (vožnja unatrag): svaki segment zadržava svoj kut
  return Math.abs(d) > 120 ? own : a + d / 2;
}

/** Točka i smjer (stupnjevi od sjevera, u smjeru kazaljke) na putanji za duljinu s; smjer se glatko mijenja između vrhova. */
export function trackAt(track: Pt[], s: number): { x: number; y: number; ang: number } {
  const c = trackCum(track);
  const n = track.length;
  let i = 1;
  if (s >= c[n - 1]!) i = n - 1;
  else if (s > 0) while (i < n - 1 && c[i]! < s) i++;
  const a = track[i - 1]!;
  const b = track[i]!;
  const seg = c[i]! - c[i - 1]! || 1;
  const f = (s - c[i - 1]!) / seg;
  let ang: number;
  if (f <= 0 || f >= 1) ang = segAng(a, b);
  else {
    // glatki prijelaz kuta samo u kratkim segmentima (zavoji); dugi ravni dijelovi zadržavaju svoj smjer
    const own = segAng(a, b);
    const a0 = seg < 120 ? vertexAng(track, i - 1, own) : own;
    const a1 = seg < 120 ? vertexAng(track, i, own) : own;
    ang = a0 + wrap(a1 - a0) * f;
  }
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, ang };
}

/** Smjer kamere: smjer putanje bijelog auta (bez zakretanja pri prestrojavanju), glatko kroz vrijeme. */
export function cameraAngle(hero: Actor, t: number): number {
  let sx = 0;
  let sy = 0;
  // široki Gaussov prozor (σ ≈ 0,55 s): zavoj od 90° kamera prati mekano kroz ~2 s
  for (let k = -24; k <= 24; k++) {
    const tt = Math.max(0, t + k * 0.05);
    const w = Math.exp(-((k / 11) ** 2));
    const st = actorAt(hero, tt);
    let a = hero.track ? trackAt(hero.track, st.s).ang : 0;
    if (hero.rev?.some(([p, q]) => st.s > p + 0.01 && st.s <= q)) a += 180;
    sx += w * Math.sin((a * Math.PI) / 180);
    sy += w * Math.cos((a * Math.PI) / 180);
  }
  return (Math.atan2(sx, sy) * 180) / Math.PI;
}

/** Glatki smjer putanje (za kameru). */
export function trackAngle(track: Pt[], s: number): number {
  const p = trackAt(track, s - 90);
  const q = trackAt(track, s + 90);
  return (Math.atan2(q.x - p.x, q.y - p.y) * 180) / Math.PI;
}

export function frameToWorld(f: Frame, x: number, s: number): Pt {
  const r = (f.a * Math.PI) / 180;
  const d = s - f.s0;
  const u = x - RC;
  return [f.ox + d * Math.sin(r) + u * Math.cos(r), f.oy + d * Math.cos(r) - u * Math.sin(r)];
}

/** Položaj glumca u svijetu i smjer (stupnjevi od sjevera). */
export function worldAt(a: Actor, t: number, frames: Frame[]): { x: number; y: number; heading: number; v: number } {
  const st = actorAt(a, t);
  let heading: number;
  let x: number;
  let y: number;
  if (a.track) {
    const p = trackAt(a.track, st.s);
    const r = (p.ang * Math.PI) / 180;
    const u = st.x - RC;
    x = p.x + u * Math.cos(r);
    y = p.y - u * Math.sin(r);
    heading = p.ang + (a.kind === 'pjesak' ? a.heading : st.heading);
  } else {
    const f = frames[a.frame ?? 0]!;
    [x, y] = frameToWorld(f, st.x, st.s);
    heading = f.a + st.heading;
  }
  if (a.rev?.some(([p, q]) => st.s > p + 0.01 && st.s <= q)) heading += 180;
  return { x, y, heading, v: st.v };
}

/** Krugovi tijela u svijetu (provjera sudara). */
export function worldCircles(a: Actor, t: number, frames: Frame[]): { x: number; y: number; r: number }[] {
  const w = worldAt(a, t, frames);
  if (a.kind === 'pjesak') return [{ x: w.x, y: w.y, r: a.wid / 2 }];
  const r = a.wid / 2;
  const n = Math.max(2, Math.ceil(a.len / a.wid) + 1);
  const hx = Math.sin((w.heading * Math.PI) / 180);
  const hy = Math.cos((w.heading * Math.PI) / 180);
  const out: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < n; i++) {
    const k = -a.len / 2 + r + ((a.len - 2 * r) * i) / (n - 1);
    out.push({ x: w.x + hx * k, y: w.y + hy * k, r });
  }
  return out;
}
