// Captions: what people around the wearer say, as text, phrase by phrase, with the numbers, times
// and dates held on the top line. And listening along: an almost empty display, and the last half
// minute as text at a tap. (features/captions.mjs turns the sound into text on the computer.)
//
// The microphone is started by a tap, each time, on a screen that says to ask the others first.
// It is on exactly while the top line says so, and goes off by itself. Sound and text are held in
// this page's memory only and forgotten when the tool closes.
import { cut, wrap, widthOf, clock, inLanguage, LINE_WIDTH, LINES } from './text.js';
import { makePhrases, BYTES_A_SECOND } from './phrases.js';

const MINUTE = 60000;
export const LONGEST_ON = 30 * MINUTE;     // the microphone goes off after this, whatever happens
export const QUIET_OFF = 5 * MINUTE;       // and when nobody has spoken for this long
const NO_SOUND = 6000;                     // the glasses stopped sending sound: they are off or away
const KEEP_TEXT = 10 * MINUTE;             // what was said longer ago is forgotten ("what did I miss?" reads this)
const KEEP_AFTER = 5 * MINUTE;             // and all of it this long after the microphone went off
const KEEP_SOUND = 60;                     // seconds of sound that listening along holds
const HALF = KEEP_SOUND / 2 * BYTES_A_SECOND;
const EARLY = 1500, TOO_SLOW = 5000;       // ms: how much new sound is worth an early look, and when the computer is too slow for any
const NEW_LINE = 2000;                     // a pause of this many ms starts a new line
const TRIES = 3, SOUND_WAIT = 30000, WORDS_WAIT = 90000, PING_EVERY = 15000, PING_WAIT = 8000;
const TEXT_LINES = LINES - 2;              // between the top line and the one that says what a tap does

const WORDS = {
  en: {
    captions: 'Captions', along: 'Listen along',
    ask: 'Ask the people around you first if this is all right.', what: 'What they say appears here as text. Nothing is saved.',
    whatAlong: 'The microphone listens and this display stays almost empty. Only the last minute is held.', begin: 'Tap: start   Double tap: close',
    starting: 'Starting the microphone...', on: '● MIC ON', waiting: 'Listening. What people say appears here. Swipe up to read back.',
    keys: 'Tap: what did I miss?   Double tap: stop', older: 'Swipe down: back to now', behind: 'some words left out', ends: 'ends in {t}', reaching: 'computer not answering',
    alongKeys: 'Tap: last 30 seconds   Double tap: stop', writing: 'Writing out the last 30 seconds...', nothing: 'Nobody spoke in the last 30 seconds.', heardKeys: 'Tap: what was I asked?   Swipe: move',
    missed: 'What you missed', thinking: 'Looking for what mattered...', lastSaid: 'The last things said:', needsModel: '(Summing up needs a model on this computer.)', back: 'Tap: back', byAi: '(AI, can be wrong)',
    asked: 'What you were asked', askThinking: 'Looking for the question...', notAsked: 'I found no question to you in this.', theirWords: 'Their words:', noWords: 'Nothing has been said yet.',
    off: 'Microphone off', again: 'Tap: start again   Double tap: close',
    why: { time: 'It stops by itself after 30 minutes.', quiet: 'Nobody spoke for 5 minutes.', sound: 'The glasses stopped sending sound.', lost: "Can't reach the computer. Is CanUEven running there?",
      mic: 'The microphone did not start. It needs the glasses, and the microphone allowed in the Even app.', covered: 'Something else needed the display.', left: 'You left this screen.' },
  },
  zh: {
    captions: '字幕', along: '旁听',
    ask: '请先问问身边的人是否同意。', what: '他们说的话会变成文字显示在这里，不会保存。', whatAlong: '麦克风会听着，屏幕几乎是空的。只保留最近一分钟。', begin: '点一下：开始   点两下：关闭',
    starting: '正在打开麦克风……', on: '● 麦克风开', waiting: '正在听。别人说的话会显示在这里。上滑可以往前看。',
    keys: '点一下：我错过了什么？  点两下：停止', older: '下滑：回到现在', behind: '漏了几句', ends: '{t} 后结束', reaching: '电脑没有回应',
    alongKeys: '点一下：看最近 30 秒  点两下：停止', writing: '正在写出最近 30 秒……', nothing: '最近 30 秒没有人说话。', heardKeys: '点一下：问了我什么？  滑动：翻看',
    missed: '你错过的', thinking: '正在找重点……', lastSaid: '刚才说的话：', needsModel: '（总结需要本机上的模型。）', back: '点一下：返回', byAi: '（AI 写的，可能有错）',
    asked: '问你的话', askThinking: '正在找问题……', notAsked: '这段话里没找到问你的问题。', theirWords: '原话：', noWords: '还没有人说话。',
    off: '麦克风已关', again: '点一下：重新开始   点两下：关闭',
    why: { time: '满 30 分钟会自动停止。', quiet: '已经 5 分钟没有人说话。', sound: '眼镜不再传来声音。', lost: '连不上电脑。电脑上的 CanUEven 开着吗？', mic: '麦克风没有打开。需要连接眼镜，并在 Even 应用里允许使用麦克风。', covered: '屏幕被别的内容占用了。', left: '你离开了这个画面。' },
  },
  'zh-Hant': {
    captions: '字幕', along: '旁聽',
    ask: '請先問問身邊的人是否同意。', what: '他們說的話會變成文字顯示在這裡，不會儲存。', whatAlong: '麥克風會聽著，螢幕幾乎是空的。只保留最近一分鐘。', begin: '點一下：開始   點兩下：關閉',
    starting: '正在打開麥克風……', on: '● 麥克風開', waiting: '正在聽。別人說的話會顯示在這裡。上滑可以往前看。',
    keys: '點一下：我錯過了什麼？  點兩下：停止', older: '下滑：回到現在', behind: '漏了幾句', ends: '{t} 後結束', reaching: '電腦沒有回應',
    alongKeys: '點一下：看最近 30 秒  點兩下：停止', writing: '正在寫出最近 30 秒……', nothing: '最近 30 秒沒有人說話。', heardKeys: '點一下：問了我什麼？  滑動：翻看',
    missed: '你錯過的', thinking: '正在找重點……', lastSaid: '剛才說的話：', needsModel: '（總結需要本機上的模型。）', back: '點一下：返回', byAi: '（AI 寫的，可能有錯）',
    asked: '問你的話', askThinking: '正在找問題……', notAsked: '這段話裡沒找到問你的問題。', theirWords: '原話：', noWords: '還沒有人說話。',
    off: '麥克風已關', again: '點一下：重新開始   點兩下：關閉',
    why: { time: '滿 30 分鐘會自動停止。', quiet: '已經 5 分鐘沒有人說話。', sound: '眼鏡不再傳來聲音。', lost: '連不上電腦。電腦上的 CanUEven 開著嗎？', mic: '麥克風沒有打開。需要連接眼鏡，並在 Even 應用程式裡允許使用麥克風。', covered: '螢幕被別的內容佔用了。', left: '你離開了這個畫面。' },
  },
};

