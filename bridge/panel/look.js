// Two things for the screen Try it: the sentences to press, and the tools (a timer, a list, a quiz) on the
// display, run by the same code as on the glasses (glasses/index.js).
import { sayingsFor, sayingsOff, GROUPS, firstOf, sayingsLanguage } from '../glasses/sayings.js';
import { makeTools } from '../glasses/index.js';
import { paintFrame } from './picture.js';
import { newCard, cardPages, cardScreen, splitMark, waitingLang } from '../glasses/card.js';
import { thinkShapes, fewLines, voiceWords, homePicture } from '../glasses/voice.js';
import { keepKeyboard, mostlyChinese } from '../glasses/keyboard.js';
import { pageLanguage } from '../glasses/language.js';
import { twelve, timeText } from '../glasses/text.js';
import { digitsIn } from '../glasses/blocks.js';
import { copyText } from './desk.js';

const HOME = { en: 'The answer appears here.', zh: '回答会显示在这里。', 'zh-Hant': '回答會顯示在這裡。' };
// Where the sentences do not explain themselves, or something has to be known first: one line stands under them.
const TOLD = ['workiq', 'kept', 'steps', 'quiz', 'cards', 'interpreter', 'captions', 'talk', 'practice', 'picture', 'help'], MOST = 2;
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
  kept: ['things', 'Switch on keeping things', '开启记事', '開啟記事'],
  talk: ['things', 'Write a talk', '写一篇讲稿', '寫一篇講稿'],
};
/** The tools that are no part of a conversation: when it is deleted, they stay open. Whatever an AI wrote (steps, a quiz, cards) goes. */
const STAYS = new Set(['app', 'timer', 'stopwatch', 'list', 'counter', 'focus', 'clock']);
const REST_MS = 150;
const make = (tag, cls = '', text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });

/** $: an element by its id. draw(text): the words into the black box, where a screen reader finds them; what the glasses show
 *  is painted over them here. type(): the field one types in gets the keyboard. say(text): read out. busy(): is a
 *  question on its way. tryIt(text): ask it on Try it. build(text, examples): fill it in on Apps,
 *  unless something other than one of the examples is written there. rings(words, seen, starts): every second, what rings on the
 *  display, in one line, or '', and whether the display is on the screen that is open. */
