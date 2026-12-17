/**
 * Format „Prati bijeli auto – koliko grešaka?“: slaže vožnju od 4 dionice. U svakoj bijeli auto ili napravi grešku
 * ili nešto što samo izgleda kao greška. Točan broj grešaka i obrazloženje (s člankom ZSPC-a) idu u `answer`
 * (za prvi komentar) – u videu se odgovor ne otkriva.
 */
import { hashStr, rng, shuffle } from '../scenarios/build.js';
import { actorAt, frameToWorld, worldAt, worldCircles } from '../video/prati-motion';
import type { Actor, Blink, Feature, Frame, Key, PratiAudio, PratiData, PratiProps, Pt } from '../video/prati-types';
import { LEFT_LANE, RIGHT_LANE, ROAD_C, ROAD_R } from '../video/prati-types';

export const FPS = 30;
let V = 480; // px/s ≈ 50 km/h (auto 150 px ≈ 4,5 m); BMW vozi brže
const CURB_X = ROAD_R - 46; // auto zaustavljen uz desni rub
const WALK_R = ROAD_R + 70; // nogostup desno
const WALK_L = 2 * 540 - WALK_R; // nogostup lijevo

export interface Step {
  /** ključ dionice, npr. semafor-crveno */
  key: string;
  mistake: boolean;
  /** izgleda kao greška, a nije */
  trick: boolean;
  /** objašnjenje za komentar */
  text: string;
  article: string;
}

export interface PratiScenario {
  id: string;
  steps: Step[];
  mistakes: number;
}

class Mover {
  keys: Key[];
  blinks: Blink[] = [];
  constructor(public t: number, public s: number, public v: number, public x: number) {
    this.keys = [{ t, s, v, x }];
  }
  /** pređi `dist` jednoliko ubrzano do brzine v1; opcionalno se pomakni na x */
  go(dist: number, v1: number, x = this.x) {
    const dur = (2 * dist) / (this.v + v1);
    if (!(dur > 0) || !Number.isFinite(dur)) throw new Error(`go: neispravan pomak ${dist} ${this.v}→${v1}`);
    this.t += dur;
    this.s += dist;
    this.v = v1;
    this.x = x;
    this.keys.push({ t: this.t, s: this.s, v: v1, x });
    return this;
  }
  wait(d: number) {
    if (this.v !== 0) throw new Error('wait: vozilo se kreće');
    this.t += d;
    this.keys.push({ t: this.t, s: this.s, v: 0, x: this.x });
    return this;
  }
  /**
   * Žmigavac. Bijeli BMW ga nikad ne daje ('none' – svaki propust se broji), a iznimno da krivi ('wrong' – prvi
   * žmigavac u dionici je na suprotnu stranu, dovoljno dugo da se jasno vidi). Sva četiri ('both') rade normalno.
   */
  signal: 'normal' | 'none' | 'wrong' = 'normal';
  missed = 0;
  wrong: { intended: 'left' | 'right'; shown: 'left' | 'right'; from: number; to: number } | null = null;
  blink(side: Blink['side'], from: number, to: number) {
    if (side === 'both' || this.signal === 'normal') {
      this.blinks.push({ side, from, to });
      return;
    }
    if (this.signal === 'wrong' && !this.wrong) {
      const shown = side === 'left' ? 'right' : 'left';
      const t1 = Math.max(to, from + 2.4);
      this.blinks.push({ side: shown, from, to: t1 });
      this.wrong = { intended: side, shown, from, to: t1 };
      return;
    }
    this.missed++;
  }
}

interface Ctx {
  hero: Mover;
  actors: Actor[];
  features: Feature[];
  r: () => number;
  n: number;
  /** svi okviri (ceste); `f` = okvir u kojem trenutno vozi bijeli auto */
  frames: Frame[];
  f: number;
  heroFrames: number[];
  /** putanja bijelog auta u svijetu (središnja crta ceste po kojoj vozi) */
  track: Pt[];
  roadFrom: Record<number, number>;
  roadTo: Record<number, number>;
  heroRev: [number, number][];
  /** BMW trubi (trenuci u s) */
  honks: number[];
  /** BMW blica dugim svjetlima (trenuci u s) */
  flashes: number[];
  bmw: boolean;
}

const RAD = Math.PI / 180;
function polyLen(pts: Pt[]) {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
  return l;
}
/** Dodaj točke putanji bijelog auta (prva = trenutni položaj na središnjoj crti); vraća duljinu. */
function addTrack(c: Ctx, pts: Pt[]): number {
  const last = c.track[c.track.length - 1]!;
  if (Math.hypot(last[0] - pts[0]![0], last[1] - pts[0]![1]) > 0.5) c.track.push(pts[0]!);
  c.track.push(...pts.slice(1));
  return polyLen(pts);
}
/** Novi okvir bijelog auta (nakon skretanja). */
function newHeroFrame(c: Ctx, f: Frame): number {
  c.frames.push(f);
  c.f = c.frames.length - 1;
  c.heroFrames.push(c.f);
  return c.f;
}
/** Skretanje za 90° (dir 1 = desno, -1 = lijevo) po luku polumjera R (središnja crta), od trenutnog s. */
function turnHero(c: Ctx, dir: 1 | -1, R: number, v: number, x: number, rev = false): number {
  const f = c.frames[c.f]!;
  const s1 = c.hero.s;
  const P = frameToWorld(f, ROAD_C, s1);
  const a = f.a * RAD;
  const fw: Pt = [Math.sin(a), Math.cos(a)];
  const rt: Pt = [Math.cos(a), -Math.sin(a)];
  const C: Pt = [P[0] + dir * R * rt[0], P[1] + dir * R * rt[1]];
  const pts: Pt[] = [P];
  for (let k = 1; k <= 18; k++) {
    const ph = (k / 18) * (Math.PI / 2);
    pts.push([C[0] - dir * R * rt[0] * Math.cos(ph) + R * fw[0] * Math.sin(ph), C[1] - dir * R * rt[1] * Math.cos(ph) + R * fw[1] * Math.sin(ph)]);
  }
  const len = addTrack(c, pts);
  const sA = c.hero.s;
  c.hero.go(len, v, x);
  if (rev) c.heroRev.push([sA, c.hero.s]);
  c.roadTo[c.f] ??= s1 + 1500;
  const end = pts[pts.length - 1]!;
  return newHeroFrame(c, { ox: end[0], oy: end[1], a: f.a + dir * 90, s0: s1 + len, lot: f.lot });
}
/** Okvir poprečne ceste kroz raskrižje (središte na s u okviru f), smjer f.a + 90; cesta ±1600. */
function crossRoad(c: Ctx, J: number): number {
  const f = c.frames[c.f]!;
  const [ox, oy] = frameToWorld(f, ROAD_C, J);
  c.frames.push({ ox, oy, a: f.a + 90, s0: 0 });
  const k = c.frames.length - 1;
  c.features.push({ type: 'road', s0: -1600, s1: 1600, frame: k }, { type: 'junction', s: J, frame: c.f });
  return k;
}
/** Vrijeme kad glumac prvi put dosegne s (ključevi s rastu). */
function timeAtS(keys: Key[], s: number): number {
  const a = { keys, heading: 0 };
  let lo = keys[0]!.t;
  let hi = keys[keys.length - 1]!.t;
  if (actorAt(a, hi).s < s) return hi + (s - actorAt(a, hi).s) / Math.max(1, keys[keys.length - 1]!.v);
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (actorAt(a, m).s < s) lo = m;
    else hi = m;
  }
  return hi;
}

const vehicle = (id: string, kind: Actor['kind'], color: string, m: Mover, heading = 0): Actor => ({
  id,
  kind,
  color,
  len: kind === 'bus' || kind === 'djeca' ? 330 : kind === 'kombi' || kind === 'hitna' ? 170 : kind === 'bicikl' ? 62 : 150,
  wid: kind === 'bus' || kind === 'djeca' ? 96 : kind === 'kombi' || kind === 'hitna' ? 86 : kind === 'bicikl' ? 24 : 78,
  keys: m.keys,
  blinks: m.blinks,
  heading,
});
const ped = (id: string, color: string, keys: Key[], heading: number, visibleFrom?: number): Actor => ({
  id,
  kind: 'pjesak',
  color,
  len: 36,
  wid: 36,
  keys,
  blinks: [],
  heading,
  visibleFrom,
});
const SHIRTS = ['#f97316', '#a855f7', '#22c55e', '#eab308', '#ec4899', '#38bdf8'];
const CARS = ['#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#0d9488', '#64748b'];
const pick = <T>(a: T[], r: () => number) => a[Math.floor(r() * a.length)]!;

/** Pješak hoda od (x0) do (x1) na visini s; `stops` = [x, doKad] gdje stane i čeka. */
function walk(s: number, x0: number, t0: number, pts: [number, number][]): Key[] {
  const SP = 125;
  const keys: Key[] = [{ t: t0, s, v: 0, x: x0 }];
  let t = t0;
  let x = x0;
  for (const [nx, waitUntil] of pts) {
    t += Math.abs(nx - x) / SP;
    x = nx;
    keys.push({ t, s, v: 0, x });
    if (waitUntil > t) {
      t = waitUntil;
      keys.push({ t, s, v: 0, x });
    }
  }
  return keys;
}

// ---------------------------------------------------------------- dionice
type Seg = (c: Ctx, variant: string) => Step;

