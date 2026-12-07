/**
 * Ručno postavljene osnovne situacije s RUČNO izvedenim točnim odgovorom (`expect`).
 * Generator iz svake pravi varijante (rotacija, boje, tipovi vozila), a validator
 * uspoređuje `expect` s rule engineom. Ako se ne poklapaju, scenarij ide u rejected.json.
 *
 * Krakovi: S = dolje, E = desno, N = gore, W = lijevo (pogled odozgo).
 * expect: "B>A,C ~D"  → prvo B, zatim A i C istodobno; D stoji (crveno).
 *         "DEADLOCK"  → pravila ne daju redoslijed (ne objavljuje se).
 * Vozilo tipa 'v' = obično vozilo (generator bira auto/kamion/motor/bicikl),
 * 'E' = interventno vozilo s rotirkom i sirenom (hitna/policija/vatrogasci).
 */
import type { Arm, IntersectionType, Movement } from '../engine/types.js';

export type Topic =
  | 'desna-strana'
  | 'lijevo-skretanje'
  | 'cesta-s-prednoscu'
  | 'stop'
  | 'glavna-skrece'
  | 'tramvaj'
  | 'hitna'
  | 'pjesaci'
  | 'semafor'
  | 'zuto-trepcuce'
  | 'kruzni-tok'
  | 'biciklisti'
  | 'y-raskrizje'
  | 'nema-rjesenja';

export interface BaseVehicle {
  id: string;
  type?: 'v' | 'E' | 'tramvaj' | 'bicikl';
  arm: string;
  mv?: Movement;
  exit?: string;
  ring?: boolean;
  bikeLane?: boolean;
}

export interface Base {
  id: string;
  topic: Topic;
  difficulty: 1 | 2 | 3 | 4 | 5;
  type: IntersectionType;
  arms?: Record<string, Partial<Omit<Arm, 'id' | 'angle'>>>;
  mainRoad?: [string, string];
  vehicles: BaseVehicle[];
  /** Krakovi na čijim prijelazima su pješaci. */
  peds?: string[];
  expect: string;
}

const B01 = { sign: 'B01' } as const;
const B02 = { sign: 'B02' } as const;
const C06 = { sign: 'C06' } as const;
const G = { light: 'green' } as const;
const R = { light: 'red' } as const;
const YF = { light: 'yellow_flashing' } as const;

