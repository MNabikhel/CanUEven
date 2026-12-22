// A week of use: the clock is moved (set back, a phone or computer that slept), with a clock of
// its own, so nothing here depends on the date or on how fast the machine is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTools } from '../glasses/index.js';

const HOUR = 3600000;
/** The tools of the glasses with a clock that can be moved. */
function phone() {
  const got = { drawn: [], t: new Date(2027, 0, 15, 12, 0, 0).getTime() };
  got.tools = makeTools({ draw: (s) => got.drawn.push(s), home: () => {}, now: () => got.t });
  got.pass = (s) => { for (let i = 0; i < s; i++) { got.t += 1000; got.tools.tick(); } };
  Object.defineProperty(got, 'screen', { get: () => got.drawn.at(-1) });
  return got;
}
const timer = { kind: 'timer', do: 'start', seconds: 300, label: 'pasta', lang: 'en' };
const focus = { kind: 'focus', do: 'start', work: 25, rest: 5, lang: 'en' };

test('a clock set back makes no timer and no focus session longer', () => {
  const g = phone();
  g.tools.take(timer); g.pass(10); g.t -= HOUR; g.pass(289);
  assert.doesNotMatch(g.screen, /Time's up!/);
  g.pass(3); assert.match(g.screen, /Time's up!/);

  const f = phone();
  f.tools.take(focus); f.pass(60); f.t -= HOUR; f.pass(60);
  assert.match(f.screen, /23 min left|24 min left/);

  const p = phone();                                                       // paused while the clock is set back
  p.tools.take(timer); p.pass(10); p.tools.tap(); p.t -= HOUR; p.pass(5); p.tools.tap(); p.pass(289);
  assert.doesNotMatch(p.screen, /Time's up!/);
  p.pass(3); assert.match(p.screen, /Time's up!/);
});

test('a focus round and its rest that both ended while the phone slept: no rest begins hours later', () => {
  const g = phone();
  g.tools.take(focus); g.pass(60); g.t += 8 * HOUR; g.tools.tick();
  assert.match(g.screen, /The rest is over[\s\S]*start round 2/);
  const short = phone();                                                   // slept for less than the rest: it rests
  short.tools.take(focus); short.pass(60); short.t += 27 * 60000; short.tools.tick();
  assert.match(short.screen, /Time to rest/);
});
