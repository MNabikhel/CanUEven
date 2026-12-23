// A sentence without its own noun (features/thread.mjs): two turns each, a third of them Chinese. In test/fixtures/thread.json:
// [name, first sentence, second sentence, what it should become, what else is there]. "ask": a question back and nothing
// done; "model": no feature takes it; "none": words only. "unasked" counts a deed nobody asked for, and must stay none.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { featureFor, forgetFeatures, FEATURES } from '../features/index.mjs';
import thread, { follow, noteThing, forgetThread, HOLDS_MS } from '../features/thread.mjs';
import { noteOrder } from '../features/takeback.mjs';
import { againIn } from '../features/talk.mjs';
import { isChinese } from '../lib.mjs';
import { watched } from './fixtures/watch.mjs';

const CASES = JSON.parse(fs.readFileSync(new URL('fixtures/thread.json', import.meta.url), 'utf8'));
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'thread-'));
fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: true, encryptedOnly: false, items: [] }));
test.after(() => fs.rmSync(folder, { recursive: true, force: true }));
const context = (text, over) => ({
  text, later: (more) => context(more.text ?? text, over), zh: isChinese(text), lang: isChinese(text) ? 'zh' : 'en', typed: true, tools: true, about: null, has: [], timers: [], last: null, zone: 'UTC', folder, appsFolder: folder,
  cfg: { provider: {}, chinese: 'simplified' }, script: async (t) => t, keepInTalk: () => () => {}, talk: () => [], maker: undefined, ...over,
});
/** One sentence as server.mjs gives it to the features. */
async function say(text, features, over) {
  const ctx = context(text, over);
  const wanted = await featureFor(text, ctx, features);
  if (!wanted) { noteOrder(null, ctx); return null; }
  const got = await wanted.feature.run(wanted.asked, ctx);
  const tools = [got.tool, ...(got.also ?? []).map((a) => a.tool)].filter((t) => t && t.kind !== 'did');
  noteOrder({ feature: wanted.asked.feature?.name ?? wanted.feature.name, tools }, ctx);
  return got;
}
function became(got) {
  if (!got) return 'model';
  const t = got.tool;
  if (!t) return /[?？]|例如|Say|请说/u.test(got.reply ?? '') ? 'ask' : 'none';
  if (t.kind === 'timer') return ['timer', t.do, t.do === 'add' || t.do === 'start' ? t.seconds : '', t.do === 'start' ? t.label : t.name].filter((x) => x !== '' && x !== undefined).join(' ');
  if (t.kind === 'list') return ['list', t.do, t.do === 'add' ? t.items.join(',') : t.do === 'change' ? [t.off?.length ? `off:${t.off.join(',')}` : '', t.add?.length ? `add:${t.add.join(',')}` : ''].join('') : ''].filter(Boolean).join(' ');
  return t.kind;
}
const harmless = (b) => ['model', 'none', 'ask', 'again'].includes(b) || /^(?:timer|list) show\b/.test(b);

async function measure(features) {
  const out = { right: 0, wrong: [], unasked: [] };
  for (const [name, before, after, want, more = {}] of CASES) {
    forgetFeatures('new');
    let first = null;
    for (const s of before.split('|')) if (s && !first?.tool) first = await say(s, features, {});
    const made = first?.tool?.kind === 'timer' && first.tool.do === 'start' ? (first.tool.timers ?? [first.tool]) : [];
    const timers = [...made.map(({ label, seconds }) => ({ label, seconds })), ...(more.also ?? [])];
    const about = first?.tool?.kind === 'timer' ? { kind: 'timer', timers } : first?.tool?.kind === 'list' ? { kind: 'list', at: 0, items: (first.tool.items ?? []).map((text) => ({ text, done: false })) } : null;
    const last = before ? { text: before.split('|')[0], answered: !first, ordered: Boolean(first) } : null;
    const over = { about, timers, has: [...(timers.length ? ['timer'] : []), ...(first?.tool?.kind === 'list' ? ['list'] : [])], last };
    // server.mjs: words that change the last answer, unless they are about a thing
    const again = againIn(after, context(after, over)) && !(features.includes(thread) && follow(after, context(after, over)) && last && !last.answered);
    const raw = again && last?.answered ? null : await say(after, features, over);
    const got = again && last?.answered ? 'again' : became(raw);
    if (want.split('|').includes(got)) out.right++;
    else (harmless(got) ? out.wrong : out.unasked).push(`${name}: "${after}" -> ${got} (want ${want})`);
  }
  return out;
}

