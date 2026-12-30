// The chat on the computer's screens (panel/chat.js) as a person uses it, on a page of stand-ins (fixtures/dom.mjs),
// against a stand-in for the computer that answers as the real routes do.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fakePage } from './fixtures/dom.mjs';
import { freePort } from './fixtures/port.mjs';
import { timeText } from '../glasses/text.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), at = (file) => path.join(root, file);
const FILES = ['chat.js', 'chat-places.js', 'chat-words.js', 'chat-style.js'];

let startChat, PLACES, show, WORDS, server, base;
before(async () => {
  const load = (file) => import(pathToFileURL(at(`panel/${file}`)).href);
  ({ startChat } = await load('chat.js')); ({ PLACES, show } = await load('chat-places.js')); ({ WORDS } = await load('chat-words.js'));
  const port = await freePort();
  server = http.createServer(answer);
  await new Promise((r) => { server.listen(port, '127.0.0.1', r); });
  base = `http://127.0.0.1:${port}/k/made-up/`;
});
after(() => { server?.closeAllConnections(); server?.close(); });

// ---- the stand-in computer ----
let computer;
const fresh = () => ({ lines: [], work: [], state: { ai: 'here', company: '', step: 'daily' }, until: 0, asked: [], says: {}, does: {} });
function answer(req, res) {
  let sent = '';
  req.on('data', (part) => { sent += part; });
  req.on('end', () => {
    const route = req.url.replace('/k/made-up/', ''), body = sent ? JSON.parse(sent) : undefined, c = computer;
    c.asked.push([`${req.method} ${route}`, body]);
    const json = (code, what) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(what)); };
    const view = () => ({ lines: c.lines, work: c.work, state: c.state, until: c.until });
    if (route === 'chat') return json(200, view());
    if (route === 'chat/forget') { c.lines = []; c.until = 0; return json(200, view()); }
    if (route === 'chat/say') {
      const say = c.says[body.text];
      if (!say) return json(409, { error: 'One sentence is still at work.' });
      res.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
      for (const words of say.words ?? []) res.write(`${JSON.stringify({ t: 'words', text: words })}\n`);
      if (say.waits) return undefined;                                  // until the page breaks off
      if (say.drops) return setTimeout(() => res.destroy(), 20);       // CanUEven is closed in the middle
      if (say.error) return res.end(`${JSON.stringify({ t: 'error', error: say.error })}\n`);
      const line = { said: body.text, ...say.line };
      c.lines.push(line);
      return res.end(`${JSON.stringify({ t: 'line', line })}\n`);
    }
    const reply = c.does[route]?.(body);
    if (!reply) return json(409, { error: 'It is not so.' });
    c.lines.push(reply);
    return json(200, { line: reply });
  });
}

const until = async (what, why = String(what)) => { for (let i = 0; i < 600; i++) { if (what()) return; await new Promise((r) => { setTimeout(r, 5); }); } assert.fail(`never came: ${why}`); };
const rest = () => new Promise((r) => { setTimeout(r, 60); });

/** A page with a menu, a screen and the chat at its foot. */
async function screen(t, { lang = 'en', on = 'home', places = [] } = {}) {
  const was = { document: globalThis.document, fetch: globalThis.fetch }, page = fakePage(), real = was.fetch;
  const body = page.createElement('body'), menu = page.createElement('nav'), main = page.createElement('main'), host = page.createElement('div'), heard = {};
  body.append(menu, main, host);
  Object.assign(page, { body, head: page.createElement('head'), querySelector: (s) => body.querySelector(s), addEventListener: (type, run) => { (heard[type] ??= []).push(run); }, removeEventListener: (type, run) => { heard[type] = (heard[type] ?? []).filter((x) => x !== run); } });
  globalThis.document = page;
  globalThis.fetch = (route, init) => real(new URL(route, base), init);
  computer = fresh();
  const marks = {};
  for (const name of places) { marks[name] = page.createElement('div'); marks[name].dataset.place = name; main.append(marks[name]); }
  const s = { page, body, main, menu, host, marks, at: { screen: on }, went: [], tools: [], confirmed: [], changed: 0, yes: true, lang, computer, answers: [] };
  const shown = () => host.querySelectorAll('button, p, span, h1').filter((e) => page.seen(e, host));
  Object.assign(s, {
    start: async () => {
      s.chat = startChat({ host, go: (to, more) => { s.went.push([to, more]); s.at = { screen: to, ...more }; if (s.pageLooks) s.chat.look(); }, at: () => s.at, language: () => s.lang, answered: (said, text) => s.answers.push([said, text]), tool: async (x) => { s.tools.push(x); await null; return true; }, shows: (words) => s.onScreen === words, confirm: async (x) => { s.confirmed.push(x); return s.yes; }, changed: () => { s.changed += 1; } });
      s.field = host.querySelector('input');
      s.send = host.querySelector('.chat-field button');
      await until(() => computer.asked.some(([a]) => a === 'GET chat')); await rest();
    },
    button: (words) => shown().find((e) => e.tag === 'button' && e.textContent === words),
    buttons: () => shown().filter((e) => e.tag === 'button' && !e.parentElement.className.includes('chat-field')).map((e) => e.textContent),
    text: () => { const read = (e) => (e.hidden || e.className === 'chat-read' ? '' : e.words + e.children.map(read).join('\n')); return read(host); },
    big: () => host.querySelector('.chat-big')?.textContent ?? '',
    type: (words) => { s.field.value = words; s.field.say('input'); },
    enter: (more) => s.field.say('keydown', { key: 'Enter', ...more }),
    say: async (words) => { s.type(words); s.enter(); await until(() => computer.asked.some(([a, b]) => a === 'POST chat/say' && b.text === words)); },
    said: () => computer.asked.filter(([a]) => a.startsWith('POST')),
    pointer: (target) => { for (const run of heard.pointerdown ?? []) run({ target }); },
    click: (target) => { for (const run of heard.click ?? []) run({ target }); },
  });
  t.after(() => { s.chat?.close(); Object.assign(globalThis, was); });
  return s;
}

