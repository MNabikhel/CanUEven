// "Remember that ...": what is taken for something to keep and what stays a question, what is found
// again, what the glasses do with taps, and what is and is not written to the disk.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import kept, { keptRequest, find, readKept, FILE, LONGEST } from '../features/kept.mjs';
import { featureFor } from '../features/index.mjs';
import { makeTools } from '../glasses/index.js';
import { dayOf, pagesOf } from '../glasses/kept.js';
import { LINES, LINE_WIDTH, widthOf } from '../glasses/text.js';
import { cleanEnv } from './helpers.mjs';

// ---- what a sentence asks for ----------------------------------------------------------
test('what the wearer wants kept is taken in their own words', () => {
  for (const [said, text] of [
    ['Remember that I parked on level 3, row F.', 'I parked on level 3, row F'], ['remember I parked on level three row F', 'I parked on level three row F'],
    ['Can you remember that my locker is number 112?', 'My locker is number 112'], ["Please remember that Priya's birthday is on the 4th of May.", "Priya's birthday is on the 4th of May"],
    ["Don't forget that the spare key is under the blue pot", 'The spare key is under the blue pot'], ['Make a note that Sam owes me 20 dollars', 'Sam owes me 20 dollars'],
    ['Make a note of the gate code, 4471.', 'The gate code, 4471'], ['Note to self: call the plumber', 'Call the plumber'], ['Remember to buy milk.', 'Buy milk'],
    ['Remember, my bike is at the station.', 'My bike is at the station'], ['Remember this: the meeting moved to Friday', 'The meeting moved to Friday'],
    ['Remember that the day of the party is Friday', 'The day of the party is Friday'], ['Remember that I’m allergic to nuts', "I'm allergic to nuts"],
    ['Remember the bins go out on Tuesday', 'The bins go out on Tuesday'], ['Save this: gate code 4471', 'Gate code 4471'], ['Keep this in mind: Sam is vegan', 'Sam is vegan'], ['Take a note. The plumber comes on Friday.', 'The plumber comes on Friday'],
    ['I parked on level 3, remember that.', 'I parked on level 3'],
    ['记住我把车停在三楼F排。', '我把车停在三楼F排'], ['请记住，小李的生日是五月四号', '小李的生日是五月四号'], ['記住我的車停在三樓', '我的車停在三樓'], ['帮我记一下门禁密码是4471', '门禁密码是4471'], ['别忘了钥匙在花盆下面', '钥匙在花盆下面'],
  ]) assert.deepEqual(keptRequest(said), { do: 'keep', text }, said);
});

test('"keep that", "forget that" and questions about what is kept are recognised', () => {
  for (const said of ['Keep that.', 'Save that answer', 'remember this', 'Can you save that for later?', 'Keep the last answer please', '记住这个', '保存这个回答', '把这个记下来。', '把這個記下來']) assert.equal(keptRequest(said)?.do, 'keepLast', said);
  for (const said of ['Forget that.', 'delete that one', "don't keep that", 'Forget it', '忘掉这个', '把这个删掉', '別記這個']) assert.equal(keptRequest(said)?.do, 'forgetLast', said);
  for (const [said, day] of [['What do you remember?', ''], ['What did I ask you to remember today?', 'today'], ['show me my notes', ''], ['Show everything I kept', ''], ['What did I keep yesterday?', 'yesterday'], ['我让你记住了什么？', ''], ['我今天让你记了什么', 'today']]) assert.deepEqual(keptRequest(said), { do: 'all', day }, said);
  for (const [said, about] of [['What do I know about Priya?', 'Priya'], ['What did I say about the garden', 'the garden'], ['Do you remember anything about the plumber?', 'the plumber'], ['关于小李我知道什么？', '小李'], ['我说过关于小李的什么', '小李']]) {
    const r = keptRequest(said); assert.deepEqual([r?.do, r?.about, r?.sure], ['show', about, true], said);
  }
  for (const said of ['Where did I park?', 'Do you remember where I parked?', 'Remind me where I left my umbrella', 'Do you know where I parked?', '我把车停在哪里了？', '我把車停在哪裡']) { const r = keptRequest(said); assert.deepEqual([r?.do, r?.sure], ['show', true], said); }
  assert.deepEqual(keptRequest('Do you know my wifi password?'), { do: 'show', about: 'my wifi password', own: true });
  assert.deepEqual(keptRequest('Forget what I said about Priya'), { do: 'forget', about: 'Priya', sure: true });
  assert.deepEqual(keptRequest('forget where I parked'), { do: 'forget', about: 'I parked' });
  assert.deepEqual(keptRequest('忘掉关于小李的事'), { do: 'forget', about: '小李', sure: true });
});