/** Semafor s pješačkim prijelazom. */
const semafor: Seg = (c, variant) => {
  const h = c.hero;
  const L = h.s + 850; // crta zaustavljanja
  c.features.push({ type: 'stopline', s: L }, { type: 'crosswalk', s: L + 14, sign: false });
  const stopAt = L - 75 - 18;
  if (variant === 'ok') {
    h.go(stopAt - 420 - h.s, V);
    const tb = h.t;
    h.go(420, 0);
    const pedEnd = tb + 0.5 + (WALK_R - WALK_L) / 125;
    const green = Math.max(h.t + 0.6, pedEnd - 0.4);
    c.actors.push(ped(`p${c.n}`, pick(SHIRTS, c.r), walk(L + 60, WALK_L, tb + 0.5, [[WALK_R, 0]]), 90));
    c.features.push({ type: 'light', s: L, changes: [{ t: 0, color: 'red' }, { t: green - 0.8, color: 'redyellow' }, { t: green, color: 'green' }] });
    h.wait(green + 0.25 - h.t);
    h.go(420, V);
    return { key: 'semafor-crveno-stao', mistake: false, trick: false, text: 'Na crveno se zaustavio i krenuo tek na zeleno.', article: 'čl. 59. ZSPC' };
  }
  if (variant === 'zuto') {
    // žuto se upali kad je auto preblizu da bi se sigurno zaustavio → smije proći (čl. 59. st. 1. t. 3.)
    const tCross = h.t + (L - 75 - h.s) / V;
    c.features.push({ type: 'light', s: L, changes: [{ t: 0, color: 'green' }, { t: tCross - 0.45, color: 'yellow' }, { t: tCross + 1.6, color: 'red' }] });
    c.actors.push(ped(`p${c.n}`, pick(SHIRTS, c.r), [{ t: 0, s: L + 60, v: 0, x: WALK_R + 10 }], -90));
    h.go(L + 500 - h.s, V);
    return {
      key: 'semafor-zuto',
      mistake: false,
      trick: true,
      text: 'Žuto se upalilo kad je već bio preblizu crti da bi se sigurno zaustavio – smio je proći.',
      article: 'čl. 59. st. 1. t. 3. ZSPC',
    };
  }
  // crveno – prošao
  c.features.push({ type: 'light', s: L, changes: [{ t: 0, color: 'red' }] });
  c.actors.push(ped(`p${c.n}`, pick(SHIRTS, c.r), [{ t: 0, s: L + 60, v: 0, x: WALK_L - 10 }], 90));
  h.go(L - 300 - h.s, V).go(300, V * 0.85).go(500, V);
  return { key: 'semafor-crveno-prosao', mistake: true, trick: false, text: 'Prošao je kroz crveno svjetlo.', article: 'čl. 59. ZSPC' };
};

/** Pješački prijelaz bez semafora. */
const pjesacki: Seg = (c, variant) => {
  const h = c.hero;
  const C = h.s + 850;
  c.features.push({ type: 'crosswalk', s: C, sign: true });
  const stopAt = C - 75 - 26;
  if (variant === 'ok') {
    h.go(stopAt - 420 - h.s, V);
    const tb = h.t;
    h.go(420, 0);
    const go = Math.max(h.t + 0.4, tb + 2.7);
    c.actors.push(ped(`p${c.n}`, pick(SHIRTS, c.r), walk(C + 45, WALK_R, tb + 0.3, [[WALK_L, 0]]), -90));
    h.wait(go - h.t).go(420, V);
    return { key: 'pjesacki-stao', mistake: false, trick: false, text: 'Zaustavio se i propustio pješaka na prijelazu.', article: 'čl. 134. ZSPC' };
  }
  if (variant === 'ceka') {
    // pješak stoji na rubu i još nije stupio na prijelaz → nije obavezno stati (čl. 134. st. 1.)
    c.actors.push(ped(`p${c.n}`, pick(SHIRTS, c.r), [{ t: 0, s: C + 45, v: 0, x: WALK_R - 22 }], -90));
    h.go(C + 500 - h.s, V);
    return {
      key: 'pjesacki-pjesak-ceka',
      mistake: false,
      trick: true,
      text: 'Pješak je stajao na rubu i još nije stupio na prijelaz – vozač nije morao stati.',
      article: 'čl. 134. st. 1. ZSPC',
    };
  }
  // nije propustio pješaka koji je već stupio na prijelaz (pješak je na drugoj strani ceste – ljudi će se svađati)
  const tPass = h.t + (C - 75 - h.s) / V;
  c.actors.push(ped(`p${c.n}`, pick(SHIRTS, c.r), walk(C + 45, WALK_L, tPass - 2.3, [[485, tPass + 0.55], [WALK_R, 0]]), 90));
  h.go(C + 500 - h.s, V);
  return {
    key: 'pjesacki-nije-propustio',
    mistake: true,
    trick: false,
    text: 'Nije propustio pješaka koji je već stupio na pješački prijelaz.',
    article: 'čl. 134. ZSPC',
  };
};

/** Obilaženje vozila koje stoji u traci (autobus na stajalištu ili dostavno vozilo). */
const obilazi: Seg = (c, variant) => {
  const h = c.hero;
  const isBus = variant.startsWith('bus');
  const ok = variant.endsWith('ok');
  const B = h.s + 950; // središte vozila koje stoji
  const len = isBus ? 330 : 170;
  const m = new Mover(0, B, 0, isBus ? RIGHT_LANE : ROAD_R - 47);
  const a = vehicle(`v${c.n}`, isBus ? 'bus' : 'kombi', isBus ? '#dc2626' : '#e5e7eb', m);
  if (!isBus) a.blinks.push({ side: 'both', from: 0, to: 999 });
  c.actors.push(a);
  if (isBus) c.features.push({ type: 'busstop', s0: B - len / 2 - 40, s1: B + len / 2 + 60 });
  const tail = B - len / 2;
  // približi se usporeno, prijeđi u lijevu traku, obiđi, vrati se
  h.go(tail - 520 - h.s, V);
  h.go(300, V * 0.5);
  const tOut = h.t;
  if (c.bmw) c.honks.push(tOut - 0.6);
  h.go(260, V * 0.5, LEFT_LANE);
  const tIn = h.t;
  h.go(B + len / 2 + 120 - h.s, V * 0.6);
  const tBack = h.t;
  h.go(260, V * 0.8, RIGHT_LANE);
  const tDone = h.t;
  h.go(300, V);
  if (ok) {
    h.blink('left', tOut - 0.9, tIn);
    h.blink('right', tBack - 0.6, tDone);
  }
  const what = isBus ? 'autobus koji stoji na stajalištu' : 'dostavno vozilo koje stoji u traci';
  return ok
    ? {
        key: `obilazi-${isBus ? 'bus' : 'kombi'}-ok`,
        mistake: false,
        trick: true,
        text: `Obišao je ${what} preko isprekidane crte, polako i sa žmigavcem – to je dopušteno.`,
        article: isBus ? 'čl. 41. i 44. ZSPC' : 'čl. 44. ZSPC',
      }
    : {
        key: `obilazi-${isBus ? 'bus' : 'kombi'}-bez-zmigavca`,
        mistake: true,
        trick: false,
        text: `Obišao je ${what}, ali bez pokazivača smjera.`,
        article: 'čl. 44. ZSPC',
      };
};

/**
 * Dolazak iza sporog vozila (položaj van(t), brzina VV). Obični vozač uspori na pristojan razmak;
 * BMW dojuri, naglo zakoči i „nabije se u dupe“ (≈ pola metra), zablica dugim svjetlima i zatrubi.
 * Vraća brzinu kojom ostaje iza vozila.
 */
function approachSlow(c: Ctx, van: (t: number) => number, VV: number): number {
  const h = c.hero;
  const bmw = c.bmw;
  const db = bmw ? 240 : 300;
  const vFollow = bmw ? VV : V * 0.5;
  const gapT = bmw ? 75 + 85 + 18 : 330;
  let c1 = 0;
  for (; c1 < 900; c1 += 5) {
    const T = c1 / V + (2 * db) / (V + vFollow);
    if (van(h.t + T) - (h.s + c1 + db) <= gapT) break;
  }
  h.go(c1, V).go(db, vFollow);
  if (bmw) {
    const t1 = h.t;
    c.flashes.push(t1 + 0.05, t1 + 0.35, t1 + 0.65);
    c.honks.push(t1 + 0.75);
    h.go(vFollow * 1.1, vFollow);
  } else h.go(vFollow * 0.6, vFollow);
  return vFollow;
}

