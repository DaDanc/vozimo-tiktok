/**
 * „Tko je kriv?“ – scenariji (2D, pogled odozgo). Žuti Audi i bijeli BMW, sudar u prve 3 s, zamrzavanje s „?“,
 * premotavanje i usporena reprodukcija uz objašnjenje (bez citiranja članaka). Vremenska crta prema trajanju govora.
 *
 * Svijet: glavna cesta okomito (x = 540, sjever = +y), raskrižje u y = 0, poprečna cesta vodoravno.
 * Trake: sjever x = 610, jug x = 470, istok y = −70, zapad y = +70.
 */
import { actorAt, trackAt, trackCum } from '../video/prati-motion';
import type { Actor, Blink, Feature, Frame, Key, PratiAudio, Pt } from '../video/prati-types';
import { ROAD_C } from '../video/prati-types';
import type { Arrow, Badge, Cam2D, KrivProps } from '../video/kriv-types';

export const FPS = 30;

// ---------------------------------------------------------------- geometrija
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
/** prvi s na putanji gdje uvjet vrijedi */
function sWhere(track: Pt[], ok: (x: number, y: number) => boolean, from = 0): number {
  const c = trackCum(track);
  for (let s = from; s <= c[c.length - 1]!; s += 2) {
    const q = trackAt(track, s);
    if (ok(q.x, q.y)) return s;
  }
  throw new Error('sWhere: nema točke');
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

const N = ROAD_C + 70; // traka prema sjeveru
const S = ROAD_C - 70; // traka prema jugu
const E = -70; // traka prema istoku (y)
const Wy = 70; // traka prema zapadu (y)
const FAR = 3200;

/** raskrižje: glavna cesta + poprečna cesta + asfalt preko križanja */
function crossroads(): { frames: Frame[]; features: Feature[] } {
  return {
    frames: [
      { ox: ROAD_C, oy: 0, a: 0, s0: 0 },
      { ox: ROAD_C - 2900, oy: 0, a: 90, s0: 0 },
    ],
    features: [
      { type: 'road', s0: -2900, s1: 2900, frame: 0 },
      { type: 'road', s0: 0, s1: 5800, frame: 1 },
      { type: 'junction', s: 0, frame: 0 },
    ],
  };
}
const northTrack: Pt[] = [
  [N, -FAR],
  [N, FAR],
];
const southTrack: Pt[] = [
  [S, FAR],
  [S, -FAR],
];
const westTrack: Pt[] = [
  [ROAD_C + FAR, Wy],
  [ROAD_C - FAR, Wy],
];
/** sjever → lijevo (na zapad) */
const northLeftTrack: Pt[] = join([[N, -FAR]], bez([N, -230], [N, -10], [ROAD_C - 40, Wy], [ROAD_C - 250, Wy]), [[ROAD_C - FAR, Wy]]);

// ---------------------------------------------------------------- gibanje
/** Ključevi iz profila brzine [vrijeme simulacije, brzina]; s u trenutku sudara je sCrash, Sc = vrijeme sudara. */
function profile(sCrash: number, Sc: number, pts: [number, number][], after: { stop?: number; push?: number } = {}): Key[] {
  const all = [...pts].sort((a, b) => a[0] - b[0]);
  if (all[all.length - 1]![0] < Sc) throw new Error('profile mora sezati do sudara');
  // s u svakoj točki, integrirano unatrag od sudara (trapezno, brzina linearna između točaka)
  const vAt = (t: number) => {
    if (t <= all[0]![0]) return all[0]![1];
    for (let i = 1; i < all.length; i++) {
      const [t0, v0] = all[i - 1]!;
      const [t1, v1] = all[i]!;
      if (t <= t1) return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0 || 1);
    }
    return all[all.length - 1]![1];
  };
  const sAt = (t: number) => {
    let s = sCrash;
    const dt = 0.01;
    if (t < Sc) for (let u = Sc; u > t + 1e-9; u -= dt) s -= ((vAt(u) + vAt(Math.max(t, u - dt))) / 2) * Math.min(dt, u - t);
    return s;
  };
  const times = [...new Set([-1.5, ...all.map((p) => p[0]).filter((t) => t < Sc), Sc])].sort((a, b) => a - b);
  // gušće točke da Hermite prati profil
  const dense: number[] = [];
  for (let i = 0; i < times.length - 1; i++) {
    const a = times[i]!;
    const b = times[i + 1]!;
    const n = Math.max(1, Math.ceil((b - a) / 0.25));
    for (let k = 0; k < n; k++) dense.push(a + ((b - a) * k) / n);
  }
  dense.push(Sc);
  const keys: Key[] = dense.map((t) => ({ t, s: sAt(t), v: vAt(t), x: ROAD_C }));
  const vc = vAt(Sc);
  const stop = after.stop ?? Math.max(20, vc * 0.12);
  const tStop = Sc + Math.max(0.2, (2 * stop) / Math.max(vc, 1));
  if (after.push) {
    keys.push({ t: Sc + 0.35, s: sCrash + after.push, v: 0, x: ROAD_C });
    keys.push({ t: 999, s: sCrash + after.push, v: 0, x: ROAD_C });
  } else {
    keys.push({ t: tStop, s: sCrash + stop, v: 0, x: ROAD_C });
    keys.push({ t: 999, s: sCrash + stop, v: 0, x: ROAD_C });
  }
  return keys;
}

