// An answer that draws itself (features/shape.mjs, glasses/shape.js): what is drawn and what stays an
// ordinary question, how a model's untidy lines are read, that every picture fits, and that the stations
// arrive while the model still writes.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv, stopped } from './helpers.mjs';
import shape, { aboutShape, shapeRequest, readShape, plainAnswer, shapeText, signOf, yearOf, SHAPE_RULES } from '../features/shape.mjs';
import { FEATURES, featureFor } from '../features/index.mjs';
import { stationScene, wholeScene } from '../glasses/shape.js';
import { ICON_NAMES } from '../glasses/paint.js';
import { SIGNS } from '../glasses/signs.js';
import { pieces } from '../glasses/display.js';
import { makeTools } from '../glasses/index.js';
import { pixelsOf, LINES, LINE_WIDTH, widthOf } from '../glasses/text.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const RAIN = 'TITLE: How rain forms\nSHAPE: circle, 5\nWater rises | sun | The sun warms the sea, and water rises as vapour.\nVapour cools | wind | High up it is cold, and the vapour turns into drops.\nClouds form | cloud | Tiny drops gather and make a cloud.\nRain falls | rain | The drops grow heavy and fall.\nWater returns | wave | Rivers carry the water back to the sea.\n';
const BERLIN = 'TITLE: Berlin\nSHAPE: line, 4\n1237 | First mention | The town is named in a document.\n1871 | Capital | Germany is united.\n1961 | The Wall | A wall divides the city.\n1989 | The Wall opens | People cross freely again.\n';
const ctxFor = (text, more = {}) => ({ text, zh: /[\u3400-\u9fff]/.test(text), lang: 'en', typed: true, tools: true, about: null, aside: false, since: 's1', cfg: { workIq: null }, talk: () => [], script: async (t) => t, kept: [], keepInTalk(q, a) { this.kept.push([q, a]); }, ...more });

