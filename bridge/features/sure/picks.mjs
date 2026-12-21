// Things left to chance: a coin, dice, a number, a card. They come from the computer's own
// random source, because a model that is asked for a number tends to say 7.
import { randomInt } from 'node:crypto';
import { enNumber, zhNumber, isWhole, show, frac } from './numbers.mjs';
import { first } from './sums.mjs';

const MOST = 10;
const whole = (n, low, high) => (n && isWhole(n) && n.n >= BigInt(low) && n.n <= BigInt(high) ? Number(n.n) : null);
const how = (s) => (s === undefined ? 1 : /^(?:an?|the|my|some)$/.test(s) ? 1 : /^(?:a )?(?:pair|couple) of$/.test(s) ? 2 : whole(enNumber(s), 1, MOST));
const times = (n, fn) => Array.from({ length: n }, fn);
const say = (n) => show(frac(n)).text;

function coins(n, zh, random) {
  const got = times(n, () => random(0, 2)), name = zh ? ['正面', '反面'] : ['Heads', 'Tails'];
  if (n === 1) return name[got[0]];
  const heads = got.filter((x) => !x).length;
  return zh ? `${got.map((x) => name[x]).join('、')}\n正面 ${heads} 次，反面 ${n - heads} 次` : `${got.map((x) => name[x]).join(', ')}\nHeads ${heads}, tails ${n - heads}`;
}
function dice(n, sides, zh, random) {
  const got = times(n, () => random(1, sides + 1)), kind = sides === 6 ? '' : zh ? `（${sides} 面）` : ` (${sides} sides)`;
  return n === 1 ? `${got[0]}${kind}` : `${got.join(' + ')} = ${got.reduce((a, b) => a + b, 0)}${kind}`;
}
function number(a, b, zh, random) {
  const [low, high] = a < b ? [a, b] : [b, a];
  if (low === high || high - low > 1e12) return null;
  return `${say(random(low, high + 1))}\n${zh ? `（${say(low)} 到 ${say(high)}）` : `(from ${say(low)} to ${say(high)})`}`;
}
function card(zh, random) {
  const suit = random(0, 4), rank = random(0, 13);
  const en = ['Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'][rank], cn = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][rank];
  return zh ? `${'黑红梅方'[suit]}${['桃', '桃', '花', '块'][suit]}${cn}` : `${en} of ${['Spades', 'Hearts', 'Clubs', 'Diamonds'][suit]}`;
}
/** One of the things named: "pizza, sushi or tacos". */
function oneOf(text, split, random) {
  const things = text.split(split).map((t) => t.trim()).filter(Boolean);
  return things.length >= 2 && things.length <= 20 && things.every((t) => t.length <= 60 && t.split(/\s+/).length <= 5) && !/\d|^(?:two|three|four|five|six|some|several|a few|an?) \w+ (?:from|of|between)\b/i.test(text) ? things[random(0, things.length)] : null;
}

