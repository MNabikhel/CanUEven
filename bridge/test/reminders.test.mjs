// Reminders for another day: what is taken for one and on which day it falls, that it is kept only
// after a tap, survives a restart of the program, rings on the glasses, is shown as missed, and goes
// with "forget everything". Through the real bridge, on a clock the check sets.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { reminderRequest, momentFor, FILE } from '../features/reminders.mjs';
import { timerRequest } from '../features/timers.mjs';
import { makeTools } from '../glasses/index.js';
import app from '../glasses/app.js';
import { LINES, LINE_WIDTH, widthOf } from '../glasses/text.js';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const NOW = Date.parse('2026-12-22T14:00:00Z');       // a Tuesday
const when = (said, zone = 'UTC', now = NOW) => { const r = reminderRequest(said); if (r?.do !== 'set' || r.day.repeat || r.day.vague) return r; const { at, bad } = momentFor(r, { zone, now }); return [bad ? 'no such date' : new Date(at).toISOString().slice(0, 16), r.label]; };

test('a question about reminders is never answered by the AI, also with none set', async () => {
  for (const text of ['What are my reminders today?', 'Do I have any reminders today?', 'When is my next reminder?', "What's my next reminder?"]) assert.equal(timerRequest(text)?.do, 'show', text);
  for (const text of ['what are my reminders of home', 'when is my next meeting', 'what is a reminder']) { assert.notEqual(timerRequest(text)?.do, 'show', text); assert.notEqual(reminderRequest(text)?.do, 'list', text); }
});

test('a day and a time, in English and both ways of writing Chinese', () => {
  for (const [said, at, label] of [
    ['Remind me on Friday at nine to call Sam.', '2026-12-25T09:00', 'call Sam'], ['remind me to call Sam on Friday at 9', '2026-12-25T09:00', 'call Sam'],
    ['remind me tomorrow morning to water the plants', '2026-12-23T09:00', 'water the plants'], ['Remind me tomorrow to call Sam', '2026-12-23T09:00', 'call Sam'],
    ['on the 3rd of January at two remind me to pay rent', '2027-01-03T14:00', 'pay rent'], ['remind me on January 3rd at 2 pm about the dentist', '2027-01-03T14:00', 'the dentist'],
    ['remind me at three tomorrow to pack', '2026-12-23T15:00', 'pack'], ['remind me on Tuesday at five to six to leave', '2026-12-29T17:55', 'leave'],
    ['set a reminder for Friday evening to buy wine', '2026-12-25T19:00', 'buy wine'], ['set a reminder to buy wine on the 28th at 10:30', '2026-12-28T10:30', 'buy wine'],
    ['please remind me in three days at noon to post it', '2026-12-25T12:00', 'post it'], ['remind me the day after tomorrow to ring', '2026-12-24T09:00', 'ring'],
    ['tomorrow at 8 am, remind me to run', '2026-12-23T08:00', 'run'],
    ['周五九点提醒我给Sam打电话', '2026-12-25T09:00', '给Sam打电话'], ['提醒我明天早上浇花', '2026-12-23T09:00', '浇花'],
    ['1月3日两点提醒我交房租', '2027-01-03T14:00', '交房租'], ['下週三下午三點提醒我開會', '2026-12-30T15:00', '開會'],
    ['下周五九点提醒我交房租', '2027-01-01T09:00', '交房租'], ['下个星期一九点提醒我交房租', '2026-12-28T09:00', '交房租'], ['下周日九点提醒我交房租', '2027-01-03T09:00', '交房租'], ['周三九点提醒我交房租', '2026-12-23T09:00', '交房租'],
    ['明晚八点提醒我看球', '2026-12-23T20:00', '看球'], ['三天后提醒我取快递', '2026-12-25T09:00', '取快递'], ['后天提醒我吃药', '2026-12-24T09:00', '吃药'],
  ]) assert.deepEqual(when(said), [at, label], said);
  assert.deepEqual(when('remind me on Friday at nine to call Sam', 'Asia/Shanghai'), ['2026-12-25T01:00', 'call Sam']);
  assert.deepEqual(when('remind me on the 30th of February to x'), ['no such date', 'x']);
  assert.equal(when('remind me every Monday to stretch').day.repeat, true);
  assert.equal(when('remind me next week to stretch').day.vague, true);
});

test('what is for today, a note, or a question stays what it was', () => {
  for (const said of ['remind me at three to call home', 'remind me in ten minutes to stretch', 'remind me tonight at 8 to call', 'remind me that the plumber comes on Friday', 'remind me what day is tomorrow', 'remind me to call Sam',
    'did you remind me to go on Friday', 'add call Sam on Friday to my to-do list', 'what is on Friday', 'set a timer for five minutes', '三点提醒我打电话回家', '提醒我喝水', '明天要下雨吗', '提醒我明天会下雨吗']) assert.equal(reminderRequest(said), null, said);
});

// ---- the real bridge, on a set clock ------------------------------------------------------
const here = path.dirname(fileURLToPath(import.meta.url)), KEY = 'test-key-0123456789abcdefghijklmn';
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-reminders-test-')), file = path.join(dataDir, 'kept', FILE), clock = path.join(dataDir, 'clock');
const fake = http.createServer((req, res) => {
  req.resume(); req.on('end', () => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(req.url.endsWith('/models') ? { models: [{ type: 'llm', key: 'test/model', loaded_instances: [{ id: 'test/model' }] }] } : { choices: [{ message: { role: 'assistant', content: 'From the model.' } }] }));
  });
});
let bridge, port, log = '', time = NOW;
const setClock = (t) => { time = t; fs.writeFileSync(clock, String(t)); };
function request(method, route, body, phone = true, more = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: `/k/${KEY}/${route}`, headers: { Host: phone ? `192.168.1.20:${port}` : `localhost:${port}`, ...(body ? { 'Content-Type': 'application/json' } : {}), 'X-Tools': Buffer.from('{"hour12":false}').toString('base64'), ...more } }, (res) => {
      const parts = []; res.on('data', (c) => parts.push(c));
      res.on('end', () => resolve({ status: res.statusCode, json: JSON.parse(Buffer.concat(parts).toString() || 'null') }));
    });
    r.on('error', reject); r.end(body && JSON.stringify(body));
  });
}
const say = async (text) => { const r = await request('POST', 'ask-text?zone=UTC', { text }); assert.equal(r.status, 200, `${JSON.stringify(r.json)}\n${log}`); return r.json; };
async function start() {
  port = await freePort();
  bridge = spawn(process.execPath, ['--import', pathToFileURL(path.join(here, 'fixtures', 'clock.mjs')).href, path.join(here, '..', 'server.mjs')], { env: cleanEnv({ FAKE_CLOCK_FILE: clock, SETTINGS_FILE: path.join(dataDir, 'none.env'), DATA_DIR: dataDir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LOG_TEXT: '1', LLM_URL: `http://127.0.0.1:${fake.address().port}/v1`, STT_CMD: `"${process.execPath}" "${path.join(here, 'fixtures', 'fake-stt.mjs')}"` }) });
  for (const out of [bridge.stdout, bridge.stderr]) out.on('data', (d) => { log += d; });
  for (let i = 0; i < 200; i++) { try { if ((await request('GET', 'health')).status === 200) return; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 100)); }
  throw new Error(`bridge did not start:\n${log}`);
}
/** The page, as it is when CanUEven is opened on the phone, with the real tools. */
function page(phone = true) {              // phone: false is the computer's own page, where nothing is held back
  const got = { screen: '', home: 0, posts: [] };
  // what the glasses have asked the computer and not had back: the check waits for that, never for a time
  const under = new Set();
  const asked = (work) => { const p = work(); under.add(p); p.catch(() => {}).then(() => under.delete(p)); return p; };
  got.tools = makeTools({
    draw: (s) => { got.screen = s; }, home: () => { got.screen = ''; got.home++; }, now: () => time,
    get: (name) => {
      const work = async () => { if (got.lost) throw new Error("Can't reach the computer."); const r = await request('GET', `do/${name}?zone=UTC`, undefined, phone); assert.equal(r.status, 200); return r.json; };
      return name.startsWith('stage-wait') ? work() : asked(work);      // that one the computer holds until there is news
    },
    post: (name, body) => asked(async () => { got.posts.push(name); if (got.lost) throw new Error("Can't reach the computer."); return (await request('POST', `do/${name}`, body, phone)).json; }),
  });
  got.wait = async () => {
    // a turn of the loop lets the tools start asking, and afterwards take the answer
    do { await new Promise((r) => setImmediate(r)); await Promise.allSettled([...under]); await new Promise((r) => setImmediate(r)); } while (under.size);
  };
  got.tick = async () => { got.tools.tick(); await got.wait(); got.tools.tick(); await got.wait(); };
  got.tap = async () => { time += 1000; setClock(time); got.tools.tap(); await got.wait(); };
  got.fits = () => { const lines = got.screen.split('\n'); assert.ok(lines.length <= LINES, got.screen); for (const l of lines) assert.ok(widthOf(l) <= LINE_WIDTH + 4, l); };
  return got;
}
const items = () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).items : []);
async function set(p, said) { const r = await say(said); assert.equal(r.tool?.kind, 'reminders', `${said}: ${r.reply}`); p.tools.take(r.tool); p.fits(); await p.tap(); p.fits(); return r; }