export default {
  kind: 'captions',
  create({ now, open, leave, redraw, get, post, hear, deaf }) {
    let s = null;                          // everything about the captions that are open; null when closed
    let round = 0;                         // goes up whenever the microphone starts or stops: an answer from before is dropped
    const w = () => inLanguage(WORDS, s?.lang);

    const forget = () => { round++; s = null; };
    const fresh = () => ({ stage: 'on', view: '', phrases: makePhrases(), said: [], early: null, held: [], ring: [], ringBytes: 0, began: now(), soundAt: now(), spokeTo: 0,
      sending: false, again: null, tries: 0, waitTo: 0, took: 0, contactAt: now(), pinging: false, up: 0, left: 0, panel: null, spoken: '' });

    async function start() {
      const mine = ++round, { lang, listen } = s;
      s = { lang, listen, stage: 'starting' };
      const on = await Promise.resolve(hear((pcm) => { if (mine === round && s?.stage === 'on') sound(pcm); })).catch(() => false);
      if (mine !== round) return;          // closed, or stopped, while it was starting
      if (!on) return stop('mic');
      s = { lang, listen, ...fresh() };
      redraw();
    }
    /** The microphone goes off and the screen says so and why. What was said stays readable for a while. */
    function stop(why, words = '') {
      if (!s || s.stage === 'ask') return;
      round++;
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
    /** Sends the next phrase, one at a time. A phrase that did not get through is tried again; then the microphone goes off. */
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
        const r = await post(`captions-hear${known ? `?lang=${known}` : ''}`, piece.sound, SOUND_WAIT);
        if (mine !== round) return;
        Object.assign(s, { sending: false, again: null, tries: 0, took: now() - from, contactAt: now(), phraseId: piece.id, phraseLang: r.lang, ...(piece.done && r.text ? { lastLang: r.lang } : {}) });
        write(piece, r);
        redraw();
      } catch (e) {
        if (mine !== round) return;
        Object.assign(s, { sending: false, again: piece.done ? piece : null, tries: s.tries + 1, waitTo: now() + 1500 });
        if (s.tries >= TRIES) stop('lost', String(e?.message ?? ''));
        else redraw();
      }
    }
    function write(piece, { text = '', held = [] }) {
      if (!piece.done) { if (text) s.early = { id: piece.id, text, gap: piece.from - s.spokeTo }; return; }
      if (s.early && s.early.id <= piece.id) s.early = null;
      if (!text) return;
      const before = s.up ? lines().length : 0;
      s.said.push({ text, gap: s.said.length ? piece.from - s.spokeTo : 0, at: now() });
      s.spokeTo = piece.to;
      while (now() - s.said[0].at > KEEP_TEXT) s.said.shift();
      if (s.up) s.up = Math.max(1, s.up + lines().length - before);       // somebody is reading further up: what they read stays put
      for (const h of held) s.held = [h, ...s.held.filter((x) => x.toLowerCase() !== h.toLowerCase())].slice(0, 5);
    }

    // ---- what is on the display
    /** Everything said, as lines: phrases run on in one line until somebody pauses for longer. */
    function lines() {
      const parts = [];
      for (const p of [...s.said, ...(s.early ? [{ ...s.early, text: `${s.early.text.replace(/[.。…]+$/u, '')}...` }] : [])]) {
        if (parts.length && p.gap < NEW_LINE && parts.at(-1).length < 300) parts[parts.length - 1] += (/[\u2e80-\u9fff\uff00-\uffef]$/.test(parts.at(-1)) ? '' : ' ') + p.text;
        else parts.push(p.text);
      }
      return parts.flatMap((p) => wrap(p, LINE_WIDTH, Infinity));
    }
    /** The part of some lines that fits, counted from the end; up: how many lines further back. */
    const part = (all, up, room = TEXT_LINES) => { const to = Math.max(Math.min(room, all.length), all.length - up); return all.slice(Math.max(0, to - room), to); };
    const filled = (some, room = TEXT_LINES) => [...some, ...Array(Math.max(0, room - some.length)).fill('')];
    const swiped = (by, all) => { s.up = Math.max(0, Math.min(s.up + by, all.length - TEXT_LINES)); };

    /** The newest numbers, times and dates, as many whole ones as the line takes. */
    const heldThatFit = (room) => s.held.reduce((line, h) => { const more = line ? `${line} | ${h}` : h; return widthOf(more) <= room ? more : line; }, '');
    function top() {
      const t = w(), left = LONGEST_ON - (now() - s.began);
      const more = s.tries ? t.reaching : now() - s.left < 10000 ? t.behind : left <= MINUTE ? t.ends.replace('{t}', clock(Math.ceil(left / 10000) * 10)) : heldThatFit(LINE_WIDTH - widthOf(t.on) - 3) || (s.listen ? t.along : t.captions);
      return cut(`${t.on}   ${more}`);
    }
    function panelScreen() {
      const t = w(), p = s.panel, title = cut(`${t.on}   ${s.view === 'missed' ? t.missed : t.asked}`), keys = t.back;
      if (p.busy) return [title, ...filled(['', s.view === 'missed' ? t.thinking : t.askThinking]), keys];
      return [title, ...filled(p.lines.slice(0, TEXT_LINES)), keys];
    }

    /** The answer of the model, or what there is without it. */
    async function look(view, name, text, read) {
      const mine = round, panel = { busy: true };
      s.view = view; s.panel = panel;
      let r = null;
      try { r = await post(name, { text }, WORDS_WAIT); } catch { /* the words themselves are shown */ }
      if (mine !== round || s.panel !== panel) return;                     // closed, or gone back meanwhile
      Object.assign(panel, { busy: false, lines: read(r) });
      redraw();
    }
    const whole = () => [...s.said, ...(s.early ? [s.early] : [])].map((p) => p.text).join('\n');
    function missed() {
      const t = w(), text = whole();
      if (!text) { s.view = 'missed'; s.panel = { lines: ['', t.noWords] }; return; }
      look('missed', 'captions-missed', text, (r) => {
        if (r?.lines?.length) { const end = [cut(t.byAi), ...(r.mark ? [cut(r.mark)] : [])]; return [...r.lines.flatMap((l) => wrap(`- ${l}`, LINE_WIDTH, 2)).slice(0, TEXT_LINES - end.length), ...end]; }
        const note = r && !r.here ? wrap(t.needsModel, LINE_WIDTH, 1) : [];
        return [t.lastSaid, ...part(lines(), 0, TEXT_LINES - 1 - note.length), ...note];
      });
    }
    function asked() {
      const t = w();
      look('asked', 'captions-asked', s.spoken, (r) => {
        if (!r?.words && !r?.line) return ['', t.notAsked];
        if (r.words) return ['', t.theirWords, ...wrap(r.words, LINE_WIDTH, 5)];
        return ['', ...wrap(r.line, LINE_WIDTH, 4), cut([t.byAi, r.mark].filter(Boolean).join(' '))];
      });
    }
    /** Listening along: the last half minute as text, then the half minute before it, to swipe up to. */
    async function writeOut() {
      const mine = round, all = new Uint8Array(s.ringBytes), panel = { busy: true };
      let at = 0;
      for (const p of s.ring) { all.set(p, at); at += p.length; }
      Object.assign(s, { view: 'heard', panel, up: 0, spoken: '' });
      const text = async (pcm) => {
        const phrases = makePhrases(), out = [];
        phrases.add(pcm); phrases.finish();
        for (let piece; (piece = phrases.next());) {
          const r = await post('captions-hear', piece.sound, SOUND_WAIT);
          if (mine !== round || s.panel !== panel) return null;
          s.contactAt = now();
          if (r.text) out.push(r.text);
        }
        return out.join(' ');
      };
      try {
        const cutAt = Math.max(0, all.length - HALF) & ~1, newer = await text(all.subarray(cutAt));
        if (newer === null) return;
        Object.assign(panel, { busy: false, newer, older: '' });
        s.spoken = newer;
        redraw();
        const older = cutAt ? await text(all.subarray(0, cutAt)) : '';
        if (!older) return;
        panel.older = older; s.spoken = `${older} ${newer}`;
        redraw();
      } catch (e) {
        if (mine === round && s.panel === panel && panel.busy) stop('lost', String(e?.message ?? ''));
      }
    }
    const heardLines = () => [...(s.panel.older ? wrap(s.panel.older, LINE_WIDTH, Infinity) : []), ...(s.panel.newer ? wrap(s.panel.newer, LINE_WIDTH, Infinity) : [])];
    const backToLive = () => { s.view = ''; s.panel = null; s.up = 0; s.spoken = ''; };

    /** While nobody speaks nothing is sent, so a lost connection would go unnoticed, with the microphone on. */
    async function ping() {
      const mine = round;
      s.pinging = true;
      const ok = await get('captions', PING_WAIT).then(() => true, () => false);
      if (mine !== round) return;
      s.pinging = false;
      if (ok) { s.contactAt = now(); if (!s.again) s.tries = 0; return; }
      s.tries++; s.contactAt = now() - PING_EVERY + 2000;                  // ask again soon
      if (s.tries >= TRIES) stop('lost');
    }

    return {
      take(tool) { forget(); s = { lang: tool.lang, listen: Boolean(tool.listen), stage: 'ask' }; return open(); },
      screen() {
        const t = w();
        if (!s) return '';
        if (s.stage === 'ask') return [s.listen ? t.along : t.captions, '', ...wrap(t.ask, LINE_WIDTH, 2), '', ...wrap(s.listen ? t.whatAlong : t.what, LINE_WIDTH, 3), '', t.begin].slice(0, LINES);
        if (s.stage === 'starting') return [s.listen ? t.along : t.captions, '', t.starting];
        if (s.stage === 'off') {
          const why = wrap(s.why === 'lost' && s.words ? s.words : t.why[s.why], LINE_WIDTH, 3), said = part(lines(), 0, TEXT_LINES - why.length - 1);
          return [t.off, ...why, ...(said.length ? ['', ...said] : []), t.again];
        }
        if (s.view === 'heard') {
          if (s.panel.busy) return [top(), ...filled(['', t.writing]), t.back];
          const all = heardLines();
          return [top(), ...filled(all.length ? part(all, s.up) : ['', t.nothing]), all.length ? t.heardKeys : t.back];
        }
        if (s.view) return panelScreen();
        if (s.listen) return [top(), ...filled([]), t.alongKeys];
        const all = lines();
        return [top(), ...filled(all.length ? part(all, s.up) : ['', ...wrap(t.waiting, LINE_WIDTH, 2)]), s.up ? t.older : t.keys];
      },
      tap() {
        if (s.stage === 'ask' || s.stage === 'off') return void start();
        if (s.stage !== 'on') return;
        if (s.view === 'heard' && !s.panel.busy && s.spoken) return void asked();
        if (s.view) return backToLive();
        if (s.listen) writeOut(); else missed();
      },
      up() { if (s.stage === 'on' && (!s.view || s.view === 'heard') && !s.panel?.busy) swiped(TEXT_LINES - 2, s.view ? heardLines() : lines()); },
      down() { if (s.stage === 'on' && (!s.view || s.view === 'heard') && !s.panel?.busy) swiped(2 - TEXT_LINES, s.view ? heardLines() : lines()); },
      close: forget,
      away: forget,
      /** The page has switched the microphone off, but this keeps the display. */
      hush(why) { if (s?.stage === 'on' || s?.stage === 'starting') stop(why); },
      tick() {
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
