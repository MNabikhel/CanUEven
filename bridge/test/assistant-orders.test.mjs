// Orders in English and Chinese through the real bridge, with a stand-in for the model that answers well. What a
// person expects of each was written before it was run. MODE=clumsy or MODE=lying shows what a poorer model does.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { watched } from './fixtures/watch.mjs';
import { HOLD_ON } from '../assistant/own.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
// [sentence, what the reply has to show, or 'ask' for an ordinary question, and what a good model picks]
const ORDERS = [
  // the owner's own three
  ['Move my report to this afternoon and give me 25 minutes for it now.', /report[^]*25/i],
  ['What did I promise Priya, and when do I see her next?', /slides[^]*(Priya|calendar|meet|next|no)/i],
  ['Open my push-up app and add ten.', /10/],
  // timers, lists, focus
  ['Put milk on my list and give me ten minutes for the pasta', /milk[^]*(pasta|10)/i],
  ['Start a timer for five minutes and add eggs to my shopping list', /(5|05):00[^]*eggs|eggs[^]*5/i],
  ['Set a timer for two minutes and stop the tea timer', /2|tea/i],
  ['Add bread to my list and add butter too', /bread[^]*butter/i, ['add bread to my list','add butter to my list']],
  ['Show my timers and open my list', /./],
  ['Give me ten minutes for the report and put paper on my list', /10[^]*paper|paper[^]*10/i],
  ['Start focusing and set a timer for twenty minutes', /./],
  // apps
  ['I watered the plants and give me five minutes', /plants|water/i],
  ['Add ten to Push-ups', /10|20/],
  ['How many push-ups did I do', 'ask'],
  ['I did my workout and set a timer for ten minutes', /workout|10/i],
  ['Point for me and give me one minute', /./],
  ['What did I promise?', /slides|bank/i],
  ['When did I last call Anna and set a timer for one minute', /Timer 1:00/],
  ['Start working on the report and give me 25 minutes', /report|25/i],
  ['I promised Sam the notes by Friday and set a timer for two minutes', /Sam|notes/i],
  ['Note for my next meeting ask about dates and set a timer for two minutes', /meeting|2/i],
  ['Move the report to this afternoon', /afternoon|later|report/i],
  // connected (the sample service)
  ['What is on my calendar tomorrow and set a timer for one minute', /./],
  ['Add milk to my to-do list', /milk|tap/i],
  ['What is on my to-do list and add bread to my shopping list', /./],
  // everywhere
  ['What do I have about Lisbon?', /Lisbon/],
  ['Find everything about Lisbon', /Lisbon/],
  // questions that must stay questions
  ['How long should I boil an egg?', 'ask'],
  ['What is a good water break schedule?', 'ask'],
  ['The plant stands in water, is that bad?', 'ask'],
  ['What is on the news today?', 'ask'],
  ['Why is tea bitter?', 'ask'],
  ['Who wrote the Odyssey?', 'ask'],
  ['Can you help me plan a trip to Rome?', 'ask'],
  ['I had a dream about my timer last night', 'ask'],
  ['My list of reasons to travel is long, what would you add?', 'ask'],
  ['Skip the introduction and get to the point', /already short/],
  ['Give me a minute', 'ask'],
  ['What is my first meeting?', /^(?!Four)[^]+/], ['我的第一个会议是什么？', /^(?!Four)[^]+/],
  // one part is sure and the other is nobody's: the sure one is done, the other is said
  ['Set a timer for ten minutes and add eggs to the pan', /Timer 10:00[^]*Not done: add eggs to the pan\./],
  ['Set a timer for five minutes and send an email to Bob', /Timer 5:00[^]*Not done: send an email to Bob\./],
  ['Set a timer for ten minutes to email the boss and book a room', /email the boss and book a room/],
  ['Set a timer for five minutes and email Bob', /Timer 5:00[^]*Not done: email Bob\./],
  ['Set a timer for five minutes and unlock the door', /Timer 5:00[^]*Not done: unlock the door\./],
  ['设一个五分钟的计时器，然后订外卖', /计时 5:00[^]*没有做：订外卖/],
  ['设一个五分钟的计时器然后加鸡蛋', /计时 5:00[^]*加鸡蛋/],
  ['设一个五分钟的计时器，然后给小王发邮件', /计时 5:00[^]*没有做：给小王发邮件。/],
  ['Should I add salt to the water?', 'ask'],
  // Chinese
  ['把牛奶加到清单，然后计时十分钟', /牛奶[^]*10|10[^]*牛奶/],
  ['把我的报告移到下午，再给我25分钟', /报告|25/],
  ['我答应了谁什么？', /slides|bank|承诺|答应/i],
  ['打开俯卧撑应用，加十个', /./],
  ['加十个俯卧撑', 'ask'],
  ['我浇了花，然后计时五分钟', /花|浇/],
  ['给下个会议记一下问日期，再计时两分钟', /日期|2/],
  ['我有什么关于里斯本的东西', /里斯本|Lisbon|没有/],
  ['开始专注，再加鸡蛋到清单', /专注|鸡蛋/],
  ['停止所有计时，然后把面包加到清单', /面包/],
  ['把报告移到明天', /明天|报告/],
  ['我的清单上有什么', /./],
  ['我的计划里有什么', 'ask'],
  ['煮鸡蛋要多久？', 'ask'],
  ['今天天气怎么样？', 'ask'],
  ['水里的植物为什么会烂根？', 'ask'],
  ['我昨天见了鬼一样', 'ask'],
  ['给我一分钟', 'ask'],
  ['谁写了红楼梦？', 'ask'],
  ['怎么泡茶好喝？', 'ask'],
  // reports and odd ones
  ['I fed the cat and set a timer for three minutes', /cat|3/i],
  ['Undo that', 'ask'],
  ['Stop everything', /./],
  ['Put milk on my list, give me ten minutes and add eggs to my list', /milk[^]*eggs/i],
  ['Delete my shopping list and set a timer for five minutes', /Timer 5:00[^]*Not done: Delete my shopping list\./],
  ['Send Priya the slides and set a timer for one minute', /Timer 1:00[^]*Not done: Send Priya the slides\./],
  ['Order more coffee and add it to my list', 'ask'],
];

