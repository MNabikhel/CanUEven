// The same sentences through two code folders, each with its own server and page code, stand-ins for the model, speech, cloud and
// Work IQ: only the sentences where the screen, the tool or deed, or what is sent to a model or cloud differ. Not part of npm test.
//   node test/measure/difference.mjs <old bridge folder> <new bridge folder> [--out file.md] [--states a,b] [--all] [--some 300] [--most 3500]
// Run it on one folder twice first: that must give 0. Under 10 minutes on 4 processors. Add sentences to difference-readers.txt.
// Without --all: every sentence with nothing on (typed and spoken), and a part of them in each other state.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { STATES } from './difference-states.mjs';
import { sentences } from './difference-sentences.mjs';

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : args.splice(i, 2)[1]; };
const all = args.includes('--all') && args.splice(args.indexOf('--all'), 1);
const outFile = opt('--out', path.join(os.tmpdir(), 'difference.md')), only = opt('--states', Object.keys(STATES).join(',')).split(','), some = Number(opt('--some', 300)), jobs = Number(opt('--jobs', os.cpus().length * 2)), limit = Number(opt('--first', 0));
const [OLD, NEW] = args.map((a) => path.resolve(a));
if (!NEW) { console.error('Two bridge folders are needed: the old one and the new one.'); process.exit(2); }
const here = path.dirname(fileURLToPath(import.meta.url)), temp = fs.mkdtempSync(path.join(os.tmpdir(), 'difference-all-'));
const { lines, first } = sentences();
const most = Number(opt('--most', 3500)), list = limit ? lines.slice(0, limit) : all ? lines : lines.slice(0, most);
// the sentences that matter most come in every state; the others are spread over them
const part = (i) => (all ? list : [...new Set([...first, ...list.filter((_, n) => n % Math.max(1, Math.floor(list.length / some)) === i % Math.max(1, Math.floor(list.length / some)))])]);
const work = [];
for (const [i, state] of only.entries()) {
  for (const spoken of [false, true]) {
    if (spoken && !['nothing', 'timer', 'list'].includes(state)) continue;
    const these = STATES[state].only ?? (state === 'nothing' ? (spoken && !all ? list.slice(0, 1200) : list) : part(i)), size = STATES[state].only ? 100 : 200;
    for (let n = 0; n < these.length; n += size) work.push({ state, spoken, sentences: these.slice(n, n + size) });
  }
}
const run = (folder, jobFile, out, side) => new Promise((done) => {
  const p = spawn(process.execPath, ['--import', path.join(here, 'difference-clock.mjs'), path.join(here, 'difference-one.mjs'), folder, jobFile, out, side], { stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, TZ: 'Europe/Berlin' } });
  let said = ''; p.stderr.on('data', (d) => { said += d; });
  p.on('exit', (code) => { if (code) console.error(`a run ended with ${code}: ${said.slice(-600)}`); done(code); });
});
const rows = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const found = [], total = work.reduce((n, w) => n + w.sentences.length, 0), began = Date.now();
let next = 0, broken = 0, compared = 0;
console.log(`${list.length} sentences, ${total} cases in each folder, ${work.length} parts`);
await Promise.all(Array.from({ length: Math.ceil(jobs / 2) }, async () => {
  while (next < work.length) {
    const n = next++, w = work[n], job = path.join(temp, `${n}.json`), a = path.join(temp, `${n}.old`), b = path.join(temp, `${n}.new`);
    fs.writeFileSync(job, JSON.stringify(w));
    await Promise.all([run(OLD, job, a, 'old'), run(NEW, job, b, 'new')]);
    const was = rows(a), is = rows(b);
    broken += w.sentences.length - Math.min(was.length, is.length);
    for (let i = 0; i < Math.min(was.length, is.length); i++) {
      compared++;
      if (JSON.stringify(was[i]) !== JSON.stringify(is[i])) found.push({ state: w.state, spoken: w.spoken, words: was[i].words, old: was[i], new: is[i] });
    }
    if (n % 10 === 9) console.log(`${n + 1}/${work.length} parts, ${found.length} differences, ${Math.round((Date.now() - began) / 1000)} s`);
  }
}));
const show = (r) => {
  const s = [];
  if (r.failed) return `FAILED ${r.failed}`;
  s.push(JSON.stringify(String(r.screen ?? '').slice(0, 160)));
  if (r.answer?.tool) s.push(`tool ${JSON.stringify(r.answer.tool).slice(0, 200)}`);
  if (r.went?.length) s.push(`went ${r.went.join(', ')}`);
  if (r.deeds?.length) s.push(`deeds ${r.deeds.join('; ').slice(0, 200)}`);
  for (const x of r.sent ?? []) s.push(`to the ${x.to}: ${JSON.stringify(x.messages.join(' / ').slice(-160))}`);
  return s.join(' | ');
};
found.sort((x, y) => (x.words < y.words ? -1 : x.words > y.words ? 1 : x.state < y.state ? -1 : 1));
const said = new Set(found.map((f) => f.words));
fs.writeFileSync(outFile, `# ${found.length} differences in ${said.size} sentences (${compared} cases compared, ${broken} not run)\nOLD ${OLD}\nNEW ${NEW}\n\n${found.map((f) => `- [${f.state}${f.spoken ? ', spoken' : ''}] ${JSON.stringify(f.words)}\n  old: ${show(f.old)}\n  new: ${show(f.new)}`).join('\n')}\n`);
fs.writeFileSync(`${outFile}.json`, JSON.stringify(found));
fs.rmSync(temp, { recursive: true, force: true });
console.log(`${found.length} differences in ${said.size} sentences; ${compared} cases compared, ${broken} not run; ${Math.round((Date.now() - began) / 1000)} s\n${outFile}`);
