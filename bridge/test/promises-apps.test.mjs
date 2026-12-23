// The promises of docs/security.md about apps ("Apps the AI builds", and what an app and a connected service do together),
// where no other check holds them. How the watching works: fixtures/watch.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { watched, fakeModel, sound } from './fixtures/watch.mjs';
import { fakeCalendar, fakeService } from './fixtures/connect-servers.mjs';
import { open } from './fixtures/glassapp.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';

const ONE = 'abcdef012345', TWO = 'abcdef012346', PLAIN = 'abcdef012347';
/** One that looks at nothing connected: its errors are kept whole, and can quote what was said into it. */
const THROWS = `app({ start(g) { g.show('ready'); }, async tap(g) { const h = await g.listen('Say it'); throw new Error(h); } });`;
/** Each tap does the next thing. "Rosen" + "quarz" is only shown, left on the first screen, reminded of and logged: it stands whole in no file, not in this code either. */
const PROBE = `const word = 'Rosen' + 'quarz', does = [
  async (g) => { g.save('heard', await g.listen('Say it')); g.show('heard ' + g.load('heard')); },
  async (g) => { g.save('said', await g.ask('What about ' + g.load('heard'))); g.show('said ' + g.load('said')); },
  async (g) => { g.save('found', (await g.use('calendar', 'events')).events[0].title); g.home(word); g.remind(g.now() + 3600000, word); console.log(word, g.load('found')); g.show('found ' + g.load('found')); },
  async (g) => { throw new Error(word + g.load('found') + g.load('heard')); },
]; let n = 0;
app({ start(g) { g.show('ready ' + (g.load('found') ?? g.load('heard') ?? 'with nothing')); }, tap(g) { return does[n++](g); }, down(g) { n = 2; return does[n++](g); } });`;

