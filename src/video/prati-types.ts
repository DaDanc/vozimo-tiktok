/**
 * Format „Prati bijeli auto – koliko grešaka?“: props za Remotion (sve izračunato unaprijed u Node skripti).
 * Svijet: ravna cesta prema gore. `s` = udaljenost uz cestu (raste prema gore), `x` = vodoravno u pikselima kadra (0–1080).
 */

/** Ključni trenutak kretanja: između dva ključa `s` ide kubnom Hermiteovom krivuljom (glatka brzina), `x` glatko (smoothstep). */
export interface Key {
  t: number;
  s: number;
  /** brzina uz cestu (px/s, + = prema gore) */
  v: number;
  x: number;
}

export interface Blink {
  from: number;
  to: number;
  side: 'left' | 'right' | 'both';
}

export type Pt = [number, number];

/**
 * Okvir ceste: lokalne koordinate (x = vodoravno kao u kadru, središte ceste ROAD_C; s = uz cestu) → svijet.
 * Svijet: (wx, wy), wy prema gore; `a` = smjer ceste u stupnjevima (0 = sjever, 90 = istok), `s0` = s u ishodištu.
 */
export interface Frame {
  ox: number;
  oy: number;
  a: number;
  s0: number;
  /** parkiralište (ne crta se kao cesta) */
  lot?: boolean;
}

export interface Actor {
  id: string;
  kind: 'auto' | 'bus' | 'kombi' | 'pjesak' | 'bicikl' | 'hitna' | 'djeca';
  color: string;
  len: number;
  wid: number;
  keys: Key[];
  blinks: Blink[];
  /** smjer kad vozilo stoji (0 = prema gore, 90 = udesno) */
  heading: number;
  /** glavni (bijeli) auto */
  hero?: boolean;
  /** izgled glavnog auta */
  model?: 'audi' | 'bmw';
  /** okvir u kojem vrijede ključevi (zadano 0); ili `track` – putanja u svijetu po kojoj ide `s` (skretanja) */
  frame?: number;
  track?: Pt[];
  /** dijelovi putanje (s od–do) koje auto vozi unatrag (okrenut suprotno od smjera putanje) */
  rev?: [number, number][];
  /** od kada se crta (npr. putnik koji izlazi iz auta) */
  visibleFrom?: number;
  /** do kada postoji (npr. hitna koja ode naprijed) */
  visibleTo?: number;
}

type FeatureBase =
  | { type: 'crosswalk'; s: number; sign: boolean }
  | { type: 'stopline'; s: number; dashed?: boolean }
  | { type: 'light'; s: number; changes: { t: number; color: 'red' | 'yellow' | 'green' | 'redyellow' | 'off' }[] }
  /** autobusno stajalište obilježeno na kolniku (desna traka) */
  | { type: 'busstop'; s0: number; s1: number }
  /** ugibalište (stajalište izvan kolnika, u nogostupu) */
  | { type: 'busbay'; s0: number; s1: number }
  /** isprekidana → puna središnja crta na dijelu [s0, s1] */
  | { type: 'solid'; s0: number; s1: number }
  /** dio ceste (dvije trake, nogostupi) */
  | { type: 'road'; s0: number; s1: number }
  /** raskrižje: asfalt preko križanja, središte na s */
  | { type: 'junction'; s: number }
  /** prometni znak na desnoj strani ceste */
  | { type: 'sign'; s: number; code: 'B01' | 'B02' | 'C02' | 'kruzni' }
  /** kružni tok sa središtem na s (polumjer kolnika) */
  | { type: 'roundabout'; s: number; r: number; lanes?: number }
  /** parkiralište: pravokutnik [s0, s1] × [x0, x1] s mjestima okomito na prolaz */
  | { type: 'parking'; s0: number; s1: number; x0: number; x1: number; spaces: { s: number; side: 1 | -1; invalid?: boolean }[] };

export type Feature = FeatureBase & { frame?: number };

export interface PratiWord {
  text: string;
  start: number;
  end: number;
}

export interface PratiAudio {
  key: 'hook' | 'cta';
  src: string | null;
  text: string;
  start: number;
  duration: number;
  words: PratiWord[];
}

export interface PratiData {
  id: string;
  fps: number;
  durationInFrames: number;
  title: string;
  badge: string;
  /** kraj vožnje = početak završnog ekrana (s) */
  endStart: number;
  actors: Actor[];
  features: Feature[];
  frames: Frame[];
  /** ukupna duljina ceste (s) koju treba nacrtati */
  roadEnd: number;
  audio: PratiAudio[];
  /** trenuci kad bijeli BMW trubi (s) */
  honks?: number[];
  /** trenuci kad bijeli BMW blica dugim svjetlima (s) */
  flashes?: number[];
  ctaTitle: string;
  ctaButton: string;
  /** redni broj epizode lika („Žuti Audi #7“), računa se pri renderu iz used.json */
  episode?: string;
  choices: string[];
}

export interface PratiProps extends PratiData {
  [key: string]: unknown;
}

export const W = 1080;
export const H = 1920;
/** središte ceste, širina trake */
export const ROAD_C = 540;
export const LANE_W = 140;
export const ROAD_L = ROAD_C - LANE_W;
export const ROAD_R = ROAD_C + LANE_W;
export const WALK_W = 120;
export const RIGHT_LANE = ROAD_C + LANE_W / 2;
export const LEFT_LANE = ROAD_C - LANE_W / 2;
/** gdje je bijeli auto na ekranu (y) */
export const HERO_Y = 1360;
