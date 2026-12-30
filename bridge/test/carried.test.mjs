// What outlasts the page on the phone: timers, today's reminders and lists come back after a reload or a new scan
// (glasses/carried.js, features/carried.mjs). The real tools and the real feature, with a clock that is moved by hand,
// then the real server over the network address, as a phone comes. Made-up words only.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import carried, { carriedHeld, dropCarried } from '../features/carried.mjs';
import { makeTools } from '../glasses/index.js';
import timer from '../glasses/timer.js';
import list from '../glasses/list.js';
import carriedTool from '../glasses/carried.js';
import remindersTool from '../glasses/reminders.js';
import { goneSince, newerOf, withoutGone } from '../glasses/carried.js';
import { savedCode } from '../sealed.mjs';
import { phone as sealedPhone, fetchAs } from './fixtures/listener.mjs';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const settle = async () => { for (let i = 0; i < 30; i++) await null; await new Promise((r) => setImmediate(r)); };
let wiped = '', work = 0, clock = 0, pages = 0, run = 'run1';
/** CanUEven is closed and opened again: its memory is empty, and it has another number of its own. */
const startAgain = () => { dropCarried(); run = `run${Number(run.slice(3)) + 1}`; };
beforeEach(() => { dropCarried(); wiped = ''; work = 0; clock = new Date(2026, 11, 29, 14, 0).getTime(); });
/** One phone: its storage outlasts its pages. */
const aPhone = (way = { sealed: true }) => ({ store: '', cut: false, way, sent: [] });
/** The storages of a phone that uses CanUEven at home and from anywhere: one for each address, and the Even app's for both. silent: that one does not answer in time. */
const storages = () => { const local = {}, all = { app: '', silent: false, load: (at) => newerOf(local[at] ?? '', all.silent ? '' : all.app), save: (at, t) => { local[at] = all.app = t; } }; return all; };
/** A page on it. Without `reload` it is simply opened. */
async function open(phone, { seen = wiped, free = () => true, due = null, at = '', lang = 'en' } = {}) {
  const drawn = [], page = { seen, work, id: `page${++pages}` };
  const tools = makeTools({
    draw: (t) => drawn.push(t), now: () => clock, free, home: () => drawn.push('HOME'), current: () => drawn.at(-1) ?? '',
    get: async (name) => { if (name !== 'reminders-due') return {}; if (phone.cut) throw new Error("Can't reach the computer."); page.run = run; return { due: due ?? [], run }; }, hear: async () => false, deaf() {}, ask() {},
    post: async (name, body) => {
      if (!/^carried/.test(name)) return {};
      phone.sent.push([name, body]);
      if (phone.cut || phone.breaks) throw new Error("Can't reach the computer.");      // breaks: only what is sent, and the page has not noticed
      return JSON.parse(JSON.stringify(await carried.phone[`POST ${name}`]({ ...phone.way, page: page.id, wiped: () => wiped, workIqAt: () => work }, { body: JSON.parse(JSON.stringify(body)) })));
    },
    carry: { load: async () => (at ? phone.both.load(at) : phone.store), save: (t) => { if (at) phone.both.save(at, t); else phone.store = t; }, ready: () => !phone.cut, wiped: () => page.seen, work: () => page.work, run: () => page.run, lang: () => lang, look() {} },
  });
  const pass = async (s = 3) => { for (let i = 0; i < s; i++) { clock += 1000; tools.tick(); await settle(); } };
  await pass();
  return { tools, page, pass, screen: () => String(drawn.at(-1) ?? ''), drawn, names: () => tools.timers.map((t) => t.label), list: () => tools.list?.items.map((i) => `${i.text}${i.done ? ' x' : ''}`) ?? null };
}
const minutes = (n, label = '') => ({ kind: 'timer', do: 'start', lang: 'en', seconds: n * 60, label });

