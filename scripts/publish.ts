/**
 * Objavljivanje na TikTok (vozimo.eu) preko Buffera. Pokreće se na GitHub Actionsu (.github/workflows/objavi.yml).
 *
 *   npx tsx scripts/publish.ts dan [--datum danas|sutra|YYYY-MM-DD] [--provjeri]
 *       napravi i zakaži sve preostale današnje objave (idempotentno; --provjeri samo kaže treba li)
 *   npx tsx scripts/publish.ts status      provjeri jesu li zakazane objave stvarno objavljene
 *   npx tsx scripts/publish.ts provjeri    provjeri secrets, Buffer kanal, Cloudinary i red čekanja
 *   npx tsx scripts/publish.ts plan        ispiši sljedećih 12 videa i termine (bez mreže)
 *   npx tsx scripts/publish.ts objavi --ids "a001 b001" [--razmak 30] [--otkazi-danas]
 *       odmah objavi zadane videe (npr. Prati bijeli BMW) u razmaku; --otkazi-danas briše današnje još neobjavljene
 *   npx tsx scripts/publish.ts greska --run-url URL --sto "opis"   obavijest o grešci
 *
 * Ništa se ne objavljuje napola: video mora biti renderiran, provjeren (trajanje, veličina) i uploadan
 * prije nego što se zakaže u Bufferu; scenarij koji ne uspije se preskače i javlja.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { DAN_REDOSLIJED } from '../src/dan/build.js';
import { KRIV_FORA, KRIV_REDOSLIJED } from '../src/kriv/build.js';
import * as buffer from '../src/publish/buffer.js';
import { hashStr, rng, shuffle } from '../src/scenarios/build.js';
import { DRAWN_SIGNS } from '../src/video/signs.js';
import { uploadVideo, ping } from '../src/publish/cloudinary.js';
import {
  caption,
  captionFormat,
  daysLeft,
  dueFor,
  nextFor,
  openFormatSlots,
  remainingOf,
  type SlotFormat,
  type Stock,
  localDay,
  localHm,
  openSlots,
  pickNext,
  queue,
  remaining,
  type Config,
  type Item,
  type Used,
} from '../src/publish/plan.js';

const CFG: Config = JSON.parse(readFileSync('config.json', 'utf8'));
const USED_FILE = 'used.json';
const ERROR_FILE = 'out/greska.txt';
const TRACKER_TITLE = '📋 Objave vozimo.eu';
const TZ = CFG.vremenska_zona;

const loadUsed = (): Used => JSON.parse(readFileSync(USED_FILE, 'utf8'));
const saveUsed = (u: Used) => writeFileSync(USED_FILE, JSON.stringify(u, null, 2) + '\n');

function loadQueue() {
  const scenarios = JSON.parse(readFileSync('data/scenarios.json', 'utf8')) as { id: string; topic: string; difficulty: number }[];
  // pitanje o znaku ide u red tek kad imamo sliku znaka (SVG ili crtež) – nikad video bez znaka
  const signs = (JSON.parse(readFileSync('data/signs.json', 'utf8')) as { id: string; code: string }[]).filter(
    (s) => DRAWN_SIGNS.includes(s.code) || existsSync(`public/signs/${s.code}.svg`),
  );
  const approved = (JSON.parse(readFileSync('data/approved.json', 'utf8')) as { approved: string[] }).approved;
  return queue(scenarios, signs, approved);
}

function arg(name: string, def = ''): string {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? (process.argv[i + 1] ?? def) : def;
}

function ghOutput(kv: Record<string, string>) {
  const f = process.env.GITHUB_OUTPUT;
  if (f) appendFileSync(f, Object.entries(kv).map(([k, v]) => `${k}=${v}\n`).join(''));
}

// ---------------------------------------------------------------- obavijesti (pinani GitHub Issue)
function gh(...args: string[]): string {
  const r = spawnSync('gh', args, { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`gh ${args.slice(0, 2).join(' ')}: ${r.stderr}`);
  return (r.stdout ?? '').trim();
}

function trackerIssue(): number {
  const list = JSON.parse(gh('issue', 'list', '--state', 'open', '--limit', '100', '--json', 'number,title')) as { number: number; title: string }[];
  const found = list.find((i) => i.title === TRACKER_TITLE);
  if (found) return found.number;
  const url = gh('issue', 'create', '--title', TRACKER_TITLE, '--body',
    'Ovdje stižu obavijesti o objavama na TikTok (vozimo.eu): ❌ greške, ⚠️ malo preostalih scenarija, 🔔 objavljeno.\nPostavke: `config.json`.');
  const num = Number(url.split('/').pop());
  spawnSync('gh', ['issue', 'pin', String(num)]);
  return num;
}

function notify(body: string) {
  const owner = process.env.GITHUB_REPOSITORY_OWNER;
  const text = `${owner ? `@${owner} ` : ''}${body}`;
  if (!process.env.GITHUB_ACTIONS) {
    console.log(`[obavijest] ${text}`);
    return;
  }
  mkdirSync('out', { recursive: true });
  writeFileSync('out/obavijest.md', text);
  gh('issue', 'comment', String(trackerIssue()), '--body-file', 'out/obavijest.md');
}

// ---------------------------------------------------------------- video
/** Naslovna slika: početak odbrojavanja – vidi se pitanje, scena, odgovori A/B/C i tajmer "5". */
function coverMs(item: Item): number {
  const p = JSON.parse(readFileSync(`out/${item.id}/props.json`, 'utf8')) as { timeline?: { countdownStart: number }; endStart?: number; coverMs?: number };
  if (p.coverMs !== undefined) return p.coverMs; // Dan u autoškoli
  // Prati bijeli BMW: naslovna = početak (logo, „PRATI BIJELI BMW“, „KOLIKO GREŠAKA NAPRAVI?“ i istaknuti auto)
  if (p.endStart !== undefined) return 2300;
  // Tko je kriv: naslovna = natpis „TKO JE KRIV??“ i auti prije sudara
  if ((p as { crashAt?: number }).crashAt !== undefined) return 1300;
  return (p.timeline!.countdownStart + 0.4) * 1000;
}

