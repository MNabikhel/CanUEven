// What the assistant puts on the display: the result card (did.js) with its questions, free times (slots.js),
// the brief (brief.js), memory (kept.js), "Do this?" (connect.js) and the waiting question (plug.js).
// Every object here has the shape that the computer sends (features/, assistant/); all of it is made up.
import { makeScreen } from '../capture.mjs';
import { homePicture } from '../../../glasses/voice.js';

const BASE = new Date(2026, 11, 23, 14, 0).getTime(), DAY = 86400000, HOLE = '\uE002';
const sleep = (ms = 5) => new Promise((r) => { setTimeout(r, ms); });
const never = () => new Promise(() => {});

/** A page of its own for one scene. s.t: the time; s.later(ms): the time passes and the tools tick. */
function page(lang, more = {}) {
  const s = { t: BASE };
  Object.assign(s, makeScreen({ lang, now: () => s.t, ...more }));
  s.take = (tool) => { s.tools.take({ lang, ...tool }); return s; };
  s.wait = async (ms = 1000) => { await sleep(); s.t += ms; };
  s.later = async (ms = 1000) => { s.t += ms; s.tools.tick(); await sleep(); };
  s.tap = async () => { await s.wait(); s.tools.tap(); await sleep(); };
  return s;
}
/** Takes hold of the long timers that a tap starts (10 s, 30 s), so that they can be run at once. */
async function holdTimers(run) {
  const held = [], real = globalThis.setTimeout;
  globalThis.setTimeout = (f, ms, ...rest) => (ms >= 5000 ? (held.push({ f, ms }), 0) : real(f, ms, ...rest));
  try { await run(); } finally { globalThis.setTimeout = real; }
  return (ms) => held.find((h) => h.ms === ms)?.f();
}

export default async function ({ add }) {
  for (const lang of ['en', 'zh']) {
    const z = lang === 'zh', L = (en, zh) => (z ? zh : en);
    const put = (id, s, note = '') => add(id, lang, s.frame(), note);
    await did(L, lang, put);
    await connect(L, lang, put);
    await kept(L, lang, put);
    await plug(L, lang, put, add);
    await slots(L, lang, put);
    await brief(L, lang, put);
  }
}

