import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DAN_REDOSLIJED } from '../src/dan/build.js';
import { caption, captionFormat, daySlots, daysLeft, dueFor, episodeNumber, formatSlots, localHm, nextFor, openFormatSlots, openSlots, pickNext, queue, remaining, zoned, type Config, type Stock, type Used } from '../src/publish/plan.js';

const cfg: Config = JSON.parse(readFileSync('config.json', 'utf8'));
// kvizovi se više ne objavljuju (config.termini = []), ali kod ostaje – testira se s nekadašnjim terminima
const quizCfg: Config = { ...cfg, termini: ['08:30', '12:30', '17:00', '20:30'] };
const scenarios = JSON.parse(readFileSync('data/scenarios.json', 'utf8'));
const signs = JSON.parse(readFileSync('data/signs.json', 'utf8'));
const allIds = [...scenarios.map((s: { id: string }) => s.id), ...signs.map((s: { id: string }) => s.id)];
const empty = (): Used => ({ objavljeno: [], preskoceno: [], upozorenja: [] });

function simulate(approved: string[], n = 4, order: number[] = []) {
  const q = queue(scenarios, signs, approved);
  const used = empty();
  for (;;) {
    const it = pickNext(q, used, n, [], order);
    if (!it) break;
    const tezina = order.length && it.format === 'raskrizje' ? { tezina: it.difficulty } : {};
    used.objavljeno.push({ ...it, ...tezina, termin: '', zakazano: '', opis: '', video: '', bufferPost: '', status: 'zakazano' });
  }
  return { q, used };
}

describe('odabir videa', () => {
  it('svi odobreni se objave točno jednom, nikad ista tema dvaput zaredom', () => {
    const { q, used } = simulate(allIds);
    const ids = used.objavljeno.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (let i = 1; i < used.objavljeno.length; i++) expect(used.objavljeno[i]!.topic).not.toBe(used.objavljeno[i - 1]!.topic);
    expect(remaining(q, used)).toBeLessThanOrEqual(3); // na samom kraju može ostati tema koja bi se ponovila
  });

  it('redoslijed težina 1234 · 5123 · 4321 se vrti u krug (dok ima svake težine)', () => {
    const order = [1, 2, 3, 4, 5, 1, 2, 3, 4, 3, 2, 1];
    const { used } = simulate(allIds, 0, order);
    expect(used.objavljeno.every((e) => e.format === 'raskrizje')).toBe(true);
    const got = used.objavljeno.slice(0, 24).map((e) => e.tezina);
    expect(got).toEqual([...order, ...order]);
    const ids = used.objavljeno.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (let i = 1; i < used.objavljeno.length; i++) expect(used.objavljeno[i]!.topic).not.toBe(used.objavljeno[i - 1]!.topic);
    expect(used.objavljeno.length).toBeGreaterThanOrEqual(scenarios.length - 3); // kad težine ponestane, uzme se najbliža
  });

  it('config.json: svaki dan samo teža pitanja (3–5), različite težine, a dan ne počinje najlakšim', () => {
    const order = cfg.redoslijed_tezina ?? [];
    const n = quizCfg.termini.length;
    expect(order.length % n).toBe(0);
    expect(order.every((d: number) => d >= 3 && d <= 5)).toBe(true);
    for (let i = 0; i < order.length; i += n) {
      const day = order.slice(i, i + n);
      expect(new Set(day).size).toBe(Math.min(n, 3));
      expect(day[0]).toBeGreaterThan(3);
    }
  });

  it('svaki 4. video je znak (dok ima znakova)', () => {
    const { used } = simulate(allIds);
    const first = used.objavljeno.slice(0, signs.length * 4);
    first.forEach((e, i) => expect(e.format).toBe((i + 1) % 4 === 0 ? 'znak' : 'raskrizje'));
  });

  it('neodobreni se nikad ne objavljuju', () => {
    const approved = allIds.filter((id) => id !== 's002' && id !== 'z01');
    const { used } = simulate(approved);
    const ids = used.objavljeno.map((e) => e.id);
    expect(ids).not.toContain('s002');
    expect(ids).not.toContain('z01');
  });

  it('bez odobrenih znakova idu samo raskrižja', () => {
    const { used } = simulate(scenarios.map((s: { id: string }) => s.id));
    expect(used.objavljeno.every((e) => e.format === 'raskrizje')).toBe(true);
  });
});

