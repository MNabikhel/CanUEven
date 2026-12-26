// "Take it along": what the owner pastes on Home, to look at on the glasses later: a door code, three figures, an address.
//
// It is held here, in this program's memory, and in the memory of the page on the phone, which gets the whole set at once so
// that every card can be swiped with no connection. Never in a file, the log or an error's message, and no model sees it.
// All of it goes at midnight, when CanUEven closes, with "Done with these" and with "forget everything".
//
// How it gets there: the page already keeps one question open ("is there something for me?", stage.mjs). It names the set it
// holds (?along=<mark>), and gets an answer as soon as there is another one. on=1: this page has glasses.
import crypto from 'node:crypto';
import { bringBesides, wakeWaiting } from './stage.mjs';
import { tidy, looksSecret, MOST_CARDS, LONGEST } from '../glasses/along-kind.js';

const HERE_MS = 40_000;                    // a page asks again at least this often (stage.mjs answers within 25 seconds)
const LANGS = ['en', 'zh', 'zh-Hant'];
let cards = [], lang = 'en', mark = '', until = 0, timer = null;            // cards: { id, text, asText, shown }
let glasses = { at: 0, safe: null, has: '' };        // the last page with glasses that asked: when, over what connection, which set it holds
let plainAt = 0, wipes = 0;                          // when a page last asked over a connection anyone can read; how often "forget everything" was said
const newId = () => crypto.randomBytes(6).toString('hex');

/** How many are here: said before a switch to a cloud service, which offers to forget everything. */
export const alongHeld = () => held().length;
/** The next midnight, on this computer's own clock. */
export const midnight = (now = Date.now()) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(); };
function changed() {
  mark = cards.length ? newId() : '';
  clearTimeout(timer);
  if (cards.length) { timer = setTimeout(held, Math.max(0, until - Date.now()) + 50); timer.unref?.(); }
  wakeWaiting();
}
/** The cards that are still here. A computer that slept over midnight finds out now. */
function held() {
  if (cards.length && Date.now() >= until) { cards = []; changed(); }
  return cards;
}
const clear = () => { cards = []; changed(); };
/** All of it, for the page on the phone. left: until it is over, because the phone's clock may be another one. */
const wholeSet = () => ({ mark, lang, left: held().length ? until - Date.now() : 0, cards: cards.map((c) => ({ ...c })) });

bringBesides((ctx, query) => {
  const has = String(query?.get('along') ?? '');
  if (ctx.encrypted === false) plainAt = Date.now();                       // it gets the whole set too, also one without glasses
  // the page without glasses, and Try it on this computer, hold the set too, but nobody has it with them there
  if (query?.get('on') === '1') glasses = { at: Date.now(), safe: Boolean(ctx.encrypted), has };
  return () => { held(); return has === mark ? null : { along: wholeSet() }; };
});