test('an app hears, asks, finds and keeps: in its own file and nowhere else, not in the log, not in another app, not at the service that builds; Disconnect and "Delete what it kept" take it away', async (t) => {
  const HEARD = 'Zwielichter', SAID = 'Nebelkerzen', FOUND = 'Kranichfeld', SHOWN = 'Rosenquarz', all = [HEARD, SAID, FOUND, SHOWN];
  const d = new Date(Date.now() + 86400000), day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const calendar = await fakeCalendar(() => [200, { 'Content-Type': 'text/calendar' }, `BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nUID:1\nDTSTART:${day}T120000\nDTEND:${day}T123000\nSUMMARY:${FOUND}\nEND:VEVENT\nEND:VCALENDAR\n`]);
  const notes = await fakeService(), KEY = 'Schluesselblume';
  const builds = await fakeModel('CANNOT: Not today.'); t.after(() => { calendar.close(); builds.close(); notes.close(); });
  const w = await watched(t, { marks: [...all, KEY], heard: HEARD, answer: (q) => (q.includes('Quittenbart') ? 'Four.' : SAID),
    env: { LOG_TEXT: '1', BUILD_PROVIDER: 'openai', BUILD_MODEL: 'made-up/model', OPENAI_API_KEY: 'sk-made-up-key-0123456789', OPENAI_BASE_URL: builds.url },
    before(dir) {
      for (const [id, name, code, uses] of [[ONE, 'Probe One', PROBE], [TWO, 'Probe Two', PROBE], [PLAIN, 'Probe Plain', THROWS, []]]) {
        const at = path.join(dir, 'apps', id); fs.mkdirSync(at, { recursive: true }); fs.writeFileSync(path.join(at, 'app.js'), code);
        fs.writeFileSync(path.join(at, 'about.json'), JSON.stringify({ kind: 'glasses', name, about: '', uses: uses ?? [{ connector: 'calendar', tools: ['events'], why: 'to try it' }], stays: false }));
      }
    } });
  const json = { headers: { 'Content-Type': 'application/json' } }, pc = { ...json, from: 'computer' }; let v = null;
  const does = async (route, body) => { const r = (await w.post(`do/${route}`, body, json)).json; v = r.view ?? r; };
  const shows = async (re) => { for (const end = Date.now() + 15000; !re.test((v.lines ?? []).join('\n')); v = (await w.get(`do/app-look?s=${v.id}&n=-1`)).json) { assert.ok(Date.now() < end, `${re}: ${JSON.stringify(v)}`); await new Promise((r) => { setTimeout(r, 20); }); } };
  const touch = (what = 'tap') => does('app-touch', { s: v.id, what, n: v.n, seen: 5000 }), listens = async () => { await touch(); await shows(/Listening/); await does('app-sound', { s: v.id, hear: v.hear, sound: sound().toString('base64') }); await shows(new RegExp(`heard ${HEARD}`)); };
  assert.equal((await w.post('pc/connect-calendar', { address: calendar.address, name: 'Mine' }, pc)).json.ok, true);
  assert.equal((await w.post('pc/connect-service', { address: notes.address, name: 'Notebox', key: KEY }, pc)).json.state, 'connected');

  await does('app-open', { id: ONE, lang: 'en' }); await shows(/ready with nothing/); await listens(); await touch(); await shows(new RegExp(`said ${SAID}`));
  // the copy of the calendar it holds is let go, so that a look at it is seen at the calendar
  const letGo = () => w.get('pc/connect-tools?id=calendar&fresh=1', pc);
  await letGo(); await touch(); await shows(/wants to look/); assert.equal(calendar.asked, 1, 'read once to connect it, and not again before the yes'); await touch(); await shows(new RegExp(`found ${FOUND}`)); assert.equal(calendar.asked, 2);
  assert.equal(v.home.text, SHOWN); assert.equal(v.reminders.length, 1); await touch(); await shows(/has a mistake/); await does('app-close', { s: v.id });
  const own = { in: [`apps/${ONE}/data.json`], also: [calendar.origin, builds.address, notes.address] };
  assert.ok([HEARD, SAID, FOUND].every((m) => w.files(m).includes(own.in[0])), 'it did keep them');

  // the service that builds gets the code, the wish and what the calendar can do
  await w.ask('Who is Quittenbart?');
  await does('app-open', { id: PLAIN, lang: 'en' }); await shows(/ready/); await touch(); await shows(/Listening/); await does('app-sound', { s: v.id, hear: v.hear, sound: sound().toString('base64') }); await shows(/has a mistake/); await does('app-close', { s: v.id });
  for (const [route, body] of [['own-apps-change', { id: ONE, request: 'make it larger' }], ['own-apps-repair', { id: ONE }], ['own-apps-repair', { id: PLAIN }]]) {
    const n = builds.asked.length; assert.ok((await w.post(`pc/${route}`, body, pc)).status === 200, route);
    for (const end = Date.now() + 15000; builds.asked.length === n || (await w.get('pc/own-apps', pc)).json.jobs.some((j) => j.state === 'building');) { assert.ok(Date.now() < end, route); await new Promise((r) => { setTimeout(r, 20); }); }
  }
  const got = JSON.stringify(builds.asked); for (const there of ['make it larger', 'Correct the mistake', 'does = [', 'calendar', 'find-tasks']) assert.ok(got.includes(there), there);
  for (const m of [...all, 'Quittenbart']) assert.ok(!builds.got(m), `${m} went to the service that builds`); assert.ok(!got.includes('private-0123456789') && !got.includes(notes.address) && !builds.got(KEY), 'nor an address or a key of what is connected'); assert.deepEqual(notes.calls, [], 'and nothing was asked of the service for it');

  // the yes taken back: it has to ask again, and looks at nothing before
  await w.post('pc/glassapp-deny', { id: ONE, connector: 'calendar' }, pc); await letGo(); await does('app-open', { id: ONE, lang: 'en' }); await shows(/ready/); await touch('down'); await shows(/wants to look/); assert.equal(calendar.asked, 2); await touch(); await shows(/found/); assert.equal(calendar.asked, 3);
  // another app sees nothing of it, and what that one keeps goes with the button
  await does('app-open', { id: TWO, lang: 'en' }); await shows(/ready with nothing/); await listens(); await does('app-close', { s: v.id });
  assert.ok(w.files(HEARD).includes(`apps/${TWO}/data.json`)); await w.post('pc/glassapp-forget', { id: TWO }, pc); assert.deepEqual(w.files(HEARD), own.in);
  await w.post('pc/connect-remove', { id: 'calendar' }, pc); for (const m of all) assert.deepEqual(w.files(m), [], `${m} after Disconnect`);
  assert.deepEqual((await w.get('do/app-reminders')).json, { reminders: [], home: null });
  for (const m of [HEARD, SAID, FOUND]) w.stays(m, { ...own, in: [...own.in, `apps/${TWO}/data.json`] }); w.stays(SHOWN, { ...own, in: [], model: false });
});

