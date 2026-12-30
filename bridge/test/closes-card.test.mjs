// "No thanks" over a card (an offer to tap, or what was taken along) closes that card. What runs behind it stays as it is.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { together } from './fixtures/together.mjs';
import { saysNo, saysYes } from '../features/closes-card.mjs';

let g;
before(async () => { g = await together(); });
after(async () => { await g?.close(); });
/** For sentences that name December 24: a CanUEven whose clock says Tuesday, December 22, at noon, on every day of the year. */
const NOON = new Date(2026, 11, 22, 12).getTime() - Date.now(), then = () => Date.now() + NOON;
// One bridge for the checks in December and one for those in the afternoon: each check gets a wearer who knows nothing of the one before.
const bridges = {}, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-closes-'));
after(async () => { for (const b of Object.values(bridges)) await b.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const wearer = async (which, how) => (bridges[which] ? bridges[which].anew() : (bridges[which] = await together(how)));
async function inDecember() {
  const file = path.join(dir, 'ahead'); if (!bridges.december) fs.writeFileSync(file, String(NOON));
  const d = await wearer('december', { nodeArgs: ['--import', new URL('./fixtures/set-clock.mjs', import.meta.url).href], env: { TEST_CLOCK_FILE: file } });
  await d.call('pc/kept-switch', { on: true, encryptedOnly: false });
  return d;
}
/** Early afternoon there, at every hour here. An app has a clock of its own, so moving the bridge's is not enough. */
const OFF = 13 - new Date().getUTCHours();
const inTheAfternoon = () => wearer('afternoon', { env: { TZ: `Etc/GMT${OFF > 0 ? '-' : '+'}${Math.abs(OFF)}` } });
const OFFER = 'My wife wants me to set a timer for twenty minutes', NO = ['no thanks', 'No, thank you.', 'cancel', 'cancel that', 'stop', 'not now', 'forget it', 'never mind', '不要', '不用了，谢谢', '取消', '别', '算了'];
const running = () => g.tools.timers.map((t) => t.label);

test('a no closes an offer, and the timer behind it runs on', async () => {
  await g.say('set a rice timer for 40 minutes'); assert.deepEqual(running(), ['rice']);
  for (const no of NO) {
    await g.say(OFFER); assert.equal(g.tools.open, 'meant', no);
    const got = await g.say(no);
    assert.match(got.reply, /^OK, closed\.|^好的，已关闭/, `${no}: ${got.reply}`); assert.equal(got.tool, undefined, no);
    assert.deepEqual(running(), ['rice'], no); assert.equal(g.tools.open, '', no);
  }
  await g.say(OFFER); await g.tap(); assert.match(g.asked.at(-1), /timer for (?:20|twenty) minutes/i, 'the tap still says yes');
});
test('a no over what was taken along closes the card, and the cards and the timer stay', async () => {
  await g.call('pc/along-add', { text: 'Gate 7391', lang: 'en', sure: true }); await g.pass(3);
  for (const no of NO) {
    await g.say('Show what I took along'); assert.equal(g.tools.open, 'along', no);
    const got = await g.say(no); assert.match(got.reply, /closed|已关闭/, `${no}: ${got.reply}`); assert.deepEqual(running(), ['rice'], no); assert.equal(g.tools.open, '', no);
  }
  await g.say('Show what I took along'); assert.equal(g.tools.open, 'along');
});
test('"undo" after the cards are gone says that it cannot, and takes back nothing older', async () => {
  for (const [gone, undo] of [['Done with these', 'undo'], ['Delete what I took along', 'undo that'], ['删掉我随身带着的东西', '撤销']]) {
    await g.call('pc/along-add', { text: 'Gate 7391', lang: 'en', sure: true }); await g.pass(3);
    await g.say('add ten minutes to the rice timer'); const left = g.tools.timers[0].left;
    await g.say('Show what I took along');
    assert.match((await g.say(gone)).reply, /^Done\. Nothing is with you|都清除了/, gone);
    const got = await g.say(undo); assert.match(got.reply, /cannot be taken back|没法撤销/, `${gone}: ${got.reply}`);
    assert.ok(Math.abs(g.tools.timers[0].left - left) < 60, `${gone}: ${left} -> ${g.tools.timers[0].left}`);
  }
});
test('without a card the same words mean what they meant', async () => {
  assert.ok(running().includes('rice')); g.tools.close();
  const got = await g.say('cancel the rice timer'); assert.equal(got.tool?.do, 'stop', got.reply); assert.ok(!running().includes('rice'));
  for (const s of ['stop the timer', 'no, the other one', 'no milk', 'cancel the reminder', '不要糖', '取消计时器', '别删']) assert.equal(saysNo(s), false, s);
});

const YES = ['yes', 'Yes please', "Yes, that's what I meant.", 'yeah', 'OK', 'do it', '好的', '是的', '对'];
test('a spoken yes does the line on the display, as a tap would', async () => {
  for (const yes of YES) {
    await g.call('forget', {}).catch(() => {}); for (const t of g.tools.timers) await g.say(`cancel the ${t.label || t.seconds / 60 + ' minute'} timer`);
    const before = g.tools.timers.length;
    await g.say(OFFER); assert.equal(g.tools.open, 'meant', yes);
    const got = await g.say(yes);
    assert.equal(got.tool?.do, 'start', `${yes}: ${got.reply}`); assert.equal(got.tool.seconds, 1200, yes); assert.equal(g.tools.timers.length, before + 1, yes);
  }
});
test('with two lines on the display a yes asks which one, does nothing, and the card stays', async () => {
  const at = g.tools.timers.length, two = ['set a timer for 7 minutes', 'set a timer for 9 minutes'];
  g.tools.take({ kind: 'meant', lang: 'en', offers: two.map((say) => ({ say, label: say })) }); assert.equal(g.tools.open, 'meant');
  for (let i = 0; i < 2; i++) {
    const got = await g.say('yes'); assert.match(got.reply, /^Which one\?/); assert.deepEqual(got.tool.offers.map((o) => o.say), two);
    assert.equal(g.tools.timers.length, at); assert.equal(g.tools.open, 'meant');
  }
});
test('a yes is about nothing that is not on the display, and a yes with more in it is no yes', async () => {
  const offers = [{ say: 'set a timer for 7 minutes', label: 'set a timer for 7 minutes' }], at = () => g.tools.timers.length, had = at();
  // an answer with something to tap under it, and a time that was only told: neither asks a yes or no
  for (const more of [{ answer: 'Eggs take seven minutes. Shall I say more?' }, { timer: true, which: true }]) {
    g.tools.take({ kind: 'meant', lang: 'en', offers, ...more }); assert.equal(g.tools.open, 'meant'); g.tools.away(); assert.equal(g.tools.offered, undefined);
  }
  // it was closed, and something else has come up over it
  g.tools.take({ kind: 'meant', lang: 'en', offers }); g.tools.close(); g.tools.away(); assert.equal(g.tools.offered, undefined, 'closed');
  g.tools.take({ kind: 'meant', lang: 'en', offers }); g.tools.away(); assert.deepEqual(g.tools.offered, [offers[0].say]); g.tools.away(); assert.equal(g.tools.offered, undefined, 'the question after that');
  assert.equal(at(), had);
  for (const s of ['yes but nine minutes', 'yes and add milk', 'ok stop', 'yesterday', 'no', 'okay, cancel', '好吧算了', '是不是', '对不起', '要九分钟', '不对']) assert.equal(saysYes(s), false, s);
});
test('a timer that rings over the offer: a yes then starts nothing', async () => {
  const offers = [{ say: 'set a timer for 7 minutes', label: 'set a timer for 7 minutes' }];
  for (const t of g.tools.timers) await g.say(`cancel the ${t.label || t.seconds / 60 + ' minute'} timer`);
  await g.say('set a timer for 1 minute'); g.tools.take({ kind: 'meant', lang: 'en', offers }); assert.equal(g.tools.open, 'meant');
  await g.pass(70); assert.equal(g.tools.open, 'timer', 'it rings');
  g.tools.away(); assert.equal(g.tools.offered, undefined);
});
test('a no to "Delete this app?" is not asked of the AI and deletes nothing, and a yes deletes nothing either', async () => {
  const ask = () => { g.tools.take({ kind: 'app', do: 'delete', ticket: 'made-up', name: 'Tea', lang: 'en' }); assert.equal(g.tools.open, 'app'); };
  for (const no of [...NO, "don't delete it", 'No, keep it', '不删', '别删']) {
    ask(); const asked = g.sent.length, got = await g.say(no);
    assert.match(got.reply, /^OK, nothing was deleted\.|^好的，什么都没有删除/, `${no}: ${got.reply}`); assert.equal(g.sent.length, asked, no); assert.equal(g.tools.open, '', no);
  }
  for (const yes of ['yes', 'yes please', 'do it', '好的']) {
    ask(); const got = await g.say(yes); assert.doesNotMatch(got.reply, /deleted|已删除/, `${yes}: ${got.reply}`); assert.equal(g.tools.offered, undefined);
  }
  // a timer that rings over the question: the no is not about the app
  await g.say('set a timer for 1 minute'); ask(); await g.pass(70); assert.equal(g.tools.open, 'timer'); g.tools.away(); assert.notEqual(g.tools.card, 'delete');
});
test('a no to "Keep this?", "Set this reminder?" or "Remove this reminder?" is about that card, and the timer behind it runs on', async () => {
  for (const t of g.tools.timers) await g.say(`cancel the ${t.label || t.seconds / 60 + ' minute'} timer`);
  await g.call('pc/kept-switch', { on: true, encryptedOnly: false });
  await g.say('set a rice timer for 40 minutes'); assert.deepEqual(running(), ['rice']);
  for (const [ask, tool, no, says] of [
    ['remember the key is in the drawer', 'kept', 'no thanks', /^Not kept/], ['remember the key is in the drawer', 'kept', 'cancel', /^Not kept/], ['remember the key is in the drawer', 'kept', 'no', /^Not kept/], ['记住钥匙在抽屉里', 'kept', '不要', /没有记/],
    ['remind me tomorrow at 3 pm to call mum', 'reminders', 'stop', /^Not set/], ['remind me tomorrow at 3 pm to call mum', 'reminders', 'no thanks', /^Not set/], ['明天下午三点提醒我交电费', 'reminders', '不要', /没有设/],
  ]) {
    await g.say(ask); assert.equal(g.tools.open, tool, ask); const asked = g.sent.length;
    const got = await g.say(no); assert.match(got.reply, says, `${ask} / ${no}: ${got.reply}`); assert.deepEqual(running(), ['rice'], `${ask} / ${no}`); assert.equal(g.sent.length, asked, 'the AI is not asked');
  }
  // the opposite: a tap still says yes, and once the card is closed the word means the timer again
  await g.say('remember the key is in the drawer'); await g.tap(); assert.match(g.screen(), /Kept/); g.tools.close();
  await g.say('remember the spare key is with Ann'); await g.doubleTap(); await g.say('cancel the rice timer'); assert.deepEqual(running(), []);
});
test('记着呢 and 记着了 say that somebody remembers: no note is offered, and 帮我记着… still offers one', async () => {
  await g.call('pc/kept-switch', { on: true, encryptedOnly: false });
  for (const s of ['记着呢', '记着呢，放心', '记着了', '记着就好', '記著呢']) { const got = await g.say(s); assert.notEqual(got.tool?.kind, 'kept', `${s}: ${got.reply}`); }
  for (const s of ['帮我记着钥匙在抽屉里', '记着鸡蛋在冰箱里']) { const got = await g.say(s); assert.equal(got.tool?.kind, 'kept', `${s}: ${got.reply}`); g.tools.close(); g.tools.close(); }
});
test('typed on the computer: a yes to what the display asks says what to press and does nothing, and a no closes it', async () => {
  const say = async (text, around, language = 'en') => {
    const r = await fetch(`${g.base}/k/${g.key}/chat/say`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: g.base }, body: JSON.stringify({ text, language, at: { screen: 'home', ...(around ? { around } : {}) } }) });
    const got = await r.json(); return got.line ?? got.lines?.at(-1) ?? got;
  };
  for (const [yes, language, says] of [['yes', 'en', /^Press Tap under the glasses/], ['OK', 'en', /^Press Tap/], ['好的', 'zh', /轻点/]]) { const got = await say(yes, { asks: true }, language); assert.match(got.text, says, JSON.stringify(got).slice(0, 300)); assert.equal(got.tool, undefined); }
  assert.deepEqual((await say('no', { asks: true })).tool, { kind: 'page', do: 'no' });
  assert.match((await say('yes')).text, /^Nothing is waiting for a yes/, 'nothing asks');
  // a question of the chat itself, with its own button
  await g.call('pc/kept-switch', { on: true, encryptedOnly: false });
  const asks = await say('remind me tomorrow at 3 pm to water the plants'); assert.match(asks.text, /Set this reminder/, JSON.stringify(asks).slice(0, 300));
  assert.match((await say('yes')).text, /^Press its button/);
});
// as on the glasses: the card leaves the display when the recording begins, and the words come once the computer has heard of that
const spoken = async (text) => {
  g.tools.away(); const { about, card, has, timers } = g.tools; await g.arrived();
  const got = await g.call('ask-text', { text }, { 'X-Tools': Buffer.from(JSON.stringify({ about, card, has, timers, hour12: false })).toString('base64') });
  const took = Boolean(got.tool) && g.tools.take(got.tool); await g.pass(); return { ...got, screen: took ? g.screen() : '' };
};
// two weeks from now, so that they mean the same on every day of the year
const DAY = new Date(Date.now() + 14 * 864e5), REMIND = `remind me on ${DAY.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} at nine to call the dentist`, REMIND_ZH = `${DAY.getMonth() + 1}月${DAY.getDate()}日上午九点提醒我给牙医打电话`, none = async () => (await spoken('what are my reminders')).reply;
test('a spoken yes to "Set this reminder?" sets nothing and goes to no AI: the card stays, and one tap sets it', async () => {
  await g.call('pc/kept-switch', { on: true });
  for (const [ask, yes, says, words] of [[REMIND, 'yes', /^Not set yet\. Tap to set it\./, /Call the dentist/i], [REMIND, 'OK', /^Not set yet/, /Call the dentist/i], [REMIND_ZH, '好', /^还没有设置。轻点才会设置。/, /给牙医打电话/], [REMIND_ZH, '是的', /^还没有设置/, /给牙医打电话/]]) {
    await spoken(ask); assert.equal(g.tools.open, 'reminders', ask); const asked = g.sent.length;
    for (const time of ['once', 'twice']) { const got = await spoken(yes); assert.match(got.screen, says, `${yes}, ${time}: ${got.reply}`); assert.match(got.screen, words); assert.equal(g.tools.open, 'reminders'); }
    assert.equal(g.sent.length, asked, 'no AI was asked'); assert.match(await none(), /no reminders/i, `${yes}: nothing is set by it`);
  }
  await spoken(REMIND); await spoken('yes'); assert.match(await g.tap(), /^Reminder set\./); assert.match(await none(), /dentist/i);
  await spoken('cancel the dentist reminder'); assert.match((await spoken('yes')).screen, /^Not removed yet\. Tap to remove it\./); assert.match(await none(), /dentist/i, 'a yes removes nothing');
  await spoken('cancel the dentist reminder'); await spoken('yes'); assert.match(await g.tap(), /^Removed\./); assert.match(await none(), /no reminders/i);
});
test('"not that one" over a reminder to set is a no, and never one o\'clock', async () => {
  await g.call('pc/kept-switch', { on: true });
  for (const no of ['not that one', 'No, not that one.', 'not this one']) {
    await spoken(REMIND); const got = await spoken(no); assert.match(got.reply, /^Not set/, `${no}: ${got.reply}`); assert.equal(got.tool, undefined, no);
    await spoken('remind me at nine pm to call Tom'); const late = await spoken(no); assert.doesNotMatch(`${late.reply} ${JSON.stringify(late.tool ?? {})}`, /1:00|13:00/, no); await spoken('cancel all reminders');
  }
  await spoken(REMIND); assert.match((await spoken('no, at one')).screen, /13:00|1:00 PM/i, 'one o\'clock still puts it right'); await spoken('no'); g.tools.close();
});
test('after a yes, "no" still closes the card, and a yes with no card there, or with more in it, sets nothing', async () => {
  await spoken(REMIND); await spoken('yes'); const no = await spoken('no'); assert.match(no.reply, /^Not set/); assert.equal(no.tool, undefined); assert.equal(g.tools.open, '');
  assert.equal((await spoken('yes')).tool, undefined, 'the card is gone: it does not come back'); assert.match(await none(), /no reminders/i);
  for (const said of ['yes?', 'yes, but at ten']) { await spoken(REMIND); await spoken(said); assert.match(await none(), /no reminders/i, said); }
});
test('a spoken yes or "keep it" to "Keep this?" leaves the note there for the tap', async () => {
  await g.call('pc/kept-switch', { on: true, encryptedOnly: false }); const notes = async () => (await g.call('pc/kept')).items.map((i) => i.text);
  // also right after a timer was stopped, where "keep it" alone would be about that one
  await spoken('set a rice timer for 40 minutes'); await spoken('cancel the rice timer');
  for (const [ask, yes, says] of [['remember that my locker is 112', 'yes', /^Not kept yet\. Tap to keep it\.[\s\S]*My locker is 112/], ['remember that my locker is 113', 'keep it', /^Not kept yet[\s\S]*113/], ['记住我的柜子是114', '好的', /^还没有记下。轻点才会记下。[\s\S]*114/]]) {
    const before = await notes(); await spoken(ask); const got = await spoken(yes); assert.match(got.screen, says, `${yes}: ${got.reply}`); assert.deepEqual(await notes(), before, yes);
    assert.match(await g.tap(), /^(?:Kept\.|记下了。)/); assert.equal((await notes()).length, before.length + 1, yes);
  }
  // what one page was asked is shown on no other
  const on = (page, text) => g.call('ask-text', { text }, { 'X-Page': page, 'X-Tools': Buffer.from(JSON.stringify({ card: 'offer' })).toString('base64') });
  await on('aaaa1111', 'remember that the shed is pink'); for (const said of ['yes', 'keep it']) { const got = await on('bbbb2222', said); assert.doesNotMatch(JSON.stringify(got), /pink/, said); if (said === 'yes') assert.match(got.reply, /Say it once more/); }
  await spoken('remember that the spare key is with Ann'); await spoken('yes'); await g.tap(); g.tools.close(); const kept = await notes();
  await spoken('forget where the spare key is'); assert.equal(g.tools.open, 'kept'); assert.match((await spoken('yes')).screen, /^Still kept\. Tap to forget it\./); assert.deepEqual(await notes(), kept, 'a yes forgets nothing');
});
test('a yes to a note put right keeps the new words in place of the old, and a late "not kept" from the card before drops nothing', async () => {
  await g.call('pc/kept-switch', { on: true, encryptedOnly: false }); const boats = async () => (await g.call('pc/kept')).items.map((i) => i.text).filter((t) => /boat/i.test(t));
  await spoken('remember that the boat is at pier 12'); await g.tap(); assert.deepEqual(await boats(), ['The boat is at pier 12']);
  const { tool } = await spoken('no, make it 13'); assert.equal(tool?.do, 'keep'); await spoken('yes'); await g.call('do/kept-no', { id: tool.id });
  assert.match(await g.tap(), /^Kept\./); assert.deepEqual(await boats(), ['The boat is at pier 13']);
  const again = (await spoken('no, make it 14')).tool; await spoken('yes'); assert.equal((await spoken('no, make it 15')).tool?.text, 'The boat is at pier 15'); assert.ok(again); await g.doubleTap();
});
test('a sentence that brought two cards: a yes never shows the other one', async () => {
  await g.call('pc/kept-switch', { on: true, encryptedOnly: false });
  await spoken(`remember that the oven is new and ${REMIND}`); await g.tap(); await g.tap(); await g.tap(); assert.equal(g.tools.open, 'reminders', g.screen());
  const got = await spoken('yes'); assert.match(got.reply, /Say it once more/); assert.equal(got.tool, undefined);
});
test('a note not kept is dropped by a no, a double tap or the next sentence', async () => {
  await g.call('pc/kept-switch', { on: true, encryptedOnly: false });
  const offered = async (what) => { const got = await spoken(`remember that the ladder is ${what}`); assert.equal(got.tool?.do, 'keep', got.reply); return got.tool.id; };
  const gone = async (id, how) => { const r = await g.call('do/kept-yes', { id }); assert.equal(r.ok, false, `${how}: the computer still had it`); };
  for (const [what, next] of [['red', 'no'], ['blue', 'why is the sky blue'], ['green', 'set a tea timer for ten minutes'], ['white', 'remember that the tent is wet'], ['pink', 'yes, but at ten']]) { const id = await offered(what); await spoken(next); await gone(id, next); }
  { const id = await offered('grey'); await g.doubleTap(); await g.pass(); await gone(id, 'a double tap'); }
  { const first = await offered('brown'), { id } = (await spoken('yes')).tool; assert.notEqual(id, first); await gone(first, 'the card before'); await spoken('why is the sky blue'); await gone(id, 'a yes, then a question'); }
});
test('"what are my reminders" names the one that runs today, also when there is one for another day', async () => {
  const g = await inDecember();
  await g.say('remind me in two hours to take my pills');
  await g.say('remind me on December 24 at nine to call the dentist'); assert.equal(g.tools.open, 'reminders'); await g.tap(); await g.pass(1);
  const got = await g.say('what are my reminders');
  assert.match(got.reply, /pills[\s\S]*dentist/i, got.reply); assert.match(got.reply, /show my timers/);
});
test('"close the focus tree" says that its reminder still comes, and does not claim that it ended', async () => {
  await g.say('start a focus tree for 25 minutes'); await g.pass(1); g.tools.close();
  assert.match((await g.say('close the focus tree')).reply, /^Focus Tree is closed, but its reminder still comes\. To stop that, open the app\.$/);
});
test('"stop the focus tree" and "stop door run" really stop it, after a tap: no reminder, no line on the first screen; "undo" brings both back', async () => {
  const g = await inTheAfternoon();                                         // late in the evening one of the reminders for 11:58 pm is over
  const left = async () => { const { home, reminders } = await g.call('do/app-reminders'); return [home?.name ?? '', reminders.length]; };
  for (const [start, stop, name, many] of [['start a focus tree for 25 minutes', 'stop the focus tree', 'Focus Tree', 1], ['开始专注树25分钟', '停止专注树', '专注树', 1], ['we need to leave at 11:58 pm', 'stop door run', 'Door Run', 2], ['我们23:58走', '停止出门赛跑', '出门赛跑', 2]]) {
    await g.say(start); g.tools.close(); assert.deepEqual(await left(), [name, many], start);
    for (const no of [`don't ${stop}`, `did I ${stop}?`, `不要${stop}`, `我${stop}了吗？`]) { const { tool } = await g.say(no); assert.ok(!tool?.asks, no); assert.deepEqual(await left(), [name, many], no); }
    const { tool } = await g.say(stop); assert.ok(tool?.asks, stop); assert.deepEqual(await left(), [name, many], `${stop}: nothing before the tap`);
    const done = await g.call('do/app-said', { ticket: tool.ticket, lang: tool.lang }); assert.deepEqual(await left(), ['', 0], stop);
    assert.equal((await g.call('do/app-undo', { ticket: done.tool.ticket, lang: tool.lang })).ok, true); assert.deepEqual(await left(), [name, many], 'undo');
    const again = await g.say(stop); await g.call('do/app-said', { ticket: again.tool.ticket, lang: again.tool.lang }); g.tools.close();
  }
  // politely, and with the word "app": the same
  await g.say('start a focus tree for 25 minutes'); g.tools.close();
  for (const said of ['could you stop the focus tree', 'stop the focus tree app', 'Can you stop the Focus Tree app, please?']) { assert.ok((await g.say(said)).tool?.asks, said); g.tools.close(); }
  await g.call('pc/glassapp-forget', { id: 'focus-tree' });
  // said, too, not only with the swipe under the picture
  await g.say('start a focus tree for 25 minutes'); g.tools.close();
  const card = (await g.say('stop the focus tree')).screen; assert.match(card, /^Focus Tree\n\nDo this\?\n"stop the focus tree"\nAfter a tap: Seed kept\./, 'not a word of "done" before the tap');
  await g.pass(1); assert.match(await g.tap(), /^Focus Tree\n\nSeed kept/); assert.deepEqual(await left(), ['', 0]);
  const back = await g.say('take that back'); assert.match(back.reply, /^Taken back/); assert.match(back.screen, /25 minutes left/); assert.doesNotMatch(back.screen, /Seed kept/); assert.deepEqual(await left(), ['Focus Tree', 1]);
  assert.match((await g.say('stop door run')).reply, /^Door Run is closed\.$/, 'nothing of it runs');
});
test('the answer to "When?" may begin with "at": the reminder is set and nothing goes to the AI', async () => {
  const g = await inDecember();                                             // in the evening it asks "AM or PM?" first, rightly
  for (const when of ['At half past eight', 'at a quarter past nine', 'at quarter to ten', 'half past eight']) {
    const first = await g.say('Remind me to water the plants'); assert.match(first.reply, /When/i, first.reply);
    const got = await g.say(when); assert.match(`${got.reply} ${JSON.stringify(got.tool ?? {})}`, /plants/i, `${when}: ${got.reply}`);
  }
});
test('today\'s reminder is listed with the minute it was set for, a second more or less', async () => {
  const g = await inDecember();
  await g.say('remind me on December 24 at nine to call the dentist'); assert.equal(g.tools.open, 'reminders'); await g.tap(); await g.pass(1);
  const due = Math.ceil(then() / 60000 + 90) * 60000, want = new Date(due).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).replace(/\s/g, ' ');
  for (const off of [-2000, -900, 0, 900]) {
    const tools = { has: ['timer'], hour12: true, about: { kind: 'timer', timers: [{ label: 'pills', seconds: 5400, left: (due + off - then()) / 1000, at: true }] } };
    const got = await g.call('ask-text?zone=UTC', { text: 'what are my reminders' }, { 'X-Tools': Buffer.from(JSON.stringify(tools)).toString('base64') });
    assert.ok(got.reply.replace(/\s/g, ' ').includes(`${want} pills`), `${off}: ${want} in ${got.reply}`);
  }
});

