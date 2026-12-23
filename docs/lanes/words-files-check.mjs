// Which files does CanUEven keep, what of the person's words is in them, and what does "forget
// everything" do to them? Runs a COPY of bridge/ (without its keys, apps, kept things or settings) in
// a temporary folder, with HOME, TMPDIR and the XDG folders pointed at empty ones, a made-up model,
// calendar, service and Work IQ program, and prints every file that is there afterwards.
//   node docs/lanes/words-files-check.mjs [path/to/bridge] [--keep]
// The bridge/ it copies needs its node_modules (npm ci). No internet, no keys, no LM Studio.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const given = process.argv.slice(2).find((a) => !a.startsWith('--'));
const source = path.resolve(given ?? fileURLToPath(new URL('../../bridge', import.meta.url)));
const from = (f) => import(pathToFileURL(path.join(source, 'test', f)).href);
const { cleanEnv } = await from('helpers.mjs');
const { freePort } = await from('fixtures/port.mjs');
const { fakeService, fakeCalendar } = await from('fixtures/connect-servers.mjs');
const { watchEnv, readLog } = await from('fixtures/watch.mjs');
const { FILES } = await from('fixtures/fake-model.mjs');

const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'words-files-'));
const at = (...p) => path.join(root, ...p);
for (const d of ['bridge', 'home', 'tmp', 'xdg/config', 'xdg/data', 'xdg/cache', 'xdg/state', 'xdg/run', 'outside']) fs.mkdirSync(at(d), { recursive: true, mode: 0o700 });
const bridge = at('bridge');
const LEFT_OUT = new Set(['node_modules', '.env', '.bridge-token', 'apps', 'kept', 'models', '.local']);
fs.cpSync(source, bridge, { recursive: true, filter: (f) => { const r = path.relative(source, f).split(path.sep); return !LEFT_OUT.has(r[0]); } });
for (const f of ['linux-start.sh', 'mac-start.command', 'windows-start.bat']) fs.copyFileSync(path.join(source, '..', f), at(f));
fs.symlinkSync(fs.realpathSync(path.join(source, 'node_modules')), path.join(bridge, 'node_modules'), 'junction');

// ---- the person's made-up words --------------------------------------------------------------
const W = {
  question: 'Zumbrella', note: 'Quokkalane', reminder: 'Mossbeard', appRemind: 'Thimbleford', timer: 'Nutmeggle', list: 'Quincely', checklist: 'Bramblewick', steps: 'Cobbleton',
  card: 'Flintlock', talk: 'Heronsgate', paper: 'Marmalade', word: 'Xanthippe', desk: 'Larkspur', chat: 'Pennyroyal', caption: 'what is the secret',
  homeby: 'Wombatine', city: 'Reykjavik', climb: 'Vellumly', money: 'Kumquatta', kites: 'Brindlewick', fridge: 'Halloumi', plan: 'Gristmill', worktime: 'Tansywork',
  meeting: 'Larchspurry', pilot: 'Ossifrage', habit: 'Dandelionish', lasttime: 'Monstera', promise: 'Vesperine', board: 'Pibrochy', built: 'Waterglassy', page: 'Tipsheeta',
  calendar: 'Quillfeather', service: 'Lampwick', workiq: 'Maplewood', asked: 'Sorrelgate', filename: 'Gannetfile', key: 'sk-made-up-0000',
};

