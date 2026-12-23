// Home By: the strip's steps of five minutes, appointments said with a clock time, a leaving time nobody said,
// and the words that finish a task.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, hears } from './fixtures/glassapp.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const at = (h, m = 0, day = 22) => +new Date(2026, 11, day, h, m);
const own = (id, name, min) => ({ id, name, min, guess: false, came: false, day: '2026-12-22' });
const settle = (a) => a.wait(0.02);
const lower = (a) => a.screen.shapes.filter((s) => s.size === 20 && s.at?.[1] === 238).map((s) => s.text).join(' | ');
const finish = (a) => a.screen.shapes.find((s) => s.size === 112).text;
/** Swipes to "+" and says it there; on an empty or a sample day a tap talks. */
async function talk(a, said) {
  for (let i = 0; i < 8 && /Tap: (?:change|see it)|轻点：(?:修改|查看)|輕點：(?:修改|查看)/.test(a.screen.bottom); i += 1) await a.down();
  await a.say(said); await settle(a);
}
/** The pictures of the strip: everything with no words between the big time and the lower line. */
const picture = (a) => JSON.stringify(a.screen.shapes.filter((s) => s.text === undefined));
const axis = (a) => JSON.stringify(a.screen.shapes.filter((s) => s.path && (s.line < 15 || s.dash)));   // the line, the leaving time, the house
async function started(day = {}, lang = 'en', use = null, now = at(15)) {
  const a = open('home-by', { at: new Date(now), lang, use, kept: { day } });
  await a.start();
  return a;
}
const calendar = (todos = [], finished = []) => async (tool, args) => (tool === 'events' ? { events: [{ title: 'Talk', start: at(16), end: at(16, 30) }] } : tool === 'todos' ? { todos } : (finished.push(args.id), {}));

test('the axis steps every five minutes, the bars end at the big time, and both change at once on a change; figures stay exact to the minute', async () => {
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const a = await started({ own: [own('s', 'Slides', 90)], leave: 1080 }, lang, calendar(), at(15, 1));
    const first = picture(a), still = axis(a);
    await a.wait(1); await a.wait(2);
    assert.equal(axis(a), still, `${lang}: the axis moved within a step`);
    assert.equal(finish(a), '17:04', lang);                                  // 15:04 and 90, around the talk
    await a.wait(1);
    assert.notEqual(picture(a), first, `${lang}: did not step at five past`);
  }
  const b = await started({ own: [own('s', 'Slides', 45)], leave: 1080 }, 'en', calendar(), at(15, 1));
  const before = picture(b);
  await talk(b, 'email 20 minutes');
  assert.notEqual(picture(b), before, 'a change shows at once');
});

test('an appointment with a clock time is fixed there, tasks go around it, and it can be taken back and deleted', async () => {
  for (const [said, lang, name, del] of [
    ['pick up my kid at 5:15', 'en', 'Pick up my kid', 'Delete'], ['pick up my kid at 17:15', 'en', 'Pick up my kid', 'Delete'],
    ['五点一刻接孩子', 'zh', '接孩子', '删除'], ['下午五點一刻接孩子', 'zh-Hant', '接孩子', '刪除'],
  ]) {
    const a = await started({ own: [own('s', 'Slides', 180)] }, lang);
    await talk(a, said);
    const kid = a.kept.day.own.find((x) => x.name === name);
    assert.deepEqual([kid?.at, kid?.min, kid?.guess], [at(17, 15), 30, true], said);
    assert.equal(finish(a), '18:30', `${said}: the slides go around it`);
    await a.up(); await settle(a);
    assert.equal(a.kept.day.own.length, 1, `${said}: taken back`);
    await talk(a, said);
    for (let i = 0; i < 4 && !lower(a).includes(name); i += 1) await a.down();
    await a.tap(); assert.ok(a.text.includes(`> ${del}`), a.text);
    await a.tap(); await settle(a);
    assert.equal(a.kept.day.own.length, 1, `${said}: deleted`);
    assert.equal(finish(a), '18:00');
  }
  const b = await started({}, 'en');
  await b.tap(); await talk(b, 'dentist at five for an hour');
  assert.deepEqual([b.kept.day.own[0].at, b.kept.day.own[0].min, finish(b)], [at(17), 60, '18:00']);
  const next = open('home-by', { at: new Date(at(9, 0, 23)), kept: b.kept });
  await next.start();
  assert.doesNotMatch(next.text, /Dentist/);
});

test('a clock time already past adds nothing and asks', async () => {
  for (const [said, lang, note] of [['dentist at 9 am', 'en', 'already past today'], ['上午九点看牙', 'zh', '已经过了'], ['上午九點看牙', 'zh-Hant', '已經過了']]) {
    const a = await started({ own: [own('s', 'Slides', 30)] }, lang);
    await talk(a, said);
    assert.equal(a.kept.day.own?.length ?? 1, 1, said);
    assert.ok(a.text.includes(note), a.text);
  }
  const r = await hears('home-by', 'I need 30 minutes for the dentist at 9 am', { at: new Date(at(15)) });
  if (r?.mine) assert.match(r.text, /already past/);
});

