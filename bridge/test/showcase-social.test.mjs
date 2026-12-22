// Four of the included apps: Draw This, Spin It, Friend Sky and Three Cards. What they understand,
// what they work out, what is kept, and that nothing on their pictures dazzles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Converter } from 'opencc-js';
import { tryApp } from '../glassapps/trial.mjs';
import { open, aboutOf, codeOf } from './fixtures/glassapp.mjs';

const MINE = ['draw-this', 'spin-it', 'friend-sky', 'three-cards'];
const inBox = (x) => JSON.parse(JSON.stringify(x));                        // what comes out of another context, to compare it
const flat = (shapes, scale = 1) => shapes.flatMap((s) => (s.group ? flat(s.group, scale * (s.scale ?? 1)) : [{ ...s, scale }]));
const day = (ms) => new Date(ms).toDateString();

// ---- all four
test('No large area is bright, and the hero is', async () => {
  const round = (p) => Math.abs(p.reduce((n, v, i) => (i % 2 ? n : n + v * p[(i + 3) % p.length] - p[(i + 2) % p.length] * p[i + 1]), 0)) / 2;
  const size = (s) => s.scale ** 2 * (s.circle ? Math.PI * s.circle[2] ** 2 : s.box ? s.box[2] * s.box[3] : s.arc ? (Math.PI * s.arc[2] ** 2 * Math.abs(s.arc[4] - s.arc[3])) / 360 : s.area ? round(s.area) : 0);
  for (const id of MINE) {
    const a = open(id, { says: ['Anna next Ben next Tom', 'Mia from work', 'Leo', 'her trip'] }); await a.start();
    for (const what of ['tap', 'tap', 'tap', 'down', 'tap', 'tap', 'up', 'tap', 'tap', 'down', 'down', 'down', 'tap', 'tap', 'tap', 'tap']) { await a.many(what, 1); await a.wait(0.12); }
    assert.ok(a.drawn.length > 12, id);
    for (const { shapes, text } of a.drawn) {
      const all = flat(shapes);
      for (const s of all) if ((s.fill ?? 0) > 1) assert.ok(size(s) < 5000, `${id}: ${Math.round(size(s))} dots at ${s.fill}: ${JSON.stringify(s)}\n${text}`);
      assert.ok(all.some((s) => (s.light ?? s.line ?? s.fill ?? 15) > 11), `${id}: nothing bright\n${text}`);
      assert.doesNotMatch(JSON.stringify(shapes) + text, /Sample/, 'that word is CanUEven\'s to say');
    }
  }
});
test('Whoever reads Traditional characters sees no others', async () => {
  const tw = Converter({ from: 'cn', to: 'tw' }), odd = new Set();
  for (const id of MINE) {
    const a = open(id, { lang: 'zh-Hant', says: ['小明下一個小紅下一個小麗', '同事的小美', '忘掉小美', '小華', '新的工作'] }); await a.start();
    for (let i = 0; i < 90; i += 1) { await a.many(['tap', 'tap', 'down', 'tap', 'up'][i % 5], 1); await a.wait([0.1, 0.12, 30000][i % 17 === 16 ? 2 : i % 2]); }
    for (const s of a.drawn) { const t = [s.text, ...flat(s.shapes).map((x) => x.text ?? '')].join('\n'), to = tw(t); [...t].forEach((c, i) => { if (c !== to[i]) odd.add(`${id}: ${c} ${to[i]}`); }); }
  }
  assert.deepEqual([...odd], []);
});
test('In the locked box: names said without a pause, long ones, and no bottom line is cut', async () => {
  const says = { 'spin-it': ['Anna Ben Maximilian Tom', '小明下一个小红下一个欧阳娜娜', '小明下一個小紅下一個歐陽娜娜'], 'friend-sky': ['Ben and Wilhelmina Featherstone from the neighbourhood', '同事的小明和小红', '同事的小明和小紅'] };
  await Promise.all(MINE.flatMap((id) => ['en', 'zh', 'zh-Hant'].map(async (lang, i) => {
    const say = { say: says[id]?.[i] ?? '' }, wait = { wait: 7000 };
    const r = await tryApp({ code: codeOf(id), about: aboutOf(id), lang, answers: { listen: '' }, steps: ['tap', 'tap', wait, 'up', 'tap', say, 'tap', 'up', say, 'tap', 'tap', 'tap', wait, 'down', 'tap', wait, 'up', 'up', say, 'tap', 'tap', 'down', wait, 'tap'] });
    assert.deepEqual([r.error, r.warnings], ['', []], `${id} ${lang}`); assert.ok(r.screens.length > 8 && r.screens.every((s) => s.shapes), `${id} ${lang}`);
  })));
});

