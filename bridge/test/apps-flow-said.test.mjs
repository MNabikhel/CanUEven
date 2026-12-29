// "Pause", "done", "five more minutes" with an app on the display: the words of its lowest line, said, do what that touch does.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { touchSaid, touchesOf } from '../features/on-line.mjs';
import { together } from './fixtures/together.mjs';

test('the words of the lowest line, and the ways people say them', () => {
  const plan = 'Tap: done   Up: 5 min more   Down: skip', pause = 'Tap: pause   Swipe: who speaks now';
  assert.deepEqual(touchesOf('Tap: talk   Swipe: next   Double tap: close'), [{ what: 'down', words: 'next' }]);
  for (const s of ['done', 'Done.', "I'm done with this one", "OK, I'm finished", 'finished']) assert.equal(touchSaid(s, plan), 'tap', s);
  for (const s of ['five more minutes', '5 more minutes please', 'add five minutes', 'give me five more minutes', 'another 5 minutes']) assert.equal(touchSaid(s, plan), 'up', s);
  for (const s of ['skip', 'skip it', 'please skip this one', '跳过']) assert.equal(touchSaid(s, plan), 'down', s);
  assert.equal(touchSaid('who speaks now', pause), 'down');
  assert.equal(touchSaid('can you pause it?', pause), 'tap');
  for (const s of ["don't pause", 'did I pause it?', 'how do I pause', '不要暂停', '别暂停']) assert.equal(touchSaid(s, `${pause}   Up: 暂停`), null, s);
  assert.equal(touchSaid('next', 'Tap: pause   Swipe: next point'), 'down');
  assert.equal(touchSaid('again', 'Tap: spin again   Swipe: other wheels'), 'tap');
  assert.equal(touchSaid('yes', 'Tap: yes, started   Down: no'), 'tap');
  assert.equal(touchSaid('no', 'Tap: yes, started   Down: no'), 'down');
  const zh = '轻点：完成   上滑：加5分钟   下滑：跳过';
  for (const s of ['完成', '做完了', '完成了']) assert.equal(touchSaid(s, zh), 'tap', s);
  for (const s of ['再来五分钟', '再加5分钟', '加五分钟吧']) assert.equal(touchSaid(s, zh), 'up', s);
  assert.equal(touchSaid('跳過', '輕點：完成   滑動：跳過'), 'down');
  assert.equal(touchSaid('繼續', '轻点：继续   滑动：返回'), 'tap');
});

test('anything else stays what it was: a question, another length, or two that could be meant', () => {
  const plan = 'Tap: done   Up: 5 min more   Down: skip';
  for (const s of ['ten more minutes', 'what is done?', 'done?', 'when am I done', 'skip the report and tell me about birds', 'is it done yet', 'set a timer for five minutes', 'five minutes', 'who was Ada Lovelace', '完成了吗', '五分钟']) assert.equal(touchSaid(s, plan), null, s);
  assert.equal(touchSaid('next', 'Up: next card   Down: next person'), null);
  assert.equal(touchSaid('talk', 'Tap: talk   Swipe: next'), null, 'the microphone is not opened by a sentence');
  assert.equal(touchSaid('done', ''), null);
});

test('with the app on the display it is that touch, and the app goes on; elsewhere it is an ordinary sentence', async (t) => {
  const g = await together();
  t.after(() => g.close());
  const low = () => g.screen().split('\n').at(-1);
  await g.say('open Focus Tree'); await g.pass(4);
  await g.tap(); await g.pass(2);
  assert.match(low(), /pause/i, `a tree grows, and can be paused: ${g.screen()}`);
  let r = await g.say('pause'); await g.pass(2);
  assert.doesNotMatch(r.reply ?? '', /An ordinary answer/);
  assert.match(low(), /go on|continue/i, g.screen());
  r = await g.say('go on'); await g.pass(2);
  assert.doesNotMatch(r.reply ?? '', /That is all/);
  assert.match(low(), /pause/i, 'the same tree grows on');
  r = await g.say('暂停'); await g.pass(2);
  assert.match(low(), /go on|continue/i, 'in the other language too');
  const from = (about) => Buffer.from(JSON.stringify({ about, has: ['app'] })).toString('base64');
  const { run, ...older } = g.tools.about;
  assert.ok(run, 'the page says which of the open apps it shows');
  for (const about of [older, { ...older, run: 'not-this-one' }, { ...older, id: 'score', run }]) {
    const other = await g.call('ask-text', { text: 'stop here' }, { 'X-Tools': from(about) });
    assert.notEqual(other.tool?.do, 'run', 'a page from before the update, or another app: nothing is touched');
  }
  await g.pass(1);
  r = await g.say('what is a good name for a cat'); await g.pass(1);
  assert.match(r.reply, /An ordinary answer/);
});

test('every word on the lowest lines of the 28 apps can be said as it stands there', () => {
  const dir = new URL('../glassapps/included/', import.meta.url), missed = []; let count = 0;
  for (const id of fs.readdirSync(dir)) {
    const code = fs.readFileSync(new URL(`${id}/app.js`, dir), 'utf8');
    for (const [, , line] of code.matchAll(/(['`"])((?:Tap|Up|Down|Swipe|轻点|上滑|下滑|滑动) ?[:：].*?)\1/g)) {
      if (line.includes('{')) continue;                                   // a name or a number comes in there
      for (const t of touchesOf(line)) { count++; if (touchSaid(t.words, line) !== t.what) missed.push(`${id}: ${t.words} in ${line}`); }
    }
  }
  assert.ok(count > 500, String(count));
  assert.deepEqual(missed, []);
});