// ---- what is drawn ------------------------------------------------------------------------------
test('what a question of this kind is about, in English and in both kinds of Chinese characters', () => {
  for (const [said, about, guess] of [
    ['How does rain form?', 'rain', ''], ['Show me how a heat pump works', 'a heat pump', ''], ['What is the history of Berlin?', 'Berlin', 'line'], ['What are the stages of buying a house?', 'buying a house', 'chain'],
    ['The life cycle of a butterfly', 'a butterfly', 'life'], ['How is cheese made?', 'cheese', 'chain'], ['show me the water cycle', 'water cycle', 'circle'],
    ['画给我看热泵怎么工作', '热泵', ''], ['雨是怎么形成的？', '雨', ''], ['雨是怎麼形成的？', '雨', ''], ['柏林的历史', '柏林', 'line'], ['柏林的歷史', '柏林', 'line'], ['买房有哪些步骤？', '买房', 'chain'], ['買房有哪些步驟？', '买房', 'chain'],
  ]) assert.deepEqual(shapeRequest(said), { about, guess }, said);
  for (const said of ['draw that', 'Can you draw that for me?', '画出来', '畫出來', '把它画出来']) assert.deepEqual(shapeRequest(said), { last: true }, said);
});
test('one\'s own things, instructions, and whatever can hurt somebody stay words', () => {
  for (const said of ['How do I tie a tie?', 'Show me how to tie a tie', 'What are the steps to reset a router?', 'How does it work?', 'How does this work?', 'How does my car work?', 'What is the history of our company?', 'How does insulin work?', 'What are the stages of grief?', 'stages of labour',
    'How does a heart attack develop?', 'How does CPR work', 'How does CanUEven work?', 'How does the timer work?', 'show me my apps', 'Show me the clock', 'How does a car engine work and why is it loud?', 'the history of', '', 'draw me a cat', 'timeline for tomorrow', 'history of today', 'stages of the meeting', 'history of the conversation', 'how does the interpreter work', 'How does Work IQ work?', '今天的流程', '聊天的历史', '字幕怎么工作',
    '我该怎么工作', '胰岛素是怎么工作的', '胰島素是怎麼運作的', '它是怎么工作的', '我们公司的历史', '我們公司的歷史', '疫苗如何工作', '怎么打领带']) assert.equal(shapeRequest(said), null, said);
});
test('eighty questions are drawn and eighty stay words, whatever feature looks first', async () => {
  const { draw, words, follow } = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'shape-questions.json'), 'utf8')), others = FEATURES.filter((f) => f.name !== 'shape');
  assert.ok(draw.length + follow.length >= 80 && words.length >= 80);
  const takes = async (text, more, features = FEATURES) => (await featureFor(text, ctxFor(text, { folder: os.tmpdir(), appsFolder: path.join(os.tmpdir(), 'no-such-apps'), ...more }), features))?.feature.name ?? '';
  const talk = () => [{ role: 'user', content: 'What is steel?' }, { role: 'assistant', content: 'Ore is melted, then carbon is taken out.' }];
  // these stay ordinary answers: no harm, only no picture
  const missed = draw.filter((said) => !shapeRequest(said)); assert.deepEqual(missed, ['how do planes stay in the air', 'how does gps know where you are', 'what happens during a solar eclipse', '飞机为什么能飞起来，原理是什么', '玻璃是用什么工艺做成的']);
  for (const said of draw.filter((x) => !missed.includes(x))) { assert.equal(await takes(said), 'shape', said); assert.equal(await takes(said, { cfg: { workIq: { via: 'x' } } }) === 'shape', false, `${said}: with Work IQ on it is left to it`); }
  for (const said of follow) { assert.equal(await takes(said, { talk }), 'shape', said); assert.notEqual(await takes(said), 'shape', `${said}: with nothing to draw`); }
  for (const said of words) assert.equal(await takes(said), await takes(said, {}, others), said);
});
test('it steps back for a screen without tools, for what is on the display, and for an answer that is not in the conversation', () => {
  const said = 'How does rain form?', talk = () => [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a' }];
  assert.ok(shape.match(said, ctxFor(said))); assert.equal(shape.match(said, ctxFor(said, { tools: false })), null);
  assert.equal(shape.match(said, ctxFor(said, { about: { kind: 'steps', steps: ['a'] } })), null); assert.ok(shape.match(said, ctxFor(said, { about: { kind: 'shape', stations: [] } })));
  assert.ok(shape.match('draw that', ctxFor('draw that', { talk }))); assert.equal(shape.match('draw that', ctxFor('draw that', { talk, aside: true })), null); assert.equal(shape.match('draw that', ctxFor('draw that')), null);
});

// ---- reading ----------------------------------------------------------------------------------
test('a reply in the form becomes stations with their signs', () => {
  const r = readShape(RAIN);
  assert.deepEqual([r.title, r.kind, r.of, r.full, r.stations.length], ['How rain forms', 'circle', 5, false, 5]);
  assert.deepEqual(r.stations[0], { year: '', name: 'Water rises', icon: 'sun', text: 'The sun warms the sea, and water rises as vapour.' });
  assert.deepEqual(readShape(BERLIN).stations.map((s) => s.year), ['1237', '1871', '1961', '1989']); assert.equal(readShape(BERLIN).kind, 'line');
});
test('an untidy reply is read all the same', () => {
  const names = (t, o) => readShape(t, o).stations.map((s) => s.name);
  assert.deepEqual(names('Sure! Here is a picture:\n\n**TITLE:** Bread\n**SHAPE:** chain\n1. **Mix** | bowl | Flour and water are mixed.\n2) Rise - \n3. Bake | fire | The oven bakes it.\n- Cool | - | It cools.\nHope this helps!'), ['Mix', 'Bake', 'Cool']);
  assert.deepEqual(names('TITLE: Tea\nSHAPE: chain\n| name | sign | sentence |\n|---|---|---|\n| Pick | leaf | Leaves are picked. |\n| Dry | sun | They dry. |\n| Pack | box | They are packed. |'), ['Pick', 'Dry', 'Pack']);
  assert.deepEqual(names('Here are the stages:\n1. **Egg**: The butterfly lays an egg.\n2. **Larva**: A caterpillar hatches and eats.\n3. **Adult**: The butterfly comes out.'), ['Egg', 'Larva', 'Adult'], 'an ordinary list with names');
  assert.deepEqual(names('标题：茶\n形状：链\n采摘｜叶子｜采下茶叶。\n晾干｜太阳｜晒干茶叶。\n包装｜盒子｜装进盒子。'), ['采摘', '晾干', '包装']);
  assert.deepEqual(readShape('采摘｜叶子｜采下茶叶。\n晾乾｜太陽｜曬乾茶葉。').stations.map((s) => s.icon), ['leaf', 'sun']);
  assert.deepEqual(readShape('A | dragon | One thing.\nB | fire | Two.\nC | - | Three.').stations.map((s) => [s.icon, s.text]), [['', 'One thing.'], ['flame', 'Two.'], ['', 'Three.']], 'a sign nobody knows is left out');
});
test('it ends: seven stations at most, round again, and a title for the second time', () => {
  const row = (i) => `Part ${i} | gear | Something happens here.\n`;
  const many = readShape(`TITLE: X\nSHAPE: chain\n${Array.from({ length: 30 }, (_, i) => row(i)).join('')}`); assert.equal(many.stations.length, 7); assert.ok(many.full && many.more); assert.ok(!readShape(Array.from({ length: 7 }, (_, i) => row(i)).join('')).more);
  assert.ok(readShape(`${row(1)}${row(2)}${row(3)}${row(1)}`).full); assert.equal(readShape(`${row(1)}${row(1)}${row(2)}`).stations.length, 2);
  assert.ok(readShape(`TITLE: X\n${row(1)}${row(2)}${row(3)}TITLE: Y\n${row(4)}`).full);
});
test('what small models get wrong is put right', () => {
  const all = (t, o) => readShape(t, o).stations.map((s) => [s.year, s.name, s.icon, s.text]);
  assert.deepEqual(all('Name, Sign, Sentence\nHarvest, tree, Farmers pick the pods.\nRoast, flame, They are roasted, then cooled.\nInternet - globe - Data comes to your house.'), [['', 'Harvest', 'tree', 'Farmers pick the pods.'], ['', 'Roast', 'flame', 'They are roasted, then cooled.'], ['', 'Internet', 'globe', 'Data comes to your house.']], 'the rows of a table lose their bars on the way');
  assert.deepEqual(all('SHAPE: line, 3\n1914 | War | Europe goes to war.\n476 AD | Fall | Rome falls.\n0 seconds | Big Bang | bolt | It begins.', { kind: 'line' }).map((s) => s.slice(0, 3)), [['1914', 'War', ''], ['476 AD', 'Fall', ''], ['0 seconds', 'Big Bang', 'bolt']]);
  assert.deepEqual(all('年份 | 事件 | 說明\n1765年珍妮纺纱机 | 哈格里夫斯造出纺纱机。\n1840年前后 | 完成 | 英国完成工业革命。').map((s) => s.slice(0, 2)), [['1765年', '珍妮纺纱机'], ['1840年前后', '完成']]);
  assert.deepEqual(all('Egg | egg | It is laid.\nTITLE: Silk\nSHAPE: circle, 4\nLarva | caterpillar | It eats.'), [['', 'Larva', 'caterpillar', 'It eats.']], 'thinking aloud before the form');
  assert.deepEqual(all('name: Fission\nsign: bolt\nsentence: Atoms are split.\nname: Steam | sign: heat | sentence: Water boils.\n[name] | [sign] | [sentence]\nThat is all | I hope it helps!\nTurbine | gear | It turns.<|im_end|>\nMore | sun | No.'), [['', 'Fission', 'bolt', 'Atoms are split.'], ['', 'Steam', 'heat', 'Water boils.'], ['', 'Turbine', 'gear', 'It turns.']]);
  assert.deepEqual(all('Step 1 | tree | Trees are cut in the mountain forest.\nVote | check (voting) | Each has two votes.\n上升 | 上 | 岩浆上升到地面。'), [['', 'Trees are cut', 'tree', 'Trees are cut in the mountain forest.'], ['', 'Vote', 'check', 'Each has two votes.'], ['', '上升', '', '岩浆上升到地面。']]);
  assert.deepEqual(all('1789 | The Estates-General meets and quarrels about votes.\n1793 | King Louis XVI is executed in Paris in January.').map((s) => s[1]), ['The Estates-General meets', 'King Louis XVI']);
  assert.ok(readShape(`${['A', 'B', 'C', 'C', 'B'].map((n) => `${n} | sun | x.`).join('\n')}`).full, 'it repeats itself');
  assert.match(plainAnswer('Steel is made from iron ore | coal | limestone in a blast furnace. The iron is molten. Then oxygen is blown in. At last it is cast.'), /At last it is cast/);
});
test('years put themselves in order, and a history without years is a chain', () => {
  for (const [said, want] of [['1237', 1237], ['c. 3000 BC', -3000], ['1960s', 1960], ['19th century', 1850], ['3rd century BCE', -250], ['前221年', -221], ['公元前221年', -221], ['May 1945', 1945], ['today', Infinity], ['4.6 billion years ago', -4.6e9], ['1939-1945', 1939], ['79 AD', 79], ['1840年前后', 1840], ['1945年后', 1945], ['20世纪', 1950], ['19世纪70年代', 1870], ['late 19th century', 1885], ['19世纪末', 1885], ['380,000 years', null], ['About 200 million years', null], ['Step 1', null], ['Bronze Age', null], ['', null]]) assert.equal(yearOf(said), want, said);
  assert.deepEqual(readShape('SHAPE: line\n1989 | C | c.\n1237 | A | a.\n1871 | B | b.').stations.map((s) => s.name), ['A', 'B', 'C']);
  assert.equal(readShape('A | sun | a.\nB | sun | b.\nC | sun | c.', { guess: 'line' }).kind, 'chain');
  const start = readShape('SHAPE: line, 3\nA tiny fraction of a second | Inflation | Space grows.\n3 minutes | Nuclei | They form.\n380,000 years | Light | It is free.'); assert.equal(start.kind, 'line'); assert.deepEqual(start.stations.map((x) => [x.year, x.name]), [['A tiny fraction of a second', 'Inflation'], ['3 minutes', 'Nuclei'], ['380,000 years', 'Light']], 'times without a year stay as they were written');
  assert.equal(readShape('SHAPE: circle\n1789 | Storming | a.\n1792 | Republic | b.', { guess: 'line' }).kind, 'line');
  assert.equal(readShape('SHAPE: chain\nA | star | a.\nB | sun | b.', { guess: 'life' }).kind, 'chain'); assert.equal(readShape('SHAPE: chain\nA | star | a.\nB | sun | b.', { guess: 'circle' }).kind, 'circle');
  assert.deepEqual(readShape('New moon | moon | a.\nFull moon | moon | b.\nTides | moon | c.').stations.map((x) => x.icon), ['', '', 'moon']);
  assert.equal(readShape('SHAPE: chain\n1237 | A | a.\n1871 | B | b.\n1900 | C | c.', { guess: 'line' }).kind, 'line');
});
test('a long date over its dot keeps its whole number and its BC', () => {
  const labels = (...years) => years.map((year) => {
    const s = stationScene({ kind: 'line', title: 'T', stations: [{ year, name: 'A', icon: '', text: 'x.' }], at: 0, writing: false, of: 0, keys: 'k', words: [] });
    return JSON.parse(s.pictures.at(-1).key).find((x) => x.text)?.text;
  });
  assert.deepEqual(labels('300,000 years ago', '70,000 years ago', '4.6 billion years ago', '10,000 BC', '800-500 BC', '27 BC–AD 476', '14 July 1789'), ['300k ago', '70k ago', '4.6B ago', '10,000 BC', '800 BC', '27 BC', '1789']);
  // Chinese: ten thousands and "ago" stay with the figures
  assert.deepEqual(labels('约100万年前', '約7萬年前', '46亿年前', '公元前10000年', '10000年前', '约200万至100万年前', '公元前3200年', '约1440年', '3000年前后'), ['100万年前', '7萬年前', '46亿年前', '前10000年', '10000年前', '200万年前', '前3200年', '1440年', '3000年']);
});
test('a time from BC to AD stands where it begins', () => {
  for (const [said, want] of [['27 BC–AD 476', -27], ['30 BCE to 476 CE', -30], ['1,200 BC - 500 BC', -1200], ['公元前27年—公元476年', -27], ['前5-3世纪', yearOf('前5世纪')]]) assert.equal(yearOf(said), want, said);
  assert.deepEqual(readShape('SHAPE: line\n800-500 BC | A | a.\n500-323 BC | B | b.\n323-146 BC | C | c.\n27 BC–AD 476 | D | d.').stations.map((s) => s.name), ['A', 'B', 'C', 'D']);
});
test('what is hostile or endless in a reply does no harm', () => {
  const [s] = readShape('TITLE: X\nBad<script>alert(1)</script>\u202e name \u0007🎉 | sun | Look [here](http://x.y/z) now.').stations;
  assert.doesNotMatch(JSON.stringify(s), /<script|\u202e|\u0007|http|🎉/u);
  const [long] = readShape(`${'word '.repeat(60)}| sun | ${'a very long sentence that never ends '.repeat(40)}`).stations;
  assert.ok(long.name.length <= 60 && long.text.length <= 150 && long.text.endsWith('...'));
  for (const reply of ['', '|', '|||\n|||\n|||', '- - -', '\n\n', '{"a":1}', 'NONE', 'TITLE:\nSHAPE:\n', '|'.repeat(5000)]) { assert.equal(readShape(reply).stations.length, 0, reply.slice(0, 20)); assert.equal(plainAnswer(reply), '', reply.slice(0, 20)); }
  assert.equal(signOf('constructor'), ''); assert.equal(signOf('up'), ''); assert.equal(signOf('__proto__'), '');
});
test('every sign the model is offered can be painted', () => {
  const offered = SHAPE_RULES.match(/none fits: ([^.]+)\./)[1].split(', ');
  assert.ok(offered.length > 40); for (const n of offered) { assert.ok(ICON_NAMES.includes(n) || Object.hasOwn(SIGNS, n), n); assert.equal(signOf(n), n); }
  for (const n of Object.keys(SIGNS)) { assert.ok(!ICON_NAMES.includes(n), `${n}: twice`); assert.match(SIGNS[n], /^M[\d.\s,a-zA-Z-]+$/); }
});

// ---- the pictures ------------------------------------------------------------------------------
const pen = { font: '', measureText: (t) => ({ width: (pixelsOf(t) * parseFloat(pen.font.match(/([\d.]+)px/)[1])) / 17 }) };
function fits(s, note) {
  assert.ok(s.texts.length <= 7 && s.pictures.flatMap(pieces).length <= 4, note);
  for (const p of [...s.texts, ...s.pictures]) assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= 576 && p.y + p.h <= 288, `${note}: ${JSON.stringify([p.x, p.y, p.w, p.h])}`);
  for (const t of s.texts) { const lines = t.text.split('\n'); assert.ok(lines.length * 27 <= t.h, `${note}: ${t.text}`); for (const l of lines) assert.ok(pixelsOf(l) <= t.w, `${note}: "${l}" in ${t.w}`); }
  s.texts.forEach((a, i) => s.texts.slice(i + 1).forEach((b) => assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h - 2 <= b.y || b.y + b.h - 2 <= a.y, `${note}: two texts touch`)));
  // no sign outside its picture, and no two years over each other
  for (const p of s.pictures) {
    const shapes = JSON.parse(p.key), years = [];
    for (const x of shapes) {
      if (x.icon) assert.ok(x.at[0] - x.size / 2 >= 0 && x.at[0] + x.size / 2 <= p.w && x.at[1] - x.size / 2 >= 0 && x.at[1] + x.size / 2 <= p.h, `${note}: ${JSON.stringify(x)}`);
      if (x.circle) assert.ok(x.circle[0] - x.circle[2] >= 0 && x.circle[0] + x.circle[2] <= p.w, note);
      if (x.align === 'center' && /\d{3}|前|ago/.test(x.text)) { const half = (pixelsOf(x.text) * x.size) / 34; years.push([x.at[0] - half, x.at[0] + half, x.at[1]]); }
    }
    years.forEach((a, i) => { assert.ok(a[0] >= 0 && a[1] <= 576, `${note}: a year over the edge`); years.slice(i + 1).forEach((b) => assert.ok(a[1] <= b[0] || b[1] <= a[0] || a[2] !== b[2], `${note}: two years touch`)); });
  }
}
test('three to seven stations of every shape fit, with the shortest and the longest words, while they grow and when they are whole', () => {
  const NAMES = ['Rain', 'Internationalisation of communication networks', 'A name that is as long as the reader lets it be, all sixty', '水', '一个非常非常长的站点名字放不下怎么办呢真的很长'], YEARS = ['1237', '27 BC', 'AD 117', '14 July 1789', 'A tiny fraction of a sec...', 'c. 3300 BC', '4.6 billion years ago', '公元前221年', '约100万年前', '公元前10000年', ''];
  const SAID = `${'Wide words want more room '.repeat(6)}`.slice(0, 147) + '...', SAID_ZH = '很长的一句话一直写下去写到电脑把它截断为止'.repeat(4).slice(0, 75);
  for (const kind of ['chain', 'circle', 'line']) for (const name of NAMES) for (const year of kind === 'line' ? YEARS : ['']) for (const icon of ['sun', '']) for (let n = 2; n <= 7; n++) {
    const stations = Array.from({ length: n }, (_, i) => ({ year, name, icon, text: i % 2 ? SAID : SAID_ZH })), base = { kind, title: name.repeat(3), stations, keys: 'Tap: ask', words: [] }, note = `${kind} ${n} ${name.slice(0, 8)} ${year}`;
    for (const at of [0, 1, n - 1]) for (const writing of [true, false]) fits(stationScene({ ...base, at, writing, of: 5 }), `${note} at ${at}`);
    if (n > 2) fits(wholeScene({ ...base, note: 'The rest did not arrive.' }), `${note} whole`);
  }
});
test('nothing of a sentence is lost at the length the reader allows', () => {
  const text = `${'The sun warms the sea and '.repeat(6)}`.slice(0, 149) + '.', stations = [1, 2, 3].map((i) => ({ year: '', name: `P${i}`, icon: 'sun', text }));
  for (const kind of ['chain', 'circle']) assert.equal(stationScene({ kind, title: 'T', stations, at: 0, writing: false, of: 0, keys: 'k', words: [] }).texts[2].text.replace(/\n/g, ' '), text, kind);
});

