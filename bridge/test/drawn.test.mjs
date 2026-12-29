// Answers as pictures: what is asked for (features/drawn.mjs), the pictures (glasses/raster.js, draw.js),
// how they are put on the glasses (glasses/display.js), and that every screen fits.
import test from 'node:test';
import assert from 'node:assert/strict';
import drawn, { drawnRequest, saidNumbers, readNumber, showNumber, readBars, readChinese, readWords, looksRight, pinyin } from '../features/drawn.mjs';
import { toolRequest } from '../features/basics.mjs';
import { makeTools, PASS } from '../glasses/index.js';
import { makePicture, gray4 } from '../glasses/raster.js';
import { readStrokes, bigWords, bars } from '../glasses/draw.js';
import { heapText } from './fixtures/heap.mjs';
import { makePictures, pieces } from '../glasses/display.js';
import { widthOf, pixelsOf } from '../glasses/text.js';

const write = (text, to = 'chinese') => ({ kind: 'write', text, to });
const model = (about) => ({ kind: 'bars', about, rows: null });
test('a clear request is drawn', () => {
  for (const [said, want] of [
    ['How do you write thank you in Chinese?', write('thank you')], ['how do I write good luck in Chinese characters', write('good luck')], ['How is dragon written in Mandarin?', write('dragon')],
    ["What's the Chinese character for love?", write('love')], ['show me hello in Japanese letters', write('hello', 'japanese')], ['How do you spell thank you in French?', write('thank you', 'french')],
    ['Can you show me how to write peace in Arabic', write('peace', 'arabic')], ['how do you write the word water in Russian', write('water', 'russian')], ['stroke order of dragon', write('dragon')], ['how do you write book in Chinese', write('book')], ['How do you write good morning in Korean?', write('good morning', 'korean')],
    ['谢谢怎么写？', write('谢谢')], ['龙字怎么写', write('龙')], ['“谢”字的笔顺', write('谢')], ['怎么写龙这个字', write('龙')], ['谢谢用英语怎么写', write('谢谢', 'english')], ['how do you write 谢谢', write('谢谢')],
    ['How do you spell necessary?', { kind: 'spell', text: 'necessary' }], ['spell rhythm', { kind: 'spell', text: 'rhythm' }], ['how is Siobhan spelled', { kind: 'spell', text: 'Siobhan' }],
    ['show me a big clock', { kind: 'clock' }], ['Big clock.', { kind: 'clock' }], ['open the clock', { kind: 'clock' }], ['打开大时钟', { kind: 'clock' }],
    ['Compare the calories of rice, bread and potatoes.', model('calories of rice, bread and potatoes')], ['compare the height of Everest and K2', model('height of Everest and K2')],
    ['compare France and Spain by population', model('population of France and Spain')], ['show me a bar chart of the population of Germany, France and Spain', model('the population of Germany, France and Spain')],
    ['How do you write thank you in Mandarin Chinese?', write('thank you')], ['How do you write, thank you, in Chinese?', write('thank you')], ['How do you write the Chinese character for love?', write('love')],
    ['How do you write how much is it in Chinese?', write('how much is it')],
    ['Big clock please', { kind: 'clock' }], ['Spell Wednesday for me', { kind: 'spell', text: 'Wednesday' }], ['How do you spell necessary in English?', { kind: 'spell', text: 'necessary' }],
    ['How do you write congratulations in Japanese?', write('congratulations', 'japanese')], ['名字怎么写', write('名字')], ['谢谢的谢字怎么写', write('谢')], ['谢谢的谢怎么写', write('谢')], ['帮我看看龟怎么写', write('龟')], ['谢谢用葡萄牙语怎么写', write('谢谢', 'portuguese')],
    ['你好怎么写', write('你好')], ['我爱你怎么写？', write('我爱你')], ['谢谢你怎么写', write('谢谢你')], ['你好用日语怎么写', write('你好', 'japanese')], ['怎么写谢谢', write('谢谢')],
    ['Right happy birthday in Chinese characters.', write('happy birthday')], ['How do you right thank you in Chinese?', write('thank you')],
    ['中国和美国的人口比较', model('中国和美国的人口')], ['chart of the population of France and Spain', model('the population of France and Spain')],
    ['比较米饭、面包和土豆的热量', model('米饭、面包和土豆的热量')],
  ]) { assert.deepEqual(drawnRequest(said), want, said); assert.equal(toolRequest(said), null, said); }
});

