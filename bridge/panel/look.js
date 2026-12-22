// Two things for the computer's own screens: the examples on "What to say", and the tools (a
// timer, a list, a quiz) on Try it, run by the same code as on the glasses (glasses/index.js).
import { sayingsFor, sayingsOff, GROUPS, sayingsLanguage } from '../glasses/sayings.js';
import { makeTools } from '../glasses/index.js';
import { paintOn } from './picture.js';
import { keepKeyboard, mostlyChinese } from '../glasses/keyboard.js';
import { pageLanguage, keepLanguage, inPlace } from '../glasses/language.js';
import { inWords } from './words.js';
import { twelve } from '../glasses/text.js';

const HOME = 'The answer appears here.';
// It needs a microphone and a phone to hold out, and this screen has neither.
const ELSEWHERE = {
  en: 'The interpreter works on the glasses, and on the page that opens on your phone. Ask for it there. Here you can try one sentence: "How do I say in Spanish: where is the station?"',
  zh: '翻译在眼镜上和手机打开的页面里使用，请在那里说这句话。在这里可以试一句话，例如“用西班牙语怎么说：车站在哪里？”',
  'zh-Hant': '翻譯在眼鏡上和手機打開的頁面裡使用，請在那裡說這句話。在這裡可以試一句話，例如「用西班牙語怎麼說：車站在哪裡？」',
};
// What works only after something was added or switched on: the screen where that is done.
const SETUP = {
  calendar: ['connectors', 'Connect your calendar', '连接日历', '連接日曆'],
  todos: ['connectors', 'Connect your to-do list', '连接待办清单', '連接待辦清單'],
  cards: ['things', 'Write cards', '写卡片', '寫卡片'],
  papers: ['things', 'Add a paper', '添加文件', '新增文件'],
  kept: ['things', 'Switch on keeping things', '打开“记下”功能', '打開「記下」功能'],
  talk: ['things', 'Write a talk', '写一篇讲稿', '寫一篇講稿'],
};
const make = (tag, cls = '', text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });

/** $: an element by its id. draw(text): into the black box. say(text): read out. busy(): is a
 *  question on its way. tryIt(text): ask it on Try it. build(text, examples): fill it in on Apps,
 *  unless something other than one of the examples is written there. */
