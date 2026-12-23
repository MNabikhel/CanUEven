// Running an own app (glasses/app.js), building one (builder.js), the list of apps (shelf.js), the pictures of the
// apps that came along, answers from papers (papers.js) and "look at this" (photo.js). privacy.js draws nothing on
// the glasses: its sentences are for the computer and the phone.
import { makeScreen } from '../capture.mjs';
import { homePicture } from '../../../glasses/voice.js';
import { questionShapes } from '../../../glassapps/question.mjs';

const later = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0)); };
const APPS = ['day-board', 'draw-this', 'fair-talk', 'focus-tree', 'friend-sky', 'habits', 'last-time', 'look-up', 'meeting-pilot', 'mind-reader', 'my-week', 'next-meeting', 'promises', 'ready-together', 'score', 'spin-it', 'three-cards', 'two-hour-plan', 'work-bars'];
const get = async (url) => (await fetch(url)).json();

/** A drawn screen painted at once: a tool's draw() reads what the tool holds at the moment it is asked. */
const now = (drawn) => ({ ...drawn, pictures: drawn.pictures.map((p) => { const made = p.draw(); return { ...p, draw: () => made }; }) });
/** A screen with a clock the scene can move. */
function rig(more = {}) {
  const c = { t: 1_000_000 };
  let last = null;
  // capture.mjs takes the sixth argument for the voice; a tool hands it over as the fifth (glasses/index.js)
  const draw = (text, full = true, picture = null, drawn = null, voice = null) => {
    last = voice ? { text, voice } : picture ? { text, picture: { ...picture } } : drawn ? { text, drawn: now(drawn) } : { text, full };
  };
  const s = makeScreen({ now: () => c.t, draw, ...more });
  s.frame = () => last;
  s.pass = (ms) => { c.t += ms; };
  return s;
}

