// With a cloud service chosen, a sentence that asks to keep something is offered as a note here and not sent.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { asksToKeep } from '../features/kept.mjs';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import kept from '../glasses/kept.js';

const KEEP = [
  'between us, remember Aidan failed the drug test', "remember this but don't send it anywhere, the code is under the mat", 'put it in my notes that Gus owes me ten',
  'put in my notes that the key is with Ann', 'add to my notes that Priti is leaving', 'private note, Sam was crying today', 'for the file, Lee was late again', 'Ann wants a raise, make a note of that',
  'delete the Priti note', 'forget the Priti note', "what's in my notes about Gus", 'note that the boiler man is Raj', 'note to self buy a gift for Mo', 'remember Kim is allergic to nuts',
  'please remember that my locker is 12', 'can you remember that Jo hates fish', 'jot down that I paid Max', 'write this down, Friday at the lake', "don't tell anyone but I am quitting", 'off the record, the boss is ill',
  'keep this between us, Ray was fired', 'save this, the gate code is 4411', 'Tom lent me 50, keep that private', 'take a note for Dana about the roof',
  '记住小王没通过体检', '私下说一下，老张要走了', '帮我记一下，钥匙在阿梅那里', '记下来别告诉别人，我要辞职了', '这件事保密，经理病了', '备注一下，李雷又迟到了', '我的笔记里有什么关于小明的', '删掉关于小王的笔记', '記住阿強對花生過敏', '別告訴別人，我下週走',
];
const ASK = ['How do I organize my notes better?', 'Can you explain my notes app settings?', "Don't tell me the ending of Hamlet, just the setup", 'Is it true that what happens between us and the sun matters?', '请解释一下为什么医生不要告诉病人坏消息', 
  'how do I remember names?', 'do you remember who won the 1998 world cup', 'what does off the record mean in a meeting?', 'how can I save money on food', 'why do we forget dreams',
  'what is a good note to start a song on', 'who wrote Notes from Underground', 'how do you keep bread fresh', 'is it rude to write things down in a meeting', 'can a dog remember its owner after years',
  'tell me how memory works', 'keep going', 'save me a trip and tell me the opening hours of a usual bank', 'remember when the internet was young? what was it like', 'what should I note about a lease before signing?',
  'does writing it down help you remember it?', 'how do secrets affect friendships', 'where does the word private come from', 'which keeps longer, rice or pasta', 'are musical notes the same everywhere',
  '怎么记住人的名字', '你记得1998年世界杯谁赢了吗', '如何省钱？', '为什么人会忘记梦？', '笔记本电脑哪个牌子好', '什么是私有制', '怎麼記住單字', '記憶力可以訓練嗎',
];
test('what asks to be kept is not a question for a cloud service, and a question stays one', () => {
  assert.ok(KEEP.length + ASK.length >= 60);
  assert.deepEqual(KEEP.filter((s) => !asksToKeep(s)), [], 'these would be sent');
  assert.deepEqual(ASK.filter((s) => asksToKeep(s)), [], 'these are questions');
});

