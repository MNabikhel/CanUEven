import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { watched } from './fixtures/watch.mjs';

const on = (dir) => { fs.mkdirSync(path.join(dir, 'kept', 'memory'), { recursive: true }); fs.writeFileSync(path.join(dir, 'kept', 'memory', 'settings.json'), '{"on":true,"keep":"year"}\n'); };
const memory = (w) => { const d = path.join(w.dir, 'kept', 'memory'); return fs.readdirSync(d).filter((n) => n !== 'settings.json').map((n) => fs.readFileSync(path.join(d, n), 'utf8')).join(''); };

const cases = {
  'note after a question mark': 'What time is it? Remember that Quastelhof is my parking spot',
  'note after an exclamation mark': 'Set a timer for five minutes! Remember that Quastelhof is my parking spot',
  'note after plus': 'Add milk to my list plus remember that Quastelhof is my parking spot',
  'Chinese note after 顺便': '定一个五分钟的计时器，顺便记一下Quastelhof要来',
  'Chinese note after 再': '定一个五分钟的计时器再记一下Quastelhof要来',
  'Chinese note after full-width !': '定一个五分钟的计时器！记住Quastelhof要来',
  'forget that after a comma': 'Quastelhof is coming to dinner, forget that',
  'forget that after a full stop': 'Quastelhof is coming to dinner. Forget that.',
  'Chinese do not remember, after': 'Quastelhof要来，不要记住',
  'Chinese forget this sentence, after': 'Quastelhof要来。忘掉这句',
  "please don't remember what I just said": "Quastelhof is coming, and please don't remember what I just said",
};
for (const [name, said] of Object.entries(cases)) {
  test(`not written to the memory: ${name}`, async (t) => {
    const w = await watched(t, { marks: ['Quastelhof'], before: on });
    const got = await w.ask(said);
    t.diagnostic(`reply: ${JSON.stringify(got.reply)} tool: ${got.tool?.kind}/${got.tool?.do}; model asked: ${w.model.asked.length}`);
    assert.doesNotMatch(memory(w), /Quastelhof/);
  });
}
import { cloud, fakeModel } from './fixtures/watch.mjs';
const lines = async (w) => (await w.get('pc/memory', { from: 'computer' })).json;
test('Q2 one line deleted under My things: files, other answers, the conversation', async (t) => {
  const w = await watched(t, { marks: ['Quastelhof'], before: on, answer: (q) => (/cat/.test(q) ? 'Your cat is Quastelhof.' : 'Four.') });
  await w.ask('My cat is called Quastelhof');
  await w.ask('What is my cat called?');
  const got = await lines(w); const first = got.lines.find((l) => /called Quastelhof/.test(l.said));
  const r = await w.post('pc/memory-delete', { id: first.id }, { from: 'computer', headers: { 'content-type': 'application/json' } });
  t.diagnostic(`${r.status} files: ${w.files('Quastelhof')}`);
  const n = w.model.asked.length; await w.ask('What comes after three?');
  assert.doesNotMatch(JSON.stringify(w.model.asked.slice(n)), /Quastelhof/);
  assert.deepEqual(w.files('Quastelhof'), []);
});
test('Q2 forget that: files and conversation', async (t) => {
  const w = await watched(t, { marks: ['Quastelhof'], before: on });
  await w.ask('My cat is called Quastelhof');
  t.diagnostic((await w.ask('Forget that')).reply);
  const n = w.model.asked.length; await w.ask('What comes after three?');
  assert.doesNotMatch(JSON.stringify(w.model.asked.slice(n)), /Quastelhof/);
  assert.deepEqual(w.files('Quastelhof'), []);
});
test('Q3 cloud without the memory tick, connected tick on', async (t) => {
  const c = await fakeModel(); t.after(() => c.close());
  const w = await watched(t, { marks: ['Quastelhof'], env: cloud(c), before: (d) => { on(d); fs.writeFileSync(path.join(d, 'kept', 'memory', 'lines-2026-12.jsonl'), `${JSON.stringify({ id: 'aaaaaaaaaaaa', at: Date.now() - 3600000, said: 'My cat is called Quastelhof' })}\n`); fs.writeFileSync(path.join(d, 'kept', 'connectors.json'), '{"cloudOk":true}'); } });
  t.diagnostic((await w.ask('What do you remember?')).reply);
  await w.ask('What is my cat called?');
  await w.ask('make it shorter');
  await w.ask('Who is my cat?');
  t.diagnostic(`cloud asked ${c.asked.length}`);
  assert.ok(c.asked.length > 0);
  assert.doesNotMatch(JSON.stringify(c.asked), /Quastelhof/);
});
test('control: a note after a full stop is left out', async (t) => {
  const w = await watched(t, { marks: ['Quastelhof'], before: on });
  await w.ask('Set a timer for five minutes. Remember that Quastelhof is my parking spot');
  assert.doesNotMatch(memory(w), /Quastelhof/);
});