test('no leaving time said: none shown, asked for once; once said it is kept for other days', async () => {
  for (const [lang, ask, never, say] of [['en', 'When do you want to leave? Swipe to +, tap', /before|past|\bover\b|spare|6:00|18:00/, 'leave at six'], ['zh', '打算几点走？滑到＋轻点说', /超时|富余|比\d|18:00/, '六点下班'], ['zh-Hant', '打算幾點走？滑到＋輕點說', /超時|富餘|比\d|18:00/, '六點下班']]) {
    const a = await started({ own: [own('s', 'Slides', 30)] }, lang);
    assert.equal(lower(a), ask);
    assert.doesNotMatch(a.text.replace(ask, ''), never, lang);
    assert.ok(!a.screen.shapes.some((s) => s.dash && s.path?.length === 4), 'no leaving mark');
    await a.down(); await a.up();
    assert.notEqual(lower(a), ask, 'said once');
    await a.tap();                                                           // the task's own screen
    assert.doesNotMatch(a.text, never, lang);
    const c = await started({}, lang);
    await c.tap(); await talk(c, say);
    assert.equal(c.kept.day.leave, 1080, say);
    const b = await started({ own: [own('s', 'Slides', 30)], leave: 1080 }, lang);
    assert.ok(b.screen.shapes.some((s) => s.dash && s.path?.length === 4));
    const next = await started(b.kept.day, lang, null, at(9, 0, 23));
    assert.match(next.text, /18:00/, 'named on another day');
  }
});

test('finishing words tick the one task that fits by name', async () => {
  for (const [said, lang, name] of [['I finished the report', 'en', 'Report'], ['done with slides', 'en', 'Slides'], ['book flights is done', 'en', 'Book flights'], ['周报写完了', 'zh', '周报'], ['我写完周报了', 'zh', '周报'], ['报销搞定了', 'zh', '报销'], ['週報寫完了', 'zh-Hant', '週報']]) {
    const day = { own: [own('a', name, 30), own('b', 'Email', 20)] };
    const a = await started(day, lang);
    await talk(a, said);
    assert.deepEqual(a.kept.day.own.map((x) => x.name), ['Email'], said);
    await a.up(); await settle(a);
    assert.equal(a.kept.day.own.length, 2, `${said}: taken back`);
  }
  for (const [said, lang, names, note] of [
    ['I finished the report', 'en', ['Sales report', 'Tax report'], 'Say the full name'],
    ['报告写完了', 'zh', ['销售报告', '税务报告'], '请说全名'], ['報告寫完了', 'zh-Hant', ['銷售報告', '稅務報告'], '請說全名'],
    ['I finished the report', 'en', ['Email', 'Slides'], 'Heard: “I finished the report”'],
  ]) {
    const a = await started({ own: names.map((n, i) => own(`t${i}`, n, 30)) }, lang);
    await talk(a, said);
    assert.ok(a.text.includes(note), a.text);
    assert.equal(a.kept.day.own?.length ?? 2, 2, said);
  }
  const done = [], b = await started({}, 'en', calendar([{ id: '7', text: 'Northwind report', due: '2026-12-22' }], done));
  await talk(b, 'I finished the Northwind report');
  assert.deepEqual(done, ['7']);
  assert.doesNotMatch(JSON.stringify(b.kept), /Northwind|Talk/);
});

test('the leaving question comes on two days it is opened, then never by itself; finishing words make no task while closed', async () => {
  let kept = { day: { own: [{ id: 's', name: 'Slides', min: 30, guess: false, came: false, day: '2026-12-22' }] } };
  const shown = [];
  for (const day of [22, 22, 23, 24, 25]) {
    const a = open('home-by', { at: new Date(2026, 11, day, 15), kept, use: null });
    await a.start();
    shown.push(/When do you want to leave/.test(a.text));
    kept = a.kept;
  }
  assert.deepEqual(shown, [true, true, true, false, false]);
  for (const said of ['I finished the report', 'done with slides']) assert.equal(await hears('home-by', said, { at: new Date(2026, 11, 22, 15) }), null, said);
});

test('a task ticked by saying so is named on the line until the next touch', async () => {
  const own = [{ id: 's', name: 'Slides', min: 30, guess: false, came: false, day: '2026-12-22' }, { id: 'e', name: 'Email', min: 20, guess: false, came: false, day: '2026-12-22' }];
  const a = open('home-by', { at: new Date(2026, 11, 22, 15), kept: { day: { own, leave: 1080 } }, use: null });
  await a.start(); await a.down(); await a.down(); await a.say('I finished the email'); await a.wait(1);
  assert.match(a.text, /Done: Email/, a.text);
  await a.down();
  assert.doesNotMatch(a.text, /Done: Email/);
});