test('a timer that was set in Chinese goes on in Chinese on the next page, also when it rings', async () => {
  for (const [lang, up, stop, left] of [['zh', /时间到/, /轻点：停止/, /轻点：暂停/], ['zh-Hant', /時間到/, /輕點：停止/, /輕點：暫停/], ['en', /Time's up/, /Tap: stop/, /Tap: pause/]]) {
    const phone = aPhone(), one = await open(phone, { lang }); one.tools.take({ ...minutes(10, '面'), lang }); await one.pass(8);
    const two = await open(phone, { lang }); assert.deepEqual(two.names(), ['面']); two.tools.take({ kind: 'timer', do: 'show' }); await two.pass(2); assert.match(two.screen(), left, lang);
    await two.pass(600); assert.match(two.screen(), up, lang); assert.match(two.screen(), stop, lang);
  }
});

test('a page that is loaded again has the timers, the reminder and the lists of the one before, with the time that is really left', async () => {
  const phone = aPhone(), one = await open(phone);
  one.tools.take(minutes(10, 'tea')); one.tools.take({ kind: 'timer', do: 'start', lang: 'en', timers: [{ seconds: 7200, label: 'call Sam', at: clock + 7200_000, clock: 16 * 60 }] });
  one.tools.take({ kind: 'list', do: 'start', lang: 'en', title: 'Packing', items: ['socks'] }); one.tools.take({ kind: 'list', do: 'start', lang: 'en', title: 'Shopping', items: ['milk', 'eggs'] });
  one.tools.tap();
  await one.pass();
  clock += 60_000;
  const two = await open(phone);
  assert.deepEqual(two.names(), ['tea', 'call Sam']); assert.deepEqual(two.list(), ['milk x', 'eggs']);
  assert.ok(Math.abs(two.tools.timers[0].left - 530) < 10, `${two.tools.timers[0].left} seconds are left of ten minutes`);
  assert.equal(two.drawn.length, 0, 'nothing opens by itself');
  two.tools.take({ kind: 'list', do: 'show', lang: 'en', name: 'packing' }); assert.deepEqual(two.list(), ['socks'], 'the list that had made room is there too');
  await two.pass();
  const three = await open(phone);
  assert.deepEqual(three.names(), ['tea', 'call Sam'], 'once each, however often the page is loaded');
});

test('one that ran out while no page was open is said with its time, does not ring, and is said once', async () => {
  const phone = aPhone(), one = await open(phone);
  one.tools.take(minutes(5, 'tea')); one.tools.take(minutes(60, 'laundry')); await one.pass();
  clock += 20 * 60_000;
  const two = await open(phone);
  assert.match(two.screen(), /Time was up while this page was closed:\n.*5.*Tea/); assert.doesNotMatch(two.screen(), /Time's up|█/); assert.equal(two.tools.rings, false);
  assert.deepEqual(two.names(), ['laundry']);
  two.tools.shown(two.screen()); two.tools.close(); await two.pass();
  assert.notEqual(two.tools.open, 'carried');
  const three = await open(phone);
  assert.equal(three.drawn.length, 0); assert.deepEqual(three.names(), ['laundry']);
});

test('not read yet, it is said again after another reload; it waits for the microphone', async () => {
  const phone = aPhone(), one = await open(phone);
  one.tools.take(minutes(5, 'tea')); await one.pass(); clock += 20 * 60_000;
  let mic = true;
  const two = await open(phone, { free: () => !mic });
  assert.equal(two.drawn.length, 0, 'not over the microphone');
  const three = await open(phone);
  assert.match(three.screen(), /Tea/);
  mic = false; await two.pass(); assert.match(two.screen(), /Tea/);
});

test('stopped, ticked and taken off without a connection: it stays so after a reload', async () => {
  const phone = aPhone(), one = await open(phone);
  one.tools.take(minutes(10, 'tea')); one.tools.take(minutes(20, 'rice')); one.tools.take({ kind: 'list', do: 'start', lang: 'en', title: 'Shopping', items: ['milk', 'eggs', 'bread'] });
  await one.pass();
  phone.cut = true;
  one.tools.take({ kind: 'timer', do: 'stop', name: 'tea', lang: 'en' }); one.tools.take({ kind: 'list', do: 'change', off: ['milk'], tick: ['eggs'], lang: 'en' });
  await one.pass();
  assert.doesNotMatch(phone.store, /tea|rice|milk|eggs|Shopping/i, 'no word is in the storage of the phone');
  phone.cut = false;
  const two = await open(phone);
  assert.deepEqual(two.names(), ['rice']); assert.deepEqual(two.list(), ['eggs x', 'bread']);
  assert.equal(two.drawn.length, 0, 'nothing is missing, so nothing is said');
});

test('something that was added without a connection is lost with the page, and that is said', async () => {
  const phone = aPhone(), one = await open(phone);
  one.tools.take(minutes(10, 'tea')); await one.pass();
  phone.cut = true; one.tools.take(minutes(20, 'rice')); await one.pass(); phone.cut = false;
  const two = await open(phone);
  assert.deepEqual(two.names(), ['tea']); assert.match(two.screen(), /did not reach the computer/);
  two.tools.tap(); await two.pass(); assert.equal((await open(phone)).drawn.length, 0, 'said once');
});

test('without a connection for a while: what was changed meanwhile goes to the computer as soon as it is back', async () => {
  const phone = aPhone(), one = await open(phone);
  phone.cut = true; one.tools.take(minutes(20, 'rice')); await one.pass(20); phone.cut = false; await one.pass(8);
  const two = await open(phone);
  assert.deepEqual(two.names(), ['rice']); assert.equal(two.drawn.length, 0);
});

test('two phones: neither gets what the other left; a page in the open leaves and gets nothing', async () => {
  const mine = aPhone(), yours = aPhone(), old = aPhone({ encrypted: false, sealed: false });
  const one = await open(mine); one.tools.take(minutes(10, 'tea')); await one.pass();
  const other = await open(yours); assert.deepEqual(other.names(), []); assert.equal(other.drawn.length, 0);
  other.tools.take(minutes(3, 'eggs')); await other.pass(); assert.equal(carriedHeld(), 2);
  assert.deepEqual((await open(mine)).names(), ['tea']); assert.deepEqual((await open(yours)).names(), ['eggs']);
  const third = await open(old); third.tools.take(minutes(3, 'soup')); await third.pass();
  assert.equal(carriedHeld(), 2); assert.deepEqual((await open(old)).names(), []);
  assert.deepEqual(await carried.phone['POST carried-take']({ sealed: true, wiped: () => '', workIqAt: () => 0 }, { body: { mark: '../x' } }), { no: true });
});

test('"forget everything" takes the copy: said here, or on the computer while no page is open, or while this page does not know it yet', async () => {
  const phone = aPhone(), one = await open(phone);
  one.tools.take(minutes(10, 'tea')); await one.pass(); assert.equal(carriedHeld(), 1);
  carried.forget('idle'); carried.forget('new'); carried.forget('settings'); assert.equal(carriedHeld(), 1, 'a new conversation leaves the timers, as on the glasses');
  assert.match(carried.held({}).en, /a copy of the timers, reminders and lists/);
  carried.forget('everything'); wiped = '5'; assert.equal(carriedHeld(), 0); assert.equal(carried.held({}), null);
  one.tools.take(minutes(3, 'eggs')); await one.pass(8); assert.equal(carriedHeld(), 0, 'a page that has not heard of it brings nothing back');
  one.page.seen = '5'; one.tools.forgetAll(); await one.pass(8); assert.equal(carriedHeld(), 0);
  const two = await open(phone); assert.deepEqual(two.names(), []); assert.equal(two.drawn.length, 0, 'nobody is told that something was lost');
  two.tools.take(minutes(10, 'tea')); await two.pass();
  carried.forget('everything'); wiped = '6';
  const three = await open(phone); assert.deepEqual(three.names(), []); assert.equal(three.drawn.length, 0);
});

test('Work IQ: a switch takes the copy, and what was there while it was on is not left again after it went off', async () => {
  const phone = aPhone({ encrypted: true }), one = await open(phone);
  one.tools.take(minutes(10, 'tea')); await one.pass();
  dropCarried(); work = 7;                                                 // server.mjs, applySettings
  one.tools.take({ kind: 'list', do: 'start', lang: 'en', title: 'Quarter', items: ['numbers'] }); await one.pass(8);
  assert.equal(carriedHeld(), 0, 'the page has not heard of the switch yet');
  one.page.work = 7; one.tools.leaveWorkIq(); await one.pass(8);
  assert.equal(carriedHeld(), 0);
  one.tools.take(minutes(3, 'eggs')); await one.pass(8);
  assert.deepEqual((await open(phone)).names(), ['eggs']);
});

test('the program was started again: the copy is gone and that is said; a page that stays open leaves it anew', async () => {
  const phone = aPhone(), one = await open(phone);
  one.tools.take(minutes(60, 'tea')); await one.pass(); dropCarried();
  const two = await open(phone); assert.match(two.screen(), /timers and the list from before are gone\. CanUEven on the\s+computer keeps a copy for a day, and only until it is closed\./);
  two.tools.shown(two.screen()); two.tools.tap(); await two.pass(); assert.equal((await open(phone)).drawn.length, 0, 'said once');
  const late = aPhone(), three = await open(late); three.tools.take(minutes(60, 'tea')); await three.pass(); dropCarried();
  clock += 6 * 60_000; await three.pass(); assert.equal(carriedHeld(), 1);
  assert.deepEqual((await open(late)).names(), ['tea']);
});

test('the program was started again while the page stayed open: the copy is there again within seconds, sent once, and a new scan finds it', async () => {
  for (const away of [0, 3, 40]) {                                         // seconds without the program. 0: so quick that no request failed
    dropCarried(); const phone = aPhone(), one = await open(phone), sends = () => phone.sent.filter(([name]) => name === 'carried').length;
    one.tools.take(minutes(60, 'tea')); one.tools.take({ kind: 'list', do: 'start', lang: 'en', title: 'Shopping', items: ['milk'] }); await one.pass(6);
    phone.cut = away > 0; startAgain(); await one.pass(away); phone.cut = false; const before = sends();
    await one.pass(12); assert.equal(carriedHeld(), 1, `${away} s away`); await one.pass(38); assert.equal(sends() - before, 1, `once, ${away} s away`);
    const two = await open(phone); assert.deepEqual([two.names(), two.list(), two.drawn], [['tea'], ['milk'], []], `${away} s away`);
  }
});
test('a copy that did not arrive is sent again, also when nothing changed since', async () => {
  const phone = aPhone(), one = await open(phone); one.tools.take(minutes(200, 'tea')); await one.pass(55);
  phone.breaks = true; await one.pass(10); phone.breaks = false; startAgain(); one.page.run = run; await one.pass(7); assert.equal(carriedHeld(), 1);
});
test('"forget everything", then a new start: a page from before brings nothing back', async () => {
  const phone = aPhone(), one = await open(phone); one.tools.take(minutes(60, 'tea')); await one.pass();
  carried.forget('everything'); wiped = 'w1'; startAgain(); await one.pass(30); assert.equal(carriedHeld(), 0);
  one.page.seen = wiped; one.tools.forgetAll(); await one.pass(30); assert.equal(carriedHeld(), 0); assert.deepEqual((await open(phone)).names(), []);
});

test('numbers alone say what is gone', () => {
  const was = { timers: [{ id: 1 }, { id: 2 }], lists: [{ id: 1, items: [{ text: 'a', done: false }, { text: 'b', done: false }] }, { id: 2, items: [] }] };
  const is = { timers: [{ id: 2 }], lists: [{ id: 1, items: [{ text: 'b', done: true }] }] }, gone = goneSince(was, is);
  assert.deepEqual(gone, { timers: [1], lists: [2], lines: [[1, 0, 'off'], [1, 1, 'done']] }); assert.deepEqual(withoutGone(was, gone), is);
});

test('the real server over the network address: back after a new connection, for this phone only, never on disk or in the log', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-carried-')), port = await freePort(), KEY = 'carried-check-key-0123456789';
  const bridge = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], { env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, '.env'), PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: 'http://127.0.0.1:1/v1', STT_URL: 'http://127.0.0.1:1/v1', OPEN_BROWSER: '0', START_LM_STUDIO: '0', LOG_TEXT: '1' }), stdio: ['ignore', 'pipe', 'pipe'] });
  let out = ''; for (const s of [bridge.stdout, bridge.stderr]) s.on('data', (d) => { out += d; });
  t.after(async () => { bridge.kill(); await stopped(bridge).catch(() => {}); fs.rmSync(dir, { recursive: true, force: true }); });
  for (let i = 0; i < 300; i++) { if (await fetch(`http://127.0.0.1:${port}/k/${KEY}/pc`).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 100)); }
  const come = async () => (await sealedPhone(port, savedCode(path.join(dir, '.bridge-seal'), KEY), { fetch: fetchAs(port, `192.168.1.20:${port}`) })).ask;
  const post = async (ask, name, body) => (await ask(`do/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  const mark = 'ab'.repeat(16), kept = { timers: [{ id: 1, label: 'zumbrella', seconds: 600, from: 1, end: 9e15, pausedAt: 0 }], lists: [] };
  const first = await come();
  const due = async () => (await first('do/reminders-due')).json(), { run: number } = await due(); assert.match(number, /^[0-9a-f]{16}$/); assert.equal((await due()).run, number, 'the same one as long as it runs');
  assert.equal((await (await first('health')).json()).open, undefined);
  assert.deepEqual(await post(first, 'carried', { mark, n: 1, kept, wiped: '', work: 0 }), { ok: true, opened: 0 });
  const again = await come();
  const take = async (m) => { const { ago, ...more } = await post(again, 'carried-take', { mark: m, wiped: '', work: 0 }); assert.ok(ago >= 0); return more; };
  assert.deepEqual(await take(mark), { opened: 0, n: 1, kept });
  assert.deepEqual(await take('cd'.repeat(16)), { opened: 0, n: 0, kept: null });
  const pc = async (route, body) => (await fetch(`http://localhost:${port}/k/${KEY}/${route}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: `http://localhost:${port}` }, body: JSON.stringify(body) } : {})).json();
  assert.equal((await pc('holding')).carried, 1, 'the question before a switch to a cloud service knows of it');
  const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : [path.join(d, e.name)]));
  assert.deepEqual(files(dir).filter((f) => fs.readFileSync(f).includes('zumbrella')), []); assert.doesNotMatch(out, /zumbrella/);
  await pc('holding/forget', {});
  assert.equal((await pc('holding')).carried, 0);
  assert.deepEqual(await post(again, 'carried', { mark, n: 2, kept, wiped: '', work: 0 }), { later: true }, 'a page that has not heard of it yet leaves nothing');
});

