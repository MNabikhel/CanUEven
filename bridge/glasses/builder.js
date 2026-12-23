// An app that is being made: how far it is, the one question there may be, and "Next Up is ready.
// Tap to open." It goes on behind other screens, and takes the display when there is something to say.
import { cut, wrap, clock, inLanguage, LINE_WIDTH, LINES, PASS, STAY } from './text.js';

const ASK_EVERY = 3000, GIVE_UP = 3 * 3600000;   // three apps in a row, each corrected three times by a slow model
const EARLY_MS = 600;                      // a tap this soon was meant for what was on the display before
const STILL_HERE = 30000, COMES_BACK = 75000, TIMES = 3;    // the question: how often the computer hears it is shown, when one nobody answered is shown again, and how often
const WORDS = {
  en: {
    making: 'Building your app', changing: 'Changing your app', waiting: 'Waiting its turn', writing: 'The model is writing it', trying: 'Trying it out', fixing: 'Correcting it', buildKeys: 'Tap: stop   Double tap: hide', stopBuild: 'Stop building this app?', stopChange: 'Stop changing this app?', stopKeys: 'Tap: yes   Swipe: go on', stopped: 'Stopped. No app is built.', kept: 'Stopped. The app is as it was.', sent: 'The wish goes to {c}',
    ready: '"{n}" is ready.', changed: '"{n}" is changed.', openKeys: 'Tap: open   Double tap: later', question: 'About your app:', askKeys: 'Tap: answer   Double tap: you decide', openAskKeys: 'Tap: answer   Double tap: never mind',
    failed: 'The app could not be built.', notChanged: 'It could not be changed.', asItWas: 'The app is as it was.', cannot: 'This app cannot be built.', failKeys: 'Tap: say it again   Double tap: close', small: 'Too much for the model on your computer.', waits: 'Your wish waits on the screen Apps there.', simplerKeys: 'Tap: say it more simply   Double tap: close', backKeys: 'Tap: open   Double tap: close', note: 'App: {t}', lost: 'The app is not being built any more.\nAsk for it again.',
    offer: 'Build this as an app?', offerKeys: 'Tap: build it   Double tap: just answer', starting: 'One moment...', late: 'That was too long ago. Say it once more.', change: 'To change it, just say how',
  },
  zh: {
    making: '正在制作应用', changing: '正在修改应用', waiting: '在排队', writing: '模型正在写', trying: '正在试运行', fixing: '正在改正', buildKeys: '轻点：停止   点两下：隐藏', stopBuild: '停止制作这个应用吗？', stopChange: '停止修改这个应用吗？', stopKeys: '轻点：是   滑动：继续', stopped: '已停止，没有制作应用。', kept: '已停止，应用没有改动。', sent: '你的要求会发送给 {c}',
    ready: '“{n}”做好了。', changed: '“{n}”改好了。', openKeys: '轻点：打开   点两下：以后', question: '关于你的应用：', askKeys: '轻点：回答   点两下：你来决定', openAskKeys: '轻点：回答   点两下：算了',
    failed: '应用没有做成。', notChanged: '没有改成。', asItWas: '应用还是原来的样子。', cannot: '这个应用做不了。', failKeys: '轻点：再说一次   点两下：关闭', small: '对你电脑上的模型来说太难了。', waits: '你的要求留在电脑的“应用”页面。', simplerKeys: '轻点：说简单一点   点两下：关闭', backKeys: '轻点：打开   点两下：关闭', note: '应用：{t}', lost: '这个应用已经不在制作了。\n请再说一次。',
    offer: '要做成应用吗？', offerKeys: '轻点：开始制作   点两下：直接回答', starting: '请稍等……', late: '时间太久了，请再说一次。', change: '想改的话，直接说',
  },
  'zh-Hant': {
    making: '正在製作應用', changing: '正在修改應用', waiting: '在排隊', writing: '模型正在寫', trying: '正在試運行', fixing: '正在改正', buildKeys: '輕點：停止   點兩下：隱藏', stopBuild: '停止製作這個應用嗎？', stopChange: '停止修改這個應用嗎？', stopKeys: '輕點：是   滑動：繼續', stopped: '已停止，沒有製作應用。', kept: '已停止，應用沒有改動。', sent: '你的要求會發送給 {c}',
    ready: '「{n}」做好了。', changed: '「{n}」改好了。', openKeys: '輕點：打開   點兩下：以後', question: '關於你的應用：', askKeys: '輕點：回答   點兩下：你來決定', openAskKeys: '輕點：回答   點兩下：算了',
    failed: '應用沒有做成。', notChanged: '沒有改成。', asItWas: '應用還是原來的樣子。', cannot: '這個應用做不了。', failKeys: '輕點：再說一次   點兩下：關閉', small: '對你電腦上的模型來說太難了。', waits: '你的要求留在電腦的「應用」頁面。', simplerKeys: '輕點：說簡單一點   點兩下：關閉', backKeys: '輕點：打開   點兩下：關閉', note: '應用：{t}', lost: '這個應用已經不在製作了。\n請再說一次。',
    offer: '要做成應用嗎？', offerKeys: '輕點：開始製作   點兩下：直接回答', starting: '請稍等……', late: '時間太久了，請再說一次。', change: '想改的話，直接說',
  },
};

