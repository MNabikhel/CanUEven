// The interpreter: a tap, one of the two speaks, a tap. What the other person said is shown here in
// the wearer's language; what the wearer said is shown on the phone in large letters (sheet.js), and
// here too, with what it means when it is turned back, so that a mistake is noticed.
//
// The sound of the last turn stays in this page's memory until the next one, for "it was the other
// one who spoke" (a swipe up), and to send it again when it did not get through. Closing the interpreter forgets everything.
import { cut, wrap, widthOf, inLanguage, LINE_WIDTH, LINES } from './text.js';
import { keys } from './menu.js';
import { canPaint } from './pick.js';
import { listenScreen, startScreen, thinkScreen, pairPicture } from './voice.js';
import { failure } from './phone.js';
import { labelled } from './language.js';

const MAX_MS = 29000, MAX_BYTES = 32000 * 30;     // a turn is sent by itself after this
const FORGET_MS = 600000;                        // the last turn is forgotten after this
const START_MS = 10000;                          // the microphone that has not answered by then is given up
const SHORT_MS = 400;                            // no words fit into a hold shorter than this
const WORDS = {
  en: {
    you: 'English', title: 'Interpreter', both: '{a} and {b}', start: 'Tap, then one of you speaks', phone: 'Their words here, yours on the phone',
    wasMe: 'Up: I spoke', wasThem: 'Up: they spoke', resend: 'Up: send again',
    starting: 'Wait...', listening: 'Listening...', tooShort: 'Hold, speak, then let go.', hearing: 'Writing it out...', translating: 'Translating...',
    means: 'Means:', heard: 'Heard:', onPhone: '(The words are on the phone.)', checkBack: 'Checking what it means...', noBack: '(Could not check the meaning.)',
    nothing: 'No words were heard.\nSpeak close by, then tap.', failed: 'Could not translate that.\nSay less at once, or use a bigger\nmodel on the computer.',
    noMic: "The microphone didn't start.\nCheck its permission in the Even app.", typeIt: 'Voice needs the glasses.\nType on the phone instead.', stopped: 'The microphone went off.\nWhat it heard was thrown away.',
    numbers: 'Numbers: ', lost: 'CHECK: ', same: 'Not translated: ', ask: 'What you both say will be sent to\n{name} over the internet.\nAsk the other person first.', yes: "Tap: yes, go on   Double tap: don't",
    which: 'Which language?', or: 'Speak {name}, and it is\nasked as a new question.',
    buttons: { sheet: 'For the other person', talk: 'Talk', send: 'Translate', turn: 'Turn around', hide: 'Hide', back: 'Show large words', yes: 'Yes, go on', type: 'Or type here', say: 'Say something in {name}' },
  },
  zh: {
    you: '中文', title: '翻译', both: '{a}和{b}', start: '轻点后，请一方开口', phone: '对方的话显示在这里，你的话显示在手机上',
    wasMe: '上滑：是我说的', wasThem: '上滑：是对方说的', resend: '上滑：再发一次',
    starting: '请稍等……', listening: '正在听……', tooShort: '按住，说话，再松开。', hearing: '正在识别……', translating: '正在翻译……',
    means: '意思是：', heard: '听到的是：', onPhone: '（文字在手机上。）', checkBack: '正在核对意思……', noBack: '（无法核对意思。）',
    nothing: '没有听到说话。\n请靠近一点说，再轻点一下。', failed: '模型没能翻译这句话。\n请说短一点，或在电脑上换大一点的模型。',
    noMic: '麦克风没有打开。\n请在 Even 应用里检查麦克风权限。', typeIt: '说话需要眼镜。\n请在手机上打字。', stopped: '麦克风已关闭。\n刚才听到的已丢弃。',
    numbers: '数字：', lost: '请核对：', same: '没有翻译：', ask: '你们说的话会通过网络发送给\n{name}。\n请先问问对方。', yes: '轻点：同意   点两下：不同意',
    which: '哪种语言？', or: '说{name}，就当作新问题来问。',
    buttons: { sheet: '给对方看', talk: '说话', send: '翻译', turn: '转过来', hide: '隐藏', back: '显示大字', yes: '同意', type: '也可以打字', say: '用{name}说一句话' },
  },
  'zh-Hant': {
    you: '中文', title: '翻譯', both: '{a}和{b}', start: '輕點後，請一方開口', phone: '對方的話顯示在這裡，你的話顯示在手機上',
    wasMe: '上滑：是我說的', wasThem: '上滑：是對方說的', resend: '上滑：再傳一次',
    starting: '請稍等……', listening: '正在聽……', tooShort: '按住，說話，再放開。', hearing: '正在辨識……', translating: '正在翻譯……',
    means: '意思是：', heard: '聽到的是：', onPhone: '（文字在手機上。）', checkBack: '正在核對意思……', noBack: '（無法核對意思。）',
    nothing: '沒有聽到說話。\n請靠近一點說，再輕點一下。', failed: '模型沒能翻譯這句話。\n請說短一點，或在電腦上換大一點的模型。',
    noMic: '麥克風沒有打開。\n請在 Even 應用程式裡檢查麥克風權限。', typeIt: '說話需要眼鏡。\n請在手機上打字。', stopped: '麥克風已關閉。\n剛才聽到的已丟棄。',
    numbers: '數字：', lost: '請核對：', same: '沒有翻譯：', ask: '你們說的話會透過網路傳送給\n{name}。\n請先問問對方。', yes: '輕點：同意   點兩下：不同意',
    which: '哪種語言？', or: '說{name}，就當作新問題來問。',
    buttons: { sheet: '給對方看', talk: '說話', send: '翻譯', turn: '轉過來', hide: '隱藏', back: '顯示大字', yes: '同意', type: '也可以打字', say: '用{name}說一句話' },
  },
};