export default async function ({ add }) {
  globalThis.Buffer ??= { byteLength: (s) => new TextEncoder().encode(s).length };
  const { layout, under, linesOf, oneLine, exact } = await import('../../../glassapps/screen.mjs');
  const source = await (await fetch('/glassapps/runner.mjs')).text();
  const { OFF } = await import('../../../features/off.mjs');
  const RUN = new Function('OFF', `return ${source.slice(source.indexOf('const WORDS = {') + 14, source.indexOf('\nconst fill ='))}`.trim().replace(/;$/, ''))(OFF);
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

  const about = {}, samples = {};
  for (const id of APPS) { about[id] = await get(`/glassapps/included/${id}/about.json`); samples[id] = await get(`/glassapps/included/${id}/sample.json`); }
  const named = (id, lang) => (lang === 'en' ? { id, name: about[id].name, about: about[id].about } : { id, name: about[id].zh?.name ?? about[id].name, about: about[id].zh?.about ?? about[id].about });

  // ---- the pictures of every app that came along ----
  for (const id of APPS) {
    for (const lang of ['en', 'zh']) {
      const s = rig(), p = samples[id][lang];
      s.tools.take({ kind: 'app', do: 'run', lang, app: named(id, lang), view: { id: 's', n: 1, lines: [p.words ?? ''], picture: { shapes: p.shapes, bottom: under(p.bottom, RUN[lang].close), words: p.words } } });
      add(`app-${id}`, lang, s.frame(), 'the app, with made-up data');
    }
  }

  for (const lang of ['en', 'zh']) {
    const en = lang === 'en', w = RUN[lang], L = (a, b) => (en ? a : b);
    const app = { id: 'x', name: L('Water Count', '喝水记录'), about: L('Counts your glasses of water.', '记下你喝了几杯水。') };
    const longName = L('Quarterly Planning And Review Board For The Whole Team', '全团队季度计划与复盘进度总览看板应用程序');
    const run = (view, over = {}, more = {}) => { const s = rig(more); s.tools.take({ kind: 'app', do: 'run', lang, app, view: { id: 's', n: 1, ...view }, ...over }); return s; };
    const lines = (screen, opts = {}) => layout(screen, { name: app.name, close: w.close, more: w.more, ...opts }).lines;

    // ---- an app in lines ----
    { const s = rig({ post: () => new Promise(() => {}) }); s.tools.take({ kind: 'app', do: 'run', lang, app }); add('run-opening', lang, s.frame()); }
    add('run-lines', lang, run({ lines: lines({ top: L('Water Count   today', '喝水记录   今天'), body: L('4 of 8 glasses\n\nLast one at 14:05', '8 杯喝了 4 杯\n\n上一杯 14:05'), bottom: L('Tap: add one   Swipe: more', '轻点：加一杯   滑动：更多') }) }).frame());
    const longBody = L('Ask the landlord about the leak under the sink, then buy milk, eggs, bread and coffee beans on the way home. '.repeat(5), '问房东水槽下面漏水的事，回家路上买牛奶、鸡蛋、面包和咖啡豆。'.repeat(9));
    add('run-lines-long', lang, run({ lines: lines({ top: longName, body: longBody, bottom: null }) }).frame(), 'long name, first of several pages');
    add('run-lines-long-keys', lang, run({ lines: lines({ top: longName, body: longBody, bottom: L('Tap: mark it as done   Swipe: next one   Hold: something else entirely', '轻点：标记为已经完成   滑动：看下一个项目   按住：做另一件完全不同的事') }) }).frame(), 'very long touches line');
    add('run-lines-sample', lang, run({ lines: lines({ top: L('My Week', '我的一周'), body: L('Mon  Design review 10:00\nTue  Free', '周一  设计评审 10:00\n周二  有空'), bottom: null }, { tag: w.sample, mark: L('(not from Work IQ)', '（未使用 Work IQ）') }) }).frame(), 'sample data and a mark');
    add('run-nothing', lang, run({ lines: lines({ top: null, body: w.nothing, bottom: null }) }).frame());

    // ---- the runner's own screens over an app: questions, listening, problems ----
    add('run-moment', lang, run({ lines: lines({ top: app.name, body: w.moment, bottom: null }) }).frame(), 'stuck');
    add('run-voice-thinking', lang, run({ lines: [w.moment], voice: { on: false, text: '', bottom: w.moment } }).frame());
    add('run-voice-listening', lang, run({ lines: [w.hearing], voice: { on: true, text: L('Say what you drank.', '说说你喝了什么。'), bottom: w.hearing }, hear: 'h' }, {}, { hear: () => new Promise(() => {}) }).frame());
    add('run-voice-listening-long', lang, run({ lines: [w.hearing], voice: { on: true, text: linesOf(longBody).slice(0, 4).join('\n'), bottom: w.hearing }, hear: 'h' }, {}, { hear: () => new Promise(() => {}) }).frame());
    add('run-speak', lang, run({ lines: lines({ top: app.name, body: fill(w.listens, { app: app.name }), bottom: w.speak }), asks: true }).frame());
    add('run-typing', lang, run({ lines: lines({ top: app.name, body: [...linesOf(fill(w.listens, { app: app.name })), '', w.typing], bottom: w.typingKeys }), asks: true }).frame());
    add('run-pick', lang, run({ lines: layout({ top: fill(w.which, { app: app.name }), body: [`> ${L('Work calendar', '工作日历')}`, `  ${L('Family', '家庭')}`], bottom: w.pick }, { follow: true }).lines, asks: true }).frame(), 'which calendar');
    const ask = (head, body, foot, icon) => {
      const hl = linesOf(head).slice(0, 3), pages = []; const all = linesOf(body.map(exact));
      for (let i = 0; i < all.length; i += 8 - hl.length) pages.push(all.slice(i, i + 8 - hl.length));
      const last = pages.length === 1, count = last ? '' : `1/${pages.length}   `, d = pages[0];
      const view = { lines: [...hl, ...(d.length + hl.length < 8 ? [''] : []), ...d, ...(d.length + hl.length < 7 ? [''] : []), `${count}${last ? foot : w.rest}`], asks: true };
      const shapes = icon ? questionShapes({ icon, head: exact(head), body: body.filter(Boolean).map(exact) }) : null;
      return { ...view, ...(shapes ? { picture: { shapes, bottom: foot, words: [head, ...body].join(' ') } } : {}) };
    };
    const myWeek = named('my-week', lang).name;
    add('run-allow-picture', lang, run(ask(fill(w.lookIn, { app: myWeek, what: w.calendar }), [fill(w.calledCalendar, { name: L('Work', '工作') }), '', w.reads], w.allow, 'calendar')).frame(), 'first look needs a yes');
    add('run-allow-pages', lang, run(ask(fill(w.lookIn, { app: myWeek, what: w.todos }), [fill(w.why, { why: L('to put your to-dos into the free hours of your week, sorted by what is due first', '把你的待办事项按到期先后放进一周的空闲时间里') }), fill(w.calledTodos, { name: L('Tasks', '任务') }), '', w.reads, w.changes, fill(w.passes, { others: L('Weather Service, Team Chat, Notes', '天气服务、团队聊天、笔记') })], w.allow, '')).frame(), 'too much for a picture');
    add('run-change', lang, run(ask(fill(w.addTodo, { app: myWeek, where: L('Tasks', '任务') }), [L('Buy milk', '买牛奶'), fill(w.due, { day: L('Friday 25 December', '12月25日星期五') })], w.does, '')).frame());
    add('run-remove', lang, run(ask(fill(w.removes, { app: myWeek, where: L('Work calendar', '工作日历') }), [L('Delete event', '删除日程'), L('Design review with the whole team, Friday 10:00 to 11:30, room 4', '全团队设计评审，周五 10:00 到 11:30，4 号会议室')], w.does, '')).frame());
    for (const [id, text, soft] of [['slow', w.slow], ['bug', w.bug], ['slip', w.slip, true], ['not-saved', w.notSaved, true], ['held', w.held], ['late', w.late, true], ['no-model', w.noModel, true], ['not-connected', fill(w.notConnected, { app: myWeek, what: 'calendar' })], ['cloud', fill(w.cloud, { app: myWeek })], ['stays', fill(w.stays, { app: myWeek })]]) add(`run-problem-${id}`, lang, run({ lines: lines({ top: app.name, body: text, bottom: soft ? w.on : w.again }) }).frame());
    add('run-sealed', lang, run({ lines: lines({ top: app.name, body: w.sealed, bottom: null }) }).frame());

    // ---- a picture, and how to leave it ----
    const p = samples['last-time'][lang];
    const pic = (bottom) => ({ lines: [p.words ?? ''], picture: { shapes: p.shapes, bottom, words: p.words } });
    add('run-picture-newcomer', lang, run(pic(under(p.bottom, w.close)), {}, { closing: { known: () => false, done() {} } }).frame(), 'until a double tap was used twice');
    add('run-picture-sample-tag', lang, run(pic(under(p.bottom, w.close, w.sample))).frame(), 'sample data');

    // ---- the computer is gone ----
    { const s = rig({ post: async () => { throw new Error(L('That app is not there any more. It may have been deleted on the computer while the glasses still showed it.', '')); } }); s.tools.take({ kind: 'app', do: 'run', lang, app }); await later(); s.tools.tick(); add('failed-open', lang, s.frame(), L('the computer says why', '')); }
    { const s = run({ lines: lines({ top: app.name, body: 'x', bottom: null }) }, {}, { get: async () => { throw new Error(''); } }); s.tools.tick(); await later(); s.pass(4000); s.tools.tick(); await later(); s.tools.tick(); add('failed-gone', lang, s.frame(), 'no answer twice'); }

    // ---- a visit: done without opening the app ----
    const visitApp = named('last-time', lang);
    const said = L('Watered the plants, just now. The one before was 3 days ago.', '刚刚浇了花。上一次是 3 天前。');
    const vlines = (bottom) => ({ lines: layout({ top: visitApp.name, body: said, bottom }, { close: w.close }).lines });
    const vpic = (bottom) => ({ ...vlines(bottom), picture: { shapes: p.shapes, bottom: under(bottom, w.close), words: p.words } });
    const visit = (view, over = {}, more = {}) => { const s = rig(more); s.tools.take({ kind: 'app', do: 'visit', lang, app: visitApp, view, ticket: 't', ...over }); return s; };
    add('visit-lines', lang, visit(vlines(w.visit)).frame());
    add('visit-picture', lang, visit(vpic(w.visit)).frame());
    add('visit-look', lang, visit(vpic(w.visitLook)).frame(), 'only asked, nothing changed');
    add('visit-asks', lang, visit(vpic(w.visitAsk), { asks: true }).frame(), 'takes something away');
    add('visit-asks-lines', lang, visit({ lines: layout({ top: visitApp.name, body: fill(L('{app}: this takes something away, so nothing is changed yet. Tap to do it.', '“{app}”：这会删掉一些内容，所以还没有改动。轻点才执行。'), { app: visitApp.name }), bottom: w.visitAsk }, {}).lines }, { asks: true }).frame());
    for (const [id, view] of [['visit-busy-lines', vlines(w.visit)], ['visit-busy-picture', vpic(w.visit)]]) { const s = visit(view, {}, { post: () => new Promise(() => {}) }); s.pass(1000); s.tools.up(); add(id, lang, s.frame(), 'undo on its way'); }
    { const s = visit(vpic(w.visit), {}, { post: async () => ({ ok: true, view: vpic(w.takenBack) }) }); s.pass(1000); s.tools.up(); await later(); add('visit-undone', lang, s.frame()); }
    { const s = visit(vlines(w.visit), {}, { post: async () => ({ ok: false }) }); s.pass(1000); s.tools.up(); await later(); add('visit-not-undone', lang, s.frame()); }

    // ---- ready, delete, put away, reminder ----
    const simple = (tool, more = {}) => { const s = rig(more); s.tools.take({ kind: 'app', lang, ...tool }); return s; };
    add('ready', lang, simple({ do: 'ready', app }).frame(), 'built on the computer');
    add('ready-long', lang, simple({ do: 'ready', app: { ...app, name: longName, about: longBody } }).frame());
    for (const [id, inc, name] of [['delete', false, app.name], ['delete-long', false, longName], ['put-away', true, named('look-up', lang).name]]) {
      const s = simple({ do: 'delete', ticket: 't', name, included: inc }, { post: () => new Promise(() => {}) });
      add(id, lang, s.frame());
      s.pass(1000); s.tools.tap(); await later(); add(`${id}-busy`, lang, s.frame());
    }
    for (const [id, inc, answer, act] of [['deleted', false, { ok: true }, 'tap'], ['put-away-done', true, { ok: true }, 'tap'], ['delete-late', false, { ok: false }, 'tap'], ['delete-kept', false, null, 'close']]) {
      const s = simple({ do: 'delete', ticket: 't', name: app.name, included: inc }, { post: async () => answer });
      s.pass(1000); s.tools[act](); await later(); add(id, lang, s.frame());
    }
    for (const [id, name, text] of [['reminder', app.name, L('Time for a glass of water.', '该喝一杯水了。')], ['reminder-long', longName, longBody]]) {
      const s = rig({ get: async () => ({ reminders: [{ id: 'r', at: 0, app: 'x', text: { name, text, lang } }] }) });
      s.tools.tick(); await later(); s.tools.tick(); add(id, lang, s.frame());
    }

    // ---- the line an app leaves on the first screen ----
    { const s = rig({ get: async () => ({ reminders: [], home: { app: 'focus-tree', name: named('focus-tree', lang).name, lang, text: L('until 15:12, then a break of 5 minutes', '到 15:12，然后休息 5 分钟'), until: 0 } }) }); s.tools.tick(); await later();
      add('home-app-line', lang, { picture: homePicture({ lang, time: '14:47', notes: s.tools.notes, words: '' }) }, 'what an app leaves on the first screen'); }

    // ---- the list of apps ----
    const entry = (id, more = {}) => ({ ...named(id, lang), ...more });
    const list = (apps, over = {}) => { const s = rig({ post: () => new Promise(() => {}) }); s.tools.take({ kind: 'app', do: 'list', lang, apps, note: '', ...over }); return s; };
    const few = [entry('look-up', { used: 1 }), entry('last-time'), entry('my-week'), entry('score', { fun: true })];
    const all = [...APPS.map((id) => entry(id, { fun: ['draw-this', 'mind-reader', 'spin-it', 'three-cards', 'score', 'ready-together'].includes(id) || Boolean(about[id].fun), ...(id === 'habits' ? { used: 1 } : id === 'score' ? { used: 2 } : id === 'look-up' ? { used: 3 } : {}) })),
      { id: 'mine1', name: app.name, about: app.about, own: true }, { id: 'mine2', name: longName, about: longBody.slice(0, 160), own: true }];
    add('list-few', lang, list(few).frame());
    { const s = list(few); s.tools.down(); add('list-few-2', lang, s.frame()); }
    add('list-one', lang, list([entry('look-up')]).frame());
    add('list-one-fun', lang, list([entry('score', { fun: true })]).frame(), 'the head says it is for fun');
    add('list-long', lang, list([{ ...app, name: longName, about: longBody.slice(0, 200) }, entry('last-time'), { id: 'n', name: L('No About', '没有说明'), about: '' }]).frame(), 'long name and about');
    add('list-front', lang, list(all).frame(), 'many apps: last used, then groups');
    add('list-front-nothing-used', lang, list(all.map(({ used, ...a }) => a)).frame());
    for (const [i, group] of ['yours', 'work', 'day', 'friends'].entries()) {
      const s = list(all); for (let k = 0; k < 3 + i; k++) s.tools.down();
      add(`list-on-${group}`, lang, s.frame(), 'a group chosen on the front');
      s.pass(1000); s.tools.tap(); add(`list-group-${group}`, lang, s.frame(), 'inside the group');
      if (group === 'day') { for (let k = 0; k < 9; k++) s.tools.down(); add('list-group-day-low', lang, s.frame()); }
    }
    add('list-none-found', lang, list(few, { note: L('There is no app called "weather station".', '没有叫“气象站”的应用。') }).frame());
    add('list-did-you-mean', lang, list([entry('look-up')], { note: L('Did you mean this?', '是这个吗？') }).frame());
    const which = [entry('last-time', { ticket: 'a' }), entry('habits', { ticket: 'b' })];
    add('which-one', lang, list(which, { note: L('Which one?', '是哪一个？') }).frame());
    { const s = list(which, { note: L('Which one?', '是哪一个？') }); s.pass(1000); s.tools.tap(); await later(); add('which-one-busy', lang, s.frame()); }
    add('list-words-only', lang, { text: list(few).frame().drawn.words.join('\n') }, 'the same where no pictures can be');
    add('list-front-words-only', lang, { text: list(all).frame().drawn.words.join('\n') }, 'the same where no pictures can be');

    // ---- building an app ----
    const wish = L('an app that counts my push-ups and keeps the best day', '一个数俯卧撑并记下最好成绩的应用');
    const longWish = L('an app that tracks how long I work on every project, shows it as bars for the week, reminds me to take a break every hour and tells me when I have done more than eight hours in one day', '一个记录我在每个项目上花了多少时间的应用，用条形图显示一周的情况，每小时提醒我休息一下，一天工作超过八小时的时候告诉我');
    const offer = (text, post) => { const s = rig({ post }); s.tools.take({ kind: 'builder', do: 'offer', ticket: 't', wish: text, ask: text, lang }); return s; };
    add('offer', lang, offer(wish).frame());
    add('offer-long', lang, offer(longWish).frame());
    { const s = offer(wish, () => new Promise(() => {})); s.pass(1000); s.tools.tap(); await later(); add('offer-starting', lang, s.frame()); }
    { const s = offer(wish, async () => ({ late: true })); s.pass(1000); s.tools.tap(); await later(); add('offer-late', lang, s.frame()); }

    const build = async (news, { change = false, secs = 0, post = async () => ({}) } = {}) => {
      const s = rig({ get: async () => news, post });
      s.tools.take({ kind: 'builder', do: 'watch', id: 'b', lang, change });
      await later(); s.pass(secs * 1000); s.tools.tick(); await later(); return s;
    };
    for (const [id, news, opts] of [
      ['build-waiting', { state: 'building', step: 'waiting', request: wish }, {}],
      ['build-writing', { state: 'building', step: 'writing', request: wish, written: 1800 }, { secs: 25 }],
      ['build-trying', { state: 'building', step: 'trying', request: wish }, { secs: 65 }],
      ['build-fixing', { state: 'building', step: 'fixing', request: longWish }, { secs: 190 }],
      ['build-changing', { state: 'building', step: 'writing', request: L('make the numbers bigger', '把数字改大一点'), written: 800, change: true }, { change: true, secs: 5 }],
      ['build-cloud', { state: 'building', step: 'writing', request: longWish, to: L('Anthropic', 'Anthropic'), written: 4000 }, { secs: 3700 }],
    ]) { const s = await build(news, opts); add(id, lang, s.frame()); }
    { const s = await build({ state: 'building', step: 'writing', request: wish, to: 'Anthropic' }, { secs: 20 }); const f = s.frame(); add('build-words-only', lang, { text: f.picture.words }, 'where no pictures'); }
    { const s = await build({ state: 'building', step: 'writing', request: wish }, { secs: 20 }); s.tools.away(); add('home-build-note', lang, { picture: homePicture({ lang, time: '14:47', notes: s.tools.notes, words: '' }) }, 'first screen while it builds'); }
    add('ask-question', lang, (await build({ state: 'asking', question: L('Should the count start again every day, or go on for the whole week?', '每天重新开始计数，还是整个星期一直累计？') })).frame());
    add('ask-question-open', lang, (await build({ state: 'asking', open: true, question: L('What should it do?', '它应该做什么？') })).frame());
    add('ask-question-long', lang, (await build({ state: 'asking', question: longWish + (en ? '? Which of these matters most to you, and should the others be left out?' : '？这些里面哪个对你最重要，其他的要不要去掉？') })).frame());
    const first = (id) => ({ shapes: samples[id][lang].shapes, bottom: samples[id][lang].bottom });
    for (const [id, news, opts] of [
      ['built', { state: 'ready', name: app.name, first: first('habits') }, {}],
      ['built-long-name', { state: 'ready', name: longName, first: first('work-bars') }, {}],
      ['built-hint', { state: 'ready', name: app.name, first: first('score'), hint: true }, {}],
      ['changed-picture', { state: 'ready', name: app.name, change: true, first: first('look-up') }, {}],
      ['built-lines', { state: 'ready', name: app.name }, {}],
      ['built-lines-hint', { state: 'ready', name: longName, hint: true }, {}],
      ['changed-lines', { state: 'ready', name: app.name, change: true }, {}],
      ['build-failed', { state: 'failed', why: L('The model stopped in the middle, so the app is not whole. A larger model can help.', '模型写到一半就停了，应用不完整。换一个大一点的模型会有帮助。') }, {}],
      ['build-failed-long', { state: 'failed', why: longBody }, {}],
      ['build-cannot', { state: 'failed', cannot: true, why: L('An app on the glasses cannot use the camera.', '眼镜上的应用不能使用相机。') }, {}],
      ['build-small', { state: 'failed', kind: 'small', why: '' }, {}],
      ['change-failed', { state: 'failed', change: true, why: L('The model did not send a whole app back.', '模型没有返回完整的应用。') }, {}],
    ]) { const s = await build(news, opts); add(id, lang, s.frame()); }
    { const s = rig(); s.tools.take({ kind: 'builder', do: 'changed', id: 'b', name: app.name, lang, text: L('Taken back. "Water Count" is as it was before the last change.', '已撤回。“喝水记录”回到了上次修改之前的样子。') }); add('change-undone', lang, s.frame()); }
    { const s = await build({ state: 'gone' }); add('build-lost', lang, s.frame()); }

    // ---- papers ----
    const short = L('The tenant may keep one cat or one small dog with written consent.', '经书面同意，租户可以养一只猫或一只小型犬。');
    const longKey = L('The tenant may keep one cat or one small dog with the written consent of the landlord, which shall not be withheld without good reason and may be withdrawn after two written warnings about noise, damage to the property or complaints from neighbours that have not been dealt with. ', '经房东书面同意，租户可以养一只猫或一只小型犬，房东无正当理由不得拒绝；如因噪音、损坏房屋或邻居投诉且未处理而发出两次书面警告，房东可以撤回同意。').repeat(2);
    const place = (key, more = {}) => ({ name: L('Rental agreement 2026.pdf', '租房合同 2026.pdf'), page: 4, key, text: `${L('Section 9. Animals.', '第九条 动物。')} ${key} ${L('No other animals are allowed in the building. The tenant pays for any damage.', '楼内不允许饲养其他动物。造成的任何损坏由租户赔偿。')}`, id: 1, at: 0, ...more });
    const question = L('Can I have a cat?', '我可以养猫吗？');
    const papers = async (over, plain) => { const s = rig({ post: () => (plain === undefined ? new Promise(() => {}) : Promise.resolve(plain)) }); s.tools.take({ kind: 'papers', lang, question, places: [place(short)], loose: false, plain: true, ...over }); await later(); return s; };
    add('papers-writing', lang, (await papers({})).frame(), 'AI line not there yet');
    add('papers-plain', lang, (await papers({}, { plain: L('Yes, if your landlord agrees in writing.', '可以，只要房东书面同意。') })).frame());
    add('papers-unsure', lang, (await papers({}, { unsure: true })).frame());
    add('papers-no-model', lang, (await papers({ plain: false })).frame());
    add('papers-loose', lang, (await papers({ loose: true }, { plain: L('Yes, with written consent.', '可以，需要书面同意。'), mark: L('(not from Work IQ)', '（未使用 Work IQ）') })).frame(), 'closest found');
    { const s = await papers({ places: [place(short), place(L('Pets must not be left in the shared garden.', '宠物不得留在公共花园里。'), { name: L('House rules of the building at 14 Long Lane, updated after the residents meeting', '长巷 14 号楼住户守则（居民会议后更新版本）'), page: 12 })] }, { plain: L('Yes, if your landlord agrees in writing.', '可以，只要房东书面同意。') }); add('papers-two-1', lang, s.frame()); s.tools.down(); add('papers-two-around', lang, s.frame()); s.tools.down(); await later(); add('papers-two-next', lang, s.frame()); }
    { const s = await papers({ places: [place(longKey)] }, { plain: L('Yes, but only with written consent, and it can be taken away again after two warnings that you have not dealt with.', '可以，但需要书面同意，如果两次警告后仍未处理，同意可能被收回。') }); add('papers-long-1', lang, s.frame()); for (let i = 2; i <= 4; i++) { s.tools.down(); add(`papers-long-${i}`, lang, s.frame()); } }

    // ---- look at this ----
    // the page's language is what the tool takes its words from until the computer has said another
    localStorage.setItem('canueven-language', lang);
    const photo = async ({ ready = { lang }, read, shrink = async () => 'data:image/jpeg;base64,x', post = async () => ({ id: 7 }) }) => {
      const s = rig({ shrink, post, get: async (url) => (url.startsWith('photo-ready') ? ready : url.startsWith('photo-read') ? (read === undefined ? new Promise(() => {}) : read) : {}) });
      s.tools.take({ kind: 'photo', do: 'send', file: {} }); await later(); return s;
    };
    add('photo-sending', lang, (await photo({ shrink: () => new Promise(() => {}) })).frame());
    add('photo-got-reading', lang, (await photo({})).frame());
    add('photo-got-quiet', lang, (await photo({ read: { lines: [] } })).frame());
    const found = en ? ['A letter from the water company.', 'You owe 48.20, to be paid by 14 January.', 'If you pay after that date, 5.00 is added to the next bill, and you may get a reminder by post.', 'Your meter reading was estimated, not taken.', 'Call them to send your own reading.', 'The new price starts in April.', 'They ask you to check your address.', 'The account number is at the top right.']
      : ['这是一封自来水公司的来信。', '你需要在 1 月 14 日前支付 48.20 元。', '如果逾期支付，下一张账单会加收 5 元滞纳金，你还可能收到邮寄的催款单。', '这次的水表读数是估算的，没有实地抄表。', '你可以打电话报上自己的读数。', '新价格从四月开始实行。', '他们请你核对地址。', '账户号码在右上角。'];
    { const s = await photo({ read: { lines: found, check: L('Check the numbers on the letter itself.', '数字请以信上写的为准。'), mark: L('(not from Work IQ)', '（未使用 Work IQ）') } }); add('photo-read-1', lang, s.frame()); s.tools.down(); add('photo-read-2', lang, s.frame()); }
    add('photo-read-short', lang, (await photo({ read: { lines: found.slice(0, 2) } })).frame());
    add('photo-read-problem', lang, (await photo({ read: { why: L('The model on the computer cannot look at pictures. Pick one that can in LM Studio.', '电脑上的模型看不了图片。请在 LM Studio 里选一个能看图的模型。') } })).frame());
    add('photo-not-ready', lang, (await photo({ ready: { lang, why: L('No model is ready on the computer. Open LM Studio and load one.', '电脑上没有可用的模型。请打开 LM Studio 加载一个。') } })).frame());
    add('photo-cannot-open', lang, (await photo({ shrink: async () => { throw new Error('x'); } })).frame());
    { const s = await photo({}); s.tools.take({ kind: 'photo', do: 'gone', lang }); add('photo-gone', lang, s.frame(), 'told by voice'); }
    { const s = await photo({}); s.tools.away(); add('home-photo-note', lang, { picture: homePicture({ lang, time: '14:47', notes: s.tools.notes, answer: true, words: '' }) }, 'first screen while a picture is in use'); }
    localStorage.removeItem('canueven-language');
  }
}