// A real breach, found 2026-12-22: runner.mjs, sourceGone, knows an app only by its yes, and that has been taken back.
test('Disconnect also takes what an app kept whose yes was taken back before', { todo: 'the app is not found any more once its yes is gone (glassapps/runner.mjs, sourceGone)' }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'promise-apps-')), store = makeGlassStore(dir), list = [{ id: 'mine', name: 'Mine', kind: 'calendar', made: 1 }]; let removed = null;
  const connectors = { list: () => list, find: () => list, tools: async () => [{ name: 'events', reads: true, on: true }], call: async () => ({ data: 'Kranichfeld' }), onRemoved(f) { removed = f; } };
  const runner = makeRunner({ store, connectors: () => connectors }), ctx = { cfg: {}, script: async (x) => x, encrypted: true, mark: '' }; t.after(() => { runner.end(); fs.rmSync(dir, { recursive: true, force: true }); });
  const id = store.save('', { name: 'Probe', uses: [{ connector: 'calendar', tools: ['events'] }], stays: false }, "app({ async start(g) { g.show('wait'); g.save('k', await g.use('calendar', 'events')); g.show('read'); } });");
  await runner.watchSources(); let { view } = await runner.open(id, { ctx });
  const till = async (re) => { for (const end = Date.now() + 15000; !re.test(view.lines.join('\n')); view = await runner.look(view.id, -1, ctx)) { assert.ok(Date.now() < end, view.lines.join('\n')); await new Promise((r) => { setTimeout(r, 20); }); } };
  await till(/wants to look/); view = await runner.touch(view.id, { what: 'tap', n: view.n, seen: 5000 }, ctx); await till(/read/); runner.close(view.id); assert.deepEqual(store.kept(id), { k: 'Kranichfeld' });
  store.allow(id, { ...store.allowed(id), yes: [] });                              // what "Stop it using Mine" does
  list.length = 0; removed({ id: 'mine', made: 1 }); assert.deepEqual(store.kept(id), {});
});