// Said or typed by the wearer, these leave a conversation; a double tap does too.
const LEAVE = /^(?:(?:ok(?:ay)?|please|you can)[\s,]+)*(?:(?:stop|end|quit|exit|close)(?: the)? (?:translating|translation|interpreting|interpreter|conversation))(?:(?: now)?(?:[\s,]+please)?)[.!]*$|^(?:请|請)?(?:停止|结束|結束|退出|关闭|關閉|不要再?|别再?|別再?|不用再?)(?:翻译|翻譯|对话|對話)(?:了|吧)?[。！!.]*$/iu;

/** Pieces to read aloud, in rows of two lines: what is written, and under it how it sounds. */
export function rows(parts, width = LINE_WIDTH - 6) {
  const out = [];
  let written = '', sound = '', n = 0;
  const end = () => { if (written) out.push(cut(written, LINE_WIDTH), cut(sound, LINE_WIDTH)); written = sound = ''; n = 0; };
  for (const { text, say } of parts) {
    const s = say || text;
    if (n && (widthOf(`${written} ${text}`) > width || widthOf(`${sound}  ${s}`) > width)) end();
    written += (n ? ' ' : '') + text; sound += (n ? '  ' : '') + s; n++;
    if (/[.!?。！？]$/u.test(text)) end();                                 // a new sentence on a new line
  }
  end();
  return out;
}

// Little words that change freely when a sentence is turned into another language and back.
const SMALL = new Set(`about after again also another anyone anything because been before being could does doing done from give going have having here into just like make many more most much must need
  only other over please really should some someone something take than that their them then there these they thing this those very want were what when where which while will with would your yours`.split(/\s+/));
/** The words of an English sentence that are gone after it was turned into the other language and
 *  back: "I am allergic to peanuts" that came back as "... to almonds" gives ["peanuts"]. */
