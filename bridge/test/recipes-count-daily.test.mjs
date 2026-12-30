// The templates 'count' and 'daily' of builder/recipes: run in the locked box and with a made-up clock.
import './fixtures/engine.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkApp } from '../builder/check.mjs';
import { drawingProblems } from '../builder/drawing.mjs';
import { tryApp } from '../glassapps/trial.mjs';

const read = (kind) => fs.readFileSync(new URL(`../builder/recipes/${kind}.js`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const RAW = { count: read('count'), daily: read('daily') }, FIRST = 'const FIELDS = {};';
const codeOf = (kind, fields) => { assert.ok(RAW[kind].startsWith(`${FIRST}\n`)); return RAW[kind].replace(FIRST, () => `const FIELDS = ${JSON.stringify(fields)};`); };
const about = { kind: 'glasses', name: 'Mine', about: 'Made at once', uses: [] }, LANGS = ['en', 'zh', 'zh-Hant'];
const two = (v) => String(v).padStart(2, '0'), key = (d, back = 0) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back, 12); return `${x.getFullYear()}-${two(x.getMonth() + 1)}-${two(x.getDate())}`; };

/** The app with a clock that can be set, what it kept, and its newest picture. */
function open(kind, fields, { kept, lang = 'en', at = new Date(2026, 5, 10, 9, 0) } = {}) {
  let it; new Function('app', codeOf(kind, fields))((a) => { it = a; });
  const me = { at, store: kept === undefined ? {} : { kept }, draws: 0, screens: [] };
  const g = { lang, now: () => new Date(me.at), time: (d) => new Date(d).toTimeString().slice(0, 5), load: (k, o = null) => (k in me.store ? structuredClone(me.store[k]) : o), save: (k, v) => { me.store[k] = structuredClone(v); }, draw: (s) => { me.draws++; me.screen = s; me.screens.push(s); } };
  it.start(g);
  for (const k of ['tap', 'up', 'down', 'tick']) me[k] = (times = 1) => { for (let i = 0; i < times; i++) it[k](g); return me; };
  me.said = (words, found) => it.said(g, words, found);
  me.big = () => me.screen.shapes.find((s) => s.text !== undefined && s.align === 'center' && s.bold && s.at[0] === 108)?.text;
  me.texts = () => me.screen.shapes.filter((s) => s.text !== undefined).map((s) => s.text);
  return me;
}

