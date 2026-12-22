// score.mjs set.json whisper.json sensevoice.json [fixture out] : error rates (words in English, characters in Chinese), and the fixture
import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const { Converter } = await import(pathToFileURL('/home/user/CanUEven/bridge/node_modules/opencc-js/dist/esm/full.js')).catch(() => import(pathToFileURL('/home/user/CanUEven/bridge/node_modules/opencc-js/dist/esm/cn2t.js')));
const cn = Converter({ from: 'tw', to: 'cn' });
const [set, w, s, fixture] = process.argv.slice(2), read = (f) => JSON.parse(fs.readFileSync(f)), items = read(set).asked, W = read(w), Q = read(s);
const units = (t, zh) => { const x = cn(t.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()); return zh ? (x.match(/\p{Script=Han}|[a-z0-9]+/gu) ?? []) : x.split(' ').filter(Boolean); };
const dist = (a, b) => { let p = b.map((_, i) => i + 1); p.unshift(0); a.forEach((x, i) => { const n = [i + 1]; b.forEach((y, j) => n.push(Math.min(p[j] + (x !== y), p[j + 1] + 1, n[j] + 1))); p = n; }); return p.at(-1); };
const sums = {}, out = {}; let forms = 0; const gone = [];
for (const it of items) {
  const zh = it.lang.startsWith('zh'), said = [it.before, it.q, it.after].filter(Boolean).join(zh ? '' : ' '), list = [...(W[it.id] ?? []), ...(Q[it.id] ?? [])];
  out[it.id] = list.map(({ by, sound, text }) => ({ by, sound, text })); forms += list.length; if (list.length < 4) gone.push(it.id);
  for (const x of list) { const a = units(said, zh), k = `${x.by} ${x.sound} ${it.lang}`, r = sums[k] ??= { errors: 0, units: 0, forms: 0, perfect: 0, empty: 0 }, d = dist(a, units(x.text, zh)); r.errors += d; r.units += a.length; r.forms++; r.perfect += d === 0; r.empty += !x.text; }
}
console.log('forms', forms, 'questions', items.length, 'with fewer than 4:', gone.join(' ') || 'none');
for (const [k, r] of Object.entries(sums).sort()) console.log(k.padEnd(30), `${(100 * r.errors / r.units).toFixed(1)}%`, JSON.stringify(r));
if (fixture) fs.writeFileSync(fixture, `{\n${Object.entries(out).map(([id, l]) => `  ${JSON.stringify(id)}: [\n${l.map((x) => `    ${JSON.stringify(x)}`).join(',\n')}\n  ]`).join(',\n')}\n}\n`);
