// Practice before it is real: "let me practise asking for a raise". The model plays the other
// person, the wearer answers out loud, and after five turns gets one thing that worked and one
// to try. And "help me decide about the job offer": short questions, and at the end the wearer's
// own words for and against.
//
// The conversation lives in the page on the phone (glasses/practice.js, glasses/decide.js), which
// sends along what the model needs for its next line: nothing is remembered or written down here.
// Deciding needs no model at all, so what is said there never leaves this computer.
import { isChinese, hasSpeech } from '../lib.mjs';
import { LANGUAGES } from './cards.mjs';
import { number } from './basics.mjs';
import { settingsChanged } from './said.mjs';
import { heardWords } from './interpreter.mjs';

export const TURNS = 5;
const MAX_SOUND = 32000 * 31;               // 30 seconds of 16 kHz 16-bit sound, and a little
const tidy = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/^[\s,.:：，。;-]+|[\s,.:：，。!！?？;-]+$/gu, '').trim();
const some = (s, most) => [...(typeof s === 'string' ? s : '')].slice(0, most).join('').trim();
const big = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---- what is asked for ----------------------------------------------------------------
// Narrow: "let me practise my Spanish", "practise the piano" and "how do I practise asking for a
// raise" are not for this. What is practised has to be something one says to somebody.
const LEAD = String.raw`^(?:(?:hey|ok|okay|please|so|well)[\s,]+)*`;
const WISH = String.raw`(?:let me|let's|let us|help me(?: to)?|i(?:'d| would) like to|i want to|i need to|i have to|i(?:'ve| have) got to|can (?:i|we|you help me)|could (?:i|we|you help me)|may i)`;
const TALKS = String.raw`(?:ask|tell|say|talk|speak|negotiat|order|introduc|invit|apologi[sz]|refus|declin|turn(?=ing down)|break(?=ing up)|quitt|resign|complain|explain|pitch|sell|interview|confront|congratulat|fir(?=ing (?:my|an?|the|some))|admit|call|flirt|return|cancel+|request|convinc|persuad|disagree|thank|propos|mak(?=ing (?:an? )?(?:complaint|small talk|conversation|apology|phone|call|request|offer))|giv(?=ing (?:notice|feedback|bad news|criticism|(?:my|the|a) \w+ (?:feedback|bad news)))|hav(?=ing (?:an? |the |that )?(?:\w+ ){0,2}(?:conversation|talk|chat))|set(?=ting boundaries)|stand(?=ing up)|com(?=ing out)|check(?=ing in(?:to| at)))\w*ing\b`;
const MEETS = String.raw`(?:interview|conversation|small talk|negotiation|phone call|difficult call|talk with|talk to|chat with|chat to|meeting with|apology|complaint|first date|sales pitch|sales call|performance review|salary review|argument with|discussion with)`;
// Speaking to a room is another feature; the rest is a skill, or no talk at all.
const NOT_THIS = new RegExp([String.raw`\b(?:speech|presentation|slides|script|toast|my lines|audition|asking (?:good |better )?questions|tongue twisters|(?:conversation )?(?:starters|tips|topics|ideas|techniques))\b`,
  String.raw`^telling (?:the )?time\b`, String.raw`\b(?:jokes?|stories|functions?|methods|serves?|volleys|baseball|softball|curve ?balls?|fractions|decimals|numbers|vowels)\b`, String.raw`\bsaying (?:the )?(?:letters?|words?|sounds?|alphabet)\b`,
  `\\b(?:in|speaking|talking) (?:${LANGUAGES})\\b`, `^(?:an? |my )?(?:${LANGUAGES}) `].join('|'), 'i');

