/**
 * „Tko je kriv?“ – scenariji (2D, pogled odozgo). Žuti Audi i bijeli BMW, sudar u prve 3 s, zamrzavanje s „?“,
 * premotavanje i usporena reprodukcija uz objašnjenje (bez citiranja članaka). Vremenska crta prema trajanju govora.
 *
 * Svijet: glavna cesta okomito (x = 540, sjever = +y), raskrižje u y = 0, poprečna cesta vodoravno.
 * Trake: sjever x = 610, jug x = 470, istok y = −70, zapad y = +70.
 */
import { actorAt, trackAt, trackCum } from '../video/prati-motion';
import type { Actor, Blink, Feature, Frame, Key, PratiAudio, Pt } from '../video/prati-types';
import { ROAD_C, ROAD_R } from '../video/prati-types';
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
const PX = ROAD_R + 56; // sredina parkirne niše / trake uz desni rub

/** raskrižje: glavna cesta + poprečna cesta + asfalt preko križanja */
function crossroads(): { frames: Frame[]; features: Feature[] } {
  return {
    // 0 sjever (glavna cesta), 1 poprečna cesta (crtanje), 2 prilaz sa sjevera (vozi na jug),
    // 3 prilaz s istoka (vozi na zapad), 4 prilaz sa zapada (vozi na istok); znakovi/crte na s = −168 …
    frames: [
      { ox: ROAD_C, oy: 0, a: 0, s0: 0 },
      { ox: ROAD_C - 2900, oy: 0, a: 90, s0: 0 },
      { ox: ROAD_C, oy: 0, a: 180, s0: 0 },
      { ox: ROAD_C, oy: 0, a: 270, s0: 0 },
      { ox: ROAD_C, oy: 0, a: 90, s0: 0 },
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

type Model = 'audi' | 'bmw';
const car = (id: Model, track: Pt[], keys: Key[], blinks: Blink[] = []): Actor => ({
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
  /** uloga a i uloga b (auti) */
  a: Actor;
  b: Actor;
  /** točka sudara (svijet) */
  X: Pt;
  /** ostala vozila (npr. kombi koji se pretječe) */
  extra?: Actor[];
}

export interface KrivScenario {
  id: string;
  /** tko je kriv (uloga) */
  kriv: 'a' | 'b';
  /** 0 „Tko je kriv?“, 1 zadirkivanje (zamrznuto), 2 zabluda, 3 „ali…“, 4 objašnjenje, 5 zaključak.
   *  Zamjene: {A} {B} (nominativ), {A_dat} {B_dat}, {A_acc} {B_acc} */
  lines: string[];
  summary: string;
  /** najranije vrijeme sudara (s) kad radnja treba više vremena */
  minCrash?: number;
  /** gradi scenu; ma/mb = koji auto igra ulogu a/b */
  scene: (Sc: number, ma: Model, mb: Model) => KrivScene;
  /** tekst kaže da je uloga a dala žmigavac – kad je a BMW (zamijenjene uloge), žmigavac ostaje (iznimka, vidi KRIV_BMW_ZMIGAVAC_IZNIMKE) */
  blinkInText?: boolean;
  /** BMW-ov žmigavac je namjerno krivi (npr. desni, a ide ravno) – ostaje */
  bmwWrong?: boolean;
  /** šala „BMW uvijek ima prednost“: stvarno je kriv BMW (summary to kaže) */
  fora?: boolean;
  /** iz koje osnovne situacije je scena (za razmak između istih situacija u redu) */
  scena?: string;
}

/** 1) Raskrižje bez znakova – pravilo desne strane. Kriv Audi. */
const K001: KrivScenario = {
  id: 'k001',
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Ovdje griješe i iskusni vozači. {A} ili {B}?',
    'Mnogi misle da {A} ima prednost jer vozi ravno.',
    'Ali ovdje nema nijednog znaka.',
    'Zato vrijedi pravilo desne strane, a {B} dolazi zdesna.',
    'Kriv je {A}. Napiši u komentar jesi li pogodio.',
  ],
  summary: 'Kriv je {A}: na raskrižju bez prometnih znakova vrijedi pravilo desne strane, a {B} mu dolazi zdesna.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    const X: Pt = [N, Wy];
    const sA = sOf(northTrack, X);
    const sB = sOf(westTrack, X) - 108;
    return {
      frames,
      features,
      a: car(ma, northTrack, profile(sA, Sc, [[0, 330], [Sc, 330]])),
      b: car(mb, westTrack, profile(sB, Sc, [[0, 300], [Sc, 300]])),
      X,
    };
  },
};

/** 2) Lijevo skretanje, BMW iz suprotnog smjera ide ravno. Kriv Audi. */
const K002: KrivScenario = {
  id: 'k002',
  blinkInText: true,
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Oko ovoga se vozači stalno svađaju. {A} ili {B}?',
    'Mnogi kažu da je {B} trebao stati, jer je {A} prvi ušao.',
    'Ali žmigavac ne daje prednost.',
    'Tko skreće ulijevo, propušta one koji idu ravno.',
    'Kriv je {A}. Slažeš li se? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: tko skreće ulijevo mora propustiti vozilo iz suprotnog smjera koje ide ravno, bez obzira na to tko je prvi ušao u raskrižje.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    const sP = sWhere(northLeftTrack, (x) => x <= S + 30, 2900);
    const P = trackAt(northLeftTrack, sP);
    const X: Pt = [S, P.y];
    const sB = sOf(southTrack, [S, P.y]) - 112;
    return {
      frames,
      features,
      a: car(
        ma,
        northLeftTrack,
        profile(sP, Sc, [
          [0, 280],
          [Sc - 1.6, 110],
          [Sc - 0.9, 110],
          [Sc, 230],
        ]),
        [{ side: 'left', from: -2, to: 999 }],
      ),
      b: car(mb, southTrack, profile(sB, Sc, [[0, 360], [Sc, 360]])),
      X,
    };
  },
};

/** 3) Naglo kočenje na žuto, BMW vozi preblizu i udari straga. Kriv BMW. */
const K003: KrivScenario = {
  id: 'k003',
  kriv: 'b',
  lines: [
    'Tko je kriv?',
    'Većina ovdje okrivi krivog vozača. {A} ili {B}?',
    'Mnogi kažu da je {A} mogao proći na žuto.',
    'Ali žuto znači stani, ako možeš sigurno stati.',
    '{B} je vozio preblizu i nije stigao zakočiti.',
    'Kriv je {B}. Slažeš li se? Napiši u komentar.',
  ],
  summary: 'Kriv je {B}: nije držao dovoljan razmak. Žuto svjetlo znači stani ako možeš sigurno stati, a {A} je stao prije crte.',
  scene: (Sc, ma, mb) => {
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
      a: car(
        ma,
        northTrack,
        profile(sA, Sc, [
          [0, 330],
          [Sc - 1.9, 330],
          [Sc - 0.35, 0],
          [Sc, 0],
        ], { push: 45 }),
      ),
      b: car(
        mb,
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
  blinkInText: true,
  kriv: 'b',
  lines: [
    'Tko je kriv?',
    'Ovo se događa svaki dan. {A} ili {B}?',
    'Mnogi kažu da {A} nije pogledao u retrovizor.',
    'Ali {A} je dao žmigavac i usporio.',
    'Auto koji skreće ulijevo ne smiješ pretjecati, pogotovo u raskrižju.',
    'Kriv je {B}. Ti misliš drukčije? Napiši u komentar.',
  ],
  summary: 'Kriv je {B}: ne smije se pretjecati vozilo koje je dalo znak za skretanje ulijevo, a ni pretjecati u raskrižju.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    // Audi skreće lijevo; BMW ga obilazi lijevom (suprotnom) trakom
    const sP = sWhere(northLeftTrack, (x) => x <= ROAD_C - 5, 2900);
    const P = trackAt(northLeftTrack, sP);
    const bmwTrack: Pt[] = join([[N, -FAR]], bez([N, -1150], [N, -850], [S, -800], [S, -500]), [[S, FAR]]);
    const sB = sOf(bmwTrack, [S, P.y]) - 100;
    return {
      frames,
      features,
      a: car(
        ma,
        northLeftTrack,
        profile(sP, Sc, [
          [0, 300],
          [Sc - 2.2, 170],
          [Sc - 1.0, 110],
          [Sc, 150],
        ]),
        [{ side: 'left', from: -2, to: 999 }],
      ),
      b: car(mb, bmwTrack, profile(sB, Sc, [[0, 430], [Sc, 430]])),
      X: [P.x - 30, P.y],
    };
  },
};

/** 5) Znak „raskrižje s cestom s prednošću prolaska“, auto s glavne ceste dolazi slijeva. Kriv a. */
const K005: KrivScenario = {
  id: 'k005',
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Ovdje većina zaboravi na jedan znak. {A} ili {B}?',
    '{B} dolazi slijeva, pa mnogi misle da {A} ima prednost.',
    'Ali {A} ima trokut, znak da nailazi na cestu s prednošću.',
    'Zato mora propustiti sve na toj cesti, i slijeva i zdesna.',
    'Kriv je {A}. Jesi li znao? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: ima znak „raskrižje s cestom s prednošću prolaska“ pa mora propustiti sva vozila na glavnoj cesti, i ona slijeva.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    features.push({ type: 'sign', s: -330, code: 'B01', frame: 0 } as Feature, { type: 'stopline', s: -168, dashed: true, frame: 0 } as Feature);
    const eastTrack: Pt[] = [
      [ROAD_C - FAR, E],
      [ROAD_C + FAR, E],
    ];
    const X: Pt = [N, E];
    const sA = sOf(northTrack, X);
    const sB = sOf(eastTrack, X) - 108;
    return {
      frames,
      features,
      a: car(ma, northTrack, profile(sA, Sc, [[0, 300], [Sc, 300]])),
      b: car(mb, eastTrack, profile(sB, Sc, [[0, 330], [Sc, 330]])),
      X,
    };
  },
};

/** 6) STOP: a stane, krene i ne propusti auto zdesna. Kriv a. */
const K006: KrivScenario = {
  id: 'k006',
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Ovdje svi brane krivog vozača. {A} ili {B}?',
    'Mnogi kažu da {A} nije kriv, jer je potpuno stao na stopu.',
    'Ali stop ne znači samo stani.',
    'Nakon zaustavljanja moraš propustiti sve na cesti na koju ulaziš.',
    'Kriv je {A}. Slažeš li se? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: znak STOP znači zaustaviti se i propustiti sva vozila na cesti na koju se ulazi.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    features.push({ type: 'sign', s: -300, code: 'B02', frame: 0 } as Feature, { type: 'stopline', s: -168, frame: 0 } as Feature);
    const X: Pt = [N, Wy];
    const sA = sOf(northTrack, X);
    const sStop = sOf(northTrack, [N, -168 - 80]);
    // od zaustavljanja (sStop) do sudara (sA) – ubrzanje do 190
    const dist = sA - sStop;
    const tGo = (2 * dist) / 190;
    const sB = sOf(westTrack, X) - 108;
    return {
      frames,
      features,
      a: car(ma, northTrack, profile(sA, Sc, [
        [0, 280],
        [Sc - tGo - 1.6, 280],
        [Sc - tGo - 0.6, 0],
        [Sc - tGo, 0],
        [Sc, 190],
      ])),
      b: car(mb, westTrack, profile(sB, Sc, [[0, 330], [Sc, 330]])),
      X,
    };
  },
};