test('through the whole program: none of them reaches the cloud service that answers, nor goes along with the next question', async () => {
  const sent = [];
  const cloud = http.createServer(async (req, res) => { let body = ''; for await (const c of req) body += c; if (req.method === 'POST') sent.push(body); res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(req.method === 'GET' ? { data: [{ id: 'gpt-6.3-astra' }] } : { choices: [{ message: { role: 'assistant', content: 'An answer.' }, finish_reason: 'stop' }] })); });
  await new Promise((r) => { cloud.listen(0, '127.0.0.1', r); });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-words-')), port = await freePort(), key = 'try-key-0123456789abcdefgh';
  const child = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], { env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: key, OPEN_BROWSER: '0', STT_CMD: 'x', PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up', OPENAI_BASE_URL: `http://127.0.0.1:${cloud.address().port}/v1` }) });
  const ask = (text) => fetch(`http://127.0.0.1:${port}/k/${key}/ask-text`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) }).then((r) => r.text());
  try {
    for (let i = 0; i < 300 && !(await fetch(`http://127.0.0.1:${port}/k/${key}/health`).catch(() => null))?.ok; i++) await new Promise((r) => { setTimeout(r, 100); });
    // each is answered as it should be, not merely not sent: a rule that crashes also sends nothing
    const wrong = [];
    for (const s of KEEP) { const got = await ask(s); if (/An answer\.|"type":"error"|is not a function/.test(got) || !/Not sent to ChatGPT|没有发送给 ChatGPT|沒有發送給 ChatGPT|Not kept|Nothing is kept|没有记|沒有記|没有打开|没有记下|沒有記下/.test(got)) wrong.push([s, got.slice(0, 300)]); }
    assert.deepEqual(wrong, []);
    assert.match(await ask('private note, the spare key is in the shed'), /Not sent to ChatGPT/, 'the company is named');
    // an opening with a question behind it: nothing of it goes before the tap, in English and in Chinese
    const openings = ['between us, ', 'private note: ', 'off the record, ', 'private: ', 'confidential, ', 'between you and me, ', 'for the file, ', '保密，', '别告诉别人，', '私下说，'];
    const questions = [['what should I do about Vera drinking at work', 'Vera'], ['how much is Vera paid', 'Vera'], ['why does my boss hate Vera', 'Vera'], ['王芳上班喝酒我该怎么办', '王芳'], ['为什么老板讨厌王芳？', '王芳']];
    const early = [];
    for (const o of openings) for (const [q] of questions) { const before = sent.length; await ask(o + q); if (sent.slice(before).some((b) => /Vera|王芳/.test(b))) early.push(o + q); }
    assert.deepEqual(early, []);
    // through the program too: asked with the number a page sends, the answer is the line and nothing goes out
    const tools = Buffer.from(JSON.stringify({ about: null, has: ['timer', 'list'], timers: [], older: { timers: 1, reminders: 0, list: true } })).toString('base64'), count = sent.length;
    for (const [text, want] of [['what are my timers', /1 timer from before Work IQ went off runs/]]) {
      const got = await (await fetch(`http://127.0.0.1:${port}/k/${key}/ask-text`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-tools': tools }, body: JSON.stringify({ text }) })).text();
      assert.match(got, want, `${text}: ${got}`);
    }
    assert.equal(sent.length, count, 'nothing to the cloud service');
    const notes = 'put it in my notes that Heron owes me ten';
    assert.match(await (await fetch(`http://127.0.0.1:${port}/k/${key}/chat/say`, { method: 'POST', headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${port}` }, body: JSON.stringify({ text: notes, language: 'en', anyway: true }) })).text(), /An answer\./);
    assert.ok(sent.some((b) => b.includes('Heron')), 'the button does send');
    // the chat, with notes off: a button asks the AI after all, and only the press sends the words
    const chat = async (route, body) => (await fetch(`http://127.0.0.1:${port}/k/${key}/${route}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${port}` }, body: JSON.stringify(body) })).text();
    const kestrel = 'between us, the Kestrel door sticks', said = await chat('chat/say', { text: kestrel, language: 'en' });
    assert.match(said, /Not sent to ChatGPT/); assert.match(said, /"anyway":"between us, the Kestrel door sticks"/);
    assert.ok(!sent.some((b) => b.includes('Kestrel')), 'not before the press');
    assert.match(await chat('do/kept-ask', { text: kestrel, company: 'Claude' }), /Your AI is ChatGPT now\. Ask again\./);
    await chat('chat/say', { text: kestrel, language: 'en', anyway: true });
    assert.ok(sent.some((b) => b.includes('Kestrel')), 'sent after the press');
    // as the computer chat's button does it: do/kept-ask, then the press. Said again, it is held again.
    for (const fence of ['between you and me, the Plover fence is blue', '私下说，Plover 的栅栏是蓝色的']) {
      const plover = () => sent.filter((b) => b.includes('Plover')).length, was = plover();
      await chat('chat/say', { text: fence, language: 'en' });
      await chat('do/kept-ask', { text: fence, company: 'ChatGPT' }); await chat('chat/say', { text: fence, language: 'en', anyway: true }); assert.equal(plover(), was + 1, 'one tap, one sending');
      assert.match(await chat('chat/say', { text: fence, language: 'en' }), /"anyway"/, 'held again, with the button'); assert.equal(plover(), was + 1);
      assert.match(await chat('chat/say', { text: fence, language: 'en' }), /"anyway"/); assert.equal(plover(), was + 1);
    }
    await ask('Why is the sky blue?');
    assert.ok(sent.some((b) => b.includes('sky blue')), 'a question is still asked');
    for (const word of ['Aidan', 'under the mat', 'Gus', 'Priti', 'Sam was crying', 'Raj', '4411', '小王', '李雷']) assert.ok(!sent.some((b) => b.includes(word)), `${word} left the computer`);
  } finally { await stopped(child); cloud.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('on the glasses: a tap keeps it here, a swipe asks the service after all, and only then', async () => {
  const run = async (touch) => {
    const posts = [], asked = [];
    let t = 1000;
    const tool = kept.create({ now: () => t, open: () => {}, leave() {}, redraw() {}, isOpen: () => true, post: async (name) => { posts.push(name); return { ok: true }; }, ask: (q) => asked.push(q), sure: () => true });
    tool.take({ kind: 'kept', do: 'keep', id: 'a1', text: 'private note, buy ink', ask: 'private note, buy ink', company: 'ChatGPT', lang: 'en' });
    assert.match(tool.lines().join('\n'), /Tap: keep it here {3}Swipe: ask ChatGPT/);
    t += 2000; tool[touch](); await new Promise((r) => { setTimeout(r, 10); });
    return { posts, asked };
  };
  assert.deepEqual(await run('tap'), { posts: ['kept-yes'], asked: [] });
  assert.deepEqual(await run('down'), { posts: ['kept-no', 'kept-ask'], asked: ['private note, buy ink'] });
  assert.deepEqual(await run('close'), { posts: ['kept-no'], asked: [] });
});

test('on the glasses: when another company answers by now, nothing is asked and it says so', async () => {
  const asked = [], posts = [];
  let t = 1000;
  const tool = kept.create({ now: () => t, open: () => {}, leave() {}, redraw() {}, isOpen: () => true, post: async (name, body) => { posts.push(body.company); return { ok: false, en: 'Your AI is Claude now. Ask again.', zh: '' }; }, ask: (q) => asked.push(q), sure: () => true });
  tool.take({ kind: 'kept', do: 'send', text: 'between us, buy ink', ask: 'between us, buy ink', company: 'ChatGPT', lang: 'en' });
  t += 2000; tool.tap(); await new Promise((r) => { setTimeout(r, 10); });
  assert.deepEqual({ posts, asked }, { posts: ['ChatGPT'], asked: [] }); assert.match(tool.lines().join(' '), /Your AI is Claude now/);
});

test('Work IQ off: the wearer\'s own timers and lists stay and ring, and nothing about them goes with a question', async () => {
  const { makeTools } = await import('../glasses/index.js');
  const tools = makeTools({ draw: () => {}, now: () => 1e6 });
  tools.take({ kind: 'timer', do: 'start', timers: [{ seconds: 600, label: 'call Zulu9' }] });
  tools.take({ kind: 'list', do: 'start', title: 'Zulu9 things', items: ['Zulu9 milk'] });
  tools.leaveWorkIq(); tools.away();
  // all a page sends with a question (app.html: about, has, timers) and what the computer's chat reads (list)
  assert.doesNotMatch(JSON.stringify([tools.about, tools.has, tools.timers, tools.list]), /Zulu9/);
  assert.deepEqual(tools.has, ['timer', 'list']); assert.match(tools.note, /Zulu9/, 'still here');
  // asked about them, the computer knows their number only, and never says there are none
  assert.deepEqual(tools.older, { timers: 1, reminders: 0, list: true });
  const { featureFor } = await import('../features/index.mjs');
  for (const [text, want] of [['what are my timers', /1 timer from before Work IQ went off runs/], ['how long is left', /1 timer from before Work IQ went off runs/], ['我有什么计时器', /1 个关闭 Work IQ 之前设的计时器/]]) {
    const ctx = { text, zh: /[一-鿿]/.test(text), older: tools.older, timers: tools.timers, cfg: { provider: { cloud: true } } }, got = await featureFor(text, ctx);
    assert.equal(got?.feature.name, 'older', text); assert.match((await got.feature.run(got.asked, ctx)).reply, want, text);
    assert.equal((await got.feature.run(got.asked, ctx)).tool.do, 'show', 'the glasses open it: something to see');
  }
  tools.take({ kind: 'list', do: 'add', items: ['eggs'] }); tools.away();
  assert.doesNotMatch(JSON.stringify([tools.about, tools.list]), /Zulu9/, 'a line added later does not bring the old ones along');
  // a question about reminders is not answered with a timer, in either language
  for (const text of ['what are my reminders', 'what reminders do I have', '我有什么提醒']) assert.notEqual((await featureFor(text, { text, zh: /[一-鿿]/.test(text), older: tools.older, timers: [], cfg: { provider: { cloud: true } } }))?.feature.name, 'older', text);
  // with a newer timer or a dated reminder there is an ordinary answer, and the line goes under it
  const { olderLine } = await import('../features/older.mjs'), older = (await import('../features/older.mjs')).default;
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-older-'));
  fs.writeFileSync(path.join(folder, 'reminders.json'), JSON.stringify({ items: [{ id: 'a1', text: 'dentist', at: Date.now() + 1e8 }] }));
  const some = { older: { timers: 1, reminders: 0, list: true }, timers: [{ label: 'tea', seconds: 60 }], folder };
  assert.equal(older.match('what are my timers', some), null); assert.match(olderLine('what are my timers', some), /1 more timer from before Work IQ went off runs/);
  assert.equal(older.match('what are my reminders', { ...some, older: { reminders: 1 }, timers: [] }), null, 'the dated ones answer');
  assert.match(olderLine('what are my reminders', { ...some, older: { reminders: 1 } }), /1 more reminder from before Work IQ went off runs/);
  assert.match(olderLine('我有什么提醒', { ...some, zh: true, older: { reminders: 2 } }), /2 个关闭 Work IQ 之前设的提醒/);
  assert.equal(olderLine('why is the sky blue', some), '');
  fs.rmSync(folder, { recursive: true, force: true });
  tools.take({ kind: 'timer', do: 'start', timers: [{ seconds: 60, label: 'tea' }] }); tools.away();
  assert.deepEqual(tools.timers.map((t) => t.label), ['tea']); assert.doesNotMatch(JSON.stringify(tools.about), /Zulu9/);
});

test('a question about the notes is not offered to be kept, and can be sent with one tap', async () => {
  const { keptWords } = await import('../features/kept.mjs');
  const got = await keptWords.run({ text: 'what do my notes say about owing' }, { cfg: { provider: { cloud: true, name: 'OpenAI' } }, folder: path.join(os.tmpdir(), 'no-such-folder') });
  assert.match(got.reply, /Not sent to ChatGPT: it asks about your notes/); assert.equal(got.tool.do, 'send');
});

test('on the glasses with notes off: it says so, a tap asks the service, a double tap does not', async () => {
  const run = async (touch) => {
    const posts = [], asked = [];
    let t = 1000;
    const tool = kept.create({ now: () => t, open: () => {}, leave() {}, redraw() {}, isOpen: () => true, post: async (name) => { posts.push(name); return { ok: true }; }, ask: (q) => asked.push(q), sure: () => true });
    tool.take({ kind: 'kept', do: 'send', text: 'between us, buy ink', ask: 'between us, buy ink', company: 'ChatGPT', lang: 'en' });
    assert.match(tool.lines().join('\n'), /Not sent to ChatGPT\.[^]*Tap: ask ChatGPT/);
    t += 2000; tool[touch](); await new Promise((r) => { setTimeout(r, 10); });
    return { posts, asked };
  };
  assert.deepEqual(await run('tap'), { posts: ['kept-ask'], asked: ['between us, buy ink'] });
  assert.deepEqual(await run('close'), { posts: [], asked: [] });
});

test('for a day after Work IQ was on, nothing at all leaves for a cloud service that builds', async () => {
  const { sendToBuild, holdsBack } = await import('../builder/stays.mjs');
  let sent = 0;
  const cloudBuilder = { cloud: true, ask: () => ++sent }, here = { cloud: false, ask: () => ++sent };
  holdsBack(() => true);                      // no look: nothing leaves
  assert.throws(() => sendToBuild(cloudBuilder, { tapped: true }, {}), /nothing was sent/);
  assert.equal(sent, 0);
  sendToBuild(here, { tapped: true }, {});
  holdsBack(() => false);
  sendToBuild(cloudBuilder, { tapped: true }, {});
  assert.equal(sent, 2);
});

test('the day after Work IQ: every way to start a build asks first, and only the ticket for those very words sends them, once', async () => {
  const sent = [];
  const cloud = http.createServer(async (req, res) => { let body = ''; for await (const c of req) body += c; if (req.method === 'POST') sent.push(body); res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(req.method === 'GET' ? { data: [{ id: 'gpt-6.3-astra' }] } : { choices: [{ message: { role: 'assistant', content: 'no code' }, finish_reason: 'stop' }] })); });
  await new Promise((r) => { cloud.listen(0, '127.0.0.1', r); });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-look-')), port = await freePort(), key = 'try-key-0123456789abcdefgh';
  fs.mkdirSync(path.join(dir, '.local')); fs.writeFileSync(path.join(dir, '.local', 'workiq-on-at'), String(Date.now() - 3600_000));
  const child = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], { env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: key, OPEN_BROWSER: '0', STT_CMD: 'x', PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up', OPENAI_BASE_URL: `http://127.0.0.1:${cloud.address().port}/v1` }) });
  const post = async (route, body) => { const r = await fetch(`http://127.0.0.1:${port}/k/${key}/${route}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${port}` }, body: JSON.stringify({ stays: false, since: Date.now() + 1, ...body }) }); return { status: r.status, ...(await r.json().catch(() => ({}))) }; };
  const calls = async () => { await new Promise((r) => { setTimeout(r, 700); }); return sent.length; };
  try {
    for (let i = 0; i < 300 && !(await fetch(`http://127.0.0.1:${port}/k/${key}/health`).catch(() => null))?.ok; i++) await new Promise((r) => { setTimeout(r, 100); });
    const own = (await (await fetch(`http://127.0.0.1:${port}/k/${key}/pc/own-apps`)).json()).apps[0].id;
    const ways = [['apps', {}], ['apps/aaaaaaaaaaaa/change', {}], ['pc/own-apps-build', { where: 'glasses' }], ['pc/own-apps-change', { id: own }]];
    for (const [route, more] of ways) {
      const no = await post(route, { ...more, request: 'count the Kestrel days', look: 'made-up' });
      assert.equal(no.status, 409, `${route}: ${JSON.stringify(no)}`); assert.equal(no.look?.words, 'count the Kestrel days', route);
    }
    assert.equal(await calls(), 0, 'nothing left without the ticket');
    // the answer to "what should it do?" is new words: shown and asked for by itself
    const open = { where: 'glasses', request: 'make me an app' }, first = await post('pc/own-apps-build', open), job = await post('pc/own-apps-build', { ...open, look: first.look?.look });
    assert.equal(job.status, 200, JSON.stringify(job));
    const answer = { id: job.id, text: 'count the Heron eggs' }, held = await post('pc/own-apps-answer', answer);
    assert.equal(held.status, 409, JSON.stringify(held)); assert.equal(held.look?.words, answer.text);
    await calls(); assert.ok(!sent.join().includes('Heron'), 'not before the press');
    assert.equal((await post('pc/own-apps-answer', { ...answer, look: held.look.look })).status, 200);
    await calls(); assert.ok(sent.join().includes('Heron'), 'sent after the press');
    for (const [route, more] of [ways[0], ways[2]]) {
      const words = `a counter for ${route}`, { look } = await post(route, { ...more, request: words });
      assert.equal((await post(route, { ...more, request: `${words} and more`, look: look.look })).status, 409, 'other words');
      const before = sent.length, yes = await post(route, { ...more, request: words, look: look.look });
      assert.equal(yes.status, 200, JSON.stringify(yes)); assert.ok(await calls() > before, `${route}: sent after the press`);
      assert.equal((await post(route, { ...more, request: words, look: look.look })).status, 409, 'only once');
    }
  } finally { await stopped(child); cloud.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('after Work IQ, words go to a company only from a page that shows that company; "forget everything" claims nothing untrue', async () => {
  const sentOut = [];
  const cloud = http.createServer(async (req, res) => { let body = ''; for await (const c of req) body += c; if (req.method === 'POST') sentOut.push(body); res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(req.method === 'GET' ? { data: [{ id: 'gpt-6.3-astra' }] } : { choices: [{ message: { role: 'assistant', content: 'An answer.' }, finish_reason: 'stop' }] })); });
  await new Promise((r) => { cloud.listen(0, '127.0.0.1', r); });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-shown-')), port = await freePort(), key = 'try-key-0123456789abcdefgh';
  fs.mkdirSync(path.join(dir, '.local')); fs.writeFileSync(path.join(dir, '.local', 'workiq-on-at'), String(Date.now() - 3600_000));
  const child = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], { env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: key, OPEN_BROWSER: '0', STT_CMD: 'x', PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up', OPENAI_BASE_URL: `http://127.0.0.1:${cloud.address().port}/v1` }) });
  const ask = async (text, shown) => { const r = await fetch(`http://127.0.0.1:${port}/k/${key}/ask-text`, { method: 'POST', headers: { 'content-type': 'application/json', ...(shown ? { 'x-canueven-shown': shown } : {}) }, body: JSON.stringify({ text }) }); return { status: r.status, text: await r.text() }; };
  try {
    for (let i = 0; i < 300 && !(await fetch(`http://127.0.0.1:${port}/k/${key}/health`).catch(() => null))?.ok; i++) await new Promise((r) => { setTimeout(r, 100); });
    assert.doesNotMatch((await ask('forget everything', 'OpenAI')).text, /already sent/, 'nothing has been sent');
    for (const shown of ['', 'here', 'Claude']) { const no = await ask('why is the Heron sky blue', shown); assert.equal(no.status, 409, shown); assert.match(no.text, /Your AI is OpenAI now/); }
    assert.equal(sentOut.length, 0, 'nothing went');
    // the phone comes in under the computer's network name, not as this computer: the same, typed and spoken
    const phone = (route, type, body) => new Promise((done, fail) => { const r = http.request({ host: '127.0.0.1', port, method: 'POST', path: `/k/${key}/${route}`, headers: { host: `192.168.0.9:${port}`, 'content-type': type, 'x-canueven-shown': 'here' } }, (res) => { let text = ''; res.on('data', (c) => { text += c; }); res.on('end', () => done({ status: res.statusCode, text })); }); r.on('error', fail); r.end(body); });
    for (const got of [await phone('ask-text', 'application/json', JSON.stringify({ text: 'why is the Heron sky blue' })), await phone('ask-audio', 'audio/wav', Buffer.alloc(3200))]) { assert.equal(got.status, 409, got.text); assert.match(got.text, /Your AI is OpenAI now/); }
    assert.equal(sentOut.length, 0, 'nothing went from the phone');
    assert.match((await ask('why is the sky blue', 'OpenAI')).text, /An answer/);
    assert.match((await ask('forget everything', 'OpenAI')).text, /already sent to OpenAI/);
  } finally { await stopped(child); cloud.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('Work IQ off, through the real server and the glasses\' own tools: a line only with something to see, in English and Chinese', async () => {
  const { makeTools } = await import('../glasses/index.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-seen-')), port = await freePort(), key = 'try-key-0123456789abcdefgh';
  const child = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], { env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: key, OPEN_BROWSER: '0', STT_CMD: 'x', PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up', OPENAI_BASE_URL: 'http://127.0.0.1:9/v1' }) });
  try {
    for (let i = 0; i < 300 && !(await fetch(`http://127.0.0.1:${port}/k/${key}/health`).catch(() => null))?.ok; i++) await new Promise((r) => { setTimeout(r, 100); });
    let shown = '';
    const made = () => makeTools({ draw: (text) => { shown = String(text); }, now: () => 1e6 });
    const asked = async (tools, text) => {
      tools.away();
      const header = Buffer.from(JSON.stringify({ about: tools.about ?? null, has: tools.has, timers: tools.timers ?? [], older: tools.older })).toString('base64');
      const raw = await (await fetch(`http://127.0.0.1:${port}/k/${key}/ask-text`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-tools': header }, body: JSON.stringify({ text }) })).text();
      return JSON.parse(raw.trim().split('\n').pop());
    };
    const tools = made();
    tools.take({ kind: 'timer', do: 'start', timers: [{ seconds: 600, label: 'tea' }] });
    tools.take({ kind: 'list', do: 'start', title: 'To-do', items: ['call the client back'] });
    tools.leaveWorkIq();
    for (const text of ['what are my reminders', '我有什么提醒']) assert.doesNotMatch(JSON.stringify(await asked(tools, text)), /from before|之前|Swipe|滑动/i, text);
    for (const [text, line, see] of [['what are my timers', /1 timer from before Work IQ went off runs/, /tea/i], ['我有什么计时器', /之前设的计时器/, /tea/i], ['show my to-do list', /./, /call the client back/i], ['我的清单上有什么', /./, /call the client back/i]]) {
      tools.away(); const got = await asked(tools, text);
      assert.match(got.reply, line, text); assert.doesNotMatch(got.reply, /Swipe|滑动/, text);
      tools.take(got.tool);
      assert.match(shown, see, `${text}: it is on the display`);
    }
    // and they are stopped by voice
    for (const text of ['stop the timer', 'cancel all timers', '取消所有计时器']) {
      const one = made(); one.take({ kind: 'timer', do: 'start', timers: [{ seconds: 600, label: 'tea' }] }); one.leaveWorkIq(); one.away();
      const got = await asked(one, text);
      assert.doesNotMatch(got.reply, /from before|之前/, text); one.take(got.tool);
      assert.equal(one.older, undefined, `${text}: it is stopped (${got.reply})`);
    }
  } finally { await stopped(child); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('Work IQ off, a kept list and timer: what is done to them can be undone, and only a question about one\'s own is answered about the old ones', async () => {
  const { makeTools } = await import('../glasses/index.js'), older = (await import('../features/older.mjs')).default;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-undo-')), port = await freePort(), key = 'try-key-0123456789abcdefgh';
  const child = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], { env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: key, OPEN_BROWSER: '0', STT_CMD: 'x', PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up', OPENAI_BASE_URL: 'http://127.0.0.1:9/v1' }) });
  try {
    for (let i = 0; i < 300 && !(await fetch(`http://127.0.0.1:${port}/k/${key}/health`).catch(() => null))?.ok; i++) await new Promise((r) => { setTimeout(r, 100); });
    let shown = '', sentUp = '';
    const made = () => { const tools = makeTools({ draw: (t) => { shown = String(t); }, now: () => 1e6 }); tools.take({ kind: 'timer', do: 'start', timers: [{ seconds: 600, label: 'Zulu9' }] }); tools.take({ kind: 'list', do: 'start', title: 'Shopping', items: ['Zulu9 milk', 'Zulu9 eggs'] }); tools.leaveWorkIq(); return tools; };
    const say = async (tools, text) => {
      tools.away();
      sentUp = JSON.stringify({ about: tools.about ?? null, has: tools.has, timers: tools.timers ?? [], last: tools.didLast ?? null, older: tools.older });
      const raw = await (await fetch(`http://127.0.0.1:${port}/k/${key}/ask-text`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-tools': Buffer.from(sentUp).toString('base64') }, body: JSON.stringify({ text }) })).text();
      const got = JSON.parse(raw.trim().split('\n').pop()); assert.doesNotMatch(sentUp, /Zulu9/, `${text}: no words go with it`);
      if (got.tool) tools.take(got.tool);
      return got;
    };
    // the orders a list takes work on the kept one too, with no word of it sent: emptying asks for the tap first
    for (const text of ['empty my list', 'clear my list', 'delete my list', '清空清单']) {
      const tools = made(), got = await say(tools, text);
      assert.match(got.reply, /Delete the whole list\?|要删除整个清单吗/, text); tools.away(); assert.match(tools.note, /2/, `${text}: nothing is gone before the tap`);
    }
    for (const [text, left] of [['tick milk', /1 left/], ['check off milk', /1 left/], ['check milk off my list', /1 left/], ['add bread', /3 left/], ['take milk off', /1 left/], ['tick milk off', /1 left/], ['delete Zulu9 milk from my list', /1 left/]]) {
      const tools = made(); tools.take({ kind: 'list', do: 'start', title: 'Shopping', items: ['milk', 'Zulu9 milk', 'Zulu9 eggs'].filter((i) => !(/bread|tick|check|take/.test(text) && i === 'Zulu9 milk')) }); tools.leaveWorkIq();
      if (/Zulu9/.test(text)) { tools.take({ kind: 'list', do: 'start', title: 'Shopping', items: ['Zulu9 milk', 'eggs'] }); tools.leaveWorkIq(); }
      await say(tools, text); tools.away(); assert.match(tools.note, left, text);
    }
    // ordinary talk is not taken for a change of a list whose lines the computer cannot see
    const taken = [];
    for (const text of ['no one came', 'no such date', 'No Scan QR button?', '不要散步', '别做了', 'I finished the invoices', 'make a note for my boss', 'Cancel the 13:50 reminder', 'Forget the game', 'Put the plums, the sugar and the water in a big pan and boil them', 'we need to talk', 'lose the attitude', 'I got the job', 'I bought a new car', 'we got married last week', 'delete my account', 'forget the whole thing', '我买了一辆新车']) {
      const tools = made(), got = await say(tools, text);
      if (got.tool?.kind === 'list' && got.tool.do !== 'show') taken.push(`${text}: ${got.reply}`);
    }
    assert.deepEqual(taken, []);
    for (const [text, items] of [['add tea, coffee, bin bags, sugar', 4], ['add sugar, mum', 2], ['we need bread', 1], ['buy milk, haircut, slides', 3], ['ham, never mind, add soap', 1]]) {
      const got = await say(made(), text); assert.equal(got.tool?.add?.length ?? got.tool?.items?.length, items, `${text}: ${JSON.stringify(got.tool)} ${got.reply}`);
    }
    { const tools = made(); await say(tools, 'start a shopping list with milk, eggs and bread'); tools.leaveWorkIq(); const got = await say(tools, 'No, I said 15.'); assert.notEqual(got.tool?.do, 'start', `the order is not run again: ${got.reply}`); }
    { const got = await say(made(), '加鸡蛋'); assert.deepEqual(got.tool?.add ?? got.tool?.items, ['鸡蛋'], got.reply); }
    { const got = await say(made(), 'tick milk'); assert.equal(got.reply, '(Opens on the glasses.)'); }
    // the list is on the display and only the glasses know its first line: they are told the place, not a word of it
    { const tools = made(), got = await say(tools, 'delete the first one'); assert.equal(got.tool?.offAt, 'first', got.reply); tools.away(); assert.match(tools.note, /1 left/); }
    { const tools = made(); await say(tools, 'add butter to my list'); const got = await say(tools, 'actually make that jam'); assert.deepEqual(got.tool?.swap, [{ from: 'butter', to: 'jam' }], got.reply); tools.away(); assert.match(tools.note, /3 left/); }
    { const got = await say(made(), 'do I have any timers?'); assert.match(got.reply, /1 timer from before/); }
    // one that rings as Work IQ is switched off is not left stuck: it rings again, and the others after it
    { let at = 1e6; const tools = makeTools({ draw: (t) => { shown = String(t); }, now: () => at }); tools.take({ kind: 'timer', do: 'start', timers: [{ seconds: 1, label: 'first' }, { seconds: 60, label: 'second' }] });
      at += 2000; tools.tick(); tools.leaveWorkIq(); shown = ''; at += 1000; tools.tick(); assert.match(shown, /first/i); at += 90000; tools.tick(); assert.match(shown, /One more is up too|second/i); }
    // the line named as one of the list is found on the glasses
    { const tools = made(); tools.take({ kind: 'list', do: 'start', title: '买菜清单', items: ['鸡蛋', '面包'] }); tools.leaveWorkIq(); const got = await say(tools, '删掉清单里的鸡蛋'); tools.away(); assert.match(tools.note, /1/, got.reply); }
    for (const text of ['empty my list', 'remove Zulu9 milk from my list', 'stop the timer', 'pause the timer', '清空清单']) {
      const tools = made(), before = JSON.stringify([tools.note, tools.older]);
      await say(tools, text);
      if (/empty|清空/.test(text)) tools.tap();                 // yes, at the question
      const back = await say(tools, /清/.test(text) ? '撤销' : 'undo');
      assert.doesNotMatch(back.reply + shown, /cannot be taken back|nothing to take back|无法撤销|没有可撤销/i, `${text}: ${back.reply}`);
      tools.away();
      assert.equal(JSON.stringify([tools.note.replace('Shopping：还剩 2 项', 'Shopping: 2 left'), tools.older]), before, `${text}: as it was`);
    }
  } finally { await stopped(child); fs.rmSync(dir, { recursive: true, force: true }); }
  const kept = { older: { timers: 1, reminders: 1, list: true }, timers: [], folder: path.join(os.tmpdir(), 'no-such-folder'), has: ['timer', 'list'] };
  for (const text of ['how long is left until Christmas', 'what is a timer interrupt', 'what is the best kitchen timer', 'what is the best timer', 'show me the list of US presidents', 'what is on the Michelin list', '什么是定时任务', '旅行清单一般有什么', 'how do reminders work', 'show me how to make a to-do list', 'check milk off my list', 'delete milk from my list', 'clear my list', 'delete my list', 'read the reminder clause in my contract']) assert.equal(older.match(text, kept), null, text);
  for (const text of ['what are my timers', 'how long is left', 'how much time is left on the timer', 'do I have any timers', 'what reminders have I got', 'show me my reminders please', 'how many timers are running', '我有什么计时器', '计时器还剩多久', '还剩多长时间', '看看我的提醒']) assert.ok(older.match(text, kept), text);
});