function rolePlay(s) {
  const mock = s.match(new RegExp(`${LEAD}(?:${WISH} (?:do|have|try) |(?:(?:can|could|will|would) you )?(?:please )?(?:give me|do|run|hold) )an? (?:mock|practi[cs]e) (?:job )?(interview)(.*)$`, 'i'))
    ?? s.match(new RegExp(`${LEAD}(?:can you |could you |will you )?(interview) me( (?:for|as) .+)$`, 'i'));
  if (mock) return big(tidy(`a job interview${mock[2].replace(/^\s*with me/i, '')}`));
  const play = s.match(new RegExp(`${LEAD}(?:(?:can|could|will|would) you )?(?:please )?(pretend (?:to be|you(?:'re| are))|play|act (?:as|like)) ((my|an?|the) ${KNOWN})(?:,? (?:and|while|so that|so|when) (?:i |let me )(?:can )?(.+))?$`, 'i'));
  // "play the police" is a song: without "while I ..." it takes "my boss", or "pretend"
  if (play && (play[4] || /my/i.test(play[3]) || /^pretend/i.test(play[1]))) return `Talking to ${play[2]}${play[4] ? `: I ${tidy(play[4])}` : ''}`;
  const m = s.match(new RegExp(`${LEAD}(?:(${WISH}) )?(?:practi[cs]e|rehearse|role[- ]?play)(?: with (?:me|you))?(?: (?:for|by))? (.+)$`, 'i'));
  if (!m) return null;
  const about = tidy(m[2].replace(/,? with (?:me|you)$/i, ''));
  if (NOT_THIS.test(about) || (!m[1] && /\bquestions\b/i.test(about))) return null;
  if (new RegExp(`^(?:how to |what to )?${TALKS}`, 'i').test(about)) return big(about);
  if (/^(?:how to|what to) (?:ask|tell|say|talk|speak|negotiate|apologi[sz]e|refuse|complain|introduce|invite|resign|quit)\b/i.test(about)) return big(about);
  if (new RegExp(`^(?:(?:an?|my|the|this|that|some|our) )?(?:[\\w'-]+ ){0,3}?${MEETS}\\b`, 'i').test(about)) return big(about);
  return null;
}

// "help me decide what to cook" wants ideas, not a list of reasons; "decide by Friday" and "decide
// on a name" ask for something else again
const OTHER = /^(?:(?:what|which|who|whom|whose|when|where|how|why|by|for|later|now|soon|today|tonight|tomorrow|together|quickly|first|as|before|after)\b|on an? )/i;
const WHETHER = /^(?:whether|if)(?: or not)? (?=(?:to|i|we|my|our|it|this|that|the|he|she|they)\b)/i;
/** What is to be decided: { topic, options: [] or [one, other] }, or null. */
function decision(s) {
  const m = s.match(new RegExp(`${LEAD}(?:(?:(?:can|could|will|would) you )?(?:please )?(help me)(?: to| with)?|i need (?:some )?help(?: to| with)?|let me|let's) (?:(decide|deciding|make up my mind)|(?:(?:make|making|think through) )?(?:a|my|this|the)(?: (?:big|hard|difficult|tough|important))? decision)(?: (.+))?$`, 'i'));
  if (!m) return null;
  const [, help, decide, rest = ''] = m;
  if (!rest && !help) return null;                                         // "let me decide"
  if (rest && !decide && !/^(?:about|on|over|regarding|between|whether|if|to)\b/i.test(rest)) return null;     // "a decision tree"
  if (OTHER.test(rest) || (/^(?:whether|if)\b/i.test(rest) && !WHETHER.test(rest))) return null;
  let about = tidy(rest.replace(/^(?:about|on|over|regarding)\s+/i, ''));
  if (OTHER.test(about)) return null;
  const between = about.match(/^between (.+?) (?:and|or) (.+)$/i);
  about = about.replace(WHETHER, '').replace(/^(?:to|i should|should i)\s+/i, '').replace(/\s+or not$/i, '');
  const either = between ?? about.match(/^(.+?)[,]? or (?:to |should i |i should )?(.+)$/i);
  if (either && !/ or /i.test(either[2])) return { topic: '', options: [big(some(tidy(either[1]), 60)), big(some(tidy(either[2]), 60))] };
  return { topic: big(some(about.replace(/^between\s+/i, ''), 120)), options: [] };
}

