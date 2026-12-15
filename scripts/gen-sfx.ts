/**
 * Generira zvučne efekte (bez autorskih prava – nastaju ovom skriptom, CC0):
 * public/sfx/tick.wav, ding.wav, whoosh.wav, pop.wav, sirena.wav (policijska sirena „wail“ u daljini, petlja 4,8 s)
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const SR = 44100;

function wav(samples: Float32Array): Buffer {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i]!)) * 32767), 44 + i * 2);
  return buf;
}

// determinističan šum
let seed = 12345;
const noise = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32) * 2 - 1;

function tick() {
  const n = Math.round(SR * 0.09);
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    s[i] = (Math.sin(2 * Math.PI * 1900 * t) * 0.6 + Math.sin(2 * Math.PI * 3800 * t) * 0.2 + noise() * 0.15) * Math.exp(-t * 70);
  }
  return s;
}

function ding() {
  const n = Math.round(SR * 1.3);
  const s = new Float32Array(n);
  const notes = [
    { f: 784, at: 0 },
    { f: 1175, at: 0.11 },
  ];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let v = 0;
    for (const { f, at } of notes) {
      if (t < at) continue;
      const u = t - at;
      v += (Math.sin(2 * Math.PI * f * u) + 0.35 * Math.sin(2 * Math.PI * f * 2 * u) + 0.12 * Math.sin(2 * Math.PI * f * 3 * u)) * Math.exp(-u * 3.2) * Math.min(1, u * 400);
    }
    s[i] = v * 0.32;
  }
  return s;
}

function whoosh() {
  const n = Math.round(SR * 0.8);
  const s = new Float32Array(n);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const a = 0.02 + 0.25 * Math.sin(Math.PI * t); // pomični niskopropusni filtar
    lp += a * (noise() - lp);
    s[i] = lp * Math.sin(Math.PI * t) ** 2 * 1.6;
  }
  return s;
}

function pop() {
  const n = Math.round(SR * 0.12);
  const s = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = 900 - 3500 * t;
    ph += (2 * Math.PI * f) / SR;
    s[i] = Math.sin(ph) * Math.exp(-t * 35) * 0.5;
  }
  return s;
}

/** Policijska sirena (zavijanje gore-dolje, „wail“) kao u daljini: 650–1350 Hz, ciklus 2,4 s. */
function sirena() {
  const n = Math.round(SR * 4.8);
  const s = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = 650 + 700 * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 2.4));
    ph += (2 * Math.PI * f) / SR;
    const tone = Math.sin(ph) * 0.62 + Math.sin(2 * ph) * 0.22 + Math.sin(3 * ph) * 0.1 + Math.sin(4 * ph) * 0.04;
    s[i] = tone * 0.42 * (0.88 + 0.12 * Math.sin(2 * Math.PI * 0.3 * t));
  }
  return s;
}

/** Truba auta: dva tona (≈ 410 i 520 Hz), oštra, 0,45 s. */
function truba() {
  const n = Math.round(SR * 0.45);
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const sq = (f: number) => Math.tanh(4 * Math.sin(2 * Math.PI * f * t));
    const env = Math.min(1, t / 0.015) * Math.min(1, (0.45 - t) / 0.05);
    s[i] = (sq(410) * 0.5 + sq(520) * 0.5) * 0.35 * env;
  }
  return s;
}

/** Sudar: tupi udarac + lomljenje (šum s brzim padom) + zveckanje stakla, 1,1 s. */
function sudar() {
  const n = Math.round(SR * 1.1);
  const s = new Float32Array(n);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const thump = Math.sin(2 * Math.PI * (70 - 30 * t) * t) * Math.exp(-t * 9);
    const r = rnd();
    lp += (r - lp) * 0.25;
    const crunch = lp * Math.exp(-t * 6) * 1.6;
    const glass = t > 0.06 ? r * Math.exp(-(t - 0.06) * 5) * 0.25 * (Math.sin(2 * Math.PI * 3200 * t) > 0.6 ? 1 : 0.2) : 0;
    s[i] = Math.tanh((thump * 0.9 + crunch + glass) * 1.4) * 0.6 * Math.min(1, t / 0.002);
  }
  return s;
}

mkdirSync('public/sfx', { recursive: true });
for (const [name, fn] of Object.entries({ tick, ding, whoosh, pop, sirena, truba, sudar })) writeFileSync(`public/sfx/${name}.wav`, wav(fn()));
writeFileSync(
  'public/sfx/LICENSE.txt',
  'Zvučni efekti u ovoj mapi generirani su skriptom scripts/gen-sfx.ts (sinteza, bez uzoraka).\nNema autorskih prava trećih strana – CC0 1.0.\n',
);
console.log('sfx ok');
