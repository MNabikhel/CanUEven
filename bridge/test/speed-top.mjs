// Which functions the time of a CPU profile went to: node test/speed-top.mjs FILE.cpuprofile [how many]. See speed.mjs.
import fs from 'node:fs';
const [f, n = '28'] = process.argv.slice(2), p = JSON.parse(fs.readFileSync(f));
const N = new Map(p.nodes.map((x) => [x.id, x])), par = new Map(); for (const x of p.nodes) for (const c of x.children ?? []) par.set(c, x.id);
const self = new Map(); let total = 0; p.samples.forEach((s, i) => { const d = Math.max(0, p.timeDeltas[i + 1] ?? 0); self.set(s, (self.get(s) ?? 0) + d); total += d; });
const nm = (x) => { const c = x.callFrame; return `${c.functionName || '(anonymous)'} ${c.url.replace(/^.*\/(bridge|node_modules)\//, '')}:${c.lineNumber + 1}`; };
const idle = [...self].filter(([i]) => N.get(i).callFrame.functionName === '(idle)').reduce((a, [, v]) => a + v, 0);
const S = new Map(), I = new Map(); for (const [id, v] of self) { const x = N.get(id); S.set(nm(x), (S.get(nm(x)) ?? 0) + v); const seen = new Set(); for (let q = id; q; q = par.get(q)) { const k = nm(N.get(q)); if (!seen.has(k)) { seen.add(k); I.set(k, (I.get(k) ?? 0) + v); } } }
console.log(f.split('/').pop(), 'total ms', Math.round(total / 1000), 'idle', Math.round(idle / 1000), 'busy', Math.round((total - idle) / 1000));
for (const [title, M] of [['SELF', S], ['WITH CALLEES', I]]) { console.log('--', title); for (const [k, v] of [...M].sort((a, b) => b[1] - a[1]).slice(0, +n)) console.log(String(Math.round(v / 100) / 10).padStart(8), k); }
