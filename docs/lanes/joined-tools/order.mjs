// settles features/index.mjs after a union: no line twice, FEATURES in the order of the board (rules, then the assistant)
import fs from 'node:fs';
const f = process.argv[2] + '/bridge/features/index.mjs'; let s = fs.readFileSync(f, 'utf8');
const seen = new Set(); s = s.split('\n').filter((l) => { if (!/^(import |  \w+,\s*\/\/|  \w+,$|\/\/   )/.test(l)) return true; const k = l.trim(); if (seen.has(k)) return false; seen.add(k); return true; }).join('\n');
const m = /export const FEATURES = \[\n([\s\S]*?)\n\];/.exec(s), lines = m[1].split('\n'), name = (l) => l.trim().match(/^\w+/)[0], by = new Map(); for (const l of lines) if (!by.has(name(l))) by.set(name(l), l);
const place = (n, before) => { const l = by.get(n); if (!l) return; by.delete(n); const all = [...by.entries()], i = all.findIndex(([k]) => k === before); all.splice(i, 0, [n, l]); by.clear(); for (const [k, v] of all) by.set(k, v); };
place('hears', 'lostReminder'); place('talk', 'aboutStep'); place('assistant', 'photo');
s = s.replace(m[0], () => `export const FEATURES = [\n${[...by.values()].join('\n')}\n];`); fs.writeFileSync(f, s);