test('over midnight and after the clock is set back, the calendar is read again at once; a running task does not grow', async () => {
  let reads = 0;
  const a = open('home-by', { at: new Date(2026, 11, 22, 23, 59), kept: { day: { own: [], leave: 1080 } }, use: async (tool) => { if (tool === 'events') reads += 1; return tool === 'events' ? { events: [] } : { todos: [] }; } });
  await a.start();
  const before = reads;
  await a.wait(2);
  assert.ok(reads > before, `${before} ${reads}`);
  const b = open('home-by', { at: new Date(2026, 11, 22, 13, 1), kept: { day: { own: [{ id: 's', name: 'Slides', min: 60, guess: false, came: false, day: '2026-12-22' }], leave: 1080, run: { id: 's', since: +new Date(2026, 11, 22, 14) } } }, use: null });
  await b.start();
  assert.match(b.text, /14:01/, b.text);
});

test('round 1: two tasks in one closed sentence, hours, "today" ends at midnight, take it back said aloud', async () => {
  const r = await hears('home-by', 'I need twenty minutes for the oven quote and forty five minutes for the parts order', { at: new Date(2026, 11, 22, 15) });
  assert.match(r.text, /Oven quote, 20 min; Forty five|Oven quote, 20 min; Parts order, 45 min/i, r.text);
  const h = await hears('home-by', 'I need two hours for reports', { at: new Date(2026, 11, 22, 15) });
  assert.match(h.text, /Reports, 120 min/, h.text);
  const next = open('home-by', { at: new Date(2026, 11, 23, 9), kept: { day: { own: [{ id: 's', name: 'Slides', min: 30, guess: false, came: false, day: '2026-12-23' }], leave: 1020, leaveDay: '2026-12-22' } }, use: null });
  await next.start();
  assert.doesNotMatch(next.text, /before|past/, next.text);
  const a = open('home-by', { at: new Date(2026, 11, 22, 15), kept: { day: { own: [{ id: 's', name: 'Slides', min: 30, guess: false, came: false, day: '2026-12-22' }], leave: 1080 } }, use: null });
  await a.start(); await a.down(); await a.say('email 20 minutes'); await a.wait(1);
  await a.down(); await a.down(); await a.say('take it back'); await a.wait(1);
  assert.deepEqual(a.kept.day.own.map((x) => x.name), ['Slides'], a.text);
});

test('a task said while closed takes the old home time off the first screen', async () => {
  const r = await hears('home-by', 'something came up for 30 minutes', { at: new Date(2026, 11, 22, 15) });
  assert.match(r.text, /Came up, 30 min/);
  assert.equal(r.home ?? null, null);
});

test('round 1, said in Chinese and with "finish at": leaving times and lengths are read as meant', async () => {
  const said = async (text) => {
    const a = open('home-by', { at: new Date(2026, 11, 22, 15), lang: /[一-鿿]/.test(text) ? 'zh' : 'en', use: null });
    await a.start(); await a.down(); await a.say(text); await a.wait(1);
    return [a.kept.day?.leave ?? null, (a.kept.day?.own ?? []).map((x) => `${x.name}/${x.min}`)];
  };
  for (const [text, leave] of [['晚上十二点下班', 1440], ['差一刻六点下班', 1065], ['我要加班到九点', 1260], ['六点以前要走', 1080], ['再过半小时下班', 930], ['一小时后下班', 960]]) assert.deepEqual(await said(text), [leave, []], text);
  assert.deepEqual(await said('写报告俩小时'), [null, ['写报告/120']]);
  assert.deepEqual(await said('I need half an hour for the price check and I finish at five'), [1020, ['Price check/30']]);
});

test('a calendar that gives an old answer is shown with its time', async () => {
  const a = open('home-by', { at: new Date(2026, 11, 22, 14), kept: { day: { own: [{ id: 's', name: 'Slides', min: 30, guess: false, came: false, day: '2026-12-22' }] } }, use: async (tool) => (tool === 'events' ? { events: [], old: 180 } : { todos: [] }) });
  await a.start(); await a.wait(1);
  assert.match(a.text, /as of 11:00/, a.text);
});

test('"my shift ends at seven" is when you go, not an appointment', async () => {
  for (const [text, leave] of [['My shift ends at seven', 1140], ['I need to go at 2', 840], ['I finish work at 6', 1080]]) {
    const a = open('home-by', { at: new Date(2026, 11, 22, 13), use: null });
    await a.start(); await a.down(); await a.say(text); await a.wait(1);
    assert.deepEqual([a.kept.day?.leave, a.kept.day?.own?.length ?? 0], [leave, 0], text);
  }
});