// ------------------------------------------------------------------------------------------------ did.js
async function did(L, lang, put) {
  const line = (text, from = '', more = {}) => ({ from, text, ...more });
  const no = (text, from = '') => ({ from, text, no: true });
  let n = 0;
  const card = (more) => ({ kind: 'did', id: `d${n++}`, lines: [], also: [], next: [], open: null, undo: false, ...more });
  const show = (id, more, note, pageMore) => { const s = page(lang, pageMore).take(card(more)); put(id, s, note); return s; };
  const app = { kind: 'app', do: 'run', app: { id: 'water', name: 'Water', code: '', kind: 'app' } };

  // one line, large
  show('did-one', { lines: [line(L('4 glasses today.', '今天喝了 4 杯。'), L('Water', '喝水'))] }, 'one line, nothing to take back');
  show('did-one-undo', { lines: [line(L('4 glasses today.', '今天喝了 4 杯。'), L('Water', '喝水'), { done: true })], undo: true }, 'one line, done, can be taken back');
  show('did-one-no', { lines: [no(L('Not found: the red folder. Nothing was changed there.', '没有找到：红色文件夹。那里什么都没有改。'))] }, 'one line, not done');
  show('did-one-nofrom', { lines: [line(L('17 times 24 is 408.', '17 乘 24 等于 408。'))] }, 'one line with no source');
  show('did-one-long', { lines: [line(L('You walked 6,412 steps today, which is 1,200 more than yesterday and close to your goal of 8,000.', '今天走了 6412 步，比昨天多 1200 步，离 8000 步的目标不远了，晚饭后散步一次就够了。'), L('Steps', '步数'), { done: true })], undo: true }, 'one long line');
  show('did-one-very-long', { lines: [line(L('The offer for the new office was sent on Monday morning to Priya and Tom, and Priya answered that she wants to see the floor plan and the price for three years before the meeting on Friday, while Tom asked whether the move could wait until spring because the lease of the old rooms runs until the end of March and nobody has looked at the costs of the movers yet.', '新办公室的报价周一上午发给了王芳和李雷，王芳回复说周五开会前想看平面图和三年的价格，李雷问能不能等到春天再搬，因为旧办公室的租约到三月底才结束，而且还没有人看过搬家公司的费用，另外网络也需要提前两周申请安装。'.repeat(2)), L('Work notes', '工作笔记'))] }, 'too long for large words');
  show('did-one-newline', { lines: [line(L('Buy milk\nCall the dentist', '买牛奶\n给牙医打电话'), L('To-do', '待办'))] }, 'a line break: no large words');

  // what the page starts itself
  const q = show('did-timer', { also: [{ kind: 'timer', do: 'start', seconds: 1500, label: L('report', '报告') }], undo: true }, 'a timer started quietly');
  q.t += 100;
  show('did-reminder', { also: [{ kind: 'timer', do: 'start', seconds: 3600, label: L('call Priya', '给王芳打电话'), at: BASE + 3600000 }], undo: true }, 'reminder at a time');
  show('did-several-orders', { undo: true, also: [{ kind: 'timer', do: 'start', seconds: 1500, label: L('report', '报告') }, { kind: 'list', do: 'add', title: '', items: [L('milk', '牛奶'), L('eggs', '鸡蛋')] }], lines: [line(L('4 glasses today.', '今天喝了 4 杯。'), L('Water', '喝水'), { done: true })] }, 'three orders in one sentence');
  show('did-list-named', { undo: true, also: [{ kind: 'list', do: 'add', title: L('Shopping', '购物'), items: L(['oat milk', 'brown eggs', 'sourdough bread', 'two lemons', 'olive oil', 'dishwasher tablets', 'coffee beans'], ['燕麦奶', '鸡蛋', '面包', '两个柠檬', '橄榄油', '洗碗块', '咖啡豆']) }] }, 'many items on a named list');
  {
    const s = page(lang).take({ kind: 'timer', do: 'start', seconds: 60, label: '' });
    s.tools.close();
    for (let i = 0; i < 7; i++) { s.tools.take({ kind: 'timer', do: 'start', seconds: 600 + i, label: `n${i}`, lang }); s.tools.close(); }
    s.take(card({ also: [{ kind: 'timer', do: 'start', timers: [{ seconds: 60, label: L('tea', '茶') }, { seconds: 120, label: '' }] }] }));
    put('did-timer-too-many', s, 'no room for more timers');
  }
  for (const [id, what] of [['stop', 'stop'], ['pause', 'pause'], ['add', 'add']]) {
    const s = page(lang).take({ kind: 'timer', do: 'start', seconds: 1500, label: L('report', '报告') });
    s.tools.close(); s.take(card({ undo: true, also: [{ kind: 'timer', do: what, name: L('report', '报告'), seconds: 300 }] }));
    put(`did-timer-${id}`, s, `timer: ${what} by voice`);
  }
  {
    const s = page(lang).take({ kind: 'timer', do: 'start', seconds: 1500, label: L('report', '报告') });
    s.tools.close(); s.take(card({ undo: true, also: [{ kind: 'timer', do: 'pause', name: L('report', '报告') }] }));
    s.tools.close(); s.take(card({ undo: true, also: [{ kind: 'timer', do: 'resume', name: L('report', '报告') }] })); put('did-timer-resume', s);
    s.tools.close(); s.take(card({ undo: true, also: [{ kind: 'timer', do: 'restart', name: L('report', '报告') }] })); put('did-timer-restart', s);
  }
  show('did-timer-unclear', { also: [{ kind: 'timer', do: 'stop', name: 'pasta' }] }, '"Which one?" for a timer');
  {
    const s = page(lang).take({ kind: 'focus', do: 'start', work: 25, rest: 5 });
    s.tools.close(); s.take(card({ undo: true, also: [{ kind: 'focus', do: 'pause' }] })); put('did-focus-pause', s);
    s.tools.close(); s.take(card({ undo: true, also: [{ kind: 'focus', do: 'stop' }] })); put('did-focus-stop', s);
  }
  show('did-focus-none', { also: [{ kind: 'focus', do: 'pause' }] }, 'no focus session runs');
  show('did-cannot', { also: [{ kind: 'quiz', do: 'start' }] }, 'a part the page cannot do');

  // the computer's own lines: which one, refused, switched off
  show('did-which-one', { lines: [no(L('Which one: Water, Water Coach? Say its name too. Nothing was changed there.', '是哪一个：喝水、喝水教练？请把名字也说出来。那里什么都没有改。'))] }, '"Which one?" between two apps');
  show('did-which-one-long', { lines: [no(L('Which one: Water, Water Coach, Morning Hydration Tracker, Workout Log, Family Shopping Helper? Say its name too. Nothing was changed there.', '是哪一个：喝水、喝水教练、早晨补水记录、健身记录、家庭购物助手？请把名字也说出来。那里什么都没有改。'))] }, 'many candidates');
  show('did-unclear', { lines: [no(L('I could not work that out. Say one thing at a time.\nNothing was changed.', '没听明白。请一次说一件事。\n什么都没有改。'))] });
  show('did-switched-off', { lines: [no(L('Water is switched off. On the computer, switch it on under "What the assistant may use".', '喝水 已关闭。请在电脑上的“助手可以使用什么”里打开。'))] });
  show('did-mixed', { undo: true, lines: [line(L('4 glasses today.', '今天喝了 4 杯。'), L('Water', '喝水'), { done: true }), no(L('Not found: the red folder. Nothing was changed there.', '没有找到：红色文件夹。那里什么都没有改。')), line(L('Rain from 16:00, 6 degrees.', '下午 4 点起有雨，6 度。'), L('Weather', '天气'))] }, 'done, not done and something to read');
  show('did-four', { undo: true, lines: [1, 2, 3, 4].map((i) => line(L(`Item ${i} is on the list.`, `第 ${i} 项已加到清单。`), L('To-do', '待办'), { done: true })) });
  show('did-six-packed', { undo: true, lines: [1, 2, 3, 4, 5, 6].map((i) => line(L(`Item ${i} done.`, `第 ${i} 项完成。`), L('To-do', '待办'), { done: true })) }, 'six rows: no room between them');
  const many = { undo: true, lines: Array.from({ length: 14 }, (_, i) => (i % 3 === 2 ? no(L(`Order ${i + 1} was not done: the service did not answer.`, `第 ${i + 1} 项没有执行：服务没有回应。`), L('Tasks', '任务')) : line(L(`Order ${i + 1} is done.`, `第 ${i + 1} 项完成了。`), L('Tasks', '任务'), { done: true }))) };
  {
    const s = show('did-pages-1', many, '14 rows, first page');
    await s.wait(); s.tools.down(); put('did-pages-2', s, 'a middle page: no take back here');
    s.tools.down(); s.tools.down(); put('did-pages-last', s, 'last page');
  }
  show('did-long-rows', { undo: true, lines: [1, 2, 3].map((i) => line(L(`Priya asked for the floor plan and the price for three years before the meeting on Friday afternoon (${i}).`, `王芳想在周五下午开会之前看到新办公室的平面图和三年的总价格（${i}）。`), L('Work notes', '工作笔记'))) }, 'long rows from a source');
  show('did-long-word', { lines: [line(`https://example.com/${'a-very-long-address-without-any-space'.repeat(3)}`, L('Notes', '笔记')), line(L('Saved.', '已保存。'))] }, 'a word longer than a line');

  // what comes after: an app, or a question
  show('did-open', { lines: [line(L('4 glasses today.', '今天喝了 4 杯。'), L('Water', '喝水'), { done: true })], undo: true, open: app }, 'an app opens after three seconds');
  const ask = (id, more = {}) => ({ kind: 'connect', id, connector: L('Todoist', 'Todoist'), title: L('Add to the to-do list', '添加到待办清单'), lines: ['text: ' + L('Call the dentist', '给牙医打电话')], removes: false, ...more });
  show('did-next', { undo: true, lines: [line(L('4 glasses today.', '今天喝了 4 杯。'), L('Water', '喝水'), { done: true }), line(L('This waits for your tap.', '等你轻点确认。'), 'Todoist')], next: [ask('q1'), ask('q2')] }, 'questions follow: "Tap: go on"');

  // questions on the card, and what becomes of them
  const flow = async (id, answer, after, more = {}) => {
    const s = page(lang, { post: answer }).take(card({ lines: [line(L('4 glasses today.', '今天喝了 4 杯。'), L('Water', '喝水'), { done: true })], next: [ask('q1'), ...(more.second ? [ask('q2', { title: L('Send the report to the team', '把报告发给团队') })] : [])], undo: true }));
    await s.wait(); s.tools.tap(); await sleep(); if (more.ask) put(more.ask, s, 'the question, inside the card');
    await s.wait(); if (after) await after(s); if (id) put(id, s, more.note ?? '');
    return s;
  };
  {
    const s = await flow('', async () => ({ ok: true }), null, { ask: 'did-q-connect' });
    s.tools.tap(); await sleep(); await sleep(); put('did-q-yes', s, 'card after a yes');
  }
  await flow('did-q-no', async () => ({ ok: true }), async (s) => { s.tools.close(); await sleep(); }, { note: 'card after a double tap' });
  await flow('did-q-failed', async (name) => (name === 'connect-yes' ? { ok: false, en: 'It has changed since. Say it again.', zh: '之后又有改动，请再说一次。' } : { ok: true }), async (s) => { s.tools.tap(); await sleep(); await sleep(); }, { note: 'yes, refused with a reason' });
  await flow('did-q-unsure', async (name) => { if (name === 'connect-yes') throw new Error('gone'); return { ok: true }; }, async (s) => { s.tools.tap(); await sleep(); await sleep(); }, { note: 'no answer to the yes' });
  {
    const s = page(lang, { post: async () => ({ ok: true }) }).take(card({ next: [{ kind: 'kept', do: 'keep', id: 'k', text: L('I parked on level 3, row F', '车停在三层 F 排') }, ask('q2')] }));
    put('did-q-kept', s, 'a memory question first, no lines: the card starts with it');
    await s.wait(); s.tools.tap(); await sleep(); await sleep(); put('did-q-second', s, 'the second question right after the first yes');
    s.tools.close(); await sleep(); put('did-q-summary', s, 'both answered: one yes, one no');
  }

  // take back
  {
    const lines = [line(L('4 glasses today.', '今天喝了 4 杯。'), L('Water', '喝水'), { done: true })];
    const run = async (id, post, more = {}, note = '') => { const s = page(lang, { post }).take(card({ lines, undo: true, ...more })); await s.wait(); s.tools.up(); await sleep(); await sleep(); put(id, s, note); };
    await run('did-undo-busy', (name) => (name === 'did-undo' ? never() : Promise.resolve({})), {}, 'taking back, computer not yet answered');
    await run('did-undo-ok', async () => ({ ok: true }));
    await run('did-undo-late', async () => ({ ok: false }));
    await run('did-undo-part', async () => ({ ok: false }), { also: [{ kind: 'timer', do: 'start', seconds: 1500, label: L('report', '报告') }] });
    await run('did-undo-lost', async (name) => { if (name === 'did-undo') throw new Error('gone'); return {}; }, {}, 'computer does not answer');
    const s = page(lang).take(card({ id: 'voice', also: [{ kind: 'timer', do: 'start', seconds: 1500, label: '' }], undo: true }));
    s.tools.away(); s.take({ kind: 'did', do: 'undone', id: 'voice' }); put('did-undone-voice', s, 'taken back by voice');
  }
}

