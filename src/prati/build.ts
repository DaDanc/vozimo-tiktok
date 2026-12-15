/**
 * Format „Prati bijeli auto – koliko grešaka?“: slaže vožnju od 4 dionice. U svakoj bijeli auto ili napravi grešku
 * ili nešto što samo izgleda kao greška. Točan broj grešaka i obrazloženje (s člankom ZSPC-a) idu u `answer`
 * (za prvi komentar) – u videu se odgovor ne otkriva.
 */
import { hashStr, rng, shuffle } from '../scenarios/build.js';
import { actorAt, bodyCircles } from '../video/prati-motion';
import type { Actor, Blink, Feature, Key, PratiAudio, PratiData, PratiProps } from '../video/prati-types';
import { LEFT_LANE, RIGHT_LANE, ROAD_R } from '../video/prati-types';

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
  blink(side: Blink['side'], from: number, to: number) {
    this.blinks.push({ side, from, to });
  }
}

interface Ctx {
  hero: Mover;
  actors: Actor[];
  features: Feature[];
  r: () => number;
  n: number;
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
    let c1 = 0;
    for (; c1 < 800; c1 += 5) {
      const T = c1 / V + (2 * 300) / (1.5 * V);
      if (van(t0 + T) - (h.s + c1 + 300) <= 330) break;
    }
    h.go(c1, V).go(300, V * 0.5);
    h.go(V * 0.5 * 0.6, V * 0.5); // kratko iza njega
    const t1 = h.t;
    const gap = van(t1) - h.s;
    const D = (gap + 75 + 85 + 110) / (1 - (VV * 2) / (1.8 * V));
    // izlazak ulijevo na prvih 280 px, pa dalje
    const vMid = V * 0.5 + ((1.3 * V - V * 0.5) * 280) / D;
    h.go(280, vMid, LEFT_LANE);
    const tOut = h.t;
    h.go(D - 280, 1.3 * V);
    h.go(300, 1.1 * V, RIGHT_LANE);
    h.go(300, V);
    h.blink('left', t1 - 0.8, tOut + 0.3);
    // kombi nakon pretjecanja skrene k rubu i stane (da ne sustigne kasnije)
    const m = new Mover(t0, vanS0, VV, RIGHT_LANE);
    const tPark = h.t + 0.5;
    m.go(VV * (tPark - t0), VV);
    m.go(260, 0, ROAD_R - 47);
    m.blink('right', tPark - 0.6, 999);
    c.actors.push(vehicle(`v${c.n}`, 'kombi', pick(CARS, c.r), m));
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
      text: 'Zaustavio se uz desni rub sa žmigavcem da putnik izađe – tu nije zabranjeno.',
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
    text: 'Obišao je autobus koji prevozi djecu dok djeca izlaze (uključena sva četiri žmigavca) – mora stati i čekati, makar polako i sa žmigavcem.',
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
  const x = close ? RIGHT_LANE - 22 : LEFT_LANE + 10;
  h.go(260, V * 0.9, x);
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
    : { key: 'pretekao-biciklista', mistake: false, trick: false, text: 'Pretekao je biciklista sa žmigavcem i s dovoljno razmaka.', article: 'čl. 66. ZSPC' };
};