test('time marked free is no meeting; a timer or reminder said inside is no task', async () => {
  const at = +new Date(2026, 11, 22, 16);
  const a = open('home-by', { at: new Date(2026, 11, 22, 15), kept: { day: { own: [{ id: 's', name: 'Slides', min: 30, guess: false, came: false, day: '2026-12-22' }] } }, use: async (tool) => (tool === 'events' ? { events: [{ title: 'Lunch hold', start: at, end: at + 3600000, open: true }] } : { todos: [] }) });
  await a.start(); await a.wait(1);
  assert.match(a.text, /15:31/, a.text);
  await a.down(); await a.say('set a timer for five minutes'); await a.wait(1);
  await a.tap(); await a.say('remind me to call Sam at four'); await a.wait(1);
  assert.equal(a.kept.day.own.length, 1, JSON.stringify(a.kept.day.own));
});

test('"I\'m leaving at seven" goes to Home By with a day from today, otherwise to Door Run, and says which', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'leave-'));
  const appsFolder = path.join(folder, 'apps');
  const ctx = (text) => ({ text, zh: false, lang: 'en', typed: false, tools: true, about: null, zone: 'Europe/Berlin', since: 'x', aside: false, mark: '', encrypted: true,
    cfg: { provider: { cloud: false }, workIq: null, chinese: 'simplified' }, script: async (t) => t, talk: () => [], kept: () => false, keepInTalk() {}, stay() {}, forget() {}, apps: () => 0, builder: () => null, has: [], timers: [], here: false, cancel: null, turn: '', folder, appsFolder });
  const { glassApps } = await import('../features/glassapps.mjs');
  const c = ctx("I'm leaving at seven"); c.later = () => c;
  const { runner, store } = glassApps(c);
  const hears = (await import('../features/hears.mjs')).default;
  const run = async () => { const got = await hears.match(c.text, c); return [got.waits.map((w) => w.app), (await hears.run(got, c)).reply]; };
  const [first, a] = await run();
  assert.deepEqual(first, ['door-run'], a);
  assert.match(a, /^Door Run took it\./);
  const now = new Date(), today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  store.keep('home-by', { day: { own: [{ id: 's', name: 'Slides', min: 30, day: today }] } });
  const [second, b] = await run();
  assert.deepEqual(second, ['home-by'], b);
  assert.match(b, /^Home By took it\./);
  runner.end(); fs.rmSync(folder, { recursive: true, force: true });
});

test('a task not ticked is carried one day over, not a week', async () => {
  const kept = (day) => ({ day: { own: [{ id: 's', name: 'Budget', min: 45, guess: false, came: false, day }] } });
  for (const [day, there] of [['2026-12-16', false], ['2026-12-22', true]]) {
    const a = open('home-by', { at: new Date(2026, 11, 23, 9), kept: kept(day), use: null });
    await a.start(); await a.wait(1);
    assert.equal(/9:4/.test(a.text), there, `${day} ${a.text}`);
  }
});

test('round 1 retest: midnight by any name, quarter to, "be out by", "wake me", a task and a finish time in one closed sentence', async () => {
  const said = async (text) => {
    const a = open('home-by', { at: new Date(2026, 11, 22, 13), lang: /[一-鿿]/.test(text) ? 'zh' : 'en', use: null });
    await a.start(); await a.down(); await a.say(text); await a.wait(1);
    return [a.kept.day?.leave ?? null, (a.kept.day?.own ?? []).length];
  };
  for (const text of ['I finish at twelve tonight', '半夜十二点走', '夜里12点下班', '我晚上12点才走']) assert.deepEqual(await said(text), [1440, 0], text);
  assert.deepEqual(await said('差十五分钟六点下班'), [1065, 0]);
  assert.deepEqual(await said('I have to be out by 2'), [840, 0]);
  assert.deepEqual(await said('wake me in twenty minutes'), [null, 0]);
  const r = await hears('home-by', 'I need half an hour for the price check and I finish at five', { at: new Date(2026, 11, 22, 15) });
  assert.match(r.text, /Price check, 30 min/, r.text);
});