const ZH_WHO = '(?:我的?)?(?:一个|一個|新|女|男)?(?:老板|老闆|上司|经理|經理|主管|领导|領導|房东|房東|邻居|鄰居|妈妈?|媽媽?|母亲|母親|爸爸?|父亲|父親|父母|爸妈|爸媽|老师|老師|医生|醫生|同事|朋友|客户|客戶|顾客|顧客|老婆|老公|妻子|丈夫|儿子|兒子|女儿|女兒|孩子|哥哥?|姐姐?|弟弟?|妹妹?|室友|同学|同學|教授|律师|律師|店员|店員|服务员|服務員|警察|银行|銀行|公司|家人|亲戚|親戚|别人|別人|陌生人|对方|對方|喜欢的人|喜歡的人|面试官|面試官|他|她|人)';
function zhAsked(s) {
  s = s.replace(/^(?:请|請|麻烦|麻煩|你好|好|能不能|可以|可不可以|你能|你可以)*[，, ]*/u, '');
  const decide = s.match(/^(?:你)?(?:帮|幫|陪)我(?:做个|做個|做一个|做一個)?(?:决定|決定|想清楚)(?:一下)?[，,：: ]*(.*)$/u);
  if (decide) {
    const about = tidy(decide[1]);
    if (/什么|什麼|哪|怎么|怎麼|谁|誰|几|幾/u.test(about)) return null;
    const both = about.match(/^(?:是|要)?(.+?)(?:还是|還是)(.+)$/u);
    if (both) return { kind: 'decide', topic: '', options: [some(tidy(both[1]), 30), some(tidy(both[2]), 30)] };
    return { kind: 'decide', topic: some(about, 60), options: [] };
  }
  const m = s.match(/^(?:(?:帮|幫|陪|让|讓)我|我想|我要|我们来|我們來|来|來)?(?:练习|練習|练一下|練一下|练练|練練|排练|排練|模拟|模擬|演练|演練)(?:一下|一次)?(?:怎么|怎麼|如何)?(.+)$/u);
  if (!m) return null;
  const about = tidy(m[1]);
  if (/游戏|遊戲|推荐|推薦|演讲|演講|报告|報告|发音|發音|口语|口語/u.test(about)) return null;
  if (!new RegExp(`^(?:和|跟|向|对|對|同|给|給)${ZH_WHO}.{0,10}(?:说|說|谈|談|聊|讲|講|提|道歉|要|请|請|解释|解釋|开口|開口|借|问|問|表白|求婚|打电话|打電話)|面试|面試|谈判|談判|道歉|辞职|辭職|加薪|涨工资|漲工資|请假|請假|退货|退貨|退款|投诉|投訴|点餐|點餐|点菜|點菜|相亲|相親|约会|約會|拒绝|拒絕|自我介绍|自我介紹`, 'u').test(about)) return null;
  return { kind: 'practice', about: some(about, 60) };
}

