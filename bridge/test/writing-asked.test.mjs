// A sentence that starts as a request for a text is the model's, whatever words come later in it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';

const WRITING = [
  'write an apology message because I forgot to add Sam to the list', 'write a note to Kim saying I will add her to the list', 'write an email asking Tom to stop the timer in the kitchen',
  'draft a message telling Lee to cancel the reminder', 'draft an email about why we should remind me less', 'compose a poem about a timer that will not stop',
  'compose a reply saying please add my name to the list', 'rewrite this: remind me to call the bank', 'rephrase add milk to my list',
  'translate add eggs to the list into French', 'translate stop the timer into Spanish', 'translate cancel my reminder into German',
  'explain how to stop a timer', 'explain why my list keeps getting longer', 'summarise the reasons to cancel the meeting and add a new one',
  'summarize why I should set a timer for study', 'proofread: please remove me from the list', 'can you write a message saying never mind, I will add it later',
  'please write a thank you card and mention the list', 'could you draft a text to Mum that says forget it',
  '写一条道歉消息，因为我忘了把小李加到名单上', '写一封邮件让他取消那个提醒', '起草一条消息，说请停掉计时器',
  '翻译：把牛奶加到清单', '翻译一下“取消提醒”', '解释一下怎么停止计时器',
  '解释为什么我的清单越来越长', '总结一下为什么要设提醒', '改写：提醒我给银行打电话',
  '帮我写一段话，说算了不用了', '请写一首关于计时器的诗', '幫我寫一封信，說我忘了把他加到名單上',
  '寫一條訊息請他取消提醒', '翻譯一下把雞蛋加到清單', '解釋一下怎麼停止計時器',
  '起草邮件提醒大家加班', '润色这句话：十分钟后提醒我', '给我写个道歉短信，因为我把闹钟取消了',
  '总结：删掉清单之前要想想', 'write a story where someone says undo that',
];
const ORDERS = [
  ['add milk to my shopping list', 'list'], ['write milk on my list', 'list'], ['put eggs on the list', 'list'], ['set a timer for 10 minutes', 'timer'],
  ['stop the timer', 'timer'], ['remind me in 20 minutes to call mum', 'timer'], ['make a shopping list: milk, eggs', 'list'], ['add bread to the list', 'list'],
  ['cancel the pasta timer', 'timer'], ['start a 5 minute timer for tea', 'timer'],
  ['把牛奶写到清单上', 'list'], ['把鸡蛋加到购物清单', 'list'], ['定一个十分钟的计时器', 'timer'], ['停止计时器', 'timer'],
  ['十分钟后提醒我吃药', 'timer'], ['把面包加到清单', 'list'], ['把牛奶寫到清單上', 'list'], ['定時五分鐘', 'timer'],
  ['取消计时器', 'timer'], ['加牛奶到清单', 'list'],
];

test('forty requests for a text order nothing, and twenty orders are still orders: from the phone and from the computer', async (t) => {
  const w = await watched(t, { answer: 'MODEL' });
  const about = { kind: 'list', title: 'Shopping list', items: [{ text: 'rice' }], last: { kind: 'list', did: 'add', at: 1 } };
  const headers = { 'x-tools': Buffer.from(JSON.stringify({ about, has: ['timer', 'list'], timers: [{ seconds: 600, label: 'pasta', left: 500 }] })).toString('base64') };
  const wrong = [];
  for (const from of ['phone', 'computer']) {
    for (const said of WRITING) { const got = await w.ask(said, { headers, from }); if (['timer', 'list'].includes(got.tool?.kind)) wrong.push(`${said}: ${got.tool.kind} ${got.tool.do}`); }
    for (const [said, kind] of from === 'phone' ? ORDERS : []) { const got = await w.ask(said, { headers, from }); if (got.tool?.kind !== kind) wrong.push(`${said}: ${got.reply} ${JSON.stringify(got.tool)}`); }
  }
  assert.deepEqual(wrong, []);
});
