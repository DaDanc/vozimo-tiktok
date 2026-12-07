/**
 * Statična skica raskrižja (SVG, pogled odozgo) za review.html.
 * Koordinate: matematičke (y prema gore), pretvaraju se u SVG (y prema dolje).
 */
import { armById, resolveExit, RING_OFFSET } from '../engine/geometry.js';
import type { Arm, Situation, Vehicle } from '../engine/types.js';
import { vehicleLabel } from '../scenarios/text.js';

export const VEHICLE_COLORS: Record<string, string> = {
  plavi: '#2563eb',
  crveni: '#dc2626',
  zeleni: '#16a34a',
  žuti: '#eab308',
  bijeli: '#f8fafc',
  narančasti: '#ea580c',
  ljubičasti: '#7c3aed',
  sivi: '#6b7280',
  interventno: '#ffffff',
};

const LANE = 20; // pola širine kolnika = jedna traka
const R_ROAD = 200;
const rad = (d: number) => (d * Math.PI) / 180;
const P = (r: number, deg: number): [number, number] => [r * Math.cos(rad(deg)), r * Math.sin(rad(deg))];
const add = (a: [number, number], b: [number, number]): [number, number] => [a[0] + b[0], a[1] + b[1]];
const sv = ([x, y]: [number, number]) => `${x.toFixed(1)},${(-y).toFixed(1)}`;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Točka u ulaznoj traci kraka na udaljenosti r. */
const inLane = (arm: Arm, r: number) => add(P(r, arm.angle), P(LANE / 2 + 2, arm.angle + 90));
const outLane = (arm: Arm, r: number) => add(P(r, arm.angle), P(LANE / 2 + 2, arm.angle - 90));