// ------------------------------------------------------------------------------------------------ connect.js
async function connect(L, lang, put) {
  const base = { kind: 'connect', id: 'c1', removes: false, connector: 'Todoist' };
  const send = { ...base, connector: 'Slack', title: L('Send a message', '发送消息'), lines: ['channel: #team', 'text: ' + L('The report is ready.', '报告写好了。')] };
  const add1 = { ...base, title: L('Add to the to-do list', '添加到待办清单'), lines: ['text: ' + L('Call the dentist', '给牙医打电话'), 'due: 2026-12-24'], todo: { do: 'add', text: L('Call the dentist', '给牙医打电话') } };
  const tick = { ...base, title: L('Tick off a to-do', '勾掉一项待办'), lines: ['id: 4821'], todo: { do: 'tick', text: L('Send Priya the offer', '把报价发给王芳') } };
  const removes = { ...base, connector: L('Calendar', '日历'), title: L('Delete an event', '删除日程'), lines: ['title: ' + L('Piano lesson', '钢琴课'), 'start: 2026-12-26T17:30'], removes: true };
  const longLines = { ...base, connector: 'Notion', title: L('Create a page with a long title about the move to the new office', '新建一个关于搬到新办公室的长标题页面'), lines: Array.from({ length: 9 }, (_, i) => `field ${i + 1}: ${L('the floor plan and the price for three years before Friday', '周五之前的平面图和三年的价格')}`), removes: true };
  const shown = (id, tool, more, note) => { const s = page(lang, more).take(tool); put(id, s, note); return s; };
  shown('do-send', send, {}, 'ask, one page');
  shown('do-add', add1, {}, 'a to-do to add, with a day');
  shown('do-tick', tick, {}, 'a to-do to tick off');
  shown('do-sample', { ...add1, connector: L('Demo tasks', '示例任务'), sample: true }, {}, 'made-up connection');
  shown('do-removes', removes, {}, 'takes something away');
  shown('do-long-value', { ...send, lines: ['channel: #team', 'text: ' + L('The report is ready and I have put the figures for all four quarters into the appendix, please read it before Friday so that we can send it to the board on Monday morning. '.repeat(3), '报告写好了，四个季度的数字都放在附录里了，请在周五之前看完，这样我们周一上午就可以发给董事会。'.repeat(3))] }, {}, 'does not fit the picture: words');
  {
    const s = shown('do-pages-1', longLines, {}, 'many pages: read on first');
    s.tools.down(); put('do-pages-2', s);
    for (let i = 0; i < 9; i++) s.tools.down(); put('do-pages-last', s, 'last page: now a tap does it');
  }
  const yes = async (id, tool, post, note) => { const s = page(lang, { post }).take(tool); for (let i = 0; i < 9; i++) s.tools.down(); await s.wait(); s.tools.tap(); await sleep(); await sleep(); put(id, s, note); return s; };
  await yes('do-busy', send, never, 'after the tap');
  {
    let s; const run = await holdTimers(async () => { s = await yes('do-busy-sent', send, never); });
    run(10000); put('do-slow', s, 'after 10 s');
    run(30000); await sleep(); put('do-no-answer', s, 'after 30 s');
  }
  await yes('do-done', send, async () => ({ ok: true }));
  await yes('do-done-added', add1, async () => ({ ok: true }));
  await yes('do-done-ticked', tick, async () => ({ ok: true }));
  await yes('do-done-added-long', { ...add1, todo: { do: 'add', text: L('Ask the landlord whether the lease of the old rooms can be ended three months early without paying for the whole of the last quarter, and what it would cost if not. '.repeat(2), '问房东旧办公室的租约能不能提前三个月结束而不用付整个最后一个季度的房租，如果不行要多少钱。'.repeat(3)) } }, async () => ({ ok: true }), 'very long to-do added');
  await yes('do-done-long', { ...send, title: `${longLines.title}. ${longLines.title}` }, async () => ({ ok: true }), 'done, a title too long for the picture: words');
  await yes('do-failed', send, async () => ({ ok: false, en: 'Slack did not answer. Nothing was sent. Try again in a moment, or do it in Slack itself.', zh: 'Slack 没有回应，什么都没有发送。请稍后再试，或者直接在 Slack 里操作。' }), 'refused, with why');
  await yes('do-lost', send, async () => { throw new Error('gone'); }, 'the post failed');
  {
    const s = page(lang, { post: async () => ({}) }).take(send); s.tools.close(); await sleep(); put('do-not', s, 'double tap: not done');
    const t = page(lang, { post: async () => ({}) }).take(add1); t.tools.close(); await sleep(); put('do-not-todo', t);
  }
}