function renderAndVerify(item: Item): string {
  const file = `out/${item.id}.mp4`;
  execFileSync('npx', ['tsx', 'scripts/render.ts', item.id], { stdio: 'inherit' });
  if (!existsSync(file)) throw new Error('render nije napravio datoteku');
  const size = statSync(file).size;
  if (size < 300_000) throw new Error(`video je premali (${size} B)`);
  const out = execFileSync('npx', ['remotion', 'ffprobe', '-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', file], {
    encoding: 'utf8',
  });
  const j = JSON.parse(out) as { format: { duration: string }; streams: { codec_type: string; width?: number; height?: number }[] };
  const dur = Number(j.format.duration);
  const v = j.streams.find((s) => s.codec_type === 'video');
  const hasAudio = j.streams.some((s) => s.codec_type === 'audio');
  const maxDur = item.format === 'dan' ? 59 : item.format === 'kriv' ? 45 : 25.6;
  if (!(dur >= 12 && dur <= maxDur)) throw new Error(`trajanje ${dur.toFixed(1)} s nije u rasponu 12–${maxDur} s`);
  if (!v || v.width !== 1080 || v.height !== 1920) throw new Error(`krivi format videa ${v?.width}x${v?.height}`);
  if (!hasAudio) throw new Error('video nema zvuk');
  console.log(`✔ ${file}: ${dur.toFixed(1)} s, ${(size / 1e6).toFixed(1)} MB`);
  return file;
}

// ---------------------------------------------------------------- Instagram (svaki video ide i tamo kao Reel)
let igCache: buffer.Channel | null | undefined;
async function alsoInstagram(text: string, url: string, due: Date, coverAt: number, errors: string[]): Promise<string | undefined> {
  try {
    if (igCache === undefined) igCache = await buffer.instagramChannel(CFG.kanal);
    if (!igCache) return undefined;
    const post = await buffer.scheduleVideo(igCache, text, url, due, CFG.oznaci_kao_ai, coverAt);
    console.log(`::notice::Instagram zakazan za ${localHm(due, TZ)}`);
    return post.id;
  } catch (e) {
    errors.push(`Instagram: ${(e as Error).message}`);
    return undefined;
  }
}

let fbCache: buffer.Channel | null | undefined;
/** Isti video i na Facebook stranicu (Reel), ako je spojena u Bufferu. */
async function alsoFacebook(text: string, url: string, due: Date, coverAt: number, errors: string[]): Promise<string | undefined> {
  try {
    if (fbCache === undefined) fbCache = await buffer.facebookChannel(CFG.kanal);
    if (!fbCache) return undefined;
    const post = await buffer.scheduleVideo(fbCache, text, url, due, CFG.oznaci_kao_ai, coverAt);
    console.log(`::notice::Facebook zakazan za ${localHm(due, TZ)}`);
    return post.id;
  } catch (e) {
    errors.push(`Facebook: ${(e as Error).message}`);
    return undefined;
  }
}

