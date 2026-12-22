// An own app on the glasses. The app runs on the computer (glassapps/runner.mjs); this file shows the
// lines it sends and tells it about touches. Also the list of apps, "Delete it?", "It is ready", and
// the reminders that apps set.
import { cut, wrap, inLanguage, atTheEnd, twelve, LINE_WIDTH, LINES, STAY, nextLine } from './text.js';
import { listenShapes, thinkShapes, voiceWords } from './voice.js';
import { canPaint, pickOne } from './pick.js';

// The signs of the apps that came with CanUEven; any other shows its first letter.
const SIGNS = { 'day-board': 'sun', 'draw-this': 'pencil', 'focus-tree': 'leaf', 'friend-sky': 'people', habits: 'check', 'last-time': 'drop', 'look-up': 'person', 'meeting-pilot': 'flag', 'mind-reader': 'star', 'next-meeting': 'calendar', promises: 'heart', 'ready-together': 'cup', score: 'plus', 'two-hour-plan': 'list', 'my-week': 'calendar', 'fair-talk': 'speech', 'work-bars': 'clock', 'spin-it': 'bolt', 'three-cards': 'moon' };

const WORDS = {
  en: {
    apps: 'Your apps', open: 'Tap: open   Swipe: move   Double tap: close', opening: 'Opening...', gone: 'The computer does not answer.', again: 'Tap: try again   Double tap: close',
    remove: 'Delete this app?', removeAll: 'Everything it kept goes too. This cannot be undone.', removeKeys: "Tap: delete   Double tap: don't", removed: '"{n}" is deleted.', putAway: 'Put this app away?', putAwayAll: 'What it kept is deleted. The app came with CanUEven and can be brought back on the computer.', putAwayKeys: "Tap: put away   Double tap: don't", isAway: '"{n}" is put away.', stays: '"{n}" stays.', late: 'That took too long. Say it again.',
    ready: '"{n}" is ready.', readyKeys: 'Tap: open   Double tap: close', remindKeys: 'Tap: OK', reminder: 'Reminder', busy: 'One moment...', holds: 'the app "{n}"', fun: 'With friends, and for fun', close: 'Double tap: close',
  },
  zh: {
    apps: '你的应用', open: '轻点：打开   滑动：移动   点两下：关闭', opening: '正在打开……', gone: '电脑没有回复。', again: '轻点：再试一次   点两下：关闭',
    remove: '要删除这个应用吗？', removeAll: '它保存的内容也会删除，不能恢复。', removeKeys: '轻点：删除   点两下：不删', removed: '“{n}”已删除。', putAway: '要收起这个应用吗？', putAwayAll: '它保存的内容会删除。这是 CanUEven 自带的应用，可以在电脑上恢复。', putAwayKeys: '轻点：收起   点两下：不收', isAway: '“{n}”已收起。', stays: '“{n}”还留着。', late: '时间过了，请再说一次。',
    ready: '“{n}”做好了。', readyKeys: '轻点：打开   点两下：关闭', remindKeys: '轻点：知道了', reminder: '提醒', busy: '请稍等……', holds: '应用“{n}”', fun: '和朋友一起玩', close: '点两下：关闭',
  },
  'zh-Hant': {
    apps: '你的應用', open: '輕點：打開   滑動：移動   點兩下：關閉', opening: '正在打開……', gone: '電腦沒有回覆。', again: '輕點：再試一次   點兩下：關閉',
    remove: '要刪除這個應用嗎？', removeAll: '它儲存的內容也會刪除，不能復原。', removeKeys: '輕點：刪除   點兩下：不刪', removed: '「{n}」已刪除。', putAway: '要收起這個應用嗎？', putAwayAll: '它儲存的內容會刪除。這是 CanUEven 內建的應用，可以在電腦上恢復。', putAwayKeys: '輕點：收起   點兩下：不收', isAway: '「{n}」已收起。', stays: '「{n}」還留著。', late: '時間過了，請再說一次。',
    ready: '「{n}」做好了。', readyKeys: '輕點：打開   點兩下：關閉', remindKeys: '輕點：知道了', reminder: '提醒', busy: '請稍等……', holds: '應用「{n}」', fun: '和朋友一起玩', close: '點兩下：關閉',
  },
};
const SAID_MS = 2000;                      // an app that was wished for a moment ago: so long the wish stands over its first picture
const EARLY_MS = 800;                      // a tap this soon was meant for what was on the display before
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
  create({ now, open, leave, redraw, tell, isOpen, takeOver, get, post, hear, deaf, voice = () => true, sure, closing = { known: () => true, done() {} }, confirms = false }) {
    let it = null;                         // { mode: 'run' | 'list' | 'delete' | 'ready' | 'remind', lang, shownAt, ... }
    let reminders = [], asked = false, under = null;   // under: the app that a reminder has covered
    let line = null;                       // what an app left for the first screen: { app, name, text, lang, until, then }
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
      if (run.view?.id) quietly('app-close', { s: run.view.id });
    }
    function begin(app, lang, view = null) {
      drop(session()); under = null;
      it = { mode: 'run', app, lang, view: null, shownAt: now(), looking: false, sending: Promise.resolve(), fails: 0, retryAt: 0, over: false, hearing: null };
      const run = it;
      if (view) arrived(run, view); else openThere(run);
    }
    const runApp = (...a) => { begin(...a); return open(); };
    const lineNow = () => (line = nextLine(line, now()));
    /** Ask the computer to open it: from the list, or once more when the computer has forgotten it (it was started again). */
    function openThere(run) {
      run.view = null; run.fails = 0; run.opening = true;
      Promise.resolve().then(() => post('app-open', { id: run.app.id, lang: run.lang, hour12: twelve() })).then((r) => { run.opening = false; arrived(run, r.view); }, (e) => { run.opening = false; failed(run, e.message); });
    }
    function failed(run, why = '') {
      if (run.over) return;
      run.fails++; run.why = why; run.retryAt = now() + RETRY_MS;
      if (it === run && isOpen()) redraw();
    }
    function arrived(run, view) {
      for (const r of view?.reminders ?? []) if (!reminders.some((x) => x.id === r.id)) reminders.push({ ...r });      // also of one that is closed by now
      if (run.over) { if (view?.id && !view.closed && !view.gone) quietly('app-close', { s: view.id }); return; }
      run.fails = 0;
      if (!view || view.gone) {
        // forgotten there: opened again, but not over and over
        if (run.reopened && now() - run.reopened < 10000) { failed(run); return; }
        run.reopened = now(); openThere(run);
        return;
      }
      if (view.home !== undefined) { if (view.home) line = view.home; else if (line?.app === run.app.id) line = null; }
      if (view.closed) { run.over = true; stopHearing(run, false); if (it === run) { if (isOpen()) leave(); else it = null; } else if (under === run) under = null; return; }
      if (run.view && view.id === run.view.id && view.n < run.view.n) return;     // an older screen that took longer
      run.view = view;
      if (it === run && isOpen()) {
        if (view.hear && run.heard !== view.hear) startHearing(run, view.hear);
        else if (!view.hear && run.hearing) stopHearing(run, false);
        redraw();
      }
      look(run);
    }
    const ready = (run) => run.view && !run.over && !run.opening && it === run && isOpen();
    /** Wait for the next screen. Asked again as long as the app is on the display. */
    function look(run) {
      if (!ready(run) || now() < run.retryAt) return;
      if (run.unsent) { const body = run.unsent; run.unsent = null; sound(run, body); return; }
      if (run.looking) return;
      run.looking = true;
      Promise.resolve().then(() => get(`app-look?s=${encodeURIComponent(run.view.id)}&n=${run.view.n}&lang=${encodeURIComponent(run.lang)}`, LOOK_WAIT))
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
      run.sending = run.sending.then(() => wait).then((ok) => (run.over || !ok ? null : post('app-touch', body, soon(TOUCH_WAIT)))).then((v) => { run.queued--; run.waitsFrom = now(); if (v) arrived(run, v); }, () => { run.queued--; failed(run); });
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
    const sound = (run, body) => { Promise.resolve().then(() => post('app-sound', { s: run.view?.id, lang: run.lang, ...body })).then((v) => arrived(run, v), () => { if (!run.over) run.unsent = body; failed(run); }); };   // lost on the way: sent again
    /** done: what was heard is sent; or else it is thrown away. */
    function stopHearing(run, done, tellThere = done, why = 'covered') {
      const h = run.hearing;
      if (!h) return;
      run.hearing = null; clearTimeout(h.timer); deaf();
      if (tellThere) sound(run, done && h.bytes ? { hear: h.id, sound: asText(h.chunks) } : { hear: h.id, why: done ? 'no' : why });
    }

    function remind() {
      const due = reminders.find((r) => r.at <= now() && !r.busy);
      if (!due || it?.mode === 'remind') return;
      const show = () => {
        const shown = takeOver(() => { under = it?.mode === 'run' && !it.over && isOpen() ? it : null; if (under) under.drawn = ''; if (it?.mode === 'run' && !under) drop(it); it = { mode: 'remind', lang: due.text.lang, reminder: due.text, shownAt: now() }; });
        if (shown) reminders = reminders.filter((r) => r !== due);         // otherwise on the next second
      };
      if (due.text) { show(); return; }
      due.busy = true;
      Promise.resolve().then(() => post('app-due', { id: due.id })).then((text) => {
        due.busy = false;
        if (!text.text) { reminders = reminders.filter((r) => r !== due); return; }     // called off meanwhile
        due.text = text; show();
      }, () => { due.busy = false; due.at = now() + 10000; if (now() > (due.first ??= now()) + 10 * 60000) reminders = reminders.filter((r) => r !== due); });
    }

    return {
      take(tool) {
        const lang = tool.lang ?? 'en';
        if (tool.do === 'run') { begin(tool.app, lang, tool.view); if (tool.said) it.said = { text: tool.said, until: now() + SAID_MS }; return open(); }
        drop(session()); under = null;
        if (tool.do === 'list') it = { mode: 'list', lang, apps: tool.apps, at: 0, note: tool.note ?? '', shownAt: now() };
        else if (tool.do === 'ready') it = { mode: 'ready', lang, app: tool.app, shownAt: now() };
        else if (tool.do === 'delete') it = { mode: 'delete', lang, ticket: tool.ticket, name: tool.name, back: Boolean(tool.included), step: 'ask', shownAt: now() };
        else return false;
        return open();
      },
      screen() {
        const t = w();
        if (!it) return [''];
        if (it.mode === 'run') {
          if (it.fails >= 2 || (it.fails && !it.view)) return [cut(it.app.name), '', ...wrap((it.lang === 'en' && it.why) || t.gone, LINE_WIDTH, 5), '', t.again];
          if (it.view) seemsSeen(it);
          return it.view ? it.view.lines : [cut(it.app.name), '', t.opening];
        }
        if (it.mode === 'list') {
          const one = it.apps[it.at], head = one.fun ? t.fun : t.apps;                  // those for work come first; the others say what they are for
          if (canPaint()) return pickOne({ top: it.note || `${head}   ${it.at + 1}/${it.apps.length}`, icon: SIGNS[one.id], letter: [...one.name][0], name: one.name, about: one.about, at: it.at, of: it.apps.length, bottom: t.open, words: [`${one.name}. ${one.about}`, t.open] });
          const rows = LINES - 4 - (it.note ? 1 : 0), from = Math.max(0, Math.min(it.at - 2, it.apps.length - rows)), chosen = it.apps[it.at];
          return [`${head}${it.apps.length > rows ? `   ${it.at + 1}/${it.apps.length}` : ''}`, ...(it.note ? [cut(it.note)] : []),
            ...it.apps.slice(from, from + rows).map((a) => cut(`${a === chosen ? '> ' : '   '}${a.name}`)), ...wrap(chosen.about || ' ', LINE_WIDTH, 2), t.open];
        }
        if (it.mode === 'ready') return [name(t.ready, it.app.name), '', ...wrap(it.app.about, LINE_WIDTH, 4), '', t.readyKeys];
        if (it.mode === 'delete') return [it.back ? t.putAway : t.remove, '', cut(it.name), '', ...wrap(it.back ? t.putAwayAll : t.removeAll, LINE_WIDTH, 3), '', it.step === 'ask' ? (it.back ? t.putAwayKeys : t.removeKeys) : t.busy];
        return [`${cut(it.reminder.name, 28)}   ${t.reminder}`, '', ...wrap(it.reminder.text, LINE_WIDTH, 4), '', t.remindKeys];
      },
      picture() {
        const p = it?.mode === 'run' && !(it.fails >= 2) ? it.view?.picture : null;
        // how to leave is said until the wearer has done it twice
        const q = !p ? null : closing.known() || /double tap|点两下|點兩下/i.test(p.bottom) ? p : { ...p, bottom: atTheEnd(p.bottom, w().close) };
        return q && it.said ? { ...q, shapes: [...q.shapes, { text: it.said.text, at: [16, 20], size: 20, light: 4, room: 430 }] } : q;
      },
      /** An app that listens has the same screen as a question: CanUEven's own, not the app's. */
      voice() {
        const v = it?.mode === 'run' && !(it.fails >= 2) ? it.view?.voice : null, words = v && voiceWords(it.lang);
        return !v ? null : { shapes: v.on ? listenShapes(words.listening) : thinkShapes(words.thinking), main: v.text, bottom: v.bottom };
      },
      shown() { if (it?.mode === 'run' && it.view) seenNow(it); },
      tap() {
        if (it.mode === 'run') {
          const run = it;
          if (run.fails >= 2 || (run.fails && !run.view)) { run.fails = 0; run.retryAt = 0; if (run.view) look(run); else openThere(run); return undefined; }
          if (run.hearing) { if (!run.hearing.types) stopHearing(run, true); return undefined; }
          touch(run, 'tap');
          return undefined;
        }
        if (now() - it.shownAt < EARLY_MS && it.mode !== 'list') return undefined;
        if (it.mode === 'list') { const a = it.apps[it.at]; runApp(a, it.lang); return undefined; }
        if (it.mode === 'ready') { runApp(it.app, it.lang); return undefined; }
        if (it.mode === 'remind') { this.close(); if (!under && !it) leave(); return undefined; }
        const was = it, t = w();
        if (was.step !== 'ask') return undefined;
        was.step = 'busy';
        Promise.resolve(sure()).then((ok) => { if (ok) return it === was ? post('app-delete', { ticket: was.ticket }) : null; was.step = 'ask'; if (it === was) redraw(); return null; }).then((r) => { if (r && it === was && isOpen()) { it = null; tell(r.ok ? name(was.back ? t.isAway : t.removed, was.name) : t.late); } },
          (e) => { if (it === was && isOpen()) { it = null; tell(e.message); } });
        return undefined;
      },
      up() { if (it.mode === 'run') touch(it, 'up'); else if (it.mode === 'list') it.at = (it.at || it.apps.length) - 1; },
      down() { if (it.mode === 'run') touch(it, 'down'); else if (it.mode === 'list') it.at = (it.at + 1) % it.apps.length; },
      /** A double tap closes the app; on a question by CanUEven it is "no". */
      close() {
        if (it?.mode === 'run') {
          if (it.hearing) { stopHearing(it, false, true, 'no'); return STAY; }
          if (it.view?.asks && !it.fails && !(it.queued && now() - it.waitsFrom > STUCK_MS)) { touch(it, 'no'); return STAY; }
          drop(it); closing.done();
        }
        if (it?.mode === 'delete' && it.step === 'ask') { const said = name(w().stays, it.name); it = null; tell(said); return STAY; }
        if (it?.mode === 'remind' && under) { it = under; under = null; it.shownAt = now(); look(it); return STAY; }
        it = null;
        return undefined;
      },
      /** Does the open app wait for words that are typed? Then the box on the page is for them. */
      wantsWords: () => Boolean(it?.mode === 'run' && it.hearing?.types),
      typed(text) {
        if (!this.wantsWords()) return null;
        const { id } = it.hearing;
        it.hearing = null; sound(it, { hear: id, words: text });
        return true;
      },
      covered() { const run = session(); if (run) { run.drawn = ''; if (run.hearing) stopHearing(run, false, true); } },
      /** The glasses' own menu, or the phone locked: nothing is recorded there, and the app stays. */
      rest() { if (session()?.hearing) stopHearing(session(), false, true); },
      /** A question over an app: nothing is recorded, and the app is there again after the answer. */
      away() {
        const run = session();
        under = null; it = run && !run.over ? run : null;
        if (it) { stopHearing(it, false, true); it.drawn = ''; }
      },
      comesBack: () => Boolean(session() && !session().over),
      comesUp() { if (!it && lineNow()) begin({ id: line.app, name: line.name }, line.lang); else if (it?.mode === 'run') it.retryAt = 0; },
      /** What an app left for the first screen ("Focus Tree: until 15:12"); a swipe down opens it. */
      note: () => (lineNow() && !(it?.mode === 'run' && isOpen()) ? `${cut(line.name, 20)}: ${line.text}` : ''),
      swipes: () => Boolean(lineNow()),
      tick() {
        // the page was opened (again): what is still to come is asked for once
        if (!asked) { asked = true; Promise.resolve().then(() => get('app-reminders')).then((r) => { for (const x of r.reminders ?? []) if (!reminders.some((y) => y.id === x.id)) reminders.push(x); if (r.home && !line) line = r.home; }).catch(() => { asked = 'no'; }); }
        if (session()?.hearing && !(it === session() && isOpen())) stopHearing(session(), false, true);   // something covers it: the microphone is off
        if (it?.said && now() >= it.said.until) { it.said = null; if (isOpen()) redraw(); }
        if (it?.mode === 'run') { if (it.fails && !it.view && !it.opening && isOpen() && now() >= it.retryAt && it.fails < 4) openThere(it); else look(it); }
        remind();
      },
      keeps: () => (session() ? name(w().holds, session().app.name) : ''),
      forget() { drop(session()); under = null; it = null; reminders = []; line = null; quietly('app-forget', {}); },
    };
  },
};
