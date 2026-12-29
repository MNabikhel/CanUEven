// Practice: the other person says something, the wearer taps, answers out loud, taps. After five
// answers: one thing that worked and one to try. All of it is held here and gone when it closes.
import { cut, wrap, inLanguage, LINE_WIDTH, PASS, STAY } from './text.js';
import { makeMenu, MENU_KEYS, spaced, touchWords } from './menu.js';
import { makeSpeaker, SPEAK } from './speak.js';
import { thinkScreen } from './voice.js';
import { failure } from './phone.js';
import { labelled } from './language.js';

const WORDS = {
  en: {
    hint: 'Answer out loud.', keys: 'Tap: talk   Up: say it again   Down: finish', you: 'You', thinks: '{who} is thinking...', bye: 'Tap: how did it go?', wait: 'Looking at how it went...',
    next: 'Tap: next', title: 'How did that feel?', scene: 'You practise:', tough: 'tougher', toughHello: "I only have a minute. What is it?", once: 'Once more', tougher: 'Once more, but tougher', goOn: 'Go on talking', close: 'Close', say: 'Try:',
  },
  zh: {
    hint: '大声回答。', keys: '轻点：说话   上滑：重说   下滑：结束', you: '你', thinks: '{who}正在想……', bye: '轻点：看看表现如何', wait: '正在看刚才的表现……',
    next: '轻点：继续', title: '感觉怎么样？', scene: '你在练习：', tough: '更难', toughHello: '我只有一分钟。什么事？', once: '再来一次', tougher: '再来一次，更难一点', goOn: '继续谈', close: '关闭', say: '试试：',
  },
  'zh-Hant': {
    hint: '大聲回答。', keys: '輕點：說話   上滑：重說   下滑：結束', you: '你', thinks: '{who}正在想……', bye: '輕點：看看表現如何', wait: '正在看剛才的表現……',
    next: '輕點：繼續', title: '感覺怎麼樣？', scene: '你在練習：', tough: '更難', toughHello: '我只有一分鐘。什麼事？', once: '再來一次', tougher: '再來一次，更難一點', goOn: '繼續談', close: '關閉', say: '試試：',
  },
};
const OVER = ['bye', 'result', 'menu'];    // the talk is over
const REPLY_MS = 180000;                   // the model may have to be loaded first
// said instead of an answer, it ends the practice
const ENOUGH = /^(?:(?:ok|okay)[, ]+)?(?:stop|finish|the end|i'm done|i am done|(?:stop|end|finish)(?: the)? practi[cs](?:e|ing)|let's stop(?: here)?|结束|結束|停止|结束练习|結束練習|不练了|不練了)[.!。！]?$/i;