/** 7) Izlazak s parkirnog mjesta uz cestu, a daje žmigavac. Kriv a. */
const K007: KrivScenario = {
  id: 'k007',
  blinkInText: true,
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Ovo se u gradu događa stalno. {A} ili {B}?',
    '{A} je dao žmigavac, pa mnogi kažu da ga je {B} trebao pustiti.',
    'Ali žmigavac ne daje prednost.',
    'Tko kreće s parkinga, mora propustiti sve koji već voze cestom.',
    'Kriv je {A}. Ti misliš drukčije? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: tko se uključuje u promet s parkirnog mjesta mora propustiti vozila koja se kreću cestom, žmigavac ne daje prednost.',
  scene: (Sc, ma, mb) => {
    const frames: Frame[] = [{ ox: ROAD_C, oy: 0, a: 0, s0: 0 }];
    const PX = ROAD_R + 56;
    const features: Feature[] = [
      { type: 'road', s0: -2900, s1: 2900, frame: 0 },
      { type: 'busbay', s0: -560, s1: 40, frame: 0 } as Feature,
    ];
    const aTrack: Pt[] = join([[PX, -330]], bez([PX, -250], [PX, -150], [N, -120], [N, 20]), [[N, FAR]]);
    const sP = sWhere(aTrack, (x) => x <= N + 34, 10);
    const P = trackAt(aTrack, sP);
    const sB = sOf(northTrack, [N, P.y]) - 140;
    const go = 1.5;
    return {
      frames,
      features,
      a: car(ma, aTrack, profile(sP, Sc, [
        [0, 0],
        [Sc - go, 0],
        [Sc, 150],
      ], { stop: 25 }), [{ side: 'left', from: -2, to: 999 }]),
      b: car(mb, northTrack, profile(sB, Sc, [[0, 360], [Sc - 0.4, 360], [Sc, 250]], { stop: 20 })),
      X: [N, P.y - 75],
    };
  },
};

/** 8) Kružni tok: a ulazi, b već kruži i dolazi mu slijeva (a dolazi b-u zdesna). Kriv a. */
const K008: KrivScenario = {
  id: 'k008',
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Na kružnom toku se svađaju svi. {A} ili {B}?',
    '{A} dolazi {B_dat} zdesna, pa mnogi misle da vrijedi desna strana.',
    'Ali na ulazu u kružni tok stoji znak za prednost.',
    'Zato {A} mora propustiti svakoga tko već vozi u krugu.',
    'Kriv je {A}. Jesi li pogodio? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: na ulazu u kružni tok je znak „raskrižje s cestom s prednošću prolaska“, pa vozilo koje ulazi propušta vozila u kružnom toku.',
  scene: (Sc, ma, mb) => {
    const RO = 300;
    const Rr = 225;
    const frames: Frame[] = [
      { ox: ROAD_C, oy: 0, a: 0, s0: 0 },
      { ox: ROAD_C - 2900, oy: 0, a: 90, s0: 0 },
    ];
    const features: Feature[] = [
      { type: 'road', s0: -2900, s1: 2900, frame: 0 },
      { type: 'road', s0: 0, s1: 5800, frame: 1 },
      { type: 'roundabout', s: 0, r: RO, frame: 0 } as Feature,
      { type: 'sign', s: -RO - 90, code: 'B01', frame: 0 } as Feature,
      { type: 'stopline', s: -RO - 8, dashed: true, frame: 0 } as Feature,
    ];
    const R = Math.PI / 180;
    const ring = (ph: number): Pt => [ROAD_C + Rr * Math.cos(ph * R), Rr * Math.sin(ph * R)];
    const tan = (ph: number): Pt => [-Math.sin(ph * R), Math.cos(ph * R)];
    const ad = (p: Pt, d: Pt, k: number): Pt => [p[0] + d[0] * k, p[1] + d[1] * k];
    const arc = (a: number, b: number): Pt[] => {
      const o: Pt[] = [];
      for (let ph = a; ph <= b + 0.01; ph += 4) o.push(ring(ph));
      return o;
    };
    // a: s juga ulazi (ph -50) i izlazi na sjever (ph 90)
    const ph1 = -50;
    const aTrack: Pt[] = join(
      [[N, -FAR]],
      bez([N, -RO - 120], [N, -RO - 30], ad(ring(ph1), tan(ph1), -90), ring(ph1)),
      arc(ph1, 50),
      bez(ring(50), ad(ring(50), tan(50), 90), [N, RO + 40], [N, RO + 130]),
      [[N, FAR]],
    );
    // b: sa zapada ulazi (ph 205) i kruži do istoka (ph 330 → izlaz)
    const bTrack: Pt[] = join(
      [[ROAD_C - FAR, E]],
      bez([ROAD_C - RO - 140, E], [ROAD_C - RO - 40, E], ad(ring(205), tan(205), -90), ring(205)),
      arc(205, 340),
      bez(ring(340), ad(ring(340), tan(340), 90), [ROAD_C + RO + 40, E], [ROAD_C + RO + 130, E]),
      [[ROAD_C + FAR, E]],
    );
    // sudar: a ulazi u krug (ph ≈ -58), b prolazi tim mjestom
    const X = ring(-62);
    const sA = sOf(aTrack, X) - 30;
    const sB = sOf(bTrack, X) - 70;
    return {
      frames,
      features,
      a: car(ma, aTrack, profile(sA, Sc, [[0, 260], [Sc - 1.2, 200], [Sc, 200]])),
      b: car(mb, bTrack, profile(sB, Sc, [[0, 280], [Sc - 1.5, 230], [Sc, 230]])),
      X,
    };
  },
};

/** 9) Dvostruko pretjecanje: a kreće pretjecati kombi, a b ga već pretječe. Kriv a. */
const K009: KrivScenario = {
  id: 'k009',
  blinkInText: true,
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Ovo dijeli vozače na dva tabora. {A} ili {B}?',
    '{A} je dao žmigavac i prvi je bio iza kombija, a {B} je jurio.',
    'Ali {B} je već bio u pretjecanju.',
    'Prije nego kreneš pretjecati, moraš provjeriti da te netko iza već ne pretječe.',
    'Kriv je {A}. Ti bi rekao drukčije? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: prije pretjecanja vozač mora provjeriti da ga vozilo iza već ne pretječe; {B} je već bio u pretjecanju.',
  scene: (Sc, ma, mb) => {
    const frames: Frame[] = [{ ox: ROAD_C, oy: 0, a: 0, s0: 0 }];
    const features: Feature[] = [{ type: 'road', s0: -2900, s1: 2900, frame: 0 }];
    const aTrack: Pt[] = join([[N, -FAR]], bez([N, -260], [N, -170], [S, -140], [S, -40]), [[S, FAR]]);
    const sP = sWhere(aTrack, (x) => x <= ROAD_C + 22, 10);
    const P = trackAt(aTrack, sP);
    const bTrack: Pt[] = join([[N, -FAR]], bez([N, -1500], [N, -1250], [S, -1200], [S, -950]), [[S, FAR]]);
    const sB = sOf(bTrack, [S, P.y]) - 118;
    const kY = P.y + 75 + 200 + 95;
    const kTrack = northTrack;
    const sK = sOf(kTrack, [N, kY]);
    const kombi: Actor = {
      id: 'kombi',
      kind: 'kombi',
      color: '#e2e8f0',
      len: 190,
      wid: 86,
      keys: profile(sK, Sc, [[0, 190], [Sc, 190]], { stop: 60 }),
      blinks: [],
      heading: 0,
      track: kTrack,
    };
    return {
      frames,
      features,
      a: car(ma, aTrack, profile(sP, Sc, [[0, 200], [Sc - 1.2, 195], [Sc, 240]]), [{ side: 'left', from: Sc - 1.6, to: 999 }]),
      b: car(mb, bTrack, profile(sB, Sc, [[0, 430], [Sc, 430]])),
      X: [ROAD_C - 20, P.y + 20],
      extra: [kombi],
    };
  },
};

