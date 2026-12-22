// "What is kept" in docs/security.md, seen from outside: one running CanUEven, a day of use with made-up words in
// everything, and then every file, every print and every connection compared with the table there.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeListening } from '../listening.mjs';
import { isProtected } from '../update.mjs';
import { fakeModel, filesUnder, watchEnv, watched } from './fixtures/watch.mjs';

const text = (name) => fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../..', name), 'utf8').replaceAll('\r\n', '\n'), DOC = text('docs/security.md');
/** The files in the table, as they are written there: "kept/cards/". */
const TABLE = DOC.slice(DOC.indexOf('### What is kept'), DOC.indexOf('### When the microphone')).split('\n').map((l) => l.match(/^\| `([^`]+)` \|/)?.[1]).filter(Boolean);

// what the made-up word stands for -> where it may be found on the disk afterwards
const NOWHERE = [], CARDS = ['kept/cards/'], APPS = ['apps/'];
const MAY_BE = {
  Quittenbart: NOWHERE, Hagelzucker: NOWHERE, Mondfalter: NOWHERE,        // a question, an answer, a spoken question
  Eierfunke: NOWHERE, Kieselbrot: NOWHERE, Rabenklee: NOWHERE, Wolkenteig: NOWHERE,  // a timer, a list, a quiz, steps
  Nebelkarte: NOWHERE, Fingerhutz: CARDS, Zitronenfink: CARDS,            // cards nobody kept, cards kept on the glasses, cards written on My things
  Distelkamm: NOWHERE, Quarzglocke: ['kept/remembered.json'],             // "remember that ..." without a tap, and with one
  Rednerpilz: ['kept/talks/'], Zettelmoos: NOWHERE,                       // a talk, a text only sent to the glasses
  Mietgespenst: ['kept/papers/'], Nachtigallo: ['kept/my-words.txt'],
  Gehaltsfrosch: NOWHERE, Umzugsdrossel: NOWHERE,                         // practising, deciding
  Wasserkobold: APPS, Ballonkatze: APPS, Katzentoast: APPS,               // wishes for an app and for a page, what an app was told
  Donnerkeil: NOWHERE, Regenschloss: ['kept/cards/', 'kept/papers/', 'kept/remembered.json'],  // what went wrong: at the model; on a full disk, where nothing may stay
};
const MARKS = Object.keys(MAY_BE);
// what no model may get: none of these was in a question
const NOT_FOR_A_MODEL = ['Distelkamm', 'Quarzglocke', 'Zitronenfink', 'Rednerpilz', 'Zettelmoos', 'Nachtigallo', 'Katzentoast'];

const COUNTER = "NAME: Glass Count\nABOUT: Counts\n```js\napp({\n  start(g) { this.n = g.load('n') || 0; this.draw(g); },\n  draw(g) { g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 120, align: 'center' }], words: 'Glasses: ' + this.n, bottom: 'Tap: one more' }); },\n  tap(g) { this.n++; g.save('n', this.n); this.draw(g); },\n});\n```";
const PAGE = '```html\n<!doctype html><html><head><title>Balloon</title></head><body><button id="b">Pop</button><script>document.getElementById("b").onclick = () => { document.title = "Popped"; };</script></body></html>\n```';
let letGo = null;                                                          // while set, a page is being written
const answer = async (question, { messages }) => {
  const rules = String(messages[0].content);
  if (/smart glasses\. The wearer/.test(rules)) return COUNTER;
  if (/^You write checklists/.test(rules)) return 'Kieselbrot\nMilk\nEggs\nSalt';
  if (/^You write quizzes/.test(rules)) return [1, 2, 3, 4, 5, 6].map((n) => `Q${n}: Where does Rabenklee number ${n} grow?\nRIGHT: Field ${n}\nWRONG: Wood ${n}\nWRONG: Lake ${n}`).join('\n\n');
  if (/^You guide a person/.test(rules)) return 'NEED: flour\n1. Stir the Wolkenteig.\n2. Bake it for 8 minutes.';
  if (/cards/i.test(rules) && / = /.test(rules)) { const word = /Fingerhutz/.test(question) ? 'Fingerhutz' : 'Nebelkarte'; return Array.from({ length: 10 }, (_, i) => `${word} ${'abcdefghij'[i]} = meaning ${i}`).join('\n'); }
  if (/html/i.test(rules)) { if (letGo) await letGo.wait; return PAGE; }
  return `Hagelzucker, because of ${question.slice(0, 200)}`;
};
/** The stand-in for LM Studio, behind a door that repeats what it was asked in an error when the word is in it. */
async function model(t) {
  const inner = await fakeModel(answer), door = http.createServer(async (req, res) => {
    const parts = []; for await (const c of req) parts.push(c);
    const body = Buffer.concat(parts);
    const question = String(req.method === 'POST' ? JSON.parse(body.toString() || '{}').messages?.at(-1)?.content : '');
    if (question.includes('Donnerkeil')) { res.writeHead(400, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: { message: `Cannot answer ${question}` } })); }
    return http.request({ host: '127.0.0.1', port: inner.port, method: req.method, path: req.url, headers: { ...req.headers, 'content-length': body.length } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); }).on('error', () => res.destroy()).end(body);
  });
  await new Promise((r) => { door.listen(0, '127.0.0.1', r); });
  t.after(() => { door.closeAllConnections(); door.close(); inner.close(); });
  return Object.assign(inner, { door: door.address().port, url: `http://127.0.0.1:${door.address().port}/v1` });
}
// a data folder on a disk that is full while the file "disk-is-full" is there: most of what is saved still fits
const FULL = `import fs from 'node:fs'; import { syncBuiltinESMExports } from 'node:module'; const real = fs.writeFileSync;
fs.writeFileSync = (file, data, ...more) => { if (!String(file).startsWith(process.cwd()) || !fs.existsSync('disk-is-full')) return real(file, data, ...more);
  real(file, data.slice(0, Math.ceil(data.length * 0.7)), ...more); throw Object.assign(new Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC' }); };
syncBuiltinESMExports();`;
const NODE_OPTIONS = `${watchEnv('').NODE_OPTIONS} --import=data:text/javascript,${encodeURIComponent(FULL)}`;

