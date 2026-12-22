// An own app on the glasses. The app runs on the computer (glassapps/runner.mjs); this file shows the
// lines it sends and tells it about touches. Also the list of apps, "Delete it?", "It is ready", and
// the reminders that apps set.
import { cut, wrap, inLanguage, LINE_WIDTH, LINES } from './text.js';

const STAY = 'stay';                       // as in index.js, which imports this file and so cannot be imported here
const WORDS = {
  en: {
    apps: 'Your apps', open: 'Tap: open   Swipe: choose', opening: 'Opening...', gone: 'The computer does not answer.', again: 'Tap: try again   Double tap: close',
    remove: 'Delete this app?', removeAll: 'Everything it kept goes too. This cannot be undone.', removeKeys: "Tap: delete   Double tap: don't", removed: '"{n}" is deleted.', stays: '"{n}" stays.', late: 'That took too long. Say it again.',
    ready: '"{n}" is ready.', readyKeys: 'Tap: open   Double tap: close', remindKeys: 'Tap: OK', busy: 'One moment...', holds: 'the app "{n}"',
  },
  zh: {
    apps: '你的应用', open: '点一下：打开   滑动：选择', opening: '正在打开……', gone: '电脑没有回复。', again: '点一下：再试   点两下：关闭',
    remove: '要删除这个应用吗？', removeAll: '它保存的内容也会删除，不能恢复。', removeKeys: '点一下：删除   点两下：不删', removed: '“{n}”已删除。', stays: '“{n}”还留着。', late: '时间过了，请再说一次。',
    ready: '“{n}”做好了。', readyKeys: '点一下：打开   点两下：关闭', remindKeys: '点一下：知道了', busy: '请稍等……', holds: '应用“{n}”',
  },
  'zh-Hant': {
    apps: '你的應用程式', open: '點一下：開啟   滑動：選擇', opening: '正在開啟……', gone: '電腦沒有回覆。', again: '點一下：再試   點兩下：關閉',
    remove: '要刪除這個應用程式嗎？', removeAll: '它儲存的內容也會刪除，不能復原。', removeKeys: '點一下：刪除   點兩下：不刪', removed: '「{n}」已刪除。', stays: '「{n}」還留著。', late: '時間過了，請再說一次。',
    ready: '「{n}」做好了。', readyKeys: '點一下：開啟   點兩下：關閉', remindKeys: '點一下：知道了', busy: '請稍等……', holds: '應用程式「{n}」',
  },
};
const EARLY_MS = 800;                      // a tap this soon was meant for what was on the display before
const HEAR_MS = 30000, HEAR_BYTES = 32000 * 30;
const RETRY_MS = 3000;

/** Bytes as text, in pieces: a whole recording is too many arguments for one call. */
function asText(chunks) {
  let s = '';
  for (const c of chunks) for (let i = 0; i < c.length; i += 8192) s += String.fromCharCode(...c.subarray(i, i + 8192));
  return btoa(s);
}