before(async () => { await new Promise((r) => fake.listen(0, '127.0.0.1', r)); setClock(NOW); await start(); });
after(async () => { if (bridge) await stopped(bridge); fake.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });

test('notes off: nothing is set or written, and the glasses say how', async () => {
  const r = await say('Remind me on Friday at nine to call Sam');
  // the whole way there, and that nothing waits meanwhile: the sentence has to be said once more
  assert.match(r.reply, /^Not set: .*notes are switched off\. On the computer, open My things, then Notes, and switch them on\. Then say it again\.$/); assert.equal(r.tool, undefined);
  assert.match((await say('周五九点提醒我给Sam打电话')).reply, /记事功能没有打开。请在电脑上打开“我的内容”里的“记事”并开启，然后再说一遍。$/);
  assert.equal(fs.existsSync(file), false);
  assert.equal((await request('POST', 'pc/kept-switch', { on: true }, false)).status, 200);
});

test('set only after a tap, listed, counted, and cancelled by name after a tap', async () => {
  const p = page();
  const r = await say('Remind me on Friday at nine to call Sam');
  assert.match(r.reply, /Friday 25 December, 9:00\nCall Sam\nIt rings only while CanUEven is open/);
  assert.equal(items().length, 0, 'nothing before the tap');
  p.tools.take(r.tool); assert.match(p.screen, /Set this reminder\?/); await p.tap();
  assert.match(p.screen, /Reminder set\./); assert.equal(items().length, 1);
  await set(p, '1月3日两点提醒我交房租');
  const list = (await say('What reminders do I have?')).reply;
  assert.match(list, /^Your reminders:\nFriday 25 December, 9:00\nCall Sam\nSunday 3 January 2027, 14:00\n交房租\n.*only while CanUEven is open/);
  assert.match((await say('我有什么提醒')).reply, /1月3日星期日 14:00/);
  for (const text of ['What are my reminders today?', 'What are my reminders for today?', 'Do I have any reminders today?', 'Do I have any reminders for tomorrow?', 'What reminders do I have today?', 'When is my next reminder?', "When's my next reminder?", "What's my next reminder?", 'What is the next reminder?']) assert.match((await say(text)).reply, /^Your reminders:\nFriday 25 December, 9:00\nCall Sam/, text);
  for (const text of ['我的下一个提醒是什么？', '下一个提醒是什么时候？', '我下個提醒是幾點？']) assert.match((await say(text)).reply, /12月25日星期五 9:00/, text);
  // none is saved, and one of today runs on the glasses: it is opened there
  const none = fs.readFileSync(file, 'utf8'); fs.rmSync(file);
  const runs = async (text, timers) => (await request('POST', 'ask-text?zone=UTC', { text }, true, { 'X-Tools': Buffer.from(JSON.stringify({ about: null, has: timers.length ? ['timer'] : [], timers })).toString('base64') })).json;
  for (const text of ['Do I have any reminders today?', 'What are my reminders today?', 'When is my next reminder?']) {
    const r = await runs(text, [{ label: 'call Sam', seconds: 3600, left: 3000, at: true }]); assert.deepEqual([r.tool?.kind, r.tool?.do], ['timer', 'show'], text);
    assert.match((await runs(text, [])).reply, /no reminders?/i, text);
  }
  fs.writeFileSync(file, none);
  assert.match((await say('what do you hold?')).reply, /2 reminders for other days/);
  assert.match((await say('cancel the reminder to feed the cat')).reply, /no reminder like that/);
  const c = await say('Cancel the reminder to call Sam');
  assert.equal(items().length, 2, 'nothing before the tap');
  p.tools.take(c.tool); assert.match(p.screen, /Remove this reminder\?/); await p.tap();
  assert.deepEqual(items().map((i) => i.label), ['交房租']);
  await set(p, '取消交房租的提醒');
  assert.equal(items().length, 0);
});

test('it survives a restart, rings on time, and what was missed while closed is said to be', async () => {
  const p = page();
  await set(p, 'remind me tomorrow at 9 to water the plants');
  await set(p, 'remind me on Friday at nine to call Sam');
  await stopped(bridge); await start();
  const q = page();
  setClock(Date.parse('2026-12-23T08:59:30Z')); await q.tick(); assert.equal(q.screen, '', 'not yet');
  setClock(Date.parse('2026-12-23T09:00:05Z')); await q.tick();
  assert.match(q.screen, /^Reminder\n\ntoday .*\nWater the plants\n\nTap: OK$/); q.fits();
  await q.tap(); assert.equal(q.screen, ''); assert.deepEqual(items().map((i) => i.label), ['Call Sam']);
  // closed over Friday morning; opened on Saturday
  setClock(Date.parse('2026-12-26T12:00:00Z'));
  const later = page(); await later.tick();
  assert.match(later.screen, /^Missed reminder\n\nyesterday .*\nCall Sam/);
  assert.equal(items().length, 1, 'kept until it is seen');
  later.tools.away(); await later.tick(); assert.match(later.screen, /Call Sam/, 'a question in between: it comes again');
  await later.tap(); assert.equal(fs.existsSync(file), false);
  setClock(NOW);
});

test('a tap sent again after a restart is not said to have failed when it was done', async () => {
  const yes = async (id) => (await request('POST', 'do/reminders-yes', { id })).json;
  const done = await say('remind me on Friday at nine to call Sam'), not = await say('remind me on Friday at ten to pay rent');
  assert.deepEqual(await yes(done.tool.id), { ok: true });
  const c = await say('cancel the reminder to call Sam');
  await stopped(bridge); await start();
  assert.deepEqual(await yes(done.tool.id), { ok: true }, 'it is set');
  const lost = await yes(c.tool.id);
  assert.equal(lost.ok, false, 'never removed, and the question is forgotten');
  assert.equal(lost.en, 'Not done. Say it once more.');
  assert.equal((await yes(not.tool.id)).ok, false, 'never set');
  const again = await say('cancel the reminder to call Sam');
  assert.deepEqual(await yes(again.tool.id), { ok: true });
  await stopped(bridge); await start();
  assert.deepEqual(await yes(again.tool.id), { ok: true }, 'it is removed');
  assert.equal(items().length, 0);
});