test('"forget everything" gives the phone a new mark, also when no page was open', async () => {
  const phone = aPhone(), one = await open(phone), mark = () => JSON.parse(phone.store).mark; one.tools.take(minutes(50, 'tea')); await one.pass();
  const first = mark(); wiped = 'once'; dropCarried(); one.page.seen = wiped; one.tools.forgetAll(); await one.pass(); const second = mark(); assert.notEqual(second, first);
  one.tools.take(minutes(40, 'rice')); await one.pass(); assert.equal(mark(), second);
  wiped = 'twice'; dropCarried(); const two = await open(phone); assert.notEqual(mark(), second); assert.deepEqual([two.names(), two.drawn], [[], []], 'and nothing is said to be gone: it was meant so');
});
test('of two storages the one that was written last is used: the page opened last, then the one with more changes, then this address\'s own', () => {
  const t = (opened, n, more = {}) => JSON.stringify({ opened, n, ...more }), own = (a, b) => assert.equal(newerOf(a, b), a), app = (a, b) => assert.equal(newerOf(a, b), b);
  app(t(1, 2), t(3, 2)); app(t(1, 9), t(3, 2)); own(t(3, 2), t(1, 2)); own(t(4, 0), t(3, 9)); app(t(2, 1), t(2, 2)); own(t(2, 2, { has: 2 }), t(2, 2, { has: 1 }));
  app('', t(1, 0)); app('not whole {', t(1, 0)); own(t(1, 0), ''); app(JSON.stringify({ n: 1 }), JSON.stringify({ n: 2 })); assert.equal(newerOf('', ''), '');
});
test('at home and from anywhere, each with a storage of its own: the newest one is used, and the page opened last counts', async (t) => {
  t.mock.method(Date, 'now', () => clock);
  const shop = { kind: 'list', do: 'start', lang: 'en', title: 'Shopping', items: ['milk'] };
  for (const silent of [false, true]) for (const away of [1, 2, 3]) {          // silent: the Even app's storage does not answer at home, so an old one is read
    dropCarried(); const phone = { ...aPhone(), both: storages() }, one = await open(phone, { at: 'home' }); one.tools.take(minutes(60, 'soup')); await one.pass();
    for (let i = 0; i < away; i++) assert.deepEqual((await open(phone, { at: 'away' })).names(), ['soup']);
    phone.both.silent = silent; const home = await open(phone, { at: 'home' }); await home.pass(); phone.both.silent = false;
    home.tools.take({ kind: 'timer', do: 'stop', lang: 'en', label: 'soup' }); home.tools.take(minutes(50, 'roast')); home.tools.take(shop); await home.pass();
    const after = await open(phone, { at: 'home' }), where = JSON.stringify([silent, away]); assert.deepEqual([after.names(), after.list()], [['roast'], ['milk']], where);
    const far = await open(phone, { at: 'away' }); assert.deepEqual([far.names(), far.list()], [['roast'], ['milk']], where);
  }
});
test('"forget everything" twice with an older page behind the newer one: the newer one still counts', async (t) => {
  t.mock.method(Date, 'now', () => clock);
  for (const first of ['newer', 'older']) for (const times of [1, 2, 3]) {
    dropCarried(); wiped = ''; const phone = aPhone(), older = await open(phone); older.tools.take(minutes(60, 'before')); await older.pass();
    const newer = await open(phone); await newer.pass(); await older.pass(70);
    for (let i = 1; i <= times; i++) { carried.forget('everything'); wiped = `w${i}`; for (const p of first === 'newer' ? [newer, older] : [older, newer]) { p.page.seen = wiped; p.tools.forgetAll(); await p.pass(3); } }
    newer.tools.take(minutes(40, 'oven')); await newer.pass(); await older.pass(70); newer.tools.take({ kind: 'timer', do: 'stop', lang: 'en', label: 'oven' }); newer.tools.take(minutes(50, 'roast')); await newer.pass(); await older.pass(3);
    assert.deepEqual((await open(phone)).names(), ['roast'], `${first} first, ${times} times`);
  }
});
test('two pages open, and CanUEven started again: the older page that is heard first does not take the place of the newer one', async (t) => {
  t.mock.method(Date, 'now', () => clock);
  for (const rests of [2, 70]) {                                                // 70: the older page has been told that another one counts
    dropCarried(); const phone = aPhone(), older = await open(phone); older.tools.take(minutes(60, 'tea')); await older.pass();
    const newer = await open(phone); await newer.pass(); await older.pass(rests); startAgain(); await older.pass(70);
    newer.tools.take({ kind: 'timer', do: 'stop', lang: 'en', label: 'tea' }); newer.tools.take(minutes(50, 'roast')); newer.tools.take({ kind: 'list', do: 'start', lang: 'en', title: 'Shopping', items: ['milk'] }); await newer.pass(3); await older.pass(70);
    const after = await open(phone); assert.deepEqual([after.names(), after.list()], [['roast'], ['milk']], `${rests}`);
  }
});
test('a timer that was stopped on the newer page does not run again when CanUEven is started again and the older page is heard first', async (t) => {
  t.mock.method(Date, 'now', () => clock);
  for (const opened of [2, 8, 20]) for (const after of [1, 4, 8, 11, 40]) for (const olderFirst of [true, false]) for (const apart of [0, 3, 6, 9]) {
    dropCarried(); const phone = aPhone(), older = await open(phone); older.tools.take(minutes(60, 'tea')); older.tools.take(minutes(70, 'rice')); await older.pass(3 + apart);
    const newer = await open(phone), both = async (s) => { for (let i = 0; i < s; i++) { clock += 1000; for (const p of olderFirst ? [older, newer] : [newer, older]) p.tools.tick(); await settle(); } };
    await both(opened); newer.tools.take({ kind: 'timer', do: 'stop', name: 'tea', lang: 'en' }); assert.deepEqual(newer.names(), ['rice']); await both(3); startAgain(); await both(after);
    const names = (await open(phone)).names(), where = JSON.stringify([opened, after, olderFirst, apart, names]); assert.ok(!names.includes('tea'), where); if (after > 10) assert.deepEqual(names, ['rice'], where);
  }
});
test('Work IQ is on, which counts as switched at each start: a timer that was stopped on a newer page, closed since, does not come back from the older one', async (t) => {
  t.mock.method(Date, 'now', () => clock);
  const phone = aPhone(), older = await open(phone); older.tools.take(minutes(60, 'tea')); older.tools.take(minutes(70, 'rice')); await older.pass();
  const newer = await open(phone); newer.tools.take({ kind: 'timer', do: 'stop', lang: 'en', name: 'tea' }); assert.deepEqual(newer.names(), ['rice']); await newer.pass();
  startAgain(); work = older.page.work = 7; await older.pass(20); assert.deepEqual((await open(phone)).names(), []);
});
test('a page that is opened out of reach, after everything was forgotten, still gives the phone a new mark', async () => {
  const phone = aPhone(), one = await open(phone); one.tools.take(minutes(60, 'tea')); await one.pass(); const mark = () => JSON.parse(phone.store).mark, first = mark();
  carried.forget('everything'); wiped = 'w1'; phone.cut = true; const two = await open(phone, { seen: '' }); await two.pass(); phone.cut = false; two.page.seen = wiped; await two.pass(8);
  assert.notEqual(mark(), first); assert.deepEqual(two.names(), []); two.tools.take(minutes(30, 'rice')); await two.pass(); assert.deepEqual((await open(phone)).names(), ['rice']);
});
test('"forget everything" with an older page still open: what is set afterwards outlasts the page, and nothing from before comes back', async (t) => {
  t.mock.method(Date, 'now', () => clock);
  for (const first of ['old', 'new']) for (const later of [2, 40]) for (const saves of [false, true]) {
    dropCarried(); wiped = ''; const phone = aPhone(), one = await open(phone); one.tools.take(minutes(60, 'before')); await one.pass();
    const two = await open(phone); assert.deepEqual(two.names(), ['before']); await one.pass(); await two.pass();
    carried.forget('everything'); wiped = 'w1'; const pages = first === 'old' ? [one, two] : [two, one];
    pages[0].page.seen = wiped; pages[0].tools.forgetAll(); await pages[0].pass(1); two.page.seen = wiped; if (first === 'new') two.tools.take(minutes(50, 'after'));
    await two.pass(later); pages[1].page.seen = wiped; pages[1].tools.forgetAll(); if (first === 'old' || !two.names().length) two.tools.take(minutes(50, 'after'));
    if (saves) one.tools.take(minutes(30, 'on the old page')); await one.pass(2); await two.pass(2); await one.pass(1); await two.pass(70);
    const names = (await open(phone)).names(), where = JSON.stringify([first, later, saves, names]);
    assert.ok(!names.includes('before'), where); assert.ok(names.includes('after'), where);
  }
});
test('two pages of one phone: the older one never puts its state over the newer one, and counts again once that is closed', async (t) => {
  t.mock.method(Date, 'now', () => clock);                                          // the computer's clock is the same one here
  const phone = aPhone(), one = await open(phone);
  one.tools.take(minutes(1, 'egg')); one.tools.take({ kind: 'list', do: 'start', lang: 'en', title: 'Shopping', items: ['milk', 'bread'] }); await one.pass();
  const two = await open(phone);
  two.tools.take({ kind: 'list', do: 'add', lang: 'en', items: ['eggs'] }); two.tools.take(minutes(60, 'oven')); await two.pass();
  const left = two.names(), list = two.list(); assert.ok(left.includes('oven') && list.includes('eggs'), JSON.stringify([left, list]));
  for (let i = 0; i < 4; i++) { await one.pass(30); await two.pass(1); }           // the egg is up on the older page, and that changes how it stands there
  one.tools.tap(); await one.pass(5);
  const three = await open(phone); assert.ok(three.names().includes('oven')); assert.deepEqual(three.list(), list);
  clock += 4 * 60_000; one.tools.take(minutes(30, 'rice')); await one.pass(70);     // the newer ones are closed, and this one is used
  assert.ok((await open(phone)).names().includes('rice'), 'what is set on it counts again');
});
test('an older page that counts again hands on how many pages there were: the next one is still the newest', async (t) => {
  t.mock.method(Date, 'now', () => clock);
  const phone = aPhone(), one = await open(phone); one.tools.take(minutes(60, 'tea')); await one.pass();
  await open(phone); await open(phone); await open(phone);
  clock += 4 * 60_000; one.tools.take(minutes(90, 'rice')); await one.pass(70);     // the newer ones are closed, and this one is used
  const last = await open(phone); last.tools.take(minutes(30, 'pasta')); await last.pass();
  assert.ok((await open(phone)).names().includes('pasta'), 'what was set on the newest page is there');
});
test('an older page that is only open does not take over, however long the newer one is closed', async (t) => {
  t.mock.method(Date, 'now', () => clock);
  const phone = aPhone(), one = await open(phone); one.tools.take(minutes(90, 'tea')); await one.pass();
  const two = await open(phone); two.tools.take(minutes(80, 'oven')); await two.pass();
  clock += 10 * 60_000; await one.pass(130); assert.deepEqual((await open(phone)).names().sort(), ['oven', 'tea']);
});
test('a page that emptied everything is not outdone by an older one that is only open', async (t) => {
  t.mock.method(Date, 'now', () => clock);
  const phone = aPhone(), one = await open(phone); one.tools.take(minutes(50, 'tea')); await one.pass();
  const two = await open(phone); assert.deepEqual(two.names(), ['tea']); two.tools.take({ kind: 'timer', do: 'stop', lang: 'en', all: true }); await two.pass(); assert.deepEqual(two.names(), []);
  assert.equal(carriedHeld(), 0, 'nothing is held then');
  clock += 5 * 60_000; await one.pass(90); assert.deepEqual((await open(phone)).names(), []);
});
test('numbers of another copy never take a timer away: what the storage of one address remembers is older', async () => {
  const phone = aPhone(), one = await open(phone); one.tools.take(minutes(50, 'pasta')); await one.pass();
  for (let i = 0; i < 3; i++) { one.tools.take({ kind: 'timer', do: 'add', seconds: 60, lang: 'en' }); await one.pass(); }
  one.tools.take({ kind: 'timer', do: 'stop', lang: 'en', all: true }); await one.pass();
  const own = JSON.parse(phone.store), other = { ...phone, sent: [], store: JSON.stringify({ mark: own.mark, n: 0, has: 0 }) };      // the other address kept the mark only
  const two = await open(other); two.tools.take(minutes(120, 'roast')); await two.pass();
  const back = await open(phone); assert.deepEqual(back.names(), ['roast']); assert.doesNotMatch(back.screen(), /did not reach/);
});
test('after a restart of CanUEven, or a switch of Work IQ, an open page leaves its copy again within a minute or so', async () => {
  const phone = aPhone(), one = await open(phone); one.tools.take(minutes(50, 'tea')); await one.pass();
  dropCarried(); await one.pass(65); assert.deepEqual((await open(phone)).names(), ['tea']);
  const last = await open(phone); await last.pass(); dropCarried(); work = 7; last.page.work = 7; await last.pass(3); assert.equal(carriedHeld(), 1, 'at once after the switch');
});

