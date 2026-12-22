// Speaking Time: who has talked how long in a meeting, beside a fair share. It cannot tell voices apart: the wearer swipes to
// whoever speaks. The speaker moves to the top of the list, like the newest chat on a phone. So the one who spoke before is
// always one swipe down, also with eight people, and whoever was quiet longest is one swipe up.
const EN = {
  who: 'Who is in\nthe meeting?', say: 'Tap and say the first names.', sayMore: 'Say all the names, or "and Dora" for one more.', voices: 'Swipe to whoever speaks. It knows no voices.', hint: 'First names, like: Anna, Ben and Carla',
  keysWho: 'Tap: say the names   Swipe: only a number', keysOther: 'Tap: talk   Up: back   Down: a number', keysKeep: 'Tap: talk   Swipe: keep these names',
  again: 'The same\npeople?', keysAgain: 'Tap: yes   Swipe: other people', people: 'people', person: 'Person {n}', keysCount: 'Tap: go on   Up: more   Down: fewer',
  nothing: 'I heard nothing. Tap to try again.', failed: 'That did not work. Tap to try again.', one: 'I only heard {n}. Say at least two names.', full: 'Only the first 8 fit.', most: 'Eight people are the most. To change the list, say all the names.', range: 'It works for 2 to 8 people.', gone: 'The names are deleted.',
  first: 'Who speaks\nfirst?', keysFirst: 'Tap: this one   Up: change   Down: next', now: 'speaks now', stay: 'stay here to count', fair: 'fair share {t}', later: ', came later: {t}', less: 'less', keysRun: 'Tap: pause   Swipe: who speaks now',
  paused: 'Paused', nobody: 'Nobody is counted.', closed: 'Not counted while it was closed.', away: 'Not counted while you were away.', until: 'How long did\n{n}\ngo on?', untilYou: 'How long did\nyou go on?', hour: 'An hour went by without a touch.', ends: 'until {t}', keysUntil: 'Tap: yes   Up: longer   Down: shorter', keysPause: 'Tap: go on   Up: more   Down: other name',
  little: 'little so far', littleSay: '{n}: little so far', gap: ' ', minutes: '{n} min', and: ' and ', others: '{n} and {o} others', comma: ', ', you: 'You', most_: '{n} talked the most: {t}', least_: '{n} talked the least: {t}', long_: '{n}: {t}', none_: 'Nobody has been counted yet',
  joins: 'Someone joins', finish: 'Finish the meeting', takeOut: 'Take someone out', back: 'Back', keysMore: 'Tap: choose   Swipe: move',
  right: 'Is this right?', keysSure: 'Tap: yes   Swipe: say it again', keysSplit: 'Tap: yes   Up: say it again   Down: separate', keysTogether: 'Tap: yes   Up: say it again   Down: together', there: '{n} is already here. For a second one say "another {n}".', whom: 'Take out\nwhom?', keysOut: 'Tap: take out   Swipe: move', keysBack: 'Tap: back   Swipe: move', out: '{n} is taken out.',
  came: 'Who has\njoined?', sayOne: 'Tap and say the first name.', fromNow: 'Their share counts from now on.', keysJoin: 'Tap: talk   Up: back   Down: no name', hintJoin: 'The first name, like: Dora', here: '{n} joined. Counted from now.', noName: 'I heard no name. Tap to try again.',
  sum: 'talked in all', sumLittle: '{n} had little time today. Maybe first next time?', sumMost: '{n} talked most, and nobody had very little time.', sumEven: 'Everybody was near the fair share.', sumEarly: 'Too short to compare.', keysSum: 'Tap: new meeting   Swipe: go on',
};
const ZH = {
  who: '会上有谁？', say: '轻点，然后说出名字。', sayMore: '重新说所有名字，或者说“还有小周”，在上次的人里加一位。', voices: '谁说话就滑到谁。它听不出是谁。', hint: '说名字，比如：小李、小王和老张',
  keysWho: '轻点：说名字   滑动：只选人数', keysOther: '轻点：说话   上滑：返回   下滑：选人数', keysKeep: '轻点：说话   滑动：保留这些名字',
  again: '还是这些人？', keysAgain: '轻点：是   滑动：换人', people: '人', person: '{n}号', keysCount: '轻点：继续   上滑：多一人   下滑：少一人',
  nothing: '没有听到。轻点再试。', failed: '没有成功。轻点再试。', one: '只听到{n}。请至少说两个名字。', full: '只能放下前8位。', most: '最多8个人。要换人，请重新说所有名字。', range: '适合2到8个人。', gone: '名字已经删掉。',
  first: '谁先说？', keysFirst: '轻点：就是这位   上滑：改名单   下滑：下一位', now: '正在说', stay: '停在这里就开始计时', fair: '人均 {t}', later: '，晚到的{t}', less: '更少', keysRun: '轻点：暂停   滑动：换到正在说的人',
  paused: '暂停中', nobody: '现在不计时。', closed: '关着的时候没有计时。', away: '你离开的时候没有计时。', until: '{n}后来\n又说了多久？', untilYou: '你自己后来\n又说了多久？', hour: '有一个小时没有操作。', ends: '到{t}', keysUntil: '轻点：对   上滑：加长   下滑：缩短', keysPause: '轻点：继续   上滑：更多   下滑：换人',
  little: '还很少', littleSay: '{n}：还很少', gap: '', minutes: '{n}分钟', and: '和', others: '{n}等{c}人', comma: '、', you: '你', most_: '{n}说得最多：{t}', least_: '{n}说得最少：{t}', long_: '{n}：{t}', none_: '还没有人开始计时',
  joins: '有人加入', finish: '结束会议', takeOut: '移除一位', back: '返回', keysMore: '轻点：选择   滑动：移动',
  right: '听对了吗？', keysSure: '轻点：对   滑动：重新说', keysSplit: '轻点：对   上滑：重新说   下滑：分开', keysTogether: '轻点：对   上滑：重新说   下滑：合起来', there: '{n}已经在了。要是另一位，请说“另一个{n}”。', whom: '移除谁？', keysOut: '轻点：移除   滑动：移动', keysBack: '轻点：返回   滑动：移动', out: '{n}已移除。',
  came: '谁来了？', sayOne: '轻点，然后说出名字。', fromNow: '人均时间从现在开始算。', keysJoin: '轻点：说话   上滑：返回   下滑：不用名字', hintJoin: '说名字，比如：小周', here: '{n}加入了，从现在算起。', noName: '没有听到名字。轻点再试。',
  sum: '一共说了', sumLittle: '{n}这次说得不多。下次可以早点留出时间。', sumMost: '{n}说得最多，其他人也都说到了。', sumEven: '大家说的时间差不多。', sumEarly: '时间太短，看不出来。', keysSum: '轻点：新的会议   滑动：继续这次',
};
// The traditional characters of the same words, sign by sign: every sign here has only one in these texts. Look here when a text changes.
const SIGNS = '会會谁誰轻輕点點后後说說“「还還”」里裡声聲张張动動选選数數话話这這换換号號继繼续續没沒听聽试試请請两兩个個适適经經删刪单單开開计計时時暂暫现現关關着著离離来來对對长長缩縮较較刚剛钟鐘结結议議择擇吗嗎间間从從', HANT = Object.fromEntries(Object.entries(ZH).map(([k, t]) => [k, [...t].map((c) => { const i = SIGNS.indexOf(c); return i < 0 || i % 2 ? c : SIGNS[i + 1]; }).join('')]));
const SEC = 1000, MIN = 60 * SEC, MOST = 8;
const HOLD = 2 * SEC;               // a name counts once the swipes have rested on it for so long
const AWAY = 2 * MIN;               // no tick for longer than this: the glasses were off or the computer slept
const SAME = 120 * MIN;             // opened again within this time it is still the same meeting
const LENGTHS = [0, 1, 2, 3, 5, 10, 15, 20, 30, 45, 60, 75, 90, 105, 120, 150, 180, 210, 240];     // how long the last one went on, in minutes; the longest offered is until now
const KEEP = 15 * 24 * 60 * MIN;    // names are offered again for two weeks, then deleted when this app is opened

