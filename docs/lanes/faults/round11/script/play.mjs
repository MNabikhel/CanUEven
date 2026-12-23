// Plays the evenings of FORMAT.md on two trees of the app and shows where they differ.
//   node play.mjs OLD_TREE NEW_TREE [evening.json ...]     (no files: every *.json beside this file or one folder up)
//   OUT=/some/folder   where the results go (default: a new temp folder; never inside a repository)
//   SERIAL=1           the old tree first, then the new (default: both at once)
//   AT=2027-01-05T19:07  the clock both apps start at
// Each tree needs its bridge/node_modules. Everything outside the app is a stand-in; nothing is signed in to.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lanes = path.resolve(here, '../../..');                     // docs/lanes
const repo = path.resolve(lanes, '../..');
const [oldTree, newTree, ...given] = process.argv.slice(2);
if (!newTree) { console.error('Usage: node play.mjs OLD_TREE NEW_TREE [files...]'); process.exit(2); }
const trees = { old: path.resolve(oldTree), new: path.resolve(newTree) };
for (const t of Object.values(trees)) if (!fs.existsSync(path.join(t, 'bridge/start.mjs'))) { console.error(`Not a tree of the app: ${t}`); process.exit(2); }
const files = given.length ? given.map((f) => path.resolve(f))
  : [here, path.dirname(here)].flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => path.join(d, f))).sort();
if (!files.length) { console.error('No evenings found.'); process.exit(2); }
const out = path.resolve(process.env.OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'evenings-')));
if ([repo, ...Object.values(trees)].some((r) => !path.relative(r, out).startsWith('..'))) { console.error('OUT must be outside the repository and the two trees.'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });

const AT = new Date(process.env.AT || '2027-01-05T19:07:00Z').getTime();
process.env.TZ ||= 'Europe/London';                                // the same zone here as in the app
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// one copy of the rig for each tree: it reads REPO when it is loaded
const rigs = {};
for (const [side, tree] of Object.entries(trees)) {
  process.env.REPO = tree;
  rigs[side] = (await import(`${pathToFileURL(path.join(lanes, 'people-tools/rig.mjs')).href}?${side}`)).startRig;
}

const textOf = (c) => String(Array.isArray(c) ? c.map((p) => p.text ?? '').join(' ') : c ?? '');
const gotLine = (who, q) => {
  const m = q.messages?.at(-1) ?? {}, earlier = (q.messages ?? []).filter((x) => x.role !== 'system').length - 1;
  return `${who} got (${m.role}${earlier > 0 ? `, after ${earlier} earlier` : ''}${q.tools?.length ? ', may look up' : ''}): ${textOf(m.content).replace(/\s+/g, ' ').slice(0, 220)}`;
};
const WORK = /meeting|calendar|schedule|e-?mail|\bmail\b|inbox|会议|开会|日程|邮件/i;
/** The stand-in model asks Work IQ about meetings and mail (written out as text, as small models do), else echoes. */
const modelAnswer = (q, text) => (q.tools?.some((t) => t.function?.name === 'ask') && q.messages.at(-1).role === 'user' && WORK.test(text)
  ? JSON.stringify({ name: 'ask', arguments: { question: text.split('\n')[0] } }) : undefined);

