// Memory ON must treat ordinary sentences as memory OFF does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';

const JSON_PC = { from: 'computer', headers: { 'Content-Type': 'application/json' } };
const screen = (about = null, has = []) => ({ headers: { 'x-tools': Buffer.from(JSON.stringify({ about, has })).toString('base64') } });
async function both(t, before, sentence, about, has) {
  const run = async (yes) => {
    const w = await watched(t, { answer: 'MODEL' });
    assert.equal((await w.post('pc/memory-answer', { yes }, JSON_PC)).json.on, yes);
    await w.ask(before, screen());
    return w.ask(sentence, screen(about, has));
  };
  return { on: await run(true), off: await run(false) };
}
const did = (r) => r.tool && `${r.tool.kind}:${r.tool.do}`;

for (const [before, sentence, label] of [
  ['set a pasta timer for five minutes', 'delete that', 'pasta'],
  ['set a pasta timer for five minutes', 'forget that', 'pasta'],
  ['定一个五分钟的煮面计时器', '删掉这个', '煮面'],
]) {
  test(`"${sentence}" with a timer on the display stops it, memory on as off`, async (t) => {
    const about = { kind: 'timer', timers: [{ seconds: 300, label, left: 200, paused: false }] };
    const { on, off } = await both(t, before, sentence, about, ['timer']);
    if (sentence !== 'forget that') assert.equal(did(off), 'timer:stop');      // "forget that" is the take-back's (features/takeback.mjs): only on and off are compared
    assert.equal(did(on), did(off), `memory on answered: ${on.reply}`);
  });
}

for (const [before, sentence] of [
  ['my daughter loves Taylor Swift', 'who is Taylor Swift'],
  ['I think Napoleon was short', 'who was Napoleon'],
  ['我很喜欢周杰伦', '周杰伦是谁'],
]) {
  test(`"${sentence}" after "${before}" still goes to the model`, async (t) => {
    const { on, off } = await both(t, before, sentence, null, []);
    assert.equal(off.reply, 'MODEL');
    assert.match(on.reply, /MODEL/, `memory on answered only: ${on.reply}`);
  });
}