test('one rule for every clock time, a short list of sure forms, and a question for all else', async () => {
  const said = async (text) => {
    const a = open('home-by', { at: new Date(2026, 11, 22, 13), lang: /[一-鿿]/.test(text) ? 'zh' : 'en', use: null });
    await a.start(); await a.down(); await a.say(text); await a.wait(1);
    const k = a.kept.day ?? {}, when = (t) => (t ? `${new Date(t).getDate()} ${new Date(t).toTimeString().slice(0, 5)}` : '');
    return [when(k.leaveTs), when(k.pending?.ts), a];
  };
  for (const [text, leave] of [['I finish at 6 am', '23 06:00'], ['凌晨两点下班', '23 02:00'], ['leave at 12 tonight', '23 00:00'], ['leave at 1 am tonight', '23 01:00'], ['leave at 5, no, 6', '22 18:00'], ['leave at 5.30', '22 17:30'],
    ['I leave in half an hour', '22 13:30'], ['leave at 6 and email 20 minutes', '22 18:00'], ['六点下班，不对，七点', '22 19:00'], ['报告还差30分钟5点走', '22 17:00']]) assert.equal((await said(text))[0], leave, text);
  for (const text of ['go by room 12', 'go by the pharmacy at 3', '这个表我干到一半了']) {
    const [leave, asked, a] = await said(text);
    assert.equal(leave, '', text); assert.ok(asked, text); assert.match(a.text, /\?|？|吗/, text);
    await a.down(); await a.wait(1);
    assert.equal(a.kept.day.leaveTs, undefined, text); assert.equal(a.kept.day.own.length, 1, text);
  }
  const [, , a] = await said('go by the pharmacy at 3');
  await a.tap(); await a.wait(1);
  assert.match(a.text, /You leave at 3:00 PM/, a.text);
});

test('a time with no am or pm that is over eight hours away is asked, not set', async () => {
  const a = open('home-by', { at: new Date(2026, 11, 22, 18, 10), use: null });
  await a.start(); await a.down(); await a.say('leave at six'); await a.wait(1);
  assert.match(a.text, /Leave at 6:00 AM tomorrow\?/, a.text);
  assert.match(a.text, /other time/);
  await a.down(); await a.wait(1);
  assert.equal(a.kept.day?.leaveTs, undefined); assert.equal(a.kept.day?.own?.length ?? 0, 0);
  const b = open('home-by', { at: new Date(2026, 11, 22, 18, 10), use: null });
  await b.start(); await b.down(); await b.say('leave at 6 am'); await b.wait(1);
  assert.equal(new Date(b.kept.day.leaveTs).getHours(), 6);
});

test('someone else, "not", a second thought: asked, never set; numbers that are no length', async () => {
  const said = async (text) => {
    const a = open('home-by', { at: new Date(2026, 11, 22, 17), lang: /[一-鿿]/.test(text) ? 'zh' : 'en', use: null });
    await a.start(); await a.down(); await a.say(text); await a.wait(1);
    return [a.kept.day?.leaveTs ? new Date(a.kept.day.leaveTs).toTimeString().slice(0, 5) : '', (a.kept.day?.own ?? []).map((x) => `${x.name}/${x.min}`), a];
  };
  for (const text of ['do not leave at 6', '别六点走', '老板八点走', '他四点下班', '六点走，算了还是六点半吧']) { const [leave, own] = await said(text); assert.deepEqual([leave, own], ['', []], text); }
  assert.deepEqual((await said('七点差一刻走'))[0], '18:45');
  assert.match((await said('I need to be out of here by 5:30'))[2].text, /Leave at 5:30 PM\?/);
  for (const text of ['I left at 6 yesterday', '电量还剩45%', 'the battery is at 45 percent']) assert.deepEqual((await said(text))[1], [], text);
  assert.deepEqual((await said('code review takes an hour and a quarter'))[1], ['Code review/75']);
  assert.ok((await said('meet me in room 630'))[1].every((x) => !x.endsWith('/600')));
});

