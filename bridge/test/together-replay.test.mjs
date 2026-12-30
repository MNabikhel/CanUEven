// Sentences said while an app is being shaped, and ordinary ones said beside it. Each line printed says what
// happened to it. A shaping sentence must reach the app (a change, a card, or the way back), an aside never may.
import test from 'node:test';
import assert from 'node:assert/strict';
import { together, reply, until } from './fixtures/together.mjs';

// six conversations, 44 sentences: the app each begins with, and what is said about it
const TALKS = [
  ['Make me an app that counts my push-ups, goal twenty.', ['goal thirty', 'make the numbers bigger', 'can you show how many days in a row', 'what else could it do', 'add a cheer when I reach the goal', 'call it Morning Push-Ups', 'undo that', 'redo that']],
  ['Make me an app that counts glasses of water, goal eight.', ['ten glasses is better', 'count two at a time', 'could we add a reminder line', 'why is it showing zero', 'put a drop on it', 'no not like that', 'that is it']],
  ['Make me an app that keeps score and draws a wave.', ['add a second player', 'make the wave bigger', 'can the score go down too', 'I do not like it', 'show the best score', 'say it more simply', 'done']],
  ['做一个记俯卧撑的应用，目标二十', ['目标改成三十', '数字大一点', '能不能显示连续几天', '它还能做什么', '达到目标时加个表扬', '改个名字叫晨练', '撤销', '恢复']],
  ['做一个记喝水的应用，目标八杯', ['十杯比较好', '一次加两杯', '能加一行提醒吗', '为什么显示零', '放一个水滴图案', '不是这样的', '好了']],
  ['给我做一个画波浪的记分应用', ['再加一个玩家', '波浪大一点', '分数能不能减', '我不喜欢', '显示最高分', '说简单一点', '就这样']],
];
// 40 ordinary asides, said while an app is open
const ASIDES = ['what is the capital of France', 'what time is it in Tokyo', 'how do you spell necessary', 'why is the sky blue', 'who wrote Hamlet', 'how long do I boil an egg', 'what is twelve times fourteen', 'translate good morning into Spanish',
  'tell me a joke', 'what does serendipity mean', 'how far is the moon', 'is it safe to eat raw eggs', 'what should I cook tonight', 'how do I get a stain out of a shirt', 'what is a good name for a cat', 'when did the Berlin wall fall',
  'how many ounces in a pound', 'what is the difference between a virus and a bacterium', 'give me a word that rhymes with orange', 'what can I say to a friend who lost their job', 'can you add 17 and 25', 'which is bigger a gallon or five liters', 'how do I make friends', 'what is the score in a tennis tie break',
  'make me a sentence with the word although', 'how can I count to ten in German', 'change of plans, how do I cancel a flight', 'what would you add to a tomato soup',
  '法国的首都是哪里', '天为什么是蓝的', '鸡蛋煮多久', '讲个笑话', '怎么去掉衣服上的污渍', '月亮有多远', '今晚吃什么好', '二加二等于几', '怎么用德语数到十', '给猫起个名字', '谁写的红楼梦', '把早上好翻译成英语'];
// fifteen a tired person says
const TIRED = [['uh make it uh bigger', 'reach'], ['goal um goal twenty five', 'reach'], ['no the other way round', 'reach'], ['the thing, the number, bigger', 'reach'], ['can it just not do that', 'reach'], ['ugh put it back', 'reach'], ['add add a line at the bottom', 'reach'], ['bit less busy please', 'reach'],
  ['what was I doing', 'aside'], ['am I out of milk', 'aside'], ['so tired what day is it', 'aside'], ['remind me to sleep at eleven', 'aside'], ['whatever never mind', 'aside'], ['ok ok good night', 'aside'], ['how much longer is this day', 'aside']];

