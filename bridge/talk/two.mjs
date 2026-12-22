// Several wishes in one breath: "ten minute timer, add milk to my list, and what's on tomorrow?"
// The sentence is cut only where the next piece begins like a wish of its own, and it counts only when
// EVERY piece is something a feature does by itself. Otherwise nothing of it is done here: "milk, eggs and
// bread" is one list, "remind me to call mum and lock the door" one timer, and with a question for the
// model in it the whole sentence goes on as it was said.
import { loosen } from './words.mjs';
import { lengthOfTime, simplified } from '../features/said.mjs';

const MOST = 4, CUTS = 7, LONGEST = 300;   // wishes; places to cut; characters
const MARK = '[,;:!?…—，。；：！？]|\\.(?!\\d)';
// what stands between two wishes, and what goes with it: "and then, oh, one more thing,"
const EN = "\\b(?:and|then|also|plus|as well as|after that|afterwards)\\b", ZH = '然后|接着|[顺順]便|还有(?![没多几什哪会事空时點点个])|另外(?!一)|并且|並且|同时|同時|以及|再(?!见|見|过|過|说|說|讲|講|生|次|也)|[和跟]|[并並](?![不没])|也(?=帮|幫|请|請|给|把|要)';
const WITH = "\\b(?:oh|uh|um|ah|er|hey|like|ok|okay|so|now|please|second(?:ly)?|third(?:ly)?|last(?:ly)?|finally|(?:do )?(?:one|another) (?:more |other |last )?thing|at the same time|while you're at it)\\b|第[二三四](?:个|個|件事)?(?=[，,])|[啊嗯呃哦噢诶]";
const JOINT = new RegExp(`\\s*(?:${MARK}|${EN}|${ZH})(?:\\s*(?:${MARK}|${EN}|${ZH}|${WITH}))*\\s*`, 'giu');
// how a wish begins
const TIME = '(?:\\d+|an?(?! half)|half|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|ninety)[\\w -]{0,16}?(?:min|hour|sec)';
const OPENS = new RegExp(`^(?:(?:set|start|stop|pause|resume|cancel|remind|wake|add|put|throw|stick|chuck|pop|open|launch|close|make|create|write|show|check|give|gimme|get|bring|pull|run|play|begin|turn|switch|look|see|tell|tick|cross|delete|remove|clear|take|count|focus|walk|guide|read|list|go|find|translate|interpret|caption|quiz|do|block)\\b(?! (?:not|n't)\\b)`
  + "|(?:what|when|where|how|which|who|am|is|are|do|does|did|have|has|any|anything)\\b|(?:what|when|how)'s\\b"
  + `|(?:(?:a|an|another|the|my) )?(?:[\\w-]+ ){0,2}(?:timer|countdown|alarm) (?:for|of)\\b|(?:timer|countdown),? ${TIME}|(?:for |another )?${TIME}|(?:my|the|today|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|this|next)\\b.{0,20}\\b(?:schedule|calendar|agenda|meetings?|appointments?|list)\\b)`, 'i');
const ZH_OPENS = /^(?:设|定|开|打开|启动|启用|倒?计时|来[一个两]|停|关|取消|暂停|继续|提醒|叫我|加|添|放|把|列|写|做|记|看|查|显示|给|帮|告诉|说|教|打|专注|进入|翻译|[在往]?.{0,4}[单單](?:子|上|里)|[我你]?(?:今|明|后|後|下|这|這|上|周|星期|礼拜|接下来|现在|現在)|离|離|\d+ ?(?:分|秒|小时|个)|[一二两三四五六七八九十半]+个?半?(?:分|秒|小时|钟头|刻)|(?:set|open|start|add|show|check|timer|cancel|stop|make|put)\b)|几点|多少|几天|什么|有没有|吗$/iu;
// after one of these the next piece puts the one before it right: "five minutes, no, ten minutes"
const INSTEAD = /^\s*(?:no|nope|nah|not|wait|sorry|actually|rather|i mean|i meant|or|make (?:it|that)|scratch that|不|哦不|等等|等一下|应该|應該|我是说|我是說|错了|錯了|还是|還是)(?![\w])/iu;
// these are about the words that follow, whatever they are: an app to be made, something to keep, to write or to translate
const WHOLE = new RegExp([
  "^(?:make|build|create|generate|code|design|write|program)(?: me| us)?(?: an?| the| some| another)? (?:[\\w'-]+ ){0,5}(?:apps?|games?|programs?|widgets?|websites?|scripts?|e-?mails?|messages?|letters?|poems?|story|stories|songs?|texts?|notes?)\\b", '^i (?:want|need) an app\\b', '^an app (?:that|which|to|for)\\b',
  '^(?:remember|note|write|jot|keep in mind|don\'t forget|do not forget)(?: down)? (?:that|this)\\b', '^(?:send|draft|text|e-?mail|message)\\b', "^(?:translate|say|spell|pronounce|repeat after|how (?:do|would|can) (?:you|i) say|tell (?:him|her|them)|what does)\\b", '^in (?:my )?[\\w ]{2,24}, ',
  '^(?:(?:做|写|開發|开发|制作|製作|设计|生成)(?:一?个|一?個|一?款)?.{0,20}(?:应用|應用|app|小程序|程序|游戏|遊戲|软件|網頁|网页))', '^(?:记住|記住|记得|記得|别忘|別忘|翻译|翻譯|怎么说|写(?:一?封|一?条|邮件|信|短信)|发(?:一?封|一?条|邮件|信|短信)|告诉(?:他|她|它)|在.{1,12}(?:里|裡)，)',
].join('|'), 'iu');
const NOT_SO = /(?:^|[\s,.!?])(?:no|nope|nah|wait|sorry|wrong|not|i mean|or|well|for|to|an?|the|my|of|with|in|on|at|from|not \w+)[\s,.!]*$|(?:不是|不对|不對|错了|錯了|抱歉|说错|說錯|还是|還是)[，,。\s]*$/iu;
// "a timer, ten minutes": the length belongs to it
const LENGTH = new RegExp(`^(?:for |about )?${TIME}|^[一二两三四五六七八九十半\\d]+个?半?(?:分|秒|小时|钟头|刻)`, 'i'), NO_LENGTH = /timers?|session|countdown|focus$|计时|定时|闹钟|专注|番茄/i;
/** Takes the display for itself, so one is enough: an app, a time to work, captions ... */
const BIG = new Set(['app', 'captions', 'interpreter', 'practice', 'stage', 'cards', 'steps', 'papers', 'speech']);
const big = ({ feature, asked }) => (BIG.has(feature?.name) && !(feature.name === 'app' && ['close', 'delete'].includes(asked.do))) || asked?.kind === 'focus';
// "help", "forget everything", a coin, an app that is not there: no half of a sentence like this
const fits = (it) => Boolean(it) && !it.leave && it.feature?.name !== 'touch' && !it.asked?.chance && !['none', 'unnamed', 'several', 'delete'].includes(it.asked?.do);
const startsTimer = ({ asked, tool }) => (asked ?? tool)?.kind === 'timer' && (asked ?? tool).do === 'start';