test('"forget everything" removes them, and nothing of them is logged', async () => {
  const p = page();
  await set(p, 'remind me on Friday at nine to call Zebedee');
  const r = await say('Forget everything');
  assert.match(r.reply, /Your reminder for another day is gone\./); assert.equal(fs.existsSync(file), false);
  assert.doesNotMatch(log, /Zebedee|water the plants|交房租/);
});

test('times within today are still timers', async () => {
  const r = await say('remind me at 5 pm to call home');
  assert.equal(r.tool.kind, 'timer'); assert.equal(fs.existsSync(file), false);
});

test('two reminders for another day in one sentence: neither is set, and the second is named', async () => {
  for (const [said, part] of [['remind me on Friday at two to call Sam and on Monday at three to pay rent', 'on Monday at three to pay rent'],
    ['remind me tomorrow at two to call Sam and at four to lock up', 'at four to lock up'], ['remind me at two to call Sam and tomorrow at four to lock up', 'tomorrow at four to lock up'],
    ['周五两点提醒我给小王打电话，三点提醒我交房租', '三点提醒我交房租']]) {
    const r = await say(said);
    assert.equal(r.tool, undefined, said);
    assert.ok(r.reply.includes(part) && /^(?:Nothing set|一个也没设)/.test(r.reply), `${said}: ${r.reply}`);
  }
  for (const one of ['remind me on Friday to buy bread and milk', 'remind me on Friday, at two, to call Sam', 'remind me tomorrow, at two to call Sam']) assert.equal((await say(one)).tool?.kind, 'reminders', one);
});

test('"before three" in Chinese is no time: nothing is set and the time is asked for, also for another day', async () => {
  for (const said of ['提醒我下午四点前十分钟去开会', '提醒我三点前给客户回电话', '提醒我三点之前给客户回电话', '提醒我下午三点以前交报告', '提醒我3:30前交稿', '提醒我今晚八点前打电话给妈妈', '设个提醒，三点前回电话', '記得提醒我三點前吃藥', '提醒我下午三點之前回電話給客戶',
    '三点前提醒我给客户回电话', '三点前十分钟提醒我开会', '帮我设个三点前的提醒，要回电话', '周五三点前提醒我交稿', '提醒我三点开会，提前十分钟', '提醒我三点提前十分钟去开会', '提醒我三点回电话，四点前交报告',
    '提醒我明天三点前给客户回电话', '提醒我明天下午三點以前交報告', '提醒我周五下午三点前交稿', '提醒我周五前交报告', '提醒我明天之前交报告',
    '五点之前记得提醒我接孩子', '五點之前記得提醒我接孩子', '今晚十点前提醒我睡觉', '周五前提醒我交报告', '週五之前提醒我交報告', '提醒我两点的会提前五分钟', '提醒我三点开会提前十分钟', '提醒我明天三點開會提前十分鐘提醒我']) {
    const r = await say(said);
    assert.equal(r.tool, undefined, `${said}: ${r.reply}`); assert.match(r.reply, /^(?:没有设置|一个也没设)/u, said);
    // an example with a time of its own can be past by now, or of another day than was asked for
    assert.doesNotMatch(r.reply, /例如/u, said);
  }
  // the same character in what is to be done, or in "about three", is no "before"
  for (const [said, label] of [['提醒我三点前往机场', '前往机场'], ['提醒我下午三點前往機場', '前往機場'], ['提醒我三点半前往机场', '前往机场'], ['提醒我三点前台拿快递', '前台拿快递'], ['提醒我三点前面开会', '前面开会'], ['提醒我三点前后门都要锁', '前后门都要锁'],
    ['提醒我三点去前台拿包裹', '去前台拿包裹'], ['提醒我三点开会前打印资料', '开会前打印资料'], ['三点提醒我吃饭前吃药', '吃饭前吃药'], ['三点提醒我提前十分钟出门', '提前十分钟出门'], ['三点提醒我提前二十分钟出门接人', '提前二十分钟出门接人'], ['提醒我三点提前下班', '提前下班'], ['提醒我三点给前同事打电话', '给前同事打电话'], ['三点提醒我去前面买咖啡', '去前面买咖啡']]) {
    const { tool } = await say(said);
    assert.deepEqual([tool?.kind, tool?.label, tool?.clock], ['timer', label, /半/u.test(said) ? 930 : 900], said);
  }
  // told, asked or refused: no answer about a reminder nobody ordered
  for (const said of ['三点前提醒我了吗', '周五前提醒我交报告了吗', '他三点前提醒我交报告', '老板三点前提醒我交报告', '周五前叫我爸来吃饭', '不要三点前提醒我', '我昨天三点前就回家了']) assert.equal((await say(said)).reply, 'From the model.', said);
  for (const said of ['提醒我明天三点前往机场', '明天三点提醒我前往机场', '提醒我周五下午三点前台取件', '周五提醒我以前的同事生日']) assert.equal((await say(said)).tool?.kind, 'reminders', said);
});

test('a day or a time put right after the tap takes the place of the reminder just set, however shortly it is said', async () => {
  const kept = () => items().map((i) => `${new Date(i.at).toISOString().slice(5, 16)} ${i.label}`);
  for (const [first, said, want] of [
    ...['no friday', 'no, friday', 'actually friday', 'friday instead', 'make it friday', 'no, make it friday', 'no, not thursday, friday'].map((s) => ['remind me thursday at nine dentist', s, '12-25T09:00 Dentist']),
    ...['no at ten', 'no, at ten', 'make it ten'].map((s) => ['remind me thursday at nine dentist', s, '12-24T10:00 Dentist']),
    ['周四九点提醒我看牙医', '不对，改成星期五', '12-25T09:00 看牙医'], ['周四九点提醒我看牙医', '不是周四，是周五', '12-25T09:00 看牙医'], ['周四九点提醒我看牙医', '不对，十点', '12-24T10:00 看牙医'],
  ]) {
    fs.rmSync(file, { force: true });
    const p = page(); await set(p, first);
    const r = await say(said);
    assert.match(r.tool?.text ?? '', /\n(?:Instead of:|替换：) .*9:00$/, `${said}: ${r.reply}`);
    assert.equal(items().length, 1, 'nothing without a tap');
    p.tools.take(r.tool); await p.tap();
    assert.deepEqual(kept(), [want], said);
  }
  // of two, the one set last; one that was only offered is no longer there to be tapped; and long after, nothing is changed
  fs.rmSync(file, { force: true });
  const p = page(); await set(p, 'remind me thursday at nine dentist'); await set(p, 'remind me saturday at two to call mum');
  p.tools.take((await say('no friday')).tool); await p.tap();
  assert.deepEqual(kept(), ['12-24T09:00 Dentist', '12-25T14:00 Call mum']);
  const offered = await say('remind me monday at nine plumber'), right = await say('no tuesday');
  assert.doesNotMatch(right.tool.text, /Instead of/);
  assert.equal((await request('POST', 'do/reminders-yes', { id: offered.tool.id })).json.ok, false);
  assert.equal(items().length, 2);
  await set(p, 'remind me sunday at nine to run'); setClock(time + 11 * 60000);
  assert.equal((await say('no monday')).tool, undefined); assert.equal(items().length, 3);
  setClock(NOW); fs.rmSync(file, { force: true });
});