export default {
  kind: 'practice',
  create(page) {
    const { post, open, leave, redraw } = page;
    let p = null;                          // the practice; a new one is a new object, so that a late answer to an old one is seen as such
    const w = () => inLanguage(WORDS, p.lang);
    const speaker = makeSpeaker(page, (text) => said(text));
    const begin = (scene, hard = false) => { p?.off.abort(); speaker.stop(); speaker.drop(); speaker.speak(scene.lang); p = { ...scene, hard, talk: [], them: hard ? inLanguage(WORDS, scene.lang).toughHello : scene.opener, last: scene.turns, at: 'talk', problem: '', menu: null, result: null, off: new AbortController() }; };   // off: what was asked for a talk nobody is in any more stops, so that the next question does not wait behind it

    /** The wearer has answered: what does the other person say to that? */
    function said(text) {
      if (ENOUGH.test(text.trim())) return finish();
      p.talk.push({ them: p.them, me: text });
      return reply();
    }
    /** The settings were changed: the talk went to nobody, and is let go of. While a timer rings over it, it is
     *  said when the talk is back on the display; a tap there asks once more, and then it goes. */
    function gone(why) { if (!page.isOpen()) { p.problem = why; return; } drop(); page.tell(why); }
    async function reply() {
      const mine = p, last = p.talk.length >= p.last;
      p.at = 'reply'; p.problem = ''; redraw();
      try {
        const r = await post('practice-reply', { about: p.about, role: p.role, hard: p.hard, last, talk: p.talk, lang: p.lang, since: p.since }, mine.off.signal, REPLY_MS);
        if (p !== mine || p.at !== 'reply') return;
        if (r.over) return gone(r.over);
        p.them = r.reply; p.at = last ? 'bye' : 'talk';
      } catch (e) { if (p !== mine || p.at !== 'reply') return; p.problem = String(e?.message ?? e); }
      redraw();
    }
    async function finish() {
      if (!p.talk.length) { end(); return; }
      const mine = p;
      p.at = 'wait'; p.problem = ''; redraw();
      try {
        const r = await post('practice-end', { about: p.about, lines: p.talk.map((t) => t.me), lang: p.lang, since: p.since }, mine.off.signal);
        if (p !== mine || p.at !== 'wait') return;
        if (r.over) return gone(r.over);
        p.result = { ...r }; p.at = 'result';
      } catch (e) { if (p !== mine || p.at !== 'wait') return; p.problem = String(e?.message ?? e); }
      redraw();
    }
    function end() {
      const t = w(), scene = p;
      p.at = 'menu';
      p.menu = makeMenu([
        { text: t.once, do: () => begin(scene, scene.hard) }, { text: t.tougher, do: () => begin(scene, true) },
        p.talk.length ? { text: t.goOn, do: () => { if (p.talk.length >= p.last) p.last = p.talk.length + p.turns; p.at = 'talk'; } } : null,
        { text: t.close, do: () => { p = null; leave(); } },
      ]);
    }
    const head = () => { const n = `   ${Math.min(p.talk.length + (p.at === 'reply' ? 0 : 1), p.last)}/${p.last}`; return cut(p.hard ? `${p.who} (${w().tough})` : p.who, LINE_WIDTH - n.length) + n; };
    const drop = () => { speaker.stop(); p?.off.abort(); p = null; };
    function screen() {
      const t = w(), s = inLanguage(SPEAK, p.lang), them = wrap(p.them, LINE_WIDTH, 5), me = p.talk.at(-1)?.me ?? '';
      if (p.problem) return [head(), '', ...wrap(failure(p.lang, p.problem), LINE_WIDTH, 5), '', touchWords(p.lang).again];
      if (p.at === 'reply') return [head(), '', ...wrap(`${t.you}: ${me}`, LINE_WIDTH, 4), '', cut(t.thinks.replace('{who}', p.who))];
      if (p.at === 'wait') return [t.wait];
      if (p.at === 'bye') return [cut(p.who), '', ...them, p.mark || '', t.bye];
      if (p.at === 'menu') return [t.title, '', ...p.menu.lines(), '', inLanguage(MENU_KEYS, p.lang)];
      if (p.at === 'result') return p.result.next
        ? [...wrap(p.result.better, LINE_WIDTH, 3), ...(p.result.say ? ['', ...wrap(`"${p.result.say}"`, LINE_WIDTH, 3), ...(p.mark ? [p.mark] : [])] : []), t.next]
        : [...wrap(p.result.good, LINE_WIDTH, 2), '', ...wrap(`"${p.result.line}"`, LINE_WIDTH, 4), '', t.next];
      if (speaker.state !== 'ready') return [head(), '', ...them, '', speaker.words];
      if (speaker.note) return [head(), '', ...wrap(speaker.note, LINE_WIDTH, 4), '', speaker.canRetry ? s.retry : p.talk.length ? t.keys : touchWords(p.lang).talk];
      if (!p.talk.length) return [head(), ...wrap(labelled(t.scene, p.about), LINE_WIDTH, p.cloud ? 1 : 2), '', ...wrap(p.them, LINE_WIDTH, 2), '', ...(p.cloud ? wrap(p.cloud, LINE_WIDTH, 2) : [t.hint]), touchWords(p.lang).talk];
      return [head(), '', ...them, p.mark || '', t.keys];
    }
    return {
      take(tool) { begin(tool); return open(); },
      screen: () => spaced(screen()),
      voice() {
        if (p.problem) return null;
        if (p.at === 'talk') return speaker.voice(p.them);
        const beat = Math.floor(page.now() / 2000);
        return p.at === 'reply' ? thinkScreen(p.lang, `${w().you}: ${p.talk.at(-1).me}`, beat, 'thinking', 'end') : p.at === 'wait' ? thinkScreen(p.lang, w().wait, beat, 'thinking', 'end') : null;
      },
      tap() {
        if (p.problem) { if (p.at === 'reply') reply(); else finish(); }
        else if (p.at === 'talk') speaker.tap();
        else if (p.at === 'bye') finish();
        else if (p.at === 'result') { if (p.result.next) end(); else p.result.next = true; }
        else if (p.at === 'menu') p.menu.tap();
      },
      listens: () => p.at === 'talk' && !p.problem && speaker.wouldListen,
      wantsWords: () => p.at === 'talk' && !p.problem && speaker.byHand,
      /** Holding, and the phone's Talk button, answer too. Once the talk is over they are for a question. */
      hold() { if (p.at === 'talk' && !p.problem) speaker.hold(); else if (OVER.includes(p.at)) return PASS; },
      letGo: () => speaker.letGo(),
      talk() { if (p.at === 'talk' && !p.problem) speaker.tap(); else if (OVER.includes(p.at)) return PASS; },
      /** Say the last answer again: it and what it was answered with are taken back. */
      up() {
        if (p.at === 'menu') return p.menu.up();
        if (p.at === 'result') { p.result.next = false; return; }
        const talking = p.at === 'talk' && speaker.state === 'ready';
        if (talking && (speaker.canRetry || speaker.note)) return speaker.drop();
        if (p.talk.length && (talking || p.at === 'bye' || (p.at === 'reply' && p.problem))) { p.them = p.talk.pop().them; p.at = 'talk'; p.problem = ''; }
      },
      down() {
        if (p.at === 'menu') return p.menu.down();
        if (p.at === 'result') { p.result.next = true; return; }
        if (p.at === 'talk' && speaker.state === 'ready' && p.talk.length) { speaker.drop(); finish(); }
      },
      typed(text) {
        if (p.at === 'reply' && p.problem) { p.them = p.talk.pop().them; p.at = 'talk'; p.problem = ''; }   // in place of the answer that did not arrive
        if (p.at === 'reply' || (p.at === 'wait' && !p.problem)) return false;
        if (p.at !== 'talk') return null;
        speaker.stop(); speaker.drop(); said(text);
        return true;
      },
      tick: () => speaker.tick(),
      rest() { speaker.stop(); redraw(); },
      keeps: () => (p ? p.about : ''),
      /** While something is said, a double tap ends only that; it never costs the practice. */
      close() { if (p?.at === 'talk' && speaker.cancel()) return STAY; return drop(); },
      forget: drop, away: drop,
    };
  },
};
