// Home By: time up on a started task, Delete and taking back, lengths said in words while closed, and other days.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, hears } from './fixtures/glassapp.mjs';

const at = (h, m = 0, day = 22) => +new Date(2026, 11, day, h, m);
const NOW = at(15);
const own = (id, name, min, more) => ({ id, name, min, guess: false, came: false, day: '2026-12-22', ...more });
const settle = (a) => a.wait(0.02);
const lower = (a) => a.screen.shapes.filter((s) => s.size === 20 && s.at?.[1] === 238).map((s) => s.text).join(' | ');
const finish = (a) => a.screen.shapes.find((s) => s.size === 112).text;
const names = (a) => (a.kept.day?.own ?? []).map((x) => x.name);
async function started(kept, lang = 'en', use = null) {
  const a = open('home-by', { at: new Date(NOW), lang, kept, use });
  await a.start();
  return a;
}

const running = () => ({ day: { own: [own('s', 'Slides', 30), own('e', 'Email', 20)], leave: 1080, run: { id: 's', since: NOW } } });

test('time up: asked on the lower line, the home time moves on, never into the past', async () => {
  for (const [lang, question, keys] of [['en', 'Slides: done?', 'Tap: done   Up: 15 min more'], ['zh', 'Slides做完了吗？', '轻点：做完了   上滑：再给15分钟'], ['zh-Hant', 'Slides做完了嗎？', '輕點：做完了   上滑：再給15分鐘']]) {
    const a = await started(running(), lang);
    assert.ok(!a.text.includes(question));
    await a.wait(31);
    assert.equal(lower(a), question, lang);
    assert.equal(a.screen.bottom, keys, lang);
    const before = finish(a);
    await a.wait(3);
    assert.equal(lower(a), question);
    assert.ok(finish(a) > before && finish(a) >= '15:34', `${before} ${finish(a)}`);
  }
});

test('time up: a tap is done, a swipe up gives 15 minutes, a swipe down goes on and it is not forced again', async () => {
  let a = await started(running());
  await a.wait(31); await a.tap(); await settle(a);
  assert.deepEqual(names(a), ['Email']);
  a = await started(running());
  await a.wait(31); await a.up(); await settle(a);
  assert.equal(finish(a), '16:06');                                          // 15:31 and 15 and 20
  assert.doesNotMatch(a.text, /done\?/);
  await a.wait(16);
  assert.equal(lower(a), 'Slides: done?', 'asked again when the new time is up');
  a = await started(running());
  await a.wait(31); await a.down(); await a.wait(1);
  assert.doesNotMatch(a.text, /done\?/);
});

test('one task: your own has Delete, a to-do keeps Not today only', async () => {
  for (const [lang, word] of [['en', 'Delete'], ['zh', '删除'], ['zh-Hant', '刪除']]) {
    const a = await started({ day: { own: [own('s', 'Slides', 30)], leave: 1080 } }, lang);
    await a.tap(); await a.up(); await a.up();                               // the one above "Back", which is last
    assert.ok(a.text.includes(`> ${word}`), a.text);
    await a.tap(); await settle(a);
    assert.deepEqual(names(a), []);
  }
  const b = await started({}, 'en', async (tool) => (tool === 'events' ? { events: [] } : { todos: [{ id: '1', text: 'Report', due: '2026-12-22', done: false }] }));
  await b.tap(); await b.up();
  assert.match(b.text, /> Back/);
  assert.ok(!b.screen.shapes.some((s) => s.text === 'Delete'));
});

test('right after speaking, a swipe up takes back exactly what was added', async () => {
  const a = await started({ day: { own: [own('s', 'Slides', 30)], leave: 1080 } });
  await a.down(); await a.say('budget 45 minutes, email 20, leave at seven'); await settle(a);
  assert.deepEqual(names(a), ['Slides', 'Budget', 'Email']);
  assert.match(a.screen.bottom, /Up: take it back/);
  await a.up(); await settle(a);
  assert.deepEqual(names(a), ['Slides']);
  assert.equal(a.kept.day.leave, 1080);
});

