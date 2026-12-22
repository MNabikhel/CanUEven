// Help on the glasses, "what do you hold?" and "forget everything" (the tool), and the first
// steps: a guided first question, shown once, and one tip at a time under the answers after it.
import { wordsFor } from './card.js';
import { canPaint, pickOne } from './pick.js';
import { cut, wrap, widthOf, inLanguage, LINE_WIDTH, LINES, STAY } from './text.js';

const PASS = 'pass';                                        // as in index.js, which reads this file
const WORDS = {
  en: {
    help: 'What you can say', open: 'Tap: open   Swipe: move   Double tap: close', onlyBack: 'Tap: back', tryBack: 'Tap: try   Swipe: move   Double tap: back', showBack: 'Tap: show   Swipe: move   Double tap: back',
    hold: 'What CanUEven holds', forget: 'Forgotten', fresh: 'New conversation', more: 'Tap: talk   Swipe: more   Double tap: close', last: 'Tap: talk   Swipe: back   Double tap: close', only: 'Tap: talk   Double tap: close', here: 'Kept for you: {t}', gone: 'Also gone: {t}',
    first: ['Your first question:', '', '1. Tap the touchpad once.', '2. Say: Why is the sky blue?', '3. Tap once more to send it.'],
    listening: ['Listening...', 'Say: Why is the sky blue?', 'Then tap once to send.'],
    after: 'That is all it takes: tap, speak, tap. Ask "what can you do?" to see more.',
    afterHold: 'That is all it takes: hold, speak, let go. Ask "what can you do?" to see more.',
    silent: 'Wait for "Listening...", then speak at your normal volume.',
    tip: 'Tip: ', tips: {
      hold: 'hold the touchpad while you speak, and let go to send.', timer: 'say "set a timer for five minutes".', help: 'ask "what can you do?" for more to try.',
      list: 'say "make a packing list for a weekend". Later: "show my list".', mandarin: 'you can ask in Mandarin too.', forget: 'say "forget everything" to clear what was asked.', leave: 'double tap on an answer to close it. On the first screen it leaves CanUEven.',
    },
  },
  zh: {
    help: '你可以说', open: '轻点：打开   滑动：移动   点两下：关闭', onlyBack: '轻点：返回', tryBack: '轻点：试试   滑动：移动   点两下：返回', showBack: '轻点：看   滑动：移动   点两下：返回',
    hold: 'CanUEven 保存了什么', forget: '已忘掉', fresh: '新对话', more: '轻点：说话   滑动：更多   点两下：关闭', last: '轻点：说话   滑动：返回   点两下：关闭', only: '轻点：说话   点两下：关闭', here: '为你留着：{t}', gone: '也清除了：{t}',
    first: ['你的第一个问题：', '', '1. 轻点触摸板。', '2. 说：天空为什么是蓝色的？', '3. 再轻点一下发送。'],
    listening: ['正在听……', '说：天空为什么是蓝色的？', '然后轻点发送。'],
    after: '就这么简单：轻点，说话，再轻点一下。问“你能做什么”看看更多。',
    afterHold: '就这么简单：按住，说话，松开。问“你能做什么”看看更多。',
    silent: '等显示“正在听”后，用平常的音量说话。',
    tip: '提示：', tips: {
      hold: '按住触摸板说话，松开就发送。', timer: '可以说“五分钟计时”。', help: '问“你能做什么”看看更多。',
      list: '可以说“做一个周末行李清单”，以后说“显示清单”。', mandarin: '', forget: '说“忘掉一切”就会清除问过的内容。', leave: '点两下会关闭回答；在首页点两下，就会离开 CanUEven。',
    },
  },
  'zh-Hant': {
    help: '你可以說', open: '輕點：打開   滑動：移動   點兩下：關閉', onlyBack: '輕點：返回', tryBack: '輕點：試試   滑動：移動   點兩下：返回', showBack: '輕點：看   滑動：移動   點兩下：返回',
    hold: 'CanUEven 保存了什麼', forget: '已忘掉', fresh: '新對話', more: '輕點：說話   滑動：更多   點兩下：關閉', last: '輕點：說話   滑動：返回   點兩下：關閉', only: '輕點：說話   點兩下：關閉', here: '為你留著：{t}', gone: '也清除了：{t}',
    first: ['你的第一個問題：', '', '1. 輕點觸控板。', '2. 說：天空為什麼是藍色的？', '3. 再輕點一下傳送。'],
    listening: ['正在聽……', '說：天空為什麼是藍色的？', '然後輕點傳送。'],
    after: '就這麼簡單：輕點，說話，再輕點一下。問「你能做什麼」看看更多。',
    afterHold: '就這麼簡單：按住，說話，放開。問「你能做什麼」看看更多。',
    silent: '等顯示「正在聽」後，用平常的音量說話。',
    tip: '提示：', tips: {
      hold: '按住觸控板說話，放開就傳送。', timer: '可以說「五分鐘計時」。', help: '問「你能做什麼」看看更多。',
      list: '可以說「做一個週末行李清單」。', mandarin: '', forget: '說「忘掉一切」就會清除問過的內容。', leave: '點兩下會關閉回答；在首頁點兩下，就會離開 CanUEven。',
    },
  },
};