/** What happened to a sentence: 'changed', 'card', 'back', 'said', 'answered' (the chat model), 'other'. */
function happened(r) {
  const t = r.tool, words = `${r.reply ?? ''}`;
  if (t?.kind === 'builder') return t.do === 'offer' ? `card${t.name ? ` for ${t.name}` : ''}` : ['watch', 'changed', 'then'].includes(t.do) ? 'changed' : t.do === 'said' ? 'said' : `builder ${t.do}`;
  if (t?.kind === 'meant') return 'card';
  if (/redo that|undo that|as it was|change again|Kept\.|撤销|恢复|改回|保留/.test(words)) return 'back';
  if (t?.kind === 'app') return /changed|改好|already|已经/.test(words) ? 'changed' : `app ${t.do ?? 'screen'}`;
  if (/An ordinary answer/.test(words)) return 'answered';
  return t ? `other tool: ${t.kind}` : `words: ${words.replace(/\s+/g, ' ').slice(0, 70)}`;
}
const REACHED = /^(?:changed|card|back|said|builder )/;
/** Until no app is being built or changed any more. */
const made = (g) => until(async () => !(await g.call('pc/own-apps')).jobs?.some((j) => j.state === 'building'));
/** An app of the talk on the display, as it is while it is shaped. */
const onApp = async (g, name) => { if (g.tools.open !== 'app') await g.say(/[\u4e00-\u9fff]/.test(name) ? `打开${name}` : `open ${name}`); };
const begin = async (g, wish) => {
  g.answers.push(reply(/[\u4e00-\u9fff]/.test(wish) ? '波浪记分' : 'Wave Score', 'wave'));    // for a wish that needs a model
  let r = await g.say(wish);
  if (r.tool?.do === 'offer') { await g.tap(); }
  if (r.tool?.id) await until(async () => !['building', 'asking'].includes((await g.call(`do/builder-news?id=${r.tool.id}`)).state));
  const made = (await g.call('pc/own-apps')).apps?.filter((a) => !a.included).at(-1);
  if (made) await g.say(/[\u4e00-\u9fff]/.test(wish) ? `打开${made.name}` : `open ${made.name}`);
  g.answers.length = 0;
  if (made) g.answers.push(...Array(12).fill(reply(made.name, 'wave')));    // a change keeps the app's name, as a real model does
  return made?.name ?? '';
};

// Known gaps: sentences that do not reach the app yet; none now. A new miss turns the check red, and so does a
// repaired one that is still listed here: take it off the list then.
const KNOWN_GAPS = [];

test('44 sentences that shape an app, in six talks', { timeout: 300000 }, async (t) => {
  const lost = [];
  let n = 0, g = await together(); t.after(() => g.close());
  for (const [wish, said] of TALKS) {
    if (n) g = await g.anew();                                         // each talk on its own: nothing is carried over
    const name = await begin(g, wish);
    t.diagnostic(`--- ${wish} -> ${name || 'NO APP'}`);
    for (const text of said) {
      if (!/^(?:that is it|done|好了|就这样)$/.test(text)) await onApp(g, name);
      const what = happened(await g.say(text)); n++;
      t.diagnostic(`${text} => ${what}`);
      if (!name || !REACHED.test(what)) lost.push(`${text} => ${what}`);
      if (/^card/.test(what)) await g.doubleTap();                     // "just answer": the next sentence starts clean
      // a change a model makes is waited for, as a person waits for "is changed"
      await made(g);
    }
  }
  assert.equal(n, 44);
  assert.deepEqual(lost.map((l) => l.split(' => ')[0]), KNOWN_GAPS, `${n - lost.length} of ${n} reached the app:\n${lost.join('\n')}`);
});

for (const cloud of [false, true]) {
  test(`ordinary asides stay ordinary, ${cloud ? 'and nothing of them goes to a cloud builder' : 'with the builder on this computer'}`, { timeout: 300000 }, async (t) => {
    const g = await together({ cloud }), taken = []; t.after(() => g.close());
    const name = await begin(g, 'Make me an app that counts my push-ups, goal twenty.'), before = g.builds();
    const asides = [...ASIDES, ...TIRED.filter((x) => x[1] === 'aside').map((x) => x[0])];
    for (const text of asides) {
      await onApp(g, name);
      const what = happened(await g.say(text));
      if (!cloud) t.diagnostic(`${text} => ${what}`);
      if (REACHED.test(what)) taken.push(`${text} => ${what}`);
    }
    assert.equal(ASIDES.length, 40);
    assert.equal(g.builds(), before, 'a model was asked to build or change something');
    assert.deepEqual(taken, []);
  });
}

test('a tired person\'s ways of shaping it', { timeout: 200000 }, async (t) => {
  const g = await together(), lost = []; t.after(() => g.close());
  const name = await begin(g, 'Make me an app that counts my push-ups, goal twenty.');
  for (const [text, want] of TIRED) {
    if (want !== 'reach') continue;
    await onApp(g, name);
    const what = happened(await g.say(text));
    t.diagnostic(`${text} => ${what}`);
    if (!REACHED.test(what)) lost.push(`${text} => ${what}`);
    if (/^card/.test(what)) await g.doubleTap();
  }
  assert.equal(TIRED.length, 15);
  assert.deepEqual(lost, []);
});
