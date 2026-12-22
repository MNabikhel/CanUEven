// An app that is being made: how far it is, the one question there may be, and "Next Up is ready.
// Tap to open." It goes on behind other screens, and takes the display when there is something to say.
import { cut, wrap, clock, inLanguage, LINE_WIDTH, LINES, PASS } from './text.js';

const ASK_EVERY = 3000, GIVE_UP = 3 * 3600000;   // three apps in a row, each corrected three times by a slow model
const STILL_HERE = 30000, COMES_BACK = 75000, TIMES = 3;    // the question: how often the computer hears it is shown, when one nobody answered is shown again, and how often
const WORDS = {
  en: {
    making: 'Building your app', changing: 'Changing your app', waiting: 'Waiting its turn', writing: 'The model is writing it', trying: 'Trying it out', fixing: 'Correcting it', goesOn: 'Double tap: close, it goes on',
    ready: '"{n}" is ready.', changed: '"{n}" is changed.', openKeys: 'Tap: open   Double tap: later', question: 'About your app:', askKeys: 'Tap: answer   Double tap: you decide', openAskKeys: 'Tap: answer   Double tap: never mind',
    failed: 'The app could not be built.', notChanged: 'It could not be changed.', asItWas: 'The app is as it was.', cannot: 'This app cannot be built.', failKeys: 'Tap: say it again   Double tap: close', backKeys: 'Tap: open   Double tap: close', note: 'App: {t}', openIt: 'open {n}', lost: 'The app is not being built any more.\nAsk for it again.',
  },
  zh: {
    making: '正在制作应用', changing: '正在修改应用', waiting: '在排队', writing: '模型正在写', trying: '正在试运行', fixing: '正在改正', goesOn: '点两下：关闭，继续制作',
    ready: '“{n}”做好了。', changed: '“{n}”改好了。', openKeys: '点一下：打开   点两下：以后', question: '关于你的应用：', askKeys: '点一下：回答   点两下：你来决定', openAskKeys: '点一下：回答   点两下：算了',
    failed: '应用没有做成。', notChanged: '没有改成。', asItWas: '应用还是原来的样子。', cannot: '这个应用做不了。', failKeys: '点一下：再说一次   点两下：关闭', backKeys: '点一下：打开   点两下：关闭', note: '应用：{t}', openIt: '打开{n}', lost: '这个应用已经不在制作了。\n请再说一次。',
  },
  'zh-Hant': {
    making: '正在製作應用', changing: '正在修改應用', waiting: '在排隊', writing: '模型正在寫', trying: '正在試運行', fixing: '正在改正', goesOn: '點兩下：關閉，繼續製作',
    ready: '「{n}」做好了。', changed: '「{n}」改好了。', openKeys: '點一下：打開   點兩下：以後', question: '關於你的應用：', askKeys: '點一下：回答   點兩下：你來決定', openAskKeys: '點一下：回答   點兩下：算了',
    failed: '應用沒有做成。', notChanged: '沒有改成。', asItWas: '應用還是原來的樣子。', cannot: '這個應用做不了。', failKeys: '點一下：再說一次   點兩下：關閉', backKeys: '點一下：打開   點兩下：關閉', note: '應用：{t}', openIt: '打開{n}', lost: '這個應用已經不在製作了。\n請再說一次。',
  },
};

export default {
  kind: 'builder',
  create({ now, open, leave, tell, takeOver, isOpen, redraw, get, post, ask }) {
    const watched = new Map();             // id -> { lang, since }: apps to hear about
    let shown = null;                      // what this tool shows: { id, lang, state, ... }
    const waiting = [];                    // news that found the display taken
    let askedAt = 0, asking = false, saidAt = -Infinity;
    const w = (lang = shown?.lang) => inLanguage(WORDS, lang);
    const doing = (s) => (s.step === 'waiting' ? w(s.lang).waiting : s.step === 'trying' ? w(s.lang).trying : s.step === 'fixing' ? w(s.lang).fixing : w(s.lang).writing);
    /** Changes every five seconds: each change is a message to the glasses. */
    const since = (s) => clock(Math.floor(Math.max(0, now() - s.since) / 5000) * 5);
    const settled = (s) => s.state !== 'building';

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
        if (s.state === 'building') return [s.change ? t.changing : t.making, '', ...(s.request ? wrap(s.request, LINE_WIDTH, 3) : []), '', cut(`${doing(s)}  ${since(s)}`), t.goesOn];
        if (s.state === 'asking') return [t.question, '', ...wrap(s.question, LINE_WIDTH, room), '', s.open ? t.openAskKeys : t.askKeys];
        if (s.state === 'ready') return [...wrap(s.text ?? (s.change ? t.changed : t.ready).replace('{n}', s.name), LINE_WIDTH, 4), '', t.openKeys];
        return [s.change ? t.notChanged : s.cannot ? t.cannot : t.failed, '', ...wrap(s.why, LINE_WIDTH, room - 1), ...(s.change ? [t.asItWas] : []), '', s.change ? t.backKeys : t.failKeys];
      },
      tap() {
        const s = shown;
        if (!s || s.state === 'gone' || s.state === 'stopped') return PASS;
        if (s.state === 'building') return undefined;
        if (s.state === 'ready' || (s.state === 'failed' && s.change)) { shown = null; ask(w(s.lang).openIt.replace('{n}', s.name)); return undefined; }
        return PASS;                                                       // the microphone: the answer, or the wish once more
      },
      close() {
        const s = shown; shown = null;
        if (s?.state === 'asking') post('builder-decide', { id: s.id }).catch(() => {});
      },
      covered() { if (shown?.state === 'asking') post('builder-asked', { id: shown.id, off: true }).catch(() => {}); saidAt = -Infinity; },
      comesUp() { if (shown?.state === 'asking' && watched.get(shown.id)?.told === shown.question) here(); },
      away() { shown = null; },
      note() { const last = [...watched.values()].at(-1)?.last; return last?.state === 'building' ? w(last.lang).note.replace('{t}', `${doing(last)}  ${since(last)}`) : ''; },
      forget() { waiting.length = 0; },
      tick() { if (isOpen() && shown?.state === 'asking' && now() - saidAt >= STILL_HERE) here(); tellNext(); if (watched.size && !asking && now() - askedAt >= ASK_EVERY) look(); },
    };
  },
};
