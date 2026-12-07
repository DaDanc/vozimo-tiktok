import type { Rejected, Scenario } from '../scenarios/schema.js';
import type { SignQuestion } from '../scenarios/signs.js';
import { sketch } from './sketch.js';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const TOPIC: Record<string, string> = {
  'desna-strana': 'Pravilo desne strane',
  'lijevo-skretanje': 'Skretanje ulijevo',
  'cesta-s-prednoscu': 'Cesta s prednošću',
  stop: 'STOP',
  'glavna-skrece': 'Glavna cesta skreće',
  tramvaj: 'Tramvaj',
  hitna: 'Interventna vozila',
  pjesaci: 'Pješaci',
  semafor: 'Semafor',
  'zuto-trepcuce': 'Žuto trepćuće',
  'kruzni-tok': 'Kružni tok',
  biciklisti: 'Biciklisti',
  'y-raskrizje': 'Y-raskrižje',
  'nema-rjesenja': 'Nema rješenja',
};

export function renderReview(scenarios: Scenario[], rejected: Rejected[], signs: SignQuestion[] = []): string {
  const cards = scenarios
    .map((s) => {
      const opts = s.options
        .map((o, i) => `<li class="${i === s.correctIndex ? 'ok' : ''}">${'ABC'[i]}) ${esc(o)}</li>`)
        .join('');
      const cites = s.citations.map((c) => `<li>${esc(c.source)}</li>`).join('');
      return `<article class="card" data-id="${s.id}" data-diff="${s.difficulty}">
  <div class="sk">${sketch(s, { size: 300 })}</div>
  <div class="body">
    <div class="meta"><b>${s.id}</b> · težina ${s.difficulty} · ${esc(TOPIC[s.topic] ?? s.topic)} · <span class="ref">${esc(s.ref)}</span></div>
    <h3>${esc(s.question)}</h3>
    <ol class="opts">${opts}</ol>
    <p class="exp">${esc(s.explanation)}</p>
    <p class="art">${esc(s.articles.join(' · '))}</p>
    <details><summary>Izvori</summary><ul>${cites}</ul></details>
    <div class="btns"><button class="b-ok" data-v="ok">✓ OK</button><button class="b-no" data-v="no">✗ Izbaci</button><span class="st"></span></div>
  </div>
</article>`;
    })
    .join('\n');

  const signCards = signs
    .map((q) => {
      const opts = q.options.map((o, i) => `<li class="${i === q.correctIndex ? 'ok' : ''}">${'ABC'[i]}) ${esc(o)}</li>`).join('');
      return `<article class="card" data-id="${q.id}" data-diff="znak">
  <div class="sk sign"><img src="../public/signs/${q.code}.svg" alt="${q.code}" onerror="this.outerHTML='<div class=nosvg>${q.code}<br><small>u videu: nacrtan znak</small></div>'"></div>
  <div class="body">
    <div class="meta"><b>${q.id}</b> · znak ${q.code} · format „Što znači ovaj znak?“</div>
    <h3>${esc(q.question)}</h3>
    <ol class="opts">${opts}</ol>
    <p class="exp">${esc(q.explanation)}</p>
    <p class="art">${esc(q.articles.join(' · '))}</p>
    <details><summary>Izvor</summary><ul><li>${esc(q.source)}</li><li>Puno značenje: ${esc(q.meaning)}</li></ul></details>
    <div class="btns"><button class="b-ok" data-v="ok">✓ OK</button><button class="b-no" data-v="no">✗ Izbaci</button><span class="st"></span></div>
  </div>
</article>`;
    })
    .join('\n');

  const rej = rejected
    .map(
      (r) => `<article class="card rej">
  <div class="sk">${sketch(r.situation, { size: 220 })}</div>
  <div class="body"><div class="meta"><b>${esc(r.ref)}</b> · ${esc(TOPIC[r.topic] ?? r.topic)} · ručno: <code>${esc(r.expected)}</code></div><p>${esc(r.reason)}</p></div>
</article>`,
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="hr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Vozimo TikTok – pregled scenarija</title>
<style>
  :root { --dark:#0f2a4a; --light:#e0f2fe; --mid:#38bdf8; --ok:#16a34a; --no:#dc2626; }
  * { box-sizing: border-box; }
  body { margin:0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background:#f1f5f9; color:#0f172a; }
  header { position: sticky; top:0; z-index:5; background: var(--dark); color: var(--light); padding: 12px 16px; display:flex; flex-wrap:wrap; gap:10px; align-items:center; }
  header h1 { font-size: 17px; margin:0 12px 0 0; }
  header .count { font-variant-numeric: tabular-nums; }
  header button, header select { background:#1e40af; color:#fff; border:0; border-radius:8px; padding:7px 12px; font-size:14px; cursor:pointer; }
  header label.imp { background:#334155; color:#fff; border-radius:8px; padding:7px 12px; font-size:14px; cursor:pointer; }
  main { padding: 16px; display:grid; gap:14px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 640px), 1fr)); }
  .card { background:#fff; border-radius:14px; box-shadow: 0 1px 3px rgba(0,0,0,.08); display:flex; gap:14px; padding:12px; border:3px solid transparent; }
  .card.v-ok { border-color: var(--ok); } .card.v-no { border-color: var(--no); opacity:.55; }
  .sk svg { border-radius:10px; display:block; }
  .body { flex:1; min-width:0; }
  .meta { font-size:12px; color:#475569; } .ref { color:#94a3b8; }
  h3 { margin:6px 0; font-size:16px; }
  .opts { margin:0; padding-left:0; list-style:none; font-size:14px; }
  .opts li { padding:4px 8px; border-radius:6px; margin:2px 0; background:#f1f5f9; }
  .opts li.ok { background:#dcfce7; font-weight:600; }
  .exp { font-size:14px; margin:8px 0 4px; }
  .art { font-size:11px; color:#64748b; margin:0 0 6px; }
  details { font-size:11px; color:#475569; } details ul { padding-left:16px; margin:4px 0; }
  .btns { margin-top:8px; display:flex; gap:8px; align-items:center; }
  .btns button { border:0; border-radius:8px; padding:8px 14px; font-size:15px; font-weight:600; cursor:pointer; }
  .b-ok { background:#dcfce7; color:#166534; } .b-no { background:#fee2e2; color:#991b1b; }
  .st { font-size:12px; color:#64748b; }
  h2.sec { grid-column: 1 / -1; margin: 18px 0 0; color: var(--dark); }
  .rej { opacity:.9; } .rej p { font-size:13px; }
  .sk.sign { width:220px; display:flex; align-items:center; justify-content:center; } .sk.sign img { width:180px; height:180px; object-fit:contain; }
  .nosvg { width:180px; height:180px; display:flex; flex-direction:column; align-items:center; justify-content:center; background:#e2e8f0; border-radius:12px; font-weight:800; font-size:28px; }
  @media (max-width: 680px) { .card { flex-direction:column; } .sk svg { width:100%; height:auto; } }
</style>
</head>
<body>
<header>
  <h1>Pregled scenarija</h1>
  <span class="count" id="count"></span>
  <select id="filter"><option value="all">Svi</option><option value="todo">Neodlučeni</option><option value="ok">OK</option><option value="no">Izbačeni</option></select>
  <button id="export">Preuzmi approved.json</button>
  <button id="copy">Kopiraj JSON</button>
  <label class="imp">Učitaj approved.json<input type="file" id="imp" accept=".json" hidden></label>
</header>
<main>
${cards}
<h2 class="sec">Znakovi – „Što znači ovaj znak?“ (${signs.length}) – svaki 4. video</h2>
${signCards}
<h2 class="sec">Odbijeno automatski (${rejected.length}) – ne objavljuje se</h2>
${rej}
</main>
<script>
const KEY = 'vozimo-review-v1';
const state = JSON.parse(localStorage.getItem(KEY) || '{}');
const cards = [...document.querySelectorAll('.card[data-id]')];
function save() { localStorage.setItem(KEY, JSON.stringify(state)); paint(); }
function paint() {
  let ok = 0, no = 0;
  const f = document.getElementById('filter').value;
  for (const c of cards) {
    const v = state[c.dataset.id];
    c.classList.toggle('v-ok', v === 'ok'); c.classList.toggle('v-no', v === 'no');
    c.querySelector('.st').textContent = v === 'ok' ? 'odobreno' : v === 'no' ? 'izbačeno' : '';
    if (v === 'ok') ok++; if (v === 'no') no++;
    const show = f === 'all' || (f === 'todo' && !v) || f === v;
    c.style.display = show ? '' : 'none';
  }
  document.getElementById('count').textContent = 'OK ' + ok + ' · izbačeno ' + no + ' · neodlučeno ' + (cards.length - ok - no) + ' / ' + cards.length;
}
for (const c of cards) c.querySelectorAll('.btns button').forEach(b => b.onclick = () => {
  const id = c.dataset.id; state[id] = state[id] === b.dataset.v ? undefined : b.dataset.v; save();
});
function payload() {
  const approved = cards.map(c => c.dataset.id).filter(id => state[id] === 'ok');
  const rejected = cards.map(c => c.dataset.id).filter(id => state[id] === 'no');
  return JSON.stringify({ approved, rejected, reviewedAt: new Date().toISOString() }, null, 2) + '\\n';
}
document.getElementById('filter').onchange = paint;
document.getElementById('export').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([payload()], { type: 'application/json' }));
  a.download = 'approved.json'; a.click();
};
document.getElementById('copy').onclick = async () => { await navigator.clipboard.writeText(payload()); alert('Kopirano. Zalijepi u data/approved.json na GitHubu.'); };
document.getElementById('imp').onchange = async (e) => {
  const j = JSON.parse(await e.target.files[0].text());
  for (const id of j.approved || []) state[id] = 'ok';
  for (const id of j.rejected || []) state[id] = 'no';
  save();
};
paint();
</script>
</body>
</html>
`;
}
