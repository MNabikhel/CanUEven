// Faults found by reading the joined "Build it with me", each run here on the real server with the real glasses
// screens and stand-ins: what may leave for a company, when the yes ends, and what the cards offer.
import test from 'node:test';
import assert from 'node:assert/strict';
import builder from '../features/builder.mjs';
import { changeFor } from '../builder/wish.mjs';
import { together as session } from '../builder/together.mjs';
import { together, until } from './fixtures/together.mjs';

const flat = (s) => String(s).replace(/\s*\n\s*/g, ' ');
const LONG = 'Change Push-Ups so that it shows how many days in a row I have done it, puts a small flame next to the number after three days, and cheers in a friendly way when the goal for the day is reached';
const START = 'Make me an app that counts my push-ups, goal twenty.';
const idle = (g) => until(async () => !(await g.call('pc/own-apps')).jobs?.some((j) => j.state === 'building'));
const cloudSent = (g) => g.sent.filter((s) => s.who === 'cloud' && s.building);

test('an app that needs no AI: with a cloud service chosen the card names no company, and no request goes out', async (t) => {
  const g = await together({ cloud: true }); t.after(() => g.close());
  // one that does send something names the company, as before
  assert.match((await g.say('make me a dream tracker')).screen, /^Send to OpenAI and build\?/); assert.equal(g.sent.length, 0);
  await g.doubleTap(); assert.equal(g.builds(), 0); g.sent.length = 0;
  const card = await g.say('make me a push-up counter'); assert.match(card.screen, /^Build this as an app\?/); assert.doesNotMatch(card.screen, /Send|OpenAI/);
  const app = await g.tap(); assert.match(app, /Push-Ups/); assert.match(app, /0 today/); assert.equal(g.sent.length, 0);
});

test('a spoken yes on a long card turns the page: nothing is sent before all of it was shown', async () => {
  const g = await together({ cloud: true });
  try {
    await g.say(START);
    let r = await g.say(LONG);
    assert.match(flat(r.screen), /Send to OpenAI/);
    assert.doesNotMatch(flat(r.screen), /until you close it/, 'the card is longer than one page');
    r = await g.say('yes');
    assert.equal(cloudSent(g).length, 0, 'nothing left with a page unread');
    const seen = [];
    for (let i = 0; i < 8 && !cloudSent(g).length; i++) { seen.push(flat(g.screen())); await g.say('yes'); await g.pass(); }
    assert.match(seen.join(' '), /until you close it/, 'the line about what follows was shown before anything went');
    assert.equal(cloudSent(g).length, 1);
    await idle(g);
  } finally { await g.close(); }
});

test('after another key, the first tap sends what its card shows and nothing said under the yes before', async () => {
  const g = await together({ cloud: true });
  try {
    await g.say(START);
    await g.say('Add a purple zebra picture.'); await g.tap(); await g.pass(4); await idle(g);
    assert.equal(cloudSent(g).length, 1);
    await g.call('settings', { build: { provider: 'openai', model: 'gpt-6.3-astra', apiKey: 'made-up-cloud-key-two', cloudOk: true } });
    await g.say('open Push-Ups');
    const r = await g.say('Make the title say Morning.');
    assert.match(flat(r.screen), /Send to OpenAI/);
    await g.tap(); await g.pass(4); await idle(g);
    assert.equal(cloudSent(g).length, 2);
    assert.doesNotMatch(cloudSent(g)[1].raw, /zebra picture\./);
  } finally { await g.close(); }
});

test('the yes ends with the app switched off and on, forget everything and a new conversation', async () => {
  const g = await together({ cloud: true });
  try {
    await g.say(START);
    const app = (await g.call('pc/own-apps')).apps.find((a) => !a.included);
    for (const [how, end] of [
      ['switched off and on', async () => { await g.call('pc/assistant-may', { id: `app:${app.id}`, on: false }); await g.call('pc/assistant-may', { id: `app:${app.id}`, on: true }); }],
      ['forget everything', async () => { await g.say('forget everything'); }],
      ['a new conversation', async () => { await g.say('new conversation'); }],
    ]) {
      await g.say('open Push-Ups');
      await g.say('Make the numbers bigger.'); await g.tap(); await g.pass(4); await idle(g);      // the yes is given
      const before = cloudSent(g).length;
      await end();
      await g.doubleTap(); await g.say('open Push-Ups');
      const r = await g.say('Make the numbers smaller.');
      await idle(g);
      assert.equal(cloudSent(g).length, before, `${how}: nothing goes without a new yes`);
      assert.match(flat(r.screen), /Send to OpenAI/, how);
      await g.doubleTap();
    }
  } finally { await g.close(); }
});

