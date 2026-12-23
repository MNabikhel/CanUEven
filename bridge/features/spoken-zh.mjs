// Cantonese and everyday ways of saying a timer, a reminder or a list, put into the words the rules know:
// "十分钟后嗌我熄火" is "十分钟后叫我熄火", "加牛奶落购物单度" is "把牛奶加到购物清单里". Only the words of
// the wish are changed, what a person named stays as said. A question is left as it was asked.
const ASKED = /[吗嗎]|会唔会|會唔會|点解|點解|有冇|点样|點樣|怎么|怎麼/u;
const TIMED = /熄|俾|畀|比多|提|叫|嗌|计时|計時|较|較|钟|鐘|后|後|掐/u;
const LIST = '(?:购物清单|購物清單|购物单|購物單|清单|清單|单子|單子|单|單|list)';
const SHOP = /购物|購物/u;
const DIGITS = { 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十一: 11 };
const onList = (item, list = '') => `把${item}加到${SHOP.test(list) ? '购物清单' : '清单'}里`;

const TIMER = '(?:计时器|計時器|定时器|定時器|倒计时|倒計時)';
const LENGTH = '([\\d零一二两兩三四五六七八九十半]+(?:个|個)?(?:半)?(?:分钟|分鐘|秒钟|秒鐘|秒|小时|小時|钟头|鐘頭))';

/** A wish about timers, the whole sentence: the usual words for it, or null. */
function timed(s) {
  if (new RegExp(`^(?:我)?(?:现在|現在)?(?:一共)?有(?:哪些|哪几个|哪幾個|几个|幾個|什么|什麼)${TIMER}(?:在跑|在走)?$`, 'u').test(s)) return '计时器还剩多久';
  // more time for the one that runs: never a timer of its own, and "计时器" is not its name
  const more = s.match(new RegExp(`^(?:把|给|給)?${TIMER}(?:的?(?:时间|時間))?[，,]?\\s*(?:再)?(?:多)?加(?:多)?${LENGTH}$`, 'u'))
    ?? s.match(new RegExp(`^(?:再)?加${LENGTH}(?:到|给|給)${TIMER}(?:上|里|裡)?$`, 'u'))
    ?? s.match(new RegExp(`^再(?:给|給)${TIMER}${LENGTH}$`, 'u'));
  if (more) return `再加${more[1]}`;
  const named = s.match(new RegExp(`^(?:再)?(定|设|設)(?:一)?(?:个|個)([^的，,]{1,6})的${LENGTH}的?(${TIMER})$`, 'u'));
  if (named && !new RegExp(LENGTH, 'u').test(named[2])) return `${named[1]}一个${named[3]}的${named[2]}${named[4]}`;
  const again = s.match(new RegExp(`^再((?:定|设|設)(?:一)?(?:个|個)${LENGTH}的[^的，,]{1,8}${TIMER})$`, 'u'));
  return again ? again[1] : null;
}

/** A wish for a list, the whole sentence: the usual words for it, or null. */
function listed(s) {
  let m = s.match(new RegExp(`^(?:记低|記低|写低|寫低|记下|記下)(?:要)?(?:带|帶|买|買)([^，,。]{1,12})[，,]\\s*加(?:落|到)(?:张|張|个|個)?(${LIST})(?:度)?$`, 'u'))
    ?? s.match(new RegExp(`^(?:加|将|將|把|写低|寫低|记低|記低)([^，,。]{1,12}?)(?:加)?落(?:张|張|个|個)?(${LIST})度?$`, 'u'));
  if (m) return onList(m[1].replace(/^加/u, ''), m[2]);
  m = s.match(/^(?:记到|記到)(单子|單子|清单|清單|购物清单|購物清單)上?([^，,。]{1,12})$/u);
  if (m) return onList(m[2], m[1]);
  // something to buy is a line of the shopping list
  m = s.match(/^(?:帮我|幫我)?(?:记一下|記一下|记低|記低|记下|記下|写低|寫低|写下|寫下)[，,]?\s*要(?:买|買)([^，,。]{1,10})$/u)
    ?? s.match(/^(?:记得|記得)要?(?:买|買)([^，,。]{1,10})[，,]\s*(?:帮我|幫我)?(?:列上|加上|写上|寫上|记上|記上)去?$/u);
  if (m && !/什|啥|咩|哪|多少|房|车|車|[吗嗎呢]/u.test(m[1])) return onList(m[1], '购物');
  if (/^(?:购物清单|購物清單|清单|清單|单子|單子)上面?(?:都)?有(?:什么|什麼|啥|咩)(?:呀|啊)?$/u.test(s)) return SHOP.test(s) ? '打开购物清单' : '打开清单';
  if (/^(?:看看|看一下|睇下|睇睇)我要(?:买|買)(?:啥|什么|什麼|咩)(?:呀|啊)?$/u.test(s)) return '打开购物清单';
  if (/^我(?:张|張)list有(?:咩|什么|什麼)(?:呀|啊)?$/u.test(s)) return '打开清单';
  return null;
}

