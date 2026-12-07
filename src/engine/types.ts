export type IntersectionType = 'cross' | 'T' | 'Y' | 'roundabout';
export type Movement = 'left' | 'straight' | 'right';
export type Indicator = 'left' | 'right' | 'none';
export type Sign = 'none' | 'C06' | 'B01' | 'B02';
export type Light = 'green' | 'red' | 'yellow_flashing';
export type VehicleType =
  | 'auto'
  | 'kamion'
  | 'motor'
  | 'bicikl'
  | 'tramvaj'
  | 'hitna'
  | 'policija'
  | 'vatrogasci';

export interface Arm {
  /** Oznaka kraka (S = dolje, E = desno, N = gore, W = lijevo u pogledu odozgo). */
  id: string;
  /** Kut kraka u stupnjevima, matematički (0 = desno/istok, 90 = gore/sjever), pogled odozgo. */
  angle: number;
  /** Znak na tom kraku (vrijedi za vozila koja s tog kraka ulaze u raskrižje). */
  sign: Sign;
  /** Semafor za vozila s tog kraka (ako raskrižje ima semafore, svi krakovi ga imaju). */
  light?: Light;
  /** Obilježeni pješački prijelaz preko tog kraka. */
  crosswalk?: boolean;
  /** Tramvajska pruga na tom kraku. */
  tramTrack?: boolean;
  /** Biciklistička traka uz desni rub kolnika tog kraka (u smjeru ulaska). */
  bikeLane?: boolean;
}

export interface Intersection {
  type: IntersectionType;
  arms: Arm[];
  /** Dopunska ploča E14/E14-1: kojim krakovima se pruža cesta s prednošću (ako glavna cesta skreće). */
  mainRoad?: [string, string];
}

export interface Vehicle {
  id: string;
  type: VehicleType;
  /** Boja (pridjev, muški rod jednine): plavi, crveni, ... */
  color: string;
  /** Krak s kojeg dolazi (za vozilo u kružnom toku: krak kojemu se sljedećem približava). */
  arm: string;
  movement: Movement;
  /** Izlazni krak. Obavezan u kružnom toku; inače se izvodi iz smjera. */
  exit?: string;
  indicator: Indicator;
  /** Svjetlosni i zvučni znakovi uključeni (rotirka + sirena). */
  emergencySignals?: boolean;
  /** Vozilo je već u kružnom toku. */
  inRoundabout?: boolean;
  /** Bicikl vozi po biciklističkoj traci (samo ravno). */
  onBikeLane?: boolean;
}

export interface Pedestrians {
  id: string;
  /** Krak preko čijeg pješačkog prijelaza pješaci prelaze. */
  crossingArm: string;
}

export interface Situation {
  intersection: Intersection;
  vehicles: Vehicle[];
  pedestrians: Pedestrians[];
}

export interface YieldEdge {
  /** Tko propušta. */
  yielder: string;
  /** Koga propušta. */
  to: string;
  rules: import('./law.js').RuleId[];
}

export type EngineResult =
  | {
      status: 'ok';
      /** Valovi prolaska: unutar vala sudionici prolaze istodobno. */
      groups: string[][];
      /** Vozila koja u ovoj situaciji ne prolaze (npr. crveno svjetlo). */
      stopped: string[];
      edges: YieldEdge[];
      /** Dodatna pravila koja su utjecala na ishod bez propuštanja (npr. zeleno, 63/3). */
      notes: import('./law.js').RuleId[];
    }
  | { status: 'deadlock'; waiting: string[]; edges: YieldEdge[] }
  | { status: 'unsupported'; reason: string };