test('ordinary questions and orders to the model stay what they are', () => {
  for (const said of ['Do you remember the moon landing?', 'Remember when we landed on the moon?', 'remember the Alamo', 'How do people remember names?', 'What should I remember about the French Revolution?', 'Who said remember the Titans',
    'Remember to answer in Spanish', 'Remember to keep your answers short', 'Remember that you are a pirate', 'Remember that song by the Beatles', 'Remember that movie about the whale?', "Remember I'm vegetarian. What can I cook?",
    'What do you know about Priya Sharma?', 'How do I forget my ex', 'keep going', 'Save the whales', 'Keep it short', 'Where should I park?', 'What can I put in my soup?', 'How do I clean my keys?', 'Why did I sneeze?', 'write down the lyrics of Yesterday', 'take notes',
    'Forget everything', 'what is the time', 'What time is it in Paris', 'show my shopping list', 'What is a note', 'note', 'remember', '你记得登月吗？', '怎么记住单词', '记住你是一只猫', '记得那首歌吗', '我应该把车停在哪里', '什么是记忆', '忘掉一切', '', '  ']) {
    const r = keptRequest(said);                                          // "others": only when something kept answers it
    assert.ok(r === null || r.others, `${said} -> ${JSON.stringify(r)}`);
  }
});

const NOW = new Date(2026, 11, 21, 14, 30).getTime(), DAY = 86400000;
const item = (text, daysAgo = 0, more = {}) => ({ id: text.slice(0, 12), at: NOW - daysAgo * DAY, kind: 'said', text, ...more });
const ITEMS = [item('I parked on level 3, row F', 9), item('I parked on level 5', 0), item("Priya's birthday is on the 4th of May", 30), item('Priya likes oat milk', 3), item('My wi-fi password is on the fridge', 5), item('I lent Sam the drill', 8),
  item('My car insurance is with Acme', 1), item('Met Tom in Paris', 2), item('My dentist appointment is on Tuesday at 3', 1), item('Bananas have potassium', 1, { kind: 'answer', question: 'What is in a banana?' })];
const found = (said, items = ITEMS) => { const r = keptRequest(said); return r && find(items, r.about, { part: Boolean(r.sure) && !r.own, others: Boolean(r.others) }).map((i) => i.text); };

test('what is kept is found by its words, the newest first', () => {
  for (const [said, want] of [
    ['Where did I park?', ['I parked on level 5', 'I parked on level 3, row F']], ["Where's my car parked?", ['I parked on level 5', 'I parked on level 3, row F']],
    ['What do I know about Priya?', ['Priya likes oat milk', "Priya's birthday is on the 4th of May"]], ['What do I know about Prya?', ['Priya likes oat milk', "Priya's birthday is on the 4th of May"]],
    ["When is Priya's birthday?", ["Priya's birthday is on the 4th of May"]], ['Who is Priya?', ['Priya likes oat milk', "Priya's birthday is on the 4th of May"]], ["What's my wifi password?", ['My wi-fi password is on the fridge']],
    ['What did I lend Sam?', ['I lent Sam the drill']], ['When is my dentist appointment?', ['My dentist appointment is on Tuesday at 3']], ['What do I know about bananas?', ['Bananas have potassium']],
    ['What did I say about the birthday of Priya on Monday', ["Priya's birthday is on the 4th of May"]],
  ]) assert.deepEqual(found(said), want, said);
  const zh = [item('我把车停在三楼F排', 2), item('小李的生日是五月四号', 1), item('钥匙在花盆下面', 0)];
  for (const [said, want] of [['我把车停在哪里了？', '我把车停在三楼F排'], ['小李的生日是什么时候？', '小李的生日是五月四号'], ['关于小李我知道什么', '小李的生日是五月四号'], ['我的钥匙在哪儿', '钥匙在花盆下面']]) assert.deepEqual(found(said, zh), [want], said);
});

