// An own app on the glasses. The app runs on the computer (glassapps/runner.mjs); this file shows the
// lines it sends and tells it about touches. Also the list of apps, "Delete it?", "It is ready", the
// reminders that apps set, and the visit: an app did what was said without being opened (features/hears.mjs),
// shows that for a moment, and what was on the display before is back.
import { cut, wrap, inLanguage, atTheEnd, twelve, timeText, pixelsOf, LINE_WIDTH, LINES, STAY, nextLine } from './text.js';
import { listenShapes, thinkShapes, voiceWords } from './voice.js';
import { canPaint } from './pick.js';
import { shelf, row, ROWS } from './shelf.js';
import { keys } from './menu.js';
import { failure } from './phone.js';
import { placesOf, FLOOR } from './builder.js';

// The signs of the apps that came with CanUEven; an app without one shows its first letter.
const SIGNS = { 'home-by': 'clock', 'day-board': 'sun', 'draw-this': 'pencil', 'focus-tree': 'leaf', 'friend-sky': 'people', habits: 'check', 'last-time': 'drop', 'look-up': 'person', 'meeting-pilot': 'flag', 'mind-reader': 'star', 'next-meeting': 'calendar', promises: 'heart', 'ready-together': 'cup', score: 'plus', 'two-hour-plan': 'list', 'my-week': 'calendar', 'fair-talk': 'speech', 'work-bars': 'clock', 'spin-it': 'bolt', 'three-cards': 'moon', 'far-windows': 'moon', 'paper-kites': 'flag', 'big-climb': 'up', 'door-run': 'home', 'money-tank': 'drop', 'fridge-shelf': 'leaf', 'fair-split': 'people', 'coffee-round': 'cup' };

// The list of apps. Up to ALL of them stand in one list. More are found in two steps: the ones used last,
// which the computer names (app.used), and then groups: the person's own, work, the day, and for fun.
const ALL = 7, LAST_USED = 3;
const WORK = new Set(['home-by', 'two-hour-plan', 'work-bars', 'my-week', 'fair-talk', 'next-meeting', 'meeting-pilot', 'far-windows', 'paper-kites', 'big-climb']);
const GROUPS = [['yours', 'pencil', (a) => a.own], ['work', 'flag', (a) => !a.own && !a.fun && WORK.has(a.id)], ['day', 'sun', (a) => !a.own && !a.fun && !WORK.has(a.id)], ['friends', 'people', (a) => a.fun]];
/** What the list holds: { app } or { group, icon, apps }; inside an open group its apps. */
function entries(list) {
  if (list.apps.some((a) => a.ticket)) return list.apps.map((app) => ({ app }));      // "Which one?": each that can do it, as they came
  const used = list.apps.filter((a) => a.used).sort((a, b) => a.used - b.used);
  if (list.apps.length <= ALL) return [...used, ...list.apps.filter((a) => !a.used)].map((app) => ({ app }));
  const groups = GROUPS.map(([group, icon, has]) => ({ group, icon, apps: list.apps.filter(has) })).filter((g) => g.apps.length);
  if (list.group) return groups.find((g) => g.group === list.group).apps.map((app) => ({ app }));
  if (groups.length < 2) return list.apps.map((app) => ({ app }));
  const front = used.slice(0, LAST_USED).map((app) => ({ app })), rest = groups.filter((g) => g.apps.length > 1 || !front.some((f) => f.app === g.apps[0]));   // its only app stands in front: not twice
  return [...front, ...rest.map((g, i) => ({ ...(g.apps.length > 1 ? g : { app: g.apps[0] }), ...(!i && front.length ? { gap: true } : {}) }))];
}