test('an ordinary question stays one', () => {
  for (const said of ['How do you write a letter in Spanish?', 'how do you write a good essay', 'write a poem in Chinese', 'write an email in French', 'How do you write the date in German?', 'how do I write in Japanese', 'how do you write emails in French', 'how do you write my name in Chinese', 'how do you write good code in German',
    'how do you say thank you in Chinese', 'what does the Chinese character for love look like in calligraphy history', 'compare rice and bread', 'compare the plots of Hamlet and Macbeth', 'compare the price of my two offers',
    'compare the calories', 'compare the advantages of trains and planes', 'what is a bar chart', 'when should I use a bar chart', 'how do I make a bar chart in Excel', 'what time is it', 'how does a clock work', 'who invented the clock',
    'how do you spell it', 'turn on spell check', 'spell check this for me', 'how many calories are in rice', 'show me the time in Tokyo', 'what is the population of France', 'how do you write clean code',
    'How do you write checks in English?', 'how do you write love songs in Spanish', 'how do you write vertically in Japanese', 'How do you write from right to left in Arabic?', 'how are verbs written in Russian',
    'Bars with live music and food', 'Make a chart of the pros and cons of nuclear energy', 'Graph of sine and cosine', 'Chart of accounts and ledgers', 'Compare the weight of evidence and arguments in this case', 'Compare the areas of concern and improvement',
    'Compare the size of my team and yours', 'spell bee', 'How do you spell grey or gray?', 'What is the Chinese character for dragon and what does it mean?', 'bar chart of apple 3 kg, pear 5 lb',
    'Compare the size of a horse, a cat and a dog, and explain why.', 'right turn signs in Spain', '他们怎么写', '大学申请怎么写',
    '会议纪要怎么写', '周报怎么写', '请假条怎么写', '摘要怎么写', '地址用英文怎么写', '用图表说明原因和结果', '龙的繁体字怎么写', '比较我们部门和他们部门的人口',
    '作文怎么写', '简历怎么写', '这封信怎么写', '比较一下这两个方案', '比较苹果和安卓的优点', '现在几点', '时钟是谁发明的', '米饭的热量是多少', '你怎么写', '', '  ']) assert.equal(drawnRequest(said), null, said);
});

test('while Work IQ is on, a chart of numbers that were not said is left to it', () => {
  assert.equal(drawnRequest('show me a bar chart of sales in the north, south and west', { workIq: true }), null);
  for (const said of ['compare the size of our sales pipeline in Berlin and Munich', 'compare the size of Berlin and Munich', 'Compare the average age of our customers and employees', '比较北京和上海的面积']) assert.equal(drawnRequest(said, { workIq: true }), null, said);
  assert.ok(drawnRequest('compare the calories of rice and bread', { workIq: true }));
  assert.ok(drawnRequest('bar chart of rent 900, food 400 and travel 150', { workIq: true }).rows);
});