/** Pretjecanje. */
const pretjecanje: Seg = (c, variant) => {
  const h = c.hero;
  const t0 = h.t;
  if (variant === 'ok') {
    // sporo vozilo; pretjecanje sa žmigavcem ulijevo, povratak BEZ žmigavca (dopušteno, čl. 44. st. 3.)
    const VV = V * 0.4;
    const vanS0 = h.s + 520;
    const van = (t: number) => vanS0 + VV * (t - t0);
    // približavanje: krstari do udaljenosti, pa uspori na 0.5V (prilagodba numerički)
    const vF = approachSlow(c, van, VV);
    const t1 = h.t;
    const vTop = c.bmw ? 1.75 * V : 1.3 * V;
    const gap = van(t1) - h.s;
    const D = (gap + 75 + 85 + (c.bmw ? 70 : 110)) / (1 - (VV * 2) / (vF + vTop));
    // izlazak ulijevo na prvih 280 px, pa dalje
    const vMid = vF + ((vTop - vF) * 280) / D;
    h.go(280, vMid, LEFT_LANE);
    const tOut = h.t;
    h.go(D - 280, vTop);
    h.go(300, c.bmw ? 1.4 * V : 1.1 * V, RIGHT_LANE);
    h.go(300, V);
    h.blink('left', t1 - 0.8, tOut + 0.3);
    // kombi nakon pretjecanja skrene k rubu i stane (da ne sustigne kasnije)
    const m = new Mover(t0, vanS0, VV, RIGHT_LANE);
    const tPark = h.t + 0.5;
    m.go(VV * (tPark - t0), VV);
    m.go(260, 0, ROAD_R - 47);
    m.blink('right', tPark - 0.6, 999);
    c.actors.push(vehicle(`v${c.n}`, 'kombi', pick(CARS, c.r), m));
    if (c.bmw) return { key: 'pretjecanje-ok', mistake: false, trick: false, text: 'Pretjecao je sporo vozilo preko isprekidane crte – samo pretjecanje je ovdje dopušteno.', article: 'čl. 66. ZSPC' };
    return {
      key: 'pretjecanje-ok',
      mistake: false,
      trick: true,
      text: 'Pretjecao je preko isprekidane crte sa žmigavcem. Što se vratio u traku bez žmigavca nije greška – nakon pretjecanja to nije obavezno.',
      article: 'čl. 44. st. 3. ZSPC',
    };
  }
  // obišao vozilo koje je stalo da propusti pješaka
  const C = h.s + 1350;
  c.features.push({ type: 'crosswalk', s: C, sign: true });
  const vanStop = C - 85 - 26;
  const sA = vanStop - 85 - 75 - 140; // iza kombija
  h.go(sA - 400 - h.s, V).go(400, V * 0.35);
  const tA = h.t;
  const tvs = tA - 0.3;
  const VV = V * 0.6;
  const vanStart = vanStop - 250 - VV * (tvs - (2 * 250) / VV - t0);
  const m = new Mover(t0, vanStart, VV, RIGHT_LANE);
  m.go(vanStop - 250 - vanStart, VV).go(250, 0);
  if (Math.abs(m.t - tvs) > 0.05) throw new Error('pretjecanje: kombi ne staje na vrijeme');
  const tOut = h.t;
  h.go(260, V * 0.55, LEFT_LANE);
  const tPass = h.t + (C - 75 - h.s) / (V * 0.55);
  h.go(C + 120 + 75 - h.s, V * 0.6);
  const tBack = h.t;
  h.go(280, V * 0.85, RIGHT_LANE).go(300, V);
  h.blink('left', tOut - 0.8, tOut + 0.4);
  h.blink('right', tBack - 0.4, tBack + 0.7);
  c.actors.push(ped(`p${c.n}`, pick(SHIRTS, c.r), walk(C + 45, WALK_R, tvs - 1.0, [[640, tPass + 0.7], [WALK_L, 0]]), -90));
  // kombi čeka pješaka pa krene i stane uz rub
  const pedClear = tPass + 0.7 + (640 - 560) / 125;
  m.wait(pedClear + 0.3 - m.t).go(260, VV * 0.5).go(200, 0, ROAD_R - 47);
  m.blink('right', m.t - 1.2, 999);
  c.actors.push(vehicle(`v${c.n}`, 'kombi', pick(CARS, c.r), m));
  return {
    key: 'obisao-vozilo-pred-prijelazom',
    mistake: true,
    trick: false,
    text: 'Obišao je vozilo koje je stalo da propusti pješaka na prijelazu.',
    article: 'čl. 74. ZSPC',
  };
};

/** Zadnja dionica: zaustavljanje uz rub (putnik izlazi). */
const zaustavlja: Seg = (c, variant) => {
  const h = c.hero;
  const P = h.s + 900; // gdje stane (središte auta)
  if (variant === 'bus') c.features.push({ type: 'busstop', s0: P - 230, s1: P + 200 });
  if (variant === 'prijelaz') c.features.push({ type: 'crosswalk', s: P + 75 + 30, sign: true });
  h.go(P - 420 - h.s, V);
  const tb = h.t;
  h.go(420, 0, CURB_X);
  h.blink('right', tb - 1.0, 999);
  const tStop = h.t;
  h.wait(2.2);
  c.actors.push(ped(`p${c.n}`, pick(SHIRTS, c.r), walk(P - 10, CURB_X + 62, tStop + 0.5, [[WALK_R + 10, 0]]), 90, tStop + 0.5));
  if (variant === 'ok')
    return {
      key: 'zaustavio-uz-rub-ok',
      mistake: false,
      trick: true,
      text: c.bmw ? 'Zaustavio se uz desni rub da putnik izađe – tu nije zabranjeno.' : 'Zaustavio se uz desni rub sa žmigavcem da putnik izađe – tu nije zabranjeno.',
      article: 'čl. 80. i 82. ZSPC',
    };
  if (variant === 'bus')
    return { key: 'zaustavio-na-stajalistu', mistake: true, trick: false, text: 'Zaustavio se na autobusnom stajalištu.', article: 'čl. 82. st. 1. t. 9. ZSPC' };
  return {
    key: 'zaustavio-pred-prijelazom',
    mistake: true,
    trick: false,
    text: 'Zaustavio se manje od 5 m ispred pješačkog prijelaza.',
    article: 'čl. 82. st. 1. t. 1. ZSPC',
  };
};

/** Zadnja dionica: autobus izlazi iz ugibališta. */
const busIzlazi: Seg = (c, variant) => {
  const h = c.hero;
  const B = h.s + 1100; // središte autobusa u ugibalištu
  c.features.push({ type: 'busbay', s0: B - 300, s1: B + 260 });
  const bx = ROAD_R + 52;
  const m = new Mover(0, B, 0, bx);
  if (variant === 'ok') {
    h.go(B - 165 - 75 - 320 - 450 - h.s, V);
    const tb = h.t;
    h.go(450, 0);
    m.wait(tb + 0.2).go(320, V * 0.45, RIGHT_LANE).go(500, V * 0.9);
    m.blink('left', 0, tb + 1.3);
    h.wait(Math.max(0.5, tb + 1.7 - h.t)).go(500, V * 0.85);
    c.actors.push(vehicle(`v${c.n}`, 'bus', '#dc2626', m));
    return {
      key: 'propustio-autobus',
      mistake: false,
      trick: false,
      text: 'Pustio je gradski autobus da se uključi u promet sa stajališta.',
      article: 'čl. 45. st. 3. ZSPC',
    };
  }
  // ne propušta: autobus krene, pa mora naglo stati
  const tPassBus = h.t + (B - 165 - h.s) / V;
  m.wait(tPassBus - 1.6).go(70, V * 0.2, bx - 8).go(40, 0, bx - 12);
  m.wait(tPassBus + 1.6 - m.t).go(260, V * 0.4, RIGHT_LANE);
  m.blink('left', 0, 999);
  h.go(B + 700 - h.s, V);
  c.actors.push(vehicle(`v${c.n}`, 'bus', '#dc2626', m));
  return {
    key: 'nije-propustio-autobus',
    mistake: true,
    trick: false,
    text: 'Nije pustio gradski autobus da se uključi u promet sa stajališta, iako je mogao bez naglog kočenja.',
    article: 'čl. 45. st. 3. ZSPC',
  };
};


/** Hitna s rotirkom dolazi odostraga. */
const hitna: Seg = (c, variant) => {
  const h = c.hero;
  const t0 = h.t;
  const VA = V * 1.45;
  if (variant === 'ok') {
    // makne se udesno i uspori, hitna prođe lijevom trakom
    h.go(250, V);
    const tSee = h.t;
    h.go(380, V * 0.35, CURB_X + 6);
    h.blink('right', tSee - 0.3, h.t + 0.2);
    h.go(160, V * 0.35);
    const tSlow = h.t;
    // hitna: kreće iza kadra, prolazi lijevom trakom
    const m = new Mover(t0, h.keys.find((k) => k.t >= t0)!.s - 700, VA, RIGHT_LANE);
    m.go(VA * (tSee + 0.2 - t0), VA).go(300, VA, LEFT_LANE);
    m.go(VA * (tSlow + 1.2 - m.t), VA);
    const back = Math.max(tSlow, m.t - 0.4);
    h.go(Math.max(60, (V * 0.35) * (back - h.t)), V * 0.35);
    const tBack = h.t;
    h.go(320, V * 0.8, RIGHT_LANE).go(250, V);
    h.blink('left', tBack - 0.5, h.t - 0.3);
    c.actors.push({ ...vehicle(`v${c.n}`, 'hitna', '#f8fafc', m), visibleTo: m.t + 1.5 });
    return { key: 'propustio-hitnu', mistake: false, trick: false, text: 'Maknuo se udesno i propustio hitnu s uključenim rotirkama.', article: 'čl. 152. ZSPC' };
  }
  // ne propušta: hitna visi iza njega pa ga obiđe
  const D = 1500;
  h.go(D, V);
  const m = new Mover(t0, h.keys.find((k) => k.t >= t0)!.s - 700, VA, RIGHT_LANE);
  const sHero = (t: number) => h.keys[0] && t; // placeholder (ne koristi se)
  void sHero;
  // dostigne ga i ide iza njega na 260 px
  const catchT = (700 - 260) / (VA - V);
  m.go(VA * catchT, V);
  m.go(V * 1.1, V); // 1,1 s iza njega
  m.go(320, V * 1.4, LEFT_LANE).go(V * 1.4 * 1.2, VA * 1.1);
  if (h.t < m.t) h.go(V * (m.t - h.t + 0.2), V);
  c.actors.push({ ...vehicle(`v${c.n}`, 'hitna', '#f8fafc', m), visibleTo: m.t + 1.5 });
  return { key: 'nije-propustio-hitnu', mistake: true, trick: false, text: 'Nije se maknuo hitnoj s uključenim rotirkama – vozila ih moraju propustiti.', article: 'čl. 152. ZSPC' };
};