test('closed by voice, with or without its name, the yes ends at once', async () => {
  const g = await together({ cloud: true });
  try {
    await g.say(START);
    for (const how of ['close the app', 'close it', 'close Push-Ups', 'go home', '关掉应用']) {
      await g.say('open Push-Ups');
      await g.say('Make the numbers bigger.'); await g.tap(); await g.pass(4); await idle(g);
      const before = cloudSent(g).length;
      await g.say(how); await idle(g);
      assert.equal(cloudSent(g).length, before, `${how} is not a change`);
      await g.say('open Push-Ups');
      const r = await g.say('Make the numbers smaller.'); await idle(g);
      assert.equal(cloudSent(g).length, before, `${how}: nothing goes without a new yes`);
      assert.match(flat(r.screen), /Send to OpenAI/, how);
      await g.doubleTap();
    }
  } finally { await g.close(); }
});

// ---- the cards ----
const APP = { id: 'a1', name: 'Push-Ups' };
function world({ cloud = true, jobs = [], marked = false, canUndo = true } = {}) {
  const maker = { answering: () => '', jobs: () => jobs, job: () => null, names: () => [APP, { id: 'm1', name: 'Money Tank' }, { id: 'h1', name: 'My Habits' }], current: () => ({ id: '', open: false }), news: () => ({ state: 'ready' }), passed() {}, look() {}, expect() {}, waits: () => 0,
    atOnce: async () => null, marked: () => marked, recipeChange: () => null, canUndo: () => canUndo, later() {}, begin: (words, how) => ({ id: how.id || 'n1' }) };
  const ctx = (about, more = {}) => ({ maker, lang: 'en', zh: false, tools: true, text: '', about, features: [], cfg: { builder: { provider: { cloud }, service: cloud ? 'openai' : '' } }, ...more });
  const say = async (text, about = { kind: 'builder', id: APP.id }, more) => { const c = ctx(about, { ...more, text }), got = await builder.match(text, c); return got ? { got, ...(await builder.run(got, c)) } : null; };
  return { say, finds: (text) => builder.match(text, ctx({ kind: 'builder', id: APP.id }, { text })) };
}

test('an app that stays on this computer never has a card with a company on it', async () => {
  builder.forget('new');
  const w = world({ marked: true }); session.start(APP.id);
  const got = await w.say('could it show my best day?');
  assert.equal(got.tool.to, ''); assert.doesNotMatch(got.reply, /OpenAI/);
});

test('what every "put it back" card sends is understood, in English and both kinds of Chinese', async () => {
  for (const [said, lang] of [["I don't like it", 'en'], ['我不喜欢', 'zh'], ['我不喜歡', 'zh-Hant']]) {
    builder.forget('new');
    const w = world(); session.start(APP.id);
    const got = await w.say(said, undefined, { lang, zh: lang !== 'en' });
    const send = got.tool.offers[0].say;
    assert.equal(changeFor(send, { names: [APP], current: APP.id, open: true })?.undo, true, `${lang}: ${send}`);
  }
});

test('after a build that failed, thanks and shrugs build nothing, and other words are offered first', async () => {
  builder.forget('new');
  const w = world({ cloud: false, jobs: [{ id: 'f1', state: 'failed' }] });
  const failed = { kind: 'builder', id: 'f1' };
  for (const said of ['thank you', 'oh well', 'that is a shame', 'never mind', 'what a pity', '好吧', '谢谢', '算了', '真可惜']) assert.equal(await w.say(said, failed), null, said);
  const got = await w.say('a counter for the laps I swim', failed);
  assert.equal(got.tool.do, 'offer');
});

test('"put it back" is offered only when there is an earlier version', async () => {
  builder.forget('new');
  const w = world({ canUndo: false }); session.start(APP.id);
  const got = await w.say("I don't like it");
  assert.notEqual(got?.tool?.kind, 'meant');
});