// ---------------------------------------------------------------- naredbe
function targetDay(datum: string): string {
  const now = new Date();
  if (!datum || datum === 'danas') return localDay(now, TZ);
  if (datum === 'sutra') return localDay(now, TZ, 1);
  return datum;
}

async function cmdDan() {
  const day = targetDay(arg('datum', 'danas'));
  const used = loadUsed();
  // --odmah N --razmak M: N objava odmah, svaka M min nakon prethodne (prva ≈ 10 min nakon prvog rendera)
  const odmah = Number(arg('odmah', '0'));
  const razmak = Number(arg('razmak', '10'));
  const taken = new Set(used.objavljeno.map((e) => e.termin));
  // kvizovi (raskrižja, znakovi): samo ako config.json još ima kviz termine (prazan popis = ne objavljuju se)
  const slots: { termin: string; due: Date | null }[] = odmah
    ? Array.from({ length: odmah }, (_, k) => ({ termin: `${day} odmah-${k + 1}`, due: null })).filter((s) => !taken.has(s.termin))
    : openSlots(day, CFG, used);
  let firstDue: Date | null = null;
  // raspored po formatima (Tko je kriv, Audi, BMW); prošli termini se tiho preskaču
  // „Dan u autoškoli“ bez zalihe se tiho preskače (upozorenje je već stiglo)
  const imaDan = remainingOf('dan', used, loadStock()).length > 0;
  const fSlots = odmah ? [] : openFormatSlots(day, CFG, used).filter((s) => dueFor(s.due, new Date()) !== null && (s.format !== 'dan' || imaDan));
  console.log(
    `Dan ${day}: kviz ${slots.map((s) => (s.due ? localHm(s.due, TZ) : s.termin)).join(', ') || '–'}; raspored: ${fSlots.map((s) => `${localHm(s.due, TZ)} ${s.format}`).join(', ') || '–'}`,
  );
  if (process.argv.includes('--provjeri')) {
    ghOutput({ treba: slots.length || fSlots.length ? '1' : '0', datum: day });
    return;
  }
  if (!slots.length && !fSlots.length) return console.log('Sve objave za taj dan su već zakazane.');

  const channel = await buffer.vozimoChannel(CFG.kanal);
  const errors: string[] = [];
  let done = 0;
  const total = slots.length + fSlots.length;

  // ---------------- kvizovi (samo kad config ima kviz termine)
  if (slots.length) {
    const q = loadQueue();
    for (const slot of slots) {
      let due = slot.due ? dueFor(slot.due, new Date()) : new Date(0);
      if (!due) {
        errors.push(`Termin ${slot.termin} je prošao – preskočen.`);
        continue;
      }
      const failedHere: string[] = [];
      for (let attempt = 0; attempt < 3; attempt++) {
        const item = pickNext(q, used, CFG.svaki_n_ti_znak, failedHere, CFG.redoslijed_tezina);
        if (!item) {
          errors.push(remaining(q, used) ? 'Nema scenarija koji ne ponavlja temu prethodnog videa.' : 'Nema više neobjavljenih odobrenih scenarija!');
          break;
        }
        let file: string;
        try {
          file = renderAndVerify(item);
        } catch (e) {
          // scenarij koji se ne da ispravno renderirati se trajno preskače (ne pokušava se svaki dan)
          const msg = (e as Error).message.slice(0, 400);
          used.preskoceno.push({ id: item.id, razlog: msg, kada: new Date().toISOString() });
          saveUsed(used);
          failedHere.push(item.id);
          errors.push(`${item.id} preskočen: ${msg}`);
          continue;
        }
        const url = await uploadVideo(file, `${item.id}-${day}`);
        if (!slot.due) {
          const k = Number(slot.termin.split('-').pop()) - 1;
          if (!firstDue) {
            firstDue = new Date(Date.now() + 10 * 60_000);
            firstDue.setUTCSeconds(0, 0);
            firstDue = new Date(firstDue.getTime() - k * razmak * 60_000);
          }
          due = new Date(Math.max(firstDue.getTime() + k * razmak * 60_000, Date.now() + 5 * 60_000));
          due.setUTCSeconds(0, 0);
        }
        const text = caption(item, CFG, day);
        const post = await buffer.scheduleVideo(channel, text, url, due, CFG.oznaci_kao_ai, coverMs(item));
        const igPost = await alsoInstagram(text, url, due, coverMs(item), errors);
        const fbPost = await alsoFacebook(text, url, due, coverMs(item), errors);
        used.objavljeno.push({
          id: item.id, format: item.format, topic: item.topic, termin: slot.termin, zakazano: due.toISOString(), igPost, fbPost,
          ...(CFG.redoslijed_tezina?.length && item.format === 'raskrizje' ? { tezina: item.difficulty } : {}),
          opis: text, video: url, bufferPost: post.id, status: 'zakazano',
        });
        saveUsed(used);
        console.log(`::notice::${item.id} (${item.topic}) zakazan za ${day} ${localHm(due, TZ)}`);
        done++;
        break;
      }
    }
    // upozorenje kad ponestaje kviz scenarija (jednom po pragu) – samo dok se kvizovi objavljuju
    const rem = remaining(q, used);
    for (const thr of [CFG.upozori_kad_ostane, 10, 4, 0]) {
      const key = `ostalo-${thr}`;
      if (rem <= thr && !used.upozorenja.includes(key)) {
        used.upozorenja.push(key);
        saveUsed(used);
        notify(`⚠️ Ostalo je još **${rem}** neobjavljenih odobrenih kviz videa (≈ ${(rem / CFG.termini.length).toFixed(1)} dana). Treba dodati i odobriti nove scenarije.`);
        break;
      }
    }
  }

  // ---------------- raspored: Tko je kriv / Audi / BMW
  const stock = loadStock();
  for (const slot of fSlots) {
    const due = dueFor(slot.due, new Date());
    if (!due) continue;
    const failedHere: string[] = [];
    let ok = false;
    for (let attempt = 0; attempt < 3 && !ok; attempt++) {
      const next = nextFor(slot.format, used, stock, failedHere);
      if (!next) {
        errors.push(`Nema više videa za termin ${slot.termin} (${slot.format}).`);
        break;
      }
      const item = itemFor(next.id, next.format);
      let file: string;
      try {
        file = renderAndVerify(item);
      } catch (e) {
        const msg = (e as Error).message.slice(0, 400);
        used.preskoceno.push({ id: item.id, razlog: msg, kada: new Date().toISOString() });
        saveUsed(used);
        failedHere.push(item.id);
        errors.push(`${item.id} preskočen: ${msg}`);
        continue;
      }
      const url = await uploadVideo(file, `${item.id}-${day}`);
      const text = captionFor(item, used);
      const post = await buffer.scheduleVideo(channel, text, url, due, CFG.oznaci_kao_ai, coverMs(item));
      const igPost = await alsoInstagram(text, url, due, coverMs(item), errors);
      const fbPost = await alsoFacebook(text, url, due, coverMs(item), errors);
      used.objavljeno.push({ id: item.id, format: item.format, topic: item.topic, termin: slot.termin, zakazano: due.toISOString(), igPost, fbPost, opis: text, video: url, bufferPost: post.id, status: 'zakazano' });
      saveUsed(used);
      console.log(`::notice::${item.id} (${item.topic}${next.filled ? ', popuna praznog „Tko je kriv?“ termina' : ''}) zakazan za ${day} ${localHm(due, TZ)}`);
      if (next.filled) errors.push(`„Tko je kriv?“ je potrošen – termin ${slot.termin} popunjen s ${item.id}.`);
      done++;
      ok = true;
    }
  }
  zalihaUpozorenje(used, stock);

  console.log(`Zakazano ${done}/${total} za ${day}.`);
  if (errors.length) {
    const msg = errors.join('\n');
    if (done < total) throw new Error(`Zakazano samo ${done}/${total} objava za ${day}.\n${msg}`);
    notify(`⚠️ Objave za ${day} su zakazane, ali:\n\n${msg}`);
  }
}

