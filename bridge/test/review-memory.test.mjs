// A second look at the memory's promises before release. Each test fails now and should pass once repaired. Made-up data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { watched, filesUnder } from './fixtures/watch.mjs';
import * as store from '../memory/store.mjs';
import { isSecret } from '../memory/secrets.mjs';
import { notToKeep, isMemoryOrder } from '../memory/sentences.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';

const json = { 'Content-Type': 'application/json' };
const pc = (w, route, body) => w.post(`pc/${route}`, body, { from: 'computer', headers: json });
const kept = (dir) => path.join(dir, 'kept');
const onDisk = (dir) => filesUnder(path.join(kept(dir), 'memory')).map((f) => fs.readFileSync(f, 'utf8')).join('');
const on = (...said) => (dir) => { store.setSettings(kept(dir), { on: true }); for (const s of said) store.add(kept(dir), { said: s }); };
const lines = async (w) => (await w.get('pc/memory', { from: 'computer' })).json.lines;
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const until = async (is) => { for (const end = Date.now() + 15000; !is();) { if (Date.now() > end) throw new Error(`waited too long: ${is}`); await sleep(20); } };

test('everyday sentences with a password, code or card number are not written down', () => {
  const missed = ["The alarm's 4471", "The key safe number's 4471", 'The number for my bank card is 4471', '4471 opens the garage', 'The garage is 4471', 'The bike lock is 4471',
    'To get into the office type 4471', 'The number to get in is 4471', 'My card ends 4471 and the three digits are 882', 'My card is 4111, 1111, 1111, 1111', 'My card is 4111/1111/1111/1111',
    "My mother's maiden name is Quill", 'My memorable word is pumpkin', 'The secret answer is Rover', 'I always use tiger123 to log in', 'My Netflix login is Sunshine2024!',
    'The seed words are apple river stone moon', 'My backup codes are 8841 2231 and 9913 0042', 'My passw0rd is tiger',
    '无线网是lanma2024', 'WiFi是 lanma88888', '大门4471', '车库是4471', '锁是四四七一', '支付宝支付是123456', '开机是2580', '我的登录是tiger123', '报警器的数字是4471'].filter((s) => !isSecret(s));
  assert.deepEqual(missed, []);
});

test('harmless everyday sentences are not left out', () => {
  const out = ['I put a pin in the map for Friday', 'The safety code of conduct was updated in 2024', 'I bought a combination oven for 450 euros', 'I need to change my password tomorrow',
    'The secret key to good bread is time', '进门左转走300米就是洗手间', '保险柜是2019年买的', '我的护照2030年到期', '我提款了300块'].filter((s) => isSecret(s));
  assert.deepEqual(out, []);
});

test('other plain ways of saying "do not keep this" are obeyed', () => {
  const kept_ = ["Please don't remember any of this", "Don't write this down", 'Do not store this', 'Keep this between us, I am leaving', 'Forget I said that', 'Forget everything', 'Delete my history', 'Stop saving what I say',
    '这个不要记', '不要记录', '别把这个记下来', '这话别记', '把刚才说的删了'].filter((s) => !notToKeep(s) && !isMemoryOrder(s));
  assert.deepEqual(kept_, []);
});

test('a line deleted while its question is being answered is not written back in that answer', async (t) => {
  let go; const gate = new Promise((r) => { go = r; });
  const w = await watched(t, { marks: ['Kupferdachs'], answer: async () => { await gate; return 'Buy your Kupferdachs size.'; }, before: on('My shoes are 43, the Kupferdachs pair') });
  const asked = w.ask('What size should I buy?');
  await until(() => w.model.asked.length === 1);
  await pc(w, 'memory-delete', { id: (await lines(w))[0].id });
  go(); await asked;
  assert.equal(onDisk(w.dir).includes('Kupferdachs'), false);
});

test('a deleted line is not left in the answer to a follow-up question of the same conversation', async (t) => {
  const w = await watched(t, { marks: ['Quistelhorn'], before: on(), answer: (q) => (q.includes('again') ? 'It is Quistelhorn.' : 'Nice.') });
  await w.ask('My boat is called Quistelhorn');
  await w.ask('Say its name again');
  await pc(w, 'memory-delete', { id: (await lines(w)).find((l) => l.said.includes('Quistelhorn')).id });
  assert.equal(onDisk(w.dir).includes('Quistelhorn'), false);
});