export function sketch(s: Situation, opts: { size?: number; numbers?: Record<string, number> } = {}): string {
  const ix = s.intersection;
  const isRb = ix.type === 'roundabout';
  const parts: string[] = [];
  const inner = isRb ? 92 : 46; // gdje počinju oznake na kraku

  // podloga
  parts.push(`<rect x="-200" y="-200" width="400" height="400" fill="#dfe9e1"/>`);
  // kolnici
  for (const a of ix.arms) {
    const p1 = sv(add(P(0, a.angle), P(LANE * 2, a.angle + 90)));
    const p2 = sv(add(P(R_ROAD * 1.5, a.angle), P(LANE * 2, a.angle + 90)));
    const p3 = sv(add(P(R_ROAD * 1.5, a.angle), P(LANE * 2, a.angle - 90)));
    const p4 = sv(add(P(0, a.angle), P(LANE * 2, a.angle - 90)));
    parts.push(`<polygon points="${p1} ${p2} ${p3} ${p4}" fill="#4b5563"/>`);
  }
  if (isRb) {
    parts.push(`<circle r="100" fill="#4b5563"/><circle r="48" fill="#9cc39f" stroke="#f1f5f9" stroke-width="2"/>`);
  } else {
    parts.push(`<circle r="${LANE * 2 * 1.42}" fill="#4b5563"/>`);
  }

  for (const a of ix.arms) {
    const isSide = a.sign === 'B01' || a.sign === 'B02';
    // središnja crta: puna uz raskrižje (10 m), dalje isprekidana
    const a0 = sv(P(inner + 2, a.angle));
    const a1 = sv(P(inner + 50, a.angle));
    const a2 = sv(P(R_ROAD * 1.5, a.angle));
    parts.push(`<line x1="${a0.split(',')[0]}" y1="${a0.split(',')[1]}" x2="${a1.split(',')[0]}" y2="${a1.split(',')[1]}" stroke="#f8fafc" stroke-width="2.5"/>`);
    parts.push(`<line x1="${a1.split(',')[0]}" y1="${a1.split(',')[1]}" x2="${a2.split(',')[0]}" y2="${a2.split(',')[1]}" stroke="#f8fafc" stroke-width="2.5" stroke-dasharray="12 10"/>`);
    // pješački prijelaz
    let stopR = inner + 2;
    if (a.crosswalk) {
      const r0 = inner + 4;
      for (let k = -LANE * 2 + 3; k < LANE * 2; k += 8) {
        const q1 = sv(add(P(r0, a.angle), P(k, a.angle + 90)));
        const q2 = sv(add(P(r0 + 18, a.angle), P(k, a.angle + 90)));
        parts.push(`<line x1="${q1.split(',')[0]}" y1="${q1.split(',')[1]}" x2="${q2.split(',')[0]}" y2="${q2.split(',')[1]}" stroke="#f8fafc" stroke-width="4.5"/>`);
      }
      stopR = r0 + 24;
    }
    // biciklistička traka
    if (a.bikeLane) {
      const b1 = sv(add(P(inner, a.angle), P(LANE * 2 - 4, a.angle + 90)));
      const b2 = sv(add(P(R_ROAD * 1.5, a.angle), P(LANE * 2 - 4, a.angle + 90)));
      parts.push(`<line x1="${b1.split(',')[0]}" y1="${b1.split(',')[1]}" x2="${b2.split(',')[0]}" y2="${b2.split(',')[1]}" stroke="#e11d48" stroke-width="7" opacity="0.8"/>`);
    }
    // tračnice
    if (a.tramTrack) {
      for (const off of [-4, 4]) {
        const t1 = sv(add(P(0, a.angle), P(LANE / 2 + 2 + off, a.angle + 90)));
        const t2 = sv(add(P(R_ROAD * 1.5, a.angle), P(LANE / 2 + 2 + off, a.angle + 90)));
        const t3 = sv(add(P(0, a.angle), P(LANE / 2 + 2 + off, a.angle - 90)));
        const t4 = sv(add(P(R_ROAD * 1.5, a.angle), P(LANE / 2 + 2 + off, a.angle - 90)));
        parts.push(`<line x1="${t1.split(',')[0]}" y1="${t1.split(',')[1]}" x2="${t2.split(',')[0]}" y2="${t2.split(',')[1]}" stroke="#1f2937" stroke-width="1.5"/>`);
        parts.push(`<line x1="${t3.split(',')[0]}" y1="${t3.split(',')[1]}" x2="${t4.split(',')[0]}" y2="${t4.split(',')[1]}" stroke="#1f2937" stroke-width="1.5"/>`);
      }
    }
    // crta zaustavljanja (B02 puna, B01 isprekidana)
    if (isSide || a.light) {
      const c1 = sv(add(P(stopR, a.angle), P(1, a.angle + 90)));
      const c2 = sv(add(P(stopR, a.angle), P(LANE * 2 - 1, a.angle + 90)));
      const dash = a.sign === 'B01' && !a.light ? ' stroke-dasharray="5 4"' : '';
      parts.push(`<line x1="${c1.split(',')[0]}" y1="${c1.split(',')[1]}" x2="${c2.split(',')[0]}" y2="${c2.split(',')[1]}" stroke="#f8fafc" stroke-width="${a.sign === 'B02' ? 5 : 3.5}"${dash}/>`);
    }
    // znak / semafor desno od ulazne trake
    const signPos = add(P(stopR + 34, a.angle), P(LANE * 2 + 18, a.angle + 90));
    const [sx, sy] = sv(signPos).split(',').map(Number) as [number, number];
    let dy = 0;
    if (a.light) {
      const col = a.light === 'green' ? '#22c55e' : a.light === 'red' ? '#ef4444' : '#facc15';
      parts.push(`<rect x="${sx - 7}" y="${sy - 11}" width="14" height="22" rx="3" fill="#111827"/><circle cx="${sx}" cy="${sy}" r="5.5" fill="${col}"/>`);
      if (a.light === 'yellow_flashing') parts.push(`<circle cx="${sx}" cy="${sy}" r="9" fill="none" stroke="#facc15" stroke-width="1.5" stroke-dasharray="2 2"/>`);
      dy = 26;
    }
    parts.push(signSvg(a.sign, sx, sy + dy));
    if (ix.mainRoad && a.sign !== 'none') parts.push(plateSvg(ix.arms, ix.mainRoad, sx, sy + dy + 22));
  }

  // pješaci
  for (const p of s.pedestrians) {
    const a = armById(ix, p.crossingArm);
    for (const k of [-12, 8]) {
      const [x, y] = sv(add(P(inner + 13, a.angle), P(k, a.angle + 90))).split(',').map(Number) as [number, number];
      parts.push(`<circle cx="${x}" cy="${y}" r="5" fill="#f59e0b" stroke="#111827" stroke-width="1.5"/>`);
    }
  }

  // putanje + vozila
  const n = opts.numbers ?? {};
  for (const v of s.vehicles) parts.push(pathSvg(s, v));
  for (const v of s.vehicles) parts.push(vehicleSvg(s, v, n[v.id]));

  const size = opts.size ?? 320;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-200 -200 400 400" width="${size}" height="${size}" role="img">${parts.join('')}</svg>`;
}