// "Done", to the reminder of Promises: "OK." alone was believed, and the promise stayed open
test('"done" to a reminder of Promises ticks it off with a tap, and is never only answered "OK."', async () => {
  const off = OFF, d = await inTheAfternoon();
  const inTwo = () => new Date(Date.now() + 2 * 60000 + off * 3600000), promise = async (who, at = inTwo()) => { const said = await d.say(`I promised ${who} to send the budget today at ${at.getUTCHours()}:${String(at.getUTCMinutes()).padStart(2, '0')}`); assert.match(said.reply, /Noted/); };
  const rings = async () => { await d.pass(8); assert.ok(await d.shows(/Tap: OK|轻点：知道了/), d.screen()); assert.equal(d.tools.open, 'app'); };
  const open = async (re, why) => assert.match((await d.say('what are my promises')).screen, re, why);
  await promise('Priya'); await rings();
  for (const said of ['done', 'Done?', "It's done.", 'I did it', 'tick it off', '搞定了', '已經做完了']) {
    const got = await d.say(said);
    assert.equal(got.tool?.asks, true, `${said}: ${got.reply}`); assert.match(d.screen(), /budget[^]*(?:Double tap: don't|点两下：不要)/, said);
    await d.doubleTap(); await open(/budget/, `${said}: nothing before the tap`); await d.doubleTap(); await rings();
  }
  for (const said of ['not done', "it's not done yet", 'is it done?', "don't tick it off", 'thanks', 'never mind', '还没做完', '做完了吗']) { const got = await d.say(said); assert.equal(got.tool, undefined, said); assert.doesNotMatch(got.reply, /Promises|承诺/, said); await rings(); }
  // with a timer behind it, "done" is still the reminder's
  await d.say('set a rice timer for 40 minutes'); await d.doubleTap(); await rings();
  await d.say('done'); await d.pass(1); await d.tap(); await d.pass(1);
  await open(/No promises left/, 'after the tap'); assert.equal(d.tools.timers.length, 1);
  await d.doubleTap(); await d.pass(9); assert.doesNotMatch(d.screen(), /Tap: OK/, 'what is done does not remind again');
  // one reminder for two: it cannot be told which is done, and that is said
  const both = inTwo(); await promise('Anna', both); await promise('Tom', both); await rings();
  assert.equal((await d.say('done')).reply, 'Nothing was changed in Promises. To do that, say: open Promises.');
  await rings(); assert.equal((await d.say('做完了')).reply, '“承诺”里什么都没有改。要改，请说：打开承诺。'); await rings(); await d.tap();
  // and with no reminder there it is an ordinary "done"
  await d.say('stop the rice timer'); assert.doesNotMatch((await d.say('done')).reply, /Promises/);
});