test('closed: lengths said in words are heard', async () => {
  for (const [said, title] of [
    ['something came up for half an hour', 'Added: Came up, 30 min'],
    ['something came up for an hour and a half', 'Added: Came up, 90 min'],
    ['I need an hour and a half for slides', 'Added: Slides, 90 min'],
    ['I need a quarter of an hour for email', 'Added: Email, 15 min'],
    ['I need half an hour for email', 'Added: Email, 30 min'],
    ['临时有事半小时', '已加上：临时有事，30分钟'],
    ['临时有事一个半小时', '已加上：临时有事，90分钟'],
    ['临时有事要三刻钟', '已加上：临时有事，45分钟'],
    ['我需要半小时回邮件', '已加上：邮件，30分钟'],
    ['我需要三刻钟写报告', '已加上：报告，45分钟'],
    ['臨時有事半小時', '已加上：臨時有事，30分鐘'],
  ]) {
    const r = await hears('home-by', said, { at: new Date(NOW), ...(/臨/.test(said) ? { lang: 'zh-Hant' } : /[一-鿿]/.test(said) ? { lang: 'zh' } : {}) });
    assert.ok(r?.mine, said);
    assert.equal(r.text.split('\n')[0], title, said);
  }
});

/** A sentence said in the app, onto a day with one task. */
async function spoke(said, lang = 'en') {
  const a = await started({ day: { own: [own('s', 'Slides', 30)], leave: 1080 } }, lang);
  await a.down(); await a.say(said); await settle(a);
  return a;
}
const added = (a) => a.kept.day.own.slice(1).map((x) => `${x.name}/${x.min} ${x.day.slice(8)}`);

test('tomorrow is kept for tomorrow and not counted today', async () => {
  for (const [said, lang, want, note] of [
    ['tomorrow call the bank 20 minutes', 'en', ['Call the bank/20 23'], 'Not for today: kept for tomorrow'],
    ['call the bank 20 minutes tomorrow', 'en', ['Call the bank/20 23'], 'Not for today: kept for tomorrow'],
    ['明天预算45分钟', 'zh', ['预算/45 23'], '不算今天：已留到明天'],
    ['明天預算45分鐘', 'zh-Hant', ['預算/45 23'], '不算今天：已留到明天'],
  ]) {
    const a = await spoke(said, lang);
    assert.deepEqual(added(a), want, said);
    assert.ok(a.text.includes(note), a.text);
    await a.tap();
    assert.equal(finish(a), '15:30', said);                                  // today: the slides alone
    const next = open('home-by', { at: new Date(at(9, 0, 23)), lang, kept: structuredClone(a.kept) });
    await next.start();
    assert.ok(next.text.includes(want[0].split('/')[0]) || next.kept.day.own.length === 2, said);
    assert.notEqual(finish(next), '9:30', `${said}: counted on the day`);
  }
  assert.deepEqual(added(await spoke('slides for tomorrow 20 minutes')), ['Slides for tomorrow/20 22']);
  const b = await spoke('I leave at five tomorrow');
  assert.equal(b.kept.day.leave, 1080);
});

test('another day is said plainly and nothing is kept; an unclear sentence says what it heard', async () => {
  for (const [said, lang, note] of [
    ['next week report 30 minutes', 'en', 'Home By only plans today and tomorrow'],
    ['call mom on Friday', 'en', 'Home By only plans today and tomorrow'],
    ['后天开会30分钟', 'zh', '几点下班只排今天和明天'],
    ['下周一写报告', 'zh', '几点下班只排今天和明天'],
    ['what is this', 'en', 'Heard: “what is this”. Nothing added.'],
    ['这个怎么办呢', 'zh', '听到的是“这个怎么办呢”'],
  ]) {
    const a = await spoke(said, lang);
    assert.deepEqual(added(a), [], said);
    assert.ok(a.text.includes(note), `${said}: ${a.text}`);
  }
  assert.deepEqual(added(await spoke('然后天气报告20分钟', 'zh')), ['天气报告/20 22']);
});