test('"undo" after "cancel all reminders" and its tap brings back every one of them, today\'s and the saved ones', async () => {
  const labels = () => items().map((i) => i.label).sort(), runs = (p) => p.tools.timers.map((t) => t.label || t.seconds).sort();
  /** A sentence with all that the page says of its tools, as app.html does it. */
  const on = async (p, text) => {
    setClock(time + 2000); p.tools.away();
    const { json } = await request('POST', 'ask-text?zone=UTC', { text }, true, { 'X-Tools': Buffer.from(JSON.stringify({ about: p.tools.about, has: p.tools.has, timers: p.tools.timers, hour12: false })).toString('base64') });
    if (json.tool) p.tools.take(json.tool);
    await p.wait(); return json;
  };
  const start = async (cancel = 'cancel all reminders', today = true) => {
    setClock(NOW); fs.rmSync(file, { force: true }); await request('POST', 'reset', {});
    const p = page(); await on(p, 'set a pasta timer for nine minutes');
    if (today) for (const s of ['remind me at 8 pm to eat', 'remind me at 9 pm to run']) await on(p, s);
    for (const s of ['remind me tomorrow at nine to call Zebedee', 'remind me on Friday at two to pay rent']) { await on(p, s); await p.tap(); }
    assert.deepEqual([runs(p), labels()], [today ? ['eat', 'pasta', 'run'] : ['pasta'], ['Call Zebedee', 'Pay rent']]);
    if (cancel) { await on(p, cancel); await p.tap(); }
    return p;
  };
  for (const [cancel, back, today] of [['cancel all reminders', 'undo'], ['cancel all reminders', 'put it back'], ['cancel all reminders', 'undo that'], ['取消所有提醒', '撤销'], ['取消所有提醒', '撤銷'], ['cancel all reminders', 'undo', false]]) {
    const p = await start(cancel, today); assert.deepEqual([runs(p), labels()], [['pasta'], []], cancel);
    const r = await on(p, back);
    assert.match(r.reply, /^(?:Back as it was\.|已恢复。)$/, `${back}: ${r.reply}`);
    assert.deepEqual([runs(p), labels()], [today === false ? ['pasta'] : ['eat', 'pasta', 'run'], ['Call Zebedee', 'Pay rent']], back);
  }
  // one of them
  let p = await start('cancel the rent reminder'); assert.deepEqual(labels(), ['Call Zebedee']);
  await on(p, 'undo'); assert.deepEqual([runs(p), labels()], [['eat', 'pasta', 'run'], ['Call Zebedee', 'Pay rent']]);
  // before the tap nothing went; "never mind" takes nothing back; and an order since is what "undo" is about
  p = await start(''); await on(p, 'cancel all reminders'); await on(p, 'undo'); assert.deepEqual([runs(p), labels()], [['eat', 'pasta', 'run'], ['Call Zebedee', 'Pay rent']]);
  for (const said of [['never mind'], ['set a tea timer for five minutes', 'undo'], ['forget everything', 'undo']]) { p = await start(); for (const s of said) await on(p, s); assert.deepEqual(labels(), [], said.join()); }
  // only asked something since, or opened something: they all come back, and it is said how many, not only the one that ran on the glasses
  for (const [cancel, between, back, said] of [['cancel all reminders', ['what are my reminders'], 'undo', 'Back: 4 reminders'], ['cancel all reminders', ['what time is it', 'what are my reminders'], 'put it back', 'Back: 4 reminders'], ['取消所有提醒', ['我有什么提醒'], '撤销', '已恢复 4 个提醒'],
    ['cancel all reminders', ['what can I say', 'what time is it'], 'undo', 'Back: 4 reminders'], ['cancel all reminders', [], 'undo', 'Back: 4 reminders'], ['cancel all reminders', [], 'can you put them back please', 'Back: 4 reminders'], ['cancel all reminders', ['what time is it'], 'could you undo that', 'Back: 4 reminders'], ['cancel the rent reminder', ['what time is it'], 'undo', '']]) {
    p = await start(cancel); for (const s of between) { await on(p, s); p.tools.close(); }
    const got = await on(p, back); assert.match(got.reply, /^(?:Back as it was\.|已恢复。)$/, `${between}: ${got.reply}`);
    assert.deepEqual([runs(p), labels()], [['eat', 'pasta', 'run'], ['Call Zebedee', 'Pay rent']], between.join()); assert.ok(p.screen.includes(said), p.screen);
    await on(p, back); assert.deepEqual(labels(), ['Call Zebedee', 'Pay rent'], 'said twice');
  }
  // but an order, a touch, or "forget everything" between them is the end of it
  p = await start(); await on(p, 'what time is it'); await on(p, 'set a tea timer for five minutes'); await on(p, 'what time is it'); await on(p, 'undo'); assert.deepEqual(labels(), []);
  p = await start(); await on(p, 'what time is it'); await on(p, 'show my timers'); await p.tap(); await on(p, 'undo'); assert.deepEqual(labels(), []);
  p = await start(); await on(p, 'what time is it'); await on(p, 'forget everything'); await on(p, 'undo'); assert.deepEqual(labels(), []);
  p = await start(); await on(p, 'what time is it'); setClock(time + 4 * 60000); await on(p, 'undo'); assert.deepEqual(labels(), []);
  p = await start(); await on(p, 'what time is it'); await request('POST', 'pc/kept-switch', { on: false }, false); assert.match((await on(p, 'undo')).reply, /notes are switched off/); assert.deepEqual([runs(p), labels()], [['pasta'], []]); await request('POST', 'pc/kept-switch', { on: true }, false);
  // "delete it" after a question is about what that showed: what was removed stays away, today's too
  for (const [between, away] of [['what are my reminders', 'delete it'], ['what time is it', 'please remove that'], ['show my notes', 'delete that'], ['what time is it', 'scrap that']]) {
    p = await start(); await on(p, between); p.tools.close(); const got = await on(p, away); assert.doesNotMatch(got.reply, /Back/, away); assert.deepEqual([runs(p), labels()], [['pasta'], []], `${between}: ${away}`);
  }
  // four minutes later they are gone for good, and with notes switched off since it is said that none came back
  p = await start(); setClock(time + 4 * 60000); await on(p, 'undo'); assert.deepEqual(labels(), []);
  p = await start(); await request('POST', 'pc/kept-switch', { on: false }, false);
  const r = await on(p, 'undo'); assert.match(r.reply, /notes are switched off/); assert.deepEqual([runs(p), labels()], [['pasta'], []]);
  await request('POST', 'pc/kept-switch', { on: true }, false);
  assert.doesNotMatch(log, /Zebedee/);
  setClock(NOW); fs.rmSync(file, { force: true });
});

test('the card says before the tap which reminder goes: its words when they are other ones, and that one goes also where none may be shown', async () => {
  for (const [first, said, line] of [
    ['remind me friday at nine to call Sam', 'no, call Tom', 'Instead of: Friday 25 December, 9:00 Call Sam'], ['remind me friday at nine to call Sam', 'no monday', 'Instead of: Friday 25 December, 9:00'],
    ['remind me friday at nine to call Sam', 'no, I said set a reminder for monday to water the plants', 'Instead of: Friday 25 December, 9:00 Call Sam'],
    ['周五九点提醒我给小李打电话', '不是小李，是小王', '替换： 12月25日星期五 9:00 给小李打电话'], ['週五九點提醒我給小李打電話', '不是週五，是週六', '替换： 12月25日星期五 9:00'],
  ]) {
    fs.rmSync(file, { force: true });
    const p = page(); await set(p, first);
    const { tool } = await say(said);
    assert.equal(tool.text.split('\n').at(-1), line, said);
    p.tools.take(tool); p.fits(); assert.ok(p.screen.replace(/\s+/g, ' ').includes(line), p.screen);
  }
  for (const [first, said, line] of [['remind me friday at nine to call Sam', 'no monday', 'Instead of the one before.'], ['remind me friday at nine to call Sam', 'make it monday', 'Instead of the one before.'], ['周五九点提醒我看牙医', '不是周五，是周六', '替换前一个提醒。']]) {
    fs.rmSync(file, { force: true });
    const p = page(); await set(p, first);
    await request('POST', 'pc/kept-switch', { encryptedOnly: true }, false);
    const { tool } = await say(said);
    await request('POST', 'pc/kept-switch', { encryptedOnly: false }, false);
    assert.equal(tool.text.split('\n').at(-1), line, said);
    p.tools.take(tool); await p.tap(); assert.equal(items().length, 1, said);
  }
  // nothing was set before: nothing goes
  fs.rmSync(file, { force: true });
  await say('remind me friday at nine to call Sam'); assert.equal((await say('no monday')).tool.text, 'Monday 28 December, 9:00\nCall Sam');
});

