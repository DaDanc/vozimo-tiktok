/**
 * Format „Tko je kriv?“: jedna situacija, sudar, zamrzavanje, premotavanje i usporeno objašnjenje sa strelicama.
 * Dijele ga 2D i 3D prikaz. Svijet je isti kao u formatu Prati (wx, wy; wy prema gore).
 */
import type { Actor, Feature, Frame, PratiAudio, Pt } from './prati-types';

/** Vrijeme videa → vrijeme simulacije (po dijelovima linearno; omogućuje zamrzavanje, premotavanje, usporeno). */
export type TimeMap = [number, number][];

export interface Arrow {
  pts: Pt[];
  color: 'green' | 'red';
  from: number;
  to: number;
  dashed?: boolean;
}

export interface Badge {
  text: string;
  color: 'green' | 'red' | 'yellow';
  from: number;
  to: number;
  /** položaj u svijetu (iznad točke) ili null = sredina ekrana */
  at: Pt | null;
}

export interface Cam2D {
  t: number;
  x: number;
  y: number;
  zoom: number;
  rot: number;
}

export interface Cam3D {
  t: number;
  pos: [number, number, number];
  target: [number, number, number];
}

export interface KrivProps {
  [key: string]: unknown;
  id: string;
  variant: '2d' | '3d';
  fps: number;
  durationInFrames: number;
  actors: Actor[];
  features: Feature[];
  frames: Frame[];
  timeMap: TimeMap;
  /** [od, do] u vremenu videa: zamrzavanje s „?“ i premotavanje */
  freeze: [number, number];
  rewind: [number, number];
  /** trenutak sudara (vrijeme videa) */
  crashAt: number;
  arrows: Arrow[];
  badges: Badge[];
  cam2d: Cam2D[];
  cam3d: Cam3D[];
  /** naslov „TKO JE KRIV??“ na početku (s) */
  titleUntil: number;
  audio: (Omit<PratiAudio, 'key'> & { key: string })[];
}
