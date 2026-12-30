// An order and an ordinary question in one breath: "ten minute timer, and why is the sky blue?" The order
// is done and the question goes to the model; neither is lost. The sentence is cut only where the next piece
// begins like something of its own. Two orders are not done here: that is the assistant's (assistant/*), which
// does them and takes them back as one. "milk, eggs and bread" is one list, and what nobody can tell goes on whole.
import { loosen } from './words.mjs';
import { lengthOfTime, simplified } from '../features/said.mjs';

const CUTS = 7, LONGEST = 300;   // places to cut; characters
const MARK = '[,;:!?…—，。；：！？]|\\.(?!\\d)';
// what stands between two wishes, and what goes with it: "and then, oh, one more thing,"
const EN = "\\b(?:and|then|also|plus|as well as|after that|afterwards)\\b", ZH = '然后|接着|[顺順]便|还有(?![没多几什哪会事空时點点个])|另外(?!一)|并且|並且|同时|同時|以及|再(?!见|見|过|過|说|說|讲|講|生|次|也)|[和跟]|[并並](?![不没])|也(?=帮|幫|请|請|给|把|要)';
const WITH = "\\b(?:oh|uh|um|ah|er|hey|like|ok|okay|so|now|please|second(?:ly)?|third(?:ly)?|last(?:ly)?|finally|(?:do )?(?:one|another) (?:more |other |last )?thing|at the same time|while you're at it)\\b|第[二三四](?:个|個|件事)?(?=[，,])|[啊嗯呃哦噢诶]";
const JOINT = new RegExp(`\\s*(?:${MARK}|${EN}|${ZH})(?:\\s*(?:${MARK}|${EN}|${ZH}|${WITH}))*\\s*`, 'giu');
// how a wish begins
const TIME = '(?:\\d+|an?(?! half)|half|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|ninety)[\\w -]{0,16}?(?:min|hour|sec)';
const OPENS = new RegExp(`^(?:(?:set|start|stop|pause|resume|cancel|remind|wake|add|put|throw|stick|chuck|pop|open|launch|close|make|create|write|show|check|give|gimme|get|bring|pull|run|play|begin|turn|switch|look|see|tell|tick|cross|delete|remove|clear|take|count|focus|walk|guide|read|list|go|find|translate|interpret|caption|quiz|do|block)\\b(?! (?:not|n't)\\b)`
  + "|(?:what|when|where|how|which|who|why|am|is|are|was|were|do|does|did|have|has|should|explain|any|anything)\\b|(?:what|when|how)'s\\b"
  + `|(?:(?:a|an|another|the|my) )?(?:[\\w-]+ ){0,2}(?:timer|countdown|alarm) (?:for|of)\\b|(?:timer|countdown),? ${TIME}|(?:for |another )?${TIME}|(?:my|the|today|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|this|next)\\b.{0,20}\\b(?:schedule|calendar|agenda|meetings?|appointments?|list)\\b)`, 'i');