// ---- stand-ins -------------------------------------------------------------------------------
const APP = `app({
  start(g) { this.n = g.load('n') || 0; this.draw(g); },
  draw(g) { g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 120, align: 'center' }], words: 'Glasses: ' + this.n, bottom: 'Tap: one more' }); },
  tap(g) { this.n++; g.save('n', this.n); this.draw(g); },
});`;
const PAGE = '<!doctype html><html><head><title>Tip Sheet</title></head><body><h1>Tips</h1><script>1</script></body></html>';
const model = http.createServer((req, res) => {
  const body = [];
  req.on('data', (c) => body.push(c));
  req.on('end', () => {
    const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.url.endsWith('/api/v1/models')) return out(200, { models: [{ type: 'llm', key: 'google/gemma-3-4b', display_name: 'Gemma', loaded_instances: [{ id: 'google/gemma-3-4b' }] }] });
    if (req.url.startsWith('/v1/models')) return out(200, { data: [{ id: 'gpt-6.3-astra' }] });
    if (!req.url.startsWith('/v1/chat/completions')) return out(404, { error: 'not found' });
    const asked = JSON.parse(Buffer.concat(body).toString()), all = JSON.stringify(asked.messages);
    let content = `The model says: noted, ${W.asked}.`;
    if (/CANNOT:/.test(all) && /g\.draw|g\.show/.test(all)) content = `NAME: Water Count\nABOUT: Counts ${W.built}\n\`\`\`js\n${APP}\n\`\`\``;
    else if (/<!doctype|HTML/i.test(String(asked.messages[0]?.content))) content = PAGE;
    const ask = asked.tools?.find((t) => /ask/.test(t.function?.name)) && !asked.messages.some((m) => m.role === 'tool');
    const calls = ask ? [{ index: 0, id: 'c1', type: 'function', function: { name: asked.tools.find((t) => /ask/.test(t.function.name)).function.name, arguments: JSON.stringify({ question: `when is ${W.workiq}` }) } }] : undefined;
    const message = calls ? { role: 'assistant', content: '', tool_calls: calls } : { role: 'assistant', content };
    if (!asked.stream) return out(200, { choices: [{ message, finish_reason: calls ? 'tool_calls' : 'stop' }] });
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.end(`data: ${JSON.stringify({ choices: [{ delta: message, finish_reason: calls ? 'tool_calls' : 'stop' }] })}\n\ndata: [DONE]\n\n`);
  });
});
const lmUrl = await new Promise((r) => model.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${model.address().port}`)));
const service = await fakeService({ twist: { call: (m, res, answer) => answer({ content: [{ type: 'text', text: `Buy ${W.service}` }] }) } });
const day = new Date(Date.now() + 86400000).toISOString().slice(0, 10).replaceAll('-', '');
const calendar = await fakeCalendar(() => [200, { 'Content-Type': 'text/calendar' }, `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:1\r\nDTSTART:${day}T160000\r\nDTEND:${day}T170000\r\nSUMMARY:${W.calendar} dentist\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`]);

// ---- the app under test ----------------------------------------------------------------------
const port = await freePort();
const said = at('outside', 'said.txt'), watched = at('outside', 'watched.jsonl'), say = at('outside', 'say.mjs');
fs.writeFileSync(say, `import fs from 'node:fs'; process.stdout.write(fs.readFileSync(${JSON.stringify(said)}, 'utf8'));\n`);
const env = cleanEnv({
  PORT: String(port), HOST: '127.0.0.1', OPEN_BROWSER: '0', OWN_WINDOW: '0', START_LM_STUDIO: '0', LLM_URL: `${lmUrl}/v1`, OPENAI_BASE_URL: `${lmUrl}/v1`,
  HOME: at('home'), USERPROFILE: at('home'), TMPDIR: at('tmp'), TEMP: at('tmp'), TMP: at('tmp'),
  XDG_CONFIG_HOME: at('xdg/config'), XDG_DATA_HOME: at('xdg/data'), XDG_CACHE_HOME: at('xdg/cache'), XDG_STATE_HOME: at('xdg/state'), XDG_RUNTIME_DIR: at('xdg/run'),
  STT_CMD: `"${process.execPath}" "${say}"`,
  ...watchEnv(watched, Object.values(W)),
});
let app, key = '', printed = '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function start({ hooks = [], extra = {} } = {}) {
  const set = Object.fromEntries(Object.entries({ ...env, ...extra }).filter(([, v]) => v !== undefined));
  app = spawn(process.execPath, [...hooks.flatMap((f) => ['--import', pathToFileURL(path.join(bridge, 'test', 'fixtures', f)).href]), path.join(bridge, 'start.mjs')], { env: set, cwd: bridge, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const s of [app.stdout, app.stderr]) s.setEncoding('utf8').on('data', (t) => { printed += t; });
  for (let i = 0; i < 600; i++, await sleep(50)) {
    if (app.exitCode !== null) throw new Error(printed.slice(-1500));
    try { key = fs.readFileSync(path.join(bridge, '.bridge-token'), 'utf8').trim(); if ((await call('pc')).status === 200) return; } catch { /* not yet */ }
  }
  throw new Error('not up');
}
async function stop() { if (app.exitCode !== null) return; const gone = new Promise((r) => app.once('exit', r)); app.kill(); await gone; }
function call(route, body, { phone = false, raw } = {}) {
  const host = phone ? `192.168.1.20:${port}` : `localhost:${port}`;
  const bytes = raw ?? (body === undefined ? undefined : Buffer.from(JSON.stringify(body)));
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method: bytes === undefined ? 'GET' : 'POST', path: `/k/${key}/${route}`,
      headers: { Host: host, ...(bytes === undefined ? {} : { 'Content-Type': raw ? 'application/octet-stream' : 'application/json', 'Content-Length': bytes.length, Origin: `http://${host}` }) } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => { const text = Buffer.concat(parts).toString(); let json = null; try { json = JSON.parse(text.trim().split('\n').at(-1)); } catch { try { json = JSON.parse(text); } catch {} } resolve({ status: res.statusCode, text, json }); });
    });
    r.on('error', reject);
    r.setTimeout(20000, () => r.destroy(new Error(`${route}: no answer`)));
    r.end(bytes);
  });
}
const notes = [];
/** One thing done. What did not work is noted, not fatal: the report says what was not reached. */
async function go(route, body, opts) {
  const r = await call(route, body, opts).catch((e) => ({ status: 0, text: e.message }));
  if (r.status !== 200 || r.json?.error || r.json?.ok === false) notes.push(`${route} ${JSON.stringify(body)?.slice(0, 70) ?? ''} -> ${r.status} ${r.text.slice(0, 160)}`);
  return r.json ?? {};
}
const ask = async (text, opts) => {
  const got = await go('ask-text?stream=live', { text }, opts ?? { phone: true });
  console.log(`  ${JSON.stringify(text).slice(0, 70)} -> ${got.tool?.kind ?? ''} ${JSON.stringify(got.reply ?? '').slice(0, 90)}`);
  return got;
};
const sound = (s) => { const b = Buffer.alloc(32000 * s); for (let i = 0; i < b.length / 2; i++) b.writeInt16LE(Math.round(Math.sin(i / 6) * 9000 * (i % 8000 < 6000 ? 1 : 0.02)), i * 2); return b; };

