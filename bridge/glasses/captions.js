// Captions: what people around the wearer say, as text, phrase by phrase, with the numbers, times
// and dates held on the top line. And listening along: an almost empty display, and the last half
// minute as text at a tap, and by itself the last question in it.
// (features/captions.mjs turns the sound into text on the computer and finds the question.)
//
// The microphone is started by a tap, each time, on a screen that says to ask the others first.
// It is on exactly while the top line says so, and goes off by itself. Sound and text are held in
// this page's memory only and forgotten when the tool closes.
import { cut, wrap, widthOf, clock, inLanguage, LINE_WIDTH, LINES, STAY } from './text.js';
import { makePhrases, BYTES_A_SECOND, PAUSE } from './phrases.js';
import { canPaint } from './pick.js';
import { askedScene } from './scenes.js';
import { failure } from './phone.js';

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
const LIKE_LEAST = 2000, LIKE_WITHIN = 2 * MINUTE;   // ms: a shorter phrase says too little about its language; two phrases this close to each other bring the hint
const SHOWN = 2 * MINUTE;                  // what a tap brought up leaves the display by itself
const STRAY = 700;                         // ms: a tap this soon after the double tap that switched the microphone off does not switch it on again
const DUE_READ = 1000;                     // ms: a swipe down says "seen" to what is due only when it could be read by then
const ASK_AGAIN = MINUTE;                  // off for longer than this: other people may be there, so the first screen comes again
const TRIES = 3, TRY_AGAIN = 1500, SOUND_WAIT = 30000, WORDS_WAIT = 90000, PING_EVERY = 15000, PING_WAIT = 8000;
const GONE = 12000;                        // ms: a connection that is away for less (another Wi-Fi point, a lift) ends nothing
/** Did the words not get there or back (app.html)? Anything else is the computer's own no: waiting does not change that. */
const onTheWay = (e) => /^(?:Can't reach the computer|The computer took too long|The connection to the computer was lost)/.test(e?.message ?? '');
const TEXT_LINES = LINES - 2;              // between the top line and the one that says what a tap does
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
//   the question                back                    all words                       -
//
//   CAPTIONS                    tap                     swipe up                        swipe down
//   what was missed             back (the captions)     -                               -
//   MICROPHONE OFF              start again             further back in what was said   down again
//
// A timer or a reminder that is due ends nothing: the top line says it beside "MIC ON" until the captions end, or until a
// swipe down on the running captions (or on the almost empty display) says that it was seen. It comes as a whole afterwards.
//
// A double tap switches the microphone off everywhere. Made while the wearer reads (what was missed, or captions swiped up), it
// leaves the text on the end screen, as when the microphone goes off by itself; anywhere else it closes the tool.
// With the microphone off none of these are there any more: the end screen is.

const WORDS = {
  en: {
    captions: 'Captions', along: 'Listen along',
    ask: 'Ask the people around you first if this is all right.', what: 'What they say appears here as text. CanUEven saves nothing.',
    whatAlong: 'This display stays almost empty. Only the last minute is held.', begin: 'Tap: start   Double tap: close',
    starting: 'Starting the microphone...', on: '● MIC ON', waiting: 'Listening. Swipe up to read back.',
    keys: 'Tap: what did I miss?   Double tap: end', older: 'Down: back to now', behind: 'some words left out', gap: '(some words left out)', seen: 'Down: OK', more: '{n} more', like: '(This sounds like {l}. To translate it:\nend this, then say "Interpret {l}".)', ends: 'ends in {t}', reaching: 'computer not answering',
    alongKeys: 'Tap: what was I asked?   Double tap: end', all: 'All words', writing: 'Writing out the last 30 seconds...', nothing: 'No speech was heard in the last minute.', move: 'Tap: back   Swipe: move', moveRetry: 'Tap: try again   Swipe: move',
    missed: 'What you missed', thinking: 'Looking for what mattered...', lastSaid: 'The last things said:', needsModel: '(Summing up needs a model on this computer.)', back: 'Tap: back', micOff: 'Double tap: microphone off', byAi: '(AI, can be wrong)',
    asked: 'What you were asked', noSummary: '(No summary this time.)', heard: 'heard: ', askedIt: 'Asked: ', noWords: 'Nothing has been said yet.',
    upWords: 'Up: all words', upMore: 'Up: more',
    downAsked: 'Down: the question',
    noAnswer: 'The computer did not answer.', retry: 'Tap: try again   Down: back', olderLost: '(What was said before this is missing.)',
    off: 'Microphone off', again: 'Tap: start again   Double tap: close',
    why: { time: 'It stops by itself after 30 minutes.', quiet: 'No speech was heard for 5 minutes.', sound: 'The glasses stopped sending sound.', lost: "Can't reach the computer. Is CanUEven running there?",
      mic: 'The microphone did not start. It needs the glasses, and the microphone allowed in the Even app.', covered: 'Something else needed the display.', left: 'You left this screen.', tap: 'You switched it off. Closing forgets the text.', worn: 'The glasses were taken off.', display: 'The glasses did not show that it was on.' },
  },
  zh: {
    captions: '字幕', along: '旁听',
    ask: '请先问问身边的人是否同意。', what: '他们说的话会变成文字显示在这里。CanUEven 不会保存。', whatAlong: '屏幕几乎是空的，只保留最近一分钟。', begin: '轻点：开始   点两下：关闭',
    starting: '正在打开麦克风……', on: '● 麦克风已开', waiting: '正在听。上滑可以看前面说过的。',
    keys: '轻点：我错过了什么？   点两下：结束', older: '下滑：回到现在', behind: '漏了几句', gap: '（漏了几句）', seen: '下滑：知道了', more: '还有{n}个', like: '（听起来像{l}。\n要翻译就先结束，再说“{l}翻译”。）', ends: '{t} 后结束', reaching: '电脑没有回应',
    alongKeys: '轻点：问了我什么？   点两下：结束', all: '全部文字', writing: '正在写出最近 30 秒……', nothing: '最近一分钟没有听到有人说话。', move: '轻点：返回   滑动：移动', moveRetry: '轻点：再试一次   滑动：移动',
    missed: '刚才错过了什么', thinking: '正在找重点……', lastSaid: '刚才说的话：', needsModel: '（总结需要本机上的模型。）', back: '轻点：返回', micOff: '点两下：关麦克风', byAi: '（AI 写的，可能有错）',
    asked: '别人问了你什么', noSummary: '（这次没有总结。）', heard: '听到：', askedIt: '有人问：', noWords: '还没有人说话。',
    upWords: '上滑：所有原话', upMore: '上滑：更多',
    downAsked: '下滑：看问题',
    noAnswer: '电脑没有回应。', retry: '轻点：再试一次   下滑：返回', olderLost: '（再前面的话没有写出来。）',
    off: '麦克风已关', again: '轻点：重新开始   点两下：关闭',
    why: { time: '满 30 分钟会自动停止。', quiet: '已经 5 分钟没有听到有人说话。', sound: '收不到眼镜传来的声音了。', lost: '连不上电脑。电脑上的 CanUEven 开着吗？', mic: '麦克风没有打开。需要连接眼镜，并在 Even 应用里允许使用麦克风。', covered: '屏幕被别的内容占用了。', left: '你离开了这个画面。', tap: '你关掉了麦克风。关闭后，这些文字就不再保留。', worn: '眼镜被摘下了。', display: '眼镜没能显示提示，麦克风已关。' },
  },
  'zh-Hant': {
    captions: '字幕', along: '旁聽',
    ask: '請先問問身邊的人是否同意。', what: '他們說的話會變成文字顯示在這裡。CanUEven 不會儲存。', whatAlong: '螢幕幾乎是空的，只保留最近一分鐘。', begin: '輕點：開始   點兩下：關閉',
    starting: '正在打開麥克風……', on: '● 麥克風已開', waiting: '正在聽。上滑可以看前面說過的。',
    keys: '輕點：我錯過了什麼？   點兩下：結束', older: '下滑：回到現在', behind: '漏了幾句', gap: '（漏了幾句）', seen: '下滑：知道了', more: '還有{n}個', like: '（聽起來像{l}。\n要翻譯就先結束，再說「{l}翻譯」。）', ends: '{t} 後結束', reaching: '電腦沒有回應',
    alongKeys: '輕點：問了我什麼？   點兩下：結束', all: '全部文字', writing: '正在寫出最近 30 秒……', nothing: '最近一分鐘沒有聽到有人說話。', move: '輕點：返回   滑動：移動', moveRetry: '輕點：再試一次   滑動：移動',
    missed: '剛才錯過了什麼', thinking: '正在找重點……', lastSaid: '剛才說的話：', needsModel: '（總結需要本機上的模型。）', back: '輕點：返回', micOff: '點兩下：關麥克風', byAi: '（AI 寫的，可能有錯）',
    asked: '別人問了你什麼', noSummary: '（這次沒有總結。）', heard: '聽到：', askedIt: '有人問：', noWords: '還沒有人說話。',
    upWords: '上滑：所有原話', upMore: '上滑：更多',
    downAsked: '下滑：看問題',
    noAnswer: '電腦沒有回應。', retry: '輕點：再試一次   下滑：返回', olderLost: '（再前面的話沒有寫出來。）',
    off: '麥克風已關', again: '輕點：重新開始   點兩下：關閉',
    why: { time: '滿 30 分鐘會自動停止。', quiet: '已經 5 分鐘沒有聽到有人說話。', sound: '收不到眼鏡傳來的聲音了。', lost: '連不上電腦。電腦上的 CanUEven 開著嗎？', mic: '麥克風沒有打開。需要連接眼鏡，並在 Even 應用裡允許使用麥克風。', covered: '螢幕被別的內容佔用了。', left: '你離開了這個畫面。', tap: '你關掉了麥克風。關閉後，這些文字就不再保留。', worn: '眼鏡被摘下了。', display: '眼鏡沒能顯示提示，麥克風已關。' },
  },
};

export default {
  kind: 'captions',
  create({ now: phoneClock, open, redraw, get, post, hear, deaf, dues = () => [] }) {
    // The phone's clock can be set back; no time limit here may grow longer by that.
    let seen = phoneClock(), added = 0;
    const now = () => { const t = phoneClock(); if (t < seen) added += seen - t; seen = t; return t + added; };
    let s = null;                          // everything about the captions that are open; null when closed
    let several = false;                   // can the people speak in more than one language? Then each phrase is heard by itself
    let round = 0;                         // goes up whenever the microphone starts or stops: an answer from before is dropped
    const w = () => inLanguage(WORDS, s?.lang);
    const changed = () => redraw('words');   // a screen reader is told what is new in words()

    let waits = [];                        // what goes on after a while: { at, go }
    const later = (ms) => new Promise((go) => { waits.push({ at: now() + ms, go }); });
    const goOn = (all = false) => { const due = waits.filter((x) => all || now() >= x.at); waits = waits.filter((x) => !due.includes(x)); for (const x of due) x.go(); };
    const forget = () => { round++; s?.panel?.off?.abort(); s = null; goOn(true); };
    const fresh = () => ({ stage: 'on', view: '', phrases: makePhrases({ apart: several }), said: [], early: null, held: [], ring: [], ringBytes: 0, began: now(), soundAt: now(), spokeTo: -NEW_LINE,
      sending: false, again: null, tries: 0, failedAt: 0, likely: null, hinted: new Set(), waitTo: 0, took: 0, contactAt: now(), pinging: false, up: 0, left: 0, panel: null, spoken: '', dues: new Map(), seen: new Set(), told: '' });

    async function start() {
      const mine = ++round, { lang, listen } = s;
      // starting again within the minute: what was said is still there to read back. Its last sentence, cut off, stays as it is
      const said = s.stage === 'off' ? [...s.said, ...(s.early ? [{ ...s.early, text: unfinished(s.early.text) }] : [])] : [];
      const hinted = said.length ? s.hinted : undefined;                   // the same talk goes on: a hint it has had does not come again
      // what was on its way when it went off never became text: a line of its own says so
      if (said.length && s.lost && !said.at(-1).mark) said.push({ text: w().gap, gap: NEW_LINE, at: s.offAt, mark: true });
      s = { lang, listen, stage: 'starting', said, hinted };
      const on = await Promise.resolve(hear((pcm) => { if (mine === round && s?.stage === 'on') sound(pcm); })).catch(() => false);
      if (mine !== round) return;          // closed, or stopped, while it was starting
      if (!on) return stop('mic');
      s = { lang, listen, ...fresh(), said: s.said, ...(hinted ? { hinted } : {}) };
      forgetOld();
      changed();
    }
    /** The microphone goes off and the screen says so and why. What was said stays readable for a while. */
    function stop(why, words = '') {
      if (!s || s.stage === 'ask') return;
      // was speech still to be turned into text? Not counted: the sentence that stands there cut off, with "..."
      const lost = Boolean(s.sending?.done || s.again || s.phrases?.waits(s.early?.id));
      const all = s.said ? lines().length : 0, first = !s.listen && !s.view && s.up ? Math.max(0, all - s.up - TEXT_LINES) : -1;       // the line that stood at the top of what is being read back
      round++; s.panel?.off?.abort(); goOn(true);
      deaf();
      s = { lang: s.lang, listen: s.listen, stage: 'off', why, words, lost, offAt: now(), said: s.listen ? [] : s.said ?? [], early: s.listen ? null : s.early, hinted: s.hinted, up: 0 };
      if (first >= 0) s.up = Math.max(0, all - first - offRoom());          // it stands there still
      changed();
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
      s.sending = piece;
      try {
        // Telling the language takes the computer as long as the words do, so it is told once for a phrase;
        // twice when it is another one than before. (Chinese taken for English comes out as fluent, wrong English.)
        const known = s.phraseId === piece.id && (!piece.done || s.phraseLang === s.lastLang) ? s.phraseLang : '';
        const ask = [known && `lang=${known}`, piece.done && piece.to - piece.from >= LIKE_LEAST && 'look=1'].filter(Boolean).join('&');
        const r = await post(`captions-hear${ask && `?${ask}`}`, piece.sound, undefined, SOUND_WAIT);
        if (mine !== round) return;
        Object.assign(s, { sending: false, again: null, tries: 0, took: now() - from, contactAt: now(), phraseId: piece.id, phraseLang: r.lang, ...(piece.done && r.text ? { lastLang: r.lang } : {}) });
        write(piece, r);
        changed();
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
      if (s.tries >= TRIES && (!onTheWay(e) || now() - s.failedAt >= GONE)) stop('lost', words); else changed();
    }
    const unfinished = (text) => `${text.replace(/[.。…]+$/u, '')}...`;
    const enough = (text) => (/[\u2e80-\u9fff]/.test(text) ? [...text].length >= 5 : text.trim().split(/\s+/).length >= 3);
    /** A phrase that sounds like a language nobody set, which is written in wrong words. After the second one a line among the
     *  words says so and how to have it translated: once for each language, and nothing starts by itself. */
    function foreign(like) {
      const before = s.likely;
      if (s.hinted.has(like.code) || s.lang.startsWith(like.code)) return;
      s.likely = { code: like.code, at: now() };
      if (before?.code !== like.code || now() - before.at > LIKE_WITHIN) return;
      s.hinted.add(like.code);
      s.said.push({ note: true, text: w().like.replaceAll('{l}', s.lang === 'en' ? like.en : like.zh), gap: NEW_LINE, at: now() });
    }
    function write(piece, { text = '', held = [], like = null }) {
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
          if (like) foreign(like);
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
    /** Everything said, as lines: phrases run on in one line until somebody pauses for longer. A note of the app's own stands by itself. */
    function lines(notes = true) {
      const parts = [], all = [...s.said, ...(s.early ? [{ ...s.early, text: unfinished(s.early.text) }] : [])].filter((p) => notes || !p.note);
      for (const [i, p] of all.entries()) {
        if (parts.length && !p.note && !all[i - 1].note && p.gap < NEW_LINE && parts.at(-1).length < 300) parts[parts.length - 1] += (/[\u2e80-\u9fff\uff00-\uffef]$/.test(parts.at(-1)) ? '' : ' ') + p.text;
        else parts.push(p.text);
      }
      return parts.flatMap((p) => p.split('\n')).flatMap((p) => wrap(p, LINE_WIDTH, Infinity));
    }
    /** The part of some lines that fits, counted from the end; up: how many lines further back. */
    const part = (all, up, room = TEXT_LINES) => { const to = Math.max(Math.min(room, all.length), all.length - up); return all.slice(Math.max(0, to - room), to); };
    const filled = (some, room = TEXT_LINES) => [...some, ...Array(Math.max(0, room - some.length)).fill('')];
    /** Why it is off. That closing forgets the text is said as long as there is any. */
    const offWhy = () => (s.why === 'tap' && !whole() ? '' : s.why === 'lost' && s.words ? failure(s.lang, s.words) : w().why[s.why]);
    const offLines = () => (offWhy() ? wrap(offWhy(), LINE_WIDTH, 3) : []);
    const offRoom = () => TEXT_LINES - offLines().length - 1;
    const swiped = (by, all, room = TEXT_LINES) => { s.up = Math.max(0, Math.min(s.up + by, all.length - room)); };

    /** The newest numbers, times and dates, as many whole ones as the line takes. */
    const count = ({ text }) => /^[\d.,]+(?: [a-z]+)?$/i.test(text) && !/[:]|\b[ap]m$/i.test(text);      // "25 copies" can wait for "room 214"
    const heldThatFit = (room) => [...s.held.filter((h) => !count(h)), ...s.held.filter(count)].reduce((line, { text: h }) => { const more = line ? `${line} | ${h}` : h; return widthOf(more) <= room ? more : line; }, '');
    const heldNow = (room) => { const some = heldThatFit(room - widthOf(w().heard)); return some && w().heard + some; };
    /** The timers and reminders that are due while the captions run and that nobody has said "seen" to, the newest one last. */
    function unseen() {
      const all = dues().filter((d) => !s.seen.has(d.id));
      for (const { id } of all) if (!s.dues.has(id)) s.dues.set(id, now());
      return all.sort((a, b) => s.dues.get(a.id) - s.dues.get(b.id));
    }
    /** The newest of them, and how many more there are; else ''. */
    function dueLine(room = Infinity) {
      const all = unseen(), more = all.length > 1 ? `   ${w().more.replace('{n}', all.length - 1)}` : '';
      return all.length ? cut(all.at(-1).text, room - widthOf(more)) + more : '';
    }
    /** The top line: that the microphone is on, always first; what is wrong, or nearly over; and what is due, or else the rest. */
    function topLine(first, rest) {
      const on = [w().on, first].filter(Boolean).join('   '), room = LINE_WIDTH - widthOf(on) - 3;
      return cut([on, dueLine(room) || (first ? '' : rest(room))].filter(Boolean).join('   '));
    }
    function top() {
      const t = w(), left = LONGEST_ON - (now() - s.began);
      return topLine(s.tries ? t.reaching : now() - s.left < 10000 ? t.behind : left <= MINUTE ? t.ends.replace('{t}', clock(Math.ceil(left / 10000) * 10)) : '',
        (room) => heldNow(room) || (s.listen ? t.along : t.captions));
    }
    const titled = (what) => topLine('', () => what);
    /** The lowest line of the captions as they run: with something due, a swipe down says that it was seen. */
    const liveKeys = (keys) => (unseen().length ? keys.replace('   ', `   ${w().seen}   `) : keys);
    /** Is the wearer reading what was said before, in the captions? Then a double tap leaves it to be read, with the microphone off. */
    const reads = () => s?.stage === 'on' && !s.listen && (s.view === 'missed' || s.up > 0) && Boolean(whole());
    function panelScreen() {
      const t = w(), p = s.panel, keys = reads() ? `${t.back}   ${t.micOff}` : t.back;
      if (p.busy) return [titled(t.missed), ...filled(['', t.thinking]), keys];
      return [titled(t.missed), ...filled(p.lines.slice(0, TEXT_LINES)), keys];
    }
    /** All that was written out, the newest at the bottom, where it stays; and what the touches do there. */
    function heardScreen() {
      const t = w(), p = s.panel, all = heardLines(), room = heardRoom();
      if (!all.length) return [top(), ...filled(['', t.nothing]), t.back];
      const now = part(all, s.up, room), more = all.length > room;
      const keys = p.unasked ? (s.up ? t.moveRetry : t.retry) : p.q && !s.up ? [t.back, ...(more ? [t.upMore] : []), t.downAsked].join('   ') : more ? t.move : t.back;
      return [top(), ...(p.unasked ? [t.noAnswer] : []), ...Array(room - now.length).fill(''), ...now, keys];
    }

    // ---- the question
    function askedScreen() {
      const t = w(), q = s.panel.q;
      const title = titled(t.asked);
      if (q.screen && q.title === title) return q.screen;                  // the lines are broken once, not every second
      q.title = title;
      const keys = `${t.back}   ${t.upWords}`, all = wrap(q.words, LINE_WIDTH, Infinity), most = q.after ? 5 : TEXT_LINES;
      const over = all.length > most ? ['...', ...all.slice(1 - most)] : all, under = wrap(q.after, LINE_WIDTH, 2);
      const body = [...over, ...(under.length && over.length + under.length < TEXT_LINES ? [''] : []), ...under];
      const words = [title, ...filled(body), keys];
      return (q.screen = canPaint() ? askedScene({ top: title, asked: q.words, after: q.after, keys, words }) : words);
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
        changed();
      }
      panel.asking = false;
    }
    /** The first question is shown, and a later one or the same one with more of its words takes its place; an earlier one never does.
     *  Somebody who is reading in all the words stays there: the question waits under them. */
    function take(panel, r, text) {
      const was = panel.q, end = (words) => { const i = text.lastIndexOf(bare(words)); return i < 0 ? -1 : i + bare(words).length; };
      if (was) {
        const later = end(r.words) > end(was.words), fuller = end(r.words) >= 0 && end(r.words) === end(was.words) && bare(r.words).length > bare(was.words).length;
        // more of the same one is worth a change when it was cut in the middle of a sentence
        const cutOff = !/[.!?。！？]$/.test(r.words.slice(0, Math.max(0, r.words.length - was.words.length)).trim());
        if (!later && !(fuller && panel.stop <= 0 && cutOff)) return;
      }
      panel.q = { words: r.words, after: r.after ?? '', screen: null };
      if (!panel.reading && !(panel.stop < 0 && s.up)) Object.assign(panel, { stop: 0, at: now() });
    }

    /** The answer of the model, or what there is without it. */
    async function look(view, name, text, read) {
      const mine = round, panel = { busy: true, off: new AbortController() };
      s.view = view; s.panel = panel;
      let r = null;
      try { r = await post(name, { text }, panel.off.signal, WORDS_WAIT); } catch { /* the words themselves are shown */ }
      if (mine !== round || s.panel !== panel) return;                     // closed, or gone back meanwhile
      Object.assign(panel, { busy: false, lines: read(r), at: now() });
      changed();
    }
    const whole = () => [...s.said.filter((p) => !p.note && !p.mark), ...(s.early ? [s.early] : [])].map((p) => p.text).join('\n');
    function missed() {
      const t = w(), text = whole();
      if (!text) { s.view = 'missed'; s.panel = { lines: ['', t.noWords], empty: true, at: now() }; return; }
      look('missed', 'captions-missed', text, (r) => {
        const request = (most) => (r?.words ? wrap(t.askedIt + r.words, LINE_WIDTH, most) : []);
        if (r?.lines?.length) {
          // the mark stands beside "by the AI" where both fit on a line: that is a line more for what was said
          const both = r.mark ? `${t.byAi}   ${r.mark}` : t.byAi, end = r.mark && widthOf(both) > LINE_WIDTH ? [cut(t.byAi), cut(r.mark)] : [cut(both)], free = TEXT_LINES - end.length;
          const points = r.lines.flatMap((l) => wrap(`- ${l}`, LINE_WIDTH, 2));
          // a long request is shortened, to two lines at most, before a point of the summary is left out
          const q = request(Math.max(2, Math.min(3, free - points.length))), some = points.slice(0, free - q.length);
          if (some.length < points.length) some.push(cut(`${some.pop().replace(/[.。…]+$/u, '')}...`));
          return [...q, ...some, ...end];
        }
        const q = request(3), room = TEXT_LINES - q.length, note = cut(!r ? t.noAnswer : r.here ? t.noSummary : t.needsModel);
        return [...q, t.lastSaid, ...part(lines(false), 0, room - 2), note];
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
          return changed();
        }
        if (words === null) return;
        if (!words) continue;
        if (panel.busy) Object.assign(panel, { busy: false, at: now() });
        panel.pieces.unshift(words);
        s.spoken = panel.pieces.join(' ');
        changed();
        ask(panel);                        // by itself, as soon as there is text; the older pieces go on being written out meanwhile
      }
      if (panel.busy) { Object.assign(panel, { busy: false, at: now() }); changed(); }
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
          const all = lines(), room = offRoom(), said = part(all, s.up, room);
          return [t.off, ...offLines(), ...(said.length ? ['', ...said] : []), all.length <= room ? t.again : `${t.again}   ${s.up ? t.move.split('   ')[1] : t.upMore}`];
        }
        if (s.panel?.stop >= 0) return askedScreen();
        if (s.view === 'heard') {
          if (s.panel.busy) return [top(), ...filled(['', t.writing]), t.back];
          if (s.panel.failed) return [top(), ...filled(['', t.noAnswer]), t.retry];
          return heardScreen();
        }
        if (s.view) return panelScreen();
        if (s.listen) return [top(), ...filled([]), liveKeys(t.alongKeys)];
        const all = lines();
        return [top(), ...filled(all.length ? part(all, s.up) : ['', ...wrap(t.waiting, LINE_WIDTH, 2)]), s.up ? `${t.older}   ${t.micOff}` : liveKeys(t.keys)];
      },
      tap() {
        if (s.why === 'tap' && now() - s.offAt < STRAY) return;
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
        if (s.stage === 'off') return swiped(offRoom() - 1, lines(), offRoom());      // for as long as the text is held
        if (s.stage !== 'on' || p?.failed || p?.busy) return;
        if (p?.stop >= 0) { p.stop--; if (p.stop < 0) { s.up = 0; p.reading = true; } return; }
        if (!s.view) swiped(TEXT_LINES - 2, lines()); else if (s.view === 'heard') swiped(TEXT_LINES - 2, heardLines(), heardRoom());
      },
      down() {
        const p = s.panel;
        if (s.stage === 'off') return swiped(1 - offRoom(), lines(), offRoom());
        if (s.stage !== 'on' || p?.busy) return;
        if (p?.failed) return backToLive();
        if (!s.view && !s.up) { const due = unseen().at(-1); if (due && now() - s.dues.get(due.id) >= DUE_READ) s.seen.add(due.id); return; }
        if (!s.view) return swiped(2 - TEXT_LINES, lines());
        if (p.stop >= 0) return;
        if (s.view === 'heard' && s.up) return swiped(2 - TEXT_LINES, heardLines(), heardRoom());
        if (p.unasked) return backToLive();
        if (p.q) { p.stop = 0; p.reading = false; }
      },
      /** For a screen reader on the phone: the signs and keys and what has come onto the screen, not what others said. It would stay in the page. */
      words() {
        const t = w(), on = this.screen(), all = on.words ?? on, p = s?.panel;
        if (s?.stage === 'off') return [t.off, offWhy()].filter(Boolean).join('\n');
        if (s?.stage !== 'on') return all.join('\n');
        const what = s.tries ? t.reaching : !s.view ? (s.said.at(-1)?.note ? s.said.at(-1).text : '') : p.busy ? (s.view === 'heard' ? t.writing : t.thinking) : p.stop >= 0 ? t.asked : p.failed || p.unasked ? t.noAnswer
          : p.empty ? t.noWords : s.view === 'heard' ? (heardLines().length ? t.all : t.nothing) : t.missed;
        return [all[0].split('   ')[0], dueLine(), what, all.at(-1)].filter(Boolean).join('\n');
      },
      close() { if (!reads()) return forget(); stop('tap'); return STAY; },
      away: forget,
      forget,
      /** The page has switched the microphone off, but this keeps the display. */
      rest(why = 'left') { if (s?.stage === 'on' || s?.stage === 'starting') stop(why); },
      covered() { this.rest('covered'); },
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
        if (dueLine() !== s.told) { s.told = dueLine(); changed(); }          // something is due: a screen reader is told as well
      },
    };
  },
};