function signSvg(sign: string, x: number, y: number): string {
  if (sign === 'B01')
    return `<polygon points="${x - 11},${y - 9} ${x + 11},${y - 9} ${x},${y + 11}" fill="#fff" stroke="#dc2626" stroke-width="3.5" stroke-linejoin="round"/>`;
  if (sign === 'B02') {
    const pts = Array.from({ length: 8 }, (_, i) => {
      const t = rad(22.5 + i * 45);
      return `${(x + 11 * Math.cos(t)).toFixed(1)},${(y + 11 * Math.sin(t)).toFixed(1)}`;
    }).join(' ');
    return `<polygon points="${pts}" fill="#dc2626" stroke="#fff" stroke-width="1.5"/><text x="${x}" y="${y + 2.5}" font-size="6.5" font-weight="700" text-anchor="middle" fill="#fff" font-family="Arial">STOP</text>`;
  }
  if (sign === 'C06')
    return `<polygon points="${x},${y - 11} ${x + 11},${y} ${x},${y + 11} ${x - 11},${y}" fill="#facc15" stroke="#fff" stroke-width="3"/><polygon points="${x},${y - 11} ${x + 11},${y} ${x},${y + 11} ${x - 11},${y}" fill="none" stroke="#111" stroke-width="0.6"/>`;
  return '';
}

/** Dopunska ploča E14 / E14-1: deblja crta = cesta s prednošću. */
function plateSvg(arms: Arm[], main: [string, string], x: number, y: number): string {
  const lines = arms
    .map((a) => {
      const isMain = main.includes(a.id);
      const ex = x + 8 * Math.cos(rad(a.angle));
      const ey = y - 8 * Math.sin(rad(a.angle));
      return `<line x1="${x}" y1="${y}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="#111" stroke-width="${isMain ? 3.2 : 1.2}" stroke-linecap="round"/>`;
    })
    .join('');
  return `<rect x="${x - 11}" y="${y - 11}" width="22" height="22" fill="#fff" stroke="#111" stroke-width="1"/>${lines}`;
}

function pathSvg(s: Situation, v: Vehicle): string {
  const ix = s.intersection;
  const from = armById(ix, v.arm);
  const to = resolveExit(ix, v);
  if (!to) return '';
  const col = VEHICLE_COLORS[v.color] ?? '#111';
  const stroke = v.color === 'bijeli' || v.color === 'interventno' ? '#111827' : col;
  if (ix.type === 'roundabout') {
    const start = v.inRoundabout ? from.angle - RING_OFFSET : from.angle;
    let end = to.angle - 8;
    while (end <= start + 5) end += 360;
    const pts: string[] = [];
    if (!v.inRoundabout) pts.push(sv(inLane(from, 100)));
    for (let a = start + (v.inRoundabout ? 0 : 14); a <= end; a += 6) pts.push(sv(P(72, a)));
    pts.push(sv(outLane(to, 110)));
    return `<polyline points="${pts.join(' ')}" fill="none" stroke="${stroke}" stroke-width="3" stroke-dasharray="6 5" opacity="0.85"/>${arrowHead(pts.at(-2)!, pts.at(-1)!, stroke)}`;
  }
  const off = v.onBikeLane ? LANE * 2 - 4 : LANE / 2 + 2;
  const a = add(P(50, from.angle), P(off, from.angle + 90));
  const b = add(P(60, to.angle), P(off, to.angle - 90));
  const c = from.id === to.id ? [0, 0] : straightish(from, to) ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : intersectLines(from, to, off);
  const path = `M${sv(a)} Q${sv(c as [number, number])} ${sv(b)}`;
  const tail = add(P(75, to.angle), P(off, to.angle - 90));
  return `<path d="${path} L${sv(tail)}" fill="none" stroke="${stroke}" stroke-width="3" stroke-dasharray="6 5" opacity="0.85"/>${arrowHead(sv(b), sv(tail), stroke)}`;
}

const straightish = (f: Arm, t: Arm) => Math.abs(((t.angle - f.angle + 720) % 360) - 180) < 30;

/** Kontrolna točka krivulje skretanja: presjek ulazne i izlazne trake. */
function intersectLines(f: Arm, t: Arm, off: number): [number, number] {
  const p1 = add(P(0, f.angle), P(off, f.angle + 90));
  const d1 = P(1, f.angle);
  const p2 = add(P(0, t.angle), P(off, t.angle - 90));
  const d2 = P(1, t.angle);
  const det = d1[0] * -d2[1] - d1[1] * -d2[0];
  if (Math.abs(det) < 1e-6) return [0, 0];
  const k = ((p2[0] - p1[0]) * -d2[1] - (p2[1] - p1[1]) * -d2[0]) / det;
  return [p1[0] + d1[0] * k, p1[1] + d1[1] * k];
}