/** Zaliha po formatu (data/prati.json, KRIV_REDOSLIJED). */
function loadStock(): Stock {
  const pr = existsSync('data/prati.json') ? (JSON.parse(readFileSync('data/prati.json', 'utf8')) as { id: string; car: 'audi' | 'bmw' }[]) : [];
  return { dan: [...DAN_REDOSLIJED], kriv: [...KRIV_REDOSLIJED], audi: pr.filter((x) => x.car === 'audi').map((x) => x.id), bmw: pr.filter((x) => x.car === 'bmw').map((x) => x.id) };
}

function itemFor(id: string, f: SlotFormat): Item {
  if (f === 'dan') return { id, format: 'dan', topic: 'dan' };
  if (f === 'kriv') return { id, format: 'kriv', topic: KRIV_FORA.has(id) ? 'kriv-fora' : 'kriv' };
  return { id, format: 'prati', topic: `prati-${f}` };
}

/** ⚠️ kad bilo kojem formatu ostane sadržaja za manje od 5 dana (jednom po formatu i pragu). */
function zalihaUpozorenje(used: Used, stock: Stock) {
  const left = daysLeft(used, stock, CFG);
  const names: Record<SlotFormat, string> = { kriv: '„Tko je kriv?“', audi: '„Prati žuti Audi“', bmw: '„Prati bijeli BMW“', dan: '„Dan u autoškoli“' };
  const lines: string[] = [];
  for (const f of ['kriv', 'audi', 'bmw', 'dan'] as const) {
    // crtane epizode se rade ručno, pa javi ranije (kad ostanu dvije)
    if (!(left[f] < (f === 'dan' ? 9 : CFG.upozori_dana_zalihe!))) continue;
    const key = `zaliha-${f}-${CFG.upozori_dana_zalihe}`;
    if (used.upozorenja.includes(key)) continue;
    used.upozorenja.push(key);
    const n = remainingOf(f, used, stock).length;
    lines.push(
      `⚠️ ${names[f]}: ostalo je još **${n}** videa (≈ ${left[f].toFixed(1)} dana).` +
        (f === 'dan' ? ' Treba napraviti nove epizode (src/dan/build.ts).' : f === 'kriv' ? ' Kad ih nestane, te termine popunjavaju Audi i BMW – treba dodati nove scenarije (src/kriv/build.ts).' : ' Treba generirati nove (npx tsx scripts/prati.ts).'),
    );
  }
  if (!lines.length) return;
  saveUsed(used);
  notify(lines.join('\n'));
}