/** Autobus kojim se prevoze djeca stoji uz rub, sva četiri žmigavca; djeca izlaze. */
const djeca: Seg = (c, variant) => {
  const h = c.hero;
  const B = h.s + 900;
  const m = new Mover(0, B, 0, ROAD_R - 50);
  m.blink('both', 0, 999);
  const a = vehicle(`v${c.n}`, 'djeca', '#f59e0b', m);
  c.actors.push(a);
  const tail = B - 165;
  if (variant === 'ok') {
    h.go(tail - 120 - 75 - 420 - h.s, V);
    const tb = h.t;
    h.go(420, 0);
    // djeca izlaze dok on čeka
    for (let i = 0; i < 3; i++)
      c.actors.push(ped(`d${c.n}${i}`, pick(SHIRTS, c.r), walk(B - 60 + i * 30, ROAD_R + 24, tb + 0.4 + i * 0.5, [[WALK_R + 20 + i * 12, 0]]), 90, tb + 0.4 + i * 0.5));
    h.wait(tb + 2.6 - h.t);
    const tGo = h.t;
    h.go(200, V * 0.4, LEFT_LANE).go(B + 165 + 140 - h.s, V * 0.6);
    const tBack = h.t;
    h.go(260, V * 0.85, RIGHT_LANE).go(250, V);
    h.blink('left', tGo - 0.6, tGo + 0.5);
    h.blink('right', tBack - 0.4, tBack + 0.6);
    a.blinks = [{ side: 'both', from: 0, to: tb + 2.4 }];
    return { key: 'stao-iza-djecjeg-busa', mistake: false, trick: false, text: 'Zaustavio se iza autobusa iz kojeg su izlazila djeca i pričekao.', article: 'čl. 41. st. 4. ZSPC' };
  }
  // polako i sa žmigavcem obiđe – izgleda pristojno, ali je prekršaj
  h.go(tail - 520 - h.s, V).go(300, V * 0.4);
  const tOut = h.t;
  for (let i = 0; i < 3; i++)
    c.actors.push(ped(`d${c.n}${i}`, pick(SHIRTS, c.r), walk(B - 60 + i * 30, ROAD_R + 24, tOut - 1.2 + i * 0.5, [[WALK_R + 20 + i * 12, 0]]), 90, tOut - 1.2 + i * 0.5));
  h.go(220, V * 0.4, LEFT_LANE).go(B + 165 + 140 - h.s, V * 0.45);
  const tBack = h.t;
  h.go(260, V * 0.8, RIGHT_LANE).go(250, V);
  h.blink('left', tOut - 0.8, tOut + 0.6);
  h.blink('right', tBack - 0.4, tBack + 0.6);
  return {
    key: 'obisao-djecji-bus',
    mistake: true,
    trick: false,
    text: `Obišao je autobus koji prevozi djecu dok djeca izlaze (uključena sva četiri žmigavca) – mora stati i čekati, makar polako${c.bmw ? '' : ' i sa žmigavcem'}.`,
    article: 'čl. 41. st. 4. ZSPC',
  };
};

/** Biciklist uz desni rub. */
const biciklist: Seg = (c, variant) => {
  const h = c.hero;
  const t0 = h.t;
  const VB = V * 0.33;
  const b0 = h.s + 700;
  const bike = (t: number) => b0 + VB * (t - t0);
  const close = variant === 'blizu';
  // dostigni ga
  let c1 = 0;
  for (; c1 < 900; c1 += 5) if (bike(t0 + c1 / V) - (h.s + c1) <= 330) break;
  h.go(c1, V);
  const tOut = h.t;
  if (c.bmw) c.honks.push(tOut - 0.4);
  const x = close ? RIGHT_LANE - 22 : LEFT_LANE + 10;
  h.go(260, c.bmw ? V * 1.15 : V * 0.9, x);
  const D = bike(h.t) - h.s + 75 + 31 + 120;
  h.go(D / (1 - (VB * 2) / (1.9 * V)) * 0.9, V);
  const tBack = h.t;
  h.go(260, V, RIGHT_LANE).go(200, V);
  if (!close) h.blink('left', tOut - 0.7, tOut + 0.4);
  const m = new Mover(t0, b0, VB, ROAD_R - 30);
  m.go(VB * (h.t + 2 - t0), VB);
  void tBack;
  c.actors.push({ ...vehicle(`v${c.n}`, 'bicikl', pick(SHIRTS, c.r), m), visibleTo: h.t + 1.5 });
  return close
    ? {
        key: 'pretekao-biciklista-preblizu',
        mistake: true,
        trick: false,
        text: 'Pretekao je biciklista bez izlaska iz svoje trake, na pola metra od njega – time ga ugrožava.',
        article: 'čl. 66. st. 2. ZSPC',
      }
    : { key: 'pretekao-biciklista', mistake: false, trick: false, text: c.bmw ? 'Pretekao je biciklista s dovoljno razmaka.' : 'Pretekao je biciklista sa žmigavcem i s dovoljno razmaka.', article: 'čl. 66. ZSPC' };
};

/** Pretjecanje dok iz suprotnog smjera dolazi auto. */
const nailazi: Seg = (c, variant) => {
  const h = c.hero;
  const t0 = h.t;
  const VV = V * 0.4;
  const vanS0 = h.s + 520;
  const van = (t: number) => vanS0 + VV * (t - t0);
  const vF = approachSlow(c, van, VV);
  const t1 = h.t;
  const vTop = c.bmw ? 1.75 * V : 1.3 * V;
  const VO = V * 0.9;
  if (variant === 'ok') {
    // čeka da prođe auto iz suprotnog smjera, pa pretječe
    const oS = h.s + 950;
    h.go(vF * 1.6, vF);
    const o = new Mover(t0, oS + VO * (t1 - t0), -VO, LEFT_LANE);
    o.go(-VO * 6, -VO);
    c.actors.push({ ...vehicle(`o${c.n}`, 'auto', pick(CARS, c.r), o, 180), visibleTo: o.t + 1.5 });
    const tPass = t1 + (oS - h.s + 400) / (VO + vF);
    if (h.t < tPass) h.go(vF * (tPass - h.t), vF);
    const t2 = h.t;
    const gap = van(t2) - h.s;
    const D = (gap + 270) / (1 - (VV * 2) / (vF + vTop));
    h.go(280, V * 0.8, LEFT_LANE);
    h.go(D - 280, vTop);
    h.go(300, c.bmw ? 1.4 * V : 1.1 * V, RIGHT_LANE).go(300, V);
    h.blink('left', t2 - 0.8, t2 + 0.6);
    h.blink('right', h.t - 1.1, h.t - 0.4);
  } else {
    // krene pretjecati – auto iz suprotnog smjera mora naglo kočiti
    const t2 = h.t;
    const gap = van(t2) - h.s;
    const D = (gap + 270) / (1 - (VV * 2) / (vF + vTop));
    h.go(280, V * 0.8, LEFT_LANE);
    h.go(D - 280, vTop);
    const tRet = h.t;
    h.go(300, c.bmw ? 1.4 * V : 1.1 * V, RIGHT_LANE).go(300, V);
    h.blink('left', t2 - 0.8, t2 + 0.6);
    // auto iz suprotnog smjera: stane 140 px ispred mjesta gdje se BMW vraća
    const stopS = h.keys.find((k) => k.t >= tRet)!.s + 75 + 75 + 160;
    const brakeT = tRet - 0.6;
    const o = new Mover(t0, stopS + 280 + VO * (brakeT - t0), -VO, LEFT_LANE);
    o.go(-VO * (brakeT - t0), -VO).go(-280, 0);
    o.wait(1.0).go(-300, -VO * 0.8);
    c.actors.push({ ...vehicle(`o${c.n}`, 'auto', pick(CARS, c.r), o, 180), visibleTo: o.t + 1.5 });
  }
  // sporo vozilo poslije skrene k rubu i stane
  const m = new Mover(t0, vanS0, VV, RIGHT_LANE);
  const tPark = h.t + 0.5;
  m.go(VV * (tPark - t0), VV).go(260, 0, ROAD_R - 47);
  m.blink('right', tPark - 0.6, 999);
  c.actors.push(vehicle(`v${c.n}`, 'kombi', pick(CARS, c.r), m));
  return variant === 'ok'
    ? { key: 'pricekao-pa-pretekao', mistake: false, trick: false, text: 'Pričekao je da prođe auto iz suprotnog smjera, pa tek onda pretjecao.', article: 'čl. 66. st. 1. ZSPC' }
    : {
        key: 'pretjecao-a-nailazi-auto',
        mistake: true,
        trick: false,
        text: 'Pretjecao je iako je iz suprotnog smjera dolazio auto koji je zbog njega morao kočiti.',
        article: 'čl. 66. st. 1. ZSPC',
      };
};

