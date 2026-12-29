// What a second reader got out of the apps switch. All words and apps here are made up.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { watched, shared, fakeModel, cloud } from './fixtures/watch.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { appsNamed, newest, askFirst, setSight } from '../assistant/sight.mjs';

const CODE = "app({ start(g) { g.show('x'); }, said(g, words, found) { g.save('last', found.text); g.show('noted'); } });";
const JSONED = { 'Content-Type': 'application/json' };
const TOOLS = { headers: { 'X-Tools': Buffer.from('{}').toString('base64') } };
const make = (dir) => { const s = makeGlassStore(path.join(dir, 'apps')); s.keep(s.save('', { name: 'Garden Log', stays: false }, CODE), { a: 'Quastelhof' }); };
const far = await fakeModel('Four.'), theBridge = shared({ env: cloud(far), before: make });
after(() => far.close());
/** The one bridge of these checks, with the switch on. What has left is never emptied: what the app holds must not be in it at any time. */
async function on() {
  const w = await theBridge();
  assert.equal((await w.post('pc/assistant-may', { appsSeen: true, company: 'OpenAI' }, { from: 'computer', headers: JSONED })).json.appsSeen, true);
  return { w, ours: { from: 'computer', headers: { ...JSONED, Origin: `http://localhost:${w.port}` } } };
}

test('an order and a question in one sentence that names an app: the question half is not sent either', async () => {
  const { w, ours } = await on();
  for (const q of ['Open my Garden Log app and what should I water?', 'Remind me at 5pm to open my Garden Log app and what is two and two?', 'Set a timer for five minutes for my Garden Log app and what is two and two?']) {
    for (const [how, say] of [['phone', async () => JSON.stringify(await w.ask(q, TOOLS))], ['chat', async () => (await w.post('chat/say', { text: q, language: 'en' }, ours)).text]]) {
      await w.post('reset');
      const at = far.asked.length, got = await say();
      assert.equal(far.asked.length, at, `${how}: ${q}: ${JSON.stringify(far.asked.slice(at)).slice(0, 300)}`);
      assert.match(got, /sentence of its own|Send what your Garden Log app holds/, `${how}: ${q}: ${got}`);
    }
  }
});

test('words to be written up or translated on a screen are your own: they run, and nothing of the app goes with them', async () => {
  const { w } = await on();
  const asked = await w.ask('Write a reply to Priya', TOOLS);
  assert.equal(asked.tool?.do, 'ask', JSON.stringify(asked));
  let at = far.asked.length;
  const wrote = await w.post('do/desk-write', { id: asked.tool.id, text: 'tell her my Garden Log app is great' }, { headers: JSONED });
  assert.ok(far.asked.length > at && !/Nothing was sent/.test(wrote.text), wrote.text);
  at = far.asked.length;
  const said = await w.post('do/interpret-say', { text: 'I enjoyed my Garden Log app', from: 'en', to: 'fr', yes: 'OpenAI' }, { headers: JSONED });
  assert.ok(far.asked.length > at && !/Nothing was sent/.test(said.text), said.text);
  assert.ok(!JSON.stringify(far.asked).includes('Quastelhof'));
});

test('an app with nothing saved: what CanUEven does with the sentence is done as with the switch off', async (t) => {
  // no app of one's own: "Next Meeting" comes with CanUEven and has nothing saved
  const far = await fakeModel('1. Read.\n2. Write.'), bare = await fakeModel('1. Read.\n2. Write.'); t.after(() => { far.close(); bare.close(); });
  const w = await watched(t, { env: cloud(far) }), none = await watched(t, { env: cloud(bare) });
  await w.post('pc/assistant-may', { appsSeen: true, company: 'OpenAI' }, { from: 'computer', headers: JSONED });
  for (const q of ['How do I prepare for my next meeting, step by step', 'Write a reply to Priya about my next meeting', 'How do you say my next meeting is at five in French?']) {
    await w.post('reset'); await none.post('reset');
    const [a, b] = [far.asked.length, bare.asked.length];
    const got = await w.ask(q, TOOLS), was = await none.ask(q, TOOLS);
    assert.deepEqual([got.tool?.kind, got.tool?.do], [was.tool?.kind, was.tool?.do], `${q}: ${JSON.stringify(got)} / ${JSON.stringify(was)}`);
    assert.equal(far.asked.length - a, bare.asked.length - b, q);
  }
});