async function cmdStatus() {
  const used = loadUsed();
  const now = Date.now();
  const lines: string[] = [];
  for (const e of used.objavljeno) {
    if (e.status !== 'zakazano' || new Date(e.zakazano).getTime() > now - 20 * 60_000) continue;
    const p = await buffer.getPost(e.bufferPost);
    if (p.error || p.status === 'error') {
      e.status = 'greska';
      lines.push(`❌ ${e.id} (${e.termin}): Buffer/TikTok nije objavio – ${p.error?.message ?? p.status}`);
    } else if (p.status === 'sent') {
      e.status = 'objavljeno';
      console.log(`✔ ${e.id} objavljen ${p.externalLink ?? ''}`);
    } else if (new Date(e.zakazano).getTime() < now - 3 * 3600_000) {
      lines.push(`⚠️ ${e.id} (${e.termin}): još nije objavljen (status ${p.status}).`);
    }
  }
  // Instagram i Facebook: greška se javlja jednom po objavi (zadnja 2 dana)
  for (const e of used.objavljeno) {
    const at = new Date(e.zakazano).getTime();
    if (e.status === 'otkazano' || at > now - 20 * 60_000 || at < now - 48 * 3600_000) continue;
    for (const [mreza, pid] of [['Instagram', e.igPost], ['Facebook', e.fbPost]] as const) {
      const key = `${mreza}-${pid}`;
      if (!pid || used.upozorenja.includes(key)) continue;
      try {
        const p = await buffer.getPost(pid);
        if (!p.error && p.status !== 'error') continue;
        used.upozorenja.push(key);
        lines.push(`❌ ${e.id} (${e.termin}): ${mreza} nije objavio – ${p.error?.message ?? p.status}`);
      } catch (err) {
        console.log(`${mreza} ${e.id}: status nije dostupan – ${(err as Error).message}`);
      }
    }
  }
  saveUsed(used);
  if (lines.length) notify(lines.join('\n'));
}

/** Zadnjih N objava: stanje na TikToku, Instagramu i Facebooku. */
async function ispisiStanje(used: Used, n = 6) {
  console.log('▶ Zadnje objave...');
  for (const e of used.objavljeno.slice(-n)) {
    for (const [mreza, pid] of [['TikTok', e.bufferPost], ['Instagram', e.igPost], ['Facebook', e.fbPost]] as const) {
      if (!pid) {
        console.log(`   ${e.id} ${mreza}: nije poslano`);
        continue;
      }
      try {
        const p = await buffer.getPost(pid);
        console.log(`   ${e.id} ${mreza}: ${p.status}${p.sentAt ? ` ${p.sentAt}` : ''} ${p.externalLink ?? ''} ${p.error ? `GREŠKA: ${p.error.message}` : ''}`);
      } catch (err) {
        console.log(`   ${e.id} ${mreza}: ${(err as Error).message}`);
      }
    }
  }
}