let w, screen, note, busy, last, touched, number, row;
let coming;     // who was just understood: { names, there: who is there already, said, split: read the other way, yes: what then, back: the screen to say it again }
let people;     // who was there last time: { names: [text, or null for "Person 1"], at }
let m;          // the meeting: { people: [{ name, no, ms, then: the times of the others when this one came late }], order: [the speaker, who spoke before, ...],
                // who (-1: nobody yet), on, since, seen, sure: everybody's time at the last touch,
                // asks: that moment, when nobody touched for an hour and it has to ask how long the last one went on }
let walk;       // while the wearer swipes to a name: { at: place in the order, moved }

const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const ms = (g) => g.now().getTime();
const wide = (s) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0);
const cut = (s, room) => { if (wide(s) <= room) return s; let out = ''; for (const c of s) { if (wide(out + c) > room - 1) break; out += c; } return `${out.trim()}.`; };
/** A name in so much room. The number of a second Ben stays. */
const short = (s, room) => { const [, name, no] = s.match(/^(.*?)( \d)?$/); return cut(name, room - (no ? 2 : 0)) + (no ?? ''); };
const nameOf = (i) => m.people[i].name ?? say(w.person, { n: m.people[i].no });
/** Steps of 5 seconds, later of 10: a picture each second would be restless. */
const steps = (t) => { const s = Math.floor(Math.max(0, t) / SEC); return (s < 60 ? s - s % 5 : s - s % 10) * SEC; };
const clock = (t) => { const s = Math.floor(t / SEC); return s < 3600 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : say(w.minutes, { n: Math.floor(s / 60) }); };

