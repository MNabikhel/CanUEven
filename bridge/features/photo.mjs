// Look at this: a picture from the phone, and questions about it.
//
// The page on the phone makes the picture smaller and sends it ("do/photo"). It is held here, in
// memory only, and goes with every question until another is taken, the person is done with it, or
// the conversation is forgotten (forget(), called by server.mjs). Only a model on this computer or
// the private network ever gets it: with a cloud service chosen, no picture is taken at all.
import { inTaiwan } from './taiwan.mjs';
import { isChinese, isLocalUrl, tidyForGlasses } from '../lib.mjs';
import { suggestModel } from '../lmstudio.mjs';
import { withSource } from '../workiq.mjs';

const AT_LEAST_MS = 2 * 60000;             // a picture waits this long for a question, also when conversations are not kept (FORGET_AFTER_MIN=0)
const TURNS = 4;                           // earlier questions about the picture that go along with a new one

const WORDS = {
  en: {
    cloud: 'Pictures are read only by a model on your own computer, and a cloud service is chosen now, so no picture is sent. To use pictures, choose LM Studio in Settings on the computer.',
    other: (model, can) => `The model in use (${model}) cannot see pictures. ${can} on this computer can: choose it in Settings on the computer.`,
    none: (model, get) => `The model in use (${model}) cannot see pictures. In LM Studio, get one marked Vision, for example ${get}, and choose it in Settings on the computer.`,
    blind: 'The model on the computer could not take the picture. It needs a model marked Vision in LM Studio. The picture was forgotten.',
    odd: 'That picture could not be used. Take it again.', gone: 'The conversation ended while the picture was on its way. Send it again.',
    take: 'The glasses have no camera. On the phone, press "Picture". Then tap and ask.',
    done: 'The picture is forgotten.', noMore: 'The picture is forgotten, so there is no more to tell. Take it again to ask about it.', noPicture: 'There is no picture to forget.', empty: '(The model gave no answer about the picture. Ask again.)',
    stillHeld: 'That was not forgotten, and the picture is still in use.\nTo forget it, say "forget the picture".\nTo clear your questions, the timer and the list too, say "forget everything".',
    what: 'What is in this picture?', check: '(Can be misread. Check what matters.)', checkIq: '(Can be misread. Not from Work IQ.)', from: '(A picture is in use. It can be misread.)', risk: '(Do not rely on this for allergies or medicine. Read the paper itself, or ask.)', leave: 'Double tap: forget the picture',
  },
  zh: {
    cloud: '图片只由你自己电脑上的模型来看，而现在选用的是云端服务，所以图片不会发送。要使用图片，请在电脑上的“设置”里选择 LM Studio。',
    other: (model, can) => `现在用的模型（${model}）看不了图片。这台电脑上的 ${can} 可以：请在电脑上的“设置”里选用它。`,
    none: (model, get) => `现在用的模型（${model}）看不了图片。请在 LM Studio 里下载一个标有 Vision 的模型，例如 ${get}，然后在电脑上的“设置”里选用它。`,
    blind: '电脑上的模型看不了这张图片。需要一个在 LM Studio 里标有 Vision 的模型。图片已忘掉。',
    odd: '这张图片用不了，请再拍一次。', gone: '图片还在发送时，对话已经结束。请再发一次。',
    take: '眼镜没有摄像头。请在手机上按“图片”，然后轻点提问。',
    done: '图片已忘掉。', noMore: '图片已经忘掉，不能再多讲了。想继续问，请再拍一次。', noPicture: '现在没有图片。', empty: '（模型没有回答关于图片的问题，请再问一次。）',
    stillHeld: '这个没有忘掉，图片也还在使用。\n要忘掉图片，请说“忘掉这张图片”。\n要把问题、计时和清单也清除，请说“忘掉一切”。',
    what: '这张图片里有什么？', check: '（可能看错，重要的请自己核对。）', checkIq: '（可能看错。未使用 Work IQ。）', from: '（正在使用图片，可能看错。）', risk: '（过敏和用药不要只靠这个回答。请看原件，或者问人。）', leave: '点两下：忘掉图片',
  },
};
const words = (zh) => (zh ? WORDS.zh : WORDS.en);