// ---- the same as pictures: how far it is, and the app that is ready ----
const EVERY = 2000;                          // a picture now and then: each is a lot to send
const STEPS = ['writing', 'trying', 'fixing'];
/** A ring in three parts for writing it, trying it out and correcting it, the time in it, and lines that grow like the app's code. */
export function waitPicture({ title, wish = '', doing, step, time, written = 0, beat = 0, sent = '', bottom }) {
  const at = STEPS.indexOf(step), part = (i) => [i * 120 + 6, i * 120 + 114], sweep = (beat % 6 + 1) / 6;
  const rows = Math.min(10, step === 'writing' ? Math.floor(written / 400) : at > 0 ? 10 : 0), long = [70, 110, 46, 92, 60, 120, 84, 40, 100, 66];
  return { bottom, shapes: [
    ...STEPS.flatMap((_, i) => { const [from, to] = part(i); return [
      { arc: [130, 128, 92, from, to], line: 3, width: 10 },
      ...(at > i ? [{ arc: [130, 128, 92, from, to], line: 12, width: 10 }] : at === i ? [{ arc: [130, 128, 92, from, from + (to - from) * sweep], line: 15, width: 10 }] : []),
    ]; }),
    { text: time, at: [130, 128], size: 46, bold: true, align: 'center' },
    { text: title, at: [256, 40], size: 26, bold: true, room: 306 },
    ...(wish ? [{ text: wish, at: [256, 92], size: 21, light: 8, room: 306, lines: 2 }] : []),
    { text: doing, at: [256, sent ? 144 : 150], size: 23, light: 13, room: 306 },
    ...(sent ? [{ text: sent, at: [256, 174], size: 19, light: 8, room: 306 }] : []),
    // two columns of short lines: code, being written
    ...long.map((w, i) => { const x = 256 + (i > 4 ? 156 : 0) + (i % 5 && i % 5 < 4 ? 14 : 0), y = (sent ? 205 : 184) + (i % 5) * (sent ? 11 : 14); return { path: [x, y, x + w, y], line: i < rows ? 9 : 2, width: 4 }; }),
  ] };
}
/** "Build this as an app?" in large letters, and the wish under it. */
export const offerPicture = ({ title, wish, bottom }) => ({ bottom, shapes: [
  { icon: 'plus', at: [50, 52], size: 48 },
  { text: title, at: [92, 50], size: 38, bold: true, room: 470 },
  { text: wish, at: [28, 144], size: 27, light: 11, room: 520, lines: 3 },
] });
/** Its name and, in a small display beside it, how it opens. first: { shapes, bottom }, with made-up data. */
export function readyPicture({ text, first, bottom, hint = '' }) {
  const small = 0.5, x = 274, y = 50;
  // a long name is written smaller, for "ready" comes after it
  const long = [...text].reduce((n, c) => n + (c > '\u2e80' ? 2 : 1), 0) > 38;
  return { bottom, shapes: [
    { box: [x - 6, y - 6, 576 * small + 8, 288 * small + 12], line: 6, width: 2, round: 14 },
    { group: [...first.shapes, { text: first.bottom ?? '', at: [8, 271], size: 20, light: 9, room: 560 }], at: [x, y], scale: small },
    { icon: 'check', at: [44, 62], size: 48 },
    { text, at: [20, long ? 146 : hint ? 142 : 152], size: long ? 22 : hint ? 28 : 32, bold: true, room: 236, lines: long ? 4 : 3 },
    ...(hint ? [{ text: hint, at: [20, 222], size: 20, light: 8, room: 548 }] : []),
  ] };
}

