/**
 * „Tko je kriv?“ – scenariji. Svaki scenarij daje putanje dva auta (žuti Audi, bijeli BMW), mjesto sudara,
 * strelice za objašnjenje i tekst naracije (muški glas). Vremenska crta se slaže prema trajanju govora.
 */
import { actorAt, trackAt, trackCum } from '../video/prati-motion';
import type { Actor, Feature, Frame, Key, PratiAudio, Pt } from '../video/prati-types';
import { ROAD_C } from '../video/prati-types';
import type { Arrow, Badge, Cam2D, Cam3D, KrivProps } from '../video/kriv-types';

export const FPS = 30;
const RAD = Math.PI / 180;

export interface KrivScenario {
  id: string;
  /** rečenice naracije: 0 hook, 1 opis, 2 zabluda, 3 „ali nije točno“, 4 tko je kriv, 5 pouka */
  lines: string[];
  /** tekst za opis objave / prvi komentar */
  summary: string;
}

// ---------------------------------------------------------------- geometrija
const add = (p: Pt, d: Pt, k = 1): Pt => [p[0] + d[0] * k, p[1] + d[1] * k];
const bez = (p0: Pt, p1: Pt, p2: Pt, p3: Pt, n = 24): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    const w = [(1 - u) ** 3, 3 * u * (1 - u) ** 2, 3 * u * u * (1 - u), u ** 3];
    return [w[0]! * p0[0] + w[1]! * p1[0] + w[2]! * p2[0] + w[3]! * p3[0], w[0]! * p0[1] + w[1]! * p1[1] + w[2]! * p2[1] + w[3]! * p3[1]] as Pt;
  });