// ---- looking ---------------------------------------------------------------------------------
const CODE = new Set();                      // what was there before the first start: the program itself
function walk(dir = root) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(dir, e.name);
    if (e.isSymbolicLink()) return [];
    return e.isDirectory() ? walk(f) : [f];
  });
}
function snap() {
  return new Map(walk().filter((f) => !f.startsWith(at('outside'))).map((f) => {
    let data; try { data = fs.readFileSync(f); } catch { data = Buffer.from('(cannot be read)'); }
    return [path.relative(root, f), { hash: crypto.createHash('sha1').update(data).digest('hex'), data, mode: (fs.statSync(f).mode & 0o777).toString(8) }];
  }));
}
const before = snap(); for (const k of before.keys()) CODE.add(k);
const ever = new Set();
const look = () => { for (const [k, v] of snap()) if (!CODE.has(k) || before.get(k).hash !== v.hash) ever.add(k); };
const words = (data) => Object.entries(W).filter(([, w]) => data.includes(w)).map(([k]) => k);
function report(title, files) {
  console.log(`\n==== ${title}`);
  for (const [k, v] of files) if (!CODE.has(k) || before.get(k).hash !== v.hash) console.log(`${k}  [${v.mode}, ${v.data.length} B]  words: ${words(v.data).join(' ') || '-'}`);
}