const WORDS = {
  en: {
    apps: 'Your apps', yours: 'Yours', work: 'Work', day: 'Your day', friends: 'Friends and fun', many: '{n} apps', oneApp: '1 app', opening: 'Opening...', gone: 'The computer does not answer.', lost: 'Did that arrive? Look first.', again: 'Tap: try again   Double tap: close',
    remove: 'Delete this app?', removeAll: 'Everything it kept goes too. This cannot be undone.', removeKeys: "Tap: delete   Double tap: don't", removed: '"{n}" is deleted.', putAway: 'Put this app away?', putAwayAll: 'What it kept is deleted. You can bring the app back on the computer.', putAwayKeys: "Tap: put away   Double tap: don't", isAway: '"{n}" is put away.', stays: '"{n}" stays.', late: 'That took too long. Say it again.',
    ready: '"{n}" is ready.', readyKeys: 'Tap: open   Double tap: close', remindKeys: 'Tap: OK', reminder: 'Reminder', busy: 'One moment...', notBack: 'Not taken back. Open the app to see.', holds: 'the app "{n}"', fun: 'With friends, and for fun', close: 'Double tap: close',
  },
  zh: {
    apps: '你的应用', yours: '你做的', work: '工作', day: '日常', friends: '朋友和娱乐', many: '{n} 个应用', oneApp: '1 个应用', opening: '正在打开……', gone: '电脑没有回应。', lost: '刚才那一下收到了吗？先看一下。', again: '轻点：再试一次   点两下：关闭',
    remove: '要删除这个应用吗？', removeAll: '它保存的内容也会删除，不能恢复。', removeKeys: '轻点：删除   点两下：不删', removed: '“{n}”已删除。', putAway: '要收起这个应用吗？', putAwayAll: '它保存的内容会删除。这是 CanUEven 自带的应用，可以在电脑上恢复。', putAwayKeys: '轻点：收起   点两下：不收', isAway: '“{n}”已收起。', stays: '“{n}”还留着。', late: '时间太久了，请再说一次。',
    ready: '“{n}”做好了。', readyKeys: '轻点：打开   点两下：关闭', remindKeys: '轻点：知道了', reminder: '提醒', busy: '请稍等……', notBack: '撤回失败。请打开应用查看。', holds: '应用“{n}”', fun: '和朋友一起玩', close: '点两下：关闭',
  },
  'zh-Hant': {
    apps: '你的應用', yours: '你做的', work: '工作', day: '日常', friends: '朋友和娛樂', many: '{n} 個應用', oneApp: '1 個應用', opening: '正在打開……', gone: '電腦沒有回應。', lost: '剛才那一下收到了嗎？先看一下。', again: '輕點：再試一次   點兩下：關閉',
    remove: '要刪除這個應用嗎？', removeAll: '它儲存的內容也會刪除，不能復原。', removeKeys: '輕點：刪除   點兩下：不刪', removed: '「{n}」已刪除。', putAway: '要收起這個應用嗎？', putAwayAll: '它儲存的內容會刪除。這是 CanUEven 內建的應用，可以在電腦上恢復。', putAwayKeys: '輕點：收起   點兩下：不收', isAway: '「{n}」已收起。', stays: '「{n}」還留著。', late: '時間太久了，請再說一次。',
    ready: '「{n}」做好了。', readyKeys: '輕點：打開   點兩下：關閉', remindKeys: '輕點：知道了', reminder: '提醒', busy: '請稍等……', notBack: '撤回失敗。請打開應用查看。', holds: '應用「{n}」', fun: '和朋友一起玩', close: '點兩下：關閉',
  },
};
const SAID_MS = 2000;                      // an app that was wished for a moment ago: so long the wish stands over its first picture
const LOST_MS = 4000;                      // so long the lowest line asks whether a touch arrived
const HINT_MS = 7000;                      // how an app of one's own is changed (builder/howto.mjs): long enough to read
/** A line at the foot or the head of a drawn app, only where nothing of the app is drawn; else null. */
function freeLine(shapes, text) {
  const taken = placesOf(shapes), wide = Math.min(560, (pixelsOf(text) * 20) / 17.5);
  const y = [FLOOR - 16, 18].find((at) => !taken.some(([a, b, c, d]) => a < 16 + wide && c > 16 && b < at + 14 && d > at - 14));
  return y === undefined ? null : { text, at: [16, y], size: 20, light: 5, room: 540 };
}
const QUESTION_MS = 20000;                 // so long a question of the app's own holds a reminder back
const AGAIN_MS = 5000;                     // a reminder that was covered comes back this much later: what covered it is seen first
const EARLY_MS = 800;                      // a tap this soon was meant for what was on the display before
const VISIT_MS = 4000, BACK_MS = 2000;     // how long a visit stays, and its picture after "undo", from when they are seen
const ASK_MS = 20000;                      // one that asks before it takes something away stays longer; unanswered, nothing is done
const SHUT_MS = 10000;                     // the computer closes an app behind a question to write for it; the visit that says so comes within this time
const PASS_MS = 60000;                     // a visit nobody saw for longer brings no answer back: the conversation may be forgotten by then
const HEAR_MS = 30000, HEAR_BYTES = 32000 * 30;
const RETRY_MS = 3000;
const LOOK_WAIT = 30000, TOUCH_WAIT = 10000;   // the computer answers a look within 20 s, and a touch at once; opening may take longer
const STUCK_MS = 3000;                     // a touch without an answer for this long: a double tap closes the app here

/** Gives up on a request after so many ms. */
function soon(ms) { const c = new AbortController(); setTimeout(() => c.abort(), ms).unref?.(); return c.signal; }
/** Bytes as text, in pieces: a whole recording is too many arguments for one call. */
function asText(chunks) {
  let s = '';
  for (const c of chunks) for (let i = 0; i < c.length; i += 8192) s += String.fromCharCode(...c.subarray(i, i + 8192));
  return btoa(s);
}