for (const [name, tool, opens] of [['a long answer opens the conversation', undefined, true], ['one that the display on the page shows too does not: "forget everything" would end on an empty page', { kind: 'forgotten' }, false]]) test(name, async (t) => {
  const s = await screen(t), was = globalThis.getComputedStyle, make = s.page.createElement;
  t.after(() => { globalThis.getComputedStyle = was; }); globalThis.getComputedStyle = () => ({ lineHeight: '20px' });
  s.page.createElement = (tag) => Object.defineProperty(make(tag), 'offsetHeight', { configurable: true, get: () => 200 });
  await s.start(); computer.says['forget everything'] = { line: { id: 'l1', text: 'Everything is forgotten.', ...(tool ? { tool } : {}) } };
  await s.say('forget everything'); await until(() => /forgotten/.test(s.text())); await rest();
  assert.equal(/This conversation/.test(s.text()), opens, s.text());
});

for (const [name, top, moves] of [['a long answer that opens the conversation is read from its beginning', -900, [['li', 'start']]], ['one that fits into the window stands at the foot', 300, []]]) test(name, async (t) => {
  const s = await screen(t), was = globalThis.getComputedStyle, make = s.page.createElement, went = [];
  t.after(() => { globalThis.getComputedStyle = was; }); globalThis.getComputedStyle = () => ({ lineHeight: '20px' });
  s.page.createElement = (tag) => Object.assign(Object.defineProperty(make(tag), 'offsetHeight', { configurable: true, get: () => 200 }), { getBoundingClientRect: () => ({ top }), scrollIntoView: (how) => went.push([tag, how.block]) });
  await s.start(); computer.says.story = { line: { id: 'l1', text: 'A long story.' } };
  await s.say('story'); await until(() => /This conversation/.test(s.text())); await rest(); assert.deepEqual(went, moves);
});

test('one field and one button: grey while empty, blue with words, and three sentences on Home only', async (t) => {
  const s = await screen(t); await s.start();
  assert.equal(s.field.placeholder, 'What do you need?'); assert.equal(s.send.textContent, 'Send'); assert.equal(s.send.className.includes('chat-next'), false);
  assert.deepEqual(s.buttons(), ['What can my glasses do?', 'Connect my calendar', 'Make me an app that counts my push-ups']);
  computer.state = { ...computer.state, calendar: true }; await s.chat.look(); assert.equal(s.buttons()[1], 'What do I have today?', 'connected already');
  s.type('hello'); assert.ok(s.send.className.includes('chat-next')); assert.ok(s.body.className.includes('chat-typing'));
  s.type(''); assert.equal(s.body.className.includes('chat-typing'), false);
  for (const [on, hint] of [['apps', 'What do you need?'], ['settings', 'What should change?'], ['things', 'What do you need?']]) {
    s.at = { screen: on }; await s.chat.look(); assert.equal(s.field.placeholder, hint); assert.deepEqual(s.buttons(), []);
  }
  s.at = { screen: 'apps', app: 'pushups' }; await s.chat.look(); assert.equal(s.field.placeholder, 'What should be different?');
  s.at = { screen: 'home' }; computer.state = { ai: 'none', company: '', step: 'choose' }; await s.chat.look();
  assert.equal(s.field.placeholder, 'Ask about setting up'); assert.equal(s.buttons()[0], 'What is LM Studio?');
  computer.state = { ai: 'here', company: '', step: 'connect' }; await s.chat.look(); assert.equal(s.buttons()[0], 'Nothing happens after I scan');
  assert.equal(s.page.head.children.filter((e) => e.tag === 'style').length, 1);
});

test('what was done stays said when the place it names does not come', async (t) => {
  const s = await screen(t); await s.start();
  computer.says['stop using Claude'] = { line: { id: 'l1', text: 'Questions stay on this computer now.', show: { place: 'home.choose' }, ran: true } };
  await s.say('stop using Claude'); await new Promise((r) => { setTimeout(r, 1900); });
  assert.match(s.text(), /Questions stay on this computer now/); assert.doesNotMatch(s.host.querySelector('.chat-read').textContent, /not on the screen/);
});

