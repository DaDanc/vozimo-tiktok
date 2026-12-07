/** Iz scenarija (i trajanja govora) slaže props za Remotion. */
import { armById } from '../engine/geometry.js';
import { VEHICLE_COLORS } from '../review/sketch.js';
import type { Scenario } from '../scenarios/schema.js';
import type { SignQuestion } from '../scenarios/signs.js';
import { labelOf, vehicleLabel } from '../scenarios/text.js';
import { bodyCircles, cumulative, pointAt, sAt } from '../video/motion';
import type { AudioClip, Caption, Pt, Timeline, VideoProps, VPed, VVehicle, Word } from '../video/types';
import { FAR, MOUTH, P, vehiclePath } from './paths.js';

export const FPS = 30;
export const COUNTDOWN = 5;

export const HOOKS = [
  'Na ovom pada pola kandidata 👀',
  'Ovo te mogu pitati na ispitu 📝',
  'Znaš li ovo bez razmišljanja?',
  'Instruktor bi te ovdje zaustavio ✋',
  'Ovdje puno njih krivo krene',
  'Test za buduće vozače 🚗',
  'Samo pravi vozači ovo znaju',
  'Imaš 5 sekundi. Kreni! ⏱️',
  'Ovo zbunjuje i iskusne vozače',
  'Da si na ispitu – bi li prošao?',
  'Klasična zamka s ispita ⚠️',
  'Tko prvi prolazi? Razmisli dobro',
  'Ovo moraš znati prije polaganja',
  'Lako ili teško? Provjeri se 💪',
  'Zaustavi video i razmisli ⏸️',
  'Pravilo koje mnogi zaborave',
  'Polažeš uskoro? Riješi ovo',
  'Mislio si da znaš pravila? 🤔',
  'Ovo nije tako lako kako izgleda',
  'Pokaži da znaš više od autoškole 😎',
];

const DIMS: Record<string, [number, number, number, number]> = {
  // dužina, širina, vmax (jedinica/s), ubrzanje
  auto: [30, 16, 150, 220],
  kamion: [42, 18, 120, 150],
  motor: [25, 11, 160, 240],
  bicikl: [23, 9, 85, 120],
  tramvaj: [66, 18, 100, 110],
  hitna: [34, 17, 170, 240],
  policija: [31, 16, 170, 240],
  vatrogasci: [42, 18, 150, 200],
};

export function difficultyLabel(d: number) {
  return d <= 2 ? 'LAKO' : d === 3 ? 'SREDNJE' : 'TEŠKO';
}

export function hookFor(id: string): string {
  const n = Number(id.replace(/\D/g, '')) || 0;
  return HOOKS[n % HOOKS.length]!;
}

/** Tekstovi koje čita glas. */
/**
 * Izgovoreni tekstovi. level 0 = puno; 1 = objašnjenje bez zagrada; 2 = i kratki odgovor ("Točno je B.");
 * 3 = izgovara se samo prva (najvažnija) rečenica objašnjenja.
 * Na ekranu uvijek ostaje puno objašnjenje; niža razina služi samo da video ostane ≤ 25 s.
 */
export function spokenTexts(s: Scenario, level = 0) {
  const L = 'ABC'[s.correctIndex]!;
  const names = s.answer.groups.map((g) => {
    const n = g.map((id) => labelOf(s, id).short);
    return n.length === 1 ? n[0]! : `${n.slice(0, -1).join(', ')} i ${n.at(-1)} zajedno`;
  });
  let order: string;
  if (names.length === 1) order = `${names[0]}.`;
  else order = `${names.slice(0, -1).join(', ')}, pa ${names.at(-1)}.`;
  const stop = s.answer.stopped.length
    ? ` ${s.answer.stopped.map((id) => labelOf(s, id).short).join(' i ')} čeka zeleno.`
    : '';
  return {
    q: s.question,
    a: level >= 2 ? `Točno je ${L}.` : `Točno je ${L}: ${order}${stop}`,
    e: level >= 3 ? firstSentence(stripParens(s.explanation)) : level >= 1 ? stripParens(s.explanation) : s.explanation,
    cta: 'Jesi pogodio? Piši u komentar!',
  };
}

/** Uklanja (…) dopune iz govora. */
export function stripParens(x: string): string {
  return x.replace(/\s*\([^()]*\)/g, '').replace(/\s+([,.:])/g, '$1');
}

export function firstSentence(x: string): string {
  return x.split(/(?<=\.)\s+(?=[A-ZČĆŠŽĐ])/)[0]!;
}