test('numbers that were said become bars without a model', () => {
  assert.deepEqual(saidNumbers('rent 900, food 400 and travel 150').map((r) => [r.name, r.value, r.text]), [['Rent', 900, '900'], ['Food', 400, '400'], ['Travel', 150, '150']]);
  assert.deepEqual(saidNumbers('rent $1,200 and food $400').map((r) => r.text), ['$1,200', '$400']);
  assert.deepEqual(saidNumbers('yes 60 percent and no 40 percent').map((r) => [r.value, r.text]), [[60, '60%'], [40, '40%']]);
  const said = (s) => saidNumbers(s)?.map((r) => [r.name, r.value]) ?? null;
  assert.deepEqual(said('revenue 1.5M and costs 900k'), [['Revenue', 1.5e6], ['Costs', 9e5]]);
  assert.deepEqual(said('revenue 1.2m, costs 800k'), [['Revenue', 1.2e6], ['Costs', 8e5]]);
  assert.deepEqual(said('revenue 2 mil and costs 1 mil'), [['Revenue', 2e6], ['Costs', 1e6]]);
  assert.deepEqual(said('rent 1.5k and food 400'), [['Rent', 1500], ['Food', 400]]);
  assert.deepEqual(said('Monday minus 5, Tuesday minus 3'), [['Monday', -5], ['Tuesday', -3]]);
  assert.deepEqual(said('Q1 100, Q2 200 and Q3 300'), [['Q1', 100], ['Q2', 200], ['Q3', 300]]);
  assert.deepEqual(said('R and D 100, sales 200'), [['R and D', 100], ['Sales', 200]]);
  assert.deepEqual(said('房租900，吃饭400'), [['房租', 900], ['吃饭', 400]]);
  assert.deepEqual(saidNumbers('the shed 5 m and the house 9 m').map((r) => r.text), ['5 m', '9 m']);
  assert.deepEqual(said('rent nine hundred, food four hundred and travel one hundred and fifty'), [['Rent', 900], ['Food', 400], ['Travel', 150]]);
  assert.deepEqual(said('Monday minus five, Tuesday twenty-one'), [['Monday', -5], ['Tuesday', 21]]);
  assert.deepEqual(said('房租九百，吃饭四百，交通一百五十'), [['房租', 900], ['吃饭', 400], ['交通', 150]]);
  assert.deepEqual(said('电费一百五，水费一千零二十，房贷一万二'), [['电费', 150], ['水费', 1020], ['房贷', 12000]]);
  assert.ok(drawnRequest('Bar chart: rent 900, food 400').rows);
  assert.equal(said('apple 3 kg, pear 5 lb'), null);
  assert.equal(saidNumbers('rent, food and travel'), null);
});

test('an amount said in two units is not read as a name and a number', () => {
  for (const said of ['me 1 hour 30 minutes, you 45 minutes', 'me 5 foot 11, you 6 foot', 'me one hour 30 minutes, you 45 minutes', '我1小时30分钟，你45分钟']) assert.equal(saidNumbers(said), null, said);
  assert.equal(drawnRequest('bar chart of me 1 hour 30 minutes, you 45 minutes'), null);
  assert.deepEqual(saidNumbers('2023年100，2024年200').map((r) => r.value), [100, 200]);
});
test('a row in another unit than the title names gives no chart', () => {
  assert.deepEqual(readBars('TITLE: Weight (kg)\nElephant: 6000\nMouse: 20 g').rows, []);
  assert.deepEqual(readBars('TITLE: 重量（千克）\n大象: 6000\n老鼠: 20克', true).rows, []);
  assert.equal(readBars('TITLE: Weight (kg)\nElephant: 6000 kg\nDog: 30 kilograms').rows.length, 2);
  assert.equal(readBars('TITLE: Top speed (km/h)\nCar: 200 km per hour\nTrain: 300').rows.length, 2);
});
test('long names and values stay on their own line beside their bar', () => {
  const s = bars(['Washington Monument', 'Eiffel Tower', 'Empire State Building'].map((name) => ({ name, value: 1, text: '1,000,000 kilometres' })), { words: [] });
  for (const t of s.texts) for (const line of t.text.split('\n')) assert.ok(pixelsOf(line) <= t.w, `"${line}" in ${t.w}`);
});
test('numbers are read as models write them', () => {
  for (const [line, value] of [['130', 130], ['about 1,300 kcal', 1300], ['1.4 billion people', 1.4e9], ['84 million', 84e6], ['120-130', 125], ['-40 °C', -40], ['8,849 m', 8849], ['5 m', 5], ['9.6亿', 9.6e8], ['130 kcal (per 100 g)', 130], ['1.300.000', 1.3e6], ['12 000', 12000], ['37,68 million', 37.68e6], ['3 x 10^8 m/s', 3e8], ['14亿1000万', 1.41e9], ['700 K', 700], ['unknown', null]]) {
    assert.equal(readNumber(line)?.value ?? null, value, line);
  }
  assert.equal(showNumber(1412000000), '1.41 billion'); assert.equal(showNumber(8849), '8,849'); assert.equal(showNumber(1.4e9, true), '14亿'); assert.equal(showNumber(0.66), '0.66'); assert.equal(showNumber(0.001), '0.001'); assert.equal(showNumber(99999999, true), '1亿'); assert.equal(showNumber(1e15), '1000 trillion');
});

