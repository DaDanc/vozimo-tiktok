/**
 * Renderira videe.
 *   npx tsx scripts/render.ts s005 s060 s110 z01        → TTS (edge-tts) + render u out/<id>.mp4
 *   npx tsx scripts/render.ts --no-tts s005             → bez glasa (procijenjena trajanja) – lokalni pregled
 *   npx tsx scripts/render.ts --props-only s005         → samo out/<id>/props.json
 * Na GitHub Actionsu: .github/workflows/render-test.yml
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Scenario } from '../src/scenarios/schema.js';
import { buildSignQuestions } from '../src/scenarios/signs.js';
import { DRAWN_SIGNS } from '../src/video/signs.js';
import { alignWords, buildDan, danTexts, type DanClip } from '../src/dan/build.js';
import { buildKriv, estimateLine, SCENARIJI } from '../src/kriv/build.js';
import { episodeNumber, type Used } from '../src/publish/plan.js';
import { buildPrati, withAudio, estimate as estimatePrati } from '../src/prati/build.js';
import { buildIntersectionProps, buildSignProps, estimateTts, signSpoken, spokenTexts, type TtsResult } from '../src/videoplan/build.js';

const args = process.argv.slice(2);
const noTts = args.includes('--no-tts');
const propsOnly = args.includes('--props-only');
const ids = args.filter((a) => !a.startsWith('--'));
const VOICE = process.env.TTS_VOICE ?? 'hr-HR-GabrijelaNeural';
const PY = process.env.PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3');
const MAX_SEC = 25;

const scenarios: Scenario[] = JSON.parse(readFileSync('data/scenarios.json', 'utf8'));
const signQs = buildSignQuestions();
const svgSigns = existsSync('public/signs') ? readdirSync('public/signs').filter((f) => f.endsWith('.svg')).map((f) => f.replace('.svg', '')) : [];

function tts(id: string, texts: Record<string, string>, rate: string, voice = VOICE): TtsResult {
  const outDir = `public/tts/${id}`;
  mkdirSync(`out/${id}`, { recursive: true });
  const cfg = `out/${id}/tts-in.json`;
  writeFileSync(cfg, JSON.stringify({ voice, rate, segments: texts, outDir }, null, 1));
  execFileSync(PY, ['scripts/tts.py', cfg], { stdio: 'inherit' });
  return JSON.parse(readFileSync(`${outDir}/timings.json`, 'utf8'));
}

/** Broj epizode lika iz used.json (bez otkazanih). */
const episodeOf = (id: string) => episodeNumber(id, existsSync('used.json') ? (JSON.parse(readFileSync('used.json', 'utf8')) as Used) : { objavljeno: [] } as unknown as Used);