export default {
  kind: 'app',
  create({ now, open, leave, redraw, tell, isOpen, takeOver, get, post, hear, deaf }) {
    let it = null;                         // { mode: 'run' | 'list' | 'delete' | 'ready' | 'remind', lang, shownAt, ... }
    let reminders = [], asked = false, under = null;   // under: the app that a reminder has covered
    const w = () => inLanguage(WORDS, it?.lang), name = (s, n) => s.replace('{n}', cut(n, 30));
    const quietly = (route, body) => { Promise.resolve().then(() => post(route, body)).catch(() => {}); };
    const session = () => (it?.mode === 'run' ? it : under);
    /** This app is no longer wanted here: the microphone goes off, and the computer closes it. */
    function drop(run) {
      if (!run || run.over) return;
      run.over = true;
      if (run.hearing) { deaf(); clearTimeout(run.hearing.timer); run.hearing = null; }
      if (run.view?.id) quietly('app-close', { s: run.view.id });
    }
    function runApp(app, lang, view = null) {
      drop(session()); under = null;
      it = { mode: 'run', app, lang, view: null, shownAt: now(), looking: false, sending: Promise.resolve(), fails: 0, retryAt: 0, over: false, hearing: null };
      const run = it;
      if (view) arrived(run, view); else openThere(run);
      return open();
    }
    /** Ask the computer to open it: from the list, or once more when the computer has forgotten it (it was started again). */
    function openThere(run) {
      run.view = null; run.fails = 0; run.opening = true;
      Promise.resolve().then(() => post('app-open', { id: run.app.id, lang: run.lang })).then((r) => { run.opening = false; arrived(run, r.view); }, (e) => { run.opening = false; failed(run, e.message); });
    }
    function failed(run, why = '') {
      if (run.over) return;
      run.fails++; run.why = why; run.retryAt = now() + RETRY_MS;
      if (it === run && isOpen()) redraw();
    }
    function arrived(run, view) {
      if (run.over) { if (view?.id && !view.closed && !view.gone) quietly('app-close', { s: view.id }); return; }
      run.fails = 0;
      if (!view || view.gone) {
        // forgotten there: opened again, but not over and over
        if (run.reopened && now() - run.reopened < 10000) { failed(run); return; }
        run.reopened = now(); openThere(run);
        return;
      }
      if (view.closed) { run.over = true; stopHearing(run, false); if (it === run) { if (isOpen()) leave(); else it = null; } else if (under === run) under = null; return; }
      if (run.view && view.id === run.view.id && view.n < run.view.n) return;     // an older screen that took longer
      const was = run.view?.lines?.join('\n');
      if (view.id !== run.view?.id || view.n !== run.view.n) run.shownAt = now();
      run.view = view;
      for (const r of view.reminders ?? []) if (!reminders.some((x) => x.id === r.id)) reminders.push({ ...r });
      if (it === run && isOpen()) {
        if (view.hear && run.heard !== view.hear) startHearing(run, view.hear);
        else if (!view.hear && run.hearing) stopHearing(run, false);
        if (was !== view.lines.join('\n')) redraw();
      }
      look(run);
    }
    const ready = (run) => run.view && !run.over && !run.opening && it === run && isOpen();
    /** Wait for the next screen. Asked again as long as the app is on the display. */
    function look(run) {
      if (run.looking || !ready(run) || now() < run.retryAt) return;
      run.looking = true;
      Promise.resolve().then(() => get(`app-look?s=${encodeURIComponent(run.view.id)}&n=${run.view.n}&lang=${encodeURIComponent(run.lang)}`))
        .then((v) => { run.looking = false; arrived(run, v); }, () => { run.looking = false; failed(run); });
    }
    /** One touch after the other, in the order they were made. */
    function touch(run, what) {
      if (!run.view) return;
      const body = { s: run.view.id, what, n: run.view.n, seen: now() - run.shownAt, lang: run.lang };
      if ((run.queued ?? 0) >= 6) return;
      run.queued = (run.queued ?? 0) + 1;
      run.sending = run.sending.then(() => (run.over ? null : post('app-touch', body))).then((v) => { run.queued--; if (v) arrived(run, v); }, () => { run.queued--; failed(run); });
    }

    // the microphone, for one answer: on only while the screen says "Listening"
    function startHearing(run, id) {
      stopHearing(run, false);
      const h = { id, chunks: [], bytes: 0, timer: setTimeout(() => stopHearing(run, true), HEAR_MS) };
      run.hearing = h; run.heard = id;
      Promise.resolve(hear((pcm) => { if (run.hearing === h && h.bytes < HEAR_BYTES) { h.chunks.push(pcm); h.bytes += pcm.length; } })).then((on) => {
        if (on || run.hearing !== h) return;
        clearTimeout(h.timer); run.hearing = null;
        sound(run, { hear: id, why: 'mic' });
      });
    }
    const sound = (run, body) => { Promise.resolve().then(() => post('app-sound', { s: run.view?.id, lang: run.lang, ...body })).then((v) => arrived(run, v), () => failed(run)); };
    /** done: what was heard is sent; or else it is thrown away. */
    function stopHearing(run, done, tellThere = done) {
      const h = run.hearing;
      if (!h) return;
      run.hearing = null; clearTimeout(h.timer); deaf();
      if (tellThere) sound(run, done && h.bytes ? { hear: h.id, sound: asText(h.chunks) } : { hear: h.id, why: 'no' });
    }

    function remind() {
      const due = reminders.find((r) => r.at <= now() && !r.busy);
      if (!due || it?.mode === 'remind') return;
      const show = () => {
        const shown = takeOver(() => { under = it?.mode === 'run' && !it.over && isOpen() ? it : null; if (it?.mode === 'run' && !under) drop(it); it = { mode: 'remind', lang: due.text.lang, reminder: due.text, shownAt: now() }; });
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
        if (tool.do === 'run') return runApp(tool.app, lang, tool.view);
        drop(session()); under = null;
        if (tool.do === 'list') it = { mode: 'list', lang, apps: tool.apps, at: 0, note: tool.note ?? '', shownAt: now() };
        else if (tool.do === 'ready') it = { mode: 'ready', lang, app: tool.app, shownAt: now() };
        else if (tool.do === 'delete') it = { mode: 'delete', lang, ticket: tool.ticket, name: tool.name, step: 'ask', shownAt: now() };
        else return false;
        return open();
      },
      screen() {
        const t = w();
        if (!it) return [''];
        if (it.mode === 'run') {
          if (it.fails >= 2 || (it.fails && !it.view)) return [cut(it.app.name), '', ...wrap(it.why || t.gone, LINE_WIDTH, 5), '', t.again];
          return it.view ? it.view.lines : [cut(it.app.name), '', t.opening];
        }
        if (it.mode === 'list') {
          const rows = LINES - 3 - (it.note ? 1 : 0), from = Math.max(0, Math.min(it.at - 2, it.apps.length - rows)), chosen = it.apps[it.at];
          return [`${t.apps}${it.apps.length > rows ? `   ${it.at + 1}/${it.apps.length}` : ''}`, ...(it.note ? [cut(it.note)] : []),
            ...it.apps.slice(from, from + rows).map((a) => cut(`${a === chosen ? '> ' : '   '}${a.name}`)), cut(chosen.about) || ' ', t.open];
        }
        if (it.mode === 'ready') return [name(t.ready, it.app.name), '', ...wrap(it.app.about, LINE_WIDTH, 4), '', t.readyKeys];
        if (it.mode === 'delete') return [t.remove, '', cut(it.name), '', ...wrap(t.removeAll, LINE_WIDTH, 2), '', it.step === 'ask' ? t.removeKeys : t.busy];
        return [cut(it.reminder.name), '', ...wrap(it.reminder.text, LINE_WIDTH, 4), '', t.remindKeys];
      },
      tap() {
        if (it.mode === 'run') {
          const run = it;
          if (run.fails >= 2 || (run.fails && !run.view)) { run.fails = 0; run.retryAt = 0; if (run.view) look(run); else openThere(run); return undefined; }
          if (run.hearing) { stopHearing(run, true); return undefined; }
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
        Promise.resolve().then(() => post('app-delete', { ticket: was.ticket })).then((r) => { if (it === was && isOpen()) { it = null; tell(r.ok ? name(t.removed, was.name) : t.late); } },
          (e) => { if (it === was && isOpen()) { it = null; tell(e.message); } });
        return undefined;
      },
      up() { if (it.mode === 'run') touch(it, 'up'); else if (it.mode === 'list') it.at = Math.max(0, it.at - 1); },
      down() { if (it.mode === 'run') touch(it, 'down'); else if (it.mode === 'list') it.at = Math.min(it.apps.length - 1, it.at + 1); },
      /** A double tap closes the app; on a question by CanUEven it is "no". */
      close() {
        if (it?.mode === 'run') {
          if (it.hearing) { stopHearing(it, false, true); return STAY; }
          if (it.view?.asks && it.fails < 2) { touch(it, 'no'); return STAY; }
          drop(it);
        }
        if (it?.mode === 'remind' && under) { it = under; under = null; it.shownAt = now(); look(it); return STAY; }
        it = null;
        return undefined;
      },
      away() { drop(session()); under = null; it = null; },
      tick() {
        // the page was opened (again): what is still to come is asked for once
        if (!asked) { asked = true; Promise.resolve().then(() => get('app-reminders')).then((r) => { for (const x of r.reminders ?? []) if (!reminders.some((y) => y.id === x.id)) reminders.push(x); }).catch(() => { asked = 'no'; }); }
        if (session()?.hearing && !(it === session() && isOpen())) stopHearing(session(), false, true);   // something covers it: the microphone is off
        if (it?.mode === 'run') { if (it.fails && !it.view && !it.opening && isOpen() && now() >= it.retryAt && it.fails < 4) openThere(it); else look(it); }
        remind();
      },
      keeps: () => (session() ? name(w().holds, session().app.name) : ''),
      forget() { drop(session()); under = null; it = null; reminders = []; },
    };
  },
};