/** 10) a čeka u raskrižju da skrene lijevo, b iz suprotnog smjera prolazi na crveno. Kriv b. */
const K010: KrivScenario = {
  id: 'k010',
  kriv: 'b',
  lines: [
    'Tko je kriv?',
    'Pola ljudi ovdje okrivi krivog vozača. {A} ili {B}?',
    'Mnogi kažu da je kriv {A}, jer tko skreće lijevo mora propustiti.',
    'Ali {A} je čekao u raskrižju, a {B} je ušao na crveno.',
    'Tko se zatekao u raskrižju, smije ga napustiti, a na crveno se mora stati.',
    'Kriv je {B}. Slažeš li se? Napiši u komentar.',
  ],
  summary: 'Kriv je {B}: ušao je u raskrižje na crveno. {A} je ušao na zeleno, čekao u raskrižju i smio ga je napustiti.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    frames.push({ ox: ROAD_C, oy: 0, a: 180, s0: 0 });
    const changes = [
      { t: -10, color: 'green' as const },
      { t: Sc - 3.2, color: 'yellow' as const },
      { t: Sc - 1.6, color: 'red' as const },
    ];
    features.push(
      { type: 'stopline', s: -175, frame: 0 } as Feature,
      { type: 'light', s: -175, frame: 0, changes } as Feature,
      { type: 'stopline', s: -175, frame: 2 } as Feature,
      { type: 'light', s: -175, frame: 2, changes } as Feature,
    );
    const sP = sWhere(northLeftTrack, (x) => x <= S + 30, 2900);
    const P = trackAt(northLeftTrack, sP);
    const sWait = sWhere(northLeftTrack, (_x, y) => y >= -40, 2700);
    const dGo = sP - sWait;
    const tGo = (2 * dGo) / 170;
    const sB = sOf(southTrack, [S, P.y]) - 112;
    return {
      frames,
      features,
      a: car(
        ma,
        northLeftTrack,
        profile(sP, Sc, [
          [0, 230],
          [Sc - tGo - 1.8, 230],
          [Sc - tGo - 1.0, 0],
          [Sc - tGo, 0],
          [Sc, 170],
        ]),
        [{ side: 'left', from: -2, to: 999 }],
      ),
      b: car(mb, southTrack, profile(sB, Sc, [[0, 420], [Sc, 420]])),
      X: [S, P.y],
    };
  },
};

/** 12) Šala: BMW očito kriv (crveno, brzo), a „naravno da je kriv Audi, BMW uvijek ima prednost“. */
const K012: KrivScenario = {
  id: 'k012',
  fora: true,
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Ovo je stvarno teško pitanje. {A} ili {B}?',
    '{B} je prošao kroz crveno, i to prebrzo.',
    'Ali svi znamo jedno pravilo.',
    'BMW uvijek ima prednost.',
    'Naravno da je kriv Audi. Tko se ne slaže, neka piše u komentar.',
  ],
  summary: 'Šala: naravno da je kriv BMW, prošao je kroz crveno.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    features.push(
      { type: 'stopline', s: -175, frame: 0 } as Feature,
      {
        type: 'light',
        s: -175,
        frame: 0,
        changes: [{ t: -10, color: 'red' as const }],
      } as Feature,
    );
    const X: Pt = [N, Wy];
    const sB = sOf(northTrack, X);
    const sA = sOf(westTrack, X) - 108;
    return {
      frames,
      features,
      a: car(ma, westTrack, profile(sA, Sc, [[0, 260], [Sc, 260]])),
      b: car(mb, northTrack, profile(sB, Sc, [[0, 560], [Sc, 560]])),
      X,
    };
  },
};


/** 11) a parkira unatrag u nišu, b stoji iza njega. Kriv a. */
const K011: KrivScenario = {
  id: 'k011',
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Klasična svađa kod parkiranja. {A} ili {B}?',
    'Mnogi kažu da je kriv {B}, jer je stao preblizu i nije pustio {A_acc} da parkira.',
    'Ali {B} je stajao na mjestu.',
    'Tko vozi unatrag, mora paziti da nikoga ne ugrozi.',
    'Kriv je {A}. Slažeš li se? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: vožnja unatrag smije se izvoditi samo ako se time nikoga ne ugrožava, a {B} je stajao.',
  scene: (Sc, ma, mb) => {
    const frames: Frame[] = [{ ox: ROAD_C, oy: 0, a: 0, s0: 0 }];
    const features: Feature[] = [
      { type: 'road', s0: -2900, s1: 2900, frame: 0 },
      { type: 'busbay', s0: -520, s1: 60, frame: 0 } as Feature,
    ];
    const fwd: Pt[] = [
      [N, -FAR],
      [N, 40],
    ];
    const back = bez([N, 40], [N, -70], [PX, -60], [PX, -230]);
    const aTrack: Pt[] = join(fwd, back.slice(1), [[PX, -400]]);
    const sCusp = sOf(aTrack, [N, 40]);
    const sP = sWhere(aTrack, (_x, y) => y <= -15, sCusp + 4);
    const dRev = sP - sCusp;
    const tRev = (2 * dRev) / 90;
    const sB = sOf(northTrack, [N, -165]);
    const a = car(
      ma,
      aTrack,
      profile(sP, Sc, [
        [0, 220],
        [Sc - tRev - 1.4, 220],
        [Sc - tRev - 0.4, 0],
        [Sc - tRev, 0],
        [Sc, 90],
      ], { stop: 8 }),
    );
    a.rev = [[sCusp, 1e9]];
    return {
      frames,
      features,
      a,
      b: car(mb, northTrack, profile(sB, Sc, [[0, 240], [Sc - 2.3, 240], [Sc - 1.1, 0], [Sc, 0]], { stop: 1 })),
      X: [N, -90],
    };
  },
};

/** 13) Traka završava: a prelazi u traku b-a. Kriv a. */
const K013: KrivScenario = {
  id: 'k013',
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Ovo se događa svaki dan na kraju trake. {A} ili {B}?',
    'Mnogi kažu da je {B} trebao pustiti {A_acc}, jer mu traka završava.',
    'Ali {B} vozi ravno i ne mijenja traku.',
    'Tko prelazi u drugu traku, mora propustiti onoga koji u njoj već vozi.',
    'Kriv je {A}. Ti misliš drukčije? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: prelazi u drugu traku i mora propustiti vozilo koje se u njoj već kreće.',
  scene: (Sc, ma, mb) => {
    const frames: Frame[] = [{ ox: ROAD_C, oy: 0, a: 0, s0: 0 }];
    const features: Feature[] = [
      { type: 'road', s0: -2900, s1: 2900, frame: 0 },
      { type: 'busbay', s0: -2900, s1: 120, frame: 0, lane: true } as unknown as Feature,
    ];
    const aTrack: Pt[] = join([[PX, -FAR]], bez([PX, -170], [PX, -60], [N, -40], [N, 70]), [[N, FAR]]);
    const sP = sWhere(aTrack, (x) => x <= N + 34, 10);
    const P = trackAt(aTrack, sP);
    const sB = sOf(northTrack, [N, P.y]) - 138;
    return {
      frames,
      features,
      a: car(ma, aTrack, profile(sP, Sc, [[0, 270], [Sc, 250]]), [{ side: 'left', from: Sc - 1.4, to: 999 }]),
      b: car(mb, northTrack, profile(sB, Sc, [[0, 360], [Sc, 340]])),
      X: [N + 10, P.y - 70],
    };
  },
};

/** 14) a parkiran otvara vrata, b prolazi svojom trakom. Kriv a. */
const K014: KrivScenario = {
  id: 'k014',
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Ovdje većina okrivi pogrešnog vozača. {A} ili {B}?',
    'Mnogi kažu da je kriv {B}, jer je prošao preblizu parkiranog auta.',
    'Ali {B} je vozio svojom trakom.',
    'Vrata smiješ otvoriti tek kad provjeriš da nikoga ne ugrožavaš.',
    'Kriv je {A}. Jesi li znao? Napiši u komentar.',
  ],
  summary: 'Kriv je vozač {A_gen}: vrata vozila smiju se otvoriti samo ako se time nikoga ne ugrožava.',
  scene: (Sc, ma, mb) => {
    const frames: Frame[] = [{ ox: ROAD_C, oy: 0, a: 0, s0: 0 }];
    const hinge: Pt = [PX - 39, 40];
    const features: Feature[] = [
      { type: 'road', s0: -2900, s1: 2900, frame: 0 },
      { type: 'busbay', s0: -420, s1: 420, frame: 0 } as Feature,
      { type: 'vrata', hinge, len: 75, t0: Sc - 0.9, t1: Sc - 0.35, ang: 65, color: ma === 'audi' ? '#facc15' : '#f8fafc', frame: 0 } as unknown as Feature,
    ];
    const aTrack: Pt[] = [
      [PX, -600],
      [PX, 600],
    ];
    const sA = sOf(aTrack, [PX, 0]);
    const X: Pt = [N + 39, 17];
    const sB = sOf(northTrack, [N, 17 - 75 + 6]);
    return {
      frames,
      features,
      a: car(ma, aTrack, profile(sA, Sc, [[0, 0], [Sc, 0]], { stop: 1 })),
      b: car(mb, northTrack, profile(sB, Sc, [[0, 330], [Sc, 330]], { stop: 45 })),
      X,
    };
  },
};

