import { test } from 'node:test';
import assert from 'node:assert/strict';

test('with an app open, moving or cancelling a meeting is not a change to the app; what is on its screen still is', async () => {
  const { changeFor } = await import('../builder/wish.mjs');
  const open = { names: [], current: 'x', open: true };
  for (const s of ["Move my meeting with Dana to four o'clock", 'Reschedule the call with Sam to Friday', 'Cancel my three o clock meeting', 'Can you move my lunch with Ana to 1 pm', '把会议改到下午四点', "Move the call with mom to Sunday", '取消明天的会议']) assert.equal(changeFor(s, open), null, s);
  for (const s of ['Show my meetings bigger', 'move the clock to the left', 'move the meeting list to the top', 'show only the first meeting', 'move the meeting row to one line', "move the dinner section to Monday's column", '把会议标题挪到上面']) assert.ok(changeFor(s, open), s);
});

test('under an app builder question a sentence that is plainly no answer waits for a tap before a cloud service gets it', async () => {
  const builder = (await import('../features/builder.mjs')).default;
  const maker = { answering: () => 'j', jobs: () => [{ id: 'j', state: 'asking' }], job: () => ({ open: false }), names: () => [], current: () => ({ id: '', open: false }), news: () => ({}), passed() {}, look() {} };
  const at = (cloud) => ({ maker, features: [], cfg: { builder: { provider: { cloud }, service: 'openai' } } });
  for (const s of ['my password is hunter2', 'the PIN is 4821', 'my PIN: 4829', '4111 1111 1111 1111', 'my card number is on the fridge', 'what about my salary as a number', '我的密码是一二三四']) {
    const said = await builder.match(s, at(true));
    assert.notEqual(said?.do, 'answer', s);
    assert.equal((await builder.match(s, at(false)))?.do === 'confirm', false, `${s} stays here with a builder on this computer`);
  }
  assert.equal((await builder.match('my password is hunter2', at(true))).do, 'confirm');
  assert.deepEqual(await builder.match('answer: my password is hunter2', at(true)), { do: 'answer', id: 'j', text: 'my password is hunter2' });
  for (const s of ['push-ups', 'count my push-ups', 'how many glasses I drink', 'every 20 minutes', 'a countdown to Friday', 'the number of pages I read', 'show one stretch at a time', '每天八杯水', '记录我的俯卧撑', 'a password generator', '一个密码生成器']) assert.equal((await builder.match(s, at(true))).do, 'answer', s);
});

test('the answer to a bare "make me an app" is offered with the company and the words; only the tap builds (en, zh)', async () => {
  const builder = (await import('../features/builder.mjs')).default;
  for (const [lang, words] of [['en', 'a tracker for the birds I see'], ['zh', '记录我看到的鸟']]) {
    const calls = [], maker = { job: () => ({ open: true, stays: false }), answer: () => calls.push('answer'), drop: () => calls.push('drop'), atOnce: async () => null };
    const ctx = { maker, lang, zh: lang === 'zh', text: words, cfg: { builder: { provider: { cloud: true }, service: 'openai' } } };
    const got = await builder.run({ do: 'answer', id: 'j', text: words }, ctx);
    assert.equal(got.tool.do, 'offer', lang);
    assert.ok(got.reply.includes('OpenAI') && got.reply.includes(words), got.reply);
    assert.deepEqual(calls, ['drop'], 'nothing went to the builder');
  }
});

test('under an app builder question a sentence that looks like a question waits too; ordinary answers do not', async () => {
  const { looksAsked } = await import('../builder/wish.mjs');
  for (const s of ['should I tell him about it', 'would that work', 'could it be the other one', 'is this thing on?', 'do you think he knows', 'i wonder if she left', '能不能帮我看看']) assert.equal(looksAsked(s), true, s);
  for (const s of ['push-ups', 'count my push-ups', 'how many glasses I drink', 'do a countdown to Friday', 'have a list of my chores', 'a tracker for my sleep', 'what I eat each day', '每天八杯水', '记录我的俯卧撑']) assert.equal(looksAsked(s), false, s);
});

const asking = (open) => ({ answering: () => 'j', jobs: () => [{ id: 'j', state: 'asking' }], job: () => ({ open }), names: () => [], current: () => ({ id: '', open: false }), news: () => ({}), passed() {}, look() {}, expect() {} });
const cloudCtx = (open, about) => ({ maker: asking(open), features: [], about, cfg: { builder: { provider: { cloud: true }, service: 'openai' } } });