// ---- on the glasses ------------------------------------------------------------------------------
const toolOf = (reply, more = {}) => { const { title, kind, of, stations } = readShape(reply); return { kind: 'shape', lang: 'en', since: 's1', id: '', title, shape: kind, of, stations, ...more }; };
function worn({ get = async () => ({}) } = {}) {
  globalThis.document ??= { createElement: () => ({ getContext: () => pen }) };
  const g = { text: '', scene: null, home: 0, asked: [] };
  g.tools = makeTools({ draw: (text, full, picture, scene) => Object.assign(g, { text, scene: scene ?? null }), home: () => { g.home++; g.text = ''; g.scene = null; }, current: () => g.text, now: () => 1e6, get: async (name) => { if (!name.startsWith('shape-')) return {}; g.asked.push(name); return get(name); } });
  g.all = () => g.scene.texts.map((t) => t.text).join('\n'); g.shapes = () => g.scene.pictures.map((p) => p.key).join('\n');
  return g;
}
const settle = () => new Promise((r) => setTimeout(r, 5));
test('one station is bright with its words; a swipe moves, and after the last one all of it is shown', () => {
  const g = worn(); assert.ok(g.tools.take(toolOf(RAIN)));
  const bright = () => JSON.parse(g.scene.pictures.at(-1).key).filter((s) => s.icon && s.light === 15).map((s) => s.icon);
  assert.match(g.all(), /How rain forms {3}1\/5[^]*Water rises[^]*The sun warms/); assert.deepEqual(bright(), ['sun']);
  assert.match(g.all(), /can be wrong/, 'it always says who wrote it');
  g.tools.up(); assert.match(g.all(), /1\/5/); g.tools.down(); assert.match(g.all(), /2\/5[^]*Vapour cools/); assert.deepEqual(bright(), ['wind']); assert.doesNotMatch(g.all(), /Rain falls/);
  for (let i = 0; i < 9; i++) g.tools.down();
  assert.match(g.all(), /Water rises\nVapour cools\nClouds form\nRain falls\nWater returns/); assert.doesNotMatch(g.all(), /The sun warms/); assert.equal(bright().length, 5);
  g.tools.up(); assert.match(g.all(), /5\/5/);
});
test('within a picture a swipe sends the words and what changed, and never a new page', () => {
  const g = worn(), layout = () => JSON.stringify([g.scene.page, g.scene.texts.map(({ x, y, w, h }) => [x, y, w, h]), g.scene.pictures.map(({ x, y, w, h }) => [x, y, w, h])]);
  for (const reply of [RAIN, BERLIN, RAIN.replace('circle', 'chain')]) { g.tools.take(toolOf(reply)); const was = layout(); g.tools.down(); assert.equal(layout(), was); g.tools.down(); assert.equal(layout(), was); }
});
test('it grows: what comes later takes its place without moving what is there, and the reader stays where they are', async () => {
  const whole = toolOf(RAIN), replies = [{ ...whole, stations: whole.stations.slice(0, 3), done: false }, { ...whole, done: true }];
  const g = worn({ get: async () => replies.shift() }), signs = () => JSON.parse(g.scene.pictures.at(-1).key).filter((s) => s.icon).map((s) => [s.icon, ...s.at.map(Math.round)]);
  g.tools.take({ ...whole, stations: whole.stations.slice(0, 2), id: 'x1' }); const first = signs(); assert.equal(first.length, 2); assert.doesNotMatch(g.all(), /1\/2/, 'no total before it is known');
  g.tools.tick(); await settle(); assert.deepEqual(signs().slice(0, 2), first); assert.equal(signs().length, 3); assert.match(g.all(), /Water rises/);
  for (let i = 0; i < 5; i++) g.tools.down(); assert.match(g.all(), /Clouds form/, 'the last one there is, not yet the whole');
  g.tools.tick(); await settle(); assert.deepEqual(signs().slice(0, 3).map((s) => s[0]), ['sun', 'wind', 'cloud']); assert.deepEqual(signs().slice(0, 2), first); assert.match(g.all(), /3\/5/);
  g.tools.tick(); g.tools.tick(); await settle(); assert.equal(g.asked.length, 2, 'nothing is asked once all is there');
});
test('an older year that comes late goes to its place, and the reader stays with theirs', async () => {
  const late = toolOf(BERLIN), g = worn({ get: async () => ({ ...late, done: true }) });
  g.tools.take({ ...late, stations: late.stations.slice(1, 3), id: 'x1' }); assert.match(g.all(), /Capital/); g.tools.tick(); await settle(); assert.match(g.all(), /2\/4[^]*Capital/);
});
test('closed, it tells the computer to stop; a lost connection leaves what is there and says so', async () => {
  const whole = toolOf(RAIN), some = { ...whole, stations: whole.stations.slice(0, 3), id: 'x1' };
  const g = worn(); g.tools.take(some); g.tools.close(); assert.deepEqual(g.asked, ['shape-more?id=x1&stop=1']); assert.equal(g.home, 1); assert.equal(g.tools.tap(), false);
  const h = worn({ get: async () => { throw new Error('lost'); } }); h.tools.take(some); for (let i = 0; i < 5; i++) { h.tools.tick(); await settle(); }
  assert.match(h.all(), /1\/3 {3}The rest did not arrive[^]*Water rises/); for (let i = 0; i < 3; i++) h.tools.down(); assert.match(h.all(), /The rest did not arrive/);
});
test('a tap asks about the station on the display, and the picture is there again afterwards', () => {
  const g = worn(); g.tools.take(toolOf(RAIN)); g.tools.down(); assert.equal(g.tools.tap(), false, 'the tap belongs to the page');
  g.tools.away(); const { about } = g.tools; assert.equal(about.at, 1); assert.equal(about.stations[1].name, 'Vapour cools'); assert.equal(about.since, 's1'); assert.ok(g.tools.waiting);
  assert.equal(g.tools.tap(), true); assert.match(g.all(), /2\/5/);
  const long = toolOf(`TITLE: ${'题'.repeat(60)}\n${Array.from({ length: 7 }, (_, i) => `${i}${'字'.repeat(28)} | sun | ${'字'.repeat(75)}`).join('\n')}`); g.tools.take(long); g.tools.away();
  assert.ok(Buffer.from(JSON.stringify({ about: g.tools.about, hour12: true })).toString('base64').length < 8000, 'it travels in a header');
});
test('where no picture can be painted the same is said in words that fit', () => {
  const g = worn(); g.tools.take(toolOf(RAIN)); assert.match(g.text, /How rain forms {3}1\/5[^]*Water rises[^]*The sun warms[^]*can be wrong[^]*Tap: ask/);
  for (const reply of [RAIN, BERLIN]) { g.tools.take(toolOf(reply)); for (let i = 0; i < 8; i++) { const lines = g.text.split('\n'); assert.ok(lines.length <= LINES && lines.every((l) => widthOf(l) <= LINE_WIDTH + 6), g.text); g.tools.down(); } }
  assert.match(g.text, /1237 First mention\n[^]*1989 The Wall opens/);
});