test('a saved reminder that is to be moved: its words are not shown where none may be, and it stays', async () => {
  fs.rmSync(file, { force: true });
  const p = page(); await set(p, 'remind me friday at nine to call Sam');
  assert.match((await say("move my nine o'clock reminder to ten")).tool?.text ?? '', /10:00\nCall Sam/);
  await request('POST', 'pc/kept-switch', { encryptedOnly: true }, false);
  const got = []; for (const said of ["move my nine o'clock reminder to ten", 'move my reminder to ten', 'move the Sam reminder to ten']) got.push(await say(said));
  await request('POST', 'pc/kept-switch', { encryptedOnly: false }, false);
  for (const r of got) { assert.equal(r.tool, undefined); assert.match(r.reply, /only over an encrypted connection/); assert.doesNotMatch(r.reply, /Sam/); }
  assert.equal(items().length, 1);
  fs.rmSync(file, { force: true });
});

test('"cancel that" said on another phone takes nothing from the one that removed the reminder', async () => {
  fs.rmSync(file, { force: true }); await request('POST', 'reset', {});
  const on = async (who, text, about) => (await request('POST', 'ask-text?zone=UTC', { text }, true, { 'X-Page': who, 'X-Tools': Buffer.from(JSON.stringify({ hour12: false, ...about })).toString('base64') })).json;
  const yes = (who, r) => request('POST', 'do/reminders-yes', { id: r.tool.id }, true, { 'X-Page': who });
  await yes('phoneone', await on('phoneone', 'remind me tomorrow at nine to call Sam')); await yes('phoneone', await on('phoneone', 'cancel all reminders'));
  assert.equal(items().length, 0);
  await on('phonetwo', 'cancel that'); assert.equal(items().length, 0);
  await on('phonetwo', 'what time is it'); await on('phonetwo', 'undo'); assert.equal(items().length, 0, 'nor does "undo" on another phone bring it back');
  await on('phoneone', 'what time is it');
  const r = await on('phoneone', 'undo'); assert.equal(r.reply, 'Back as it was.'); assert.equal(items().length, 1);
  // set again meanwhile on the other phone: it is there once, not twice
  await yes('phoneone', await on('phoneone', 'cancel all reminders')); await yes('phonetwo', await on('phonetwo', 'remind me tomorrow at nine to call Sam'));
  await on('phoneone', 'undo'); assert.equal(items().length, 1, 'not twice');
  fs.rmSync(file, { force: true });
});

test('with notes switched off, only the reminders kept on the computer are said not to ring', async () => {
  fs.rmSync(file, { force: true });
  await set(page(), 'remind me tomorrow at nine to call Sam');
  await request('POST', 'pc/kept-switch', { on: false }, false);
  const today = { hour12: false, has: ['timer'], timers: [{ seconds: 21600, label: 'eat', left: 21000, at: true, clock: 1200 }] };
  const ask = async (text, tools) => (await request('POST', 'ask-text?zone=UTC', { text }, true, { 'X-Tools': Buffer.from(JSON.stringify(tools)).toString('base64') })).json.reply;
  const kept = /^The reminders kept on your computer are not shown, and do not ring, while notes are switched off\. On the computer, open My things, then Notes, and switch them on\./;
  for (const text of ['what are my reminders', 'cancel all reminders']) { const said = await ask(text, today); assert.match(said, kept, text); assert.match(said, /\nFor what runs today, say: show my timers\.$/, text); }
  assert.doesNotMatch(await ask('what are my reminders', { hour12: false }), /today/);
  assert.match(await ask('我有什么提醒', today), /^记事功能关闭时，保存在电脑上的提醒不会显示，也不会响起。.*“我的内容”里的“记事”并开启。\n今天正在计时的，可以说“显示计时器”。$/u);
  await request('POST', 'settings', { chinese: 'traditional' }, false);
  assert.match((await say('下週五九點提醒我給Sam打電話')).reply, /請在電腦上打開「我的內容」裡的「記事」並開啟，然後再說一遍。$/);
  assert.match(await ask('我有什麼提醒', today), /^記事功能關閉時，保存在電腦上的提醒不會顯示，也不會響起。/u);
  await request('POST', 'settings', { chinese: 'simplified' }, false); await request('POST', 'pc/kept-switch', { on: true }, false);
  fs.rmSync(file, { force: true });
});

test('"no, make that ten" after a reminder for another day is about that reminder, and no timer is touched', async () => {
  fs.rmSync(file, { force: true });
  const p = page();
  const reminder = async (said) => { const r = await say(said); assert.equal(r.tool?.kind, 'reminders', `${said}: ${r.reply}`); return r; };
  const only = async (said, pattern) => { const r = await say(said); assert.equal(r.tool, undefined, `${said}: ${r.reply}`); assert.match(r.reply, pattern, said); };
  await say('set a pasta timer for nine minutes');
  await reminder('remind me on Friday at nine to call Sam');
  assert.match((await reminder('no wait, make that ten')).tool.text, /10:00\nCall Sam$/);
  await only('cancel that', /^Not set\./);
  await set(p, 'remind me on Friday at nine to call Sam');
  const moved = await reminder('move it to four');
  assert.match(moved.tool.text, /16:00\nCall Sam\nInstead of: .*9:00$/);
  p.tools.take(moved.tool); await p.tap();
  assert.deepEqual(items().map((i) => new Date(i.at).getUTCHours()), [16], 'the one before is gone');
  await reminder('make that twelve');
  await only('actually half past', /^Nothing was changed\./);
  await only('cancel that', /reminder from before stays/);
  assert.equal(items().length, 1);
  await set(p, 'remind me on Friday at nine to water the plants');
  const gone = await reminder('cancel that');
  assert.equal(gone.tool.do, 'cancel'); assert.match(gone.tool.text, /Water the plants/);
  await only('cancel that', /./);
  assert.equal(items().length, 2, 'nothing without a tap');
  fs.rmSync(file, { force: true });
});

test('a time that is called off sets nothing of its own', async () => {
  for (const said of ["remind me at half three... no that's gone, at half four to ring Sam", "remind me at half three no that's gone at half four to ring Sam", 'remind me at half three, scrap that, at half four to ring Sam']) {
    const r = await say(said);
    assert.deepEqual([r.tool?.label, r.tool?.clock, r.tool?.timers], ['ring Sam', 16 * 60 + 30, undefined], `${said}: ${r.reply}`);
  }
  for (const said of ["remind me at half three... no that's gone", "remind me at half three to ring Sam, no that's gone, remind me at half four to lock up", "set a reminder for half three... no that's gone, half four to ring Sam"]) {
    const r = await say(said);
    assert.equal(r.tool, undefined, `${said}: ${r.reply}`); assert.match(r.reply, /^Nothing set\./, said);
  }
});

