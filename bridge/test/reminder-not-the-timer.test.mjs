// "Cancel that reminder" is about a reminder. A kitchen timer that rings, was just hushed by talking, or rang a moment
// ago is not one, and keeps going or stays unsaid (glasses/timer.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTools } from '../glasses/index.js';

/** The glasses with one kitchen timer, "eggs", that has just begun to ring. */
function ringing() {
  let time = 1_800_000_000_000, screen = '';
  const tools = makeTools({ draw: (s) => { screen = String(s); }, now: () => time, get: async () => ({}), post: async () => ({}), ask: async () => ({}) });
  const g = { tools, screen: () => screen, pass(s) { time += s * 1000; tools.tick(); } };
  tools.take({ kind: 'timer', do: 'start', seconds: 60, label: 'eggs', lang: 'en' });
  g.pass(61);
  assert.match(screen, /eggs/i);
  return g;
}
const cancel = (more) => ({ kind: 'timer', do: 'stop', reminder: true, lang: 'en', ...more });
const stopped = /eggs[^\n]*\b(?:off|stopped)\b/i;

test('a kitchen timer that rings is not stopped by "cancel that reminder"', () => {
  const g = ringing();
  g.tools.take(cancel());
  assert.doesNotMatch(g.screen(), stopped);
  assert.deepEqual(g.tools.timers.map((t) => t.label), ['eggs']);
});

for (const [when, wait] of [['was just hushed by talking', 5], ['rang a minute and a half ago', 90]]) {
  for (const [how, more] of [['', {}], [', said with its name', { name: 'eggs' }]]) {
    test(`a kitchen timer that ${when} is not said to be cancelled as a reminder${how}`, () => {
      const g = ringing();
      g.tools.away(); g.pass(wait);
      g.tools.take(cancel(more));
      assert.doesNotMatch(g.screen(), stopped);
    });
  }
}

test('a result card cancelling a reminder leaves the kitchen timer alone', () => {
  const g = ringing();
  g.tools.take({ kind: 'did', id: 'card-1', lines: [], also: [cancel()], next: [], open: null, undo: true, lang: 'en' });
  assert.deepEqual(g.tools.timers.map((t) => t.label), ['eggs']);
});
