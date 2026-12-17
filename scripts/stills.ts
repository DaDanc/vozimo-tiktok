/** Brzi pregled: renderira odabrane kadrove (sekunde) kao PNG. npx tsx scripts/stills.ts s060 2 7 12 18 */
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const [id, ...secs] = process.argv.slice(2);
const props = JSON.parse(readFileSync(`out/${id}/props.json`, 'utf8'));
const serveUrl = await bundle({ entryPoint: path.resolve('src/video/index.ts') });
const compId = id!.startsWith('k') ? 'Kriv' : /^[ab]\d/.test(id!) ? 'Prati' : 'Quiz';
const comp = await selectComposition({ serveUrl, id: compId, inputProps: props });
mkdirSync('out/stills', { recursive: true });
for (const s of secs) {
  const frame = Math.min(comp.durationInFrames - 1, Math.round(Number(s) * comp.fps));
  await renderStill({ serveUrl, composition: comp, inputProps: props, frame, output: `out/stills/${id}-${s}.png`, scale: 0.5 });
  console.log(`out/stills/${id}-${s}.png`);
}
