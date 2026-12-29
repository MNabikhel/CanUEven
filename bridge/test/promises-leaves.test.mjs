// What leaves the computer, and what does not, when a cloud service answers (docs/security.md, "What travels where"
// and "What leaves the computer"). The service is a stand-in; the bridge is the real one, watched from outside.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { watched, fakeModel } from './fixtures/watch.mjs';

const KEY = 'sk-made-up-Schluesselbart';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, holds) => { for (const end = Date.now() + 15000; !(await holds()); await wait(20)) if (Date.now() > end) throw new Error(`It did not happen: ${what}`); };
const onPc = { from: 'computer', headers: { 'Content-Type': 'application/json' } }, js = { headers: { 'Content-Type': 'application/json' } };
const JPEG = `data:image/jpeg;base64,/9j/${Buffer.from('a made-up picture '.repeat(20)).toString('base64').replace(/=+$/, '')}`;

/** A cloud service: fakeModel(), with a door in front that keeps each request whole, its headers too. */
async function service(t, answer) {
  const model = await fakeModel(answer), got = [];
  const door = http.createServer(async (req, res) => {
    const parts = []; for await (const c of req) parts.push(c);
    const body = Buffer.concat(parts); got.push({ method: req.method, url: req.url, headers: req.headers, body: body.toString('latin1') });
    http.request({ host: '127.0.0.1', port: model.port, method: req.method, path: req.url, headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); }).end(body);
  });
  await new Promise((r) => door.listen(0, '127.0.0.1', r));
  t.after(() => { door.closeAllConnections(); door.close(); model.close(); });
  return { got, asked: model.asked, has: model.got, url: `http://127.0.0.1:${door.address().port}/v1` };
}
const choose = async (w, more) => { const r = await w.post('settings', { model: 'made-up/model', cloudOk: true, ...more }, onPc); assert.equal(r.status, 200, r.text); };

test('from LM Studio to a cloud service and through a new start: what stays, stays', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'leaves-')); const running = [];
  // Windows does not remove a folder that a running app still uses: first the app, then the folder
  t.after(async () => { for (const b of running) await b.stop(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
  const MINE = { paper: 'Quittenbart', note: 'Hagelzucker', card: 'Mondfalter', talk: 'Birkenrinde', word: 'Zwetschgenbaum' }, EARLIER = 'Quastelhof', marks = [...Object.values(MINE), EARLIER, 'Schluesselbart'];
  const far = await service(t), start = async () => { const b = await watched(t, { dir, marks, env: { OPENAI_BASE_URL: far.url }, heard: 'what comes after three' }); running.push(b); return b; };
  const w = await start(), put = async (route, body) => { const r = await w.post(`pc/${route}`, body, onPc); assert.equal(r.status, 200, `${route}: ${r.text}`); };

  // before: LM Studio answers; things are kept, a conversation is going on, a picture is held, a practice talk is open
  await put('papers-paste', { name: 'Lease', text: `Dogs need the permission of ${MINE.paper}.\n\nThe gate closes at ten.` });
  await put('kept-switch', { on: true }); await put('kept-save', { text: `My locker is beside ${MINE.note}` });
  await put('cards-save', { title: 'Trees', text: `ash = ${MINE.card}\noak = Eiche` });
  await put('stage-save', { title: 'Garden', kind: 'points', text: `Greet ${MINE.talk}\nSay goodbye` });
  await put('words', { add: MINE.word, heard: 'sweat again bomb' });
  await w.ask(`Who built ${EARLIER}?`); assert.ok(w.model.got(EARLIER));
  const { since } = (await w.ask('Let me practise telling my boss about the budget')).tool; assert.ok(since);
  assert.ok((await w.post('do/photo', { picture: JPEG, lang: 'en' }, js)).json.id); assert.ok((await w.get('do/photo')).json.id, 'the picture is held');
  assert.equal(far.got.length, 0, 'nobody asks a service that was not chosen');

  await choose(w, { provider: 'openai', apiKey: KEY });
  assert.equal((await w.get('do/photo')).json.id, 0, 'the picture is forgotten');
  const near = w.model.asked.length, phone = [];
  const use = async (b) => {
    const say = async (text) => { const r = await b.ask(text); phone.push(JSON.stringify(r)); return r; };
    await say('and why?');
    assert.match(JSON.stringify(await say('In my papers, can I have a dog?')), /Quittenbart/, 'CanUEven finds the sentence itself');
    await say('Tell me more about that');
    assert.match(JSON.stringify(await say('What do I know about my locker?')), /Hagelzucker/); await say('Tell me more about that');
    await say('Practise my flash cards'); await say('Show my talk'); await say('Write a short poem about trees');
    const heard = await b.listen(); assert.equal(heard.heard, 'what comes after three'); phone.push(JSON.stringify(heard));
    // an old practice talk and an old quiz on the phone's page
    const old = { about: EARLIER, lang: 'en', since };
    for (const r of [await b.post('do/practice-reply', { ...old, role: 'the boss', talk: [{ me: EARLIER }] }, js), await b.post('do/practice-end', { ...old, lines: [EARLIER] }, js), await b.post('do/quiz-more', { ...old, not: [EARLIER] }, js)]) assert.match(r.json?.over ?? '', /settings were changed|started again/i, r.text);
    for (const route of ['', 'health', 'do/kept', 'settings', 'pc/health']) phone.push((await b.get(route)).text);
  };
  await use(w);
  assert.ok((await w.get('settings', { from: 'computer' })).text.includes('ends in ...bart'), 'the computer shows the last four characters'); assert.ok(!(await w.get('settings', { from: 'computer' })).text.includes('Schluesselbart'));
  await w.stop();
  const again = await start(); await use(again);

  const words = far.got.map((r) => r.body).join('\n');
  assert.ok(far.asked.some((a) => /short poem/.test(JSON.stringify(a))), 'the service did answer');
  assert.deepEqual([...Object.values(MINE), EARLIER].filter((m) => far.has(m)), [], 'none of it reached the service');
  assert.doesNotMatch(words, /RIFF|WAVE|input_audio|image_url|a made-up picture/); assert.ok(!words.includes(JPEG.slice(30, 60)));
  assert.ok(far.got.every((r) => /^application\/json|^$/.test(r.headers['content-type'] ?? '')), 'text only: no sound, no file');
  assert.equal(w.model.asked.length, near, 'LM Studio is not asked meanwhile'); assert.equal(again.model.asked.length, 0);
  // the question whether the model is there: the key and the model's name, and that is all
  const checks = far.got.filter((r) => r.url.startsWith('/v1/models')); assert.ok(checks.length);
  for (const r of checks) assert.deepEqual([r.method, r.headers.authorization, r.url, r.body], ['GET', `Bearer ${KEY}`, '/v1/models/made-up%2Fmodel', '']);
  // the key: in one file, and nowhere else
  assert.doesNotMatch(phone.join(), /Schluesselbart|\.\.\.bart/, 'the phone gets nothing of the key');
  for (const b of [w, again]) {
    b.stays('Schluesselbart', { in: ['.env'], also: [far.url] });
    assert.ok(b.programs().length, 'the speech program was started'); assert.ok(b.programs().every((p) => !p.keys?.some((k) => /API_KEY|BRIDGE_TOKEN/.test(k))));
    // the sound was in a file while that program read it
    const sounds = b.writes().map((e) => e.file).filter((f) => f.endsWith('.wav')); assert.ok(sounds.length); assert.deepEqual(sounds.filter((f) => fs.existsSync(f)), []);
  }
  if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(dir, '.env')).mode & 0o777, 0o600);
  // and back: what the service was asked is not told to LM Studio either
  await choose(again, { provider: 'lmstudio' }); const before = far.got.length;
  await again.ask('and why?'); assert.equal(again.model.asked.length > 0, true); assert.doesNotMatch(JSON.stringify(again.model.asked), /short poem/); assert.equal(far.got.length, before);
});