export function makeLook({ $, draw: write, say, busy, call, post, tryIt, build, settled = () => {}, go = () => {}, type = () => $('q').focus(), rings = () => {} }) {
  keepKeyboard();
  // The display is not read out by itself while a tool is on it (a timer would be, every second). What a tap or
  // typed words change there is said once: right away, or when it comes from the computer a moment later.
  let owed = null, ticking = false, spoke = false;             // owed: { was: what stood there, until }
  // the tools read out a redraw of their own too: the same words at once are heard once
  let lastSaid = '', lastAt = 0;
  const speak = (text) => { if (text === lastSaid && Date.now() - lastAt < 500) return; lastSaid = text; lastAt = Date.now(); say(text); };
  const heard = (act) => {
    const was = $('lens').textContent;
    owed = null; spoke = false;
    const result = act();
    const is = $('lens').textContent;
    // not changed yet: an app's next screen comes from the computer, whatever was said of the old one
    if (is === was) owed = { was, until: Date.now() + 60000 }; else if (!spoke) speak(is);
    return result;
  };
  // ---- the painted display: the same boxes and drawings as on the glasses (lens-paint.js), over the words ----
  const display = $('lens').parentElement, canvas = $('lens-picture');
  const unseen = () => display?.getClientRects?.().length === 0;         // on a screen that is not open: painted when it is
  /** The display asks something that a tap would do ("Delete this app?", "Delete Shopping list?", an offer): the touch that is its
   *  "no", as its own last line says, or '' where nothing is asked. */
  const noTo = () => {
    const words = $('lens').textContent;
    if (tools.open === 'meant' || /Double tap: (?:don't|not now|just answer|keep)|(?:点两下|點兩下)：(?:不|保留|以后|以後|直接回答)/.test(words)) return 'close';
    return /(?:Swipe|Down): (?:no\b|go on)|(?:滑动|滑動|下滑|滑)：(?:不|否|继续|繼續)/.test(words) ? 'down' : '';
  };
  const inSight = () => (display?.getClientRects ? !unseen() : !$('try').hidden);
  let painted = '', waiting = null;                            // what stands on the canvas; what is painted once it is in sight
  const keyOf = (frame) => JSON.stringify(frame, (name, v) => (name === 'draw' ? undefined : v));
  const paint = (frame) => {
    waiting = unseen() ? frame : null;
    if (waiting) return;
    const key = keyOf(frame);
    if (key !== painted) { painted = ''; if (!paintFrame(canvas, frame)) return; painted = key; }       // the words stay to be read
    canvas.hidden = false; display?.classList.add('drawn');
  };
  if (display && typeof ResizeObserver === 'function') new ResizeObserver(() => { if (waiting) paint(waiting); }).observe(display);
  const show = (text, frame) => { waiting = null; write(text); paint(frame); };

  /** Digits made of blocks are a drawing: where a picture is painted, the box holds the number itself, to be read out. */
  const spoken = (words) => {
    const lines = String(words ?? '').split('\n'), from = lines.findIndex((l) => l.includes('█')), number = from < 0 ? '' : digitsIn(lines.slice(from, from + 5));
    return number ? [...lines.slice(0, from), number, ...lines.slice(from + 5)].join('\n') : words;
  };
  /** Every screen of a tool. Its words stay in the box for a screen reader. */
  const draw = (words, full, picture, drawn, voice) => {
    card = null;
    const text = picture || drawn ? spoken(words) : words;
    show(text, voice ? { voice } : picture ? { picture } : drawn ? { drawn } : { text, full: true });
    // the change that was waited for after something typed or a tap; not a sign that the model listens or thinks
    if (owed && !ticking && !voice && text !== owed.was && Date.now() < owed.until) { owed = null; speak(text); }
  };
  // ---- a question and its answer: the card of the glasses, a page at a time ----
  let emptied = false;                                          // the conversation was deleted while a tool was open: what it covered is gone
  let card = null, asked = null;                               // on the display now; the one shown last, for when a tool leaves
  const pagesNow = () => (card ? cardPages(card).length : 0);    // also while it is being written: what is there can be read
  /** The line at the foot. Of the touches only what can be done here: nothing stops an answer, and a single page has no buttons. */
  const footOf = ({ bottom }) => { const many = pagesNow(), t = voiceWords(card.lang); return card.writing ? (many > 1 ? `${Math.min(card.at, many - 1) + 1}/${many}` : '') : many > 1 ? bottom : bottom.split('   ').filter((x) => x !== t.talk && x !== t.more).join('   '); };
  const showCard = () => {
    const screen = cardScreen(card), { lang, thinking } = card;
    // before the first word: the sign that goes round, over the question or the model's own thinking
    const frame = card.writing && !cardPages(card).length ? { voice: { shapes: thinkShapes(voiceWords(lang).thinking, Math.floor((Date.now() - card.since) / 2000)), main: thinking ? fewLines(thinking, { end: true }) : fewLines(card.q), bottom: '' } } : { card: { ...screen, bottom: footOf(screen) } };
    show(card.whole, frame);
  };
  const putCard = (q, whole, more) => {
    const same = card?.writing && card.q === q ? card : null;
    card = newCard(q, { lang: waitingLang(q, pageLanguage(), stt.chinese), since: same?.since ?? Date.now(), at: same?.at ?? 0, whole, ...more });
    asked = card; showCard();
  };
  // words that arrive one by one are painted a few times a second: a weak computer has the model to run as well
  let paintedAt = 0;
  const rested = () => { const t = Date.now(), ok = !(t - paintedAt >= 0 && t - paintedAt < REST_MS); if (ok) paintedAt = t; return ok; };
  const turnPage = (by) => { const last = pagesNow() - 1; card.at = Math.max(0, Math.min(last, card.at + by)); showCard(); };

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
    const lang = sayingsLanguage(stt.languages, [pageLanguage()], stt.chinese);
    known = health ?? known;
    const some = sayingsFor(known), later = sayingsOff(known).filter((s) => SETUP[s.id]);
    const noAi = Boolean(known?.llm?.none), key = `${lang} ${noAi} ${some.map((s) => s.id)} ${later.map((s) => s.id)}`;
    if (key === shown) return;                                  // the same examples: the keyboard stays where it is
    shown = key;
    const quote = (text) => (lang === 'zh-Hant' ? `「${text}」` : `“${text}”`);
    /** The way to the screen where it is connected, added or switched on. */
    const toSetUp = ({ id }) => { const [where, ...words] = SETUP[id], b = make('button', 'text', words[['en', 'zh', 'zh-Hant'].indexOf(lang)]); b.type = 'button'; b.onclick = () => go(where); return b; };
    const begin = firstOf(some), stands = begin.map((s) => s.words[lang].say[0]);
    /** Sentences to press: a sentence is asked at once, and a wish for an app is filled in on Apps. Without an AI only the apps that are made at once stand here: they open on the display. */
    const press = (s, text) => {
      const li = make('li'), b = make('button', '', quote(text));
      b.type = 'button'; b.onclick = () => (s.by === 'apps' && !noAi ? build(text, Object.values(s.words).flatMap((w) => w.say)) : tryIt(text));
      li.append(b); return li;
    };
    const said = (s) => {
      const { about, say: lines } = s.words[lang], ul = make('ul', 'said'), out = [];
      if (s.needs === 'picture') out.push(make('p', 'small soft', `${about} ${lines.slice(0, 1).map(quote).join('')}`));      // this screen has no picture to ask about
      else { ul.append(...lines.filter((text) => !stands.includes(text)).slice(0, MOST).map((text) => press(s, text))); out.push(ul); if (TOLD.includes(s.id)) out.push(make('p', 'small soft', about)); }
      if (['cards', 'talk'].includes(s.id)) out.push(toSetUp(s));       // the others are shown only once they are set up
      return out;
    };
    for (const id of ['said-first', 'sayings-list']) $(id).lang = lang;
    // six to begin with; the calendar comes first once one is connected
    $('said-first').replaceChildren(...begin.map((s) => press(s, s.words[lang].say[0])));
    $('sayings-list').replaceChildren(...GROUPS.flatMap(({ id, words }) => {
      const here = some.filter((s) => s.group === id).flatMap(said), off = later.filter((s) => s.group === id).map((s) => { const p = make('p'); p.append(toSetUp(s)); return p; });
      return here.length + off.length ? [make('h2', '', words[lang][0]), ...here, ...off] : [];
    }));
  }

  globalThis.addEventListener?.('page-language', () => { if (known) sayings(known); if (atHome()) drawHome(); });

  // ---- the tools ----
  // The box with nothing open: what runs on behind it, such as a timer, and how long it has left.
  let home = '';                                              // as it was drawn last
  const atHome = () => $('lens').textContent === home;
  const nothing = () => HOME[pageLanguage()] ?? HOME.en;
  /** Nothing is open: the first screen of the glasses, with the time and what runs on behind it. The line about the touches is
   *  left out, since there is nothing to touch; which AI answers is said in the menu. Every idea on it works without one. */
  const resting = () => {
    const lang = pageLanguage(), { shapes } = homePicture({ lang, time: timeText(new Date(), { lang }), notes: tools.notes, nth: 3, words: '' });
    return { picture: { shapes, bottom: '' } };
  };
  const drawHome = () => { card = null; waiting = null; home = [tools.note, nothing()].filter(Boolean).join('\n\n'); write(home); display?.classList.add('empty'); paint(resting()); };
  // What the box under the picture does: it asks, or answers an app that waits for words.
  let answers = false;
  const box = () => {
    if (tools.wantsWords === answers) return;
    answers = tools.wantsWords; $('glasses').classList?.toggle('words', answers);
    $('q').setAttribute('placeholder', answers ? 'Type what you would say' : 'Type a question');
    $('q').setAttribute('aria-label', answers ? 'Type what you would say' : 'Question');
    $('ask').textContent = answers ? 'Say it' : 'Ask';
    if (!answers) return;
    $('q').value = '';                                          // the question before it is not what is said to the app
    if (inSight()) $('q').focus();
  };
  let notes = [];                                              // the notes the display was given last, by their ids
  let playing = null;                                          // { left, words, asks }: an app that runs on its own screen
  let shownAt = 0;                                              // when the touch buttons came
  const buttons = () => {
    box();
    if (playing) {
      if (playing.asks !== answers) { playing.asks = answers; playing.words(answers); }
      // closed on the display, by a double tap or by the app itself
      if (playing.shown && !tools.open) { const { left } = playing; playing = null; left(true); }
      else if (tools.open) playing.shown = true;
    }
    const row = $('tool-row'), had = row.contains(document.activeElement);
    $('try-copy').hidden = Boolean(tools.open) || !card || card.writing;
    row.hidden = !tools.open && pagesNow() < 2;                // an answer of more than one page is moved by the same touches
    // A tool says itself what matters: a timer's every second is not read out, and nothing twice.
    // The box is read out again from the next question on.
    if (tools.open) $('lens').setAttribute('aria-live', 'off');
    if (row.hidden && had) type();                              // the button just pressed is gone
    if (!row.hidden && !shownAt) shownAt = Date.now(); else if (row.hidden) shownAt = 0;
  };
  const tools = makeTools({
    draw, say: (text) => { spoke = true; if (tools.rings) rang = text.split('\n')[0]; speak(text); }, free: () => !busy(),
    current: () => (atHome() ? '' : $('lens').textContent),     // the empty box is drawn afresh, not put back: its time has moved on
    home(under) { if (emptied) { emptied = false; under = ''; } if (under && under === asked?.whole) { card = asked; showCard(); } else if (under) draw(under); else drawHome(); say($('lens').textContent); },
    get: (name) => call(`do/${name}`),
    // this page is no pair of glasses: what was sent may be shown here, but is not reported as shown
    post: (name, body) => (name === 'stage-got' ? Promise.resolve({}) : Promise.resolve(post(`do/${name}`, body)).then((r) => {
      if (/^(?:kept|reminders)-(?:yes|no)$/.test(name) && r?.ok !== false) settled(body?.id);      // answered here: the chat does not ask it any more
      return r;
    })),
    ask: tryIt, hear: async () => false, deaf() {}, voice: () => false,             // there is no microphone on this screen
  });
  let rang = '', news = false;                                  // what the timer that rings says of itself; is the mark in the menu for something that rings
  /** A focus session that waits: { text, starts }. A round is done (the tap puts it away), or the rest is over, where the tap starts the next round. */
  const focusWaits = () => {
    const lines = tools.open === 'focus' ? $('lens').textContent.split('\n').map((l) => l.trim()).filter(Boolean) : [], keys = lines.at(-1) ?? '';
    const starts = /^(?:Tap: start round|轻点：开始第|輕點：開始第)/.test(keys);
    return starts || /^(?:Tap: put this away|轻点：收起|輕點：收起)$/.test(keys) ? { text: lines[1].replace(/^[█\u3000\s]+/, ''), starts } : null;
  };
  /** What rings on the display, in one line: a timer, a focus session, or a reminder, whose only touch is "OK". Never a question that waits for a yes. */
  const ringing = () => {
    if (tools.rings) return rang;
    if (focusWaits()) return focusWaits().text;
    const lines = ['reminders', 'app'].includes(tools.open) ? $('lens').textContent.split('\n').filter(Boolean) : [];
    if (!/(?:reminder|提醒)$/i.test(lines[0] ?? '') || !/^(?:Tap: OK|轻点：知道了|輕點：知道了)$/.test(lines.at(-1))) return '';      // an app's own screen is none
    const [first, ...rest] = lines.slice(0, -1).map((l) => l.trim().replace(/\s+/g, ' '));
    return `${first}${mostlyChinese(first) ? '：' : ': '}${rest.join(' ')}`;
  };
  const tellRings = () => {
    const now = ringing(), seen = inSight();
    if (now && !seen) news = true;                              // also when its timer stood open on the display before
    if (news) { $('try-news').hidden = !now || seen; news = Boolean(now) && !seen; }
    rings(now, seen, Boolean(now) && focusWaits()?.starts === true);
  };
  const touch = (what) => {
    if (!tools.open && card) {
      if (what === 'tap') type(); else if (what === 'close') { drawHome(); buttons(); } else turnPage(what === 'down' ? 1 : -1);
      return;
    }
    if (what === 'tap') heard(() => tools.tap()); else { owed = null; tools[what](); } buttons();
  };
  for (const what of ['up', 'tap', 'down', 'close']) {
    // they come where the sentences stood: the second half of a double click there is no touch
    $(`t-${what}`).onclick = (e) => { if (!(e?.detail > 1 && Date.now() - shownAt < 500)) touch(what); };
  }
  // the painted words cannot be marked with the mouse
  $('t-copy').onclick = async () => {
    const copied = card && await copyText([card.parts.join('\n\n'), card.mark].filter(Boolean).join('\n'), $('lens'));
    $('t-copy').textContent = copied ? 'Copied.' : 'Could not copy'; say($('t-copy').textContent);
    setTimeout(() => { $('t-copy').textContent = 'Copy the answer'; }, 2500);
  };
  // the same touches by the keyboard, while the display has it; Escape is the screen's own (it leaves an app)
  $('lens').onkeydown = (e) => {
    const what = { Enter: 'tap', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
    if (!what || (!tools.open && !pagesNow())) return;
    e.preventDefault(); touch(what);
  };
  setInterval(() => {
    const was = tools.open;
    if (!was && atHome()) { if (home !== nothing()) drawHome(); else paint(resting()); }       // the time goes on
    if (!was && card?.writing) showCard();                      // the sign goes round
    ticking = true; tools.tick(); ticking = false; buttons();
    if (tools.open !== was && !inSight() && !playing) $('try-news').hidden = false;   // it rang while another screen was open
    if (inSight()) $('try-news').hidden = true;
    tellRings();
  }, 1000);

  if (!$('lens').textContent) drawHome();
  // the reminders for a time of day this page holds: "cancel my 9:30 alarm" is typed when the display shows something else
  const alarms = () => { const got = tools.timers.filter((t) => t.at).map(({ label, clock }) => ({ label, clock })); return got.length ? { alarms: got } : {}; };
  return {
    sayings,
    /** A question of the page's own field: on its way, being answered, answered. whole: its words for a screen reader. */
    thinks(q, whole, thinking = '') { if (!thinking || rested()) putCard(q, whole, { thinking }); buttons(); },
    writes(q, whole, answer) { if (rested()) putCard(q, whole, { fresh: answer }); buttons(); },
    answers(q, whole, reply, lang) { const { body, mark } = splitMark(reply); putCard(q, whole, { parts: [body], mark, writing: false, ...(lang ? { lang } : {}) }); buttons(); },
    /** What stood here was deleted: nothing of it is kept to be painted again, by a touch or when the display is in sight. */
    wipe() {
      card = asked = null;
      if (STAYS.has(tools.open)) { emptied = true; buttons(); return; }      // no part of the conversation: a timer runs on, an app stays
      waiting = null; painted = ''; canvas.hidden = true; this.away(); drawHome(); buttons();
    },
    /** What rings is stopped from another screen: the tap on the display, and nothing when it no longer rings. */
    quiet() { if (!ringing() || focusWaits()?.starts) return; touch('tap'); if (!ringing()) say(''); tellRings(); },      // the display is not in sight: what stands on it now is not read out
    /** A message in place of an answer. */
    tells(text) { draw(text); buttons(); },
    /** "Do this" was pressed in the chat and the computer did it (panel/chat-page.js). */
    confirmed(entry) {
      // a note: its question leaves the display. As if it had been a "no" it would be taken out again, so something that asks nothing takes its place first
      if (entry.kind === 'kept' && tools.open === 'kept' && notes.includes(entry.id)) { tools.take({ kind: 'kept', do: 'show', items: [] }); this.away(); drawHome(); }
      tools.answeredElsewhere(entry); buttons();
    },
    /** Opens what the computer sent for the glasses. False when this page does not know it. */
    open(tool) {
      if (tool?.kind === 'page') { const no = noTo(); if (no) { owed = null; tools[no](); } buttons(); return true; }      // a typed "no" to the question on the display
      if (tool?.kind === 'app' && tool.do === 'words') { this.speakTo(tool.words); return true; }   // typed into the chat for the open app
      if (tool?.kind === 'interpreter') {
        if (tool.do === 'phrase') return false;                 // the answer in words says all of it
        const text = ELSEWHERE[tool.lang] ?? ELSEWHERE.en;
        $('lens').setAttribute('aria-live', 'off');              // as for the tools: say() reads it out, once
        draw(text); say(text); return true;
      }
      if (tool?.kind === 'kept') notes = [tool.id, ...(tool.items ?? []).map((i) => i.id)];
      $('lens').setAttribute('aria-live', 'off'); const done = tools.take(tool); buttons(); return done;
    },
    /** What came with an answer, as on the glasses page (app.html): an order that runs on behind, the tool to open, and
     *  words that come when it leaves. False when nothing was opened, and the answer's words are to be shown. */
    held: () => {
      const screen = $('lens').textContent, talk = tools.open === 'app' && /Tap: talk|轻点：说话|輕點：說話/.test(screen) ? screen.split('\n')[0].trim() : '';
      return { list: tools.list, timers: tools.timers, marks: tools.marks, around: { ...(inSight() && noTo() ? { asks: true } : {}), ...(tools.list ? { list: tools.list } : {}), ...(talk ? { talk } : {}), timers: tools.timers, ...alarms() } };
    },
    /** The open app waits for a tap before it listens: tapped, and the words are typed to it. */
    async speakTo(words) {
      if (!tools.wantsWords) tools.tap();
      for (let i = 0; i < 50 && !tools.wantsWords; i++) await new Promise((r) => { setTimeout(r, 100); });
      this.typed(words);
    },
    answer({ tool, also, under } = {}) {
      // on a page in traditional characters a timer rings in them too, whatever Settings says for the glasses
      const own = (one) => (one?.lang === 'zh' && pageLanguage() === 'zh-Hant' ? { ...one, lang: 'zh-Hant' } : one);
      for (const one of also ?? []) tools.behind(own(one.tool));
      const done = Boolean(tool) && this.open(own(tool));
      if (done && under) tools.under(under);
      buttons();
      return done;
    },
    /** Runs an app on the display, which stands on that app's screen. left: called when it was closed there.
     *  words: called with whether the app waits for words that are typed. */
    play(app, lang, left, words = () => {}) {
      playing = null;
      $('lens').setAttribute('aria-live', 'off');
      owed = null;
      tools.take({ kind: 'app', do: 'run', app, lang });
      owed = { was: $('lens').textContent, until: Date.now() + 60000 };      // its first screen comes from the computer
      playing = { left, words, asks: false, shown: Boolean(tools.open) };
      buttons();
    },
    /** That screen is left: the app is closed, and the display is Try it's again. */
    stop() {
      playing = null; owed = null;
      tools.take({ kind: 'app', do: 'end' });
      $('q').value = '';
      buttons();
    },
    /** What was typed, for an app or a tool that waits for words: true when it was taken, null when it is a question. */
    typed(text) { const took = heard(() => tools.typed(text)); if (!took) owed = null; buttons(); return took; },
    /** What the computer wants to know with a question: what is on the display, and how the time is written here. */
    get asking() { return { about: tools.about, card: tools.card, due: tools.due, offered: tools.offered, hour12: twelve(), ...alarms() }; },
    /** A question takes the black box; a running timer runs on. */
    away() { owed = null; emptied = false; tools.away(); buttons(); $('lens').setAttribute('aria-live', 'polite'); },
  };
}
