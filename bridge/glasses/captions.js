// Captions: what people around the wearer say, as text, phrase by phrase, with the numbers, times
// and dates held on the top line. And listening along: an almost empty display, and the last half
// minute as text at a tap, and by itself the last question in it with the sentence out of the wearer's own
// papers that answers it. (features/captions.mjs turns the sound into text on the computer and looks both up.)
//
// The microphone is started by a tap, each time, on a screen that says to ask the others first.
// It is on exactly while the top line says so, and goes off by itself. Sound and text are held in
// this page's memory only and forgotten when the tool closes.
import { cut, wrap, widthOf, cutDots, pixelsOf, clock, inLanguage, LINE_WIDTH, LINES } from './text.js';
import { makePhrases, BYTES_A_SECOND, PAUSE } from './phrases.js';
import { canPaint } from './pick.js';
import { askedScene, askedParts, askedLines } from './scenes.js';

const MINUTE = 60000;
export const LONGEST_ON = 30 * MINUTE;     // the microphone goes off after this, whatever happens
export const QUIET_OFF = 5 * MINUTE;       // and when nobody has spoken for this long
const NO_SOUND = 6000;                     // the glasses stopped sending sound: they are off or away
const KEEP_TEXT = 10 * MINUTE;             // what was said longer ago is forgotten ("what did I miss?" reads this)
const KEEP_AFTER = 5 * MINUTE;             // and all of it this long after the microphone went off
const KEEP_SOUND = 60;                     // seconds of sound that listening along holds
const FIRST_PIECE = 10, NEXT_PIECE = 24, APART = 10000;   // seconds of speech written out at once: the newest first, soon; ms between phrases that go apart
const EARLY = 1500, TOO_SLOW = 5000;       // ms: how much new sound is worth an early look, and when the computer is too slow for any
const NEW_LINE = 2000;                     // a pause of this many ms starts a new line
const SHOWN = 2 * MINUTE;                  // what a tap brought up leaves the display by itself
const ASK_AGAIN = MINUTE;                  // off for longer than this: other people may be there, so the first screen comes again
const TRIES = 3, TRY_AGAIN = 1500, SOUND_WAIT = 30000, WORDS_WAIT = 90000, PING_EVERY = 15000, PING_WAIT = 8000;
const GONE = 12000;                        // ms: a connection that is away for less (another Wi-Fi point, a lift) ends nothing
/** Did the words not get there or back (app.html)? Anything else is the computer's own no: waiting does not change that. */
const onTheWay = (e) => /^(?:Can't reach the computer|The computer took too long|The connection to the computer was lost)/.test(e?.message ?? '');
const TEXT_LINES = LINES - 2;              // between the top line and the one that says what a tap does
const NAME_DOTS = 414;                     // a paper's name with its page, in dots of the ordinary text: as wide as the drawn line has room for

// What a tap brings up is one column. A swipe down goes one place further down in it, a swipe up one further up; the line
// at the bottom names each touch that does something, and nothing happens at an end of the column.
//
//   LISTENING ALONG             tap                     swipe up                        swipe down
//   almost empty                write it out            -                               -
//   being written out           back (almost empty)     -                               -
//   the computer is silent      try again               -                               back (almost empty)
//   no speech                   back                    -                               -
//   all words, further up       back                    older words                     newer words
//   all words, at their end     back                    older words                     the question; without one: -
//   the same, and looking for   look for it again       older words                     back (almost empty)
//     the question failed
//   the question alone          back                    all words                       -
//   question and sentence       back                    all words                       the rest; else the other paper; else -
//   the rest of the sentence    back                    the part before                 the next part; else the other paper; else -
//   the other paper             back                    the first one (its last part)   its rest; else -
//
//   CAPTIONS                    tap                     swipe up                        swipe down
//   what was missed             back (the captions)     -                               the sentence; without one: -
//   question and sentence       back (the captions)     what was missed                 as above
//
// A double tap ends it everywhere. With the microphone off none of these are there any more: the end screen is.

const WORDS = {
  en: {
    captions: 'Captions', along: 'Listen along',
    ask: 'Ask the people around you first if this is all right.', what: 'What they say appears here as text. CanUEven saves nothing.',
    whatAlong: 'This display stays almost empty. Only the last minute is held.', begin: 'Tap: start   Double tap: close',
    starting: 'Starting the microphone...', on: '● MIC ON', perhaps: 'Perhaps: ', waiting: 'Listening. Swipe up to read back.',
    keys: 'Tap: what did I miss?   Double tap: end', older: 'Down: back to now', behind: 'some words left out', ends: 'ends in {t}', reaching: 'computer not answering',
    alongKeys: 'Tap: what was I asked?   Double tap: end', writing: 'Writing out the last 30 seconds...', nothing: 'No speech was heard in the last minute.', move: 'Tap: back   Swipe: move', moveRetry: 'Tap: try again   Swipe: move',
    missed: 'What you missed', thinking: 'Looking for what mattered...', lastSaid: 'The last things said:', needsModel: '(Summing up needs a model on this computer.)', back: 'Tap: back', byAi: '(AI, can be wrong)',
    asked: 'What you were asked', noSummary: '(No summary this time.)', heard: 'heard: ', askedIt: 'Asked: ', noWords: 'Nothing has been said yet.',
    upWords: 'Up: all words', upMissed: 'Up: what you missed', upPart: 'Up: the part before', upFirst: 'Up: first paper', upMore: 'Up: more',
    downRest: 'Down: the rest', downOther: 'Down: other paper', downAsked: 'Down: the question', downSentence: 'Down: the sentence', page: ', page {n}', also: 'Also in: ', colon: ': ',
    noAnswer: 'The computer did not answer.', retry: 'Tap: try again   Down: back', olderLost: '(What was said before this is missing.)',
    off: 'Microphone off', again: 'Tap: start again   Double tap: close',
    why: { time: 'It stops by itself after 30 minutes.', quiet: 'No speech was heard for 5 minutes.', sound: 'The glasses stopped sending sound.', lost: "Can't reach the computer. Is CanUEven running there?",
      mic: 'The microphone did not start. It needs the glasses, and the microphone allowed in the Even app.', covered: 'Something else needed the display.', timer: 'A timer rang, so the microphone went off.', left: 'You left this screen.', worn: 'The glasses were taken off.', display: 'The glasses did not show that it was on.' },
  },
  zh: {
    captions: '字幕', along: '旁听',
    ask: '请先问问身边的人是否同意。', what: '他们说的话会变成文字显示在这里。CanUEven 不会保存。', whatAlong: '屏幕几乎是空的，只保留最近一分钟。', begin: '轻点：开始   点两下：关闭',
    starting: '正在打开麦克风……', on: '● 麦克风已开', perhaps: '也许：', waiting: '正在听。上滑可以看前面说过的。',
    keys: '轻点：我错过了什么？   点两下：结束', older: '下滑：回到现在', behind: '漏了几句', ends: '{t} 后结束', reaching: '电脑没有回应',
    alongKeys: '轻点：问了我什么？   点两下：结束', writing: '正在写出最近 30 秒……', nothing: '最近一分钟没有听到有人说话。', move: '轻点：返回   滑动：移动', moveRetry: '轻点：再试一次   滑动：移动',
    missed: '刚才错过了什么', thinking: '正在找重点……', lastSaid: '刚才说的话：', needsModel: '（总结需要本机上的模型。）', back: '轻点：返回', byAi: '（AI 写的，可能有错）',
    asked: '别人问了你什么', noSummary: '（这次没有总结。）', heard: '听到：', askedIt: '有人问：', noWords: '还没有人说话。',
    upWords: '上滑：所有原话', upMissed: '上滑：错过的内容', upPart: '上滑：前一段', upFirst: '上滑：第一份', upMore: '上滑：更多',
    downRest: '下滑：后面的话', downOther: '下滑：另一份', downAsked: '下滑：看问题', downSentence: '下滑：看原句', page: '，第 {n} 页', also: '另见：', colon: '：',
    noAnswer: '电脑没有回答。', retry: '轻点：再试一次   下滑：返回', olderLost: '（再前面的话没有写出来。）',
    off: '麦克风已关', again: '轻点：重新开始   点两下：关闭',
    why: { time: '满 30 分钟会自动停止。', quiet: '已经 5 分钟没有听到有人说话。', sound: '眼镜不再传来声音。', lost: '连不上电脑。电脑上的 CanUEven 开着吗？', mic: '麦克风没有打开。需要连接眼镜，并在 Even 应用里允许使用麦克风。', covered: '屏幕被别的内容占用了。', timer: '计时器响了，所以麦克风关了。', left: '你离开了这个画面。', worn: '眼镜被摘下了。', display: '眼镜没有显示出麦克风已开。' },
  },
  'zh-Hant': {
    captions: '字幕', along: '旁聽',
    ask: '請先問問身邊的人是否同意。', what: '他們說的話會變成文字顯示在這裡。CanUEven 不會儲存。', whatAlong: '螢幕幾乎是空的，只保留最近一分鐘。', begin: '輕點：開始   點兩下：關閉',
    starting: '正在打開麥克風……', on: '● 麥克風已開', perhaps: '也許：', waiting: '正在聽。上滑可以看前面說過的。',
    keys: '輕點：我錯過了什麼？   點兩下：結束', older: '下滑：回到現在', behind: '漏了幾句', ends: '{t} 後結束', reaching: '電腦沒有回應',
    alongKeys: '輕點：問了我什麼？   點兩下：結束', writing: '正在寫出最近 30 秒……', nothing: '最近一分鐘沒有聽到有人說話。', move: '輕點：返回   滑動：移動', moveRetry: '輕點：再試一次   滑動：移動',
    missed: '剛才錯過了什麼', thinking: '正在找重點……', lastSaid: '剛才說的話：', needsModel: '（總結需要本機上的模型。）', back: '輕點：返回', byAi: '（AI 寫的，可能有錯）',
    asked: '別人問了你什麼', noSummary: '（這次沒有總結。）', heard: '聽到：', askedIt: '有人問：', noWords: '還沒有人說話。',
    upWords: '上滑：所有原話', upMissed: '上滑：錯過的內容', upPart: '上滑：前一段', upFirst: '上滑：第一份', upMore: '上滑：更多',
    downRest: '下滑：後面的話', downOther: '下滑：另一份', downAsked: '下滑：看問題', downSentence: '下滑：看原句', page: '，第 {n} 頁', also: '另見：', colon: '：',
    noAnswer: '電腦沒有回答。', retry: '輕點：再試一次   下滑：返回', olderLost: '（再前面的話沒有寫出來。）',
    off: '麥克風已關', again: '輕點：重新開始   點兩下：關閉',
    why: { time: '滿 30 分鐘會自動停止。', quiet: '已經 5 分鐘沒有聽到有人說話。', sound: '眼鏡不再傳來聲音。', lost: '連不上電腦。電腦上的 CanUEven 開著嗎？', mic: '麥克風沒有打開。需要連接眼鏡，並在 Even 應用裡允許使用麥克風。', covered: '螢幕被別的內容佔用了。', timer: '計時器響了，所以麥克風關了。', left: '你離開了這個畫面。', worn: '眼鏡被摘下了。', display: '眼鏡沒有顯示出麥克風已開。' },
  },
};

export default {
  kind: 'captions',
  create({ now: phoneClock, open, redraw, get, post, hear, deaf }) {
    // The phone's clock can be set back; no time limit here may grow longer by that.
    let seen = phoneClock(), added = 0;
    const now = () => { const t = phoneClock(); if (t < seen) added += seen - t; seen = t; return t + added; };
    let s = null;                          // everything about the captions that are open; null when closed
    let several = false;                   // can the people speak in more than one language? Then each phrase is heard by itself
    let round = 0;                         // goes up whenever the microphone starts or stops: an answer from before is dropped
    const w = () => inLanguage(WORDS, s?.lang);

    let waits = [];                        // what goes on after a while: { at, go }
    const later = (ms) => new Promise((go) => { waits.push({ at: now() + ms, go }); });
    const goOn = (all = false) => { const due = waits.filter((x) => all || now() >= x.at); waits = waits.filter((x) => !due.includes(x)); for (const x of due) x.go(); };
    const forget = () => { round++; s?.panel?.off?.abort(); s = null; goOn(true); };
    const fresh = () => ({ stage: 'on', view: '', phrases: makePhrases({ apart: several }), said: [], early: null, held: [], ring: [], ringBytes: 0, began: now(), soundAt: now(), spokeTo: -NEW_LINE,
      sending: false, again: null, tries: 0, failedAt: 0, waitTo: 0, took: 0, contactAt: now(), pinging: false, up: 0, left: 0, panel: null, spoken: '' });

    async function start() {
      const mine = ++round, { lang, listen } = s;
      // starting again within the minute: what was said is still there to read back. Its last sentence, cut off, stays as it is
      const said = s.stage === 'off' ? [...s.said, ...(s.early ? [{ ...s.early, text: unfinished(s.early.text) }] : [])] : [];
      s = { lang, listen, stage: 'starting', said };
      const on = await Promise.resolve(hear((pcm) => { if (mine === round && s?.stage === 'on') sound(pcm); })).catch(() => false);
      if (mine !== round) return;          // closed, or stopped, while it was starting
      if (!on) return stop('mic');
      s = { lang, listen, ...fresh(), said: s.said };
      forgetOld();
      redraw();
    }
    /** The microphone goes off and the screen says so and why. What was said stays readable for a while. */
    function stop(why, words = '') {
      if (!s || s.stage === 'ask') return;
      round++; s.panel?.off?.abort(); goOn(true);
      deaf();
      s = { lang: s.lang, listen: s.listen, stage: 'off', why, words, offAt: now(), said: s.listen ? [] : s.said ?? [], early: s.listen ? null : s.early };
      redraw();
    }

    // ---- sound in, text out
    function sound(pcm) {
      s.soundAt = now();
      s.phrases.add(pcm);
      if (!s.listen) return void send();
      while (s.phrases.next());            // listening along sends nothing until it is asked: this only notices whether anybody speaks
      s.ring.push(pcm.slice());
      s.ringBytes += pcm.length;
      while (s.ringBytes - s.ring[0].length >= KEEP_SOUND * BYTES_A_SECOND) s.ringBytes -= s.ring.shift().length;
    }
    /** Sends the next phrase, one at a time. A phrase that did not get through is tried again, and when that goes on the microphone goes off. */
    async function send() {
      if (s.sending || now() < s.waitTo) return;
      if (!s.again && s.phrases.lost) s.left = now();
      const piece = s.again ?? s.phrases.next(s.took > TOO_SLOW ? Infinity : Math.max(EARLY, s.took * 1.5));
      if (!piece) return;
      const mine = round, from = now();
      s.sending = true;
      try {
        // Telling the language takes the computer as long as the words do, so it is told once for a phrase;
        // twice when it is another one than before. (Chinese taken for English comes out as fluent, wrong English.)
        const known = s.phraseId === piece.id && (!piece.done || s.phraseLang === s.lastLang) ? s.phraseLang : '';
        const r = await post(`captions-hear${known ? `?lang=${known}` : ''}`, piece.sound, undefined, SOUND_WAIT);
        if (mine !== round) return;
        Object.assign(s, { sending: false, again: null, tries: 0, took: now() - from, contactAt: now(), phraseId: piece.id, phraseLang: r.lang, ...(piece.done && r.text ? { lastLang: r.lang } : {}) });
        write(piece, r);
        redraw();
      } catch (e) {
        if (mine !== round) return;
        Object.assign(s, { sending: false, again: piece.done ? piece : null, waitTo: now() + TRY_AGAIN });
        if (onTheWay(e)) s.contactAt = now() - PING_EVERY + 2000;          // ask soon, also when nobody speaks on
        failed(e, String(e?.message ?? ''));
      }
    }
    /** The computer did not answer. The top line says so; when it stays away the microphone goes off. */
    function failed(e, words) {
      if (!s.tries++) s.failedAt = now();
      if (s.tries >= TRIES && (!onTheWay(e) || now() - s.failedAt >= GONE)) stop('lost', words); else redraw();
    }
    const unfinished = (text) => `${text.replace(/[.。…]+$/u, '')}...`;
    const enough = (text) => (/[\u2e80-\u9fff]/.test(text) ? [...text].length >= 5 : text.trim().split(/\s+/).length >= 3);
    function write(piece, { text = '', held = [] }) {
      const before = s.up ? lines().length : 0;
      if (!piece.done) {                   // a word or two are mostly a wrong guess, and vanish again
        if (enough(text)) s.early = { id: piece.id, text, gap: piece.from - s.spokeTo, at: now() };
      } else {
        const early = s.early;
        if (early && early.id <= piece.id) s.early = null;
        if (!text && early?.id === piece.id) text = early.text;            // what somebody has read does not vanish
        if (text) {
          if (s.panel?.empty) backToLive();
          s.said.push({ text, gap: s.said.length ? piece.from - s.spokeTo : 0, at: now() });
          s.spokeTo = piece.to;
          for (const h of held) s.held = [{ text: h, at: now() }, ...s.held.filter((x) => x.text.toLowerCase() !== h.toLowerCase())].slice(0, 5);
        }
      }
      if (s.up) s.up = Math.max(1, s.up + lines().length - before);       // somebody is reading further up: what they read stays put
    }
    /** What was said too long ago is forgotten, whether or not anybody speaks on. */
    function forgetOld() {
      const recent = (x) => now() - x.at <= KEEP_TEXT;
      if (s.said?.some((x) => !recent(x))) s.said = s.said.filter(recent);
      if (s.held) s.held = s.held.filter(recent);
      if (s.view && !s.panel?.busy && now() - s.panel.at > SHOWN) backToLive();
    }

    // ---- what is on the display
    /** Everything said, as lines: phrases run on in one line until somebody pauses for longer. */
    function lines() {
      const parts = [];
      for (const p of [...s.said, ...(s.early ? [{ ...s.early, text: unfinished(s.early.text) }] : [])]) {
        if (parts.length && p.gap < NEW_LINE && parts.at(-1).length < 300) parts[parts.length - 1] += (/[\u2e80-\u9fff\uff00-\uffef]$/.test(parts.at(-1)) ? '' : ' ') + p.text;
        else parts.push(p.text);
      }
      return parts.flatMap((p) => wrap(p, LINE_WIDTH, Infinity));
    }
    /** The part of some lines that fits, counted from the end; up: how many lines further back. */
    const part = (all, up, room = TEXT_LINES) => { const to = Math.max(Math.min(room, all.length), all.length - up); return all.slice(Math.max(0, to - room), to); };
    const filled = (some, room = TEXT_LINES) => [...some, ...Array(Math.max(0, room - some.length)).fill('')];
    const swiped = (by, all, room = TEXT_LINES) => { s.up = Math.max(0, Math.min(s.up + by, all.length - room)); };

    /** The newest numbers, times and dates, as many whole ones as the line takes. */
    const count = ({ text }) => /^[\d.,]+(?: [a-z]+)?$/i.test(text) && !/[:]|\b[ap]m$/i.test(text);      // "25 copies" can wait for "room 214"
    const heldThatFit = (room) => [...s.held.filter((h) => !count(h)), ...s.held.filter(count)].reduce((line, { text: h }) => { const more = line ? `${line} | ${h}` : h; return widthOf(more) <= room ? more : line; }, '');
    const heldNow = (room) => { const some = heldThatFit(room - widthOf(w().heard)); return some && w().heard + some; };
    function top() {
      const t = w(), left = LONGEST_ON - (now() - s.began);
      const more = s.tries ? t.reaching : now() - s.left < 10000 ? t.behind : left <= MINUTE ? t.ends.replace('{t}', clock(Math.ceil(left / 10000) * 10)) : heldNow(LINE_WIDTH - widthOf(t.on) - 3) || (s.listen ? t.along : t.captions);
      return cut(`${t.on}   ${more}`);
    }
    const titled = (what) => cut(`${w().on}   ${what}`);
    function panelScreen() {
      const t = w(), p = s.panel;
      if (p.busy) return [titled(t.missed), ...filled(['', t.thinking]), t.back];
      return [titled(t.missed), ...filled(p.lines.slice(0, TEXT_LINES)), p.q?.places.length ? `${t.back}   ${t.downSentence}` : t.back];
    }
    /** All that was written out, the newest at the bottom, where it stays; and what the touches do there. */
    function heardScreen() {
      const t = w(), p = s.panel, all = heardLines(), room = heardRoom();
      if (!all.length) return [top(), ...filled(['', t.nothing]), t.back];
      const now = part(all, s.up, room), more = all.length > room;
      const keys = p.unasked ? (s.up ? t.moveRetry : t.retry) : p.q && !s.up ? [t.back, ...(more ? [t.upMore] : []), t.downAsked].join('   ') : more ? t.move : t.back;
      return [top(), ...(p.unasked ? [t.noAnswer] : []), ...Array(room - now.length).fill(''), ...now, keys];
    }

    // ---- the question, and the sentence out of the wearer's own papers
    /** A paper as it is named on the display: without the ending of its file, and with its page. Only the name is cut. */
    const named = (p, before = '', dots = NAME_DOTS) => { const page = p.page ? w().page.replace('{n}', p.page) : ''; return `${before}${cutDots(String(p.name ?? '').replace(/\s+/g, ' ').replace(/\.(?:pdf|docx|txt|md|markdown)$/i, ''), dots - pixelsOf(before + page))}${page}`; };
    const placesIn = (r) => (Array.isArray(r?.places) ? r.places.filter((p) => p?.key && typeof p.key === 'string').slice(0, 2) : []);
    /** What the computer found. stops: what there is to swipe through under the question, a sentence in as many parts as it needs. */
    const question = (words, after, places, more = {}) => ({ words, after, places, stops: places.length ? places.flatMap((p, n) => askedParts(w().perhaps + p.key).map((part, i) => ({ n, i, part }))) : [null], screens: [], ...more });
    function askedScreen() {
      const t = w(), p = s.panel, q = p.q;
      if (q.screens[p.stop]) return q.screens[p.stop];                     // the lines are broken once, not every second
      const at = q.stops[p.stop], before = q.stops[p.stop - 1], next = q.stops[p.stop + 1], title = titled(t.asked), after = q.waiting ? '' : q.after;
      const up = before ? (before.n === at.n ? t.upPart : t.upFirst) : s.view === 'missed' ? t.upMissed : t.upWords, down = next && (next.n === at.n ? t.downRest : t.downOther);
      const keys = [t.back, up, ...(down ? [down] : [])].join('   ');
      const source = at ? named(q.places[at.n]) : '', other = at && q.places[1 - at.n], also = other ? named(other, t.also) : '';
      const all = wrap(q.words, LINE_WIDTH, Infinity), most = after ? 5 : TEXT_LINES;
      const over = at || q.late ? askedLines(q.words) : all.length > most ? ['...', ...all.slice(1 - most)] : all;
      const under = at ? [...at.part.lines, source, ...(also ? [also] : [])] : wrap(after, LINE_WIDTH, q.late ? 3 : 2);
      const body = [...over, ...(under.length && over.length + under.length < TEXT_LINES ? [''] : []), ...under];
      const words = [title, ...filled(body), keys];
      return (q.screens[p.stop] = canPaint() ? askedScene({ top: title, asked: q.words, after, place: Boolean(at) || q.late, part: at?.part, source, also, keys, words }) : words);
    }
    /** Letters and digits only: the computer gives a question back with other apostrophes and spaces than it was written with. */
    const bare = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    /** Looks for the last question in what is written out so far. Older pieces that come in later are asked about too, but only while
     *  there is no question, or when the one there is begins where the text began: its first words can be in the piece before. */
    async function ask(panel) {
      if (panel.asking) return;
      const mine = round, gone = () => mine !== round || s.panel !== panel;
      Object.assign(panel, { asking: true, unasked: false });
      while (panel.looked !== s.spoken && (!panel.q || bare(panel.looked).startsWith(bare(panel.q.words)))) {
        const text = panel.looked = s.spoken;
        const r = await post('captions-asked', { text }, panel.off.signal, WORDS_WAIT).catch(() => null);
        if (gone()) return;
        panel.unasked = !r && !panel.q;
        if (panel.unasked) panel.at = now();
        if (r?.words) take(panel, r, bare(text));
        redraw();
      }
      panel.asking = false;
    }
    /** The first question is shown, and a later one or the same one with more of its words takes its place; an earlier one never does.
     *  Somebody who is reading in all the words stays there: the question waits under them. */
    function take(panel, r, text) {
      const was = panel.q, places = placesIn(r), end = (words) => { const i = text.lastIndexOf(bare(words)); return i < 0 ? -1 : i + bare(words).length; };
      if (was) {
        const later = end(r.words) > end(was.words), fuller = end(r.words) >= 0 && end(r.words) === end(was.words) && bare(r.words).length > bare(was.words).length;
        // more of the same one is worth a change when it was cut in the middle of a sentence, or when only the whole of it is found in a paper
        const cutOff = !/[.!?。！？]$/.test(r.words.slice(0, Math.max(0, r.words.length - was.words.length)).trim());
        // the whole of it is found in no paper, though its end was: what stands there answers half a question, and goes
        const some = places.length || r.late;      // late: there are sentences the computer is still looking at
        const half = fuller && was.places.length && !some;
        if (!later && !half && !(fuller && panel.stop <= 0 && (some ? cutOff || !was.places.length : cutOff && !was.places.length))) return;
      }
      panel.q = question(r.words, r.after ?? '', places, { late: Boolean(r.late), waiting: Boolean(r.late) });
      if (!panel.reading && !(panel.stop < 0 && s.up)) Object.assign(panel, { stop: 0, at: now() });
      if (r.late) placesLater(panel);
    }
    /** The papers took longer than the question could wait: they are asked for once more. What comes stands under the question, which stays put. */
    async function placesLater(panel) {
      const mine = round, q = panel.q;
      const r = await post('captions-places', { words: q.words }, panel.off.signal, WORDS_WAIT).catch(() => null);
      if (mine !== round || s.panel !== panel || panel.q !== q) return;    // closed meanwhile, or another question took its place
      const places = placesIn(r);
      // no sentence after all: a question too long for the two lines over a sentence gets the whole display back
      panel.q = question(q.words, q.after, places, { late: places.length > 0 || !askedLines(q.words)[0].startsWith('...') });
      redraw();
    }

    /** The answer of the model, or what there is without it. */
    async function look(view, name, text, read) {
      const mine = round, panel = { busy: true, off: new AbortController() };
      s.view = view; s.panel = panel;
      let r = null;
      try { r = await post(name, { text }, panel.off.signal, WORDS_WAIT); } catch { /* the words themselves are shown */ }
      if (mine !== round || s.panel !== panel) return;                     // closed, or gone back meanwhile
      Object.assign(panel, { busy: false, lines: read(r), at: now() });
      if (r?.words && (r.late || placesIn(r).length)) { panel.q = question(r.words, '', placesIn(r), { late: Boolean(r.late) }); panel.stop = -1; if (r.late) placesLater(panel); }
      redraw();
    }
    const whole = () => [...s.said, ...(s.early ? [s.early] : [])].map((p) => p.text).join('\n');
    function missed() {
      const t = w(), text = whole();
      if (!text) { s.view = 'missed'; s.panel = { lines: ['', t.noWords], empty: true, at: now() }; return; }
      look('missed', 'captions-missed', text, (r) => {
        // the sentence out of the papers stands under the question, two lines with the paper's name before it; a swipe down shows all of it
        const place = r?.words ? placesIn(r)[0] : null, found = place ? wrap(t.perhaps + named(place, '', 270) + t.colon + place.key, LINE_WIDTH, 2) : [];
        const q = r?.words ? [...wrap(t.askedIt + r.words, LINE_WIDTH, place ? 1 : 3), ...found] : [], room = TEXT_LINES - q.length;
        if (r?.lines?.length) { const end = [cut(t.byAi), ...(r.mark ? [cut(r.mark)] : [])]; const most = room - end.length, some = []; let left = r.lines.length;
          for (const l of r.lines) { const more = wrap(`- ${l}`, LINE_WIDTH, Math.min(2, most - some.length)); if (some.length + more.length > most || most - some.length < 1) break; some.push(...more); left--; }
          if (left && some.length) some.push(cut(`${some.pop().replace(/\.{3}$/, '')}...`));                // a line that did not fit is not left out in silence
          return [...q, ...some, ...end]; }
        const note = cut(!r ? t.noAnswer : r.here ? t.noSummary : t.needsModel);
        return [...q, t.lastSaid, ...part(lines(), 0, room - 2), note];
      });
    }
    /** Listening along: the last minute as text, the newest words first. Older ones come in above them, to swipe up to. */
    async function writeOut(again) {
      const mine = round, panel = { busy: true, at: now(), pieces: [], stop: -1, off: new AbortController() }, all = again ?? new Uint8Array(s.ringBytes);
      let at = 0;
      if (!again) for (const p of s.ring) { all.set(p, at); at += p.length; }
      Object.assign(s, { view: 'heard', panel, up: 0, spoken: '' });
      const gone = () => mine !== round || s.panel !== panel;
      /** One piece as text; null when it is not wanted any more. Three tries: the wearer asked for just this half minute. */
      const one = async (pcm) => {
        for (let tries = 1; ; tries++) {
          try { const r = await post('captions-hear', pcm, undefined, SOUND_WAIT); if (gone()) return null; s.contactAt = now(); return r.text ?? ''; } catch (e) {
            if (gone()) return null;
            if (tries >= TRIES) throw e;
            await later(TRY_AGAIN);
            if (gone()) return null;
          }
        }
      };
      const phrases = makePhrases(), said = [];
      for (let i = 0; i < all.length; i += BYTES_A_SECOND / 10) { phrases.add(all.subarray(i, i + BYTES_A_SECOND / 10)); for (let p; (p = phrases.next());) said.push(p); }
      phrases.finish(); for (let p; (p = phrases.next());) said.push(p);
      while (said.length) {
        const group = [said.pop()], most = (panel.pieces.length ? NEXT_PIECE : FIRST_PIECE) * BYTES_A_SECOND;
        let size = group[0].sound.length;
        while (said.length && size + said.at(-1).sound.length <= most && group[0].from - said.at(-1).to < (several ? PAUSE : APART)) { group.unshift(said.pop()); size += group[0].sound.length; }
        const pcm = new Uint8Array(size);
        let to = 0;
        for (const p of group) { pcm.set(p.sound, to); to += p.sound.length; }
        let words;
        try { words = await one(pcm); } catch {        // the sound is kept for another try; whether the computer is gone for good, ping finds out
          if (gone()) return;
          s.contactAt = now() - PING_EVERY;
          if (panel.busy) Object.assign(panel, { busy: false, failed: all, at: now() }); else panel.pieces.unshift(w().olderLost);
          return redraw();
        }
        if (words === null) return;
        if (!words) continue;
        if (panel.busy) Object.assign(panel, { busy: false, at: now() });
        panel.pieces.unshift(words);
        s.spoken = panel.pieces.join(' ');
        redraw();
        ask(panel);                        // by itself, as soon as there is text; the older pieces go on being written out meanwhile
      }
      if (panel.busy) { Object.assign(panel, { busy: false, at: now() }); redraw(); }
    }
    const heardLines = () => s.panel.pieces.flatMap((p) => wrap(p, LINE_WIDTH, Infinity));
    const heardRoom = () => TEXT_LINES - (s.panel.unasked ? 1 : 0);
    const backToLive = () => { s.panel?.off?.abort(); s.view = ''; s.panel = null; s.up = 0; s.spoken = ''; };

    /** While nobody speaks nothing is sent, so a lost connection would go unnoticed, with the microphone on. */
    async function ping() {
      const mine = round, from = now();
      s.pinging = true;
      const no = await get('captions', PING_WAIT).then(() => null, (e) => e ?? new Error(''));
      if (mine !== round) return;
      s.pinging = false;
      if (!no) { s.contactAt = now(); if (!s.again) s.tries = 0; return; }
      if (s.contactAt > from) return;                                      // a phrase got through meanwhile
      s.contactAt = now() - PING_EVERY + 2000;                             // ask again soon
      failed(no);
    }

    return {
      take(tool) { forget(); several = Boolean(tool.several); s = { lang: tool.lang, listen: Boolean(tool.listen), stage: 'ask' }; return open(); },
      screen() {
        const t = w();
        if (!s) return '';
        if (s.stage === 'ask') return [s.listen ? t.along : t.captions, '', ...wrap(t.ask, LINE_WIDTH, 2), '', ...wrap(s.listen ? t.whatAlong : t.what, LINE_WIDTH, 2), '', t.begin];
        if (s.stage === 'starting') return [s.listen ? t.along : t.captions, '', t.starting];
        if (s.stage === 'off') {
          const why = wrap(s.why === 'lost' && s.words ? s.words : t.why[s.why], LINE_WIDTH, 3), said = part(lines(), 0, TEXT_LINES - why.length - 1);
          return [t.off, ...why, ...(said.length ? ['', ...said] : []), t.again];
        }
        if (s.panel?.stop >= 0) return askedScreen();
        if (s.view === 'heard') {
          if (s.panel.busy) return [top(), ...filled(['', t.writing]), t.back];
          if (s.panel.failed) return [top(), ...filled(['', t.noAnswer]), t.retry];
          return heardScreen();
        }
        if (s.view) return panelScreen();
        if (s.listen) return [top(), ...filled([]), t.alongKeys];
        const all = lines();
        return [top(), ...filled(all.length ? part(all, s.up) : ['', ...wrap(t.waiting, LINE_WIDTH, 2)]), s.up ? t.older : t.keys];
      },
      tap() {
        if (s.stage === 'off' && now() - s.offAt > ASK_AGAIN) { s = { lang: s.lang, listen: s.listen, stage: 'ask' }; return; }
        if (s.stage === 'ask' || s.stage === 'off') return void start();
        if (s.stage !== 'on') return;
        if (s.view === 'heard' && s.panel.failed) return void writeOut(s.panel.failed);
        if (s.panel?.unasked) { Object.assign(s.panel, { at: now(), looked: '' }); return void ask(s.panel); }
        if (s.view) return backToLive();
        if (s.listen) writeOut(); else missed();
      },
      listens: () => s?.stage === 'ask' || (s?.stage === 'off' && now() - s.offAt <= ASK_AGAIN),
      // the table of the touches is at the top
      up() {
        const p = s.panel;
        if (s.stage !== 'on' || p?.failed || p?.busy) return;
        if (p?.stop >= 0) { p.stop--; if (p.stop < 0) { s.up = 0; p.reading = true; } return; }
        if (!s.view) swiped(TEXT_LINES - 2, lines()); else if (s.view === 'heard') swiped(TEXT_LINES - 2, heardLines(), heardRoom());
      },
      down() {
        const p = s.panel;
        if (s.stage !== 'on' || p?.busy) return;
        if (p?.failed) return backToLive();
        if (!s.view) return swiped(2 - TEXT_LINES, lines());
        if (p.stop >= 0) { if (p.stop < p.q.stops.length - 1) p.stop++; return; }
        if (s.view === 'heard' && s.up) return swiped(2 - TEXT_LINES, heardLines(), heardRoom());
        if (p.unasked) return backToLive();
        if (p.q && (s.view === 'heard' || p.q.places.length)) { p.stop = 0; p.reading = false; }
      },
      /** For a screen reader on the phone: the signs and keys, not what others said. It would stay in the page. */
      words() { const on = this.screen(), all = on.words ?? on; return s?.stage === 'on' ? `${all[0].split('   ')[0]}\n${all.at(-1)}` : s?.stage === 'off' ? w().off : all.join('\n'); },
      close: forget,
      away: forget,
      forget,
      /** The page has switched the microphone off, but this keeps the display. */
      rest(why = 'left') { if (s?.stage === 'on' || s?.stage === 'starting') stop(why); },
      covered(by) { this.rest(by === 'timer' ? by : 'covered'); },
      tick() {
        goOn();
        if (s) forgetOld();
        if (s?.stage === 'off' && now() - s.offAt > KEEP_AFTER) { s.said = []; s.early = null; }
        if (s?.stage !== 'on') return;
        if (now() - s.began >= LONGEST_ON) return stop('time');
        if (now() - s.soundAt > NO_SOUND) return stop('sound');
        if (s.phrases.quietFor >= QUIET_OFF) return stop('quiet');
        if (!s.sending && !s.pinging && now() - s.contactAt > PING_EVERY) ping();
        if (!s.listen) send();
      },
    };
  },
};