function arrowHead(fromS: string, toS: string, color: string): string {
  const [x1, y1] = fromS.split(',').map(Number) as [number, number];
  const [x2, y2] = toS.split(',').map(Number) as [number, number];
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const l = 10;
  const p = (da: number) => `${(x2 - l * Math.cos(ang + da)).toFixed(1)},${(y2 - l * Math.sin(ang + da)).toFixed(1)}`;
  return `<polygon points="${x2},${y2} ${p(0.45)} ${p(-0.45)}" fill="${color}"/>`;
}

const DIMS: Record<string, [number, number]> = {
  auto: [30, 16],
  kamion: [40, 18],
  motor: [20, 8],
  bicikl: [18, 6],
  tramvaj: [64, 18],
  hitna: [32, 17],
  policija: [30, 16],
  vatrogasci: [40, 18],
};

function vehicleSvg(s: Situation, v: Vehicle, num?: number): string {
  const ix = s.intersection;
  const arm = armById(ix, v.arm);
  const [len, wid] = DIMS[v.type] ?? [30, 16];
  let pos: [number, number];
  let heading: number;
  if (v.inRoundabout) {
    const a = arm.angle - RING_OFFSET;
    pos = P(72, a);
    heading = a + 90;
  } else {
    const off = v.onBikeLane ? LANE * 2 - 4 : LANE / 2 + 2;
    const back = ix.type === 'roundabout' ? 104 : (arm.crosswalk ? 82 : 56) + (arm.light && !arm.crosswalk ? 6 : 0);
    pos = add(P(back + len / 2, arm.angle), P(off, arm.angle + 90));
    heading = arm.angle + 180;
  }
  const [x, y] = sv(pos).split(',').map(Number) as [number, number];
  const fill = VEHICLE_COLORS[v.color] ?? '#999';
  const lbl = vehicleLabel(v);
  const rot = -heading;
  let body = `<rect x="${-len / 2}" y="${-wid / 2}" width="${len}" height="${wid}" rx="${Math.min(5, wid / 3)}" fill="${fill}" stroke="#111827" stroke-width="1.5"/>`;
  if (v.type === 'hitna' || v.type === 'policija' || v.type === 'vatrogasci') {
    const base = v.type === 'vatrogasci' ? '#dc2626' : v.type === 'policija' ? '#1e3a8a' : '#f8fafc';
    body = `<rect x="${-len / 2}" y="${-wid / 2}" width="${len}" height="${wid}" rx="4" fill="${base}" stroke="#111827" stroke-width="1.5"/><rect x="-3" y="${-wid / 2 + 2}" width="5" height="${wid / 2 - 2}" fill="#ef4444"/><rect x="-3" y="0" width="5" height="${wid / 2 - 2}" fill="#3b82f6"/>`;
    if (v.type === 'hitna') body += `<rect x="${len / 2 - 12}" y="-1.5" width="8" height="3" fill="#dc2626"/>`;
  }
  // vjetrobran (prednja strana = +x u lokalnim koordinatama)
  if (v.type !== 'bicikl' && v.type !== 'motor' && v.type !== 'tramvaj')
    body += `<rect x="${len / 2 - 9}" y="${-wid / 2 + 2.5}" width="4" height="${wid - 5}" fill="#1f2937" opacity="0.55"/>`;
  // žmigavac
  if (v.indicator !== 'none') {
    const side = v.indicator === 'left' ? -1 : 1; // lijevo = -y u SVG lokalno (jer je y obrnut)
    body += `<circle cx="${len / 2 - 2}" cy="${(side * (wid / 2 - 1)).toFixed(1)}" r="3" fill="#fb923c" stroke="#7c2d12" stroke-width="0.8"/>`;
    body += `<circle cx="${-len / 2 + 2}" cy="${(side * (wid / 2 - 1)).toFixed(1)}" r="3" fill="#fb923c" stroke="#7c2d12" stroke-width="0.8"/>`;
  }
  const tag = num !== undefined ? String(num) : lbl.short;
  const tagW = Math.max(16, tag.length * 6.2 + 8);
  const lx = x;
  const ly = y - wid / 2 - 14;
  return `<g transform="translate(${x},${y}) rotate(${rot})">${body}</g><g><rect x="${lx - tagW / 2}" y="${ly - 8}" width="${tagW}" height="15" rx="7.5" fill="#0f2a4a" opacity="0.92"/><text x="${lx}" y="${ly + 3}" font-size="10" font-weight="700" text-anchor="middle" fill="#e0f2fe" font-family="Arial">${esc(tag)}</text></g>`;
}