test('a day after "about" is part of the words', async () => {
  assert.equal((await request('POST', 'pc/kept-switch', { on: true }, false)).status, 200);
  for (const said of ['Tomorrow remind me at eight to ring Devlin about Monday', 'remind me at eight tomorrow to ring Devlin about Monday']) {
    const r = await say(said);
    assert.match(r.tool?.text ?? r.reply, /23 December, 8:00\nRing Devlin about Monday$/, said);
  }
  const today = await say('remind me at eight to ring Devlin about Monday');
  assert.deepEqual([today.tool?.label, today.tool?.clock], ['ring Devlin about Monday', 20 * 60], today.reply);
  assert.deepEqual(when('remind me about Monday at nine'), ['2026-12-28T09:00', '']);
});

test('a time of day typed on this computer is kept: it outlives the page, and rings once', async () => {
  assert.equal((await request('POST', 'pc/kept-switch', { on: true }, false)).status, 200);
  const typed = async (text) => (await request('POST', 'ask-text?zone=UTC', { text }, false)).json;
  const chat = async (text, language = 'en') => { const r = await request('POST', 'chat/say', { text, language, zone: 'UTC', at: { screen: 'home' } }, false, { Origin: `http://localhost:${port}` }); assert.equal(r.status, 200, JSON.stringify(r.json)); return r.json.line; };
  for (const [ask, text, stamp, at] of [
    [chat, 'remind me at five to call Sam', /22 December, 17:00\nCall Sam$/, '2026-12-22T17:00'],
    [(t) => chat(t, 'zh'), '下午五点提醒我给小李打电话', /12月22日星期二 17:00\n给小李打电话$/, '2026-12-22T17:00'],
    [typed, 'remind me at 11 pm to lock up', /22 December, 23:00\nLock up$/, '2026-12-22T23:00'],            // too far for a page's timer
  ]) {
    fs.rmSync(file, { force: true }); setClock(Date.parse('2026-12-22T09:00:00Z') + (at.includes('17') ? 5 * 3600000 : 0));
    const got = await ask(text);
    assert.equal(got.tool?.kind, 'reminders', JSON.stringify(got));
    assert.match(got.tool.text, stamp);
    assert.equal(fs.existsSync(file), false, 'nothing is kept before the press');
    await request('POST', 'do/reminders-yes', { id: got.tool.id }, false);
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')).items.map((i) => new Date(i.at).toISOString().slice(0, 16)), [at]);
    setClock(Date.parse(`${at}:05Z`));
    const one = page(); await one.tick();                                     // a page opened anew: reloaded, or a new tab
    assert.match(one.screen, /^Reminder\n|^提醒\n/);
    await one.tap(); assert.equal(fs.existsSync(file), false);
    const two = page(); await two.tick(); assert.doesNotMatch(two.screen, /Reminder|提醒/, 'once');
  }
  setClock(NOW);
  assert.equal((await say('remind me at five to call Sam')).tool.kind, 'timer', 'typed on the phone: as before');
  setClock(NOW);
  const line = await chat('remind me at five to call Sam');
  assert.equal(line.next[0].kind, 'reminders', 'its button stands under the line');
  assert.doesNotMatch(line.text, /tap on the glasses|17:00/);
});

test('a timer of the computer\'s page says that it stops with the page', async () => {
  const typed = async (text) => (await request('POST', 'ask-text?zone=UTC', { text }, false)).json;
  const ten = await typed('set a timer for ten minutes');
  assert.match(ten.reply, /Runs while this page is open\./);
  assert.doesNotMatch(ten.reply, /My things/);
  const card = (await request('POST', 'chat/say', { text: 'set a timer for five minutes', language: 'en', zone: 'UTC' }, false, { Origin: `http://localhost:${port}` })).json.line;
  assert.equal(card.text, 'Timer 5:00\nRuns while this page is open.');
  assert.ok(Math.abs(ten.tool.until - NOW - 600000) < 5000);
  assert.match((await typed('十分钟计时')).reply, /页面打开时才会计时/);
  assert.doesNotMatch((await say('set a timer for ten minutes')).reply, /this page/, 'the phone keeps its own');
  assert.equal((await request('POST', 'pc/kept-switch', { on: false }, false)).status, 200);
  const five = await typed('remind me at five to call Sam');
  assert.equal(five.tool.kind, 'timer');
  assert.match(five.reply, /Runs while this page is open\.\nIt is gone when the page closes\. To keep it, open My things.*and set it again/);
  // in the chat it stands on one line: whole sentences, and the names that My things has
  for (const [language, text, is] of [['en', 'remind me at five to call Sam', /open\. It is gone when the page closes\. To keep it, open My things, then Notes, switch notes on, and set it again\.$/], ['zh', '五点提醒我买花', /才会计时。页面关闭后就没有了。想保留，请打开“我的内容”里的“记事”，开启记事，然后再设一次。$/]]) {
    const { line } = (await request('POST', 'chat/say', { text, language, zone: 'UTC' }, false, { Origin: `http://localhost:${port}` })).json;
    assert.match(line.text, is); assert.doesNotMatch(line.text, /[.。][,，]/);
  }
  assert.equal((await request('POST', 'pc/kept-switch', { on: true }, false)).status, 200);
});

test('the computer\'s chat speaks only of what it knows: a sentence for the glasses is not done here', async () => {
  const chat = async (text) => (await request('POST', 'chat/say', { text, language: 'en', zone: 'UTC', at: { screen: 'home' } }, false, { Origin: `http://localhost:${port}` })).json.line;
  const not = await chat('set a 30 minute timer on my glasses to drink water');
  assert.equal(not.text, 'I cannot reach your glasses from here. Say it there: “set a 30 minute timer to drink water”.');
  assert.equal(not.tool, undefined);
  assert.equal((await chat('cancel the rice timer')).text, 'It is on the drawn glasses on this page.', 'never "(Opens on the glasses.)": the page says when it has none');
});

test('typed on the computer, a reminder the page holds is stopped by its time', async () => {
  setClock(NOW);
  const alarms = [{ label: '', clock: 17 * 60 }], origin = { Origin: `http://localhost:${port}` };
  const chat = async (at) => (await request('POST', 'chat/say', { text: 'cancel my 5 pm alarm', language: 'en', zone: 'UTC', at: { screen: 'home', ...at } }, false, origin)).json.line;
  const typed = async (tools) => (await request('POST', 'ask-text?zone=UTC', { text: 'cancel my 5 pm alarm' }, false, { 'X-Tools': Buffer.from(JSON.stringify(tools)).toString('base64') })).json;
  assert.equal((await chat({})).text, 'Nothing is set for 5:00 PM.');
  const line = await chat({ around: { alarms } });
  assert.deepEqual([line.tool?.do, line.tool?.clock], ['stop', [17 * 60]], JSON.stringify(line));
  assert.deepEqual((await typed({ about: null, alarms })).tool?.clock, [17 * 60]);
});