describe('termini', () => {
  it('termini iz configa, ±10 min oko zadanih vremena po zagrebačkom vremenu (i ljeti i zimi)', () => {
    for (const day of ['2026-12-08', '2027-07-15', '2027-03-28', '2027-10-31']) {
      const slots = daySlots(day, quizCfg);
      expect(slots).toHaveLength(quizCfg.termini.length);
      slots.forEach((s, i) => {
        const base = zoned(day, quizCfg.termini[i]!, quizCfg.vremenska_zona);
        expect(Math.abs(s.due.getTime() - base.getTime())).toBeLessThanOrEqual(10 * 60_000);
        expect(localHm(base, quizCfg.vremenska_zona)).toBe(quizCfg.termini[i]);
      });
    }
    expect(zoned('2026-12-08', '17:00', 'Europe/Zagreb').toISOString()).toBe('2026-12-08T16:00:00.000Z');
    expect(zoned('2027-07-15', '17:00', 'Europe/Zagreb').toISOString()).toBe('2027-07-15T15:00:00.000Z');
  });

  it('isti dan daje ista vremena, zauzeti termini se ne ponavljaju', () => {
    expect(daySlots('2026-12-08', quizCfg).map((s) => +s.due)).toEqual(daySlots('2026-12-08', quizCfg).map((s) => +s.due));
    const used = empty();
    used.objavljeno.push({ id: 's001', format: 'raskrizje', topic: 'x', termin: `2026-12-08 ${quizCfg.termini[0]}`, zakazano: '', opis: '', video: '', bufferPost: '', status: 'zakazano' });
    expect(openSlots('2026-12-08', quizCfg, used).map((s) => s.termin)).toEqual(quizCfg.termini.slice(1).map((t: string) => `2026-12-08 ${t}`));
  });

  it('prošli termin: do 60 min kasnije ide za 15 min, inače se preskače', () => {
    const slot = new Date('2026-12-08T16:00:00Z');
    expect(dueFor(slot, new Date('2026-12-08T10:00:00Z'))).toEqual(slot);
    expect(dueFor(slot, new Date('2026-12-08T16:30:00Z'))?.toISOString()).toBe('2026-12-08T16:45:00.000Z');
    expect(dueFor(slot, new Date('2026-12-08T17:30:00Z'))).toBeNull();
  });
});

describe('opis objave', () => {
  it('kratki tekst + 3–5 hashtagova s #vozačka, bez linka/vozimo.eu, varira', () => {
    const q = queue(scenarios, signs, allIds);
    const texts = new Set<string>();
    for (const it of [...q.raskrizja.slice(0, 40), ...q.znakovi]) {
      const c = caption(it, cfg, '2026-12-08');
      texts.add(c);
      const tags = c.split('\n').at(-1)!.split(' ');
      expect(tags[0]).toBe('#vozačka');
      expect(tags.length).toBeGreaterThanOrEqual(3);
      expect(tags.length).toBeLessThanOrEqual(5);
      expect(new Set(tags).size).toBe(tags.length);
      expect(c.toLowerCase()).not.toContain('vozimo');
      expect(c).not.toMatch(/https?:/);
    }
    expect(texts.size).toBeGreaterThan(20);
  });
});