// ------------------------------------------------------------------------------------------------ kept.js
async function kept(L, lang, put) {
  const offer = { kind: 'kept', do: 'keep', id: 'a1', text: L('I parked on level 3, row F', '车停在三层 F 排') };
  const longText = L('The quick notes from the meeting with the landlord: the lease runs until the end of March, the deposit comes back within six weeks if the rooms are painted white, and the keys go to the caretaker on the ground floor, who is there only on Mondays and Thursdays before noon. '.repeat(3), '和房东开会的记录：租约到三月底结束，房间刷成白色的话押金六周内退还，钥匙交给一楼的管理员，他只在周一和周四上午在。'.repeat(5));
  const at = BASE - 60000;
  const items = [{ id: 'n', at, kind: 'said', text: L('I parked on level 5', '车停在五层') }, { id: 'o', at: BASE - DAY, kind: 'said', text: L('I parked on level 3', '车停在三层') }, { id: 'p', at: BASE - 4 * DAY, kind: 'said', text: L('I parked behind the station', '车停在车站后面') }];
  const answer = { id: 'b', at: BASE - 21 * DAY, kind: 'answer', text: L('Bananas hold potassium, about 400 mg each.', '香蕉含钾，每根大约 400 毫克。'), question: L('What is in a banana?', '香蕉里有什么？') };
  const old = { id: 'y', at: BASE - 400 * DAY, kind: 'said', text: L('The door code is in the blue folder', '门禁密码在蓝色文件夹里') };
  const ok = async () => ({ ok: true });
  const make = (tool, more = {}) => page(lang, { post: ok, ...more }).take(tool);
  const yes = async (s) => { await s.wait(); s.tools.tap(); await sleep(); await sleep(); return s; };
  put('mem-keep', make(offer), 'ask');
  put('mem-keep-question', make({ ...offer, text: answer.text, question: answer.question }), 'keep an answer of the AI');
  put('mem-keep-medium', make({ ...offer, text: L('My car insurance is with Acme, the number is on the green card in the glove box, and it runs out in May.', '车险在某某保险公司，保单号在手套箱里的绿色卡片上，五月到期。') }), 'a few lines');
  {
    const s = make({ ...offer, text: longText });
    put('mem-keep-long-1', s, 'several pages');
    s.tools.down(); put('mem-keep-long-2', s);
    for (let i = 0; i < 9; i++) s.tools.down(); put('mem-keep-long-last', s);
  }
  put('mem-keep-busy', await yes(make(offer, { post: never })), 'after the tap');
  put('mem-kept', await yes(make(offer)), 'kept');
  put('mem-kept-task', await yes(make({ ...offer, text: L('Water the plants on Sunday', '周日给植物浇水'), task: true })), 'kept, but no reminder');
  put('mem-kept-long', await yes(make({ ...offer, text: longText })), 'kept, long');
  { const s = make(offer); s.tools.close(); await sleep(); put('mem-not-kept', s, 'double tap'); }
  { const s = await yes(make(offer)); s.tools.down(); await sleep(); await sleep(); put('mem-undone', s, 'down after kept'); }
  put('mem-over', await yes(make(offer, { post: async () => ({ ok: false, en: 'Keeping is switched off. Switch it on under My things on the computer.', zh: '记忆功能已关闭。请在电脑上的“我的内容”里打开。' }) })), 'the computer says why not');
  put('mem-failed', await yes(make(offer, { post: async () => { throw new Error(L('The computer does not answer.', '电脑没有回复。')); } })), 'the post failed: tap tries again');
  { let s; const run = await holdTimers(async () => { s = await yes(make(offer, { post: never })); }); run(10000); put('mem-slow', s, 'after 10 s'); }

  put('mem-show', make({ kind: 'kept', do: 'show', items: items.slice(0, 1) }), 'recall, one');
  {
    const s = make({ kind: 'kept', do: 'show', items: [...items, old] });
    put('mem-show-many', s, 'today, 1 of 4');
    s.tools.down(); put('mem-show-yesterday', s);
    s.tools.down(); put('mem-show-weekday', s);
    s.tools.down(); put('mem-show-last-year', s);
  }
  put('mem-show-answer', make({ kind: 'kept', do: 'show', items: [answer] }), 'an answer of the AI, older date');
  put('mem-show-ask', make({ kind: 'kept', do: 'show', items: items.slice(0, 2), ask: L('Where did I park?', '我把车停在哪里了？') }), 'tap asks the AI');
  put('mem-show-ask-busy', await yes(make({ kind: 'kept', do: 'show', items: items.slice(0, 2), ask: 'x' }, { post: never })));
  put('mem-show-long', make({ kind: 'kept', do: 'show', items: [{ ...old, text: longText }, items[0]] }), 'a long one, pages');
  put('mem-none', make({ kind: 'kept', do: 'show', items: [], ask: L('What did I tell you about France?', '关于法国我说过什么？') }), 'nothing kept');
  put('mem-none-busy', await yes(make({ kind: 'kept', do: 'show', items: [], ask: 'x' }, { post: never })));

  const forget = { kind: 'kept', do: 'forget', items: items.slice(0, 1) };
  put('mem-forget', make(forget), 'ask');
  put('mem-forget-many', make({ ...forget, items }), 'which of three');
  put('mem-forget-long', make({ ...forget, items: [{ ...old, text: longText }] }));
  put('mem-forget-busy', await yes(make(forget, { post: never })));
  put('mem-forgotten', await yes(make(forget)));
  { const s = make(forget); s.tools.close(); await sleep(); put('mem-stays', s, 'double tap: stays kept'); }
  put('mem-forget-over', await yes(make(forget, { post: async () => ({ ok: false, en: 'That one is not there any more.', zh: '那一条已经不在了。' }) })));
}