// ---- what was said
const NUMBERS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
const ALIKE = { for: 4, to: 2, too: 2, ate: 8 }, HAN = { 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
/** "four", "there are 4 of us", "for people", "我们四个人": the number. Anything else: null. Of "six or seven" the last one. */
function readNumber(said) {
  const han = said.replace(/[\s，。、！,.!]/g, '').match(/^(?:我们|我們|一共|总共|總共|大概|今天|有|是)*(\d+|[一二两兩三四五六七八九十]{1,3})(?:个人|個人|个|個|位|人|名)?$/);
  if (han) return /^\d/.test(han[1]) ? Number(han[1]) : han[1].length > 1 ? 10 : HAN[han[1]];        // more than ten is too many in any case
  const words = said.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((x) => x && !/^(people|persons?|of|us|we|are|there|about|just|only|or|maybe|be|will|in|all|it|is|the|a|group|total)$/.test(x));
  const read = words.map((x) => (/^\d+$/.test(x) ? Number(x) : NUMBERS.includes(x) ? NUMBERS.indexOf(x) : ALIKE[x] ?? null));
  return read.length && !read.includes(null) ? read.at(-1) : null;
}
// What people say around names. PRE goes only at the start of the whole sentence: a word that can be a name too ("So Young", "和平")
// goes only before a comma or another such phrase, and never so much that one character is left. AFTER ends a name.
const OPEN = "ok(?:ay)?|oh|here(?: is| are| comes|['’]s)|i(?: a|['’])m(?: here)?|with (?:me|us)(?: today)? (?:is|are|was|were)|(?:we|there|they|these)(?: a|['’]| we)re|we(?: now)? have(?: got)?|we['’]ve got|(?:there|it|this|that|who|she|he)(?: i|['’]| wa)s|(?:the|their|our|his|her)(?: first)? names?(?: a| i|['’])(?:re|s)|please|welcome|hello|with|and|plus|add|also|another|a second";
const HAN_OPEN = '(?:(?:今天|会上|會上|我们|我們|这次|這次|参加的|參加的|在场的|在場的|一共|现在|現在)(?:有|是)?|名字[是叫]|欢迎|歡迎|新来的|新來的|(?:这|這)(?:位)?是|[他她]是|另外?一[个個位]|第二[个個位]|还有|還有|再加|加上|[和有加](?=[小老阿]|\\s*\\p{Script=Latin}))[\\s,]*';
const PRE = new RegExp(`^(?:(?:${OPEN})(?=[\\s,])[\\s,]*|(?:so|well|no|yes|now|today|here|hi)(?=\\s*,|\\s+(?:${OPEN})\\s)[\\s,]*|${HAN_OPEN})+(?=.{2}|[i我]$)`, 'iu');
const AFTER = /(?:['’]s|\s+(?:is|are|was|has|have|just|came|comes|coming|joined|joins?|joining|arrived|arrives|will (?:be|join)|finally|from|now|here|late|too|as well|who|that['’]s))(?:\s.*)?$|(?<=[\u4e00-\u9fff]{2}|\p{Script=Latin}\s?)(?:(?:也|刚刚|剛剛|刚|剛|才|已经|已經|又)(?:来|來|到|在)了?|(?:也|刚刚|剛剛|刚|剛|才|已经|已經|又)*(?:加入|进来|進來|迟到|遲到|到场|到場)了?|[来來到]?[了啦]|(?:来自|來自|是).*)$/iu;
const NOBODY = /^(?:um+|uh+|er+|hm+|the|a|yes|yeah|no|nope|not(?:\s.*)?|(?:except|without)\s.*|none|nothing|okay|ok|welcome|that['’]s.*|(?:nobody|no one|every(?:body|one)|some(?:body|one)|all|all of us)(?: else)?|us|people|guys|the team|嗯|呃|啊|对|對|不|不是.*|没有?|沒有?|(?:没有?|沒有?)(?:人|别人|別人)|没谁|沒誰|大家|所有人|欢迎|歡迎)$/iu;
// 和 is "and" beside a Latin name, between spaces, and between names of two characters. Beside a single one ("安娜和本", "本和安娜")
// only where no name like 王和平 or 欧阳和平 is cut.
const HAN_AND = new RegExp('还有|還有|以及|(?<=~)\\s*&\\s*|\\s*&\\s*(?=~)|\\s&\\s|(?<=#{2}|我)&(?=#{2}|我)|(?<=(?:(?!&|的)#){2}|我)(?<!欧阳|歐陽)&(?=#(?:,|$))|(?<=(?:^|,)#)&(?=我|[小老阿]#|#{2}(?:,|&|$))(?!#[和跟与與来來到了是])'.replaceAll('~', '\\p{Script=Latin}').replaceAll('&', '[和跟与與]').replaceAll('#', '[\u4e00-\u9fff]'), 'giu');
/** "Anna, Ben and Carla", "Anna Ben Carla", "this is Dora from sales", "小李小王和老张": the names. Without "and" or commas each word is a
 *  name, else the words between them belong together. one: a single person is likely, so "Mary Ann" is not two. The wearer sees it
 *  and can have it the other way. */
function readNames(said, one = false) {
  const names = said.trim().replace(/\s+(?:but )?not\s+(?=\S)/gi, ', not ').replace(/[，。；：！？、]+|[.!?;:]+(?=\s|$|[\u4e00-\u9fff])/g, ',').replace(/^[^\p{L}\d]+/u, '').replace(PRE, '')
    .replace(/\s*(?:&|(?<!\p{L})(?:and|then|next|plus|also|as well as)(?!\p{L}))\s*/giu, ',').replace(HAN_AND, ',').replace(/(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g, ',')
    .split(',').map((p) => p.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '')).filter((p) => p && !NOBODY.test(p))
    .map((p) => p.replace(AFTER, '').replace(/^.+的(?=[\u4e00-\u9fff]{2})/, '').replace(/(?<=..)(?:一共|总共|總共|这|這)?[二两兩三四五六七八\d]\s*(?:个人|個人|个|個|位)$/, '').trim());
  return tidy(names.length < 2 && !one ? apiece(names) : names);
}
const apiece = (names) => names.flatMap((p) => (/^(?:[小老阿][\u4e00-\u9fff]){2,}$/.test(p) ? p.match(/../gu) : p.split(/\s+/)));
const tidy = (names) => names.flatMap((p) => (/^(?:[小老阿][\u4e00-\u9fff]){2,}$/.test(p) ? p.match(/../gu) : [p.replace(/\s+/g, ' ')])).filter((p) => p && !NOBODY.test(p) && readNumber(p) === null)
  .map((p) => (/^(?:me|myself|i|我|我自己)$/i.test(p) ? w.you : cut(p[0].toUpperCase() + p.slice(1), 40)));
/** Those of the understood who are new: a name said again is the same person, unless it was "another Ben". */
function newOnes({ names, there, said }, split = coming.split, room = MOST - there.length) {
  const all = split ? tidy(apiece(names)) : names;
  return (/\b(?:another|a second)\b|另外?一|第二/i.test(said) ? all : all.filter((n) => !there.some((x) => x.toLowerCase() === n.toLowerCase()))).slice(0, room);
}
const tooMany = () => coming.there.length + newOnes(coming, coming.split, Infinity).length > MOST;
/** Can the words be read as more names? */
const twoWays = () => coming.names.some((n) => /\s/.test(n)) && newOnes(coming, true).length > 0;
/** "Maria Tom and Priya": the speech model leaves commas out, so three people are likelier than two. Not where it wrote one, nor for "Maria Lopez and Tom Baker". */
const unheard = ({ names, said }) => names.length > 1 && !/[,，、;]/.test(said) && !/\s/.test(names.at(-1)) && names.some((n) => /^\p{Script=Latin}\S*\s/u.test(n)) && apiece(names).length <= MOST;
/** Shows who was understood, before anybody is written down. False when all of them are there already. */
function check(next) {
  coming = { split: unheard(next), ...next };
  if (!newOnes(coming).length) { note = tooMany() ? w.most : say(w.there, { n: short(coming.names[0], 12) }); return; }
  if (tooMany()) note = w.full;
  screen = 'sure';
}
/** Two people called Ben are Ben and Ben 2. */
function apart(names) {
  const out = [];
  for (const name of names) { const base = name.replace(/ \d$/, ''); let n = 2, own = name; while (out.some((x) => x.toLowerCase() === own.toLowerCase())) own = `${base} ${n++}`; out.push(own); }
  return out;
}
/** What was said, or '' with a note that says what to do. */
async function listen(g, hint) {
  let said = '';
  busy = true; note = '';
  try { said = String(await g.listen(hint) ?? '').trim(); if (!said) note = w.nothing; } catch { note = w.failed; }
  busy = false; touched = ms(g);
  return said;
}
async function hear(g) {
  const said = await listen(g, w.hint);
  if (!said) return;
  if (/^\W*(?:please )?(?:forget|delete|clear)\b|忘掉|忘了|删掉|刪掉|删除|刪除/i.test(said)) { people = m = null; g.save('people', null); g.save('meeting', null); note = w.gone; return; }
  const n = readNumber(said);
  if (n !== null) { if (n < 2 || n > MOST) note = w.range; else { m = null; number = n; screen = 'count'; } return; }
  const before = people?.names[0] ? people.names : [], plus = /^\W*(?:and|plus|add|also|another)\b|^(?:还有|還有|再加|加上|另|[加和](?=[小老阿]|\s*\p{Script=Latin}))/iu.test(said), names = readNames(said, before.length > 0 && plus);
  const there = names.length === 1 || plus ? before : [];
  if (there.length + names.length < 2) { note = names.length ? say(w.one, { n: cut(names[0], 20) }) : w.nothing; return; }
  if (!names.length) { note = w.noName; return; }
  check({ names, there, said, back: 'who', yes: (g, fresh) => begin(g, apart([...there, ...fresh])) });
}

/** Somebody came late. Who was understood is shown before they join. */
async function hearJoin(g) {
  const said = await listen(g, w.hintJoin);
  if (!said) return;
  const names = readNumber(said) === null ? readNames(said, true) : [];
  if (names.length) check({ names, there: m.people.map((_, i) => nameOf(i)), said, back: 'join', yes: join }); else note = w.noName;
}

// ---- the meeting
/** They stand at the end of the list, one swipe up, and nobody's time changes. */
function join(g, names) {
  const first = m.people.length, no = Math.max(...m.people.map((p) => p.no)) + 1, all = apart([...m.people.map((_, i) => nameOf(i)), ...names.map((n) => n ?? say(w.person, { n: no }))]), then = m.people.map((p) => p.ms);
  const unnamed = m.people[0].name === null;
  all.slice(first).forEach((name, i) => { m.order.push(m.people.length); m.people.push({ name: unnamed ? null : name, no: no + i, ms: 0, then }); });
  changed(g, say(w.here, { n: short(all[first], 11) + (names.length > 1 ? ` +${names.length - 1}` : '') }));
}
/** Somebody who was never there: their time goes too, and the shares of the others are as if they had not been. */
function takeOut(g, i) {
  const name = short(nameOf(i), 14);
  m.people.splice(i, 1); for (const p of m.people) if (p.then.length > i) p.then = p.then.filter((_, k) => k !== i);
  m.order = m.order.filter((x) => x !== i).map((x) => x - (x > i)); m.who = m.order[0];
  changed(g, say(w.out, { n: name }));
}
function changed(g, text) {
  people = { names: m.people.map((p) => p.name), at: ms(g) }; g.save('people', people);
  note = text; screen = 'board'; m.seen = ms(g); mark(); keep(g);
}
function begin(g, names) {
  people = { names, at: ms(g) }; g.save('people', people);
  m = { people: names.map((name, i) => ({ name, no: i + 1, ms: 0, then: [] })), order: names.map((_, i) => i), who: -1, on: false, since: 0, seen: ms(g), sure: names.map(() => 0) };
  walk = null; note = ''; screen = 'board'; keep(g);
}
/** Gives the time since the last look to the one who speaks. While the wearer swipes it waits for the name that is kept. */
function count(now) { if (m.on && !walk) { m.people[m.who].ms += Math.max(0, now - m.since); m.since = now; } }
/** Once a second while it counts, with the name under the frame, so that closing the app costs nobody more than a second. */
function keep(g) { count(ms(g)); g.save('meeting', { ...m, walk }); }
const mark = () => { m.sure = m.people.map((p) => p.ms); };
/** The name under the frame is the one: the time since the first swipe is theirs, and nobody passed on the way gets any. */
function choose() { m.who = m.order[walk.at]; m.order.splice(walk.at, 1); m.order.unshift(m.who); walk = null; }
function pause(now) { if (walk) choose(); count(now); m.on = false; }
/** The clock was put back: the moments that were noted move with it. */
function back(by) { touched += by; if (m.asks) m.asks += by; }
/** Before every touch and tick: what the time that went by means. */
function catchUp(g) {
  const now = ms(g);
  if (!m || screen === 'sum') return;
  const gap = now - m.seen, minute = Math.floor(now / MIN) !== Math.floor(m.seen / MIN);
  if (gap < 0) back(gap);
  if (screen !== 'board') { m.seen = now; if (minute) keep(g); return; }          // also while a question stands the meeting is not over
  if (m.on && (gap > AWAY || gap < 0)) { pause(m.seen); if (gap < 0) { m.on = true; m.since = now; } else note = w.away; keep(g); }     // gap < 0: the clock was put back
  if (walk && now - walk.moved >= HOLD) { choose(); keep(g); }
  // An hour without a touch is mostly a meeting that was forgotten. How long the last one still spoke only the wearer knows.
  if (m.on && now - touched > 60 * MIN) { pause(now); m.people.forEach((p, i) => { p.ms = m.sure[i]; }); m.asks = touched; ask(); keep(g); }
  m.seen = now;
  if (m.on || minute) keep(g);
}
function ask() { screen = 'until'; row = LENGTHS.indexOf(5); }
/** The answers, up to this minute. The last one is row -1: it stays "until now" while time goes by. */
const lengths = (now) => { const most = Math.max(0, Math.floor((now - m.asks) / MIN)); return [...LENGTHS.filter((n) => n < most), most]; };
function swipe(g, by) {
  const now = ms(g);
  if (!walk) { count(now); walk = { at: 0, moved: now }; m.on = true; m.since = now; note = ''; keep(g); }
  walk.at = (walk.at + by + m.order.length) % m.order.length; walk.moved = now;
}
/** Everybody's fair share of so much talk. What is said is shared out among those who were there: somebody who came late could
 *  not talk before, so their share begins when they come. Measured against the whole meeting they would always seem to have had
 *  too little, and the others too much. */
function fairOf(all) {
  const from = m.people.map((p) => p.then.reduce((sum, t) => sum + t, 0)), marks = [...new Set(from)].sort((a, b) => a - b);
  return from.map((mine) => marks.reduce((sum, start, k) => (start < mine ? sum : sum + Math.max(0, Math.min(all, marks[k + 1] ?? Infinity) - start) / from.filter((x) => x <= start).length), 0));
}
/** Times, the fair shares, and who has had little or a lot. Early on that says nothing yet, nor about somebody who has just come. */
function shares(now) {
  const times = m.people.map((p, i) => p.ms + (m.on && !walk && i === m.who ? Math.max(0, now - m.since) : 0)), all = times.reduce((a, b) => a + b, 0), fair = fairOf(all);
  const known = fair.map((f, i) => all - m.people[i].then.reduce((sum, t) => sum + t, 0) >= 2 * MIN && f >= 30 * SEC), part = (i) => times[i] / fair[i], those = (test) => times.map((_, i) => i).filter((i) => known[i] && test(part(i)));
  return { times, all, early: !known.includes(true), little: those((x) => x < 0.6).sort((a, b) => part(a) - part(b)), much: those((x) => x > 1.4).sort((a, b) => part(b) - part(a)) };
}

// ---- pictures
const T = (text, x, y, size, more = {}) => ({ text, at: [x, y], size, ...more });
const title = (t, x, y, room, size = 34) => t.split('\n').map((l, i, all) => T(l, x, y + (i - (all.length - 1) / 2) * size * 1.2, size, { bold: true, room }));
/** "Ben and Dora", or "Carla and 2 others". */
const listed = (who) => (who.length > 2 ? say(w.others, { n: short(nameOf(who[0]), 20), o: who.length - 1, c: who.length }) : who.map((i) => short(nameOf(i), 20)).join(w.and));

/** Everybody as a bar beside the dashed line of the fair share, which is further left for somebody who came late. A dashed bar is time somebody could still have. */
function bars(s, order, chosen, bright) {
  const X = 344, W = 152, high = Math.min(44, 220 / order.length), top = 32 + (220 - high * order.length) / 2;
  const shown = s.times.map(steps), most = Math.max(...shown), fairs = fairOf(shown.reduce((a, b) => a + b, 0)), fair = Math.max(...fairs), scale = W / Math.max(fair * 2, most, 1), same = fairs.every((f) => f === fair), told = fair && !s.early, out = [];      // told: there is something to compare
  order.forEach((i, row) => {
    const y = top + high * (row + 0.5), on = row === chosen, long = shown[i] * scale, line = X + fairs[i] * scale;
    if (on) out.push({ box: [222, y - high / 2 + 1, 350, high - 2], round: 8, line: bright ? 14 : 6, width: 2 });
    out.push(T(short(nameOf(i), on ? 10 : 11), 232, y + 1, 20, { bold: on, light: on || s.little.includes(i) ? 15 : 9, room: 106 }), { path: [X, y, X + W, y], line: 2, width: 2 });
    if (long >= 1) out.push({ box: [X, y - 6, Math.max(3, long), 12], round: 3, fill: on && bright ? 14 : 6 });
    if (s.little.includes(i) && line - X - long > 6) out.push({ box: [X + long + 2, y - 6, line - X - long - 4, 12], round: 3, line: 10, width: 1 });
    if (told && !same) out.push({ path: [line, y - high / 2 + 2, line, y + high / 2 - 2], line: 11, width: 2, dash: [4, 5] });
    out.push(T(clock(shown[i]), 564, y + 1, 20, { align: 'right', light: on ? 15 : 9 }));
  });
  const line = X + fair * scale;
  if (told && same) out.push({ path: [line, top, line, top + high * order.length], line: 11, width: 2, dash: [4, 5] });
  const lates = [...new Set(fairs.filter((f) => f < fair).map((f) => clock(steps(f))))], label = say(w.fair, { t: clock(steps(fair)) }) + (same ? '' : say(w.later, { t: lates.length > 1 ? w.less : lates[0] }));
  if (told) out.push(T(label, same ? Math.max(X + 40, Math.min(X + W - 10, line)) : 564, top - 13, 18, { align: same ? 'center' : 'right', light: 10 }));
  return out;
}
function board(g) {
  const s = shares(ms(g)), ready = m.who < 0 && !walk, i = m.order[walk ? walk.at : 0], shapes = bars(s, m.order, walk ? walk.at : 0, m.on || ready);
  if (ready) return { shapes: [...shapes, ...title(w.first, 16, 62, 200, 32), T(note || w.voices, 16, 170, 20, { light: 11, room: 190, lines: 5 })], bottom: w.keysFirst, words: `${w.first.replace('\n', ' ')} ${short(nameOf(i), 14)}?\n${note || w.voices}` };
  const name = nameOf(i), state = walk ? w.stay : w.now;
  if (m.on) shapes.push(T(name, 16, 34, wide(name) > 10 ? 26 : 36, { bold: true, room: 196, lines: wide(name) > 13 ? 2 : 1 }), ...(walk ? [] : [{ icon: 'speech', at: [27, 80], size: 24 }]), T(state, walk ? 16 : 46, 80, 20, { light: 11, room: walk ? 196 : 164 }));
  else shapes.push({ icon: 'pause', at: [32, 34], size: 32, width: 5 }, T(w.paused, 58, 35, 34, { bold: true, room: 156 }), T(note || w.nobody, 16, 84, 20, { light: 11, room: 196, lines: 2 }));
  shapes.push({ path: [16, 114, 200, 114], line: 3, width: 2 });
  // one line at most: who had the least so far, unless that is the one who speaks now
  const least = s.little.find((x) => walk || !m.on || x !== i);
  if (least >= 0) shapes.push(T(nameOf(least), 16, 158, 26, { bold: true, room: 196 }), T(w.little, 16, 188, 22, { light: 12, room: 196 }));
  const words = [m.on ? `${short(name, 20)}: ${state}` : `${w.paused}\n${note || w.nobody}`];
  if (least >= 0) words.push(say(w.littleSay, { n: short(nameOf(least), 20) }));
  return { shapes, bottom: m.on ? w.keysRun : w.keysPause, words: words.join('\n') };
}
/** The end: in the order the names were said, not from most to least. */
function sum(g) {
  const s = shares(ms(g)), all = m.people.map((_, i) => i), total = s.all < 10 * MIN ? clock(steps(s.all)) : say(w.minutes, { n: Math.round(s.all / MIN) });
  const text = s.early ? w.sumEarly : s.little.length ? say(w.sumLittle, { n: listed(s.little) }) : s.much.length ? say(w.sumMost, { n: listed(s.much) }) : w.sumEven;
  return { shapes: [...bars(s, all, -1, false), T(total, 16, 50, 44, { bold: true, room: 196 }), T(w.sum, 16, 90, 20, { light: 10, room: 196 }), { path: [16, 114, 200, 114], line: 3, width: 2 }, T(text, 16, 186, 20, { light: 14, room: 196, lines: 5 })], bottom: w.keysSum, words: `${w.sum} ${total}\n${text}` };
}
/** Rows with a frame that the swipes move. */
const framed = (rows, x, width, size, times = []) => { const high = Math.min(52, 228 / rows.length), top = 128 - (high * rows.length) / 2; return rows.flatMap((t, i) => [i === row && { box: [x, top + high * i + 1, width, high - 2], round: 8, line: 14, width: 2 }, T(t, x + 16, top + high * (i + 0.5) + 1, size, { bold: i === row, light: i === row ? 15 : 9, room: width - 32 }), times[i] && T(times[i], x + width - 16, top + high * (i + 0.5) + 1, size, { align: 'right', light: i === row ? 15 : 9 })].filter(Boolean)); };
/** From the pause: what else there is to do. */
const choices = () => ['finish', ...(m.people.length < MOST ? ['joins'] : []), ...(m.people.length > 2 ? ['takeOut'] : []), 'back'];
function until(g) {
  const now = ms(g), you = nameOf(m.who) === w.you;
  const long = lengths(now).at(row), end = new Date(m.asks + long * MIN), time = say(w.ends, { t: g.time(end) }), q = say(you ? w.untilYou : w.until, { n: short(nameOf(m.who), 12) }), n = say(w.minutes, { n: long });
  return { shapes: [T(n, 20, 100, long < 100 ? 64 : 48, { bold: true, room: 230 }), T(time, 20, 160, 26, { light: 11, room: 230 }), ...title(q, 270, 90, 296, 32), T(w.hour, 270, 186, 20, { light: 10, room: 290, lines: 2 })], bottom: w.keysUntil, words: `${q.replaceAll('\n', w.gap)}\n${n}, ${time}\n${w.hour}` };
}
const more = () => ({ shapes: [{ icon: 'pause', at: [80, 126], size: 72, width: 8, light: 9 }, ...framed(choices().map((c) => w[c]), 160, 390, 28)], bottom: w.keysMore, words: choices().map((c, i) => (i === row ? '> ' : '') + w[c]).join('\n') });
/** Whom to take out: the newest first, because that is the one just heard wrongly. */
const newest = () => [...m.people.keys()].reverse();
function out() {
  const s = shares(0), all = newest(), rows = [...all.map((i) => short(nameOf(i), 16)), w.back], last = row === all.length, time = (i) => clock(steps(s.times[i]));
  return { shapes: [...title(w.whom, 20, 128, 210, 34), ...framed(rows, 250, 314, 22, all.map(time))], bottom: last ? w.keysBack : w.keysOut, words: `${w.whom.replace('\n', ' ')}\n${rows[row]}${last ? '' : `, ${time(all[row])}`}` };
}
/** Everybody who was understood, before they join. */
function sure() {
  const names = newOnes(coming), late = coming.back === 'join', high = Math.min(46, (late ? 156 : 200) / names.length), text = note || w.right;
  return { shapes: [{ icon: 'person', at: [104, 118], size: 120, width: 4 }, { icon: 'check', at: [176, 74], size: 40 }, T(text, 224, 28, 22, { light: 10, room: 338 }), ...names.map((n, i) => T(n, 224, (late ? 126 : 148) + (i - (names.length - 1) / 2) * high, Math.round(high * 0.8), { bold: true, room: 338 })), late && T(w.fromNow, 224, 228, 20, { light: 9, room: 338 })].filter(Boolean), bottom: !twoWays() ? w.keysSure : coming.split ? w.keysTogether : w.keysSplit, words: `${text}\n${names.map((n) => short(n, 14)).join(w.comma)}` };
}
const joining = () => ({ shapes: [{ icon: 'person', at: [104, 118], size: 120, width: 4 }, { icon: 'plus', at: [176, 74], size: 40 }, ...title(w.came, 224, 62, 340, 36), T(note || w.sayOne, 224, 142, 22, { light: 13, room: 338, lines: 3 }), T(w.fromNow, 224, 216, 20, { light: 9, room: 338, lines: 2 })], bottom: w.keysJoin, words: `${w.came.replace('\n', ' ')}\n${note || w.sayOne}\n${w.fromNow}` });
function again() {
  const names = people.names, high = Math.min(38, 224 / names.length), top = 128 - (high * names.length) / 2;
  const right = names[0] ? names.map((n, i) => T(n, 330, top + high * (i + 0.5), high < 30 ? 22 : 26, { room: 236, light: 12 })) : crowd(names.length);
  return { shapes: [{ icon: 'people', at: [58, 48], size: 72, light: 11 }, ...title(w.again, 22, 124, 290, 36), ...right], bottom: w.keysAgain, words: `${w.again.replace('\n', ' ')}\n${names[0] ? names.slice(0, 3).map((n) => short(n, 10)).join(w.comma) + (names.length > 3 ? ` +${names.length - 3}` : '') : `${names.length} ${w.people}`}` };
}
function who() {
  const small = people?.names[0] && !note ? w.sayMore : note || w.say;
  return { shapes: [{ icon: 'speech', at: [116, 122], size: 130, width: 4 }, { icon: 'people', at: [116, 112], size: 56, width: 3 }, ...title(w.who, 224, 62, 340, 36), T(small, 224, 142, 22, { light: 13, room: 338, lines: 3 })], bottom: m ? w.keysKeep : people ? w.keysOther : w.keysWho, words: `${w.who.replace('\n', ' ')}\n${small}` };
}
/** Small people round a table. */
const crowd = (n) => [{ circle: [440, 106, 38], line: 4, width: 2 }, ...Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI; return { icon: 'person', at: [440 + Math.sin(a) * 78, 106 - Math.cos(a) * 78], size: 40, light: 13 }; })];
const howMany = () => ({ shapes: [T(String(number), 130, 88, 130, { bold: true, align: 'center' }), T(w.people, 130, 170, 26, { align: 'center', light: 11 }), ...crowd(number)], bottom: w.keysCount, words: `${number} ${w.people}` });