// ---- what is said -------------------------------------------------------------------------
const plain = (s) => String(s ?? '').replace(/[’]/g, "'").replace(/\s+/g, ' ').replace(/^[\s,.，。]+|[\s,.!?，。！？]+$/gu, '').trim();
const EN = {
  show: /^(?:please )?(?:(?:show|open|bring up|let me see)(?: me)? (?:what|the things|everything) i(?:'ve| have)? (?:took|taken|take|brought) (?:along|with me)|what did i take along)(?: please)?$/i,
  done: /^(?:i'm |i am |we're )?done with (?:these|those)(?: now)?$/i,
};
const ZH = {
  show: /^(?:请|請)?(?:显示|顯示|打开|打開|看看|看一下|给我看|給我看)?我?(?:随身|隨身)带着?的(?:东西)?$|^(?:请|請)?(?:显示|顯示|打開|看看|看一下|給我看)?我?隨身帶著?的(?:東西)?$/u,
  done: /^(?:这些|這些)(?:都)?(?:用完|看完|不用|不要)了$/u,
};
/** 'show', 'done' or '': whole sentences only. */
export function alongRequest(text) {
  const s = plain(text);
  return ['show', 'done'].find((what) => EN[what].test(s) || ZH[what].test(s)) ?? '';
}

const refuse = (why, more = {}) => ({ why, ...more });
const view = () => ({
  cards: held().map((c) => ({ ...c })), lang, most: MOST_CARDS,
  // there: the glasses have been here a moment ago. all: they hold this very set. safe: null while no glasses have asked yet
  glasses: { there: Date.now() - glasses.at < HERE_MS, all: Date.now() - glasses.at < HERE_MS && glasses.has === mark, safe: Date.now() - plainAt < HERE_MS ? false : glasses.safe },
  wipes,                                                                   // Home drops what still waits there for an answer
});

export default {
  name: 'along',
  quiet: true,                             // its sentences stay out of the log, also with LOG_TEXT=1
  group: 'mine',
  says: () => (held().length ? [{ en: 'Show what I took along', zh: '看看我随身带着的东西', command: true, about: { en: 'What you pasted on the computer.', zh: '你在电脑上粘贴的内容。' } }] : []),
  match(text, ctx) {
    const asked = alongRequest(text);
    // with a list on the display, "done with these" can be about its lines
    return asked && !(asked === 'done' && (ctx?.about?.kind === 'list' || (!held().length && ctx?.about))) ? { do: asked } : null;
  },
  run(asked, ctx) {
    const say = (en, zh) => (ctx.zh ? (ctx.lang === 'zh-Hant' ? zh[1] : zh[0]) : en), n = held().length;
    if (!n) return { reply: say('Nothing is with you.\nOn the computer, open Home in CanUEven and paste it there.', ['现在没有随身带着的东西。\n请在电脑上打开 CanUEven 的主页，粘贴到那里。', '現在沒有隨身帶著的東西。\n請在電腦上打開 CanUEven 的首頁，貼到那裡。']), still: true };
    if (asked.do === 'done') { clear(); return { reply: say('Done. Nothing is with you any more.', ['好了，都清除了。', '好了，都清除了。']), still: true }; }
    // the words themselves are never part of an answer: an answer can go to a model with the next question
    return { reply: say(`With you: ${n}`, [`随身带着：${n}`, `隨身帶著：${n}`]), still: true, tool: { kind: 'along', do: 'show', lang: ctx.lang, set: wholeSet() } };
  },
  held() {
    const n = held().length;
    return n ? { memory: true, en: `In memory: ${n === 1 ? 'one text' : `${n} texts`} you took along, until midnight.`, zh: `内存里：你随身带着的 ${n} 段内容，到午夜为止。`, gone: { en: 'What you took along is gone too.', zh: '随身带着的内容也清除了。' }, questions: 0 } : null;
  },
  forget(why) { if (why !== 'everything') return; wipes++; if (cards.length) clear(); },
  phone: {
    /** The glasses have shown this card, or a later one: after a reload none of them opens by itself once more. */
    'POST along-shown': async (ctx, { body }) => { const to = held().findIndex((c) => c.id === body?.id); for (const c of cards.slice(0, to + 1)) c.shown = true; return {}; },
  },
  pc: {
    'POST along': async () => view(),
    /** { text, lang, sure }: one more card. sure: "yes, send it", said about what looks like a password. */
    'POST along-add': async (ctx, { body }) => {
      if (String(body?.text ?? '').length > LONGEST * 20) return refuse('long', { most: LONGEST });       // not even tidied: that takes time, and everything else waits
      const text = tidy(body?.text);
      if (!text.trim()) return refuse('empty');
      if (text.length > LONGEST) return refuse('long', { most: LONGEST });
      const same = held().find((c) => c.text === text);                   // pasted once more: it is wanted on the display again, and not there twice
      if (!same && cards.length >= MOST_CARDS) return refuse('full', { most: MOST_CARDS });
      if (!same && body.sure !== true && looksSecret(text)) return refuse('secret');
      if (!cards.length) until = midnight();
      const card = { id: newId(), text, asText: same?.asText ?? false, shown: false };
      cards = [...cards.filter((c) => c !== same), card];
      if (LANGS.includes(body.lang)) lang = body.lang;
      changed();
      return { id: card.id, ...view() };
    },
    'POST along-as': async (ctx, { body }) => { const card = held().find((c) => c.id === body?.id); if (card && card.asText !== Boolean(body.asText)) { card.asText = Boolean(body.asText); changed(); } return view(); },
    'POST along-remove': async (ctx, { body }) => { const n = held().length; cards = cards.filter((c) => c.id !== body?.id); if (cards.length !== n) changed(); return view(); },
    'POST along-clear': async () => { if (held().length) clear(); return view(); },
  },
};