// ---- Spin It
test('Spin It hears names, however they are said', () => {
  const { inside } = open('spin-it', { inside: ['namesIn'] });
  for (const [said, names] of [
    ['Anna, Ben and Mia.', 'Anna|Ben|Mia'], ['Anna Ben Tom', 'Anna|Ben|Tom'], ['anna ben tom', 'Anna|Ben|Tom'], ['Anna Ben Tom.', 'Anna|Ben|Tom'], ['Anna, next, Ben, next, Tom.', 'Anna|Ben|Tom'], ['Anna next Ben next Tom', 'Anna|Ben|Tom'], ['Next, Anna. Next one, Ben.', 'Anna|Ben'],
    ['Anna. Next Ben. Next Mary Jane.', 'Anna|Ben|Mary Jane'], ['Mary Jane next Tom', 'Mary Jane|Tom'], ['Anna then Ben then Tom', 'Anna|Ben|Tom'], ['Anna. Ben. Tom.', 'Anna|Ben|Tom'], ['Anna Ben and Tom', 'Anna|Ben|Tom'], ['Anna and Mary Jane', 'Anna|Mary Jane'], ['Anna Smith and Tom Brown', 'Anna Smith|Tom Brown'], ['Anna or Ben', 'Anna|Ben'], ['Anna-Lena & Ben', 'Anna-Lena|Ben'],
    ['Aunt May and Uncle Bob', 'Aunt May|Uncle Bob'], ['Aunt May Ben Big Tom', 'Aunt May|Ben|Big Tom'], ['Anna, Dr. Smith', 'Anna|Dr Smith'], ['Leonardo da Vinci, next, Anna', 'Leonardo da Vinci|Anna'], ["I'm Anna, this is Ben and that's Tom.", 'Anna|Ben|Tom'], ['We are Anna, Ben, Chloe and me', 'Anna|Ben|Chloe|Me'], ['um, Anna, uh, Ben', 'Anna|Ben'], ['My brother Tom, my mum and Dad', 'Brother Tom|Mum|Dad'],
    ['First Anna, second Ben, third Tom', 'Anna|Ben|Tom'], ['1. Anna 2. Ben 3. Tom', 'Anna|Ben|Tom'], ["Anna, Ben, and that's it.", 'Anna|Ben'], ['Anna, Ben, Anna', 'Anna|Ben'], ['Zoë, José, Jean-Luc', 'Zoë|José|Jean-Luc'],
    ['Andy Randy Sandy', 'Andy|Randy|Sandy'], ['Will, May, Mark, Grace, An', 'Will|May|Mark|Grace|An'], ['Theo, Isla, Willow, Orla', 'Theo|Isla|Willow|Orla'],
    ['What a nice day', ''], ["I don't know", ''], ['hm', ''], ['', ''], ['...', ''], ['42', ''],
    ['小明、小红、小丽', '小明|小红|小丽'], ['小明，下一个，小红，下一个，小丽。', '小明|小红|小丽'], ['小明下一个小红下一个小丽', '小明|小红|小丽'], ['小明下一位小红', '小明|小红'], ['小明，下個，小紅', '小明|小紅'], ['小明 小红 小丽', '小明|小红|小丽'], ['小明小红小丽', '小明|小红|小丽'], ['张伟李娜王芳', '张伟|李娜|王芳'],
    ['小明和小红', '小明|小红'], ['李和平、小明', '李和平|小明'], ['张和平和小明', '张和平|小明'], ['小明和我', '小明|我'], ['我和小明', '我|小明'], ['小明，还有小红，然后是小丽', '小明|小红|小丽'], ['我们有小明、小红', '小明|小红'], ['小明、小红，就这些', '小明|小红'], ['小明、小红，三个人', '小明|小红'], ['安娜 本 汤姆', '安娜|本|汤姆'],
    ['王小明', '王小明'], ['欧阳娜娜', '欧阳娜娜'], ['王小明下一个是李雷', '王小明|李雷'], ['奶奶、爸爸、妈妈', '奶奶|爸爸|妈妈'], ['我不知道', ''],
  ]) assert.equal(inBox(inside.namesIn(said)).join('|'), names, said);
  assert.equal(inside.namesIn(Array.from({ length: 20 }, (_, i) => `Name${String.fromCharCode(97 + i)}`).join(' next ')).length, 12);
  assert.ok(inside.namesIn('Anna, Wolfeschlegelsteinhausenbergerdorff').every((n) => n.length <= 24));
});
test('Spin It: names on a slice are told apart', () => {
  const { inside } = open('spin-it', { inside: ['short'] });
  for (const all of [['Mia Bell', 'Mia Brown', 'Anna'], ['Aunt May', 'Aunt Zoe', 'Ben'], ['Maximilian', 'Maximiliana'], ['欧阳娜娜拉', '欧阳娜娜美', '小明']]) assert.equal(new Set(all.map((n) => inside.short(n, all))).size, all.length, all.join());
  assert.equal(inside.short('Aunt May', ['Aunt May', 'Ben']), 'May');
});
/** What the wheel on the screen says: the words of the bright slice, which has to lie under the pointer (at 90 degrees). */
const winner = (shapes) => {
  const i = shapes.findIndex((s) => s.arc && s.line === 15 && s.width === 4), { arc } = shapes[i], turn = (90 - arc[3]) / 360;
  assert.ok((turn - Math.floor(turn)) * 360 < arc[4] - arc[3], 'the bright slice is the one under the pointer'); return shapes[i + 1].group[0].text ?? shapes[i + 1].group[0].icon ?? 'food';
};
test('Spin It: what is read out is where the pointer stands, and everyone can win', async () => {
  const a = open('spin-it', { says: ['Anna Ben Tom'] }), won = {}; await a.start(); await a.up(); assert.match(a.text, /^Your names\nPut your friends/);
  await a.tap(); assert.match(a.text, /They are on the wheel\nAnna, Ben, Tom/); await a.tap(); assert.match(a.text, /3 on the wheel/);
  for (let i = 0; i < 60; i += 1) { await a.tap(); await a.wait(0.02); if (i % 2) await a.tap(); await a.wait(0.15); const name = winner(a.screen.shapes); assert.match(a.text, new RegExp(`^${name}!`)); won[name] = (won[name] ?? 0) + 1; await a.wait(0.2); }
  assert.deepEqual(Object.keys(won).sort(), ['Anna', 'Ben', 'Tom'], JSON.stringify(won));
});
test('Spin It: it stops after six seconds and a half, sooner with a tap', async () => {
  const a = open('spin-it'); await a.start(); await a.tap(); await a.wait(6 / 60); assert.match(a.text, /Round and round/); await a.wait(1 / 60); assert.doesNotMatch(a.text, /Round and round/); winner(a.screen.shapes);
  await a.tap(); await a.wait(1 / 60); await a.tap(); await a.wait(2 / 60); assert.doesNotMatch(a.text, /Round and round/);
});
test('Spin It: one sits out, all come back, more are added, and a wrong hearing is taken back', async () => {
  const a = open('spin-it', { says: ['Anna next Ben next Tom', 'Mia Leo', 'Rhubarb'] }); await a.start(); await a.up(); await a.tap(); await a.tap(); await a.tap(); await a.wait(0.2);
  const [name] = a.text.split('!'); await a.down(); assert.match(a.text, new RegExp(`^${name} sits this out\n2 on the wheel`)); assert.equal(a.kept.names.length, 3, 'only for now');
  await a.tap(); await a.wait(0.2); assert.notEqual(a.text.split('!')[0], name); await a.down(); assert.match(a.text, /3 on the wheel/);
  await a.down(); assert.match(a.text, /New names\?/); await a.tap(); assert.match(a.text, /I heard 2\nMia, Leo/); assert.deepEqual(a.kept.names, ['Anna', 'Ben', 'Tom'], 'nothing changes before the tap');
  await a.tap(); assert.deepEqual(a.kept.names, ['Anna', 'Ben', 'Tom', 'Mia', 'Leo']); await a.down(); assert.deepEqual(a.kept.names, ['Anna', 'Ben', 'Tom'], 'taken back');
  await a.down(); await a.tap(); await a.down(); assert.deepEqual(a.kept.names, ['Rhubarb'], 'only these'); await a.up(); assert.deepEqual(a.kept.names, ['Anna', 'Ben', 'Tom']);
  await a.down(); await a.tap(); assert.match(a.text, /I heard no name\nLike: Anna, next Ben/); assert.equal(a.kept.names.length, 3);
  const again = open('spin-it', { kept: a.kept, at: new Date(a.now + 9e8) }); await again.start(); assert.match(again.text, /^Your names\n3 on the wheel/, 'closing it loses nothing');
});
test('Spin It: a slice that comes again asks something else, also on another evening', async () => {
  const kept = {}, told = {};
  for (let i = 0; i < 40; i += 1) {
    const a = open('spin-it', { kept }); await a.start(); if (i === 0) await a.down(); await a.tap(); await a.wait(0.2);
    const slice = winner(a.screen.shapes), [top, says] = a.text.split('\n'); assert.equal(top, 'Get talking'); (told[slice] ??= []).push(says);
  }
  for (const [slice, list] of Object.entries(told)) list.forEach((s, i) => { if (i) assert.notEqual(s, list[i - 1], slice); if (i > 2) assert.equal(s, list[i - 3], slice); });
});

