// Chinese as people say it, in China, Taiwan and Singapore: "欸，幫我設個兩分鐘的 timer 啦" is the timer's
// "设一个两分钟的计时器". Each file in chinese/ knows the ways of saying one kind of thing and says the wish again
// in the plain words that a feature already knows; the feature does the work. Nothing here does anything by itself.
//
// A file in chinese/ has
//   means(said, ctx)  -> the wish in plain words (Simplified or as it was said), or null. Narrow: a sentence that
//                     is a question for the model, or that says more than the plain words can hold, gets null.
// said is { raw, s, cut }:
//   raw   the sentence without the "um", the "please" and the particles at its ends, in the characters it came in
//   s     the same in Simplified characters and lower case, character for character (s[i] belongs to raw[i])
//   cut(a, b)  raw.slice(a, b): what a person named (a label, a list line) keeps their own characters. Use the
//              d flag of a pattern on s and cut(...m.indices[n])
// The pieces that are the same for all of them (fillers, particles) are taken off here, once.
import { calledOffOrder } from './calledoff.mjs';
import * as timers from './chinese/timers.mjs';
import * as clock from './chinese/clock.mjs';
import * as lists from './chinese/lists.mjs';
import * as apps from './chinese/apps.mjs';
import * as calendar from './chinese/calendar.mjs';

const AREAS = [timers, clock, lists, apps, calendar];
const HAN = /[㐀-鿿]/u;
const LONGEST = 120;                       // characters: a longer sentence is a story, not an order

let map = null;
export async function simplifier() {
  if (map) return map;
  let convert = (c) => c;
  try { convert = (await import('opencc-js')).Converter({ from: 'tw', to: 'cn' }); } catch { /* the converter is missing: rules see what was said */ }
  const known = new Map();                  // one character at a time, so that places stay places
  // 么 is what Simplified writes; this converter takes it for the Traditional 幺
  map = (text) => [...text].map((c) => { let to = known.get(c); if (to === undefined) { to = c === '么' ? c : convert(c); if (to.length !== 1) to = c; known.set(c, to); } return to; }).join('');
  return map;
}

// said before the wish: "那个，", "欸", "嗯，好了，", "麻烦", "可以帮我". Kept where it is part of it ("好了吗").
const BEFORE = /^(?:(?:那个啊?|那個啊?|嗯+|呃+|欸+|诶+|喂|哎呀?|唉|啊|哦|噢|喔|好了好了|好了|好啦|行了行了|行了|对了|對了|哦对了?|喔對了?)[，,。、 ]*|(?:麻烦|麻煩|拜托|拜託|请|請)(?:你|您)?(?:一下)?[，,、 ]*|(?:可不可以|能不能|可以|能否)(?=帮|幫|给|給)|(?:帮|幫)(?:我|忙)(?![忙助])|给我(?=做|设|建|开|列|弄|来|打开)|給我(?=做|設|建|開|列|弄|來|打開))+/u;
// said after it: "啦", "哦", "好吗", "可以吗", "thanks"
const AFTER = /(?:[，,。、 ]*(?:啊+|呀+|啦+|喔+|哦+|噢+|耶+|呗+|唄+|(?<![干幹])嘛+|咯+|囉+|喽+|吧+|呢+|leh|lor|lah|please|thanks|thank you|谢谢(?:你|啦)?|謝謝(?:你|啦)?|好吗|好嗎|好不好|可以吗|可以嗎|行吗|行嗎|行不行|可不可以))+$/iu;

/** Simplified, once the converter has been loaded: for a rule that cannot wait for it. */
export const simplifiedNow = (text) => (map ? map(String(text ?? '')) : String(text ?? ''));

/** The sentence without what is said around a wish: { raw, s, cut }. */
export async function heard(text) {
  const simple = await simplifier();
  let raw = String(text ?? '').replace(/\s+/g, ' ').trim().replace(/[.!?。！？…~～\s]+$/u, '');
  for (let was; was !== raw;) { was = raw; raw = raw.replace(BEFORE, '').replace(AFTER, '').replace(/^[，,。、：: ]+|[，,。、：:.!?！？ ]+$/gu, ''); }
  const s = simple(raw).toLowerCase();
  return { raw, s: s.length === raw.length ? s : simple(raw), cut: (a, b) => raw.slice(a, b) };
}

/** The wish of a Chinese sentence in plain words, or null when no rule here knows it. */
export async function inPlainChinese(text, ctx, areas = AREAS) {
  const t = String(text ?? '');
  if (!HAN.test(t) || t.length > LONGEST) return null;
  const said = await heard(t);
  if (!said.raw || await calledOffOrder(t, ctx)) return null;   // "…，算了": nothing is asked for in plain words
  for (const area of areas) { const got = area.means(said, ctx); if (got) return got === t ? null : got; }
  return null;
}