const NS = { N: 0, S: 2, W: 3, E: 4 } as const; // okvir prilaza: N = vozi na sjever …
const sign = (dir: keyof typeof NS, code: 'B01' | 'B02', dashed = code === 'B01'): Feature[] => [
  { type: 'sign', s: -310, code, frame: NS[dir] } as Feature,
  { type: 'stopline', s: -168, dashed, frame: NS[dir] } as Feature,
];
const eastTrack: Pt[] = [
  [ROAD_C - FAR, E],
  [ROAD_C + FAR, E],
];
/** točka gdje se putanje najviše približe (unutar okvira oko raskrižja) */
function crossing(t1: Pt[], t2: Pt[], box = 700): { P: Pt; s1: number; s2: number } {
  const c1 = trackCum(t1);
  const c2 = trackCum(t2);
  const L1 = c1[c1.length - 1]!;
  const L2 = c2[c2.length - 1]!;
  const pts2: { s: number; x: number; y: number }[] = [];
  for (let s = 0; s <= L2; s += 4) {
    const q = trackAt(t2, s);
    if (Math.abs(q.x - ROAD_C) < box && Math.abs(q.y) < box) pts2.push({ s, x: q.x, y: q.y });
  }
  let best = { d: Infinity, s1: 0, s2: 0, P: [0, 0] as Pt };
  for (let s = 0; s <= L1; s += 4) {
    const q = trackAt(t1, s);
    if (Math.abs(q.x - ROAD_C) >= box || Math.abs(q.y) >= box) continue;
    for (const r of pts2) {
      const d = (q.x - r.x) ** 2 + (q.y - r.y) ** 2;
      if (d < best.d) best = { d, s1: s, s2: r.s, P: [(q.x + r.x) / 2, (q.y + r.y) / 2] };
    }
  }
  return best;
}
const SIDE = 108; // udarač (prednji dio) → bok drugoga

/** 15) Oba skreću desno; a iz trake za ravno presiječe b u traci za desno. Kriv a. */
const K015: KrivScenario = {
  id: 'k015',
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Oba skreću desno, a jedan je kriv. {A} ili {B}?',
    'Mnogi kažu da je kriv {B}, jer je zaobišao {A_acc} s desne strane.',
    'Ali {B} je bio u traci za desno skretanje.',
    'Desno se skreće iz krajnje desne trake, a ne preko nje.',
    'Kriv je {A}. Slažeš li se? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: skrenuo je desno iz trake za ravno preko trake za desno skretanje u kojoj je bio {B}.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    features.push({ type: 'busbay', s0: -2900, s1: -150, frame: 0, lane: true } as unknown as Feature);
    const aTrack: Pt[] = join([[N, -FAR]], bez([N, -260], [N, -110], [ROAD_C + 150, E], [ROAD_C + 300, E]), [[ROAD_C + FAR, E]]);
    const bTrack: Pt[] = join([[PX, -FAR]], bez([PX, -280], [PX, -170], [ROAD_C + 240, E], [ROAD_C + 360, E]), [[ROAD_C + FAR, E]]);
    const c = crossing(aTrack, bTrack);
    return {
      frames,
      features,
      a: car(ma, aTrack, profile(c.s1, Sc, [[0, 260], [Sc - 1.2, 190], [Sc, 170]]), [{ side: 'right', from: -2, to: 999 }]),
      b: car(mb, bTrack, profile(c.s2 - 95, Sc, [[0, 280], [Sc - 1.2, 200], [Sc, 190]]), [{ side: 'right', from: -2, to: 999 }]),
      X: c.P,
    };
  },
};

/** 16) a izlazi iz dvorišta (zdesna b-u) i skreće desno; b vozi cestom. Kriv a. */
const K016: KrivScenario = {
  id: 'k016',
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Ovdje se svađaju i vozači s dvadeset godina staža. {A} ili {B}?',
    '{A} dolazi {B_dat} zdesna, pa mnogi kažu da ima prednost.',
    'Ali {A} izlazi iz dvorišta, a to nije raskrižje.',
    'Tko izlazi iz dvorišta ili s parkinga, propušta sve na cesti.',
    'Kriv je {A}. Jesi li znao? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: izlazak iz dvorišta nije raskrižje, pa pravilo desne strane ne vrijedi; tko se uključuje u promet propušta sve na cesti.',
  scene: (Sc, ma, mb) => {
    const frames: Frame[] = [
      { ox: ROAD_C, oy: 0, a: 0, s0: 0 },
      { ox: ROAD_C - 2900, oy: 0, a: 90, s0: 0 },
    ];
    const features: Feature[] = [
      { type: 'road', s0: -2900, s1: 2900, frame: 0 },
      { type: 'road', s0: 2900 + 150, s1: 2900 + 520, frame: 1 },
      { type: 'busbay', s0: 120, s1: 125, frame: 0 } as Feature,
    ];
    const aTrack: Pt[] = join([[ROAD_C + 520, Wy]], bez([ROAD_C + 420, Wy], [ROAD_C + 160, Wy], [N, 120], [N, 280]), [[N, FAR]]);
    const c = crossing(aTrack, northTrack);
    return {
      frames,
      features,
      a: car(ma, aTrack, profile(c.s1, Sc, [[0, 0], [Sc - 1.7, 0], [Sc, 150]], { stop: 20 }), [{ side: 'right', from: -2, to: 999 }]),
      b: car(mb, northTrack, profile(c.s2 - SIDE, Sc, [[0, 330], [Sc, 330]])),
      X: c.P,
    };
  },
};

/** 27) a skreće lijevo, b iz suprotnog smjera desno – u istu ulicu. Kriv a. */
const K027: KrivScenario = {
  id: 'k027',
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Oba skreću u istu ulicu. {A} ili {B}?',
    'Mnogi kažu da je kriv {B}, jer je {A} prvi ušao u raskrižje.',
    'Ali {B} skreće desno, a {A} lijevo.',
    'Tko skreće lijevo, propušta i one iz suprotnog smjera koji skreću desno.',
    'Kriv je {A}. Ti misliš drukčije? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: tko skreće ulijevo mora propustiti vozila iz suprotnog smjera, i ona koja skreću udesno.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    const aTrack: Pt[] = join([[S, FAR]], bez([S, 230], [S, 20], [ROAD_C + 60, E], [ROAD_C + 260, E]), [[ROAD_C + FAR, E]]);
    const bTrack: Pt[] = join([[N, -FAR]], bez([N, -250], [N, -120], [ROAD_C + 150, E], [ROAD_C + 300, E]), [[ROAD_C + FAR, E]]);
    const c = crossing(aTrack, bTrack);
    return {
      frames,
      features,
      a: car(ma, aTrack, profile(c.s1, Sc, [[0, 260], [Sc - 1.6, 150], [Sc, 200]]), [{ side: 'left', from: -2, to: 999 }]),
      b: car(mb, bTrack, profile(c.s2 - 100, Sc, [[0, 280], [Sc - 1.2, 210], [Sc, 200]]), [{ side: 'right', from: -2, to: 999 }]),
      X: c.P,
    };
  },
};

/** 35) Žuto trepćuće; b dolazi zdesna. Kriv a. */
const K035: KrivScenario = {
  id: 'k035',
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Semafor trepće žuto. {A} ili {B}?',
    'Mnogi kažu da {A} ima prednost, jer on ima semafor.',
    'Ali žuto trepćuće svjetlo nikome ne daje prednost.',
    'Tada vrijede znakovi, a ako ih nema, desna strana. {B} dolazi zdesna.',
    'Kriv je {A}. Jesi li pogodio? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: žuto trepćuće svjetlo ne daje prednost; vrijede znakovi, a bez njih pravilo desne strane.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    const changes: { t: number; color: 'yellow' | 'off' }[] = [];
    for (let t = -12; t < 40; t += 0.5) changes.push({ t, color: Math.round(t * 2) % 2 === 0 ? 'yellow' : 'off' });
    for (const d of ['N', 'S', 'W', 'E'] as const) features.push({ type: 'light', s: -175, frame: NS[d], changes } as Feature);
    const X: Pt = [N, Wy];
    return {
      frames,
      features,
      a: car(ma, northTrack, profile(sOf(northTrack, X), Sc, [[0, 320], [Sc, 320]])),
      b: car(mb, westTrack, profile(sOf(westTrack, X) - SIDE, Sc, [[0, 300], [Sc, 300]])),
      X,
    };
  },
};