/** A piece without what stands around it: "could you also ...", "... as well". '' when that is all it is. */
function clean(piece) {
  const t = loosen(piece).text.replace(/^(?:also|then|first(?:ly)?|second(?:ly)?|next|finally|也|还有|還有)[\s,，:：]+/i, '').replace(/[\s,，]+(?:also|too|as well|first|and|then|还有|還有|然后|然後)$/i, '').trim();
  return /^(?:also|then|first(?:ly)?|like|well|so|and|right|ok(?:ay)?|yes|yeah|please|hey|thanks|thank you|no|(?:can|could|would|will) you|i|好的?|行|对了?|然后|请|你好|那什么)$/i.test(t) ? '' : t;
}
/** Two of these alike are the same wish: "five more, ten more minutes" is one put right. */
const wishOf = ({ asked, tool }) => { const a = asked ?? tool; return a.kind === 'timer' && a.do === 'add' ? JSON.stringify({ ...a, seconds: 0 }) : JSON.stringify(a); };
/** The pieces of a sentence, each beginning like a wish: [{ from, to }]. */
function pieces(text) {
  const all = [];
  let from = 0;
  for (const m of simplified(text).matchAll(JOINT)) {
    const to = m.index, next = to + m[0].length, before = text.slice(from, to), rest = text.slice(next), it = clean(rest.slice(0, 80)), s = simplified(it).toLowerCase();
    if (!it || !clean(before) || INSTEAD.test(rest) || NOT_SO.test(before)) continue;
    if (!OPENS.test(s) && !(/[\u3400-\u9fff]/u.test(s) && ZH_OPENS.test(s.split(/[,.;!?，。；！？]/u)[0]))) continue;
    // "Friday, no, Saturday, Saturday's plans": said once more, not something else
    const ends = simplified(before).toLowerCase().replace(/[\s,.!?，。！？、]+$/u, ''), word = s.match(/^[a-z']{3,}|^[\u3400-\u9fff]{2}/)?.[0];
    if (word && ends.endsWith(word)) continue;
    if (LENGTH.test(s) && NO_LENGTH.test(simplified(before)) && !lengthOfTime(before)) continue;
    all.push({ from, to }); from = next;
  }
  all.push({ from, to: text.length });
  return all;
}

/** The wishes, in the order they were said: [{ feature, asked, ctx }, ...] two to four of them, or null.
 *  order(part): who does this part, or null. It asks all the features, so it is asked as little as possible. */
export async function twoWishes(text, order) {
  const said = String(text ?? '').trim();
  if (said.length > LONGEST || WHOLE.test(loosen(said).s)) return null;
  const cut = pieces(said);
  if (cut.length < 2 || cut.length > CUTS) return null;
  const who = async ({ from, to }) => { const part = clean(said.slice(from, to)), it = part && await order(part); return fits(it) ? { ...it, said: part } : null; };
  const all = [];                                                         // { from, to, it }
  let loose = null;                                                       // the first piece, when it is none by itself: "I'm cooking, so ..."
  for (const piece of cut) {
    const it = await who(loose ? { from: loose.from, to: piece.to } : piece);
    if (it) { all.push({ from: loose?.from ?? piece.from, to: piece.to, it }); loose = null; continue; }
    const last = all.at(-1);
    if (!last) { if (loose) return null; loose = piece; continue; }
    if (last.joined) return null;
    // it belongs to the one before: "to buy milk and set the table"
    const both = await who({ from: last.from, to: piece.to });
    if (!both) return null;
    Object.assign(last, { to: piece.to, it: both, joined: true });
  }
  const wishes = all.map((a) => a.it);
  if (loose || wishes.length < 2 || wishes.length > MOST || wishes.filter(big).length > 1) return null;
  // the same thing said twice, "I'm done, close it", is one wish
  if (new Set(wishes.map(wishOf)).size < wishes.length) return null;
  // "timers for five minutes and ten minutes" is one wish, when a feature knows all of it
  return wishes.every(startsTimer) && fits(await order(said)) ? null : wishes;
}