// ---- Friend Sky
const friend = (name, more = {}) => ({ name, circle: '', since: +new Date(2026, 10, 1), last: null, note: '', x: 100, y: 60, ...more });
test('Friend Sky understands a name, a circle, a meeting, a goodbye and something to remember (this is a Tuesday)', async () => {
  const now = new Date(2026, 11, 22, 17), a = open('friend-sky', { inside: ['understand'], kept: { people: ['Anna', 'Ben', 'Grandma', '小明', '奶奶', 'An'].map((n) => friend(n)) } }); await a.start();
  const is = (said) => { const u = a.inside.understand(said, now); return u.forget ? `forget ${u.forget}` : u.note ? `${u.who.name}: ${u.note}` : u.names ? `${inBox(u.names).join('+')}${u.circle ? ` (${u.circle})` : ''}${u.met >= 0 ? ` ${u.met}` : ''}` : ''; };
  for (const [said, want] of [
    ['Anna', 'Anna'], ['anna.', 'Anna'], ['Anna from work', 'Anna (Work)'], ['Anna and Ben from work', 'Anna+Ben (Work)'], ['Anna, Ben and Tom from school', 'Anna+Ben+Tom (School)'], ['Tom, from school', 'Tom (School)'], ['Tom, who I know from school', 'Tom (School)'], ['Anna is from work', 'Anna (Work)'], ['Tom at the gym', 'Tom (Gym)'], ['Add Maya from the climbing club', 'Maya (Climbing Club)'], ['Anna next Ben next Tom', 'Anna+Ben+Tom'],
    ['My friend Tom', 'Tom'], ['My sister Lena', 'Lena'], ['um, Tom', 'Tom'], ['Anna Smith', 'Anna Smith'], ['Will', 'Will'], ['Isla', 'Isla'], ['Theo and Dolores', 'Theo+Dolores'], ['Uma', 'Uma'], ['Addy from school', 'Addy (School)'], ['Umberto', 'Umberto'],
    ['I met Anna', 'Anna 0'], ['I met Anna today', 'Anna 0'], ['I just talked to Ben.', 'Ben 0'], ['I saw Anna and Ben', 'Anna+Ben 0'], ['Talked to Anna this morning', 'Anna 0'], ['I had lunch with Anna', 'Anna 0'], ['I was in touch with Anna', 'Anna 0'], ['I spoke to my brother Tom', 'Tom 0'],
    ['I called Grandma yesterday', 'Grandma 1'], ['Yesterday I called Grandma', 'Grandma 1'], ['I texted Anna last night', 'Anna 1'], ['I met Anna three days ago', 'Anna 3'], ['I saw Ben on Sunday', 'Ben 2'], ['I saw Ben last Tuesday', 'Ben 7'], ['I had dinner with Anna last week', 'Anna 7'],
    ['forget Anna', 'forget Anna'], ['Please forget about Anna.', 'forget Anna'], ['remove Ben', 'forget Ben'], ['Forget it', ''],
    ['ask Anna about her new job', 'Anna: her new job'], ['Ask Ben how the move went', 'Ben: how the move went'], ['Remember Anna: her exam is on Friday', 'Anna: her exam is on Friday'], ['remind me to ask Anna about the garden', 'Anna: the garden'],
    ['What a nice day', ''], ['hello', ''], ["I don't know", ''], ['never mind', ''], ['I did not meet Anna', ''], ["I haven't talked to Ben", ''], ['Did I call Anna?', ''], ['chicken 75', ''],
    ['小明', '小明'], ['同事的小明', '小明 (同事)'], ['同事小明', '小明 (同事)'], ['大学同学小丽', '小丽 (大学同学)'], ['大学的小丽和阿强', '小丽+阿强 (大学)'], ['小明是同事', '小明 (同事)'], ['我的朋友小丽', '小丽'], ['小明、小红', '小明+小红'],
    ['今天见了小明', '小明 0'], ['我见到小明了', '小明 0'], ['我和小明聊了天', '小明 0'], ['我刚跟奶奶通了电话', '奶奶 0'], ['今天联系了小明和奶奶', '小明+奶奶 0'], ['我昨天见了小明', '小明 1'], ['昨天给奶奶打了电话', '奶奶 1'], ['前天我和小明吃饭', '小明 2'], ['三天前见了小明', '小明 3'], ['我上周给奶奶打了电话', '奶奶 7'],
    ['忘掉小明', 'forget 小明'], ['请忘掉小明。', 'forget 小明'], ['删除小明', 'forget 小明'], ['问小明旅行的事', '小明: 旅行的事'], ['下次问小明新工作怎么样', '小明: 新工作怎么样'], ['我今天没见小明', ''], ['我不知道', ''],
  ]) assert.equal(is(said), want, said);
});
test('Friend Sky: a hello, a line for next time, and each step can be taken back', async () => {
  const a = open('friend-sky', { says: ['Tom from school', 'His new job.', 'forget Tom', 'forget Nobody'] }); await a.start(); assert.match(a.text, /^An example\nYour people, as stars/); assert.equal(a.kept.people, undefined, 'the example is not kept');
  await a.tap(); await a.wait(0.05); assert.match(a.text, /^Tom \(School\)\nA new star/); await a.tap(); await a.wait(0.05); assert.match(a.text, /In touch today/); assert.equal(a.kept.people[0].last > 0, true);
  await a.tap(); assert.match(a.text, /For next time: His new job/); await a.up(); assert.equal(a.kept.people[0].note, ''); assert.match(a.text, /In touch today/);
  await a.down(); assert.match(a.text, /All your stars are bright/); await a.tap(); assert.match(a.text, /Tom has left your sky/); assert.equal(a.kept.people.length, 0); await a.up(); assert.equal(a.kept.people[0].name, 'Tom', 'brought back');
  await a.tap(); assert.match(a.text, /No star called Nobody/); assert.equal(a.kept.people.length, 1);
});
test('Friend Sky: the undo of a hello gives back the day that was there', async () => {
  const last = +new Date(2026, 11, 1, 9), a = open('friend-sky', { kept: { people: [friend('Ben', { last, note: 'The boat' })] } }); await a.start(); assert.match(a.text, /^Say hello to Ben\?\nFor next time: The boat/);
  await a.down(); assert.match(a.text, /3 weeks ago/); await a.tap(); assert.notEqual(a.kept.people[0].last, last); await a.up(); assert.equal(a.kept.people[0].last, last); assert.equal(a.kept.people[0].note, 'The boat');
});
test('Friend Sky counts days by the calendar, also just after midnight', async () => {
  const a = open('friend-sky', { at: new Date(2026, 11, 22, 23, 50), kept: { people: [friend('Ben', { last: +new Date(2026, 11, 22, 23, 40) })] } }); await a.start(); await a.down(); assert.match(a.text, /In touch today/);
  await a.wait(15); assert.match(a.text, /Yesterday/, 'by itself, at midnight'); await a.wait(1440); assert.match(a.text, /2 days ago/);
  const b = open('friend-sky', { at: new Date(2026, 11, 22, 0, 10), says: ['I called Ben yesterday', 'I met Ben three days ago'] }); await b.start(); await b.tap(); assert.equal(day(b.kept.people[0].last), day(new Date(2026, 11, 21))); assert.match(b.text, /Yesterday/);
  await b.many('down', 1); await b.tap(); assert.equal(day(b.kept.people[0].last), day(new Date(2026, 11, 21)), 'an older meeting does not push the last one back');
});
test('Friend Sky: the quiet ones fade, and one of them is asked after', async () => {
  const ago = (n) => +new Date(2026, 11, 22 - n, 12), people = [friend('Anna', { last: ago(0) }), friend('Ben', { last: ago(20), x: 250 }), friend('Tom', { last: ago(400), x: 400 })], a = open('friend-sky', { kept: { people }, inside: ['lightOf'] }); await a.start();
  const g = { now: () => new Date(a.now) }, light = people.map((p) => a.inside.lightOf(g, p)); assert.ok(light[0] > light[1] && light[1] > light[2], light.join()); assert.match(a.text, /^Say hello to (Ben|Tom)\?/);
  const asked = new Set(); for (let i = 0; i < 4; i += 1) { asked.add(a.text.split('\n')[0]); await a.wait(1440); } assert.equal(asked.size, 2, 'another one each day');
  for (const p of a.kept.people) assert.ok(p.x === people.find((o) => o.name === p.name).x, 'a star keeps its place');
});
test('Friend Sky: 24 stars fit, all with a place of their own, and closing loses none', async () => {
  const names = 'Ada Bea Cal Dan Eve Fay Gus Hal Ivy Jan Kim Lea Max Ned Oda Pam Quin Ray Sue Tim Uma Vic Wes Yan'.split(' '), a = open('friend-sky', { says: [...names, 'Zed'] }); await a.start();
  for (const n of names) { await a.tap(); assert.match(a.text, new RegExp(`^${n}\n`)); await a.wait(0.05); await a.down(); while (!/add a star/.test(a.text)) await a.down(); }
  await a.tap(); assert.match(a.text, /Your sky is full/); assert.equal(a.kept.people.length, 24); assert.equal(new Set(a.kept.people.map((p) => `${p.x} ${p.y}`)).size, 24);
  const again = open('friend-sky', { kept: a.kept, at: new Date(a.now) }); await again.start(); await again.down(); assert.match(again.text, /1\/24|^\w+\n/); assert.deepEqual(again.kept.people, a.kept.people);
});