/** An English request, whole. raw keeps the commas and capitals. */
export function enPick(s, raw = s, random = randomInt) {
  let m;
  const ONCE = '(?: for me| again| please| now)*';
  if (/^heads or tails$/.test(s)) return coins(1, false, random);
  if ((m = first(s, `(?:flip|toss|throw)(?: me)? (?:(?<n>an?|the|my|[a-z\\d]+) )?coins?(?: (?<t>once|twice|[a-z\\d]+ times))?${ONCE}`))) {
    const n = m.t ? (m.t === 'once' ? 1 : m.t === 'twice' ? 2 : how(m.t.replace(/ times$/, ''))) : how(m.n);
    return n && (!m.t || how(m.n) === 1) ? coins(n, false, random) : null;
  }
  if ((m = first(s, `(?:roll|throw|toss)(?: me)? (?:(?<n>an?|the|some|(?:a )?(?:pair|couple) of|[a-z\\d]+) )?(?:(?<sides>[a-z\\d]+)[ -]sided )?(?<what>dice|die|dye|d(?<d>\\d{1,3}))(?: (?<t>once|twice|[a-z\\d]+ times))?${ONCE}`))) {
    const sides = m.d ? Number(m.d) : m.sides ? whole(enNumber(m.sides), 2, 100) : 6;
    const n = m.t ? (m.t === 'once' ? 1 : m.t === 'twice' ? 2 : how(m.t.replace(/ times$/, ''))) : how(m.n);
    return n && sides >= 2 && sides <= 100 && (!m.t || how(m.n) === 1) ? dice(n, sides, false, random) : null;
  }
  const PICK = '(?:(?:pick|choose|give me|generate|think of|tell me|say|draw|get me)(?: me)? )';
  if ((m = first(s, `${PICK}?(?:an? |any )?(?:random )?(?:whole )?number (?:between|from) (?<a>.+?) (?:and|to) (?<b>.+?)${ONCE}`))) { const a = whole(enNumber(m.a), -1e12, 1e12), b = whole(enNumber(m.b), -1e12, 1e12); return a === null || b === null ? null : number(a, b, false, random); }
  if (first(s, `${PICK}?(?:a |any )?random number${ONCE}`)) return number(1, 100, false, random);
  if (first(s, `(?:pick|draw|choose|give me)(?: me)? (?:a |any )?(?:random )?(?:playing )?card${ONCE}`)) return card(false, random);
  // things after "between", "from" or "of", or with an "or": not "randomly pick a song and play it"
  if ((m = raw.match(/^(?:randomly (?:pick|choose|select)|(?:pick|choose|select)(?: one)?(?: at random| randomly))[:,]? (.+?)$/i) ?? raw.match(/^(?:pick|choose|select)[:,]? (.+?)(?: at random| randomly)$/i))) return /^(?:\d+|two|three|four|five|six|seven|eight|nine|ten|some|several|a few|a couple)\b.* (?:of|from|between|among)\b/i.test(m[1]) || !/^(?:between|from|among|of|one of|one from):? /i.test(m[1]) && !/ or |,/i.test(m[1]) || / and (?:tell|play|book|give|then|read|show|explain|write)\b/i.test(m[1]) ? null : oneOf(m[1].replace(/^(?:one )?(?:between|from|among|of):? /i, ''), /\s*,\s*(?:or |and )?|\s+(?:or|and)\s+/i, random);
  return null;
}
/** A Chinese request (simplified, without spaces). */
export function zhPick(s, random = randomInt) {
  let m;
  const N = '(?<n>[\\d一二两三四五六七八九十]+)', count = (x) => (x === undefined ? 1 : whole(zhNumber(x), 1, MOST));
  if (/^(?:正面还是反面|正面反面|猜硬币)$/.test(s)) return coins(1, true, random);
  if ((m = first(s, `(?:抛|扔|掷|投|丢)(?:一下)?(?:${N}?(?:个|枚|次))?硬币(?:吧|看看)?`, `(?:抛|扔|掷|投|丢)${N}次硬币`, `(?:抛|扔|掷|投|丢)硬币${N}次`))) { const n = count(m.n); return n && coins(n, true, random); }
  if ((m = first(s, `(?:掷|扔|投|摇|丢|抛)(?:一下)?(?:${N}?(?:个|颗|粒|次))?(?:骰子|色子)(?:吧|看看)?`, `(?:掷|扔|投|摇|丢|抛)(?:骰子|色子)${N}次`))) { const n = count(m.n); return n && dice(n, 6, true, random); }
  const FROM = '(?:从|在)?(?<a>[-\\d一二两三四五六七八九十百千万零]+)(?:到|至|和(?=.+之间))(?<b>[-\\d一二两三四五六七八九十百千万零]+)', PICK = '(?:随机|随便)?(?:选|挑|抽|给|想|说|取|生成|来)(?:我)?(?:一)?(?:个)?(?:随机)?(?:的)?(?:数字|数|整数|随机数)?';
  if (/随|选|挑|抽|想/.test(s) && (m = first(s, `${FROM}(?:之间|中间|里|中|当中)?(?:的)?${PICK}`, `(?:随机|随便)?(?:选|挑|抽|给|想|说|取|生成|来)(?:我)?(?:一)?(?:个)?${FROM}(?:之间|中间)?(?:的)?(?:随机)?(?:数字|数|整数|随机数)`))) { const a = whole(zhNumber(m.a), -1e12, 1e12), b = whole(zhNumber(m.b), -1e12, 1e12); return a === null || b === null ? null : number(a, b, true, random); }
  if (/^(?:给我|来|生成|说)?(?:一)?(?:个)?随机(?:数|数字)$|^随机(?:选|给|说|生成)(?:我)?一个(?:数|数字)$/.test(s)) return number(1, 100, true, random);
  if (/^(?:抽|选|随机抽|来)(?:一)?张(?:扑克)?牌$/.test(s)) return card(true, random);
  return null;
}