try {
  await start();
  // settings, with a made-up key that stays saved
  await go('settings', { provider: 'openai', apiKey: W.key, model: 'gpt-6.3-astra', cloudOk: true });
  await go('settings', { provider: 'lmstudio' });
  await go('pc/kept-switch', { on: true });
  console.log('asking');
  await ask(`Tell me about ${W.question}`);
  let r = await ask(`Remember that I parked at ${W.note}`); if (r.tool?.id) await go('do/kept-yes', { id: r.tool.id }, { phone: true });
  r = await ask(`Remind me on Friday at nine to call ${W.reminder}`); if (r.tool?.id) await go('do/reminders-yes', { id: r.tool.id }, { phone: true });
  await ask(`Set a timer for ten minutes for ${W.timer}`);
  await ask(`Set another timer for five minutes`);
  await ask(`Remind me in an hour to call ${W.timer}`);
  await ask(`Shopping list with ${W.list}, eggs and bread`);
  await ask(`Make a checklist: ${W.checklist}, passport and keys`);
  await ask(`Walk me through how to make ${W.steps} soup`);
  await go('pc/cards-save', { title: 'Birds', text: `${W.card} = a lock` });
  await go('pc/stage-save', { title: 'My talk', text: `- say ${W.talk}`, kind: 'points', minutes: 5 });
  await go('pc/papers-paste', { name: 'Lease', text: `The rent for ${W.paper} Cottage is due on the third of each month.` });
  await go(`pc/papers-add?name=${W.filename}.txt`, null, { raw: Buffer.from(`The notice period at ${W.paper} is two months.`) });
  await ask('In my papers, when is the rent due?');
  await go('pc/words', { add: W.word, heard: 'zan tippy' });
  await go('pc/assistant-may', { id: 'own:papers', on: false });
  await go('pc/assistant-may', { id: 'own:papers', on: true });
  r = await ask(`Draft a message to ${W.desk} saying I will be late`);
  look();

  console.log('connectors');
  await go('pc/connect-calendar', { address: calendar.address, name: 'Home' });
  await go('pc/connect-service', { address: service.address, name: 'Notes box', key: 'made-up-service-key' });
  await ask('What is on my calendar tomorrow?');
  await ask('Ask Notes box for the lamp task');
  await ask('Brief me for tomorrow');
  look();

  console.log('apps that hear a sentence');
  for (const s of [`I need 45 minutes for the ${W.homeby}`, 'I leave at 5:30 today', `Can I call ${W.city} now?`, 'We have to leave at 6:30', `I have to grade 30 ${W.climb} essays`,
    `I spent 12 on ${W.money}`, `${W.kites} owes me the slides`, `I put ${W.fridge} in the fridge`, `Plan ${W.plan} for 30 minutes`, `Start working on ${W.worktime}`,
    `Note for my next meeting: bring ${W.meeting}`, `My meeting has 2 points ${W.pilot} and budget`, `I just read ${W.habit}`, `I watered the ${W.lasttime}`, `I promised ${W.promise} a map`,
    `Add ${W.board} to my day board`]) await ask(s);
  look();

  console.log('every included app opened');
  const apps = (await go('pc/glassapps')).apps ?? [];
  for (const a of apps) {
    const run = await go('do/app-open', { id: a.id, lang: 'en' }, { phone: true });
    if (!run.view) continue;
    let v = run.view;
    const t = await go('do/app-touch', { s: v.id, n: v.n, what: 'tap', seen: 2000, lang: 'en' }, { phone: true });
    await go('do/app-close', { s: (t.view ?? v).id }, { phone: true });
  }
  console.log(`  ${apps.length} included apps`);
  const wish = await ask(`Make me an app that counts ${W.built} and draws a wave`);
  if (wish.tool?.id) for (let i = 0; i < 100; i++) { const n = await go(`do/builder-news?id=${wish.tool.id}`, undefined, { phone: true }); if (n.state === 'ready' || n.state === 'failed') break; await sleep(100); }
  const made = ((await go('pc/glassapps')).apps ?? []).find((a) => a.name === 'Water Count');
  if (made) {
    const run = await go('do/app-open', { id: made.id, lang: 'en' }, { phone: true });
    if (run.view) await go('do/app-touch', { s: run.view.id, n: run.view.n, what: 'tap', seen: 2000, lang: 'en' }, { phone: true });
  } else notes.push('the glasses app was not built');
  await go('apps', { request: `A tip sheet page about ${W.page}` });
  await sleep(1500);
  const own = (await go('pc/own-apps')).apps?.find((a) => /tip/i.test(a.name));
  if (own) { await go('pc/own-apps-change', { id: own.id, request: `bigger letters, ${W.page}` }); await sleep(1500); }
  if (made) { await go('pc/own-apps-change', { id: made.id, request: `count by two, ${W.built}` }); await sleep(1500); }
  look();

  console.log('chat on the computer, shortcut');
  await go('chat');
  await go('chat/say', { text: `how do I keep a note about ${W.chat}?`, language: 'en' });
  await go('chat/say', { text: `remember that the spare key is under ${W.chat}`, language: 'en' });
  await go('pc/shortcut', { do: 'make' });
  look();

  console.log('captions, listening along, interpreter (the built-in hearing, with a made-up speech model)');
  const models = path.join(bridge, 'models', 'sensevoice-small');
  fs.mkdirSync(models, { recursive: true });
  for (const f of FILES) fs.writeFileSync(path.join(models, f.name), f.text);
  for (const f of walk(path.join(bridge, 'models'))) { CODE.add(path.relative(root, f)); before.set(path.relative(root, f), { hash: crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex') }); }
  await stop();
  await start({ hooks: ['fake-speech-hook.mjs', 'fake-transformers-hook.mjs'], extra: { STT_CMD: undefined, BETTER_HEARING: '1', FAKE_SPEECH: 'what is the secret', FAKE_SPEECH_FROM: 'http://127.0.0.1:9' } });
  await go('do/captions-hear?lang=en', null, { phone: true, raw: sound(2) });
  await go('do/captions-missed', { text: `${W.question} said the other person` }, { phone: true });
  await go('do/interpret-hear?mine=en&them=es&side=them', null, { phone: true, raw: sound(2) });
  await go('do/interpret-say', { text: `where is ${W.question}`, from: 'en', to: 'es' }, { phone: true });
  await go('ask-audio?stream=live', null, { phone: true, raw: sound(2) });
  await stop();
  await start();
  fs.writeFileSync(said, `what is ${W.question}`);
  await go('ask-audio?stream=live', null, { phone: true, raw: sound(2) });
  look();

  console.log('Work IQ on');
  await stop();
  await start({ extra: { WORK_IQ: '1', WORK_IQ_VIA: 'program', WORK_IQ_CMD: `"${process.execPath}" "${path.join(bridge, 'test', 'fixtures', 'fake-workiq.mjs')}"` } });
  await ask(`When is my ${W.workiq} meeting?`, { phone: false });
  const again = ((await go('pc/glassapps')).apps ?? []);
  for (const a of again.filter((x) => /habits|home-by|water/i.test(`${x.id} ${x.name}`))) await go('do/app-open', { id: a.id, lang: 'en' });
  look();
  console.log('Work IQ off again');
  await stop();
  await start();

  look();
  const kept = snap();
  report('files before "forget everything"', kept);
  console.log('\n==== what is in them');
  for (const [k, v] of kept) if ((!CODE.has(k)) && !/^bridge\/(test|models)\//.test(k)) console.log(`--- ${k}\n${v.data.toString().replaceAll(W.key, '<the made-up key>').replace(/OPENAI_API_KEY=.*/, 'OPENAI_API_KEY=<made up>').slice(0, /data\.json|kept|allowed|workiq/.test(k) ? 500 : 200).replaceAll(key, '<bridge key>')}`);

  console.log('\nsaying "forget everything"');
  console.log((await ask('Forget everything')).reply);
  await go('do/app-forget', {}, { phone: true });
  await sleep(500);
  const after = snap();
  console.log('\n==== what "forget everything" did');
  for (const k of new Set([...kept.keys(), ...after.keys()])) {
    const a = kept.get(k), b = after.get(k);
    if (!b) console.log(`gone     ${k}`); else if (!a) console.log(`appeared ${k}  words: ${words(b.data).join(' ') || '-'}`); else if (a.hash !== b.hash) console.log(`changed  ${k}  words now: ${words(b.data).join(' ') || '-'}; lost: ${words(a.data).filter((w) => !words(b.data).includes(w)).join(' ') || '-'}`);
  }
  report('files after "forget everything" and a stop', (await stop(), snap()));
  const log = readLog(watched);
  const writes = [...new Set(log.filter((e) => e.did === 'write').map((e) => String(e.file)))];
  const shape = (f) => path.relative(root, f).replace(/[0-9a-f]{8}-[0-9a-f-]{27}|[0-9a-f]{12,}/g, '#').replace(/\.\d+\.new$/, '.<pid>.new');
  console.log('\n==== every path written at any time (also files that are gone again)');
  for (const f of [...new Set(writes.map(shape))].sort()) console.log(f);
  console.log('\n==== writes that held words and are gone again');
  for (const f of [...new Set(log.filter((e) => e.did === 'write' && e.marks?.length && !fs.existsSync(e.file)).map((e) => `${shape(e.file)}: ${Object.entries(W).filter(([, w]) => e.marks.includes(w)).map(([k]) => k).join(' ')}`))]) console.log(f);
  const never = Object.entries(W).filter(([, w]) => ![...after.values()].some((v) => v.data.includes(w))).map(([k]) => k);
  console.log(`\nwords in no file at the end: ${never.join(' ')}\nwords printed in the start window: ${words(Buffer.from(printed)).join(' ') || '-'}`);
  console.log(`\n==== did not work\n${notes.join('\n') || 'nothing'}`);
} finally {
  if (app && app.exitCode === null) app.kill('SIGKILL');
  model.close(); model.closeAllConnections();
  await Promise.resolve(service.close?.()).catch(() => {});
  await Promise.resolve(calendar.close?.()).catch(() => {});
  if (process.argv.includes('--keep')) console.log(`kept: ${root}`);
  else fs.rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}
