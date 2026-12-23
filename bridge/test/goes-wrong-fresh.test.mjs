// A touch meant for the screen before does nothing on the one that has just taken its place; an app's reminder
// waits for what the wearer is in the middle of; a phone clock set back does not stop the asking.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTools } from '../glasses/index.js';

const NOW = Date.parse('2026-12-23T14:00:00Z');
const page = (answers = {}) => {
  const sent = [], gets = [];
  const p = { time: NOW, text: '', sent, gets };
  p.tools = makeTools({
    now: () => p.time, draw: (text) => { p.text = text; }, home: () => { p.text = 'HOME'; },
    post: async (route, body) => { sent.push(route); return answers[route]?.(body) ?? { ok: true }; },
    get: async (route) => { gets.push(route); return answers[route]?.() ?? {}; },
  });
  p.wait = async (ms) => { p.time += ms; p.tools.tick(); await new Promise((r) => setImmediate(r)); };
  return p;
};
const ring = async (p) => { p.tools.behind({ kind: 'timer', do: 'start', seconds: 60, label: 'tea' }); };
const offers = [
  ['a message to send', { kind: 'connect', id: 'a', connector: 'Mail', title: 'Send a message', lines: ['To: Sam', 'Text: hi'] }, 'connect-yes'],
  ['a reminder to set', { kind: 'reminders', do: 'set', id: 'b', text: 'Friday 9:00\ncall Sam' }, 'reminders-yes'],
  ['an app to make, which costs time', { kind: 'builder', do: 'offer', ticket: 't', ask: 'a score counter' }, 'builder-start'],
];
for (const [what, tool, route] of offers) {
  test(`a timer rings over ${what}: the second of two quick taps does not say yes`, async () => {
    const p = page();
    await ring(p);
    assert.equal(p.tools.take(tool), true);
    await p.wait(61000);
    assert.equal(p.tools.rings, true, p.text);
    await p.wait(1000);
    p.tools.tap(); await p.wait(250); p.tools.tap(); await p.wait(10);
    assert.deepEqual(p.sent.filter((r) => r === route), [], p.text);
    await p.wait(1000);
    p.tools.tap(); await p.wait(10);
    assert.ok(p.sent.includes(route), `a tap meant for it still says yes: ${p.sent}`);
  });
}

test('a tap or a double tap made for the screen before does not stop a timer that has just started to ring', async () => {
  for (const touch of ['tap', 'close']) {
    const p = page();
    p.tools.take({ kind: 'timer', do: 'start', seconds: 60, label: 'tea' });
    await p.wait(61000);
    await p.wait(100);
    p.tools[touch]();
    assert.equal(p.tools.rings, true, `${touch}: ${p.text}`);
    await p.wait(700);
    p.tools[touch]();
    assert.equal(p.tools.rings, false, `${touch}: ${p.text}`);
  }
});

test('the next timer that is up is not stopped by the second of two quick taps', async () => {
  const p = page();
  p.tools.take({ kind: 'timer', do: 'start', seconds: 60, label: 'tea' });
  p.tools.take({ kind: 'timer', do: 'start', seconds: 60, label: 'eggs' });
  await p.wait(61000); await p.wait(1000);
  p.tools.tap(); await p.wait(250); p.tools.tap();
  assert.equal(p.tools.rings, true, p.text);
});

// ---- an app's reminder ----
const due = (extra = {}) => ({ 'app-reminders': () => ({ reminders: [{ id: 'r', in: 5000 }] }), 'app-due': () => ({ name: 'Tea', text: 'stand up', lang: 'en' }), ...extra });

test('an app\'s reminder does not throw away "Which one?" or "Delete it?"', async () => {
  for (const tool of [{ kind: 'app', do: 'list', apps: [{ id: 'a', name: 'Score', group: 'fun' }] }, { kind: 'app', do: 'delete', ticket: 't', name: 'Score' }]) {
    const p = page(due());
    await p.wait(1000);
    p.tools.take({ ...tool, lang: 'en' });
    const asked = p.text;
    await p.wait(6000); await p.wait(1000);
    assert.equal(p.text, asked, tool.do);
    p.tools.close(); await p.wait(2000); await p.wait(1000);
    assert.match(p.text, /stand up/, `${tool.do}: it comes afterwards`);
  }
});

test('an app\'s reminder does not cut off what is being said to an app', async () => {
  let off = 0;
  const q = page();
  q.tools = makeTools({
    now: () => q.time, draw: (text) => { q.text = text; }, home: () => {}, hear: async () => true, deaf: () => { off++; },
    post: async (route) => (route === 'app-due' ? { name: 'Tea', text: 'stand up', lang: 'en' } : { view: { id: 's', n: 1, lines: ['Say it'], hear: 'h1' } }),
    get: (route) => (route.startsWith('app-look') ? new Promise(() => {}) : Promise.resolve({ reminders: [{ id: 'r', in: 5000 }] })),
  });
  await q.wait(1000);
  q.tools.take({ kind: 'app', do: 'run', app: { id: 'a', name: 'Talker' }, lang: 'en' });
  await q.wait(100); await q.wait(100);
  off = 0;
  await q.wait(6000); await q.wait(1000);
  assert.doesNotMatch(q.text, /stand up/);
  assert.equal(off, 0, 'the microphone stayed on');
});