test('closed: tomorrow and other days too', async () => {
  for (const [said, title, n] of [['I need 20 minutes for the report tomorrow', 'Not for today: kept for tomorrow', 1], ['I need 20 minutes for the report next week', 'Home By only plans today and tomorrow', 0]]) {
    const r = await hears('home-by', said, { at: new Date(NOW) });
    assert.equal(r.text.split('\n')[0], title, said);
  }
});

test('two and a half hours is 150 minutes, commands add nothing, "do it tomorrow" moves what was just said', async () => {
  for (const said of ['I need two and a half hours for review', 'review 2 hours and a half']) assert.deepEqual(added(await spoke(said)), ['Review/150 22'], said);
  for (const [said, lang] of [['take it back', 'en'], ['not today', 'en'], ["I'm done with slides", 'en'], ['move slides to tomorrow', 'en'], ['撤回', 'zh'], ['今天不做了', 'zh']]) assert.deepEqual(added(await spoke(said, lang)), [], said);
  assert.deepEqual(added(await spoke('报税30分钟，明天做', 'zh')), ['报税/30 23']);
  assert.deepEqual(added(await spoke('我需要45分钟做方案', 'zh')), ['做方案/45 22']);
  for (const [said, lang] of [['something came up for an hour'], ['I need an hour for email'], ['tomorrow I need 30 minutes for taxes'], ['临时有事一个小时', 'zh'], ['我需要两个半小时做方案', 'zh'], ['明天我需要30分钟写报告', 'zh']]) {
    assert.ok((await hears('home-by', said, { at: new Date(NOW), ...(lang ? { lang } : {}) }))?.mine, said);
  }
});

test('by hand: kept for tomorrow, it is there after midnight and not before', async () => {
  const a = await spoke('tomorrow call the bank 20 minutes');
  await a.tap();                                                             // closes what was said
  assert.equal(finish(a), '15:30');                                          // today: the slides alone
  const next = open('home-by', { at: new Date(at(9, 0, 23)), kept: a.kept });
  await next.start();
  assert.equal(finish(next), '9:50', next.text);                             // 9:00, the slides left over and the call
});

test('by hand: "done?" left alone counts five minutes on, by the minute; Delete can be taken back', async () => {
  const a = await started(running());
  await a.wait(31);
  const one = finish(a);                                                     // 15:31, 5 left and 20
  assert.equal(one, '15:56');
  await a.wait(30);
  assert.equal(finish(a), '16:26');                                          // half an hour later, half an hour later home
  const b = await started({ day: { own: [own('s', 'Slides', 30), own('e', 'Email', 20)], leave: 1080 } });
  await b.tap(); await b.up(); await b.up(); await b.tap(); await settle(b);
  assert.equal(finish(b), '15:20');
  await b.up(); await settle(b);
  assert.deepEqual([names(b), finish(b)], [['Slides', 'Email'], '15:50']);
});

test('a length before its name, reports that something is done, and questions', async () => {
  for (const said of ['half an hour email, an hour of slides', '30 minutes email, 60 minutes slides', 'half an hour email and an hour slides', 'email half an hour, slides an hour']) {
    const got = added(await spoke(said)).join(' ').toLowerCase();
    assert.ok(/email\/30/.test(got) && /slides\/60/.test(got), `${said}: ${got}`);
  }
  for (const [said, lang] of [['I finished the report', 'en'], ['book flights is done', 'en'], ['done with book flights', 'en'], ['can I leave by five', 'en'], ['周报写完了', 'zh'], ['报销弄好了', 'zh'], ['下班了', 'zh']]) {
    const a = await spoke(said, lang);
    assert.deepEqual([added(a), a.kept.day.leave], [[], 1080], said);
  }
});