// Last: it spoils the file of what is kept and puts it back.
test('a damaged file of what is kept does not switch reminders off', async () => {
  const notes = path.join(dataDir, 'kept', 'remembered.json'), good = fs.readFileSync(notes, 'utf8'), bad = good.slice(0, good.lastIndexOf('}'));
  const p = page();
  await set(p, 'remind me on Friday at nine to call Zebedee');
  fs.writeFileSync(notes, bad);
  const ask = async (text, phone) => (await request('POST', 'ask-text?zone=UTC', { text }, phone)).json;
  try {
    const list = (await ask('show my reminders', false)).reply;
    assert.match(list, /is damaged: .*remembered\.json.*still ring.*move that file.*switch notes on again/s);
    assert.match(list, /Your reminders:\nFriday 25 December, 9:00\nCall Zebedee/);
    const plainWifi = (await ask('show my reminders', true)).reply;
    assert.match(plainWifi, /is damaged[\s\S]*only over an encrypted connection/);
    assert.doesNotMatch(plainWifi, /Zebedee/);
    assert.match((await ask('我有什么提醒', false)).reply, /损坏.*remembered\.json[\s\S]*移到别处[\s\S]*Zebedee/);
    const not = await ask('remind me on Friday at ten to call Sam', false);
    assert.equal(not.tool, undefined); assert.match(not.reply, /is damaged/); assert.doesNotMatch(not.reply, /switched off/);

    setClock(Date.parse('2026-12-25T09:00:05Z'));
    const due = async (phone) => (await request('GET', 'do/reminders-due?zone=UTC', undefined, phone)).json.due;
    assert.deepEqual((await due(true)).map((d) => [d.label, d.hidden]), [['', true]], 'it rings, without its words over plain Wi-Fi');
    assert.deepEqual((await due(false)).map((d) => [d.label, d.hidden]), [['Call Zebedee', false]]);
    const q = page(); await q.tick(); assert.match(q.screen, /^Reminder\n[\s\S]*From anywhere/);
    assert.equal(fs.readFileSync(notes, 'utf8'), bad, 'neither written over nor removed');
    await q.tap(); assert.equal(fs.existsSync(file), true, 'shown without its words, so it waits to be read');
    assert.match((await ask('show my reminders', false)).reply, /is damaged/, 'also with no reminder left');
    assert.equal(fs.readFileSync(notes, 'utf8'), bad);
  } finally { fs.writeFileSync(notes, good); setClock(NOW); fs.rmSync(file, { force: true }); }     // it was never read: not left for the checks after
});

test('"cancel my last reminder" offers a reminder to remove, and leaves a running timer alone', async () => {
  assert.equal((await request('POST', 'pc/kept-switch', { on: true }, false)).status, 200);
  const p = page(); await set(p, 'Remind me tomorrow at 9 to call the dentist');
  const r = await say('Cancel my last reminder.');
  assert.equal(r.tool?.kind, "reminders", JSON.stringify([r.reply, r.tool])); assert.match(r.reply, /dentist/);
});

test('"刚才那个不要了" takes back the reminder just set, and with nothing set it changes nothing', async () => {
  for (const [on, no] of [['周五九点提醒我给小王打电话', '刚才那个不要了'], ['周五九點提醒我給小王打電話', '剛才那個不要了']]) {
    fs.rmSync(file, { force: true });
    const p = page();
    await set(p, on);
    const r = await say(no);
    assert.equal(r.tool?.do, 'cancel', `${no}: ${r.reply}`);
    p.tools.take(r.tool); await p.tap();
    assert.equal(items().length, 0, no);
  }
  await say('what time is it');
  assert.equal((await say('刚才那个不要了')).tool, undefined);
});

test('a reminder or timer called off in Chinese by its words or length, and none is said plainly', async () => {
  fs.rmSync(file, { force: true });
  const p = page();
  await set(p, '明天九点提醒我开会');
  assert.match((await say('我明天有什么提醒')).reply, /开会/);
  for (const words of ['把明天开会的提醒取消掉', '把明天開會的提醒取消掉']) assert.equal((await say(words)).tool?.do, 'cancel', words);
  for (const words of ['把洗衣服的取消掉', '不用提醒我喂猫了']) { const r = await say(words); assert.equal(r.tool, undefined, words); assert.match(r.reply, /没有这样|沒有這樣/, words); }
  assert.equal(items().length, 1, 'nothing before a tap');
});

/** The page alone, with a computer that answers what the check says. */
function alone(answers) {
  const got = { screen: '', sent: [] }; let at = 1e12;
  got.tools = makeTools({
    draw: (s) => { got.screen = s; }, home: () => { got.screen = ''; }, now: () => at,
    get: (name, ms) => (name === 'reminders-due' ? answers.due(ms) : name === 'app-reminders' && answers.apps ? answers.apps() : new Promise(() => {})),
    post: async (name, body) => { got.sent.push([name, body]); return answers[name] ? answers[name](body) : { ok: true }; },
  });
  got.pass = async (seconds) => { for (let i = 0; i < seconds; i++) { at += 1000; got.tools.tick(); await new Promise((r) => setImmediate(r)); } };
  got.tap = async () => { at += 1000; got.tools.tap(); await new Promise((r) => setImmediate(r)); };
  return got;
}
const DUE = { id: 'due', at: 1e12, label: 'Call Sam', lang: 'en', hidden: false, missed: false };
const OFFER = { kind: 'reminders', do: 'set', id: 'new', text: 'Monday, 9:00\nCall the bank', lang: 'en' };

