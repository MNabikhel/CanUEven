// Three faults in what is said while an app is made: a new name said in other words left the old one and "is changed";
// "also show" and the settings dropped each other; several kept changes were cut on the screen that offers them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { together, reply } from './fixtures/together.mjs';
import { joined, setsIt, renames } from '../builder/together.mjs';
import { makeTools } from '../glasses/index.js';
import { LINES, LINE_WIDTH, widthOf } from '../glasses/text.js';

const NAMES = ['call it Daily Stand-up', 'the name is Daily Stand-up', 'its name is Daily Stand-up', 'the name should be Daily Stand-up',
  '把它改叫每日站会', '改叫每日站会', '把它改叫每日站會', '名字改成每日站会', '叫它每日站会', 'change the name to Daily Stand-up'];

test('every way of saying a name that is kept is also read as a new name', () => {
  for (const said of NAMES) {
    if (!/change the name/.test(said)) assert.equal(setsIt(said), 'name', said);
    assert.ok(renames(said), said);
    assert.ok(renames(`90 seconds each; ${said}`), said);
  }
  for (const said of ['90 seconds each', 'also show the total', 'make it bigger', 'show who is next']) assert.ok(!renames(said), said);
});

test('settings and "also show" are all kept, in both directions', () => {
  const two = '90 seconds each; call it Daily Stand-up';
  assert.equal(joined(two, 'also show the total'), `${two}; also show the total`);
  assert.equal(joined('also show the total', '90 seconds each'), 'also show the total; 90 seconds each');
  assert.equal(joined(`${two}; also show the total`, '60 seconds each'), 'call it Daily Stand-up; also show the total; 60 seconds each');
  assert.equal(joined('also show the total', 'also show the average'), 'also show the total; also show the average');
  assert.equal(joined('also show the total', 'also show the total'), 'also show the total');
});

const WISH = 'Make me an app for our stand-up that times who is speaking and names them';
async function made(changeAnswer, said) {
  const g = await together();
  let done;
  g.answers.push(new Promise((r) => { done = r; }));
  await g.say(WISH);
  let last;
  for (const s of said) last = await g.say(s);
  g.answers.push(changeAnswer);
  done(reply('Speaker Timer'));
  assert.ok(await g.shows(/Down: make that change|下滑：做这个修改/), g.screen());
  return { g, last };
}

test('a new name said as "the name is ..." is the name; one the model did not take is not called changed', { timeout: 180000 }, async () => {
  for (const [said, answer, want, never] of [
    ['the name is Daily Stand-up', 'Daily Stand-up', /"Daily Stand-up" is changed/],
    ['the name is Daily Stand-up', 'Speaker Timer', /"Speaker Timer" kept its old name/, /is changed/],
  ]) {
    const { g } = await made(reply(answer, 'v2'), [said]);
    try {
      await g.down();
      assert.ok(await g.shows(/is changed|kept its old name|could not be changed/), g.screen());
      const screen = g.screen().replace(/\n/g, ' ');
      assert.match(screen, want); if (never) assert.doesNotMatch(screen, never);
    } finally { await g.close(); }
  }
});

test('all that is kept is read on the screen that offers it', async () => {
  for (const lang of ['en', 'zh']) {
    const then = lang === 'en' ? '90 seconds each; call it Daily Stand-up; rest 10 seconds; also show the total' : '每人90秒；叫它每日站会；休息10秒；还要显示总数';
    for (const forgets of [false, true]) {
      const drawn = [], pictures = [];
      const news = { id: 'a', state: 'ready', name: 'Speaker Timer', change: true, then, ...(forgets ? { forgets: true } : {}), first: { shapes: [{ text: '0', at: [288, 120], size: 90 }], bottom: 'Tap', words: '0' } };
      const tools = makeTools({ draw: (t, full, picture) => { drawn.push(t); pictures.push(picture ?? null); }, now: () => 1e6, get: async (path) => (path.startsWith('builder-news') ? news : new Promise(() => {})), post: () => new Promise(() => {}), ask() {}, hear: async () => false, deaf() {} });
      tools.take({ kind: 'builder', do: 'watch', id: 'a', lang });
      for (let i = 0; i < 20; i++) await null;
      tools.tick(); for (let i = 0; i < 20; i++) await null;
      const screen = drawn.at(-1);
      assert.ok(screen.replace(/\n/g, lang === 'en' ? ' ' : '').includes(then), screen);
      assert.equal(pictures.at(-1), null, 'too long for one line of a picture: read as text');
      assert.ok(screen.split('\n').length <= LINES && screen.split('\n').every((l) => widthOf(l) <= LINE_WIDTH), screen);
    }
  }
});

test('one more than the screen can show is not kept, and that is said', { timeout: 180000 }, async () => {
  const g = await together();
  let done;
  try {
    g.answers.push(new Promise((r) => { done = r; }));
    await g.say(WISH);
    const first = await g.say('also show how long each person has been speaking so far');
    const two = await g.say('also show who spoke the longest today and by how much');
    const more = await g.say('also show the average time of all the speakers this week');
    assert.equal(more.tool?.then, two.tool?.then, more.reply);
    assert.ok(two.tool.then.startsWith(first.tool.then));
    assert.match(more.reply, /does not fit/);
  } finally { done?.(reply()); await g.close(); }
});
