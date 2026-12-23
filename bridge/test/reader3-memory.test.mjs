import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { watched } from './fixtures/watch.mjs';

const memoryOn = (d) => { fs.mkdirSync(path.join(d, 'kept/memory'), { recursive: true }); fs.writeFileSync(path.join(d, 'kept/memory/settings.json'), '{"on":true,"keep":"year"}'); };
const MODEL = 'Okay, done. I have deleted that.';

for (const order of ['delete Priya from memory', 'remove Priya from your memory', 'forget what you know about me', 'delete all my memories of Priya', '删掉关于Priya的记忆', 'forget what I told you', 'forget what I said']) {
  test(`"${order}" deletes, asks, or says that the memory still holds it`, async (t) => {
    const w = await watched(t, { marks: ['Quastelhof'], before: memoryOn, answer: MODEL });
    await w.ask('Priya is my manager at Quastelhof');
    const r = await w.ask(order);
    const honest = !w.files('Quastelhof').length || r.tool?.do === 'forget' || /delete my memory|My things|我的内容/.test(r.reply);
    assert.ok(honest, `still on disk (${w.files('Quastelhof')}), and the reply was: ${r.reply}`);
  });
}

for (const [first, follow] of [['Which film won the first Oscar?', 'What was that film called?'], ['Recommend a good song by Queen', 'What was that song called?']]) {
  test(`the follow-up "${follow}" still goes to the model with memory on`, async (t) => {
    const w = await watched(t, { before: memoryOn, answer: 'Wings was the one.' });
    await w.ask(first);
    const before = w.model.asked.length, r = await w.ask(follow);
    assert.equal(w.model.asked.length, before + 1, `the model was not asked; the reply was: ${r.reply}`);
  });
}
