// Look at this: a picture from the phone. The page makes it smaller, sends it to the computer, and the
// glasses say "Got it. Tap and ask." Without a question they show what it says and what matters, as
// pages. The questions themselves are ordinary ones: the computer holds the picture (features/photo.mjs).
import { PASS, cut, wrap, inLanguage, LINE_WIDTH, LINES } from './text.js';
import { pageLanguage } from './language.js';
import { keys } from './menu.js';
import { failure } from './phone.js';

const LONGEST_SIDE = 1536;                 // in pixels: small print on a letter can still be read
const MOST_CHARS = 1_500_000;              // of the picture written as text; the computer takes 2 MB
const CHECK_MS = 30000;                    // how often the page asks whether the computer still holds it

const WORDS = {
  en: {
    sending: 'Sending the picture...', got: 'Got it. Tap and ask.', reading: 'Or wait: reading it for you...', keys: `${keys('en', 'talk')}   Double tap: forget it`,
    back: 'Tap: back', inUse: 'A picture is in use. Double tap: forget it.', still: 'A picture you sent before is still in use. Your questions are about it.', gotPhone: 'The picture is ready. Ask about it.', gone: 'The picture is forgotten.',
    cannotOpen: 'This picture could not be opened. Take it again, or choose another one.',
  },
  zh: {
    sending: '正在发送图片……', got: '收到了。轻点提问。', reading: '或者等一下：正在看图……', keys: `${keys('zh', 'talk')}   点两下：忘掉它`,
    back: '轻点：返回', inUse: '正在使用一张图片。点两下：忘掉它。', still: '之前发送的图片还在使用，你的问题会针对它。', gotPhone: '图片准备好了。可以提问了。', gone: '图片已忘掉。',
    cannotOpen: '打不开这张图片。请再拍一次，或选另一张。',
  },
  'zh-Hant': {
    sending: '正在傳送圖片……', got: '收到了。輕點提問。', reading: '或者等一下：正在看圖……', keys: `${keys('zh-Hant', 'talk')}   點兩下：忘掉它`,
    back: '輕點：返回', inUse: '正在使用一張圖片。點兩下：忘掉它。', still: '之前傳送的圖片還在使用，你的問題會針對它。', gotPhone: '圖片準備好了。可以提問了。', gone: '圖片已忘掉。',
    cannotOpen: '打不開這張圖片。請再拍一次，或選另一張。',
  },
};


/** The picture, smaller, as the address of a JPEG. Drawing it again leaves out what the phone wrote
 *  into the file: the place, the time and the camera. Throws when the phone cannot open it. */
export async function shrinkPicture(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    let from = img, w = img.naturalWidth, h = img.naturalHeight;            // turned the right way up already
    if (!(w > 0 && h > 0)) throw new Error('no size');
    const small = Math.min(1, LONGEST_SIDE / Math.max(w, h)), last = [Math.max(1, Math.round(w * small)), Math.max(1, Math.round(h * small))];
    const draw = (dw, dh) => {
      const c = document.createElement('canvas'), pen = c.getContext('2d');
      c.width = dw; c.height = dh;
      pen.fillStyle = '#fff'; pen.fillRect(0, 0, dw, dh);                   // under a see-through picture
      pen.imageSmoothingQuality = 'high'; pen.drawImage(from, 0, 0, dw, dh);
      from = c;
    };
    while (w > last[0] * 2) { w = Math.round(w / 2); h = Math.round(h / 2); draw(w, h); }   // by halves: small letters stay whole
    draw(...last);
    for (const quality of [0.85, 0.7, 0.5, 0.3]) {
      const out = from.toDataURL('image/jpeg', quality);
      if (out.startsWith('data:image/jpeg') && out.length <= MOST_CHARS) return out;
    }
    throw new Error('too big');
  } finally { URL.revokeObjectURL(url); }
}