test('after another key or company, what was said under the old yes never goes along', async () => {
  session.end(); session.allow('k', 'OpenAI', 1); session.remember('k', 'said for the first key', { shared: true });
  session.allow('k', 'Anthropic', 2);
  assert.deepEqual(session.earlier('k', { cloud: true }), []);
});

test('把它关掉 with two reminders and no app being shaped stops today\'s, as before', async () => {
  const { stopped } = await import('../features/basics.mjs');
  for (const said of ['把它关掉', '关掉它', '把它停掉', 'turn it off', 'stop that']) assert.equal(stopped(said), null, said);
  assert.equal(stopped('cancel timer 930'), 'timer 930');
});

test('close it, leave it and go home leave what is on the display alone; on a card "leave it" is no', async () => {
  for (const about of [{ kind: 'timer', timers: [] }, { kind: 'list' }]) for (const said of ['close it', 'leave it', '关掉它', 'go home']) {
    builder.forget('new'); const w = world(); session.start(APP.id);
    assert.equal(await w.say(said, about), null, `${said} over a ${about.kind}`);
  }
  builder.forget('new'); const w = world(); session.start(APP.id);
  assert.equal((await w.say('close it')).got.do, 'end');
  session.start(APP.id);
  const card = await w.say('could it show my best day?');
  assert.equal((await w.say('leave it', { kind: 'builder', offer: card.tool.ticket })).got.do, 'no');
});

test('talk to people in the room is not about the app, and while it is built is never queued', async () => {
  const said = ['Just a minute sweetie', 'Put your cup down', 'That\'s it, no more', 'I need two more eggs', 'Add the butter', 'Add the butter.'];
  builder.forget('new'); const w = world(); session.start(APP.id);
  for (const text of said) assert.equal(await w.say(text), null, text);
  const b = world({ jobs: [{ id: APP.id, state: 'building', step: 'writing', startedAt: Date.now(), name: APP.name, request: 'x' }] });
  builder.forget('new'); session.start(APP.id);
  assert.equal(await b.say('Add the butter.'), null);
  for (const text of ['also make it cheer when I get to eight', 'make the numbers bigger']) assert.equal((await b.say(text))?.got.do, 'then', text);
});

test('undo after a no, try again, rubbish and go back', async () => {
  const w = world(); builder.forget('new'); session.start(APP.id);
  for (const text of ['no undo that', 'no, undo that']) assert.equal((await w.finds(text))?.undo, true, text);
  for (const text of ['this is rubbish', 'I hate it', 'go back']) { session.start(APP.id); assert.equal((await w.say(text))?.got.do, 'dislike', text); }
  for (const text of ['try again', 'again', '再试一次']) {
    builder.forget('new');
    const f = world({ jobs: [{ id: 'f1', state: 'failed', request: 'count the laps I swim', name: 'count the laps I swim' }] });
    const got = await f.say(text, { kind: 'builder', id: 'f1' });
    assert.equal(got?.got.do, 'offer', text); assert.equal(got.got.wish, 'count the laps I swim', text);
  }
});

test('with the app on the display, a card needs a sign that the sentence is about it', async () => {
  const w = world(); builder.forget('new'); session.start(APP.id);
  for (const said of ['dinner is ready', 'the kids are asleep', 'put your shoes on', '晚饭好了', 'that is a shame', 'too bad', "that's too bad", '真可惜', '好吧']) assert.equal(await w.say(said), null, said);
  for (const said of ['could it show my best day?', 'show the number first', 'I would like it simpler']) assert.equal((await w.say(said))?.tool?.do, 'offer', said);
});

test('a sentence that names another app is never about the open one', async () => {
  builder.forget('new'); const w = world(); session.start(APP.id);
  for (const said of ['Track that I spent 4 pounds on coffee in my money tank', 'put a goal in my habits app']) assert.equal(await w.say(said), null, said);
});

