// Small apps that need no model: a wish that surely is one of five proven kinds (a counter, rounds of work and rest,
// a daily checklist, a countdown to a day, a picker) becomes its fields here, and a template in recipes/ does the rest.
// Rules only, and the whole wish has to be understood. Every part of the sentence has to end up in a field or be plain
// filler ("a small", "please"), and where a person can say anything (what is counted, a line, a choice, the day) the words
// have to be ones we know (recipes-words.mjs). With one word left over the answer is null and the ordinary builder takes
// the wish. A wrong app at once is worse than a right one later, so in doubt it is null.
//
// How it reads: politeness and "an app that" are taken off at both ends, then one grammar for each kind has to fit
// the whole rest. The patterns are anchored, and what repeats in them is short or cut off by a mark, so that no
// sentence takes long.
import fs from 'node:fs';
import * as known from './recipes-words.mjs';

const LONGEST = 600, NAME = 40, ITEM = 40, CHOICE = 30, MOST_ITEMS = 8, MOST_CHOICES = 12;

// ---- text ----
const HAN = /[\u3400-\u9fff]/u;
const tidy = (v) => String(v ?? '').replace(/[\p{Cs}\p{Cc}\p{Cf}\u2028\u2029]/gu, ' ').replace(/\s+/gu, ' ').trim();
/** The sentence with one kind of comma, colon, digit and apostrophe, and without spaces beside Chinese characters. */
const even = (v) => tidy(tidy(v).normalize('NFKC').replace(/[’‘`´]/g, "'").replace(/[“”„]/g, '"').replace(/。/g, '.').replace(/(?<=[\u3400-\u9fff]) | (?=[\u3400-\u9fff])/gu, ''));
const cut = (s, most) => { const c = [...tidy(s)]; return c.length > most ? c.slice(0, most).join('').trimEnd() : c.join(''); };
const size = (s) => [...s].length;
const wordsIn = (s) => s.split(' ').length;
const rx = (source, flags = 'iu') => new RegExp(source, flags);

// Traditional characters the rules know, as Simplified ones, one for one: a place in the one is the same place in the other.
const OLD = '數記錄統計鐘鬧設開關閉顯還個給後間繼續複專練習鍛鍊這裡裏幾應簡單點頭來從讓幫請寫製發創麼煩腦鏡訓組輪兩時動運離誕節慶勞兒婦師萬聖歲農曆陰週禮鈴聲樂圖圓錢買賣熱體雞鴨隻條顆頁塊張雙選擇擲決誰東觀簽籤鬮項會紀畢業試標準達為換變刪題聯與過飯聽麵說話響連總內歷誌訊郵錶碼戰擊鳥參飲現視顏紅綠藍黃處種邊謝嗎撐臥舉鐵騎車遊戲燈臉書讀詞馬鬆飛機電隨號壓彈國減將沒環線進學見畫結當議務絲無強慣並別順們價帳銷獨課藥頓華廳齡維媽鋪澆貓餵壽餃漢館場網圍爺親園劃搖滾傘蘋煙聞髒顧擁薩繩籃罰揮餅幹噴閱煉魚疊掃鋼語韓腳護膚鍋燒燙湯粵門撲劉陳楊趙吳孫羅鄭許馮鄧蕭於蔣餘葉蘇呂盧鍾譚陸範賈韋鄒閻龍賀龔嚴壞寶賽預產復賬';
const NEW = '数记录统计钟闹设开关闭显还个给后间继续复专练习锻炼这里里几应简单点头来从让帮请写制发创么烦脑镜训组轮两时动运离诞节庆劳儿妇师万圣岁农历阴周礼铃声乐图圆钱买卖热体鸡鸭只条颗页块张双选择掷决谁东观签签阄项会纪毕业试标准达为换变删题联与过饭听面说话响连总内历志讯邮表码战击鸟参饮现视颜红绿蓝黄处种边谢吗撑卧举铁骑车游戏灯脸书读词马松飞机电随号压弹国减将没环线进学见画结当议务丝无强惯并别顺们价账销独课药顿华厅龄维妈铺浇猫喂寿饺汉馆场网围爷亲园划摇滚伞苹烟闻脏顾拥萨绳篮罚挥饼干喷阅炼鱼叠扫钢语韩脚护肤锅烧烫汤粤门扑刘陈杨赵吴孙罗郑许冯邓萧于蒋余叶苏吕卢钟谭陆范贾韦邹阎龙贺龚严坏宝赛预产复账';
const SIMPLE = new Map([...OLD].map((c, i) => [c, [...NEW][i]]));
const simple = (s) => [...s].map((c) => SIMPLE.get(c) ?? c).join('');
/** Matches a pattern in Simplified characters and gives the groups as they were said. */
function match(said, re) {
  const s = simple(said), m = s.match(re);
  if (!m) return null;
  if (s.length !== said.length) return m;
  const at = s.match(new RegExp(re.source, `${re.flags.replace('d', '')}d`)).indices;
  return Object.assign(at.map((place) => (place ? said.slice(...place) : undefined)), { index: m.index });
}

// ---- numbers and lengths of time ----
const DIGITS = 'one two three four five six seven eight nine'.split(' '), TEENS = 'ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const D = `(?:${DIGITS.join('|')})`, SUB = `(?:(?:${TENS.join('|')})(?:[- ]${D}\\b)?|${TEENS.join('|')}|${D})`;
const NUM = `(?:\\d{1,3}(?:,\\d{3})+(?!\\d)|\\d{1,7}(?![\\d.,]\\d)|(?:(?:(?:${SUB}|an?) thousand(?:(?:,| and)? (?:${D}|a) hundred)?|(?:${SUB}|an?) hundred)(?:(?: and)? ${SUB})?|${SUB}|a dozen)\\b)`;
function numberOf(text) {
  const s = String(text).toLowerCase().replace(/,(?=\d)/g, '');
  if (/^\d/.test(s)) return Number(s);
  if (s === 'a dozen') return 12;
  let all = 0, now = 0;
  for (const w of s.split(/[\s,-]+/)) {
    if (w === 'thousand') { all += (now || 1) * 1000; now = 0; } else if (w === 'hundred') now = (now || 1) * 100;
    else if (w !== 'and') now += w === 'a' || w === 'an' ? 1 : DIGITS.includes(w) ? DIGITS.indexOf(w) + 1 : TEENS.includes(w) ? TEENS.indexOf(w) + 10 : (TENS.indexOf(w) + 2) * 10;
  }
  return all + now;
}
const ZN = '(?:\\d{1,7}|[零〇一二两三四五六七八九十百千]{1,9})';
/** 二十, 两百五 (250), 一千零五十; NaN when the characters are no number. */
function zhNumber(text) {
  const s = simple(String(text)).replace(/〇/g, '零');
  if (/^\d+$/.test(s)) return Number(s);
  const m = s.match(/^(?:([一二两三四五六七八九])千)?(零)?(?:([一二两三四五六七八九])百)?(零)?(?:([一二两三四五六七八九])?(十))?([一二两三四五六七八九])?$/u);
  if (!m || !s) return s === '零' ? 0 : NaN;
  const v = (c) => (c ? '零一二三四五六七八九'.indexOf(c.replace('两', '二')) : 0), zero = m[2] || m[4];
  const last = v(m[7]) * (m[6] || zero ? 1 : m[3] ? 10 : m[1] ? 100 : 1);
  return v(m[1]) * 1000 + v(m[3]) * 100 + (m[6] ? (v(m[5]) || 1) * 10 : 0) + last;
}
const DEC = '\\d{1,4}(?:\\.\\d{1,2})?', MIN = '(?:minutes?|mins?|m)\\b', SEC = '(?:seconds?|secs?|s)\\b';
const DUR = `(?:half a ${MIN}|(?:an?|one) minute and a half|${NUM} and a half[- ]minutes?|(?:${DEC}(?![\\d.])|${NUM}|an?)[- ]?${MIN}(?:(?: and)? ${NUM}[- ]?${SEC})?|\\d{1,2}:[0-5]\\d|(?:${DEC}(?![\\d.])|${NUM})[- ]?${SEC})`;
function secondsOf(text) {
  const s = text.toLowerCase(), clock = s.match(/^(\d+):(\d\d)$/);
  if (clock) return clock[1] * 60 + Number(clock[2]);
  if (s.startsWith('half')) return 30;
  if (/^(?:an?|one) minute and a half$/.test(s)) return 90;
  const half = s.match(/^(.+) and a half[- ]minutes?$/);
  if (half) return numberOf(half[1]) * 60 + 30;
  const value = (t) => (/^\d+\.\d/.test(t) ? Number(t) : /^an?$/.test(t) ? 1 : numberOf(t));
  const m = s.match(rx(`^(${DEC}|${NUM}|an?)[- ]?${MIN}(?:(?: and)? (${NUM})[- ]?${SEC})?$`));
  if (m) return Math.round(value(m[1]) * 60 + (m[2] ? numberOf(m[2]) : 0));
  return value(s.match(rx(`^(.+?)[- ]?${SEC}$`))[1]);
}
const ZDUR = `(?:半分钟?|${ZN}分半钟?|${DEC}分钟?|${ZN}分钟?(?:${ZN}秒钟?)?|${ZN}个?半分钟|${DEC}秒钟?|${ZN}秒钟?)`;
function zhSeconds(text) {
  const s = simple(text);
  if (/^半分/.test(s)) return 30;
  const m = s.match(/^([\d.]+|[^分秒个半]+)(?:个?半分钟|分(半)?钟?(?:(.+?)秒钟?)?|(秒)钟?)$/u);
  if (!m) return NaN;
  const n = /^[\d.]+$/.test(m[1]) ? Number(m[1]) : zhNumber(m[1]);
  if (m[4]) return n;
  return Math.round(n * 60 + (m[2] || /半分钟$/.test(s) ? 30 : 0) + (m[3] ? zhNumber(m[3]) : 0));
}

// ---- names and pictures ----
const LITTLE = new Set('a an and at by for from in of on or the to with'.split(' '));
const title = (s) => cut(s.split(' ').map((w, i) => (i && LITTLE.has(w.toLowerCase()) ? w.toLowerCase() : w.split('-').map((p) => (/^[a-z]/.test(p) ? p[0].toUpperCase() + p.slice(1) : p)).join('-'))).join(' '), NAME);
const PICTURES = [
  ['cup', /\b(?:coffees?|teas?|espressos?|cups?)\b|咖啡|茶/iu], ['drop', /\b(?:water|drinks?|glass(?:es)?|swim\w*)\b|水|喝|游泳/iu],
  ['gift', /\b(?:birthday|christmas|xmas|presents?|gifts?)\b|生日|圣诞|礼物/iu], ['heart', /\b(?:wedding|anniversary|valentine\S*)(?!\w)|婚礼|结婚|纪念日|情人节/iu],
  ['sun', /\b(?:holidays?|vacation|summer|beach)\b|假期|度假/iu], ['pin', /\b(?:trip|journey|travel\w*)\b|旅行|旅游/iu], ['home', /\b(?:move|moving|house|home)\b|搬家/iu],
  ['flag', /\b(?:marathon|race|laps?|exam|finals?)\b|马拉松|比赛|考试|圈/iu], ['star', /\b(?:new year\S*|halloween|party)(?!\w)|元旦|派对/iu], ['music', /\b(?:concert|songs?|music)\b|音乐会|演唱会/iu],
  ['flame', /\b(?:calisthenics|(?:push|pull|sit|chin)[- ]?ups?|squats?|burpees?|lunges?|crunch(?:es)?|workout|boxing|interval|hiit)\b|卧撑|伏地挺身|掌上压|深蹲|仰卧起坐|引体向上|训练|拳击/iu],
];
function iconOf(kind, fields) {
  const about = simple([fields.name, fields.thing].filter(Boolean).join(' '));
  return PICTURES.find(([, is]) => is.test(about))?.[0] ?? '';
}
const recipe = (kind, fields, name = fields.name) => ({ kind, name, icon: iconOf(kind, fields), fields });
const OWN_NAMES = {
  rounds: ['Interval Timer', '间歇训练', '間歇訓練'], boxing: ['Boxing Timer', '拳击计时', '拳擊計時'], workout: ['Workout Timer', '训练计时', '訓練計時'],
  daily: ['Daily Checklist', '每日清单', '每日清單'], picker: ['Pick One', '抽签', '抽籤'],
};
const ownName = (what, lang) => OWN_NAMES[what][lang === 'en' ? 0 : lang === 'zh-Hant' ? 2 : 1];
/** The language of the words themselves: they decide how a name without words of its own is written. */
const written = (said, lang) => (!HAN.test(said) ? 'en' : simple(said) !== said || lang === 'zh-Hant' ? 'zh-Hant' : 'zh');

// ---- what a template cannot do ----
// Words that say something about how the app should be, or need what it does not have. In a thing, a line or a choice they
// mean that the sentence went on to another wish.
const MORE = rx(String.raw`(?:^|[^\p{L}])(?:i|it|that|which|who|whom|what|when|whenever|if|while|unless|because|depending|until|till|but|then|also|than|without|except|never|always|twice|not|don't|doesn't|instead|separate(?:ly)?|automatic(?:ally)?|total|every|each|per|both|another|weekly|monthly|yearly|hourly|today|tonight|tomorrow|yesterday|last|next|morning|noon|midnight|o'clock|(?:mon|tues|wednes|thurs|fri|satur|sun)days?|weekdays?|weekends?|weeks?|months?|hours?|minutes?|seconds?|graphs?|charts?|diagrams?|statistics|stats|streaks?|percent\w*|progress|average|history|calendars?|contacts?|todoist|lists?|checklists?|reminders?|remind\w*|notif\w*|alarms?|alerts?|beeps?|sounds?|vibrat\w*|animat\w*|colou?rs?|photos?|pictures?|images?|albums?|icons?|buttons?|titles?|headings?|fonts?|text|screen|display|numbers?|counter|timer|stopwatch|clock|weather|score|scores|app|apps|feature|settings?|menu|emoji|blink\w*|bigger|smaller|larger|longer|shorter|faster|slower|brighter|louder|aloud|random(?:ly)?|order|teams?|times)(?![\p{L}])|\d:\d|\bat \d|\d ?[ap]m\b`);
const DOES = /^(?:it )?(?:shows?|counts?|beeps?|sends?|tells?|says?|gives?|saves?|lets?|asks?|displays?|keeps?|tracks?|draws?|sets?|starts?|stops?|adds?|sorts?|uses|opens?|turns|compares|converts|puts|splits|syncs|emails|calculates|measures|translates|resets?|speaks|reads|plays|logs?|stores?|makes me|take a photo)\b/iu;
const ZH_MORE = /显示|提醒|通知|闹钟|铃|响|声音|播放|放音乐|震动|图表|曲线|统计|连续|进度|颜色|圆环|日历|行事历|联系人|联络人|相册|照片|邮件|微信|待办|清单|名单|列表|天气|自动|分别|同时|如果|当|还要|并|但|然后|再|不要|不再|每|各|从|里来|机会|倍|[概机]率|等一下|等我|随机|抽|谁|什么|哪|多少|几|吗|今天|明天|昨天|上次|下次|早上|上午|中午|下午|晚上|星期|礼拜|周[一二三四五六日天末]|小时|分钟|秒|应用|按钮|标题|字体|图标|数字|时间|日期|计时|计数|功能|屏幕|背景|变大|变小|大一点|小一点|[\d零一二两三四五六七八九十]+点(?!心)|顺序/u;
const COLOURS = /^(?:(?:dark|light) )?(?:red|blue|green|yellow|orange|purple|pink|black|white|gr[ae]y|brown|colou?rs?)$|^[红蓝绿黄橙紫粉黑白灰棕]色?$/iu;

/** One line of a list or one choice, tidied; '' when it is not surely one. */
function entry(text, most) {
  const s = tidy(text).replace(/^["']+|["']+$/g, '').replace(/[.!]+$/, '').trim();
  if (!s || size(s) > most || !/\p{L}/u.test(s) || /[:?;()[\]{}<>|=]/.test(s) || MORE.test(s) || DOES.test(s) || rx(`^${NUM}$`).test(s)) return '';
  if (HAN.test(s)) return ZH_MORE.test(simple(s)) || size(s) > 14 ? '' : s;
  if (/\b(?:from|with|for|without)\b/i.test(s.replace(/\b(?:go(?:ing)? for|play(?:ing)? with|look(?:ing)? for|car(?:e|ing) for)\b/gi, ''))) return '';
  return wordsIn(s) > 6 ? '' : s;
}
// "stretching reading and vitamins": where one ends and the next begins cannot be seen, unless it plainly is a sentence of its own
const PHRASE = /\b(?:the|my|a|an|to|of|for)\b|^(?:take|read|drink|feed|walk|do|make|brush|clean|water|call|write|go|eat|practi[cs]e|learn|play|wash|study|empty|use)\b/i;
/** The parts of "a, b and c" / "a、b和c", or null. */
function listOf(text, most, least, many) {
  const s = tidy(text).replace(/^[,:. ]+|[,:;. ]+$/g, '');
  if (!s) return null;
  const parts = HAN.test(s) ? zhParts(s) : enParts(s);
  if (!parts || parts.length < least || parts.length > many) return null;
  const items = parts.map((p) => entry(p, most));
  return items.every(Boolean) && new Set(items.map((i) => i.toLowerCase())).size === items.length ? items : null;
}
function enParts(s) {
  const by = s.split(/ ?[,;] ?/), last = by.pop().replace(/^(?:and|or|&) /i, '');
  if (by.some((p) => / (?:and|or|&) /i.test(p)) || by.some((p) => /^(?:and|or) /i.test(p))) return null;      // "salt and pepper, milk": one or two?
  const end = last.split(/ (?:and|or|&) /i);
  if (by.length && end.length > 2) return null;
  if (!by.length && end.length > 1 && end.some((p) => p.includes(' ') && !PHRASE.test(p))) return null;
  return [...by, ...end];
}
function zhParts(s) {
  const by = [], cutAt = (re, text) => { const out = [], t = simple(text); let from = 0; for (const m of t.matchAll(re)) { if (m.index > from) { out.push(text.slice(from, m.index)); from = m.index + m[0].length; } } out.push(text.slice(from)); return out; };
  by.push(...cutAt(/[、,;] ?/gu, s));
  const last = by.pop().replace(/^(?:和|以及|还有|還有|或者|或|还是|還是)/u, ''), joint = /还是|或者|或是|或|以及|还有|和|与/gu;
  if (by.some((p) => /[和与與]|还是|還是|或/u.test(p))) return null;
  if (/^(?:给|給|跟|陪|帮|幫|和|与|與).*[和与與]/u.test(last)) return null;      // 给爸爸和妈妈打电话 is one thing
  const end = cutAt(joint, last);
  return by.length && end.length > 2 ? null : [...by, ...end];
}

// ---- off with "please make me an app that ..." ----
const POLITE = /^(?:(?:hey|hi|ok|okay|please|now|let me|help me|help us|i want to|i need to|i'd like to|i would like to|can you|could you|would you|will you|can we|let's|i want you to|i'd like you to|i would like you to)[\s,]+)+/i;
const MAKE = /^(?:(?:make|create|build|generate|code|write|design|give|get)(?: me| us)?|(?:i|we)(?:'d| would)?(?: really)? (?:want|need|like|wish for)(?: to have)?|i wish (?:i had|there was)) (?=an?\b|another\b|the\b|my own\b|some\b|\d|(?:[\w-]+ ){0,4}(?:app|application|tool|timer|countdown|counter|checklist|picker|tracker)\b)/i;
const ARTICLE = /^(?:(?:an?|another|the|my own|some) )?(?:(?:very |really )?(?:small|little|simple|tiny|quick|basic|nice|easy|plain|personal|handy|new(?! year)) )*/i;
const NOUN = /^(?:glasses )?(?:app|application|tool|widget|program|thing|something)\b(?: (?:for|on) (?:my|the) glasses)?/i;
const LINK = /^[,:]? ?(?:(?:that|which|where|to|for|with|and|so that|so)\b ?)?(?:(?:(?:i|it|we) (?:can|could|will)|can|will|should|simply|just|only|lets? me|helps? me(?: to)?|allows me to|i|is|does)\b ?)*(?=\S)/i;
const END = [/[,.]? put (?:it|that|this) on (?:my|the) glasses$/i, /[,.]? (?:please|thanks|thank you(?: very much)?)$/i, / (?:for me|for myself)$/i, / (?:on|in|for) (?:my|the) (?:smart )?glasses$/i, /[.!? ]+$/];
const BUILT = /[,.;]? (?:and )?(?:can you |could you |please )*(?:make|build|create)(?: me| us)? an? (?:small |little |simple )?(?:app|tool)(?: (?:for|from|of|out of) (?:that|it|this))?$/i;
const COUNTED = /[,.;] (?:and )?(?:please )?(?:(?:make|build|create)(?: me)? a (?:small |little |simple )?count ?down|(?:help me )?count(?: me)? ?down(?: (?:to it|the days))?|count the days)$/i;
const CALLED = /[,.;]? (?:and )?(?:call it|name it|called|named) "?([\p{L}\d][\p{L}\d' &-]{0,39})"?$/iu;
const NAMED = /^ (?:called|named) "?([\p{L}\d][\p{L}\d'-]*(?: (?!(?:that|which|where|to|with|for)\b)[\p{L}\d'-]+){0,3})"?(?=$|[,:]| (?:that|which|where|to|with|for)\b)/iu;

/** { body, app: an app was asked for, name }. */
function unwrap(text) {
  let s = text, app = false, name = '';
  const ends = () => { for (let i = 0, was = ''; i < 6 && was !== s; i++) { was = s; for (const end of END) s = s.replace(end, ''); } };
  ends();
  if (COUNTED.test(s)) { s = s.replace(COUNTED, ' countdown'); app = true; }
  const built = s.replace(BUILT, '');
  if (built !== s) { s = built; app = true; ends(); }
  const called = s.match(CALLED);
  if (called && wordsIn(called[1]) < 5) { name = called[1]; s = s.slice(0, called.index); ends(); }
  s = s.replace(POLITE, '');
  if (MAKE.test(s)) { s = s.replace(MAKE, ''); app = true; }
  s = s.replace(ARTICLE, '');
  if (NOUN.test(s)) {
    s = s.replace(NOUN, ''); app = true;
    const named = s.match(NAMED);
    if (named) { name ||= named[1]; s = s.slice(named[0].length); }
    s = s.replace(LINK, '').trim().replace(ARTICLE, '');
  } else s = s.replace(/ (?:app|application|tool)$/i, () => { app = true; return ''; });
  s = s.replace(/^((?:count ?down|picker|interval timer|round timer|timer|checklist|check list|counter|tracker))(?: app|application)\b/i, (_, kind) => { app = true; return kind; });
  return { body: s.trim(), app, name };
}

const ZH_APP = '(?:眼镜(?:上的?|上用的?)?)?(?:小)?(?:应用程序|应用程式|应用|小程序|小程式|程序|程式|小工具|工具|app)', ZH_ADJ = '(?:很?简单的?|小的?|新的?){0,4}';
const ZH_ASK = '(?:请你?|麻烦你?|帮我们?|给我们?|帮忙|你?能不能|你?可不可以|你?可以|你能|我想要|我想|我要|我需要|想要|需要)*', ZH_MAKE = '(?:做出?|创建|建立|生成|写|制作|开发|弄|来)(?:一下)?';
const ZH_ONE = `(?:${ZH_ASK}(?:${ZH_MAKE})?(?:一个|一款|个)|${ZH_ASK}${ZH_MAKE}(?=${ZH_ADJ}${ZH_APP}))${ZH_ADJ}`;
const ZH_AFTER = rx(`[,.;]${ZH_ONE}(?:${ZH_APP}|计时器)(?:给我|吧)?$`), ZH_COUNTED = rx(`[,.;]${ZH_ONE}(?:倒计时|倒数日?)$`), ZH_BEFORE = rx(`^${ZH_ONE}`), ZH_NOUN = rx(`(?:的)?${ZH_ADJ}${ZH_APP}`), ZH_LEAD = rx(`^[,:]?${ZH_ASK}(?:能|会|用来|让我|它)?(?:能|可以)?`);
const ZH_END = /(?:[,.!? ]|谢谢你?|好吗|好不好|吧|吗|呢|啊|在(?:我的)?眼镜上)+$/u, ZH_CALLED = /[,.](?:名字)?(?:就)?叫(?:做|它|作)?"?([^,.:"]{1,12})"?$/u, ZH_NAMED = rx(`^叫(?:做|作)?"?([^,.:"的]{1,12})"?的(?=${ZH_ADJ}${ZH_APP})`);
function zhUnwrap(text) {
  let s = text, app = false, name = '';
  const off = (re) => { const m = match(s, re); if (!m || !m[0]) return null; s = s.slice(0, m.index) + s.slice(m.index + m[0].length); return m; };
  off(ZH_END);
  const called = off(ZH_CALLED); if (called) name = called[1];
  if (off(ZH_COUNTED)) { s += '倒计时'; app = true; } else if (off(ZH_AFTER)) app = true;
  else if (off(ZH_BEFORE)) app = true;
  const named = off(ZH_NAMED); if (named) name ||= named[1];
  if (off(ZH_NOUN)) app = true;
  off(ZH_LEAD); off(ZH_END);
  if (app) s = s.replace(/^(?:倒计时|倒数日?)[,:](?=倒数|倒计时)/u, '').replace(/^打卡[,:]/u, '每天打卡:');
  return { body: s, app, name };
}

// ---- count ----
const DID = '(?:do|did|done|drink|drank|drunk|eat|ate|eaten|read|take|took|taken|see|saw|seen|make|made|have|had|smoke|smoked|swim|swam|run|ran|walk|walked|complete|completed|finish|finished|get|hit|lift|lifted|climb|climbed|catch|caught|spot|spotted|throw|play|played|watch|watched|write|wrote|learn|learned|learnt|lose|lost|win|won)';
const I_DID = `(?: (?:that )?(?:i|we)(?:'ve| have)? ${DID})`;
const COUNT_ENDS = [
  ['goal', rx(`[,.;]?(?: and| with| but)?(?: an?| the| my)?(?: daily)? (?:goal|target)(?: is| of|:| to do| =)? (${NUM})(?: ([\\p{L}' -]{1,40}?))??(?: (?:an?|per|each|every) day| daily)?$`)],
  ['goal', rx(`,? (?:aiming for|up to|until i (?:reach|have|get to)) (${NUM})(?: ([\\p{L}' -]{1,40}?))??(?: (?:an?|per|each|every) day| daily)?$`)],
  ['goal', rx(`,? (${NUM})(?: ([\\p{L}'-]{1,20}))?(?: (?:an?|per|each|every) day| daily)$`)],
  ['none', /,? (?:without an?|with no|no) (?:goal|target)$/i],
  ['new', /,?(?: and| that| which)?(?: it)? (?:resets?|starts? (?:again|over)|starting (?:again|over)|starts? (?:at|from) (?:zero|0))(?: (?:at|from) (?:zero|0))? (?:every|each) (?:day|morning|night)$|,?(?: and| that| which)? resets? (?:daily|at midnight)$/i],
  ['tap', /,? (?:(?:when(?:ever)?|every time|each time) i tap(?: it)?|(?:one )?tap(?: once)? (?:each|every time)|by tapping|i'll tap it myself|tap once each)$/i],
  ['goal', rx(`[,.;]? (?:and )?(${NUM}) (?:is (?:my|the) (?:goal|target))()$`)],
  ['goal', rx(`[,.;]? (?:and )?i want to hit (${NUM})()$`)],
  ['day', /,? (?:(?:every|each|per|a) (?:single )?day|daily|today|(?:during|through|throughout) the day)$/i],
];
// What is counted by something else than a tap, or is not counted in ones
const NOT_COUNTED = rx(String.raw`(?:^|[^\p{L}])(?:money|euros?|dollars?|pounds?|cents?|cash|spending|expenses?|costs?|prices?|bills?|budget|calories|kcal|carbs|protein|sugar|steps?|stairs|heart\w*|pulse|beats?|breaths?|sleep|weight|kilos?|kilograms?|kg|grams?|km|kilomet\w*|miles?|met(?:er|re)s?|lit(?:er|re)s?|millilit\w*|ml|days?|years?|time|words?|e-?mails?|messages?|notifications?|meetings?|events?|appointments?|tasks?|followers|likes|views|visitors|votes?|points?|goals?|players?|moods?|down|up|on|in|into|over|out|off|away|by|at|from|to|for|with|and|or|as|so|too|the|my|your|his|her|their|our|me|you|us|them|this|these|those|all|many|much|only|just|well|fast|days|sets?|reps? (?:in|by)|is|are|was|does|can|should|will|\p{L}+ly|\p{L}+'s)(?![\p{L}])`);
const NO_PLURAL = /^(?:water|coffee|tea|people|children|men|women|sheep|fish|geese|mice|beer|wine|milk|juice)$/i;
function thingOf(text) {
  const s = tidy(text), words = s.split(' ');
  if (!s || words.length > 4 || size(s) > ITEM || !/^\p{L}+(?:[-']\p{L}+)*(?: \p{L}+(?:[-']\p{L}+)*)*$/u.test(s) || NOT_COUNTED.test(s) || MORE.test(s) || DOES.test(s)) return '';
  const of = words.findIndex((w) => /^of$/i.test(w)), head = words[of < 0 ? words.length - 1 : of - 1];
  if (of === 0 || of === words.length - 1 || !head) return '';
  if (words.slice(1).some((w) => /^\p{Lu}\p{Ll}/u.test(w) && !/(?:ish|ese|ian|Ups?)$/.test(w) && !/^\p{Lu}/u.test(words[0]))) return '';       // somebody's name
  return known.countable(s.toLowerCase()) && (HAN.test(s) || /s$/i.test(head) || (of < 0 && NO_PLURAL.test(head))) ? s.toLowerCase() : '';
}
const plural = (s) => (/s$/i.test(s) && !/ss$/i.test(s) ? s : NO_PLURAL.test(s.split(' ').at(-1)) ? s : /(?:ss|sh|ch|x)$/i.test(s) ? `${s}es` : /[^aeiou]y$/i.test(s) ? `${s.slice(0, -1)}ies` : `${s}s`);
const goodGoal = (n) => Number.isInteger(n) && n >= 1 && n <= 9999;
const stem = (w) => w.toLowerCase().replace(/(?:sses|shes|ches)$/, (e) => e.slice(0, -2)).replace(/([^s])s$/, '$1');
const sameThing = (unit, thing) => !unit || /^(?:times|reps)$/i.test(unit) || tidy(unit).split(/[ -]/).every((w) => /^of$/i.test(w) || thing.split(/[ -]/).some((t) => stem(t) === stem(w)));
function count(body, lang, name) {
  let s = body, goal = 0, unit = '';
  const seen = new Set();
  for (let i = 0; i < 6; i++) {
    const end = COUNT_ENDS.find(([is, re]) => !seen.has(is) && re.test(s));
    if (!end) break;
    const m = s.match(end[1]);
    seen.add(end[0]); s = s.slice(0, m.index);
    if (end[0] === 'goal') { if (/up to \S+(?: \S+)? (?:an?|per|each|every) day$|up to \S+ daily$/i.test(m[0])) return null; goal = numberOf(m[1]); unit = m[2] ?? ''; if (!goodGoal(goal) || seen.has('none')) return null; }
  }
  if (seen.has('goal') && seen.has('none')) return null;
  const all = '(?:(?:my|the|all my|all the|all) )?', ing = '(?:tap to count|tally up|counts?|counting|tall(?:y|ies)|tallying|keeps? (?:a )?(?:count|track|tally) of|keeping (?:count|track) of|tracks?|tracking|logs?|logging|records?|recording)';
  let m = s.match(rx(`^${ing} (?:how many|the number of|number of) ${all}(.+?)(${I_DID})?$`)), thing = '';
  if (m && /\bi have$/i.test(m[2] ?? '')) return null;           // "how many eggs I have": what is there, not what is done
  if (m && (m[2] || !/^\S+ how many/i.test(s))) thing = thingOf(m[1]);
  else if (!m && (m = s.match(rx(`^${ing} ${all}(?:(${NUM}) )?(.+?)${I_DID}?$`)))) {
    if (m[1]) { if (goal || !goodGoal(goal = numberOf(m[1]))) return null; }
    thing = thingOf(m[2]);
    // "track my mood", "log my runs": more than a number may be meant
    if (/^(?:track|log|record|keep(?:s|ing)? (?:a )?track)/i.test(s) && !goal && !/(?:\b|-)(?:ups|squats|lunges|burpees|crunches|laps|glasses of water|cups of (?:coffee|tea)|coffees)$/i.test(thing)) return null;
  } else if (!m && (m = s.match(rx(`^(?:daily )?(?:tally |click |tap )?(?:counter|tally|clicker)(?: app)? (?:for|of) ${all}(.+)$`)))) thing = thingOf(m[1]);
  else if (!m && (m = s.match(/^(?:my )?(.{2,40}) (?:counter|tally)$/i)) && !/^(?:tally|day|click|simple|hand|word|step)$/i.test(m[1])) thing = thingOf(plural(m[1]));
  if (!thing || !sameThing(unit, thing)) return null;
  return recipe('count', { name: name || title(thing), thing, goal });
}
const ZH_UNIT = '(?:个|下|次|遍|杯|瓶|页|圈|支|根|碗|片|本|组|口|章|粒|颗|只|条|首|道|集|块)', ZH_DID = '(?:做完|做|喝|吃|跑|读|看|写|背|抽|游|跳|投|练|打|举|进|拍|洗|见|骑|爬|弹|唱|画|修|学)';
const ZH_NOT_COUNTED = /钱|元|花费|开销|账|卡路里|热量|大卡|步数?$|步$|走|时间|心跳|心率|脉搏|呼吸|睡|体重|公斤|公里|米|毫升|日子|天$|字数|消息|短信|会议|任务|粉丝|分数|得分|比分|和|跟|与|或|及|的|到|用|按|把|我|你|他|她|它|不|太|了|是|有|在|数|目标/u;
const zhThing = (text) => { const s = simple(text ?? ''); return s && size(s) <= 8 && /^[\p{L}]+$/u.test(s) && !ZH_NOT_COUNTED.test(s) && !ZH_MORE.test(s) && known.zhCountable(s) ? text : ''; };
function zhCount(body, lang, name) {
  let s = body, goal = 0, unit = '';
  const g = match(s, rx(`[,.;]?(?:我的)?(?:每天|每日|一天)?(?:的)?目标(?:是|为|定为|:)?(?:每天|每日)?(${ZN})(${ZH_UNIT})?([^,.;:]{0,8})$`)) ?? match(s, rx(`[,;](?:每天|每日|一天)(?:做|喝|吃)?(${ZN})(${ZH_UNIT})([^,.;:]{0,8})$`));
  if (g) { goal = zhNumber(g[1]); if (!goodGoal(goal)) return null; unit = simple(g[2] ?? ''); s = s.slice(0, g.index); }
  const verb = '(?:数一数|数一下|数|记录一下|记录|记下|记一下|记|统计一下|统计|计算|计|算一算|算)', when = '(?:今天|每天|每日|一天|当天)?';
  let thing = '', what = '', measure = '';
  let m = match(s, rx(`^${verb}(?:一下)?(?:我们?)?${when}(?:一共|总共)?(${ZH_DID})(?:了|过)?(?:多少|几)(${ZH_UNIT})?(.{0,8})$`));
  if (m) {
    const did = m[1], noun = zhThing(m[3]); measure = simple(m[2] ?? '');
    if (m[3] && !noun) return null;
    if (/^(?:杯|瓶|页|圈|支|根|碗|片|本|组|口|章|粒|颗|只|条|首|道|集|块)$/u.test(measure)) { thing = `${m[2]}${noun}`; what = `${/^做完?$/u.test(did) && noun ? '' : did}${noun || m[2]}`; }
    else if (!noun) return null;
    else if (/^(?:次|下|遍)$/u.test(measure) && !/^做/u.test(did)) thing = what = `${did}${noun}`;
    else thing = what = noun;
  } else if ((m = match(s, rx(`^${verb}(?:我们?)?${when}(.{1,8}?)(?:跑|跳|游|打|做|练|拍)了(?:多少|几)(${ZH_UNIT})$`)))) { thing = what = zhThing(m[1]); measure = simple(m[2]); }
  else if ((m = match(s, rx(`^数(?:一数|一下)?(?:我们?的?)?${when}(?:做的|喝的|吃的)?(.{1,8}?)(?:的)?(?:个数|次数|数量)?$`)))
    || (m = match(s, rx(`^${verb}(?:一下)?(?:我们?的?)?${when}(?:做的|喝的|吃的)?(.{1,8}?)(?:的)?(?:个数|次数|数量)$`)))
    || ((m = match(s, rx(`^(?:记录|记|统计)(?:我们?的?)?${when}(.{1,8})$`))))
    || (m = match(s, /^(?:我的)?(.{2,8}?)的?(?:计数器|计数)$/u))) thing = what = zhThing(m[1]);
  if (!thing || !known.zhCountable(simple(thing))) return null;
  const rest = simple(g?.[3] ?? '');
  if (rest && rest !== simple(thing) && !simple(thing).endsWith(rest)) return null;
  if (unit && measure && unit !== measure && !/[个次下遍]/u.test(unit)) return null;
  return recipe('count', { name: name || cut(what, NAME), thing, goal });
}

// ---- rounds ----
const WORK = '(?:work(?:ing)?(?: ?out)?|exercis(?:e|ing)|on|effort|training|activity|hard|sprint(?:ing)?|run(?:ning)?|focus)\\b', REST = '(?:rest(?:ing)?|off|breaks?|pauses?|recover(?:y|ing)?|easy|walk(?:ing)?|relax(?:ing)?)\\b';
const ROUND = '(?:rounds?|sets?|intervals?|times|cycles?|repeats|repetitions|sprints|holds|x)(?![a-z])';
const DOING = '(?:battle ropes?|jump(?:ing)? rope|skipping|planks?|wall sits?|speed bag|shadow boxing|sparring|rowing|cycling|bike|kettlebell swings?|mountain climbers?|sprints?|running|study(?:ing)?|reading|stretching|deep work|grip|squats?|push[- ]?ups?|burpees?|yoga|meditation)';
const ZH_DOING = '(?:跳绳|平板支撑|深蹲|俯卧撑|跑步|读书|学习|瑜伽|拉伸|冥想|划船|骑车)';
const EN_ROUNDS = {
  steps: [
    ['rounds', rx(`(${NUM}) ?${ROUND}`, 'iy')], ['adjective', rx(`(${NUM}) (${DUR}) rounds?\\b`, 'iy')],
    ['work', rx(`(${DUR})(?: of)? ${WORK}`, 'iy')], ['rest', rx(`(${DUR})(?: of)? ${REST}`, 'iy')],
    ['work', rx(`${WORK}(?: time)?(?: for| of| is| to|:| =)? ?(${DUR})`, 'iy')], ['rest', rx(`${REST}(?: time)?(?: for| of| is| to|:| =)? ?(${DUR})`, 'iy')],
    ['noRest', /(?:no|without(?: any)?|zero) (?:rest|breaks?|pauses?)\b/iy],
    ['workBare', rx(`(${NUM}) ${WORK}`, 'iy')], ['restBare', rx(`(${NUM}) ${REST}`, 'iy')], ['workBare', rx(`${WORK} (${NUM})`, 'iy')], ['restBare', rx(`${REST} (${NUM})`, 'iy')],
    ['bare', rx(`(${DUR})(?: each\\b| per round\\b)?`, 'iy')],
    ['activity', rx(`(${DOING})\\b`, 'iy')],
    ['skip', /(?:hiit |interval )?intervals(?! of\b)(?![a-z])/iy],
    ['kind', /(?:(?:interval|hiit|tabata|circuit|fitness|gym|exercise|round)\b ?)*(?:(boxing|workout|training) )?(?:interval |round )?(?:timer|training|workout|session)\b/iy],
    ['skip', /(?:in between|between(?: (?:the rounds|each round|rounds|them|each|sets|the sets))?|after (?:each|every)(?: (?:round|one|set))?|(?:each|every|per) (?:round|set)|(?:followed|separated) by|alternating(?: between)?|alternates?|(?:an?|the|and|with|of|for|then|that|which|does|do|has|times|each)(?![a-z])|[,.;:])/iy],
  ], seconds: secondsOf, number: numberOf,
};
const ZH_WORK = '(?:练习|训练|运动|锻炼|工作|动作|冲刺|念书|跑步|跑|练|做|动)', ZH_REST = '(?:休息|歇|停|走路|走(?!路)|休(?!息))', ZH_TO = '(?:时间)?(?:改成|改为|换成|变成|改到|设为|是|为|:)?', ZH_ROUND = '(?:组|轮|个?回合|遍|次|趟)';
const ZH_ROUNDS = {
  steps: [
    ['rounds', rx(`(?:组数|轮数|回合数)${ZH_TO}(${ZN})${ZH_ROUND}?`, 'iuy')], ['rounds', rx(`(?:一共|总共|共)?(?:做|来)?(${ZN})${ZH_ROUND}`, 'iuy')],
    ['activity', rx(`(${ZH_DOING})`, 'uy')],
    ['pair', rx(`(${ZDUR})的?${ZH_WORK}[,、]?(${ZDUR})的?${ZH_REST}`, 'iuy')],
    ['work', rx(`(${ZDUR})一(?:组|轮|个?回合)`, 'iuy')],
    ['noRest', /(?:不休息|不用休息|无休息|没有休息|不要休息)/uy],
    ['work', rx(`${ZH_WORK}${ZH_TO}(${ZDUR})`, 'iuy')], ['rest', rx(`${ZH_REST}${ZH_TO}(${ZDUR})`, 'iuy')],
    ['work', rx(`(${ZDUR})的?${ZH_WORK}(?!${ZN})`, 'iuy')], ['rest', rx(`(${ZDUR})的?${ZH_REST}(?!${ZN})`, 'iuy')],
    ['bare', rx(`(${ZDUR})`, 'iuy')],
    ['kind', /(?:间歇|高强度|健身|hiit|运动|锻炼)*(拳击|训练)?(?:间歇)?(?:计时器|定时器|计时|训练)的?/iuy],
    ['skip', /(?:(?:高强度)?间歇|每(?:一)?(?:组|轮|个?回合|次|遍)|各?组(?:之)?间|中间|之间|然后|和|再|[,.;:、])/uy],
  ], seconds: zhSeconds, number: zhNumber,
};
/** Reads the sentence from left to right, part by part: { work, rest, rounds, boxing | workout }, or null when something is left over. */
function partsOfRounds(s, { steps, seconds, number }) {
  const out = {}, plainUnits = [];
  let at = 0, before = '';
  const set = (key, value) => { if (key in out || !Number.isFinite(value)) return false; out[key] = value; return true; };
  while (at < s.length) {
    if (s[at] === ' ') { at++; continue; }
    let found = null;
    for (const [is, re] of steps) { re.lastIndex = at; const m = re.exec(s); if (m?.[0]) { found = [is, m]; break; } }
    if (!found) return null;
    const [is, m] = found;
    at += m[0].length;
    if (is === 'rounds') { if (!set('rounds', number(m[1]))) return null; }
    else if (is === 'adjective') { if (!set('rounds', number(m[1])) || !set('work', seconds(m[2]))) return null; }
    else if (is === 'work' || is === 'rest') { if (!set(is, seconds(m[1]))) return null; if (/s\b|sec|秒/i.test(m[1]) && !/m|分/i.test(m[1])) plainUnits.push(is); }
    else if (is === 'activity') { if (out.doing) return null; out.doing = m[1]; }
    else if (is === 'pair') { if (!set('work', seconds(m[1])) || !set('rest', seconds(m[2]))) return null; }
    else if (is === 'noRest') { if (!set('rest', 0)) return null; }
    else if (is === 'workBare' || is === 'restBare') { const key = is.slice(0, 4); if (!set(key, number(m[1]))) return null; out.unitless = key; }
    // a time without a word for it is the work, but only right behind the rounds: "40 seconds rest 20 seconds" can be read two ways
    else if (is === 'bare') { if ((steps === EN_ROUNDS.steps && before !== 'rounds') || !set('work', seconds(m[1]))) return null; out.guessed = true; if (!/(?:\bof|\beach|per round|per set|每[组轮次]?|每个?回合)\s*$/iu.test(s.slice(0, at - m[0].length)) && !/\b(?:each|per round)$/i.test(m[0])) out.unsaid = true; }
    else if (is === 'kind') { if (out.kind) return null; out.kind = true; if (/^(?:boxing|拳击)$/i.test(m[1] ?? '')) out.style = 'boxing'; else if (/workout|training$|训练/i.test(m[0]) && !/interval|间歇|hiit/i.test(m[0])) out.style = 'workout'; }
    if (is === 'skip' && /^(?:in between|between|中间|之间|各?组)/i.test(m[0]) && before !== 'rest') out.between = true;
    if (is !== 'skip') before = is;
  }
  const both = out.unitless && !plainUnits.length && out.work >= 10 && out.work <= 120 && out.rest >= 5 && out.rest <= 120;      // "40 on 20 off": seconds
  if (out.unitless && !both && !plainUnits.some((k) => k !== out.unitless)) return null;      // "40 seconds on, 20 off" is clear, "3 minutes on, 30 off" is not
  if (out.between && !('rest' in out)) return null;      // "90 seconds between sets" is the rest
  if (out.unsaid && !('rest' in out)) return null;      // "8 rounds, 20 minutes": of each, or all of them?
  return out;
}
const NUMBER = rx(NUM), ZH_NUMBER = rx(ZN), SO_MANY = rx(ROUND), ZH_SO_MANY = /[组轮遍次趟]|回合/u;      // the words every way of saying how many rounds has (ZH_ROUND)
const goodPart = (n) => Number.isInteger(n) && n >= 10 && n <= 3600, goodRest = (n) => n === 0 || goodPart(n), goodRounds = (n) => Number.isInteger(n) && n >= 2 && n <= 30;
function rounds(body, lang, name) {
  const zh = HAN.test(body), text = zh ? simple(body) : body;
  // so many rounds: without a number and a word such as "rounds" or "times" there are none, and the long rules above need not be made ready (a second, the first time)
  if (!(zh ? ZH_SO_MANY : SO_MANY).test(text) || !(zh ? ZH_NUMBER : NUMBER).test(text)) return null;
  const p = partsOfRounds(text, zh ? ZH_ROUNDS : EN_ROUNDS);
  if (!p || !goodRounds(p.rounds) || !goodPart(p.work) || !goodRest(p.rest ?? 0)) return null;
  return recipe('rounds', { name: name || (p.doing ? cut(title(p.doing), NAME) : ownName(p.style ?? 'rounds', written(body, lang))), work: p.work, rest: p.rest ?? 0, rounds: p.rounds });
}

// ---- daily ----
const TICK = '(?:tick(?:s|ing)?(?: off)?|check(?:s|ing)? off|cross(?:es|ing)? off)', DAY = '(?:(?:every|each) (?:single )?day|daily|once a day|per day)';
const DAILY_LIST = '(?:check ?list|tick ?list|habit (?:check ?list|tracker|list)|habits|routine|to-?do list|to do list)';
const DAILY = [
  rx(`^(?:my )?(?:habit list|daily to-?dos?|daily tasks)(?: with| of| for)?[:,]? (.+)$`),
  rx(`^(?:each|every) (?:day|morning|night),? (?:(?:let me|i want to|i need to) )?(?:check|tick) off:? (.+)$`),
  rx(`^(?:check|tick)(?: off)? (?:these|them) ${DAY}:? (.+)$`),
  rx(`^(?:my )?(?:daily|morning|evening|night(?:ly)?|bedtime) (?:check ?list|tick ?list|routine|chores|list)(?: with| of| for)?[:,]? (.+)$`),
  rx(`^(?:(?:plain|simple) )?(?:check ?list|tick ?list)[:,] ?(.+)$`),
  rx(`^(?:reminds? me to )?${TICK}(?: (?:my|the) (?:daily )?(?:habits|routine|list))?:? ?(.+?),? ${DAY}$`),
  rx(`^${DAY},? (?:(?:i|we) (?:can |want to |have to )?)?${TICK}:? (.+)$`), rx(`^(?:reminds? me to )?${TICK} ${DAY}:? (.+)$`),
  rx(`^(?:my )?(?:daily|every ?day) ${DAILY_LIST}(?: app)?(?: with| for| of|:| to tick off| where i tick off|, with|,| that has)?:? (.+)$`),
  rx(`^(?:my )?${DAILY_LIST}(?: for (?:every|each) day)(?: with| of|:|,)?:? (.+)$`), rx(`^(?:my )?habit (?:tracker|check ?list)(?: with| for|:) (.+)$`), rx(`^(?:my )?${DAILY_LIST}(?: with| for| of|:) (.+?),? ${DAY}$`),
];
const ZH_DAILY_NOUN = '(?:习惯)?(?:清单|列表|打卡表|项目|事项)', ZH_TICK = '(?:打勾|打钩|打卡|勾选|勾掉|签到)';
const ZH_DAILY = [
  rx(`^(?:每天|每日)(.+[、和].+?)[,]?(?:做完)?(?:打勾|打钩|打卡)$`), rx(`^(?:每天|每日)?(?:家事|家务)[:,](.+[、和].+)$`), rx(`^睡前(?:检查|清单)[:,](.+[、和].+)$`),
  rx(`^(?:每天|每日)(?:打卡|打勾|打钩)[:,]?((?:[^:,、]+、)+[^:,、]+)$`),
  rx(`^(?:每天|每日)(?:都)?(?:提醒我)?(?:要)?(?:${ZH_TICK}(?:的)?(?:习惯)?${ZH_DAILY_NOUN}?|(?:的)?(?:要做的)?${ZH_DAILY_NOUN})(?:[:,](?:内容|项目)?(?:包括|有|是)?:?|(?:包括|里有|有):?)(.+)$`),
  rx(`^(?:每天|每日)(?:提醒我)?(?:打勾|勾选|勾掉)(.+[、和].+)$`), rx(`^习惯(?:打卡|清单):(.+)$`), rx(`^(.+?)[,:]?(?:每天|每日)(?:都)?(?:要)?${ZH_TICK}$`),
];
const NEW_DAY = /,?(?: and| that| which)?(?: it)? (?:resets?|is empty(?: again)?|starts? (?:again|over|empty|fresh)) (?:every|each) (?:day|morning|night)$/i;
const lines = (items) => { const out = items?.map((i) => i.replace(/^(?:to |my )/i, '')); return out && new Set(out.map((i) => i.toLowerCase())).size === out.length ? out : null; };
const knownLine = (line) => (HAN.test(line) ? known.zhHabit(simple(line)) : known.habit(line));
// one line alone has to be a habit we know; in a list of two or more, a line can be the person's own words
const listed = (items) => (items.length > 1 ? items.every((i) => knownLine(i) || (HAN.test(i) ? known.zhOwnLine(simple(i)) : known.ownLine(i))) : items.every(knownLine));
function daily(body, lang, name) {
  const zh = HAN.test(body), s = zh ? body : body.replace(NEW_DAY, '');
  for (const re of zh ? [...ZH_DAILY, ...DAILY] : DAILY) {
    const m = match(s, re), items = m && lines(listOf(m[1], ITEM, 1, MOST_ITEMS));
    if (items && listed(items)) return recipe('daily', { name: name || ownName('daily', written(body, lang)), items });
  }
  return null;
}

// ---- countdown ----
const MONTHS = 'january february march april may june july august september october november december'.split(' ');
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\b\\.?';
const ORDINALS = 'first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth'.split(' ');
const DAY_NO = `(?:\\d{1,2}(?:st|nd|rd|th)?|(?:twenty|thirty)[- ](?:${ORDINALS.slice(0, 9).join('|')})|thirtieth|${ORDINALS.join('|')}|${SUB})(?![\\p{L}\\d])`;
const DATE = `(?:${MONTH} (?:the )?${DAY_NO}(?:,? \\d{4}(?!\\d))?|(?:the )?${DAY_NO}(?: of)? ${MONTH}(?:,? \\d{4}(?!\\d))?|\\d{4}-\\d{1,2}-\\d{1,2})(?:,? (?:this|next) year)?`;
const ZH_DATE = `(?:(?:\\d{4}年|今年|明年|后年)?${ZN}月${ZN}(?:日|号)?|\\d{4}-\\d{1,2}-\\d{1,2})`;
const FEASTS = [[/^(?:christmas(?: day)?|xmas)$/i, 12, 25], [/^christmas eve$/i, 12, 24], [/^boxing day$/i, 12, 26], [/^new year'?s eve$/i, 12, 31], [/^new year(?:'?s)?(?: day)?$/i, 1, 1], [/^halloween$/i, 10, 31], [/^valentine'?s?(?: day)?$/i, 2, 14], [/^st\.? patrick'?s day$/i, 3, 17],
  [/^圣诞节?$/u, 12, 25], [/^平安夜$/u, 12, 24], [/^元旦节?$/u, 1, 1], [/^国庆节?$/u, 10, 1], [/^情人节$/u, 2, 14], [/^万圣节$/u, 10, 31], [/^(?:劳动节|五一)$/u, 5, 1], [/^(?:儿童节|六一)$/u, 6, 1], [/^妇女节$/u, 3, 8]];
// 國慶節 and 兒童節 are other days in Taiwan and in Hong Kong: in traditional characters they need their date
const feastOf = (name) => (/國慶|兒童節/u.test(name) ? undefined : FEASTS.find(([is]) => is.test(simple(name))));
const YEARLY = /\b(?:birthday|anniversary)\b|生日|周年|纪念日/iu;
const real = (y, m, d) => { const t = new Date(y, m - 1, d, 12); t.setFullYear(y); return t.getMonth() === m - 1 && t.getDate() === d; };
/** The day as it is meant: { year, month, day }, the next one from today on; null when there is no such day. */
function nextDay(month, day, year, now) {
  if (!(month >= 1 && month <= 12 && day >= 1 && day <= 31) || (year && (year < 1900 || year > 2200 || !real(year, month, day)))) return null;
  const here = [now.getFullYear(), now.getMonth() + 1, now.getDate()], left = (y) => (y - here[0] || month - here[1] || day - here[2]) >= 0;
  if (year && left(year)) return { year, month, day };
  for (let y = here[0]; y <= here[0] + 8; y++) if (real(y, month, day) && left(y)) return { year: y, month, day };
  return null;
}
function dayNumber(text) {
  const s = text.toLowerCase().replace(/^the /, '');
  if (/^\d/.test(s)) return parseInt(s, 10);
  if (s === 'thirtieth') return 30;
  if (ORDINALS.includes(s)) return ORDINALS.indexOf(s) + 1;
  const [tens, one] = s.split(/[- ]/), at = ORDINALS.indexOf(one);
  return at >= 0 ? (tens === 'thirty' ? 30 : 20) + at + 1 : numberOf(s);
}
function dateOf(text, now) {
  const s = simple(text), iso = s.match(/^(\d{4})-(\d+)-(\d+)/);
  if (iso) return nextDay(Number(iso[2]), Number(iso[3]), Number(iso[1]), now);
  const zh = s.match(rx(`^(?:(\\d{4})年|(今年|明年|后年))?(${ZN})月(${ZN})`));
  if (zh) return nextDay(zhNumber(zh[3]), zhNumber(zh[4]), zh[1] ? Number(zh[1]) : zh[2] ? now.getFullYear() + ['今年', '明年', '后年'].indexOf(zh[2]) : 0, now);
  const m = s.match(rx(MONTH)), month = m && MONTHS.findIndex((x) => x.startsWith(m[0].toLowerCase().slice(0, 3))) + 1;
  if (!month) return null;
  const said = s.match(/\d{4}/)?.[0], rel = s.match(/(this|next) year$/i)?.[1].toLowerCase();
  if (said && rel) return null;
  const rest = tidy(s.replace(m[0], ' ').replace(/\d{4}|(?:this|next) year$|,/gi, ' ').replace(/\b(?:the|of)\b/gi, ' '));
  return nextDay(month, dayNumber(rest), said ? Number(said) : rel ? now.getFullYear() + (rel === 'next' ? 1 : 0) : 0, now);
}
const EN_MONTH_NAMES = MONTHS.map((m) => m[0].toUpperCase() + m.slice(1));
const dayText = ({ month, day }, lang) => (lang === 'en' ? `${EN_MONTH_NAMES[month - 1]} ${day}` : `${month}月${day}日`);
const NOT_AN_EVENT = /\b(?:after|before|since|following|eve of|prior|previous|and|or|by|leave|we|he|she|they|days?(?= (?:until|to|on))|full moon|easter|train|bus|flight number|event|show|countdown|\d+)\b/iu;
/** The name of the day, '' for none, null when it says something else as well. */
const NOT_A_DAY_NAME = /\b(?:sunset|sunrise|dawn|dusk|noon|midnight|morning|evening|night|in|as|with|are|is|long|am|pm)\b/i;
function eventOf(text, before = false) {
  const s = tidy(text).replace(/^(?:my|our|the|his|her|their) (?=\S)/i, '');
  if (!s) return '';
  if (HAN.test(s)) { const e = match(s, /^(?:我们的?|我的?|是|的|要去|要|去|有)*(.{1,12}?)(?:那天|当天|那一天|这天)?$/u)?.[1]; return e && !/[前后]/u.test(simple(e)) && (known.zhOccasion(simple(e)) || feastOf(e) || (before && !/[和与与、]|[春清端秋元腊除七重农阴历]|节|晨|晚|午|夜|带|用|大|英|中文|字/u.test(simple(e)))) ? e : null; }
  return size(s) <= NAME && wordsIn(s) <= 6 && /^[\p{L}\d][\p{L}\d'. -]*$/u.test(s) && !MORE.test(s) && !DOES.test(s) && !NOT_AN_EVENT.test(s) && !rx(DATE).test(s) && (known.occasion(tidy(text)) || known.occasion(s) || feastOf(s) || (before && !NOT_A_DAY_NAME.test(s))) ? s : null;
}
function targetOf(text, now) {
  let s = tidy(text).replace(/^[,:]+|[,:. ]+$/g, ''), yearly = false;
  const always = match(s, /^每年的?|,? (?:every|each) year$/iu);
  if (always) { yearly = true; s = tidy(s.slice(0, always.index) + s.slice(always.index + always[0].length)); }
  const feast = match(s, /^(?:the )?(?:next )?(.{2,20}?)(?:节?)(?:,? (\d{4}))?$/iu), plainFeast = feastOf(s) ? [s, s] : feast && feastOf(feast[1]) ? feast : null;
  if (plainFeast) { const [, month, day] = feastOf(plainFeast[1]), at = nextDay(month, day, Number(plainFeast[2] ?? 0), now); return at && !(plainFeast[2] && at.year !== Number(plainFeast[2])) ? { event: plainFeast[1], at, yearly: true } : null; }
  let m = match(s, rx(`^(${DATE}|${ZH_DATE})$`)), event = '', date = m?.[1];
  if (!date && (m = match(s, rx(`^(.{1,60}?)(?:,? is on |,? on |, | is |: ?| \\(| |是|在|,|\\()(${DATE})\\)?$`)) ?? match(s, rx(`^(.{1,60}?)(?:是|在|,|:|\\()*(${ZH_DATE})\\)?$`)))) [, event, date] = m;
  else if (!date && (m = match(s, rx(`^(${DATE}|${ZH_DATE})(?:,? for |,? is |, ?|: ?| - | |的|是)?(.{1,60})$`)))) [, date, event] = m;
  if (!date) return null;
  const said = simple(date).match(/\d{4}/)?.[0];
  const at = dateOf(date, now), name = eventOf(event, simple(s).indexOf(simple(event)) < simple(s).indexOf(simple(date)));
  if (said && at && at.year !== Number(said) && !YEARLY.test(simple(name ?? ''))) return null;
  return at && name !== null && { event: name, at, yearly: yearly || YEARLY.test(simple(name)) || Boolean(feastOf(name)) };
}
const UNTIL = "(?:until|till|'?til|to|before|for)", LEFT = '(?: (?:there are|are there|are|it is|i have|we have|remaining|remain|left|to go|still)){0,3}';
const EN_COUNTDOWN = [
  rx(`^((?:shows?|tells?|displays?|counts?|counting|calculates?|gives?)(?: me| us)? )?(?:down )?(?:(how many|the number of|all the|the) )?(?:days|sleeps)${LEFT} ${UNTIL} (.+)$`),
  rx(`^(counts?|counting) (down) ${UNTIL} (.+)$`), rx(`^(?:day )?(count ?down)(?: timer| clock)?(?: (${UNTIL}|of))?:? (.+)$`), rx(`^()()(?:my |our |the )?(.+) (?:day )?count ?down(?: timer)?$`),
];
function countdown(body, lang, name, now, app) {
  const make = (text) => {
    const t = targetOf(text, now);
    if (!t) return null;
    const own = t.event ? (HAN.test(t.event) ? t.event : title(t.event)) : dayText(t.at, written(body, lang));
    return recipe('countdown', { name: name || cut(own, NAME), ...t.at, yearly: t.yearly });
  };
  if (!HAN.test(body)) {
    for (const re of EN_COUNTDOWN) { const m = body.match(re); if (m) return !m[1] && /how many/i.test(m[2] ?? '') && !app ? null : make(m[3]); }      // "how many days until June 5" alone is a question
    return null;
  }
  let s = body, says = app, framed = false;
  const off = (re) => { const m = match(s, re); if (m?.[0]) s = s.slice(0, m.index) + s.slice(m.index + m[0].length); return Boolean(m?.[0]); };
  if (off(/^(?:显示|看看|告诉我|数一数|数一下|数|算一算|算一下|算|计算)/u)) says = true;
  if (off(/^(?:倒数日?|倒计时)[,:]?/u)) says = framed = true;
  off(/^(?:到|离|距离|距)/u);
  if (off(/,?(?:还有|还剩下?|剩下?)(?:多少|几)[天日]$/u)) framed = true;
  if (off(/的?(?:倒计时|倒数日?)$/u)) says = framed = true;
  return says && framed && s ? make(s) : null;
}

// ---- picker ----
const PICK = '(?:(?:randomly|fairly) )?(?:pick|choose|decide)s?(?! up\\b| me up\\b)(?: (?:at random|randomly|for (?:me|us)))?';
const WHO = "(?:who|what|where|which)(?: [\\p{L}'-]+){1,5}?", WHO_SURE = '(?:who (?:pays|cooks|drives|starts|begins|goes first|plays first|washes up|does the dishes))';
const PICKER = [
  rx(`^draws? (?:one )?(a )?name(?: out of| from|:) ?(.+)$`), rx(`^(?:a )?random [\\p{L}' ]{1,20}?()(?: from| between| out of) ?(.+)$`),
  rx(`^(?:randomly|at random),? ${PICK} (?:my |our |the |a )?()(?:[\\p{L}']+ ){0,2}[\\p{L}']+(?::| from| between| out of) ?(.+)$`),
  rx(`^spin for (${WHO_SURE})(?::|,| from| between) ?(.+)$`), rx(`^(?:a )?picker()(?: with| between| from| of|:|,) ?(.+)$`),
  rx(`^(?:a )?random (?:choice|pick|chooser|picker)()(?: between| from| of|:|,) ?(.+)$`),
  rx(`^let chance decide (${WHO_SURE})(?::|,| from| between) ?(.+)$`),
  rx(`^${PICK} ((?:an? )?(?:dinner|lunch|breakfast))(?: ?[:,]| from| between| among) ?(.+)$`),
  rx(`^${PICK} (${WHO})(?::| ?,| from| between| among| out of) ?(.+)$`), rx(`^${PICK} (an? (?:random )?[\\p{L}]+(?: [\\p{L}]+)?|some(?:one|body))(?: at random| randomly)?(?::| from| between| among| out of|,) ?(.+)$`),
  rx(`^${PICK} ()(?:one(?: of these| of them)?(?: at random| randomly)?(?::| of| from| between| among| out of)|from|between|among|out of|:) ?(.+)$`),
  rx(`^${PICK} ()(?!an? )(.+?)(?: at random| randomly)?$`), rx(`^draws? (an? (?:random )?name)(?: from|:) ?(.+)$`), rx(`^random(?: name| choice)? picker(?: for| with|:| between)() (.+)$`),
];
const ZH_LIST_IS = '(?:选项|名单|候选)?(?:包括|是|有|为)?:?', ZH_WHO = '谁[^,:、]{1,8}', ZH_WHAT = '(?:一个|一种)?(?:[吃喝看玩去做听学](?:什么|哪[里儿个家]?)|[^,:、一个选项]{1,5})';
const ZH_PICK = '(?:抽签|抓阄|随机(?:选择|选|抽取|抽|挑)|选择|选|挑|抽)(?:出|一下)?(?:一个人|一个|一位|一种|一人)?';
const ZH_PICKER = [
  rx(`^()(.+[、,].+|.+还是.+)[,](?:帮我|帮我们)?(?:随机|随便|抽签)(?:帮我)?(?:挑|选|抽)(?:出)?一个$`),
  rx(`^()(?:帮我们?)?(?:随机|随便)(?:帮我们?)?(?:挑|选|抽|决定)(?:出)?一[个种部]?[^,:、]{0,6}[,:](.+)$`),
  rx(`^(?:${ZH_PICK})?(?:[,:]?(?:来)?决定)?(${ZH_WHO}|${ZH_WHAT})?[:,]${ZH_LIST_IS}(.+)$`),
  rx(`^()(?:从|在)(.+)(?:里面|当中|之中|之间|里|中)(?:随机|抽签|帮我|来)*(?:选择|选|抽|挑)(?:出)?(?:一个人|一个|一位|一种|一人)$`),
];
const knownChoice = (one) => (HAN.test(one) ? known.zhChoice(simple(one)) : known.choice(one));
function choicesOf(text, sure = false) {
  const items = listOf(text, CHOICE, 2, MOST_CHOICES);
  return items?.every((c) => knownChoice(c) || (sure && (HAN.test(c) ? known.zhOwnChoice(simple(c)) : known.ownChoice(c)))) && !items.every((c) => COLOURS.test(simple(c))) ? items : null;
}
function picker(body, lang, name) {
  const random = /\brandom|\bchance\b|^spin\b|\bpicker\b|随机|随便|抽/iu.test(simple(body));      // said outright: any words can be the choices
  const make = (own, choices) => choices && recipe('picker', { name: name || cut(own || ownName('picker', written(body, lang)), NAME), choices });
  if (!HAN.test(body) || /^[a-z]/i.test(body)) {
    const plainName = (w) => /^[\p{L}'-]+$/u.test(w) && (known.choice(w) || known.choice(title(w)));
    const sure = body.match(rx(`^${PICK} (${WHO_SURE}) (.+)$`)), who = sure && !/[,:]/.test(sure[2]) && sure[2].split(/ or /i);
    if (who && who.length > 1 && who.every(plainName) && known.subject(sure[1])) return make(title(sure[1]), sure[2].split(/ or /i));
    for (const re of PICKER) {
      const m = body.match(re);
      if (!m) continue;
      const what = tidy(m[1]).replace(/\brandom /i, '');
      if (what && (/^an? (?:number|colou?r|card|letter|date|day|time|word|song|photo|team)s?\b/i.test(what) || MORE.test(what.replace(/^(?:who|what|which|where)\b/i, '')) || /\b(?:and|or|near|recipe|two|three)\b/i.test(what))) return null;
      if (/^(?:one|two|three|\d+) of\b|^(?:up|me|whether|a number|numbers)\b/i.test(m[2])) return null;
      const own = !what || /^(?:some(?:one|body)|an? (?:name|person|one|winner|option))$/i.test(what) ? '' : /^an? /i.test(what) ? title(`pick ${what}`) : title(what);
      const choices = !what || known.subject(what) ? choicesOf(m[2], random || (Boolean(what) && !/^an? /i.test(what))) : null;
      if (choices) return make(own, choices);
      if (what) return null;
    }
    return null;
  }
  for (const re of ZH_PICKER) {
    const m = match(body, re);
    if (!m || (re === ZH_PICKER[0] && !/^(?:抽|随机|选|挑|抓|决定)/u.test(simple(body)))) continue;
    let what = m[1] ?? '', list = m[2];
    const who = match(list, rx(`^(.+?)(${ZH_WHO})$`));
    if (who) { if (what) return null; list = who[1]; what = who[2]; }
    if (what && !known.zhSubject(simple(what))) return null;
    const own = !what ? '' : /谁|什么|哪/u.test(simple(what)) ? what.replace(/^一[个個种種]/u, '') : `${written(body, lang) === 'zh-Hant' ? '選' : '选'}${what}`;
    return make(own, choicesOf(list, random || /谁|什么|哪/u.test(what)));
  }
  return null;
}

/** A wish that surely fits one of the five kinds: { kind, name, icon, fields }; else null. */
export function recipeFor(wish, lang = 'en', now = new Date()) {
  if (typeof wish !== 'string' || !wish.trim() || wish.length > LONGEST) return null;
  const said = even(wish), zh = HAN.test(said) && !/^[a-z']+ /i.test(said), { body, app, name } = (zh ? zhUnwrap : unwrap)(said);
  if (!body || (/\?$/.test(said) && !app)) return null;
  const own = name && cut(HAN.test(name) ? name : title(name), NAME);
  return rounds(body, lang, own) ?? countdown(body, lang, own, now, app) ?? daily(body, lang, own) ?? picker(body, lang, own) ?? (zh ? zhCount : count)(body, lang, own);
}

// ---- changes ----
const texts = (v, least, many) => Array.isArray(v) && v.length >= least && v.length <= many && v.every((t) => typeof t === 'string' && t.trim());
const WHOLE = {
  count: (f) => typeof f.thing === 'string' && Number.isInteger(f.goal) && f.goal >= 0 && f.goal <= 9999, rounds: (f) => goodPart(f.work) && goodRest(f.rest) && goodRounds(f.rounds),
  daily: (f) => texts(f.items, 1, MOST_ITEMS), countdown: (f) => [f.year, f.month, f.day].every(Number.isInteger) && typeof f.yearly === 'boolean', picker: (f) => texts(f.choices, 2, MOST_CHOICES),
};
const whole = (r) => Boolean(r && typeof r === 'object' && Object.hasOwn(WHOLE, r.kind) && r.fields && typeof r.fields === 'object' && typeof r.fields.name === 'string' && WHOLE[r.kind](r.fields));
const SET = '(?:(?:make|set|change|let|put|move|have)(?: it| that)?(?: to| be)? )?', TO = '(?: to| is| of| be| at|:| =)?';
const ADD = /^(?:and |also )*(?:add|include)(?: also)? (.+?)(?: to (?:it|(?:the|my) (?:daily )?(?:check|tick)?list|the (?:choices|names|options)))?(?:,? (?:too|as well))?$/i, DROP = /^(?:and |also )*(?:remove|delete|drop|leave out|take out|take off|without)(?: the| my)? (.+?)(?: from (?:it|(?:the|my) (?:daily )?(?:check|tick)?list|the (?:choices|names|options)))?$/i;
const SWAP = /^(?:replace|swap) (.+?) (?:with|for|by) (.+)$|^change (.+?) (?:to|into) (.+)$/i, ZH_ADD = /^(?:再|也|还要|还)?(?:加上|加入|添加|增加|加)(?:一个|一项|个)?(.+?)$/u;
const ZH_DROP = /^(?:去掉|删掉|删除|移除|去除|拿掉|不要)(.+?)了?$|^把(.+?)(?:去掉|删掉|删除|移除|拿掉)$/u, ZH_SWAP = /^把(.+?)(?:换成|改成|改为)(.+)$/u;
const RENAME = /^(?:(?:re)?name it(?: to)?|rename (?:it|this|the app|this app)(?: to| as)?|call (?:it|this app)|change (?:the|its) name to|the name (?:should be|is)) "?([\p{L}\d][\p{L}\d' &-]{0,39})"?$/iu, ZH_RENAME = /^(?:把?(?:它的)?名字(?:改成|改为|换成|叫)|改名(?:为|叫|成|(?![字单單册冊额額次]))|(?:把它)?改叫(?:它|做|作)?|叫它(?:做|作))"?([\p{L}\d ·-]{1,20})"?$/u;
/** Which line is meant: the same words, or the only one that holds them. */
function meant(list, text) {
  const s = simple(tidy(text).toLowerCase()), low = list.map((t) => simple(t.toLowerCase())), at = low.indexOf(s);
  if (at >= 0) return at;
  const holds = low.map((t, i) => [` ${t} `, i]).filter(([t]) => (HAN.test(s) ? size(s) > 1 && t.includes(s) : s && t.includes(` ${s} `)));
  return holds.length === 1 ? holds[0][1] : -1;
}
// several new lines at once are judged as in the wish that made the list: the person's own words count
function changedList(list, s, most, many, least, knows, together = (more) => more.every(knows)) {
  const zh = HAN.test(s);
  let m = s.match(ADD) ?? (zh ? match(s, ZH_ADD) : null);
  if (m) {
    const more = /^(?:an?|the|more|some) /i.test(m[1]) ? null : lines(listOf(m[1], most, 1, many));
    const next = more && together(more) && [...list, ...more.filter((t) => !list.some((had) => had.toLowerCase() === t.toLowerCase()))];
    return next && next.length > list.length && next.length <= many ? next : null;
  }
  m = s.match(DROP) ?? (zh ? match(s, ZH_DROP) : null);
  if (m) {
    const text = m[1] ?? m[2], one = meant(list, text), some = one >= 0 ? [one] : ((HAN.test(text) ? zhParts(text) : enParts(text)) ?? []).map((t) => meant(list, t));
    const next = some.length && some.every((i) => i >= 0) ? list.filter((t, i) => !some.includes(i)) : null;
    return next && next.length >= least ? next : null;
  }
  m = s.match(SWAP) ?? (zh ? match(s, ZH_SWAP) : null);
  if (!m) return null;
  const [from, to] = [m[1] ?? m[3], m[2] ?? m[4]], at = meant(list, from), fresh = entry(to, most);
  return at >= 0 && fresh && knows(fresh) && !list.some((t) => t.toLowerCase() === fresh.toLowerCase()) ? list.map((t, i) => (i === at ? fresh : t)) : null;
}
const CHANGES = {
  count(f, s) {
    if (/^(?:no|remove the|without an?|drop the|delete the|take out the|forget the) (?:daily )?(?:goal|target)$/i.test(s) || /^(?:不要|去掉|取消|没有|删掉|不设)目标了?$|^目标(?:去掉|取消|不要)了?$/u.test(simple(s))) return { goal: 0 };
    const en = s.match(rx(`^${SET}(?:(?:the|my|a) )?(?:new )?(?:daily )?(?:goal|target)${TO} (${NUM})(?: ([\\p{L}' -]{1,40}?))??(?: (?:an?|per|each|every) day| daily)?$`)) ?? s.match(rx(`^${SET}(${NUM})(?: ([\\p{L}'-]{1,30}(?: of [\\p{L}]+)?))? (?:(?:an?|per|each|every) day|daily)$`));
    if (en && /^(?:times|reps)$/i.test(en[2] ?? '') && !/goal|target/i.test(s) && !rx(`^${SET.slice(0, -1)}`).test(s)) return null;
    if (en) return goodGoal(numberOf(en[1])) && sameThing(en[2], f.thing) ? { goal: numberOf(en[1]) } : null;
    const zh = match(s, rx(`^把?(?:每天的?|每日的?)?目标(?:数)?(?:改成|改为|改到|换成|设为|设成|定为|变成|是|为|:)?(${ZN})(?:${ZH_UNIT})?(.{0,8})$`)) ?? match(s, rx(`^(?:改成|改为)?(?:每天|每日|一天)(${ZN})${ZH_UNIT}(.{0,8})$`));
    return zh && goodGoal(zhNumber(zh[1])) && (!zh[2] || simple(f.thing).endsWith(simple(zh[2]))) ? { goal: zhNumber(zh[1]) } : null;
  },
  rounds(f, s) {
    const zh = HAN.test(s), t = simple(s);
    // the number of rounds alone: "six rounds", "六组"
    const alone = zh ? t.match(rx(`^(${ZN})${ZH_ROUND}$`)) : s.match(rx(`^(${NUM}) rounds?$`));
    if (alone) { const n = (zh ? zhNumber : numberOf)(alone[1]); return goodRounds(n) ? { rounds: n } : null; }
    if (!(zh ? /改|换|设|变|每|加|减|多|少|不休息|不要休息|取消休息/u.test(t) : /^(?:make|set|change|let|put|move)\b|^(?:add|do|have) .*\brounds?\b|^(?:no|without) rest\b|\b(?:more|fewer|less) rounds?\b/i.test(s))) return null;
    if (!zh && /^add (?:a|one|another) (?:more )?round$/i.test(s)) return goodRounds(f.rounds + 1) ? { rounds: f.rounds + 1 } : null;
    const more = zh ? t.match(rx(`^(?:再加|再来|加|多|少|减)(${ZN})${ZH_ROUND}$`)) : s.match(rx(`^(?:add |do )?(${NUM}) (?:(?:more|fewer|less) rounds?|rounds? (?:more|fewer|less))$`));
    if (more) { const by = (zh ? zhNumber : numberOf)(more[1]) * (/^[少减]|fewer|less/iu.test(t) ? -1 : 1); return goodRounds(f.rounds + by) ? { rounds: f.rounds + by } : null; }
    const rest = zh ? t.replace(/^(?:把|将)?(?:它)?(?:改成|改为|换成|变成|设为|改)?(?:每(?:一)?(?:组|轮|次)的?(?=休息|练|训练|运动))?/u, '') : s.replace(rx(`^${SET}(?:(?:the|a) (?=work|rest|break|pause))?`), '');
    const p = partsOfRounds(rest, zh ? ZH_ROUNDS : EN_ROUNDS);
    if (!p || p.kind || (p.guessed && !(zh ? /^每/u.test(t) || p.rounds : p.rounds))) return null;
    const next = { ...('work' in p ? { work: p.work } : {}), ...('rest' in p ? { rest: p.rest } : {}), ...('rounds' in p ? { rounds: p.rounds } : {}) };
    return Object.keys(next).length && WHOLE.rounds({ ...f, ...next }) ? next : null;
  },
  daily(f, s) { const items = changedList(f.items, s, ITEM, MOST_ITEMS, 1, knownLine, listed); return items && { items }; },
  picker(f, s) { const choices = changedList(f.choices, s, CHOICE, MOST_CHOICES, 2, knownChoice); return choices && { choices }; },
  countdown(f, s, now) {
    if (/^(?:make it )?(?:every year|yearly)$|^每年(?:都数)?$/iu.test(simple(s))) return { yearly: true };
    const m = match(s, rx(`^${SET}(?:(?:the|its) )?(?:(?:new )?date )?(?:(?:to|is|it's|it is|on|now|for) ){0,3}(${DATE})(?: instead)?$`)) ?? match(s, rx(`^把?(?:它|日期|时间)?(?:改成|改到|改为|换成|换到|推迟到|提前到|是)?(${ZH_DATE})$`));
    if (m && !/^(?:make|set|change|let|put|move|have)\b|\bdate\b|\binstead$|改|换|推迟|提前|日期/iu.test(simple(s))) return null;
    const at = m && dateOf(m[1], now);
    // a day years ahead stays in its year when only the day changes
    return at && !/\d{4}|year$|[今明后後]年/iu.test(m[1]) && f.year > now.getFullYear() + 1 && real(f.year, at.month, at.day) ? { ...at, year: f.year } : at;
  },
};
/** What a sentence changes in an app made this way: the whole recipe with its new fields; null when it is not surely a
 *  change of fields, or would change nothing. alreadySo: a sentence that asks for what is there already gives the recipe
 *  with same: true instead. */
export function changedRecipe(was, said, lang = 'en', now = new Date(), { alreadySo = false } = {}) {
  if (!whole(was) || typeof said !== 'string' || !said.trim() || said.length > LONGEST || /[?？]\s*$/.test(said)) return null;
  const zh = HAN.test(said), name = typeof was.name === 'string' && was.name.trim() ? was.name : was.fields.name;
  let s = even(said).replace(/[.! ]+$/, '');
  s = (zh ? s.replace(/^(?:请|請|麻烦|麻煩|帮我|幫我|那|就)+/u, '').replace(/(?:吧|谢谢|謝謝)$/u, '') : s.replace(POLITE, '').replace(/[, ]+(?:please|for me|now|thanks|thank you)$/i, '')).trim();
  const called = s.match(RENAME) ?? match(s, ZH_RENAME);
  if (called) {
    const next = cut(HAN.test(called[1]) ? called[1] : title(tidy(called[1])), NAME);
    if (/^(?:a (?:day|night|week|wrap|draw|tie)|nothing|quits|off|even|sick|in|out|up|back|later|now|soon|today|tonight|tomorrow|done|good|fine|that|this|it|again|here|over|first|last|wrong|right|whatever|anything|something|when\b.*)$/i.test(called[1]) || wordsIn(next) > 8 || next === name) return null;
    return recipe(was.kind, { ...was.fields, name: next });
  }
  const next = CHANGES[was.kind](was.fields, s, now);
  if (!next) return null;
  if (Object.entries(next).every(([key, v]) => JSON.stringify(v) === JSON.stringify(was.fields[key]))) return alreadySo ? { ...recipe(was.kind, was.fields, name), same: true } : null;
  const fields = { ...was.fields, ...next };
  if (was.kind === 'countdown' && (next.month || next.day)) {
    if (feastOf(name)) return null;                                          // Christmas on another day is another wish
    const before = ['en', 'zh'].find((l) => dayText(was.fields, l) === name);
    if (before) return recipe(was.kind, { ...fields, name: dayText(fields, before) });
  }
  return recipe(was.kind, fields, name);
}

// ---- the app ----
const FIRST = 'const FIELDS = {};', templates = new Map();
function template(kind) {
  if (!templates.has(kind)) {
    const code = fs.readFileSync(new URL(`./recipes/${kind}.js`, import.meta.url), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    if (!code.startsWith(`${FIRST}\n`)) throw new Error(`The template ${kind} does not begin with its fields.`);
    templates.set(kind, code);
  }
  return templates.get(kind);
}
/** The fields as a piece of code that is only data, whatever words are in them. */
const asData = (fields) => JSON.stringify(fields).replace(/[<\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
const lasting = (s, lang) => {
  if (lang === 'en') return [Math.floor(s / 60) && `${Math.floor(s / 60)} minute${s < 120 ? '' : 's'}`, s % 60 && `${s % 60} seconds`].filter(Boolean).join(' ');
  return `${s >= 60 ? `${Math.floor(s / 60)}${s % 60 ? '分' : lang === 'zh-Hant' ? '分鐘' : '分钟'}` : ''}${s % 60 ? `${s % 60}秒` : ''}`;
};
const joined = (list, last) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} ${last} ${list.at(-1)}` : list[0]);
const ABOUT = {
  count: (f, lang) => (lang === 'en' ? `Counts your ${f.thing}, ${f.goal ? `${f.goal} a day` : 'new each day'}` : lang === 'zh' ? `每天数一数${f.name}${f.goal ? `，目标${f.goal}` : ''}` : `每天數一數${f.name}${f.goal ? `，目標${f.goal}` : ''}`),
  rounds: (f, lang) => { const [work, rest] = [lasting(f.work, lang), lasting(f.rest, lang)]; return lang === 'en' ? `${f.rounds} rounds of ${work} work${f.rest ? ` and ${rest} rest` : ''}` : lang === 'zh' ? `${f.rounds}组，每组${work}${f.rest ? `，休息${rest}` : ''}` : `${f.rounds}組，每組${work}${f.rest ? `，休息${rest}` : ''}`; },
  daily: (f, lang) => (lang === 'en' ? `To tick off every day: ${joined(f.items, 'and')}` : `每天打勾：${f.items.join('、')}`),
  countdown: (f, lang) => {
    const day = dayText(f, lang), own = f.name === day ? '' : f.name;
    if (lang === 'en') return `Counts the days until ${day}${own ? `: ${own}` : ''}`;
    return lang === 'zh' ? `倒数到${day}${own ? `：${own}` : ''}` : `倒數到${day}${own ? `：${own}` : ''}`;
  },
  picker: (f, lang) => (lang === 'en' ? `Picks one: ${joined(f.choices, 'or')}` : lang === 'zh' ? `随机选一个：${f.choices.join('、')}` : `隨機選一個：${f.choices.join('、')}`),
};
/** Sentences the app understands from anywhere; the marks of the patterns themselves cannot come out of a wish. */
function hearsOf({ kind, fields }) {
  if (kind === 'daily') return { en: ['I (did|finished) [my] {text}'], zh: ['我(做完|完成)了{text}'] };
  if (kind !== 'count') return null;
  const thing = tidy(fields.thing.replace(/[()[\]{}|]/g, ' '));
  if (!thing) return null;
  if (!HAN.test(thing)) return { en: [`I (did|had|made) {number} ${thing}`, `{number} ${thing}`, ...(/\b(?:glass|cup|bottle|coffee|tea|water|beer)/.test(thing) ? [`I drank {number} ${thing}`] : [])], zh: [] };
  const some = rx(`^${ZH_UNIT}`).test(simple(thing)) ? thing : `(个|個)${thing}`;      // 杯水 has its counting word already
  return { en: [], zh: [`我(做|喝|吃|看|读|讀|跑)了{number}${some}`, `{number}${some}`] };
}
/** The app of a recipe: { about, code }. */
export function appOf(made, lang = 'en') {
  const { kind, fields } = made, tongue = /^zh/.test(lang) ? (lang === 'zh-Hant' ? 'zh-Hant' : 'zh') : 'en', hears = hearsOf(made);
  const about = { kind: 'glasses', name: cut(made.name || fields.name, NAME), about: cut(ABOUT[kind](fields, tongue), 160), uses: [], recipe: { kind, fields }, ...(hears ? { hears } : {}) };
  return { about, code: template(kind).replace(FIRST, () => `const FIELDS = ${asData(fields)};`) };
}

const KEPT = {
  count: "{ v: 1, day: 'YYYY-MM-DD', n, past: { 'YYYY-MM-DD': n } }: the count of that day, and those of the six days before",
  rounds: '{ v: 1, began, paused, of: [work, rest, rounds] }: when the rounds began and when they were paused, in milliseconds (0: not), and the lengths in seconds they were begun with',
  daily: "{ v: 1, day: 'YYYY-MM-DD', done: [texts] }: the lines ticked on that day, by their text",
  picker: '{ v: 1, last: [texts] }: the last three results',
};
/** For the model that later changes such an app: what is kept in which form, never what is in it. */
export function keptForm(made) {
  const form = Object.hasOwn(KEPT, made?.kind ?? '') ? KEPT[made.kind] : '';
  return form ? `The app keeps one thing, under the key 'kept', in the form ${form}. Go on reading and writing it in that form, so that nothing is lost.` : 'The app keeps nothing with g.save.';
}