test('Apps keeps its own field for a wish beside the chat, whoever builds', async () => {
  const { STYLE } = await import(pathToFileURL(at('panel/chat-style.js')).href);
  assert.doesNotMatch(STYLE, /#wish|#app-want|#app-ideas|chat-cloud-build/);
});

test('a sentence: what is sent, the words as they come, the place opened and marked, and Take back', async (t) => {
  const s = await screen(t, { places: ['hearing.language'] }); await s.start();
  computer.says['Only listen for Mandarin'] = { words: ['Questions'], line: { id: 'l3', text: 'Questions are heard in Mandarin only.', show: { place: 'hearing.language' }, back: true } };
  computer.does['chat/back'] = (b) => ({ id: 'l4', said: '', text: `Both are heard again (${b.id}).` });
  s.type('Only listen for Mandarin'); s.send.press();
  await until(() => s.marks['hearing.language'].className.includes('chat-here'));
  const [, sent] = s.said()[0];
  assert.deepEqual([sent.text, sent.language, sent.at, typeof sent.zone], ['Only listen for Mandarin', 'en', { screen: 'home' }, 'string']);
  assert.deepEqual(s.went, [['settings', {}]]);
  await until(() => s.button('Take back'));
  assert.equal(s.big(), 'Questions are heard in Mandarin only.'); assert.equal(s.page.activeElement, s.field); assert.equal(s.host.querySelector('.chat-read').textContent, 'Questions are heard in Mandarin only.'); assert.ok(s.changed);
  await s.chat.look(); const takeBack = s.button('Take back'); await s.chat.look(); assert.equal(s.button('Take back'), takeBack, 'a look that changes nothing leaves the buttons');
  takeBack.press(); await until(() => s.big() === 'Both are heard again (l3).');
  assert.equal(s.button('Take back'), undefined);
  await rest(); s.button('Earlier').press(); assert.equal(s.button('Take back'), undefined, 'nor in the conversation');
});

test('the line stays when the chat itself moves to another screen and the page looks again while it moves', async (t) => {
  const s = await screen(t, { places: ['hearing.language'] }); await s.start(); s.pageLooks = true;
  computer.says['Only listen for Mandarin'] = { line: { id: 'l3', text: 'Questions are heard in Mandarin only.', show: { place: 'hearing.language' }, back: true } };
  s.type('Only listen for Mandarin'); s.send.press();
  await until(() => s.button('Take back')); await rest();
  assert.equal(s.big(), 'Questions are heard in Mandarin only.');
});

test('a key is caught in the field: it is emptied at once and nothing of it goes anywhere', async (t) => {
  const s = await screen(t, { places: ['answers.key'] }); await s.start();
  const asked = computer.asked.length;
  s.type('my key is sk-ant-api03-MadeUpMadeUp');
  assert.equal(s.field.value, ''); assert.equal(s.send.className.includes('chat-next'), false);
  await until(() => s.marks['answers.key'].className.includes('chat-here'));
  assert.match(s.text(), /A key was pasted[\s\S]*That was a key/); assert.doesNotMatch(s.body.textContent, /MadeUp/);
  await rest(); assert.doesNotMatch(JSON.stringify(computer.asked.slice(asked)), /MadeUp/); assert.equal(s.said().length, 0);
  await s.chat.look(); assert.match(s.text(), /That was a key/, 'the line made here stays over a look');
  // typed by hand: caught at its first letters, and the rest does not stay either
  for (const letter of 'sk-ant-api03-ByHandByHand') { s.field.value += letter; s.field.say('input', { inputType: 'insertText', data: letter }); }
  assert.equal(s.field.value, '');
  s.field.value = 'sk-proj-MadeUpMadeUp'; s.enter(); await rest(); assert.equal(s.said().length, 0, 'also a key that came in without the field saying so');
});

test('Stop breaks off; Enter that ends a Chinese word does not send; nothing is sent while one is at work', async (t) => {
  const s = await screen(t); await s.start();
  computer.says.why = { words: ['Because'], waits: true };
  s.type('why'); s.enter({ isComposing: true }); s.enter({ keyCode: 229 }); await rest(); assert.equal(s.said().length, 0);
  await s.say('why'); await until(() => s.big() === 'Because');
  assert.equal(s.send.textContent, 'Stop'); assert.equal(s.send.className.includes('chat-next'), false);
  s.type('and'); s.enter(); await rest(); assert.equal(s.said().length, 1); assert.equal(s.field.value, 'and');
  s.send.press(); await until(() => s.big() === 'Stopped.'); assert.equal(s.send.textContent, 'Send'); assert.match(s.text(), /why/);
});

test('when something goes wrong the line says so, in the computer\'s words when it gave some', async (t) => {
  const s = await screen(t); await s.start();
  computer.says.one = { error: 'No model answered.' };
  await s.say('one'); await until(() => s.big() === 'No model answered.');
  await s.say('two'); await until(() => s.big() === 'One sentence is still at work.');
});

test('what needs a press is only opened; a choice goes to chat/do; did() writes no line when it is not so', async (t) => {
  const s = await screen(t, { on: 'settings', places: ['answers.cloud', 'answers.think'] }); await s.start();
  computer.says.claude = { line: { id: 'p', text: 'Claude is a cloud service. Read this, then tick it yourself.', press: { place: 'answers.cloud', notice: 'N1' }, show: { place: 'answers.cloud', values: { company: 'anthropic' } } } };
  computer.says.slow = { line: { id: 'c', text: 'Should it think first?', choose: [{ label: 'Think first', do: { action: 'answers.think', values: { on: 'yes' } } }] } };
  computer.does['chat/do'] = (b) => ({ id: 'd', said: '', text: `${b.action} ${b.values.on}`, show: { place: 'answers.think' }, back: true });
  await s.say('claude'); await until(() => s.marks['answers.cloud'].className.includes('chat-here'));
  assert.deepEqual(s.buttons(), ['Close']); assert.notEqual(s.page.activeElement?.tag, 'button');
  await rest(); s.pointer(s.marks['answers.cloud']); assert.ok(s.marks['answers.cloud'].className.includes('chat-here'));
  s.pointer(s.main); assert.equal(s.marks['answers.cloud'].className.includes('chat-here'), false, 'the mark goes when the page is touched elsewhere');
  await s.say('slow'); await until(() => s.button('Think first')); assert.equal(s.said().filter(([a]) => a === 'POST chat/do').length, 0);
  s.button('Think first').focus(); s.button('Think first').press(); await until(() => s.big() === 'answers.think yes'); assert.equal(s.button('Think first'), undefined);
  await until(() => s.page.activeElement === s.field, 'the keyboard goes to the field, the pressed button is gone');
  await rest(); const before = s.big(); await s.chat.did('answers.cloud'); await rest(); assert.equal(s.big(), before);
  computer.does['chat/done'] = () => ({ id: 'e', said: '', text: 'Claude answers your questions now.' });
  await s.chat.did('answers.cloud'); assert.equal(s.big(), 'Claude answers your questions now.'); assert.equal(s.went.length, 0, 'the screen did not move');
});

test('news offers Open and leaves the screen; a change of screen by hand sends the line to Earlier', async (t) => {
  const s = await screen(t, { places: ['apps.list'] }); await s.start();
  computer.says.build = { line: { id: 'j', text: 'It is being built.', work: { id: 'j1' } } }; computer.work = [{ id: 'j1', kind: 'app', name: 'Push-Up Counter', part: null }];
  await s.say('build'); await until(() => s.big() === 'It is being built.');
  await rest(); computer.work = []; computer.lines.push({ id: 'n', said: '', text: 'Push-Up Counter is ready.', open: { place: 'apps.list' } });
  await until(() => s.button('Open'), 'it looks by itself while something is at work'); assert.equal(s.went.length, 0);
  s.button('Open').press(); await until(() => s.marks['apps.list'].className.includes('chat-here')); assert.deepEqual(s.went, [['apps', {}]]);
  s.at = { screen: 'things' }; s.click(s.menu); await until(() => !s.button('Open'));
  assert.equal(s.marks['apps.list'].className.includes('chat-here'), false); assert.deepEqual(s.buttons(), ['Earlier']);
});

test('the conversation: opened by Earlier, the screen put away and the menu kept, forgotten on one press or in time', async (t) => {
  const s = await screen(t); await s.start();
  computer.lines = [{ id: 'a', said: 'first', text: 'One.\nTwo.' }, { id: 'b', said: 'second', text: 'Three.', back: true }]; await s.chat.look();
  s.button('Earlier').press();
  assert.match(s.text(), /This conversation[\s\S]*first[\s\S]*second/); assert.ok(s.main.className.includes('chat-away')); assert.equal(s.menu.className.includes('chat-away'), false);
  assert.equal(s.page.activeElement.tag, 'h1'); assert.ok(s.button('Take back'));
  s.button('Close').press(); assert.equal(s.main.className.includes('chat-away'), false); assert.ok(s.button('Earlier')); assert.equal(s.page.activeElement, s.field);
  s.button('Earlier').press(); s.button('Forget it now').press();
  await until(() => s.said().some(([a]) => a === 'POST chat/forget')); await rest(); assert.equal(s.button('Earlier'), undefined); assert.doesNotMatch(s.body.textContent, /first|second/);
  computer.lines = [{ id: 'c', said: 'third', text: 'Four.' }]; computer.until = Date.now() + 150; await s.chat.look(); assert.ok(s.button('Earlier'));
  computer.lines = []; computer.until = 0;
  await until(() => !s.button('Earlier'), 'the screen clears itself at "until"');
});

test('what waits for a yes is shown whole and runs only on its own press', async (t) => {
  const s = await screen(t); await s.start();
  const offer = { kind: 'connect', id: 'x', connector: 'Tasks', title: 'add a task', lines: ['text: buy milk'] };
  computer.says.milk = { line: { id: 'm', text: 'Do this?', next: [offer] } };
  await s.say('milk'); await until(() => s.button('Do this'));
  assert.match(s.big(), /Tasks: add a task[\s\S]*buy milk/); assert.equal(s.confirmed.length, 0);
  s.button('Do this').press(); await until(() => s.big() === 'Done.'); assert.deepEqual(s.confirmed, [offer]);
  computer.says.again = { line: { id: 'm2', text: 'Do this?', next: [offer] } }; s.yes = false;
  await s.say('again'); await until(() => s.button('Do this')); s.button('Do this').press(); await until(() => s.big() === 'That may not have been done. Check in the service before you try it again.');
  // it changed under the question: how it is now stands there, with its own button
  const now = { ...offer, id: 'y', lines: ['It changed. It is now: buy oat milk', 'text: buy milk'] };
  computer.says.changed = { line: { id: 'm4', text: 'Do this?', next: [offer] } }; s.yes = { again: now };
  await s.say('changed'); await until(() => s.button('Do this')); s.button('Do this').press(); await until(() => /It is now: buy oat milk/.test(s.big()));
  s.yes = true; s.button('Do this').press(); await until(() => s.big() === 'Done.'); assert.equal(s.confirmed.at(-1).id, 'y');
  computer.says.timer = { line: { id: 'm3', text: 'A timer.', tool: { kind: 'timer', seconds: 60 } } };
  await s.say('timer'); await until(() => s.tools.length); assert.deepEqual(s.tools, [{ kind: 'timer', seconds: 60 }]);
});

test('a note to keep has its own button; answered there or on the display, it is asked nowhere any more', async (t) => {
  const s = await screen(t, { places: ['things.notes', 'connect.calendar'] }); await s.start();
  const keep = { kind: 'kept', do: 'keep', id: 'k1', text: 'my locker is 112' };
  const at = () => s.said().filter(([a]) => a === 'POST chat/say').at(-1)[1].at.settled;
  computer.says.one = { line: { id: 'a', text: 'Keep this?', next: [keep] } }; computer.says.yes = { line: { id: 'b', text: 'Press the button below to keep it.', next: [keep] } };
  await s.say('one'); await until(() => s.button('Keep it')); await s.say('yes'); await until(() => /button below/.test(s.big()) && s.button('Keep it')); assert.equal(at(), undefined);
  s.button('Keep it').press(); await until(() => s.big() === 'Kept. It is in My things.'); assert.deepEqual(s.confirmed, [keep]);
  s.button('Open').press(); await until(() => s.marks['things.notes'].className.includes('chat-here'));
  s.button('Earlier').press(); assert.equal(s.button('Keep it'), undefined, 'the same offer in an older line'); s.button('Close').press();
  // too late: the reason alone
  computer.says.late = { line: { id: 'd', text: 'Keep this?', next: [{ ...keep, id: 'k3' }] } }; s.yes = { why: 'Not kept: that was too long ago. Say it once more.' };
  await s.say('late'); await until(() => s.button('Keep it')); s.button('Keep it').press(); await until(() => s.big() === 'Not kept: that was too long ago. Say it once more.');
  // an answer that names a place opens it on a press, with what was named
  const named = []; s.marks['connect.calendar'].dispatchEvent = (e) => named.push([e.type, e.detail]);
  computer.says.next = { line: { id: 'e', text: "I can't see your calendar.", tool: { kind: 'plug' }, open: { place: 'connect.calendar', values: { calendar: 'outlook' } } } };
  await s.say('next'); await until(() => s.button('Open')); s.button('Open').press(); await until(() => named.length); assert.deepEqual(named, [['chat-show', { calendar: 'outlook' }]]);
});

test('the lines of two orders are shown once, and Take back reaches what the screen started', async (t) => {
  const s = await screen(t); await s.start();
  const undone = { kind: 'did', do: 'undone', id: 'd1' };
  computer.says.two = { line: { id: 'm', text: 'Timers: Timer 5:00\nChecklists: milk', parts: [{ from: 'Timers', text: 'Timer 5:00', ok: true }, { from: 'Checklists', text: 'milk', ok: true }], back: true } };
  computer.does['chat/back'] = () => ({ id: 'b', said: '', text: 'Taken back.', tool: undone });
  const times = (words) => s.text().split(words).length - 1;
  await s.say('two'); await until(() => s.button('Take back'));
  assert.deepEqual([times('Timer 5:00'), times('milk')], [1, 1], s.text());
  s.button('Take back').press(); await until(() => s.tools.length);
  assert.deepEqual(s.tools, [undone]);
  s.button('Earlier').press();
  assert.deepEqual([times('Timer 5:00'), times('milk')], [1, 1], s.text());
});

test('Chinese, both kinds; every sentence of its own in both languages', async (t) => {
  assert.deepEqual(Object.keys(WORDS.zh), Object.keys(WORDS.en));
  const s = await screen(t, { lang: 'zh' }); await s.start();
  assert.equal(s.field.placeholder, '需要什么？'); assert.equal(s.send.textContent, '发送'); assert.ok(s.button('只听普通话'));
  s.lang = 'zh-Hant'; await s.chat.look(); assert.equal(s.send.textContent, '傳送'); assert.equal(s.field.placeholder, '需要什麼？');
});

test('every place on the list is known, marked where it is on the page, and only its screen opens where it is not', async (t) => {
  const listed = fs.readFileSync(at('test/fixtures/chat-places.txt'), 'utf8').trim().split(' ');
  assert.deepEqual(Object.keys(PLACES).sort(), [...listed].sort());
  const s = await screen(t, { places: listed }), went = [], go = (to) => went.push(to);
  for (const name of listed) assert.equal(await show(name, undefined, go), s.marks[name], name);
  assert.equal(s.main.querySelectorAll('.chat-here').length, 1, 'one mark at a time');
  const details = s.page.createElement('details'), inside = s.page.createElement('div'); inside.dataset.place = 'work.iq'; details.append(inside); s.marks['work.iq'].remove(); s.main.append(details);
  await show('work.iq', undefined, go); assert.equal(details.open, true);
  inside.remove(); went.length = 0; assert.equal(await show('work.iq', undefined, go), null); assert.deepEqual(went, ['settings']);
  assert.equal(await show('no.such', undefined, go), null);
});

test('on the computer\'s page every place has a mark, on an element the page has', async () => {
  const { MARKS } = await import(pathToFileURL(at('panel/chat-page.js')).href);
  assert.deepEqual(Object.keys(MARKS).sort(), Object.keys(PLACES).sort());
  const written = fs.readFileSync(at('panel.html'), 'utf8') + fs.readFileSync(at('panel.js'), 'utf8')
    + fs.readdirSync(at('panel')).filter((f) => !f.startsWith('chat')).map((f) => fs.readFileSync(at(`panel/${f}`), 'utf8')).join('');
  for (const [place, [selector]] of Object.entries(MARKS)) {
    const id = /^#([\w-]+)/.exec(selector)?.[1];
    if (id?.startsWith('things-')) { assert.match(written, /id: `things-\$\{part\.id\}`/); assert.match(written, new RegExp(`id: '${id.slice(7)}'`), place); }
    else if (id) assert.match(written, new RegExp(`(\\bid="${id}"|\\.id = '${id}'|id: '${id}')`), place);
  }
});

test('the company a sentence names is marked as a choice until the person has picked it: nothing is picked for them', async (t) => {
  const s = await screen(t, { places: ['answers.cloud'] });
  const label = s.page.createElement('label'), radio = s.page.createElement('input'); let clicked = 0;
  radio.click = () => { clicked += 1; }; label.append(radio); s.main.append(label);
  const find = s.page.querySelector;
  s.page.querySelector = (q) => (q === 'input[value="anthropic"]' ? radio : find(q));
  assert.equal(await show('answers.cloud', { company: 'anthropic' }, () => {}), label);
  assert.equal(clicked, 0); assert.notEqual(radio.checked, true); assert.deepEqual(s.said(), []);
  radio.checked = true;
  assert.equal(await show('answers.cloud', { company: 'anthropic' }, () => {}), s.marks['answers.cloud']);
});

test('only text is put on the page, and nothing is loaded from anywhere or kept in the browser', () => {
  for (const file of FILES) assert.doesNotMatch(fs.readFileSync(at(`panel/${file}`), 'utf8'), /innerHTML|insertAdjacentHTML|outerHTML|document\.write|localStorage|sessionStorage|https?:\/\/|@import|url\(/, file);
});

// ---- access: the keyboard, a screen reader, large text, a small window ----
test('the keyboard is not lost when the button it is on goes away', async (t) => {
  const s = await screen(t); await s.start();
  computer.says.slow = { line: { id: 'c', text: 'Do you mean this?', choose: [{ label: 'Think first', do: { action: 'answers.think', values: {} } }] } };
  computer.does['chat/do'] = () => ({ id: 'd', said: '', text: 'It thinks first now.' });
  await s.say('slow'); await until(() => s.button('Think first'));
  const choice = s.button('Think first'); choice.focus(); choice.press(); await until(() => s.big() === 'It thinks first now.');
  assert.equal(s.page.activeElement, s.field);
  // a button that is drawn anew keeps it
  s.button('Close').focus(); computer.lines.push({ id: 'n', said: '', text: 'An app is ready.', open: { place: 'apps.list' } });
  await s.chat.look(); assert.equal(s.page.activeElement, s.button('Close'));
});

test('Escape closes the conversation, or the line, and leaves the field', async (t) => {
  const s = await screen(t); await s.start();
  computer.lines = [{ id: 'a', said: 'first', text: 'One.' }]; await s.chat.look();
  const escape = (more) => s.host.say('keydown', { key: 'Escape', ...more });
  s.button('Earlier').press(); escape({ isComposing: true }); assert.ok(s.host.className.includes('chat-whole'));
  escape(); assert.equal(s.host.className.includes('chat-whole'), false); assert.equal(s.page.activeElement, s.field);
  computer.says.why = { line: { id: 'b', text: 'Because.' } }; await s.say('why'); await until(() => s.big() === 'Because.');
  escape(); assert.equal(s.big(), ''); assert.equal(s.page.activeElement, s.field);
});

test('a screen reader hears once what there is to say yes to, not what the screen already says, and nothing that was forgotten', async (t) => {
  const s = await screen(t); await s.start();
  const read = () => s.host.querySelector('.chat-read').textContent;
  computer.says.milk = { line: { id: 'm', text: 'Do this?', parts: [{ from: 'Tasks', text: 'one is open' }], next: [{ kind: 'kept', id: 'k', title: 'Delete the list' }] } };
  await s.say('milk'); await until(() => s.button('Keep it'));
  assert.equal(read(), 'Do this?\nTasks: one is open\nDelete the list\nKeep it');
  computer.says.slow = { line: { id: 'c', text: 'Do you mean this?', choose: [{ label: 'Think first', do: { action: 'x', values: {} } }] } };
  await s.say('slow'); await until(() => s.button('Think first')); assert.equal(read(), 'Do you mean this?\nThink first');
  s.onScreen = 'Build this as an app?';
  computer.says.build = { line: { id: 't', text: 'Build this as an app?', tool: { kind: 'builder' } } };
  await s.say('build'); await until(() => s.tools.length); await rest(); assert.notEqual(read(), 'Build this as an app?');
  s.button('Earlier').press(); s.button('Forget it now').press(); assert.equal(read(), '');
});

test('text grows with the browser\'s text size, and the chat does not cover what has the keyboard or a short window', async () => {
  const { STYLE } = await import(pathToFileURL(at('panel/chat-style.js')).href);
  assert.deepEqual(STYLE.match(/(?:font-size|line-height|font):[^;{}]*?\b\d+px/g), null);
  assert.match(STYLE, /html:has\(body\.has-chat\)\s*\{ scroll-padding-bottom: calc\(var\(--chat-h/);
  assert.match(STYLE, /@media \(max-height: 500px\)[^\n]*\n?[^@]*\.chat \{ position: static/);
  const forced = /@media \(forced-colors: active\) \{(.*)\}/.exec(STYLE)[1];
  assert.match(forced, /\.chat-field:focus-within \{ outline: 2px solid CanvasText/);
  assert.match(forced, /aria-disabled="true"\] \{ color: GrayText; border-color: GrayText/);
});

test('the answer about a phone that does not connect opens that fold, also when the day\'s Home hides the code', async (t) => {
  const s = await screen(t, { places: ['home.connect-help'] }), button = s.page.createElement('button');
  button.setAttribute('id', 'works-code'); button.setAttribute('aria-expanded', 'false'); button.id = 'works-code';
  const block = s.page.createElement('div'), fold = s.marks['home.connect-help'], details = s.page.createElement('details');
  block.hidden = true; details.append(fold); block.append(details); s.main.append(button, block);
  button.click = () => { block.hidden = false; };
  assert.equal(await show('home.connect-help', undefined, () => {}), fold);
  assert.deepEqual([block.hidden, details.open], [false, true]);
});

// ---- "done" only when the screen's own tool says so ----
/** The tools of the computer's screen as its page has them (panel/chat-page.js: openTool), with this many timers running. */
async function toolsOfTheScreen(timers = []) {
  const { makeTools } = await import('../glasses/index.js');
  const kinds = await Promise.all(['timer', 'list', 'did'].map(async (n) => (await import(`../glasses/${n}.js`)).default));
  const tools = makeTools({ draw() {}, kinds, post: async () => ({ ok: true }) });
  for (const label of timers) tools.take({ kind: 'timer', do: 'start', seconds: 600, label });
  return (tool) => Promise.resolve(tools.take(tool));
}
const ordered = (also, from, text, lang = 'en') => ({
  id: 'l3', text: `${from}: ${text}\n${from === 'Timers' ? 'Checklists: Milk' : '清单: 牛奶'}`, parts: [{ from, text, ok: true }, { from: from === 'Timers' ? 'Checklists' : '清单', text: from === 'Timers' ? 'Milk' : '牛奶', ok: true }],
  tool: { kind: 'did', id: 'd1', lang, lines: [{ from, text }, { from: from === 'Timers' ? 'Checklists' : '清单', text: from === 'Timers' ? 'Milk' : '牛奶' }], also: [also, { kind: 'list', do: 'add', items: [from === 'Timers' ? 'milk' : '牛奶'] }], next: [], open: null, undo: true },
});
const EIGHT = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
async function ordering(t, said, line, { timers, lang = 'en' } = {}) {
  const s = await screen(t, { lang }), run = await toolsOfTheScreen(timers);
  s.run = run;
  s.chat = startChat({ host: s.host, go: (to) => { s.at = { screen: to }; }, at: () => s.at, language: () => s.lang, tool: run });
  s.field = s.host.querySelector('input');
  await until(() => computer.asked.some(([a]) => a === 'GET chat')); await rest();
  computer.says[said] = { line };
  await s.say(said); await until(() => s.big() && !s.big().includes('Thinking') && !s.big().includes('正在'), 'an answer'); await rest();
  return s;
}

for (const [what, also, text, timers, reason] of [
  ['stop, and no timer is running', { kind: 'timer', do: 'stop', name: 'pasta' }, 'Stop the pasta timer', [], 'No timer is running.'],
  ['pause, and no timer has that name', { kind: 'timer', do: 'pause', name: 'pasta' }, 'Pause the pasta timer', ['egg', 'rice'], 'not clear which one'],
  ['a timer too many', { kind: 'timer', do: 'start', seconds: 300 }, 'Timer 5:00', EIGHT, 'too many are running'],
]) {
  test(`said with another order, ${what}: the line says it is not done`, async (t) => {
    const s = await ordering(t, 'both', ordered(also, 'Timers', text), { timers });
    assert.ok(s.big().includes(`Not done: ${text}.`), s.big()); assert.ok(s.big().includes(reason), s.big());
    assert.ok(!s.big().includes(`Timers: ${text}`), s.big());
    await s.chat.look(); await rest(); assert.ok(s.big().includes('Not done:'), 'and after a new look');
  });
}
test('said with another order in Chinese: not done is said in Chinese', async (t) => {
  const s = await ordering(t, '两件事', ordered({ kind: 'timer', do: 'stop', name: '意面' }, '计时', '停止意面计时', 'zh'), { lang: 'zh' });
  assert.ok(s.big().includes('没有做：停止意面计时。现在没有计时。'), s.big());
});
test('what the screen did do is said as the screen says it', async (t) => {
  const s = await ordering(t, 'both', ordered({ kind: 'timer', do: 'stop', name: 'pasta' }, 'Timers', 'Stop the pasta timer'), { timers: ['pasta'] });
  assert.ok(s.big().includes('Pasta: stopped') && s.big().includes('On your list: milk') && !s.big().includes('Not done'), s.big());
});
test('one order alone that the screen refuses is not left standing as done', async (t) => {
  const s = await ordering(t, 'five minutes', { id: 'l3', text: 'Timer 5:00', tool: { kind: 'timer', do: 'start', seconds: 300, lang: 'en' } }, { timers: EIGHT });
  assert.ok(s.big().startsWith('Not done: five minutes.') && s.big().includes('8 timers at once is the most'), s.big());
});
test('Stop was pressed, and the line comes later: its timer was never started, so it is not done', async (t) => {
  const s = await screen(t); await s.start();
  computer.says.both = { waits: true };
  await s.say('both'); s.send.press(); await until(() => s.big() === 'Stopped.');
  computer.lines.push({ said: 'both', ...ordered({ kind: 'timer', do: 'start', seconds: 300 }, 'Timers', 'Timer 5:00') });
  await s.chat.look(); await rest();
  assert.ok(s.big().includes('Not done: Timer 5:00') && s.big().includes('Not done: Milk'), s.big());
  assert.deepEqual(s.tools, [], 'and it is not started behind the back of the person');
});

test('the connection lost in the middle: nobody is told that nothing was changed, since that is not known', async (t) => {
  const s = await screen(t); await s.start();
  computer.says.go = { words: ['Working'], drops: true };
  await s.say('go');
  await until(() => s.big() === 'CanUEven did not answer, so it is not known whether that was done. Look, before you try it again.', 'the true sentence');
});

test('a "Do this" that the computer refuses is said as not done, with its reason', async (t) => {
  const s = await screen(t), offer = { kind: 'connect', id: 'x', connector: 'Tasks', title: 'add a task', lines: ['text: buy milk'] };
  await s.start();
  const press = async (name, answer, said) => {
    computer.says[name] = { line: { id: name, text: 'Do this?', next: [offer] } }; s.yes = answer;
    await s.say(name); await until(() => s.button('Do this')); s.button('Do this').press(); await until(() => s.big() === said, `${said} | ${s.big()}`);
  };
  await press('old', { why: 'Not done: that was too long ago. Say it once more.', unsure: false }, 'Not done: that was too long ago. Say it once more.');
  await press('off', { why: 'Switched off for the assistant: Tasks.', unsure: false }, 'Not done: Switched off for the assistant: Tasks.');
  await press('slow', { why: 'Tasks is still working on it. Look there in a moment.', unsure: true }, 'Tasks is still working on it. Look there in a moment.');
});

test('a part of My things is opened, not only marked: its buttons can be seen', async (t) => {
  const s = await screen(t, { on: 'things', places: ['things.notes', 'hearing.words', 'things.cards', 'things.talks', 'things.papers'] });
  for (const [place, id] of [['things.notes', 'things-kept'], ['things.cards', 'things-cards'], ['things.talks', 'things-talks'], ['things.papers', 'things-papers'], ['hearing.words', 'things-words']]) {
    const details = s.page.createElement('details');
    details.id = id; s.marks[place].append(details);
    await show(place, undefined, () => {}, { at: () => s.at });
    assert.equal(details.open, true, place);
  }
});

test('My notes: the Delete button that is drawn a moment later is scrolled into view, and not pressed', async (t) => {
  const s = await screen(t, { on: 'things', places: ['things.notes'] });
  const details = s.page.createElement('details'); details.id = 'things-kept'; s.marks['things.notes'].append(details);
  await show('things.notes', undefined, () => {}, { at: () => s.at, below: 100 });
  const button = s.page.createElement('button'), seen = [];
  button.dataset.name = 'delete';
  button.scrollIntoView = (how) => { seen.push([how.block, button.style.scrollMarginBottom]); };
  button.addEventListener('click', () => assert.fail('pressed by the chat'));
  details.append(button);
  await until(() => seen.length);
  assert.deepEqual(seen, [['nearest', '124px']]);
});

test('an AI\'s answer is also handed to the page, for the display on Try it; the program\'s own lines and orders are not', async (t) => {
  const s = await screen(t, { on: 'try' }); await s.start();
  computer.says['how long do eggs boil'] = { words: ['Nine', 'Nine minutes.'], line: { id: 'a', text: 'Nine minutes.' } };
  await s.say('how long do eggs boil'); await until(() => s.answers.length);
  assert.deepEqual(s.answers, [['how long do eggs boil', 'Nine minutes.']]);
  computer.says['open settings'] = { line: { id: 'b', text: 'Here is Settings.' } };
  await s.say('open settings'); await rest();
  computer.says['a timer'] = { words: ['10'], line: { id: 'c', text: '10 minutes.', tool: { kind: 'timer' } } };
  await s.say('a timer'); await rest();
  assert.equal(s.answers.length, 1);
  const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  assert.match(read('panel.js'), /answered: \(said, text\) => \{ if \(!inSight\(\)\) return; look\?\.away\(\); shows\.answers\(said, text/);
});

test('what rings or came stands on one line above the field: it takes no keyboard, moves no answer, stays through a redraw, and its button does one thing', async (t) => {
  const s = await screen(t, { on: 'settings' }); await s.start();
  computer.says['how long do eggs boil'] = { line: { id: 'a', text: 'Nine minutes.' } };
  await s.say('how long do eggs boil'); await until(() => s.big() === 'Nine minutes.');
  s.type('and soft'); s.field.focus();
  const line = s.host.querySelector('.chat-news'), read = s.host.querySelector('.chat-read'), before = read.textContent; let pressed = 0;
  assert.equal(line.hidden, true);
  s.chat.news({ words: (w) => ["Time's up: Tea", w('ok')], press: () => { pressed += 1; } });
  assert.match(s.text(), /Time's up: Tea/); assert.equal(s.big(), 'Nine minutes.'); assert.equal(s.page.activeElement, s.field); assert.equal(s.field.value, 'and soft');
  assert.equal(read.textContent, before, 'the page says it itself');
  const button = s.button('OK'); button.focus(); s.lang = 'zh'; await s.chat.look();
  assert.equal(s.button('知道了'), button); assert.equal(s.page.activeElement, button, 'the same button through a redraw');
  button.press(); assert.equal(pressed, 1); assert.equal(s.big(), 'Nine minutes.');
  s.chat.news(null); assert.equal(line.hidden, true); assert.doesNotMatch(line.textContent, /Tea/); assert.equal(s.page.activeElement, s.field, 'the keyboard is not left nowhere');
  // the open conversation hides the page's own line for screen readers: said here, once
  s.lang = 'en'; await s.chat.look(); s.type(''); s.button('Close').press(); s.button('Earlier').press(); assert.match(s.text(), /This conversation/);
  s.chat.news({ words: (w) => [w('textCame'), w('showIt')], press: () => { pressed += 1; }, leaves: true });
  assert.equal(read.textContent, 'A text came from your glasses');
  s.button('Show it').press(); assert.equal(pressed, 2); assert.doesNotMatch(s.text(), /This conversation/, 'the screen it opens is not behind the conversation');
  const { STYLE } = await import(pathToFileURL(at('panel/chat-style.js')).href); assert.doesNotMatch(STYLE.match(/\.chat-news > span \{[^}]*\}/)[0], /hidden|clamp|ellipsis/, 'OK takes a reminder away: none of its words are cut');
});

test('the page says with each sentence whether this computer writes 3 PM or 15:00', async (t) => {
  const s = await screen(t, { on: 'home' }); await s.start();
  await s.say('remind me at 3:30 pm to lock the door');
  assert.equal(s.said().at(-1)[1].hour12, new Intl.DateTimeFormat([], { hour: 'numeric' }).resolvedOptions().hour12);
});

test('the line under a Chinese answer writes the time as the answer does: 下午3:30, not 15:30 under 下午3:30', async (t) => {
  const z = await screen(t, { on: 'home', lang: 'zh' }), rings = new Date(2030, 0, 2, 15, 30).getTime(); await z.start();
  computer.says['下午三点半提醒我锁门'] = { line: { id: 'z', text: '下午3:30，锁门', tool: { kind: 'timer', do: 'start', seconds: 60, at: rings, until: rings, label: '锁门' } } };
  await z.say('下午三点半提醒我锁门'); await until(() => /响铃/.test(z.text()));
  assert.ok(z.text().includes(`${timeText(rings, { lang: 'zh' })} 响铃。`), z.text());
});