export function lost(said, back, mine = 'en') {
  const no = (s) => (mine === 'zh' ? /[不没沒别別无無未]/u.test(String(s).replace(/(.)[不没沒]\1|不好意思|对不起|對不起|不错|不錯|差不多|不客气|不客氣/gu, ' '))
    : /\b(?:not|no|never|none|nothing|nobody|without|cannot|neither|nor)\b|n['’]t\b/i.test(s));
  const turned = no(said) === no(back) ? [] : [mine === 'zh' ? '不' : 'not'];      // the worst mistake there is
  if (mine !== 'en') return turned;
  const words = (s) => String(s).toLowerCase().match(/\p{L}+(?:'\p{L}+)?|\d+(?:[.,:]\d+)*/gu) ?? [];
  const there = words(back), stem = (x) => x.replace(/(?:ies|es|s|ing|ed|er|ly|y|e)$/, '');
  return [...turned, ...new Set(words(said).filter((x) => /\d/.test(x) ? !there.some((y) => y.replace(/\D/g, '') === x.replace(/\D/g, ''))
    : x.length > 3 && !SMALL.has(x) && !x.includes("'") && !there.some((y) => y === x || stem(y).length > 2 && stem(x) === stem(y))))].slice(0, 4);
}

export default {
  kind: 'interpreter',
  create({ now, open, leave, isOpen, redraw, hear, deaf, post, ask, sure, voice = () => true, sheet = () => {} }) {
    // { lang, mine, them, online, yes, mark, once }: who speaks what. once: only one sentence was asked for, so until the
    // other person has answered, what the wearer says in their own language is a new question and not one to translate
    let talk = null;
    let phase = 'ready';                     // 'choose' 'consent' 'ready' 'starting' 'listening' 'hearing' 'translating'
    let turn = null;                         // the last one: { side, heard, text, parts, back, check, sound, role, retry }
    let page = 0, says = '';                 // the page of the turn that is shown; something to say instead of it
    let next = 'them';                       // whose turn it probably is
    let sound = [], bytes = 0, self = 0, other = 0, since = 0, round = 0, used = 0, asking = null;
    let choice = null, waiting = null;       // the languages to choose from; what goes on after the wearer's yes
    let held = 0, hidden = false;            // the turn that a hold began, by its number (round); a picture covers the interpreter
    let back = null;                         // takes the last tap back, while it can still be the first half of Even's menu
    const w = () => inLanguage(WORDS, talk?.lang ?? choice?.lang);
    const mic = () => phase === 'starting' || phase === 'listening';

    /** What the other person sees on the phone, in their own language. */
    function onPhone() {
      if (hidden) return;
      const { them } = talk, b = w().buttons, first = { text: them.intro + (talk.online ? ` ${them.online}` : ''), quiet: true };
      const words = mic() ? { text: phase === 'listening' ? them.listening : '...', on: phase === 'listening' }
        : phase === 'hearing' || phase === 'translating' ? { text: '...' }
          : phase === 'consent' || !turn?.text || says ? first
            : turn.side === 'me' ? { text: turn.text, sound: sounds(turn.parts), parts: turn.parts } : { text: turn.heard };
      sheet({ language: them.code, ...words, page: [b.say.replace('{name}', them.name), b.send], talk: phase === 'consent' ? b.yes : phase === 'listening' ? b.send : phase !== 'ready' ? '' : voice() ? b.talk : null,
        labels: { ...b, type: [...new Set([them.type, b.type])].filter(Boolean).join(' / ') },
        type: phase === 'ready' ? [{ side: 'them', name: them.own }, { side: 'me', name: w().you }] : [] });
    }
    /** Draws both. The phone also while a timer that rang covers the glasses: it must not go on saying "listening". */
    const show = () => { used = now(); if (talk) onPhone(); else sheet(null); redraw(); };
    const sounds = (parts) => (parts?.some((p) => p.say) ? parts.map((p) => p.say || p.text).join('  ') : '');
    const drop = () => { sound = []; bytes = self = other = 0; };
    /** Switches the microphone off. What it heard is still there. */
    const quiet = () => { if (mic()) { phase = 'ready'; deaf(); } };
    /** Ends it. The phone's sheet goes only if it was this tool's: every tool hears of away(). */
    const forget = () => { const had = talk || choice; clear(); if (had) sheet(null); };
    const halt = () => { round++; asking?.abort(); quiet(); drop(); back = null; says = ''; };
    /** Takes the last tap back. Also called here, when the hold of Even's menu did not come straight after the tap. */
    const untap = () => { const b = back; back = null; b?.(); };
    const clear = () => { halt(); talk = turn = choice = waiting = null; phase = 'ready'; page = 0; next = 'them'; hidden = false; };
    /** The microphone goes off in the middle of a turn, and what it heard is thrown away. */
    const stop = (why) => { round++; quiet(); drop(); says = why; show(); };

    async function listen() {
      if (!voice()) { says = w().typeIt; return show(); }
      const mineNow = ++round;
      if (turn?.retry) turn = null;                                        // somebody says it anew: the one that did not get through goes
      drop(); says = ''; phase = 'starting'; since = now(); show();
      const on = await hear((pcm, role) => {
        if (mineNow !== round || !mic() || bytes >= MAX_BYTES) return;
        sound.push(pcm); bytes += pcm.length;
        if (role === 'self') self += pcm.length; else if (role === 'other') other += pcm.length;
      });
      if (mineNow !== round || phase !== 'starting') return;               // called off meanwhile
      if (!on) { deaf(); phase = 'ready'; says = w().noMic; return show(); }
      phase = 'listening'; since = now(); show();
    }
    function send() {
      const all = new Uint8Array(bytes); let at = 0;
      for (const c of sound) { all.set(c, at); at += c.length; }
      const known = self + other, role = known < bytes / 3 ? '' : self > known * 0.7 ? 'self' : other > known * 0.7 ? 'other' : '';
      quiet(); drop();
      return take({ sound: all, role });
    }
    /** One turn from the beginning: a recording or a typed sentence. side: who it was, when that is certain.
     *  heard: the words of the recording, when only the translation did not get through. */
    async function take({ sound: pcm = null, role = '', typed = '', side = '', heard = '', fallback = Boolean(talk.once || talk.deafened) }) {
      const mine = ++round, off = () => mine !== round;
      asking?.abort();                                                   // turning the last one back is no longer needed
      const { signal } = asking = new AbortController();
      const was = turn?.retry ? null : turn;
      // a service on the internet was chosen meanwhile: nothing went there, and the yes goes on with this turn
      const askFirst = (name, who) => { talk.online = name; talk.yes = ''; waiting = () => take({ sound: pcm, role, typed, side: who }); turn = null; phase = 'consent'; show(); };
      const it = turn = { sound: pcm, typed, role, side, heard: typed || heard, text: '' }; page = 0; says = '';
      phase = pcm && !heard ? 'hearing' : 'translating'; show();
      const wait = !back || sure();                                      // typed or swiped: no tap to wait for
      if (wait !== true) { const ok = await wait; if (off()) return; if (!ok) return untap(); }   // the tap opened Even's menu
      back = null;
      try {
        if (pcm && !heard) {
          const r = await post(`interpret-hear?mine=${talk.mine}&them=${talk.them.code}&turn=${next}&role=${role}${side ? `&side=${side}` : ''}${fallback ? '&fallback=1' : ''}${talk.yes ? `&yes=${encodeURIComponent(talk.yes)}` : ''}`, pcm, signal);
          if (off()) return;
          if (r.online) return askFirst(r.online, side);
          if (!r.heard) { turn = was; phase = 'ready'; says = w().nothing; return show(); }
          if (r.plain) { forget(); leave(true); return ask(r.heard); }      // heard as any question is: it is for the assistant
          if (!side && r.side === 'me' && LEAVE.test(r.heard.trim())) { forget(); return leave(true); }
          if (talk.once && !side && r.side === 'me') { forget(); leave(true); return ask(r.heard); }
          turn.heard = r.heard; turn.side = r.side; phase = 'translating'; show();
        }
        const [from, to] = turn.side === 'me' ? [talk.mine, talk.them.code] : [talk.them.code, talk.mine];
        const r = await post('interpret-say', { text: turn.heard, from, to, yes: talk.yes, parts: turn.side === 'me' }, signal);
        if (off()) return;
        if (r.online) return askFirst(r.online, turn.side);
        phase = 'ready';
        if (!r.text) { turn.failed = true; says = `${w().failed}\n${labelled(w().heard, turn.heard)}`; return show(); }
        if (r.mark) talk.mark = r.mark;                                   // Work IQ was switched on meanwhile
        Object.assign(turn, r); next = turn.side === 'me' ? 'them' : 'me';
        if (turn.side === 'them') talk.once = false;                       // they answered: now it is a conversation
        show();
        if (turn.side === 'me') await turnBack(turn);
      } catch (e) {
        if (off()) return;
        // nobody has to say it twice: a swipe up sends the same again, as the same speaker's
        const words = pcm ? it.heard : '';
        if (pcm && !words) { talk.stuck = fallback; talk.deafened = true; }   // it could not be heard: not the same dead end again
        it.retry = () => take({ sound: pcm, role, typed, side: it.side, heard: words, fallback });
        phase = 'ready'; says = `${failure(talk.lang, e.message)}${it.heard && !(it.side === 'them' && talk.them.dark) ? `\n${labelled(w().heard, it.heard)}` : ''}`; show();
      }
    }
    /** What the wearer's sentence means when it is turned back. It never holds up the sentence itself. */
    async function turnBack(t) {
      let back = '';
      const { signal } = asking ??= new AbortController();
      try { back = (await post('interpret-say', { text: t.text, from: talk.them.code, to: talk.mine, yes: talk.yes }, signal)).text ?? ''; } catch { /* said on the display */ }
      if (turn !== t) return;
      t.back = back; t.tried = true; t.lost = back ? lost(t.heard, back, talk.mine) : []; show();
    }
    const go = (what) => { if (talk.online && talk.yes !== talk.online) { waiting = what; phase = 'consent'; } else what(); };

    /** The pages of the last turn: arrays of lines that fit between the first line and the last. */
    function pages() {
      const t = w(), me = turn.side === 'me', out = [], room = LINES - 2;
      /** tail: how many of the last lines are marks. kept: lines that stay free on the first of these pages. */
      const inPages = (lines, step = 1, tail = 0, kept = 0) => {
        for (let from = 0, to; from < lines.length; from = to) {
          const free = room - (from ? 0 : kept);
          to = from + free - (free % step);
          // the last page is not left with marks alone, or one line: two lines go along from the page before
          if (step === 1 && lines.length > to && lines.length - to <= tail + 1) to -= 2;
          out.push(lines.slice(from, to));
        }
      };
      const marks = [turn.lost?.length ? cut(t.lost + turn.lost.join(', ')) : '', turn.same?.length ? cut(t.same + turn.same.join(', ')) : '', turn.check?.length && !turn.tried ? cut(t.numbers + turn.check.join('  ')) : '', talk.mark].filter(Boolean);
      if (me) {
        const back = turn.tried ? wrap(turn.back ? labelled(t.means, turn.back) : t.noBack, LINE_WIDTH, 40) : [t.checkBack];
        const paired = sounds(turn.parts), said = talk.them.dark ? [t.onPhone] : paired ? rows(turn.parts) : wrap(turn.text, LINE_WIDTH, 60);
        // on one page if they fit there together: that is where a mistake is noticed
        // what was heard too: turning it back compares with that, so it cannot show a sentence that was misheard
        const asHeard = turn.sound && !turn.phrase ? wrap(labelled(t.heard, turn.heard), LINE_WIDTH, 40) : [];
        const all = said.length + asHeard.length + back.length + marks.length;
        if (all <= room) out.push([...said, ...(all < room ? [''] : []), ...asHeard, ...back, ...marks]);
        else {
          // the warning that a word was lost is on the first page: nobody may turn on to it
          const warning = turn.lost?.length ? marks[0] : '';
          inPages(said, paired && !talk.them.dark ? 2 : 1, 0, warning ? 1 : 0);
          if (warning) out[0].push(warning);
          inPages([...asHeard, ...back, ...marks], 1, marks.length);
        }
      } else inPages([...wrap(turn.text, LINE_WIDTH, 80), ...marks], 1, marks.length);
      if (turn.heard && !turn.phrase) inPages([t.heard, ...(talk.them.dark && !me ? [t.onPhone] : wrap(turn.heard, LINE_WIDTH, 80))]);
      return out;
    }
    /** To fit on the display, whatever was put together: never more lines than there are, and what a
     *  touch does always on the last one. */
    const whole = (head, body, keys) => [head, ...body.slice(0, LINES - 2), ...Array(Math.max(0, LINES - 2 - body.length)).fill(''), keys];
    const newQuestion = () => w().or.replace('{name}', w().you);
    const names = (from, to) => cut(`${from} > ${to}`), pair = () => cut(w().both.replace('{a}', talk.them.name).replace('{b}', w().you));

    return {
      take(tool) {
        const { them, mine, lang } = tool;
        if (tool.do === 'choose') { forget(); choice = { lang, at: 0, all: tool.languages, mine, online: tool.online, mark: tool.mark }; phase = 'choose'; return open(); }
        forget();
        talk = { lang, mine, them, online: tool.online, yes: '', mark: tool.mark };
        if (tool.do === 'phrase') {
          talk.once = true; next = 'me';                                   // a tap is for the wearer's next words
          turn = { side: 'me', heard: tool.asked, text: tool.text, parts: tool.parts, phrase: true };
          const t = turn;
          open(); show();
          // the wearer's own question went to the same service just now: turning it back needs no other yes
          const was = talk.yes; talk.yes = talk.online; turnBack(t); talk.yes = was;
          return true;
        }
        if (talk.online) phase = 'consent';                               // asked each time, also when it was yes a moment ago
        open(); show();
        return true;
      },
      screen() {
        const t = w();
        if (phase === 'choose') {
          const room = LINES - 2, { all, at } = choice, from = Math.max(0, Math.min(at - 3, all.length - room));
          return [`${t.which}  ${at + 1}/${all.length}`, ...all.slice(from, from + room).map((l, i) => `${from + i === at ? '>' : '  '} ${cut(l.name, LINE_WIDTH - 4)}`), keys(choice.lang, 'choose', 'move')];
        }
        if (!talk) return [t.title];
        // the arrow says which way a sentence was turned: before that there are only two languages
        const both = pair(), l = talk.lang, end = keys(l, 'end'), ready = keys(l, 'talk', 'end'), talks = keys(l, 'talk');
        if (phase === 'consent') return whole(both, t.ask.replace('{name}', talk.online).split('\n').flatMap((l) => wrap(l, LINE_WIDTH, 2)), t.yes);
        if (phase === 'starting') return whole(both, ['', t.starting], end);
        if (phase === 'listening') return whole(both, ['', t.listening, ...(talk.once ? ['', ...newQuestion().split('\n')] : [])], keys(l, held === round ? 'letGo' : 'translate', 'end'));
        if (phase === 'hearing') return whole(both, ['', t.hearing], end);
        if (phase === 'translating') return whole(both, ['', ...(turn.side === 'them' && talk.them.dark ? [] : wrap(turn.heard, LINE_WIDTH, 4)), '', t.translating], end);
        if (says) return whole(both, says.split('\n').flatMap((l) => wrap(l, LINE_WIDTH, 5)), turn?.retry ? `${talks}   ${t.resend}` : turn?.failed ? `${talks}   ${turn.side === 'me' ? t.wasThem : t.wasMe}` : ready);
        if (!turn?.text) return whole(both, [`${t.start}${/[a-z]$/.test(t.start) ? '.' : '。'}`, t.phone, ...wrap(talk.them.note, LINE_WIDTH, 3)], ready);
        const all = pages(), me = turn.side === 'me';
        page = Math.min(page, all.length - 1);
        const head = `${me ? names(t.you, talk.them.name) : names(talk.them.name, t.you)}${all.length > 1 ? `   ${page + 1}/${all.length}` : ''}`;
        return whole(head, all[page], turn.phrase ? keys(l, 'talk', page ? 'move' : 'end') : page === all.length - 1 && all.length > 1 ? `${talks}   ${me ? t.wasThem : t.wasMe}` : keys(l, 'talk', page ? 'move' : 'end'));
      },
      /** Before the first word: what to do, large. */
      picture() {
        if (!talk || phase !== 'ready' || says || turn?.text || !canPaint()) return null;
        const t = w();
        return pairPicture({ lang: talk.lang, names: pair(), large: t.start, lines: [t.phone, talk.them.note], words: `${pair()}. ${t.start}. ${t.phone}` });
      },
      /** Under the sign: what the other person said last, which is what is being answered; then what is being translated. */
      voice() {
        if (!talk) return null;
        const { lang } = talk, theirs = turn?.side === 'them' && !turn.failed ? turn.text : talk.once ? newQuestion() : '';
        if (phase === 'listening') return listenScreen(lang, theirs, held === round ? 'letGo' : 'translate', 'end');
        if (phase === 'starting') return startScreen(lang, theirs, 'end');
        if (phase === 'hearing' || phase === 'translating') return thinkScreen(lang, turn.side === 'them' && talk.them.dark ? '' : turn.heard, Math.floor(now() / 2000), 'translating', 'end');
        return null;
      },
      tap() {
        const was = turn, then = waiting;
        if (phase === 'choose') { const c = choice, them = c.all[c.at]; forget(); back = () => { clear(); choice = c; phase = 'choose'; show(); }; talk = { lang: c.lang, mine: c.mine, them, online: c.online, yes: '', mark: c.mark }; if (talk.online) phase = 'consent'; show(); }
        else if (phase === 'consent') {
          back = () => { halt(); talk.yes = ''; turn = null; waiting = then; phase = 'consent'; show(); };
          talk.yes = talk.online; phase = 'ready'; waiting = null; if (then) then(); else show();
        } else if (phase === 'ready' && talk.stuck) { forget(); leave(true); }   // nothing here can listen
        else if (phase === 'ready') { back = null; go(listen); }
        else if (phase === 'listening') { back = () => { halt(); turn = was; phase = 'ready'; says = w().stopped; show(); }; send(); }
        // while it is at work a tap does nothing: the screen says what it is doing
      },
      untap,
      listens: () => Boolean(talk) && (phase === 'ready' || phase === 'consent' && waiting === listen),
      /** Holding is a turn too. It is never a yes, and it chooses no language. */
      hold() { if (talk && phase === 'ready') { go(listen); if (mic()) held = round; } },
      letGo() {
        if (!mic() || held !== round) return;                              // not begun by this hold, or over already
        if (phase === 'listening' && now() - since >= SHORT_MS) send(); else stop(w().tooShort);
      },
      talk() { if (phase === 'ready' || phase === 'listening') this.tap(); },
      up() {
        if (phase === 'choose') { choice.at = Math.max(0, choice.at - 1); return; }
        if (phase === 'ready' && turn?.retry) return void turn.retry();
        if (phase !== 'ready' || !turn || !turn.failed && (!turn.text || says || page === 0)) return;
        if (!turn.failed && (turn.phrase || page < pages().length - 1)) { page--; return; }
        const { sound: pcm, typed, side } = turn;                          // on the last page, which says so: it was the other one
        take({ sound: pcm, typed, side: side === 'me' ? 'them' : 'me' });
      },
      down() {
        if (phase === 'choose') choice.at = Math.min(choice.all.length - 1, choice.at + 1);
        else if (phase === 'ready' && turn?.text && !says) page = (page + 1) % pages().length;
      },
      /** A sentence typed on the phone while the interpreter is open. */
      typed(text, side) {
        // something else is on the display, or only one sentence was asked for and this was not typed on its sheet: a question
        if (hidden || talk?.once && !side && !LEAVE.test(String(text).trim())) return null;
        if (talk && side !== 'them' && LEAVE.test(String(text).trim())) { forget(); leave(true); return true; }
        side ||= 'me';
        if (!talk || phase !== 'ready' || !String(text).trim()) return false;
        go(() => take({ typed: String(text).trim(), side }));
        show();
        return true;
      },
      close: forget,
      away: forget,
      /** The app went to the background (Even's own menu, a locked phone): the microphone goes off, the rest stays. */
      rest() { if (mic()) stop(w().stopped); },
      /** A picture covers it, or it is back: the phone's sheet goes and comes with it. */
      aside(on) {
        if (on === hidden || !talk) return;
        if (on && mic()) stop(w().stopped);
        hidden = on;
        if (on) sheet(null); else onPhone();
      },
      tick() {
        // like the conversation with the model, the last sentence is forgotten when nobody uses it any more
        if (phase === 'ready' && turn && now() - used > FORGET_MS) { turn = null; says = ''; show(); }
        if (!mic()) return;
        if (!isOpen()) { stop(w().stopped); return; }   // a timer that rang took the display
        if (phase === 'starting' && now() - since > START_MS) { round++; deaf(); phase = 'ready'; says = w().noMic; show(); }
        else if (phase === 'listening' && (now() - since > MAX_MS || bytes >= MAX_BYTES)) send();
      },
    };
  },
};
