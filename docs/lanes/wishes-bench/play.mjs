// node play.mjs <round folder> <id> <picture.png> [steps...]: opens the built app in the real locked box and uses it. Time is made to pass.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const [round, id, png, ...steps] = process.argv.slice(2), dir = path.resolve(round), cfg = JSON.parse(fs.readFileSync(path.join(dir, 'round.json'), 'utf8')), B = cfg.bridge, load = (f) => import(path.join(B, f));
const { openBox } = await load('glassapps/box.mjs'), { layout, under } = await load('glassapps/screen.mjs'), { exampleDriver } = await load('connectors/example.mjs'), { chromium } = createRequire(import.meta.url)('playwright');
const w = cfg.wishes.find((x) => x.id === id), at = path.join(dir, id), code = fs.readFileSync(path.join(at, 'app.js'), 'utf8'), about = JSON.parse(fs.readFileSync(path.join(at, 'result.json'), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let skew = 0; const now = () => Date.now() + skew;
const base = new Date(); base.setDate(base.getDate() + 1); base.setHours(9, 40, 0, 0); const startAt = steps[0]?.match(/^at:(\d+):(\d+)$/); if (startAt) { base.setHours(+startAt[1], +startAt[2]); steps.shift(); }
const cal = exampleDriver({ now: () => base.getTime() + (now() - Date.now() > 0 ? 0 : 0) });
let kept = {}, box, screen, faults = [], saidQ = [], askQ = [], no = false, empty = false, notes = [], open = new Set(), closed = false, page = 0, pages = 1;
const shots = [];
async function wait(ms) { while (ms > 0) { const s = Math.min(ms, 600000); await box.wait(s); skew += s; ms -= s; await settle(); } }
const settle = async () => { for (let i = 0; i < 50 && open.size; i++) await Promise.race([Promise.all([...open]), sleep(100)]); await sleep(15); };
async function start(first) {
  closed = false; screen = null; page = 0;
  const want = first ? base.getTime() - Date.now() : skew; skew = 0;
  box = openBox({ code, lang: w.lang ?? 'en', kept, trial: true, on: {
    show: (s) => { screen = s; page = 0; if (s.odd?.length) faults.push(...s.odd); }, save: (c) => { for (const [k, v] of c) kept[k] = JSON.parse(v); },
    failed: (e) => faults.push(`${e.what}: ${e.message}${e.line ? ` (line ${e.line})` : ''}`), late: () => faults.push('works too long'), ended: (y) => { faults.push(`ended: ${y}`); closed = true; }, close: () => { closed = true; notes.push('the app closed itself'); },
    remind: (r) => notes.push(r.none ? 'reminders called off' : `REMINDER set for ${new Date(r.at).toLocaleString('en-GB')}: "${r.text}"`), home: (h) => notes.push(h.none ? 'home line removed' : `line on the first screen: "${h.lines.map((l) => l.text).join(' / ')}"`),
    call: (c) => { const p = (async () => {
      const { op, args } = c;
      try {
        if (op === 'listen') { const v = saidQ.length ? saidQ.shift() : ''; notes.push(`microphone, with the hint "${args.hint}"; heard: "${v}"`); return box.answer(c.id, v); }
        if (no) { notes.push(`${op} refused`); return box.refuse(c.id, op === 'ask' ? 'The model did not answer. Try again in a moment.' : 'You said no to that.', op === 'ask' ? 'failed' : 'said-no'); }
        if (op === 'ask') { const v = askQ.length ? askQ.shift() : 'Here is a short answer.\nIt has two lines, 12 and 7.'; notes.push(`ASKED THE MODEL: "${args.text}"  -> "${v}"`); return box.answer(c.id, v); }
        const r = await cal.call(args.tool, args.args ?? {}); notes.push(`connector ${args.connector}.${args.tool}(${JSON.stringify(args.args ?? {})})`);
        let d = r.data ?? r.text; if (empty && d && typeof d === 'object') d = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, Array.isArray(v) ? [] : v])); return box.answer(c.id, d);
      } catch (e) { return box.refuse(c.id, e.message, 'failed'); } })().finally(() => open.delete(p)); open.add(p); },
  } });
  await box.ready; // the time first, then the app opens
  let left = want; while (left > 0) { const s = Math.min(left, 600000); const has = await box.wait(s); left -= s; } skew = want; faults = faults.filter((f) => !f.startsWith('tick')); screen = null; notes = notes.filter((n) => !/^connector|microphone/.test(n));
  await box.event('start'); await settle();
}
const shot = (label) => {
  let lines = null, s = null;
  if (screen?.shapes) s = { shapes: screen.shapes, bottom: under(screen.bottom, 'Double tap: close'), words: screen.words };
  else if (screen) { const l = layout(screen, { name: about.name, page, follow: true }); lines = l.lines; page = l.page; pages = l.pages; }
  shots.push({ label, clock: new Date(now()).toTimeString().slice(0, 5), s, lines, notes, faults, closed }); notes = []; faults = [];
};
await start(true); shot('it opens');
for (const st of steps) {
  const [k, ...rest] = st.split(':'), v = rest.join(':');
  if (k === 'say') { saidQ.push(v); continue; } if (k === 'ask') { askQ.push(v); continue; } if (k === 'no') { no = true; continue; } if (k === 'yes') { no = false; continue; } if (k === 'empty') { empty = true; continue; }
  if (k === 'wait') await wait(Number(v || 1) * 1000);
  else if (k === 'reopen') { box.end(); skew += Number(v || 0) * 3600000; await start(false); }
  else { if (!screen?.shapes && pages > 1 && k !== 'tap' && !(k === 'up' ? page === 0 : page === pages - 1)) page += k === 'up' ? -1 : 1; else { await box.event(k); await settle(); await wait(1100); } }
  shot(st);
}
box.end();
for (const [i, x] of shots.entries()) { console.log(`#${i} ${x.label} [${x.clock}] ${x.closed ? 'CLOSED ' : ''}${x.s ? `drawn; words: "${x.s.words}"; bottom line: "${x.s.bottom}"` : x.lines ? `TEXT SCREEN: ${JSON.stringify(x.lines.filter(Boolean))}` : 'nothing shown'}`); for (const n of x.notes) console.log(`    ${n}`); for (const n of new Set(x.faults)) console.log(`    FAULT ${n}`); }
const br = await chromium.launch(), pg = await br.newPage({ viewport: { width: 1180, height: 320 * Math.ceil(shots.length / 2) + 10 } });
const src = fs.readFileSync(path.join(B, 'glasses/paint.js'), 'utf8').replace(/^export /gm, '');
await pg.setContent('<body style="margin:0;background:#334;font:14px sans-serif;color:#fff;display:grid;grid-template-columns:576px 576px;gap:8px 16px"></body>');
await pg.evaluate(({ src, shots }) => { const paint = new Function(`${src}; return paint;`)(); shots.forEach((x, i) => { const d = document.createElement('div'); d.innerHTML = `<div>#${i} ${x.label.replace(/</g, '')} [${x.clock}]</div>`; const c = document.createElement('canvas'); c.width = 576; c.height = 288; d.append(c); document.body.append(d); const g = c.getContext('2d');
  if (x.s) paint(g, [...x.s.shapes, { box: [0, 257, 576, 31], fill: 0 }, { text: x.s.bottom, at: [288, 272], size: 20, align: 'center', light: 9 }]); else paint(g, (x.lines ?? ['(nothing shown)']).map((t, k) => ({ text: t || ' ', at: [10, 18 + k * 31], size: 22 }))); }); }, { src, shots });
await pg.screenshot({ path: png }); await br.close(); process.exit(0);