/** Pješak prelazi izvan prijelaza – auto stane. */
const izvanPrijelaza: Seg = (c) => {
  const h = c.hero;
  const P = h.s + 850;
  const stopAt = P - 75 - 120;
  h.go(stopAt - 420 - h.s, V);
  const tb = h.t;
  h.go(420, 0);
  c.actors.push(ped(`p${c.n}`, pick(SHIRTS, c.r), walk(P, WALK_R, tb - 0.4, [[WALK_L, 0]]), -90));
  const go = tb - 0.4 + (WALK_R - 520) / 125 + 0.3;
  h.wait(Math.max(0.4, go - h.t)).go(420, V);
  return {
    key: 'stao-pjesaku-izvan-prijelaza',
    mistake: false,
    trick: true,
    text: 'Stao je pješaku koji prelazi izvan prijelaza. Pješak griješi, ali vozač ga ne smije ugroziti – zaustavljanje je ispravno.',
    article: 'čl. 43. ZSPC',
  };
};

// ---------------------------------------------------------------- raskrižja, kružni tok, parking

/** Auto na poprečnoj cesti koje stane pred raskrižjem (dir 1 = dolazi slijeva, -1 = zdesna) i čeka do `until`. */
function crossCar(c: Ctx, k: number, dir: 1 | -1, tStop: number, until: number, color: string): Actor {
  const Vc = V * 0.8;
  const stopS = -dir * (140 + 75 + 15);
  const brake = 260;
  const t0 = Math.max(0, tStop - (2 * brake) / Vc - 1.6);
  const m = new Mover(t0, stopS - dir * (brake + Vc * (tStop - (2 * brake) / Vc - t0)), dir * Vc, dir === 1 ? RIGHT_LANE : LEFT_LANE);
  m.go(dir * (Vc * (tStop - (2 * brake) / Vc - t0)), dir * Vc).go(dir * brake, 0);
  m.wait(Math.max(0.2, until - m.t)).go(dir * 400, dir * Vc).go(dir * 1200, dir * Vc);
  return { ...vehicle(`x${c.n}`, 'auto', color, m, dir === 1 ? 0 : 180), frame: k, visibleTo: m.t + 0.5 };
}
/** Auto na poprečnoj cesti koje samo prođe raskrižjem (središte u t). */
function crossPass(c: Ctx, k: number, dir: 1 | -1, tCenter: number, color: string): Actor {
  const Vc = V * 0.9;
  const m = new Mover(tCenter - 3, -dir * Vc * 3, dir * Vc, dir === 1 ? RIGHT_LANE : LEFT_LANE);
  m.go(dir * Vc * 6, dir * Vc);
  return { ...vehicle(`y${c.n}`, 'auto', color, m, dir === 1 ? 0 : 180), frame: k, visibleTo: m.t };
}

/** Raskrižje sa znakom na mojoj cesti: STOP (B02) ili trokut (B01). Idem ravno. */
const raskrizjeZnak: Seg = (c, variant) => {
  const h = c.hero;
  const J = h.s + 950;
  const k = crossRoad(c, J);
  const stop = variant !== 'b01';
  c.features.push({ type: 'sign', s: J - 200, code: stop ? 'B02' : 'B01' }, { type: 'stopline', s: J - 152, dashed: !stop });
  const stopAt = J - 152 - 75 - 6;
  if (variant === 'stop-ok') {
    h.go(stopAt - 420 - h.s, V).go(420, 0);
    const tStop = h.t;
    c.actors.push(crossPass(c, k, 1, tStop + 0.7, pick(CARS, c.r)));
    h.wait(1.6).go(500, V * 0.9).go(400, V);
    return { key: 'stop-stao', mistake: false, trick: false, text: 'Na znaku STOP potpuno se zaustavio, propustio auto i tek onda krenuo.', article: 'Pravilnik NN 92/19, znak B02' };
  }
  if (variant === 'stop-kotrlja') {
    h.go(stopAt - 420 - h.s, V).go(420, V * 0.09).go(120, V * 0.15).go(500, V * 0.9).go(300, V);
    c.actors.push(crossPass(c, k, -1, h.t + 1.5, pick(CARS, c.r)));
    return {
      key: 'stop-nije-stao',
      mistake: true,
      trick: false,
      text: 'Na znaku STOP samo je jako usporio, ali se nije potpuno zaustavio – na STOP se mora stati, makar cesta bila prazna.',
      article: 'Pravilnik NN 92/19, znak B02',
    };
  }
  // B01: uspori, cesta prazna, prođe bez zaustavljanja – dopušteno
  h.go(J - 600 - h.s, V).go(350, V * 0.45).go(500, V * 0.8).go(300, V);
  c.actors.push(crossPass(c, k, 1, h.t + 2.2, pick(CARS, c.r)));
  return {
    key: 'trokut-nije-stao',
    mistake: false,
    trick: true,
    text: 'Na trokutu (B01) nije stao, samo je usporio jer nitko nije dolazio – trokut ne traži zaustavljanje, samo propuštanje.',
    article: 'Pravilnik NN 92/19, znak B01',
  };
};

/** Raskrižje jednakih cesta (bez znakova) – pravilo desne strane. Idem ravno. */
const raskrizjeJednako: Seg = (c, variant) => {
  const h = c.hero;
  const J = h.s + 950;
  const k = crossRoad(c, J);
  h.go(J - 600 - h.s, V).go(300, V * 0.6);
  const tIn = timeAtS([...h.keys, { t: h.t + 2, s: h.s + V * 0.6 * 2, v: V * 0.6, x: h.x }], J - 140 - 75);
  const fromRight = variant === 'desna';
  h.go(J + 140 + 75 - h.s, V * 0.6);
  const tOut = h.t;
  h.go(400, V);
  c.actors.push(crossCar(c, k, fromRight ? -1 : 1, tIn + 0.1, tOut + 0.2, pick(CARS, c.r)));
  return fromRight
    ? {
        key: 'nije-propustio-desnog',
        mistake: true,
        trick: false,
        text: 'Na raskrižju bez znakova prošao je ispred auta koji je dolazio zdesna – desni ima prednost.',
        article: 'čl. 57. st. 1. ZSPC',
      }
    : {
        key: 'prosao-ispred-lijevog',
        mistake: false,
        trick: true,
        text: 'Prošao je ispred auta koji je dolazio slijeva – na raskrižju bez znakova on ima prednost (pravilo desne strane), lijevi mora čekati.',
        article: 'čl. 57. st. 1. ZSPC',
      };
};

/** Skretanje ulijevo, iz suprotnog smjera dolazi auto ravno. */
const skretanjeLijevo: Seg = (c, variant) => {
  const h = c.hero;
  const J = h.s + 950;
  crossRoad(c, J);
  const fMain = c.f;
  const R = 150;
  const t0 = h.t;
  const VO = V * 0.85;
  if (variant === 'ok') {
    h.go(J - R - 20 - 380 - h.s, V).go(380, 0);
    const tStop = h.t;
    h.blink('left', tStop - 2.2, tStop + 3.5);
    // nadolazeći prođe pokraj njega
    const tPassO = tStop + 0.9;
    const o = new Mover(t0, J + VO * (tPassO - t0), -VO, LEFT_LANE);
    o.go(-VO * (tPassO - t0 + 3), -VO);
    c.actors.push({ ...vehicle(`o${c.n}`, 'auto', pick(CARS, c.r), o, 180), visibleTo: o.t });
    h.wait(tPassO + 0.9 - h.t).go(20, V * 0.15);
    turnHero(c, -1, R, V * 0.5, RIGHT_LANE);
    c.roadFrom[c.f] = c.frames[c.f]!.s0 + 1600 - R - 5;
    h.go(400, V);
    return { key: 'lijevo-pricekao', mistake: false, trick: false, text: 'Pri skretanju ulijevo pričekao je auto iz suprotnog smjera.', article: 'čl. 57. st. 2. ZSPC' };
  }
  h.go(J - R - 420 - h.s, V).go(420, V * 0.45);
  const tTurn = h.t;
  h.blink('left', tTurn - 2.2, tTurn + 1.2);
  turnHero(c, -1, R, V * 0.55, RIGHT_LANE);
  c.roadFrom[c.f] = c.frames[c.f]!.s0 + 1600 - R - 5;
  h.go(400, V);
  // nadolazeći mora naglo stati na svom ulazu u raskrižje
  const stopS = J + 140 + 75 + 20;
  const tStop = tTurn + 0.5;
  const brake = 240;
  const start = stopS + brake + VO * (tStop - (2 * brake) / VO - t0);
  const o = new Mover(t0, start, -VO, LEFT_LANE);
  o.go(-(start - stopS - brake), -VO).go(-brake, 0).wait(1.4).go(-400, -VO).go(-1500, -VO);
  c.actors.push({ ...vehicle(`o${c.n}`, 'auto', pick(CARS, c.r), o, 180), visibleTo: o.t, frame: fMain });
  return {
    key: 'lijevo-nije-propustio',
    mistake: true,
    trick: false,
    text: 'Skrenuo je ulijevo ispred auta koji je iz suprotnog smjera išao ravno – morao ga je propustiti.',
    article: 'čl. 57. st. 2. ZSPC',
  };
};