/** A tick paints only what has changed. */
function draw(g, always = true) {
  const picture = { again, who, count: howMany, board, more, join: joining, sure, out, until, sum }[screen](g), key = JSON.stringify(picture);
  if (always || key !== last) g.draw(picture);
  last = key;
}
function touch(g, what) {
  catchUp(g); touched = ms(g);
  if (m && screen === 'board') { count(touched); mark(); }
  if (screen === 'again') { if (what) { screen = 'who'; note = ''; } else begin(g, people.names); }
  else if (screen === 'who') { note = ''; screen = m ? 'board' : people && what < 0 ? 'again' : 'count'; number = people?.names.length ?? 4; }
  else if (screen === 'count') {
    if (!what) begin(g, Array(number).fill(null));
    else { number -= what; if (number < 2 || number > MOST) screen = people ? 'again' : 'who'; }
  } else if (screen === 'more') {
    const list = choices(), choice = list[row];
    if (what) row = (row + what + list.length) % list.length;
    // The end. From here on the times are only on this display: closing the app or a new meeting forgets them, "go on" writes them down again.
    else if (choice === 'finish') { people = { ...people, at: ms(g) }; g.save('people', people); g.save('meeting', null); screen = 'sum'; }
    else if (choice === 'takeOut') { row = 0; screen = 'out'; }
    else if (choice === 'back') screen = 'board';
    else if (m.people[0].name === null) join(g, [null]); else screen = 'join';            // people who are only numbers: the next number
  } else if (screen === 'out') {
    const rows = m.people.length + 1;
    if (what) row = (row + what + rows) % rows; else if (row === rows - 1) screen = 'board'; else takeOut(g, newest()[row]);
  } else if (screen === 'sure') {
    if (what > 0 && twoWays()) { coming.split = !coming.split; note = tooMany() ? w.full : ''; } else if (what) { note = ''; screen = coming.back; } else coming.yes(g, newOnes(coming));
  } else if (screen === 'until') {
    const all = lengths(ms(g)), n = all.length;
    if (what) { row = ((row < 0 ? n - 1 : row) - what + n) % n; if (row === n - 1) row = -1; }
    else { m.people[m.who].ms += all.at(row) * MIN; m.asks = 0; note = ''; screen = 'board'; m.seen = ms(g); mark(); keep(g); }
  } else if (screen === 'join') {
    note = '';
    if (what > 0) join(g, [null]); else { row = 0; screen = 'more'; }
  } else if (screen === 'sum') {
    if (what) { m.seen = ms(g); screen = 'board'; note = ''; keep(g); } else { m = null; screen = 'again'; }
  } else if (m.who < 0 && !walk) {                                                   // who speaks first?
    if (what > 0) swipe(g, 1);
    else if (what < 0) { note = ''; if (people.names[0]) screen = 'who'; else { number = m.people.length; m = null; g.save('meeting', null); screen = 'count'; } }
    else { m.who = m.order[0]; m.on = true; m.since = ms(g); note = ''; keep(g); }
  } else if (m.on) { if (what) swipe(g, what); else { pause(ms(g)); note = ''; keep(g); } }
  else if (what > 0) swipe(g, 1);
  else if (what < 0) { note = ''; row = 0; screen = 'more'; }
  else { m.on = true; m.since = ms(g); note = ''; keep(g); }
  draw(g);
}