// The same instruction for the first look and for every question: a model server that remembers the
// beginning of a request then has the picture, which is the slow part, ready for the next one.
export const PHOTO_RULES = 'You answer on smart glasses with a small display. The picture was taken by the wearer just now. Answer from the picture in at most 3 short sentences, '
  + 'in plain text with no markdown. Copy numbers, dates, prices and names exactly as they stand in it. When the question is about the picture but the picture does not show the answer, or it cannot be read, say so and do not guess. '
  + 'When the question has nothing to do with the picture, answer it from what you know and do not mention the picture. '
  + 'When asked what is safe, allowed or free of something, read the warnings in the picture first, name what to avoid, and never offer that. '
  + 'Answer in the language of the question.';
const LOOK = (zh) => 'What is this, and what in it matters to me? Reply with 2 to 6 short lines and nothing else. First line: what it is and who it is from, in at most 8 words. '
  + `Then one line for each thing that matters, the most important first: warnings, what to do and by when, amounts, dates. ${zh ? '请用中文回答。' : 'Use English.'}`;
const MOST_LINES = 12;

// ---- what was asked ---------------------------------------------------------------------
const PICTURE = '(?:picture|photo|photograph|image)';
const SEEN = `(?:${PICTURE}|menu|sign|label|receipt|poster|notice|ticket)`;     // "this letter", "this recipe" can be one the model has just written
const DONE = new RegExp(`^(?:(?:please|ok|okay|i'?m|i am|can you|you can)[\\s,]+)*(?:(?:close|forget|remove|delete|clear|discard|throw away|get rid of)(?: about)? (?:the|this|that|my) ${PICTURE}|(?:done|finished) with (?:the|this|that|my) ${PICTURE})(?:[\\s,]+(?:now|please))*$`, 'i');
// Only while a picture is held: shorter ways to say it, and what speech recognition makes of them ("forget the big joke")
const DONE_HELD = /^(?:(?:please|ok|okay)[\s,]+)*(?:forget(?: about)?(?: (?:it|this|that|the)(?: \w+){0,2})?|(?:i'?m |i am )?(?:done|finished) with (?:it|this|that)|no more pictures?)(?:[\s,]+(?:now|please))*$/i;
// "Forget the timer", "forget my locker code": not the picture, and not something this feature can forget
const OTHER_THING = /^(?:(?:please|ok|okay)[\s,]+)*forget(?: about)? (?:the|my|this|that)(?: [\w'-]+){0,2} (?:timers?|countdown|alarms?|(?:check)?lists?|notes?|codes?|passwords?|meetings?|appointments?|reminders?|quiz(?:zes)?|tests?|apps?|games?|translations?|interpreter)(?:[\s,]+(?:now|please))*$/i;
const ZH_OTHER_THING = /^(?:请|請)?(?:忘掉|忘了|忘记|忘記)(?!(?:图片|圖片|照片)).{0,8}(?:计时器?|計時器?|闹钟|鬧鐘|清单|清單|列表|笔记|筆記|密码|密碼|会议|會議|预约|預約|提醒|测验|測驗|测试|測試|问答|問答|应用|應用|游戏|遊戲|翻译|翻譯|口译|口譯)(?:吧|了)*$/u;
const ZH_DONE_HELD = /^(?:请|請)?(?:忘掉|忘了|忘记|忘記)(?:它|这个|這個|那个|那個|吧|了)*$/u;
// Being wrong is dangerous here: a stronger reminder. Every other answer still has the ordinary one.
const RISK = /allerg|intoleran|gluten|coeliac|celiac|\bnuts?\b|peanut|medic(?:ine|ation)|\bdos(?:e|age)|tablets?\b|\bpills?\b|pregnan|过敏|過敏|吃药|吃藥|药|藥|剂量|劑量|怀孕|懷孕/iu;
const TAKE = new RegExp(`^(?:(?:please|ok|okay|hey|can you|could you|i want to|let me)[\\s,]+)*take (?:a|another|a new) ${PICTURE}(?: of (?:this|that|it))?(?:[\\s,]+please)?$`, 'i');
const LOOK_AT = new RegExp('^(?:(?:please|ok|okay|hey|can you|could you)[\\s,]+)*(?:'
  + `look at this(?: (?:${SEEN}|letter|bill))?|(?:read|translate) this ${SEEN}(?: (?:for|to) me| (?:in)?to [a-z]+)?|what does this(?: ${SEEN})? say|what am i looking at|what do you see)(?:[\\s,]+please)?$`, 'i');
const ZH_PICTURE = '(?:图片|圖片|照片|相片|图|圖)', ZH_WHICH = '(?:这张|這張|那张|那張|这个|這個|刚才的|剛才的)?';
const ZH_DONE = new RegExp(`^(?:请|請|帮我|幫我)*(?:(?:忘掉|忘记|忘記|关掉|關掉|关闭|關閉|删除|刪除|删掉|刪掉|清除|不要)${ZH_WHICH}${ZH_PICTURE}|把${ZH_WHICH}${ZH_PICTURE}(?:忘掉|忘了|关掉|關掉|关闭|關閉|删除|刪除|删掉|刪掉|删了|刪了))(?:了|吧)?$`, 'u');
const ZH_TAKE = /^(?:请|請|帮我|幫我|我要|我想)*(?:再)?拍(?:一)?[张張个個]?(?:新的?)?(?:照片|相片|照)$/u;
const ZH_LOOK_AT = /^(?:请|請|帮我|幫我)*(?:(?:看看?|看一下|读一下|讀一下|念一下)[这這](?:个|個|张|張|封|份)?(?:信|菜单|菜單|标签|標籤|牌子|通知|账单|帳單|图片|圖片|照片)?|[这這](?:上面|里面|裡面)?写(?:的是|了|着|著)?什么|[这這](?:上面|裡面)?寫(?:的是|了|著)?什麼|我在看什[么麼]|你看[到见見]了?什[么麼]|把[这這](?:个|個|张|張|份)?(?:菜单|菜單|牌子|标牌|標牌|标签|標籤|海报|海報|收据|收據|图片|圖片|照片)(?:上的字)?(?:翻译|翻譯|译|譯)成.{1,6})$/u;

const plain = (text) => String(text ?? '').replace(/[’‘]/g, "'").trim().replace(/[.!?。！？\s]+$/u, '');
/** What a sentence asks for, whole sentences only: 'done' (forget the picture), 'take' (a new one), 'look' (at this), or ''. */
export function photoRequest(text) {
  const s = plain(text);
  if (DONE.test(s) || ZH_DONE.test(s)) return 'done';
  if (TAKE.test(s) || ZH_TAKE.test(s)) return 'take';
  return LOOK_AT.test(s) || ZH_LOOK_AT.test(s) ? 'look' : '';
}

/** "Forget it", said now: 'done' (the picture is forgotten), 'other' (something this cannot forget, while a picture is held), or ''.
 *  Also for a sentence said with a step on the display (steps.mjs): the model would only say that it did. */
export function forgetsNow(text) {
  if (photoRequest(text) === 'done') return 'done';
  const s = plain(text);
  if (!held) return '';
  return OTHER_THING.test(s) || ZH_OTHER_THING.test(s) ? 'other' : DONE_HELD.test(s) || ZH_DONE_HELD.test(s) ? 'done' : '';
}

const THING = '(?:pictures?|photos?|photographs?|images?|menus?|signs?|labels?|letters?|pages?|receipts?|notices?|tickets?|posters?|dish(?:es)?|lines?|bills?|recipes?)';
const NO_VERB = "(?!(?:is|are|was|were|has|had|have|will|can|does|did|needs?|costs?)(?:n't)?\\b)[\\w'-]+";      // "this lunch menu", not "that is my ticket"
const pointing = (thing) => new RegExp(`^(?:(?:the|all|everything|what|what's|what is)(?: ${NO_VERB}){0,3} (?:of|on|in|from) )?(the|this|that|these|those)(?: (?:whole|entire|first|second|third|last|next|top|bottom))?(?: ${NO_VERB})? ${thing}(?: here| (?:for|to) me)*$`, 'i');
const POINTS = pointing(THING);
const ZH_LONG = '(?:图片|圖片|照片|相片|菜单|菜單|牌子|标牌|標牌|标签|標籤|收据|收據|小票|通知|海报|海報|账单|賬單|帳單|菜谱|菜譜|食谱|食譜|信)', ZH_NTH = '(?:第[一二三四五六七八九十\\d]+(?:个|個|道|条|條)?(?:页|頁|行|菜)|最后一行|最後一行)';
const ZH_ON_IT = '(?:(?:上|里|裡|裏|中)(?:面|边|邊)?)?的?(?:文字|字|内容|內容)?';
const ZH_ONE = '一?(?:个|個|张|張|份|封|块|塊|条|條|道|些|幅|本|篇|段|种|種|台|臺|盒|瓶|包|页|頁|章)';
const zhPointing = (thing) => new RegExp(`^(?:([这這那])(?:${ZH_ONE}|一)?(?:${thing}|[图圖票菜页頁行])(?:(?:上|里|裡|裏)?(?:面)?的?${ZH_NTH})?|${thing}|${ZH_NTH})${ZH_ON_IT}$`, 'u');
const ZH_POINTS = zhPointing(ZH_LONG);
/** Words that only point at something seen: 'this' ("this menu", 这张菜单), 'the' ("the first line", 第一行), or ''. */
export function pointsAt(text) {
  const s = plain(text).replace(/\s+/g, ' '), m = s.match(POINTS) ?? s.match(ZH_POINTS);
  if (!m) return '';
  // "the bill" is what one says to a waiter, "this bill" is on paper
  return m[1] && !/^the$/i.test(m[1]) ? 'this' : /(?:\bbills?|[账賬帳][单單])$/iu.test(s) ? '' : 'the';
}

// Only while a picture is held: without one, "this email" or "these words" can be what the model has just written.
const HELD = pointing('(?:warnings?|forms?|e-?mails?|screens?|displays?|instructions?|manuals?|leaflets?|box(?:es)?|packag(?:e|es|ing)|packets?|bottles?|documents?|articles?|texts?|chapters?|paragraphs?|words?|notes?|cards?|machines?|ingredients?|meals?|paintings?)');
const ZH_HELD = zhPointing('(?:警告|警示|表格|邮件|郵件|电邮|電郵|屏幕|螢幕|说明书|說明書|说明|說明|包装|包裝|盒子|瓶子|文件|文章|课文|課文|卡片|机器|機器|售票机|售票機|材料|食材|配料)');
const YOU_SEE = /^(?:what(?:ever)?|everything|all)(?: that)? (?:(?:you|i|we)(?: can)? see|i(?:'m| am) looking at)(?: here| now)?$/i;
// "This weekend", "that trip", "this conversation" are not in the picture
const NOT_IN_IT = /\b(?:times?|days?|weeks?|weekends?|months?|years?|mornings?|afternoons?|evenings?|nights?|(?:mon|tues|wednes|thurs|fri|satur|sun)days?|summer|winter|spring|autumn|season|semester|christmas|easter|birthdays?|holidays?|vacations?|trips?|journeys?|tours?|visits?|flights?|hikes?|camping|picnics?|part(?:y|ies)|weddings?|meetings?|events?|interviews?|exams?|concerts?|festivals?|races?|class(?:es)?|courses?|lessons?|projects?|moves?|conversations?|chats?|topics?|subjects?|answers?|ways?|ones?)\b/i;
const ZH_NOT_IN_IT = '(?:周末|週末|星期|礼拜|禮拜|[周週天年]|月(?![饼餅])|早上|上午|下午|晚上|时间|時間|时候|時候|季|节日|節日|圣诞|聖誕|春节|春節|生日|假期|旅行|旅程|旅途|出差|航班|露营|露營|野餐|聚会|聚會|派对|派對|婚礼|婚禮|会议|會議|活动|活動|面试|面試|考试|考試|项目|項目|搬家|对话|對話|聊天|话题|話題|主题|主題|回答|答案)';
const ZH_THIS = new RegExp(`^[这這那]${ZH_ONE}(?!${ZH_NOT_IN_IT}).*(?<!${ZH_NOT_IN_IT})$`, 'u');
const start = (s) => s.split(/ (?:for|to|on|in|at|from|with|about|of|by) /i)[0];       // "this recipe for the weekend" is about the recipe
/** Asked while a picture is held: does a subject point at what is in it ("this meal", "what you see", 这篇文章)? */
export function pointsAtPicture(text) {
  const s = plain(text).replace(/\s+/g, ' ');
  if (pointsAt(s) || HELD.test(s) || ZH_HELD.test(s) || YOU_SEE.test(s)) return true;
  if (/[:：]/u.test(s)) return false;                                      // "these words: cat, dog"
  return /^(?:this|that|these|those) \p{L}/iu.test(s) ? !NOT_IN_IT.test(start(s)) : ZH_THIS.test(s);
}
/** The same for "translate ...", where the words can also be a sentence to say ("this hurts", 这个多少钱). */
const A_VERB = /^(?:hurts?|works?|looks?|tastes?|feels?|sounds?|seems?|smells?|goes|go|means?|makes?|happens?|takes?|sucks|stinks|helps?|fits?|stops?|starts?|broke|came|must|should|would|could|may|might|isn|won|don|please|too|again|here|there)$/i;
export function translatesPicture(text) {
  const s = plain(text).replace(/\s+/g, ' ');
  if (pointsAt(s) || HELD.test(s) || ZH_HELD.test(s)) return true;
  return new RegExp(`^(?:this|that|these|those)(?: ${NO_VERB}){1,2}(?: here| (?:for|to) me)*$`, 'i').test(s) && !NOT_IN_IT.test(s) && !s.split(' ').slice(1).some((w) => A_VERB.test(w));
}

/** The lines of the first look out of the model's reply, without marks, repeats and chatter. */
export function readLook(reply) {
  let lines = tidyForGlasses(reply).split('\n').map((l) => l.replace(/^\s*(?:[-*•·–]\s+|(?:first line|line \d)\s*[:：]\s*)/iu, '').trim()).filter(Boolean);
  if (lines.length > 1 && /^(?:here|sure|okay|ok|certainly|当然|好的)\b.*[:：]$/iu.test(lines[0])) lines = lines.slice(1);
  const numbered = /^\(?\d{1,2}[.)、]\s*(?=\S)/u;                          // only when every line has a number: "3. March" is a date
  if (lines.length > 1 && lines.every((l, i) => Number(l.match(/^\(?(\d{1,2})[.)、]\s/u)?.[1]) === i + 1)) lines = lines.map((l) => l.replace(numbered, ''));
  return [...new Set(lines)].slice(0, MOST_LINES).map((l) => { const c = [...l]; return c.length > 160 ? `${c.slice(0, 157).join('').trimEnd()}...` : l; });
}

// ---- the picture -------------------------------------------------------------------------
let held = null;                           // { id, picture (a data: address), turns: [{ q, a }], gone, asked: AbortControllers }
let made = 0, forgotten = 0;
function forget() { held?.gone.abort(); held = null; forgotten++; }     // a request that has it, or waits to send it, is called off

/** Is there a picture in use? For the other features: "this" can then be what is in it. */
export const pictureHeld = () => Boolean(held);

/** Which language to look in when nothing was asked: that of the last question, else the phone's. */
function chineseFor(ctx, phone) {
  const last = ctx.talk().findLast((m) => m.role === 'user');
  return last ? isChinese(last.content) : /^zh\b/i.test(String(phone ?? ''));
}
const codeOf = (ctx, zh) => (zh ? (ctx.cfg.chinese === 'traditional' ? 'zh-Hant' : 'zh') : 'en');
const isPrivate = ({ provider, llmUrl }) => !provider.cloud && isLocalUrl(llmUrl);

/** Why no picture can be taken now, in words for the person, or ''. Throws when the model server does not answer. */
async function whyNot(ctx, zh) {
  const t = words(zh);
  if (!isPrivate(ctx.cfg)) return t.cloud;
  const { can, model, other } = await ctx.cfg.provider.sees();
  return can !== false ? '' : other ? t.other(model, other) : t.none(model, suggestModel().name);
}

/** The model server's own words for "no pictures" become ours, and the picture goes: kept, it would
 *  fail every question after it. Any other trouble (no room, a model that is gone) keeps its own words. */
const CANNOT_SEE = /(?:\bnot\b|n't|\bcannot|\bwithout)[^.]{0,30}\b(?:images?|vision|multi-?modal)\b|\b(?:images?|vision|multi-?modal)\b[^.]{0,30}(?:not supported|unsupported|not available)|\bmmproj\b/i;
function explain(e, zh, now) {
  if (e.code || /context|token/i.test(e.message) || !CANNOT_SEE.test(e.message)) return e;
  if (held === now) forget();
  return new Error(words(zh).blind);
}
/** Asks about the picture held: ask({ picture, unless }) hands both to ctx.write. Answers { raw, now }, or
 *  { reply } when that was not to be. Also for another feature ("quiz me on this page"), with check:
 *  the reminder to put under what comes out. */
export async function withPicture(ctx, ask) {
  const t = words(ctx.zh), now = held;
  if (!now) return { reply: await ctx.script(t.take) };                    // forgotten since match() looked
  if (!isPrivate(ctx.cfg)) { forget(); return { reply: t.cloud }; }
  now.asked.abort();                                                       // the first look makes way
  ctx.stay(AT_LEAST_MS);
  try {
    const raw = await ask({ picture: now.picture, unless: now.gone.signal });
    if (held === now) ctx.stay(AT_LEAST_MS);                               // not after Reset: what it forgot stays forgotten
    return { raw, now, check: await ctx.script(ctx.cfg.workIq ? t.checkIq : t.check) };
  } catch (e) {
    if (now.gone.signal.aborted) return { reply: t.done };                 // forgotten, or another one taken, meanwhile
    throw explain(e, ctx.zh, now);
  }
}
/** While Work IQ is on, the conversation goes along with questions that may look things up at
 *  Microsoft: what was read in a picture stays out of it. */
const keepInTalk = (ctx, q, a, now, note) => { if (!ctx.cfg.workIq) ctx.keepInTalk(q, a, { id: now.id, turn: now.turns.at(-1), note }); };
/** For "tell me more" after an answer from a picture: that picture and the questions about it up to this one, or
 *  null when it is not in use any more. seen: what keepInTalk noted: { id, turn, note }. */
export function pictureAgain(seen) {
  if (!held || held.id !== seen?.id) return null;
  held.asked.abort();
  const upTo = held.turns.slice(0, held.turns.indexOf(seen.turn) + 1), turns = (upTo.length ? upTo : [seen.turn]).slice(-TURNS);
  return { rules: PHOTO_RULES, picture: held.picture, gone: held.gone.signal, history: turns.flatMap(({ q, a }) => [{ role: 'user', content: q }, { role: 'assistant', content: a }]) };
}
export const noMoreOf = (zh) => words(zh).noMore;
const LOOKS = new Set();                   // how the first look asks: the wearer has asked nothing by that
/** Has the wearer asked something already? The first look at the picture in use is in the conversation too, and does not count. */
export const askedBefore = (talk) => talk.some((m) => m.role === 'user' && !(held && LOOKS.has(m.content)));

// What goes wrong here is answered, not thrown: a thrown error's words go to the log, and a model
// server's words can repeat what is in the picture.
const answering = (fn) => async (ctx, asked) => { try { return await fn(ctx, asked); } catch (e) { return { error: e.message }; } };

const phone = {
  /** Asked when the page opens and before a picture is sent: can the model in use see? */
  'GET photo-ready': answering(async (ctx, { query }) => {
    const zh = query.get('page') ? /^zh\b/i.test(query.get('lang') ?? '') : chineseFor(ctx, query.get('lang'));      // page: for the note on the phone, in the language of its page
    return { why: await ctx.script(await whyNot(ctx, zh)), lang: codeOf(ctx, zh) };
  }),
  /** Which picture is held now: the page shows it only for as long as that is so. */
  'GET photo': async () => ({ id: held?.id ?? 0 }),
  'POST photo': answering(async (ctx, { body }) => {
    const zh = chineseFor(ctx, body?.lang), t = words(zh), era = forgotten;
    const picture = String(body?.picture ?? '');
    if (!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(picture)) return { error: await ctx.script(t.odd) };
    const why = await whyNot(ctx, zh);
    if (why) return { error: await ctx.script(why) };
    if (era !== forgotten) return { error: await ctx.script(t.gone) };     // Reset, or another model was chosen, meanwhile
    held?.gone.abort();                                                    // the one before it
    held = { id: made = Math.max(made + 1, Date.now()), picture, turns: [], gone: new AbortController(), asked: new AbortController() };
    for (const f of ctx.features ?? []) if (f.name !== 'photo') f.passed?.();   // "forget it" is about the picture now, not about a note shown before
    ctx.stay(AT_LEAST_MS);
    return { id: held.id };
  }),
  /** The first look: what it is and what matters. A question asked meanwhile ends it. */
  'GET photo-read': answering(async (ctx, { query }) => {
    const now = held, zh = chineseFor(ctx, query.get('lang'));
    if (!now || now.id !== Number(query.get('id')) || now.asked.signal.aborted) return { lines: [] };
    const called = AbortSignal.any([now.gone.signal, now.asked.signal]);
    let raw;
    try {
      raw = await ctx.write({ system: PHOTO_RULES, want: LOOK(zh), picture: now.picture, most: 1024, unless: called,
        enough: (sofar) => sofar.split('\n').slice(0, -1).filter((l) => l.trim()).length >= MOST_LINES });
    } catch (e) { return called.aborted ? { lines: [] } : { lines: [], why: explain(e, zh, now).message, gone: held !== now }; }   // a question can still be asked, unless the model cannot see
    const lines = readLook(raw);
    if (called.aborted || !lines.length) return { lines: [] };
    now.turns.push({ q: words(zh).what, a: lines.join('\n') });
    const what = await ctx.script(words(zh).what);
    LOOKS.add(what);
    keepInTalk(ctx, what, lines.join('\n'), now, words(zh).check);
    ctx.stay(AT_LEAST_MS);
    return { lines, check: await ctx.script(words(zh).check), mark: ctx.cfg.workIq ? withSource(zh ? '字' : 'x', null, true).split('\n').at(-1) : '' };
  }),
  'POST photo-done': async (ctx, { body }) => { if (held && (!body?.id || body.id === held.id)) forget(); return {}; },
};

export default {
  name: 'photo',
  group: 'ask',
  says: [{ en: 'What does this say?', zh: '这上面写了什么？', command: true, about: { en: 'Take a picture with the phone. It stays with your own computer.', zh: '用手机拍一张图片，只交给你自己的电脑。' } }, { en: 'Forget the picture', zh: '忘掉这张图片', command: true, about: { en: 'Questions are no longer about it.', zh: '之后的问题就和它无关了。' } }],
  ready: (ctx) => isPrivate(ctx.cfg),
  held: (ctx) => (held ? { en: 'In memory: the picture you asked about.', zh: '暂存中：你问过的那张图片。', memory: true, gone: { en: 'The picture is gone too.', zh: '图片也清除了。' },
    questions: ctx?.cfg?.workIq ? held.turns.length : 0 } : null),         // otherwise they are in the conversation, and counted there
  last: true,                              // with a picture held it wants every question, so the others are asked first
  forget,
  match(text) {
    const what = photoRequest(text), gone = forgetsNow(text);
    if (gone || what === 'take') return { do: gone || what };
    if (held) return { do: 'ask' };
    return what ? { do: 'take' } : null;
  },
  async run(asked, ctx) {
    const t = words(ctx.zh);
    if (asked.do === 'done') { const had = held; forget(); return { reply: had ? t.done : t.noPicture, tool: { kind: 'photo', do: 'gone', text: await ctx.script(had ? t.done : t.noPicture) } }; }
    if (asked.do === 'take') return { reply: (await whyNot(ctx, ctx.zh)) || (ctx.lang === 'zh-Hant' ? inTaiwan(t.take) : t.take) };
    if (asked.do === 'other') return { reply: t.stillHeld };
    const { reply: not, raw, now } = await withPicture(ctx, (it) => ctx.write({ system: PHOTO_RULES, want: ctx.text, most: 1024, show: true, ...it,
      history: held.turns.slice(-TURNS).flatMap(({ q, a }) => [{ role: 'user', content: q }, { role: 'assistant', content: a }]) }));
    if (not) return { reply: not };
    const reply = tidyForGlasses(raw).trim(), note = RISK.test(ctx.text) ? t.risk : t.from;
    if (reply && held === now) {                                           // not after Reset: what it forgot stays forgotten
      now.turns.push({ q: ctx.text, a: reply });
      keepInTalk(ctx, ctx.text, reply, now, note);
    }
    return { reply: `${reply ? `${reply}\n${note}\n${t.leave}` : t.empty}${ctx.mark ? `\n${ctx.mark}` : ''}` };
  },
  phone,
};