export const SPEECH_LEVELS = [0, 1, 2, 3] as const;

export interface TtsResult {
  [key: string]: { file: string | null; duration: number; words: Word[] };
}

/** Procjena trajanja govora bez TTS-a (lokalni pregled). */
export function estimateTts(texts: Record<string, string>, speed = 1): TtsResult {
  const out: TtsResult = {};
  for (const [k, t] of Object.entries(texts)) out[k] = { file: null, duration: 0.35 + t.length / (15 * speed), words: [] };
  return out;
}

function chunkCaptions(clip: AudioClip): Caption[] {
  const words: Word[] = clip.words.length
    ? clip.words
    : (() => {
        // bez vremena riječi: raspodijeli po duljini
        const ws = clip.text.split(/\s+/).filter(Boolean);
        const total = ws.reduce((a, w) => a + w.length + 1, 0);
        let acc = 0;
        return ws.map((w) => {
          const st = (acc / total) * clip.duration;
          acc += w.length + 1;
          return { text: w, start: st, end: (acc / total) * clip.duration };
        });
      })();
  // ako se broj riječi poklapa, koristi izvorni tekst (s interpunkcijom i emojijima)
  const tokens = clip.text.split(/\s+/).filter(Boolean);
  if (clip.words.length && tokens.length === words.length) words.forEach((w, i) => (w.text = tokens[i]!));
  const caps: Caption[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (!cur.length) return;
    caps.push({ text: cur.map((w) => w.text).join(' '), start: clip.start + cur[0]!.start, end: clip.start + cur.at(-1)!.end });
    cur = [];
  };
  for (const w of words) {
    cur.push(w);
    const txt = cur.map((x) => x.text).join(' ');
    if (cur.length >= 6 || txt.length >= 30 || /[.,!?:;]$/.test(w.text)) flush();
  }
  flush();
  // titl ostaje dok ne krene sljedeći (unutar istog isječka)
  for (let i = 0; i < caps.length - 1; i++) caps[i]!.end = Math.max(caps[i]!.end, caps[i + 1]!.start);
  if (caps.length) caps.at(-1)!.end = Math.max(caps.at(-1)!.end, clip.start + clip.duration);
  // tekst titla iz izvornog teksta (s interpunkcijom) ako ga TTS nije vratio
  return caps;
}

/** Raspored prolaska bez preklapanja vozila. */
function schedule(vehicles: VVehicle[], peds: VPed[], groups: string[][], driveStart: number, clearS: Map<string, number>) {
  const scheduled: VVehicle[] = vehicles.filter((v) => v.tGo === null); // stoje (crveno) – i oni su prepreka
  let waveStart = driveStart;
  groups.forEach((g, gi) => {
    let waveClear = waveStart;
    for (const id of g) {
      const ped = peds.find((p) => p.id === id);
      if (ped) {
        ped.tGo = waveStart;
        ped.order = gi + 1;
        waveClear = Math.max(waveClear, waveStart + ped.dur * (1 - ped.startFrac));
        continue;
      }
      const v = vehicles.find((x) => x.id === id)!;
      v.order = gi + 1;
      v.tGo = waveStart;
      // vozila koja još čekaju također su prepreka
      const waiting = vehicles.filter((x) => x !== v && !scheduled.includes(x)).map((x) => ({ ...x, tGo: null }));
      let guard = 0;
      while (collides(v, [...scheduled, ...waiting], peds) && guard++ < 60) v.tGo += 0.1;
      scheduled.push(v);
      const sc = clearS.get(v.id)!;
      let t = v.tGo;
      while (sAt(v, t) < sc && t < v.tGo + 20) t += 1 / FPS;
      waveClear = Math.max(waveClear, t);
    }
    waveStart = waveClear + 0.05;
  });
}

const onScreen = (c: { c: Pt }) => Math.hypot(c.c[0], c.c[1]) < 200;

export function collides(v: VVehicle, others: VVehicle[], peds: VPed[]): boolean {
  const t0 = v.tGo ?? 0;
  for (let t = t0; t < t0 + 6; t += 1 / 15) {
    const a = bodyCircles(v, t).filter(onScreen);
    if (!a.length) continue;
    for (const o of others) {
      for (const cb of bodyCircles(o, t).filter(onScreen))
        for (const ca of a) if (Math.hypot(ca.c[0] - cb.c[0], ca.c[1] - cb.c[1]) < ca.r + cb.r) return true;
    }
    for (const p of peds) {
      const pp = pedPos(p, t);
      for (const ca of a) if (Math.hypot(ca.c[0] - pp[0], ca.c[1] - pp[1]) < ca.r + 6) return true;
    }
  }
  return false;
}

