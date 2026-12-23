// Last Time, My Habits and Score hear a sentence while they are not open: what they take, what only looks, and above
// all what they leave alone, because it was meant as a question. Then each of them once in the real locked box.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { hearsOf, sentenceOf, whatFits } from '../glassapps/hears.mjs';
import { aboutOf, codeOf, hears, open } from './fixtures/glassapp.mjs';
import { convert } from './make-traditional.mjs';

const at = new Date(2026, 11, 22, 17, 0), HOUR = 3600000, DAY = 24 * HOUR, ago = (h) => +at - h * HOUR;
const dayOf = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY), today = dayOf(at);
const clock = (t) => { const d = new Date(t); return `${d.getDate()}. ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const lines = (s) => s.trim().split('\n').map((l) => l.trim());
const plain = (x) => JSON.parse(JSON.stringify(x));
/** What an app does after an undo: the same words again, only looking. */
async function takenBack(id, text, kept) {
  const f = await whatFits(text, { ...aboutOf(id), included: true }), a = open(id, { at, kept: structuredClone(kept), lang: /\p{Script=Han}/u.test(text) ? 'zh' : 'en' });
  assert.equal(await a.said(f.words, { ...f.found, ask: true }), true, text); assert.deepEqual(plain(a.kept), plain(kept), 'a look keeps nothing');
  return a.text;
}
const leavesAlone = async (id, sentences, kept) => { for (const s of sentences) assert.ok(!(await hears(id, s, { at, kept }))?.mine, `${id} should leave this alone: ${s}`); };

// ---- Last Time
const WATERED = { things: [{ name: 'Watered the plants', times: [ago(2), ago(72)] }, { name: 'Called mum', times: [ago(26)] }, { name: '吃了药', times: [ago(9)] }] };
test('Last Time notes a chore the first time it is said, with the time that was said', async () => {
  for (const [said, name, when = '22. 17:00'] of [['I just watered the plants.', 'Watered the plants'], ['I fed the baby', 'Fed the baby'], ['fed Milo an hour ago', 'Fed Milo', '22. 16:00'], ['I took my pill at eight', 'Took my pill', '22. 8:00'], ["I've just taken my blood pressure tablet", null], ['I gave the dog her medicine', 'Gave the dog her medicine'],
    ['I gave Grandma her evening tablet', 'Gave Grandma her evening tablet'], ['I gave the medicine to Mum', 'Gave the medicine to Mum'], ['I changed the filter three weeks ago', 'Changed the filter', '1. 17:00'], ['I changed the sheets last Sunday', 'Changed the sheets', '20. 12:00'], ["I just changed the baby's diaper", "Changed the baby's diaper"],
    ['I mopped the kitchen floor', 'Mopped the kitchen floor'], ['I emptied the litter box', 'Emptied the litter box'], ['I took the bins out', 'Took the bins out'], ['I turned the stove off', 'Turned the stove off'], ['I locked the front door', 'Locked the front door'], ['I walked the dog', 'Walked the dog'], ['I fed the cat and the dog', 'Fed the cat and the dog'], ['I took two ibuprofen', 'Took two ibuprofen'],
    ['我刚浇了花', '浇了花'], ['吃了药', '吃了药'], ['我吃药了', '吃药了'], ['我刚给宝宝换了尿布', '给宝宝换了尿布'], ['我一小时前浇了花', '浇了花', '22. 16:00'], ['我半小时前喂了猫', '喂了猫', '22. 16:30'], ['我八点吃了药', '吃了药', '22. 8:00'], ['我把垃圾倒了', '倒了垃圾'], ['我刚喂完宝宝', '喂完宝宝'], ['我两个小时前给宝宝喂了奶', '给宝宝喂了奶', '22. 15:00'], ['我剛餵了貓', '餵了貓'], ['我換了濾芯', '換了濾芯']]) {
    const r = await hears('last-time', said, { at }); assert.ok(r?.mine, said); assert.equal(r.found.ask, false, said);
    const [thing, ...more] = r.kept.things; assert.equal(more.length, 0); if (name) assert.equal(thing.name, name, said); assert.deepEqual(thing.times.map(clock), [when], said);
    assert.ok(r.text.includes(thing.name), said); assert.match(r.text, /Noted: |已记下：/); assert.ok(r.screen.shapes.some((s) => s.icon === 'check'));
    // the app, opened afterwards, shows the same thing
    const a = open('last-time', { at, kept: structuredClone(r.kept), lang: r.found.say.match(/\p{Script=Han}/u) ? 'zh' : 'en' }); await a.start(); assert.ok(a.text.includes(`> ${thing.name}`), a.text);
  }
});
test('Last Time leaves alone what is no chore, and a medicine that does not sound right', async () => {
  await leavesAlone('last-time', lines(`I took the wrong train
    I changed my mind
    I gave up
    I took a photo of the menu
    I just walked home
    I washed my hands of it
    I took the wrong pill
    I took too many pills
    I took all my pills
    I took 20 pills
    I took a whole bottle of pills
    I took his pills
    I took the bus
    I took a nap
    I took the day off
    I took my medicine to the doctor
    I gave my boss a hard time
    I gave it a shot
    I gave him a call
    I gave the dog away
    I gave the baby a name
    I gave the cat to my sister
    I fed the data into the model
    I changed the subject
    I changed jobs
    I changed the baby's name
    I cleaned up my act
    I walked ten miles
    I did it
    I did my best
    I put it off
    I turned forty
    I turned off the main road
    I locked myself out
    I called mum
    I had a bad day
    I made a mistake
    I watered down the proposal
    I fed the cat but she is still hungry
    I just took the pill, is that ok?
    did I win the lottery
    when did I last see a doctor
    I didn't take the pill
    我吃了很多
    我吃错药了
    我吃了三十片药
    我吃了别人的药
    我吃饭了
    我换工作了
    我换了个想法
    我洗牌了
    我打了个电话
    我没吃药
    吃药
    给我换个话题
    我上次去北京是什么时候
    我多久没见他了`));
});
test('Last Time: what is on the list is always taken, in other words too, and nothing else on it changes', async () => {
  for (const [said, i] of [['I watered my plants', 0], ['we just watered the plants', 0], ['I just called mum', 1], ['我吃药了', 2], ['我吃過藥了', 2]]) {
    const r = await hears('last-time', said, { at, kept: WATERED }); assert.ok(r?.mine, said); assert.equal(r.kept.things.length, 3);
    r.kept.things.forEach((t, k) => assert.deepEqual(plain(t), k === i ? { ...WATERED.things[k], times: [+at, ...WATERED.things[k].times] } : WATERED.things[k], said));
  }
  const old = await hears('last-time', 'I watered the plants a day ago', { at, kept: WATERED }); assert.deepEqual(plain(old.kept.things[0].times), [ago(2), ago(24), ago(72)], 'in its place');
});
test('Last Time only looks when it is asked, and after an undo', async () => {
  for (const said of ['When did I last water the plants?', 'when was the last time I watered my plants', 'did I water the plants today?', 'Have I watered the plants yet?', 'how long ago did I water the plants']) {
    const r = await hears('last-time', said, { at, kept: WATERED }); assert.ok(r?.mine && r.found.ask, said); assert.match(r.text, /^Watered the plants\n2 h ago, today 15:00/); assert.doesNotMatch(r.text, /Did you|Noted/); assert.deepEqual(r.kept, WATERED);
  }
  for (const said of ['我上次吃药是什么时候', '我上次什么时候吃的药', '我吃药了吗？', '我今天吃药了没有', '我多久没吃药了', '我上次吃藥是什麼時候']) { const r = await hears('last-time', said, { at, kept: WATERED }); assert.ok(r?.mine && r.found.ask, said); assert.match(r.text, /^吃了药\n9小时前/, said); }
  assert.match((await hears('last-time', 'when did I last feed the cat', { at })).text, /^Feed the cat\nNot noted yet/);
  assert.match(await takenBack('last-time', 'I just watered the plants', WATERED), /^Watered the plants\n2 h ago/); assert.match(await takenBack('last-time', 'I just watered the plants', {}), /Not noted yet/); assert.match(await takenBack('last-time', '我把垃圾倒了', {}), /^倒了垃圾\n还没有记录/);
});
test('Last Time says so when it noted nothing: a day without a time, and a full list', async () => {
  for (const said of ['I took my pill yesterday', 'I watered the plants this morning', '我昨天给狗洗了澡']) { const r = await hears('last-time', said, { at, kept: WATERED }); assert.ok(r?.mine, said); assert.match(r.text, /Nothing was noted|什么都没有记/); assert.deepEqual(r.kept, WATERED); }
  const full = { things: Array.from({ length: 20 }, (_, i) => ({ name: i ? `Thing ${i}` : 'Fed the cat', times: [ago(i + 1)] })) };
  const no = await hears('last-time', 'I watered the plants', { at, kept: full }); assert.match(no.text, /Nothing was noted[\s\S]*20 things fit/); assert.deepEqual(no.kept, full);
  const yes = await hears('last-time', 'I fed the cat', { at, kept: full }); assert.equal(yes.kept.things.length, 20); assert.equal(yes.kept.things[0].times.length, 2);
});

// ---- My Habits
const habit = (n, i, ...d) => ({ n, i, d });
const HABITS = { habits: [habit('Read ten pages', 'book', today - 2, today - 1), habit('Drink a glass of water', 'drop', today), habit('Meditate', 'sun'), habit('Go for a walk', 'shoe'), habit('Yoga', 'weight'), habit('Tidy for five minutes', 'home')], away: [habit('Play some music', 'music', today - 9)] };
const ZH = { habits: [habit('喝一杯水', 'drop'), habit('读十页书', 'book', today - 1), habit('散散步', 'shoe'), habit('冥想', 'sun', today), habit('听听音乐', 'music'), habit('收拾五分钟', 'home')], away: [] };
test('My Habits closes the ring of the habit that is meant, and of no other', async () => {
  for (const [kept, i, sentences] of [[HABITS, 0, 'I did my reading|I finished my reading|I just read ten pages|I did my ten pages|I did my reading an hour ago'], [HABITS, 2, 'I meditated|I just meditated for twenty minutes|I did my meditation'], [HABITS, 3, 'I went for a walk|I did my walk|I walked'], [HABITS, 4, "I did yoga|I've done my yoga"], [HABITS, 5, 'I tidied for five minutes|I tidied up'],
    [ZH, 0, '我喝了一杯水|我喝水了'], [ZH, 1, '我完成了读书|我读了十页书|我刚读完书了'], [ZH, 2, '我散步了|我散了步'], [ZH, 4, '我听了音乐']]) for (const said of sentences.split('|')) {
    const r = await hears('habits', said, { at, kept }), want = structuredClone(kept); want.habits[i].d.push(today);
    assert.ok(r?.mine, said); assert.deepEqual(plain(r.kept), want, said); assert.ok(r.text.startsWith(kept.habits[i].n), said); assert.match(r.text.replace(/\n/g, ' '), /Done today|今天完成了/); assert.ok(r.screen.shapes.some((s) => /Done today|今天完成了/.test(s.text ?? '')));
    const a = open('habits', { at, kept: structuredClone(r.kept) }); await a.start(); await a.up(); assert.ok(a.kept.habits[i].d.includes(today));
  }
  const old = { habits: [habit('讀十頁書', 'book')], away: [] }; assert.deepEqual(plain((await hears('habits', '我讀了十頁書', { at, kept: old, lang: 'zh-Hant' })).kept.habits[0].d), [today]);
  for (const said of ['我健身了', '我刚刚健身了']) assert.ok((await hears('habits', said, { at, kept: { habits: [habit('健身', 'weight')], away: [] } }))?.mine, said);
  assert.ok((await hears('habits', '我今天鍛鍊了', { at, kept: { habits: [habit('锻炼', 'weight')], away: [] } }))?.mine, 'kept in the other way of writing');
  for (const [said, kept] of [['I drank a glass of water', HABITS], ['我冥想了', ZH]]) { const r = await hears('habits', said, { at, kept }); assert.ok(r?.mine); assert.deepEqual(plain(r.kept), kept, 'done already: it stays done, once'); }
});
test('My Habits leaves alone what is no habit of this person, or was another day', async () => {
  const no = lines(`I read a letter
    I read three pages
    I read ten emails
    I read about yoga
    I walked home
    I walked out
    I went home
    I went for a run
    I did it
    I did my best
    I did five minutes
    I did my homework
    I finished work
    I finished half my reading
    I did my reading yesterday
    I did my reading 20 hours ago
    I did not do my reading
    I drank coffee
    I played some music
    did I win today`);
  await leavesAlone('habits', no, HABITS); await leavesAlone('habits', ['I did my reading', 'I meditated', 'which habits are left'], {});
  await leavesAlone('habits', ['我读了三页书', '我读了一封信', '我喝了咖啡', '我收拾了房间', '我做了饭', '我看了电影', '我昨天冥想了', '我完成了工作', '我做了很多', '我喝水', '我今天吃饭了吗'], ZH);
  await leavesAlone('habits', ['I did my reading'], { habits: [habit('Read a book', 'book'), habit('Read the news', 'star')] });
});
test('My Habits only looks when it is asked, and after an undo', async () => {
  for (const [said, kept, want] of [['did I do my reading today?', HABITS, /^Read ten pages. Today is open/], ['Did I meditate today?', HABITS, /^Meditate. Today is open/], ['have I done my yoga', HABITS, /^Yoga. Today is open/], ['which habits are still open', HABITS, /^Today. 1 of 6 done/], ['我今天冥想了吗？', ZH, /^冥想. 今天完成了/], ['我今天读书了没有', ZH, /^读十页书. 今天还没做/], ['今天还有哪些习惯没做', ZH, /完成 1 \/ 6/]]) { const r = await hears('habits', said, { at, kept }); assert.ok(r?.mine && r.found.ask, said); assert.match(r.text, want); assert.deepEqual(r.kept, kept); }
  assert.match((await takenBack('habits', 'I did my reading', HABITS)).replace(/\n/g, ' '), /^Read ten pages. Today is open. 2 days in a row/);
});

// ---- Score
const match = (points, more = {}) => ({ sport: 'table', match: { sport: 'table', first: 0, points, at: +at - 60000, ...more } });
test('Score writes a point for us or them while a match is going on', async () => {
  for (const [who, sentences] of [['0', "point for me|A point for us|our point|we scored|I won the point|they lost a point|我得一分|给我们加一分|我们得分|我方得了一分|对方输了一分"], ['1', 'point for them|point to the other side|their point|they scored|we lost the point|对方得一分|他们又得一分|對方得一分|我们输了一分']]) for (const said of sentences.split('|')) {
    const r = await hears('score', said, { at, kept: match('0011') }); assert.ok(r?.mine, said); assert.deepEqual(plain(r.kept.match), { ...match('0011').match, points: `0011${who}`, at: +at }, said);
    assert.match(r.text, who === '0' ? /Point to us|我方得一分/ : /Point to them|对方得一分/); assert.match(r.text, who === '0' ? /3 {2}: {2}2/ : /2 {2}: {2}3/);
    const a = open('score', { at, kept: structuredClone(r.kept) }); await a.start(); assert.match(a.text, who === '0' ? /3 {2}: {2}2/ : /2 {2}: {2}3/);
  }
  assert.match((await hears('score', 'point for us', { at, kept: match('0'.repeat(32)) })).text, /We won/); assert.match((await hears('score', 'point for them', { at, kept: match('000111', { sport: 'tennis' }) })).text, /Advantage: them/);
  assert.match(await takenBack('score', 'point for me', match('0011')), /2 {2}: {2}2/);
});
test('Score leaves alone a name it does not know, and everything when no match is going on', async () => {
  await leavesAlone('score', ['point for Anna', 'point for you', 'point for discussion', '小王得一分', 'we won the match', '我赢了', '我们输了', '他得了一分'], match('0011'));
  const both = ['point for me', 'their point', "what's the score", 'who is winning', '我得一分', '比分是多少'];
  for (const kept of [{}, { sport: 'table', match: null }, match('0'.repeat(33)), match('01', { at: +at - 7 * DAY }), match('01', { at: +at - 3 * HOUR })]) await leavesAlone('score', both, kept);
  for (const said of ["What's the score?", "who's winning", 'whose serve is it', '比分是多少', '现在几比几', '轮到谁发球']) { const kept = match('0011'), r = await hears('score', said, { at, kept }); assert.ok(r?.mine && r.found.ask, said); assert.match(r.text, /2 {2}: {2}2/); assert.doesNotMatch(r.text, /Point to|得一分/); assert.deepEqual(r.kept, kept); }
});

// ---- all three
test('a sentence made for each line fits the app again, in English and both ways of writing Chinese', async () => {
  const VALUES = { en: { text: 'the plants', name: 'me' }, zh: { text: '花', name: '我', number: '两' } };
  for (const id of ['last-time', 'habits', 'score']) {
    const app = { ...aboutOf(id), included: true }; assert.ok(codeOf(id).length < 60000); assert.ok(hearsOf(app).length >= 10);
    for (const l of hearsOf(app)) { const s = sentenceOf(l, VALUES[l.lang]); assert.ok(s, l.say); for (const text of l.lang === 'zh' ? [s, convert(s)] : [s]) assert.equal((await whatFits(text, app))?.found.ask, l.ask, `${id}: ${text}`); }
  }
});
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'hears-care-')), store = makeGlassStore(folder), runner = makeRunner({ store, connectors: () => null, limits: { saidMs: 20000 } });
after(() => { runner.end(); fs.rmSync(folder, { recursive: true, force: true }); });
test('in the real locked box: written at commit, and undo puts back what was there and shows it', async () => {
  const now = Date.now(), d = dayOf(new Date()), ctx = { cfg: {}, script: async (t) => t, encrypted: true };
  for (const [id, said, kept, done, before] of [
    ['last-time', 'I just watered the plants', { things: [{ name: 'Watered the plants', times: [now - 3 * DAY] }] }, /Watered the plants[\s\S]*Noted: today/, /Watered the plants[\s\S]*3 days ago/],
    ['last-time', '我刚浇了花', {}, /浇了花[\s\S]*已记下/, /还没有记录/],
    ['habits', 'I did my reading', { habits: [habit('Read ten pages', 'book', d - 30)], away: [] }, /Read ten pages. Done today/, /Read ten pages. Today is open/],
    ['score', 'point for us', { sport: 'count', match: { sport: 'count', first: 0, points: '01', at: now - 60000 } }, /2 {2}: {2}1/, /1 {2}: {2}1/],
  ]) {
    store.keepNothing(id); if (Object.keys(kept).length) store.keep(id, kept);
    const f = await whatFits(said, store.get(id)), it = await runner.say(id, f.words, f.found, { lang: /\p{Script=Han}/u.test(said) ? 'zh' : 'en', ctx });
    assert.ok(it, said); assert.equal(it.changes, true); assert.match(it.view.picture.words, done); assert.deepEqual(store.kept(id), kept, 'nothing before commit');
    assert.equal((await it.commit()).ok, true); assert.notDeepEqual(store.kept(id), kept);
    const back = await it.undo(); assert.equal(back.ok, true); assert.deepEqual(store.kept(id), kept); assert.match(back.view.picture?.words ?? '', before);
  }
});
test('a sentence that noted nothing offers no undo: there is nothing to take back', async () => {
  store.keepNothing('last-time');
  const f = await whatFits('I took my pill yesterday', store.get('last-time')), it = await runner.say('last-time', f.words, f.found, { lang: 'en', ctx: { cfg: {}, script: async (t) => t, encrypted: true } });
  assert.equal(it.looks, false); assert.equal(it.changes, false); assert.equal(it.view.picture.bottom, 'Tap: open'); assert.doesNotMatch(it.view.lines.join(' '), /undo/);
});