test('"remember that ..." said together with another order does not hand the note to a model', async (t) => {
  const w = await watched(t, { marks: ['Dohlenstieg'], before: (dir) => { on()(dir); fs.writeFileSync(path.join(kept(dir), 'remembered.json'), JSON.stringify({ on: true, items: [] })); } });
  const first = await w.ask('Remember that my shoes are 43, the Dohlenstieg pair, and set a timer for five minutes', { headers: { 'X-Tools': Buffer.from('{}').toString('base64') } });
  assert.match(JSON.stringify(first.tool), /"keep".*Dohlenstieg|Dohlenstieg.*"keep"/, `it has to be taken as a note: ${JSON.stringify(first.tool)}`);
  await w.ask('What size should I buy?');
  assert.equal(w.model.got('Dohlenstieg'), false);
});

test('with LOG_TEXT=1 an answer that repeats a remembered line is not printed', async (t) => {
  const w = await watched(t, { marks: ['Lerchensporn'], env: { LOG_TEXT: '1' }, before: on('My shoes are 43, the Lerchensporn pair'), answer: 'Buy your Lerchensporn size.' });
  await w.ask('What size should I buy?');
  await sleep(200);
  assert.equal(w.printed().includes('Lerchensporn'), false);
});

test('while Work IQ is on, "forget what I said about ..." does not show the remembered lines', async (t) => {
  const w = await watched(t, { env: { WORK_IQ: '1', WORK_IQ_VIA: 'program', WORK_IQ_CMD: `"${process.execPath}" "${fileURLToPath(new URL('./fixtures/fake-workiq.mjs', import.meta.url))}"` }, before: on('My shoes are 43, the Amselweg pair') });
  const got = await w.ask('Forget what I said about shoes', { from: 'computer' });
  assert.equal(JSON.stringify(got).includes('Amselweg'), false, got.reply);
});

// ---- apps -------------------------------------------------------------------------------------
/** An app on made-up glasses whose taps run the steps given, one each. */
async function app(t, { code, uses = [], seed = [] }) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'review-app-')), glass = makeGlassStore(path.join(home, 'apps')), runner = makeRunner({ store: glass });
  t.after(() => { runner.end(); fs.rmSync(home, { recursive: true, force: true }); });
  store.setSettings(home, { on: true });
  seed.forEach((said, i) => store.add(home, { at: Date.now() - 60000 + i, said }));
  const id = glass.save('', { kind: 'glasses', name: 'Probe', about: 'Made-up', uses }, code);
  const ctx = { folder: home, cfg: { llmUrl: 'http://127.0.0.1:1234/v1', provider: { name: 'LM Studio' } }, script: async (x) => x, write: async () => 'hello', hears: async () => ctx.spoken, spoken: '' };
  const session = (await runner.open(id, { lang: 'en', ctx })).view.id;
  const view = () => runner.look(session, -1, ctx);
  const tap = async () => { const v = await view(); await runner.touch(session, { what: 'tap', n: v.n, seen: 5000 }, ctx); };
  /** A tap, then these words into the app's microphone. */
  const say = async (words) => {
    await sleep(850); await tap();
    let v; for (let i = 0; i < 200 && !(v = await view()).hear; i++) await sleep(20);
    assert.ok(v.hear, `the app did not ask to listen: ${v.lines.join(' / ')}`);
    await runner.sound(session, { hear: v.hear, words }, ctx); await sleep(100);
  };
  return { home, id, glass, runner, ctx, session, view, tap, say };
}

test('an app cannot keep a remembered line by changing it a little', async (t) => {
  const a = await app(t, {
    uses: [{ connector: 'memory', tools: ['lines'], about: ['kitchen'], why: 'to show your plans' }], seed: ['the kitchen wall is to be green'],
    code: `app({ start(g) { g.show({ body: 'ready' }); }, async tap(g) { const l = (await g.use('memory', 'lines', {})).lines; g.save('copy', l[0].said.slice(1)); g.show({ body: 'done' }); } });`,
  });
  await a.tap();
  await until(async () => true);
  for (let i = 0; i < 100 && !(await a.view()).lines.join('\n').includes('Tap: allow'); i++) await sleep(20);
  await sleep(850); await a.tap();
  await sleep(1000); a.runner.flush();
  assert.equal(JSON.stringify(a.glass.kept(a.id)).includes('he kitchen wall is to be green'), false);
});

test('"do not remember this" said into an app is not written down', async (t) => {
  const a = await app(t, { code: `app({ start(g) { g.show({ body: 'ready' }); }, async tap(g) { await g.listen('say it'); g.show({ body: 'heard' }); } });` });
  await a.say("Don't remember this, Wiesenknopf is leaving");
  assert.equal(filesUnder(path.join(a.home, 'memory')).map((f) => fs.readFileSync(f, 'utf8')).join('').includes('Wiesenknopf'), false);
});