async function cmdProvjeri() {
  let ok = true;
  const q = loadQueue();
  const used = loadUsed();
  console.log(`▶ Red: ${remaining(q, used)} neobjavljenih odobrenih (${q.raskrizja.length} raskrižja, ${q.znakovi.length} znakova odobreno)`);
  if (!q.znakovi.length) console.log('  ⚠️ Nijedno pitanje o znaku (z01…) nije odobreno – format znakova se ne objavljuje.');
  console.log('▶ Buffer...');
  try {
    const all = await buffer.allChannels();
    for (const c of all) console.log(`   ${c.service}: ${c.name}${c.isLocked || c.isDisconnected ? ' (zaključan/odspojen)' : ''}`);
    const ch = await buffer.vozimoChannel(CFG.kanal);
    const waiting = await buffer.scheduledPosts(ch.id);
    console.log(`  ✅ objavljuje se na: ${ch.service} ${ch.name} – ${waiting.length} objava čeka u redu`);
    const ig = await buffer.instagramChannel(CFG.kanal);
    const fb = await buffer.facebookChannel(CFG.kanal);
    console.log(`  ${ig ? '✅' : '–'} Instagram: ${ig ? ig.name : 'nije spojen'}`);
    console.log(`  ${fb ? '✅' : '–'} Facebook: ${fb ? fb.name : 'nije spojen'}`);
  } catch (e) {
    console.log(`  ❌ ${(e as Error).message}`);
    ok = false;
  }
  await ispisiStanje(used).catch((e) => console.log(`  ⚠️ ${(e as Error).message}`));
  console.log('▶ Cloudinary...');
  try {
    await ping();
    console.log('  ✅ radi');
  } catch (e) {
    console.log(`  ❌ ${(e as Error).message}`);
    ok = false;
  }
  console.log(ok ? '\n✅ SVE SPREMNO' : '\n❌ Nešto ne valja – pogledaj gore.');
  if (!ok) process.exitCode = 1;
}

/**
 * Simulacija objava bez mreže i bez rendera: plan [--od YYYY-MM-DD] [--do YYYY-MM-DD]
 * Ispiše tablicu datum | termin | ID | format; na kraju javi prazne termine i ponavljanja.
 */
function cmdPlan() {
  const used: Used = structuredClone(loadUsed());
  const stock = loadStock();
  const od = arg('od', localDay(new Date(), TZ));
  const doDana = arg('do', localDay(new Date(new Date(`${od}T12:00:00Z`).getTime() + 13 * 86_400_000), TZ));
  const left0 = daysLeft(used, stock, CFG);
  console.log(`Zaliha na početku: Tko je kriv ${remainingOf('kriv', used, stock).length} (≈ ${left0.kriv} dana), Audi ${remainingOf('audi', used, stock).length}, BMW ${remainingOf('bmw', used, stock).length}`);
  console.log('| datum | termin | ID | format |\n|---|---|---|---|');
  const seen = new Set(used.objavljeno.filter((e) => e.status !== 'otkazano').map((e) => e.id));
  let empty = 0;
  let dup = 0;
  const lastDay: { 'kriv-fill'?: string } = {};
  for (let day = od; day <= doDana; day = localDay(new Date(new Date(`${day}T12:00:00Z`).getTime()), TZ, 1)) {
    for (const s of openFormatSlots(day, CFG, used)) {
      if (s.format === 'dan' && !remainingOf('dan', used, stock).length) continue;
      const next = nextFor(s.format, used, stock);
      if (!next) {
        console.log(`| ${day} | ${s.termin.slice(11)} | – PRAZNO – | ${s.format} |`);
        empty++;
        continue;
      }
      const item = itemFor(next.id, next.format);
      if (seen.has(item.id)) dup++;
      seen.add(item.id);
      const label = item.format === 'dan' ? 'Dan u autoškoli' : item.topic === 'kriv-fora' ? 'Tko je kriv (fora)' : item.topic === 'kriv' ? 'Tko je kriv' : item.topic === 'prati-audi' ? 'Žuti Audi' : 'Bijeli BMW';
      console.log(`| ${day} | ${s.termin.slice(11)} | ${item.id} | ${label}${next.filled ? ' (popuna)' : ''} |`);
      used.objavljeno.push({ ...item, termin: s.termin, zakazano: s.due.toISOString(), opis: captionFor(item, used), video: '', bufferPost: '', status: 'zakazano' });
      if (next.filled) lastDay['kriv-fill'] ??= day;
    }
  }
  const left = daysLeft(used, stock, CFG);
  console.log(`\nPrazni termini: ${empty} · ponovljeni ID-jevi: ${dup}`);
  console.log(`Nakon ${doDana} ostaje: Tko je kriv ${remainingOf('kriv', used, stock).length} (≈ ${left.kriv} dana), Audi ${remainingOf('audi', used, stock).length}, BMW ${remainingOf('bmw', used, stock).length}`);
  if (lastDay['kriv-fill']) console.log(`„Tko je kriv?“ ponestaje ${lastDay['kriv-fill']} – termine od tada pune Audi/BMW.`);
  if (empty || dup) process.exitCode = 1;
}