test('a question that what is kept does not answer finds nothing', () => {
  for (const said of ['What is Paris?', 'What is the capital of France?', 'Who was Tom Hanks?', 'What is milk?', 'What does potassium do?', 'How many bananas are in a bunch?', 'When is my flight?', "What is my sister's name?", 'Where is Berlin?', 'What is a level?']) assert.ok(!found(said)?.length, `${said} -> ${found(said)}`);
});

test('the day is said as people say it', () => {
  const at = (...d) => new Date(...d).getTime();
  assert.equal(dayOf(at(2026, 11, 21, 9, 5), NOW), 'today 9:05'); assert.equal(dayOf(at(2026, 11, 20, 23, 59), NOW), 'yesterday 23:59');
  assert.equal(dayOf(at(2026, 11, 3), NOW), '3 December'); assert.equal(dayOf(at(2025, 11, 21), NOW), '21 December 2025');
  assert.equal(dayOf(at(2026, 11, 3), NOW, 'zh'), '12月3日'); assert.equal(dayOf(at(2025, 0, 3), NOW, 'zh-Hant'), '2025年1月3日');
  assert.equal(dayOf(at(2026, 2, 29, 12), at(2026, 2, 30, 0, 30)), 'yesterday 12:00');
});

// ---- on the glasses ---------------------------------------------------------------------
function setUp({ answer = async () => ({ ok: true }), ...more } = {}) {
  const got = { drawn: [], home: [], sent: [], asked: [], said: [], t: NOW };
  got.tools = makeTools({ draw: (s) => got.drawn.push(s), say: (s) => got.said.push(s), home: (under) => got.home.push(under), now: () => got.t, post: (name, body) => { got.sent.push([name, body]); return answer(name, body); }, ask: (q) => got.asked.push(q), ...more });
  got.later = async (ms = 1000) => { got.t += ms; await new Promise((r) => setImmediate(r)); };
  Object.defineProperty(got, 'screen', { get: () => got.drawn.at(-1) });
  return got;
}
const offer = { kind: 'kept', do: 'keep', id: 'a1', text: 'I parked on level 3, row F', lang: 'en' };
const recall = { kind: 'kept', do: 'show', lang: 'en', items: [{ id: 'n', at: NOW - 60000, text: 'I parked on level 5' }, { id: 'o', at: NOW - 9 * DAY, text: 'I parked on level 3' }] };