test('what was up yesterday, while the page was closed, says so; what was up today has its time alone', async () => {
  for (const [lang, yesterday] of [['en', /yesterday 6:07 PM +Take the pill/], ['zh', /昨天.*(?:18:07|6:07) +Take the pill/]]) for (const next of [false, true]) {
    dropCarried(); clock = new Date(2026, 11, 29, 17, 0).getTime(); const phone = aPhone(), at = new Date(2026, 11, 29, 18, 7).getTime(), one = await open(phone, { lang });
    one.tools.take({ kind: 'timer', do: 'start', lang, timers: [{ seconds: (at - clock) / 1000, label: 'Take the pill', at, clock: 18 * 60 + 7 }] }); await one.pass();
    clock = new Date(2026, 11, 29 + next, next ? 8 : 21, 0).getTime(); const two = await open(phone, { lang }), said = two.tools.words ?? two.screen();
    for (const text of [two.screen(), said]) if (next) assert.match(text, yesterday); else { assert.match(text, /(?:18:07|6:07(?: PM)?) +Take the pill/); assert.doesNotMatch(text, /yesterday|昨天|today|今天/i); }
  }
});
test('a missed reminder does not wipe away what is said about the time the page was closed: it waits for a tap, or a minute', async () => {
  const due = [{ id: 'r', at: 1, label: 'Call Ann', lang: 'en', missed: true }], phone = aPhone(), one = await open(phone); one.tools.take(minutes(5, 'pasta')); await one.pass();
  const two = await open(phone); await two.pass(); clock += 600_000;
  const three = await open(phone, { due }); await three.pass(20); assert.match(three.screen(), /pasta/i, three.drawn.join(' | '));
  three.tools.tap(); await three.pass(2); assert.match(three.screen(), /Call Ann/); three.tools.tap(); await three.pass(5); assert.equal(three.screen(), 'HOME');
});