test("bars come out of a model's untidy reply, and not when the lines count different things", () => {
  const { title, rows } = readBars('Sure!\n**TITLE: Calories per 100 g (kcal)**\n- Rice: 130 kcal\n2. Bread: 265 kcal\nPotatoes: about 77\n\nThese are typical values.');
  assert.equal(title, 'Calories per 100 g (kcal)');
  assert.deepEqual(rows.map((r) => [r.name, r.value]), [['Rice', 130], ['Bread', 265], ['Potatoes', 77]]);
  assert.deepEqual(readBars('TITLE: Height\nEverest: 8.8 km\nK2: 8611 m').rows, []);
  assert.deepEqual(readBars('I cannot compare these.').rows, []);
  assert.deepEqual(readBars('TITLE: Population (millions)\nFrance: 68\nGermany: 84 million').rows, []);
  assert.equal(readBars('Light: 300000 km/s\nSound: 0.34 km/s').unit, 'km/s');
  assert.equal(readBars('Everest: 8,849 meters\nK2: 8,611 m').rows.length, 2);
  assert.deepEqual(readBars('Rice: 130\nBread: 265\nNote: values from 2020\nCake: 400', false, 'calories of rice and bread').rows.map((r) => r.name), ['Rice', 'Bread']);
});

test('every thing asked about keeps its bar, by its own name and in the order asked', () => {
  assert.deepEqual(readBars('TITLE: Population\nThe United States: 340 million\nUnit: people 1\nPopulation of China: 1.41 billion\n', false, 'population of China and the United States').rows.map((r) => r.name), ['China', 'United States']);
  assert.deepEqual(readBars('一、米饭：130千卡\n二、面包：265千卡', true, '米饭和面包的热量').rows.map((r) => [r.name, r.value]), [['米饭', 130], ['面包', 265]]);
});

test('what is surely not a translation is not shown as one', async () => {
  for (const [text, to, ok] of [['ありがとう', 'japanese', true], ['お礼 hello', 'japanese', false], ['Merci', 'french', true], ['不用谢', 'french', false], ['धन्यवाद', 'hindi', true], ['Merci '.repeat(20), 'french', false], ['', 'french', false]]) assert.equal(looksRight(text, to, 'thank you'), ok, text);
  let sent; const c = ctx({ zh: true, write: async (w) => { sent = w; return 'ありがとう\narigatou'; } });
  const { tool } = await drawn.run(write('谢谢', 'japanese'), c);
  assert.equal(tool.text, 'ありがとう'); assert.equal(sent.asIs, true, 'the model is not told to answer in Chinese');
});

test('a translation is read out of an untidy reply', () => {
  assert.equal(readChinese('Sure! 祝你一切顺利 (zhù nǐ yí qiè shùn lì)\n'), '祝你一切顺利');
  assert.equal(readChinese('no idea'), '');
  for (const [reply, want] of [['好的！蓝天', '蓝天'], ['翻译：蓝天', '蓝天'], ['好的，祝你考试顺利', '祝你考试顺利'], ['T恤', 'T恤'], ['中文是：“蓝天”。', '蓝天'], ['好的', '好的']]) assert.equal(readChinese(reply), want, reply);
  assert.deepEqual(readWords('Here is the translation:\nCiel bleu\nsyel bluh'), { text: 'Ciel bleu', say: 'syel bluh' });
  assert.deepEqual(readWords('Line 1: ありがとう\nLine 2: (arigatou)'), { text: 'ありがとう', say: 'arigatou' });
});

test('the sound of characters follows the word they are in', () => {
  for (const [word, say] of [['谢谢', 'xiè xie'], ['银行', 'yín háng'], ['行', 'xíng'], ['音乐', 'yīn yuè'], ['我的孩子', 'wǒ de hái zi'], ['长城', 'cháng chéng'], ['Q龙', ' lóng']]) assert.equal(pinyin(word).join(' '), say, word);
});

const ctx = (more = {}) => ({ text: 'x', zh: false, typed: true, mark: '', cfg: {}, script: async (t) => t, write: async () => { throw new Error('the model was asked'); }, kept: [], keepInTalk(q, a) { this.kept.push(a); }, ...more });
test('a common phrase needs no model, and has its strokes and its sound', async () => {
  const c = ctx(), { reply, tool } = await drawn.run(drawnRequest('How do you write thank you in Chinese?'), c);
  assert.equal(reply, 'Thank you: 谢谢\nxiè xie');
  assert.equal(tool.byAi, false);
  assert.deepEqual(tool.chars.map((x) => [x.ch, x.say, readStrokes(x.strokes).length]), [['谢', 'xiè', 12], ['谢', 'xie', 12]]);
  assert.equal(c.kept.length, 1);
});

