/** Podaci koje Remotion kompozicija dobiva kao props (sve izračunato unaprijed u Node skripti). */
export type Pt = [number, number];

export interface VArm {
  id: string;
  angle: number;
  sign: 'none' | 'C06' | 'B01' | 'B02';
  light?: 'green' | 'red' | 'yellow_flashing';
  crosswalk?: boolean;
  tramTrack?: boolean;
  bikeLane?: boolean;
}

export interface VVehicle {
  id: string;
  type: string;
  fill: string;
  /** Kratka oznaka (boja) za veliku etiketu. */
  label: string;
  indicator: 'left' | 'right' | 'none';
  emergency: boolean;
  len: number;
  wid: number;
  /** Uzorkovana putanja u svjetskim koordinatama (y prema gore), od početka do izlaska iz kadra. */
  path: Pt[];
  /** Kumulativna duljina luka za svaku točku putanje. */
  cum: number[];
  /** Duljina luka na mjestu zaustavljanja. */
  sStop: number;
  /** Ulazak u kadar (s) i dolazak do crte zaustavljanja (s). */
  tEnter: number;
  tArrive: number;
  /** Polazak (s) ili null ako vozilo stoji (crveno). */
  tGo: number | null;
  /** Redni broj prolaska (1, 2, …) ili null. */
  order: number | null;
  vmax: number;
  accel: number;
}

export interface VPed {
  id: string;
  from: Pt;
  to: Pt;
  /** Udio puta već prijeđen na početku (pješak je već stupio na prijelaz). */
  startFrac: number;
  tGo: number;
  dur: number;
  order: number;
}

export interface Word {
  text: string;
  start: number;
  end: number;
}

export interface AudioClip {
  key: 'q' | 'a' | 'e' | 'cta';
  /** Putanja u public/, npr. tts/s005/q.mp3; null = bez zvuka (lokalni pregled). */
  src: string | null;
  text: string;
  start: number;
  duration: number;
  words: Word[];
}

export interface Caption {
  text: string;
  start: number;
  end: number;
}

export interface Timeline {
  hookEnd: number;
  qStart: number;
  optionsStart: number;
  countdownStart: number;
  countdownSecs: number;
  reveal: number;
  driveStart: number;
  explStart: number;
  ctaStart: number;
  end: number;
}

export interface VideoProps {
  [key: string]: unknown;
  kind: 'intersection' | 'sign';
  id: string;
  fps: number;
  durationInFrames: number;
  difficultyLabel: string;
  hook: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  article: string;
  cta: string;
  timeline: Timeline;
  audio: AudioClip[];
  captions: Caption[];
  scene?: {
    type: 'cross' | 'T' | 'Y' | 'roundabout';
    arms: VArm[];
    mainRoad?: [string, string];
    vehicles: VVehicle[];
    peds: VPed[];
    panelSigns: string[];
    /** Znakovi koji postoje kao SVG u public/signs (ostali se crtaju). */
    svgSigns: string[];
  };
  sign?: { code: string; name: string; img: string | null };
}