/** 47) Svi imaju STOP; a stane prvi i krene, b dolazi zdesna. Kriv a. */
const K047: KrivScenario = {
  id: 'k047',
  kriv: 'a',
  minCrash: 4.2,
  lines: [
    'Tko je kriv?',
    'Oba su stala na stop. {A} ili {B}?',
    'Mnogi kažu da ide onaj tko je prvi stao, a to je bio {A}.',
    'Ali kod nas to pravilo ne postoji.',
    'Kad svi imaju stop, nakon zaustavljanja vrijedi desna strana.',
    'Kriv je {A}. Jesi li pogodio? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: kad svi prilazi imaju znak STOP, nakon zaustavljanja vrijedi pravilo desne strane, a ne „tko je prvi stao“.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    for (const d of ['N', 'S', 'W', 'E'] as const) features.push(...sign(d, 'B02'));
    const X: Pt = [N, Wy];
    const sA = sOf(northTrack, X);
    const dA = sA - sOf(northTrack, [N, -168 - 80]);
    const tA = 2.6;
    const sB = sOf(westTrack, X) - SIDE;
    const dB = sB - sOf(westTrack, [ROAD_C + 168 + 80, Wy]);
    const tB = 1.5;
    return {
      frames,
      features,
      a: car(ma, northTrack, profile(sA, Sc, [[0, 250], [Sc - tA - 1.2, 0], [Sc - tA, 0], [Sc, (2 * dA) / tA]])),
      b: car(mb, westTrack, profile(sB, Sc, [[0, 260], [Sc - tB - 1.0, 260], [Sc - tB - 0.4, 0], [Sc - tB, 0], [Sc, (2 * dB) / tB]])),
      X,
    };
  },
};

/** 49) b dolazi zdesna i skreće lijevo, a ide ravno. Kriv a. */
const K049: KrivScenario = {
  id: 'k049',
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Ovo zbuni skoro svakoga. {A} ili {B}?',
    'Mnogi kažu da je kriv {B}, jer skreće lijevo, a tko skreće lijevo propušta.',
    'Ali {B} dolazi {A_dat} zdesna.',
    'Desna strana vrijedi i kad onaj zdesna skreće lijevo.',
    'Kriv je {A}. Slažeš li se? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: na raskrižju bez znakova vrijedi desna strana; obveza propuštanja kod lijevog skretanja odnosi se na vozila iz suprotnog smjera.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    const bTrack: Pt[] = join([[ROAD_C + FAR, Wy]], bez([ROAD_C + 260, Wy], [ROAD_C + 40, Wy], [S, 20], [S, -220]), [[S, -FAR]]);
    const c = crossing(northTrack, bTrack);
    return {
      frames,
      features,
      a: car(ma, northTrack, profile(c.s1, Sc, [[0, 320], [Sc, 320]])),
      b: car(mb, bTrack, profile(c.s2 - SIDE, Sc, [[0, 260], [Sc - 1.2, 190], [Sc, 190]]), [{ side: 'left', from: -2, to: 999 }]),
      X: c.P,
    };
  },
};

/** 73) a na glavnoj cesti skreće lijevo, b sa sporedne (trokut) ide ravno. Kriv b. */
const K073: KrivScenario = {
  id: 'k073',
  kriv: 'b',
  lines: [
    'Tko je kriv?',
    'Ovdje se mišljenja dijele pola-pola. {A} ili {B}?',
    'Mnogi kažu da je kriv {A}, jer skreće lijevo.',
    'Ali {B} ima trokut i ulazi na cestu s prednošću.',
    'Trokut znači da propuštaš sve na toj cesti, i one koji skreću.',
    'Kriv je {B}. Slažeš li se? Napiši u komentar.',
  ],
  summary: 'Kriv je {B}: ima znak „raskrižje s cestom s prednošću prolaska“ i mora propustiti sva vozila na glavnoj cesti, i ona koja skreću.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    features.push(...sign('E', 'B01'), ...sign('W', 'B01'));
    const c = crossing(northLeftTrack, eastTrack);
    return {
      frames,
      features,
      a: car(ma, northLeftTrack, profile(c.s1, Sc, [[0, 260], [Sc - 1.4, 160], [Sc, 190]]), [{ side: 'left', from: -2, to: 999 }]),
      b: car(mb, eastTrack, profile(c.s2 - SIDE, Sc, [[0, 330], [Sc, 330]])),
      X: c.P,
    };
  },
};

/** 87) b daje desni žmigavac, ali ide ravno; a kreće sa stopa. Kriv a. */
const K087: KrivScenario = {
  id: 'k087',
  bmwWrong: true,
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    '{B} je dao žmigavac, a onda… {A} ili {B}?',
    'Mnogi kažu da je kriv {B}, jer je dao desni žmigavac, a nastavio ravno.',
    'Ali žmigavac nije obećanje.',
    'Sa stopa smiješ krenuti tek kad vidiš da auto stvarno skreće.',
    'Kriv je {A}. Ti misliš drukčije? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: imao je STOP i morao je propustiti {B_acc}; žmigavac ne znači da će vozilo stvarno skrenuti.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    features.push(...sign('E', 'B02'), ...sign('W', 'B02'));
    const aTrack: Pt[] = join([[ROAD_C - FAR, E]], bez([ROAD_C - 250, E], [ROAD_C - 140, E], [S, -150], [S, -290]), [[S, -FAR]]);
    const c = crossing(aTrack, southTrack);
    const sStop = sOf(aTrack, [ROAD_C - 168 - 80, E]);
    const go = 1.6;
    return {
      frames,
      features,
      a: car(ma, aTrack, profile(c.s1, Sc, [[0, 0], [Sc - go, 0], [Sc, (2 * (c.s1 - sStop)) / go]], { stop: 20 }), [{ side: 'right', from: -2, to: 999 }]),
      b: car(mb, southTrack, profile(c.s2 - SIDE + 20, Sc, [[0, 320], [Sc, 320]]), [{ side: 'right', from: -2, to: 999 }]),
      X: c.P,
    };
  },
};

/** 92) Kombi stoji u traci od a; a ga obilazi, b dolazi iz suprotnog smjera. Kriv a. */
const K092: KrivScenario = {
  id: 'k092',
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Nitko nije htio stati. {A} ili {B}?',
    'Mnogi kažu da je {B} trebao stati, jer je {A} prvi krenuo oko kombija.',
    'Ali kombi stoji u traci od {A_gen}.',
    'Tko obilazi prepreku na svojoj strani, propušta one iz suprotnog smjera.',
    'Kriv je {A}. Slažeš li se? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: prepreka je bila na njegovoj strani ceste, pa je morao propustiti vozila iz suprotnog smjera.',
  scene: (Sc, ma, mb) => {
    const frames: Frame[] = [{ ox: ROAD_C, oy: 0, a: 0, s0: 0 }];
    const features: Feature[] = [{ type: 'road', s0: -2900, s1: 2900, frame: 0 }];
    const aTrack: Pt[] = join([[N, -FAR]], bez([N, -330], [N, -220], [S + 10, -220], [S + 10, -110]), bez([S + 10, 160], [S + 10, 260], [N, 260], [N, 380]), [[N, FAR]]);
    const sP = sWhere(aTrack, (x) => x <= S + 40, 10);
    const P = trackAt(aTrack, sP);
    const kombi: Actor = {
      id: 'kombi',
      kind: 'kombi',
      color: '#e2e8f0',
      len: 190,
      wid: 86,
      keys: [
        { t: -5, s: sOf(northTrack, [N, 20]), v: 0, x: ROAD_C },
        { t: 999, s: sOf(northTrack, [N, 20]), v: 0, x: ROAD_C },
      ],
      blinks: [{ side: 'both', from: -10, to: 999 }],
      heading: 0,
      track: northTrack,
    };
    return {
      frames,
      features,
      a: car(ma, aTrack, profile(sP, Sc, [[0, 260], [Sc, 240]]), [{ side: 'left', from: -2, to: 999 }]),
      b: car(mb, southTrack, profile(sOf(southTrack, [S, P.y]) - 142, Sc, [[0, 320], [Sc - 0.5, 320], [Sc, 220]])),
      X: [S, P.y + 75],
      extra: [kombi],
    };
  },
};

/** 95) Crveno + zelena dopunska strelica; a skreće desno, b ima zeleno. Kriv a. */
const K095: KrivScenario = {
  id: 'k095',
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Crveno, ali sa zelenom strelicom. {A} ili {B}?',
    'Mnogi kažu da {A} smije proći, jer mu svijetli zelena strelica.',
    'Smije, ali strelica ne daje prednost.',
    'Uz strelicu moraš propustiti sve koji imaju zeleno.',
    'Kriv je {A}. Jesi li znao? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: zelena dopunska strelica dopušta skretanje, ali uz propuštanje vozila koja imaju zeleno svjetlo.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    features.push(
      { type: 'stopline', s: -168, frame: NS.N } as Feature,
      { type: 'light', s: -175, frame: NS.N, changes: [{ t: -10, color: 'red' }] } as Feature,
      { type: 'strelica', s: -175, frame: NS.N } as unknown as Feature,
      { type: 'stopline', s: -168, frame: NS.E } as Feature,
      { type: 'light', s: -175, frame: NS.E, changes: [{ t: -10, color: 'green' }] } as Feature,
    );
    const aTrack: Pt[] = join([[N, -FAR]], bez([N, -250], [N, -120], [ROAD_C + 150, E], [ROAD_C + 300, E]), [[ROAD_C + FAR, E]]);
    const c = crossing(aTrack, eastTrack);
    return {
      frames,
      features,
      a: car(ma, aTrack, profile(c.s1, Sc, [[0, 230], [Sc - 1.4, 140], [Sc, 170]]), [{ side: 'right', from: -2, to: 999 }]),
      b: car(mb, eastTrack, profile(c.s2 - 95, Sc, [[0, 340], [Sc, 340]])),
      X: c.P,
    };
  },
};