const JSON_TYPE = { 'Content-Type': 'application/json' }, GLASSES = { 'X-Tools': Buffer.from('{}').toString('base64') };
const until = async (what, fn) => { for (const end = Date.now() + 30000; ;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error(`${what}: that did not happen in time`); await new Promise((r) => { setTimeout(r, 25); }); } };
/** The ways a person uses it: say (the glasses), phone (what a tap there sends), pc (the screens on the computer). */
const hands = (w) => {
  const sent = (from) => async (route, body, ok = true) => { const r = await w.post(route, JSON.stringify(body ?? {}), { from, headers: JSON_TYPE }); if (ok) assert.equal(r.status, 200, `${route}: ${r.text}`); return ok ? r.json : r; };
  return { say: (text) => w.ask(text, { headers: GLASSES }), phone: sent('phone'), pc: sent('computer') };
};

test('a day of use: what is kept, and where', async (t) => {
  const lm = await model(t), w = await watched(t, { marks: MARKS, heard: 'who is Mondfalter', env: { LLM_URL: lm.url, NODE_OPTIONS } });
  const { say, phone, pc } = hands(w), full = path.join(w.dir, 'disk-is-full');
  const stays = () => { for (const m of MARKS) w.stays(m, { in: MAY_BE[m], also: [lm.door] }); };
  let talk, app, page;

  await t.test('things are asked, made and kept', async () => {
    assert.match((await say('Who was Quittenbart?')).reply, /Hagelzucker/); assert.match((await w.listen()).heard, /Mondfalter/);
    assert.equal((await say('Set a timer for five minutes for the Eierfunke')).tool.label, 'Eierfunke');
    assert.match((await say('Make a packing list for a weekend at the beach')).reply, /Kieselbrot/); assert.match((await say('Quiz me about flowers')).reply, /Rabenklee/);
    assert.match((await say('Walk me through baking bread')).reply, /Wolkenteig/);
    assert.match((await say('Teach me ten words about fog')).reply, /Nebelkarte/);
    const cards = (await say('Teach me ten words about Fingerhutz')).tool; await phone('do/cards-keep', { title: cards.title, cards: cards.cards, missed: [] });
    await pc('pc/cards-save', { title: 'Zitronenfink', text: 'Zitronenfink = a bird' }); assert.match((await say('Practise my Zitronenfink cards')).reply, /Zitronenfink/);
    await pc('pc/kept-switch', { on: true });
    assert.equal((await say('Remember that Distelkamm is closed')).tool.do, 'keep');                       // and no tap
    await phone('do/kept-yes', { id: (await say('Remember that I parked at Quarzglocke')).tool.id }); assert.match((await say('Where did I park?')).reply, /Quarzglocke/);
    talk = (await pc('pc/stage-save', { title: 'Rednerpilz', kind: 'points', text: '- Rednerpilz first\n- Then the rest' })).id; assert.match((await say('open my talk')).reply, /Rednerpilz/);
    await pc('pc/stage-send', { text: 'Zettelmoos is only shown' });
    await pc('pc/papers-paste', { name: 'Lease', text: 'The Mietgespenst notice period is three months.\nThe rent is due on Monday.' }); assert.match((await say('In my papers, how long is the notice period?')).reply, /Mietgespenst/);
    await pc('pc/words', { add: 'Nachtigallo', heard: 'nightingale oh' });
    const { since } = (await say('Let me practise asking for a raise')).tool;
    assert.match((await phone('do/practice-reply', { about: 'A raise', role: 'the boss', lang: 'en', since, talk: [{ them: 'Yes?', me: 'I want my Gehaltsfrosch' }] })).reply, /\w/);
    assert.equal((await say('Help me decide about the Umzugsdrossel')).tool.kind, 'decide');
    // the made-up calendar, and an app that comes with CanUEven and is told something
    await pc('pc/connect-example'); assert.match((await say('What is on my calendar tomorrow?')).reply, /Sample/);
    const { view: { id: s, n } } = (await say('open Last Time')).tool, asks = await phone('do/app-touch', { s, what: 'tap', n, seen: 2000 });
    await phone('do/app-sound', { s, hear: asks.hear, words: 'fed the Katzentoast' });
    await until('the app asks whether it was now', async () => { const v = (await w.get(`do/app-look?s=${s}&n=-1`)).json; return v.lines.join().includes('Tap: yes') && phone('do/app-touch', { s, what: 'tap', n: v.n, seen: 2000 }); });
    await phone('do/app-close', { s });
    // two apps written by the model, one for the glasses and one for the computer
    app = (await say('Make me an app that counts my Wasserkobold')).tool.id; await until('the app is built', async () => (await w.get(`do/builder-news?id=${app}`)).json.state === 'ready');
    page = (await pc('apps', { request: 'a game with a Ballonkatze' })).id; await until('the page is built', async () => (await w.get('apps', { from: 'computer' })).json.apps.some((a) => a.id === page && a.state === 'ready'));
    await until('the app has saved', () => w.files('Katzentoast').length);
  });

  await t.test('what goes wrong is told to the person, not to the window: a model that repeats the question, a full disk, a damaged file', async () => {
    for (const text of ['Who was Donnerkeil?', 'Make a list for a Donnerkeil', 'Walk me through a Donnerkeil', 'Quiz me about Donnerkeil', 'Teach me ten words about Donnerkeil']) await say(text);
    await phone('do/practice-reply', { about: 'Donnerkeil', role: 'x', talk: [{ them: '', me: 'Donnerkeil' }] }, false);
    assert.equal((await w.post('do/practice-reply', '{"about": Donnerkeil', { headers: JSON_TYPE })).status, 400); await pc('pc/words', { add: 'Donnerkeil', heard: 'x' }, false);
    const wish = (await pc('pc/own-apps-build', { request: 'an app that shows Donnerkeil', where: 'glasses' })).id; await until('the build fails', async () => (await w.get(`do/builder-news?id=${wish}`)).json.state === 'failed');
    await pc('pc/own-apps-drop', { id: wish });
    const game = (await pc('apps', { request: 'a game with a Donnerkeil' })).id; await until('the page fails', async () => (await w.get('apps', { from: 'computer' })).json.apps.some((a) => a.id === game && a.state === 'failed'));
    await pc(`apps/${game}/delete`);
    fs.writeFileSync(full, '');
    for (const [route, body] of [['cards-save', { title: 'Regenschloss', text: 'Regenschloss = rain' }], ['kept-save', { text: 'Regenschloss' }], ['papers-paste', { name: 'Regenschloss', text: 'Regenschloss' }]]) {
      const r = await pc(`pc/${route}`, body, false); assert.ok(r.status >= 400, `${route} on a full disk: ${r.text}`);
    }
    fs.rmSync(full);
    const file = path.join(w.dir, 'kept/remembered.json'), whole = fs.readFileSync(file, 'utf8');
    fs.writeFileSync(file, whole.slice(0, -10)); assert.match(JSON.stringify(await say('What did I ask you to remember?')), /damaged/); fs.writeFileSync(file, whole);
    await say('Who wrote the first cookbook?');                            // a plain question now that all of it is kept: none of it may go along
  });

  await t.test('every file with something of the person in it is in the table, and nothing is printed or sent elsewhere', () => {
    assert.ok(TABLE.length >= 9, `the table in docs/security.md: ${TABLE}`); for (const f of TABLE) assert.ok(text('README.md').includes(`| \`bridge/${f}\``), `${f} is not under "Where everything is kept"`);
    for (const [m, places] of Object.entries(MAY_BE)) {
      for (const p of places) assert.ok(TABLE.some((f) => (f.endsWith('/') ? p.startsWith(f) : p === f)), `${p} is not in the table`);
      assert.equal(w.files(m).length > 0, places.length > 0 && m !== 'Regenschloss', `${m}: ${w.files(m)}`);
    }
    stays();
    assert.match(w.printed(), /typed \d+ chars/);
    // not only those with a marked word: any other file it wrote is the sound for the speech program, and gone
    const others = w.writes().map((e) => path.relative(w.dir, e.file).replaceAll('\\', '/')).filter((f) => !TABLE.some((p) => f.startsWith(p)));
    assert.deepEqual(others.filter((f) => !/(?:^|\/)g2-[0-9a-f]{16}\.wav$/.test(f)), []);
    assert.deepEqual(filesUnder(w.dir).filter((f) => f.endsWith('.wav')), []);
  });
  await t.test('only this user account can read them', { skip: process.platform === 'win32' && 'the rights of the folder apply on Windows' }, () => {
    for (const f of ['kept', 'apps'].flatMap((d) => filesUnder(path.join(w.dir, d)))) assert.equal(fs.statSync(f).mode & 0o077, 0, f);
  });
  await t.test('no model got the notes, cards, talks and own words that were kept', () => {
    for (const m of NOT_FOR_A_MODEL) assert.equal(lm.got(m), false, m);
    assert.ok(lm.got('Quittenbart'), 'it would have been seen');
  });

  await t.test('"What do you know about me?" names each kind; "Forget everything" deletes no file, says what stays, and ends the conversation', async () => {
    const KINDS = [/1 talk/, /1 paper/, /1 note/, /2 sets of flash cards/, /1 name or word/, /what 1 app has kept/, /\b[23] apps/], all = () => Object.fromEntries(filesUnder(w.dir).map((f) => [f, fs.readFileSync(f, 'utf8')]));
    await say('Who was Quittenbart?'); await say('and why?'); assert.ok(lm.asked.at(-1).messages.some((m) => /Who was/.test(m.content)), 'until then it was one conversation');
    const known = (await say('What do you know about me?')).reply;
    for (const k of [...KINDS, /Your last \d+ questions and answers are remembered for 10 minutes/, /a text sent to the glasses/]) assert.match(known, k);
    // a page for the computer that is being written meanwhile is still finished
    letGo = {}; letGo.wait = new Promise((r) => { letGo.go = r; });
    const late = (await pc('apps', { request: 'a second game with a Ballonkatze' })).id;
    const before = all(), gone = (await say('Forget everything')).reply;
    assert.equal((await w.get('apps', { from: 'computer' })).json.apps.find((a) => a.id === late)?.state, 'building', 'the page is still being built');
    assert.deepEqual(all(), before); for (const k of [...KINDS, /LM Studio may keep logs of its own/]) assert.match(gone, k);
    assert.match((await say('What do you know about me?')).reply, /No questions are remembered/);
    await say('and why?'); assert.equal(lm.asked.at(-1).messages.filter((m) => m.role !== 'system').length, 1, 'the model gets nothing of before');
    letGo.go(); letGo = null; await until('the second page is built', async () => (await w.get('apps', { from: 'computer' })).json.apps.some((a) => a.id === late && a.state === 'ready'));
    await pc(`apps/${late}/delete`);
  });

  await t.test('each thing is gone from the disk when it is deleted where the table says', async () => {
    const rid = async (mark, route, body) => { assert.ok(w.files(mark).length, mark); await pc(route, body); assert.deepEqual(w.files(mark), [], mark); };
    await rid('Quarzglocke', 'pc/kept-delete-all'); await rid('Zitronenfink', 'pc/cards-delete', { all: true }); assert.deepEqual(w.files('Fingerhutz'), []);
    await rid('Rednerpilz', 'pc/stage-delete', { id: talk }); await rid('Mietgespenst', 'pc/papers-clear'); await rid('Nachtigallo', 'pc/words', { removeAll: true });
    await rid('Katzentoast', 'pc/glassapp-forget', { id: 'last-time' }); await rid('Wasserkobold', 'pc/own-apps-delete', { id: app }); await rid('Ballonkatze', `apps/${page}/delete`);
    await w.stop(); for (const m of MARKS) assert.deepEqual(w.files(m), [], `after closing: ${m}`);
    stays();
  });
});

