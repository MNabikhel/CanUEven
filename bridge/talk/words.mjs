// How people talk around what they want: "um, okay so could you maybe ...", "那个，麻烦你帮我……一下好吗".
// loosen() takes that away and leaves the wish. It changes no word of the wish itself, for the names
// of apps and the things on a list are in it.
import { simplified } from '../features/said.mjs';

const HUM = /(?:^|(?<=[\s,.;!?—-]))(?:u+h+m*|u+m+|e+r+m*|e+h+|a+h+|hm+|mm+|ugh|oh|ooh|oops|whoops|phew)(?=$|[\s,.;!?—-])[\s,.;!—-]*/gi;
// said before the wish, any number of them
const LEAD = new RegExp(`^(?:${[
  'hey', 'hi', 'hello', 'ok(?:ay)?', 'right', 'alright', 'all right', 'so', 'well', 'now', 'and', 'yes', 'yeah', 'yep', 'please', 'pls', 'sorry', 'excuse me', 'listen', 'look(?=,)', 'actually', 'anyway', 'basically', 'like(?=,)', 'you know(?=,)', 'i mean', 'let me see', "let's see", 'one moment', 'quick(?:ly)?(?=,)', 'dear', 'mate', 'darling', 'love(?=,)', 'my friend',
  "(?:can|could|would|will) you(?: be so kind(?: as)? to| be able to| mind)?(?: please| kindly| just| maybe| quickly)*", '(?:please|kindly|just|maybe|perhaps|quickly)', "(?:can|could|may|might) (?:i|we)(?: please| just| maybe)*(?: have| get| see(?= the| my))?",
  "i(?:'d| would) (?:really )?(?:like|love)(?: you)?(?: to)?", "i (?:just )?(?:want|need|wanna|gotta|have to|got to)(?: you)?(?: to)?", "(?:is it|would it be) (?:possible|okay|ok)(?: for you)? (?:to|if you)", "i(?:'m| am) (?:going to|gonna)(?: need(?: you)?(?: to)?)?", "i was wondering if you (?:can|could|would)", 'if you (?:can|could|would|do not mind|don\'t mind)', "be a (?:dear|love) and", "do me a favou?r(?: and)?", "help me(?: to)?(?= (?:set|start|open|find|make|put|add|show|check|write|close|stop|cancel))", "let(?:'s| us)", 'go ahead and', 'go on,?(?= )',
].join('|')})(?=$|[\\s,.!;:—-])[\\s,.!;:—-]*`, 'i');
const TAIL = new RegExp(`[\\s,.!?;—-]+(?:${[
  'please', 'pls', 'thanks?(?: you)?(?: (?:so|very) much| a lot| a bunch)?', 'cheers', 'ta', 'for me', 'if you (?:can|could|would|like|do not mind|don\'t mind)(?: please)?', 'if (?:that\'s|it\'s|it is) (?:ok(?:ay)?|possible|not too much trouble)', 'will you', 'would you', 'can you', 'could you', 'ok(?:ay)?', 'right', 'mate', 'dear', 'love', 'innit', 'yeah', 'lah?', 'eh', 'huh', 'you know', 'i think', 'i guess', 'now', 'right now', 'quickly', 'real quick', 'then', 'my friend', 'darling', 'honey', 'when you (?:can|get a (?:chance|moment|minute))',
].join('|')})[\\s,.!?;—-]*$`, 'i');

const ZH_HUM = /(?:^|(?<=[，,。.！!？?、…\s]))(?:嗯+|呃+|额+|唔+|啊+|哦+|噢+|哎+呀?|诶+|欸+|唉+|那个(?=[，,…、\s])|这个(?=[，,…、\s])|就是(?:说)?(?=[，,…、\s])|怎么说(?:呢)?(?=[，,…、\s]))[，,。.！!、…\s]*/gu;
const ZH_LEAD = /^(?:你好|您好|喂|好的?(?=[，,。\s])|行(?=[，,。\s])|对(?=[，,。\s])|对了|那(?=[，,\s])|那么|然后(?=[，,\s])|不好意思|对不起|抱歉|打扰一下|请问(?:一下)?|请(?!客|假)|麻烦(?:你|您)?|劳驾|拜托(?:你|您)?|辛苦(?:你|您)?|(?:你|您)?(?:能不能|可不可以|可以|能(?!不能)|可否|能否|是否可以)(?=帮|给|把|让|再|不|请|麻烦|打|开|关|设|看|说|讲|加|停|换|告)(?:请)?|帮(?:我|忙|个忙)(?:一下)?|给我(?=开|打|看|设|定|列|写|做|来|加|关|停|调|把|记|讲|说)|我(?:现在|这边|就)?(?:想要?|要|需要|得)(?=你?(?:帮|请|设|定|开|打|看|加|做|列|写|停|关|取消|把|让|再|来|用|知道|问|换|听|一个|个))(?:请)?你?|你?(?:帮我)|想请你|先|快点?(?=[，,帮给打开关停])|我说)[，,。.！!、：:\s]*/u;
const ZH_TAIL = /[，,。.！!？?、…\s]*(?:谢谢(?:你|您|啦|了)?|多谢|感谢|麻烦(?:你|您)?(?:了|啦)|辛苦(?:你|您)?(?:了|啦)|拜托(?:了|啦)?|可以吗|好吗|好不好|行吗|行不行|可不可以|能行吗|好吧|吧|啊|呀|哦|噢|啦|嘛|哈|喽|咯|呗)$/u;

/** { s, text, zh }: text is the wish as it was said, without what stands around it; s the same in
 *  lower case, with plain apostrophes and in Simplified characters, one for one, so that a place in s is the same place in text. */
export function loosen(said) {
  const zh = /[\u3400-\u9fff]/u.test(said);
  let t = String(said ?? '').normalize('NFC').replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();
  for (let was = ''; was !== t;) {
    was = t;
    t = zh ? t.replace(ZH_HUM, '') : t.replace(HUM, '');
    const less = (r) => { const next = t.replace(r, '').trim(); if (/[\p{L}\p{N}]/u.test(next)) t = next; };       // "please" alone stays what it is
    if (zh) {
      const lead = simplified(t).match(ZH_LEAD)?.[0].length ?? 0, tail = simplified(t).match(ZH_TAIL)?.[0].length ?? 0;
      if (lead && /[\p{L}\p{N}]/u.test(t.slice(lead))) t = t.slice(lead); else if (tail && /[\p{L}\p{N}]/u.test(t.slice(0, -tail))) t = t.slice(0, -tail);
    }
    less(LEAD); less(TAIL);
    t = t.replace(/^[\s,.!?;:，。！？、；：…—-]+|[\s,.!;:，。！、；：…—-]+$/gu, '');
  }
  t = t.replace(/[?？]+$/u, '');
  const s = simplified(t).toLowerCase();
  return { text: t, s: s.length === t.length ? s : simplified(t), zh };
}