// ------------------------------------------------------------------------------------------------ plug.js
async function plug(L, lang, put, add) {
  const base = { kind: 'plug', ticket: 't', name: '', question: '' };
  const q = L('What is on my to-do list?', '我的待办清单上有什么？');
  const long = L('What is on my calendar tomorrow afternoon after the meeting with the landlord, and is there an hour left to call the dentist before the practice closes? ', '明天下午和房东开完会之后我的日历上还有什么安排，在牙科诊所关门之前有没有一个小时可以打电话预约？').repeat(2);
  let state = { state: 'waiting' }, shownNotes = '';                  // what the first screen shows: a swipe down opens its line
  const make = (tool) => page(lang, { get: async () => state, post: async () => ({ ok: true }), current: () => shownNotes }).take({ ...base, ...tool });
  const tapped = async (tool) => { const s = make(tool); await s.wait(); s.tools.tap(); await sleep(); return s; };
  const home = (id, s, note) => add(id, lang, { picture: homePicture({ lang, time: L('2:00 PM', '下午2:00'), notes: s.tools.notes, words: '' }) }, note);
  put('plug-todos', make({ what: 'todos', question: q }), 'no to-do list, question kept');
  put('plug-calendar', make({ what: 'calendar', question: long }), 'no calendar, very long question');
  put('plug-service', make({ what: 'service', name: 'Todoist' }), '"connect Todoist", no question');
  put('plug-service-long', make({ what: 'service', name: L('Company Project Management Suite', '公司项目管理与协作平台服务') }), 'long name');
  put('plug-sample', make({ what: 'service', name: 'Sample', question: q }));
  put('plug-calendar-noq', make({ what: 'calendar' }));
  const look = async (s, next) => { state = next; await s.later(3000); await sleep(); state = { state: 'waiting' }; };
  { const s = make({ what: 'todos', question: q }); await look(s, { state: 'waiting', other: { kind: 'calendar' } }); put('plug-other-calendar', s, 'the calendar got connected, the list not yet'); }
  {
    const s = await tapped({ what: 'todos', question: q });
    put('plug-shown', s, 'after the tap');
    await look(s, { state: 'waiting', other: { kind: 'service', name: 'Notion' } }); put('plug-shown-other', s);
    s.tools.away(); home('plug-home-waiting', s, 'first screen: the waiting question');
    state = { state: 'connected', name: 'Todoist' };
    await s.later(11000); await sleep(); home('plug-home-news', s, 'first screen: the news');
    shownNotes = s.tools.note; s.tools.down(); put('plug-connected-from-home', s, 'opened from the first screen');
  }
  { const s = await tapped({ what: 'calendar', question: q }); s.tools.away(); home('plug-home-calendar', s, 'first screen: waiting for a calendar'); }
  { const s = await tapped({ what: 'service', name: 'Todoist' }); s.tools.away(); home('plug-home-service', s); }
  {
    const s = await tapped({ what: 'calendar', question: long });
    await look(s, { state: 'connected', name: 'Sample' });
    put('plug-connecting', s, 'first moment: the plug half closed');
    await s.later(1000); put('plug-connected-calendar', s, 'calendar connected, long question');
  }
  { const s = make({ what: 'service', name: 'Todoist' }); await look(s, { state: 'connected', name: 'Todoist' }); await s.later(1000); put('plug-connected-noq', s, 'closes by itself'); }
  { const s = await tapped({ what: 'todos', question: q }); await look(s, { state: 'connected', name: 'Todoist' }); await s.later(1000); put('plug-connected', s); }
  { const s = await tapped({ what: 'todos', question: q }); await look(s, { state: 'late', name: 'Todoist' }); await s.later(1000); put('plug-late', s, 'connected too late'); }
}