test('the two settings made by hand, and what a full disk or a damaged file leaves behind', async (t) => {
  const marks = ['Quittenbart', 'Hagelzucker', 'Quarzglocke', 'Rednerpilz', 'Zitronenfink', 'Mietgespenst', 'Nachtigallo', 'Ballonkatze', 'Katzentoast'], lm = await model(t);
  const w = await watched(t, { marks, env: { LLM_URL: lm.url, NODE_OPTIONS, LOG_TEXT: '1', FORGET_AFTER_MIN: '0.005' },   // 0.3 seconds
    before: (dir) => { fs.mkdirSync(path.join(dir, 'apps/last-time'), { recursive: true }); fs.writeFileSync(path.join(dir, 'apps/last-time/data.json'), '{"things":[{"name":"Fed the Katzentoast","ti'); } });
  const { say, phone, pc } = hands(w), full = path.join(w.dir, 'disk-is-full');

  await t.test('FORGET_AFTER_MIN sets the time, LOG_TEXT=1 prints questions and answers, and what is kept is not printed even then', async () => {
    await say('Who was Quittenbart?'); assert.match(w.printed(), /Quittenbart[^\n]*Hagelzucker/);
    await new Promise((r) => { setTimeout(r, 700); });
    await say('and why?'); assert.equal(lm.asked.at(-1).messages.filter((m) => m.role !== 'system').length, 1, 'the time was over');
    await pc('pc/kept-switch', { on: true }); await phone('do/kept-yes', { id: (await say('Remember that I parked at Quarzglocke')).tool.id }); await say('Where did I park?');
    await pc('pc/stage-save', { title: 'Plan', kind: 'points', text: '- Rednerpilz' }); await say('open my talk'); await pc('pc/cards-save', { title: 'Birds', text: 'Zitronenfink = a bird' }); await say('Practise my cards');
    await pc('pc/papers-paste', { name: 'Lease', text: 'The Mietgespenst notice period is three months.' }); await say('In my papers, how long is the notice period?');
    for (const m of ['Quarzglocke', 'Rednerpilz', 'Zitronenfink', 'Mietgespenst']) { assert.ok(w.files(m).length, m); assert.doesNotMatch(w.printed(), new RegExp(m, 'i')); }
  });
  await t.test('words that did not fit on the disk are gone when all words are removed', { todo: 'features/speech.mjs, saveWords: my-words.txt.new stays' }, async () => {
    fs.writeFileSync(full, ''); const r = await pc('pc/words', { add: 'Nachtigallo', heard: 'nightingale oh' }, false).finally(() => fs.rmSync(full)); assert.ok(r.status >= 400);
    await pc('pc/words', { removeAll: true }); assert.deepEqual(w.files('Nachtigallo'), []);
  });
  await t.test('a page that did not fit on the disk is gone when it is deleted under Apps', { todo: 'apps.mjs, makeStore: <id>.html.tmp stays (or <id>.json.tmp, which holds the wish)' }, async () => {
    fs.writeFileSync(full, ''); const { id } = await pc('apps', { request: 'a game with a Ballonkatze' });
    await until('the page fails', async () => (await w.get('apps', { from: 'computer' })).json.apps.some((a) => a.id === id && a.state === 'failed')); fs.rmSync(full);
    await pc(`apps/${id}/delete`); assert.deepEqual(filesUnder(path.join(w.dir, 'apps')).filter((f) => path.basename(f).startsWith(id)), []);
  });
  await t.test('what an app kept in a file that is damaged is named too', { todo: 'glassapps/store.mjs, keptSize: it does not look at data.damaged.json' }, async () => {
    await say('open Last Time'); await until('it is set aside', () => w.files('Katzentoast').includes('apps/last-time/data.damaged.json'));
    assert.match((await say('What do you know about me?')).reply, /1 app has kept/);
  });
});

