// "Write a reply to Priya": what it should say, the draft, and the tap that puts it on the computer
// (features/desk.mjs). Nothing here sends anything to anybody, and every screen says so.
// A tap puts the draft there from any of its pages, not only from the last one as in connect.js: it goes
// no further than the wearer's own computer, is read there again before it is copied, and a swipe takes it
// off. What the model may have made up stands on every page, where that tap is made.
// On the computer a draft is not changed any more: "Down: take it off" makes it one again, then "shorter"
// is about it. So there are never two versions, and the display never shows another text than the one there.
import { wrap, cut, widthOf, inLanguage, page as atFoot, LINE_WIDTH, LINES, PASS, STAY } from './text.js';
import { pagesOf } from './kept.js';
import { makeSpeaker, meantElsewhere, SPEAK } from './speak.js';
import { saidScene } from './scenes.js';
import { canPaint } from './pick.js';
import { keys as touches } from './menu.js';

const EARLY_MS = 600;                      // a tap this soon was meant for what was on the display before
const SLOW_MS = 10000;                     // no answer from the computer for this long is said
const WRITE_MS = 240000;                   // the model may have to be loaded first, and may write it twice
const WORDS = {
  en: {
    typeIt: 'Type it in the box', sayAgain: 'Up: say it again', putIt: 'Tap: put on computer', change: 'Hold: change', drop: 'Double tap: drop', takeIt: 'Down: take it off',
    ask: 'What should it say?', askTo: 'What should it say to {to}?', eg: 'For example: "yes, but only from March"', first: 'You read it first. Nothing is sent.',
    letGo: 'Listening... Let go when you are done.', you: 'You said: ', writing: 'Writing the draft. Nothing is sent.', wait: 'This can take a minute or two.', tooLong: 'The computer took too long to write it.', nothing: 'No draft came back.',
    draft: 'Draft. Not sent.', draftTo: 'Draft for {to}. Not sent.', unsent: 'Not sent. Draft.', unsentTo: 'Not sent. Draft for {to}.', changed: 'Changed. Not sent.', changedTo: 'Changed, for {to}. Not sent.', off: 'Taken off the computer. Not sent.', page: '{n}/{k}', more: '{n}/{k}, swipe',
    hint: 'To change it, hold and say "shorter".', hintTyped: 'To change it, type "shorter" in the box.', busy: 'One moment...',
    there: 'On your computer. Nothing was sent.', copy: 'Copy it on Home there, before you close CanUEven.', changeThere: 'To change it, swipe down first.', gone: 'Taken off the computer. Nothing was sent.', dropped: 'Draft dropped. Nothing was sent.',
    slowPut: 'The computer does not answer, so it may not be there yet.', slowOff: 'The computer does not answer, so it may still be there.', none: 'CanUEven sent nothing to anyone.',
    keeps: 'a draft', keepsTo: 'a draft for {to}',
  },
  zh: {
    typeIt: '在框里输入', sayAgain: '上滑：重说', putIt: '轻点：放到电脑', change: '按住：修改', drop: '点两下：丢弃', takeIt: '下滑：拿掉',
    ask: '想说什么？', askTo: '想对{to}说什么？', eg: '例如：“可以，但要从三月开始”', first: '写好后你先看，不会发送。',
    letGo: '正在听……说完就松开。', you: '你说的是：', writing: '正在写草稿，不会发送。', wait: '可能需要一两分钟。', tooLong: '电脑写得太久了，没有写完。', nothing: '没有收到草稿。',
    draft: '草稿，没有发送。', draftTo: '给{to}的草稿，没有发送。', unsent: '没有发送。草稿。', unsentTo: '没有发送。给{to}的草稿。', changed: '改好了，没有发送。', changedTo: '给{to}的改好了，没有发送。', off: '已从电脑上拿掉，没有发送。', page: '{n}/{k}', more: '{n}/{k}，滑动',
    hint: '想修改，就按住说“短一点”。', hintTyped: '想修改，就在框里输入“短一点”。', busy: '请稍等……',
    there: '已放到你的电脑上，没有发送。', copy: '在电脑上 CanUEven 的“主页”复制。关闭后就没有了。', changeThere: '想修改，先下滑拿掉。', gone: '已从电脑上拿掉，没有发送。', dropped: '草稿已丢弃，没有发送。',
    slowPut: '电脑没有回复，可能还没有放上去。', slowOff: '电脑没有回复，可能还没有拿掉。', none: 'CanUEven 没有发送给任何人。',
    keeps: '一份草稿', keepsTo: '给{to}的草稿',
  },
  'zh-Hant': {
    typeIt: '在框裡輸入', sayAgain: '上滑：重說', putIt: '輕點：放到電腦', change: '按住：修改', drop: '點兩下：丟棄', takeIt: '下滑：拿掉',
    ask: '想說什麼？', askTo: '想對{to}說什麼？', eg: '例如：「可以，但要從三月開始」', first: '寫好後你先看，不會傳送。',
    letGo: '正在聽……說完就放開。', you: '你說的是：', writing: '正在寫草稿，不會傳送。', wait: '可能需要一兩分鐘。', tooLong: '電腦寫得太久了，沒有寫完。', nothing: '沒有收到草稿。',
    draft: '草稿，沒有傳送。', draftTo: '給{to}的草稿，沒有傳送。', unsent: '沒有傳送。草稿。', unsentTo: '沒有傳送。給{to}的草稿。', changed: '改好了，沒有傳送。', changedTo: '給{to}的改好了，沒有傳送。', off: '已從電腦上拿掉，沒有傳送。', page: '{n}/{k}', more: '{n}/{k}，滑動',
    hint: '想修改，就按住說「短一點」。', hintTyped: '想修改，就在框裡輸入「短一點」。', busy: '請稍等……',
    there: '已放到你的電腦上，沒有傳送。', copy: '在電腦上 CanUEven 的「主頁」複製。關閉後就沒有了。', changeThere: '想修改，先下滑拿掉。', gone: '已從電腦上拿掉，沒有傳送。', dropped: '草稿已丟棄，沒有傳送。',
    slowPut: '電腦沒有回覆，可能還沒有放上去。', slowOff: '電腦沒有回覆，可能還沒有拿掉。', none: 'CanUEven 沒有傳送給任何人。',
    keeps: '一份草稿', keepsTo: '給{to}的草稿',
  },
};
const fill = (s, values) => s.replace(/\{(\w+)\}/g, (all, name) => values[name] ?? all);
/** Groups of lines under each other, with an empty line between them for as long as there is room for one. */
function spaced(most, ...groups) {
  const some = groups.filter((g) => g.length);
  let free = most - some.flat().length;
  return some.flatMap((g, i) => (i && free-- > 0 ? ['', ...g] : g));
}
/** The same with the last group, what the touches do, at the lower edge. */
const laid = (...groups) => { const foot = groups.pop(); return atFoot(spaced(LINES - foot.length, ...groups), foot); };
const joined = (...words) => words.join('   ');