/** Opis za Prati / Tko je kriv (config.json: opisi_audi, opisi_bmw, opisi_kriv, opisi_kriv_fora). */
const captionFor = (item: Item, used: Used) => captionFormat(item, used, CFG);

async function cmdObavi() {
  const ids = arg('ids').split(/[\s,]+/).filter(Boolean);
  const razmak = Number(arg('razmak', '30'));
  const used = loadUsed();
  const channel = await buffer.vozimoChannel(CFG.kanal);
  const lines: string[] = [];
  if (process.argv.includes('--otkazi-danas')) {
    const day = localDay(new Date(), TZ);
    for (const e of used.objavljeno.filter((x) => x.termin.startsWith(day) && x.status === 'zakazano')) {
      try {
        const p = await buffer.getPost(e.bufferPost);
        if (p.status === 'sent') {
          e.status = 'objavljeno';
          continue;
        }
        await buffer.deletePost(e.bufferPost);
        e.status = 'otkazano'; // termin ostaje zauzet da ga redovni run ne pokuša ponovno
        lines.push(`🗑️ otkazano: ${e.id} (${e.termin})`);
      } catch (err) {
        lines.push(`⚠️ ${e.id} nije otkazan: ${(err as Error).message}`);
      }
      saveUsed(used);
    }
  }
  let due = new Date(Date.now() + 12 * 60_000);
  for (const id of ids) {
    const item = itemFor(id, id.startsWith('d') ? 'dan' : id.startsWith('k') ? 'kriv' : id.startsWith('a') ? 'audi' : 'bmw');
    const file = renderAndVerify(item);
    const url = await uploadVideo(file, `${id}-${localDay(new Date(), TZ)}`);
    const text = captionFor(item, used);
    due.setUTCSeconds(0, 0);
    const post = await buffer.scheduleVideo(channel, text, url, due, CFG.oznaci_kao_ai, coverMs(item));
    const igErr: string[] = [];
    const igPost = await alsoInstagram(text, url, due, coverMs(item), igErr);
    const fbPost = await alsoFacebook(text, url, due, coverMs(item), igErr);
    lines.push(...igErr.map((e) => `⚠️ ${e}`));
    used.objavljeno.push({ igPost, fbPost, id, format: item.format, topic: item.topic, termin: `${localDay(due, TZ)} rucno-${id}`, zakazano: due.toISOString(), opis: text, video: url, bufferPost: post.id, status: 'zakazano' });
    saveUsed(used);
    lines.push(`📅 ${id} zakazan za ${localHm(due, TZ)}`);
    console.log(`::notice::${id} zakazan za ${localHm(due, TZ)}`);
    due = new Date(due.getTime() + razmak * 60_000);
  }
  notify(lines.join('\n'));
}