test('the line about an empty app stands under an ordinary answer only', async (t) => {
  const far = await fakeModel(''); t.after(() => far.close());
  const w = await watched(t, { env: cloud(far), before: (dir) => { makeGlassStore(path.join(dir, 'apps')).save('', { name: 'Garden Log', stays: false }, CODE); } });
  await w.post('pc/assistant-may', { appsSeen: true, company: 'OpenAI' }, { from: 'computer', headers: JSONED });
  const got = await w.ask('What is in my Garden Log app?');
  assert.ok(far.asked.length > 0 && !/Nothing from your/.test(got.reply), got.reply);
});

// one data folder for both: the apps of a process are opened once
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'second-'));
after(() => fs.rmSync(d, { recursive: true, force: true }));
const ctxOf = (d) => ({ folder: path.join(d, 'kept'), appsFolder: path.join(d, 'apps'), cfg: { provider: { cloud: true, name: 'OpenAI', identity: 'a' } } });

test('apostrophes in a name do not matter', () => {
  const s = makeGlassStore(path.join(d, 'apps'));
  s.save('', { name: "Sam's Tools", stays: false }, CODE); s.save('', { name: 'Kims Garden', stays: false }, CODE);
  for (const q of ['What is in the Sams Tools app?', 'What is in the Sam’s Tools app?', "What is in the app Kim's Garden?"]) assert.equal(appsNamed(q, ctxOf(d)).length, 1, q);
});

test('a damaged file of what an app saved is not "nothing saved"', () => {
  const s = makeGlassStore(path.join(d, 'apps')), id = s.save('', { name: 'Garden Log', stays: false }, CODE), ctx = ctxOf(d);
  fs.writeFileSync(path.join(d, 'apps', id, 'data.json'), '{ "a": ["Quast');
  setSight(ctx.folder, ctx.cfg, true, 'OpenAI');
  for (let twice = 0; twice < 2; twice++) assert.deepEqual(askFirst('What is in my Garden Log app?', ctx), { nothing: true, name: 'Garden Log', long: false });
  s.forgetKept(id);
  assert.equal(askFirst('What is in my Garden Log app?', ctx).empty, true);
});

test('a time of day still to come is not when an entry was made, and a long number is not a date', () => {
  const now = Date.now(), rows = Array.from({ length: 60 }, (_, i) => ({ at: now - (60 - i) * 3600000, v: `entry number ${i} of a long enough list` }));
  rows[0].next = now + 3 * 3600000;
  rows[1].next = new Date(now + 3 * 3600000).toISOString();
  const text = newest({ log: rows }).lines.join('\n');
  assert.ok(text.includes('number 59 ') && !text.includes('number 0 ') && !text.includes('number 1 '), text.slice(0, 300));
  const lines = newest({ code: 3017620422003, other: 3900000000017, at: 3017620422003, seen: now }).lines.join('\n');
  assert.ok(lines.includes('code: 3017620422003') && lines.includes('other: 3900000000017'), lines);
  assert.match(lines, /^at: 2065-\d\d-\d\d \d\d:\d\d$/m);
  assert.match(lines, /^seen: 20\d\d-\d\d-\d\d \d\d:\d\d$/m);
});

test('"my" and two words is an everyday phrase, not the name of an app', () => {
  makeGlassStore(path.join(d, 'apps')).save('', { name: 'Wine Cellar', stays: false }, CODE);
  assert.equal(appsNamed('Does my Wine Cellar have a red one?', ctxOf(d)).length, 0);
  assert.equal(appsNamed('Does my Wine Cellar app have a red one?', ctxOf(d)).length, 1);
});