/** One course of changes, slow, late and lost requests and pages loaded again at any moment. Answers what was wrong. */
async function course(seed, { rough = false } = {}) {                      // rough: older pages stay open behind the newer one, CanUEven is started again, everything is forgotten
  let x = seed * 7919 + 1; const rnd = () => { x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff; return x / 0x7fffffff; }, some = (l) => l[Math.floor(rnd() * l.length)], log = [], wrong = [];
  let startedAt = 0, stood = [];                                            // the last new start, and the timers there were then
  dropCarried(); wiped = ''; clock = new Date(2026, 11, 29, 14, 0).getTime(); const both = storages(), older = [], forgotten = new Set(); let net = [], pages = 0, made = 0, reloads = 0; const slow = some([200, 1500, 4000]), lossy = some([0, 0.15, 0.4]);
  const stopped = new Set(), states = new Map();                            // the names of timers that were stopped; every state a line was ever in
  const openPage = async () => {
    const box = { seen: wiped }, id = `page${++pages}`, at = some(['home', 'home', 'away']), spy = (t) => ({ ...t, create: (page) => (box[t.kind] = t.create(page)) });
    const get = async (name) => { const r = name === 'reminders-due' ? await over(async () => ({ due: [], run })) : {}; if (r.run) box.run = r.run; return r; };
    const post = (name, body) => { const sent = JSON.stringify(body); return over(() => carried.phone[`POST ${name}`]({ sealed: true, page: id, wiped: () => wiped, workIqAt: () => 0 }, { body: JSON.parse(sent) })); };
    const over = (answer) => new Promise((yes, no) => {
      if (!box.live) return;                                                 // closed: what it sent still arrives, and it sends nothing more
      const there = clock + rnd() * slow, lost = rnd() < lossy; let got;
      if (lost && rnd() < 0.5) { net.push([there, () => no(new Error('never arrived'))]); return; }
      net.push([there, async () => { got = JSON.stringify(await answer()); }]);
      net.push([there + rnd() * slow, () => (lost ? no(new Error('the answer was lost')) : yes(JSON.parse(got)))]);
    });
    box.live = true; const tools = makeTools({ kinds: [timer, list, remindersTool, carriedTool].map(spy), draw() {}, now: () => clock, post, get, carry: { load: async () => both.load(at), save: (t) => { if (box.live) both.save(at, t); }, ready: () => true, wiped: () => box.seen, work: () => 0, run: () => box.run, lang: () => 'en', look() { box.look = true; } } });
    log.push(`(${at})`); return { tools, box, hears() { box.look = false; if (box.seen !== wiped) { box.seen = wiped; tools.forgetAll(); } } };
  };
  const pass = async (ms) => { for (const end = clock + ms; clock < end;) { clock += 100; const due = net.filter(([at]) => at <= clock).sort((a, b) => a[0] - b[0]); net = net.filter(([at]) => at > clock); for (const [, go] of due) await go(); if (due.length) await settle(); if (clock % 1000 === 0) { for (const p of [...older, page]) { if (p.box.look || clock % 20000 === 0) p.hears(); p.tools.tick(); } await settle(); } } };
  const now = () => ({ timers: page.box.timer.carries().map((t) => t.label).sort(), lists: page.box.list.carries().map((l) => ({ title: l.title, items: l.items })) });
  const note = () => { for (const l of now().lists) for (const i of l.items) { const k = `${l.title}/${i.text}`; if (!states.has(k)) states.set(k, new Set()); states.get(k).add(i.done); } for (const l of now().lists) for (const k of states.keys()) if (k.startsWith(`${l.title}/`) && !l.items.some((i) => `${l.title}/${i.text}` === k)) states.get(k).add('off'); };
  let page = await openPage(); await pass(3000);
  while (reloads < 6) {
    const before = now(), items = before.lists[0]?.items ?? [], what = some(['timer', 'timer', 'stop', 'stop', 'list', 'add', 'tick', 'tick', 'untick', 'off', 'wait', 'wait', 'reload', ...(/^\((?:home|away)/.test(log.at(-1)) ? ['reload', 'reload', 'reload', 'reload'] : []), ...(rough ? ['start', 'forget'] : [])]);
    const change = (more) => page.tools.take({ kind: 'list', do: 'change', lang: 'en', ...more });
    if (what === 'timer' && before.timers.length < 6) page.tools.take(minutes(50 + made, `t${++made}x`));
    else if (what === 'stop' && before.timers.length) { const label = some(before.timers); page.tools.take({ kind: 'timer', do: 'stop', lang: 'en', label }); if (!now().timers.includes(label)) stopped.add(label); }
    else if (what === 'list' && rnd() < 0.4) page.tools.take({ kind: 'list', do: 'start', lang: 'en', title: `list ${++made}`, items: [`a${++made}`, `b${++made}`, `c${++made}`] });
    else if (what === 'add' && items.length) change({ add: [`d${++made}`] });
    else if (what === 'off' && items.length > 1) change({ off: [some(items).text] });
    else if (['tick', 'untick'].includes(what) && items.some((i) => i.done === (what === 'untick'))) change({ [what]: [some(items.filter((i) => i.done === (what === 'untick'))).text] });
    if (what === 'start') { startAgain(); startedAt = clock; stood = before.timers; if (rnd() < 0.5) { page.tools.tick(); await pass(30000); log.push('(30 s)'); } }
    if (what === 'forget') for (let i = some([1, 1, 2, 3]); i; i--) {
      for (const l of now().lists) forgotten.add(l.title); for (const p of [...older, page]) for (const t of p.box.timer.carries()) stopped.add(t.label);
      states.clear(); carried.forget('everything'); wiped = `w${++made}`; page.hears(); if (i > 1) await pass(some([0, 1200, 25000]));
    }
    note(); log.push(what); page.tools.tick(); await settle();
    if (what !== 'reload') { await pass(some([0, 300, 1200, 5000, 20000])); continue; }
    reloads++; if (rough && older.length < 2 && rnd() < 0.5) { older.push(page); log.push('stays open'); } else page.box.live = false; const was = now(), clock0 = clock; page = await openPage(); page.tools.tick(); await settle();
    for (let i = 0; i < 100 && !page.took; i++) { const said = page.tools.open === 'carried'; await pass(1000); page.took = said || JSON.stringify(now()) === JSON.stringify(was) || now().timers.length + now().lists.length > 0; }
    const is = now(), told = page.tools.open === 'carried', why = `course ${seed}, ${log.join(' ')}: ${JSON.stringify(was)} became ${JSON.stringify(is)}`;
    if (is.lists.some((l) => forgotten.has(l.title))) wrong.push(`a forgotten list is back: ${why}`);
    if (is.timers.some((l) => stopped.has(l))) wrong.push(`a stopped timer runs again: ${why}`);
    for (const l of is.lists) for (const i of l.items) if (!states.get(`${l.title}/${i.text}`)?.has(i.done)) wrong.push(`${i.text} was never ${i.done ? 'ticked' : 'open'}: ${why}`);
    for (const l of is.lists) for (const k of states.keys()) if (k.startsWith(`${l.title}/`) && states.get(k).size && !states.get(k).has('off') && !l.items.some((i) => `${l.title}/${i.text}` === k) && !told) wrong.push(`${k} is gone and was never taken off: ${why}`);
    if (!told && JSON.stringify(is) !== JSON.stringify(was)) wrong.push(`something is missing or older, and nobody says so: ${why}`);
    if (!lossy && clock0 - startedAt >= 30000 && was.timers.some((l) => stood.includes(l)) && /are gone/.test(page.box.carried.words())) wrong.push(`the page was open for half a minute after the new start, and its copy is gone: ${why}`);
    if (told) page.tools.tap();
    stopped.forEach((l) => { if (now().timers.includes(l)) stopped.delete(l); });
  }
  return wrong;
}
test('hundreds of courses of changes, slow and lost requests, and pages loaded at any moment: no stopped timer runs again, and no tick lands on another line', async (t) => {
  t.mock.method(Date, 'now', () => clock); const from = Number(process.env.COURSES_FROM ?? 1), wrong = [];
  for (let i = from; i < from + Number(process.env.COURSES ?? 250); i++) wrong.push(...await course(i, { rough: Boolean(i % 2) }));
  assert.deepEqual(wrong.slice(0, 3), [], `${wrong.length} faults`);
});
