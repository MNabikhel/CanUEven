// The apps that come with CanUEven as people met them in an ordinary week, part a: what went wrong for them, step by step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, hears } from './fixtures/glassapp.mjs';

const at = (h, m = 0) => new Date(2026, 11, 22, h, m), times = (a) => a.reminders.map((r) => [new Date(r.when).toTimeString().slice(0, 5), r.text]);

// ---- Door Run
test('Door Run: a word when it is time to begin, not only when it is time to be out', async () => {
  const early = await hears('door-run', 'We leave at quarter past eight', { at: at(6, 50) });
  assert.deepEqual(times(early), [['07:35', 'Start now: Wash. You leave at 8:15.'], ['08:15', 'Time to leave. Out of the door!']]);
  assert.deepEqual(times(await hears('door-run', '我们八点一刻出门', { at: at(6, 50) }))[0], ['07:35', '现在开始：洗漱。8:15出门。']);
  assert.equal((await hears('door-run', 'We leave at quarter past eight', { at: at(7, 50) })).reminders.length, 1, 'the start is behind you');
  const a = open('door-run', { at: at(7), kept: early.kept, says: ['the airport'] }); await a.start(); assert.equal(a.reminders.length, 2);
  await a.tap(); assert.deepEqual(times(a).map(([t]) => t), ['08:15'], 'begun: no more word to begin');
  await a.up(); assert.equal(a.reminders.length, 2); await a.down(); await a.tap();
  assert.deepEqual(times(a)[0], ['07:22', 'Start now: Shower. You leave at 8:15.'], 'other steps begin at another time');
});

test('Door Run: one swipe too many does not lose the morning', async () => {
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const { kept } = await hears('door-run', 'We leave at quarter past eight', { at: at(7, 30) });
    const a = open('door-run', { at: at(7, 36), lang, kept }); await a.start(); await a.tap(); const main = a.text; await a.up(); await a.up();
    assert.match(a.text, lang === 'en' ? /Run stopped\.\nLeave at 8:15 again\?[^]*Tap: go on   Swipe: new run/ : /停下了[^]*轻点：继续   滑动：重新开始/); assert.equal(a.home, null); assert.equal(a.reminders.length, 0);
    await a.tap(); assert.match(a.text, /First: Wash|先洗漱/); assert.ok(a.home); assert.equal(times(a).at(-1)[0], '08:15'); await a.tap(); assert.equal(a.text, main);
  }
});
test('Door Run: after a stop a swipe goes to a new run, with the same steps', async () => {
  const a = open('door-run', { at: at(7), says: ['8:15', 'nine'] }); await a.start(); await a.down(); await a.tap(); assert.match(a.text, /Wake the kids/);
  await a.up(); await a.up(); assert.match(a.text, /Say when you leave[^]*School run[^]*Tap: talk/); await a.tap(); assert.match(a.text, /Leave 9:00/);
});
test('Door Run is asked and told in ordinary words with the app closed', async () => {
  const { kept } = await hears('door-run', '我们八点一刻走', { at: at(7) }); assert.equal(new Date(kept.state.run.leave).toTimeString().slice(0, 5), '08:15');
  for (const said of ['when do I have to leave', 'when do I leave', '我们几点走']) assert.match((await hears('door-run', said, { at: at(7), kept }))?.text ?? '', /8:15/, said);
  for (const said of ['我们一步一步走', '我们明天一起走', '我们几点能走', 'when do I have to leave the EU']) assert.ok(!(await hears('door-run', said, { at: at(7), kept }))?.mine, said);
});