test('what is nested too deep to read is not "nothing saved"', () => {
  const s = makeGlassStore(path.join(d, 'apps')), id = s.save('', { name: 'Deep Box', stays: false }, CODE), ctx = ctxOf(d);
  s.keep(id, { a: { b: { c: { d: { e: { f: { g: { h: 'Quastelhof '.repeat(400) } } } } } } } });
  setSight(ctx.folder, ctx.cfg, true, 'OpenAI');
  assert.deepEqual(askFirst('What is in my Deep Box app?', ctx), { nothing: true, name: 'Deep Box', long: false });
});

test('an order about an app that cannot use the AI says why, not "that did not work"', async () => {
  const { w } = await on();
  const got = await w.ask('Open my Garden Log app and how do I boil an egg step by step', TOOLS), said = JSON.stringify(got);
  assert.doesNotMatch(said, /that did not work/i, said);
  assert.match(said, /sentence of its own/, said);
  assert.ok(!JSON.stringify(far.asked).includes('Quastelhof'));
});

test('an order in the same sentence as a question about an app is not dropped in silence', async () => {
  const { w, ours } = await on();
  for (const q of ['Add milk to the shopping list and quiz me about my Garden Log app', 'Set a timer for five minutes and what is in my Garden Log app?']) {
    await w.post('reset');
    const at = far.asked.length, got = await w.ask(q), line = (await w.post('chat/say', { text: q, language: 'en' }, ours)).text;
    assert.equal(far.asked.length, at, q);
    if (got.sight) assert.fail(`${q}: ${got.reply}`);
    assert.doesNotMatch(line, /Send what your/, line);
  }
  const got = await w.ask('Add milk to the shopping list and quiz me about my Garden Log app');
  assert.match(got.reply ?? '', /Nothing was changed or sent\. Say one thing at a time\./, JSON.stringify(got));
});

test('after an order about an app, the line speaks of the question, which named none', async () => {
  const { w } = await on();
  const at = far.asked.length, got = JSON.stringify(await w.ask('Open my Garden Log app and what goes with fish?', TOOLS));
  assert.equal(far.asked.length, at, got);
  assert.match(got, /Your question was not sent: ask it in a sentence of its own\./, got);
});

test('a single order that names an app is one thing: it is asked about, not told to say one thing at a time', async () => {
  const { w } = await on();
  for (const q of ['Add milk to my Garden Log app', 'Add milk and eggs to my Garden Log app']) {
    await w.post('reset');
    const got = await w.ask(q);
    assert.match(got.reply ?? '', /Send what your Garden Log app holds/, `${q}: ${JSON.stringify(got)}`);
    assert.ok(got.sight?.ticket, q);
  }
  assert.ok(!JSON.stringify(far.asked).includes('Quastelhof'));
});

test('a long answer after "Send" is all there on the glasses, over several pages, with "Sent to" last', async () => {
  const { default: sight } = await import('../glasses/sight.js');
  for (const [lang, reply] of [['en', `${Array.from({ length: 30 }, (_, i) => `Water plant number ${i + 1} in the morning.`).join('\n')}\n(Sent to OpenAI: Garden Log)`], ['zh', `${'早上给番茄和罗勒浇水，晚上看看土是不是干了。'.repeat(20)}\n(已发送给 OpenAI：菜园记录)`], ['en', undefined]]) {
    let at = 0;
    const tool = sight.create({ now: () => at, open: () => ({}), redraw: () => {}, isOpen: () => true, sure: () => true, post: async () => ({ reply }) });
    tool.take({ ticket: 'a', ask: 'Send it?', lang });
    at = 1000; tool.tap();
    await new Promise((r) => { setImmediate(r); });
    const seen = [];
    for (let i = 0, was = ''; i < 40; i++, tool.down()) { const now = tool.screen(); if (now.join('\n') === was) break; was = now.join('\n'); assert.ok(now.length <= 9, was); seen.push(...now.slice(0, -2)); }
    if (reply === undefined) continue;
    const bare = (s) => s.replace(/\s+/g, '');
    assert.equal(bare(seen.join('')), bare(reply), `${lang}: ${seen.join('|')}`);
    assert.ok(seen.length > 7, `${lang}: one page only`);
    assert.ok(seen.some((l) => l.startsWith('(')), `${lang}: "Sent to" begins no line of its own`);
  }
});
