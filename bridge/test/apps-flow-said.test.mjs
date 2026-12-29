// "Pause", "done", "five more minutes" with an app on the display: the words of its lowest line, said, do what that touch does.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { touchSaid, touchesOf } from '../features/on-line.mjs';
import { together } from './fixtures/together.mjs';
import { open, hears } from './fixtures/glassapp.mjs';

test('the words of the lowest line, and the ways people say them', () => {
  const plan = 'Tap: done   Up: 5 min more   Down: skip', pause = 'Tap: pause   Swipe: who speaks now';
  assert.deepEqual(touchesOf('Tap: talk   Swipe: next   Double tap: close'), [{ what: 'down', words: 'next' }]);
  for (const s of ['done', 'Done.', 'OK, done']) assert.equal(touchSaid(s, plan), 'tap', s);
  for (const s of ['five more minutes', '5 more minutes please', 'add five minutes', 'give me five more minutes', 'another 5 minutes']) assert.equal(touchSaid(s, plan), 'up', s);
  for (const s of ['skip', 'skip it', 'please skip this one', '跳过']) assert.equal(touchSaid(s, plan), 'down', s);
  assert.equal(touchSaid('who speaks now', pause), 'down');
  assert.equal(touchSaid('can you pause it?', pause), 'tap');
  for (const s of ["don't pause", 'did I pause it?', 'how do I pause', '不要暂停', '别暂停']) assert.equal(touchSaid(s, `${pause}   Up: 暂停`), null, s);
  assert.equal(touchSaid('next', 'Tap: pause   Swipe: next point'), 'down');
  assert.equal(touchSaid('again', 'Tap: spin again   Swipe: other wheels'), 'tap');
  assert.equal(touchSaid('no', 'Tap: yes, started   Down: no'), 'down');
  const zh = '轻点：完成   上滑：加5分钟   下滑：跳过';
  for (const s of ['完成', '做完']) assert.equal(touchSaid(s, zh), 'tap', s);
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
    const other = await g.call('ask-text', { text: 'go on' }, { 'X-Tools': from(about) });
    assert.notEqual(other.tool?.do, 'run', 'a page from before the update, or another app: nothing is touched');
  }
  await g.pass(1);
  await new Promise((r) => setTimeout(r, 1000));                          // the app takes no second touch in the same second
  r = await g.say('stop here'); await g.pass(2);
  assert.match(low(), /go on after all/i, 'it stopped, and can still go on');
  r = await g.say('what is a good name for a cat'); await g.pass(1);
  assert.match(r.reply, /An ordinary answer/);
  await g.say('open Three Cards'); await g.pass(4);
  const cards = g.screen(), label = touchesOf(low())[0]?.words;
  assert.ok(label, cards);
  r = await g.say(label); await g.pass(1);
  assert.notEqual(r.tool?.do, 'run', 'the app whose touch can send something is left to the finger');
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
  assert.ok(count > 450, String(count));
  assert.deepEqual(missed, []);
});

test('what deletes, ends, pays, begins anew or says yes stays a touch', () => {
  for (const [said, line] of [['delete', 'Tap: delete   Swipe: leave it'], ['yes', 'Tap: yes   Swipe: no'], ['yes', 'Tap: yes, a new one   Up: play on'], ['let it go', 'Tap: let it go   Up: keep'],
    ['stop', 'Tap: stop   Swipe: more'], ['end the meeting', 'Tap: end the meeting   Up: back'], ['paid', 'Tap: paid   Swipe: next'], ['new plan', 'Tap: new plan   Up: back'], ['start over', 'Tap: start over'],
    ['删掉', '轻点：删掉   滑动：留着'], ['是', '轻点：是   滑动：不是'], ['对', '轻点：对   滑动：不对'], ['付清了', '轻点：付清了   滑动：下一笔'], ['全删', '轻点：全删   滑动：不删'], ['新计划', '轻点：新计划   上滑：返回'],
    ['重新开始', '轻点：继续   滑动：重新开始'], ['choose', 'Tap: choose   Swipe: move'], ['选择', '轻点：选择   滑动：移动'], ['undo', 'Tap: undo   Swipe: back'], ['next meeting', 'Tap: next meeting   Swipe: go on'], ['next', 'Tap: next meeting   Swipe: go on'], ['another day', 'Tap: keep it   Swipe: another day'], ['换日期', '轻点：记下   滑动：换日期']]) assert.equal(touchSaid(said, line), null, said);
  assert.equal(touchSaid('leave it', 'Tap: delete   Swipe: leave it'), 'down', 'the way out can be said');
  assert.equal(touchSaid('对方', '上滑：我们   下滑：对方'), 'down');
});

test('a line that names both swipes: "now" is up and "later" is down', () => {
  for (const [said, what] of [['now', 'up'], ['later', 'down'], ['not today', 'tap']]) assert.equal(touchSaid(said, 'Tap: not today   Swipe: now, later'), what, said);
  for (const [said, what] of [['现在', 'up'], ['稍后', 'down'], ['今天不做', 'tap']]) assert.equal(touchSaid(said, '轻点：今天不做   滑动：现在、稍后'), what, said);
});

test('"undo" is never the lowest line\'s touch, and "I am done" puts an app away and counts nothing', () => {
  for (const line of ['Tap: go on   Up: undo', 'Tap: my list   Down: take back', 'Tap: done   Up: take it back', '轻点：完成   上滑：撤回', '轻点：完成   下滑：再撤']) {
    for (const s of ['undo', 'undo that', 'take back', 'take me back', 'take it back', '撤回', '撤销', '撤銷', '再撤']) assert.equal(touchSaid(s, line), null, `${s}: ${line}`);
  }
  for (const line of ['Tap: one done   Swipe: old one', 'Tap: done   Up: 5 min more', '轻点：完成   上滑：撤回', '轻点：做完了   上滑：撤回']) {
    for (const s of ["I'm done", 'I am done', "we're finished", 'we are done', 'all done', "OK, I'm done", 'finished', 'finish', '我做完了', '好了', '我们好了', '我们完成了']) assert.equal(touchSaid(s, line), null, `${s}: ${line}`);
  }
});

