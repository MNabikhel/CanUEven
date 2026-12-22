// Makes strokes.txt again from its two sources. Not run by CanUEven.
//   npm pack hanzi-writer-data, unpacked; Unihan.zip from unicode.org, unpacked
//   node make.mjs <folder "package"> <Unihan_Readings.txt> > strokes.txt
import fs from 'node:fs';
import path from 'node:path';

const [folder, readings] = process.argv.slice(2);
const said = new Map();
for (const line of fs.readFileSync(readings, 'utf8').split('\n')) {
  const [code, field, value] = line.split('\t');
  if (!line.startsWith('#') && field === 'kMandarin') said.set(String.fromCodePoint(parseInt(code.slice(2), 16)), value.split(' ')[0]);   // the first is the one of the mainland
}
// A point is two characters, across and down, each 0 to 90 counted from "#" (35) with "\" and above
// moved up by one, so that the file holds no backslash. The square of a character is 1024 wide.
const code = (n) => { const c = 35 + Math.max(0, Math.min(90, Math.round((n * 90) / 1024))); return String.fromCharCode(c >= 92 ? c + 1 : c); };
const out = [];
const NOTICE = `# How Chinese characters are written: the character, its pronunciation, and the middle line of each stroke in order.
# Made on 2026-12-21 from "hanzi-writer-data" 2.0.1 (from "Make Me a Hanzi"), which was made from the fonts
# "AR PL KaitiM GB" and "AR PL UKai", Copyright (C) 1999 Arphic Technology Co., Ltd. Changed for CanUEven: the
# outlines are left out, the middle lines are rounded to 91 steps, and the format is another one.
# This file may be copied and changed only under the ARPHIC PUBLIC LICENSE in ARPHICPL.TXT. There is no warranty.
# The pronunciations are from the Unicode Character Database (Unihan), Copyright (C) Unicode, Inc., https://www.unicode.org/terms_of_use.html
`;
for (const file of fs.readdirSync(folder)) {
  const ch = file.replace(/\.json$/, '');
  if (!/^[\u4e00-\u9fff]\.json$/.test(file) || !said.has(ch)) continue;
  const { medians } = JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
  const strokes = medians.map((points) => points.map(([x, y]) => code(x) + code(900 - y)).filter((p, i, all) => p !== all[i - 1]).join(''));
  out.push(`${ch}\t${said.get(ch)}\t${strokes.join(' ')}`);
}
process.stdout.write(`${NOTICE}${out.sort().join('\n')}\n`);