test('a bare hour, at every hour of saying it: set unless it is over eight hours away and another day or in the night', async () => {
  const a = open('home-by', { at: new Date(2026, 11, 22, 12), use: null, inside: ['takeApart'] });
  const { parts } = await import('../glassapps/spoken.mjs'), WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const wrong = [];
  for (let from = 0; from < 24; from += 1) {
    const b = open('home-by', { at: new Date(2026, 11, 22, from, 10), use: null, inside: ['takeApart'] });
    await b.start();
    const now = +new Date(2026, 11, 22, from, 10), g = { parts: (s) => { const p = parts(s, now); return { ...p, times: p.times.map((t) => new Date(t)) }; } };
    for (let h = 1; h <= 12; h += 1) {
      const next = [0, 1].flatMap((d) => [h % 12, h % 12 + 12].map((x) => +new Date(2026, 11, 22 + d, x, 0))).filter((t) => t > now).sort((x, y) => x - y)[0];
      const when = new Date(next), ask = next - now > 8 * 3600000 && (when.getDate() !== 22 || when.getHours() >= 22 || when.getHours() < 6);
      const got = b.inside.takeApart(g, `leave at ${WORDS[h - 1]}`)[0], minute = (when.getDate() - 22) * 1440 + when.getHours() * 60;
      if (got?.[ask ? 'ask' : 'leave'] !== minute) wrong.push(`at ${from}:10 "${WORDS[h - 1]}": ${JSON.stringify(got)}, wanted ${ask ? 'ask' : 'leave'} ${minute}`);
    }
  }
  assert.ok(a);
  assert.deepEqual(wrong, []);
});
test('numbers stay in names; only a unit of time, or a round number at the end, is a length', async () => {
  const said = async (text) => {
    const a = open('home-by', { at: new Date(2026, 11, 22, 13), lang: /[一-鿿]/.test(text) ? 'zh' : 'en', use: null });
    await a.start(); await a.down(); await a.say(text); await a.wait(1);
    return (a.kept.day?.own ?? []).map((x) => `${x.name}/${x.min}${x.guess ? '?' : ''}`).join(';');
  };
  for (const [text, want] of [['walk to room 302', 'Walk to room 302/30?'], ['call 2 suppliers 20 minutes', 'Call 2 suppliers/20'], ['chapter 7', 'Chapter 7/30?'], ['chapter 7 for 30 minutes', 'Chapter 7/30'], ['form 1040', 'Form 1040/30?'],
    ['Q3 report', 'Q3 report/30?'], ['Q3 report 45', 'Q3 report/45'], ['email 20', 'Email/20'], ['email twenty', 'Email/20'], ['fill in form 1040 for an hour', 'Fill in form 1040/60'], ['review 3 slides', 'Review 3 slides/30?'], ['review 3 slides 15', 'Review 3 slides/15'],
    ['read page 45', 'Read page 45/30?'], ['gate 25', 'Gate 25/30?'], ['reply to 12 emails', 'Reply to 12 emails/30?'], ['sign 4 contracts 10 minutes', 'Sign 4 contracts/10'], ['meeting notes for room 5 half an hour', 'Meeting notes for room 5/30'], ['order 500 badges', 'Order 500 badges/30?'],
    ['plan sprint 14', 'Plan sprint 14/30?'], ['update version 10', 'Update version 10/30?'], ['audit floor 3 20 minutes', 'Audit floor 3/20'], ['prep for 10k run 30 minutes', 'Prep for 10k run/30'],
    ['302房间开会', '302房间开会/30?'], ['去302房间30分钟', '去302房间/30'], ['给2个供应商打电话', '给2个供应商打电话/30?'], ['第7章', '第7章/30?'], ['第7章30分钟', '第7章/30'], ['填1040表', '填1040表/30?'], ['写Q3报告45分钟', '写Q3报告/45'], ['邮件20', '邮件/20'], ['预算45分钟', '预算/45'],
    ['回12封邮件半小时', '回12封邮件/30'], ['看3页合同', '看3页合同/30?'], ['签4份合同10分钟', '签4份合同/10'], ['整理5号楼资料一小时', '整理5号楼资料/60'], ['订500个胸牌', '订500个胸牌/30?'], ['改版本10', '改版本/10'], ['准备第三章2个小时', '准备第三章/120']]) assert.equal(await said(text), want, text);
});

test('"I might leave at six" is asked and makes no task; 六点下班 held over the app is heard', async () => {
  for (const text of ['I might leave at six', 'maybe I will leave at six', '我可能六点下班']) {
    const a = open('home-by', { at: new Date(2026, 11, 22, 13), lang: /[一-鿿]/.test(text) ? 'zh' : 'en', use: null });
    await a.start(); await a.down(); await a.say(text); await a.wait(1);
    assert.deepEqual([a.kept.day?.leaveTs, a.kept.day?.own?.length ?? 0, Boolean(a.kept.day?.pending)], [undefined, 0, true], text);
  }
  for (const text of ['六点下班', '我六点下班', '七点下班']) {
    const r = await hears('home-by', text, { at: new Date(2026, 11, 22, 13) });
    assert.ok(r.mine, text);
    assert.ok(r.kept.day.leaveTs, text);
  }
});

test('any doubt in the words: the leaving time is asked, never set, by tap and held', async () => {
  for (const text of ['I could leave at six', 'I will probably leave at six', 'thinking of leaving at six', 'hoping to leave at six', 'unless it rains I leave at six', '也许六点下班', '大概六点下班', '如果没事六点下班', '想六点下班']) {
    const a = open('home-by', { at: new Date(2026, 11, 22, 13), lang: /[一-鿿]/.test(text) ? 'zh' : 'en', use: null });
    await a.start(); await a.down(); await a.say(text); await a.wait(1);
    assert.deepEqual([a.kept.day?.leaveTs, Boolean(a.kept.day?.pending)], [undefined, true], text);
    const r = await hears('home-by', text, { at: new Date(2026, 11, 22, 13) });
    assert.equal(r?.kept?.day?.leaveTs, undefined, `held: ${text}`);
  }
});

