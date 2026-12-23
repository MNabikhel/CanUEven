// What people say stays understood, and what people ask stays a question: the rules of talk/ alone, quickly.
// test/fixtures/talk-said.json: [sentence, what is on the display or null, 1 when an answer is there, what it becomes].
// test/fixtures/talk.jsonl: the ordinary questions among its lines (no "s"); the rest is for measuring by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { meaning } from '../features/talk.mjs';

const read = (f) => fs.readFileSync(new URL(`fixtures/${f}`, import.meta.url), 'utf8');
const INCLUDED = new URL('../glassapps/included/', import.meta.url);
const apps = fs.readdirSync(INCLUDED).map((id) => {
  const dir = new URL(`${id}/`, INCLUDED), about = fs.readdirSync(dir).find((f) => f.endsWith('.json') && f !== 'sample.json'), { name, zh } = JSON.parse(fs.readFileSync(new URL(about, dir), 'utf8'));
  return { id, name, zh };
});
const ON = {
  timer: { kind: 'timer', timers: [{ seconds: 600, label: '', left: 500 }] },
  list: { kind: 'list', at: 0, items: ['milk', 'eggs', 'bread', 'apples'].map((text) => ({ text, done: false })) },
  steps: { kind: 'steps', at: 1, of: 5, steps: ['Get a pan.', 'Boil.', 'Egg.', 'Wait.', 'Peel.'], title: 'Boil an egg' },
};
const there = (on, answered, text) => ({ about: ON[on] ?? null, has: on ? [on] : [], last: answered ? { text, answered: true } : null, apps, calendar: false });
const becomes = (m) => (m ? m.say ?? (m.tool ? `${m.tool.kind} ${m.tool.do}` : 'leave') : null);

test('what people say is still understood', () => {
  const lost = JSON.parse(read('talk-said.json')).map(([said, on, answered, want]) => [said, becomes(meaning(said, there(on, answered, 'Why is the sky blue?'))), want]).filter(([, got, want]) => got !== want);
  assert.deepEqual(lost, []);
});

test('an ordinary question is no wish, whatever is on the display', () => {
  const questions = read('talk.jsonl').trim().split('\n').map((l) => JSON.parse(l)).filter((l) => (l.s ?? 'question') === 'question').map((l) => l.say);
  assert.ok(questions.length >= 700);
  for (const on of [null, 'timer', 'list', 'steps']) {
    const taken = questions.map((q) => [q, becomes(meaning(q, there(on, false)))]).filter(([, got]) => got !== null);
    assert.deepEqual(taken, [], `with ${on ?? 'nothing'} on the display`);
  }
});