test('while "Use this as the answer?" is up, yes is the held sentence and no drops the card; neither is ever the answer', async () => {
  const builder = (await import('../features/builder.mjs')).default, card = { kind: 'meant', held: 'my password is hunter2' };
  for (const s of ['yes', 'Yes.', 'OK', '是的', '好']) assert.deepEqual(await builder.match(s, cloudCtx(false, card)), { do: 'answer', id: 'j', text: card.held }, s);
  for (const s of ['no', 'No.', 'never mind', '不要', '取消']) assert.deepEqual(await builder.match(s, cloudCtx(false, card)), { do: 'keep', id: 'j' }, s);
  for (const s of ['yes', 'no']) assert.deepEqual(await builder.match(s, cloudCtx(false)), { do: 'answer', id: 'j', text: s }, `${s} without the card`);
  const meant = (await import('../glasses/meant.js')).default.create({ open: () => true, ask() {} });
  meant.take({ kind: 'meant', use: true, offers: [{ say: 'answer: x', label: 'x' }] });
  assert.deepEqual(meant.about(), card && { kind: 'meant', held: 'x' });
});

test('a question about "my list" or "a phone number" is not held for the builder; a private statement still is', async () => {
  const builder = (await import('../features/builder.mjs')).default;
  for (const s of ['what about my list', 'how about my timer', 'what is a phone number']) assert.equal(await builder.match(s, cloudCtx(false)), null, s);
  for (const s of ['my password is hunter2', 'should I tell him']) assert.equal((await builder.match(s, cloudCtx(false))).do, 'confirm', s);
});

test('the computer chat does not send a held sentence, and the offer after it carries no "answer:"', async () => {
  const { makeAssistant } = await import('../chat/assistant.mjs');
  const got = await makeAssistant({ rules: async () => ({ name: 'builder', does: 'confirm', spends: true, run: async () => assert.fail('not run') }) }).order('x', { cloudBuilder: true });
  assert.equal(got.spends, 'answer');
  const builder = (await import('../features/builder.mjs')).default;
  const out = await builder.run({ do: 'answer', id: 'j', text: 'a bird list' }, { maker: { job: () => ({ open: true }), drop() {}, atOnce: async () => null }, lang: 'en', text: 'answer: a bird list', cfg: { builder: { provider: { cloud: true }, service: 'openai' } } });
  assert.equal(out.tool.ask, 'a bird list');
});

test('"no" on the card puts the builder\'s question back on the glasses, not a building screen (en, zh)', async () => {
  const builder = (await import('../features/builder.mjs')).default, glasses = (await import('../glasses/builder.js')).default;
  for (const [lang, question] of [['en', 'What should the app do?'], ['zh', '应用要做什么？']]) {
    let up = false;
    const tool = glasses.create({ now: () => 1000, open: () => (up = true), isOpen: () => up, leave() {}, tell() {}, takeOver: (show) => (show(), up = true), redraw() {}, ask() {}, other() {}, post: async () => ({}), get: async () => ({ id: 'j', state: 'asking', question, open: true }) });
    tool.take({ kind: 'builder', do: 'watch', id: 'j', lang });
    await new Promise((r) => setTimeout(r, 10));
    up = false;                                                              // the card took the display
    const got = await builder.run({ do: 'keep', id: 'j' }, { maker: { job: () => ({ question, open: true }), expect() {} }, lang, zh: lang === 'zh', cfg: {} });
    up = true; tool.take(got.tool);
    await new Promise((r) => setTimeout(r, 10));
    const shown = [tool.screen()].flat().join('\n');
    assert.ok(shown.replace(/\n/g, lang === 'zh' ? '' : ' ').includes(question), shown);
    assert.ok(!/Building|正在/.test(shown), shown);
    assert.ok(got.reply.includes(question), got.reply);
    assert.deepEqual(tool.about(), { kind: 'builder', id: 'j' });
  }
});

test('more ways of saying yes and no on the card; none of them is the answer, and other short answers stay answers', async () => {
  const builder = (await import('../features/builder.mjs')).default, card = { kind: 'meant', held: 'my password is hunter2' };
  for (const s of ["no, don't send it", "No, don't use it.", 'don’t send it', 'no thank you', 'No thanks', "no don't", 'nah', '不用了', '不要了', '不要发', '别发']) assert.equal((await builder.match(s, cloudCtx(false, card)))?.do, 'keep', s);
  for (const s of ['yes send it', 'Yes, use it.', 'send it', 'yes it is', 'yes please', '好啊']) assert.equal((await builder.match(s, cloudCtx(false, card)))?.text, card.held, s);
  for (const s of ['no sugar', 'yes day planner', 'not too often']) assert.equal((await builder.match(s, cloudCtx(false, card)))?.text, s, s);
});