test('other words come from the model and say so; Traditional characters keep their sound', async () => {
  const { tool, reply } = await drawn.run(drawnRequest('how do you write long time no see in Chinese'), ctx({ write: async () => '好久不见\n', mark: '(not from Work IQ)', script: async (t) => t.replace('见', '見') }));
  assert.equal(tool.byAi, true);
  assert.match(reply, /\(not from Work IQ\)$/);
  assert.deepEqual(tool.chars.map((c) => `${c.ch}${c.say}`), ['好hǎo', '久jiǔ', '不bù', '見jiàn']);
  assert.ok(tool.chars.every((c) => c.strokes));
  const none = await drawn.run(write('quixotic'), ctx({ write: async () => 'I do not know.' }));
  assert.ok(!none.tool && /Say it another way/.test(none.reply));
});

test('a comparison shows only what was asked about, and says plainly when there are no numbers', async () => {
  const want = drawnRequest('compare the calories of rice and bread');
  const { tool } = await drawn.run(want, ctx({ write: async () => 'TITLE: Calories\nRice: 130\nBread: 265\nPasta: 158\nCake: 400\n' }));
  assert.deepEqual(tool.rows.map((r) => r.name), ['Rice', 'Bread']);
  const none = await drawn.run(want, ctx({ write: async () => 'Bread has more.' }));
  assert.ok(!none.tool); assert.equal(none.reply, 'Bread has more.');
});

test('pictures: two pixels in a byte, the left one first, and nothing outside the picture', () => {
  assert.deepEqual([...gray4({ w: 4, h: 1, light: [15, 1, 0, 9] })], [0xf1, 0x09]);
  const p = makePicture(20, 10).line([[-5, 5], [40, 5]], 4).box(18, -3, 30, 30, 5);
  assert.equal(p.light.length, 200); assert.equal(p.light[5 * 20 + 3], 15); assert.equal(p.light[0], 0); assert.equal(p.light[19], 5);
  const ring = makePicture(40, 40).ring(20, 20, 15, 4, 0.5);
  assert.equal(ring.light[20 * 40 + 35], 15, 'right half'); assert.equal(ring.light[20 * 40 + 4], 0, 'not the left');
});

test('things heard without a comma, or with "versus", all get their bar', async () => {
  for (const said of ['compare the calories of rice bread and potatoes', 'compare the calories of rice versus bread versus potatoes']) {
    const { tool } = await drawn.run(drawnRequest(said), ctx({ write: async () => 'TITLE: Calories\nRice: 130\nBread: 265\nPotatoes: 77\n' }));
    assert.equal(tool.rows.length, 3, said);
  }
});

test('large words begin at the left edge of their picture, also Arabic ones: a part of them was outside it', () => {
  const at = [], pen = { canvas: {}, measureText: (t) => ({ width: t.length * 20 }), fillRect() {}, fillText: (t, x) => at.push([t, x]), getImageData: (x, y, w, h) => ({ data: new Uint8Array(w * h * 4) }) };
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  try { for (const text of ['صباح الخير', 'good morning']) assert.equal(bigWords(text, 560, 120).w, 560); } finally { delete globalThis.document; }
  assert.ok(at.length === 2 && at.every(([, x]) => x === 2) && pen.textAlign === 'left');
});

test('a big picture is cut into pieces the glasses take', () => {
  for (const [w, h, n] of [[576, 144, 2], [560, 288, 4], [272, 272, 2], [100, 100, 1], [290, 96, 2]]) {
    const cut = pieces({ x: 0, y: 0, w, h });
    assert.equal(cut.length, n);
    assert.ok(cut.every((p) => p.w <= 288 && p.h <= 144 && p.w % 2 === 0));
    assert.equal(cut.reduce((s, p) => s + p.w * p.h, 0), w * h);
  }
});