export default {
  kind: 'desk',
  create(page) {
    const { now, open, isOpen, post, redraw, sure, voice = () => true } = page;
    // step: 'ask' | 'writing' | 'draft' | 'putting' | 'there' | 'taking' (off again) | 'refused' | 'failed' | 'gone' | 'dropped' | 'over'
    let it = null;                         // { step, id, to, lang, text, check, draft (is it one, or an answer put there at once), pages, page, title, words, note, why, redo, job, waits, news, at }
    const w = () => inLanguage(WORDS, it.lang), named = (word) => (it.to ? fill(w()[`${word}To`], { to: it.to }) : w()[word]);
    const speaker = makeSpeaker(page, (text) => write(text), { orders: true });
    const quietly = (name) => { const { id } = it; Promise.resolve().then(() => post(name, { id })).catch(() => {}); };
    /** Something new to show: now, or when the display is this tool's again. */
    const news = () => { it.at = now(); if (isOpen()) open(); else it.news = true; };
    const stopJob = () => { it?.job?.stop(); if (it) { it.job = null; it.waits = null; } };
    const drop = () => { stopJob(); speaker.stop(); speaker.drop(); it = null; };

    /** Asks the computer; got(answer) and lost(why) are called only while this is still what is waited for. A draft
     *  nobody waits for any more is not written on; what goes to the computer or off it is not stopped halfway. */
    function work(name, body, ms, got, lost, slow) {
      stopJob();
      const was = it, ctl = new AbortController(), job = { stop() { clearTimeout(timer); if (name === 'desk-write') ctl.abort(); } }, on = () => it === was && was.job === job;
      const timer = setTimeout(() => { if (on()) slow(); }, ms); timer.unref?.();
      was.job = job;
      Promise.resolve().then(() => post(name, body, ctl.signal)).then((r) => { if (on()) { clearTimeout(timer); was.job = null; got(r ?? {}); } },
        (e) => { if (on()) { clearTimeout(timer); was.job = null; lost(String(e?.message ?? e)); } });
    }
    const say = (r) => String((it.lang.startsWith('zh') ? r.zh : r.en) ?? '');
    const end = (step, why = '') => { it.step = step; it.why = why; news(); };

    function write(words) {
      Object.assign(it, { step: 'writing', words, note: '' });
      const again = (why) => { stopJob(); it.note = why; it.step = 'ask'; news(); };       // the words wait, to be sent again
      work('desk-write', { id: it.id, text: words }, WRITE_MS, (r) => {
        if (r.tool) { set(r.tool); return news(); }
        if (r.why === 'late') return end('over', r.reply);                 // the computer no longer knows what this was for
        it.words = '';                                                     // the same words would get the same answer
        return again(r.reply || w().nothing);
      }, again, () => again(w().tooLong));
    }
    function put() {
      const was = it, mine = was.waits = {}, wait = sure();
      it.step = 'putting';
      // the tap can still be the first half of Even's menu: it waits until it was surely a yes
      const settled = (ok) => { if (it !== was || was.waits !== mine) return; was.waits = null; if (ok) send(); else { was.step = 'draft'; redraw(); } };
      if (wait === true) settled(true); else Promise.resolve(wait).then(settled);
    }
    /** An answer that comes after "does not answer" still counts, unless something else was done meanwhile. */
    function send() {
      it.step = 'putting';
      const lost = (why) => { it.redo = send; end('failed', why); };
      work('desk-put', { id: it.id }, SLOW_MS, (r) => (r.ok ? end('there') : end(['late', 'gone'].includes(r.why) ? 'over' : 'refused', say(r))), lost, () => lost(w().slowPut));
    }
    function takeOff() {
      it.step = 'taking';
      const lost = (why) => { it.redo = takeOff; end('failed', why); };
      work('desk-off', { id: it.id }, SLOW_MS, (r) => {
        if (!r.ok) return end('over', say(r));
        if (!it.draft) return end('gone');
        it.check = it.warn; it.checks = wrap(it.check, LINE_WIDTH, 3); it.pages = pagesOf(it.text, LINES - 2 - it.checks.length);
        it.title = 'off'; it.page = 0; return end('draft');
      }, lost, () => lost(w().slowOff));
    }
    const back = () => { stopJob(); it.step = 'draft'; it.at = now(); };
    /** What the computer sent, in place of what was here. */
    function set(tool) {
      const was = it, same = was?.id === tool.id && was.draft ? was : {};
      stopJob(); speaker.stop(); speaker.drop(); speaker.speak(tool.lang);
      it = { id: tool.id, lang: tool.lang ?? 'en', to: String(tool.to ?? same.to ?? '').trim(), text: String(tool.text ?? ''), check: [tool.note, tool.check].filter(Boolean).join(' '), warn: tool.check ?? '', page: 0, at: now(), words: '', note: '', why: '',
        step: { ask: 'ask', there: 'there' }[tool.do] ?? 'draft', draft: tool.do === 'draft' || Boolean(same.draft), title: tool.changed ? 'changed' : tool.unsent ? 'unsent' : 'draft' };
      if (tool.do === 'there' && same.draft) it.check = it.warn = same.warn;
      it.checks = wrap(it.check, LINE_WIDTH, 3);
      it.pages = pagesOf(it.text, LINES - 2 - it.checks.length);
    }
    /** "Draft for Priya. Not sent.   1/3, swipe": a long name gives way, "Not sent" never does. */
    function title() {
      const t = w(), many = it.pages.length, count = many > 1 ? `   ${fill(it.page < many - 1 ? t.more : t.page, { n: it.page + 1, k: many })}` : '';
      if (it.title === 'off' || !it.to) return t[it.title] + count;
      const words = t[`${it.title}To`];
      return fill(words, { to: cut(it.to, LINE_WIDTH - widthOf(words.replace('{to}', '') + count)) }) + count;
    }
    const redoesPut = () => it.step === 'failed' && it.redo === send;
    const live = () => ['ask', 'writing', 'draft', 'putting', 'refused'].includes(it.step) || redoesPut();

    return {
      onlyShown: true,
      take(tool) { set(tool); return open(); },
      empty: () => !it,
      comesUp() { if (it) it.at = now(); },
      /** A sign beside the words where the other tools have one and all of them fit; else the lines. */
      screen() {
        const words = this.lines(), t = w(), keys = words.filter(Boolean).at(-1);
        if (!canPaint()) return words;
        const drawn = (more) => saidScene({ keys, words, ...more }) ?? words;
        // what the model may have made up is never left to a picture, which comes a moment after the words
        if ((it.step === 'draft' || it.step === 'putting') && it.pages.length === 1 && !it.check) {
          const hint = words.includes(t.hint) ? t.hint : words.includes(t.hintTyped) ? t.hintTyped : '';
          return drawn({ icon: 'speech', top: title(), said: it.text, note: it.step === 'draft' ? hint : '', page: `draft ${it.id} ${it.text}` });
        }
        if (it.step === 'there' || it.step === 'taking') return drawn({ icon: 'check', top: t.there, said: it.text, note: [t.copy, ...(it.draft ? [t.changeThere] : [])].join(it.lang === 'en' ? ' ' : ''), page: `there ${it.id}` });
        if (it.step === 'gone' || it.step === 'dropped') return drawn({ icon: 'cross', lit: false, top: t[it.step], said: it.text, page: it.step });
        if (['refused', 'failed', 'over'].includes(it.step)) return drawn({ icon: 'cross', lit: false, top: t.none, said: it.why, page: it.step });
        return words;
      },
      /** The same in lines: for a screen reader, for the phone, and where nothing can be painted. */
      lines() {
        const t = w(), line = (s, most = 2) => wrap(s, LINE_WIDTH, most);
        const close = touches(it.lang, 'close'), talk = touches(it.lang, 'talk', 'close');
        it.news = false;
        if (it.step === 'ask') {
          const s = inLanguage(SPEAK, it.lang), ask = line(named('ask')), note = speaker.note || it.note;
          if (speaker.state !== 'ready') return spaced(LINES, ask, line(speaker.words === s.letGo ? t.letGo : speaker.words, 3));
          const usual = speaker.byHand ? joined(t.typeIt, close) : talk;
          if (note) return laid(ask, line(note, 4), [t.none], [speaker.canRetry || it.words ? joined(touches(it.lang, 'again'), t.sayAgain, close) : usual]);
          return laid(ask, [t.eg, t.first], [usual]);
        }
        if (it.step === 'writing') return laid([t.writing], line(t.you + it.words, 4), [t.wait], [touches(it.lang, 'cancel')]);
        if (it.step === 'draft' || it.step === 'putting') {
          const typed = !voice(), hint = it.step === 'draft' ? [typed ? t.hintTyped : t.hint] : [], keys = [it.step === 'putting' ? t.busy : joined(t.putIt, ...(typed ? [] : [t.change]), t.drop)];
          const lines = [[title()], it.pages[it.page], it.checks], room = LINES - lines.flat().length - keys.length;
          return laid(...lines, room > 2 && it.pages.length === 1 ? hint : [], keys);
        }
        if (it.step === 'there' || it.step === 'taking') return laid([t.there], line(it.text, 2), [t.copy, ...(it.draft ? [t.changeThere] : [])], [it.step === 'taking' ? t.busy : joined(touches(it.lang, 'talk'), t.takeIt, close)]);
        if (it.step === 'gone' || it.step === 'dropped') return laid([t[it.step]], line(it.text, 3), [talk]);
        const keys = it.step === 'refused' ? touches(it.lang, 'goBack') : it.step === 'over' ? talk : touches(it.lang, 'again', redoesPut() ? 'back' : 'close');
        return laid(line(it.why, 6), [t.none], [keys]);
      },
      tap() {
        if (['writing', 'putting', 'taking'].includes(it.step)) return undefined;
        const early = now() - it.at < EARLY_MS;
        if (it.step === 'ask') {
          if (early && speaker.wouldListen) return undefined;
          if (it.words && speaker.wouldListen) return write(it.words);
          it.note = ''; return speaker.tap();
        }
        if (it.step === 'draft') return early ? undefined : put();
        if (it.step === 'refused') return early ? undefined : back();
        if (it.step === 'failed') return early ? undefined : it.redo();
        return PASS;
      },
      untap() { if (it?.waits) { it.waits = null; it.step = 'draft'; } },
      up() {
        if (it.step === 'draft') it.page = Math.max(0, it.page - 1);
        else if (it.step === 'ask' && speaker.state === 'ready') { speaker.drop(); it.words = ''; it.note = ''; }
      },
      down() {
        if (it.step === 'draft') it.page = Math.min(it.pages.length - 1, it.page + 1);
        else if (it.step === 'there' && now() - it.at >= EARLY_MS) takeOff();       // a swipe through the pages, still on its way
      },
      listens: () => it?.step === 'ask' && !it.words && speaker.wouldListen,
      wantsWords: () => it?.step === 'ask',
      /** Holding talks to the question; on a draft it is the page's, and "shorter" comes back as another draft. */
      hold() {
        if (['writing', 'putting', 'taking'].includes(it.step)) return undefined;
        if (it.step !== 'ask') return PASS;
        it.words = ''; it.note = ''; return speaker.hold();
      },
      letGo: () => speaker.letGo(),
      talk() { return it.step === 'ask' ? this.tap() : this.hold(); },
      typed(text) {
        if (it?.step === 'writing') return false;
        if (it?.step !== 'ask' || meantElsewhere(text, { orders: true })) return null;
        speaker.stop(); speaker.drop(); write(String(text));
        return true;
      },
      close() {
        if (it.step === 'refused' || redoesPut()) { back(); return STAY; }           // the draft is not lost with the news
        if (it.step === 'draft' || it.waits) { quietly('desk-drop'); stopJob(); it.step = 'dropped'; return STAY; }
        if (it.step === 'ask' || it.step === 'writing') quietly('desk-drop');
        drop();
        return undefined;
      },
      /** A question, or another tool. A draft waits for it to be over, and so does an answer nobody has seen yet. */
      away() {
        speaker.stop(); if (!it) return;
        if (it.waits) { it.waits = null; it.step = 'draft'; }
        if (!live() && it.step !== 'taking' && !it.news) drop();
      },
      comesBack: () => Boolean(it) && (live() || it.step === 'taking' || Boolean(it.news)),
      about: () => (it?.step === 'there' && it.draft ? { kind: 'desk', step: 'there', id: it.id } : it && (['draft', 'refused'].includes(it.step) || redoesPut() || it.waits) ? { kind: 'desk', step: 'draft', id: it.id } : null),
      tick: () => speaker.tick(),
      rest() { speaker.stop(); redraw(); },
      keeps: () => (it?.draft ? named('keeps') : ''),
      forget: drop,
    };
  },
};
