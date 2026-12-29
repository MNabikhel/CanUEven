// "I just called Anna", "I promised Anna the report by Friday", "start working on the website", said with no app
// open: what Friend Sky, Promises and Work Time do with it, what they only show, and what is not for them.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { whatFits } from '../glassapps/hears.mjs';
import { hears, open, codeOf } from './fixtures/glassapp.mjs';

const AT = new Date(2026, 11, 22, 17, 0), H = 3600000;                      // a Tuesday
const on = (days, hour = 12) => +new Date(2026, 11, 22 - days, hour);
/** The calendar day of a moment, as days before AT. */
const before = (ms) => { const d = new Date(ms); return Math.round((Date.UTC(2026, 11, 22) - Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000); };
/** The app is asked, and an answer that is not for it leaves everything as it was. */
async function stays(id, kept, list, more) { for (const said of list) { const r = await hears(id, said, { kept, at: AT, ...more }); assert.ok(!r?.mine, `${said}: ${r?.text}`); } }

// ---- Friend Sky ----------------------------------------------------------------------------------------------------
const friend = (name, more = {}) => ({ name, circle: '', since: +new Date(2026, 10, 1), last: null, note: '', x: 100, y: 60, ...more });
const SKY = { people: [friend('Anna', { last: on(20), note: 'Her trip', noted: on(10) }), friend('Ben', { last: on(3), x: 300 }), friend('Mary Jane Smith', { x: 400 }), friend('Mum', { x: 200, y: 120 }), friend('Leo', { circle: 'Work', x: 450 }), friend('Leo', { circle: 'School', x: 50, last: on(9) }), friend('Lena', { x: 350, y: 130 }), friend('小明', { x: 20 }), friend('妈妈', { x: 500 }), friend('小红', { circle: '同事', x: 260, y: 140 })] };
const sky = (said, more) => hears('friend-sky', said, { kept: SKY, at: AT, ...more });
test('Friend Sky: in touch with somebody who is in the sky, on the day that was said', async () => {
  for (const [said, who, days] of [
    ['I just called Anna.', 'Anna', 0], ['i called anna', 'Anna', 0], ["I've met Ben", 'Ben', 0], ['I met Anna yesterday', 'Anna', 1], ['Yesterday I called Mum', 'Mum', 1], ['I saw Ben last night', 'Ben', 1], ['I saw Ben on Sunday', 'Ben', 2],
    ['We had dinner with Mary Jane Smith', 'Mary Jane Smith', 0], ['I talked to my mum', 'Mum', 0], ['I spoke with my sister Lena', 'Lena', 0], ['I called Anna back', 'Anna', 0], ['I heard from Ben', 'Ben', 0], ['I met Anna and Ben', 'Anna+Ben', 0], ['I met Leo from work', 'Leo', 0],
    ['Anna called me', 'Anna', 0], ['Anna just texted me yesterday', 'Anna', 1],
    ['我刚见了小明', '小明', 0], ['昨天我见了小明', '小明', 1], ['今天给妈妈打了电话', '妈妈', 0], ['我刚刚给我妈打了电话', '妈妈', 0], ['我和小明吃了饭', '小明', 0], ['昨天跟小明一起吃了饭', '小明', 1], ['昨天小明给我打电话了', '小明', 1], ['我见了同事的小红', '小红', 0], ['我见了小明和小红', '小明+小红', 0],
  ]) {
    const r = await sky(said), now = r?.kept.people ?? [], changed = now.filter((p, i) => JSON.stringify(p) !== JSON.stringify(SKY.people[i]));
    assert.ok(r?.mine && !r.found.ask, said); assert.equal(now.length, SKY.people.length, said);
    assert.equal(changed.map((p) => p.name).join('+'), who, said); for (const p of changed) assert.equal(before(p.last), days, said);
    for (const p of changed) assert.ok(r.text.includes(p.name), said); assert.match(r.text, days === 0 ? /In touch today|今天联系过/ : days === 1 ? /In touch yesterday|昨天联系过/ : /In touch 2 days ago/, said);
    assert.doesNotMatch(r.text.split('\n').slice(0, -1).join('\n'), /Tap|轻点/, said);
  }
});
test('Friend Sky: Traditional characters, in what is said and in the picture', async () => {
  const kept = { people: [friend('媽媽')] }, r = await sky('我給媽媽打了電話', { kept, lang: 'zh-Hant' });
  assert.equal(before(r.kept.people[0].last), 0); assert.match(r.text, /今天聯繫過\n這顆星又亮起來了/);
  const simple = await sky('我給媽媽打了電話', { lang: 'zh-Hant' }); assert.equal(before(simple.kept.people.find((p) => p.name === '妈妈').last), 0, 'kept in the other way of writing');
});
test('Friend Sky: everybody else, and every other sentence, is not for it', async () => {
  await stays('friend-sky', SKY, ['I saw a film', 'I saw Anna Karenina', 'I met the deadline', 'I called the bank', "I saw Anna's mother", 'I called Anna a liar', 'I saw Anna cry', 'I met Anna and Zoe', 'I met Anna tomorrow', 'I met Anna from work', 'I met Leo from school today what a day', 'Ben called me an idiot', 'I did not call Anna', 'Did I call Anna?', 'I called Anna?', 'I will call Anna', 'I had lunch with a friend', 'when did I last see the doctor', 'when did I last see a film',
    '我见了一个朋友', '我没见到小明', '我见了小明的妈妈', '我见了小明没', '我见了鬼了', '我想见小明', '我上次见医生是什么时候']);
  await stays('friend-sky', {}, ['I called Anna', 'when did I last call Anna', '我见了小明']);
});
test('Friend Sky: of two people with one name none is touched; the picture says how to say it', async () => {
  const r = await sky('I met Leo'); assert.ok(r.mine); assert.deepEqual(r.kept, SKY); assert.match(r.text, /^Which Leo\?\nNothing noted yet\. Say "I met Leo from Work"/);
  assert.match((await sky('When did I last talk to Leo?')).text, /^Which Leo\?\nWork: No hello yet, School: 9 days ago/);
});
test('Friend Sky: asking shows how long ago it was', async () => {
  for (const [said, want] of [['when did I last see Anna', /^Anna\nIn touch 2 weeks ago\nFor next time: Her trip/], ['When was the last time I called Mum?', /^Mum\nNo hello yet/], ['when was I last in touch with Ben', /^Ben\nIn touch 3 days ago/], ['when did I last call Anna and Ben', /Anna: 2 weeks ago, Ben: 3 days ago/], ['我上次联系小明是什么时候', /^小明\n还没打过招呼/], ['我上次给妈妈打电话是什么时候？', /^妈妈/], ['我多久没见小明了', /^小明/]]) { const r = await sky(said); assert.ok(r?.found.ask, said); assert.match(r.text, want, said); }
});
test('Friend Sky: said twice, or for a day before the last one, nothing goes back', async () => {
  const once = await sky('I called Ben'), again = await hears('friend-sky', 'I met Ben yesterday', { kept: once.kept, at: AT });
  assert.deepEqual(again.kept, once.kept); assert.match(again.text, /In touch today/);
});

// ---- Promises ----------------------------------------------------------------------------------------------------------
const LIST = { items: [{ text: 'Call Anna', due: '2026-12-24' }, { text: 'Bake a cake (the kids)', due: '2026-12-26' }, { text: '把书还给小李', due: '' }] };
const promise = (said, more) => hears('promises', said, { kept: LIST, at: AT, ...more });
test('Promises: what was promised, to whom and by when', async () => {
  for (const [said, text, due] of [
    ['I promised Anna the report by Friday', 'The report (Anna)', '2026-12-25'], ["I promised Priya I'd send her the budget tomorrow", 'Send Priya the budget', '2026-12-23'], ['I promised to call Tom by Friday', 'Call Tom', '2026-12-25'], ['I just promised to call the school', 'Call the school', ''], ["I've promised my mum to visit on Sunday", 'Visit (my mum)', '2026-12-27'],
    ['I promised the kids a trip to the zoo on Saturday', 'A trip to the zoo (the kids)', '2026-12-26'], ['I promised José to help him move next week', 'Help José move', '2027-01-01'], ['I promised Ben pancakes on Sunday', 'Pancakes (Ben)', '2026-12-27'], ['I promised him to call back', 'Call back', ''], ['I promised that I would fix the door', 'Fix the door', ''], ['I promised myself to go running on Sunday', 'Go running', '2026-12-27'],
    ['我答应了安娜周五交报告', '交报告（安娜）', '2026-12-25'], ['我答應了安娜週五交報告', '交報告（安娜）', '2026-12-25'], ['我答应小李明天去看电影', '去看电影（小李）', '2026-12-23'], ['我答应了周五前交报告', '交报告', '2026-12-25'], ['我刚答应了妈妈明天给她打电话', '给妈妈打电话', '2026-12-23'], ['我答应了安娜一份报告', '一份报告（安娜）', ''], ['我答应了Anna周五交报告', '交报告（Anna）', '2026-12-25'], ['我答应自己周日去跑步', '去跑步', '2026-12-27'],
  ]) {
    const r = await promise(said); assert.ok(r?.mine, said);
    const fresh = r.kept.items.filter((i) => !LIST.items.some((o) => o.text === i.text)); assert.deepEqual(fresh, [{ text, due }], said); assert.equal(r.kept.items.length, 4, said);
    assert.match(r.text, /^(?:Noted|记下了)/, said); assert.ok(r.text.includes(text), said);
    if (due && due < '2027-01-10') assert.ok(r.reminders.some((x) => x.when === +new Date(...due.split('-').map((n, i) => Number(n) - (i === 1)), 9)), said);
  }
});
test('Promises: no promise, no thing that was promised, or already another matter', async () => {
  await stays('promises', LIST, ['I promised Anna', 'I promised Anna tomorrow', 'I promised myself', 'I promised myself to sleep more', 'I promised you a story', 'I promised not to tell', 'I promised never to do that again', 'I promised it would be fine', 'I promised too much', 'I promised a lot of things', 'I promised quick delivery a day later', 'I promised Anna but I forgot', 'I promised Anna something and now I regret it', 'I promised to help Tom how do I get out of it', 'I promised that the report is done', 'I promised Anna the report would be good', 'I promised my wife yesterday', 'I promised to call Anna?', 'what did I promise last week',
    '我答应了', '我答应你了', '我答应了他的求婚', '我答应了老板的要求', '我答应了他去看电影的邀请', '我答应了不告诉别人', '我答应自己早睡', '我答应了他但是我后悔了', '我答应了安娜什么时候交报告']);
  await stays('promises', {}, ['what did I promise', 'what did I promise Anna', '我答应了什么']);       // never used
});
test('Promises: asking for all of them, or for one person', async () => {
  for (const [said, want] of [['what did I promise', /^Your promises {3}3\nCall Anna \(Thu 24 Dec/], ['What did I promise Anna?', /Call Anna\n.*24 Dec/], ['what did I promise to Anna', /Call Anna\n.*24 Dec/], ['what have I promised Zoe', /No promise with "Zoe" in it/], ['what did I promise the kids', /Bake a cake/], ['我答应了什么', /^你的承诺 {3}3/], ['我答应了小李什么', /把书还给小李/], ['我答应了安娜什么', /没有提到“安娜”的承诺/]]) { const r = await promise(said); assert.ok(r?.mine && r.found.ask, said); assert.match(r.text, want, said); assert.deepEqual(r.reminders, [], said); }
  assert.match((await promise('what did I promise', { kept: { items: [] } })).text, /No promises left/);
  const many = await promise('what did I promise', { kept: { items: Array.from({ length: 7 }, (_, i) => ({ text: `Thing ${i}`, due: '' })) } }); assert.match(many.text, /Thing 2.*\nand 4 more/);
});
test('Promises: said twice it is there once, and a full list loses nothing and says so', async () => {
  const once = await promise('I promised Anna the report by Friday'), twice = await promise('I promised Anna the report by Friday', { kept: once.kept }); assert.deepEqual(twice.kept, once.kept); assert.match(twice.text, /^Noted/);
  const kept = { items: Array.from({ length: 40 }, (_, i) => ({ text: `Thing ${i}`, due: '' })) }, full = await promise('I promised Anna the report by Friday', { kept });
  assert.deepEqual(full.kept, kept); assert.match(full.text, /Not noted: there are 40 promises already/); assert.deepEqual(full.reminders, []);
});

// ---- Work Time ----------------------------------------------------------------------------------------------------------
const WORK = (more = {}) => ({ work: { projects: ['Website', 'Tax return', 'Client report', '报税', '花园'].map((name, i) => ({ id: `p${i + 1}`, name })), sel: 'p1', since: +AT - H, seen: +AT - H, last: +AT, stopped: 0, days: { '2026-12-22': { p1: 2 * H, p2: H / 2 }, '2026-12-21': { p1: H } }, next: 5, ...more } });
const work = (said, more) => hears('work-bars', said, { kept: WORK(), at: AT, ...more });
test('Work Time: the clock goes to a project of the list, with the time before it kept, a reminder and the line', async () => {
  for (const [said, id, name] of [['start working on tax return', 'p2', 'Tax return'], ['Switch to working on my tax return.', 'p2', 'Tax return'], ['I just started working on the client report', 'p3', 'Client report'], ['开始做报税', 'p4', '报税'], ['开始做报税吧', 'p4', '报税'], ['我开始做花园了', 'p5', '花园'], ['切换到花园项目', 'p5', '花园']]) {
    const r = await work(said), k = r?.kept.work; assert.ok(r?.mine, said); assert.equal(k.sel, id, said); assert.equal(k.since, +AT, said); assert.equal(k.days['2026-12-22'].p1, 3 * H, said);
    assert.ok(r.text.startsWith(`${name}: `), said); assert.match(r.text, /17:00/, said); assert.ok(r.home.text.includes(name), said); assert.deepEqual(r.reminders.map((x) => x.when), [+AT + 3 * H], said);
  }
  const on1 = await work('start working on the website'); assert.equal(on1.kept.work.since, +AT - H, 'it was counting already');
  const hant = await work('開始做報稅', { kept: WORK({ projects: [{ id: 'p1', name: '報稅' }], since: 0 }), lang: 'zh-Hant' }); assert.equal(hant.kept.work.since, +AT); assert.match(hant.text, /17:00/); assert.equal((await work('開始做報稅', { lang: 'zh-Hant' })).kept.work.sel, 'p4', 'kept in the other way of writing');
});
test('Work Time: stopping stops only what is counting', async () => {
  for (const said of ['I stopped working', 'I stopped working on the website', "I'm done working for today", '停止工作', '收工了', '我不做Website了']) { const r = await work(said); assert.ok(r?.mine, said); assert.equal(r.kept.work.since, 0, said); assert.equal(r.kept.work.days['2026-12-22'].p1, 3 * H, said); assert.equal(r.home, null, said); assert.deepEqual(r.reminders, [], said); assert.match(r.text, /17:00/, said); }
  const other = await work('I finished working on tax return'); assert.deepEqual(other.kept, WORK()); assert.match(other.text, /^Tax return: 30 min\n[^]*Website: 3 h/);
  await stays('work-bars', WORK({ since: 0 }), ['I stopped working', 'I am done working', 'what am I working on', '停止工作']);
});
test('Work Time: what is no project of the list is not for it', async () => {
  await stays('work-bars', WORK(), ['start working on a plan for my holiday', 'start working on the garden shed', 'start working on report', 'start working', "I'm working on the website", 'switch to working from home', 'stop working on my marriage', 'my phone stopped working', 'stop working', 'how long did I work on my marriage', 'how long did I work on the website last week', 'start working on the website?', '开始做饭', '开始做生意', '切换到中文', '不做饭了', '我今天作业做了多久']);
  await stays('work-bars', {}, ['start working on the website', 'how long have I worked today', 'I stopped working']);
  await stays('work-bars', WORK({ projects: [{ id: 'p1', name: 'Website' }, { id: 'p2', name: 'Tax return', off: true }] }), ['start working on tax return']);
});
test('Work Time: asking, for a project and for a day', async () => {
  for (const [said, want] of [['how long did I work on the website today', /^Website: 3 h\n.*16:00/], ['how long did I work on the tax return', /^Tax return: 30 min\n[^]*Website: 3 h/], ['How much time did I spend on the website yesterday?', /^Yesterday: 1 h\nWebsite: 1 h/], ['how long did I work on the client report yesterday', /^Yesterday: 1 h\nClient report: 0 min\nWebsite: 1 h/], ['how long have I worked today', /^Today: 3 h 30/], ['how long did I work yesterday', /^Yesterday: 1 h/], ['what am I working on', /^Website: 3 h/], ['我今天报税做了多久', /^报税: 0分钟/], ['我今天工作了多久', /^今天: 3小时30分/], ['我昨天做了多久', /^昨天: 1小时/], ['我今天在花园上花了多少时间', /^花园: 0分钟/]]) { const r = await work(said); assert.ok(r?.mine && r.found.ask, said); assert.match(r.text, want, said); }
});
test('Work Time: a clock that was forgotten is asked about first, and nothing is counted or lost', async () => {
  const kept = WORK({ since: +AT - 5 * H, seen: +AT - 5 * H });
  for (const said of ['start working on tax return', 'I stopped working', 'how long have I worked today', '开始做花园']) { const r = await work(said, { kept }); assert.ok(r?.mine, said); assert.deepEqual(r.kept, kept, said); assert.equal(r.reminders.length, 0, said); assert.match(r.text, /answer this first|先轻点回答/, said); }
  assert.match((await work('how long did I work on the tax return', { kept })).text, /^Tax return: 30 min/, 'known without the answer');
});

// ---- all three -------------------------------------------------------------------------------------------------------------
test('after an undo the same words draw how things stand, and change nothing', async () => {
  for (const [id, said, kept, want] of [['friend-sky', 'I just called Anna', SKY, /^Anna\nIn touch 2 weeks ago/], ['friend-sky', 'I met Anna and Ben', SKY, /Anna: 2 weeks ago, Ben: 3 days ago/], ['promises', 'I promised Anna the report by Friday', LIST, /^Your promises {3}3/], ['promises', 'I promised Anna the report by Friday', {}, /No promises left/], ['work-bars', 'start working on tax return', WORK(), /^Website: 3 h\n.*16:00/], ['work-bars', 'I stopped working', WORK(), /^Website: 3 h\n.*16:00/]]) {
    const f = await whatFits(said, { ...JSON.parse(fs.readFileSync(new URL(`../glassapps/included/${id}/about.json`, import.meta.url), 'utf8')), included: true }), a = open(id, { kept: structuredClone(kept), at: AT });
    assert.notEqual(await a.said(f.words, { ...f.found, ask: true }), false, said); assert.match(a.text, want, said); assert.deepEqual(a.kept, kept, said); assert.deepEqual(a.reminders, [], said);
  }
});
test('"done" to a reminder of Promises takes only the promise it names: of two with the same words, none', async () => {
  const mum = { text: 'Call mum', due: '2026-12-15' }, now = { text: 'Call mum', due: '2026-12-22' }, bread = { text: 'Buy bread', due: '2026-12-22' }, done = { say: 'done', ask: false, text: 'Today: Call mum' };
  const one = open('promises', { kept: { items: [now, bread] }, at: AT }); assert.notEqual(await one.said('done', done), false); assert.deepEqual(one.kept.items.map((i) => i.text), ['Buy bread']);
  const two = open('promises', { kept: { items: [mum, now, bread] }, at: AT }); assert.equal(await two.said('done', done), false); assert.equal(two.kept.items.length, 3);
});
test('the app opened afterwards reads what was noted, and goes on with it', async () => {
  const a = open('friend-sky', { kept: (await sky('I called Mum')).kept, at: AT }); await a.start(); do await a.down(); while (!a.text.startsWith('Mum')); assert.match(a.text, /^Mum\nIn touch today/);
  const b = open('promises', { kept: (await promise('I promised Anna the report by Friday')).kept, at: AT }); await b.start(); await b.down(); await b.down(); assert.match(b.text, /The report \(Anna\)/); assert.match(b.text, /25 Dec/); assert.equal(b.kept.items.length, 4);
  const c = open('work-bars', { kept: (await work('start working on tax return')).kept, at: AT }); await c.start(); await c.wait(10); assert.match(c.text, /^Tax return: 40 min\n.*17:00/); await c.tap(); assert.equal(c.kept.work.since, 0); assert.equal(c.kept.work.days['2026-12-22'].p2, 40 * 60000);
});
test('in the real locked box: done at commit, and every byte, reminder and line goes back', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hears-people-')), store = makeGlassStore(dir), runner = makeRunner({ store, connectors: () => null, limits: { saidMs: 20000 } });
  after(() => { runner.end(); fs.rmSync(dir, { recursive: true, force: true }); });
  const ctx = { cfg: {}, script: async (t) => t, encrypted: true }, now = Date.now();
  const say = async (id, said, lang = 'en') => { const f = await whatFits(said, store.get(id)); return f && runner.say(id, f.words, f.found, { lang, ctx }); };
  for (const [id, kept, said, want, was, look, no] of [
    ['friend-sky', { people: [friend('Anna', { since: now - 40 * 86400000, last: now - 20 * 86400000 })] }, 'I just called Anna', /Anna\nIn touch today/, /In touch 2 weeks ago/, 'when did I last call Anna', 'I called the bank'],
    ['promises', { items: [{ text: 'Call Tom', due: '' }] }, 'I promised Anna the report tomorrow', /Noted\.\nThe report \(Anna\)\ntomorrow/, /Call Tom/, 'what did I promise', 'I promised you a story'],
    ['work-bars', { work: { projects: [{ id: 'p1', name: 'Website' }, { id: 'p2', name: 'Mail' }], sel: 'p1', since: 0, seen: 0, stopped: 0, days: {}, next: 2 } }, 'start working on mail', /^Mail: 0 min/, /^Website: 0 min/, 'how long did I work on mail', 'start working on a plan for my holiday'],
  ]) {
    store.keep(id, kept); const file = path.join(dir, id, 'data.json'), bytes = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : JSON.stringify(store.kept(id));
    assert.equal(await say(id, no), null, no);
    const asks = await say(id, look); assert.ok(asks.looks && !asks.changes, look); await asks.commit(); assert.deepEqual(store.kept(id), kept, look);
    const it = await say(id, said); assert.ok(it?.changes, said); assert.equal(it.less, false, said); assert.match(it.view.picture.words, want, said); assert.equal(it.view.picture.bottom, 'Tap: open   Up: undo');
    assert.deepEqual(store.kept(id), kept, 'not before commit'); assert.equal(runner.reminders().length, 0);
    const done = await it.commit(); assert.ok(done.ok, said); assert.notDeepEqual(store.kept(id), kept, said); assert.equal(runner.reminders().length, id === 'friend-sky' ? 0 : 1, said);
    assert.equal((await runner.home(ctx))?.text.startsWith('Mail since') ?? false, id === 'work-bars', said);
    const back = await it.undo(); assert.ok(back.ok, said); assert.match(back.view.picture.words, was, said); assert.equal(back.view.picture.bottom, 'Taken back');
    assert.deepEqual(store.kept(id), kept, said); if (fs.existsSync(file)) assert.equal(fs.readFileSync(file, 'utf8'), bytes, said); assert.equal(runner.reminders().length, 0, said); assert.equal(await runner.home(ctx), null, said);
  }
  for (const id of ['friend-sky', 'promises', 'work-bars']) assert.ok(codeOf(id).length < 60000, id);
});