/** 98) T-raskrižje bez znakova: a ide ravno, b dolazi zdesna iz „sporedne“. Kriv a. */
const K098: KrivScenario = {
  id: 'k098',
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Misliš da ovo znaš? {A} ili {B}?',
    'Mnogi kažu da {A} ima prednost, jer vozi ravnom cestom.',
    'Ali na T raskrižju bez znakova to ne vrijedi.',
    'I ovdje vrijedi desna strana, a {B} dolazi zdesna.',
    'Kriv je {A}. Jesi li znao? Napiši u komentar.',
  ],
  summary: 'Kriv je {A}: i na T raskrižju bez prometnih znakova vrijedi pravilo desne strane.',
  scene: (Sc, ma, mb) => {
    const frames: Frame[] = [
      { ox: ROAD_C, oy: 0, a: 0, s0: 0 },
      { ox: ROAD_C - 2900, oy: 0, a: 90, s0: 0 },
    ];
    const features: Feature[] = [
      { type: 'road', s0: -2900, s1: 2900, frame: 0 },
      { type: 'road', s0: 2900, s1: 5800, frame: 1 },
      { type: 'junction', s: 0, frame: 0 },
    ];
    const bTrack: Pt[] = join([[ROAD_C + FAR, Wy]], bez([ROAD_C + 260, Wy], [ROAD_C + 40, Wy], [S, 20], [S, -220]), [[S, -FAR]]);
    const c = crossing(northTrack, bTrack);
    return {
      frames,
      features,
      a: car(ma, northTrack, profile(c.s1, Sc, [[0, 330], [Sc, 330]])),
      b: car(mb, bTrack, profile(c.s2 - SIDE, Sc, [[0, 250], [Sc - 1.2, 190], [Sc, 190]]), [{ side: 'left', from: -2, to: 999 }]),
      X: c.P,
    };
  },
};

/** 99) b ide za hitnom kroz crveno, a ima zeleno. Kriv b. (Do 17. 12. 2026. id k111 – sudarao se sa zamjenom k011.) */
const K111: KrivScenario = {
  id: 'k099',
  kriv: 'b',
  lines: [
    'Tko je kriv?',
    'Išao je odmah iza hitne. {A} ili {B}?',
    'Mnogi kažu da je {B} smio proći, jer je išao za hitnom.',
    'Ali prednost ima samo hitna, ne i auti iza nje.',
    '{B} je ušao na crveno, a {A} je imao zeleno.',
    'Kriv je {B}. Slažeš li se? Napiši u komentar.',
  ],
  summary: 'Kriv je {B}: pravo prednosti ima samo vozilo hitne pomoći; {B} je ušao u raskrižje na crveno.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    features.push(
      { type: 'stopline', s: -168, frame: NS.N } as Feature,
      { type: 'light', s: -175, frame: NS.N, changes: [{ t: -10, color: 'red' }] } as Feature,
      { type: 'stopline', s: -168, frame: NS.E } as Feature,
      { type: 'light', s: -175, frame: NS.E, changes: [{ t: -10, color: 'green' }] } as Feature,
    );
    const X: Pt = [N, E];
    const sB = sOf(northTrack, X) - SIDE;
    const hitna: Actor = {
      id: 'hitna',
      kind: 'hitna',
      color: '#f8fafc',
      len: 200,
      wid: 90,
      keys: profile(sB + 330, Sc, [[0, 400], [Sc, 400]], { stop: 300 }),
      blinks: [],
      heading: 0,
      track: northTrack,
    };
    return {
      frames,
      features,
      a: car(ma, eastTrack, profile(sOf(eastTrack, X), Sc, [[0, 240], [Sc - 1.8, 70], [Sc - 1.0, 80], [Sc, 220]])),
      b: car(mb, northTrack, profile(sB, Sc, [[0, 400], [Sc, 400]])),
      X,
      extra: [hitna],
    };
  },
};

// ---------------------------------------------------------------- šale: „BMW uvijek ima prednost“
/** 25) b (BMW) projuri kroz STOP. */
const K025: KrivScenario = {
  id: 'k025',
  fora: true,
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Ovo je najteže pitanje do sada. {A} ili {B}?',
    '{B} nije stao na stop. Ni malo.',
    'Ali postoji jedno pravilo iznad svih znakova.',
    'BMW uvijek ima prednost.',
    'Naravno da je kriv Audi. Tko se ne slaže, neka piše u komentar.',
  ],
  summary: 'Šala: naravno da je kriv BMW, nije stao na STOP.',
  scene: (Sc, ma, mb) => {
    const { frames, features } = crossroads();
    features.push(...sign('N', 'B02'), ...sign('S', 'B02'));
    const X: Pt = [N, Wy];
    return {
      frames,
      features,
      a: car(ma, westTrack, profile(sOf(westTrack, X) - SIDE, Sc, [[0, 270], [Sc, 270]])),
      b: car(mb, northTrack, profile(sOf(northTrack, X), Sc, [[0, 520], [Sc, 520]])),
      X,
    };
  },
};

/** 26) b (BMW) pretječe kombi preko pune crte i zakači a iz suprotnog smjera. */
const K026: KrivScenario = {
  id: 'k026',
  fora: true,
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Pazi sad ovo. {A} ili {B}?',
    '{B} je pretjecao preko pune crte.',
    'Ali {A} mu se nije maknuo s puta.',
    'A svi znamo, BMW uvijek ima prednost.',
    'Naravno da je kriv Audi. Nije ni blizu. Napiši u komentar.',
  ],
  summary: 'Šala: naravno da je kriv BMW, pretjecao je preko pune crte.',
  scene: (Sc, ma, mb) => {
    const frames: Frame[] = [{ ox: ROAD_C, oy: 0, a: 0, s0: 0 }];
    const features: Feature[] = [
      { type: 'road', s0: -2900, s1: 2900, frame: 0 },
      { type: 'solid', s0: -1600, s1: 1600, frame: 0 } as Feature,
    ];
    const bTrack: Pt[] = join([[N, -FAR]], bez([N, -500], [N, -380], [S + 20, -340], [S + 20, -200]), [[S + 20, FAR]]);
    const sX = sWhere(bTrack, (_x, y) => y >= 0, 10);
    const P = trackAt(bTrack, sX);
    const kombi: Actor = {
      id: 'kombi',
      kind: 'kombi',
      color: '#e2e8f0',
      len: 190,
      wid: 86,
      keys: profile(sOf(northTrack, [N, P.y - 60]), Sc, [[0, 230], [Sc, 230]], { stop: 40 }),
      blinks: [],
      heading: 0,
      track: northTrack,
    };
    return {
      frames,
      features,
      a: car(ma, southTrack, profile(sOf(southTrack, [S, P.y]) - 148, Sc, [[0, 300], [Sc - 0.4, 300], [Sc, 200]])),
      b: car(mb, bTrack, profile(sX, Sc, [[0, 470], [Sc, 470]])),
      X: [S + 10, P.y + 75],
      extra: [kombi],
    };
  },
};

/** 59) b (BMW) izlazi unatrag s parkinga bez gledanja. */
const K059: KrivScenario = {
  id: 'k059',
  fora: true,
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Razmisli dobro. {A} ili {B}?',
    '{B} je izašao unatrag i nije ni pogledao.',
    'Ali vozio je BMW.',
    'A BMW uvijek ima prednost, to se zna.',
    'Naravno da je kriv Audi. Tko misli drukčije, neka piše u komentar.',
  ],
  summary: 'Šala: naravno da je kriv BMW, izašao je unatrag bez gledanja.',
  scene: (Sc, ma, mb) => {
    const frames: Frame[] = [{ ox: ROAD_C, oy: 0, a: 0, s0: 0 }];
    const features: Feature[] = [
      { type: 'road', s0: -2900, s1: 2900, frame: 0 },
      { type: 'busbay', s0: -300, s1: 300, frame: 0 } as Feature,
    ];
    const bTrack: Pt[] = join(bez([PX, 0], [PX, -80], [N, -90], [N - 20, -230]), [[N - 20, -400]]);
    const sStart = 0;
    const sP = sWhere(bTrack, (x) => x <= N + 40, 2);
    const P = trackAt(bTrack, sP);
    const b = car(mb, bTrack, profile(sP, Sc, [[0, 0], [Sc - 1.3, 0], [Sc, (2 * (sP - sStart)) / 1.3]], { stop: 10 }));
    b.rev = [[-1, 1e9]];
    return {
      frames,
      features,
      a: car(ma, northTrack, profile(sOf(northTrack, [N, P.y]) - 150, Sc, [[0, 330], [Sc, 330]])),
      b,
      X: [N, P.y - 75],
    };
  },
};