/** Pretjecanje dok iz suprotnog smjera dolazi auto. */
const nailazi: Seg = (c, variant) => {
  const h = c.hero;
  const t0 = h.t;
  const VV = V * 0.4;
  const vanS0 = h.s + 520;
  const van = (t: number) => vanS0 + VV * (t - t0);
  let c1 = 0;
  for (; c1 < 800; c1 += 5) {
    const T = c1 / V + (2 * 300) / (1.5 * V);
    if (van(t0 + T) - (h.s + c1 + 300) <= 330) break;
  }
  h.go(c1, V).go(300, V * 0.5);
  const t1 = h.t;
  const VO = V * 0.9;
  if (variant === 'ok') {
    // čeka da prođe auto iz suprotnog smjera, pa pretječe
    const oS = h.s + 950;
    h.go(V * 0.5 * 1.6, V * 0.5);
    const o = new Mover(t0, oS + VO * (t1 - t0), -VO, LEFT_LANE);
    o.go(-VO * 6, -VO);
    c.actors.push({ ...vehicle(`o${c.n}`, 'auto', pick(CARS, c.r), o, 180), visibleTo: o.t + 1.5 });
    const tPass = t1 + (oS - h.s + 400) / (VO + V * 0.5);
    if (h.t < tPass) h.go(V * 0.5 * (tPass - h.t), V * 0.5);
    const t2 = h.t;
    const gap = van(t2) - h.s;
    const D = (gap + 270) / (1 - (VV * 2) / (1.8 * V));
    h.go(280, V * 0.8, LEFT_LANE);
    h.go(D - 280, 1.3 * V);
    h.go(300, 1.1 * V, RIGHT_LANE).go(300, V);
    h.blink('left', t2 - 0.8, t2 + 0.6);
    h.blink('right', h.t - 1.1, h.t - 0.4);
  } else {
    // krene pretjecati – auto iz suprotnog smjera mora naglo kočiti
    const t2 = h.t;
    const gap = van(t2) - h.s;
    const D = (gap + 270) / (1 - (VV * 2) / (1.8 * V));
    h.go(280, V * 0.8, LEFT_LANE);
    h.go(D - 280, 1.3 * V);
    const tRet = h.t;
    h.go(300, 1.1 * V, RIGHT_LANE).go(300, V);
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
];
const LAST: { seg: Seg; variants: string[] }[] = [
  { seg: zaustavlja, variants: ['ok', 'bus', 'prijelaz'] },
  { seg: busIzlazi, variants: ['ok', 'nije'] },
];
const isMistake = (v: string) => !['ok', 'zuto', 'bus-ok', 'kombi-ok', 'ceka'].includes(v);


export type Car = 'audi' | 'bmw';
export const CARS_INFO: Record<Car, { name: string; color: string; speed: number; segments: number; targets: number[]; hooks: string[] }> = {
  // Audi: oprezan, 1–3 greške; BMW: vozi kao lud, 3–5 grešaka, brži i 5 dionica
  audi: { name: 'ŽUTI AUDI', color: '#facc15', speed: 500, segments: 5, targets: [1, 2, 3], hooks: ['Prati žuti Audi. Koliko grešaka napravi?', 'Koliko grešaka napravi žuti Audi?'] },
  bmw: { name: 'BIJELI BMW', color: '#f8fafc', speed: 560, segments: 5, targets: [3, 4, 5], hooks: ['Prati bijeli BMW. Koliko grešaka napravi?', 'Koliko grešaka napravi bijeli BMW?'] },
};
export const CTA_SPOKEN = ['Koliko grešaka? Napiši broj u komentar!'];

export interface Built {
  scenario: PratiScenario;
  props: Omit<PratiData, 'audio' | 'durationInFrames'>;
  hookText: string;
  ctaText: string;
}

/** Vožnja za zadani id i ciljani broj grešaka (0–4). */
export function buildPrati(id: string, target: number, car: Car): Built {
  const info = CARS_INFO[car];
  V = info.speed;
  const r = rng(hashStr(`prati-${id}`));
  for (let attempt = 0; attempt < 2000; attempt++) {
    const mids = shuffle(MIDDLE, r).slice(0, info.segments - 1);
    const last = pick(LAST, r);
    const variants = [...mids.map((m) => pick(m.variants, r)), pick(last.variants, r)];
    const k = variants.filter(isMistake).length;
    if (k !== target) continue;
    const hero = new Mover(0, 0, V, RIGHT_LANE);
    hero.go(250, V);
    const ctx: Ctx = { hero, actors: [], features: [], r, n: 0 };
    const steps: Step[] = [];
    try {
      [...mids, last].forEach((m, i) => {
        ctx.n = i;
        steps.push(m.seg(ctx, variants[i]!));
      });
    } catch (e) {
      if (process.env.PRATI_DEBUG) console.error(`${id}: ${(e as Error).message}`);
      continue; // ova kombinacija se ne da složiti – probaj drugu
    }
    // barem jedna „zamka“ (izgleda kao greška, a nije) kad ima mjesta
    if (target < info.segments && !steps.some((s) => s.trick)) continue;
    const endStart = (steps.at(-1)!.key.startsWith('zaustavio') ? hero.t - 0.6 : hero.t - 0.2);
    if (endStart > 19.6) continue; // cijeli video ≤ 25 s (kraj ≈ 5 s)
    const heroActor: Actor = { ...vehicle('hero', 'auto', info.color, hero), hero: true, model: car };
    const actors = [...ctx.actors, heroActor];
    const crash = collision(actors, endStart);
    if (crash) {
      if (process.env.PRATI_DEBUG) console.error(`${id}: sudar ${crash} (${steps.map((x) => x.key).join(', ')})`);
      continue; // ova kombinacija ne valja – probaj drugu
    }
    const hookText = pick(info.hooks, r);
    const ctaText = pick(CTA_SPOKEN, r);
    return {
      scenario: { id, steps, mistakes: k },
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
        roadEnd: hero.s + 3000,
        ctaTitle: 'KOLIKO GREŠAKA?',
        ctaButton: 'NAPIŠI BROJ U KOMENTAR 👇',
        choices: ['0', '1', '2', '3', '4+'],
      },
    };
  }
  throw new Error(`${id}: ne mogu složiti vožnju s ${target} grešaka`);
}

/** Prvi par vozila (ili vozilo–pješak) koji se dodiruju prije `until`, ili null. */
export function collision(actors: Actor[], until: number): string | null {
  for (let t = 0; t < until; t += 1 / 30) {
    for (let i = 0; i < actors.length; i++)
      for (let j = i + 1; j < actors.length; j++) {
        const a = actors[i]!;
        const b = actors[j]!;
        if (a.kind === 'pjesak' && b.kind === 'pjesak') continue;
        if ((a.visibleFrom ?? 0) > t || (b.visibleFrom ?? 0) > t || (a.visibleTo ?? 1e9) < t || (b.visibleTo ?? 1e9) < t) continue;
        const pa = actorAt(a, t);
        const pb = actorAt(b, t);
        if (Math.abs(pa.s - pb.s) > 500) continue;
        for (const ca of bodyCircles(a, t))
          for (const cb of bodyCircles(b, t))
            if (Math.hypot(ca.s - cb.s, ca.x - cb.x) < ca.r + cb.r - 2) return `${a.id}–${b.id} u ${t.toFixed(2)} s`;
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
