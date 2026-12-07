/**
 * Pitanja "Što znači ovaj znak?". Naziv i značenje znaka uzimaju se DOSLOVNO iz teksta
 * Pravilnika NN 92/19 (docs/law/pravilnik-nn92-19.txt); ako se ne nađu, pitanje se ne stvara.
 */
import { readFileSync } from 'node:fs';
import { hashStr, rng, shuffle } from './build.js';

/** Znakovi za koje imamo sliku: public-domain SVG s Commonsa ili vlastiti crtež (B02, C06). */
export const SIGN_SET = ['B01', 'B02', 'C06', 'A15', 'A16', 'A21', 'B04', 'B05', 'B33', 'B36', 'B37', 'B40', 'C01', 'C02', 'C08', 'C64', 'C66'];

const ARTICLE: Record<string, string> = { A: 'čl. 18., tablica 2', B: 'čl. 23., tablica 3', C: 'čl. 27., tablica 4' };

export interface SignQuestion {
  id: string;
  format: 'znak';
  code: string;
  name: string;
  meaning: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  articles: string[];
  source: string;
}

export function loadPravilnik(path = 'docs/law/pravilnik-nn92-19.txt') {
  const t = readFileSync(path, 'utf8');
  const names = new Map<string, string>();
  for (const m of t.matchAll(/»([^«»]{3,90})«\s*\(([A-C]\d\d(?:-\d+)?)\)/g)) if (!names.has(m[2]!)) names.set(m[2]!, m[1]!);
  const lines = t.split('\n');
  const meanings = new Map<string, string>();
  for (let i = 0; i < lines.length - 1; i++) {
    const c = lines[i]!.trim();
    if (/^[A-C]\d\d(-\d+)?$/.test(c) && lines[i + 1]!.startsWith('A') && !meanings.has(c)) meanings.set(c, lines[i + 1]!.slice(1).trim());
  }
  return { names, meanings };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Prva rečenica značenja (ili do ~200 znakova na granici rečenice). */
function firstSentences(m: string): string {
  const parts = m.split(/(?<=\.)\s+(?=[A-ZČĆŠŽĐ])/);
  let out = parts[0]!;
  for (const p of parts.slice(1)) {
    if ((out + ' ' + p).length > 200) break;
    out += ' ' + p;
  }
  return out;
}

export function buildSignQuestions(): SignQuestion[] {
  const { names, meanings } = loadPravilnik();
  const out: SignQuestion[] = [];
  SIGN_SET.forEach((code, i) => {
    const name = names.get(code);
    const meaning = meanings.get(code);
    if (!name || !meaning) throw new Error(`Znak ${code}: naziv ili značenje nije pronađeno u Pravilniku.`);
    const r = rng(hashStr(`znak-${code}`));
    const series = code[0]!;
    const pool = [...names.entries()]
      .filter(([c, n]) => c[0] === series && c !== code && n !== name && n.length <= 60)
      .map(([, n]) => n);
    const wrong = shuffle([...new Set(pool)], r).slice(0, 2);
    const options = shuffle([name, ...wrong], r).map(cap);
    out.push({
      id: `z${String(i + 1).padStart(2, '0')}`,
      format: 'znak',
      code,
      name: cap(name),
      meaning,
      question: 'Što znači ovaj znak?',
      options,
      correctIndex: options.indexOf(cap(name)),
      explanation: firstSentences(meaning),
      articles: [`Pravilnik NN 92/19, ${ARTICLE[series]}, znak ${code}`],
      source: `Pravilnik o prometnim znakovima, signalizaciji i opremi na cestama (NN 92/19), ${ARTICLE[series]}, znak ${code} »${name}«`,
    });
  });
  return out;
}