export const BASES: Base[] = [
  // ───────── TEŽINA 1 ─────────
  {
    id: 'desna-2',
    topic: 'desna-strana',
    difficulty: 1,
    type: 'cross',
    vehicles: [
      { id: 'A', arm: 'S', mv: 'straight' },
      { id: 'B', arm: 'E', mv: 'straight' },
    ],
    expect: 'B>A',
  },
  {
    id: 'desna-2-lijevo',
    topic: 'desna-strana',
    difficulty: 1,
    type: 'cross',
    vehicles: [
      { id: 'A', arm: 'S', mv: 'straight' },
      { id: 'B', arm: 'W', mv: 'straight' },
    ],
    expect: 'A>B',
  },
  {
    id: 'lijevo-ravno',
    topic: 'lijevo-skretanje',
    difficulty: 1,
    type: 'cross',
    vehicles: [
      { id: 'A', arm: 'S', mv: 'left' },
      { id: 'B', arm: 'N', mv: 'straight' },
    ],
    expect: 'B>A',
  },
  {
    id: 'lijevo-desno',
    topic: 'lijevo-skretanje',
    difficulty: 1,
    type: 'cross',
    vehicles: [
      { id: 'A', arm: 'S', mv: 'left' },
      { id: 'B', arm: 'N', mv: 'right' },
    ],
    expect: 'B>A',
  },
  {
    id: 't-b01',
    topic: 'cesta-s-prednoscu',
    difficulty: 1,
    type: 'T',
    arms: { S: B01, E: C06, W: C06 },
    vehicles: [
      { id: 'A', arm: 'S', mv: 'right' },
      { id: 'B', arm: 'W', mv: 'straight' },
    ],
    expect: 'B>A',
  },
  {
    id: 'stop-ravno',
    topic: 'stop',
    difficulty: 1,
    type: 'cross',
    arms: { N: B02, S: B02, E: C06, W: C06 },
    vehicles: [
      { id: 'A', arm: 'N', mv: 'straight' },
      { id: 'B', arm: 'E', mv: 'straight' },
    ],
    expect: 'B>A',
  },
  {
    id: 'hitna-2',
    topic: 'hitna',
    difficulty: 1,
    type: 'cross',
    vehicles: [
      { id: 'A', type: 'E', arm: 'S', mv: 'straight' },
      { id: 'B', arm: 'E', mv: 'straight' },
    ],
    expect: 'A>B',
  },
  {
    id: 'tramvaj-2',
    topic: 'tramvaj',
    difficulty: 1,
    type: 'cross',
    arms: { W: { tramTrack: true }, E: { tramTrack: true } },
    vehicles: [
      { id: 'A', type: 'tramvaj', arm: 'W', mv: 'straight' },
      { id: 'B', arm: 'S', mv: 'straight' },
    ],
    expect: 'A>B',
  },
  {
    id: 'kruzni-1',
    topic: 'kruzni-tok',
    difficulty: 1,
    type: 'roundabout',
    arms: { S: B01, E: B01, N: B01, W: B01 },
    vehicles: [
      { id: 'R', arm: 'S', exit: 'E', ring: true },
      { id: 'A', arm: 'S', exit: 'N' },
    ],
    expect: 'R>A',
  },
  {
    id: 'semafor-lijevo',
    topic: 'semafor',
    difficulty: 1,
    type: 'cross',
    arms: { S: G, N: G, E: R, W: R },
    vehicles: [
      { id: 'A', arm: 'S', mv: 'left' },
      { id: 'B', arm: 'N', mv: 'right' },
      { id: 'C', arm: 'E', mv: 'straight' },
    ],
    expect: 'B>A ~C',
  },

  // ───────── TEŽINA 2 ─────────
  {
    id: 'desna-bez-sukoba',
    topic: 'desna-strana',
    difficulty: 2,
    type: 'cross',
    vehicles: [
      { id: 'A', arm: 'S', mv: 'straight' },
      { id: 'B', arm: 'W', mv: 'right' },
    ],
    expect: 'A,B',
  },
  {
    id: 'pjesaci-2',
    topic: 'pjesaci',
    difficulty: 2,
    type: 'cross',
    arms: { E: { crosswalk: true } },
    peds: ['E'],
    vehicles: [
      { id: 'A', arm: 'S', mv: 'right' },
      { id: 'B', arm: 'N', mv: 'left' },
    ],
    expect: 'P>A>B',
  },
  {
    id: 'kruzni-2',
    topic: 'kruzni-tok',
    difficulty: 2,
    type: 'roundabout',
    arms: { S: B01, E: B01, N: B01, W: B01 },
    vehicles: [
      { id: 'R', arm: 'S', exit: 'W', ring: true },
      { id: 'A', arm: 'E', exit: 'N' },
      { id: 'B', arm: 'S', exit: 'E' },
    ],
    expect: 'R>A,B',
  },
  {
    id: 'tramvaj-lijevo',
    topic: 'tramvaj',
    difficulty: 2,
    type: 'cross',
    arms: { S: { tramTrack: true }, W: { tramTrack: true } },
    vehicles: [
      { id: 'A', type: 'tramvaj', arm: 'S', mv: 'left' },
      { id: 'B', arm: 'N', mv: 'straight' },
    ],
    expect: 'A>B',
  },
  {
    id: 'bicikl-traka-desno',
    topic: 'biciklisti',
    difficulty: 2,
    type: 'cross',
    arms: { S: { bikeLane: true } },
    vehicles: [
      { id: 'A', arm: 'S', mv: 'right' },
      { id: 'B', type: 'bicikl', arm: 'S', mv: 'straight', bikeLane: true },
    ],
    expect: 'B>A',
  },
  {
    id: 'bicikl-traka-lijevo',
    topic: 'biciklisti',
    difficulty: 2,
    type: 'cross',
    arms: { N: { bikeLane: true } },
    vehicles: [
      { id: 'A', arm: 'S', mv: 'left' },
      { id: 'B', type: 'bicikl', arm: 'N', mv: 'straight', bikeLane: true },
    ],
    expect: 'B>A',
  },
  {
    id: 'stop-t-dvoje',
    topic: 'stop',
    difficulty: 2,
    type: 'T',
    arms: { S: B02, E: C06, W: C06 },
    vehicles: [
      { id: 'A', arm: 'S', mv: 'left' },
      { id: 'B', arm: 'E', mv: 'straight' },
      { id: 'C', arm: 'W', mv: 'right' },
    ],
    expect: 'B,C>A',
  },
  {
    id: 'semafor-dva-lijevo',
    topic: 'semafor',
    difficulty: 2,
    type: 'cross',
    arms: { S: G, N: G, E: R, W: R },
    vehicles: [
      { id: 'A', arm: 'S', mv: 'left' },
      { id: 'B', arm: 'N', mv: 'left' },
      { id: 'C', arm: 'W', mv: 'right' },
    ],
    expect: 'A,B ~C',
  },
  {
    id: 'y-desna',
    topic: 'y-raskrizje',
    difficulty: 2,
    type: 'Y',
    vehicles: [
      { id: 'A', arm: 'S', mv: 'left' },
      { id: 'B', arm: 'E', mv: 'right' },
    ],
    expect: 'B>A',
  },

  // ───────── TEŽINA 3 ─────────
  {
    id: 'klasik-3',
    topic: 'desna-strana',
    difficulty: 3,
    type: 'cross',
    vehicles: [
      { id: 'A', arm: 'S', mv: 'left' },
      { id: 'B', arm: 'N', mv: 'straight' },
      { id: 'C', arm: 'E', mv: 'straight' },
    ],
    expect: 'B>C>A',
  },
  {
    id: 'lanac-desna-3',
    topic: 'desna-strana',
    difficulty: 3,
    type: 'cross',
    vehicles: [
      { id: 'A', arm: 'S', mv: 'straight' },
      { id: 'B', arm: 'E', mv: 'straight' },
      { id: 'C', arm: 'N', mv: 'straight' },
    ],
    expect: 'C>B>A',
  },
  {
    id: 't-jednako-3',
    topic: 'lijevo-skretanje',
    difficulty: 3,
    type: 'T',
    vehicles: [
      { id: 'A', arm: 'E', mv: 'left' },
      { id: 'B', arm: 'W', mv: 'straight' },
      { id: 'C', arm: 'S', mv: 'right' },
    ],
    expect: 'C>B>A',
  },
  {
    id: 'sporedne-3',
    topic: 'cesta-s-prednoscu',
    difficulty: 3,
    type: 'cross',
    arms: { N: B01, S: B01, E: C06, W: C06 },
    vehicles: [
      { id: 'A', arm: 'S', mv: 'left' },
      { id: 'B', arm: 'N', mv: 'straight' },
      { id: 'C', arm: 'W', mv: 'right' },
    ],
    expect: 'C>B>A',
  },
  {
    id: 'hitna-3',
    topic: 'hitna',
    difficulty: 3,
    type: 'cross',
    vehicles: [
      { id: 'A', type: 'E', arm: 'S', mv: 'left' },
      { id: 'B', arm: 'N', mv: 'straight' },
      { id: 'C', arm: 'E', mv: 'straight' },
    ],
    expect: 'A>B>C',
  },
  {
    id: 'glavna-skrece-2',
    topic: 'glavna-skrece',
    difficulty: 3,
    type: 'cross',
    arms: { S: C06, W: C06, N: B01, E: B01 },
    mainRoad: ['S', 'W'],
    vehicles: [
      { id: 'A', arm: 'S', mv: 'left' },
      { id: 'B', arm: 'N', mv: 'straight' },
    ],
    expect: 'A>B',
  },
  {
    id: 'sporedne-oba',
    topic: 'cesta-s-prednoscu',
    difficulty: 3,
    type: 'cross',
    arms: { N: B01, S: B01, E: C06, W: C06 },
    vehicles: [
      { id: 'A', arm: 'N', mv: 'left' },
      { id: 'B', arm: 'S', mv: 'straight' },
      { id: 'C', arm: 'E', mv: 'right' },
    ],
    expect: 'C>B>A',
  },
  {
    id: 'tramvaj-sporedna',
    topic: 'tramvaj',
    difficulty: 3,
    type: 'cross',
    arms: { W: { sign: 'B01', tramTrack: true }, E: { sign: 'B01', tramTrack: true }, N: C06, S: C06 },
    vehicles: [
      { id: 'A', type: 'tramvaj', arm: 'W', mv: 'straight' },
      { id: 'B', arm: 'S', mv: 'straight' },
      { id: 'C', arm: 'E', mv: 'straight' },
    ],
    expect: 'B>A,C',
  },
  {
    id: 'tramvaj-3',
    topic: 'tramvaj',
    difficulty: 3,
    type: 'cross',
    arms: { S: { tramTrack: true }, N: { tramTrack: true } },
    vehicles: [
      { id: 'A', type: 'tramvaj', arm: 'S', mv: 'straight' },
      { id: 'B', arm: 'E', mv: 'straight' },
      { id: 'C', arm: 'W', mv: 'left' },
    ],
    expect: 'A>B>C',
  },
  {
    id: 'semafor-pjesaci',
    topic: 'semafor',
    difficulty: 3,
    type: 'cross',
    arms: { S: G, N: G, E: { light: 'red', crosswalk: true }, W: R },
    peds: ['E'],
    vehicles: [
      { id: 'A', arm: 'S', mv: 'right' },
      { id: 'B', arm: 'N', mv: 'left' },
      { id: 'C', arm: 'W', mv: 'straight' },
    ],
    expect: 'P>A>B ~C',
  },
  {
    id: 'zuto-trepcuce',
    topic: 'zuto-trepcuce',
    difficulty: 3,
    type: 'cross',
    arms: {
      E: { sign: 'C06', light: 'yellow_flashing' },
      W: { sign: 'C06', light: 'yellow_flashing' },
      N: { sign: 'B01', light: 'yellow_flashing' },
      S: { sign: 'B01', light: 'yellow_flashing' },
    },
    vehicles: [
      { id: 'A', arm: 'N', mv: 'straight' },
      { id: 'B', arm: 'W', mv: 'straight' },
      { id: 'C', arm: 'S', mv: 'right' },
    ],
    expect: 'B>A,C',
  },
  {
    id: 'y-tri',
    topic: 'y-raskrizje',
    difficulty: 3,
    type: 'Y',
    vehicles: [
      { id: 'A', arm: 'S', mv: 'left' },
      { id: 'B', arm: 'E', mv: 'left' },
      { id: 'C', arm: 'W', mv: 'left' },
    ],
    expect: 'DEADLOCK',
  },

  // ───────── TEŽINA 4 ─────────
  {
    id: 'glavna-skrece-3',
    topic: 'glavna-skrece',
    difficulty: 4,
    type: 'cross',
    arms: { S: C06, W: C06, N: B01, E: B01 },
    mainRoad: ['S', 'W'],
    vehicles: [
      { id: 'A', arm: 'W', mv: 'straight' },
      { id: 'B', arm: 'S', mv: 'left' },
      { id: 'C', arm: 'E', mv: 'left' },
    ],
    expect: 'B>A>C',
  },
  {
    id: 'glavna-desno-3',
    topic: 'glavna-skrece',
    difficulty: 4,
    type: 'cross',
    arms: { S: C06, E: C06, N: B01, W: B01 },
    mainRoad: ['S', 'E'],
    vehicles: [
      { id: 'A', arm: 'E', mv: 'straight' },
      { id: 'B', arm: 'S', mv: 'straight' },
      { id: 'C', arm: 'N', mv: 'left' },
    ],
    expect: 'A>B>C',
  },
  {
    id: 'desni-pa-lanac-4',
    topic: 'desna-strana',
    difficulty: 4,
    type: 'cross',
    vehicles: [
      { id: 'A', arm: 'S', mv: 'right' },
      { id: 'B', arm: 'E', mv: 'straight' },
      { id: 'C', arm: 'N', mv: 'straight' },
      { id: 'D', arm: 'W', mv: 'straight' },
    ],
    expect: 'A>D>C>B',
  },
  {
    id: 'dva-lijevo-ravno',
    topic: 'lijevo-skretanje',
    difficulty: 4,
    type: 'cross',
    vehicles: [
      { id: 'A', arm: 'S', mv: 'left' },
      { id: 'B', arm: 'E', mv: 'left' },
      { id: 'C', arm: 'N', mv: 'straight' },
    ],
    expect: 'C>B>A',
  },
  {
    id: 'glavna-4',
    topic: 'cesta-s-prednoscu',
    difficulty: 4,
    type: 'cross',
    arms: { N: B01, S: B01, E: C06, W: C06 },
    vehicles: [
      { id: 'A', arm: 'E', mv: 'left' },
      { id: 'B', arm: 'W', mv: 'straight' },
      { id: 'C', arm: 'S', mv: 'straight' },
      { id: 'D', arm: 'N', mv: 'right' },
    ],
    expect: 'B,D>A>C',
  },
  {
    id: 'hitna-stop',
    topic: 'hitna',
    difficulty: 4,
    type: 'cross',
    arms: { N: B02, S: B02, E: C06, W: C06 },
    vehicles: [
      { id: 'A', type: 'E', arm: 'N', mv: 'straight' },
      { id: 'B', arm: 'E', mv: 'straight' },
      { id: 'C', arm: 'W', mv: 'left' },
    ],
    expect: 'A>B>C',
  },
  {
    id: 'tramvaj-4',
    topic: 'tramvaj',
    difficulty: 4,
    type: 'cross',
    arms: { E: { tramTrack: true }, W: { tramTrack: true } },
    vehicles: [
      { id: 'A', type: 'tramvaj', arm: 'E', mv: 'straight' },
      { id: 'B', arm: 'S', mv: 'left' },
      { id: 'C', arm: 'N', mv: 'straight' },
    ],
    expect: 'A>C>B',
  },
  {
    id: 'pjesaci-3',
    topic: 'pjesaci',
    difficulty: 4,
    type: 'cross',
    arms: { N: { crosswalk: true } },
    peds: ['N'],
    vehicles: [
      { id: 'A', arm: 'S', mv: 'straight' },
      { id: 'B', arm: 'E', mv: 'left' },
      { id: 'C', arm: 'W', mv: 'right' },
    ],
    expect: 'P,C>B>A',
  },
  {
    id: 'cetiri-ravno',
    topic: 'nema-rjesenja',
    difficulty: 4,
    type: 'cross',
    vehicles: [
      { id: 'A', arm: 'S', mv: 'straight' },
      { id: 'B', arm: 'E', mv: 'straight' },
      { id: 'C', arm: 'N', mv: 'straight' },
      { id: 'D', arm: 'W', mv: 'straight' },
    ],
    expect: 'DEADLOCK',
  },
  {
    id: 'tri-kruzno',
    topic: 'nema-rjesenja',
    difficulty: 4,
    type: 'cross',
    vehicles: [
      { id: 'A', arm: 'S', mv: 'straight' },
      { id: 'B', arm: 'E', mv: 'left' },
      { id: 'C', arm: 'W', mv: 'straight' },
    ],
    expect: 'DEADLOCK',
  },

  // ───────── TEŽINA 5 ─────────
  {
    id: 'glavna-skrece-4',
    topic: 'glavna-skrece',
    difficulty: 5,
    type: 'cross',
    arms: { W: C06, N: C06, S: B01, E: B01 },
    mainRoad: ['W', 'N'],
    vehicles: [
      { id: 'A', arm: 'W', mv: 'left' },
      { id: 'B', arm: 'N', mv: 'straight' },
      { id: 'C', arm: 'E', mv: 'straight' },
      { id: 'D', arm: 'S', mv: 'left' },
    ],
    expect: 'A>B>C>D',
  },
  {
    id: 'stop-glavna-skrece',
    topic: 'glavna-skrece',
    difficulty: 5,
    type: 'cross',
    arms: { S: C06, E: C06, N: B02, W: B02 },
    mainRoad: ['S', 'E'],
    vehicles: [
      { id: 'A', arm: 'S', mv: 'right' },
      { id: 'B', arm: 'E', mv: 'left' },
      { id: 'C', arm: 'W', mv: 'straight' },
    ],
    expect: 'A,B>C',
  },
  {
    id: 'hitna-vise',
    topic: 'hitna',
    difficulty: 5,
    type: 'cross',
    vehicles: [
      { id: 'A', arm: 'S', mv: 'left' },
      { id: 'B', type: 'E', arm: 'W', mv: 'straight' },
      { id: 'C', arm: 'N', mv: 'straight' },
      { id: 'D', arm: 'E', mv: 'straight' },
    ],
    expect: 'B>C>D>A',
  },
];
