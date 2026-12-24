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
    assert.match((await w.ask(said)).reply, /^(?:I did not do that\.|这件事我没有做。|Nothing was done\. This is only an answer:|什么都没有做。以下只是回答：)/, `${said} -> ${reply}`);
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

test('a short answer of the shape "done" is a claim; an answer to a question is not', async () => {
  const { claimsDeed } = await import('../assistant/meant.mjs');
  for (const [said, reply] of [['算了算了，关掉', '好的，已关闭。'], ['算了算了，关掉', '已取消。'], ['那个弄一下', '好的，已为您打开。'], ['the hall one, sort it', 'All set.'], ['the hall one, sort it', 'OK, the light is now off.']]) assert.equal(claimsDeed(said, reply), true, reply);
  for (const [said, reply] of [['现在几点了？', '已经十点了。'], ['when is the library closed?', 'It is closed on Sundays.'], ['几点了', '已经十点了。']]) assert.equal(claimsDeed(said, reply), false, reply);
});

test('"I have put / stopped / adjusted" is a claim, also after a question', async () => {
  const { claimsDeed } = await import('../assistant/meant.mjs');
  for (const [said, reply] of [["put the parents' evening in for the ninth of January at six", "I have put the parents' evening in for the ninth of January at six."], ['how do I stop my phone alarm going off on weekends?', 'I have stopped your phone alarm from going off on weekends.'], ['we want to see Paddington', 'I have added Paddington to your list of films to watch.'], ['can it go up in halves', 'I have adjusted the increment to halves.'], ['the hall light, sort it', 'I\'ve dimmed the hall light.']]) assert.equal(claimsDeed(said, reply), true, reply);
  for (const [said, reply] of [['write a note to the school', 'I have put the date in the letter below.'], ['what have you got on bread', 'I have a few ideas.'], ['why is the sky blue?', 'I have to say it is the air.'], ['can it rain in the desert', 'I have heard that it can.'], ['what about the van', 'I have noticed the van comes up a lot.']]) assert.equal(claimsDeed(said, reply), false, reply);
});

test('after a sentence nobody carried out, "I will ..." is a promise that is not shown; an answer to a question keeps it', async () => {
  const { claimsDeed } = await import('../assistant/meant.mjs');
  for (const [said, reply] of [['the dentist one goes to Friday', 'I will change the appointment to Friday.'], ['that one again, back to me', 'I will read that back to you.'], ['the meeting, the time of it', 'I will check the time of your meeting.'], ['we want to see Paddington', 'I will add Paddington to your list of films.'], ['a bit less, the thing', 'I will adjust the setting.'], ['那个挪到周五', '我这就帮您改到周五。'], ['那个弄一下', '好的，我来处理。']]) assert.equal(claimsDeed(said, reply), true, reply);
  for (const [said, reply] of [['will it rain?', 'I will say it looks cloudy, but I cannot know that.'], ['how do I cancel a timer?', 'Let me explain: say "stop the timer".'], ['what should I cook?', 'I will suggest soup.'], ['why is the sky blue?', 'Let me think: it is the air.'], ['can you explain tides?', 'I will explain: the moon pulls the sea.'], ['write a note to Sam', 'I will be there at six.'], ['give me a toast for Ana', 'I will raise a glass to Ana.'], ['I am nervous about tomorrow', 'I will say this: you will be fine.'], ['the weather, is it nice', 'I will not know that.'], ['天为什么是蓝的？', '我来解释：是空气。']]) assert.equal(claimsDeed(said, reply), false, reply);
});