/** Skretanje udesno, u ulici je pješački prijelaz s pješakom. */
const skretanjeDesno: Seg = (c, variant) => {
  const h = c.hero;
  const J = h.s + 950;
  crossRoad(c, J);
  const R = 150;
  h.go(J - R - 420 - h.s, V).go(420, V * 0.4);
  h.blink('right', h.t - 2.0, h.t + 1.0);
  turnHero(c, 1, R, V * 0.4, RIGHT_LANE);
  c.roadFrom[c.f] = c.frames[c.f]!.s0 + 1600 - R - 5;
  const s0 = h.s;
  const CW = s0 + 120;
  c.features.push({ type: 'crosswalk', s: CW, sign: false });
  if (variant === 'ok') {
    h.go(CW - 26 - 75 - h.s, 0);
    const tStop = h.t;
    c.actors.push(ped(`p${c.n}`, pick(SHIRTS, c.r), walk(CW + 45, WALK_R, tStop - 1.4, [[WALK_L, 0]]), -90));
    h.wait(Math.max(0.6, tStop - 1.4 + (WALK_R - 470) / 125 - h.t)).go(400, V * 0.8).go(300, V);
    return { key: 'desno-propustio-pjesaka', mistake: false, trick: false, text: 'Pri skretanju udesno stao je i propustio pješaka na prijelazu.', article: 'čl. 134. ZSPC' };
  }
  const tPass = timeAtS([...h.keys, { t: h.t + 3, s: h.s + V * 0.4 * 3, v: V * 0.4, x: h.x }], CW - 75);
  h.go(CW + 200 - h.s, V * 0.6).go(300, V);
  c.actors.push(ped(`p${c.n}`, pick(SHIRTS, c.r), walk(CW + 45, WALK_L, tPass - 1.8, [[470, tPass + 0.9], [WALK_R, 0]]), 90));
  return {
    key: 'desno-nije-propustio-pjesaka',
    mistake: true,
    trick: false,
    text: 'Skrenuo je udesno i prošao preko prijelaza na koji je pješak već stupio.',
    article: 'čl. 134. ZSPC',
  };
};

/** Kružni tok: ulaz uz trokut (B01), izlaz ravno, desno ili lijevo. */
const kruzni: Seg = (c, variant) => {
  const h = c.hero;
  const f = c.frames[c.f]!;
  const RO = 300;
  const Rr = 225;
  const Cs = h.s + 1150;
  c.features.push({ type: 'roundabout', s: Cs, r: RO }, { type: 'sign', s: Cs - RO - 90, code: 'B01' }, { type: 'stopline', s: Cs - RO - 8, dashed: true });
  c.roadTo[c.f] = Cs - RO + 20;
  const L = (u: number, d: number): Pt => frameToWorld(f, ROAD_C + u, Cs + d);
  const ring = (ph: number, r = Rr): Pt => L(r * Math.cos(ph * RAD), r * Math.sin(ph * RAD));
  const bez = (p0: Pt, p1: Pt, p2: Pt, p3: Pt, n = 14): Pt[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const u = i / n;
      const w = [(1 - u) ** 3, 3 * u * (1 - u) ** 2, 3 * u * u * (1 - u), u ** 3];
      return [w[0]! * p0[0] + w[1]! * p1[0] + w[2]! * p2[0] + w[3]! * p3[0], w[0]! * p0[1] + w[1]! * p1[1] + w[2]! * p2[1] + w[3]! * p3[1]] as Pt;
    });
  const tan = (ph: number): Pt => {
    const a = L(-Math.sin(ph * RAD), Math.cos(ph * RAD));
    const o = L(0, 0);
    return [a[0] - o[0], a[1] - o[1]];
  };
  const add = (p: Pt, d: Pt, k: number): Pt => [p[0] + d[0] * k, p[1] + d[1] * k];
  const beta = pick([0, 90, 90, 180], c.r); // izlaz: desno, ravno, lijevo
  const ph1 = -50;
  const ph2 = beta - 40;
  // ulaz
  const A = L(0, -RO - 110);
  const entry = bez(A, L(0, -RO - 30), add(ring(ph1), tan(ph1), -90), ring(ph1));
  const arc: Pt[] = [];
  for (let ph = ph1; ph <= ph2 + 0.01; ph += 5) arc.push(ring(ph));
  const B = L((RO + 110) * Math.cos(beta * RAD), (RO + 110) * Math.sin(beta * RAD));
  const outDir: Pt = [B[0] - L(0, 0)[0], B[1] - L(0, 0)[1]];
  const on = Math.hypot(outDir[0], outDir[1]);
  const exit = bez(ring(ph2), add(ring(ph2), tan(ph2), 90), add(B, [outDir[0] / on, outDir[1] / on], -80), B);
  // ostali krakovi (ceste do kružnog toka)
  for (const b of [0, 90, 180]) {
    if (b === beta) continue;
    const o = L(RO * Math.cos(b * RAD), RO * Math.sin(b * RAD));
    c.frames.push({ ox: o[0], oy: o[1], a: f.a + 90 - b, s0: 0 });
    c.features.push({ type: 'road', s0: -20, s1: 1600, frame: c.frames.length - 1 });
  }
  const yieldS = Cs - RO - 110;
  const ok = variant === 'ok';
  // prilaz
  h.go(yieldS - 75 - 380 - h.s, V).go(380, ok ? 0 : V * 0.45);
  const tArr = h.t;
  // auto u kružnom toku dolazi slijeva (od zapada prema jugu, pa izlazi istočno)
  const carPath: Pt[] = [];
  for (let ph = 160; ph <= 320; ph += 5) carPath.push(ring(ph));
  const carExit = bez(ring(320), add(ring(320), tan(320), 90), add(L(RO + 110, 0), [Math.sin((f.a + 90) * RAD), Math.cos((f.a + 90) * RAD)], -80), L(RO + 110, 0));
  const carTrack = [...carPath, ...carExit.slice(1), L(RO + 2000, 0)];
  const VC = V * 0.55;
  const sConflict = Rr * ((270 - 160) * RAD); // mjesto gdje auto prolazi pokraj mog ulaza
  const cm = new Mover(0, 0, VC, ROAD_C);
  if (ok) {
    // prođe ispred mene dok čekam, ja onda uđem
    const tAt = tArr + 0.8;
    cm.t = tAt - sConflict / VC;
    cm.keys = [{ t: cm.t, s: 0, v: VC, x: ROAD_C }];
    cm.go(polyLen(carTrack) - 10, VC);
    h.wait(1.9);
  } else {
    // ja uđem bez čekanja – auto u kružnom toku mora naglo stati
    const tHold = tArr + 0.2;
    const stopS = sConflict - 260;
    cm.t = tHold - stopS / VC - 0.6;
    cm.keys = [{ t: cm.t, s: 0, v: VC, x: ROAD_C }];
    cm.go(stopS - 140, VC).go(140, 0).wait(2.2).go(300, VC).go(polyLen(carTrack) - 10 - cm.s, VC);
  }
  // ja: ulaz, krug, izlaz
  const t0 = h.t;
  addTrack(c, [frameToWorld(f, ROAD_C, h.s), ...entry]);
  const lenIn = polyLen([frameToWorld(f, ROAD_C, h.s), ...entry]);
  h.go(lenIn, V * 0.5, ROAD_C);
  const lenArc = addTrack(c, arc.length > 1 ? arc : [entry[entry.length - 1]!, entry[entry.length - 1]!]);
  if (lenArc > 1) h.go(lenArc, V * 0.5);
  const tExit = h.t;
  const lenOut = addTrack(c, exit);
  h.go(lenOut, V * 0.7, RIGHT_LANE);
  h.blink('right', tExit - 1.2, h.t);
  void t0;
  newHeroFrame(c, { ox: B[0], oy: B[1], a: f.a + 90 - beta, s0: h.s });
  c.roadFrom[c.f] = h.s - 112;
  h.go(400, V);
  c.actors.push({ ...vehicle(`k${c.n}`, 'auto', pick(CARS, c.r), cm), track: carTrack, visibleTo: cm.t });
  return ok
    ? { key: 'kruzni-propustio', mistake: false, trick: false, text: 'Na ulazu u kružni tok pričekao je auto koje je već bilo u kružnom toku.', article: 'Pravilnik NN 92/19, znak B01' }
    : {
        key: 'kruzni-nije-propustio',
        mistake: true,
        trick: false,
        text: 'Ušao je u kružni tok ispred auta koje je već bilo u njemu – na ulazu je trokut, mora propustiti.',
        article: 'Pravilnik NN 92/19, znak B01',
      };
};