const car = (id: 'audi' | 'bmw', track: Pt[], keys: Key[], blinks: Blink[] = []): Actor => ({
  id,
  kind: 'auto',
  color: id === 'audi' ? '#facc15' : '#f8fafc',
  len: 150,
  wid: 78,
  keys,
  blinks,
  heading: 0,
  track,
  model: id,
  hero: id === 'audi',
});

// ---------------------------------------------------------------- scenariji
export interface KrivScene {
  frames: Frame[];
  features: Feature[];
  audi: Actor;
  bmw: Actor;
  /** točka sudara (svijet) */
  X: Pt;
}

export interface KrivScenario {
  id: string;
  /** tko je kriv */
  kriv: 'audi' | 'bmw';
  /** 0 hook (radnja teče), 1 pitanje (zamrznuto), 2 zabluda, 3 „ali…“, 4 objašnjenje, 5 zaključak + poziv na komentar */
  lines: string[];
  /** tekst kratke oznake zablude (npr. „BMW KRIV?“) – postavlja se iznad auta koji ljudi krivo okrive */
  summary: string;
  /** gradi scenu za zadano vrijeme sudara (simulacija) */
  scene: (Sc: number) => KrivScene;
}

/** 1) Raskrižje bez znakova – pravilo desne strane. Kriv Audi. */
const K001: KrivScenario = {
  id: 'k001',
  kriv: 'audi',
  lines: [
    'Tko je kriv?',
    'Ovdje griješe i iskusni vozači. Audi ili BMW?',
    'Mnogi misle da Audi ima prednost jer vozi ravno.',
    'Ali ovdje nema nijednog znaka.',
    'Zato vrijedi pravilo desne strane, a BMW dolazi zdesna.',
    'Kriv je Audi. Napiši u komentar jesi li pogodio.',
  ],
  summary: 'Kriv je Audi: na raskrižju bez prometnih znakova vrijedi pravilo desne strane, a BMW mu dolazi zdesna.',
  scene: (Sc) => {
    const { frames, features } = crossroads();
    const X: Pt = [N, Wy];
    const sA = sOf(northTrack, X);
    const sB = sOf(westTrack, X) - 108;
    return {
      frames,
      features,
      audi: car('audi', northTrack, profile(sA, Sc, [[0, 330], [Sc, 330]])),
      bmw: car('bmw', westTrack, profile(sB, Sc, [[0, 300], [Sc, 300]])),
      X,
    };
  },
};