test('a reminder that is due comes also while "Reminder set." is still on the display', async () => {
  let due = []; const p = alone({ due: async () => ({ due }) });
  p.tools.take(OFFER); await p.tap(); assert.match(p.screen, /^Reminder set\./);
  due = [DUE]; await p.pass(5); assert.match(p.screen, /^Reminder set\./, 'it can be read first');
  await p.pass(30); assert.match(p.screen, /^Reminder\n[\s\S]*Call Sam/);
  await p.tap(); assert.equal(p.screen, ''); assert.deepEqual(p.sent.at(-1), ['reminders-seen', { ids: ['due'], hidden: [] }]);
});
// one of an app and a saved one, due in the same minute (an app's reminder is asked for by its number, "app-due")
const bothDue = () => { let told = false; const p = alone({ due: async () => ({ due: [DUE] }), apps: async () => ({ reminders: told ? [] : [{ id: 7, at: 1e12 + 5000 }] }), 'app-due': () => { told = true; return ({ text: 'Drink water', name: 'Water', lang: 'en' }); } }); p.which = () => (/Call Sam/.test(p.screen) ? 'saved' : /Drink water/.test(p.screen) ? 'app' : p.screen); return p; };
test('two reminders at once, one of an app and a saved one: they do not take the display from each other every few seconds', async () => {
  const p = bothDue(), seen = []; let most = 0;
  for (let i = 0; i < 600; i++) { await p.pass(1); const is = p.which(); if (is && is !== seen.at(-1)?.[0]) seen.push([is, 0]); if (is) most = Math.max(most, ++seen.at(-1)[1]); }
  assert.ok(seen.length >= 9 && seen.length <= 11, `each has its minute, and neither waits for ever: ${JSON.stringify(seen)}`); assert.ok(most <= 66, String(most));
  assert.ok(seen.slice(0, -1).every(([, s]) => s >= 58), JSON.stringify(seen));
  const first = p.which(); await p.tap(); await p.pass(8); const second = p.which(); assert.deepEqual([first, second].sort(), ['app', 'saved'], 'a tap on the one, and the other is there');
  await p.tap(); assert.equal(p.screen, '', 'and after that nothing of either is left behind'); await p.pass(130); assert.equal(p.screen, '');
  assert.deepEqual(p.sent.filter(([n]) => n === 'reminders-seen').length, 1);
});
test('a tap in the first minute: the reminder that waited comes at once', async () => {
  const p = bothDue(); await p.pass(20); const first = p.which(); assert.ok(first); await p.tap(); await p.pass(3); assert.deepEqual([first, p.which()].sort(), ['app', 'saved']);
});
test('a reminder of an app that was covered still has its time where it is said in one line', async () => {
  let at = 1e12, screen = '', dues, told = false; const line = { kind: 'line', create: (page) => { dues = page.dues; return {}; } };
  const tools = makeTools({ kinds: [app, line], draw: (s) => { screen = s; }, now: () => at, get: async () => ({ reminders: told ? [] : [{ id: 7, at: 1e12 + 5000 }] }), post: async () => { told = true; return { text: 'Drink water', name: 'Water', lang: 'en' }; } });
  for (let i = 0; i < 10; i++) { at += 1000; tools.tick(); await new Promise((r) => setImmediate(r)); }
  assert.match(screen, /Drink water/); tools.away(); assert.match(dues()[0].text, /^\d\d?:\d\d(?: [AP]M)? Drink water$/);
});
test('a question about a new reminder that an app\'s reminder covers is still there after both reminders', async () => {
  const p = bothDue(); p.tools.take(OFFER); await p.pass(100);
  for (let i = 0; i < 2; i++) { assert.match(p.which(), /^(?:app|saved)$/); await p.tap(); await p.pass(8); }
  assert.match(p.screen, /^Set this reminder\?[\s\S]*Call the bank/);
});
test('an unanswered "Set this reminder?" gives way to a reminder that is due, and comes back after it', async () => {
  let due = []; const p = alone({ due: async () => ({ due }) });
  p.tools.take(OFFER); due = [DUE]; await p.pass(40); assert.match(p.screen, /^Reminder\n[\s\S]*Call Sam/);
  await p.tap(); assert.match(p.screen, /^Set this reminder\?[\s\S]*Call the bank/);
  await p.tap(); assert.match(p.screen, /^Reminder set\.[\s\S]*Call the bank/); assert.deepEqual(p.sent.map(([n]) => n), ['reminders-seen', 'reminders-yes']);
});
test('while a reminder is being set, nothing takes its place', async () => {
  let done; const p = alone({ due: async () => ({ due: [DUE] }), 'reminders-yes': () => new Promise((r) => { done = r; }) });
  p.tools.take(OFFER); await p.tap(); await p.pass(60); assert.match(p.screen, /Call the bank[\s\S]*One moment/);
  done({ ok: true }); await p.pass(1); assert.match(p.screen, /^Reminder set\./);
});
test('one question about what is due that is never answered does not keep the next ones back', async () => {
  const waits = []; const p = alone({ due: (ms) => { waits.push(ms); return new Promise(() => {}); } });
  await p.pass(2); assert.ok(waits[0] <= 30000, `it waits ${waits[0]} ms`);
});
/** The next look at what is due, on each of these pages. */
const looks = async (...pages) => { setClock(time + 11000); for (const p of pages) await p.tick(); };
test('a saved reminder on two phones and the computer: one OK clears it everywhere, and nobody reports it a second time', async () => {
  assert.equal((await request('POST', 'pc/kept-switch', { on: true, encryptedOnly: false }, false)).status, 200);
  fs.rmSync(file, { force: true }); setClock(NOW); const a = page(), b = page(), home = page(false), all = [a, b, home];
  for (const said of ['Remind me on Friday at nine to call Sam', 'Remind me on Friday at nine to water the plants', 'Remind me on Friday at nine to post the letter']) await set(a, said);
  setClock(Date.parse('2026-12-25T09:00:05Z')); a.tools.forgetAll(); for (const p of all) await looks(p);
  for (const p of all) { assert.match(p.screen, /^Reminder\n[\s\S]*1 more after this[\s\S]*Tap: OK$/); p.posts.length = 0; }
  // a look that fails clears nothing
  b.lost = true; await a.tap(); await a.tick(); assert.match(a.screen, /^Reminder\n[\s\S]*letter/i, 'the third one'); await looks(b, home);
  assert.match(b.screen, /^Reminder\n[\s\S]*1 more after this/, 'no answer: it stays'); assert.match(home.screen, /^Reminder\n[\s\S]*letter/i); assert.doesNotMatch(home.screen, /Sam|plants|more after/);
  b.lost = false; await looks(b); assert.match(b.screen, /letter/i); assert.doesNotMatch(b.screen, /Sam|plants/);
  // and the other way round: the OK on the computer
  await home.tap(); await home.tick(); assert.equal(items().length, 0); await looks(a, b); assert.deepEqual([a.screen, b.screen], ['', '']);
  assert.deepEqual([a, b, home].map((p) => p.posts.filter((n) => n === 'reminders-seen').length), [1, 0, 1]);
});
test('a phone whose connection is not encrypted, with "only encrypted": its OK leaves the reminder on the computer, and the one that read it clears the phone', async () => {
  fs.rmSync(file, { force: true }); setClock(NOW); await set(page(false), 'Remind me on Friday at nine to call Sam');
  assert.equal((await request('POST', 'pc/kept-switch', { on: true, encryptedOnly: true }, false)).status, 200);
  try {
    setClock(Date.parse('2026-12-25T09:00:05Z')); const a = page(), b = page(), home = page(false); await looks(a, b, home);
    assert.match(a.screen, /From anywhere/); assert.match(home.screen, /Call Sam/);
    await a.tap(); await looks(a, b, home); assert.equal(a.screen, ''); assert.match(home.screen, /Call Sam/, 'nobody has read it yet'); assert.match(b.screen, /From anywhere/);
    await home.tap(); await looks(b); assert.equal(b.screen, ''); assert.equal(items().length, 0);
  } finally { await request('POST', 'pc/kept-switch', { on: true, encryptedOnly: false }, false); setClock(NOW); fs.rmSync(file, { force: true }); }
});
test('an OK given elsewhere brings back what the reminder had covered, and leaves one that may only be held back for a moment', async () => {
  let r = { due: [DUE] }; const p = alone({ due: async () => r }); p.tools.take(OFFER); await p.pass(40); assert.match(p.screen, /^Reminder\n[\s\S]*Call Sam/);
  r = { due: [], waits: true }; await p.pass(12); assert.match(p.screen, /Call Sam/); r = {}; await p.pass(12); assert.match(p.screen, /Call Sam/, 'an answer that says nothing of it');
  r = { due: [] }; await p.pass(12); assert.match(p.screen, /^Set this reminder\?[\s\S]*Call the bank/); assert.deepEqual(p.sent, []);
  await p.tap(); r = { due: [DUE] }; await p.pass(40); assert.match(p.screen, /Call Sam/, 'due again: it rings again');
});
test('the notes file held for a moment: the reminder waits for its words, and is never deleted unread', async () => {
  assert.equal((await request('POST', 'pc/kept-switch', { on: true }, false)).status, 200);
  const notes = path.join(dataDir, 'kept', 'remembered.json'), aside = `${notes}.aside`;
  fs.rmSync(file, { force: true }); setClock(NOW); const p = page(); await set(p, 'Remind me on Friday at nine to call Zebedee'); p.tools.forgetAll();
  const due = async () => (await request('GET', 'do/reminders-due?zone=UTC')).json.due;
  fs.renameSync(notes, aside); fs.mkdirSync(notes);                        // there, and cannot be read
  try {
    setClock(Date.parse('2026-12-25T09:00:05Z')); assert.deepEqual(await due(), [], 'not without its words at once');
    setClock(Date.parse('2026-12-25T09:02:00Z')); const [d] = await due(); assert.deepEqual([d.label, d.hidden], ['', true], 'it does ring when the file stays shut');
    fs.rmdirSync(notes); fs.renameSync(aside, notes);
    await request('POST', 'do/reminders-seen', { ids: [d.id], hidden: [d.id] });
    assert.deepEqual((await due()).map((i) => i.label), ['Call Zebedee'], 'shown without its words: it was not read');
    await request('POST', 'do/reminders-seen', { ids: [d.id], hidden: [] }); assert.deepEqual(await due(), []);
  } finally { if (fs.existsSync(aside)) { fs.rmSync(notes, { recursive: true, force: true }); fs.renameSync(aside, notes); } setClock(NOW); fs.rmSync(file, { force: true }); }
});