export function pedPos(p: VPed, t: number): Pt {
  const frac = t <= p.tGo ? p.startFrac : Math.min(1.15, p.startFrac + (t - p.tGo) / p.dur);
  return [p.from[0] + (p.to[0] - p.from[0]) * frac, p.from[1] + (p.to[1] - p.from[1]) * frac];
}

export function buildIntersectionProps(s: Scenario, tts: TtsResult, level = 0): VideoProps {
  const ix = s.intersection;
  const vehicles: VVehicle[] = [];
  const clearS = new Map<string, number>();
  s.vehicles.forEach((v, i) => {
    const [len, wid, vmax, accel] = DIMS[v.type] ?? DIMS.auto!;
    const { path, stopCenterR, clearIndex } = vehiclePath(ix, v, len);
    const cum = cumulative(path);
    const sStop = v.inRoundabout ? 0 : FAR - stopCenterR;
    clearS.set(v.id, cum[clearIndex]!);
    const enter = v.inRoundabout ? -1 : 0.15 + i * 0.22;
    vehicles.push({
      id: v.id,
      type: v.type,
      fill: VEHICLE_COLORS[v.color] ?? '#999',
      label: vehicleLabel(v).short.toUpperCase(),
      indicator: v.indicator,
      emergency: !!v.emergencySignals,
      len,
      wid,
      path,
      cum,
      sStop,
      tEnter: enter,
      tArrive: v.inRoundabout ? -1 : enter + 1.7,
      tGo: s.answer.stopped.includes(v.id) ? null : 0, // privremeno; raspored niže
      order: null,
      vmax,
      accel,
    });
  });
  const peds: VPed[] = s.pedestrians.map((p) => {
    const arm = armById(ix, p.crossingArm);
    const r = MOUTH + 13;
    const from = ((): Pt => {
      const c = P(r, arm.angle);
      const d = P(46, arm.angle + 90);
      return [c[0] - d[0], c[1] - d[1]];
    })();
    const to = ((): Pt => {
      const c = P(r, arm.angle);
      const d = P(46, arm.angle + 90);
      return [c[0] + d[0], c[1] + d[1]];
    })();
    return { id: p.id, from, to, startFrac: 0.3, tGo: 0, dur: 3.0, order: 0 };
  });

  // ── vremenska crta ──
  const qDur = tts.q!.duration;
  const aDur = tts.a!.duration;
  const eDur = tts.e!.duration;
  const cDur = tts.cta!.duration;
  const hookEnd = 2.0;
  const qStart = hookEnd;
  const optionsStart = qStart + 0.2;
  const countdownStart = Math.max(qStart + qDur, optionsStart + 0.8) + 0.3;
  const reveal = countdownStart + COUNTDOWN;
  const aStart = reveal + 0.45;
  const driveStart = reveal + 0.7;
  for (const v of vehicles) if (v.tGo !== null) v.tGo = Infinity; // još nisu krenula
  schedule(vehicles, peds, s.answer.groups, driveStart, clearS);
  const driveEnd = Math.max(
    driveStart + 1,
    ...vehicles.filter((v) => v.tGo !== null).map((v) => {
      let t = v.tGo!;
      while (t < v.tGo! + 20) {
        const { p } = pointAt(v.path, v.cum, sAt(v, t));
        if (Math.hypot(p[0], p[1]) > 200) break;
        t += 1 / FPS;
      }
      return t;
    }),
    ...peds.map((p) => p.tGo + p.dur * (1.15 - p.startFrac)),
  );
  const explStart = aStart + aDur + 0.25;
  const ctaStart = Math.max(explStart + eDur + 0.25, driveEnd - 0.8);
  const end = ctaStart + Math.max(cDur, 1.8) + 0.4;
  const timeline: Timeline = {
    hookEnd,
    qStart,
    optionsStart,
    countdownStart,
    countdownSecs: COUNTDOWN,
    reveal,
    driveStart,
    explStart,
    ctaStart,
    end,
  };
  const audio: AudioClip[] = [
    { key: 'q', src: tts.q!.file, text: spokenTexts(s, level).q, start: qStart, duration: qDur, words: tts.q!.words },
    { key: 'a', src: tts.a!.file, text: spokenTexts(s, level).a, start: aStart, duration: aDur, words: tts.a!.words },
    { key: 'e', src: tts.e!.file, text: spokenTexts(s, level).e, start: explStart, duration: eDur, words: tts.e!.words },
    { key: 'cta', src: tts.cta!.file, text: spokenTexts(s, level).cta, start: ctaStart, duration: cDur, words: tts.cta!.words },
  ];
  const signs = new Set<string>();
  for (const a of ix.arms) if (a.sign !== 'none' && !a.light) signs.add(a.sign);
  for (const a of ix.arms) if (a.sign !== 'none' && a.light === 'yellow_flashing') signs.add(a.sign);
  const panelSigns = ['B02', 'B01', 'C06'].filter((x) => signs.has(x));
  if (ix.mainRoad && panelSigns.length) panelSigns.push('E14');

  return {
    kind: 'intersection',
    id: s.id,
    fps: FPS,
    durationInFrames: Math.ceil(end * FPS),
    difficultyLabel: difficultyLabel(s.difficulty),
    hook: hookFor(s.id),
    question: s.question,
    options: s.options,
    correctIndex: s.correctIndex,
    explanation: s.explanation,
    article: s.articles.join(' · '),
    cta: 'Jesi pogodio? Piši u komentar 👇',
    timeline,
    audio,
    captions: audio.flatMap(chunkCaptions),
    scene: {
      type: ix.type,
      arms: ix.arms,
      ...(ix.mainRoad ? { mainRoad: ix.mainRoad } : {}),
      vehicles: vehicles.map((v) => ({ ...v, tGo: v.tGo === Infinity ? null : v.tGo })),
      peds,
      panelSigns,
      svgSigns: [],
    },
  };
}