/** Zadnja dionica: parkiralište desno od ceste. */
const parking: Seg = (c, variant) => {
  const h = c.hero;
  const E = h.s + 800;
  const R = 150;
  h.go(E - R - 420 - h.s, V).go(420, V * 0.5);
  h.blink('right', h.t - 2, h.t + 0.6);
  // ulazak na parkiralište
  c.frames[c.f]!; // okvir ceste
  const fMain = c.f;
  turnHero(c, 1, R, V * 0.5, ROAD_C);
  c.roadTo[fMain] = E + 1500;
  const lot = c.f;
  c.frames[lot]!.lot = true;
  const s0 = h.s;
  const SW = 125;
  const first = s0 + 200;
  const N = 9;
  const target = 2 + Math.floor(c.r() * 2);
  const spaces: { s: number; side: 1 | -1; invalid?: boolean }[] = [];
  for (let i = 0; i < N; i++) for (const side of [1, -1] as const) spaces.push({ s: first + SW * (i + 0.5), side, invalid: side === 1 && i === target && variant === 'invalid' });
  c.features.push({ type: 'parking', s0: s0 - 12, s1: first + SW * N + 120, x0: ROAD_C - 140 - 235, x1: ROAD_C + 140 + 235, spaces });
  // parkirani auti (osim ciljnog mjesta; kod „preko“ i susjednog)
  const free = new Set<string>([`1:${target}`]);
  if (variant === 'preko') free.add(`1:${target + 1}`);
  if (variant === 'unatrag') free.add(`1:${target}`);
  for (let i = 0; i < N; i++)
    for (const side of [1, -1] as const) {
      if (free.has(`${side}:${i}`) || c.r() < 0.2) continue;
      const m = new Mover(0, first + SW * (i + 0.5), 0, ROAD_C + side * (140 + 118));
      c.actors.push({ ...vehicle(`pk${c.n}${side}${i}`, 'auto', pick([...CARS, '#e5e7eb', '#111827', '#991b1b'], c.r), m, side * 90), frame: lot });
    }
  const sk = first + SW * (target + 0.5) + (variant === 'preko' ? SW / 2 : 0);
  const Rp = 150;
  if (variant === 'unatrag') {
    // proveze se pokraj mjesta, stane i parkira se unatrag
    h.go(sk + Rp + 40 - 300 - h.s, V * 0.5).go(300, 0);
    const P = frameToWorld(c.frames[c.f]!, ROAD_C, h.s);
    addTrack(c, [P]); // vrh putanje gdje auto stane i krene unatrag
    h.wait(0.5);
    const g = c.frames[c.f]!;
    newHeroFrame(c, { ox: P[0], oy: P[1], a: g.a + 180, s0: h.s, lot: true });
    const sRev = h.s;
    h.go(40, V * 0.35);
    turnHero(c, -1, Rp, V * 0.3, ROAD_C, false);
    h.go(100, 0);
    c.heroRev.push([sRev, 1e9]);
    return {
      key: 'parkirao-unatrag',
      mistake: false,
      trick: true,
      text: 'Parkirao se unatrag – to je dopušteno (i preporučljivo jer lakše izlazi).',
      article: 'čl. 43. i 80. ZSPC',
    };
  }
  h.go(sk - Rp - 300 - h.s, V * 0.5).go(300, V * 0.35);
  turnHero(c, 1, Rp, V * 0.3, ROAD_C);
  h.go(100, 0);
  if (variant === 'invalid')
    return {
      key: 'parkirao-na-invalidsko',
      mistake: true,
      trick: false,
      text: 'Parkirao je na mjesto rezervirano za osobe s invaliditetom.',
      article: 'čl. 82. st. 1. t. 13. ZSPC',
    };
  if (variant === 'preko')
    return {
      key: 'parkirao-preko-dva-mjesta',
      mistake: true,
      trick: false,
      text: 'Parkirao je preko crte, na dva mjesta – onemogućuje drugome parkiranje.',
      article: 'čl. 83. st. 1. t. 3. ZSPC',
    };
  return { key: 'parkirao-ok', mistake: false, trick: false, text: 'Parkirao je ispravno na slobodno mjesto.', article: 'čl. 80. ZSPC' };
};

const MIDDLE: { seg: Seg; variants: string[] }[] = [
  { seg: semafor, variants: ['ok', 'zuto', 'crveno'] },
  { seg: pjesacki, variants: ['ok', 'nije', 'ceka'] },
  { seg: obilazi, variants: ['bus-ok', 'bus-bez', 'kombi-ok', 'kombi-bez'] },
  { seg: pretjecanje, variants: ['ok', 'pred-prijelazom'] },
  { seg: hitna, variants: ['ok', 'nije'] },
  { seg: djeca, variants: ['ok', 'obisao'] },
  { seg: biciklist, variants: ['ok', 'blizu'] },
  { seg: nailazi, variants: ['ok', 'nailazi'] },
  { seg: izvanPrijelaza, variants: ['ok'] },
  { seg: raskrizjeZnak, variants: ['stop-ok', 'stop-kotrlja', 'b01'] },
  { seg: raskrizjeJednako, variants: ['desna', 'lijeva'] },
  { seg: skretanjeLijevo, variants: ['ok', 'nije'] },
  { seg: skretanjeDesno, variants: ['ok', 'nije'] },
  { seg: kruzni, variants: ['ok', 'nije'] },
];
const LAST: { seg: Seg; variants: string[] }[] = [
  { seg: zaustavlja, variants: ['ok', 'bus', 'prijelaz'] },
  { seg: busIzlazi, variants: ['ok', 'nije'] },
  { seg: parking, variants: ['ok', 'invalid', 'preko', 'unatrag'] },
];
/** Stari BMW generator (b001–b003, već objavljeni): žmigavac je izostavljao samo u ovim manevrima. */
const NOBLINK_OK: Seg[] = [skretanjeLijevo, skretanjeDesno, parking, nailazi, djeca, hitna];
/** Manevri u kojima je žmigavac obavezan (dionica poziva hero.blink) – naziv za objašnjenje. */
const NOBLINK_LABEL = new Map<Seg, string>([
  [skretanjeLijevo, 'skretanja ulijevo'],
  [skretanjeDesno, 'skretanja udesno'],
  [parking, 'ulaska na parkiralište i parkiranja'],
  [nailazi, 'pretjecanja'],
  [pretjecanje, 'pretjecanja'],
  [djeca, 'obilaženja autobusa'],
  [hitna, 'micanja udesno'],
  [obilazi, 'obilaženja vozila koje stoji'],
  [biciklist, 'pretjecanja biciklista'],
  [zaustavlja, 'zaustavljanja uz rub'],
  [kruzni, 'izlaska iz kružnog toka'],
]);
/** BMW: dionice čiji tekst kaže da je dao ispravan žmigavac se ne koriste. */
const BMW_SKIP_VARIANTS = new Set(['bus-ok', 'kombi-ok']);
/** Krivi žmigavac: svaki drugi BMW video (b004, b006, b008 …), najviše jednom po videu (odluka vlasnika 2026-12-17). */
export const bmwWrongBlink = (id: string) => id.startsWith('b') && Number(id.slice(1)) >= 4 && Number(id.slice(1)) % 2 === 0;
const SIDE_WORD = { left: ['lijevi', 'lijevog'], right: ['desni', 'desnog'] } as const;
const isMistake = (v: string) => !['ok', 'zuto', 'bus-ok', 'kombi-ok', 'ceka', 'stop-ok', 'b01', 'lijeva', 'unatrag'].includes(v);


export type Car = 'audi' | 'bmw';
export const CARS_INFO: Record<Car, { name: string; color: string; speed: number; segments: number; targets: number[]; hooks: string[] }> = {
  // Audi: oprezan, 1–3 greške; BMW: vozi kao lud, 3–5 grešaka, brži i 5 dionica
  audi: { name: 'ŽUTI AUDI', color: '#facc15', speed: 500, segments: 4, targets: [1, 2, 3], hooks: ['Prati žuti Audi. Koliko grešaka napravi?', 'Koliko grešaka napravi žuti Audi?'] },
  // BMW: 4–8 grešaka; nikad ispravan žmigavac
  bmw: { name: 'BIJELI BMW', color: '#f8fafc', speed: 700, segments: 6, targets: [4, 5, 6, 7, 8], hooks: ['Prati bijeli BMW. Koliko grešaka napravi?', 'Koliko grešaka napravi bijeli BMW?'] },
};
export const CTA_SPOKEN = ['Koliko grešaka? Napiši broj u komentar!'];

export interface Built {
  scenario: PratiScenario;
  /** BMW: krivi žmigavac (koji je trebao, koji je pokazao, kada) */
  wrongBlink?: { step: string; intended: 'left' | 'right'; shown: 'left' | 'right'; from: number; to: number };
  props: Omit<PratiData, 'audio' | 'durationInFrames'>;
  hookText: string;
  ctaText: string;
}