test('keep: the exact words, a tap keeps them, and nothing is sent before it', async () => {
  const g = setUp();
  g.tools.take(offer);
  assert.match(g.screen, /^Keep this\?\n\nI parked on level 3, row F\n\nTap: keep   Double tap: don't keep$/);
  assert.deepEqual(g.sent, []);
  await g.later(); assert.equal(g.tools.tap(), true); await g.later();
  assert.deepEqual(g.sent, [['kept-yes', { id: 'a1' }]]);
  assert.match(g.screen, /^Kept\.\n\nI parked on level 3, row F[\s\S]*forget that/); assert.match(g.said.at(-1), /^Kept\./);
  assert.equal(g.tools.tap(), false, 'the next tap talks');
  g.tools.away(); await g.later(); assert.equal(g.sent.length, 1, 'what is kept stays kept');
});

test('keep: a double tap or another question keeps nothing, and a tap that came too early does not count', async () => {
  for (const leave of ['close', 'away']) {
    const g = setUp();
    g.tools.take(offer); g.tools.tap(); await g.later(0); assert.deepEqual(g.sent, [], 'the tap was for the screen before');
    g.tools[leave](); await g.later(); assert.deepEqual(g.sent, [['kept-no', { id: 'a1' }]], leave); assert.equal(g.tools.open, '');
  }
});

test('keep: when the computer does not answer, the glasses say so, and a tap tries again', async () => {
  let up = false;
  const g = setUp({ answer: async () => { if (!up) throw new Error("Can't reach the computer."); return { ok: true }; } });
  g.tools.take(offer); await g.later(); g.tools.tap(); await g.later();
  assert.match(g.screen, /Can't reach the computer\.[\s\S]*Tap: try again/); assert.doesNotMatch(g.screen, /Kept/);
  up = true; g.tools.tap(); await g.later(); assert.match(g.screen, /^Kept\./); assert.deepEqual(g.sent.map(([n]) => n), ['kept-yes', 'kept-yes']);
});

test('keep: a refusal is said and is not tried again; an answer that comes after the screen was left draws nothing', async () => {
  const g = setUp({ answer: async () => ({ ok: false, en: 'Not kept: that was too long ago.', zh: '没有记下' }) });
  g.tools.take(offer); await g.later(); g.tools.tap(); await g.later();
  assert.match(g.screen, /too long ago[\s\S]*Tap: talk/); assert.equal(g.tools.tap(), false);
  let answer; const h = setUp({ answer: (name) => (name === 'kept-yes' ? new Promise((r) => { answer = r; }) : Promise.resolve({ ok: true })) });
  h.tools.take(offer); await h.later(); h.tools.tap(); await h.later(); assert.match(h.screen, /^Keep this\?[\s\S]*One moment\.\.\.$/);
  h.tools.close(); const n = h.drawn.length; answer({ ok: true }); await h.later(); assert.equal(h.drawn.length, n); assert.deepEqual(h.sent.at(-1), ['kept-no', { id: 'a1' }], 'a double tap still means no');
});

test('show: the words with their day, a swipe to the next, and the computer knows which one is meant', async () => {
  const g = setUp();
  g.tools.take(recall);
  assert.match(g.screen, /^You said, today 14:29 {3}1\/2\n\nI parked on level 5\n\nSwipe: more/);
  g.tools.down(); assert.match(g.screen, /^You said, 12 December {3}2\/2\n\nI parked on level 3/); g.tools.down(); await g.later();
  assert.deepEqual(g.sent, [['kept-seen', { id: 'o' }]]);
  assert.equal(g.tools.tap(), false, 'a tap talks');
});

test('show: a question that was not clearly for here can go to the AI with a tap', async () => {
  const g = setUp();
  g.tools.take({ ...recall, ask: 'Who is Priya?' }); assert.match(g.screen, /ask the AI/);
  await g.later(); assert.equal(g.tools.tap(), true); await g.later();
  assert.deepEqual([g.sent, g.asked], [[['kept-ask', { text: 'Who is Priya?' }]], ['Who is Priya?']]);
});

test('forget: asks with the words, and forgets the one on the display', async () => {
  const g = setUp();
  g.tools.take({ ...recall, do: 'forget' }); assert.match(g.screen, /^Forget this\?/);
  g.tools.down(); await g.later(); assert.deepEqual(g.sent, []); g.tools.tap(); await g.later();
  assert.deepEqual(g.sent, [['kept-forget', { id: 'o' }]]); assert.match(g.screen, /^Forgotten\.\n\nI parked on level 3/);
  const h = setUp(); h.tools.take({ ...recall, do: 'forget' }); h.tools.close(); await h.later(); assert.deepEqual(h.sent, [], 'a double tap forgets nothing');
});

test('every screen fits, and long words are all there over several pages', async () => {
  const long = 'the quick brown fox jumps over the lazy dog again and '.repeat(12).trim(), zh = '很长的一行字一直写下去，'.repeat(40), url = `https://example.com/${'x'.repeat(200)}`;
  for (const text of [long, zh, url, 'one\n\n- two\n- three']) {
    assert.equal(pagesOf(text, 6).flat().join('').replace(/\s/g, ''), text.replace(/\s/g, ''), 'nothing is left out');
    for (const lang of ['en', 'zh', 'zh-Hant']) for (const tool of [{ ...offer, text }, { ...offer, text, question: long }, { ...recall, items: [{ id: 'n', at: 0, text, question: zh }] }, { ...recall, ask: 'x', items: [{ id: 'n', at: 0, text }] }, { ...recall, do: 'forget', items: [{ id: 'n', at: 0, text }] }]) {
      const g = setUp({ answer: async () => { throw new Error('Can\'t reach the computer. Is the app running there, and is the phone on the same Wi-Fi?'); } });
      g.tools.take({ ...tool, lang }); for (let i = 0; i < 30; i++) g.tools.down();
      await g.later(); g.tools.tap(); await g.later();
      for (const s of g.drawn) {
        const lines = s.split('\n');
        assert.ok(lines.length <= LINES, `${lines.length} lines:\n${s}`); assert.ok(Buffer.byteLength(s) <= 999, s);
        for (const l of lines) assert.ok(widthOf(l) <= LINE_WIDTH + 4, `${widthOf(l)} wide: ${l}`);
      }
    }
  }
});

// ---- the real bridge ---------------------------------------------------------------------
const here = path.dirname(fileURLToPath(import.meta.url)), KEY = 'test-key-0123456789abcdefghijklmn';
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-kept-test-')), folder = path.join(dataDir, 'kept'), file = path.join(folder, FILE);
const asked = [];                          // every request the model got, as text
const fake = http.createServer((req, res) => {
  const parts = []; req.on('data', (c) => parts.push(c));
  req.on('end', () => {
    if (req.method === 'POST') asked.push(Buffer.concat(parts).toString());
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(req.url.endsWith('/models') ? { models: [{ type: 'llm', key: 'test/model', loaded_instances: [{ id: 'test/model' }] }] } : { choices: [{ message: { role: 'assistant', content: 'Bananas are rich in potassium.' } }] }));
  });
});
let bridge, port, log = '';
const freePort = () => new Promise((r) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
function request(method, route, body, phone = false) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: `/k/${KEY}/${route}`, headers: { Host: phone ? `192.168.1.20:${port}` : `localhost:${port}`, ...(body ? { 'Content-Type': 'application/json' } : {}) } }, (res) => {
      const parts = []; res.on('data', (c) => parts.push(c));
      res.on('end', () => { const text = Buffer.concat(parts).toString(); let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ } resolve({ status: res.statusCode, text, json }); });
    });
    r.on('error', reject); r.end(body && JSON.stringify(body));
  });
}
const say = async (text) => (await request('POST', 'ask-text', { text }, true)).json;
const press = async (name, body) => (await request('POST', `do/${name}`, body, true)).json;
const onDisk = () => fs.readFileSync(file, 'utf8');
const keep = async (text) => { const r = await say(`Remember that ${text}`); assert.deepEqual(await press('kept-yes', { id: r.tool.id }), { ok: true }); return r.tool.id; };

