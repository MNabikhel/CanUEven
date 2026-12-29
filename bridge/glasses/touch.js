// Help on the glasses, "what do you hold?" and "forget everything" (the tool), and the first
// steps: a guided first question, shown once, and one tip at a time under the answers after it.
import { wordsFor } from './card.js';
import { keys } from './menu.js';
import { canPaint, pickOne } from './pick.js';
import { cut, wrap, widthOf, inLanguage, LINE_WIDTH, LINES, PASS, STAY } from './text.js';

const WORDS = {
  en: {
    help: 'What you can say', like: 'like: {t}',
    hold: 'What CanUEven holds', forget: 'Forgotten', fresh: 'New conversation', here: 'Kept for you: {t}', gone: 'Also gone: {t}',
    first: ['Your first question:', '', '1. Tap the touchpad once.', '2. Say: Why is the sky blue?', '3. Tap again to send.'],
    listening: ['Listening...', 'Say: Why is the sky blue?', 'Then tap to send.'],
    noAi: { first: ['Try this first:', '', '1. Tap the touchpad once.', '2. Say: Set a timer for five minutes', '3. Tap again to send.'], listening: ['Listening...', 'Say: Set a timer for five minutes', 'Then tap to send.'] },
    silent: 'Wait for "Listening...", then speak normally.',
    tips: { hold: 'Tip: hold to speak, let go to send.', help: 'Tip: ask "What can you do?"', leave: 'Tip: double tap closes an answer.' },
  },
  zh: {
    help: '你可以说', like: '例如：{t}',
    hold: 'CanUEven 保存了什么', forget: '已忘掉', fresh: '新对话', here: '为你留着：{t}', gone: '也清除了：{t}',
    first: ['你的第一个问题：', '', '1. 轻点触控板。', '2. 说：天空为什么是蓝色的？', '3. 再轻点一下发送。'],
    listening: ['正在听……', '说：天空为什么是蓝色的？', '然后轻点发送。'],
    noAi: { first: ['先试试这个：', '', '1. 轻点触控板。', '2. 说：定一个五分钟的计时器', '3. 再轻点一下发送。'], listening: ['正在听……', '说：定一个五分钟的计时器', '然后轻点发送。'] },
    silent: '等显示“正在听”后，用平常的音量说话。',
    tips: { hold: '提示：按住说话，松开就发送。', help: '提示：问“你能做什么？”', leave: '提示：点两下就会关闭回答。' },
  },
  'zh-Hant': {
    help: '你可以說', like: '例如：{t}',
    hold: 'CanUEven 儲存了什麼', forget: '已忘掉', fresh: '新對話', here: '為你留著：{t}', gone: '也清除了：{t}',
    first: ['你的第一個問題：', '', '1. 輕點觸控板。', '2. 說：天空為什麼是藍色的？', '3. 再輕點一下傳送。'],
    listening: ['正在聽……', '說：天空為什麼是藍色的？', '然後輕點傳送。'],
    noAi: { first: ['先試試這個：', '', '1. 輕點觸控板。', '2. 說：定一個五分鐘的計時器', '3. 再輕點一下傳送。'], listening: ['正在聽……', '說：定一個五分鐘的計時器', '然後輕點傳送。'] },
    silent: '等顯示「正在聽」後，用平常的音量說話。',
    tips: { hold: '提示：按住說話，放開就傳送。', help: '提示：問「你能做什麼？」', leave: '提示：點兩下就會關閉回答。' },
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

const LETTERS = /[\p{L}\p{N}]/gu, bare = (s) => (s.toLowerCase().match(LETTERS) ?? []).join('');
/** A sentence of Help that was begun ("Make me an app that ...", 给我做一个……的应用) with what was said for its end. Somebody
 *  who said the start as well, or part of it, does not get it twice. */
export function finished(start, said) {
  const [head, tail = ''] = String(start ?? '').split(/\s*(?:\.\.\.|……)/).map((p) => p.trim()), plain = said.trim();
  if (!head) return plain;
  const spaced = !/[\u3400-\u9fff]/.test(head), parts = (t) => (spaced ? t.toLowerCase().replace(/[^\p{L}\p{N}\s']/gu, '').split(/\s+/).filter(Boolean) : [...bare(t)]);
  const wanted = parts(head), first = parts(plain).slice(0, wanted.length + 1);
  // "an app that counts my push-ups": the end of the start is left out of what was said
  let rest = plain;
  for (let n = wanted.length - 1; n > 0; n--) {
    if (parts(plain).slice(0, n).join(' ') !== wanted.slice(-n).join(' ')) continue;
    rest = spaced ? plain.split(/\s+/).slice(n).join(' ') : [...plain].slice(n).join(''); break;
  }
  // the whole start in other words ("Make an app which ...") stays as it was said
  if (rest === plain && first.length >= wanted.length * 0.6 && wanted.filter((w) => first.includes(w)).length >= wanted.length * 0.6) return plain;
  rest = rest.replace(/^[\s,.:;，。：；]+/u, '');
  if (!rest) return plain;
  if (spaced && !head.endsWith(':')) rest = rest.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
  const end = tail ? rest.replace(/[\s.。!！]+$/u, '') : rest;
  return `${head}${spaced ? ' ' : ''}${end}${tail && !end.endsWith(tail) ? tail : ''}`;
}
/** Without a microphone (the phone page in a browser, Try it on the computer) the sentence waits in the box, with the
 *  cursor where its end goes. */
export function inTheBox(what, box = globalThis.document?.getElementById?.('q')) {
  if (!what || !box) return;
  const [head, tail = ''] = what.start.split(/\s*(?:\.\.\.|……)/), start = head && !/[\u3400-\u9fff]/.test(head) ? `${head} ` : head;
  box.value = start + tail || what.say; box.focus?.(); box.setSelectionRange?.(start.length || box.value.length, start.length || box.value.length);
}

export default {
  kind: 'touch',
  create({ open, leave, tell, ask, finish = inTheBox, unfinished = () => false, keeps = () => [], forget = () => {}, again = () => false }) {
    // Help: { groups: [{ icon, title, about, items }], at }, and in one of them { items, at, inside, title, from }; or { title, pages, at }
    let now = null, before = null;                          // before: as it was at the last tap
    const text = (title, sentences, lang, more = []) => { now = { title, pages: [sentences, more].filter((p) => p.length).flatMap((p) => pagesOf(p, LINES - 3)), at: 0, lang }; return open(); };
    return {
      take(tool) {
        const t = inLanguage(WORDS, tool.lang), mine = (words, forgetting) => keeps(forgetting).map((h) => words.replace('{t}', h));
        if (tool.do === 'help') { now = { groups: tool.groups, at: 0, lang: tool.lang }; return open(); }
        if (tool.do === 'guide') return again() ? leave() : tell(tool.text);
        if (tool.do === 'tell') return tell(tool.text);
        if (tool.do === 'hold') return text(t.hold, [...tool.lines.slice(0, 2), ...mine(t.here), ...tool.lines.slice(2)], tool.lang, tool.more);
        const gone = tool.do === 'forget' ? mine(t.gone, true) : [];
        if (tool.do === 'forget') forget();
        return text(tool.do === 'new' ? t.fresh : t.forget, [tool.lines[0], ...gone, ...tool.lines.slice(1)], tool.lang);
      },
      screen() {
        const t = inLanguage(WORDS, now.lang), can = (...which) => keys(now.lang, ...which);
        if (now.pages) {
          const count = now.pages.length > 1 ? `  ${now.at + 1}/${now.pages.length}` : '';
          return [now.title + count, ...now.pages[now.at], '', can('talk', now.pages.length > 1 && 'move', 'close')];
        }
        if (now.groups) {
          const { icon, title, about } = now.groups[now.at], of = now.groups.length;
          const words = [`${t.help}  ${now.at + 1}/${of}`, ...(of < 7 ? [''] : []), ...now.groups.map((g, i) => `${i === now.at ? '>' : '  '} ${g.title}`), can('open', 'move', 'close')];
          return canPaint() ? pickOne({ title: t.help, count: `${now.at + 1}/${of}`, icon, name: title, about, bottom: can('open', 'move', 'close'), words }) : words;
        }
        const item = now.items[now.at], all = now.items.length;
        if (now.inside) return [cut(item.say), '', ...item.lines.flatMap((l) => wrap(l, LINE_WIDTH, 4)).slice(0, LINES - 4), '', can('goBack')];
        const room = 4, from = Math.max(0, Math.min(now.at - 1, all - room)), count = `  ${now.at + 1}/${all}`;
        return [cut(now.title, LINE_WIDTH - widthOf(count)) + count,
          ...now.items.slice(from, from + room).map((i, n) => `${from + n === now.at ? '>' : '  '} ${cut(i.say, LINE_WIDTH - 3)}`), '',
          ...wrap(item.about, LINE_WIDTH, 2), can(item.lines ? 'show' : item.start !== undefined ? 'say' : 'test', 'move', 'back')];
      },
      tap() {
        before = { ...now };
        if (now.pages) return PASS;                         // a tap talks, as on the first screen
        if (now.groups) { const { title, items } = now.groups[now.at]; now = { items, title, at: 0, inside: false, lang: now.lang, from: now }; return undefined; }
        const item = now.items[now.at];
        if (item.lines) now.inside = !now.inside;
        // "Make me an app that ...": the person says the rest of it. A double tap there comes back to this line
        else if (item.start !== undefined) finish({ say: item.say, start: item.start, like: item.like ? inLanguage(WORDS, now.lang).like.replace('{t}', item.like) : '' });
        else ask(item.say);
        return undefined;
      },
      comesBack: () => Boolean(unfinished()), comesUp() { finish(null); },
      untap() { if (before) now = before; before = null; },
      /** A double tap goes one step back: from a sentence to its group, from there to the groups. */
      close() { if (now?.inside) { now.inside = false; return STAY; } if (now?.from) { now = now.from; return STAY; } return undefined; },
      up() { if (!now.inside) now.at = Math.max(0, now.at - 1); },
      down() { if (!now.inside) now.at = Math.min((now.pages ?? now.groups ?? now.items).length - 1, now.at + 1); },
    };
  },
};

// ---- the first steps --------------------------------------------------------------------
/** What the page remembers about a new wearer: whether the first question was asked, and which of the three
 *  tips were shown or are known. Nothing that was said. load() answers the saved text ('' or null when
 *  there is none yet), save(text) keeps it. When it can't be read, nothing is shown: better no
 *  guide than the same one every day. lang is the language of the glasses' own words. */
export function makeFirst({ load, save = () => {} }) {
  let state = null, quiet = 0;
  const words = (lang) => inLanguage(WORDS, lang);
  const keep = () => { try { Promise.resolve(save(JSON.stringify(state))).catch(() => {}); } catch { /* it is shown again next time */ } };
  const done = (tip) => { if (state && !state.tips[tip]) { state.tips[tip] = 1; keep(); } };
  return {
    async start() {
      try {
        const saved = await load();
        if (saved === '' || saved == null) { state = { asked: false, tips: {} }; return; }
        // tips: a number for each; an older CanUEven had more of them, and showed each one twice
        const was = typeof saved === 'string' ? JSON.parse(saved) : null;
        if (was && typeof was === 'object' && was.tips && typeof was.tips === 'object') state = { asked: was.asked === true, tips: { ...was.tips }, closed: Number(was.closed) || 0 };
      } catch { /* unreadable: off */ }
    },
    /** Shown the first question again, for someone new. False when it can't be. */
    again() { if (!state) return false; state.asked = false; return true; },
    /** The first screen: with the steps of a first question until one was answered. ai: is one chosen? Without, they name a sentence that needs none. */
    ready: (text, lang = 'en', ai = true) => [text, ...(state && !state.asked ? (ai ? words(lang) : words(lang).noAi).first : [wordsFor(lang).talk])].join('\n'),
    listening: (held, lang = 'en', ai = true) => (!held && state && !state.asked ? (ai ? words(lang) : words(lang).noAi).listening.join('\n') : `${wordsFor(lang).voice.hear}\n${held ? wordsFor(lang).voice.goSend : wordsFor(lang).voice.tapSend}`),
    /** Are the steps of a first question still shown? */
    get guides() { return Boolean(state && !state.asked); },
    /** Has a double tap closed something twice? Until then the screens say that it does. */
    closes: () => !state || (state.closed ?? 0) >= 2,
    closed() { if (state && (state.closed ?? 0) < 2) { state.closed = (state.closed ?? 0) + 1; keep(); } },
    /** The model answered a spoken question: the line to show under it, or ''. fits: there is room for one, and the
     *  answer is a plain one. Each tip is shown once. */
    answered(text, { lang = 'en', byHold = false, picture = false, fits = true } = {}) {
      quiet = 0;
      if (!state) return '';
      if (!state.asked) { state.asked = true; keep(); }
      if (byHold) done('hold');
      // an answer that asks something back wants an answer, not a tip. With a picture in use a double tap forgets that first
      if (!fits || /[?？]\s*$/.test(text)) return '';
      const { tips } = words(lang), tip = Object.keys(tips).find((k) => !state.tips[k] && !(k === 'leave' && picture));
      if (!tip) return '';
      done(tip);
      return tips[tip];
    },
    /** Nothing was heard: the second time in a row, what to do differently. */
    silent: (lang = 'en') => (++quiet >= 2 ? words(lang).silent : ''),
    /** What a tip is about was done, or a tool was opened. */
    used: done,
    opened(tool) {
      if (!state) return;
      if (!state.asked) { state.asked = true; keep(); }
      if (tool.kind === 'touch' && tool.do === 'help') done('help');
    },
  };
}
