/**
 * Preuzima SVG znakove navedene u public/signs/licenses.json (samo public domain s Wikimedia Commonsa).
 * Postojeće datoteke preskače. Pokreće se na GitHub Actionsu (.github/workflows/fetch-signs.yml),
 * jer upload.wikimedia.org s lokalne IP adrese vraća 429.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

interface Entry {
  code: string;
  url: string;
  license: string;
}

const entries: Entry[] = JSON.parse(readFileSync('public/signs/licenses.json', 'utf8'));
const UA = 'vozimo-tiktok-sign-fetch/1.0 (GitHub Actions; one-off download of public-domain road sign SVGs)';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let failed = 0;
for (const e of entries) {
  if (e.license !== 'Public domain') throw new Error(`${e.code}: licenca "${e.license}" nije public domain`);
  const file = `public/signs/${e.code}.svg`;
  if (existsSync(file)) {
    console.log(`${e.code}: već postoji`);
    continue;
  }
  const url = e.url.split('?')[0]!;
  let ok = false;
  for (let attempt = 0; attempt < 5 && !ok; attempt++) {
    if (attempt) await sleep(10_000 * attempt);
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    const body = await res.text();
    if (res.ok && body.includes('<svg')) {
      writeFileSync(file, body);
      console.log(`${e.code}: ${body.length} B`);
      ok = true;
    } else {
      console.log(`${e.code}: HTTP ${res.status}, pokušaj ${attempt + 1}`);
    }
  }
  if (!ok) failed++;
  await sleep(3000);
}
if (failed) {
  console.log(`Nije preuzeto: ${failed} (koristi se nacrtana zamjena ili se znak izostavlja)`);
  process.exitCode = 1;
}