// ------------------------------------------------------------------------------------------------ slots.js
async function slots(L, lang, put) {
  const h = (a, b = 0) => a * 60 + b;
  const slot = (day, time, minute, about, busy, more = {}) => ({ title: L('An hour, 9 to 6', '一小时，9点到18点'), day, time, about, window: [h(9), h(18)], at: [minute, minute + 60], busy, ...more });
  const list = [
    slot(L('Today', '今天'), '3:00 PM', h(15), L('Wednesday 23 December', '12月23日星期三'), [[h(9), h(11)], [h(13), h(14, 30)], [h(16, 30), h(18)]]),
    slot(L('Tomorrow', '明天'), '10:00 AM', h(10), L('Thursday 24 December, all day: Bins go out, Sam is away, Public holiday', '12月24日星期四，全天：倒垃圾，小明外出，公众假期'), [[h(9), h(9, 45)], [h(12), h(13)]]),
    slot(L('Mon', '周一'), '11:30 AM', h(11, 30), L('Monday 28 December', '12月28日星期一'), []),
    slot(L('Tue', '周二'), '9:00 AM', h(9), L('Tuesday 29 December', '12月29日星期二'), [[h(10), h(17)]]),
    slot(L('14 Jan', '1月14日'), '12:30 PM', h(12, 30), L('Thursday 14 January', '1月14日星期四'), [[h(9), h(12)]]),
  ];
  const tool = (more) => ({ kind: 'slots', title: '', slots: [], big: '', under: '', notes: '', ...more });
  const shown = (id, more, note) => { const s = page(lang).take(tool(more)); put(id, s, note); return s; };
  shown('free-one', { slots: list.slice(0, 1) }, 'one time');
  shown('free-three', { slots: list.slice(0, 3) }, 'three, first chosen');
  {
    const s = shown('free-five', { slots: list, notes: L('Without Friday. No free hour, so half an hour.', '不含周五。没有一小时的空档，先看半小时。') }, 'five, with notes');
    s.tools.down(); put('free-five-2', s, 'second chosen, long all-day line');
    s.tools.down(); s.tools.down(); put('free-five-4', s, 'second group of three');
    s.tools.down(); put('free-five-last', s, 'last one');
  }
  shown('free-sample', { slots: list.slice(0, 2).map((x) => ({ ...x, title: L('Sample: Half an hour, 9 to 6', '示例：半小时，9点到18点') })), notes: L('Work and Family did not answer, so check first.', '“工作”和“家庭”没有回应，请先核对。') }, 'sample calendar, silent calendars');
  shown('free-none', { big: L('No hour free this week', '这周没有一小时的空档'), under: L('Longest gap: 45 min, tomorrow 3:00 PM', '最长的空档：45分钟，明天 15:00') }, 'nothing free');
  shown('free-empty', { big: L('Nothing in your calendar tomorrow. Any time works.', '明天日历上没有安排，什么时候都行。') });
  shown('free-over', { big: L('No working hours are left today.', '今天没有剩下的工作时间了。'), under: L('Say: and next week?', '可以说：那下周呢？') });
  shown('free-none-long', { big: L('Sample: No two hours free between now and the end of next week', '示例：从现在到下周末没有两小时的空档'), under: L('Longest gap: 1 h 45 min, tomorrow 3:00 PM', '最长的空档：1小时45分钟，明天 15:00'), notes: L('Family calendar did not answer, so check first. As of yesterday 11:00 PM. Only two weeks were looked at. Only your own calendar was looked at.', '“家庭”没有回应，请先核对。截至昨天 23:00。只看了两周。只看了你自己的日历。') }, 'all notes');
  shown('free-part', { big: L('Not all of your calendar could be read.', '日历没有全部读到。') });
}

