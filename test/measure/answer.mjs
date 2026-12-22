// From the words being known until the answer, or the tool, is on the display. Questions are typed, so
// that no speech model is in the numbers; the first word of the model comes after different times.
//   node test/measure/answer.mjs [times] [timeline]
import { alone, standInModel, startBridge, openGlasses, median, table } from './rig.mjs';

const times = Number(process.argv[2] ?? 2), timeline = process.argv.includes('timeline'), FIRST = [60, 200, 350, 500, 700, 1000];
await alone();
let firstMs = 0;
const model = await standInModel({ firstMs: () => firstMs }), bridge = await startBridge({ llm: model.url, env: { BETTER_HEARING: '0' } });
const g = await openGlasses(bridge.base);
/** One typed text. begins: what the first text of the answer on the glasses starts with; a tool: its first call after the reply. */
async function one(text, { begins = '', whole = '' } = {}) {
  model.seen.length = 0;
  await g.ask(text, 1300);
  const calls = (await g.calls()).filter((c) => c.method !== 'audioControl'), ask = (await g.lines()).find((l) => l.route.startsWith('ask-text'));
  const parts = ask.parts.flatMap((p) => p.text.split('\n').filter(Boolean).map((t) => ({ at: p.at, ...JSON.parse(t) }))), done = parts.find((p) => p.done);
  const first = begins ? parts.find((p) => p.answer) ?? done : done;
  const shown = calls.find((c) => (begins ? c.text.includes(`"content":"${begins}`) : c.at >= done.at)), end = whole ? calls.find((c) => c.text.includes(whole)) : calls.at(-1);
  if (timeline) {
    for (const x of [...parts.map((p) => ({ at: p.at, what: `  line ${JSON.stringify({ ...p, at: undefined }).slice(0, 90)}` })), ...calls.map((c) => ({ at: c.at, what: `${c.method} ${c.name ?? ''} wire ${c.wire}, there at ${Math.round(c.end - ask.at)} ${c.text.match(/"content":"[^"]{2,60}/g)?.join(' ') ?? ''}` }))].sort((a, b) => a.at - b.at)) console.log(String(Math.round(x.at - ask.at)).padStart(6), x.what);
    console.log('');
  }
  return { 'first word or tool to display': Math.round(shown.end - first.at), 'asked to display': Math.round(shown.end - ask.at), 'end of answer to display': Math.round(end.end - done.at), calls: calls.length, pictures: calls.filter((c) => /Image/.test(c.method)).length, wire: calls.reduce((n, c) => n + c.wire, 0), 'asked LM Studio': model.seen.length };
}
const middle = (what, rows) => ({ what, ...Object.fromEntries(Object.keys(rows[0]).map((k) => [k, median(rows.map((r) => r[k]))])) });
try {
  const out = [], all = [];
  for (const ms of FIRST) {
    const rows = []; firstMs = ms;
    for (let i = 0; i < times; i++) rows.push(await one('What is the capital of France?', { begins: 'Paris', whole: 'million people' }));
    out.push(middle(`answer, first word after ${ms} ms`, rows)); all.push(...rows);
  }
  out.push(middle('answer, all of them', all));
  for (const tool of ['Set a timer for five minutes', 'What time is it?', 'Shopping list with milk and eggs']) {
    const rows = [];
    for (let i = 0; i < times; i++) { rows.push(await one(tool)); await g.do('double'); await g.still(1300); }
    out.push(middle(tool, rows));
  }
  table(out);
  if (g.errors.length) console.log('errors on the page', g.errors);
} finally { await g.close(); await bridge.stop(); model.close(); }