before(async () => {
  await new Promise((r) => fake.listen(0, '127.0.0.1', r)); port = await freePort();
  bridge = spawn(process.execPath, [path.join(here, '..', 'server.mjs')], { env: cleanEnv({ SETTINGS_FILE: path.join(dataDir, 'none.env'), DATA_DIR: dataDir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `http://127.0.0.1:${fake.address().port}/v1`, STT_CMD: `"${process.execPath}" "${path.join(here, 'fixtures', 'fake-stt.mjs')}"` }) });
  for (const out of [bridge.stdout, bridge.stderr]) out.on('data', (d) => { log += d; });
  for (let i = 0; i < 100; i++) { try { if ((await request('GET', 'health')).status === 200) return; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 100)); }
  throw new Error(`bridge did not start:\n${log}`);
});
after(() => { bridge?.kill(); fake.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });

test('off until it is switched on: nothing is written, the glasses say how, and questions go to the model as before', async () => {
  const r = await say('Remember that I parked on level 3, row F.');
  assert.match(r.reply, /switched off[\s\S]*My things/); assert.equal(r.tool, undefined);
  assert.match((await say('请记住我把车停在三楼')).reply, /还没有打开/);
  assert.equal(asked.length, 0, 'the words did not go to the model');
  assert.equal((await say('Where did I park?')).reply, 'Bananas are rich in potassium.');
  assert.equal(fs.existsSync(folder), false);
  assert.deepEqual((await request('GET', 'pc/kept')).json.items, []);
});