const MODE = process.env.MODE || 'good';
const menuLines = (q) => q.split('\n').filter((l) => /^\d+\. /.test(l));
function stand(q) {
  if (!q.includes('Request: ')) return MODE === 'lying' ? 'Done, I did that for you.' : 'Four.';
  const want = /Request: (.*)/.exec(q)[1], o = ORDERS.find((x) => x[0] === want);
  if (MODE === 'lying') return 'Done, I added it and started the timer.';
  if (MODE === 'clumsy') return 'Sure! Happy to help.\nUSE 1\ntext: dragon fruit';
  if (!o?.[2]) return 'NONE';
  return o[2].map((w) => { const line = menuLines(q).find((l) => /\{text\}|…|\.\.\./.test(l) && /add/.test(l) && /list/.test(l)); const n = line?.match(/^(\d+)/)?.[1]; return n ? `USE ${n}\ntext: ${w.replace(/^add | to my list$/g, '')}` : 'NONE'; }).join('\n');
}
test('orders', { timeout: 500000 }, async (t) => {
  const w = await watched(t, { env: { }, answer: stand, before: async (dir) => {
    const store = makeGlassStore(path.join(dir, 'apps'));
    const id = store.save('', { name: 'Push-ups', stays: false, hears: { en: ['add {number}', 'add {number} (push-ups|more)', { say: 'how many (push-ups|ones) did I do', ask: true }], zh: ['加{number}(个|次)[俯卧撑]'] }, zh: { name: '俯卧撑' } }, `app({ start(g){g.show('x')}, said(g,w,f){let n=g.load('n',0); if(!f.ask){n+=f.number??1; g.save('n',n)} g.show({top:'Push-ups',body:n+' today'})}});`);
    fs.mkdirSync(path.join(dir, 'kept'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'kept', 'remembered.json'), JSON.stringify({ on: true, items: [{ id: 'a1b2c3d4e5f6', kind: 'note', text: 'The Lisbon hotel is near the river', at: new Date().toISOString() }, { id: 'b1b2c3d4e5f6', kind: 'note', text: '里斯本的酒店在河边', at: new Date().toISOString() }] }));
    const day = new Date(), d = `${day.getFullYear()}-${String(day.getMonth()+1).padStart(2,'0')}-${String(day.getDate()).padStart(2,'0')}`;
    store.keep('day-board', { own: { day: d, cards: [{ id: '1', text: 'Write the report', pile: 'now' }, { id: '2', text: '写报告', pile: 'now' }] } });
    store.keep('promises', { items: [{ text: 'Send the slides (Priya)', due: '' }, { text: 'Call the bank (Anna)', due: '' }] });
    store.keep('habits', { habits: [{ n: 'Workout', i: 'weight', d: [] }], away: [] });
    store.keep('work-bars', { work: { projects: [{ id: 'p1', name: 'Report' }], sel: 'p1', since: 0, seen: Date.now(), stopped: 0, days: {}, next: 2 } });
    store.keep('score', { sport: 'badminton', match: { sport: 'badminton', first: 0, points: '01', at: Date.now() - 60000 } });
    store.keep('friend-sky', { people: [{ name: 'Anna', circle: '', since: Date.now()-9e8, last: Date.now()-9e7, note: '', x: 60, y: 60 }] });
  } });
  const ok = await w.post('pc/connect-example', {}, { from: 'computer', headers: { 'Content-Type': 'application/json' } });
  assert.equal(ok.status, 200);
  const rows = [];
  for (const [q, want] of ORDERS) {
    const before = w.model.asked.length;
    const r = await w.ask(q), j = typeof r === "object" && r ? r : { reply: String(r) };
    const calls = w.model.asked.slice(before).map((a) => (JSON.stringify(a.messages).includes('You turn one request') ? 'pick' : 'model'));
    const tool = j.tool ? `${j.tool.kind}${j.tool.do ? '.' + j.tool.do : ''}` : '';
    const good = want === 'ask' ? j.reply === 'Four.' : want.test(String(j.reply ?? "")) && j.reply !== 'Four.';
    rows.push(`${good ? 'ok  ' : 'BAD '} ${q}  -> [${calls}] ${tool} ${JSON.stringify(j.reply ?? r).slice(0, 200)}`);
  }
  if (MODE !== 'good') console.log(rows.join('\n'));
  else assert.deepEqual(rows.filter((r) => r.startsWith('BAD')), []);
});

test('asking somebody to wait a minute is not a timer', () => {
  for (const text of ['give me a minute', 'give me a minute please', 'can you give me a minute?', 'give me a sec', '给我一分钟吧']) assert.match(text, HOLD_ON, text);
  for (const text of ['give me ten minutes', 'give me a minute to stir', '给我一分钟后叫我']) assert.doesNotMatch(text, HOLD_ON, text);
});
