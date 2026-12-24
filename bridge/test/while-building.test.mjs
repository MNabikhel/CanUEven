// What is said while an app is being made, or right around it. All words and apps are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { together, reply } from './fixtures/together.mjs';

const WISH = 'Make me an app for our stand-up that times who is speaking and names them';
/** A build under way: done() lets the builder's reply through. */
async function building(how) {
  const g = await together(how);
  let done;
  g.answers.push(new Promise((r) => { done = r; }));
  await g.say(WISH);
  if (how?.cloud) await g.tap();
  return { g, done: () => done(reply()) };
}
const kept = async (g, said, want = said) => {
  const r = await g.say(said);
  assert.equal(r.tool?.then, want, `${said}: ${r.reply}`);
};
const chat = async (g, said) => assert.match((await g.say(said)).reply, /An ordinary answer/, said);

test('a name, a length or a number said while an app is made is kept, also with an answer over it', { timeout: 180000 }, async () => {
  const { g, done } = await building();
  try {
    await kept(g, '90 seconds each');
    await kept(g, 'call it Daily Stand-up', '90 seconds each; call it Daily Stand-up');
    await kept(g, 'rest 10 seconds', '90 seconds each; call it Daily Stand-up; rest 10 seconds');
    await kept(g, 'rest 15 seconds', '90 seconds each; call it Daily Stand-up; rest 15 seconds');
    await chat(g, 'What is the capital of France?');
    await kept(g, '60 seconds each', 'call it Daily Stand-up; rest 15 seconds; 60 seconds each');
    await chat(g, 'How long do you boil an egg?');
    const r = await g.say('set a timer for 10 minutes');
    assert.equal(r.tool?.kind, 'timer', r.reply);
  } finally { done(); await g.close(); }
});

test('the same in Chinese, both scripts', { timeout: 180000 }, async () => {
  for (const said of [['每人90秒', '叫它每日站会', '休息10秒', '今天天气怎么样？'], ['每人90秒', '名字改成每日站會', '休息10秒鐘', '今天天氣怎麼樣？']]) {
    const g = await together();
    let done;
    try {
      if (/會/.test(said[1])) await g.call('settings', { chinese: 'traditional' });
      g.answers.push(new Promise((r) => { done = r; }));
      await g.say(WISH);
      for (const s of said.slice(0, 3)) { const r = await g.say(s); assert.ok(r.tool?.then?.endsWith(s), `${s}: ${r.reply}`); }
      await chat(g, said[3]);
      assert.equal((await g.say('定一个10分钟的计时器')).tool?.kind, 'timer');
    } finally { done?.(reply()); await g.close(); }
  }
});

test('with "Stop building this app?" up, a change is kept, yes stops and no goes on', { timeout: 180000 }, async () => {
  const ask = async (g) => { await g.pass(3); await g.tap(); assert.match(g.screen(), /Stop building this app|停止制作这个应用/); };
  const { g, done } = await building();
  try {
    for (const [s, want] of [['make it bigger'], ['90 seconds each'], ['also show which hour was worst', null]]) {
      await ask(g);
      const r = await g.say(s);
      assert.equal(r.tool?.do, 'watch', `${s}: ${r.reply}`);
      assert.ok(want === null ? r.tool.then.endsWith(s) : r.tool.then === (want ?? s), r.tool.then);
    }
    for (const s of ['no', 'keep going', '继续']) {
      await ask(g);
      const r = await g.say(s);
      assert.equal(r.tool?.do, 'watch', `${s}: ${r.reply}`);
      assert.match(g.screen(), /Building your app|正在制作应用/);
    }
    await ask(g); await chat(g, 'What is the capital of France?');
    await g.pass(3);
  } finally { done(); await g.close(); }
  const two = await building();
  try {
    await ask(two.g);
    assert.match((await two.g.say('yes')).reply, /Stopped/);
  } finally { two.done(); await two.g.close(); }
});

test('with a cloud builder a change kept while it is made is not sent before the swipe', { timeout: 180000 }, async () => {
  const { g, done } = await building({ cloud: true });
  try {
    await kept(g, '90 seconds each');
    await kept(g, 'call it Daily Stand-up', '90 seconds each; call it Daily Stand-up');     // both, and only as far as the screen shows them
    assert.equal(g.builds('cloud'), 1);
    assert.doesNotMatch(g.sent.map((s) => s.raw).join(), /90 seconds|Daily Stand-up/);
  } finally { done(); await g.close(); }
});

test('"also show ..." on an app that needed no model gets a card, and "undo that" is told the truth', { timeout: 180000 }, async () => {
  for (const cloud of [false, true]) {
    const g = await together({ cloud });
    try {
      await g.say('Make me an app that counts push-ups.');
      await g.say('goal 30');
      const r = await g.say('also show which hour was worst');
      assert.equal(r.tool?.do, 'offer', r.reply);
      assert.equal(g.builds(), 0, 'nothing is sent before the tap');
      await g.doubleTap();                                       // "just answer"
      await g.say('also show which hour was worst');
      await g.doubleTap();
      await g.say('open Push-Ups');
      await chat(g, 'What is the capital of France?');
      const u = await g.say('undo that');
      assert.doesNotMatch(u.reply, /Nothing was changed just now/);
      const how = /"(undo the change to Push-Ups)"/.exec(u.reply);
      assert.ok(how, u.reply);
      assert.match((await g.say(how[1])).reply, /as it was before the last change/);
    } finally { await g.close(); }
  }
});

test('"再显示…" on an open app gets a card', { timeout: 120000 }, async () => {
  const g = await together();
  try {
    await g.say('Make me an app that counts push-ups.');
    for (const s of ['也显示哪个小时最差', '還要顯示哪個小時最差']) {
      await g.say('open Push-Ups');
      const r = await g.say(s);
      assert.equal(r.tool?.do, 'offer', `${s}: ${r.reply}`);
      await g.doubleTap();
    }
  } finally { await g.close(); }
});

test('the same in Chinese: the words it says to say do take the change back', { timeout: 120000 }, async () => {
  const g = await together();
  try {
    await g.say('Make me an app that counts push-ups.');
    await g.say('goal 30');
    await chat(g, '今天天气怎么样？');
    const u = await g.say('撤销');
    const how = /“(.+)”/.exec(u.reply);
    assert.ok(how, u.reply);
    const back = await g.say(how[1]);
    assert.match(back.reply, /恢复到上次修改之前/, back.reply);
  } finally { await g.close(); }
});