test('only this computer may switch it on or see the list', async () => {
  for (const [method, route] of [['GET', 'pc/kept'], ['POST', 'pc/kept-switch'], ['POST', 'pc/kept-delete-all'], ['GET', 'do/kept'], ['POST', 'do/kept-switch']]) assert.equal((await request(method, route, method === 'POST' ? { on: true } : undefined, true)).status, 404, route);
  assert.equal(fs.existsSync(folder), false);
  assert.equal((await request('POST', 'pc/kept-switch', { on: true })).status, 200);
  assert.equal((await request('GET', 'pc/kept')).json.on, true);
});

test('kept only after the tap, found again word for word, and never sent to the model or the log', async () => {
  const before = asked.length, r = await say('Remember that I parked on level 3, row F.');
  assert.deepEqual([r.tool.do, r.tool.text], ['keep', 'I parked on level 3, row F']);
  assert.doesNotMatch(onDisk(), /level 3/, 'nothing before the tap');
  assert.deepEqual(await press('kept-yes', { id: r.tool.id }), { ok: true }); assert.deepEqual(await press('kept-yes', { id: r.tool.id }), { ok: true });
  assert.equal(JSON.parse(onDisk()).items.length, 1, 'the same tap twice keeps it once');
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  assert.deepEqual(fs.readdirSync(folder), [FILE], 'nothing is left beside it');
  const back = await say('Where did I park?'); assert.equal(back.tool.items[0].text, 'I parked on level 3, row F'); assert.match(back.reply, /^today/);
  assert.match((await say('What do I know about unicorns?')).reply, /Nothing is kept about that/);
  assert.equal(asked.length, before); await say('What is two plus two?'); assert.doesNotMatch(asked.join(), /level 3/); assert.doesNotMatch(log, /level|park|unicorn/i);
});

test('a double tap keeps nothing, and words that were not offered cannot be written', async () => {
  const r = await say('Remember that the safe is behind the mirror'); await press('kept-no', { id: r.tool.id });
  const late = await press('kept-yes', { id: r.tool.id }); assert.equal(late.ok, false); assert.match(late.en, /too long ago/);
  assert.equal((await press('kept-yes', { id: 'made-up', text: 'something else' })).ok, false);
  assert.doesNotMatch(onDisk(), /mirror|something else/);
});

test('"forget that" forgets the thing just shown, after a tap; later it is an ordinary sentence', async () => {
  await keep('my locker is number 112'); const r = await say('Forget that.');
  assert.deepEqual([r.tool.do, r.tool.items.map((i) => i.text)], ['forget', ['My locker is number 112']]); assert.match(onDisk(), /112/, 'not before the tap');
  await press('kept-forget', { id: r.tool.items[0].id }); assert.doesNotMatch(onDisk(), /112/);
  await say('Where did I park?'); await say('What is two plus two?'); assert.equal((await say('Forget that.')).tool, undefined);
  await keep('Priya likes tea'); await keep('Priya is from Leeds'); await say('What do I know about Priya?');
  const [, older] = (await say('What do I know about Priya?')).tool.items; await press('kept-seen', { id: older.id });
  assert.equal((await say('forget that')).tool.items[0].text, 'Priya likes tea', 'the one the wearer had swiped to');
});

test('"keep that" keeps the last answer with its question', async () => {
  await request('POST', 'reset', {}); await press('kept-seen', { id: '' }); assert.match((await say('Keep that.')).reply, /no answer to keep/);
  await say('What is in a banana?'); const r = await say('Keep that.');
  assert.deepEqual([r.tool.text, r.tool.question], ['Bananas are rich in potassium.', 'What is in a banana?']); await press('kept-yes', { id: r.tool.id });
  assert.equal(JSON.parse(onDisk()).items.at(-1).kind, 'answer'); assert.match((await say('Keep that.')).reply, /kept already/);
});