// "六點九" in Cantonese is 6:45: the number after 點 counts in five minutes. Elsewhere it is not clear what is meant.
const FIVES = /([一二两兩三四五六七八九十]{1,3}[点點])(十一|[一二三四五六七八九十])(?=$|[，,]|叫|嗌|提|起身|起床|嘅|的)/u;
const CANTONESE = /[听聽][朝晚日]|[上下][昼晝]|朝早|嗌|起身|瞓|咗|嘅|喺|畀|俾|唔/u;
const WAKES = /叫|嗌|提|闹钟|鬧鐘/u;

/** A time said this way outside Cantonese wording: what to ask back, or null. */
export function unsureTime(text) {
  const s = String(text ?? '').trim().replace(/[。.！!\s]+$/u, '');
  if (s.length > 60 || ASKED.test(s) || CANTONESE.test(s) || !WAKES.test(s)) return null;
  const m = s.match(FIVES);
  if (!m || /^十/u.test(m[2])) return null;                               // "六点十" is ten past everywhere
  const h = m[1], n = DIGITS[m[2]];
  return `“${h}${m[2]}”是${h}${n * 5}分，还是${h}${n}分？请把分钟说完整再说一次。`;
}

export function asMandarin(text) {
  const said = String(text ?? '');
  if (!/[㐀-鿿]/u.test(said) || said.length > 60) return said;
  let s = said.trim().replace(/[。.！!？?\s]+$/u, '');
  if (ASKED.test(s)) return said;
  const known = listed(s) ?? timed(s);
  if (known) return known;
  const was = s;
  if (CANTONESE.test(was) && WAKES.test(was)) s = s.replace(FIVES, (all, hour, m) => `${hour}${DIGITS[m] * 5}分`);
  s = s.replace(/^(?:写低|寫低|记低|記低)[，,]?\s*/u, '记一下')
    .replace(/^(?:开始记|開始記)(?=.{0,4}(?:清单|清單))/u, '开个');
  if (TIMED.test(s)) {
    s = s.replace(/下[昼晝]/gu, '下午').replace(/[听聽]朝(?:早)?/gu, '明天早上').replace(/[听聽]晚/gu, '明天晚上').replace(/[听聽]日/gu, '明天').replace(/[迟遲]啲/gu, '晚点')
      .replace(/廿/gu, '二十')
      .replace(/([一二两兩三])(?:个|個)骨(?:钟|鐘)?/gu, (all, n) => `${DIGITS[n] * 15}分钟`)
      .replace(/(十一|[一二两兩三四五六七八九十])(?:个|個)字(?=[后後钟鐘]|$)/gu, (all, n) => `${DIGITS[n] * 5}分钟`)
      .replace(/嗌(?=(?:醒)?我)/gu, '叫')
      .replace(/(?<![唔不别別])提(?=我(?![们們的]))/gu, /[后後点點]|晚点|[迟遲]啲/u.test(was) ? '提醒' : '提')
      .replace(/^同我/u, '帮我')
      .replace(/(?:俾|畀|比)多(?=.{0,4}(?:分|秒|钟|鐘|小时|小時))/gu, '再加')
      .replace(/^(?:帮我|幫我|给我|給我)?掐(?:一)?(?:个|個)?(.{1,8}?)(?:的|嘅)?(?:表|錶)$/u, '计时$1')
      .replace(/^(?:帮我|幫我)?(?:较|較)(?:个|個)?(.{1,8}?[点點].{0,3}?)(?:嘅|的)?(?:闹钟|鬧鐘|钟|鐘)$/u, '设个$1的闹钟')
      .replace(/^(?:帮我|幫我)?(?:较|較)(?:个|個)?(.{1,8}?(?:分钟|分鐘|秒钟|秒鐘|秒|小时|小時|个钟|個鐘))(?:嘅|的)?(?:闹钟|鬧鐘|计时器|計時器|钟|鐘)?$/u, '计时$1')
      .replace(/^熄(?:咗|左)?佢$/u, 'stop它')
      .replace(/^熄(?:咗|左)?(?:个|個)?(?:计时器|計時器|timer|钟|鐘|闹钟|鬧鐘)$/iu, '停止计时器')
      .replace(/嘅/gu, '的');
  }
  return s === was ? said : s;
}