/** A stand-in for the glasses, that refuses what they refuse. */
function glasses({ slow = 0 } = {}) {
  const did = []; let busy = false, images = [];
  return { did, now: () => did.at(-1), bridge: {
    async rebuildPageContainer(p) {
      const all = [...p.textObject, ...(p.imageObject ?? [])];
      images = (p.imageObject ?? []).map((i) => i.containerID);
      assert.equal(p.containerTotalNum, all.length); assert.ok(images.length <= 4 && p.textObject.length <= 8);
      assert.equal(new Set(all.map((c) => c.containerID)).size, all.length);
      did.push(`page ${images.length}: ${p.textObject[0].content.trim()}`); return true;
    },
    async textContainerUpgrade(t) { did.push(`text ${t.containerID}: ${t.content}`); return true; },
    async updateImageRawData(i) {
      assert.equal(busy, false, 'never two images at once'); assert.ok(images.includes(i.containerID), 'the image is on the page');
      busy = true; await new Promise((r) => { setTimeout(r, slow); }); busy = false; did.push(`image ${i.containerID}`); return 'success';
    },
  } };
}
const onGlasses = (g, more) => makePictures({ ...more, bridge: () => g.bridge, page: () => ({ containerTotalNum: 1, textObject: [{ containerID: 1, containerName: 'main', isEventCapture: 1, content: ' ' }] }) });
/** A made-up screen of several pictures: "4:59" is two of them, and each looks different. */
const time = (t) => ({ words: ['words', t], texts: [{ x: 8, y: 6, w: 560, h: 29, text: 'Timer' }], pictures: t.split(':').map((p, i) => ({ x: 8 + i * 190, y: 60, w: 180, h: 120, key: p, draw: () => makePicture(180, 120).box(10, 10, 1 + 2 * Number(p), 40) })) });

test('only what has changed is sent; the same screen again, or one after ordinary text, is sent whole', async () => {
  const g = glasses(), d = onGlasses(g), whole = ['page 2: ', 'image 20', 'image 21'];
  await d.show(time('4:59')); await d.show(time('4:58'));
  assert.deepEqual(g.did.splice(0), [...whole, 'image 21']);
  await d.show(time('4:58')); assert.deepEqual(g.did.splice(0), whole, 'the app came back to the front');
  d.gone(); await d.show(time('4:57')); assert.deepEqual(g.did.splice(0), whole);
});

/** A list: the chosen line large in a picture over the same words as text, the others as text, marks in a picture beside them. */
const rows = (chosen, after, mark = 0) => ({ words: [chosen], texts: [{ x: 8, y: 4, w: 200, h: 29, text: 'List' }, { x: 64, y: 88, w: 200, h: 29, text: chosen }, { x: 64, y: 134, w: 200, h: 29, text: after }],
  pictures: [{ x: 16, y: 134, w: 36, h: 32, key: `m${mark}`, draw: () => makePicture(36, 32).box(0, 0, 9, 9, mark) }, { x: 0, y: 72, w: 288, h: 56, key: chosen, draw: () => makePicture(288, 56).box(0, 0, 10 * chosen.length, 9) }] });

test('large words go before the texts beside them, and the text behind them is not sent: nobody sees it', async () => {
  const g = glasses(), d = onGlasses(g);
  await d.show(rows('milk', 'bread', 5)); g.did.length = 0;
  await d.show(rows('bread', 'tea', 9)); assert.deepEqual(g.did.splice(0), ['image 21', 'text 12: tea', 'image 20']);
  // the glasses have not got the picture yet: then the text is what is read
  d.gone(); await d.show(rows('tea', 'rice', 5), () => g.did.length > 1); assert.deepEqual(g.did.splice(0), ['page 2: ', 'image 20']);
  await d.show(rows('rice', 'eggs', 5)); assert.deepEqual(g.did.splice(0), ['text 11: rice', 'text 12: eggs', 'image 21']);
});

test('something newer stops the pictures, never the texts: one can say that the microphone is on', async () => {
  const g = glasses(), d = onGlasses(g);
  await d.show(rows('milk', 'bread', 5)); g.did.length = 0;
  assert.equal(await d.show(rows('bread', 'listening', 9), () => g.did.length > 0), true);
  assert.deepEqual(g.did, ['image 21', 'text 12: listening']);
});