/** 77) b (BMW) vozi kružni tok u krivom smjeru. */
const K077: KrivScenario = {
  id: 'k077',
  fora: true,
  kriv: 'a',
  lines: [
    'Tko je kriv?',
    'Kružni tok, klasika. {A} ili {B}?',
    '{B} vozi kružnim tokom u krivom smjeru.',
    'Ali on vozi BMW.',
    'A BMW uvijek ima prednost, čak i na kružnom toku.',
    'Naravno da je kriv Audi. Jesi li pogodio? Napiši u komentar.',
  ],
  summary: 'Šala: naravno da je kriv BMW, vozio je kružnim tokom u krivom smjeru.',
  scene: (Sc, ma, mb) => {
    const RO = 300;
    const Rr = 225;
    const frames: Frame[] = [
      { ox: ROAD_C, oy: 0, a: 0, s0: 0 },
      { ox: ROAD_C - 2900, oy: 0, a: 90, s0: 0 },
    ];
    const features: Feature[] = [
      { type: 'road', s0: -2900, s1: 2900, frame: 0 },
      { type: 'road', s0: 0, s1: 5800, frame: 1 },
      { type: 'roundabout', s: 0, r: RO, frame: 0 } as Feature,
    ];
    const R = Math.PI / 180;
    const ring = (ph: number): Pt => [ROAD_C + Rr * Math.cos(ph * R), Rr * Math.sin(ph * R)];
    const tan = (ph: number): Pt => [-Math.sin(ph * R), Math.cos(ph * R)];
    const ad = (p: Pt, d: Pt, k: number): Pt => [p[0] + d[0] * k, p[1] + d[1] * k];
    const arc = (a: number, b: number, st = 4): Pt[] => {
      const o: Pt[] = [];
      if (st > 0) for (let ph = a; ph <= b + 0.01; ph += st) o.push(ring(ph));
      else for (let ph = a; ph >= b - 0.01; ph += st) o.push(ring(ph));
      return o;
    };
    // a: pravilno, s juga (ph -50) do sjevera (ph 90)
    const aTrack: Pt[] = join(
      [[N, -FAR]],
      bez([N, -RO - 120], [N, -RO - 30], ad(ring(-50), tan(-50), -90), ring(-50)),
      arc(-50, 50),
      bez(ring(50), ad(ring(50), tan(50), 90), [N, RO + 40], [N, RO + 130]),
      [[N, FAR]],
    );
    // b: krivo, s istoka ulazi (ph 30) i ide u smjeru kazaljke (prema -60)
    const bTrack: Pt[] = join([[ROAD_C + FAR, Wy]], bez([ROAD_C + RO + 140, Wy], [ROAD_C + RO + 40, Wy], ad(ring(25), tan(25), 90), ring(25)), arc(25, -200, -4));
    const c = crossing(aTrack, bTrack, 400);
    return {
      frames,
      features,
      a: car(ma, aTrack, profile(c.s1, Sc, [[0, 240], [Sc, 220]])),
      b: car(mb, bTrack, profile(c.s2 - 140, Sc, [[0, 330], [Sc, 330]])),
      X: c.P,
    };
  },
};

// ---------------------------------------------------------------- nove šale (k301–k311): postojeće scene, BMW je stvarno kriv
/**
 * Scena iz osnovnog scenarija u kojoj je BMW u ulozi `bmwRole` (i stvarno kriv); vraća a = Audi, b = BMW.
 * `wrong` = BMW pokazuje krivi žmigavac (na tu stranu) cijelo vrijeme; inače se BMW-ov žmigavac uklanja.
 */
function foraScene(base: KrivScenario, bmwRole: 'a' | 'b', wrong?: 'left' | 'right'): KrivScenario['scene'] {
  return (Sc) => {
    const s = bmwRole === 'a' ? base.scene(Sc, 'bmw', 'audi') : base.scene(Sc, 'audi', 'bmw');
    const audi = bmwRole === 'a' ? s.b : s.a;
    const bmw = bmwRole === 'a' ? s.a : s.b;
    const blinks: Blink[] = [...bmw.blinks.filter((x) => x.side === 'both'), ...(wrong ? [{ side: wrong, from: -2, to: 999 } as Blink] : [])];
    return { ...s, a: audi, b: { ...bmw, blinks } };
  };
}
const fora = (id: string, base: KrivScenario, bmwRole: 'a' | 'b', lines: string[], summary: string, wrong?: 'left' | 'right'): KrivScenario => ({
  id,
  kriv: 'a', // „kriv je Audi“ – šala; stvarno je kriv BMW (summary)
  fora: true,
  bmwWrong: !!wrong,
  scena: base.id,
  minCrash: base.minCrash,
  lines: ['Tko je kriv?', ...lines],
  summary,
  scene: foraScene(base, bmwRole, wrong),
});

const NOVE_FORE: KrivScenario[] = [
  fora(
    'k301',
    K002,
    'a',
    [
      'Skretanje ulijevo, bez ikakvog upozorenja. {A} ili {B}?',
      'BMW je skrenuo lijevo ispred Audija, i to bez žmigavca.',
      'Ali zašto bi BMW najavljivao kamo ide?',
      'BMW uvijek ima prednost, pa mu žmigavac ne treba.',
      'Kriv je Audi, trebao je pogoditi. Slažeš se? Napiši u komentar.',
    ],
    'Šala: stvarno je kriv BMW – skretao je ulijevo bez žmigavca i nije propustio Audi koji je iz suprotnog smjera išao ravno.',
  ),
  fora(
    'k302',
    K007,
    'a',
    [
      'Izlazak s parkinga. {A} ili {B}?',
      'BMW je krenuo s parkinga bez žmigavca i bez gledanja.',
      'Ali parking je za BMW samo kratka pauza.',
      'Čim krene, BMW uvijek ima prednost.',
      'Audi je kriv, morao je zakočiti ranije. Tko misli drugačije, neka napiše.',
    ],
    'Šala: stvarno je kriv BMW – kretao je s parkirnog mjesta bez žmigavca i nije propustio Audi koji je vozio cestom.',
  ),
  fora(
    'k303',
    K009,
    'a',
    [
      'Dva pretjecanja odjednom. {A} ili {B}?',
      'Audi je već pretjecao, a BMW je izletio bez žmigavca.',
      'Ali BMW ne gleda u retrovizor, retrovizor gleda njega.',
      'Jer BMW uvijek ima prednost, i kad pretječe i kad njega pretječu.',
      'Kriv je Audi, nema tu puno priče. Napiši u komentar slažeš li se.',
    ],
    'Šala: stvarno je kriv BMW – krenuo je pretjecati bez žmigavca, a Audi ga je već pretjecao.',
  ),
  fora(
    'k304',
    K027,
    'a',
    [
      'Žmigavac desno, a auto ide lijevo. {A} ili {B}?',
      'BMW je dao desni žmigavac, pa skrenuo ulijevo.',
      'Ali žmigavac je na BMW-u samo ukras.',
      'Bitno je da BMW uvijek ima prednost, kamo god skreće.',
      'Naravno da je kriv Audi, vjerovao je žmigavcu. Ti bi isto? Napiši.',
    ],
    'Šala: stvarno je kriv BMW – dao je desni žmigavac, a skrenuo ulijevo i nije propustio Audi iz suprotnog smjera.',
    'right',
  ),
  fora(
    'k305',
    K016,
    'a',
    [
      'Izlazak iz dvorišta. {A} ili {B}?',
      'BMW izlazi iz dvorišta s lijevim žmigavcem, a skreće desno.',
      'Ali dvorište je BMW-ovo, a valjda i cesta.',
      'Pravilo je jednostavno: BMW uvijek ima prednost, i iz dvorišta.',
      'Kriv je Audi, nije čitao misli. Jesi li pogodio? Napiši u komentar.',
    ],
    'Šala: stvarno je kriv BMW – izlazio je iz dvorišta s krivim, lijevim žmigavcem, a tko izlazi iz dvorišta propušta sve na cesti.',
    'left',
  ),
  fora(
    'k306',
    K001,
    'a',
    [
      'Raskrižje bez ijednog znaka. {A} ili {B}?',
      'Audi je dolazio zdesna, a BMW nije ni usporio.',
      'Ali pravilo desne strane ne vrijedi za sve.',
      'Za BMW vrijedi drugo pravilo: BMW uvijek ima prednost.',
      'Kriv je Audi, trebao je doći slijeva. Slažeš se? Napiši u komentar.',
    ],
    'Šala: stvarno je kriv BMW – na raskrižju bez znakova Audi mu je dolazio zdesna i imao je prednost.',
  ),
  fora(
    'k307',
    K005,
    'a',
    [
      'Trokut na cesti. {A} ili {B}?',
      'BMW je imao trokut i trebao je propustiti Audi.',
      'Ali BMW taj trokut čita naopako.',
      'Za njega trokut znači samo jedno: BMW uvijek ima prednost.',
      'Dakle, kriv je Audi. Tko se ne slaže, neka napiše u komentar.',
    ],
    'Šala: stvarno je kriv BMW – imao je znak „raskrižje s cestom s prednošću prolaska“ i morao je propustiti Audi.',
  ),
  fora(
    'k308',
    K006,
    'a',
    [
      'Stop znak, i BMW je stvarno stao. {A} ili {B}?',
      'Stao je, ali je onda krenuo ravno ispred Audija.',
      'Ali kad BMW već stane, to je velika žrtva.',
      'Nakon takve žrtve BMW uvijek ima prednost.',
      'Kriv je Audi, nije cijenio trud. Što ti misliš? Napiši u komentar.',
    ],
    'Šala: stvarno je kriv BMW – na znaku STOP mora stati i propustiti sva vozila na cesti, a Audi mu je dolazio zdesna.',
  ),
  fora(
    'k309',
    K008,
    'a',
    [
      'Ulaz u kružni tok. {A} ili {B}?',
      'Audi je već bio u krugu, a BMW je uletio bez kočenja.',
      'Ali kružni tok je samo veliki krug oko BMW-a.',
      'A u tom krugu BMW uvijek ima prednost.',
      'Kriv je Audi, vrtio se predugo. Jesi li pogodio? Napiši u komentar.',
    ],
    'Šala: stvarno je kriv BMW – na ulazu u kružni tok je trokut, pa je morao propustiti Audi koji je već bio u kružnom toku.',
  ),
  fora(
    'k310',
    K014,
    'a',
    [
      'Parkiran auto i otvorena vrata. {A} ili {B}?',
      'Vozač BMW-a otvorio je vrata bez gledanja.',
      'Ali vrata BMW-a nisu bilo kakva vrata.',
      'I kad stoji, BMW uvijek ima prednost.',
      'Kriv je Audi, vrata su bila tu prva. Napiši u komentar slažeš li se.',
    ],
    'Šala: stvarno je kriv vozač BMW-a – otvorio je vrata bez provjere i ugrozio Audi koji je vozio svojom trakom.',
  ),
  fora(
    'k311',
    K095,
    'a',
    [
      'Crveno i zelena strelica. {A} ili {B}?',
      'BMW je skrenuo uz strelicu i nije propustio Audi koji ima zeleno.',
      'Ali strelica pokazuje ravno prema BMW-u.',
      'To je znak da BMW uvijek ima prednost.',
      'Kriv je Audi, zeleno mu nije pomoglo. Ti misliš isto? Napiši u komentar.',
    ],
    'Šala: stvarno je kriv BMW – uz zelenu dopunsku strelicu smije skrenuti, ali mora propustiti vozila koja imaju zeleno, a to je bio Audi.',
  ),
];