test('a sentence without its noun goes to what was last spoken of, and nothing is done that nobody asked for', async (t) => {
  const before = await measure(FEATURES.filter((f) => f !== thread)), after = await measure(FEATURES);
  for (const [when, got] of [['before', before], ['after', after]]) t.diagnostic(`${when}: ${got.right} right, ${got.wrong.length} wrong, ${got.unasked.length} unasked of ${CASES.length}`);
  if (process.env.THREAD_REPORT) console.log(before, after);
  assert.deepEqual(after.unasked, []);
  // one miss that stays: a reminder that still waits for its tap has no time to be asked about yet
  assert.deepEqual(after.wrong, ['reminder when: "when is it" -> model (want reminders|ask)']);
});

test('what was spoken of is forgotten after three minutes and with the conversation', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000000 });
  const ctx = context('is it done yet', { timers: [{ label: 'pasta', seconds: 600 }] });
  const spoke = () => noteThing({ feature: 'basics', tools: [{ kind: 'timer', do: 'start', label: 'pasta', seconds: 600 }] }, ctx);
  spoke();
  assert.deepEqual(follow('is it done yet', ctx), { say: 'how long is left on the pasta timer' });
  t.mock.timers.tick(HOLDS_MS + 1);
  assert.equal(follow('is it done yet', ctx), null);
  spoke(); forgetThread();
  assert.equal(follow('is it done yet', ctx), null);
});

test('the question back can be answered, and only by the next sentence', async () => {
  forgetFeatures('new');
  await say('set a pasta timer for ten minutes', FEATURES, {});
  assert.equal(became(await say('and one for the rice', FEATURES, {})), 'ask');
  assert.equal(became(await say('twelve minutes', FEATURES, {})), 'timer start 720 rice');
  forgetFeatures('new');
  await say('set a pasta timer for ten minutes', FEATURES, {});
  await say('and one for the rice', FEATURES, {});
  await say('why is the sky blue', FEATURES, {});
  assert.equal(follow('twelve minutes', context('twelve minutes', {})), null);
});

test('what only holds a word of the question back, or comes from something else on the display, does nothing', async () => {
  forgetFeatures('new');
  await say('add milk to my list', FEATURES, { has: ['list'] });
  await say('put that on there too', FEATURES, { has: ['list'] });
  for (const s of ['good morning', 'thank you', 'bread']) assert.equal(follow(s, context(s, { has: ['list'] })), null, s);
  for (const s of ['and good night too', '还有别的吗', '还有就是', '再定一个吧']) assert.equal(follow(s, context(s, { has: ['list'] }))?.say, undefined, s);
  forgetFeatures('new');
  await say('set a pasta timer for ten minutes', FEATURES, {});
  const two = { timers: [{ label: 'pasta', seconds: 600 }, { label: 'egg', seconds: 360 }, { label: 'tea', seconds: 240 }] };
  assert.match(follow('stop the other one', context('stop the other one', two)).ask, /egg timer or the tea timer/);
  assert.equal(follow('how do I boil an egg', context('how do I boil an egg', two)), null);
  assert.equal(follow('stop it', context('stop it', { about: { kind: 'stopwatch' } })), null);
  assert.equal(follow('再定一个', context('再定一个', {})), null);
});

test('through the server: "longer" after a timer is the timer\'s, not the last answer\'s', async (t) => {
  const w = await watched(t, { answer: 'The sky is blue because of the air.' });
  const tools = (timers) => ({ headers: { 'X-Tools': Buffer.from(JSON.stringify({ timers, has: timers.length ? ['timer'] : [] })).toString('base64') } });
  await w.ask('why is the sky blue', tools([]));
  await w.ask('set a pasta timer for ten minutes', tools([]));
  const got = await w.ask('make it five minutes longer', tools([{ label: 'pasta', seconds: 600 }]));
  assert.deepEqual([got.tool?.kind, got.tool?.do, got.tool?.seconds, got.tool?.name], ['timer', 'add', 300, 'pasta']);
  assert.match((await w.ask('and one for the rice', tools([{ label: 'pasta', seconds: 900 }]))).reply, /How long for the rice\?/);
});
