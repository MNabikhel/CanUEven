// Faults found in making an app by talking. All words and apps are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { wishFor, changeFor, whereFor } from '../builder/wish.mjs';
import { plainlyNot, makeTogether } from '../builder/together.mjs';
import { together, reply, until } from './fixtures/together.mjs';
import { wrap, LINE_WIDTH } from '../glasses/text.js';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

test('a résumé for an app programmer is no wish for an app; a wish for an app still is', () => {
  for (const said of ['帮我做个应用程序员的简历', '幫我做個應用程式員的簡歷', '帮我写一个应用开发工程师的简历', '帮我做一个应用工程师的自我介绍', '幫我寫一個應用程式開發人員的履歷']) assert.equal(wishFor(said), null, said);
  for (const said of ['帮我做个应用，记录我喝了几杯水', '做一个应用程序显示倒计时给我看', '幫我做一個應用程式，記錄喝水', '做一个应用帮我记单词']) assert.ok(wishFor(said), said);
});

test('"can you add a line with a reminder?" in Chinese is about the app; other questions are not', () => {
  for (const said of ['能加一行提醒吗', '能加一行提醒嗎', '可以加一行字吗', '能不能显示一个目标吗']) assert.equal(plainlyNot(said), false, said);
  for (const said of ['这个字怎么读', '能加一个闹钟吗', '你能帮我吗', '今天会下雨吗', '能吃吗']) assert.equal(plainlyNot(said), true, said);
});

test('"恢复" alone takes the change back only with the app on the display', () => {
  for (const said of ['恢复', '恢復', '还原一下']) {
    assert.deepEqual(changeFor(said, { current: 'a', open: true }), { id: 'a', undo: true }, said);
    assert.equal(changeFor(said, { current: 'a', open: false }), null, said);
  }
});

test('an app that is opened is the subject only when no other is, and with no yes', () => {
  let t = 0;
  const s = makeTogether({ now: () => t });
  s.look('a'); assert.equal(s.id(), 'a'); assert.equal(s.onlyOpened(), true); assert.equal(s.allowed('a', 'OpenAI', 'k'), false);
  s.allow('a', 'OpenAI', 'k'); s.look('b'); assert.equal(s.id(), 'a', 'opening another takes nothing over'); assert.equal(s.allowed('a', 'OpenAI', 'k'), true);
  t += 11 * 60000; s.look('b'); assert.equal(s.id(), 'b'); assert.equal(s.allowed('b', 'OpenAI', 'k'), false);
});

const made = async (g) => { const r = await g.say('Make me an app that counts push-ups.'); assert.equal(r.tool?.kind, 'app', JSON.stringify(r)); };

test('on the next day an opened app is the subject: what is said about it is understood', { timeout: 180000 }, async () => {
  const g = await together();
  try {
    await made(g);
    for (const said of ['say it more simply', '说简单一点', '能加一行提醒吗']) {
      await g.restart();
      await g.say('open Push-Ups');
      const before = g.builds(), r = await g.say(said);
      assert.ok(g.builds() > before || r.tool?.kind === 'builder', `${said}: ${JSON.stringify(r).slice(0, 300)}`);
      await wait(1500); await g.pass(3); await g.doubleTap(); await g.doubleTap();
    }
    // an ordinary question over the opened app still reaches the model
    await g.restart(); await g.say('open Push-Ups');
    assert.match((await g.say('What is the capital of France?')).reply, /An ordinary answer/);
  } finally { await g.close(); }
});

test('with an answer over the app, "close the app" says that it is closed', { timeout: 120000 }, async () => {
  const g = await together();
  try {
    await made(g); await g.say('open Push-Ups');
    await g.say('What is the capital of France?');
    assert.match((await g.say('close the app')).reply, /^Push-Ups is closed\.$/);
  } finally { await g.close(); }
});

test('the check\'s own glasses wait for a busy computer: after a tap the screen has moved on', { timeout: 120000 }, async () => {
  const g = await together({ cloud: true, busy: 300 });
  try {
    await g.say('Make me an app that counts Quastel push-ups.');
    assert.match(g.screen(), /Send to OpenAI/);
    await g.tap();
    assert.doesNotMatch(g.screen(), /Send to OpenAI/);
  } finally { await g.close(); }
});

test('an app with a chart or a graph is one for the glasses; a game or a map stays one for the computer', async (t) => {
  for (const wish of ['app that shows my spending as a chart', 'app that shows my steps as a graph by month', 'app with a graph of my weight', '应用，用图表显示我的开销']) assert.equal(whereFor(wish), 'glasses', wish);
  for (const wish of ['chart racing game', 'chess game', 'app that shows a map of my town', 'app that shows my spending as a chart on my computer']) assert.equal(whereFor(wish), 'computer', wish);
  const g = await together(); t.after(() => g.close());
  const r = await g.say('make me an app that shows my spending as a chart'); assert.equal(r.tool?.kind, 'builder', r.reply); assert.match(r.reply, /the glasses say when it is ready/);
  await until(async () => !(await g.call('pc/own-apps')).jobs.length); assert.equal(g.builds(), 1); assert.equal((await g.call('apps')).apps.length, 0);
});

