/** Pregled videa: kadar svakih `korak` sekundi u out/listovi/<id>/ + out/listovi/<id>.html (mreža). npx tsx scripts/sheet.ts b004 [korak] */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const FF = 'node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe';
const [id, korak = '1'] = process.argv.slice(2);
const props = JSON.parse(readFileSync(`out/${id}/props.json`, 'utf8')) as { durationInFrames: number; fps: number };
const dur = props.durationInFrames / props.fps;
mkdirSync(`out/listovi/${id}`, { recursive: true });
const cells: string[] = [];
for (let s = 0; s < dur; s += Number(korak)) {
  const t = Math.min(s, dur - 0.05);
  const png = execFileSync(FF, ['-v', 'error', '-ss', String(t), '-i', `out/${id}.mp4`, '-frames:v', '1', '-s', '270x480', '-c:v', 'png', '-f', 'image2pipe', '-'], { maxBuffer: 1 << 26 });
  const f = `${id}/${t.toFixed(1)}.png`;
  writeFileSync(`out/listovi/${f}`, png);
  cells.push(`<figure><img src="${f}"><figcaption>${t.toFixed(1)} s</figcaption></figure>`);
}
writeFileSync(
  `out/listovi/${id}.html`,
  `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#111;color:#fff;font:14px sans-serif;display:grid;grid-template-columns:repeat(9,1fr);gap:4px}figure{margin:0}img{width:100%;display:block}figcaption{text-align:center}</style>${cells.join('')}`,
);
console.log(`out/listovi/${id}.html (${cells.length} kadrova)`);
