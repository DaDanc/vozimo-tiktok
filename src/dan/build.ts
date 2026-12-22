/**
 * Format „Dan u autoškoli“ (d001): crtana priča od jutra do večeri. Svaki dio dana: problem → ekran Vozima → rješenje.
 * Trajanje svakog dijela prati glas; bez glasa (--no-tts) trajanje se procjenjuje iz broja riječi.
 */
export const FPS = 30;
export interface DanWord { text: string; start: number; end: number }
export interface DanClip { src: string | null; text: string; duration: number; words: DanWord[] }
export interface DanSeg { id: string; from: number; to: number; clip: DanClip | null; clipStart: number }
export interface DanProps { [key: string]: unknown; id: string; fps: number; durationInFrames: number; segs: DanSeg[]; coverMs: number }

/** Redoslijed objave epizoda. */
export const DAN_REDOSLIJED = ['d001'];

interface Def { id: string; text?: string; min: number; pre: number; post: number }

export const DIJELOVI: Def[] = [
  { id: 'jutro', text: 'Ovo je Štef, instruktor vožnje. Telefon mu zvoni sto puta dnevno.', min: 4.4, pre: 0.1, post: 0.25 },
  { id: 'ui-termin', text: 'Sad samo predloži termin, a kandidat ga potvrdi na mobitelu.', min: 5.2, pre: 0.35, post: 0.5 },
  { id: 'mir', text: 'I telefon napokon šuti.', min: 2.1, pre: 0.2, post: 0.3 },
  { id: 'put1', min: 1.3, pre: 0, post: 0 },
  { id: 'ceka', text: 'U deset vozi Lucija. Samo što je Lucija zaboravila.', min: 3.7, pre: 0.15, post: 0.25 },
  { id: 'ui-podsjetnik', text: 'Zato joj podsjetnik stigne sam, večer prije vožnje.', min: 3.6, pre: 0.35, post: 0.4 },
  { id: 'dosla', text: 'I eto je, točno na vrijeme.', min: 2.2, pre: 0.15, post: 0.3 },
  { id: 'put2', min: 1.3, pre: 0, post: 0 },
  { id: 'biljeznica', text: 'Koliko je sati odvozio Filip? Ne zna ni bilježnica.', min: 3.6, pre: 0.15, post: 0.25 },
  { id: 'ui-odvozeno', text: 'Jedan dodir na Odvoženo i sati se zbroje sami.', min: 4.2, pre: 0.35, post: 0.6 },
  { id: 'put3', min: 1.3, pre: 0, post: 0 },
  { id: 'ured', text: 'A Marica u uredu traži tko kasni s ratom.', min: 3.4, pre: 0.15, post: 0.25 },
  { id: 'ui-uplate', text: 'Sad joj sve piše na jednom popisu.', min: 3.6, pre: 0.35, post: 0.6 },
  { id: 'gotovo', min: 1.5, pre: 0, post: 0 },
  { id: 'kraj', text: 'Vozimo. Cijela autoškola na jednom mjestu.', min: 3.0, pre: 0.5, post: 0.2 },
  { id: 'poziv', text: 'Prvih deset autoškola kreće besplatno.', min: 3.4, pre: 0.1, post: 1.2 },
];

export const danTexts = (): Record<string, string> =>
  Object.fromEntries(DIJELOVI.filter((d) => d.text).map((d) => [d.id, d.text!]));

export function estimateDan(text: string): DanClip {
  const words = text.split(/\s+/);
  const per = 0.36;
  return { src: null, text, duration: words.length * per, words: words.map((w, i) => ({ text: w, start: i * per, end: (i + 1) * per })) };
}

/** edge-tts vraća riječi bez interpunkcije: za titlove uzmi izvorni tekst, a vremena iz glasa. */
export function alignWords(text: string, words: DanWord[]): DanWord[] {
  const src = text.split(/\s+/);
  return src.length === words.length ? src.map((w, i) => ({ ...words[i]!, text: w })) : words;
}

export function buildDan(id: string, clips: Record<string, DanClip>): DanProps {
  let t = 0;
  const segs = DIJELOVI.map((d) => {
    const clip = d.text ? clips[d.id] ?? estimateDan(d.text) : null;
    const len = Math.max(d.min, clip ? d.pre + clip.duration + d.post : 0);
    const s: DanSeg = { id: d.id, from: t, to: t + len, clip, clipStart: t + d.pre };
    t += len;
    return s;
  });
  return { id, fps: FPS, durationInFrames: Math.round(t * FPS), segs, coverMs: 3700 };
}
