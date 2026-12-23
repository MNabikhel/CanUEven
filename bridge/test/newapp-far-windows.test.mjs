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
  assert.ok(bridged(a) && has(a, '2h 40m') && has(a, 'both up'));
  await a.many('up', 3); assert.ok(!bridged(a) && has(a, '3 h later') && has(a, 'asleep') && has(a, 'z z z'));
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
  assert.match(app.said(g, '', { ask: true, text: 'Tokyo' }), /^Tokyo 9:20\. Both awake for 2h 40m\.$/);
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

// ---- what a wearer found
const HOURS = ['2026-12-22T12:00:00Z', '2026-12-22T12:30:00Z', '2026-12-22T21:54:00Z', '2026-12-23T00:20:00Z', '2026-12-23T03:54:00Z', '2026-12-23T06:00:00Z', '2026-12-23T09:00:00Z', '2026-12-23T18:00:00Z'];
async function everyScreen(does) {
  for (const city of ['Tokyo', 'London', 'Sydney', 'San Francisco']) for (const at of HOURS) { const a = open('far-windows', { at: new Date(at), kept: { city } }); await a.start(); does(a, `${city} ${at}`); }
}

test('the bridge stays under the word at the top', async () => {
  await everyScreen((a, which) => {
    for (const s of a.screen.shapes.filter((x) => x.path && x.width === 20)) assert.ok(Math.min(...s.path.filter((_, i) => i % 2)) - 10 >= 28, which);
  });
});

test('zzz is never on the sun or the moon', async () => {
  await everyScreen((a, which) => {
    const skies = a.screen.shapes.filter((s) => s.circle && (s.circle[2] === 16 || s.circle[2] === 17));
    for (const z of a.screen.shapes.filter((s) => s.text === 'z z z')) for (const { circle: [x, y] } of skies) assert.ok(Math.abs(z.at[0] - x) >= 28 + 25 || Math.abs(z.at[1] - y) >= 12 + 20, `${which}: ${z.at} on ${x},${y}`);
  });
});

test('when they cannot talk it says large who is asleep, with no zero before the minutes', async () => {
  for (const [lang, at, words] of [['en', '2026-12-22T21:54:00Z', ["They're", 'asleep', 'wait 1h 6m']], ['en', '2026-12-23T03:54:00Z', ["You'd be", 'asleep']], ['zh', '2026-12-22T21:54:00Z', ['对方', '在睡觉', '还要1时6分']], ['zh', '2026-12-23T03:54:00Z', ['你那时', '在睡觉']]]) {
    const a = open('far-windows', { lang, at: new Date(at), kept: { city: 'Tokyo' } }); await a.start();
    for (const word of words) assert.ok(has(a, word), `${word}: ${a.text}`);
    assert.ok(a.screen.shapes.find((s) => s.text === words[0]).size >= 30);
  }
  await everyScreen((a, which) => assert.ok(!a.screen.shapes.some((s) => /\b0\d ?m/.test(s.text ?? '')), which));
});

test('no screen, reply or words are left with a gap unfilled', async () => {
  for (const lang of ['en', 'zh']) for (const city of ['Tokyo', 'London', 'Sydney', 'San Francisco']) for (const at of HOURS) {
    const words = [];
    const a = open('far-windows', { lang, at: new Date(at), kept: { city } }); await a.start(); words.push(a.text);
    await a.many('up', 7); words.push(a.text); await a.many('down', 14); words.push(a.text);
    let app; new Function('app', codeOf('far-windows'))((x) => { app = x; });
    words.push(app.said({ lang, now: () => new Date(at), time: (t) => `${t.getHours()}:00`, load: (k, o) => o, draw() {} }, '', { ask: true, text: lang === 'en' ? city : '东京' }));
    for (const t of words) assert.doesNotMatch(t, /\{\w*\}/, `${lang} ${city} ${at}`);
  }
  // 7:28 in Tokyo, asked from New York
  const a = open('far-windows', { at: new Date('2026-12-22T22:28:00Z'), kept: { city: 'Tokyo' } }); await a.start();
  assert.match(a.text, /They're asleep\. Both awake in/);
});

test('every line it listens for can arrive: the time of a city is answered by the clock before it', () => {
  const { hears } = aboutOf('far-windows');
  for (const { say } of [...hears.en, ...hears.zh]) assert.doesNotMatch(say, /time|几点/, say);
});