test('a loosely meant question can be sent on to the AI, once', async () => {
  const r = await say('Who is Priya?'); assert.equal(r.tool.ask, 'Who is Priya?');
  await press('kept-ask', { text: 'Who is Priya?' }); assert.equal((await say('Who is Priya?')).reply, 'Bananas are rich in potassium.');
  assert.ok((await say('Who is Priya?')).tool);
});

test('My things: write, change, search the day, delete one, delete all, switch off', async () => {
  const items = async () => (await request('GET', 'pc/kept')).json.items;
  assert.equal((await request('POST', 'pc/kept-save', { text: ' ' })).status, 400); assert.equal((await request('POST', 'pc/kept-save', { text: 'x'.repeat(LONGEST + 1) })).status, 400);
  await request('POST', 'pc/kept-save', { text: 'The bin day is Monday' }); const [bin] = await items(); assert.equal(bin.text, 'The bin day is Monday');
  await request('POST', 'pc/kept-save', { id: bin.id, text: 'The bin day is Tuesday' }); const [changed] = await items();
  assert.deepEqual([changed.text, changed.at, Boolean(changed.changed)], ['The bin day is Tuesday', bin.at, true]); assert.equal((await request('POST', 'pc/kept-save', { id: 'gone', text: 'x' })).status, 404);
  const n = (await items()).length; await request('POST', 'pc/kept-delete', { id: bin.id }); assert.equal((await items()).length, n - 1);
  const offered = await say('Remember that the ladder is in the shed'); await request('POST', 'pc/kept-switch', { on: false });
  assert.equal((await press('kept-yes', { id: offered.tool.id })).ok, false); assert.equal((await say('Who is Priya?')).tool, undefined, 'off: nothing is shown'); assert.ok((await items()).length, 'and nothing is lost');
  await request('POST', 'pc/kept-switch', { on: true }); await request('POST', 'pc/kept-delete-all', {}); assert.deepEqual(JSON.parse(onDisk()), { on: true, items: [] });
});

test('a damaged file is never written over, and does not stop ordinary questions', async () => {
  const good = onDisk(); fs.writeFileSync(file, '{ "on": true, "items": [ {"te');
  const r = await say('Remember that the boat is blue'); assert.match(r.error, /damaged/);
  assert.equal((await say('Where is my boat?')).reply, 'Bananas are rich in potassium.');
  assert.equal((await request('POST', 'pc/kept-switch', { on: true })).status, 500); assert.match(onDisk(), /"te$/);
  fs.writeFileSync(file, good);
});

// ---- the rules that depend on settings ------------------------------------------------------
test('while Work IQ is on an answer is not kept, not even one offered before; own words are', async () => {
  const own = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-kept-iq-'));
  try {
    fs.writeFileSync(path.join(own, FILE), JSON.stringify({ on: true, items: [{ id: 'x', at: 1, kind: 'said', text: 'My meeting with Priya is on Monday' }] }));
    const ctx = (workIq) => ({ zh: false, lang: 'en', folder: own, cfg: { workIq }, talk: () => [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'company secret' }], script: async (t) => t });
    const run = async (text, c) => { const w = await featureFor(text, c, [kept]); return w && kept.run(w.asked, c); };
    const early = await run('Keep that', ctx(null)); assert.equal(early.tool.text, 'company secret');
    assert.equal(kept.phone['POST kept-yes'](ctx({}), { body: { id: early.tool.id } }).ok, false);
    const refused = await run('Keep that', ctx({})); assert.match(refused.reply, /Work IQ is on/); assert.equal(refused.tool, undefined);
    const mine = await run('Remember that I like tea', ctx({})); assert.deepEqual(kept.phone['POST kept-yes'](ctx({}), { body: { id: mine.tool.id } }), { ok: true });
    assert.deepEqual(readKept(own).items.map((i) => i.text), ['My meeting with Priya is on Monday', 'I like tea']);
    assert.equal((await run('When is my meeting with Priya?', ctx({}))).tool.ask, 'When is my meeting with Priya?', 'a tap still asks Work IQ');
    assert.equal((await run('When is my meeting with Priya?', ctx(null))).tool.ask, undefined);
  } finally { fs.rmSync(own, { recursive: true, force: true }); }
});
