// How people talk around what they want: "um, okay so could you maybe ...", "那个，麻烦你帮我……一下好吗".
// loosen() takes that away and leaves the wish. It changes no word of the wish itself, for the names
// of apps and the things on a list are in it: "right", "now", "love" and "well" go only where they
// can be nothing else ("Right, next one", but "turn right" and "well water").
import { simplified } from '../features/said.mjs';

const any = (...words) => words.join('|');
// ---- English --------------------------------------------------------------------------
// "hmm" and the like, anywhere; "ten mm" is none
const UM = '(?:u+h+m*|u+m+|e+r+m*|e+h+|a+h+|hm+|(?<!\\d ?|\\b(?:one|two|three|five|ten|twenty|fifty|hundred) )mm+|ugh|oh+|ooh+|oops|whoops|phew|etto|ano(?=,))(?![^\\s,.;:!?…—，。！？、])[\\s,.;!…—]*';
const HUM = new RegExp(`(?<![^\\s,.;:!?…—，。！？、])${UM}`, 'giu');
// a pause after a word that goes on is no comma: "a timer for, um, ten minutes"; without the "um" it can be one: "turn it on, and ..."
const GOES_ON = new RegExp(`\\b(for|to|a|an|the|my|our|on|in|at|of|with|about|and|or|is|set|open|add|put|start|make|show|some|another|from|by)[\\s,.…—]+${UM}`, 'giu');
const ARTICLE = /\b(for|a|an|the|my|our|of|with|and|or)(?:\s*(?:,|\.{2,}|…|—))+\s*(?=[\p{L}\p{N}])/giu;
// what is said twice while thinking: "the the", "set set a", "can you can you". Numbers and names stay: "five five", "bye bye"
const TWICE = /\b((?:can|could|would|will) you|i (?:want|need|would)|set an?|add an?|open (?:the|my)|put (?:the|an?)|for (?:the|an?)|what(?:'s| is)|how (?:many|much|long|do)|a|an|the|my|to|for|of|on|in|at|and|is|i|i'm|it's|we|set|open|add|put|start|make|show|give|me|what|how|from|some|please|ok|okay)(?:(?:\s*[,…—-]+\s*|\s+)\1\b)+(?!-)/gi;
// between two commas: only filling
const ASIDE = /,\s*(?:like|you know|i mean|you see|let me (?:see|think)|how to say|how do you say|how (?:do you|it's|is it|it is) called|what(?:'s| is) it called|what do you call it|what's the word|sort of|kind of|i dunno|i don't know|if possible|please|kindly),\s*/gi;
// remembering aloud in the middle of a list: "bread and, what was the other thing, tomatoes"
export const LOST = /\b(and),?\s+(?:what (?:was|is) (?:the other (?:thing|one)|it again)|what else)\s*,\s*/gi;
const PLEASE = /\b(set|open|start|stop|add|put|show|give me|tell me|make|check|close|cancel|pause),? please\b,?(?! please)/gi;
// said before the wish, any number of them
const PAUSE = '(?=\\s*[,.!;:—…])';
const LEAD = new RegExp(`^(?:${any(
  'hey', 'hi(?!-)', 'hello(?! kitty)', 'ok(?:ay)?', 'alright', 'all right', 'and', 'yep', 'yeah', 'please', 'pls', 'sorry', '(?:pardon|excuse) me', 'actually', 'anyway', 'basically', 'one moment', `my friend${PAUSE}`, `quick(?:ly)?${PAUSE}`,
  // these are often the first word of what is meant
  `right(?:${PAUSE}|(?! (?:angles?|click|hand|side|arm|leg|eye|ear|foot|knee|wing|winger|away|now|turn|back|there|here|before|after|of|to|or|on|in|and|is|as|said|triangles?|shoulder|brain|whales?)\\b)(?=\\s))`,
  'so(?! (?:long|far|much|many|called|what(?=[ ?.!]*$)|sorry|is|do|am|be|that|good|bad|cold|hot|tired|close|on|and|sad|happy|big|small|very)\\b)',
  'well(?! (?:done|water|being|known|cooked|enough|made|is|dressed|drilling|behaved|then$|paid|pumps?)\\b)(?!-)',
  "now(?! (?:and|or|is|what(?=[ ?.!]*$)|that's|playing|that)\\b)", 'yes(?! (?:and|or|men|man|minister)\\b)', `listen${PAUSE}`, `look${PAUSE}`, `like${PAUSE}`, `you know(?: what)?${PAUSE}`, 'i mean(?=[ ,])', 'let me see', `let(?: me think|'s see|'s think)${PAUSE}`,
  `(?:dear|mate|darling|love|honey|buddy|man|dude|guys|sir)${PAUSE}`,
  "(?:can|could|would|will) you(?: be so kind(?: as)? to| be able to| mind)?(?: please| kindly| just| maybe| perhaps| quickly)*", '(?:kindly|just(?! now\\b)|maybe|perhaps|quickly)', '(?:may|can|could) i (?:please )?(?:ask|know)(?: you)?(?= |,)', "(?:can|could|may|might) (?:i|we)(?: please| just| maybe)*(?: have| get| see(?= the| my))?",
  "i(?:'d| would) (?:really )?(?:like|love)(?: you)?(?: to)?", "i (?:just |really )?(?:want|need|wanna|gotta|have to|got to)(?: you)?(?: to)?", "(?:is it|would it be) (?:possible|okay|ok)(?: for you)? (?:to|if you)", "i(?:'m| am) (?:going to|gonna)(?: need(?: you)?(?: to)?)?",
  "i(?: was|'m| am) (?:just )?wondering if (?:you|i|we) (?:can|could|would|might)", "if you (?:can|could|would|do not mind|don't mind)", 'be a (?:dear|love) and', 'do me a favou?r(?: and)?',
  "help me(?: to)?(?= (?:set|start|open|find|make|put|add|show|check|write|close|stop|cancel))", "let(?:'s| us)", 'go ahead and', 'go on,?(?= )', 'thanks,? (?:and|but|now)', 'first(?: of all| thing)?,',
)})(?=$|[\\s,.!;:—…-])[\\s,.!;:—…-]*`, 'i');
// said after it
const BYE = '(?<!\\b(?:say|says|saying|said|means?|word|give|giving|for|of|with|no|your|a|the) )';
const TAIL = new RegExp(`[\\s,.!?;—…-]+(?:${any(
  `${BYE}(?:please|pls)`, `${BYE}(?:many )?thanks?(?: you)?(?: (?:so|very) much| a lot| a bunch| in advance)?`, `${BYE}cheers`, '(?<!\\b(?:mean|works?|good|best|bad|better|right|wait|waits|okay|ok|safe|much) )for me',
  "if you (?:can|could|would|like|do not mind|don't mind)(?: please)?", "if (?:that's|it's|it is|that is) (?:ok(?:ay)?|possible|not too much trouble)", '(?<!\\b(?:what|how|who|where|when|why) )(?:will|would|can|could) you',
  "(?<!\\b(?:is|are|am|it|it's|that|that's|be|was|you|feel|feels|doing|an) )ok(?:ay)?", 'innit', 'lah', '(?<=, ?|\\b(?:thanks|please) )(?:la|yeah|eh|huh|ta)', 'real quick', '(?<=, ?)quickly', "while you(?:'re| are) at it", 'when you (?:can|get a (?:chance|moment|minute))',
  // with a comma, or after a word that ends the sentence: "still love" and "milk and honey" stay whole
  '(?<=, ?|\\b(?:please|thanks|thank you|now|one) )(?:love|dear|honey|darling|sweetheart|buddy|man|dude|my friend)', '(?<!\\b(?:running|first|soul|class|room|flat|team|check|yerba|a|the|my|your|his|her) )mate', '(?<=, ?)(?:right|you know|you see|like|i mean|so)',
  '(?<!\\b(?:do|did|should|can|to|what|than|how) )i (?:think|guess|suppose)', '(?<!\\b(?:turn|go|or|a|swipe|look|keep|hard|bear) )right now',
  "(?<!\\b(?:until|till|by|just|from|for|the|right|is|are|it|and|or|here|what|than|even|what's|not|up to) )now", '(?<!\\b(?:and|until|till|since|by|back|before|just|only|from|say|said|do|did|happen|happened|happens|what|who|now|even|but|than|or) )then',
)})[\\s,.!?;—…-]*$`, 'i');

// ---- Chinese --------------------------------------------------------------------------
const B = '(?<![^，,。.！!？?、…；;：:\\s])', P = '(?=[，,。.…、！!？?\\s]|$)';               // begins after a mark, a mark follows
const ZH_HUM = new RegExp(`(?:[嗯呃]+|${B}(?:额+${P}|唔+|啊+|哦+|噢+|哎(?:呀|哟)?|诶+|欸+|唉+|(?:那个|这个)(?=[，,。.…、])|(?:就是(?:说)?|怎么说(?:呢)?|怎么讲|我想想|让我想想)${P}))[，,。.！!、…\\s]*`, 'gu');
const ZH_TWICE = /(帮我|给我|我要|我想|那个|这个|打开|设一个|设个|设置|就是|然后|提醒我|可以|能不能|明天|今天)(?:[，,、…\s]*\1)+|([我你请就给帮把设加])(?:[，,、…\s]*\2)+(?!们)/gu;
const ZH_LEAD = new RegExp(`^(?:${any(
  `(?:你|您)好(?:呀|啊)?(?:${P}|(?=请|帮|麻烦|我|能|可|给))`, `喂+(?:${P}|(?=请|帮|麻烦|你|能|可))`, '是的?(?=[，,。.！!、])|(?:好的?|行|对|没错|可以|来|那|然后|这样)(?:啊|呀|吧|啦)?(?=[，,。.！!、\\s])', '对了', '那么', '那(?=帮|给我|麻烦|请|就|再|把|你帮)',
  '不好意思', '对不起', '抱歉', '打扰(?:一下|了)', '请问(?:一下|你|您)?', '请(?:你|您)?(?!客|假|柬|求|教|帖|安|愿|战)', '麻烦(?!(?:你|您)?(?:吗|不|的|了|啦|大|事|是|在))(?:你|您)?', '劳驾', '拜托(?:你|您)?', '辛苦(?!(?:你|您)?(?:了|啦|吗|的|费|不))(?:你|您)?',
  '(?:你|您)?(?:能不能|可不可以|可以|能|可否|能否|是否可以)(?=帮|给|把|让|再|不(?![能可])|请|麻烦|打|开|关|设|看|说|讲|加|停|换|告)(?:请)?', '(?:你|您)?帮(?:我|忙|个忙|下忙)(?:一下)?', '给我(?=开|打|看|设|定|列|写|做|来|加|关|停|调|把|记|讲|说)',
  '我(?:现在|这边|就)?(?:想要?|要|需要|得)(?=你?(?:帮|请|设|定|开|打|看|加|做|列|写|停|关|取消|把|让|再|来|用|知道|问|换|听|一个|个))(?:请)?你?', '想请你', '先(?!生|后|进|锋|天|前|例)', '快点(?!没|了)', '快(?=帮|给|打开|关掉|停)', '我说(?=[，,\\s帮给打])',
)})[，,。.！!、：:…\\s]*`, 'u');
const ZH_THANKS = '(?:非常|多|太)?(?:谢谢|感谢)(?:你|您|啦|了|哈)?|(?<![太很真更最不])(?:麻烦|辛苦|拜托)(?:你|您)?(?:了|啦)';
const ZH_ASK = '可以吗|好吗|好不好|好吧|行吗|行不行|可不可以|能行吗';                         // can be the question itself: 越老越好吗
const ZH_TAIL = new RegExp(`(?:[，,。.！!？?、…\\s]+(?:${ZH_THANKS}|${ZH_ASK}|快点?)|谢谢(?:你|您|啦|了)?|(?<![太很真更最不])(?:麻烦|辛苦)(?:你|您)?(?:了|啦)|(?<![酒网贴水茶氧餐])吧|啊|呀|哦|噢|啦|嘛|(?<!哈)哈|喽|咯|呗)$`, 'u');
const ZH_WISH = new RegExp(`(?:${ZH_ASK})$`, 'u');                                          // only at the end of something asked for: 设个计时好吗
const ZH_ORDER = /^(?:设|定|开|打开|关|停|取消|暂停|继续|加|添|把|给|提醒|叫|列|写|做|看|查|显示|来|换|放|删|去掉|重复|讲|说|告诉|教|翻译|下一|上一|再)/u;

const MARKS = /^[\s,.!?;:，。！？、；：…—-]+|(?<![\s,.!;:，。！、；：…—-])[\s,.!;:，。！、；：…—-]+$/gu, NEAR = 160;   // NEAR characters are looked at before and after: nobody is polite for longer
const HAN = /[\u3400-\u9fff]/u, WORDS = /[\p{L}\p{N}]/u;
const lower = (t) => [...t].map((c) => { const l = c.toLowerCase(); return l.length === c.length ? l : c; }).join('');

/** { s, text, zh }: text is the wish as it was said, without what stands around it; s the same in
 *  lower case, with plain apostrophes and in Simplified characters, one for one, so that a place in s is the same place in text. */
export function loosen(said) {
  let t = String(said ?? '').normalize('NFC').replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').replace(/([,;:!?，。！？、；—-])(?: ?\1)+/gu, '$1').trim();
  const zh = HAN.test(t);
  let asked = false;                                                      // it began like a wish: "could you ...", 帮我……
  const keep = (next) => { const had = next !== t && WORDS.test(next); if (had) t = next; return had; };      // "please" alone stays what it is
  /** What the pattern finds in Simplified characters is taken out of the sentence as it was said; of what is said twice, one stays. */
  const without = (r) => { let out = '', at = 0; for (const m of simplified(t).matchAll(r)) { out += t.slice(at, m.index) + t.slice(m.index, m.index + (m[1] ?? m[2] ?? '').length); at = m.index + m[0].length; } return out + t.slice(at); };
  // one layer each time round, over the whole sentence: nobody says more than twenty, and thousands take seconds
  for (let was = '', turn = 0; was !== t && turn < 20; turn++) {
    was = t;
    if (!turn || t.length < 4 * NEAR) {
      t = t.replace(GOES_ON, '$1 ').replace(HUM, '');                     // these alone are nothing: then nothing is left
      if (zh) t = without(ZH_HUM);
      keep(t.replace(LOST, '$1 ').replace(ASIDE, ', ').replace(PLEASE, '$1').replace(TWICE, '$1').replace(ARTICLE, '$1 '));
      if (zh) keep(without(ZH_TWICE));
    }
    const lead = zh ? simplified(t.slice(0, NEAR)).match(ZH_LEAD)?.[0].length ?? 0 : 0;
    if (lead && keep(t.slice(lead))) asked = true;
    keep(t.slice(t.slice(0, NEAR).match(LEAD)?.[0].length ?? 0));
    if (zh) {
      const end = simplified(t.slice(-40)), gone = (end.match(ZH_TAIL) ?? (asked || ZH_ORDER.test(simplified(t.slice(0, 4))) ? end.match(ZH_WISH) : null))?.[0].length ?? 0;
      if (gone) keep(t.slice(0, -gone));
    }
    const end = t.slice(-NEAR), tail = end.match(TAIL);
    if (tail) keep(t.slice(0, t.length - end.length + tail.index));
    keep(t.replace(MARKS, ''));
  }
  t = (WORDS.test(t) ? t : t.replace(MARKS, '')).replace(/[?？]+$/u, '');          // a sign can be a word of the caller: timer.mjs has "~" for a length of time
  return { text: t, s: lower(simplified(t)), zh };
}
