// Far Windows: the right time in another city, also when only one side has changed its clocks; a city heard is
// shown large and kept, a swipe slides the hours, and the example is never kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tryApp } from '../glassapps/trial.mjs';
import { open, aboutOf, codeOf, clocksOf } from './fixtures/glassapp.mjs';

const back = clocksOf('America/New_York');
test.after(back);
const has = (a, text) => a.screen.shapes.some((s) => s.text === text);
const bridged = (a) => a.screen.shapes.some((s) => s.path && s.width === 20);

test('the first screen is a marked example that is not kept', async () => {
  const a = open('far-windows', { at: new Date('2026-12-22T22:00:00Z') }); await a.start();
  assert.ok(has(a, 'EXAMPLE') && has(a, 'Tokyo') && has(a, 'New York') && has(a, '17:00') && has(a, '7:00'));
  assert.match(a.screen.bottom, /"London"/);
  await a.up(); await a.tap(); assert.deepEqual(a.kept, {});
});

test('daylight saving: the two sides change their clocks on different days', async () => {
  for (const [when, here, there] of [['2027-01-15T12:00:00Z', '7:00', '12:00'], ['2027-03-20T12:00:00Z', '8:00', '12:00'], ['2027-04-02T12:00:00Z', '8:00', '13:00'], ['2027-11-03T12:00:00Z', '8:00', '12:00']]) {
    const a = open('far-windows', { at: new Date(when), kept: { city: 'London' } }); await a.start();
    assert.ok(has(a, here) && has(a, there), `${when}: ${a.text}`);
  }
});

test('the bridge stands while both are up, and says for how long', async () => {
  const a = open('far-windows', { at: new Date('2026-12-23T00:20:00Z'), kept: { city: 'Tokyo' } }); await a.start();   // 19:20 here, 9:20 there
  assert.ok(bridged(a) && has(a, '2 h 40') && has(a, 'both up'));
  await a.many('up', 3); assert.ok(!bridged(a) && has(a, '3 h later') && has(a, 'to wait') && has(a, 'z z z'));
  assert.match(a.screen.bottom, /back to now/);
  await a.tap(); assert.ok(bridged(a) && has(a, 'now')); assert.equal(a.hints.length, 0, 'that tap did not listen');
});

test('a city is heard in both languages, a near miss too, and nothing is made up', async () => {
  for (const [lang, said, shown, kept] of [['en', 'can I call Sydney now', 'Sydney', 'Sydney'], ['en', 'San Fransisco', 'San Francisco', 'San Francisco'], ['en', 'hong kong please', 'Hong Kong', 'Hong Kong'],
    ['zh', '伦敦现在几点', '伦敦', 'London'], ['zh-Hant', '舊金山', '旧金山', 'San Francisco'], ['zh', '纽约', '纽约', 'New York']]) {
    const a = open('far-windows', { lang, says: [said] }); await a.start(); await a.tap();
    assert.ok(has(a, shown), `${said}: ${a.text}`); assert.equal(a.kept.city, kept);
  }
  const a = open('far-windows', { says: ['', 'somewhere nice'], kept: { city: 'Paris' } }); await a.start();
  await a.tap(); assert.match(a.text, /Nothing heard/); await a.tap(); assert.match(a.text, /No city in "somewhere nice"/);
  assert.equal(a.kept.city, 'Paris'); assert.ok(has(a, 'Paris'));
});

test('damaged notes and a twelve-hour phone', async () => {
  for (const city of [7, 'Atlantis', [], { en: 'Tokyo' }]) { const a = open('far-windows', { kept: { city } }); await a.start(); assert.ok(has(a, 'EXAMPLE')); }
  const a = open('far-windows', { hour12: true, at: new Date('2026-12-23T00:20:00Z'), kept: { city: 'Tokyo' } }); await a.start();
  assert.ok(has(a, '7:20') && has(a, 'PM') && has(a, '9:20') && has(a, 'AM'));
});

test('with no app open: only a city is taken', async () => {
  // the app's part for it, run as CanUEven would: without start
  let app; const drawn = [];
  new Function('app', codeOf('far-windows'))((x) => { app = x; });
  const g = { lang: 'en', now: () => new Date('2026-12-23T00:20:00Z'), time: (t) => `${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}`, load: (k, otherwise) => otherwise, draw: (p) => drawn.push(p) };
  for (const text of ['mum', 'an ambulance', 'the morning', 'my friend in Paris']) assert.equal(app.said(g, '', { ask: true, text }), false, text);
  assert.match(app.said(g, '', { ask: true, text: 'Tokyo' }), /^Tokyo 9:20\. Both awake for 2 h 40\.$/);
  assert.equal(drawn.length, 1);
});

test('in the locked box, where the zones come from the computer', async () => {
  const r = await tryApp({ code: codeOf('far-windows'), about: aboutOf('far-windows'), kept: { city: 'London' }, steps: ['up', 'tap', { say: 'Tokyo' }, 'tap'] });
  assert.equal(r.error, ''); assert.deepEqual(r.warnings, []);
  assert.ok(r.screens.at(-1).shapes.some((s) => s.text === 'Tokyo'));
  assert.ok(fs.existsSync(new URL('../glassapps/included/far-windows/sample.json', import.meta.url)));
});

test('a place of the same name elsewhere, or the city that was turned down, is not taken', async () => {
  for (const [said, kept] of [['Paris, Texas', 'Cairo'], ['London Ontario', 'Cairo'], ['Washington State', 'Cairo'], ['not Paris, London', 'London'], ['Berlin, not London', 'Berlin'], ['不是伦敦，巴黎', 'Paris']]) {
    const a = open('far-windows', { says: [said], kept: { city: 'Cairo' }, lang: /[a-z]/i.test(said) ? 'en' : 'zh' }); await a.start(); await a.tap();
    assert.equal(a.kept.city, kept, said);
  }
});