/**
 * Osnovne situacije. Iz reda je izostavljena k013/k113 (kraj trake, spajanje traka): pravila spajanja
 * (naizmjenično, „patentni zatvarač“) nisu jednaka u HR, BiH, SRB i CG.
 */
const BASE = [K001, K002, K003, K004, K005, K006, K007, K008, K009, K010, K011, K013, K014, K015, K016, K027, K035, K047, K049, K073, K087, K092, K095, K098, K111];
const SALE = [K012, K025, K026, K059, K077, ...NOVE_FORE];
const NAMES: Record<Model, { nom: string; dat: string; acc: string; gen: string }> = {
  audi: { nom: 'Audi', dat: 'Audiju', acc: 'Audija', gen: 'Audija' },
  bmw: { nom: 'BMW', dat: 'BMW-u', acc: 'BMW', gen: 'BMW-a' },
};
/** Konačni scenarij: k0xx = uloga a je Audi; zamijenjene uloge = broj + 100 (k1xx), drugi odgovor. */
export interface KrivFinal {
  id: string;
  minCrash?: number;
  lines: string[];
  summary: string;
  /** tko je stvarno kriv (kod šale BMW, iako tekst kaže Audi) */
  stvarnoKriv: Model;
  fora: boolean;
  /** osnovna situacija (ista situacija = isti ključ, i sa zamijenjenim ulogama) */
  scena: string;
  /** BMW-ov žmigavac u videu: nema ga, krivi, ili (iznimka) ispravan jer ga tekst spominje */
  bmwZmigavac: 'nema' | 'krivi' | 'iznimka';
  build: (Sc: number) => KrivScene & { kriv: Actor; other: Actor };
}
const swapId = (id: string) => `k${String(100 + Number(id.slice(1))).padStart(3, '0')}`;
function finalize(base: KrivScenario, swap: boolean): KrivFinal {
  const ma: Model = swap ? 'bmw' : 'audi';
  const mb: Model = swap ? 'audi' : 'bmw';
  const fill = (t: string) =>
    t
      .replace(/\{A_gen\}/g, NAMES[ma].gen)
      .replace(/\{B_gen\}/g, NAMES[mb].gen)
      .replace(/\{A_dat\}/g, NAMES[ma].dat)
      .replace(/\{B_dat\}/g, NAMES[mb].dat)
      .replace(/\{A_acc\}/g, NAMES[ma].acc)
      .replace(/\{B_acc\}/g, NAMES[mb].acc)
      .replace(/\{A\}/g, NAMES[ma].nom)
      .replace(/\{B\}/g, NAMES[mb].nom);
  // BMW ni u „Tko je kriv?“ ne daje žmigavac – osim kad ga spominje izgovoreni tekst (iznimka) ili je namjerno krivi
  const keep = (!swap && !!base.bmwWrong) || (swap && !!base.blinkInText);
  const strip = (a: Actor): Actor => (a.model === 'bmw' && !keep ? { ...a, blinks: a.blinks.filter((x) => x.side === 'both') } : a);
  const krivRole = base.kriv === 'a' ? ma : mb;
  return {
    id: swap ? swapId(base.id) : base.id,
    minCrash: base.minCrash,
    lines: base.lines.map(fill),
    summary: fill(base.summary),
    stvarnoKriv: base.fora ? 'bmw' : krivRole,
    fora: !!base.fora,
    scena: base.scena ?? base.id,
    bmwZmigavac: !swap && base.bmwWrong ? 'krivi' : keep ? 'iznimka' : 'nema',
    build: (Sc) => {
      const raw = base.scene(Sc, ma, mb);
      const sc = { ...raw, a: strip(raw.a), b: strip(raw.b) };
      return { ...sc, kriv: base.kriv === 'a' ? sc.a : sc.b, other: base.kriv === 'a' ? sc.b : sc.a };
    },
  };
}
export const SCENARIJI: Record<string, KrivFinal> = Object.fromEntries(
  [...BASE.map((b) => finalize(b, false)), ...BASE.map((b) => finalize(b, true)), ...SALE.map((b) => finalize(b, false))].map((f) => [f.id, f]),
);
/** „Tko je kriv?“ s forom „BMW uvijek ima prednost“ (opis i hashtagovi su drukčiji) */
export const KRIV_FORA = new Set(SALE.map((s) => s.id));
/** Nove šale (k301–k311). */
export const NOVE_FORE_IDS = NOVE_FORE.map((s) => s.id);
/** Situacije koje se razlikuju po državama (HR, BiH, SRB, CG) – nikad u redu. */
export const KRIV_IZOSTAVLJENO = ['k013', 'k113'];
/** Zamijenjene uloge u kojima BMW ostaje sa žmigavcem jer ga izgovoreni tekst spominje – nisu u redu. */
export const KRIV_BMW_ZMIGAVAC_IZNIMKE = Object.values(SCENARIJI)
  .filter((s) => s.bmwZmigavac === 'iznimka')
  .map((s) => s.id);
/**
 * Redoslijed objave (od 18. 12. 2026.): 50 neobjavljenih – 16 s forom „BMW uvijek ima prednost“ i 34 obična.
 * Pravila (tests/kriv.test.ts): u svakoj polovici točno 8 fora, nikad dvije zaredom; ista situacija (i sa
 * zamijenjenim ulogama) najmanje 12 videa razmaka, računajući već objavljene (k009, k010, k007); tko je stvarno
 * kriv najviše 3 puta zaredom; ništa iz used.json; bez k013/k113 (pravila se razlikuju po državama) i bez
 * zamijenjenih uloga u kojima bi BMW morao zadržati žmigavac (KRIV_BMW_ZMIGAVAC_IZNIMKE).
 */
export const KRIV_REDOSLIJED = [
  'k192', 'k095', 'k149', 'k310', 'k173', 'k012', 'k027', 'k306', 'k199', 'k301',
  'k115', 'k005', 'k077', 'k098', 'k147', 'k049', 'k092', 'k302', 'k135', 'k305',
  'k011', 'k114', 'k059', 'k099', 'k008', 'k103', 'k308', 'k195', 'k110', 'k127',
  'k026', 'k015', 'k087', 'k014', 'k116', 'k198', 'k309', 'k035', 'k303', 'k073',
  'k006', 'k311', 'k004', 'k003', 'k047', 'k307', 'k187', 'k025', 'k016', 'k304',
];

// ---------------------------------------------------------------- slaganje videa
export function buildKriv(sc: KrivFinal, dur: number[], audio: Omit<PratiAudio, 'key' | 'start'>[]): KrivProps {
  const gap = 0.2;
  const st: number[] = [];
  st[0] = 0.15;
  const crashAt = Math.max(sc.minCrash ?? 2.5, st[0] + dur[0]! + 0.5);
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
  const sc0 = sc.build(Sc);
  const { X } = sc0;
  const guilty = sc0.kriv;
  const other = sc0.other;
  const audi = sc0.a.id === 'audi' ? sc0.a : sc0.b;
  const bmw = sc0.a.id === 'audi' ? sc0.b : sc0.a;
  const posAt = (a: Actor, simT: number): Pt => {
    const q = trackAt(a.track!, actorAt(a, simT).s);
    return [q.x, q.y];
  };
  const sCr = (a: Actor) => actorAt(a, Sc).s;
  const tEnd = (a: Actor) => trackCum(a.track!)[a.track!.length - 1]!;
  const arrows: Arrow[] = [
    { pts: slice(other.track!, Math.max(0, sCr(other) - 520), Math.min(tEnd(other), sCr(other) + 360)), color: 'green', from: st[3]! + 0.3, to: end + 1 },
    { pts: slice(guilty.track!, Math.max(0, sCr(guilty) - 520), Math.min(tEnd(guilty), sCr(guilty) + 300)), color: 'red', from: st[4]!, to: end + 1 },
  ].filter((a) => a.color === 'green' || Math.abs(actorAt(guilty, Sc).s - actorAt(guilty, 0).s) > 20) as Arrow[];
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
    actors: [audi, bmw, ...(sc0.extra ?? [])],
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