const ZH_OPENS = /^(?:设|定|开|打开|启动|启用|倒?计时|来[一个两]|停|关|取消|暂停|继续|提醒|叫我|加|添|放|把|列|写|做|记|看|查|显示|给|帮|告诉|说|教|打|专注|进入|翻译|[在往]?.{0,4}[单單](?:子|上|里)|[我你]?(?:今|明|后|後|下|这|這|上|周|星期|礼拜|接下来|现在|現在)|离|離|\d+ ?(?:分|秒|小时|个)|[一二两三四五六七八九十半]+个?半?(?:分|秒|小时|钟头|刻)|(?:set|open|start|add|show|check|timer|cancel|stop|make|put)\b)|几点|多少|几天|什么|有没有|吗$/iu;
// after one of these the next piece puts the one before it right: "five minutes, no, ten minutes"
const INSTEAD = /^\s*(?:no|nope|nah|not|wait|sorry|actually|rather|i mean|i meant|or|make (?:it|that)|scratch that|不|哦不|等等|等一下|应该|應該|我是说|我是說|错了|錯了|还是|還是)(?![\w])/iu;
/** How many wishes of their own stand in one sentence: "add milk and eggs" is one, "add milk and quiz me" two. */
export const wishes = (text) => String(text).split(JOINT).filter((p) => p && (OPENS.test(p) || ZH_OPENS.test(p))).length;
// these are about the words that follow, whatever they are: an app to be made, something to keep, to write or to translate
const WHOLE = new RegExp([
  "^(?:make|build|create|generate|code|design|write|program)(?: me| us)?(?: an?| the| some| another)? (?:[\\w'-]+ ){0,5}(?:apps?|games?|programs?|widgets?|websites?|scripts?|e-?mails?|messages?|letters?|poems?|story|stories|songs?|texts?|notes?)\\b", '^i (?:want|need) an app\\b', '^an app (?:that|which|to|for)\\b',
  '^(?:remember|note|write|jot|keep in mind|don\'t forget|do not forget)(?: down)? (?:that|this)\\b', '^(?:send|draft|text|e-?mail|message)\\b', "^(?:translate|say|spell|pronounce|repeat after|how (?:do|would|can) (?:you|i) say|tell (?:him|her|them)|what does)\\b", '^in (?:my )?[\\w ]{2,24}, ',
  '^(?:(?:做|写|開發|开发|制作|製作|设计|生成)(?:一?个|一?個|一?款)?.{0,20}(?:应用|應用|app|小程序|程序|游戏|遊戲|软件|網頁|网页))', '^(?:记住|記住|记得|記得|别忘|別忘|翻译|翻譯|怎么说|写(?:一?封|一?条|邮件|信|短信)|发(?:一?封|一?条|邮件|信|短信)|告诉(?:他|她|它)|在.{1,12}(?:里|裡)，)',
].join('|'), 'iu');
const NOT_SO = /(?:^|[\s,.!?])(?:no|nope|nah|wait|sorry|wrong|not|i mean|or|well|for|to|an?|the|my|of|with|in|on|at|from|not \w+)[\s,.!]*$|(?:不是|不对|不對|错了|錯了|抱歉|说错|說錯|还是|還是)[，,。\s]*$/iu;
// "a timer, ten minutes": the length belongs to it
const LENGTH = new RegExp(`^(?:for |about )?${TIME}|^[一二两三四五六七八九十半\\d]+个?半?(?:分|秒|小时|钟头|刻)`, 'i'), NO_LENGTH = /timers?|session|countdown|focus$|计时|定时|闹钟|专注|番茄/i;
// what is asked of the model: it begins like a question ("how to" and "what to" are part of an order)
const ASKS = /^(?:(?:what|why|how|who|whose|where|when|which)\b(?!\s+to\b)|(?:what|how|who|where|why)'s\b|(?:is|are|am|was|were|do|does|did|can|could|should|will|would|has|have)\b|explain\b|tell me (?:a|an|something)\b|tell me (?:what|why|how|who|where|when|about|if|whether)\b)/i;
// Chinese asks in the middle, so what begins like an order is one: 提醒我问他为什么
const ZH_ORDERS = /^(?:帮我|请|给我)?(?:设|定|开|打开|启动|关|停|取消|暂停|继续|加|添|把|放|提醒|叫我|列|写|做|记|看|查|显示|翻译|倒?计时)/u;
const ZH_ASKS = /为什么|为何|什么|怎么|怎样|哪|[谁]|多少|几[点个天岁]|是不是|能不能|有没有|要不要|会不会|多[久大高远长]|请问|[吗呢][?？]?$|[?？]$/u;
// "bread and, what was the other thing, tomatoes" is remembering aloud
const ASIDE = /^what (?:(?:was|is) (?:the other (?:thing|one)|it again)|else)\b/;
// "remind me at six to ask Tom when he comes and what he wants": all of it is what the person wants to be reminded of
const TO_ASK = /\bremind me\b.*\b(?:ask|tell|check|find out|look up|see)\b.*\b(?:what|when|where|how|who|which|why|whether|if|about)\b|提醒我.*(?:[问問]|告[诉訴]|[确確][认認]|查|打[听聽]|[了瞭]解).*(?:哪|什[么麼]|几[点个天岁歲]|[谁誰]|怎[么麼样樣]|[为為]何|多[少久大高远遠长長]|是不是|有[没沒]有|能不能|要不要|[会會]不[会會]|[吗嗎]|的事)/iu;
const REMINDS_ASK = /\bremind me\b.*\b(?:ask|tell|check|find out|look up|see)\b/i, OF_THEM = /^(?:what|when|where|how(?: (?:long|much|many|often|far|old|big))?|who|which|why|whether|if) (?:he|she|they|i|we|the|my|our|his|her|their)\b/i;
// but "... check if the rice is done. Who wrote Hamlet?" and "... and what is the capital of Peru" ask something of their own;
// behind "ask the doctor how long it takes" or "find out when the train leaves", "and what is the dose" belongs to the reminder
const OWN = /^(?:what(?:'s| is| are| was| were) the|how \w+ (?:is|are|was|were|do|does|did)|why (?:is|are|was|were|do|does|did)|(?:what|when|where|who|how) (?:do|does|did)) (?!he\b|she\b|they\b)/i, CHECKS_IF = /\bremind me\b(?!.*\b(?:ask|tell)\b).*\b(?:check|see) (?:if|whether)\b/i;
const asksModel = (part) => { const s = simplified(loosen(part).text).toLowerCase(); if (ASIDE.test(s)) return false; return ASKS.test(s) || (/[\u3400-\u9fff]/u.test(s) && ZH_ASKS.test(s) && !ZH_ORDERS.test(s)); };
// "help", "forget everything", a coin, an app that is not there: no half of a sentence like this
const fits = (it) => Boolean(it) && !it.leave && it.feature?.name !== 'touch' && !it.asked?.chance && !['none', 'unnamed', 'several', 'delete'].includes(it.asked?.do);

/** A piece without what stands around it: "could you also ...", "... as well". '' when that is all it is. */
function clean(piece) {
  const t = loosen(piece).text.replace(/^(?:also|then|first(?:ly)?|second(?:ly)?|next|finally|也|还有|還有)[\s,，:：]+/i, '').replace(/[\s,，]+(?:also|too|as well|first|and|then|还有|還有|然后|然後)$/i, '').trim();
  return /^(?:also|then|first(?:ly)?|like|well|so|and|right|ok(?:ay)?|yes|yeah|please|hey|thanks|thank you|no|(?:can|could|would|will) you|i|好的?|行|对了?|然后|请|你好|那什么)$/i.test(t) ? '' : t;
}
/** The pieces of a sentence, each beginning like a wish: [{ from, to }]. */
function pieces(text) {
  const all = [];
  let from = 0;
  for (const m of simplified(text).matchAll(JOINT)) {
    const to = m.index, next = to + m[0].length, before = text.slice(from, to), rest = text.slice(next), it = clean(rest.slice(0, 80)), s = simplified(it).toLowerCase();
    if (!it || !clean(before) || INSTEAD.test(rest) || NOT_SO.test(before)) continue;
    // "还有秘鲁的首都是哪里": this question asks at its end, and 还有 says that it is one more thing
    // "顺便问她医生是谁" is what the person wants to be reminded of
    const more = /还有|另外|顺便/u.test(m[0]) && /是(?:哪里|哪儿|谁)$/u.test(s) && !/^(?:再|也|去|要)*(?:问|告诉|跟|和|对|向|找|请|让|叫|打听|了解|确认|弄清|搞清|核对)/u.test(s);
    if (!more && !OPENS.test(s) && !(/[\u3400-\u9fff]/u.test(s) && ZH_OPENS.test(s.split(/[,.;!?，。；！？]/u)[0]))) continue;
    // "Friday, no, Saturday, Saturday's plans": said once more, not something else
    const ends = simplified(before).toLowerCase().replace(/[\s,.!?，。！？、]+$/u, ''), word = s.match(/^[a-z']{3,}|^[\u3400-\u9fff]{2}/)?.[0];
    if (word && ends.endsWith(word)) continue;
    if (LENGTH.test(s) && NO_LENGTH.test(simplified(before)) && !lengthOfTime(before)) continue;
    all.push({ from, to }); from = next;
  }
  all.push({ from, to: text.length });
  return all;
}

/** { order: { feature, asked, ctx, said }, question } when the sentence is one order and one ordinary question, or null.
 *  order(part): who does this part, or null. It asks the features, so it is asked as little as possible.
 *  both(part): who does all of a half that holds two orders itself, or null. */
export async function orderAndQuestion(text, order, claimed, both) {
  const said = String(text ?? '').trim();
  if (said.length > LONGEST || WHOLE.test(loosen(said).s)) return null;
  const cut = pieces(said);
  if (cut.length < 2 || cut.length > CUTS) return null;
  const part = (from, to) => clean(said.slice(from, to));
  for (let i = 1; i < cut.length; i++) {
    const halves = [{ from: 0, to: cut[i - 1].to, has: cut.slice(0, i) }, { from: cut[i].from, to: said.length, has: cut.slice(i) }];
    for (const [asked, done] of [[halves[1], halves[0]], [halves[0], halves[1]]]) {
      const question = part(asked.from, asked.to), wish = part(done.from, done.to);
      if (!question || !wish || !asksModel(question) || asksModel(wish)) continue;
      // the last order before the question, and nothing before that one: "ask Tom when he comes, set a timer, and what is ..." is still cut
      const last = asked.from > done.from && done.has.findLast((p) => !asksModel(part(p.from, p.to))), tail = last ? part(last.from, done.to) : '';
      const apart = !OF_THEM.test(question) && (/[.!?。！？]/u.test(said.slice(done.to, asked.from)) || (OWN.test(question) && CHECKS_IF.test(tail)));
      if (!apart && (TO_ASK.test(simplified(tail)) || (/\bremind me\b/i.test(tail) && OF_THEM.test(question)))) continue;
      // "a litre over eight hours, what's that per hour": the question is about the first half, which is then no order
      if (/^(?:so |and )?(?:what(?:'s| is| does) (?:that|it)|how (?:much|many) is (?:that|it))\b|\bper (?:hour|minute|day)\b/i.test(question)) continue;
      // nothing in the question's half may be an order itself: it would be lost
      let free = true;
      for (const p of [asked, ...(asked.has.length > 1 ? asked.has : [])]) { const taken = await order(part(p.from, p.to) || question); free &&= !taken || taken.feature?.name === 'sure'; }       // "how many cups in a quart" is a question, whoever knows it
      const it = free && await order(wish);
      // "what did I promise Anna" is for the app that hears it, not the model: then the assistant does both
      if (fits(it) && await claimed?.(question)) return null;
      // "set a timer and remind me at six and how many ...": whoever takes the first order would drop the other without a word
      const all = free && (!it || fits(it)) ? await both?.(wish) : null;
      if (all || fits(it)) return { order: { ...(all ?? it), said: wish }, question };
    }
  }
  return null;
}

/** Two orders of two different kinds in one sentence ("set a timer and add milk to my list"): no rule may do one of
 *  them and drop the other. Two of one kind can be one wish ("take the milk off and put oat milk on"). */
export async function twoOrders(text, order) {
  const said = String(text ?? '').trim();
  if (said.length > LONGEST || WHOLE.test(loosen(said).s)) return false;
  const cut = pieces(said);
  if (cut.length < 2 || cut.length > CUTS) return false;
  const kindOf = async (from, to) => { const part = clean(said.slice(from, to)); if (!part || asksModel(part)) return ''; const it = await order(part); return fits(it) ? it.feature?.name === 'basics' ? it.asked.kind : it.feature?.name ?? it.tool?.kind ?? '' : ''; };
  for (let i = 1; i < cut.length; i++) {
    const one = await kindOf(0, cut[i - 1].to), other = one && await kindOf(cut[i].from, said.length);
    if (other && other !== one) return true;
  }
  return false;
}