// ---- Draw This
const names = (a) => a.text.match(/^Never say: (.+)$/m)?.[1];
test('Draw This: a whole game, and the points add up', async () => {
  const a = open('draw-this'); await a.start(); assert.match(a.text, /Draw This\n[^]*60 seconds a turn/); await a.tap(); assert.match(a.text, /^Sun draws\. Round 1 of 3\nSun 0, Moon 0/);
  const score = [0, 0];
  for (let turn = 0; turn < 6; turn += 1) {
    const right = [3, 1, 0, 2, 1, 1][turn]; await a.tap(); assert.match(a.text, /60 seconds left/);
    for (let i = 0; i < right; i += 1) { await a.tap(); assert.match(a.text, /Got it!/); await a.tap(); assert.ok(names(a)); }
    await a.many('tick', 61); assert.match(a.text, new RegExp(`Time is up\\. ${['Sun', 'Moon'][turn % 2]}: ${right}\\n`)); await a.wait(0.05); await a.tap(); score[turn % 2] += right;
  }
  assert.match(a.text, new RegExp(`A tie! Sun ${score[0]}, Moon ${score[1]}`)); assert.equal(a.kept.game, null); await a.tap(); assert.match(a.text, /Round 1 of 3\nSun 0, Moon 0/);
});
test('Draw This: no picture comes twice before all have been up, also at the next party', async () => {
  const kept = {}, seen = []; let all = 0;
  for (let party = 0; party < 4; party += 1) {
    const a = open('draw-this', { kept, inside: ['PICTURES'] }); all = a.inside.PICTURES.length; await a.start(); if (!/Sun draws|Moon draws/.test(a.text)) await a.tap(); await a.tap(); seen.push(names(a));
    for (let i = 1; i < all / 4; i += 1) { await a.down(); seen.push(names(a)); }
  }
  assert.ok(all > 45); assert.equal(new Set(seen.slice(0, all)).size, Math.min(all, seen.length));
});
test('Draw This: a stray tap is taken back, before and after the bell', async () => {
  const a = open('draw-this'); await a.start(); await a.tap(); await a.tap(); const one = names(a); await a.tap(); assert.match(a.text, /Got it!/); await a.down(); assert.equal(names(a), one, 'not yet: the same picture');
  await a.many('tick', 61); assert.match(a.text, /Sun: 0/); await a.down(); assert.match(a.text, /Sun: 1\n.*\+1/); await a.up(); assert.match(a.text, /Sun: 0/); await a.down(); await a.wait(0.05); await a.tap(); assert.match(a.text, /Moon draws\. Round 1 of 3\nSun 1, Moon 0/);
});
test('Draw This: closing it loses no point, and the clock stands still while something else is on the display', async () => {
  const a = open('draw-this', { at: new Date(2026, 11, 22, 23, 58) }); await a.start(); await a.tap(); await a.tap(); await a.tap(); await a.tap();
  const b = open('draw-this', { kept: structuredClone(a.kept), at: new Date(a.now + 5 * 60000) }); await b.start(); assert.match(b.text, /Moon draws\. Round 1 of 3\nSun 1, Moon 0/, 'past midnight too');
  const left = () => Number(a.text.match(/(\d+) seconds left/)[1]), was = left(); await a.wait(10); assert.ok(was - left() <= 1);
  const c = open('draw-this', { kept: structuredClone(a.kept), at: new Date(a.now + 7 * 3600000) }); await c.start(); assert.match(c.text, /^Draw This/, 'yesterday\'s game is over');
  await b.down(); assert.match(b.text, /go on playing/); await b.down(); assert.match(b.text, /Tap: start/); assert.ok(b.kept.game, 'the old game stays until the new one starts');
});
test('Draw This: the clock that was chosen stays', async () => { const a = open('draw-this'); await a.start(); await a.down(); assert.match(a.text, /90 seconds a turn/); const b = open('draw-this', { kept: a.kept }); await b.start(); assert.match(b.text, /90 seconds/); await b.tap(); await b.tap(); assert.match(b.text, /90 seconds left/); });