const at = (day, h = 9, m = 0) => new Date(2026, 10, day, h, m), has = (kept, word) => JSON.stringify(kept).includes(word);
test('what the apps for work keep is what the table says, and what is too old goes when they are opened', async () => {
  // Time Plan: the plan it is on and the last one
  let kept = {}; for (const [day, says] of [[2, 'Wolkenspecht'], [3, 'Hagelzucker'], [4, 'Mondfalter']]) { const a = open('two-hour-plan', { kept, at: at(day), says: [says] }); await a.start(); await a.tap(); await a.tap(); await a.wait(5); assert.ok(has(kept, says)); }
  assert.ok(has(kept, 'Hagelzucker')); assert.ok(!has(kept, 'Wolkenspecht'), 'the plan before the last one is gone');
  // Work Time: a project that was taken off goes with the last of its times
  kept = { work: { projects: [{ id: 'p1', name: 'Wolkenspecht', off: true }, { id: 'p2', name: 'Hagelzucker' }], sel: 'p2', since: 0, seen: 0, stopped: 0, next: 2, days: { '2026-11-02': { p1: 3600000 } } } };
  await open('work-bars', { kept, at: at(30) }).start(); assert.ok(has(kept, 'Wolkenspecht') && has(kept, '2026-11-02'), 'four weeks later it is there');
  await open('work-bars', { kept, at: at(31) }).start(); assert.ok(!has(kept, 'Wolkenspecht') && !has(kept, '2026-11-02')); assert.ok(has(kept, 'Hagelzucker'), 'one on the list stays');
  // ... and with "finish" they go at once
  kept = {}; const ends = open('fair-talk', { kept, at: at(2), says: ['Wolkenspecht and Hagelzucker'] }); await ends.start(); for (let i = 0; i < 3; i += 1) await ends.tap(); await ends.wait(0.5); assert.ok(kept.meeting); await ends.tap(); await ends.up(); await ends.tap(); assert.equal(kept.meeting, null); assert.ok(has(kept.people, 'Wolkenspecht'));
  // Speaking Time: the names for 15 days, the times until the meeting is finished, or for two hours
  kept = {}; const talk = open('fair-talk', { kept, at: at(2), says: ['Wolkenspecht and Hagelzucker'] }); await talk.start(); await talk.tap(); await talk.tap(); await talk.tap(); await talk.wait(0.5); assert.ok(kept.meeting);
  await open('fair-talk', { kept, at: at(2, 10, 30) }).start(); assert.ok(kept.meeting, 'within two hours it goes on'); await open('fair-talk', { kept, at: at(2, 13) }).start(); assert.equal(kept.meeting, null);
  await open('fair-talk', { kept, at: at(17, 8) }).start(); assert.ok(has(kept, 'Wolkenspecht')); await open('fair-talk', { kept, at: at(17, 10) }).start(); assert.ok(!has(kept, 'Wolkenspecht') && !has(kept, 'Hagelzucker'));
  // Day Board: a card of your own until it is finished, and then until the next day it is opened
  kept = {}; const board = open('day-board', { kept, at: at(2), says: ['Wolkenspecht, Hagelzucker'] }); await board.start(); await board.tap(); await board.tap(); await board.tap(); await board.tap(); await board.wait(1); const [done, left] = ['done', ''].map((p) => kept.own.cards.find((c) => (c.pile === 'done') === (p === 'done'))?.text); assert.ok(done && left, JSON.stringify(kept));
  await open('day-board', { kept, at: at(9) }).start(); assert.ok(!has(kept, done)); assert.ok(has(kept, left)); assert.ok(Object.values(kept.week).every(Number.isInteger), 'how many were finished is a number');
  // ... of your to-do list only numbers
  kept = {}; const listed = open('day-board', { kept, at: at(2), use: async () => ({ todos: ['Wolkenspecht', 'Hagelzucker', 'Mondfalter', 'Quittenbart'].map((text, i) => ({ id: `entry-${text}`, text, due: i ? '' : '2026-11-02', done: false })) }) });
  await listed.start(); await listed.tap(); await listed.down(); await listed.wait(1); assert.ok(kept.piles.at.length && kept.piles.at.every(([mark]) => !/entry/.test(mark)), JSON.stringify(kept)); for (const word of ['Wolkenspecht', 'Hagelzucker', 'Mondfalter', 'Quittenbart']) assert.ok(!has(kept, word), `${word} of the list was written down`);
  // My Week: nothing
  kept = {}; const week = open('my-week', { kept, at: at(2), use: async () => ({ events: [{ title: 'Wolkenspecht', start: +at(2, 11), end: +at(2, 12), allDay: false, where: 'Mondfalter', day: '2026-11-02', time: '11:00', until: '12:00' }] }) });
  await week.start(); for (const does of ['tap', 'down', 'up', 'tap']) await week[does](); await week.wait(1); assert.ok(week.used.length, 'it did look'); assert.deepEqual(kept, {});
  // Next Meeting: two lines for each name, the name only as a number, and sixty names
  kept = {}; const meeting = (title) => async () => ({ events: [{ title, start: +at(2, 9, 5), end: +at(2, 10), allDay: false, where: '' }] });
  const next = open('next-meeting', { kept, at: at(2), says: ['Mondfalter', 'Quittenbart', 'Nebelkerze'], use: meeting('Wolkenspecht') }); await next.start(); for (let i = 0; i < 3; i += 1) { await next.tap(); await next.tap(); }
  assert.ok(!has(kept, 'Wolkenspecht') && !has(kept, 'Mondfalter')); assert.ok(has(kept, 'Quittenbart') && has(kept, 'Nebelkerze'));
  for (let i = 0; i < 60; i += 1) { const a = open('next-meeting', { kept, at: new Date(+at(2) + (i + 1) * 1000), says: ['a line'], use: meeting(`Meeting ${String.fromCharCode(65 + i % 26)}${'xyz'[Math.floor(i / 26)]}`) }); await a.start(); await a.tap(); await a.tap(); }
  assert.equal(Object.keys(kept.notes).length, 60); assert.ok(!has(kept, 'Nebelkerze'), 'sixty newer names have come');
});