describe('raspored po formatima (od 18. 12. 2026.)', () => {
  const stock: Stock = { kriv: ['k1', 'k2', 'k3'], audi: ['a1', 'a2'], bmw: ['b1', 'b2', 'b3'], dan: ['d1', 'd2'] };

  it('4 termina dnevno: 12:30 Tko je kriv, 15:30 Audi, 18:30 BMW, 21:30 Tko je kriv; bez kvizova', () => {
    expect(cfg.termini).toEqual([]);
    expect(cfg.raspored).toEqual([
      { vrijeme: '12:30', format: 'kriv' },
      { vrijeme: '15:30', format: 'audi' },
      { vrijeme: '18:30', format: 'bmw' },
      { vrijeme: '21:30', format: 'kriv' },
      { vrijeme: '17:00', format: 'dan', svakih_dana: 4, od: '2026-12-26' },
    ]);
    for (const day of ['2026-12-18', '2027-01-09', '2027-07-16']) {
      const s = formatSlots(day, cfg);
      expect(s.map((x) => x.format)).toEqual(['kriv', 'audi', 'bmw', 'kriv']);
      s.forEach((x, i) => {
        const base = zoned(day, cfg.raspored![i]!.vrijeme, cfg.vremenska_zona);
        expect(Math.abs(x.due.getTime() - base.getTime())).toBeLessThanOrEqual(cfg.odstupanje_minuta * 60_000);
      });
    }
  });

  it('prazan popis kviz termina: nema kviz termina, nema rušenja', () => {
    expect(daySlots('2026-12-18', cfg)).toEqual([]);
    expect(openSlots('2026-12-18', cfg, empty())).toEqual([]);
  });

  it('već zakazane objave se ne diraju: dani prije raspored_od nemaju novih termina, zauzeti termin ostaje zauzet', () => {
    expect(formatSlots('2026-12-17', cfg)).toEqual([]);
    const used = empty();
    used.objavljeno.push({ id: 'k1', format: 'kriv', topic: 'kriv', termin: '2026-12-18 12:30', zakazano: '', opis: '', video: '', bufferPost: '', status: 'zakazano' });
    expect(openFormatSlots('2026-12-18', cfg, used).map((s) => s.termin.slice(11))).toEqual(['15:30', '18:30', '21:30']);
  });

  it('sljedeći video po formatu; ništa iz used.json; prazan „kriv“ termin popuni Audi ili BMW', () => {
    const used = empty();
    expect(nextFor('kriv', used, stock)).toEqual({ id: 'k1', format: 'kriv', filled: false });
    used.objavljeno.push(...['k1', 'k2', 'k3'].map((id) => ({ id, format: 'kriv' as const, topic: 'kriv', termin: '', zakazano: '', opis: '', video: '', bufferPost: '', status: 'otkazano' as const })));
    expect(nextFor('kriv', used, stock)).toEqual({ id: 'b1', format: 'bmw', filled: true }); // BMW-a ima više
    expect(nextFor('audi', used, stock)?.id).toBe('a1');
  });

  it('zaliha u danima po formatu (kriv 2 dnevno, Audi i BMW po 1)', () => {
    const d = daysLeft(empty(), stock, cfg);
    expect(d).toEqual({ kriv: 1.5, audi: 2, bmw: 3, dan: 8 });
  });

  it('„Dan u autoškoli“ ide svaki 4. dan u 17:00, a vremena ostalih termina se ne mijenjaju', () => {
    const dani = Array.from({ length: 20 }, (_, i) => new Date(Date.UTC(2026, 11, 20 + i)).toISOString().slice(0, 10));
    const s = dani.filter((d) => formatSlots(d, cfg).some((x) => x.format === 'dan'));
    expect(s).toEqual(['2026-12-26', '2026-12-30', '2027-01-03', '2027-01-07']);
    const bez: Config = { ...cfg, raspored: cfg.raspored!.filter((x) => x.format !== 'dan') };
    for (const d of dani) expect(formatSlots(d, cfg).filter((x) => x.format !== 'dan')).toEqual(formatSlots(d, bez));
  });

  it('svaka crtana epizoda ima svoj opis', () => {
    for (const id of DAN_REDOSLIJED) expect(captionFormat({ id, format: 'dan', topic: 'dan' }, empty(), cfg)).toMatch(/#vozačka/);
    expect(new Set(DAN_REDOSLIJED.map((id) => cfg.opisi_dan![id])).size).toBe(DAN_REDOSLIJED.length);
  });
});

describe('opisi i epizode (Prati / Tko je kriv)', () => {
  const real = JSON.parse(readFileSync('config.json', 'utf8')) as Config;
  const lists = { audi: real.opisi_audi!, bmw: real.opisi_bmw!, kriv: real.opisi_kriv!, fora: real.opisi_kriv_fora! };

  it('četiri popisa po 20+ opisa, obavezni tekstovi, bez ispita i bez otkrivanja broja grešaka', () => {
    for (const l of Object.values(lists)) {
      expect(l.length).toBeGreaterThanOrEqual(20);
      expect(new Set(l).size).toBe(l.length);
      for (const t of l) {
        expect(t).not.toMatch(/ispit|polag/i);
        expect(t).not.toMatch(/\b\d+ greš/i);
      }
    }
    expect(lists.audi).toContain('Izgleda uzorno. Ili ne? 👀');
    expect(lists.bmw).toContain('Žmigavac? Koji žmigavac? 😅 Koliko grešaka?');
    expect(lists.fora).toContain('BMW uvijek ima prednost. Slažeš se? 😅');
    for (const t of [...(real.hashtagovi_prati ?? []), ...(real.hashtagovi_kriv ?? []), ...real.hashtagovi_uvijek]) expect(t).not.toMatch(/ispit|polag/i);
  });

  it('isti opis se ne ponavlja u zadnjih 15 objava istog formata', () => {
    const used = { objavljeno: [] } as unknown as Used;
    const seen: string[] = [];
    for (let n = 0; n < 60; n++) {
      const id = `b${String(100 + n).padStart(3, '0')}`;
      const opis = captionFormat({ id, format: 'prati', topic: 'prati-bmw' }, used, real);
      const text = opis.split('\n\n')[0]!;
      expect(lists.bmw).toContain(text);
      expect(seen.slice(-15)).not.toContain(text);
      seen.push(text);
      used.objavljeno.push({ id, format: 'prati', topic: 'prati-bmw', termin: `t${n}`, zakazano: '', opis, video: '', bufferPost: '', status: 'objavljeno' } as Used['objavljeno'][number]);
    }
    const k = captionFormat({ id: 'k301', format: 'kriv', topic: 'kriv-fora' }, used, real).split('\n\n')[0]!;
    expect(lists.fora).toContain(k);
  });

  it('broj epizode po liku, bez otkazanih', () => {
    const e = (id: string, status: string) => ({ id, format: 'prati', topic: `prati-${id[0]}`, status }) as Used['objavljeno'][number];
    const used = { objavljeno: [e('a001', 'otkazano'), e('b001', 'otkazano'), e('a001', 'objavljeno'), e('b001', 'objavljeno'), e('a002', 'objavljeno'), e('a005', 'otkazano')] } as unknown as Used;
    expect(episodeNumber('a001', used)).toBe(1);
    expect(episodeNumber('a002', used)).toBe(2);
    expect(episodeNumber('a003', used)).toBe(3);
    expect(episodeNumber('b004', used)).toBe(2);
  });
});