test('a leaving time is set only from a plain sentence: anything else around it is asked and makes no task', async () => {
  const day = async (text) => {
    const a = open('home-by', { at: new Date(2026, 11, 22, 13), lang: /[一-鿿]/.test(text) ? 'zh' : 'en', use: null });
    await a.start(); await a.down(); await a.say(text); await a.wait(1);
    return [Boolean(a.kept.day?.leaveTs), Boolean(a.kept.day?.pending), (a.kept.day?.own ?? []).map((x) => x.name).join()];
  };
  for (const text of ['I may leave at six', 'I think I leave at six', 'I guess I leave at six', 'possibly leave at six', 'hopefully I leave at six', 'I plan to leave at six', 'leave at six I think',
    '或许六点下班', '应该六点下班', '估计六点下班', '说不定六点下班', '没准六点下班', '希望六点下班', '差不多六点下班', '不一定六点下班', '看情况六点下班', '打算六点下班', '好像六点下班'])
    assert.deepEqual(await day(text), [false, true, ''], text);
  for (const text of ['leave at six', 'I leave at six', "I'm leaving at six today", '六点下班', '我六点下班', '我们六点下班', '好的六点下班', '今天下午六点下班'])
    assert.deepEqual(await day(text), [true, false, ''], text);
  for (const text of ['budget 45 minutes email 20 leave at six', '预算45分钟邮件20六点下班']) assert.equal((await day(text))[0], true, text);
});

test('old unfinished tasks leave the saved list, and a new one is never the one dropped', async () => {
  const at = new Date(2026, 11, 22, 9), old = Array.from({ length: 40 }, (_, i) => ({ id: `o${i}`, name: `Old ${i}`, min: 5, guess: false, day: '2026-12-18' }));
  for (const list of [old, old.map((x) => ({ ...x, day: '2026-12-22' }))]) {
    const a = await started({ own: list }, 'en', null, +at);
    if (list === old) await a.tap();                                       // nothing of today: the sample day, its first tap is its own
    for (let i = 0; i < 60 && /Tap: change/.test(a.screen.bottom); i += 1) await a.down();   // past the forty pieces
    await talk(a, 'budget 45 minutes');
    const names = a.kept.day.own.map((x) => x.name);
    assert.ok(names.includes('Budget'), names.join());
    assert.ok(names.length <= 40);
    if (list === old) assert.deepEqual(names, ['Budget']);
  }
});

test('the bars end at the big time, on 200 made-up days, also minutes after the last touch', async () => {
  let seed = 7;
  const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const wrong = [];
  for (let i = 0; i < 200; i += 1) {
    const at = new Date(2026, 11, 23, 7 + rnd(9), rnd(60));
    const leaveAt = (at.getHours() + 2 + rnd(6)) * 60;
    const own = Array.from({ length: 1 + rnd(4) }, (_, k) => ({ id: `s${k}`, name: `T${k}`, min: 10 + rnd(100), guess: false, day: '2026-12-23' }));
    const a = open('home-by', { lang: 'en', at, use: null, kept: { day: { own, leave: leaveAt, leaveDay: '2026-12-23' } } });
    await a.start(); await a.wait(1 + rnd(9));
    const shapes = a.screen.shapes, big = shapes.find((s) => s.size === 112)?.text;
    const gx = shapes.find((s) => s.path && s.dash?.[0] === 3)?.path[0];
    if (!big || gx === undefined) continue;
    const now = shapes.find((s) => s.size === 20 && s.align === 'right' && s.at?.[1] === 18).text;
    const min = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    const from = Math.floor(min(now) / 5) * 5, leave = leaveAt;
    const left = shapes.find((s) => s.text === 'now').at[0];
    const due = Math.round(left + (min(big) - from) * (gx - left) / (leave - from));
    const end = Math.max(...shapes.filter((s) => s.box && [22, 24, 32].includes(s.box[3])).map((s) => s.box[0] + s.box[2]));
    if (Math.abs(due - end) > 5) wrong.push(`${i}: now ${now}, done ${big}, bars end at ${end}, the time is at ${due}`);
  }
  assert.deepEqual(wrong, []);
});

test('a task of 18 hours is planned as 18 hours, not cut without a word', async () => {
  const a = await started({ own: [own('s', 'Slides', 30)] });
  await talk(a, 'migration 18 hours');
  assert.deepEqual(a.kept.day.own.map((t) => t.min), [30, 1080]);
});