/** Said while the app is closed: how it stood when it was closed. Of a meeting that is over nothing is known. */
function answer(g, words, found) {
  const now = ms(g); m = g.load('meeting', null); walk = null;
  if (!m || now - m.seen >= SAME) return false;
  if (m.on) { walk = m.walk; pause(m.seen); }
  const s = shares(now), all = m.people.map((_, i) => i), shown = s.times.map(steps), who = found.name ?? (/have I/i.test(found.say) ? 'I' : '');
  let line, picked;
  if (who) {
    const name = (/^(?:i|me|我|我自己)$/i.test(who) ? w.you : who).toLowerCase(); picked = all.filter((i) => nameOf(i).toLowerCase() === name);
    if (!picked.length) return false;
    line = w.long_;
  } else {
    const least = /least$|少$|least (?:so|in)\b/i.test(words), best = least ? Math.min(...shown) : Math.max(...shown);
    picked = all.filter((i) => shown[i] === best); line = least ? w.least_ : w.most_;
  }
  const rest = all.filter((i) => !picked.includes(i)), head = s.all < 5 * SEC ? w.none_ : say(line, { n: listed(picked), t: clock(shown[picked[0]]) }), others = s.all < 5 * SEC ? '' : rest.slice(0, 4).map((i) => `${short(nameOf(i), 12)} ${clock(shown[i])}`).join(w.comma) + (rest.length > 4 ? ` +${rest.length - 4}` : '');
  g.draw({ shapes: [...bars(s, all, picked.length === 1 ? picked[0] : -1, true), T(head, 16, 110, 26, { bold: true, room: 196, lines: 5 })], words: [head, others].filter(Boolean).join('\n') });
  return [head, others].filter(Boolean).join(w.gap ? '. ' : '。');
}

