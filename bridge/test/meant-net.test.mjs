// A second net under the model's one word: no feature did anything, so an answer that says something was done is
// never shown, also when the model leaves the word out or gets it wrong. A question's answer is always shown.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';

test('a model that claims a deed and leaves the word out is not believed', async (t) => {
  let answer = 'Done.';
  const w = await watched(t, { answer: () => answer });
  for (const [said, reply] of [['the hall one, sort it', "I've added it."], ['fit me in a sprint block', 'Done.'], ['那个弄一下', '搞定'], ['那个弄一下吧', '已设置好了。']]) {
    answer = reply;
    assert.match((await w.ask(said)).reply, /^(?:I did not do that\.|这件事我没有做。)/, `${said} -> ${reply}`);
  }
});
test('a question is answered, whatever word the model put first', async (t) => {
  let answer = '';
  const w = await watched(t, { answer: () => answer });
  for (const said of ['who has the van on friday?', 'remind me what I told you about the van?', 'why does bread rise?', '面包为什么会发起来？']) {
    answer = '[order] Fine words.';
    const got = (await w.ask(said)).reply;
    assert.doesNotMatch(got, /I did not do that|这件事我没有做/, said);
  }
});
