/**
 * Format „Dan u autoškoli“ (d001): crtana priča od jutra do večeri. Svaki dio dana: problem → ekran Vozima → rješenje.
 * Trajanje svakog dijela prati glas; bez glasa (--no-tts) trajanje se procjenjuje iz broja riječi.
 */
export const FPS = 30;
export interface DanWord { text: string; start: number; end: number }
export interface DanClip { src: string | null; text: string; duration: number; words: DanWord[] }
export interface DanSeg { id: string; from: number; to: number; clip: DanClip | null; clipStart: number }
export interface DanProps { [key: string]: unknown; id: string; fps: number; durationInFrames: number; segs: DanSeg[]; coverMs: number;
  /** natpis na zadnjem kadru */
  poziv: string[] }

/** Redoslijed objave epizoda. */
export const DAN_REDOSLIJED = ['d001', 'd002', 'd005', 'd003', 'd006', 'd004'];

interface Def { id: string; text?: string; min: number; pre: number; post: number }

const DIJELOVI_D001: Def[] = [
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
];

const KRAJ: Def = { id: 'kraj', text: 'Vozimo. Cijela autoškola na jednom mjestu.', min: 3.0, pre: 0.5, post: 0.2 };
/** Kraj za vlasnike i instruktore / za kandidate (njih je na TikToku najviše). */
const BESPLATNO = { poziv: ['Prvih 10 autoškola', 'kreće besplatno'], def: { id: 'poziv', text: 'Prvih deset autoškola kreće besplatno.', min: 3.4, pre: 0.1, post: 1.2 } as Def };
const PROSLIJEDI = { poziv: ['Pošalji ovo', 'svojoj autoškoli'], def: { id: 'poziv', text: 'Pošalji ovo svojoj autoškoli.', min: 3.2, pre: 0.1, post: 1.2 } as Def };

const seg = (id: string, text: string, min = 2.2, pre = 0.12, post = 0.25): Def => ({ id, text, min, pre, post });
const ui = (id: string, text: string, min: number): Def => ({ id, text, min, pre: 0.35, post: 0.6 });

interface Epizoda { dijelovi: Def[]; zavrsetak: typeof BESPLATNO; cover: number }
export const EPIZODE: Record<string, Epizoda> = {
  d001: { dijelovi: DIJELOVI_D001, zavrsetak: BESPLATNO, cover: 3.7 },
  /** dvije vožnje u isto vrijeme */
  d002: { zavrsetak: PROSLIJEDI, cover: 4.6, dijelovi: [
    seg('dvoje-1', 'Štef je u deset dogovorio vožnju s Lucijom. I s Filipom.', 4.2),
    seg('dvoje-2', 'A auto je samo jedan.', 2.6),
    ui('ui-dvoje', 'Vozimo ne da dvije vožnje u isto vrijeme. Samo odabereš drugi sat.', 5.6),
    seg('dvoje-ok', 'Lucija u deset, Filip u podne. I nema svađe.', 3.4),
  ] },
  /** bolestan instruktor, otkazan cijeli dan */
  d003: { zavrsetak: BESPLATNO, cover: 5.6, dijelovi: [
    seg('bolest-1', 'Štef se razbolio. A danas ima šest vožnji.', 3.4),
    seg('bolest-2', 'Znači, šest poziva. S ovim glasom.', 3.4),
    ui('ui-bolest', 'U Vozimu se cijeli dan otkaže odjednom, i kandidati to vide.', 5.2),
    seg('bolest-ok', 'A Štef? Natrag pod deku.', 3.0),
  ] },
  /** isteklo liječničko */
  d004: { zavrsetak: BESPLATNO, cover: 2.6, dijelovi: [
    seg('lij-1', 'Filip je spreman za vožnju. Njegovo liječničko nije.', 3.6),
    seg('lij-2', 'Isteklo je jučer, a nitko nije primijetio.', 3.0),
    ui('ui-lij', 'Vozimo na vrijeme upozori da liječničko uskoro istječe.', 4.4),
    seg('lij-ok', 'Novi papir, i Filip mirno vozi dalje.', 3.0),
  ] },
  /** pas pojeo uplatnicu */
  d005: { zavrsetak: PROSLIJEDI, cover: 4.4, dijelovi: [
    seg('pas-1', 'Lucija je dobila uplatnicu za ispit. A onda ju je dobio njezin pas.', 4.8),
    seg('pas-2', 'I kako to sad objasniti autoškoli?', 2.8),
    ui('ui-pas', 'U Vozimu je uplatnica na mobitelu, a potvrdu plaćanja samo pošalješ.', 5.4),
    seg('pas-ok', 'Pas može jesti granule.', 2.6),
  ] },
  /** „koliko još sati?“ */
  d006: { zavrsetak: PROSLIJEDI, cover: 3.4, dijelovi: [
    seg('kol-1', 'Lucija svaki dan pita isto. Koliko još sati?', 3.8),
    seg('kol-2', 'Štef to čuje i u snu.', 2.8),
    ui('ui-kol', 'U Vozimu sama vidi koliko je odvozila i što je sljedeće.', 5.0),
    seg('kol-ok', 'I Štef napokon spava.', 2.8),
  ] },
};
const dijelovi = (id: string): Def[] => {
  const e = EPIZODE[id];
  if (!e) throw new Error(`Nepoznata epizoda ${id} (${Object.keys(EPIZODE).join(', ')})`);
  return [...e.dijelovi, KRAJ, e.zavrsetak.def];
};

export const danTexts = (id: string): Record<string, string> => Object.fromEntries(dijelovi(id).filter((d) => d.text).map((d) => [d.id, d.text!]));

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
  const segs = dijelovi(id).map((d) => {
    const clip = d.text ? clips[d.id] ?? estimateDan(d.text) : null;
    const len = Math.max(d.min, clip ? d.pre + clip.duration + d.post : 0);
    const s: DanSeg = { id: d.id, from: t, to: t + len, clip, clipStart: t + d.pre };
    t += len;
    return s;
  });
  return { id, fps: FPS, durationInFrames: Math.round(t * FPS), segs, coverMs: EPIZODE[id]!.cover * 1000, poziv: EPIZODE[id]!.zavrsetak.poziv };
}