// ------------------------------------------------------------------------------------------------ brief.js
async function brief(L, lang, put) {
  const item = (icon, row, line, head, text, more = {}) => ({ icon, row, line, head, text, ...more });
  const meet = item('calendar', L('Calendar', '日历'), L('today 2:12 PM, Coffee with Priya', '今天 14:12，和王芳喝咖啡'), L('In your calendar, today 2:12 PM', '在你的日历里，今天 14:12'), L('Coffee with Priya\nCorner Cafe', '和王芳喝咖啡\n街角咖啡馆'), { top: true });
  const todo = item('check', L('To-do', '待办'), L('Send Priya the offer', '把报价发给王芳'), L('On your to-do list, was due 18 Dec', '在待办清单上，12月18日已到期'), L('Send Priya the offer', '把报价发给王芳'));
  const note = item('pin', L('Note', '笔记'), L('Priya prefers oat milk', '王芳喜欢燕麦奶'), L('You noted on 2 Dec', '你12月2日记下'), L('Priya prefers oat milk', '王芳喜欢燕麦奶'));
  const paper = item('list', L('Paper', '文件'), L('Priya Shah leads the move to the new office', '王芳负责搬到新办公室'), L('Office plan, page 3', '办公室计划，第 3 页'), L('Priya Shah leads the move to the new office and signs for the movers.', '王芳负责搬到新办公室，并为搬家公司签字。'));
  const longNote = item('pin', L('Note', '笔记'), L('Priya said that the team was late with the figures and that she would rather move the meeting', '王芳说团队的数字交晚了，她宁愿把会议推迟'), L('You noted yesterday', '你昨天记下'), L('Priya said that the team was late with the figures and that she would rather move the meeting than talk about half of them. '.repeat(5), '王芳说团队的数字交晚了，她宁愿把会议推迟，也不想只讨论一半的数字。'.repeat(8)));
  const sub = L('today 2:12 PM, Coffee with Priya, Corner Cafe', '今天 14:12，和王芳喝咖啡，街角咖啡馆');
  const v = (more) => ({ kind: 'brief', id: 'b1', done: true, title: 'Priya', big: '', under: '', notes: '', sub, live: L(`in ${HOLE} min, Coffee with Priya, Corner Cafe`, `${HOLE}分钟后，和王芳喝咖啡，街角咖啡馆`), on: L('now, Coffee with Priya, Corner Cafe', '正在进行，和王芳喝咖啡，街角咖啡馆'), startsIn: 12 * 60000, items: [meet, todo, note, paper], rows: [1, 2, 3], more: '', ...more });
  const shown = (id, more, noteText, pageMore) => { const s = page(lang, pageMore).take(v(more)); put(id, s, noteText); return s; };
  {
    const s = shown('brief-full', { more: L('+4 more', '还有4条'), notes: L('Sample: this is made up.', '示例：内容是虚构的。') }, 'minutes ring, three rows, more, notes');
    s.tools.down(); put('brief-find-meet', s, 'first find, short text large');
    s.tools.down(); put('brief-find-todo', s);
    s.tools.down(); s.tools.down(); put('brief-find-paper', s, 'last find');
  }
  shown('brief-no-time', { startsIn: undefined, sub: L('Fri, Coffee with Priya', '周五，和王芳喝咖啡') }, 'more than an hour off: no ring');
  shown('brief-now', { startsIn: -1000 }, 'begun: "now"');
  shown('brief-no-meeting', { sub: '', live: '', on: '', startsIn: undefined, items: [todo, note, paper], rows: [0, 1, 2] }, 'nothing in the calendar');
  shown('brief-long', { title: L('Quarterly planning with Priya and the whole Berlin design team', '和王芳以及整个柏林设计团队的季度规划讨论会议'), sub: L('today 2:12 PM, Quarterly planning with Priya and the whole Berlin design team, Meeting room 4 on the third floor', '今天 14:12，和王芳以及整个柏林设计团队的季度规划讨论会议，三层四号会议室'), items: [meet, { ...todo, line: longNote.line }, longNote, { ...paper, line: longNote.line }], more: L('+17 more', '还有17条'), notes: L('Still looking: papers. Calendar did not answer. Notes need the encrypted way.', '还在查：文件。日历没有回应。笔记需要加密连接。') }, 'everything long');
  {
    const s = shown('brief-long-note', { items: [longNote], rows: [0], sub: '', startsIn: undefined }, 'one long note');
    s.tools.down(); put('brief-find-long-1', s, 'goes on'); s.tools.down(); put('brief-find-long-2', s);
  }
  shown('brief-large', { items: [meet], rows: [] }, 'only a meeting: large, with ring');
  shown('brief-large-later', { items: [{ ...meet, text: L('Coffee with Priya', '和王芳喝咖啡') }], rows: [], startsIn: undefined, sub: L('tomorrow 2:00 PM', '明天 14:00'), title: L('Coffee with Priya', '和王芳喝咖啡'), notes: L('Sample: this is made up.', '示例：内容是虚构的。') }, '"Brief me": only the next meeting, later');
  const planning = L('Quarterly planning with Priya and the whole Berlin design team', '和王芳以及整个柏林设计团队的季度规划讨论会议');
  shown('brief-large-long', { items: [{ ...meet, text: planning }], rows: [], title: planning, sub: L('today 2:12 PM, Meeting room 4 on the third floor', '今天 14:12，三层四号会议室'), notes: L('Not all of your calendar could be read. Calendar as of 9:00 AM.', '日历没有全部读到。日历截至 09:00。') }, 'long meeting title, large');
  shown('brief-nothing', { big: L('Nothing here about Zorro', '这里没有关于佐罗的内容'), under: L('Searched: calendar, to-do list, notes, papers', '查过：日历、待办清单、笔记、文件'), title: 'Zorro', items: [], rows: [], sub: '' }, 'nothing found');
  shown('brief-hint', { big: L('Connect your calendar, or say: remember that ...', '请先连接日历，或者说：记住……'), items: [], rows: [], sub: '', notes: L('Sample: this is made up.', '示例：内容是虚构的。') }, 'nothing to look in');
  shown('brief-next-none', { big: L('Nothing in your calendar until Fri 26 Feb: Annual review.', '到2月26日的“年度回顾”之前没有安排。'), items: [], rows: [], sub: '' });
  shown('brief-looking', { done: false, items: [todo], rows: [0], sub: '', startsIn: undefined, notes: L('Still looking: calendar', '还在查：日历') }, 'still looking', { get: never });
  {
    const s = page(lang, { get: async () => ({ gone: true }) }).take(v({ done: false, items: [todo, note], rows: [0, 1], notes: L('Still looking: calendar', '还在查：日历'), sub: '', startsIn: undefined }));
    await s.later(1000); await sleep(); put('brief-lost', s, 'the rest could not be fetched');
  }
}