test('a black picture on a new page is not sent, unless it hides a text', async () => {
  const g = glasses(), d = onGlasses(g);
  await d.show(rows('milk', 'bread', 0)); assert.deepEqual(g.did.splice(0), ['page 2: ', 'image 21']);
  await d.show(rows('milk', 'bread', 5)); assert.deepEqual(g.did.splice(0), ['image 20']);
  await d.show(rows('milk', 'bread', 0)); assert.deepEqual(g.did.splice(0), ['image 20'], 'and what was there is taken away');
  await d.show(rows('', 'bread', 0)); d.gone(); g.did.length = 0; await d.show(rows('', 'bread', 0)); assert.deepEqual(g.did, ['page 2: ', 'image 21']);
});

/** Lines as a picture over the same lines as text, in two pieces one above the other. */
const lines = (n) => ({ words: [n], texts: [{ x: 16, y: 44, w: 260, h: n * 27 + 2, text: 'x\n'.repeat(n).trim(), under: true }], pictures: [40, 140].map((y, i) => ({ x: 0, y, w: 288, h: 100, key: `${i} ${n}`, draw: () => { const p = makePicture(288, 100); if (i ? n > 3 : true) p.box(0, 0, 10 * n, 9); return p; } })) });
test('a text behind a picture may be longer or shorter: that is no new page, and none of it is left to be seen', async () => {
  const g = glasses(), d = onGlasses(g);
  await d.show(lines(6)); g.did.length = 0;
  for (const n of [5, 2, 4]) { await d.show(lines(n)); assert.deepEqual(g.did.splice(0), ['image 20', 'image 21'], `${n} lines`); }
  // a second swipe before any picture had arrived: the lower piece is black, and the long text of the first is still behind it
  d.gone(); await d.show(lines(6), () => g.did.length > 0); assert.deepEqual(g.did.splice(0).map((s) => s.slice(0, 4)), ['page']);
  await d.show(lines(2)); assert.deepEqual(g.did.splice(0), ['image 20', 'image 21']);
});

test('something newer stops a drawing between two images', async () => {
  const g = glasses({ slow: 20 }), d = onGlasses(g);
  let newer = false; setTimeout(() => { newer = true; }, 5);
  assert.equal(await d.show(time('1:02:03'), () => newer), true);
  assert.deepEqual(g.did, ['page 3: ', 'image 20']);
  assert.equal(await d.show(time('1:02:02'), () => true), true); assert.equal(g.did.length, 2, 'nor is one begun');
});

test('glasses that refuse an image, or a page with images, or never answer, get words for a while', async () => {
  for (const [call, answer] of [['updateImageRawData', async () => 'sendFailed'], ['rebuildPageContainer', async () => false], ['rebuildPageContainer', () => new Promise(() => {})]]) {
    const g = glasses(), d = onGlasses(g, { longestMs: 30, restMs: 60 }), was = g.bridge[call];
    g.bridge[call] = answer;
    assert.equal(d.wanted(), true); assert.equal(await d.show(time('4:59')), false, call); assert.equal(d.wanted(), false);
    g.bridge[call] = was; await new Promise((r) => { setTimeout(r, 80); });
    assert.equal(d.wanted(), true); g.did.length = 0;
    assert.equal(await d.show(time('4:58')), true); assert.equal(g.did[0], 'page 2: ', 'a whole page again');
  }
});