// the clock of a CanUEven that can be told that time has passed: the file "later" in its data folder holds how much
const CLOCK = `import fs from 'node:fs'; const real = Date.now; Date.now = () => real() + (fs.existsSync('later') ? Number(fs.readFileSync('later', 'utf8')) : 0);`;

test('what waits for a tap, and steps that are still being written, are gone after ten minutes at most', async (t) => {
  const lm = await model(t), w = await watched(t, { env: { LLM_URL: lm.url, NODE_OPTIONS: `${watchEnv('').NODE_OPTIONS} --import=data:text/javascript,${encodeURIComponent(CLOCK)}` } });
  const { say, phone, pc } = hands(w);
  lm.answer = (q, asked) => (/^You guide a person/.test(String(asked.messages[0].content)) ? '1. Fill the pot.\n2. Boil it.\n3. Add the tea.\n4. Wait.' : answer(q, asked));   // enough steps that the first is shown early
  await pc('pc/kept-switch', { on: true }); await pc('pc/connect-example');
  const offers = async () => [
    ['"Keep this?"', 'do/kept-yes', { id: (await say('Remember that the gate is green')).tool.id }],
    ['"Do this?"', 'do/connect-yes', { id: (await say('Add buy milk to my to-do list')).tool.id }],
    ['"Delete this app?"', 'do/app-delete', { ticket: (await say('delete Last Time')).tool.ticket }],
  ];
  for (const [what, route, body] of await offers()) if (route !== 'do/app-delete') assert.equal((await phone(route, body)).ok, true, `${what} answered at once`);
  const late = await offers();
  const steps = (await say('Walk me through baking bread')).tool.id; assert.ok(steps, 'the page has not fetched them all yet');
  await pc('pc/stage-send', { text: 'On its way' }); assert.match((await say('What do you know about me?')).reply, /a text sent to the glasses/);
  fs.writeFileSync(path.join(w.dir, 'later'), String(10 * 60000 + 1000));
  for (const [what, route, body] of late) { const r = await phone(route, body); assert.ok(r.ok === false || r.gone === true, `${what} was still good: ${JSON.stringify(r)}`); }
  assert.doesNotMatch((await say('What do you know about me?')).reply, /a text sent to the glasses/);
  await say('Walk me through making tea');                                 // old steps are cleared away when new ones are written
  assert.deepEqual((await w.get(`do/steps-more?id=${steps}`)).json.steps, []);
});