const join = (...parts: Pt[][]): Pt[] => {
  const out: Pt[] = [];
  for (const p of parts) for (const q of p) if (!out.length || Math.hypot(out[out.length - 1]![0] - q[0], out[out.length - 1]![1] - q[1]) > 0.5) out.push(q);
  return out;
};
/** s na putanji najbliži točki */
function sOf(track: Pt[], p: Pt): number {
  const c = trackCum(track);
  let best = 0;
  let bd = Infinity;
  for (let s = 0; s <= c[c.length - 1]!; s += 2) {
    const q = trackAt(track, s);
    const d = Math.hypot(q.x - p[0], q.y - p[1]);
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}
function slice(track: Pt[], s0: number, s1: number, step = 12): Pt[] {
  const out: Pt[] = [];
  for (let s = s0; s < s1; s += step) {
    const q = trackAt(track, s);
    out.push([q.x, q.y]);
  }
  const q = trackAt(track, s1);
  out.push([q.x, q.y]);
  return out;
}

// ---------------------------------------------------------------- scenarij k001: kružni tok s dvije trake
const C: Pt = [ROAD_C, 0];
const RO = 450; // vanjski rub kolnika
const R_IN = 240; // sredina unutarnje trake
const R_OUT = 380; // sredina vanjske trake
const ring = (r: number, deg: number): Pt => [C[0] + r * Math.cos(deg * RAD), C[1] + r * Math.sin(deg * RAD)];
const tan = (deg: number): Pt => [-Math.sin(deg * RAD), Math.cos(deg * RAD)];
const arc = (r: number, d0: number, d1: number, step = 3): Pt[] => {
  const out: Pt[] = [];
  for (let d = d0; d <= d1 + 1e-6; d += step) out.push(ring(r, d));
  return out;
};

export const K001: KrivScenario = {
  id: 'k001',
  lines: [
    'Tko je ovdje kriv? Žuti Audi ili bijeli BMW?',
    'BMW vozi unutarnjom trakom i želi izaći, a Audi vanjskom trakom nastavlja dalje.',
    'Mnogi misle da je kriv Audi, jer vanjska traka služi samo za izlazak.',
    'Ali to nije točno. Audi vozi svojom trakom i ne mijenja smjer.',
    'BMW je taj koji prelazi iz trake u traku, pa on mora propustiti Audi.',
    'Zato, ako iz unutarnje trake ne možeš sigurno izaći, napravi još jedan krug.',
  ],
  summary:
    'Kriv je BMW: izlazeći iz unutarnje trake kružnog toka prelazi preko vanjske trake, pa mora propustiti vozilo koje njome vozi. Audi smije nastaviti vanjskom trakom.',
};

export interface Durations {
  [line: number]: number;
}

/** Slaže props za zadani prikaz (2d/3d) prema trajanju rečenica (s). */
export function buildKriv(sc: KrivScenario, variant: '2d' | '3d', dur: number[], audio: Omit<PratiAudio, 'key' | 'start'>[]): KrivProps {
  // --- putanje (središnje crte traka u svijetu)
  const southIn: Pt[] = [
    [ROAD_C + 70, -3200],
    [ROAD_C + 70, -(RO + 140)],
  ];
  const audiTrack = join(
    southIn,
    bez([ROAD_C + 70, -(RO + 140)], [ROAD_C + 70, -(RO + 40)], add(ring(R_OUT, -62), tan(-62), -110), ring(R_OUT, -62)),
    arc(R_OUT, -62, 70),
    bez(ring(R_OUT, 70), add(ring(R_OUT, 70), tan(70), 110), [ROAD_C + 70, RO + 40], [ROAD_C + 70, RO + 140]),
    [[ROAD_C + 70, 3200]],
  );
  const westIn: Pt[] = [
    [ROAD_C - 3200, -70],
    [ROAD_C - (RO + 140), -70],
  ];
  const bmwTrack = join(
    westIn,
    bez([ROAD_C - (RO + 140), -70], [ROAD_C - (RO + 40), -70], add(ring(R_IN, -140), tan(-140), -160), ring(R_IN, -140)),
    arc(R_IN, -140, -45),
    bez(ring(R_IN, -45), add(ring(R_IN, -45), tan(-45), 150), [ROAD_C + RO - 10, -70], [ROAD_C + RO + 140, -70]),
    [[ROAD_C + 3200, -70]],
  );
  // mjesto sudara: gdje BMW pri izlazu prelazi sredinu vanjske trake
  const cb = trackCum(bmwTrack);
  let sCrossB = 0;
  for (let s = sOf(bmwTrack, ring(R_IN, -45)); s < cb[cb.length - 1]!; s += 2) {
    const q = trackAt(bmwTrack, s);
    if (Math.hypot(q.x - C[0], q.y - C[1]) >= R_OUT - 25) {
      sCrossB = s;
      break;
    }
  }
  const X = trackAt(bmwTrack, sCrossB);
  const sCrossA = sOf(audiTrack, [X.x, X.y]);

  // --- vremenska crta (vrijeme videa)
  const gap = 0.25;
  const st: number[] = [];
  let t = 0.3;
  st[0] = t;
  t += dur[0]! + gap;
  st[1] = t;
  t += dur[1]!;
  const crashAt = t + 0.25;
  const freeze: [number, number] = [crashAt, crashAt + 0.8];
  const rewind: [number, number] = [freeze[1], freeze[1] + 1.0];
  st[2] = rewind[0] + 0.15;
  st[3] = st[2] + dur[2]! + gap;
  st[4] = st[3] + dur[3]! + gap;
  st[5] = st[4] + dur[4]! + gap;
  const end = st[5] + dur[5]! + 0.9;
  const slowEnd = st[4] + 0.2;
  const S_c = crashAt; // simulacija do sudara ide 1:1
  const REW = 3.4;
  const timeMap: [number, number][] = [
    [0, 0],
    [crashAt, S_c],
    [freeze[1], S_c],
    [rewind[1], S_c - REW],
    [slowEnd, S_c - 0.02],
    [end + 1, S_c - 0.02],
  ];

  // --- gibanje: jednolika brzina do sudara, pa naglo zaustavljanje
  const V = 330;
  const keysFor = (sAtCrash: number): Key[] => {
    const s0 = sAtCrash - V * S_c;
    return [
      { t: -1, s: s0 - V, v: V, x: ROAD_C },
      { t: S_c, s: sAtCrash, v: V, x: ROAD_C },
      { t: S_c + 0.22, s: sAtCrash + V * 0.11, v: 0, x: ROAD_C },
      { t: 999, s: sAtCrash + V * 0.11, v: 0, x: ROAD_C },
    ];
  };
  const audi: Actor = { id: 'audi', kind: 'auto', color: '#facc15', len: 150, wid: 78, keys: keysFor(sCrossA + 30), blinks: [], heading: 0, track: audiTrack, model: 'audi', hero: true };
  const bmw: Actor = {
    id: 'bmw',
    kind: 'auto',
    color: '#f8fafc',
    len: 150,
    wid: 78,
    keys: keysFor(sCrossB - 62),
    blinks: [{ side: 'right', from: S_c - 1.6, to: 999 }],
    heading: 0,
    track: bmwTrack,
    model: 'bmw',
  };

  // --- ceste: krakovi kružnog toka i sam kružni tok
  const frames: Frame[] = [{ ox: ROAD_C, oy: 0, a: 0, s0: 0 }];
  const features: Feature[] = [];
  for (const [a, dx, dy] of [
    [0, 0, 1],
    [90, 1, 0],
    [180, 0, -1],
    [270, -1, 0],
  ] as const) {
    frames.push({ ox: C[0] + dx * (RO - 30), oy: C[1] + dy * (RO - 30), a, s0: 0 });
    features.push({ type: 'road', s0: 0, s1: 2600, frame: frames.length - 1 });
  }
  features.push({ type: 'roundabout', s: 0, r: RO, frame: 0, lanes: 2 } as Feature);

  // --- strelice i oznake
  const bmwAt = (simT: number) => {
    const p = actorAt(bmw, simT);
    const q = trackAt(bmwTrack, p.s);
    return [q.x, q.y] as Pt;
  };
  const audiAt = (simT: number) => {
    const p = actorAt(audi, simT);
    const q = trackAt(audiTrack, p.s);
    return [q.x, q.y] as Pt;
  };
  const arrows: Arrow[] = [
    { pts: slice(audiTrack, sCrossA - 420, sCrossA + 420), color: 'green', from: st[3]! + 1.2, to: end },
    { pts: slice(bmwTrack, sOf(bmwTrack, ring(R_IN, -75)), sCrossB + 260), color: 'red', from: st[4]!, to: end },
    { pts: arc(R_IN, -45, 285, 6), color: 'green', from: st[5]!, to: end, dashed: true },
  ];
  const badges: Badge[] = [
    { text: '?', color: 'yellow', from: freeze[0], to: freeze[1], at: [X.x, X.y] },
    { text: 'AUDI KRIV?', color: 'yellow', from: st[2]! + 0.4, to: st[3]!, at: audiAt(S_c - REW + 1.2) },
    { text: 'NETOČNO', color: 'red', from: st[3]!, to: st[3]! + 1.3, at: null },
    { text: 'KRIV', color: 'red', from: st[4]! + 0.6, to: end, at: bmwAt(S_c) },
    { text: 'NAPRAVI JOŠ 1 KRUG', color: 'green', from: st[5]! + 0.5, to: end, at: null },
  ];

  // --- kamera 2D: prati oba auta, zumira na sudar, za pouku pokaže cijeli krug
  const mid = (simT: number): Pt => {
    const a = audiAt(simT);
    const b = bmwAt(simT);
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  const simOf = (vt: number) => {
    for (let i = 1; i < timeMap.length; i++) {
      const [t0, s0] = timeMap[i - 1]!;
      const [t1, s1] = timeMap[i]!;
      if (vt <= t1) return s0 + ((s1 - s0) * (vt - t0)) / (t1 - t0 || 1);
    }
    return timeMap[timeMap.length - 1]![1];
  };
  const cam2d: Cam2D[] = [{ t: 0, x: C[0] - 80, y: C[1] - 260, zoom: 0.6, rot: 0 }];
  cam2d.push({ t: st[1]!, x: C[0] - 40, y: C[1] - 200, zoom: 0.72, rot: -3 });
  for (let vt = st[1]! + 1.5; vt <= crashAt; vt += 0.5) {
    const m = mid(simOf(vt));
    const k = Math.min(1, (vt - st[1]!) / (crashAt - st[1]!));
    cam2d.push({ t: vt, x: C[0] + (m[0] - C[0]) * k, y: C[1] - 200 + (m[1] - C[1] + 200) * k, zoom: 0.72 + 0.45 * k * k, rot: -3 - 6 * k });
  }
  cam2d.push({ t: freeze[0] + 0.3, x: X.x, y: X.y, zoom: 1.35, rot: -10 });
  cam2d.push({ t: rewind[1], x: X.x - 60, y: X.y - 80, zoom: 1.0, rot: -4 });
  cam2d.push({ t: st[4]!, x: X.x - 40, y: X.y - 40, zoom: 1.05, rot: -4 });
  cam2d.push({ t: st[5]!, x: C[0] + 40, y: C[1], zoom: 0.78, rot: 0 });
  cam2d.push({ t: end + 1, x: C[0] + 40, y: C[1], zoom: 0.74, rot: 0 });

  // --- kamera 3D: dron iznad, pa iza BMW-a, nisko pokraj sudara, pa odozgo za objašnjenje
  const cam3d: Cam3D[] = [];
  for (let vt = 0; vt <= st[1]!; vt += 0.5) {
    const ang = (-120 + 70 * (vt / st[1]!)) * RAD;
    cam3d.push({ t: vt, pos: [C[0] + Math.cos(ang) * 1700, 1150 - 250 * (vt / st[1]!), C[1] + Math.sin(ang) * 1700], target: [C[0], 0, C[1]] });
  }
  for (let vt = st[1]! + 0.8; vt <= crashAt - 0.3; vt += 0.25) {
    const sim = simOf(vt);
    const p = actorAt(bmw, sim);
    const q = trackAt(bmwTrack, p.s);
    const h = (q.ang * Math.PI) / 180;
    cam3d.push({ t: vt, pos: [q.x - Math.sin(h) * 520, 260, q.y - Math.cos(h) * 520], target: [q.x + Math.sin(h) * 300, 20, q.y + Math.cos(h) * 300] });
  }
  cam3d.push({ t: crashAt + 0.3, pos: [X.x + 420, 110, X.y - 380], target: [X.x, 30, X.y] });
  cam3d.push({ t: freeze[1], pos: [X.x + 380, 140, X.y - 330], target: [X.x, 30, X.y] });
  cam3d.push({ t: rewind[1], pos: [X.x - 100, 1150, X.y - 700], target: [X.x - 60, 0, X.y] });
  cam3d.push({ t: st[4]!, pos: [X.x - 80, 1050, X.y - 650], target: [X.x - 60, 0, X.y] });
  cam3d.push({ t: st[5]! + 0.4, pos: [C[0], 1900, C[1] - 900], target: [C[0], 0, C[1] - 60] });
  cam3d.push({ t: end + 1, pos: [C[0] + 120, 1950, C[1] - 880], target: [C[0], 0, C[1] - 60] });

  return {
    id: `${sc.id}-${variant}`,
    variant,
    fps: FPS,
    durationInFrames: Math.ceil(end * FPS),
    actors: [audi, bmw],
    features,
    frames,
    timeMap,
    freeze,
    rewind,
    crashAt,
    arrows,
    badges,
    cam2d,
    cam3d,
    titleUntil: Math.max(2.4, st[1]! - 0.2),
    audio: audio.map((a, i) => ({ key: `l${i}`, start: st[i]!, ...a })),
  };
}

export const SCENARIJI: Record<string, KrivScenario> = { k001: K001 };

/** Procjena trajanja govora bez TTS-a (lokalni pregled). */
export function estimateLine(text: string): Omit<PratiAudio, 'key' | 'start'> {
  const words = text.split(/\s+/);
  const per = 0.42;
  return { src: null, text, duration: words.length * per, words: words.map((w, i) => ({ text: w, start: i * per, end: (i + 1) * per })) };
}