/** A stand-in for OpenAI, which only echoes. */
async function openAi() {
  const asked = [], account = { out: false };
  const server = http.createServer((req, res) => {
    const body = [];
    req.on('data', (c) => body.push(c));
    req.on('end', () => {
      const json = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
      if (req.method === 'GET') return json(req.url === '/v1/models' ? { data: [{ id: 'gpt-6.3-astra' }] } : { id: req.url.split('/').pop() });
      const q = JSON.parse(Buffer.concat(body).toString() || '{}');
      asked.push(q);
      if (account.out) { res.writeHead(429, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: { message: 'You exceeded your current quota.', code: 'insufficient_quota' } })); }
      const content = `CHATGPT: ${textOf(q.messages?.at(-1)?.content).split('\n')[0]}`;
      if (!q.stream) return json({ choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }] });
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.end(`data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { asked, account, url: `http://127.0.0.1:${server.address().port}/v1`, close: () => { server.closeAllConnections(); server.close(); } };
}

/** Ports, keys, temp folders and the running clock are taken out. A time a person named (8 pm) stays. */
function normalise(s, began) {
  const zoned = new Intl.DateTimeFormat('en-GB', { timeZone: process.env.TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const now = new Set();                                                       // the minutes of the day this run has been through
  for (let t = AT - 60000; t <= AT + (Date.now() - began) + 60000; t += 60000) { const [h, m] = zoned.format(t).split(':').map(Number); now.add(h * 60 + m); }
  return s.replace(/(127\.0\.0\.1|localhost):\d+/g, '$1:<port>').replace(/\/k\/[\w-]+/g, '/k/<key>').replace(/rig-[\w-]+/g, 'rig-<temp>')
    .replace(/\b\d{1,2}:\d{2}:\d{2}\b/g, '<clock>')
    .replace(/\b(\d{1,2}):(\d{2})(\s?[AaPp]\.?[Mm]\b\.?)?/g, (all, h, m, ap) => {
      const hour = ap ? (Number(h) % 12) + (/p/i.test(ap) ? 12 : 0) : Number(h), mins = hour * 60 + Number(m);
      return now.has(mins) || (!ap && Number(h) <= 12 && now.has((mins + 720) % 1440)) ? '<now>' : all;
    })
    .replace(/[ \t]+<now>/g, ' <now>').replace(/\b\d+:\d\d(?= ago| over|前)/g, '<count>')
    .replace(/\[drawn picture: ([\w,]+)\]/g, (all, names) => `[drawn picture: ${names.split(',').sort().join(',')}]`);
}

/** The computer's page, opened when a line is first typed there. */
async function computerPage(rig, zh, errors) {
  const page = await rig.page.context().browser().newPage({ viewport: { width: 1200, height: 900 } });
  page.on('pageerror', (e) => errors.push(`computer page: ${e}`));
  const shift = AT - rig.began;
  await page.addInitScript(`{const R=Date,o=${shift};globalThis.Date=class extends R{constructor(...a){super(...(a.length?a:[R.now()+o]))}static now(){return R.now()+o}};}`);
  await page.goto(rig.base + 'panel');
  await page.locator('#chat input').waitFor({ timeout: 15000 });
  if (zh) await page.evaluate(() => document.getElementById('menu-zh')?.click());
  await sleep(800);
  return page;
}
async function typeThere(page, text) {
  const input = page.locator('#chat input');
  await input.fill(text);
  await input.press('Enter');
  const read = () => page.evaluate(() => {
    const screen = ['home', 'try', 'apps', 'things', 'connectors', 'settings'].find((id) => document.getElementById(id) && !document.getElementById(id).hidden) ?? '?';
    const chat = document.getElementById('chat');
    return { busy: Boolean(chat.querySelector('.chat-busy, .chat-spin')), text: `(screen: ${screen})\n${[...chat.querySelectorAll('.chat-top-part, .chat-ends')].filter((e) => !e.hidden).map((e) => e.innerText).join('\n').replace(/\n{2,}/g, '\n').trim()}` };
  });
  let last = '', since = Date.now();
  for (const t0 = Date.now(); Date.now() - t0 < 20000;) {
    await sleep(200);
    const now = await read();
    if (now.text !== last || now.busy) { last = now.text; since = Date.now(); } else if (Date.now() - since > 1500) break;
  }
  return last;
}

/** One evening on one tree: a list of { step, screen, page, calls, picture }. */
async function play(side, ev) {
  const setup = ev.setup ?? {}, ai = setup.ai ?? 'local', env = {}, tree = trees[side], steps = [], errors = [];
  const pictures = path.join(out, `${ev.id}.png`);
  fs.mkdirSync(pictures, { recursive: true });
  const workLog = path.join(pictures, `${side}.workiq.log`);
  fs.rmSync(workLog, { force: true });
  let cloud = null, rig = null, page = null;
  try {
    if (ai === 'chatgpt') { cloud = await openAi(); Object.assign(env, { PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up-key-0123456789', OPENAI_BASE_URL: cloud.url }); }
    if (ai === 'none') env.LLM_URL = 'http://127.0.0.1:9/v1';
    if (setup.workiq && ai !== 'chatgpt') {
      Object.assign(env, { WORK_IQ: '1', WORK_IQ_VIA: 'program', WORK_IQ_CMD: `"${process.execPath}" "${path.join(tree, 'bridge/test/fixtures/fake-workiq.mjs')}"`, FAKE_WORKIQ_LOG: workLog });
    } else if (setup.workiq) steps.push({ step: { do: 'setup' }, screen: 'Work IQ was left off: it does not go with ChatGPT.', calls: [] });
    const began = Date.now();
    rig = await rigs[side]({ name: `${ev.id}-${side}`, env, at: AT, answer: modelAnswer });
    rig.began = began;
    const api = async (route, body) => { const r = await rig.api(route, body); return r?.ok === false || r?.error ? `refused: ${r.error ?? JSON.stringify(r).slice(0, 200)}` : 'done'; };
    const notesOn = () => api('pc/kept-switch', { on: true });
    if (setup.notes) { const r = await notesOn(); if (r !== 'done') steps.push({ step: { do: 'setup' }, screen: `notes: ${r}`, calls: [] }); await rig.settle(); }
    let seen = { model: rig.asked.length, cloud: 0, work: 0 };
    const calls = () => {
      const work = fs.existsSync(workLog) ? fs.readFileSync(workLog, 'utf8').split('\n').filter(Boolean) : [];
      const list = [...rig.asked.slice(seen.model).map((q) => gotLine('model', q)), ...(cloud?.asked.slice(seen.cloud).map((q) => gotLine('ChatGPT', q)) ?? []), ...work.slice(seen.work).map((l) => `Work IQ: ${l}`)];
      seen = { model: rig.asked.length, cloud: cloud?.asked.length ?? 0, work: work.length };
      return list;
    };
    const shown = async () => { await rig.read(); return rig.screen().replace(/ — r\.png\(\) to look/, ''); };
    steps.push({ step: { do: 'start' }, screen: normalise(await shown(), began), calls: calls() });
    const wait = { still: 1200, most: 20000 };
    let n = 0;
    for (const step of ev.steps) {
      n++;
      let note = '', typed;
      try {
        if (step.do === 'say') { const got = await rig.say(step.text, { hold: true, ...wait }); if (got.startsWith('THE TAP DID NOT')) note = 'HOLDING DID NOT START THE MICROPHONE'; }
        else if (step.do === 'type') { page ??= await computerPage(rig, ev.lang === 'zh', errors); typed = await typeThere(page, step.text); await rig.settle(); }
        else if (step.do === 'tap') { await sleep(400); await rig.tap(); }
        else if (step.do === 'double_tap') { await sleep(400); await rig.doubleTap(); }
        else if (step.do === 'swipe_up') await rig.swipeUp();
        else if (step.do === 'swipe_down') await rig.swipeDown();
        else if (step.do === 'wait') { await sleep(Number(step.text) * 1000 || 0); await rig.settle(); }
        else if (step.do === 'workiq_off') { note = await api('settings', { provider: ai === 'chatgpt' ? 'openai' : 'lmstudio', workIq: false }); await sleep(31000); await rig.settle(wait); }   // the phone hears of it at its next sign of life, within half a minute
        else if (step.do === 'notes_on') { note = await notesOn(); await rig.settle(); }
        else if ((step.do === 'credit_out' || step.do === 'credit_back') && cloud) { cloud.account.out = step.do === 'credit_out'; note = 'done'; }
        else if (step.do === 'apps_switch_on') { note = await api('pc/assistant-may', { appsSeen: true, company: 'OpenAI' }); await rig.settle(); }
        else note = `UNKNOWN STEP "${step.do}"`;
      } catch (e) { note = `THE STEP FAILED: ${e.message.split('\n')[0]}`; }
      const screen = await shown();
      const png = path.join(pictures, `${n}.${side}.png`);
      await rig.png(png);
      steps.push({
        step, screen: normalise([note, screen || '(nothing on the glasses)'].filter(Boolean).join('\n'), began),
        ...(typed !== undefined ? { page: normalise(typed, began) } : {}),
        calls: calls().map((c) => normalise(c, began)),
        picture: Object.keys(await rig.page.evaluate(() => window.__glass.images)).length ? crypto.createHash('sha256').update(fs.readFileSync(png)).digest('hex') : '', png,
      });
    }
    errors.push(...rig.errors);
  } catch (e) { errors.push(`THE RUN STOPPED: ${e.message}`); } finally {
    await page?.close().catch(() => {});
    await rig?.close().catch(() => {});
    cloud?.close();
  }
  return { steps, errors };
}

const block = (s) => (s ? [s.screen, s.page !== undefined ? `-- computer page ${s.page}` : '', ...s.calls].filter(Boolean).join('\n') : '(no such step)');
const head = (s, i) => `### ${i}. ${s?.step.do ?? ''}${s?.step.text !== undefined ? ` "${s.step.text}"` : ''}${s?.step.expect ? `\nexpect: ${s.step.expect}` : ''}`;
const whole = (run) => [...run.steps.map((s, i) => `${head(s, i)}\n${block(s)}`), run.errors.length ? `### errors\n${run.errors.join('\n')}` : ''].filter(Boolean).join('\n\n') + '\n';

const summary = [];
for (const file of files) {
  let ev;
  try { ev = JSON.parse(fs.readFileSync(file, 'utf8')); if (!ev.id || !Array.isArray(ev.steps)) throw new Error('no id or no steps'); }
  catch (e) { summary.push(`${path.basename(file)}: NOT PLAYED (${e.message})`); console.log(summary.at(-1)); continue; }
  const sides = ['old', 'new'], runs = [];
  if (process.env.SERIAL) for (const s of sides) runs.push(await play(s, ev));
  else runs.push(...await Promise.all(sides.map((s) => play(s, ev))));
  const [a, b] = runs;
  fs.writeFileSync(path.join(out, `${ev.id}.old.txt`), whole(a));
  fs.writeFileSync(path.join(out, `${ev.id}.new.txt`), whole(b));
  const diffs = [], numbers = [], pictures = [];
  for (let i = 0; i < Math.max(a.steps.length, b.steps.length); i++) {
    const x = a.steps[i], y = b.steps[i];
    if (block(x) === block(y)) {
      if (x?.picture !== y?.picture) pictures.push(`${i}: ${x?.png} | ${y?.png}`);
      continue;
    }
    const digits = block(x).replace(/\d+/g, '0') === block(y).replace(/\d+/g, '0');
    if (digits) numbers.push(i);
    diffs.push(`${head(y ?? x, i)}${digits ? '\n(only numbers differ)' : ''}\n--- old\n${block(x)}\n+++ new\n${block(y)}`);
  }
  const errors = runs.flatMap((r, i) => r.errors.map((e) => `${sides[i]}: ${e}`));
  fs.writeFileSync(path.join(out, `${ev.id}.diff.txt`), [`${ev.id}: ${ev.who ?? ''}`, ...diffs, ...(pictures.length ? [`Same words, other picture bytes (often only the clock or an animation; look before counting it):\n${pictures.join('\n')}`] : []), ...(errors.length ? [`errors\n${errors.join('\n')}`] : [])].join('\n\n') + '\n');
  summary.push(`${ev.id}: ${diffs.length} of ${Math.max(a.steps.length, b.steps.length)} steps differ${numbers.length ? ` (${numbers.length} only in numbers)` : ''}${pictures.length ? `, ${pictures.length} pictures differ` : ''}${errors.length ? `, ${errors.length} errors` : ''}`);
  console.log(summary.at(-1));
}
fs.writeFileSync(path.join(out, 'summary.txt'), summary.join('\n') + '\n');
console.log(`Results: ${out}`);