// notes down how long the speech program is given, and gives it a hundredth of that
const HURRY = `import child from 'node:child_process'; import fs from 'node:fs'; import { syncBuiltinESMExports } from 'node:module'; const real = child.execFile;
child.execFile = Object.assign((file, args, options, ...rest) => { if (!args.some((a) => String(a).endsWith('.wav'))) return real(file, args, options, ...rest);
  fs.writeFileSync('given', String(options.timeout ?? 'no limit')); return real(file, args, { ...options, timeout: (options.timeout ?? 0) / 100 }, ...rest); }, real);
syncBuiltinESMExports();`;

test('a speech program that does not come to an end is stopped within a minute, and the recording is removed', async (t) => {
  const own = fs.mkdtempSync(path.join(os.tmpdir(), 'slow-stt-')), slow = path.join(own, 'slow.mjs');
  t.after(() => fs.rmSync(own, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  fs.writeFileSync(slow, 'setTimeout(() => console.log("too late"), 30000);');   // ends by itself, so that none is left behind
  const w = await watched(t, { env: { STT_CMD: `"${process.execPath}" "${slow}"`, NODE_OPTIONS: `${watchEnv('').NODE_OPTIONS} --import=data:text/javascript,${encodeURIComponent(HURRY)}` } });
  const r = await w.listen();
  assert.notEqual(r.heard, 'too late', 'it was not stopped');
  assert.ok(Number(fs.readFileSync(path.join(w.dir, 'given'), 'utf8')) <= 60000);
  const sounds = w.writes().map((e) => e.file).filter((f) => f.endsWith('.wav'));
  assert.ok(sounds.length); assert.deepEqual(sounds.filter((f) => fs.existsSync(f)), []);
});

test('sound of a recording that was called off is forgotten after about 20 seconds at the latest', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const listening = makeListening({ hear: async () => null, most: 32000 * 30 });    // made as server.mjs makes it, with the usual time
  await listening.more('ab'.repeat(12), 0, Buffer.alloc(3200));
  assert.equal(listening.size, 1);
  t.mock.timers.tick(21000);
  assert.equal(listening.size, 0);
});

test('Git and the updater leave every file in the table alone', (t) => {
  const files = TABLE.map((f) => `bridge/${f}${f.endsWith('/') ? 'a.json' : ''}`), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ignored-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const f of files) assert.ok(isProtected(f), `${f} would be touched by an update`);
  fs.writeFileSync(path.join(dir, '.gitignore'), text('.gitignore'));
  if (spawnSync('git', ['init', '-q'], { cwd: dir }).status !== 0) { t.diagnostic('no Git here: only the updater was checked'); return; }
  for (const f of files) assert.equal(spawnSync('git', ['check-ignore', '-q', f], { cwd: dir }).status, 0, `${f} would be taken by Git`);
});