export default {
  kind: 'app',
  create({ now, open, leave, redraw, tell, isOpen, takeOver, turn = () => true, waiting = () => false, get, post, hear, deaf, voice = () => true, sure, closing = { known: () => true, done() {} }, confirms = false }) {
    let it = null;                         // { mode: 'run' | 'visit' | 'list' | 'delete' | 'ready' | 'remind', lang, shownAt, ... }
    let reminders = [], asked = 0, wants = {}, under = null;   // under: the app that a reminder or a visit has covered
    let aside = null;                      // "Which one?" or "Delete it?", for after the reminder that came over it
    let line = null;                       // what an app left for the first screen: { app, name, text, lang, until, then }. wants: the computer is still to be asked for one
    let passing = false, passingAt = 0;    // a visit, or the list "Which one?" before it: what was there before comes back after it
    let since = 0;                         // counts "forget everything": an answer to something from before it brings nothing back
    const w = () => inLanguage(WORDS, it?.lang), name = (s, n) => s.replace('{n}', cut(n, 30));
    const quietly = (route, body) => { Promise.resolve().then(() => post(route, body)).catch(() => {}); };
    /** What is on the display counts from the moment it is there: not from when it came, for another tool may have covered it. */
    function seenNow(run) { const key = `${run.view.id} ${run.view.n}`; if (run.drawn !== key) { run.drawn = key; run.shownAt = now(); } }
    /** A page that can say when something is really on the display is waited for: pictures take their time. */
    const seemsSeen = (run) => { if (!confirms) seenNow(run); };
    const session = () => (it?.mode === 'run' ? it : under);
    /** This app is no longer wanted here: the microphone goes off, and the computer closes it. */
    function drop(run) {
      if (!run || run.over) return;
      run.over = true; run.unsent = null;
      if (run.hearing) { deaf(); clearTimeout(run.hearing.timer); run.hearing = null; }
      if (run.view?.id && !run.shut) closeThere(run.app.id, run.view.id);
    }
    /** A touch that was still on its way is carried out first: the answer says what the app then left and set. */
    function closeThere(app, s) {
      const from = since;
      Promise.resolve().then(() => post('app-close', { s })).then((r) => { if (r && from === since) { homeOf(app, r); remindersOf(r); } }).catch(() => {});
    }
    const newRun = (app, lang) => ({ mode: 'run', app, lang, view: null, shownAt: now(), looking: false, sending: Promise.resolve(), fails: 0, retryAt: 0, over: false, hearing: null });
    /** after: what the computer has to have answered before it is asked to open the app. asked: the question it opens on. */
    function begin(app, lang, view = null, after = null, asked = '') {
      drop(session()); under = null; passing = false;
      it = { ...newRun(app, lang), after, question: asked };
      const run = it;
      if (view) arrived(run, view); else openThere(run);
    }
    const runApp = (...a) => { begin(...a); return open(); };
    const lineNow = () => (line && !(line = nextLine(line, now())) ? noLine() : line);
    /** It is over: another app may have left one before it, which only the computer knows. An answer that is on its way by now is from before. */
    const noLine = () => { wants = {}; asked = 0; return (line = null); };
    /** Ask the computer to open it: from the list, or once more when the computer has forgotten it (it was started again). */
    function openThere(run) {
      run.view = null; run.fails = 0; run.opening = true;
      Promise.resolve(run.after).then(() => (run.over ? {} : post('app-open', { id: run.app.id, lang: run.lang, hour12: twelve(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...(run.question ? { asked: run.question } : {}) }))).then((r) => { run.opening = false; run.question = ''; arrived(run, r.view); }, (e) => { run.opening = false; failed(run, e.message); });
    }
    function failed(run, why = '') {
      if (run.over) return;
      run.fails++; run.why = why; run.retryAt = now() + RETRY_MS;
      if (it === run && isOpen()) redraw();
    }
    /** What an answer about an app says of its line on the first screen, and of its reminders. */
    function homeOf(app, view) { if (view.home !== undefined) { if (view.home) line = view.home; else if (line?.app === app) noLine(); } }
    // "in": how long from now, so that a computer with a wrong date does not move a reminder by years
    function remindersOf(view) { for (const r of view.reminders ?? []) if (!reminders.some((x) => x.id === r.id)) reminders.push({ ...r, at: Number.isFinite(r.in) ? now() + r.in : r.at }); }
    function arrived(run, view, asked) {
      remindersOf(view ?? {});                                                       // also of one that is closed by now
      if (run.over) { if (run.over !== 'there' && view?.id && !view.closed && !view.gone) quietly('app-close', { s: view.id }); return; }
      if (run.opening && (view?.gone || view?.closed)) return;                       // said of the one before, and it is being opened already
      run.fails = 0;
      if (view?.hint && !run.hinted) { run.hinted = true; run.said = { text: view.hint, until: now() + HINT_MS, hint: true }; }
      if (!view || view.gone) {
        // forgotten there: opened again, but not over and over
        if (run.reopened && now() - run.reopened < 10000) { failed(run); return; }
        run.reopened = now(); openThere(run);
        return;
      }
      homeOf(run.app.id, view);
      if (view.closed && awaited(run)) { run.shut = now(); return; }
      // a new version took its place (or what it kept was deleted): it stays on the display, and is that one now
      if (view.closed && view.anew) { stopHearing(run, false); openThere(run); if (it === run && isOpen()) redraw(); return; }
      if (view.closed) { run.over = true; stopHearing(run, false); if (it === run) { if (isOpen()) leave(); else it = null; } else if (under === run) under = null; return; }
      if (run.view && view.id === run.view.id && view.n < run.view.n) return;     // an older screen that took longer
      if (view.n !== run.view?.n) run.lost = 0;                                       // something new: perhaps that touch, which was counted after all
      run.view = view;
      if (it === run && isOpen()) {
        if (view.hear && run.heard !== view.hear) startHearing(run, view.hear);
        else if (!view.hear && run.hearing) stopHearing(run, false);
        redraw(asked ? 'new' : 'words');
      }
      look(run);
    }

    // ---- a visit: what was said is done, and shown for a moment ----
    /** Was this app closed by the computer, to write for it? That is heard before the visit comes, or while "Which one?" waits. */
    const awaited = (run) => !run.queued && ((it === run && run.asked && !isOpen()) || (under === run && ((it.mode === 'visit' && it.app.id === run.app.id) || (it.mode === 'list' && it.apps.some((a) => a.ticket && a.id === run.app.id)))));
    /** The app that these were asked over, for afterwards, or null. */
    function behind(ids) {
      const run = session();
      if (!run || run.over) return null;
      // it ended by itself meanwhile, or the question was asked over another tool, which comes back
      if ((run.shut && !ids.includes(run.app.id)) || waiting()) { drop(run); return null; }
      return run;
    }
    /** Closed on the computer: a new one takes its place, which is opened when it is on the display again. */
    function anew(run) { run.over = 'there'; return newRun(run.app, run.lang); }
    function visit({ app, view, ticket = '', lang = 'en', asks = false, changed = false, asked: question = '', due = '' }) {
      if (due && !asks) reminders = reminders.filter((r) => r.text?.text !== due);      // what it reminds of is done: it does not come again
      const run = behind([app.id]);
      under = run && run.app.id === app.id && ((ticket && !asks) || changed || run.shut) ? anew(run) : run;
      if (under) under.drawn = '';
      if (!passing) passingAt = now();
      passing = true;
      it = { mode: 'visit', lang, app, view, ticket, asks, question, seenAt: 0, stays: asks ? ASK_MS : VISIT_MS, busy: false, undoing: null };
      homeOf(app.id, view); remindersOf(view);
    }
    const early = () => !it.seenAt || now() - it.seenAt < EARLY_MS;        // meant for what was there before
    /** The visit is over; the app it covered waits to come up again, not before an "undo" on its way is done. */
    function endVisit() {
      if (under && it.undoing && under.app.id === it.app.id) under.after = it.undoing;
      it = under; under = null;
    }
    function undo(v) {
      if (!v.ticket || v.asks || v.undoing || early()) return;
      const from = since;
      v.busy = true;
      v.undoing = Promise.resolve().then(() => post('app-undo', { ticket: v.ticket, lang: v.lang }, soon(TOUCH_WAIT))).then((r) => (r?.ok && r.view ? r.view : null), () => null).then((view) => {
        const t = inLanguage(WORDS, v.lang);
        if (view && from === since) { homeOf(v.app.id, view); remindersOf(view); }
        Object.assign(v, { busy: false, seenAt: 0, stays: view ? BACK_MS : VISIT_MS, view: view ?? { lines: [cut(v.app.name), '', ...wrap(t.notBack, LINE_WIDTH, 4), '', t.readyKeys] } });
        if (it === v && isOpen()) open();
      });
    }
    /** "Which one?": the app that was tapped does it. Also the yes to what a visit asks. */
    function choose(list, app) {
      if (list.busy || (list.mode === 'list' && now() - list.shownAt < EARLY_MS)) return;
      const from = since, mine = () => it === list && isOpen();
      const told = (text) => { if (mine()) { it = under; under = null; passing = false; tell(text); } else list.busy = false; };
      list.busy = true;
      Promise.resolve().then(() => post('app-said', { ticket: app.ticket, lang: list.lang }, soon(LOOK_WAIT))).then((r) => {
        if (from !== since) return;
        if (!r.tool) { told(r.reply); return; }
        if (mine()) { visit(r.tool); open(); return; }
        // the list was closed meanwhile, and it is done all the same: that is shown, with its "undo"
        if (!it && takeOver(() => visit(r.tool))) return;
        homeOf(r.tool.app.id, r.tool.view); remindersOf(r.tool.view);
        if (it === list) { it = under; under = null; }
      }, (e) => { if (from === since) told(failure(list.lang, e.message)); });
    }

    /** The answer to a touch did not come, and no new screen since: it may have been counted or not. Said in place of the lowest line, for a moment. */
    const lost = (run) => run.lost > now();
    const ready = (run) => run.view && !run.over && !run.opening && it === run && isOpen();
    /** Wait for the next screen. Asked again as long as the app is on the display. After a failure (n: -1) the computer answers at once, not with the next change. */
    function look(run) {
      if (!ready(run) || now() < run.retryAt) return;
      if (run.unsent) { const body = run.unsent; run.unsent = null; sound(run, body); return; }
      if (run.looking) return;
      run.looking = true;
      Promise.resolve().then(() => get(`app-look?s=${encodeURIComponent(run.view.id)}&n=${run.fails ? -1 : run.view.n}&lang=${encodeURIComponent(run.lang)}`, LOOK_WAIT))
        .then((v) => { run.looking = false; arrived(run, v); }, () => { run.looking = false; failed(run); });
    }
    /** One touch after the other, in the order they were made. */
    function touch(run, what) {
      if (!run.view) return;
      // a yes to a question by CanUEven cannot be taken back: it waits until no hold (Even's own menu) can follow the tap
      const wait = what === 'tap' && run.view.asks ? sure() : true;
      const body = { s: run.view.id, what, n: run.view.n, seen: run.drawn === `${run.view.id} ${run.view.n}` ? now() - run.shownAt : 0, lang: run.lang };
      if ((run.queued ?? 0) >= 6) return;
      if (!run.queued) run.waitsFrom = now();
      run.queued = (run.queued ?? 0) + 1;
      run.sending = run.sending.then(() => wait).then((ok) => (run.over || !ok ? null : post('app-touch', body, soon(TOUCH_WAIT)))).then((v) => { run.queued--; run.waitsFrom = now(); if (v) arrived(run, v, true); }, () => { run.queued--; if (what !== 'no' && run.view?.n === body.n) run.lost = now() + LOST_MS; failed(run); });   // never sent again by itself: it may have been counted
    }

    // the microphone, for one answer: on only while the screen says "Listening"
    function startHearing(run, id) {
      stopHearing(run, false);
      run.heard = id;
      if (!voice()) {                                                      // no microphone on this screen: the box under the picture answers
        run.hearing = { id, types: true };
        sound(run, { hear: id, why: 'types' });
        return;
      }
      const h = { id, chunks: [], bytes: 0, timer: setTimeout(() => stopHearing(run, true), HEAR_MS) };
      run.hearing = h;
      Promise.resolve(hear((pcm) => { if (run.hearing === h && h.bytes < HEAR_BYTES) { h.chunks.push(pcm); h.bytes += pcm.length; } })).then((on) => {
        if (on || run.hearing !== h) return;
        clearTimeout(h.timer); run.hearing = null;
        sound(run, { hear: id, why: 'mic' });
      });
    }
    const sound = (run, body) => { Promise.resolve().then(() => post('app-sound', { s: run.view?.id, lang: run.lang, ...body })).then((v) => arrived(run, v, true), () => { if (!run.over) run.unsent = body; failed(run); }); };   // lost on the way: sent again
    /** done: what was heard is sent; or else it is thrown away. */
    function stopHearing(run, done, tellThere = done, why = 'covered') {
      const h = run.hearing;
      if (!h) return;
      run.hearing = null; clearTimeout(h.timer); deaf();
      if (tellThere) sound(run, done && h.bytes ? { hear: h.id, sound: asText(h.chunks) } : { hear: h.id, why: done ? 'no' : why });
    }

    /** A reminder stays until its OK: one that something covers, or that is left, waits its turn and comes again. */
    function later() {
      if (it?.mode !== 'remind') return;
      reminders.unshift({ id: `again ${now()}`, at: now() + AGAIN_MS, when: it.when, text: it.reminder });
      it = aside ?? under; aside = under = null; passing = false;
      if (it) { it.shownAt = now(); if (it.mode === 'run') it.drawn = ''; }
    }

    function remind() {
      // one that has no words yet comes first: a talk that keeps the display clear says them all in its line
      const ready = (r) => r.at <= now() && !r.busy, due = reminders.find((r) => ready(r) && !r.text) ?? reminders.find(ready);
      // It waits for what is being said to an app and for a visit; for "Which one?" and "Delete it?" a short while.
      const busy = () => Boolean(session()?.hearing) || (isOpen() && (it?.mode === 'visit' || (['list', 'delete'].includes(it?.mode) && (it.busy || it.step === 'busy' || now() - it.shownAt < QUESTION_MS))));
      if (!due || it?.mode === 'remind' || busy()) return;                               // a visit is over in a moment
      const show = () => {
        if (busy() || !turn()) return;
        const shown = takeOver(() => { const question = isOpen() && ['list', 'delete'].includes(it?.mode) ? it : null; if (question) aside = question; under = question ? under : it?.mode === 'run' && !it.over && isOpen() ? it : passing ? under : null; if (under) under.drawn = ''; if (it?.mode === 'run' && !under) drop(it); it = { mode: 'remind', lang: due.text.lang, reminder: due.text, when: due.when, shownAt: now() }; });
        if (shown) reminders = reminders.filter((r) => r !== due);         // otherwise on the next second
      };
      if (due.text) { show(); return; }
      due.busy = true;
      Promise.resolve().then(() => post('app-due', { id: due.id }, soon(TOUCH_WAIT))).then((text) => {
        due.busy = false;
        if (!text.text) { reminders = reminders.filter((r) => r !== due); return; }     // called off meanwhile
        due.text = text; due.when = due.first ? due.was : due.at; show();
        // The computer can sleep for hours: it is asked less often then, never given up on, so that the reminder is not lost.
      }, () => { due.busy = false; due.was ??= due.at; due.at = now() + (now() > (due.first ??= now()) + 10 * 60000 ? 60000 : 10000); });
    }

    /** The list: a picture where there can be one, and always the same in lines. */
    function listScreen() {
      const t = w(), all = entries(it), one = all[it.at], note = it.note ? [it.note] : [];
      const called = (e) => (e.app ? e.app.name : t[e.group]), about = one.app ? one.app.about ?? '' : one.apps.map((a) => a.name).join(it.lang === 'en' ? ', ' : '、');
      // those for work come first; the others say what they are for
      const head = it.group ? (it.group === 'friends' ? t.fun : `${t.apps}${it.lang === 'en' ? ': ' : '：'}${t[it.group]}`) : all.length === it.apps.length && one.app?.fun ? t.fun : t.apps;
      const bottom = it.busy ? t.busy : keys(it.lang, one.app?.ticket ? 'choose' : 'open', all.length > 1 && 'move', it.group ? 'back' : 'close');
      // the lines of the list, a window of them that keeps the chosen one in sight
      const lines = all.flatMap((e, i) => [...(e.gap ? [''] : []), row(called(e), i === it.at)]);
      const window = (rows, from = lines) => { const at = from.findIndex((l) => l.startsWith('>')), first = Math.max(0, Math.min(at - rows + 3, from.length - rows)); return from.slice(first, first + rows); };
      const where = (rows) => (it.group || lines.length > rows ? `   ${it.at + 1}/${all.length}` : '');
      const text = lines.filter(Boolean), rows = Math.min(text.length, LINES - 2 - note.length), room = Math.min(2, LINES - 2 - note.length - rows);
      const words = [`${head}${where(rows)}`, ...note.map((n) => cut(n)), ...window(rows, text), ...(room ? wrap(about || ' ', LINE_WIDTH, room) : []), bottom];
      if (!canPaint()) return words;
      const name = one.app ? called(one) : `${called(one)}\n${(one.apps.length === 1 ? t.oneApp : t.many.replace('{n}', one.apps.length))}`;
      const high = it.group ? ROWS - 1 : ROWS;      // the front has all of it on one screen; a group keeps a line free above the touches
      return shelf({ top: it.note || `${head}${where(high)}`, rows: window(high), icon: one.app ? SIGNS[one.app.id] : one.icon, letter: one.app ? [...one.app.name][0] : '', name, about, bottom, words });
    }

    return {
      /** Reminders that are due and not shown yet, as one line each (stage.js). */
      due: () => reminders.filter((r) => r.text).map((r) => ({ id: `reminder ${r.id}`, text: `${timeText(r.when, { lang: r.text.lang })} ${r.text.text.replace(/\s+/g, ' ')}` })),
      take(tool) {
        const lang = tool.lang ?? 'en';
        if (tool.do === 'run') {
          begin(tool.app, lang, tool.view); // the wearer's words first, then the one idea; without one, how it is changed
          if (tool.said && it) it.said = { text: tool.said, until: now() + SAID_MS, then: tool.idea ? { text: tool.idea, ms: SAID_MS } : it.said?.hint ? { text: it.said.text, ms: HINT_MS, hint: true } : null };
          // closed before it got here (too many apps at once): the page's own screen takes its place
          const shown = open(); if (shown && !it) leave(); return shown;
        }
        if (tool.do === 'visit') { visit(tool); return open(); }
        passing = tool.do === 'list' && tool.apps.some((a) => a.ticket); passingAt = now();
        if (passing) under = behind(tool.apps.map((a) => a.id)); else { drop(session()); under = null; }
        aside = null;
        if (tool.do === 'list') it = { mode: 'list', lang, apps: tool.apps, at: 0, group: '', back: 0, note: tool.note ?? '', shownAt: now() };
        else if (tool.do === 'ready') it = { mode: 'ready', lang, app: tool.app, shownAt: now() };
        else if (tool.do === 'delete') it = { mode: 'delete', lang, ticket: tool.ticket, name: tool.name, back: Boolean(tool.included), step: 'ask', shownAt: now() };
        else if (tool.do === 'end') { it = null; return isOpen() ? leave() : true; }       // the screen it was opened on is left
        else return false;
        return open();
      },
      screen() {
        const t = w();
        if (!it) return [''];
        if (it.mode === 'run') {
          if (it.fails >= 2 || (it.fails && !it.view)) return [cut(it.app.name), '', ...wrap((it.lang === 'en' && it.why) || t.gone, LINE_WIDTH, 5), '', t.again];
          if (it.view) seemsSeen(it);
          if (!it.view) return [cut(it.app.name), '', t.opening];
          const { lines, picture } = it.view;
          if (lost(it)) return [...lines.slice(0, -1), t.lost];
          // a text app: the line goes above its key line, when there is a free one
          return it.said?.hint && !picture && lines.length < LINES ? [...lines.slice(0, -1), it.said.text, lines.at(-1)] : lines;
        }
        if (it.mode === 'visit') {
          if (!confirms && !it.seenAt) it.seenAt = now();
          return it.busy ? [...it.view.lines.slice(0, -1), t.busy] : it.view.lines;
        }
        if (it.mode === 'list') return listScreen();
        if (it.mode === 'ready') return [name(t.ready, it.app.name), '', ...wrap(it.app.about, LINE_WIDTH, 4), '', t.readyKeys];
        if (it.mode === 'delete') return [it.back ? t.putAway : t.remove, '', cut(it.name), '', ...wrap(it.back ? t.putAwayAll : t.removeAll, LINE_WIDTH, 3), '', it.step === 'ask' ? (it.back ? t.putAwayKeys : t.removeKeys) : t.busy];
        return [`${cut(it.reminder.name, 28)}   ${t.reminder}`, '', ...wrap(it.reminder.text, LINE_WIDTH, 4), '', t.remindKeys];
      },
      picture() {
        if (it?.mode === 'visit') return it.busy && it.view.picture ? { ...it.view.picture, bottom: w().busy } : it.view.picture ?? null;
        const p = it?.mode === 'run' && !(it.fails >= 2) ? it.view?.picture : null;
        // how to leave is said until the wearer has done it twice
        const q = !p ? null : closing.known() || /double tap|点两下|點兩下/i.test(p.bottom) ? p : { ...p, bottom: atTheEnd(p.bottom, w().close) };
        if (q && lost(it)) return { ...q, bottom: w().lost };
        if (!q || !it.said) return q;
        const line = it.said.hint ? freeLine(q.shapes, it.said.text) : { text: it.said.text, at: [16, 20], size: 20, light: 4, room: 430 };
        return line ? { ...q, shapes: [...q.shapes, line] } : q;
      },
      /** An app that listens has the same screen as a question: CanUEven's own, not the app's. */
      voice() {
        const v = it?.mode === 'run' && !(it.fails >= 2) ? it.view?.voice : null, words = v && voiceWords(it.lang);
        return !v ? null : { shapes: v.on ? listenShapes(words.listening) : thinkShapes(words.thinking), main: v.text, bottom: v.bottom };
      },
      /** On a visit the bottom line is read out too: it says what was done, or taken back. */
      words: () => (it?.mode === 'visit' && it.view.picture ? `${it.view.picture.words}\n${it.busy ? w().busy : it.view.picture.bottom}` : undefined),
      asks: () => it?.mode === 'delete' && it.step === 'ask',
      shown() { if (it?.mode === 'visit') it.seenAt ||= now(); if (it?.mode === 'run' && it.view) seenNow(it); },
      tap() {
        if (it.mode === 'run') {
          const run = it;
          if (run.fails >= 2 || (run.fails && !run.view)) { run.fails = 0; run.retryAt = 0; if (run.view) look(run); else openThere(run); return undefined; }
          if (run.hearing) { if (!run.hearing.types) stopHearing(run, true); return undefined; }
          touch(run, 'tap');
          return undefined;
        }
        if (it.mode === 'visit') {
          const v = it;
          if (early() || (v.asks && v.busy)) return undefined;
          // a yes to a question waits, as everywhere, until no hold can follow the tap
          if (v.asks) { Promise.resolve(sure()).then((ok) => { if (ok && it === v) choose(v, v); else if (it === v) redraw(); }); return undefined; }
          begin(v.app, v.lang, null, v.undoing, v.question); open();
          return undefined;
        }
        if (now() - it.shownAt < EARLY_MS && it.mode !== 'list') return undefined;
        if (it.mode === 'list') {
          if (it.busy) return undefined;
          const one = entries(it)[it.at];
          if (one.app?.ticket) choose(it, one.app); else if (one.app) runApp(one.app, it.lang); else { it.back = it.at; it.group = one.group; it.at = 0; it.note = ''; }
          return undefined;
        }
        if (it.mode === 'ready') { runApp(it.app, it.lang); return undefined; }
        if (it.mode === 'remind') { if (this.close() !== STAY) leave(); return undefined; }
        const was = it, t = w();
        if (was.step !== 'ask') return undefined;
        was.step = 'busy';
        Promise.resolve(sure()).then((ok) => { if (ok) return it === was ? post('app-delete', { ticket: was.ticket }) : null; was.step = 'ask'; if (it === was) redraw(); return null; }).then((r) => { if (r && it === was && isOpen()) { it = null; tell(r.ok ? name(was.back ? t.isAway : t.removed, was.name) : t.late); } },
          (e) => { if (it === was && isOpen()) { const why = failure(was.lang, e.message); it = null; tell(why); } });
        return undefined;
      },
      up() { if (it.mode === 'run') touch(it, 'up'); else if (it.mode === 'visit') undo(it); else if (it.mode === 'list' && !it.busy) it.at = (it.at || entries(it).length) - 1; },
      down() { if (it.mode === 'run') touch(it, 'down'); else if (it.mode === 'visit') { endVisit(); leave(); } else if (it.mode === 'list' && !it.busy) it.at = (it.at + 1) % entries(it).length; },
      /** A double tap closes the app; on a question by CanUEven it is "no". */
      close() {
        if (it?.mode === 'run') {
          if (it.hearing) { stopHearing(it, false, true, 'no'); return STAY; }
          if (it.view?.asks && !it.fails && !(it.queued && now() - it.waitsFrom > STUCK_MS)) { touch(it, 'no'); return STAY; }
          drop(it); closing.done();
        }
        if (it?.mode === 'delete' && it.step === 'ask') { const said = name(w().stays, it.name); it = null; tell(said); return STAY; }
        if (it?.mode === 'list' && it.group) { it.group = ''; it.at = it.back; return STAY; }
        if (it?.mode === 'remind' && aside) { it = aside; aside = null; it.shownAt = now(); return STAY; }
        if (it?.mode === 'remind' && under && !passing) { it = under; under = null; it.shownAt = now(); look(it); return STAY; }
        if (it?.mode === 'visit') { endVisit(); return undefined; }
        it = passing ? under : null; under = null;
        return undefined;
      },
      /** Does the open app listen? Then the box on the page answers it too: not everybody can speak. */
      wantsWords: () => Boolean(it?.mode === 'run' && it.hearing),
      /** Typing has begun: the microphone goes off, what it heard is thrown away, and the app waits as long as for typed words. */
      typing() {
        const h = it?.mode === 'run' && it.hearing;
        if (!h || h.types) return;
        clearTimeout(h.timer); deaf(); it.hearing = { id: h.id, types: true };
        sound(it, { hear: h.id, why: 'types' });
      },
      typed(text) {
        if (!this.wantsWords()) return null;
        const h = it.hearing;
        it.hearing = null;
        if (!h.types) { clearTimeout(h.timer); deaf(); }
        sound(it, { hear: h.id, words: text });
        return true;
      },
      covered() { later(); if (it?.mode === 'visit') endVisit(); const run = session(); if (run) { run.drawn = ''; if (run.hearing) stopHearing(run, false, true); } },
      /** The glasses' own menu, or the phone locked: nothing is recorded there, and the app stays. */
      rest() { if (session()?.hearing) stopHearing(session(), false, true); },
      /** A question over an app: nothing is recorded, and the app is there again after the answer. */
      away() {
        later(); aside = null;
        if (it?.mode === 'visit') endVisit();
        const run = session();
        under = null; passing = false; it = run && !run.over ? run : null;
        if (it) { it.asked = true; stopHearing(it, false, true); it.drawn = ''; }
      },
      reminds: () => (it?.mode === 'remind' ? it.shownAt : 0),
      /** The reminder on the display, for "done": { app, text }. */
      reminded: () => (it?.mode === 'remind' && it.reminder.app ? { app: it.reminder.app, text: it.reminder.text } : undefined),
      comesBack: () => Boolean(session() && !session().over),
      /** After a visit the display goes back to what the question was asked over (index.js). */
      passes: () => passing && now() - passingAt < PASS_MS,
      empty: () => !it || passing,
      /** The app a question is asked over. On a visit no app is open. */
      about: () => (it?.mode !== 'visit' && session() && !session().over ? { kind: 'app', app: session().app.id, id: session().app.id, name: session().app.name } : null),
      comesUp() { if (it?.mode !== 'visit' && it?.mode !== 'list') passing = false; if (!it && lineNow()) begin({ id: line.app, name: line.name }, line.lang); else if (it?.mode === 'run') {
        it.asked = false; it.retryAt = 0;
        if (it.shut) it = anew(it);
        if (!it.view && !it.opening) openThere(it);
      } },
      /** What an app left for the first screen ("Focus Tree: until 15:12"); a swipe down opens it. */
      note: () => (lineNow() && !(it?.mode === 'run' && isOpen()) ? `${cut(line.name, 20)}: ${line.text}` : ''),
      swipes: () => Boolean(lineNow()),
      tick() {
        // what is still to come is asked for when the page is opened, and then once a minute: a reminder may be made
        // somewhere else meanwhile, and the computer can be asleep just now. A line for the first screen: once, and when one is
        // over; again a minute later when the computer's clock is behind and it still names the one that is over here.
        lineNow();
        if (!asked || Math.abs(now() - asked) >= 60000) { asked = now(); const mine = wants; Promise.resolve().then(() => get('app-reminders')).then((r) => { remindersOf(r); if (!mine || mine !== wants) return; line ??= nextLine(r.home, now()); if (line || !r.home) wants = null; }).catch(() => {}); }
        if (session()?.hearing && !(it === session() && isOpen())) stopHearing(session(), false, true);   // something covers it: the microphone is off
        // after the wearer's words, the one idea for a moment
        if (it?.said && now() >= it.said.until) { const n = it.said.then; it.said = n ? { text: n.text, hint: n.hint, until: now() + n.ms } : null; if (isOpen()) redraw(); }
        if (it?.mode === 'run') { if (it.fails && !it.view && !it.opening && isOpen() && now() >= it.retryAt && it.fails < 4) openThere(it); else look(it); }
        else if (it?.mode === 'visit' && isOpen() && !it.busy && it.seenAt && now() - it.seenAt >= it.stays) { endVisit(); leave(); }
        if (it?.shut && it.asked && !isOpen() && now() - it.shut > SHUT_MS) it = null;     // it had ended by itself
        remind();
      },
      // "forget everything" only closes the app: it is still under Apps, so it is not said to be gone
      keeps: (forgetting) => (session() && !forgetting ? name(w().holds, session().app.name) : ''),
      forget() { since++; passing = false; drop(session()); under = null; aside = null; it = null; reminders = []; line = wants = null; quietly('app-forget', {}); },
    };
  },
};