export default {
  kind: 'photo',
  create({ now, get, post, tell, leave, isOpen, takeOver, photo = () => {}, shrink = shrinkPicture }) {
    // the page's language until the computer has said which one the glasses have
    let state = '', pages = [], page = 0, reminder = '', problem = '', lang = pageLanguage();
    let told = null;                       // the phone's note: { what, more }, said again when the page changes its language
    /** what: one of WORDS, or { text } from the computer. asks: it can be asked again in another language. */
    const phone = (what, more = {}) => { told = { what, more }; photo({ note: typeof what === 'string' ? inLanguage(WORDS, pageLanguage())[what] : what.text, ...more }); };
    const whyNot = (l, onPage = '') => get(`photo-ready?lang=${encodeURIComponent(l)}${onPage}`);
    async function sayAgain() {
      const was = told;
      if (!was) return;
      const text = was.what.asks ? (await whyNot(pageLanguage(), '&page=1').catch(() => ({}))).why : '';
      if (told === was) phone(text ? { ...was.what, text } : was.what, was.more);
    }
    let held = 0, checkedAt = 0, shown = '';   // the number of the picture on the computer, or 0; the picture as the phone shows it
    let sending = false, waiting = false;  // a picture is on its way; it waits until a ringing timer is stopped
    let turn = 0, seen = false;            // which sending this is; whether this one has been on the display
    const w = () => inLanguage(WORDS, lang);
    const forgetThere = (id) => post('photo-done', id ? { id } : {}).catch(() => {});
    /** Show this state. Once the wearer has gone on to something else, it is not put in their way again. */
    const show = (what) => { state = what; page = 0; if (isOpen() || !seen) appear(); };
    const appear = () => { const did = takeOver(undefined, { bringBack: false }); waiting = did === null; seen = did || seen; };
    /** The same, only where this tool is on the display already (or is covered by a timer that rings). */
    const settle = (what) => { if (isOpen()) show(what); else { state = what; page = 0; } };
    const drop = () => { turn++; held = 0; shown = ''; state = ''; sending = waiting = false; };

    async function send(file) {
      const mine = ++turn, current = () => mine === turn;
      seen = false; sending = true; lang = pageLanguage();
      phone('sending', { busy: true });
      show('sending');
      try {
        const ready = await whyNot(lang);                                  // before the picture leaves the phone
        if (!current()) return;
        lang = ready.lang || lang;
        if (ready.why) throw Object.assign(new Error(ready.why), { asks: true });
        const picture = await shrink(file).catch(() => { throw Object.assign(new Error(w().cannotOpen), { ours: 'cannotOpen' }); });
        if (!current()) return;
        const { id } = await post('photo', { picture, lang });
        if (!current()) { forgetThere(id); return; }                       // called off while it was on its way
        held = id; checkedAt = now(); sending = false; shown = picture;
        phone('gotPhone', { url: picture });
        show('ready');
        const { lines = [], check = '', mark = '', why = '', gone = false } = await get(`photo-read?id=${id}&lang=${encodeURIComponent(lang)}`);
        if (!current()) return;
        if (why) {
          problem = why;
          if (gone) { held = 0; shown = ''; phone({ text: why, asks: true }); }
          settle('problem');
          return;
        }
        if (!lines.length) { settle('quiet'); return; }                     // asked a question meanwhile: that came first
        reminder = check; pages = asPages([...lines, mark].filter(Boolean), LINES - (check ? 2 : 1));
        settle('read');
      } catch (e) {
        if (!current()) return;
        problem = e.message;
        if (!sending) { settle('problem'); return; }                       // only the first look failed: questions can still be asked
        sending = false;
        phone(e.ours ?? { text: problem, asks: e.asks }, { url: shown, held: Boolean(held) });   // the picture before it, if any, is still the one in use
        show('problem');
        if (e.asks && lang !== pageLanguage()) sayAgain();                 // the glasses have the language of the last question
      }
    }
    return {
      take(tool) {
        if (tool.do === 'send') { send(tool.file); return true; }
        if (tool.do === 'check') {                                         // when the page opens: say now if no picture can be read
          whyNot(pageLanguage(), '&page=1').then(({ why }) => { if (why && !turn) phone({ text: why, asks: true }); }).catch(() => {});
          get('photo').then(({ id }) => { if (id && !turn) { held = id; checkedAt = now(); phone('still', { held: true }); } }).catch(() => {});   // the page was opened again
          return true;
        }
        if (tool.do === 'language') { sayAgain(); return true; }           // the page is in another language now
        const words = inLanguage(WORDS, tool.lang ?? lang);
        drop();
        phone('gone');
        if (tool.do === 'gone') return tell(tool.text || words.gone);       // the computer was told by voice, and has forgotten it
        forgetThere();
        if (isOpen()) leave();
        else takeOver(undefined, { bringBack: false });                     // an answer there may still say that a picture is in use
        return true;
      },
      screen() {
        const t = w();
        if (state === 'sending') return [t.sending];
        if (state === 'ready') return [t.got, '', t.reading, '', t.keys];
        if (state === 'quiet') return [t.got, '', t.keys];
        if (!state) return [t.gone, '', t.back];                           // forgotten while a ringing timer covered it
        if (state === 'read') return [...pages[page], ...(reminder ? [reminder] : []), ...(pages[page].length < LINES - (reminder ? 2 : 1) ? [''] : []), pages.length > 1 ? `${page + 1}/${pages.length}   ${t.keys}` : t.keys];
        return [...wrap(failure(lang, problem), LINE_WIDTH, LINES - 2), '', t.back];
      },
      tap() {
        if (state === 'problem' || !state) leave();
        else if (state !== 'sending') return PASS;                         // the page's own tap: speak a question
      },
      up() { page = Math.max(0, page - 1); },
      down() { if (state === 'read') page = Math.min(pages.length - 1, page + 1); },
      /** "Forget everything": the computer has dropped the picture already. */
      forget() { if (held || sending) { drop(); phone('gone'); } },
      /** A double tap: done with this picture. */
      close() {
        if (state === 'problem' && !held) return;
        const id = held;
        drop(); phone('gone');
        if (id) forgetThere(id);
      },
      /** One double tap after an answer about the picture forgets it; the next one closes the app. */
      dismiss() {
        if (!held) return false;
        const id = held; drop(); phone('gone'); forgetThere(id);
        return tell(w().gone);
      },
      note: () => (held ? w().inUse : ''),
      away() { waiting = false; },
      /** The computer forgets the picture with the conversation: then the phone does not show it any longer. */
      tick() {
        if (waiting) appear();
        // "The model in use cannot see": another one may be in use by now
        if (told?.what.asks && !held && !sending && now() - checkedAt >= CHECK_MS) {
          checkedAt = now();
          const was = told;
          whyNot(pageLanguage(), '&page=1').then(({ why, error }) => {
            if (told !== was || held || sending || error || why === was.what.text) return;
            if (why) phone({ text: why, asks: true }, was.more); else { told = null; photo({ note: '' }); }
          }).catch(() => {});                                              // out of reach: it stands until the computer says otherwise
        }
        if (!held || sending || now() - checkedAt < CHECK_MS) return;
        checkedAt = now();
        const mine = turn;
        get('photo').then(({ id }) => {
          if (mine !== turn || id === held) return;
          const on = isOpen();
          drop(); phone('gone');
          if (on) leave();
        }).catch(() => {});                                                // out of reach for a moment: ask again later
      },
    };
  },
};

/** What was read, as screens: every line in full, none split between two screens. */
export function asPages(texts, room = LINES - 1) {                         // one line is for the keys, one for a reminder
  const pages = [[]];
  for (const text of texts) {
    const lines = wrap(text, LINE_WIDTH - 2, room).map((l, i) => (i ? `  ${l}` : l));
    if (pages.at(-1).length + lines.length > room) pages.push([]);
    pages.at(-1).push(...lines.map((l) => cut(l)));
  }
  return pages;
}