/** Sentences over as many screens as they need: [[line, ...], ...], a sentence kept whole where it fits. */
export function pagesOf(sentences, room) {
  const pages = [[]];
  for (const s of sentences) {
    const lines = wrap(s, LINE_WIDTH, 99);
    if (pages.at(-1).length && pages.at(-1).length + lines.length > room) pages.push([]);
    for (const line of lines) { if (pages.at(-1).length === room) pages.push([]); pages.at(-1).push(line); }
  }
  return pages;
}

export default {
  kind: 'touch',
  create({ open, leave, tell, ask, keeps = () => [], forget = () => {}, again = () => false }) {
    // Help: { groups: [{ icon, title, about, items }], at }, and in one of them { items, at, inside, title, from }; or { title, pages, at }
    let now = null, before = null;                          // before: as it was at the last tap
    const text = (title, sentences, lang) => { now = { title, pages: pagesOf(sentences, LINES - 3), at: 0, lang }; return open(); };
    return {
      take(tool) {
        const t = inLanguage(WORDS, tool.lang), mine = (words) => keeps().map((h) => words.replace('{t}', h));
        if (tool.do === 'help') { now = { groups: tool.groups, at: 0, lang: tool.lang }; return open(); }
        if (tool.do === 'guide') return again() ? leave() : tell(tool.text);
        if (tool.do === 'tell') return tell(tool.text);
        if (tool.do === 'hold') return text(t.hold, [tool.lines[0], ...mine(t.here), ...tool.lines.slice(1)], tool.lang);
        const gone = tool.do === 'forget' ? mine(t.gone) : [];
        if (tool.do === 'forget') forget();
        return text(tool.do === 'new' ? t.fresh : t.forget, [tool.lines[0], ...gone, ...tool.lines.slice(1)], tool.lang);
      },
      screen() {
        const t = inLanguage(WORDS, now.lang);
        if (now.pages) {
          const count = now.pages.length > 1 ? `  ${now.at + 1}/${now.pages.length}` : '';
          return [now.title + count, ...now.pages[now.at], '', now.pages.length === 1 ? t.only : now.at === now.pages.length - 1 ? t.last : t.more];
        }
        if (now.groups) {
          const { icon, title, about } = now.groups[now.at], of = now.groups.length;
          const words = [`${t.help}  ${now.at + 1}/${of}`, ...(of < 7 ? [''] : []), ...now.groups.map((g, i) => `${i === now.at ? '>' : '  '} ${g.title}`), t.open];
          return canPaint() ? pickOne({ top: t.help, icon, name: title, about, at: now.at, of, bottom: t.open, words }) : words;
        }
        const item = now.items[now.at], all = now.items.length;
        if (now.inside) return [cut(item.say), '', ...item.lines.flatMap((l) => wrap(l, LINE_WIDTH, 4)).slice(0, LINES - 4), '', t.onlyBack];
        const room = 4, from = Math.max(0, Math.min(now.at - 1, all - room)), count = `  ${now.at + 1}/${all}`;
        return [cut(now.title, LINE_WIDTH - widthOf(count)) + count,
          ...now.items.slice(from, from + room).map((i, n) => `${from + n === now.at ? '>' : '  '} ${cut(i.say, LINE_WIDTH - 3)}`), '',
          ...wrap(item.about, LINE_WIDTH, 2), item.lines ? t.showBack : t.tryBack];
      },
      tap() {
        before = { ...now };
        if (now.pages) return PASS;                         // a tap talks, as on the first screen
        if (now.groups) { const { title, items } = now.groups[now.at]; now = { items, title, at: 0, inside: false, lang: now.lang, from: now }; return undefined; }
        const item = now.items[now.at];
        if (item.lines) now.inside = !now.inside; else ask(item.say);
        return undefined;
      },
      untap() { if (before) now = before; before = null; },
      /** A double tap goes one step back: from a sentence to its group, from there to the groups. */
      close() { if (now?.inside) { now.inside = false; return STAY; } if (now?.from) { now = now.from; return STAY; } return undefined; },
      up() { if (!now.inside) now.at = Math.max(0, now.at - 1); },
      down() { if (!now.inside) now.at = Math.min((now.pages ?? now.groups ?? now.items).length - 1, now.at + 1); },
    };
  },
};