test('over a slow connection the opener never comes back over the app that was made after it', async () => {
  for (const [up, down] of [[100, 100], [0, 1500]]) {
    const g = await together({ slow: { up, down } });
    try {
      await g.say("Let's make an app together.");
      await g.say('Count my push-ups, goal twenty.');
      const seen = [];
      for (const end = Date.now() + 6000; Date.now() < end;) { await g.pass(1); seen.push(flat(g.screen())); await new Promise((r) => setTimeout(r, 40)); }
      const after = seen.slice(seen.findIndex((s) => /0 of 20 today/.test(s)));
      assert.match(seen.at(-1), /0 of 20 today/, `${up}/${down}`);
      assert.deepEqual(after.filter((s) => !/0 of 20 today/.test(s)), [], `${up}/${down}`);
    } finally { await g.close(); }
  }
});

test('a point that was counted while the answer to the touch got lost: the glasses do not make anybody touch again', async (t) => {
  const g = await together(); t.after(g.close);
  await g.say('open score'); for (let i = 0; i < 3; i++) await g.down(); await g.tap(); const before = g.screen();
  g.loses = 'app-touch'; g.tools.up(); const seen = []; for (let i = 0; i < 80; i++) { await g.pass(1); if (g.screen() !== seen.at(-1)) seen.push(g.screen()); await new Promise((r) => setTimeout(r, 25)); }
  assert.notEqual(g.screen(), before, 'the point is there'); assert.ok(seen.every((s) => !/arrive/.test(s)), seen.join('\n--\n'));
});

test('LM Studio stops while it writes an app or a change: "Try again" comes first, no stronger model is offered, and the app is as it was', async () => {
  const { failure } = await import('../panel/builder.js'), g = await together();
  const job = async () => { const { jobs } = await g.call('pc/own-apps'); assert.equal(jobs.length, 1); return jobs[0]; }, cut = { half: 'NAME: Wha' };
  try {
    g.answers.push(cut); await g.say('make me an app that reads whale songs'); assert.ok(await g.shows(/could not be built/), g.screen());
    let j = await job(); assert.deepEqual([j.kind, j.why, failure(j).ways, failure(j).title], ['brokeOff', 'The model server stopped in the middle of its reply.', ['again', 'simpler'], 'This app could not be built.']);
    await g.call('pc/own-apps-drop', { id: j.id }); const { id } = await g.call('pc/own-apps-build', { request: j.request });       // the press on "Try again"
    await until(async () => (await g.call('pc/own-apps')).apps.some((a) => a.id === id));
    g.answers.push(cut); await g.call('pc/own-apps-change', { id, request: 'make it blue' });
    j = await until(async () => { const { jobs } = await g.call('pc/own-apps'); return jobs[0]?.state === 'failed' && jobs[0]; });
    assert.deepEqual([j.kind, j.change, j.request, failure(j).ways], ['brokeOff', true, 'make it blue', ['again', 'simpler']]);
    assert.ok((await g.call('pc/own-apps')).apps.some((a) => a.id === id));
    // refused at once, because the model crashed: the same
    g.answers.push({ refused: 'The model has crashed without additional information. (Exit code: 11)' }); await g.call('pc/own-apps-drop', { id }); await g.call('pc/own-apps-build', { request: 'app that reads owl songs' });
    j = await until(async () => { const { jobs } = await g.call('pc/own-apps'); return jobs[0]?.state === 'failed' && jobs[0]; });
    assert.match(j.why, /stopped working\. Try again/); assert.deepEqual(failure(j).ways, ['again', 'simpler']);
  } finally { await g.close(); }
  const c = await together({ cloud: true });
  try {
    c.answers.push(cut); await c.call('pc/own-apps-build', { request: 'app that reads owl songs', stays: false, since: Date.now() });
    const j = await until(async () => { const { jobs } = await c.call('pc/own-apps'); return jobs[0]?.state === 'failed' && jobs[0]; });
    assert.deepEqual([j.why, j.to, failure(j).ways, c.builds('cloud')], ['OpenAI stopped in the middle of its reply.', 'OpenAI', ['again', 'simpler'], 1], 'and nothing is sent again by itself');
  } finally { await c.close(); }
  const { inWords } = await import('../panel/words.js'); assert.equal(inWords('zh')('The model server stopped in the middle of its reply.'), '模型服务器回答到一半就停了。');
  // what the model could not do keeps its own advice
  assert.deepEqual(failure({ kind: 'broken' }).ways, ['simpler', 'stronger']); assert.deepEqual(failure({ kind: 'small' }).ways, ['stronger', 'simpler']);
});