// ---- with a stand-in model ------------------------------------------------------------------------
const KEY = 'shape-test-key-0123456789abcdef', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-shape-'));
const lm = { reply: [], pause: 0, requests: [], stopped: 0, cut: false }; let bridge, port, log = '';
const fake = http.createServer((req, res) => {
  if (req.url !== '/v1/chat/completions') { if (req.url !== '/v1/models') { res.statusCode = 404; return res.end('{}'); } res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ data: [{ id: 'stand-in' }] })); }
  let body = ''; req.on('data', (d) => { body += d; });
  req.on('end', async () => {
    const mine = JSON.parse(body); lm.requests.push(mine); const parts = lm.reply.length && Array.isArray(lm.reply[0]) ? lm.reply.shift() : lm.reply;
    res.on('close', () => { if (!res.writableEnded) lm.stopped++; });
    if (!mine.stream) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: parts.join('') } }] })); }
    res.setHeader('Content-Type', 'text/event-stream');
    for (const content of parts) { if (res.destroyed) return undefined; res.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`); await new Promise((r) => setTimeout(r, lm.pause)); }
    if (lm.cut) return res.destroy();
    return res.end('data: [DONE]\n\n');
  });
});
const listen = (server) => new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port)));
before(async () => {
  const lmPort = await listen(fake), free = http.createServer(); port = await listen(free); await new Promise((r) => free.close(r));
  bridge = spawn(process.execPath, [path.join(here, '..', 'server.mjs')], { env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `http://127.0.0.1:${lmPort}/v1`, LLM_MODEL: 'stand-in', STT_CMD: 'x' }) });
  for (const out of [bridge.stdout, bridge.stderr]) out.on('data', (d) => { log += d; });
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/k/${KEY}/health`, { headers: { Connection: 'close' } })).ok) return; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 100)); }
  throw new Error(`the bridge did not start:\n${log}`);
});
after(async () => { await stopped(bridge); fake.closeAllConnections(); fake.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const url = (route) => `http://127.0.0.1:${port}/k/${KEY}/${route}`;
const send = (text, about = null, query = '') => fetch(url(`ask-text${query}`), { method: 'POST', body: JSON.stringify({ text }), headers: { 'Content-Type': 'application/json', 'X-Tools': Buffer.from(JSON.stringify({ about })).toString('base64') } });
const ask = async (...a) => (await send(...a)).json();
const more = async (id, stop = '') => (await fetch(url(`do/shape-more?id=${id}${stop}`))).json();
const wholeOf = async (id) => { let got; for (let i = 0; i < 60 && !got?.done; i++) { got = await more(id); if (!got.done) await new Promise((r) => setTimeout(r, 50)); } return got; };
const lines = (t) => t.match(/[^\n]*\n/g), model = (reply, set = {}) => Object.assign(lm, { reply, pause: 0, cut: false, ...set });

test('the picture opens with the first stations, and the rest follows', async () => {
  model(lines(RAIN), { pause: 150 }); const r = await ask('How does rain form?');
  assert.equal(r.tool.kind, 'shape'); assert.equal(r.tool.shape, 'circle'); assert.ok(r.tool.id && r.tool.since); assert.ok(r.tool.stations.length < 5, 'before the model is done'); assert.match(r.reply, /^How rain forms\n1\. Water rises: The sun/);
  const all = await wholeOf(r.tool.id); assert.equal(all.stations.length, 5); assert.equal(all.broken, false);
  // the whole of it is part of the conversation: "shorter" is about the text
  await new Promise((res) => setTimeout(res, 100)); model(['It rises, cools and falls.']); await ask('shorter'); assert.match(JSON.stringify(lm.requests.at(-1).messages), /Water returns/);
});
test('it opens on two stations only when a third is surely coming', async () => {
  const [title, kind, one, two, three] = lines(RAIN);
  model([[title, kind, one, two], ['Water rises from the sea, cools, becomes a cloud and falls again as rain.']]); const r = await ask('How does rain form?');
  assert.equal(r.tool, undefined, 'two are no picture'); assert.match(r.reply, /Water rises: The sun warms[^]*Vapour cools/); assert.doesNotMatch(r.reply, /TITLE|SHAPE|\|/);
  model([title, kind, one, two, three.slice(0, 20)], { cut: true }); const cut = await ask('How does rain form?');
  assert.equal(cut.tool.stations.length, 2); const end = await wholeOf(cut.tool.id); assert.ok(end.broken); assert.equal(end.stations.length, 2, 'what is there stays');
  model(['TITLE: X\n', 'SHAPE: chain, 9\n', ...Array.from({ length: 9 }, (_, i) => `Part ${i} | gear | It turns.\n`)]); const many = await ask('How does a clock work?'); assert.ok((many.tool.id ? await wholeOf(many.tool.id) : many.tool).more, 'it says that there was more');
});
test('a reply that is no picture is an ordinary answer, shown as it is written', async () => {
  const words = 'Rain forms when the sun warms water, which rises as vapour. High up it cools and becomes drops. These gather in clouds. When they are heavy enough they fall. Then the water flows back to the sea and all of it begins again, day after day.';
  model(words.match(/\S+\s*/g), { pause: 15 }); const seen = (await (await send('How does rain form?', null, '?stream=live')).text()).trim().split('\n').map((l) => JSON.parse(l)), last = seen.at(-1);
  assert.equal(last.tool, undefined); assert.equal(last.reply, words); assert.equal(lm.requests.at(-1).stream, true);
  const parts = seen.filter((e) => e.answer); assert.ok(parts.length >= 1, 'it comes as it is written'); for (const p of parts) assert.ok(words.startsWith(p.answer.trim()));
  const asked = lm.requests.length; model([['{"title": "Rain"}'], ['Water rises and falls.']]); assert.equal((await ask('How does rain form?')).reply, 'Water rises and falls.'); assert.equal(lm.requests.length, asked + 2, 'nothing to read: asked once more in the ordinary way');
});
test('the lines of a picture are never shown while they are written', async () => {
  model(lines(RAIN).flatMap((l) => l.match(/.{1,9}|\n/g)), { pause: 3 }); const said = await (await send('How does rain form?', null, '?stream=live')).text();
  for (const l of said.trim().split('\n').map((x) => JSON.parse(x)).slice(0, -1)) assert.equal(l.answer ?? '', '', JSON.stringify(l));
});
test('an endless model is stopped, and so is one whose picture was closed or forgotten', async () => {
  const endless = ['TITLE: X\n', 'SHAPE: chain\n', ...Array.from({ length: 400 }, (_, i) => `Part ${i} | gear | It turns.\n`)];
  model(endless, { pause: 5 }); let was = lm.stopped; const seven = await wholeOf((await ask('How does a clock work?')).tool.id); assert.equal(seven.stations.length, 7); assert.ok(lm.stopped > was);
  for (const end of [(id) => more(id, '&stop=1'), () => ask('Forget everything')]) {
    model(['TITLE: X\n', 'SHAPE: chain\n', ...[1, 2, 3].map((i) => `Part ${i} | gear | It turns.\n`), ...Array(300).fill('and so on ')], { pause: 20 }); was = lm.stopped;
    const { tool } = await ask('How does a clock work?'); await end(tool.id); for (let i = 0; i < 40 && lm.stopped === was; i++) await new Promise((r) => setTimeout(r, 50));
    assert.equal(lm.stopped, was + 1); assert.deepEqual(await more(tool.id), { stations: [], done: true, broken: true });
  }
});
const LONG = ['TITLE: How rain forms\n', 'SHAPE: circle, 5\n', 'Water rises | sun | The sun warms the sea.\n', 'Clouds form | cloud | Drops gather.\n', 'Rain falls | rain | They fall.\n', ...Array(200).fill('and so on ')];
const said = () => lm.requests.at(-1).messages.map((m) => String(m.content));
test('another question never waits for a picture, and finds it in its place in the conversation', async () => {
  await ask('Forget everything'); lm.pause = 40;
  lm.reply = [[...LONG], ['Paris.'], ['Madrid.']]; const { tool } = await ask('How does rain form?'), from = Date.now();
  assert.equal((await ask('What is the capital of France?')).reply, 'Paris.'); assert.ok(Date.now() - from < 2000, `${Date.now() - from} ms`);
  const left = await more(tool.id); assert.ok(left.done && left.broken, 'the picture says that the rest is missing');
  await ask('And of Spain?'); const talk = said(), at = (w) => talk.findIndex((t) => t.includes(w)); assert.ok(at('How does rain form') > -1 && at('How does rain form') < at('Clouds form') && at('Clouds form') < at('capital of France') && at('capital of France') < at('Paris.'), talk.join(' / '));
});
test('a picture that was misheard goes, one that was closed stays in the conversation', async () => {
  await ask('Forget everything'); lm.pause = 40; const about = (tool) => ({ kind: 'shape', since: tool.since, title: tool.title, stations: tool.stations, at: 0 });
  lm.reply = [[...LONG], ['TITLE: Snow\n', 'SHAPE: chain, 3\n', 'A | snow | It is cold.\n', 'B | snow | It falls.\n', 'C | snow | It lies.\n'], ['Because.']];
  const first = await ask('How does rain form?'), snow = await ask('No, I said how does snow form?', about(first.tool)); assert.equal(snow.tool.title, 'Snow'); await wholeOf(snow.tool.id);
  await ask('Why is that so?'); assert.doesNotMatch(said().join('\n'), /Clouds form/); assert.match(said().join('\n'), /It falls/);
  await ask('Forget everything'); lm.reply = [[...LONG], ['Because.']]; const closed = await ask('How does rain form?'); await more(closed.tool.id, '&stop=1'); await ask('Why is that so?'); assert.match(said().join('\n'), /Water rises/);
});
test('"shorter" and "next" over a picture are about the picture; moving works with Work IQ on, too', async () => {
  await ask('Forget everything'); model([[...lines(RAIN)], ['Water goes round.']]); const { tool } = await ask('How does rain form?'), about = { kind: 'shape', since: tool.since, title: tool.title, stations: tool.stations, at: 0 };
  assert.equal((await ask('shorter', about)).reply, 'Water goes round.'); assert.match(said()[0], /they are looking at this one/); assert.equal((await ask('continue', about)).tool?.by, 1);
  assert.deepEqual(aboutShape.match('next', ctxFor('next', { about, cfg: { workIq: { via: 'x' } } })).do, 'go');
});
test('"forget everything" also ends a picture that has not opened yet', async () => {
  model(['TITLE: X\n', ...Array(100).fill('SHAPE: chain, 5\n')], { pause: 40 }); const was = lm.stopped, waiting = ask('How does a clock work?'); await new Promise((r) => setTimeout(r, 300));
  await ask('Forget everything'); const r = await waiting; assert.equal(r.tool, undefined); for (let i = 0; i < 20 && lm.stopped === was; i++) await new Promise((x) => setTimeout(x, 50)); assert.ok(lm.stopped > was);
});
test('a short answer in words is an answer', async () => {
  for (const words of ['It grows by budding.', '水汽上升遇冷，凝成水滴落下。']) { model([words]); const n = lm.requests.length; assert.equal((await ask('How does rain form?')).reply, words); assert.equal(lm.requests.length, n + 1); }
});
test('"draw that" draws the last answer, and says so when there is nothing in it to draw', async () => {
  model(['Ore is melted, carbon is blown out, and the steel is rolled.']); await ask('What is steel?');
  model([['NONE'], [...lines(RAIN)]]); const none = await ask('draw that'); assert.equal(none.reply, 'There is nothing in that answer to draw.');
  assert.match(lm.requests.at(-1).messages.at(-1).content, /Question: What is steel\?\nAnswer: Ore is melted/);
});
test('a question over the picture goes to the model with the station it is about, and only with the settings it came with', async () => {
  model(lines(RAIN)); const { tool } = await ask('How does rain form?'); await wholeOf(tool.id || 'x');
  const about = { kind: 'shape', since: tool.since, title: tool.title, stations: [{ year: '', name: 'Vapour cools', text: 'High up it is cold.' }], at: 0 };
  model(['The air is thinner there.']); const r = await ask('why is it so cold there?', about); assert.equal(r.reply, 'The air is thinner there.'); assert.equal(r.tool, undefined);
  assert.match(lm.requests.at(-1).messages[0].content, /Vapour cools: High up it is cold\. {3}<- they are looking at this one/);
  await ask('why is it so cold there?', { ...about, since: 'old', title: 'SECRET' }); assert.doesNotMatch(JSON.stringify(lm.requests.at(-1)), /SECRET/);
  assert.deepEqual((await ask('next', about)).tool.by, 1);
  assert.equal(aboutShape.match('why?', ctxFor('why?', { about, cfg: { workIq: { via: 'x' } } })), null);
});
test('an ordinary question does not wait for any of this: one request, and no look at the words that takes time', async () => {
  model(['Paris.']); const asked = lm.requests.length; assert.equal((await ask('What is the capital of France?')).reply, 'Paris.'); assert.equal(lm.requests.length, asked + 1);
  const from = performance.now(); for (let i = 0; i < 2000; i++) shapeRequest(`How does the thing number ${i} that I told you about in the long, long story of yesterday evening really behave when it rains`); assert.ok(performance.now() - from < 1500);
  for (const s of ['how '.repeat(40), `how ${'is '.repeat(50)}`, '的'.repeat(160), `the ${'a '.repeat(70)}life cycle`]) { const t = performance.now(); shapeRequest(s); assert.ok(performance.now() - t < 100, s.slice(0, 20)); }
  assert.equal(shapeText({ title: 'T', stations: [{ year: '', name: 'A', text: 'b.' }, { year: '1900', name: 'C', text: '' }] }), 'T\n1. A: b.\n1900 C');
  assert.doesNotMatch(log, /Water rises|Ore is melted/);
});

// ---- found by a second review ------------------------------------------------------------------
test('a question asked over a growing picture does not wait for it; a move lets it grow on', async () => {
  await ask('Forget everything'); lm.pause = 40; const about = (tool) => ({ kind: 'shape', since: tool.since, title: tool.title, stations: tool.stations, at: 0 });
  lm.reply = [[...LONG], ['Paris.']]; const { tool } = await ask('How does rain form?'), from = Date.now();
  assert.equal((await ask('What is the capital of France?', about(tool))).reply, 'Paris.'); assert.ok(Date.now() - from < 2000, `${Date.now() - from} ms`);
  await ask('Forget everything'); lm.reply = [[...LONG]]; const two = (await ask('How does rain form?')).tool; await ask('next', about(two)); assert.equal((await more(two.id)).done, false);
  assert.equal((await ask('close the picture', about(two))).tool?.do, 'stop');
});
test('a last sentence that ends in dots keeps its station', async () => {
  await ask('Forget everything'); model([['TITLE: Food\n', 'SHAPE: chain, 3\n', 'Grow | sprout | It grows.\n', 'Cook | flame | It cooks.\n', 'Pack | box | Into tins, bags, boxes...\n']]);
  const whole = await wholeOf((await ask('How is food made?')).tool.id); assert.equal(whole.stations.length, 3); assert.equal(whole.broken, false);
});
test('Chinese words before a colon are no heading, and no station is taken for chatter', () => {
  assert.equal(readShape('TITLE: 雪\nSHAPE: chain, 3\n晶体形状：六角｜雪｜冰晶长成六角形。\n落下｜rain｜它落下来。\n堆积｜mountain｜它堆起来。\n').stations.length, 3);
  assert.match(plainAnswer('雪花的形状：通常是六角形，因为水分子的排列方式。\n'), /雪花的形状/);
  assert.equal(readShape('TITLE: Birds\nSHAPE: chain, 3\n观察鸟类｜眼睛｜人们希望能像鸟一样飞。\nAsk | speech | Guests let me know what they want.\nFly | wind | They fly.\nNote: I hope this helps.\n').stations.length, 3);
});
test('more health and emergency questions stay words', () => {
  for (const said of ['How does an EpiPen work?', 'How does anaphylaxis develop?', 'How does naloxone work?', 'How does a tourniquet work?', 'How does sunstroke develop?', '心梗是怎么发生的', '脑溢血是怎么发生的', '中暑是怎么发生的']) assert.equal(shapeRequest(said), null, said);
});