/** Format „Prati bijeli auto“ (p001…): glas za uvod i kraj, odgovor u out/<id>/odgovor.txt. */
function renderPrati(id: string) {
  const all = JSON.parse(readFileSync('data/prati.json', 'utf8')) as { id: string; car: 'audi' | 'bmw'; mistakes: number; answer: string }[];
  const d = all.find((x) => x.id === id);
  if (!d) throw new Error(`Nepoznat id ${id} (data/prati.json)`);
  const b = buildPrati(id, d.mistakes, d.car);
  const texts = { hook: b.hookText, cta: b.ctaText };
  const t = noTts ? { hook: estimatePrati(texts.hook), cta: estimatePrati(texts.cta) } : tts(id, texts, '+5%');
  const clip = (k: 'hook' | 'cta') => ({ src: noTts ? null : (t as TtsResult)[k]!.file, text: texts[k], duration: t[k]!.duration, words: t[k]!.words });
  const props = { ...withAudio(b, clip('hook'), clip('cta')), episode: `${d.car === 'audi' ? 'Žuti Audi' : 'Bijeli BMW'} #${episodeOf(id)}` };
  const sec = props.durationInFrames / props.fps;
  if (sec > MAX_SEC) throw new Error(`${id}: video je dulji od ${MAX_SEC} s – ne renderiram.`);
  mkdirSync(`out/${id}`, { recursive: true });
  writeFileSync(`out/${id}/props.json`, JSON.stringify(props));
  writeFileSync(`out/${id}/odgovor.txt`, d.answer + '\n');
  console.log(`${id}: ${sec.toFixed(1)} s, ${d.mistakes} grešaka`);
  if (propsOnly) return;
  execFileSync('npx', ['remotion', 'render', 'src/video/index.ts', 'Prati', `out/${id}.mp4`, `--props=out/${id}/props.json`, '--log=warn'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
}

/** Format „Tko je kriv?“: k001, k002… (ženski glas Gabrijela, zadano). */
function renderKriv(id: string) {
  const sc = SCENARIJI[id];
  if (!sc) throw new Error(`Nepoznat id ${id} (${Object.keys(SCENARIJI).join(', ')})`);
  const texts = Object.fromEntries(sc.lines.map((l, i) => [`l${i}`, l]));
  const t = noTts ? null : tts(id, texts, '+8%', process.env.KRIV_VOICE || 'hr-HR-GabrijelaNeural');
  const audio = sc.lines.map((l, i) => {
    if (!t) return estimateLine(l);
    const r = t[`l${i}`]!;
    return { src: r.file, text: l, duration: r.duration, words: r.words };
  });
  const props = buildKriv(sc, audio.map((a) => a.duration), audio);
  const sec = props.durationInFrames / props.fps;
  if (sec > 45) throw new Error(`${id}: ${sec.toFixed(1)} s > 45 s`);
  mkdirSync(`out/${id}`, { recursive: true });
  writeFileSync(`out/${id}/props.json`, JSON.stringify(props));
  writeFileSync(`out/${id}/odgovor.txt`, sc.summary + '\n');
  console.log(`${id}: ${sec.toFixed(1)} s`);
  if (propsOnly) return;
  execFileSync('npx', ['remotion', 'render', 'src/video/index.ts', 'Kriv', `out/${id}.mp4`, `--props=out/${id}/props.json`, '--log=warn'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
}

/** Format „Dan u autoškoli“ (d001): crtana priča o Vozimu, zadani glas Srećko. */
function renderDan(id: string) {
  const texts = danTexts(id);
  const clips: Record<string, DanClip> = {};
  if (!noTts) {
    const r = tts(id, texts, '+8%', process.env.DAN_VOICE || 'hr-HR-SreckoNeural');
    for (const [k, text] of Object.entries(texts)) {
      const v = r[k]!;
      // edge-tts na kraju svake rečenice ostavi tišinu – trajanje računaj do zadnje riječi
      const duration = Math.min(v.duration, (v.words.at(-1)?.end ?? v.duration) + 0.12);
      clips[k] = { src: v.file, text, duration, words: alignWords(text, v.words) };
    }
  }
  const props = buildDan(id, clips);
  mkdirSync(`out/${id}`, { recursive: true });
  writeFileSync(`out/${id}/props.json`, JSON.stringify(props));
  console.log(`${id}: ${(props.durationInFrames / props.fps).toFixed(1)} s`);
  if (propsOnly) return;
  execFileSync('npx', ['remotion', 'render', 'src/dan/index.tsx', 'Dan', `out/${id}.mp4`, `--props=out/${id}/props.json`, '--log=warn'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
}

for (const id of ids) {
  if (/^d\d+$/.test(id)) {
    renderDan(id);
    continue;
  }
  if (/^k\d+$/.test(id)) {
    renderKriv(id);
    continue;
  }
  if (/^[ab]\d+$/.test(id)) {
    renderPrati(id);
    continue;
  }
  const sc = scenarios.find((s) => s.id === id);
  const sq = signQs.find((q) => q.id === id);
  if (!sc && !sq) throw new Error(`Nepoznat id ${id}`);
  if (sq && !DRAWN_SIGNS.includes(sq.code) && !svgSigns.includes(sq.code)) throw new Error(`${id}: nema slike znaka ${sq.code} (public/signs) – ne renderiram.`);
  // Najprije puni govor; ako video prelazi MAX_SEC, kraći izgovor (na ekranu ostaje puno objašnjenje), pa brži govor.
  const attempts: [number, string][] = sc ? [[0, '+5%'], [1, '+5%'], [2, '+5%'], [3, '+5%'], [3, '+15%']] : [[0, '+5%'], [1, '+5%'], [2, '+5%'], [2, '+15%']];
  let props!: ReturnType<typeof buildIntersectionProps>;
  for (const [level, rate] of attempts) {
    const texts = sc ? spokenTexts(sc, level) : signSpoken(sq!, level);
    const t = noTts ? estimateTts(texts) : tts(id, texts, rate);
    props = sc ? buildIntersectionProps(sc, t, level) : buildSignProps(sq!, t, svgSigns, level);
    const sec = props.durationInFrames / props.fps;
    if (sec <= MAX_SEC) break;
    console.log(`${id}: ${sec.toFixed(1)} s > ${MAX_SEC} s (razina ${level}, ${rate}) – kraće/brže`);
  }
  if (props.durationInFrames / props.fps > MAX_SEC) throw new Error(`${id}: video je dulji od ${MAX_SEC} s – ne renderiram.`);
  if (props.scene) props.scene.svgSigns = svgSigns;
  mkdirSync(`out/${id}`, { recursive: true });
  writeFileSync(`out/${id}/props.json`, JSON.stringify(props));
  console.log(`${id}: ${(props.durationInFrames / props.fps).toFixed(1)} s`);
  if (propsOnly) continue;
  execFileSync(
    'npx',
    ['remotion', 'render', 'src/video/index.ts', 'Quiz', `out/${id}.mp4`, `--props=out/${id}/props.json`, '--log=warn'],
    { stdio: 'inherit', shell: process.platform === 'win32' },
  );
}
