// Three faults found by reading the reminder rules a second time: a reminder called off with words behind it that keep
// it, a move that offered an hour in the night, and a damaged file of reminders answered as "there is none". Said to
// the real server, with the real timer of the glasses and a stand-in model. At least half must change nothing.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { watched } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';

const kinds = [(await import('../glasses/timer.js')).default, (await import('../glasses/list.js')).default];
let w;
const ends = [];
before(async () => {
  w = await watched({ after: (fn) => ends.push(fn) }, { answer: 'MODEL' });
  await w.post('pc/kept-switch', { on: true }, { from: 'computer', headers: { 'Content-Type': 'application/json' } });     // a reminder for another day needs notes on
});
after(async () => { for (const end of ends) await end(); });

async function session(...said) {
  let time = Date.now();
  const tools = makeTools({ draw() {}, kinds, now: () => time, post: async () => ({}) });
  await w.post('reset', {});
  let got;
  for (const text of said) {
    time += 1000;
    tools.away();
    got = await w.ask(text, { query: 'zone=UTC', headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
    if (got.tool) tools.take(got.tool);
  }
  return { reply: got.reply ?? got.error, tool: got.tool, timers: tools.timers.map((t) => t.label || t.seconds).sort() };
}

const STEW = 'timer 20 minutes for the stew', MUM = 'remind me in 10 minutes to call mum';
const stops = (tool) => [tool, ...(tool?.also ?? [])].filter((t) => t?.do === 'stop' || t?.do === 'cancel');

test('words behind "cancel that reminder" that do not keep the order: nothing is stopped', async () => {
  for (const said of ['cancel that reminder, it can stay', 'cancel that reminder, I changed my mind', 'cancel that reminder, he said', 'cancel that reminder, he said to me yesterday',
    'cancel that reminder, it is still needed', 'cancel that reminder, she needs it', 'scrap that reminder, we have done nothing about it', 'delete my reminder, I was joking',
    'cancel that reminder, I already called her and she wants another call', '取消那个提醒，先别', '取消那个提醒，不行', '取消那个提醒，还是留着吧', '取消那个提醒，我开玩笑的',
    '取消那個提醒，先別', '取消那個提醒，還是留著吧']) {
    const got = await session(STEW, MUM, said);
    assert.deepEqual([got.timers, stops(got.tool)], [['call mum', 'stew'], []], `${said}: ${got.reply}`);
  }
});

test('with no words behind it, or a reason that keeps the order, the reminder is stopped', async () => {
  for (const said of ['cancel that reminder', 'cancel that reminder, please', 'cancel that reminder, thanks', 'cancel that reminder, I already called her', "cancel that reminder, it's done",
    'you can drop that reminder, I\'ve already done it', 'scrap that reminder, we have done it', 'please remove the reminder, we did it', "cancel that reminder, I don't need it any more",
    'you can drop that reminder, I already watered them', '取消那个提醒', '取消那个提醒，我已经打过了', '取消提醒，我已经打过电话了', '取消那个提醒，不用了', '取消那個提醒，我已經打過了', '取消那個提醒，不用了']) {
    const got = await session(STEW, MUM, said);
    assert.deepEqual(got.timers, ['stew'], `${said}: ${got.reply}`);
  }
});

const ZH = /提醒.*(?:无法读取|無法讀取)/u;       // in the characters chosen in the settings
const file = () => path.join(w.dir, 'kept', 'reminders.json');
/** One saved reminder, three days ahead at this hour. */
function saved(hour, label) {
  const d = new Date(Date.now() + 3 * 864e5);
  d.setUTCHours(hour, 0, 0, 0);
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify({ items: [{ id: 'abcdef0123456789', at: d.getTime(), label, lang: 'en' }] }));
}
const offered = async (said) => { const got = await session(said); return [got.tool?.text?.split('\n')[0].match(/\d{1,2}:\d\d$/)?.[0], got.reply]; };

test('a moved reminder reads the hour as a new one does: no hour in the night is offered unasked', async () => {
  for (const [hour, said, want] of [[8, 'move the dentist reminder to 3', '15:00'], [8, 'move the dentist reminder to Friday at 3', '15:00'], [2, 'move the dentist reminder to Friday at 3', '15:00'],
    [21, 'move the dentist reminder to Friday at 10', '10:00'], [21, 'move the dentist reminder to 10', '22:00'], [8, 'move the dentist reminder to Friday at 3 am', '3:00'],
    [8, 'move the dentist reminder to Friday night at 1', '1:00']]) {
    saved(hour, 'Dentist');
    const [got, reply] = await offered(said);
    assert.equal(got, want, `${hour}: ${said}: ${reply}`);
  }
  for (const [said, want] of [['把牙医的提醒改到周五三点', '15:00'], ['把牙医的提醒改到三点', '15:00'], ['把牙醫的提醒改到週五三點', '15:00']]) {
    saved(8, /醫/u.test(said) ? '牙醫' : '牙医');
    const [got, reply] = await offered(said);
    assert.equal(got, want, `${said}: ${reply}`);
  }
  fs.rmSync(file(), { force: true });
});

test('a damaged file of reminders is said to be unreadable, never that there is none, and is left as it is', async () => {
  const bad = '{ "items": [ broken';
  fs.writeFileSync(file(), bad);
  for (const [said, words] of [['cancel that reminder', /reminders cannot be read/], ['move the dentist reminder to 10', /reminders cannot be read/], ['cancel the dentist reminder', /reminders (?:cannot be read|is damaged)/],
    ['cancel all reminders', /reminders (?:cannot be read|is damaged)/], ['取消那个提醒', ZH], ['把牙医的提醒改到十点', ZH], ['取消那個提醒', ZH], ['把牙醫的提醒改到十點', ZH]]) {
    const got = await session(STEW, said);
    assert.match(got.reply ?? '', words, `${said}: ${got.reply}`);
    assert.doesNotMatch(got.reply, /no reminder|没有(?:这样的)?提醒|沒有(?:這樣的)?提醒/iu, said);
    assert.deepEqual([got.timers, stops(got.tool)], [['stew'], []], said);
    assert.equal(fs.readFileSync(file(), 'utf8'), bad, said);
  }
  fs.rmSync(file(), { force: true });
});