export default {
  kind: 'builder',
  create({ now, open, leave, tell, takeOver, isOpen, redraw, get, post, ask, other, sure = () => true }) {
    const watched = new Map();             // id -> { lang, since }: apps to hear about
    let startedAt = -Infinity;             // when a tap on the offer began a build
    let shown = null;                      // what this tool shows: { id, lang, state, ... }
    const waiting = [];                    // news that found the display taken
    let askedAt = 0, asking = false, saidAt = -Infinity;
    let stopping = null;                   // { id, at }: a tap on the building screen asks before anything is stopped
    const asks = () => Boolean(stopping && shown?.id === stopping.id && shown.state === 'building');
    const w = (lang = shown?.lang) => inLanguage(WORDS, lang);
    const doing = (s) => (s.step === 'waiting' ? w(s.lang).waiting : s.step === 'trying' ? w(s.lang).trying : s.step === 'fixing' ? w(s.lang).fixing : w(s.lang).writing);
    /** Changes every five seconds: each change is a message to the glasses. */
    const since = (s) => clock(Math.floor(Math.max(0, now() - s.since) / 5000) * 5);
    const settled = (s) => s.state !== 'building';
    /** Building can cost money, so it waits until the tap was surely one, and not the start of Even's menu. */
    async function start() {
      const was = shown;
      was.step = 'busy';
      if (!await sure()) { was.step = 'ask'; if (shown === was) redraw(); return; }
      let got;
      try { got = await post('builder-start', { ticket: was.ticket }); } catch (e) { got = { why: e.message }; }
      if (got.id) { watched.set(got.id, { lang: was.lang, since: now(), seenAt: now() }); askedAt = 0; look(); }
      if (shown !== was) return;                                           // something else is on the display: it says when it is ready
      startedAt = now();
      shown = got.id ? { id: got.id, lang: was.lang, state: 'building', step: 'writing', since: now(), request: was.wish } : { lang: was.lang, state: 'failed', late: got.late, why: got.late ? w().late : got.why };
      redraw();
    }

    /** The second tap: the app is not built. */
    async function stop() {
      const was = stopping, { lang, change } = shown;
      was.busy = true;
      if (!await sure()) { was.busy = false; return; }
      try { await post('builder-stop', { id: was.id }); } catch (e) { stopping = null; shown = { lang, state: 'failed', late: true, why: e.message }; redraw(); return; }
      watched.delete(was.id);
      const mine = stopping === was && shown?.id === was.id && isOpen();
      if (stopping === was) stopping = null;
      if (mine) { shown = null; tell(change ? w(lang).kept : w(lang).stopped); }
    }

    /** News of one app. Something to say takes the display, once it is free. */
    function heard(id, news) {
      const mine = watched.get(id);
      if (!mine) return;
      const s = { ...news, id, lang: mine.lang, since: mine.since };
      mine.last = s;
      if (s.state !== 'building' && s.state !== 'asking') watched.delete(id);
      if (s.state === 'asking' && mine.told === s.question) {
        if (isOpen() && shown?.id === id) { mine.seenAt = now(); return; }
        if (waiting.some((x) => x.id === id) || mine.times >= TIMES || now() - mine.seenAt < COMES_BACK) return;
        waiting.push(s); tellNext(); return;                               // something else was said or came in between
      }
      if (!settled(s)) { if (shown?.id === id) { shown = s; redraw(); } return; }
      if (s.state === 'stopped' && shown?.id !== id) return;               // stopped on the computer: nothing to say
      waiting.push(s);
      tellNext();
    }
    function tellNext() {
      const s = waiting[0];
      if (!s || (isOpen() && shown && shown.id !== s.id && settled(shown))) return;   // the one before it is still being read
      const show = () => { shown = s; };
      if (isOpen()) { show(); open(); } else if (!takeOver(show)) return;
      waiting.shift();
      if (s.state === 'asking') { const mine = watched.get(s.id); if (mine) { mine.told = s.question; mine.seenAt = now(); mine.times = (mine.times ?? 0) + 1; } here(); }
    }
    /** The question is on the display: what is said now answers it. */
    function here() { saidAt = now(); post('builder-asked', { id: shown.id }).catch(() => {}); }
    async function look() {
      asking = true; askedAt = now();
      for (const [id, mine] of [...watched]) {
        if (now() - mine.since > GIVE_UP) { watched.delete(id); continue; }
        try { heard(id, await get(`builder-news?id=${id}`)); } catch { /* no answer right now: ask again in a moment, and go on with the next one */ }
      }
      asking = false;
    }
    return {
      take(tool) {
        if (tool.do === 'changed') { shown = { id: tool.id, lang: tool.lang, state: 'ready', name: tool.name, change: true, text: tool.text }; return open(); }
        if (tool.do === 'offer') { shown = { ...tool, state: 'offer', step: 'ask', at: now() }; return open(); }
        const before = watched.get(tool.id);
        watched.set(tool.id, { lang: tool.lang, since: before?.since ?? now(), told: before?.told, seenAt: now(), times: before?.times });
        shown = { id: tool.id, lang: tool.lang, state: 'building', step: 'writing', since: before?.since ?? now(), change: tool.change };
        askedAt = 0; look();
        return open();
      },
      screen() {
        const s = shown, t = w();
        if (!s || s.state === 'gone' || s.state === 'stopped') return t.lost;
        const room = LINES - 4;
        if (s.state === 'offer') return [t.offer, '', ...wrap(s.wish, LINE_WIDTH, room), '', s.step === 'busy' ? t.starting : t.offerKeys];
        if (asks()) return [s.change ? t.stopChange : t.stopBuild, '', t.stopKeys];
        if (s.state === 'building') return [s.change ? t.changing : t.making, '', ...(s.request ? wrap(s.request, LINE_WIDTH, 3) : []), '', cut(`${doing(s)}  ${since(s)}`), ...(s.to ? [cut(t.sent.replace('{c}', s.to))] : []), t.buildKeys];
        if (s.state === 'asking') return [t.question, '', ...wrap(s.question, LINE_WIDTH, room), '', s.open ? t.openAskKeys : t.askKeys];
        if (s.state === 'ready') return [...wrap(s.text ?? (s.change ? t.changed : t.ready).replace('{n}', s.name), LINE_WIDTH, 4), ...(s.hint ? ['', t.change] : []), '', t.openKeys];
        if (s.late) return [...wrap(s.why, LINE_WIDTH, room), '', t.failKeys];
        if (s.kind === 'small' && !s.change) return [...wrap(t.small, LINE_WIDTH, 2), '', ...wrap(t.waits, LINE_WIDTH, 2), '', t.simplerKeys];
        return [s.change ? t.notChanged : s.cannot ? t.cannot : t.failed, '', ...wrap(s.why, LINE_WIDTH, room - 1), ...(s.change ? [t.asItWas] : []), '', s.change ? t.backKeys : t.failKeys];
      },
      /** The same as shapes, while it is made and when it is ready. A question and bad news are read, so they stay text. */
      picture() {
        const s = shown, t = w(), words = () => [this.screen()].flat().filter(Boolean).join('\n');
        if (s?.state === 'offer') return { words: words(), ...offerPicture({ title: t.offer, wish: s.wish, bottom: s.step === 'busy' ? t.starting : t.offerKeys }) };
        if (asks()) return null;                              // a question is read: text
        if (s?.state === 'building') return { words: words(), ...waitPicture({ title: s.change ? t.changing : t.making, wish: s.request, doing: doing(s), step: s.step, time: since(s), written: s.written, beat: Math.floor(Math.max(0, now() - s.since) / EVERY), sent: s.to ? t.sent.replace('{c}', s.to) : '', bottom: t.buildKeys }) };
        if (s?.state === 'ready' && s.first?.shapes) return { words: words(), ...readyPicture({ text: s.text ?? (s.change ? t.changed : t.ready).replace('{n}', s.name), first: s.first, bottom: t.openKeys, hint: s.hint ? t.change : '' }) };
        return null;
      },
      tap() {
        const s = shown;
        if (!s || s.state === 'gone' || s.state === 'stopped') return PASS;
        if (s.state === 'offer') { if (s.step === 'ask' && now() - s.at >= EARLY_MS) start(); return undefined; }
        if (s.state === 'building') {                          // one touch never stops it: it asks, and the second says yes
          if (now() - startedAt < EARLY_MS) return undefined;  // the second of two quick taps on the offer
          if (!asks()) stopping = { id: s.id, at: now() };
          else if (now() - stopping.at >= EARLY_MS && !stopping.busy) stop();
          return undefined;
        }
        if (s.state === 'ready' || (s.state === 'failed' && s.change)) { shown = null; other('app').take({ kind: 'app', do: 'run', app: { id: s.id, name: s.name }, lang: s.lang }); return undefined; }      // by its id: a name nobody has any more would become a question
        return PASS;                                                       // the microphone: the answer, or the wish once more
      },
      up() { if (asks()) stopping = null; },
      down() { if (asks()) stopping = null; },
      close() {
        const s = shown;
        stopping = null;
        if (s?.state === 'offer' && s.step === 'ask') {                    // the same sentence, for the AI this time
          s.step = 'busy';
          // no connection: asking says so, in the words it always has
          post('builder-ask', { ticket: s.ticket, text: s.ask }).catch(() => ({})).then((got) => {
            if (shown !== s || !isOpen()) return;
            if (got.late) { shown = { lang: s.lang, state: 'failed', late: true, why: w().late }; redraw(); } else ask(s.ask);
          });
          return STAY;
        }
        shown = null;
        if (s?.state === 'asking') post('builder-decide', { id: s.id }).catch(() => {});
        return undefined;
      },
      covered() { stopping = null; if (shown?.state === 'asking') post('builder-asked', { id: shown.id, off: true }).catch(() => {}); saidAt = -Infinity; },
      comesUp() { if (shown?.state === 'asking' && watched.get(shown.id)?.told === shown.question) here(); },
      away() { shown = null; stopping = null; },
      /** What is said while it is made or has just become ready can be about it: "stop", "make the text bigger". */
      about: () => (shown?.id && ['building', 'asking', 'ready'].includes(shown.state) ? { kind: 'builder', id: shown.id } : null),
      note() { const last = [...watched.values()].at(-1)?.last; return last?.state === 'building' ? w(last.lang).note.replace('{t}', `${doing(last)}  ${since(last)}`) : ''; },
      forget() { stopping = null; waiting.length = 0; watched.clear(); shown = null; },
      tick() { if (isOpen() && shown?.state === 'building') redraw(); if (isOpen() && shown?.state === 'asking' && now() - saidAt >= STILL_HERE) here(); tellNext(); if (watched.size && !asking && now() - askedAt >= ASK_EVERY) look(); },
    };
  },
};