// ---- the tools -------------------------------------------------------------------------------
const HAN = (n) => Array.from({ length: n }, () => ({ ch: '谢', say: 'zhuāng', strokes: '50;4>7 (I,I3E7' }));
const LONG = 'What a very long thing somebody has said to the glasses without a pause';
const samples = [
  ...[1, 2, 4, 5, 8].map((n) => ({ kind: 'write', meaning: LONG, chars: HAN(n), byAi: true, mark: '(not from Work IQ)' })),
  { kind: 'bars', title: LONG, byAi: true, mark: '(not from Work IQ)', rows: Array.from({ length: 7 }, (_, i) => ({ name: `Potatoes with butter ${i}`, value: i - 1, text: '1.41 billion' })) },
];
/** Every text and picture on the display, none over another, each line in its box. */
function fits(screen, note) {
  const boxes = [...screen.texts, ...screen.pictures];
  assert.ok(screen.texts.length <= 7 && screen.pictures.flatMap(pieces).length <= 4, note);
  for (const b of boxes) assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= 576 && b.y + b.h <= 288, `${note}: outside the display ${JSON.stringify(b)}`);
  for (const t of screen.texts) {
    const lines = t.text.split('\n');
    assert.ok(lines.length * 27 <= t.h, `${note}: ${lines.length} lines in ${t.h}`);
    for (const l of lines) assert.ok(widthOf(l) * 10 <= t.w, `${note}: "${l}" in ${t.w}`);
  }
  const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h - 2 && b.y < a.y + a.h - 2;
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => assert.ok(!over(a, b), `${note}: ${JSON.stringify([a, b])}`)));
  for (const p of screen.pictures) { const { w, h } = p.draw(); assert.deepEqual([w, h], [p.w, p.h], note); }
}
test('every drawn screen fits on the display, in each language, and has words that say the same', () => {
  let clock = Date.parse('2026-09-30T22:58:00');
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const sample of samples) {
    let screen = null, words = '';
    const tools = makeTools({ draw: (text, full, picture, d) => { words = text; screen = d; }, now: () => clock });
    tools.take({ ...sample, lang });
    const note = `${sample.kind} ${lang}`;
    assert.ok(screen, note); fits(screen, note); assert.ok(words.length > 10, note);
    tools.tap(); fits(screen, `${note} after a tap`);
    tools.tap(); tools.down(); fits(screen, `${note} later`);
    clock += 1000;
  }
});

test('a character is written stroke by stroke with taps, and swipes go to the next one', () => {
  let words = '', d = null;
  const tools = makeTools({ draw: (t, full, picture, s) => { words = t; d = s; } });
  tools.take({ kind: 'write', lang: 'en', meaning: 'Thanks', byAi: false, mark: '', chars: HAN(2) });
  assert.match(words, /^Thanks\n谢谢/);
  const keys = [];
  for (const what of ['tap', 'tap', 'up', 'tap', 'tap', 'up', 'down', 'down', 'down']) { tools[what](); keys.push(words.match(/Character (\d).*\nStroke (\d)/)?.slice(1).join('/') ?? 'word'); }
  assert.deepEqual(keys, ['1/1', '1/2', '1/1', '1/2', '2/1', '1/1', '2/1', 'word', '1/1']);
  assert.ok(d.pictures[0].draw().light.some((l) => l === 15));
});

test('the clock says that a timer runs on behind it', () => {
  let words = '';
  const tools = makeTools({ draw: (t) => { words = t; }, now: () => 1e12 });
  tools.take({ kind: 'timer', do: 'start', seconds: 60, label: '', lang: 'en' }); tools.take({ kind: 'clock', lang: 'en' });
  assert.match(words, /timer: up at /);
});

test('the clock and the bars leave a tap to the page, and the clock is drawn again only when the minute changes', () => {
  let clock = new Date(2026, 5, 1, 9, 59, 30).getTime(), n = 0, words = '';
  const tools = makeTools({ draw: (t) => { n++; words = t; }, now: () => clock });
  tools.take({ kind: 'clock', lang: 'en' });
  assert.match(words, /Monday 1 June[\s\S]*9:59/);
  clock += 1000; tools.tick(); assert.equal(n, 1);
  clock += 30000; tools.tick(); assert.equal(n, 2); assert.match(words, /10:00/);
  assert.equal(tools.tap(), false); assert.equal(PASS, 'pass');
});

// What was said can be on a drawn screen
test('an ordinary page in its place: nothing of the drawn screen stays in memory', async () => {
  const g = glasses(), d = onGlasses(g), mark = ['ZQX', 'SENTENCE', process.pid].join('-');
  await (async () => {
    const words = `${mark} is said here`;
    assert.equal(await d.show({ words: ['MIC ON', words], page: 'asked', texts: [{ x: 8, y: 4, w: 560, h: 36, text: `${words}.` }], pictures: [{ x: 8, y: 60, w: 40, h: 20, key: JSON.stringify([words]), draw: () => ({ w: 40, h: 20, light: new Uint8Array(800) }) }] }), true);
  })();
  g.did.length = 0; d.gone();
  await new Promise((r) => setTimeout(r, 20));
  const heap = await heapText();
  assert.deepEqual(JSON.parse(heap).strings.filter((x) => x.includes(mark) && / is said here/.test(x)), []);
  await d.show({ words: ['a'], page: '', texts: [], pictures: [] });       // d itself is still in use
});