/** Vožnja za zadani id i ciljani broj grešaka (0–4). */
export function buildPrati(id: string, target: number, car: Car): Built {
  const info = CARS_INFO[car];
  V = info.speed;
  const r = rng(hashStr(`prati-${id}`));
  // b001–b003 su objavljeni sa starim generatorom (BMW ponekad dao žmigavac) – ostaju takvi
  const legacyBmw = car === 'bmw' && Number(id.slice(1)) <= 3;
  const newBmw = car === 'bmw' && !legacyBmw;
  const wantWrong = newBmw && bmwWrongBlink(id);
  const vpick = (vs: string[]) => pick(newBmw ? vs.filter((v) => !BMW_SKIP_VARIANTS.has(v)) : vs, r);
  for (let attempt = 0; attempt < 2000; attempt++) {
    let last = pick(LAST, r);
    // parkiralište traje dulje – jedna dionica manje
    let mids = shuffle(MIDDLE, r).slice(0, info.segments - (last.seg === parking ? 2 : 1));
    let variants = [...mids.map((m) => vpick(m.variants)), vpick(last.variants)];
    // krivi žmigavac: od nasumične dionice nadalje, u prvom manevru sa žmigavcem
    const wrongFrom = wantWrong ? Math.floor(r() * (mids.length + 1)) : Infinity;
    const force = process.env.PRATI_FORCE; // za pregled: "kruzni:nije,parking:unatrag"
    if (force) {
      const all: Record<string, Seg> = { semafor, pjesacki, obilazi, pretjecanje, hitna, djeca, biciklist, nailazi, izvanPrijelaza, raskrizjeZnak, raskrizjeJednako, skretanjeLijevo, skretanjeDesno, kruzni, zaustavlja, busIzlazi, parking };
      const list = force.split(',').map((x) => x.split(':') as [string, string]);
      mids = list.slice(0, -1).map(([n]) => ({ seg: all[n]!, variants: [] }));
      last = { seg: all[list.at(-1)![0]]!, variants: [] };
      variants = list.map(([, v]) => v);
    }
    // brzi filtar: osnovne greške ne smiju premašiti cilj (žmigavci mogu samo dodati)
    if (variants.filter(isMistake).length > target && !process.env.PRATI_FORCE) continue;
    const hero = new Mover(0, 0, V, RIGHT_LANE);
    hero.go(250, V);
    const ctx: Ctx = {
      hero,
      actors: [],
      features: [],
      r,
      n: 0,
      frames: [{ ox: ROAD_C, oy: 0, a: 0, s0: 0 }],
      f: 0,
      heroFrames: [0],
      track: [[ROAD_C, 0]],
      roadFrom: {},
      roadTo: {},
      heroRev: [],
      honks: [],
      flashes: [],
      bmw: car === 'bmw',
    };
    // sve što segment doda bez okvira pripada okviru u kojem je bijeli auto u tom trenutku
    const stamp = <T extends { frame?: number; track?: Pt[] }>(arr: T[]) => {
      arr.push = (...items: T[]) => {
        for (const it of items) if (it.frame === undefined && !it.track) it.frame = ctx.f;
        return Array.prototype.push.apply(arr, items);
      };
    };
    stamp(ctx.actors);
    stamp(ctx.features as (Feature & { track?: Pt[] })[]);
    const steps: Step[] = [];
    let wrongBlink: Built['wrongBlink'];
    try {
      [...mids, last].forEach((m, i) => {
        ctx.n = i;
        if (legacyBmw) hero.signal = NOBLINK_OK.includes(m.seg) && r() < 0.6 ? 'none' : 'normal';
        else if (newBmw) hero.signal = !wrongBlink && i >= wrongFrom ? 'wrong' : 'none';
        else hero.signal = 'normal';
        hero.missed = 0;
        hero.wrong = null;
        const st = m.seg(ctx, variants[i]!);
        steps.push(st);
        const label = NOBLINK_LABEL.get(m.seg) ?? 'tog manevra';
        // nedavanje i krivi žmigavac: najviše jedna takva greška po manevru
        const w = hero.wrong as Mover['wrong']; // segment ga postavlja kroz hero.blink
        if (w) {
          const key = `${st.key}-krivi-zmigavac`;
          wrongBlink = { step: key, ...w };
          steps.push({
            key,
            mistake: true,
            trick: false,
            text: `Kod ${label} uključio je ${SIDE_WORD[w.shown][0]} žmigavac umjesto ${SIDE_WORD[w.intended][1]}.`,
            article: 'čl. 44. ZSPC',
          });
        } else if (hero.missed > 0)
          steps.push({
            key: `${st.key}-bez-zmigavca`,
            mistake: true,
            trick: false,
            text: `Kod ${label} nije uključio žmigavac.`,
            article: 'čl. 44. ZSPC',
          });
        hero.signal = 'normal';
      });
    } catch (e) {
      if (process.env.PRATI_DEBUG) console.error(`${id}: ${(e as Error).message}`);
      continue; // ova kombinacija se ne da složiti – probaj drugu
    }
    const k = steps.filter((x) => x.mistake).length;
    if (k !== target && !process.env.PRATI_FORCE) continue;
    if (wantWrong && !wrongBlink && !process.env.PRATI_FORCE) continue; // ovaj video mora imati krivi žmigavac
    // barem jedna „zamka“ (izgleda kao greška, a nije) kad ima mjesta
    if (target < 4 && !steps.some((s) => s.trick) && !process.env.PRATI_FORCE) continue;
    const endStart = hero.v === 0 ? hero.t - 0.6 : hero.t - 0.2;
    if (endStart > 19.6 && !process.env.PRATI_FORCE) continue; // cijeli video ≤ 25 s (kraj ≈ 5 s)
    // ceste po kojima vozi bijeli auto
    for (const k of ctx.heroFrames) {
      if (ctx.frames[k]!.lot) continue;
      const from = ctx.roadFrom[k] ?? (k === 0 ? -3000 : ctx.frames[k]!.s0 - 10);
      const to = ctx.roadTo[k] ?? hero.s + 4000;
      if (to > from) ctx.features.unshift({ type: 'road', s0: from, s1: to, frame: k });
    }
    const lastF = ctx.frames[ctx.f]!;
    const heroActor: Actor = {
      ...vehicle('hero', 'auto', info.color, hero),
      hero: true,
      model: car,
      track: [...ctx.track, frameToWorld(lastF, ROAD_C, hero.s + 5000)],
      rev: ctx.heroRev.length ? ctx.heroRev : undefined,
    };
    delete heroActor.frame;
    const actors = [...ctx.actors, heroActor];
    const crash = collision(actors, endStart, ctx.frames);
    if (crash) {
      if (process.env.PRATI_DEBUG) console.error(`${id}: sudar ${crash} (${steps.map((x) => x.key).join(', ')})`);
      continue; // ova kombinacija ne valja – probaj drugu
    }
    const hookText = pick(info.hooks, r);
    const ctaText = pick(CTA_SPOKEN, r);
    return {
      scenario: { id, steps, mistakes: k },
      wrongBlink,
      hookText,
      ctaText,
      props: {
        id,
        fps: FPS,
        title: `PRATI ${info.name}`,
        badge: 'KOLIKO GREŠAKA NAPRAVI? 🤔',
        endStart,
        actors,
        features: ctx.features,
        frames: ctx.frames,
        roadEnd: hero.s + 3000,
        honks: ctx.honks.filter((x) => x > 0.5),
        flashes: ctx.flashes,
        ctaTitle: 'KOLIKO GREŠAKA?',
        ctaButton: 'NAPIŠI BROJ U KOMENTAR 👇',
        choices: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
      },
    };
  }
  throw new Error(`${id}: ne mogu složiti vožnju s ${target} grešaka`);
}

/** Prvi par vozila (ili vozilo–pješak) koji se dodiruju prije `until`, ili null. */
export function collision(actors: Actor[], until: number, frames: Frame[]): string | null {
  for (let t = 0; t < until; t += 1 / 30) {
    for (let i = 0; i < actors.length; i++)
      for (let j = i + 1; j < actors.length; j++) {
        const a = actors[i]!;
        const b = actors[j]!;
        if (a.kind === 'pjesak' && b.kind === 'pjesak') continue;
        if ((a.visibleFrom ?? 0) > t || (b.visibleFrom ?? 0) > t || (a.visibleTo ?? 1e9) < t || (b.visibleTo ?? 1e9) < t) continue;
        const pa = worldAt(a, t, frames);
        const pb = worldAt(b, t, frames);
        if (Math.hypot(pa.x - pb.x, pa.y - pb.y) > 500) continue;
        for (const ca of worldCircles(a, t, frames))
          for (const cb of worldCircles(b, t, frames))
            if (Math.hypot(ca.x - cb.x, ca.y - cb.y) < ca.r + cb.r - 2) return `${a.id}–${b.id} u ${t.toFixed(2)} s`;
      }
  }
  return null;
}

/** Tekst za prvi komentar (točan odgovor). */
export function answerText(sc: PratiScenario): string {
  const lines = sc.steps.map((s, i) => `${i + 1}. ${s.mistake ? '❌' : '✅'} ${s.text} (${s.article})`);
  const word = sc.mistakes === 1 ? 'greška' : sc.mistakes >= 2 && sc.mistakes <= 4 ? 'greške' : 'grešaka';
  return `Točan odgovor: ${sc.mistakes} ${word}\n\n${lines.join('\n')}`;
}

/** Slaže konačne props s trajanjima govora. */
export function withAudio(b: Built, hook: Omit<PratiAudio, 'key' | 'start'>, cta: Omit<PratiAudio, 'key' | 'start'>): PratiProps {
  const audio: PratiAudio[] = [
    { key: 'hook', start: 0.35, ...hook },
    { key: 'cta', start: b.props.endStart + 0.4, ...cta },
  ];
  const end = Math.max(b.props.endStart + 3.2, b.props.endStart + 0.4 + cta.duration + 0.6);
  return { ...b.props, audio, durationInFrames: Math.ceil(end * FPS) };
}

/** Procjena trajanja govora bez TTS-a (lokalni pregled). */
export function estimate(text: string): Omit<PratiAudio, 'key' | 'start'> {
  const words = text.split(/\s+/);
  const per = 0.62; // edge-tts hr-HR ≈ 0,5–0,66 s po riječi
  return { src: null, text, duration: words.length * per, words: words.map((w, i) => ({ text: w, start: i * per, end: (i + 1) * per })) };
}