export function makeLook({ $, draw: write, say, busy, call, post, tryIt, build, go = () => {} }) {
  keepKeyboard();
  /** An app that draws is painted; its words stay in the box for a screen reader. */
  const draw = (text, now, picture) => {
    write(text);
    if (picture && paintOn($('lens-picture'), picture)) { $('lens-picture').hidden = false; $('lens').parentElement.classList.add('drawn'); }
  };
  for (const id of ['lens', 'say']) {
    new MutationObserver(() => {
      const el = $(id), zh = mostlyChinese(el.textContent);
      if (zh) el.setAttribute('lang', 'zh'); else el.removeAttribute('lang');
    }).observe($(id), { childList: true });
  }

  // ---- the examples ----
  let shown = '', stt = {}, known = null;
  function sayings(health) {
    stt = health?.stt ?? stt;                                   // CanUEven has stopped: as it was
    const heard = stt.languages, has = (l) => !heard?.length || heard.includes(l), both = has('en') && has('zh');
    const lang = sayingsLanguage(heard, [pageLanguage()], stt.chinese);
    known = health ?? known;
    const some = sayingsFor(known), later = sayingsOff(known).filter((s) => SETUP[s.id]);
    $('sayings-langs').hidden = !both;
    $('sayings-en').setAttribute('aria-pressed', String(lang === 'en'));
    $('sayings-zh').setAttribute('aria-pressed', String(lang !== 'en'));
    for (const l of ['en', 'zh']) $(`sayings-${l}`).onclick = () => { keepLanguage(l); sayings(health); globalThis.dispatchEvent?.(new Event('page-language')); };
    const key = `${lang} ${some.map((s) => s.id)} ${later.map((s) => s.id)}`;
    if (key === shown) return;                                  // the same examples: the keyboard stays where it is
    shown = key;
    const list = $('sayings-list'), t = inWords(lang);
    $('sayings').lang = lang === 'zh' ? 'zh-Hans' : lang; inPlace($('sayings'), t);
    list.lang = lang;
    /** The way to the screen where it is connected, added or switched on. */
    const toSetUp = ({ id }) => { const [where, ...words] = SETUP[id], b = make('button', 'link', words[['en', 'zh', 'zh-Hant'].indexOf(lang)]); b.type = 'button'; b.onclick = () => go(where); return b; };
    const kind = (s) => {
      const { title, about, say: lines } = s.words[lang];
      const box = make('div', 'kind'), head = make('div'), ul = make('ul');
      head.append(make('h3', '', title));
      if (about) head.append(make('p', 'help', about));
      if (['cards', 'talk'].includes(s.id)) head.append(toSetUp(s));      // the others are shown only once they are set up
      ul.append(...lines.map((text) => {
        const li = make('li'), b = make('button', 'plain small', t('Try'));
        b.type = 'button'; b.setAttribute('aria-label', t('Try: {s}', { s: text }));
        b.onclick = () => (s.by === 'apps' ? build(text, Object.values(s.words).flatMap((w) => w.say)) : tryIt(text));
        li.append(make('span', '', text), ...(s.needs === 'picture' ? [] : [b]));      // this screen has no picture to ask about
        return li;
      }));
      box.append(head, ul);
      return box;
    };
    const more = later.map((s) => { const row = make('div', 'kind'), head = make('div'); head.append(make('h3', '', s.words[lang].title)); row.append(head, toSetUp(s)); return row; });
    list.replaceChildren(...GROUPS.filter(({ id }) => some.some((s) => s.group === id)).flatMap(({ id, words }) => [make('h2', 'group', words[lang][0]), ...some.filter((s) => s.group === id).map(kind)]),
      ...(more.length ? [make('h2', 'group', t('Possible once it is set up')), ...more] : []));
  }

  globalThis.addEventListener?.('page-language', () => { if (known) sayings(known); });      // chosen on another screen

  // ---- the tools ----
  // The box with nothing open: what runs on behind it, such as a timer, and how long it has left.
  let home = HOME;                                              // as it was drawn last
  const atHome = () => $('lens').textContent === home;
  const drawHome = () => { home = [tools.note, HOME].filter(Boolean).join('\n\n'); draw(home); };
  // What the box under the picture does: it asks, or answers an app that waits for words.
  let answers = false;
  const box = () => {
    if (tools.wantsWords === answers) return;
    answers = tools.wantsWords;
    $('q').setAttribute('placeholder', answers ? 'Type what you would say' : 'Type a question');
    $('q').setAttribute('aria-label', answers ? 'Type what you would say' : 'Question');
    $('ask').textContent = answers ? 'Say it' : 'Ask';
    if (!answers) return;
    $('q').value = '';                                          // the question before it is not what is said to the app
    if (!$('try').hidden) $('q').focus();
  };
  const buttons = () => {
    box();
    const row = $('tool-row'), had = row.contains(document.activeElement);
    row.hidden = !tools.open;
    // A tool says itself what matters: a timer's every second is not read out, and nothing twice.
    // The box is read out again from the next question on.
    if (tools.open) $('lens').setAttribute('aria-live', 'off');
    if (row.hidden && had) $('q').focus();                      // the button just pressed is gone
  };
  const tools = makeTools({
    draw, say, free: () => !busy(),
    current: () => (atHome() ? '' : $('lens').textContent),     // the empty box is drawn afresh, not put back: its time has moved on
    home(under) { if (under) draw(under); else drawHome(); say($('lens').textContent); },
    get: (name) => call(`do/${name}`), post: (name, body) => post(`do/${name}`, body),
    ask: tryIt, hear: async () => false, deaf() {}, voice: () => false,             // there is no microphone on this screen
  });
  for (const what of ['up', 'tap', 'down', 'close']) $(`t-${what}`).onclick = () => { tools[what](); buttons(); };
  setInterval(() => {
    const was = tools.open;
    if (!was && atHome() && home !== HOME) drawHome();
    tools.tick(); buttons();
    if (tools.open !== was && $('try').hidden) $('try-news').hidden = false;   // it rang while another screen was open
    if (!$('try').hidden) $('try-news').hidden = true;
  }, 1000);

  return {
    sayings,
    /** Opens what the computer sent for the glasses. False when this page does not know it. */
    open(tool) {
      if (tool?.kind === 'interpreter') {
        if (tool.do === 'phrase') return false;                 // the answer in words says all of it
        const text = ELSEWHERE[tool.lang] ?? ELSEWHERE.en;
        $('lens').setAttribute('aria-live', 'off');              // as for the tools: say() reads it out, once
        draw(text); say(text); return true;
      }
      $('lens').setAttribute('aria-live', 'off'); const done = tools.take(tool); buttons(); return done;
    },
    /** What was typed, for an app or a tool that waits for words: true when it was taken, null when it is a question. */
    typed(text) { const took = tools.typed(text); buttons(); return took; },
    /** What the computer wants to know with a question: what is on the display, and how the time is written here. */
    get asking() { return { about: tools.about, hour12: twelve() }; },
    /** A question takes the black box; a running timer runs on. */
    away() { tools.away(); buttons(); $('lens').setAttribute('aria-live', 'polite'); },
  };
}