/** A sentence that says a choice is hard, without asking for the helper: what to say to get it, to be offered with a tap. */
export function decideOffer(text) {
  const s = String(text ?? '').replace(/’/g, "'").replace(/\s+/g, ' ').trim().replace(/[.!?\s]+$/, '');
  const about = s.match(/^(?:i (?:can't|cannot|can not) decide|i (?:need|have) to decide)((?: (?:about|between|whether|if|on)) .+)$/i)?.[1];
  return about && s.length <= 200 ? [{ say: `Help me decide${about}` }] : [];
}

/** What a sentence asks this feature for, or null:
 *  { kind: 'practice', about } | { kind: 'decide', topic, options } */
export function practiceRequest(text) {
  const s = String(text ?? '').replace(/’/g, "'").replace(/\s+/g, ' ').trim().replace(/[.!?。！？\s]+$/u, '').replace(/,? please$/i, '');
  if (!s || s.length > 300) return null;
  if (isChinese(s)) return zhAsked(s);
  const about = rolePlay(s);
  if (about) return { kind: 'practice', about: some(about, 120) };
  const what = decision(s);
  return what ? { kind: 'decide', ...what } : null;
}

// ---- who the other person is ------------------------------------------------------------
// [what is in the request, the name on the display, for the model, the first line]. The first line
// is ours and not the model's, so that a practice starts at once and always sensibly.
const HELLO = 'Hi. You wanted to talk to me?', SHOP = 'Hello. How can I help you?';
const PEOPLE = [
  [/\binterview/i, 'The interviewer', 'the interviewer', 'Thanks for coming in. Tell me a little about yourself.'],
  [/\b(?:raise|promotion|pay rise|salary|resign|quitt?|notice|day off|time off|sick leave|performance review)/i, 'Your boss', "the user's boss", 'Come in. You wanted to see me?'],
  [/\b(?:refund|return|complain|receipt|exchange|broken|shop|store)/i, 'The shop assistant', 'a shop assistant', SHOP],
  [/\b(?:order|restaurant|coffee|table for|food|pizza)/i, 'The waiter', 'the waiter in a restaurant', 'Good evening. What can I get you?'],
  [/\b(?:hotel|check(?:ing)? in|reservation|booking|appointment)/i, 'The receptionist', 'a receptionist', SHOP],
  [/\b(?:rent|deposit|lease|moving out)\b/i, 'Your landlord', "the user's landlord", HELLO],
  [/\b(?:on a date|first date|out for|asking (?:her|him|them|someone|somebody|a girl|a boy|a guy|my crush) out|flirt)/i, 'Your date', 'somebody the user likes', 'Hey, good to see you! How are you?'],
  [/\b(?:pitch|sell|sales|investor|customer|client)/i, 'The customer', 'a busy customer', 'I have five minutes. What is this about?'],
  [/\b(?:small talk|introduc|stranger|party|network)/i, 'Someone new', 'somebody the user has just met at a party', "Hi, I don't think we have met. How are you?"],
];
const KNOWN = String.raw`(?:big |new |old |ex-?|little |older |younger |best |step-?|grand)?(?:boss|manager|supervisor|team ?lead|landlord|landlady|neighbou?rs?|mother|mum|mom|father|dad|parents|brother|sister|son|daughter|wife|husband|partner|girlfriend|boyfriend|girl|boy|friends?|room-?mate|flat-?mate|house-?mate|colleague|co-?worker|employee|team|teacher|professor|tutor|coach|doctor|dentist|nurse|therapist|client|customer|waiter|mother-in-law|father-in-law|aunt|uncle|cousin|kids?|child|teenager|ex|crush|lawyer|accountant|bank|police|officer|principal|babysitter|cleaner|builder|plumber|mechanic)`;
const FIRST = [[/boss|manager|supervisor|lead/i, 'Come in. You wanted to see me?'], [/doctor|dentist|nurse|therapist/i, 'Hello. What brings you in today?'], [/client|customer/i, 'I have five minutes. What is this about?'], [/bank|lawyer|mechanic|accountant|police|officer|waiter/i, SHOP]];
const ZH_HELLO = '你好，你找我有事吗？';
const ZH_PEOPLE = [
  [/面试|面試/u, '面试官', '欢迎。请先简单介绍一下你自己。'], [/老板|老闆/u, '老板', '请进。你找我有事吗？'], [/经理|經理/u, '经理', '请进。你找我有事吗？'], [/房东|房東/u, '房东', ZH_HELLO], [/邻居|鄰居/u, '邻居', ZH_HELLO],
  [/妈妈|媽媽|母亲|母親/u, '妈妈', '怎么了？你想跟我说什么？'], [/爸爸|父亲|父親/u, '爸爸', '怎么了？你想跟我说什么？'], [/父母|爸妈|爸媽/u, '父母', '怎么了？你想跟我们说什么？'], [/老师|老師/u, '老师', ZH_HELLO], [/医生|醫生/u, '医生', '你好，哪里不舒服？'],
  [/同事/u, '同事', '嗨，找我有事吗？'], [/朋友/u, '朋友', '嗨，怎么了？'], [/客户|客戶/u, '客户', '我有五分钟。你想谈什么？'], [/加薪|涨工资|漲工資|辞职|辭職|请假|請假/u, '老板', '请进。你找我有事吗？'],
  [/退货|退貨|退款|投诉|投訴/u, '店员', '你好，有什么可以帮你？'], [/点餐|點餐|点菜|點菜/u, '服务员', '您好，请问想点什么？'], [/约会|約會|相亲|相親|表白/u, '对方', '嗨，见到你真高兴！最近怎么样？'],
];
/** Who the wearer practises with: { who (on the display), role (for the model), opener }. */
export function otherPerson(about) {
  if (isChinese(about)) {
    const [, who, opener] = ZH_PEOPLE.find(([re]) => re.test(about)) ?? [, '对方', ZH_HELLO];
    return { who, role: who, opener };
  }
  const named = about.match(new RegExp(`\\b(?:my|our) (${KNOWN})\\b`, 'i')) ?? about.match(new RegExp(`\\b(?:ask|tell|call|talk|speak|say|apologi[sz]|explain|complain|introduc|confront|convinc|persuad)\\w*(?: \\w+){0,2}? (?:to |with )?(?:the|an?) (${KNOWN})\\b`, 'i'));
  if (named && !/\binterview/i.test(about)) {
    const name = named[1].toLowerCase(), mine = /\b(?:my|our) /i.test(named[0]);
    return { who: `${mine ? 'Your' : 'The'} ${name}`, role: mine ? `the user's ${name}` : `the ${name}`, opener: (FIRST.find(([re]) => re.test(name)) ?? [, HELLO])[1] };
  }
  const [, who, role, opener] = PEOPLE.find(([re]) => re.test(about)) ?? [, 'The other person', 'the person the user has to talk to', HELLO];
  return { who, role, opener };
}

// ---- the other person's next line --------------------------------------------------------
export function roleRules({ about, role, hard, last, zh }) {
  if (zh) return `这是一场对话练习。用户在练习：${about}。你扮演对方：${role}。用户扮演自己。每次回答都保持这个身份，针对用户刚说的话，用一两句口语回答，最多四十个字。`
    + `${hard ? '你很难被说服：提出反对，表示怀疑，追问理由，不要轻易让步。' : '你讲道理，但不会马上同意：先问一个问题，或者提出一个疑问。'}${last ? '这是你的最后一句话：说出你的决定，礼貌地结束谈话，不要再提问。' : ''}`
    + '你是真实的人，有自己的立场，不是助手。不要替用户说话，不要评价练习，不要写名字、动作或引号。请用中文回答。';
  return `This is a practice conversation. The user is practising: ${about}. You play the other person: ${role}. The user plays themselves.\n`
    + `Stay in that role in every reply. Answer what the user just said, in one or two short sentences of everyday speech, at most 30 words. `
    + `${hard ? 'You are hard to convince: push back, doubt what they say, ask for reasons, and do not give in easily.' : 'You are fair but not easily convinced: ask a question or raise one doubt before you agree to anything.'} `
    + `${last ? 'This is your last reply: say what you have decided and end the conversation politely, without a new question. ' : ''}`
    + 'You are a real person with wishes of your own, not an assistant or a helpdesk. Never speak for the user, never give advice about the practice, and write no names, stage directions or quotation marks.';
}
const LINE = 200, ZH_LINE = 90;             // characters of one line of the other person
/** The other person's words out of the model's reply: without names, stage directions and
 *  quotation marks, and no more of it than fits on the display. '' if nothing is left. */
export function readLine(reply, zh = false) {
  const first = String(reply ?? '').replace(/\*\*/g, '').replace(/\*[^*\n]{1,80}\*|\([^)\n]{1,80}\)|（[^）\n]{1,80}）|\[[^\]\n]{1,80}\]/g, ' ')
    .split('\n').map((l) => l.trim().replace(/^[\p{L}' ]{2,24}[:：]\s*/u, '').replace(/^["“”「『]+|["“”」』]+$/gu, '').replace(/\s+/g, ' ').trim()).find(Boolean) ?? '';
  const most = zh ? ZH_LINE : LINE;
  if ([...first].length <= most) return first;
  let out = '';
  for (const part of first.match(/[^.!?。！？]+[.!?。！？]*["”]?\s*/gu) ?? []) { if ([...(out + part)].length > most) break; out += part; }
  return out.trim() || `${[...first].slice(0, most - 3).join('').trimEnd()}...`;
}
const MORE = { en: ['Can you tell me a little more about that?', 'Why is that important to you?', 'I see. What exactly are you asking me for?'], zh: ['你能说得更具体一点吗？', '这对你来说为什么重要？', '我明白了。你具体想要我做什么？'] };
const BYE = { en: 'All right. Let me think about it, and we will talk again.', zh: '好的，让我考虑一下，我们再谈。' };

// ---- how it went ------------------------------------------------------------------------
// Worked out by code from what the wearer said, not left to the model: asked for advice, a small
// one gives the same empty praise every time, and praises things nobody said.
const HEDGES = ["i was wondering", "if that's okay", 'if that is okay', "i don't know", 'kind of', 'sort of', 'a little bit', 'i guess', 'i think', 'maybe', 'perhaps', 'possibly', 'probably', 'just', 'sorry'];
const ZH_HEDGES = ['不好意思', '对不起', '對不起', '可能', '也许', '也許', '好像', '大概', '那个', '那個', '我觉得', '我覺得'];
// "What kind of job", "I think about it" and "that room" (那个房间) are no hesitation.
const pattern = (word, zh) => (zh ? word + (/^那[个個]$/.test(word) ? '(?=[，,、…])' : '')
  : `${/^(?:kind|sort) of$/.test(word) ? "(?<!\\b(?:what|which|this|that|a|an|some|the|any|every|same|one|other|different|new|right|wrong|best|only|no|my|your|his|her|their)\\s)" : ''}(?<![\\w'])${word.replace(/'/g, "['’]")}(?![\\w'])${word === 'i think' ? '(?! (?:about|of)\\b)' : ''}`);
const count = (line, word, zh) => (line.match(new RegExp(pattern(word, zh), 'giu')) ?? []).length;
/** The hesitating words in what was said: [[word, how often], ...], most often first. "Sorry" is
 *  what one practises when one practises an apology. */
export function hedges(lines, about = '') {
  const zh = isChinese(lines.join(' ')), sorry = /apologi|sorry|道歉|对不起|對不起/i.test(about);
  return (zh ? ZH_HEDGES : HEDGES).filter((w) => !(sorry && /sorry|对不起|對不起|不好意思/.test(w))).map((w) => [w, lines.reduce((n, l) => n + count(l, w, zh), 0)]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
}
const NUMBERS = /\d|\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|percent|half|twice|double)\b|百分之|[二两兩三四五六七八九十百千万萬][个個年月天次倍块塊元小位人份]/iu;
const REASON = /\b(?:because|since i|so that|that's why|that is why|the reason)\b|因为|因為|所以|原因/iu;
const ASKS = /[?？]\s*$|^(?:can|could|would|will|when|how|what|may) (?:i|we|you|is|are|do)\b|[吗嗎呢]$/iu;
const KIND = /\b(?:thank you|thanks|appreciate|i understand|please|nice to)\b|谢谢|謝謝|感谢|感謝|理解/iu;
const words = (line) => (isChinese(line) ? Math.round([...line].length / 1.6) : line.split(/\s+/).filter(Boolean).length);
/** What went well and what to try, from the wearer's own lines:
 *  { good, line, better, weak } - good and better are sentences, line is the wearer's own words
 *  that good is about, weak is the line worth saying again without the hesitation ('' for none). */
export function howItWent({ lines, about = '', zh = false }) {
  const t = (en, cn) => (zh ? cn : en), shy = hedges(lines, about), shyIn = (l) => hedges([l], about).reduce((n, [, c]) => n + c, 0);
  const best = (test) => lines.filter(test).sort((a, b) => shyIn(a) - shyIn(b) || words(b) - words(a))[0];
  let line, good;
  if ((line = best((l) => NUMBERS.test(l) && words(l) > 3))) good = t('You were concrete:', '你说得很具体：');
  else if ((line = best((l) => REASON.test(l)))) good = t('You gave a reason:', '你说出了理由：');
  else if ((line = best((l) => ASKS.test(l) && words(l) > 2))) good = t('You asked for it directly:', '你直接提出了问题：');
  else if ((line = best((l) => KIND.test(l) && words(l) > 1))) good = t('You stayed friendly:', '你态度很好：');
  else { line = best(() => true) ?? ''; good = t('Your clearest line:', '你说得最清楚的一句：'); }

  const total = shy.reduce((n, [, c]) => n + c, 0), longest = Math.max(0, ...lines.map(words)), mean = lines.reduce((n, l) => n + words(l), 0) / (lines.length || 1);
  if (total >= 2 || (total && lines.length === 1)) {
    const [word, times] = shy[0], weak = [...lines].sort((a, b) => shyIn(b) - shyIn(a))[0];
    const often = zh ? (times > 1 ? ` ${times} 次` : '') : times > 2 ? ` ${times} times` : times === 2 ? ' twice' : '';
    return { good, line, weak, better: t(`You said "${word}"${often}. Say it straight${words(weak) > 2 ? ', like this:' : '.'}`, `你说了${often}“${word}”。直接说会更有力${words(weak) > 2 ? '，例如：' : '。'}`) };
  }
  const better = longest > 45 ? t(`One answer took ${longest} words. Say the point first, then stop and let them answer.`, '有一句说得太长。先说重点，然后停下来让对方回答。')
    : mean < 6 ? t('Your answers were short. Add one reason or one example.', '你的回答很短。加上一个理由或一个例子。')
      : !lines.some((l) => REASON.test(l) || NUMBERS.test(l)) ? t('Give one reason or one number. It is harder to say no to.', '说出一个理由或一个数字，对方更难拒绝。')
        : !lines.some((l) => ASKS.test(l)) ? t('End with a question, so that they have to answer you. For example: "Can we agree on that today?"', '最后提一个问题，让对方必须回应。例如：“我们今天能定下来吗？”')
          : t('That was solid. Try it again with somebody tougher.', '说得不错。可以再试一次更难对付的对手。');
  return { good, line, weak: '', better };
}
// A small model repeats the sentence it is given unless it has seen how it is done.
const STRAIGHT = 'You make a hesitant sentence clear and confident. Drop "I think", "maybe", "just", "sorry" and other hesitation, and say directly what the person wants. '
  + 'One polite sentence of at most 20 words, as "I". Add no facts, names or numbers they did not say. Reply with the sentence only, in their language.';
const SHOWN = {
  en: [['Um, I was thinking maybe I could leave a bit earlier on Fridays, if that is okay?', 'I would like to leave earlier on Fridays. Does that work for you?'], ["Sorry, it's just that the soup is kind of cold, I guess.", 'The soup is cold. Could you please warm it up?']],
  zh: [['那个，不好意思，我可能想周五早点走，可以吗？', '我想周五早点下班，您看可以吗？'], ['嗯，这个汤好像有点凉。', '这碗汤凉了，请帮我热一下。']],
};
/** The line without the hesitating words, by code: what is shown when the model's is no better. */
export function without(line, about = '') {
  let out = ` ${line} `.replace(/(?<![\w'])i was (?:just )?wondering (?:if|whether)/gi, ' ');
  const zh = isChinese(line);
  for (const [w] of hedges([line], about)) out = out.replace(new RegExp(`${pattern(w, zh)}[，,]?`, 'giu'), ' ');
  out = out.replace(/\s+/g, zh ? '' : ' ').replace(/(?:\s*[,，]\s*)+(?=[.!?。！？,，]|$)/gu, '').replace(/^\s*(?:(?:um+|uh+|er+|well|嗯|呃)[,，\s]*|[,，.。\s]+)+/iu, '').trim();
  return zh ? out : big(out);
}
const plain = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** The numbers in a line, a word like its digits: "ten" is "10". */
const numbersIn = (line) => (line.toLowerCase().match(/\d+(?:[.,:]\d+)*|\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|half|twice|double|triple)\b|[零二两兩三四五六七八九十百千万萬亿億半倍]/gu) ?? [])
  .map((n) => (/^[a-z]/.test(n) && number(n) ? String(number(n)) : n));
/** Is the model's sentence better than what was said: other words, less hesitation, no other numbers? */
export function isBetter(now, was, about = '') {
  const n = (l) => hedges([l], about).reduce((sum, [, c]) => sum + c, 0), had = numbersIn(was);
  return Boolean(now) && plain(now) !== plain(was) && n(now) === 0 && n(was) > 0 && isChinese(now) === isChinese(was) && words(now) <= 30 && numbersIn(now).every((x) => had.includes(x));
}

// ---- the feature, as features/index.mjs wants it ------------------------------------------
const lang = (ctx, body) => body?.lang === 'zh' || body?.lang === 'zh-Hant';
/** A talk from before the settings changed goes to no model: what to say instead, or ''. */
const changed = async (ctx, body, zh) => { const text = settingsChanged(ctx, body?.since, zh); return text && ctx.script(text); };
export default {
  name: 'practice',
  group: 'people',
  says: [
    { en: 'Let me practise asking for a raise', zh: '陪我练习跟老板谈加薪', command: true, about: { en: 'The AI plays the other person, and you try your words.', zh: 'AI 扮演对方，你来练习怎么说。' } },
    { group: 'ask', en: 'Help me decide about the job offer', zh: '帮我决定要不要换工作', command: true, about: { en: 'It asks you short questions. You decide.', zh: '它问你几个简短的问题，由你来决定。' } },
  ],
  match: (text) => practiceRequest(text),
  async run(asked, ctx) {
    const open = ctx.zh ? '（在眼镜上打开）' : '(Opens on the glasses.)';
    if (asked.kind === 'decide') {
      const name = asked.options.join(ctx.zh ? '还是' : ' or ') || asked.topic || (ctx.zh ? '一个决定' : 'A decision');
      return { reply: `${name}\n${open}`, tool: { kind: 'decide', topic: asked.topic, options: asked.options } };
    }
    const { who, role, opener } = otherPerson(asked.about);
    // said once, on the first screen: what is spoken goes where every question goes
    const cloud = !ctx.cfg.provider?.cloud ? '' : ctx.zh ? `你说的话会发送给 ${ctx.cfg.provider.name}。` : `What you say is sent to ${ctx.cfg.provider.name}.`;
    return {
      reply: `${asked.about}\n${who}: ${opener}\n${open}`,
      tool: { kind: 'practice', about: asked.about, who: await ctx.script(who), role, opener: await ctx.script(opener), turns: TURNS, cloud: await ctx.script(cloud), mark: ctx.mark },
    };
  },
  phone: {
    /** A recording, as words. In a talk between two people a thank-you or a goodbye is an answer too. */
    'POST practice-hear': async (ctx, { body }) => {
      if (!Buffer.isBuffer(body)) throw Object.assign(new Error('That was no recording.'), { status: 400 });
      if (body.length > MAX_SOUND) throw Object.assign(new Error('That was longer than 30 seconds.'), { status: 413 });
      return { heard: hasSpeech(body).speech ? heardWords((await ctx.hear(body, ctx.cfg.languages)).text) : '' };
    },
    /** What the other person says next. talk: [{ them, me }], the last with what was just said. */
    'POST practice-reply': async (ctx, { body }) => {
      const zh = lang(ctx, body), talk = (Array.isArray(body?.talk) ? body.talk : []).slice(-12).map((t) => ({ them: some(t?.them, 400), me: some(t?.me, 1000) })).filter((t) => t.me);
      if (!talk.length) throw Object.assign(new Error('Say something first.'), { status: 400 });
      const over = await changed(ctx, body, zh);
      if (over) return { over };
      const history = [{ role: 'user', content: zh ? '（对话开始）' : '(The conversation begins.)' }];
      for (const { them, me } of talk) history.push({ role: 'assistant', content: them || '...' }, { role: 'user', content: me });
      const { content } = history.pop();
      const reply = await ctx.write({
        system: roleRules({ about: some(body.about, 200), role: some(body.role, 80), hard: Boolean(body.hard), last: Boolean(body.last), zh }),
        want: content, history, most: 150, enough: (t) => /\S[^\n]*\n/.test(t),   // one paragraph is all there is room for
      });
      // after the last answer nobody can reply any more: what is asked then is left out
      const said = readLine(reply, zh), line = body.last ? (said.match(/[^.!?。！？]+[.!?。！？]*["”]?\s*/gu) ?? []).filter((s) => !/[?？]/.test(s)).join('').trim() : said, k = zh ? 'zh' : 'en';
      const again = talk.some((t) => plain(t.them) === plain(line));          // a small model can get stuck on one sentence
      return { reply: await ctx.script(line && !again ? line : body.last ? BYE[k] : MORE[k][talk.length % MORE[k].length]) };
    },
    /** One thing that worked and one to try. */
    'POST practice-end': async (ctx, { body }) => {
      const zh = lang(ctx, body), about = some(body?.about, 200), lines = (Array.isArray(body?.lines) ? body.lines : []).slice(-20).map((l) => some(l, 1000)).filter(Boolean);
      if (!lines.length) throw Object.assign(new Error('Say something first.'), { status: 400 });
      const over = await changed(ctx, body, zh);
      if (over) return { over };
      const { good, line, weak, better } = howItWent({ lines, about, zh });
      let say = '';
      if (weak && words(weak) > 2) {
        const reply = await ctx.write({ system: STRAIGHT, want: weak, most: 80, enough: (t) => /\S[^\n]*\n/.test(t),
          history: SHOWN[isChinese(weak) ? 'zh' : 'en'].flatMap(([a, b]) => [{ role: 'user', content: a }, { role: 'assistant', content: b }]) }).catch(() => '');    // the rest needs no model
        say = readLine(reply, isChinese(weak));
        if (!isBetter(say, weak, about)) say = without(weak, about);
      }
      return { good: await ctx.script(good), line, better: await ctx.script(better), say: await ctx.script(say) };
    },
  },
};