test('no line ends past the right edge: both languages, 12 and 24 hours, long names, with and without a calendar', async () => {
  const wide = (t, size) => [...String(t)].reduce((n, c) => n + (c > '\u2e7f' ? 1 : /[mwMW%&@…]/.test(c) ? 0.95 : /[ ijlI]/.test(c) ? 0.27 : /[.,;:'!()|trf1-]/.test(c) ? 0.41 : /[A-Z]/.test(c) ? 0.74 : c > '\u024f' ? 0.75 : 0.62), 0) * size;
  const past = new Set();
  const look = (a, where) => {
    for (const s of a.screen.shapes) {
      if (s.text === undefined || s.lines || s.size > 36) continue;
      const w = Math.min(wide(s.text, s.size), s.room || Infinity);
      const end = s.align === 'right' ? s.at[0] : s.at[0] + (s.align === 'center' ? w / 2 : w);
      if (end > 561) past.add(`${where}: ${s.text} ends at ${Math.round(end)}`);
    }
  };
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    for (const h12 of [false, true]) {
      for (const use of [null, calendar()]) {
        for (const name of ['Report', 'Quarterly reconciliation of the western accounts', 'WWWWWWWWWW MMMMMMMM', '整理西区全部账户的季度对账和报告文件']) {
          const own_ = [0, 1, 2].map((k) => ({ id: `s${k}`, name: `${name} ${k}`, min: 95 + k * 60, guess: k > 0, day: '2026-12-23' }));
          for (const leave of [1080, 930, null]) {
            const a = open('home-by', { lang, at: new Date(at(15, 1)), use, hour12: h12, kept: { day: { own: own_, ...(leave === null ? {} : { leave, leaveDay: '2026-12-23' }) } } });
            await a.start();
            for (let i = 0; i < 6; i += 1) { look(a, `${lang} ${h12} ${leave}`); await a.down(); }
            await a.tap(); look(a, `${lang} task screen`);
          }
        }
      }
    }
  }
  assert.deepEqual([...past].slice(0, 12), []);
});

test('"Now:" only for what has begun: not while a meeting is in the way', async () => {
  for (const from of [at(16, 30), at(17, 5)]) {
    const a = await started({ own: [own('s', 'Budget', 45)], leave: 1140 }, 'en', calendar({ title: 'Sync', start: from, end: at(18), allDay: false }), at(17));
    assert.doesNotMatch(a.text, /Now:/, a.text);
  }
  const b = await started({ own: [own('s', 'Budget', 45)], leave: 1140 }, 'en', calendar(), at(17));
  assert.match(b.text, /Now: Budget/);
});

test('12-hour clock: the big time and the lines beside it do not overlap', async () => {
  for (const lang of ['en', 'zh']) {
    for (const [h, min] of [[22, 160], [21, 160], [20, 160], [10, 45]]) {
      const a = open('home-by', { lang, hour12: true, at: new Date(2026, 11, 23, h), use: null, kept: { day: { own: [{ id: 's', name: 'Report', min, guess: false, day: '2026-12-23' }], leave: (h + 1) * 60, leaveDay: '2026-12-23' } } });
      await a.start();
      const s = a.screen.shapes, big = s.find((x) => x.size === 112), tail = s.find((x) => x.size === 36 && x.at[0] > big.at[0]);
      const end = tail && tail.at[1] > 80 ? tail.at[0] + 50 : big.at[0] + 280;
      for (const side of s.filter((x) => x.align === 'right' && x.at[1] > 60 && x.at[1] < 130)) {
        const wide = [...side.text].reduce((n, c) => n + (c > '\u2e7f' ? 1 : 0.55), 0) * side.size;
        assert.ok(side.at[0] - wide >= end - 8, `${lang} ${h}: ${side.text} begins at ${Math.round(side.at[0] - wide)}, the time ends near ${end}`);
      }
    }
  }
});

test('12-hour Chinese: the big time does not touch the longest spare line', async () => {
  for (const lang of ['zh', 'zh-Hant']) {
    const a = open('home-by', { lang, hour12: true, at: new Date(2026, 11, 23, 8), use: null, kept: { day: { own: [{ id: 's', name: '报告', min: 128, guess: false, day: '2026-12-23' }], leave: 1238, leaveDay: '2026-12-23' } } });
    await a.start();
    const s = a.screen.shapes, digits = s.find((x) => x.size === 112);
    const sides = s.filter((x) => x.align === 'right' && x.at[1] > 60 && x.at[1] < 130);
    const end = digits.at[0] + [...digits.text].reduce((n, c) => n + (c === ':' ? 0.29 : 0.61), 0) * 112;
    for (const side of sides) {
      const wide = [...side.text].reduce((n, c) => n + (c > '\u2e7f' ? 1 : /[0-9]/.test(c) ? 0.62 : 0.5), 0) * side.size;
      assert.ok(side.at[0] - wide >= end, `${lang}: ${side.text} begins at ${Math.round(side.at[0] - wide)}, the time ends at ${Math.round(end)}`);
    }
  }
});

test('another person or the past is not the wearer\'s plan: heard with the app closed, nothing is kept', async () => {
  for (const said of ['他昨天三点下班', '他三点下班', '我昨天三点下班', '昨天三点下班', '小王五点走', '妈妈六点下班', '老板说要花40分钟', '他们写报告要花30分钟']) {
    const h = await hears('home-by', said, { at: new Date(at(9)), kept: {} });
    assert.equal(h?.mine ?? false, false, said);
  }
  for (const said of ['六点下班', '我今天六点下班', '报告要花30分钟']) assert.equal((await hears('home-by', said, { at: new Date(at(9)), kept: {} })).mine, true, said);
});