/** 2) Lijevo skretanje, BMW iz suprotnog smjera ide ravno. Kriv Audi. */
const K002: KrivScenario = {
  id: 'k002',
  kriv: 'audi',
  lines: [
    'Tko je kriv?',
    'Oko ovoga se vozači stalno svađaju. Audi ili BMW?',
    'Mnogi kažu da je BMW trebao stati, jer je Audi prvi ušao.',
    'Ali žmigavac ne daje prednost.',
    'Tko skreće ulijevo, propušta one koji idu ravno.',
    'Kriv je Audi. Slažeš li se? Napiši u komentar.',
  ],
  summary: 'Kriv je Audi: tko skreće ulijevo mora propustiti vozilo iz suprotnog smjera koje ide ravno, bez obzira na to tko je prvi ušao u raskrižje.',
  scene: (Sc) => {
    const { frames, features } = crossroads();
    const sP = sWhere(northLeftTrack, (x) => x <= S + 30, 2900);
    const P = trackAt(northLeftTrack, sP);
    const X: Pt = [S, P.y];
    const sB = sOf(southTrack, [S, P.y]) - 112;
    return {
      frames,
      features,
      audi: car(
        'audi',
        northLeftTrack,
        profile(sP, Sc, [
          [0, 280],
          [Sc - 1.6, 110],
          [Sc - 0.9, 110],
          [Sc, 230],
        ]),
        [{ side: 'left', from: -2, to: 999 }],
      ),
      bmw: car('bmw', southTrack, profile(sB, Sc, [[0, 360], [Sc, 360]])),
      X,
    };
  },
};

/** 3) Naglo kočenje na žuto, BMW vozi preblizu i udari straga. Kriv BMW. */
const K003: KrivScenario = {
  id: 'k003',
  kriv: 'bmw',
  lines: [
    'Tko je kriv?',
    'Većina ovdje okrivi krivog vozača. Audi ili BMW?',
    'Mnogi kažu da je Audi mogao proći na žuto.',
    'Ali žuto znači stani, ako možeš sigurno stati.',
    'BMW je vozio preblizu i nije stigao zakočiti.',
    'Kriv je BMW. Slažeš li se? Napiši u komentar.',
  ],
  summary: 'Kriv je BMW: nije držao dovoljan razmak. Žuto svjetlo znači stani ako možeš sigurno stati, a Audi je stao prije crte.',
  scene: (Sc) => {
    const { frames, features } = crossroads();
    features.push({ type: 'stopline', s: -175, frame: 0 } as Feature);
    features.push({
      type: 'light',
      s: -175,
      frame: 0,
      changes: [
        { t: -10, color: 'green' },
        { t: Sc - 2.1, color: 'yellow' },
        { t: Sc + 0.9, color: 'red' },
      ],
    } as Feature);
    const sStopA = sOf(northTrack, [N, -175 - 85]);
    const sA = sStopA;
    const sB = sA - 145;
    return {
      frames,
      features,
      audi: car(
        'audi',
        northTrack,
        profile(sA, Sc, [
          [0, 330],
          [Sc - 1.9, 330],
          [Sc - 0.35, 0],
          [Sc, 0],
        ], { push: 45 }),
      ),
      bmw: car(
        'bmw',
        northTrack,
        profile(sB, Sc, [
          [0, 340],
          [Sc - 0.9, 340],
          [Sc, 210],
        ], { stop: 22 }),
      ),
      X: [N, -175 - 85 - 75],
    };
  },
};

