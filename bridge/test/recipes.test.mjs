// Apps that need no model: which wishes surely fit one of the five kinds, which do not, what a sentence changes in such an
// app, and that words from a wish are only ever data in its code. The sentences in fixtures/instant-*.json were written
// without a look at the rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { recipeFor, changedRecipe, appOf, keptForm } from '../builder/recipes.mjs';
import { ICON_NAMES } from '../glasses/paint.js';

const NOW = new Date(2026, 11, 22, 10), sentences = (name) => JSON.parse(fs.readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'));
const plain = (v) => JSON.parse(JSON.stringify(v).toLowerCase()), lines = (text) => text.trim().split('\n').map((l) => l.trim());
/** Each line: a sentence => the kind and its fields, as far as they are given. */
function gives(text, lang) {
  for (const line of lines(text)) {
    const [say, wanted] = line.split(' => '), found = recipeFor(say, lang, NOW);
    const [, kind, fields] = wanted.match(/^(\w+) (.+)$/), want = JSON.parse(fields);
    assert.equal(found?.kind, kind, say);
    for (const [key, v] of Object.entries(want)) assert.deepEqual(found.fields[key], v, `${say}: ${key}`);
  }
}
const nothing = (text, lang) => { for (const say of lines(text)) assert.deepEqual([say, recipeFor(say, lang, NOW)], [say, null]); };

test('every wish that was written down beforehand gives its kind and fields', () => {
  for (const w of ['', '-2', '-3'].flatMap((n) => sentences(`instant-wishes${n}`))) {
    const r = recipeFor(w.say, w.lang, NOW);
    assert.equal(r?.kind, w.kind, w.say);
    for (const [key, v] of Object.entries(w.fields ?? {})) assert.deepEqual(plain(r.fields[key]), plain(v), `${w.say}: ${key}`);
    assert.ok(r.name && [...r.name].length <= 40 && r.name === r.fields.name, w.say);
    assert.ok(r.icon === '' || ICON_NAMES.includes(r.icon), r.icon);
  }
});

test('nearly such a wish, but with something more or something else: none of them', () => {
  for (const w of ['', '-2', '-3', '-4'].flatMap((n) => sentences(`instant-near${n}`))) assert.deepEqual([w.say, recipeFor(w.say, w.lang, NOW)], [w.say, null]);
});

test('other ways to say it, numbers in words, and names', () => {
  gives(`make me a push-up counter with a goal of 50 => count {"name":"Push-Ups","thing":"push-ups","goal":50}
    counts my push-ups up to one hundred and twenty => count {"goal":120}
    track my push-ups, 50 a day => count {"goal":50}
    counts my squats with a goal of 1,000 => count {"goal":1000}
    make an app called Gym Time that counts my pull-ups => count {"name":"Gym Time","thing":"pull-ups"}
    counts my squats, call it Leg Day => count {"name":"Leg Day","thing":"squats"}
    40 seconds on, 20 off, 8 rounds => rounds {"work":40,"rest":20,"rounds":8}
    five 3-minute rounds with a minute rest => rounds {"work":180,"rest":60,"rounds":5}
    six rounds of a minute and a half work and half a minute rest => rounds {"work":90,"rest":30,"rounds":6}
    10 rounds of 1.5 minutes work, no rest => rounds {"work":90,"rest":0,"rounds":10}
    4 sets of 1:30 work and 45s rest => rounds {"work":90,"rest":45,"rounds":4}
    every day I want to tick off reading and yoga => daily {"items":["reading","yoga"]}
    Christmas countdown => countdown {"name":"Christmas","year":2026,"month":12,"day":25,"yearly":true}
    countdown to the trip to Rome on 2027-06-05 => countdown {"name":"Trip to Rome","year":2027,"yearly":false}
    my birthday is June 5, make me a countdown => countdown {"name":"Birthday","month":6,"day":5,"yearly":true}
    countdown to my birthday on 29 February => countdown {"year":2028,"month":2,"day":29}
    countdown to December 22 => countdown {"name":"December 22","year":2026}
    picks between "Tom", Anna-Lena and O'Neil => picker {"name":"Pick One","choices":["Tom","Anna-Lena","O'Neil"]}
    picks a dinner: soup or salad => picker {"name":"Pick a Dinner"}`, 'en');
  gives(`俯卧撑计数器，目标一百二 => count {"name":"俯卧撑","thing":"俯卧撑","goal":120}
    记我喝了几杯水，目标二十杯 => count {"name":"喝水","thing":"杯水","goal":20}
    练一分半，休息半分钟，10组 => rounds {"work":90,"rest":30,"rounds":10}
    每组1.5分钟，不休息，共5组 => rounds {"work":90,"rest":0,"rounds":5}
    倒计时：2027年6月5号旅行 => countdown {"name":"旅行","year":2027,"month":6,"day":5}
    我的生日是6月5日，做个倒计时 => countdown {"name":"生日","month":6,"day":5,"yearly":true}
    国庆节倒计时 => countdown {"year":2027,"month":10,"day":1}
    从小王、小李、小陈里随机选一个 => picker {"name":"抽签","choices":["小王","小李","小陈"]}`, 'zh');
});

test('one thing too much, too little or not clear: the ordinary builder takes it', () => {
  nothing(`track my mood
    count my blessings by color
    counts Tom's push-ups
    counts push-ups Tom does
    count dance steps
    counts my push-ups per week
    counts my push-ups out loud
    counts seconds
    counts my push-ups with a goal of 10000
    counts my push-ups with a goal of 50 and a goal of 60
    counts my push-ups, goal 50 squats
    counts my push-ups, goal 50, no goal
    simple counter
    make me an app
    count me in
    count sheep with me
    30 February countdown
    countdown to February 29 2027
    countdown to June 31
    countdown to Easter
    countdown to noon on June 5
    countdown to June 5 at 9
    countdown to my trip on June 5 and Christmas
    countdown to my trip on 5/6/2027
    countdown to Tuesday June 8
    hours until June 5
    picks red, blue or green
    picks who pays tom anna or ben
    picks who pays: tom anna or ben
    picks a number: 1, 2 or 3
    picks a random card
    picks Tom
    pick up milk or bread
    draw a cat or a dog
    flip a coin
    choose life
    what counts most, love or money?
    tabata timer
    40 seconds work 20 seconds rest
    40 seconds rest 20 seconds 8 rounds
    3 minutes on, 30 off, 8 rounds
    8 rounds of 61 minutes work and 20 seconds rest
    8 rounds of 40 seconds work and 50 seconds work
    reminds me to stretch and read every day
    tick off reading and yoga every morning
    daily checklist
    daily checklist: read, stretch, read
    daily checklist: read, and shows a graph
    shopping list: milk, bread`, 'en');
  nothing(`数独
    数数
    记账
    记单词
    数我和小李的俯卧撑
    数俯卧撑，每周目标50个
    倒数三天
    离春节还有几天，做个应用
    农历六月初五生日倒计时
    离6月5日还有几天
    选我
    抽签
    决定命运
    抽签：红、蓝、绿
    从1到6里随机选一个
    每天看书和跑步
    每天提醒我看书、跑步
    每天打勾：看书、看书
    8组
    每组40秒，休息20秒`, 'zh');
});

const APPS = {
  count: { kind: 'count', name: 'Push-Ups 2', fields: { name: 'Push-Ups', thing: 'push-ups', goal: 20 } }, 'zh count': { kind: 'count', name: '俯卧撑', fields: { name: '俯卧撑', thing: '俯卧撑', goal: 0 } },
  rounds: { kind: 'rounds', name: 'Interval Timer', fields: { name: 'Interval Timer', work: 40, rest: 20, rounds: 8 } }, daily: { kind: 'daily', name: 'Day', fields: { name: 'Day', items: ['stretching', 'take vitamins', 'reading'] } },
  'zh daily': { kind: 'daily', name: '每日清单', fields: { name: '每日清单', items: ['拉伸', '看书', '吃维生素'] } }, picker: { kind: 'picker', name: 'Who Pays', fields: { name: 'Who Pays', choices: ['Tom', 'Anna'] } },
  countdown: { kind: 'countdown', name: 'Trip', fields: { name: 'Trip', year: 2027, month: 6, day: 5, yearly: false } },
};
test('a sentence about something else changes nothing', () => {
  const none = { count: ['叫车', '叫救护车', 'call the app store', 'call an ambulance', 'three times a day'], daily: ['add up my expenses', '加油', '加班'], picker: ['add Tom to the call', '加油'],
    rounds: ['work for 30 minutes', 'pause for 5 minutes'], countdown: ['on July 1', 'it is on July 1'] };
  for (const [app, says] of Object.entries(none)) for (const say of says) assert.deepEqual([say, changedRecipe(APPS[app.replace(/^zh /, '')], say, 'en', NOW)?.fields], [say, undefined]);
});

test('a new date renames what was named after the date, and a feast is not moved', () => {
  const day = recipeFor('countdown to June 5', 'en', NOW), moved = changedRecipe(day, 'move it to June 8', 'en', NOW);
  assert.deepEqual([moved.name, moved.fields.day], ['June 8', 8]);
  assert.equal(changedRecipe(recipeFor('Christmas countdown', 'en', NOW), 'move it to June 8', 'en', NOW), null);
});

test('a sentence changes the fields, and only those', () => {
  const changes = [
    ['count', 'goal 50', { goal: 50 }], ['count', 'make the goal 50', { goal: 50 }], ['count', 'no goal', { goal: 0 }], ['count', '50 a day', { goal: 50 }], ['zh count', '目标50', { goal: 50 }], ['zh count', '把目标改成五十个', { goal: 50 }],
    ['rounds', 'make it ten rounds', { rounds: 10 }], ['rounds', '改成10组', { rounds: 10 }], ['rounds', '再加两组', { rounds: 10 }], ['rounds', 'make it 50 seconds work', { work: 50 }], ['rounds', 'make the rest 30 seconds', { rest: 30 }], ['rounds', '把休息改成30秒', { rest: 30 }], ['rounds', 'no rest', { rest: 0 }],
    ['daily', 'add yoga', { items: ['stretching', 'take vitamins', 'reading', 'yoga'] }], ['daily', 'remove vitamins', { items: ['stretching', 'reading'] }], ['zh daily', '加上冥想', { items: ['拉伸', '看书', '吃维生素', '冥想'] }], ['zh daily', '去掉看书', { items: ['拉伸', '吃维生素'] }],
    ['picker', 'add Mia', { choices: ['Tom', 'Anna', 'Mia'] }], ['countdown', 'change the date to June 7', { day: 7 }], ['countdown', '改成6月7日', { day: 7 }],
  ];
  for (const [app, say, fields] of changes) {
    const was = APPS[app], before = JSON.stringify(was), next = changedRecipe(was, say, 'en', NOW);
    assert.deepEqual([say, next?.kind, next?.name, next?.fields], [say, was.kind, was.name, { ...was.fields, ...fields }]);
    assert.equal(JSON.stringify(was), before, 'the recipe that was handed in stays as it is');
  }
  const called = changedRecipe(APPS.count, 'call it Workout', 'en', NOW);
  assert.deepEqual([called.name, called.fields.name, called.fields.goal], ['Workout', 'Workout', 20]);
});

test('what changes nothing, breaks a limit or is about the looks is no change of fields', () => {
  const none = { count: ['goal 20', 'goal 0', 'goal 10000', 'goal 50 squats', 'make it 50', 'make the number blink', 'call it a day', 'how many today?', 'count my squats too'], rounds: ['make it 8 rounds', 'make it 31 rounds', 'make it faster', 'make it 40 seconds', 'add a beep', '5 seconds rest'],
    daily: ['add a button', 'add reading', 'add milk to my shopping list', 'add yoga every Monday', 'remove the title', 'add a1, b, c, d, e, f', 'show the time'], 'zh daily': ['加一个按钮', '加大字体', '去掉跑步'], picker: ['remove Tom', 'add Tom', 'make it red'], countdown: ['make it June 5', 'move it to February 30', 'change it to Friday'] };
  for (const [app, says] of Object.entries(none)) for (const say of says) assert.deepEqual([say, changedRecipe(APPS[app], say, 'en', NOW)], [say, null]);
  const full = { kind: 'daily', name: 'D', fields: { name: 'D', items: 'one two three four five six seven eight'.split(' ').map((w) => `walk ${w}`) } };
  assert.equal(changedRecipe(full, 'add yoga', 'en', NOW), null, 'a ninth line');
  for (const damaged of [null, {}, { kind: 'count' }, { kind: 'toString', fields: {} }, { kind: 'daily', fields: { name: 'D', items: 'x' } }]) assert.equal(changedRecipe(damaged, 'goal 50', 'en', NOW), null);
});

test('words in the fields are only data in the code', () => {
  const nasty = ['"); process.exit(1); ("', "it's \\ back\\\\slash", '`${1 + 1}`', "$& $' $` $1", 'two\nlines\r\n', 'a\u2028b\u2029c', '</script><b>', '*/ //'];
  for (const [kind, more] of [['daily', { items: nasty }], ['picker', { choices: nasty }], ['count', { thing: nasty[0], goal: 1 }], ['countdown', { year: 2027, month: 6, day: 5, yearly: false }], ['rounds', { work: 40, rest: 0, rounds: 2 }]]) for (const name of nasty) {
    const fields = { name, ...more }, { about, code } = appOf({ kind, name, fields }, 'en');
    assert.ok(new vm.Script(code));
    const first = code.split('\n')[0];
    assert.deepEqual(JSON.parse(vm.runInNewContext(`${first}\nJSON.stringify(FIELDS)`)), fields);
    assert.ok(!/<\/script|\u2028|\u2029/.test(first) && !code.includes('\r'));
    assert.deepEqual(about.recipe, { kind, fields });
  }
});

test('the list of apps gets a plain sentence in the language of the wish, and nothing kept is told', () => {
  const about = (say, lang) => appOf(recipeFor(say, lang, NOW), lang).about;
  assert.equal(about('counts my push-ups, goal 50', 'en').about, 'Counts your push-ups, 50 a day');
  assert.equal(about('8 rounds of 90 seconds work and 20 seconds rest', 'en').about, '8 rounds of 1 minute 30 seconds work and 20 seconds rest');
  assert.equal(about('抽籤：小王、小李誰請客', 'zh-Hant').about, '隨機選一個：小王、小李');
  assert.deepEqual(about('counts my push-ups', 'en').hears.en, ['I (did|had|made) {number} push-ups', 'add {number} push-ups', '{number} push-ups', 'add {number} push-up', 'add {number} to [my] push-ups [counter|app]', 'add {number} to [my] push-up (counter|app)']);
  assert.ok(about('记我喝了几杯水', 'zh').hears.zh.includes('{number}杯水'));
  for (const app of Object.values(APPS)) { const form = keptForm(app); assert.ok(form && ![app.name, 'vitamins', 'Tom', '看书'].some((w) => form.includes(w))); }
});

test('nothing said can stop it or hold it up', () => {
  const bits = ['a ', 'counts my ', 'days until ', '40 seconds ', 'one hundred and ', 'picks ', 'tom or ', 'June 5 ', 'every day ', ', ', '小', '数', '、', '和', '每天', '倒数', '做一个', '的应用', '目标8', '"', '\\', '(', '[', '$&', '`', '\ud800', '😀', '\n', '\u2028', 'goal ', ':', '.*+?'];
  let seed = 7; const dice = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const all = bits.flatMap((b) => ['', 'counts my ', 'picks ', '数'].map((p) => (p + b.repeat(600)).slice(0, 600)));
  for (let i = 0; i < 1500; i++) all.push(Array.from({ length: 1 + dice(25) }, () => bits[dice(bits.length)]).join(''));
  for (const s of all) { recipeFor(s, 'en', NOW); for (const app of Object.values(APPS)) changedRecipe(app, s, 'en', NOW); }      // the patterns are ready now
  for (const s of all.slice(0, bits.length * 4)) {
    const best = Math.min(...[1, 2, 3].map(() => { const t = performance.now(); recipeFor(s, 'en', NOW); return performance.now() - t; }));      // the best of three: a busy computer is not the rules' fault
    assert.ok(best < 20, `${JSON.stringify(s.slice(0, 30))}: ${best} ms`);
  }
  for (const odd of [undefined, null, 5, {}, [], '', ' ', 'x'.repeat(100000)]) { assert.equal(recipeFor(odd, 'en', NOW), null); assert.equal(changedRecipe(APPS.count, odd, 'en', NOW), null); }
});

test('a feast that is on another day in Taiwan or Hong Kong is not guessed', () => {
  nothing(`國慶節倒數
    做一個應用程式，倒數兒童節還有幾天`, 'zh-Hant');
  gives(`聖誕節倒數 => countdown {"month":12,"day":25}
    10月10日國慶節倒數 => countdown {"month":10,"day":10}`, 'zh-Hant');
});

test('found by the review: none of these is made at once', () => {
  nothing(`make me an app that counts down to the day after my birthday on May 3
    a countdown to the day before my wedding on June 5
    make me an app with 5 rounds of 90 seconds between sets
    counts down to our wedding on June 5 2025
    make me a countdown to December 21 2026, our party`, 'en');
  nothing(`做一个应用，倒数到我生日前一天5月3日`, 'zh');
});

test('found by the review: these are ordinary sentences, and no change', () => {
  const none = { count: ['改名字', '叫它停下', 'call it sick', 'call it in', 'name it later'], rounds: ['have a 15 minute break'] };
  for (const [app, says] of Object.entries(none)) for (const say of says) assert.deepEqual([say, changedRecipe(APPS[app], say, 'en', NOW)], [say, null]);
  assert.equal(changedRecipe(APPS.rounds, 'add a round', 'en', NOW).fields.rounds, APPS.rounds.fields.rounds + 1);
});

test('found by the review: the kind may be named before "app", and 记俯卧撑 is a count', () => {
  for (const [say, kind] of [['make me a countdown app to June 5', 'countdown'], ['make me a picker app: pizza, sushi', 'picker'], ['make me an interval timer app, 8 rounds of 20 seconds work and 10 seconds rest', 'rounds'],
    ['make me a checklist app: meditate, read, stretch', 'daily'], ['做一个倒计时应用，倒数到6月5日我的婚礼', 'countdown'], ['做一个打卡应用：喝水、背单词、跑步', 'daily'], ['给我做一个记俯卧撑的应用', 'count']]) assert.deepEqual([say, recipeFor(say, 'en', NOW)?.kind], [say, kind]);
});

test('found by the second reading of those repairs', () => {
  nothing(`countdown to the eve of my wedding on June 5
    countdown to the day prior to my birthday on June 5
    countdown to Christmas 2025
    countdown to Halloween 2024`, 'en');
  for (const say of ['have 10 rounds', 'have it 10 rounds']) assert.equal(changedRecipe(APPS.rounds, say, 'en', NOW)?.fields.rounds, 10, say);
  assert.equal(changedRecipe(APPS.count, '改名俯卧撑王', 'zh', NOW)?.fields.name, '俯卧撑王');
  for (const say of ['call it a week', 'call it nothing']) assert.equal(changedRecipe(APPS.count, say, 'en', NOW), null, say);
  nothing('做一个打勾应用：护照、充电器', 'zh');
});