test('reminders are still asked for after the phone clock is set back', async () => {
  const p = page();
  await p.wait(1000); await p.wait(11000);
  const before = p.gets.filter((r) => r === 'reminders-due').length;
  p.time -= 3600000;
  await p.wait(11000); await p.wait(11000);
  assert.ok(p.gets.filter((r) => r === 'reminders-due').length > before, `${before} ${p.gets}`);
});

test('a touch that was ignored is not taken back by Even\'s menu as if it had done something', async () => {
  const p = page();
  p.tools.take({ kind: 'timer', do: 'start', seconds: 60, label: 'tea' });
  await p.wait(61000); await p.wait(100);
  p.tools.tap(); p.tools.untap();
  assert.equal(p.tools.rings, true, p.text);
});

test('taps are not lost after the phone clock is set back', async () => {
  const p = page();
  await ring(p); await p.wait(61000); await p.wait(1000); p.tools.tap();
  p.time -= 3600000; await p.wait(1000);
  p.tools.take(offers[1][1]); await p.wait(2000); p.tools.tap(); await p.wait(10);
  assert.ok(p.sent.includes('reminders-yes'), `${p.sent}`);
});

test('the second of two quick taps does not stop a timer on "Which one should stop?" when the ring ends', async () => {
  const p = page();
  p.tools.take({ kind: 'timer', do: 'start', seconds: 600, label: 'eggs' });
  p.tools.take({ kind: 'timer', do: 'start', seconds: 900, label: 'rice' });
  p.tools.take({ kind: 'timer', do: 'start', seconds: 60, label: 'tea' });
  p.tools.take({ kind: 'timer', do: 'stop' });
  await p.wait(61000); await p.wait(1000);
  p.tools.tap(); await p.wait(250); p.tools.tap(); await p.wait(10);
  assert.match(p.text, /Eggs/); assert.match(p.text, /Rice/);
});

// every screen, not a list of some: a new one cannot be forgotten
test('a reminder covers the question before a cloud service hears anybody: the second of two quick taps does not say yes', async () => {
  let due = false;
  const p = page({ 'reminders-due': () => ({ due: due ? [{ id: 'r', at: NOW, label: 'call Sam' }] : [] }) });
  p.tools.take({ kind: 'interpreter', do: 'start', them: 'es', mine: 'en', online: 'OpenAI', lang: 'en' });
  assert.match(p.text, /over the internet/);
  due = true;
  await p.wait(11000); await p.wait(1000); await p.wait(1000);
  assert.match(p.text, /call Sam/);
  p.tools.tap(); await p.wait(200); p.tools.tap(); await p.wait(10);
  assert.match(p.text, /over the internet/);
});

test('"Which one?" and "Delete it?" keep a reminder waiting for a short while only, and come back after it', async () => {
  for (const tool of [{ kind: 'app', do: 'list', apps: [{ id: 'a', name: 'Score', group: 'fun' }] }, { kind: 'app', do: 'delete', ticket: 't', name: 'Score' }]) {
    const p = page(due());
    await p.wait(1000);
    p.tools.take({ ...tool, lang: 'en' });
    const asked = p.text;
    await p.wait(10000);
    assert.equal(p.text, asked, `${tool.do}: not at once`);
    await p.wait(12000); await p.wait(1000);
    assert.match(p.text, /stand up/, `${tool.do}: then it comes`);
    await p.wait(1000); p.tools.tap(); await p.wait(10);
    assert.equal(p.text, asked, `${tool.do}: and the question is there again`);
  }
});

test('an app\'s reminder is never lost: over every screen, in every order with a timer and a question, it is there until its OK', async () => {
  const which = { kind: 'app', do: 'list', apps: [{ id: 'a', name: 'Score', group: 'fun' }], lang: 'en' };
  const screens = {
    'which one': (p) => p.tools.take(which), 'delete it': (p) => p.tools.take({ kind: 'app', do: 'delete', ticket: 't', name: 'Score', lang: 'en' }),
    'a list': (p) => p.tools.take({ kind: 'list', do: 'start', title: 'Shopping', items: ['milk'], lang: 'en' }), nothing: () => {},
  };
  const events = {
    reminder: async (p) => { await p.wait(6000); await p.wait(2000); },
    timer: async (p) => { p.tools.take({ kind: 'timer', do: 'start', seconds: 1, label: 'egg', lang: 'en' }); await p.wait(2000); await p.wait(1000); },
    question: async (p) => { p.tools.take(offers[1][1]); await p.wait(1000); },
  };
  const orders = (left) => (left.length ? left.flatMap((e) => orders(left.filter((x) => x !== e)).map((rest) => [e, ...rest])) : [[]]);
  const lost = [];
  for (const [name, screen] of Object.entries(screens)) {
    for (const order of orders(Object.keys(events))) {
      const p = page(due());
      await p.wait(1000);
      screen(p);
      for (const e of order) await events[e](p);
      let seen = false;
      for (let n = 0; n < 8 && !seen; n++) {
        await p.wait(1000); await p.wait(11000);
        if (/stand up/.test(p.text)) seen = true; else p.tools.close();
      }
      if (!seen) lost.push(`${name}: ${order.join(', ')}`);
    }
  }
  assert.deepEqual(lost, []);
});
