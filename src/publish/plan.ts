/**
 * Čista logika objavljivanja (bez mreže): red čekanja, odabir sljedećeg videa, termini, opis.
 * Pravila: samo odobreni (data/approved.json), bez ponavljanja (used.json), ista tema nikad dvaput
 * zaredom, svaki N-ti video je pitanje o znaku.
 */
import { hashStr, rng, shuffle } from '../scenarios/build.js';

export interface Config {
  kanal: string;
  vremenska_zona: string;
  termini: string[];
  /** „Prati“ videi: prvi termin žuti Audi, drugi bijeli BMW */
  termini_prati?: string[];
  /** termini za „Tko je kriv?“ */
  termini_kriv?: string[];
  odstupanje_minuta: number;
  svaki_n_ti_znak: number;
  /** redoslijed težina scenarija koji se vrti u krug (npr. 1,2,3,4 · 5,1,2,3 · 4,3,2,1); prazno = od lakših prema težima */
  redoslijed_tezina?: number[];
  upozori_kad_ostane: number;
  oznaci_kao_ai: boolean;
  opisi_raskrizje: string[];
  opisi_znak: string[];
  hashtagovi_uvijek: string[];
  hashtagovi_raskrizje: string[];
  hashtagovi_znak: string[];
  hashtagova_min: number;
  hashtagova_max: number;
}

export type Format = 'raskrizje' | 'znak' | 'prati' | 'kriv';

export interface Item {
  id: string;
  format: Format;
  topic: string;
  /** težina scenarija 1–5 (samo raskrižja) */
  difficulty?: number;
}

export interface UsedEntry {
  id: string;
  format: Format;
  topic: string;
  /** korak u redoslijedu težina (redoslijed_tezina) za koji je video odabran */
  tezina?: number;
  /** planirani termin "YYYY-MM-DD HH:MM" (prije nasumičnog odstupanja) */
  termin: string;
  /** stvarno vrijeme objave (ISO, UTC) */
  zakazano: string;
  opis: string;
  video: string;
  bufferPost: string;
  /** ista objava na Instagramu (Reel), ako je kanal povezan */
  igPost?: string;
  /** ista objava na Facebook stranici (Reel), ako je spojena */
  fbPost?: string;
  status: 'zakazano' | 'objavljeno' | 'greska' | 'otkazano';
}

export interface Used {
  objavljeno: UsedEntry[];
  preskoceno: { id: string; razlog: string; kada: string }[];
  upozorenja: string[];
}

/** Red čekanja: odobreni scenariji (redom od lakših prema težima) i odobrena pitanja o znakovima. */
export function queue(
  scenarios: { id: string; topic: string; difficulty?: number }[],
  signs: { id: string; code: string }[],
  approved: string[],
): { raskrizja: Item[]; znakovi: Item[] } {
  const ok = new Set(approved);
  return {
    raskrizja: scenarios
      .filter((s) => ok.has(s.id))
      .map((s) => ({ id: s.id, format: 'raskrizje', topic: s.topic, difficulty: s.difficulty })),
    znakovi: signs.filter((s) => ok.has(s.id)).map((s) => ({ id: s.id, format: 'znak', topic: 'znak' })),
  };
}

const usedIds = (used: Used) => new Set([...used.objavljeno.map((e) => e.id), ...used.preskoceno.map((e) => e.id)]);

export function remaining(q: { raskrizja: Item[]; znakovi: Item[] }, used: Used): number {
  const u = usedIds(used);
  return [...q.raskrizja, ...q.znakovi].filter((i) => !u.has(i.id)).length;
}

/**
 * Koja je težina na redu: korak u `order` = broj dosadašnjih objava odabranih po redoslijedu težina.
 * Vraća null ako redoslijed nije zadan.
 */
export function nextDifficulty(used: Used, order: number[] = []): number | null {
  if (!order.length) return null;
  const k = used.objavljeno.filter((e) => e.tezina != null).length;
  return order[k % order.length]!;
}

/**
 * Sljedeći video. Svaki `n`-ti (po redu objave) je znak, ako ima neobjavljenih odobrenih znakova (n = 0 → bez znakova
 * po rasporedu). Ako je zadan `order` (redoslijed težina), bira se raskrižje tražene težine; kad te težine ponestane,
 * najbliža (pri jednakoj udaljenosti lakša). Ista tema nikad dvaput zaredom; `exclude` = ID-jevi koji su u ovom runu
 * već propali.
 */