/** Can what was kept be read? A damaged list of names or meeting is deleted, and it begins anew. */
const isNumber = (n) => typeof n === 'number' && Number.isFinite(n), listOf = (list, is) => Array.isArray(list) && list.every(is), named = (n) => n === null || (typeof n === 'string' && n !== '');
const oneKind = (names) => names.every((n) => n === null) || !names.includes(null);
const goodPeople = (p) => listOf(p?.names, named) && p.names.length > 1 && p.names.length <= MOST && oneKind(p.names) && isNumber(p.at);
function goodMeeting(x) {
  const n = x?.people?.length, place = (i) => Number.isInteger(i) && i >= 0 && i < n;
  return listOf(x?.people, (p) => p && named(p.name) && isNumber(p.no) && isNumber(p.ms) && listOf(p.then, isNumber)) && n > 0 && n <= MOST && oneKind(x.people.map((p) => p.name))
    && listOf(x.order, place) && new Set(x.order).size === n && x.order.length === n && (place(x.who) || (x.who === -1 && x.on === false)) && typeof x.on === 'boolean' && isNumber(x.since) && isNumber(x.seen)
    && listOf(x.sure, isNumber) && x.sure.length === n && (!x.asks || (isNumber(x.asks) && place(x.who))) && (!x.walk || (place(x.walk.at) && isNumber(x.walk.moved)));
}

