import type { RuleId } from '../engine/law.js';
import type { EngineResult, Intersection, Pedestrians, Vehicle, YieldEdge } from '../engine/types.js';
import type { Topic } from './bases.js';

/** Jedan objavljivi scenarij (data/scenarios.json). */
export interface Scenario {
  id: string;
  /** Osnovna situacija + broj varijante, npr. "klasik-3#2". */
  ref: string;
  baseId: string;
  topic: Topic;
  difficulty: number;
  format: 'raskrizje';
  intersection: Intersection;
  vehicles: Vehicle[];
  pedestrians: Pedestrians[];
  question: string;
  /** Tri ponuđena odgovora. */
  options: string[];
  correctIndex: number;
  /** Točan odgovor (ručno izveden, potvrđen rule engineom). */
  answer: { groups: string[][]; stopped: string[]; text: string };
  explanation: string;
  /** Kratke oznake članaka za prikaz u videu. */
  articles: string[];
  citations: { rule: RuleId; source: string }[];
  /** Izlaz rule enginea (za animaciju i provjeru). */
  engine: { groups: string[][]; stopped: string[]; edges: YieldEdge[]; notes: RuleId[] };
}

export interface Rejected {
  ref: string;
  baseId: string;
  topic: Topic;
  reason: string;
  expected: string;
  situation: { intersection: Intersection; vehicles: Vehicle[]; pedestrians: Pedestrians[] };
  engine: EngineResult;
}