// ---- the first steps --------------------------------------------------------------------
const MOST = 2;                                             // answers a tip is shown under at most
const USED = -1;
const lineCount = (text) => text.split('\n').reduce((n, l) => n + Math.max(1, wrap(l, LINE_WIDTH, 99).length), 0);
const bytes = (text) => new TextEncoder().encode(text).length;

/** What the page remembers about a new wearer: whether the first question was asked, and which
 *  tips were shown or used. Nothing that was said. load() answers the saved text ('' or null when
 *  there is none yet), save(text) keeps it. When it can't be read, nothing is shown: better no
 *  guide than the same one every day. about(): { chinese: only Mandarin is spoken, mandarin: it is
 *  allowed, traditional }. */
export function makeFirst({ load, save = () => {}, about = () => ({}) }) {
  let state = null, quiet = 0;
  const lang = (zh) => (zh ? (about().traditional ? 'zh-Hant' : 'zh') : 'en');
  const words = (zh = about().chinese) => WORDS[lang(zh)];
  const keep = () => { try { Promise.resolve(save(JSON.stringify(state))).catch(() => {}); } catch { /* it is shown again next time */ } };
  const fresh = () => ({ asked: false, tips: {} });
  const used = (tip) => { if (state && state.tips[tip] !== USED) { state.tips[tip] = USED; keep(); } };
  const add = (text, line) => {
    const whole = `${text}\n\n${line}`;
    return lineCount(whole) <= LINES && bytes(whole) <= 999 ? whole : null;
  };
  return {
    async start() {
      try {
        const saved = await load();
        if (saved === '' || saved == null) { state = fresh(); return; }
        const was = typeof saved === 'string' ? JSON.parse(saved) : null;
        if (was && typeof was === 'object' && was.tips && typeof was.tips === 'object') state = { asked: was.asked === true, tips: { ...was.tips }, closed: Number(was.closed) || 0 };
      } catch { /* unreadable: off */ }
    },
    /** Shown the first question again, for someone new. False when it can't be. */
    again() { if (!state) return false; state.asked = false; return true; },
    /** The first screen: with the steps of a first question until one was answered. */
    ready: (text, lang = 'en') => [text, ...(state && !state.asked ? words().first : [wordsFor(lang).talk])].join('\n'),
    listening: (held, lang = 'en') => (!held && state && !state.asked ? words().listening.join('\n') : `${wordsFor(lang).voice.hear}\n${held ? wordsFor(lang).voice.goSend : wordsFor(lang).voice.tapSend}`),
    /** Are the steps of a first question still shown? */
    get guides() { return Boolean(state && !state.asked); },
    /** Has a double tap closed something twice? Until then the screens say that it does. */
    closes: () => !state || (state.closed ?? 0) >= 2,
    closed() { if (state && (state.closed ?? 0) < 2) { state.closed = (state.closed ?? 0) + 1; keep(); } },
    /** A spoken question was answered: the answer with a line under it, if there is one to show and room for it. */
    answered(text, { heard = '', zh = false, byHold = false, picture = false } = {}) {
      quiet = 0;
      if (!state || !heard) return text;
      if (/Work IQ[)）]$/.test(text)) return text;          // where an answer came from stays its last line
      const w = words(zh);
      if (zh && !about().chinese) used('mandarin');
      if (!state.asked) { state.asked = true; keep(); return add(text, byHold ? w.afterHold : w.after) ?? text; }
      // while a picture is in use a double tap forgets it, and an answer can say what a double tap does there
      const leaves = !picture && !/double tap|点两下|點兩下/i.test(text);
      const could = Object.keys(w.tips).filter((k) => w.tips[k] && (state.tips[k] ?? 0) !== USED && (state.tips[k] ?? 0) < MOST && (k !== 'leave' || leaves) && (k !== 'mandarin' || (about().mandarin && !about().chinese)));
      const tip = could.find((k) => !state.tips[k]) ?? could[0];   // each one once, before any of them again
      const whole = tip && add(text, w.tip + w.tips[tip]);
      if (!whole) return text;                              // not counted: it was not seen
      state.tips[tip] = (state.tips[tip] ?? 0) + 1; keep();
      return whole;
    },
    /** Nothing was heard: the second time in a row, what to do differently. */
    silent: (text) => (++quiet >= 2 ? `${text}\n\n${words().silent}` : text),
    /** Something a tip is about was used, or a tool was opened. */
    used,
    opened(tool) {
      if (!state) return;
      if (!state.asked) { state.asked = true; keep(); }
      if (tool.kind === 'timer' || tool.kind === 'list') used(tool.kind);
      if (tool.kind === 'touch' && tool.do === 'help') used('help');
      if (tool.kind === 'touch' && (tool.do === 'forget' || tool.do === 'new')) used('forget');
    },
  };
}