// ---- Three Cards
const turnAll = async (a) => { const out = []; for (let i = 0; i < 3; i += 1) { await a.tap(); assert.match(a.text, /Turning/); await a.wait(0.05); out.push(a.text.split('\n')[0]); } return out; };
test('Three Cards: three different ones, a new face each time, and all 24 are met', async () => {
  const a = open('three-cards'), met = new Set(); await a.start(); assert.match(a.text, /^Three cards for you\n[^]*24 cards to meet/); let rounds = 0;
  while (a.kept.seen?.length !== 24) {
    const three = await turnAll(a); assert.deepEqual(three.map((t) => t.split(': ')[0]), ['Yesterday', 'Today', 'Tomorrow']); const names = three.map((t) => t.split(': ')[1]); assert.equal(new Set(names).size, 3);
    assert.ok(names.some((n) => !met.has(n)), 'a new face each time'); names.forEach((n) => met.add(n)); assert.equal(a.kept.seen.length, met.size); await a.tap(); await a.tap(); assert.ok((rounds += 1) <= 22);
  }
  assert.match(a.text, /All 24 cards met/);
});
test('Three Cards: the model may be slow, silent or gloomy, and there is always a reading', async () => {
  for (const [answer, want] of [['A cat found a key, and off you go to a sunny hill.', /A cat found a key/], ['**"A kite, a cup and a cat walk into your week."**', /(?<!["*])A kite, a cup and a cat walk into your week\.(?!["*])/], ['You will be very ill and lose your money soon.', null], ['OK', null], [null, null], ['Tomorrow you will win the lottery, so go and buy a boat.', null]]) {
    const a = open('three-cards', { ask: async () => { if (!answer) throw new Error('No answer.'); return answer; } }); await a.start(); await turnAll(a); await a.tap();
    assert.match(a.text.replace(/\s+/g, ' '), want ?? /yesterday|good little story/i, String(answer)); assert.doesNotMatch(a.text, /lottery|money|\*/); assert.doesNotMatch(JSON.stringify(a.kept), /cat/i, 'what the model wrote is not kept');
  }
  let late; const slow = open('three-cards', { ask: () => new Promise((r) => { late = r; }) }); await slow.start(); await turnAll(slow); const asked = slow.tap(); await new Promise(setImmediate); assert.match(slow.text, /putting their heads together/); await slow.wait(0.5); assert.match(slow.text.replace(/\s+/g, ' '), /yesterday|good little story/i);
  late('A cat found a key, and off you go to a sunny hill.'); await asked; assert.doesNotMatch(slow.text, /cat found/, 'an answer that comes too late changes nothing');
});
test('Three Cards: today\'s cards can be looked at again, tomorrow they are gone, the met ones are not', async () => {
  const a = open('three-cards', { at: new Date(2026, 11, 22, 23, 30) }); await a.start(); await a.down(); assert.match(a.text, /Read for a friend/); const three = await turnAll(a); assert.match(a.text, /Ask: /); await a.tap(); await a.tap();
  assert.match(a.text, /Up: last cards/); await a.up(); assert.match(a.text, /^Read this out/); await a.down(); assert.ok(a.text.startsWith(three[0]));
  const same = open('three-cards', { kept: structuredClone(a.kept), at: new Date(a.now) }); await same.start(); await same.up(); await same.down(); assert.ok(same.text.startsWith(three[0]), 'closing it loses nothing');
  const later = open('three-cards', { kept: structuredClone(a.kept), at: new Date(2026, 11, 23, 0, 5) }); await later.start(); assert.doesNotMatch(later.text, /last cards/); assert.match(later.text, /3 of 24 met/); assert.match(later.text, /Read for a friend/);
});
test('Three Cards says what is only fun, and foretells nothing', () => {
  const { CARDS } = open('three-cards', { inside: ['CARDS'] }).inside; assert.equal(CARDS.length, 24);
  for (const c of CARDS) { assert.equal(c.length, 9); assert.doesNotMatch([c[2], c[3], c[4]].join(' '), /\bwill (?:be|get|have|find|win|meet|lose)\b|luck|fate|money|\bill\b/i); }
});