test('the date and time go along only with a question about them; of a long talk only the last few questions', async (t) => {
  const far = await service(t), w = await watched(t, { env: { PROVIDER: 'openai', OPENAI_API_KEY: KEY, OPENAI_BASE_URL: far.url, LLM_MODEL: 'made-up/model' } });
  const last = () => JSON.stringify(far.asked.at(-1)), date = /Now it is|\b20\d\d\b/;
  await w.ask('Who invented the zip on Wintergarten jackets?'); assert.doesNotMatch(last(), date);
  // whether the model is there is asked about once a minute, however often a screen asks CanUEven
  for (let i = 0; i < 6; i++) { assert.equal((await w.get('health')).status, 200); await w.get('health', { from: 'computer' }); }
  assert.equal(far.got.filter((r) => r.url.startsWith('/v1/models')).length, 1);
  await w.ask('What is worth seeing in the sky tonight?'); assert.match(last(), date);
  for (const n of ['one', 'two', 'three', 'four', 'five']) await w.ask(`Tell me a story about number ${n}`);
  assert.match(last(), /number four/); assert.doesNotMatch(last(), /Wintergarten/);
});

// "What do you send to Anthropic?" was itself sent to Anthropic
test('what goes where is answered on this computer, on the glasses and in the chat, whoever answers', async (t) => {
  const far = await service(t), web = { id: 'todoist', name: 'Todoist', kind: 'web', made: 1, secret: { address: 'https://todoist.example/mcp' } };
  const ASKED = ['What do you send to Anthropic?', 'Do you send my questions to OpenAI?', 'Does anything leave this computer?', '你会把什么发给 Anthropic？', '有内容会离开这台电脑吗？'];
  const openai = { PROVIDER: 'openai', OPENAI_API_KEY: KEY, OPENAI_BASE_URL: far.url, LLM_MODEL: 'made-up/model' }, claude = { ANTHROPIC_API_KEY: KEY, ANTHROPIC_BASE_URL: far.url.replace('/v1', '') };
  const iq = { WORK_IQ: '1', WORK_IQ_VIA: 'program', WORK_IQ_CMD: `"${process.execPath}" "${fileURLToPath(new URL('./fixtures/fake-workiq.mjs', import.meta.url))}"` };
  // [settings, connected services, what both have to say, what neither may]
  for (const [env, list, says, never] of [
    [{}, [], /on your computer|on this computer|电脑/, /go to (?:OpenAI|Anthropic)|Todoist|Microsoft/],
    [{ LLM_URL: far.url.replace('127.0.0.1', '192.168.254.254') }, [], /your (?:own )?network|网/, /only to the model on your computer|answered on this computer/i],
    [openai, [web], /OpenAI[^]*Todoist/, /only to the model|answered on this computer/i],
    [{ PROVIDER: 'anthropic', LLM_MODEL: 'made-up', ...claude }, [], /Anthropic/, /only to the model|answered on this computer/i],
    [{ PROVIDER: 'copilot', COPILOT_REQUESTS_KEY: 'github_pat_made_up', COPILOT_TEST_URL: far.url.replace('/v1', '') }, [], /GitHub/, /only to the model|answered on this computer/i],
    [{ BUILD_PROVIDER: 'anthropic', BUILD_MODEL: 'made-up', ...claude }, [], /(?:App wishes go to|应用的要求会发送给) Anthropic/, /OpenAI/],
    [iq, [web], /Todoist[^]*Microsoft 365|Microsoft 365[^]*Todoist/, /only to the model|answered on this computer/i],
  ]) {
    const w = await watched(t, { env, before: (dir) => { fs.mkdirSync(path.join(dir, 'kept'), { recursive: true }); fs.writeFileSync(path.join(dir, 'kept', 'connectors.json'), JSON.stringify({ list })); } });
    const pc = { from: 'computer', headers: { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' } }, posts = () => far.got.filter((r) => r.method === 'POST').length + w.model.asked.length + w.model.refused.length, before = posts();
    for (const text of ASKED) {
      const { reply } = await w.ask(text, pc), chat = await w.post('chat/say', { text, language: /[\u3400-\u9fff]/.test(text) ? 'zh' : 'en', at: { screen: 'home' } }, pc), { line } = JSON.parse(chat.text.trim().split('\n').at(-1));
      for (const said of [reply, line.text]) { assert.match(said, says, text); assert.doesNotMatch(said, never, text); }
    }
    assert.equal(posts(), before, 'no question went to any model');
  }
  // a question about such a company is an ordinary one
  const w = await watched(t, { env: openai }), n = far.asked.length; assert.equal((await w.ask('What does Anthropic do?')).reply, 'Four.'); assert.equal(far.asked.length, n + 1);
});

// A BREACH, found with this check: answer() in server.mjs takes the settings when a question's turn comes, not when it
// was asked. What a feature asks (ctx.write) is held back in the same case. Take the todo away with the repair.
test('a question that was asked of LM Studio, and waits, does not go to the cloud service chosen meanwhile', async (t) => {
  const far = await service(t); let go; const held = new Promise((r) => { go = r; });
  const w = await watched(t, { marks: ['Quastelhof'], env: { OPENAI_BASE_URL: far.url }, answer: async (q) => { if (/first/.test(q)) await held; return 'Four.'; } });
  const first = w.ask('What was the first bridge?'); await until('the first question is being answered', () => w.model.asked.length);
  const second = w.ask('Who built Quastelhof?'); await wait(300);
  await choose(w, { provider: 'openai', apiKey: KEY }); go(); await Promise.all([first, second]);
  assert.ok(!far.has('Quastelhof'), 'it was asked of LM Studio');
});

test('what waits its turn goes to LM Studio once that was chosen, and what was asked of LM Studio is held back from a cloud service', async (t) => {
  // cloud: the request that is held is one the cloud service has; near: one that LM Studio has
  for (const toCloud of [false, true]) {
    let go; const held = new Promise((r) => { go = r; }), answer = async (q) => { if (/first/.test(q)) await held; return 'Kite\nMap\nSalt\nTea'; };
    const far = await service(t, answer), w = await watched(t, { marks: ['Quastelhof'], answer, env: { OPENAI_BASE_URL: far.url, ...(toCloud ? {} : { PROVIDER: 'openai', OPENAI_API_KEY: KEY, LLM_MODEL: 'made-up/model' }) } });
    const asked = () => (toCloud ? w.model.asked : far.asked).length;
    const first = w.ask('What was the first bridge?'); await until('the first question is being answered', asked);
    const second = w.ask('Make a packing list for a trip to Quastelhof', { headers: { 'X-Tools': Buffer.from('{}').toString('base64') } }); await wait(300);
    await choose(w, toCloud ? { provider: 'openai', apiKey: KEY } : { provider: 'lmstudio' }); go(); await Promise.all([first, second]);
    assert.ok(!far.has('Quastelhof'), toCloud ? 'it was asked of LM Studio' : 'the cloud service is not chosen any more');
    if (!toCloud) assert.ok(w.model.got('Quastelhof'), 'LM Studio writes it');
  }
});