/** Već zakazane/objavljene videe (po ID-ju) zakaži i na Instagramu – bez ponovnog rendera (isti Cloudinary link). */
async function cmdInstagram() {
  const ids = arg('ids').split(/[\s,]+/).filter(Boolean);
  const used = loadUsed();
  const errors: string[] = [];
  const lines: string[] = [];
  let earliest = Date.now() + 5 * 60_000;
  for (const id of ids) {
    const e = [...used.objavljeno].reverse().find((x) => x.id === id && x.status !== 'otkazano');
    if (!e) throw new Error(`${id} nije u used.json`);
    if (e.igPost) continue;
    const due = new Date(Math.max(new Date(e.zakazano).getTime(), earliest));
    due.setUTCSeconds(0, 0);
    earliest = due.getTime() + 5 * 60_000;
    let cover = 1500;
    try {
      cover = coverMs({ id, format: e.format, topic: e.topic });
    } catch {
      /* props nisu lokalno – zadana naslovna */
    }
    e.igPost = await alsoInstagram(e.opis, e.video, due, cover, errors);
    saveUsed(used);
    if (e.igPost) lines.push(`📸 ${id} na Instagramu u ${localHm(due, TZ)}`);
  }
  if (errors.length) throw new Error(errors.join('\n'));
  if (lines.length) notify(lines.join('\n'));
}

/** Već objavljene videe (po ID-ju) objavi i na Facebook stranici – bez ponovnog rendera. --razmak M (min) između objava. */
async function cmdFacebook() {
  const ids = arg('ids').split(/[\s,]+/).filter(Boolean);
  const razmak = Number(arg('razmak', '30'));
  const used = loadUsed();
  const errors: string[] = [];
  const lines: string[] = [];
  let due = new Date(Date.now() + 5 * 60_000);
  for (const id of ids) {
    const e = [...used.objavljeno].reverse().find((x) => x.id === id && x.status !== 'otkazano');
    if (!e) throw new Error(`${id} nije u used.json`);
    if (e.fbPost) continue;
    due.setUTCSeconds(0, 0);
    let cover = 2300;
    try {
      cover = coverMs({ id, format: e.format, topic: e.topic });
    } catch {
      /* props nisu lokalno – zadana naslovna */
    }
    e.fbPost = await alsoFacebook(e.opis, e.video, due, cover, errors);
    saveUsed(used);
    if (e.fbPost) lines.push(`📘 ${id} na Facebooku u ${localHm(due, TZ)}`);
    due = new Date(due.getTime() + razmak * 60_000);
  }
  if (errors.length) throw new Error(errors.join('\n'));
  if (lines.length) notify(lines.join('\n'));
}

function cmdGreska() {
  const reason = existsSync(ERROR_FILE) ? readFileSync(ERROR_FILE, 'utf8').trim() : 'greška izvan programa (instalacija, render, git) – pogledaj log';
  notify(`❌ **${arg('sto', 'Objava')} nije uspjela**\n\n\`\`\`\n${reason.slice(-1500)}\n\`\`\`\n\nLog: ${arg('run-url')}`);
}

/** Povuci zakazane objave zadanih videa (TikTok, Instagram, Facebook). Termin ostaje zauzet, a video se može kasnije opet objaviti. */
async function cmdPovuci() {
  const ids = new Set(arg('ids').split(/[\s,]+/).filter(Boolean));
  const used = loadUsed();
  const lines: string[] = [];
  for (const e of used.objavljeno.filter((x) => ids.has(x.id) && x.status === 'zakazano')) {
    for (const [kanal, pid] of [
      ['TikTok', e.bufferPost],
      ['Instagram', e.igPost],
      ['Facebook', e.fbPost],
    ] as const) {
      if (!pid) continue;
      try {
        const p = await buffer.getPost(pid);
        if (p.status === 'sent') {
          lines.push(`⚠️ ${e.id} je na ${kanal} već objavljen`);
          continue;
        }
        await buffer.deletePost(pid);
        lines.push(`🗑️ ${e.id} povučen s ${kanal}`);
      } catch (err) {
        lines.push(`⚠️ ${e.id} (${kanal}) nije povučen: ${(err as Error).message}`);
      }
    }
    e.status = 'otkazano';
    saveUsed(used);
  }
  console.log(lines.join('\n') || 'Nema zakazanih objava za te videe.');
}

const cmd = process.argv[2];
const commands: Record<string, () => unknown> = { facebook: cmdFacebook, instagram: cmdInstagram, objavi: cmdObavi, povuci: cmdPovuci, dan: cmdDan, status: cmdStatus, provjeri: cmdProvjeri, plan: cmdPlan, greska: cmdGreska };
if (!cmd || !commands[cmd]) {
  console.error(`Naredbe: ${Object.keys(commands).join(', ')}`);
  process.exit(2);
}
try {
  await commands[cmd]!();
} catch (e) {
  mkdirSync('out', { recursive: true });
  writeFileSync(ERROR_FILE, String((e as Error).message ?? e));
  console.error(e);
  process.exit(1);
}