export function pickNext(
  q: { raskrizja: Item[]; znakovi: Item[] },
  used: Used,
  n: number,
  exclude: string[] = [],
  order: number[] = [],
): Item | null {
  const u = usedIds(used);
  for (const x of exclude) u.add(x);
  const last = used.objavljeno.at(-1)?.topic;
  const signTurn = n > 0 && (used.objavljeno.length + 1) % n === 0;
  const free = (list: Item[]) => list.filter((i) => !u.has(i.id) && i.topic !== last);
  const signs = free(q.znakovi);
  let inter = free(q.raskrizja);
  if (signTurn && signs.length) return signs[0]!;
  const want = nextDifficulty(used, order);
  if (want != null && inter.length) {
    const dist = (i: Item) => Math.abs((i.difficulty ?? want) - want) * 2 + ((i.difficulty ?? want) > want ? 1 : 0);
    const best = Math.min(...inter.map(dist));
    inter = inter.filter((i) => dist(i) === best);
  }
  return inter[0] ?? (n > 0 ? signs[0] : undefined) ?? null;
}

// ---------------------------------------------------------------- vrijeme (vremenska zona)

/** Pomak vremenske zone u ms za trenutak `d` (npr. +1 h zimi za Europe/Zagreb). */
function tzOffset(d: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(d);
  const g = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second')) - Math.floor(d.getTime() / 1000) * 1000;
}

/** Lokalni datum+vrijeme u zoni `tz` → Date (UTC). */
export function zoned(day: string, hm: string, tz: string): Date {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const [h, mi] = hm.split(':').map(Number) as [number, number];
  const guess = Date.UTC(y, m - 1, d, h, mi);
  let t = guess - tzOffset(new Date(guess), tz);
  t = guess - tzOffset(new Date(t), tz);
  return new Date(t);
}

/** Današnji datum (YYYY-MM-DD) u zoni `tz`. */
export function localDay(now: Date, tz: string, plusDays = 0): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date(now.getTime() + plusDays * 86_400_000));
}

export function localHm(d: Date, tz: string): string {
  return new Intl.DateTimeFormat('hr-HR', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
}

/** Termini dana: zadana vremena ± nasumično odstupanje (isti dan → uvijek ista vremena). */
export function daySlots(day: string, cfg: Config): { termin: string; due: Date }[] {
  const r = rng(hashStr(`termini-${day}`));
  return cfg.termini.map((hm) => {
    const off = Math.round((r() * 2 - 1) * cfg.odstupanje_minuta);
    const base = zoned(day, hm, cfg.vremenska_zona);
    return { termin: `${day} ${hm}`, due: new Date(base.getTime() + off * 60_000) };
  });
}

/** Termini dana koji još nemaju objavu u used.json. */
export function openSlots(day: string, cfg: Config, used: Used) {
  const taken = new Set(used.objavljeno.map((e) => e.termin));
  return daySlots(day, cfg).filter((s) => !taken.has(s.termin));
}

/**
 * Stvarno vrijeme objave: termin, a ako je prošao – za 15 min. Termin koji je prošao prije više od
 * 60 min se preskače (null), da se objave ne nagomilaju.
 */
export function dueFor(slotDue: Date, now: Date): Date | null {
  const late = now.getTime() - slotDue.getTime();
  if (late > 60 * 60_000) return null;
  const t = new Date(Math.max(slotDue.getTime(), now.getTime() + 15 * 60_000));
  t.setUTCSeconds(0, 0);
  return t;
}

// ---------------------------------------------------------------- opis objave

/** Kratki opis + 3–5 hashtagova (#vozačka uvijek), varira od objave do objave. Bez linka (vozimo.eu je samo u biu). */
export function caption(item: Item, cfg: Config, seed: string): string {
  const r = rng(hashStr(`opis-${seed}-${item.id}`));
  const texts = item.format === 'znak' ? cfg.opisi_znak : cfg.opisi_raskrizje;
  const pool = item.format === 'znak' ? cfg.hashtagovi_znak : cfg.hashtagovi_raskrizje;
  const text = texts[Math.floor(r() * texts.length)]!;
  const extra = Math.max(0, cfg.hashtagova_min - cfg.hashtagovi_uvijek.length);
  const maxExtra = Math.max(extra, cfg.hashtagova_max - cfg.hashtagovi_uvijek.length);
  const k = extra + Math.floor(r() * (Math.min(maxExtra, pool.length) - extra + 1));
  const tags = [...cfg.hashtagovi_uvijek, ...shuffle([...pool], r).slice(0, k)];
  return `${text}\n\n${tags.join(' ')}`;
}