/** 4) BMW pretječe Audi koji je dao žmigavac i skreće ulijevo. Kriv BMW. */
const K004: KrivScenario = {
  id: 'k004',
  kriv: 'bmw',
  lines: [
    'Tko je kriv?',
    'Ovo se događa svaki dan. Audi ili BMW?',
    'Mnogi kažu da Audi nije pogledao u retrovizor.',
    'Ali Audi je dao žmigavac i usporio.',
    'Auto koji skreće ulijevo ne smiješ pretjecati, pogotovo u raskrižju.',
    'Kriv je BMW. Ti misliš drukčije? Napiši u komentar.',
  ],
  summary: 'Kriv je BMW: ne smije se pretjecati vozilo koje je dalo znak za skretanje ulijevo, a ni pretjecati u raskrižju.',
  scene: (Sc) => {
    const { frames, features } = crossroads();
    // Audi skreće lijevo; BMW ga obilazi lijevom (suprotnom) trakom
    const sP = sWhere(northLeftTrack, (x) => x <= ROAD_C - 5, 2900);
    const P = trackAt(northLeftTrack, sP);
    const bmwTrack: Pt[] = join([[N, -FAR]], bez([N, -1150], [N, -850], [S, -800], [S, -500]), [[S, FAR]]);
    const sB = sOf(bmwTrack, [S, P.y]) - 100;
    return {
      frames,
      features,
      audi: car(
        'audi',
        northLeftTrack,
        profile(sP, Sc, [
          [0, 300],
          [Sc - 2.2, 170],
          [Sc - 1.0, 110],
          [Sc, 150],
        ]),
        [{ side: 'left', from: -2, to: 999 }],
      ),
      bmw: car('bmw', bmwTrack, profile(sB, Sc, [[0, 430], [Sc, 430]])),
      X: [P.x - 30, P.y],
    };
  },
};

export const SCENARIJI: Record<string, KrivScenario> = { k001: K001, k002: K002, k003: K003, k004: K004 };