/** Kao spokenTexts: level 1 = bez zagrada, 2 = i kratki odgovor ("Točno je C."). */
export function signSpoken(q: SignQuestion, level = 0) {
  const L = 'ABC'[q.correctIndex]!;
  return {
    q: q.question,
    a: level >= 2 ? `Točno je ${L}.` : `Točno je ${L}: ${q.name}.`,
    e: level >= 1 ? stripParens(q.explanation) : q.explanation,
    cta: 'Jesi pogodio? Piši u komentar!',
  };
}

export function buildSignProps(q: SignQuestion, tts: TtsResult, svgSigns: string[], level = 0): VideoProps {
  const sp = signSpoken(q, level);
  const hookEnd = 2.0;
  const qStart = hookEnd;
  const optionsStart = qStart + 0.2;
  const countdownStart = Math.max(qStart + tts.q!.duration, optionsStart + 0.8) + 0.3;
  const reveal = countdownStart + COUNTDOWN;
  const aStart = reveal + 0.45;
  const explStart = aStart + tts.a!.duration + 0.25;
  const ctaStart = explStart + tts.e!.duration + 0.25;
  const end = ctaStart + Math.max(tts.cta!.duration, 1.8) + 0.4;
  const audio: AudioClip[] = (['q', 'a', 'e', 'cta'] as const).map((k) => ({
    key: k,
    src: tts[k]!.file,
    text: sp[k],
    start: k === 'q' ? qStart : k === 'a' ? aStart : k === 'e' ? explStart : ctaStart,
    duration: tts[k]!.duration,
    words: tts[k]!.words,
  }));
  const n = Number(q.id.replace(/\D/g, '')) || 0;
  const hooks = ['Znaš li ovaj znak? 🤔', 'Ovaj znak zbunjuje mnoge 👀', 'Brzi test: što znači ovaj znak?', 'Ovaj znak moraš znati za ispit 📝', 'Imaš 5 sekundi ⏱️'];
  return {
    kind: 'sign',
    id: q.id,
    fps: FPS,
    durationInFrames: Math.ceil(end * FPS),
    difficultyLabel: 'ZNAK',
    hook: hooks[n % hooks.length]!,
    question: q.question,
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
    article: q.articles.join(' · '),
    cta: 'Jesi pogodio? Piši u komentar 👇',
    timeline: { hookEnd, qStart, optionsStart, countdownStart, countdownSecs: COUNTDOWN, reveal, driveStart: reveal, explStart, ctaStart, end },
    audio,
    captions: audio.flatMap(chunkCaptions),
    sign: { code: q.code, name: q.name, img: svgSigns.includes(q.code) ? `signs/${q.code}.svg` : null },
  };
}
