// One sentence with several orders, taken apart: "put milk on my list and start the pasta timer".
// It only proposes. Whoever asks (index.mjs) takes a proposal only when every part is an order by itself, so
// "remind me to call Sam and send the slides" stays whole. Every proposal costs time, so a cut is made only before
// words that an order or a question of one's own can begin with: "salt and pepper" and "Anna and Tom" are never cut.
import { plain, HAN } from './phrases.mjs';

const MOST = 4, MOST_WAYS = 7, MOST_CUTS = 4, LONGEST = 400;
const JOINT = /(?<!\b(?:Dr|Mr|Mrs|Ms|St|vs|no|[ap]\.m|e\.g|i\.e))[,;.!?&][ ]+(?:(?:and|then|also|plus|but|after that|afterwards|next|finally|oh|uh|um)[ ,]+)*|[ ](?:and|then|plus|also|after that|as well as|&|-|–|—)[ ,]+(?:(?:then|also|after that|finally|please|as well)[ ,]+)*/giu;
const JOINT_ZH = /[，,。；;！!？?、]\s*(?:(?:然后|然後|接着|接著|并且|並且|并|並|(?:还有|還有)(?!什|多|几|幾|哪|没|沒)|另外|最后|最後|再|顺便|順便|同时|同時|也)[，,]?)*|(?:然后|然後|接着|接著|并且|並且|(?:还有|還有)(?!什|多|几|幾|哪|没|沒)|另外|顺便|順便|同时|同時|以及)[，,]?再?|[再并並和](?=\S)/gu;
const POLITE = /^(?:(?:please|also|second|can you|could you|would you|will you|let's|i want you to|kindly|just)[ ,]+)+/i;
const FILL = /(,?) ?\b(?:u+h+|u+m+|a+h+|e+r+|oh|hmm+)\b(,?)/giu, FILL_ZH = /[，,]?(?:嗯+|啊+|哦|噢|呃|哎|唉)[，,]/gu;
const BEGINS = new RegExp(`^(?:${['in|for my|i|i\'m|i\'ve|we|my|what|what\'s|when|when\'s|where|which|who|how|is|are|am|do|did|have|has|point|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|\\d+|another',
  'add|put|move|start|stop|pause|resume|continue|open|close|show|set|give|make|take|bring|go|back|mark|tick|check|cross|finish|plan|note|log|count|remind|tell|delete|remove|clear|change|switch|find|look|see|read|skip|push|begin|end|write|jot|record|save|keep|remember|forget|plant|grow|get|let|leave|call|text|send|play|run|launch|turn|roll|flip|toss|spin|pick|draw|choose|search|cancel|undo|reset|help|focus|gimme|timer|throw|stick|pop|place|include|convert|calculate|work out|translate|use|do|don\'t|stand|increase|raise|lower|repeat|list|track|feed|schedule|book|pull|dinner|lunch|time|wake|snooze|order|buy|pay|email|message|phone|ring|post|share|unlock|lock|reply|forward|switch|rename|mark|invite'].join('|')})(?![\\p{L}\\p{N}])`, 'iu');
const BEGINS_ZH = /^(?:请|請|麻烦|麻煩|帮|幫|给|給|把|将|將|我|昨天|前天|今天|明天|今晚|后天|後天|这周|這週|本周|下周|现在|現在|什么|什麼|哪|谁|誰|几|幾|多|[\d一二两兩三四五六七八九十半]|加|放|添|记|記|写|寫|列|计|計|定|设|設|开|開|关|關|打|停|暂|暫|继续|繼續|取消|删|刪|去|回|标|標|完成|做|查|看|找|搜|显示|顯示|告诉|告訴|提醒|安排|计划|計劃|种|種|浇|澆|喂|餵|换|換|移|挪|跳过|跳過|切换|切換|播|读|讀|问|問|算|选|選|抛|掷|轉|转|启动|啟動|进入|進入|结束|結束|叫|联系|聯繫|在|先|离|離|下|上|晚饭|午饭|待办|购物|清单|再|订|訂|买|買|付|发|發|预|預|回复|回覆|转发|轉發)/u;
// "then tomorrow at nine remind me to ...": the day or the time comes first, and "remind me" right after it
const TIMED_FIRST = /^(?:today|tonight|tomorrow|(?:on |next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|at [\w:.]+|in [\w-]+ \w+)\b[^,.;?!]{0,30}?\bremind me\b/i;
// "I fed the cat and watered the plants": the second part has the same "I"
// "put bread on my to-do list and milk on my shopping list": two lists are named, so the verb is meant twice
const ON_LIST = '[^,.;?!]+? (?:on|onto|into|to) (?:my |the )(?:[\\w-]+ )?list\\b';
const TWO_LISTS = new RegExp(`\\b(put|add)\\b( ${ON_LIST})(?:,? and(?: then)?|,| then) (?!(?:then |also )?(?:put|add)\\b)(?=${ON_LIST})`, 'i');
const ZH_ON_LIST = '[^，,。；]+?(?:加到|加入|放到|添加到)(?:我的)?(?:购物|購物|行李|待办|待辦)?(?:清单|清單)';
const ZH_TWO_LISTS = new RegExp(`(${ZH_ON_LIST})(?:和|跟|以及|还有|還有)(?=${ZH_ON_LIST})`, 'u');
const twice = (s) => { let was; do { was = s; s = s.replace(TWO_LISTS, '$1$2 and $1 ').replace(ZH_TWO_LISTS, '$1，把'); } while (s !== was); return s; };
const REPORT = /^(i|we)(?:'ve| have)? (?:(?:just|finally|already|also) )?(?:\w+ed|fed|took|gave|met|saw|did|drank|ran|wrote|read|ate|went|made|bought|sent|paid|slept|swam|rode|spoke|had|got|put)\b/i, DONE = /^(?:(?:just|finally|already|also) )?(?:\w{2,}ed|fed|took|gave|met|saw|did|drank|ran|wrote|ate|went|made|bought|sent|paid|slept|swam|rode|spoke)\s+\S/i;
const REPORT_ZH = /^(我)(?:刚刚?|已经)?[^我，]{1,3}了/u, DONE_ZH = /^(?:刚刚?|已经)?[^我了，]{1,3}了./u;

/** Ways to take it apart, finest first: [[part, ...], ...], at most seven, each with 2 to 4 parts in the order said. */
export function ways(text) {
  const said = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (said.length > 2 * LONGEST) return [];                                // before anything reads it: a long one takes long
  const s = twice(said).replace(FILL, (_, a, b) => a || b).replace(FILL_ZH, '，').replace(/^(?:first|firstly)[ ,]+/i, '').trim();
  if (s.length < 5 || s.length > LONGEST) return [];
  const zh = HAN.test(s), report = (zh ? REPORT_ZH : REPORT).exec(plain(s)), cuts = [];
  // what follows "open Water and ..." is for that app, whose verbs nobody else knows: "pour", "brew"
  const opening = (zh ? /^(?:请|請|帮我|幫我)?(?:打开|打開|启动|啟動)/u : /^(?:please )?(?:open|launch)\b/i).test(s);
  for (const m of s.matchAll(zh ? JOINT_ZH : JOINT)) {
    const to = m.index + m[0].length;
    if (!m.index || to >= s.length) continue;
    const next = s.slice(to, to + 60).replace(POLITE, ''), same = Boolean(report && (zh ? DONE_ZH.test(next) : DONE.test(next) && !BEGINS.test(next)));
    if (!same && !(opening && !cuts.length) && !(zh ? BEGINS_ZH : BEGINS).test(next) && !TIMED_FIRST.test(next)) continue;
    // a question stays one without the words that follow it: "did I water the plants? And ..."
    cuts.push({ from: m.index + (/^[?？]/.test(m[0]) ? 1 : 0), to, same });
    if (cuts.length > MOST_CUTS) return [];                                // that is a text, not an order
  }
  const out = [];
  for (let mask = (1 << cuts.length) - 1; mask > 0; mask--) {
    const used = cuts.filter((_, i) => mask & (1 << i));
    if (used.length >= MOST) continue;
    const parts = []; let at = 0, lead = '';
    for (const c of [...used, { from: s.length }]) { parts.push(lead + s.slice(at, c.from).trim()); at = c.to; lead = c.same ? `${report[1]}${zh ? '' : ' '}` : ''; }
    if (zh) parts[0] = parts[0].replace(/^先(?=\S{2})/u, '');
    for (const [i, p] of parts.entries()) parts[i] = p.replace(/[ ,，]+(?:and|then|also|second|再|然后)?[ ,，]*$/iu, '').replace(/^(?:also|second)[ ,]+/i, '');
    if (parts.every((p) => plain(p).length > 1)) out.push(parts);
  }
  return out.sort((a, b) => b.length - a.length).slice(0, MOST_WAYS);
}