// ---------------------------------------------------------------- slaganje videa
export function buildKriv(sc: KrivScenario, dur: number[], audio: Omit<PratiAudio, 'key' | 'start'>[]): KrivProps {
  const gap = 0.2;
  const st: number[] = [];
  st[0] = 0.15;
  const crashAt = Math.max(2.5, st[0] + dur[0]! + 0.5);
  st[1] = crashAt + 0.35;
  const freeze: [number, number] = [crashAt, st[1] + dur[1]! + 0.2];
  const rewind: [number, number] = [freeze[1], freeze[1] + 0.7];
  st[2] = rewind[1] + 0.05;
  st[3] = st[2] + dur[2]! + gap;
  st[4] = st[3] + dur[3]! + gap;
  st[5] = st[4] + dur[4]! + gap;
  const end = st[5] + dur[5]! + 0.8;
  const Sc = crashAt;
  const REW = Math.min(2.6, Sc - 0.2);
  const slowEnd = st[4];
  const timeMap: [number, number][] = [
    [0, 0],
    [crashAt, Sc],
    [freeze[1], Sc],
    [rewind[1], Sc - REW],
    [slowEnd, Sc - 0.03],
    [end + 1, Sc - 0.03],
  ];
  const sc0 = sc.scene(Sc);
  const { audi, bmw, X } = sc0;
  const guilty = sc.kriv === 'audi' ? audi : bmw;
  const other = sc.kriv === 'audi' ? bmw : audi;
  const posAt = (a: Actor, simT: number): Pt => {
    const q = trackAt(a.track!, actorAt(a, simT).s);
    return [q.x, q.y];
  };
  const sCr = (a: Actor) => actorAt(a, Sc).s;
  const tEnd = (a: Actor) => trackCum(a.track!)[a.track!.length - 1]!;
  const arrows: Arrow[] = [
    { pts: slice(other.track!, Math.max(0, sCr(other) - 520), Math.min(tEnd(other), sCr(other) + 360)), color: 'green', from: st[3]! + 0.3, to: end + 1 },
    { pts: slice(guilty.track!, Math.max(0, sCr(guilty) - 520), Math.min(tEnd(guilty), sCr(guilty) + 300)), color: 'red', from: st[4]!, to: end + 1 },
  ];
  const name = (a: Actor) => (a.id === 'audi' ? 'AUDI' : 'BMW');
  const badges: Badge[] = [
    { text: '?', color: 'yellow', from: freeze[0] + 0.05, to: freeze[1], at: X },
    { text: `${name(other)} KRIV?`, color: 'yellow', from: st[2]! + 0.3, to: st[3]!, at: null },
    { text: 'NETOČNO', color: 'red', from: st[3]!, to: st[3]! + 1.2, at: null },
    { text: 'KRIV', color: 'red', from: st[4]! + 0.4, to: st[5]!, at: posAt(guilty, Sc) },
    { text: `KRIV JE ${name(guilty)}`, color: 'red', from: st[5]!, to: end + 1, at: null },
  ];

  // --- kamera: cilj po kadru, pa Gaussovo zaglađivanje (bez trzaja)
  const simOf = (vt: number) => {
    for (let i = 1; i < timeMap.length; i++) {
      const [t0, s0] = timeMap[i - 1]!;
      const [t1, s1] = timeMap[i]!;
      if (vt <= t1) return s0 + ((s1 - s0) * (vt - t0)) / (t1 - t0 || 1);
    }
    return timeMap[timeMap.length - 1]![1];
  };
  const mid = (simT: number): Pt => {
    const a = posAt(audi, simT);
    const b = posAt(bmw, simT);
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  const target = (vt: number): [number, number, number] => {
    if (vt < crashAt) {
      const m = mid(simOf(vt));
      const k = Math.min(1, vt / crashAt) ** 2;
      return [m[0] + (X[0] - m[0]) * k * 0.5, m[1] + (X[1] - m[1]) * k * 0.5, 1.05 + 0.15 * k];
    }
    if (vt < freeze[1]) return [X[0], X[1], 1.4];
    if (vt < st[4]!) {
      const m = mid(simOf(vt));
      return [(m[0] + X[0]) / 2, (m[1] + X[1]) / 2, 1.1];
    }
    return [X[0], X[1], 1.15];
  };
  const n = Math.ceil((end + 1) * FPS) + 1;
  const raw = Array.from({ length: n }, (_, i) => target(i / FPS));
  const sigma = 0.35 * FPS;
  const R = Math.ceil(sigma * 3);
  const cam2d: Cam2D[] = [];
  for (let i = 0; i < n; i += 2) {
    let wx = 0;
    let wy = 0;
    let wz = 0;
    let ws = 0;
    for (let j = -R; j <= R; j++) {
      const q = raw[Math.min(n - 1, Math.max(0, i + j))]!;
      const w = Math.exp(-(j * j) / (2 * sigma * sigma));
      wx += q[0] * w;
      wy += q[1] * w;
      wz += q[2] * w;
      ws += w;
    }
    cam2d.push({ t: i / FPS, x: +(wx / ws).toFixed(1), y: +(wy / ws).toFixed(1), zoom: +(wz / ws).toFixed(3), rot: 0 });
  }

  return {
    id: sc.id,
    fps: FPS,
    durationInFrames: Math.ceil(end * FPS),
    actors: [audi, bmw],
    features: sc0.features,
    frames: sc0.frames,
    timeMap,
    freeze,
    rewind,
    crashAt,
    arrows,
    badges,
    cam2d,
    titleUntil: crashAt,
    audio: audio.map((a, i) => ({ key: `l${i}`, start: st[i]!, ...a })),
  };
}

/** Procjena trajanja govora bez TTS-a (lokalni pregled). */
export function estimateLine(text: string): Omit<PratiAudio, 'key' | 'start'> {
  const words = text.split(/\s+/);
  const per = 0.42;
  return { src: null, text, duration: words.length * per, words: words.map((w, i) => ({ text: w, start: i * per, end: (i + 1) * per })) };
}