// ---- where everything stands: rough widths, rather too much than too little ----
const wide = (c) => (c > '\u2e7f' ? 1 : /[iljtfrI.,:;'!| ()]/.test(c) ? 0.34 : /[mwMW]/.test(c) ? 0.9 : /[A-Z]/.test(c) ? 0.68 : 0.58);
function placeOf(s) {
  if (s.box) return { x: s.box[0], y: s.box[1], w: s.box[2], h: s.box[3], what: 'box' };
  const all = s.icon ? s.size : [...s.text].reduce((n, c) => n + wide(c), 0) * s.size, w = s.room ? Math.min(all, s.room) : all, lines = s.room ? Math.min(s.lines ?? 1, Math.ceil(all / s.room)) : 1, h = (s.icon ? 0.8 : 0.74) * s.size + (lines - 1) * s.size * 1.22;
  return { x: s.at[0] - (s.icon || s.align === 'center' ? w / 2 : s.align === 'right' ? w : 0), y: s.at[1] - h / 2, w, h, what: s.text ?? s.icon };
}
function geometry({ shapes, bottom, words }, how) {
  assert.deepEqual(drawingProblems(shapes), {}, how);
  assert.ok([...bottom].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0) <= 44, `${how}: ${bottom}`); assert.ok(words);
  const ring = shapes.some((s) => s.circle), all = shapes.filter((s) => s.text !== undefined || s.icon || s.box && s.fill !== 0).map(placeOf);
  for (const s of shapes.filter((s) => s.text !== undefined)) { assert.ok([60, 36, 24, 20].includes(s.size), `${how}: size ${s.size}`); assert.ok([undefined, 4, 15].includes(s.light), `${how}: light ${s.light}`); }
  for (const [i, a] of all.entries()) {
    assert.ok(a.x >= 14 && a.x + a.w <= 561.5 && a.y + a.h <= 250, `${how}: ${a.what} at the edge`);
    assert.ok(a.y >= 34 || /\d:\d\d/.test(a.what), `${how}: ${a.what} is too high`);
    if (ring) {
      const far = Math.max(...[a.x, a.x + a.w].flatMap((x) => [a.y, a.y + a.h].map((y) => Math.hypot(x - 108, y - 138))));
      assert.ok(far < 82 || a.x >= 228 || a.y < 34, `${how}: ${a.what} touches the ring`);
    }
    for (const b of all.slice(i + 1)) if (![a.what, b.what].every((w) => w === 'box') && !(a.what === 'box' && b.what === 'check')) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${how}: ${a.what} runs into ${b.what}`);
  }
}

const LONG = 'Glasses of water that I drink every day!', HAN = '每天上午和下午喝温水以及绿茶的杯数统计表', ODD = 'My "best" \\n \'day\' \\ $& $1 `';
const EIGHT = ['Stretch my back and both legs, ten times', 'Read at least twenty pages of good books', 'Take the vitamins and iron with my juice', 'Water all the plants out on the balconies', 'Call my mother or my father each evening', 'Write down three good things of this day', 'Practise piano for thirty minutes, calmly', 'Put my phone away and be in bed by eleven'].map((t) => t.slice(0, 40));

for (const lang of LANGS) test(`the smallest and the largest pass the builder's own checks: ${lang}`, async () => {
  const name = lang === 'en' ? LONG : HAN;
  for (const [kind, fields] of [['count', { name: 'Run', thing: 'run', goal: 0 }], ['count', { name, thing: ODD, goal: 9999 }], ['count', { name: ODD, thing: ODD, goal: 1 }],
    ['daily', { name: 'Day', items: ['Run'] }], ['daily', { name, items: lang === 'en' ? EIGHT : EIGHT.map((_, i) => `${i}${HAN.slice(1)}`) }], ['daily', { name: ODD, items: [ODD, '"', '\\'] }]].filter(([, f]) => lang === 'en' || f.name !== ODD)) {
    const r = await checkApp({ code: codeOf(kind, fields), about, lang });
    assert.deepEqual(r.problems, [], `${kind} ${JSON.stringify(fields)}`); assert.equal(r.broken, false);
  }
});

test('nothing touches anything, whatever the numbers and names', () => {
  const at = new Date(2026, 5, 10, 22, 48), past = (l) => Object.fromEntries(l.map((n, i) => [key(at, i + 1), n]));
  for (const lang of LANGS) {
    for (const name of ['Run', 'Push-Ups', 'Glasses of cold water', LONG, HAN, '俯卧撑', ODD, 'W'.repeat(40)]) for (const goal of [0, 1, 50, 9999]) for (const n of [0, 1, 37, 50, 63, 9998, 12345, 99999]) for (const p of [{}, past([0, 900, 3, 0, 1, 40])]) {
      geometry(open('count', { name, thing: 'x', goal }, { lang, at, kept: { v: 1, day: key(at), n, past: p } }).screen, `${lang} ${name} ${n}/${goal}`);
    }
    for (const items of [['Run'], ['Run', 'Read'], EIGHT.slice(0, 4), EIGHT, EIGHT.map((_, i) => `${i}${HAN}${HAN}`.slice(0, 40)), ['拉伸', HAN, '看书', '吃维生素', '散步']]) for (const name of ['Day', LONG, HAN]) {
      const a = open('daily', { name, items }, { lang, at });
      for (let i = 0; i < items.length; i++) { a.tap(); a.down(); }
      a.down(); a.up(9);
      for (const s of a.screens) geometry(s, `${lang} ${name} ${items.length}`);
    }
  }
});

test('count: one more, ten more, one less, never below 0', () => {
  const a = open('count', { name: 'Push-Ups', thing: 'push-ups', goal: 12 });
  assert.equal(a.big(), '0'); assert.doesNotMatch(a.screen.bottom, /Down/); assert.ok(a.texts().includes('12 to go'));
  a.down(); assert.equal(a.big(), '0');
  a.tap().up(); assert.equal(a.big(), '11'); assert.match(a.screen.bottom, /Down/); assert.ok(a.texts().includes('1 to go'));
  const ring = () => a.screen.shapes.some((s) => s.circle && s.line === 15);
  assert.equal(ring(), false); a.tap(); assert.equal(ring(), true); assert.ok(a.texts().includes('Goal reached'));
  a.up(); assert.equal(a.big(), '22'); assert.equal(ring(), true); a.down(11); assert.equal(ring(), false);
  assert.deepEqual(a.store.kept, { v: 1, day: '2026-06-10', n: 11, past: {} });
});

test('count: the ring does not look closed before the goal', () => {
  const a = open('count', { name: 'Steps', thing: 'steps', goal: 9999 }, { kept: { v: 1, day: '2026-06-10', n: 9998, past: {} } });
  assert.ok(a.screen.shapes.find((s) => s.arc).arc[4] <= 350);
});

test('count: midnight begins a new day and keeps the last six', () => {
  const a = open('count', { name: 'Push-Ups', thing: 'push-ups', goal: 0 }, { at: new Date(2026, 1, 25, 23, 59) }).up().tap();
  a.at = new Date(2026, 1, 26, 0, 0); a.tick();
  assert.equal(a.big(), '0'); assert.deepEqual(a.store.kept, { v: 1, day: '2026-02-26', n: 0, past: { '2026-02-25': 11 } });
  a.tap(); a.at = new Date(2026, 2, 3, 8, 0); a.tap();                          // the touch itself finds the new day; February ends in between
  assert.deepEqual(a.store.kept, { v: 1, day: '2026-03-03', n: 1, past: { '2026-02-25': 11, '2026-02-26': 1 } });
  a.at = new Date(2026, 2, 4, 8, 0); a.tick(); assert.deepEqual(a.store.kept.past, { '2026-02-26': 1, '2026-03-03': 1 });
});

test('a quiet minute draws nothing, the next one the time', () => {
  for (const [kind, fields] of [['count', { name: 'A', thing: 'a', goal: 0 }], ['daily', { name: 'A', items: ['B'] }]]) {
    const a = open(kind, fields), n = a.draws; a.tick(5); assert.equal(a.draws, n);
    a.at = new Date(2026, 5, 10, 9, 1); a.tick(5); assert.equal(a.draws, n + 1); assert.ok(a.texts().includes('09:01'));
  }
});

test('in the locked box: a day goes by while the app is open', async () => {
  // it is ten in the evening here, whatever the hour: just after midnight a whole day would have to go by, longer than a trial may take
  const zone = process.env.TZ, ahead = 22 - new Date().getUTCHours(), east = ahead > 12 ? ahead - 24 : ahead;
  process.env.TZ = `Etc/GMT${east > 0 ? '-' : '+'}${Math.abs(east)}`;
  try {
    const now = new Date(), day = Array(Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 600000)).fill({ wait: 600000 });      // to a little after midnight
    const c = await tryApp({ code: codeOf('count', { name: 'Push-Ups', thing: 'push-ups', goal: 50 }), steps: ['up', 'tap', ...day, 'tick', 'tap'] });
    assert.equal(c.error, ''); assert.equal(c.kept.kept.n, 1); assert.deepEqual(Object.values(c.kept.kept.past), [11]);
    const d = await tryApp({ code: codeOf('daily', { name: 'Day', items: ['Run', 'Read'] }), steps: ['tap', ...day, 'tick', 'down', 'tap'] });
    assert.equal(d.error, ''); assert.deepEqual(d.kept.kept.done, ['Read']);
  } finally { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; }
});

test('damaged notes: a fresh start, never an error', () => {
  const day = '2026-06-10', bad = [null, 7, 'x', [], {}, { v: 2, day, n: 5, done: ['Run'] }, { v: 1 }, { v: 1, day: 5, n: 'x', past: [], done: 'x' }, { v: 1, day, n: -3, past: { x: 1, [day]: 'y', '2026-06-09': null }, done: [null, 4, {}] }, { v: 1, day, n: 1.5, past: null, done: null }];
  for (const kept of bad) {
    const c = open('count', { name: 'A', thing: 'a', goal: 5 }, { kept }); assert.equal(c.big(), '0', JSON.stringify(kept)); assert.equal(c.tap().store.kept.n, 1);
    const d = open('daily', { name: 'A', items: ['Run', 'Read'] }, { kept }); assert.ok(d.texts().includes('0/2'), JSON.stringify(kept)); assert.deepEqual(d.tap().store.kept.done.filter((t) => typeof t === 'string'), ['Run']);
  }
  open('count', {}); open('daily', {}).tap();                                    // the template as it stands in the folder
});

test('other fields keep the count and the ticks', () => {
  const a = open('count', { name: 'Push-Ups', thing: 'push-ups', goal: 0 }).up(3);
  const b = open('count', { name: 'Press-Ups', thing: 'press-ups', goal: 50 }, { kept: a.store.kept }); assert.equal(b.big(), '30'); assert.ok(b.texts().includes('20 to go'));
  const c = open('daily', { name: 'Day', items: ['Run', 'Read'] }).down().tap();
  const d = open('daily', { name: 'Day', items: ['Read', 'Vitamins', 'Run'] }, { kept: c.store.kept }); assert.ok(d.texts().includes('1/3'));
  const e = open('daily', { name: 'Day', items: ['Run'] }, { kept: c.store.kept }).tap(); assert.deepEqual(e.store.kept.done.sort(), ['Read', 'Run']);
});

test('daily: tick, untick, move, all done, a new morning', () => {
  const a = open('daily', { name: 'Morning', items: ['Run', 'Read', 'Vitamins'] }), chosen = () => a.screen.shapes.find((s) => s.text && s.at[0] === 64 && s.bold)?.text;
  assert.equal(chosen(), 'Run'); assert.match(a.tap().screen.bottom, /not done/); assert.deepEqual(a.store.kept.done, ['Run']); a.tap(); assert.deepEqual(a.store.kept.done, []);
  a.up(); assert.equal(chosen(), 'Vitamins'); a.down(); assert.equal(chosen(), 'Run');
  a.tap().down().tap().down().tap(); assert.ok(a.texts().includes('All done'));
  a.tap(); assert.equal(chosen(), 'Vitamins'); assert.deepEqual(a.store.kept.done.length, 3); a.tap(); assert.ok(a.texts().includes('2/3'));
  assert.equal(open('daily', { name: 'M', items: ['Run', 'Read'] }, { kept: { v: 1, day: '2026-06-10', done: ['Run'] } }).screen.shapes.find((s) => s.at?.[0] === 64 && s.bold).text, 'Read');
  a.tap(); a.at = new Date(2026, 5, 11, 0, 0); a.tick(); assert.ok(a.texts().includes('0/3')); assert.equal(chosen(), 'Run'); assert.deepEqual(a.store.kept, { v: 1, day: '2026-06-11', done: [] });
});

test('daily: the chosen line is always on the picture', () => {
  const a = open('daily', { name: 'Day', items: EIGHT });
  for (const way of ['down', 'up']) for (let i = 0; i < 17; i++) { a[way](); assert.equal(a.screen.shapes.filter((s) => s.text && s.at[0] === 64 && s.bold).length, 1); assert.equal(a.screen.shapes.filter((s) => s.box).length, 4); }
});

const COUNTS = [
  ['push-ups', 'Push-Ups', { 'I did 20 push-ups': 20, 20: 20, 'I did twenty five pushups.': 25, 'twenty-five push ups': 25, "I've just done another 10": 10, 'ten more': 10, 'one more': 1, 'another push-up': 1, 'a hundred and five': 105, 'a dozen': 12, '1,200': 1200, 'three hundred': 300, 'two thousand five hundred': 2500, 'two hundred and five': 205, '1 hundred': 100, 'three thousand': 3000, 'I did 5 today': 5 }, ['five six', 'I did 20 squats', 'I did not do 20 push-ups', 'goal 50', 'what time is it', 'I did push-ups', '3 sets of 20', 'did I do 20 push-ups?', '20.5', '0', 'minus 5', '-5', '', 'set a timer for 20 minutes', 'I did 20 pull-ups', '我做了20个深蹲']],
  ['glasses of water', 'Water', { 'I drank two glasses of water': 2, 'I had a glass of water': 1, 'another glass': 1, '3 glasses': 3 }, ['I drank a coffee', 'I had two beers']],
  ['俯卧撑', '俯卧撑', { 我做了20个: 20, '我做了20个俯卧撑。': 20, 二十五: 25, 我又做了三十个: 30, 一百二: 120, 一百零五个: 105, 两百: 200, 再来十个: 10, 我做了20個俯臥撐: 20, '２０个': 20, 两千五百: 2500, 一万两千: 12000 }, ['我没做20个', '目标50', '我做了20个深蹲', '现在几点', '一共做了50个', '我做了俯卧撑', '我做了20个吗', '20分钟后提醒我']],
  ['杯水', '喝水', { 我喝了两杯水: 2, 我又喝了一杯: 1, '3杯': 3, 喝了四杯水: 4 }, ['我喝了两杯咖啡', '我吃了两个苹果']],
];
test('count: what a sentence says is counted, and anything else is left alone', () => {
  for (const [thing, name, yes, no] of COUNTS) {
    for (const [words, n] of Object.entries(yes)) { const a = open('count', { name, thing, goal: 0 }); assert.equal(a.said(words), true, words); assert.equal(a.big(), String(n), words); assert.equal(a.store.kept.n, n); }
    for (const words of no) { const a = open('count', { name, thing, goal: 0 }), n = a.draws; assert.equal(a.said(words), false, words); assert.equal(a.draws, n); assert.deepEqual(a.store, {}); }
  }
  const a = open('count', { name: 'Push-Ups', thing: 'push-ups', goal: 0 });
  assert.equal(a.said('I did twenty push-ups', { number: 20 }), true); assert.equal(a.said('and 5', { number: 5, text: 'push-ups' }), true); assert.equal(a.big(), '25');
  assert.equal(a.said('I did 5 squats', { number: 5, text: 'squats' }), false); assert.equal(a.said('x', { number: 0 }), false); assert.equal(a.said('x', { number: 1e9 }), false); assert.equal(a.said('7', {}), true); assert.equal(a.said(undefined), false); assert.equal(a.big(), '32');
});

test('daily: what a sentence says is ticked, and anything else is left alone', () => {
  const en = ['Stretching', 'Read ten pages', 'Take vitamins', 'Water the plants', 'Read the news'], zh = ['拉伸', '看书', '吃维生素', '读十页', '做饭'];
  const done = (items, words, found) => { const a = open('daily', { name: 'Day', items }), n = a.draws, yes = a.said(words, found); if (!yes) { assert.equal(a.draws, n); assert.deepEqual(a.store, {}); } return yes ? a.store.kept.done : false; };
  for (const [words, item] of Object.entries({ 'I did my stretching': 'Stretching', 'I stretched.': 'Stretching', stretching: 'Stretching', 'I read 10 pages': 'Read ten pages', "I've taken my vitamins": 'Take vitamins', 'I watered the plants today': 'Water the plants', 'I finished my pages': 'Read ten pages' })) assert.deepEqual(done(en, words), [item], words);
  assert.deepEqual(done(en, 'I did my stretching and my vitamins'), ['Stretching', 'Take vitamins']);
  for (const words of ['I did not stretch', 'did I take my vitamins?', 'I read', 'I went swimming', 'I stretched my budget', '', 'done', 'add vitamins and iron']) assert.equal(done(en, words), false, words);
  for (const [words, item] of Object.entries({ 我做完了拉伸: '拉伸', 拉伸做完了: '拉伸', 我看完书了: '看书', 我吃了维生素: '吃维生素', 我今天已经吃過維生素了: '吃维生素', 我读了10页: '读十页', 我做了饭: '做饭' })) assert.deepEqual(done(zh, words), [item], words);
  assert.deepEqual(done(zh, '我做完了拉伸和看书'), ['拉伸', '看书']);
  for (const words of ['我没做拉伸', '我拉伸了吗', '我去游泳了', '现在几点', '做完了']) assert.equal(done(zh, words), false, words);
  assert.deepEqual(done(en, 'whatever', { text: 'my stretching' }), ['Stretching']); assert.equal(done(en, 'I did my stretching', { text: 'taxes' }), false);
  const a = open('daily', { name: 'Day', items: ['Run'] }); a.said('I ran'); assert.ok(a.texts().includes('All done')); assert.equal(a.said('I did my run'), true); assert.deepEqual(a.store.kept.done, ['Run']);
});

test('daily: the ticks stay when the day goes back by one', () => {
  const a = open('daily', { name: 'D', items: ['reading', 'yoga'] }, { at: new Date(2026, 5, 11, 1, 0) });
  a.tap(); a.at = new Date(2026, 5, 10, 23, 0); a.tick();
  assert.deepEqual(a.store.kept.done, ['reading']);
});