test('with a cloud service, a wish for the computer said on the glasses waits under Apps, once, and nothing is sent before the press there', async (t) => {
  const g = await together({ cloud: true }); t.after(() => g.close());
  const r = await g.say('create a ping pong game'); await g.say('create a ping pong game');
  assert.match(r.reply, /^Nothing is built yet: [^]*Your wish waits there under Apps[^]*Press Build it there: only then are your words sent to OpenAI\.$/); assert.ok(wrap(r.reply, LINE_WIDTH, 99).length <= 9, r.reply);
  assert.match((await g.say('做一个乒乓球游戏')).reply, /^还没有制作：[^]*“开始制作”[^]*OpenAI。$/);
  const there = async () => (await g.call('apps')).apps.map((a) => [a.request, a.state, a.wished]);
  assert.deepEqual((await there()).sort(), [['ping pong game', 'failed', true], ['乒乓球游戏', 'failed', true]].sort()); assert.equal(g.sent.length, 0);
  assert.equal((await g.say('is my app ready yet?')).reply, 'No app is being built right now. Your wish is on the computer, under Apps. Look there.');
  // they are in memory only, so they are not among what is saved, and "forget everything" takes them
  const holds = (await g.say('what do you know about me?')).reply; assert.match(holds, /^Nothing you said is saved by CanUEven\./); assert.match(holds, /In memory: what you asked for in 2 apps \(2 for the computer, not built\)\./);
  assert.match((await g.say('forget everything')).reply, /What you asked for in an app that is not finished is gone\./); assert.deepEqual(await there(), []);
});

test('"is my app ready yet?" is answered from what is so: being made, ready, not made, or nothing is being made', async (t) => {
  const g = await together(); t.after(() => g.close());
  const asks = ['is my app ready yet?', '我的应用好了吗？', '我的應用做好了嗎'];
  for (const [i, none] of [/^No app is being built right now\. To see yours, say "show my apps"\.$/, /^现在没有在制作应用。/, /^现在没有在制作应用。/].entries()) assert.match((await g.say(asks[i])).reply, none);
  let go; g.answers.push(new Promise((r) => { go = r; })); await g.say('make me an app that shows my bin days'); await g.doubleTap();
  assert.match((await g.say(asks[0])).reply, /^Still being built, \d+:\d\d so far\./); assert.match((await g.say(asks[1])).reply, /^还在制作/);
  go(reply('Bin Day', 'bins')); await until(async () => !(await g.call('pc/own-apps')).jobs.length); await g.pass(3); await g.doubleTap();
  const r = await g.say('is the app done?'); assert.equal(r.reply, '"Bin Day" is ready. To open it, say "open Bin Day".'); assert.match(await g.tap(), /bins: 0/, 'and a tap opens it');
  assert.equal((await g.say(asks[1])).reply, '“Bin Day”做好了。要打开它，请说“打开Bin Day”。');
  g.answers.push({ refused: 'made up trouble' }); await g.say('make me an app that shows my shifts'); await until(async () => (await g.call('pc/own-apps')).jobs.some((j) => j.state === 'failed'));
  assert.match((await g.say(asks[0])).reply, /^It could not be built\. .*made up trouble/);
  // a change that failed is not an app that was not built; one of a deleted app, or from before a newer app, is not what is asked about
  g.answers.push({ refused: 'made up trouble' }); await g.say('change Bin Day so that the text is bigger'); await until(async () => (await g.call('pc/own-apps')).jobs.some((j) => j.change && j.state === 'failed'));
  assert.match((await g.say(asks[0])).reply, /^It could not be changed\. The app is as it was\. .*made up trouble/); assert.match((await g.say(asks[1])).reply, /^没有改成。应用还是原来的样子。/);
  g.answers.push({ refused: 'made up trouble' }); await g.say('make me an app that shows my tides'); await until(async () => (await g.call('pc/own-apps')).jobs.filter((j) => j.state === 'failed').length > 1);
  await g.say('make me an app that counts my push-ups'); assert.match((await g.say('我的應用程式好了嗎')).reply, /^现在没有在制作应用。/); assert.doesNotMatch((await g.say(asks[0])).reply, /could not/);
  g.answers.push({ refused: 'made up trouble' }); await g.say('change Bin Day so that the text is smaller'); await until(async () => (await g.call('pc/own-apps')).jobs.some((j) => j.change && j.state === 'failed' && j.request.includes('smaller')));
  assert.match((await g.say(asks[0])).reply, /could not be changed/); await g.say('delete Bin Day'); assert.match(await g.tap(), /is deleted/); assert.doesNotMatch((await g.say(asks[0])).reply, /could not/, 'that app is gone');
  // about something else it stays a question for the AI
  for (const other of ['is dinner ready yet?', 'is my app ready for the app store?']) assert.equal((await g.say(other)).reply, 'An ordinary answer.', other);
});

test('"how do I close this app?" with an app open says how that app is closed, and it is so; with none open it is about CanUEven', async (t) => {
  const g = await together(); t.after(() => g.close());
  const first = /^Double tap on the first screen\. The glasses ask first\.$/;
  assert.match((await g.say('how do I close this app?')).reply, first); await g.doubleTap();
  for (const [said, want] of [['How do I close this app?', /^Double tap to put these words away\. Double tap once more, and the app closes\.$/], ['怎么关闭这个应用', /^点两下触控板，先关掉这段话。再点两下，就关闭应用。$/], ['怎麼關閉這個應用？', /^点两下触控板，先关掉这段话。再点两下，就关闭应用。$/]]) {
    await g.say('make me an app that counts my push-ups'); assert.equal(g.tools.open, 'app');
    assert.match((await g.say(said)).reply, want); await g.doubleTap(); assert.equal(g.tools.open, 'app', 'the words are gone, the app is there'); await g.doubleTap(); assert.equal(g.tools.open, '', 'closed');
  }
  await g.say('open Push-Ups'); assert.match((await g.say('how do I leave CanUEven?')).reply, first);
});