test('"undo" takes back what was done last, wherever that was, and the lunch in the open Money Tank stays', async (t) => {
  const g = await together(); t.after(() => g.close());
  const say = async (s) => { const r = await g.say(s); await g.pass(12); return r; }, tank = async () => { await say('open Money Tank'); return g.screen(); };
  await say('My budget is 300 a week'); await tank(); await say('I spent 8 on lunch'); const lunch = await tank(); assert.match(lunch, /292 left/);
  for (const undo of ['undo', '撤回']) {
    await say('I took my pill'); await say(undo); assert.equal(await tank(), lunch, `another app in between, ${undo}`);
    await say('set a tea timer for ten minutes'); await tank(); await say(undo); assert.equal(await tank(), lunch, `a timer in between, ${undo}`);
    await say('My budget is 500 a week'); assert.match(g.screen(), /492 left/); await say(undo); assert.match(await tank(), /292 left/, `a sentence to the same app, ${undo}`);
  }
});

test('a touch that was said is no finger: the microphone waits for a real tap, and a "no" stays a no', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'said-touch-')), store = makeGlassStore(dir, { included: path.join(dir, 'none') }), runner = makeRunner({ store, connectors: () => null, limits: { saidMs: 20000 } });
  t.after(() => { runner.stop?.(); fs.rmSync(dir, { recursive: true, force: true }); });
  const ctx = { cfg: {}, script: async (x) => x, hears: async () => 'a note', encrypted: true, mark: '' };
  const id = store.save('', { name: 'Notes', uses: [], stays: false }, "app({ start(g) { g.show({ body: 'hi', bottom: 'Tap: add a note' }); }, async tap(g) { g.show('heard ' + await g.listen('Say it')); } });");
  for (const said of [true, false]) {
    const { view } = await runner.open(id, { lang: 'en', ctx }), after = await runner.touch(view.id, { what: 'tap', n: view.n, seen: 5000 }, ctx, { said });
    assert.equal(Boolean(after.hear), !said, `${said ? 'said' : 'a finger'}: ${JSON.stringify(after).slice(0, 300)}`);
    if (said) { const no = await runner.touch(view.id, { what: 'no', n: after.n }, ctx), more = await runner.touch(view.id, { what: 'tap', n: no.n, seen: 5000 }, ctx, { said }); assert.ok(!more.hear && !more.asks, 'after a no, words do not ask again'); }
    runner.close(view.id);
  }
});

test('an answer that is tapped opens the app on what was asked, and keeps nothing of it', async (t) => {
  const g = await together();
  t.after(() => g.close());
  const early = () => new Promise((r) => setTimeout(r, 30));
  let r = await g.say('现在能给成都打电话吗');
  assert.equal(r.tool?.do, 'visit', r.reply); assert.match(g.screen(), /成都/);
  await g.pass(2); await early(); await g.tap(); await g.pass(4);
  assert.match(g.screen(), /成都/, 'opened on Chengdu, not on the example');
  await g.doubleTap(); await g.pass(2);
  await g.say('open Far Windows'); await g.pass(3);
  assert.doesNotMatch(g.screen(), /成都|Chengdu/, `the next time it is what it was: ${g.screen()}`);
});

test('Meeting Pilot uses points that were said beforehand for 12 hours, as docs/security.md promises', async () => {
  const said = new Date(2026, 11, 29, 20, 0), { kept } = await hears('meeting-pilot', 'The points for my meeting are budget next hiring plan next dates', { at: said });
  assert.equal(kept.ahead.points.length, 3);
  for (const [hours, points] of [[11.9, 3], [12.1, 0], [40, 0]]) {
    const a = open('meeting-pilot', { at: new Date(+said + hours * 3600000), kept: structuredClone(kept) });
    await a.start(); await a.tap();
    assert.equal(a.kept.ahead, null, 'they are gone once a meeting starts');
    assert.equal(a.kept.meeting.points.length, points, `${hours} hours later`);
  }
});

test('an answer that lies over the app is what "go on" and "pause" are said to, until the app is back on the display', async (t) => {
  const g = await together();
  t.after(() => g.close());
  const low = () => g.screen().split('\n').at(-1);
  await g.say('open Focus Tree'); await g.pass(4); await g.tap(); await g.pass(2);
  await new Promise((r) => setTimeout(r, 1100));                          // the app takes no second touch in the same second
  assert.match(low(), /pause/i);
  await g.say('what is a good name for a cat'); assert.equal(g.tools.open, '');
  for (const said of ['pause', 'go on', '暂停']) {
    const r = await g.say(said); await g.pass(1);
    assert.equal(r.tool?.kind === 'app' && r.tool.do === 'run', false, `${said}: the answer is on the display`); assert.equal(g.tools.about?.run, undefined);
  }
  g.tools.away(false); assert.equal(g.tools.about.run, undefined, 'after "I heard nothing" it is still the answer that was read');
  assert.ok(g.tools.goBack()); await g.pass(2); assert.match(low(), /pause/i, 'the tree went on growing');
  g.tools.away(); const { run } = g.tools.about; assert.ok(run); g.tools.away(false); assert.equal(g.tools.about.run, run, '"I heard nothing" over the app: said again, it is for the app'); g.tools.goBack(); await g.pass(1);
  await g.say('pause'); await g.pass(2); assert.match(low(), /go on|continue/i, 'back on the display it hears its own words again');
});