app({
  said(g, words, found) { w = g.lang === 'en' ? EN : g.lang === 'zh' ? ZH : HANT; return answer(g, words, found); },
  start(g) {
    const now = ms(g);
    w = g.lang === 'en' ? EN : g.lang === 'zh' ? ZH : HANT;
    note = last = ''; busy = false; walk = null; touched = now; number = 4;
    people = g.load('people', null) || null; m = g.load('meeting', null);      // 0 or '' is nobody
    if (people && !goodPeople(people)) { people = null; g.save('people', null); }
    if (m && !goodMeeting(m)) { m = null; g.save('meeting', null); }
    if (people && now - people.at > KEEP) { people = null; g.save('people', null); }
    // The same meeting goes on, paused: what was said while this was closed is nobody's time. An older one is over, and its times
    // are deleted now: a meeting that was closed without "finish" stays on the computer until this app is opened the next time.
    if (m && people && now - m.seen < SAME) {
      const was = m.on; walk = m.walk; if (was) pause(m.seen);
      screen = 'board'; note = was ? w.closed : ''; if (now < m.seen && m.asks) m.asks += now - m.seen; m.seen = now;
      if (m.asks) ask();
    } else { if (m) g.save('meeting', null); m = null; screen = people ? 'again' : 'who'; }
    draw(g);
  },
  async tap(g) {
    if (busy) return;
    if (screen === 'who') { await hear(g); draw(g); } else if (screen === 'join') { await hearJoin(g); draw(g); } else touch(g, 0);
  },
  up(g) { if (!busy) touch(g, -1); },
  down(g) { if (!busy) touch(g, 1); },
  tick(g) { if (!busy) { catchUp(g); draw(g, false); } },
});
