import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildKriv, estimateLine, KRIV_BMW_ZMIGAVAC_IZNIMKE, KRIV_FORA, KRIV_IZOSTAVLJENO, KRIV_REDOSLIJED, NOVE_FORE_IDS, SCENARIJI } from '../src/kriv/build.js';

const usedAll = JSON.parse(readFileSync('used.json', 'utf8')) as { objavljeno: { id: string; format: string; status: string; zakazano: string; termin: string }[] };
// red je složen 17. 12.; objave iz samog reda (od 18. 12.) ne smiju srušiti provjeru
const used = { objavljeno: usedAll.objavljeno.filter((e) => e.termin < '2026-12-18') };
const q = KRIV_REDOSLIJED;
const sc = (id: string) => SCENARIJI[id]!;
/** već objavljeni / zakazani „Tko je kriv?“ (bez otkazanih), redom */
const published = used.objavljeno.filter((e) => e.format === 'kriv' && e.status !== 'otkazano').sort((a, b) => a.zakazano.localeCompare(b.zakazano)).map((e) => e.id);

describe('Tko je kriv – red objave', () => {
  it('50 neobjavljenih: 16 fora + 34 obična; ništa iz used.json; svi postoje', () => {
    expect(q).toHaveLength(50);
    expect(new Set(q).size).toBe(50);
    const inUsed = new Set(used.objavljeno.map((e) => e.id));
    for (const id of q) {
      expect(SCENARIJI[id], id).toBeDefined();
      expect(inUsed.has(id), id).toBe(false);
      expect(KRIV_IZOSTAVLJENO).not.toContain(id);
    }
    expect(q.filter((id) => KRIV_FORA.has(id))).toHaveLength(16);
    expect(q.filter((id) => sc(id).fora)).toHaveLength(16);
  });

  it('obični: 16 iz starog reda (bez k013 – pravila se razlikuju po državama, zamijenjen iz rezerve) + k003–k006 + zamijenjene uloge', () => {
    const oldQueue = ['k035', 'k011', 'k015', 'k027', 'k008', 'k098', 'k087', 'k013', 'k047', 'k016', 'k092', 'k049', 'k014', 'k073', 'k099', 'k095'];
    const normal = q.filter((id) => !sc(id).fora);
    expect(normal).toHaveLength(34);
    expect(oldQueue.filter((id) => normal.includes(id))).toHaveLength(15);
    for (const id of ['k003', 'k004', 'k005', 'k006']) expect(normal).toContain(id);
    expect(normal.filter((id) => !oldQueue.includes(id) && !['k003', 'k004', 'k005', 'k006'].includes(id)).every((id) => Number(id.slice(1)) >= 100)).toBe(true);
  });

  it('fora: 5 postojećih + 11 novih; svaka nova druga situacija i drugi tekst; barem 4 o žmigavcu; summary kaže da je stvarno kriv BMW', () => {
    const fore = q.filter((id) => sc(id).fora);
    expect(fore.filter((id) => !NOVE_FORE_IDS.includes(id))).toHaveLength(5);
    expect(NOVE_FORE_IDS).toHaveLength(11);
    for (const id of NOVE_FORE_IDS) expect(fore).toContain(id);
    expect(new Set(fore.map((id) => sc(id).scena)).size).toBe(16);
    const lines = fore.flatMap((id) => sc(id).lines.slice(1));
    const novi = NOVE_FORE_IDS.flatMap((id) => sc(id).lines.slice(1));
    for (const l of novi) expect(lines.filter((x) => x === l), l).toHaveLength(1);
    expect(NOVE_FORE_IDS.filter((id) => sc(id).lines.some((l) => /žmigav/i.test(l))).length).toBeGreaterThanOrEqual(4);
    for (const id of fore) {
      expect(sc(id).stvarnoKriv).toBe('bmw');
      expect(sc(id).summary).toMatch(/kriv (je )?(vozač )?BMW|kriv vozač BMW-a/);
      expect(sc(id).lines.join(' ')).toContain('BMW uvijek ima prednost');
    }
  });

  it('u prvih 25 točno 8 fora, u drugih 25 također 8, nikad dvije zaredom', () => {
    const f = q.map((id) => sc(id).fora);
    expect(f.slice(0, 25).filter(Boolean)).toHaveLength(8);
    expect(f.slice(25).filter(Boolean)).toHaveLength(8);
    for (let i = 1; i < f.length; i++) expect(f[i] && f[i - 1]).toBe(false);
  });

  it('ista situacija (i sa zamijenjenim ulogama) najmanje 12 videa od druge, računajući već objavljene', () => {
    const all = [...published, ...q];
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length && j - i < 12; j++) expect(sc(all[i]!).scena === sc(all[j]!).scena, `${all[i]} – ${all[j]}`).toBe(false);
  });

  it('tko je stvarno kriv se izmjenjuje: nikad više od 3 ista zaredom (i preko granice s objavljenima)', () => {
    const g = [...published, ...q].map((id) => sc(id).stvarnoKriv);
    for (let i = 3; i < g.length; i++) expect(g[i] === g[i - 1] && g[i] === g[i - 2] && g[i] === g[i - 3]).toBe(false);
  });

  it('BMW ne daje žmigavac (osim namjerno krivog); iznimke iz teksta nisu u redu', () => {
    for (const id of q) {
      const s = sc(id);
      const built = s.build(4);
      const bmw = [built.a, built.b].find((a) => a.model === 'bmw')!;
      const sig = bmw.blinks.filter((b) => b.side !== 'both');
      if (s.bmwZmigavac === 'krivi') expect(sig.length, id).toBeGreaterThan(0);
      else expect(sig, id).toEqual([]);
      expect(KRIV_BMW_ZMIGAVAC_IZNIMKE).not.toContain(id);
    }
    expect(KRIV_BMW_ZMIGAVAC_IZNIMKE.sort()).toEqual(['k102', 'k104', 'k107', 'k109']);
  });

  it('svih 50 se složi bez renderiranja (≤ 45 s)', { timeout: 300_000 }, () => {
    for (const id of q) {
      const s = sc(id);
      const audio = s.lines.map((l) => estimateLine(l));
      const p = buildKriv(s, audio.map((a) => a.duration), audio);
      expect(p.durationInFrames / p.fps, id).toBeLessThanOrEqual(45);
      expect(p.badges.at(-1)!.text).toBe(`KRIV JE ${s.fora ? 'AUDI' : s.stvarnoKriv.toUpperCase()}`);
    }
  });
});
