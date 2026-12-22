// Following a talk by what was heard: which points have been said (in any order), and where in a
// script the speaker is. Plain comparing of words, no model: the same words always give the same
// result. Used by stage.js on the page.
//
// What is heard comes in pieces of a few seconds with mistakes in them (a name misheard, a word
// left out), and people never say a point word for word. So words are compared by their stem and
// with a letter or two of difference, and a point counts as said when enough of the words that
// matter in it were heard within a short while.

const HAN = /[\u3400-\u9fff\uf900-\ufaff]/;
const TOKEN = /[\u3400-\u9fff\uf900-\ufaff]|[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
const ONES = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, first: 1, second: 2, third: 3, fourth: 4, fifth: 5 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
// Words that say nothing about which point is meant.
const COMMON = new Set(('a an the and or but if so as at by for from in into of off on onto to up with about than then that this these those there here it its is are was were be been being am '
  + 'i me my we us our you your he him his she her they them their who what when where why how which not no yes do does did done have has had will would can could should may might must shall '
  + 'just very really also too only more most much many some any all each every other another own same such let lets get got go going say said tell talk know well now ok okay um uh thing something').split(' '));
const COMMON_HAN = new Set('的了是在和与與我你他她它们們这這那也就都而及着著过過吗嗎呢吧啊把被对對于於之其为為个個一不有要会會到说說以上下中来來去请請');

const digits = '零一二三四五六七八九';
function stem(w) {
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ied')) w = `${w.slice(0, -3)}y`;
  else if (w.length > 4 && w.endsWith('ies')) w = `${w.slice(0, -3)}y`;
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith('ly')) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
  if (w.length > 3 && w.at(-1) === w.at(-2)) w = w.slice(0, -1);          // planned -> plann -> plan
  return w;
}
/** The words of a text, ready to compare: [{ w, common, from, to }], from and to the place in the text.
 *  What stands in [square brackets] is a note to the speaker and is not expected to be said. */
export function wordsOf(text) {
  const s = String(text ?? ''), out = [];
  const silent = [...s.matchAll(/\[[^\]\n]*\]/g)].map((m) => [m.index, m.index + m[0].length]);
  // 3,000 is one number, 12% is "12 percent"; the length stays as it is
  const plain = s.replace(/(\d),(?=\d{3}\b)/g, '$1\u2019');
  let note = 0;                                                            // the first note that does not end before this word
  for (const m of plain.matchAll(TOKEN)) {
    const from = m.index, to = from + m[0].length;
    while (note < silent.length && silent[note][1] <= from) note++;
    if (note < silent.length && from >= silent[note][0]) continue;
    const add = (w, common = COMMON.has(w)) => out.push({ w: common || HAN.test(w) ? w : stem(w), common, from, to });
    if (HAN.test(m[0])) { const n = digits.indexOf(m[0]); add(n > 0 ? String(n) : m[0], COMMON_HAN.has(m[0])); continue; }
    let w = m[0].normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/’/g, "'");
    if (/^\d+('\d{3})+$/.test(w)) w = w.replace(/'/g, '');
    // "we're" is heard as "we are" as often as not
    const short = w.match(/^(.+?)(?:'(re|ll|ve|m|s|d)|(n't))$/);
    if (short) { add(short[1]); if (short[3]) add('not'); else if (short[2] !== 's' && short[2] !== 'd') add({ re: 'are', ll: 'will', ve: 'have', m: 'am' }[short[2]]); continue; }
    w = w.replace(/'/g, '');
    if (w in TENS) { add(String(TENS[w])); continue; }
    if (w in ONES) {
      const n = ONES[w], last = out.at(-1);                               // "twenty five" -> 25
      if (n > 0 && n < 10 && last && /^[2-9]0$/.test(last.w) && !/\d/.test(s.slice(last.from, last.to)) && /^[\s-]$/.test(s.slice(last.to, from))) { last.w = String(Number(last.w) + n); last.to = to; }
      else add(String(n));
      continue;
    }
    const big = w.match(/^(\d+?)(000000|000)$/);                          // 3000 is heard as "three thousand"
    if (big) { add(big[1]); add(stem(big[2].length === 3 ? 'thousand' : 'million')); continue; }
    if (/^[1-9]00$/.test(w)) { add(w[0]); add(stem('hundred')); continue; }
    const joined = w.match(/^(\d+)(st|nd|rd|th|k|m)$/);
    if (joined) { add(joined[1]); if (joined[2] === 'k' || joined[2] === 'm') add(stem(joined[2] === 'k' ? 'thousand' : 'million')); continue; }
    add(w);
    if (/^\d+$/.test(w) && s[to] === '%') add('percent');
  }
  return out;
}

// How a Chinese character sounds. Speech comes back with another character of the same sound as
// often as not, so characters are compared by sound too. Every browser can sort Chinese by its
// sound: STARTS holds the first character of each syllable in that order, and SOUNDS its spelling,
// without tones and with the pairs that are easily mixed up made one (zh and z, ing and in).
// Checked against a pronouncing dictionary: right for 99 of 100 of the 6763 most used characters.
const STARTS = '吖哎安肮凹丷挀扳邦勹卑奔伻屄边灬憋汃冫癶峬嚓偲参仓撡冊嵾曽叉拆辿伥抄车抻阷吃充抽出揣巛刅吹旾逴呲匆凑粗汆崔邨搓咑呆丹当刀嘚灯氐敁刁爹丁丟东吺厾耑垖吨多妸奀儿发帆匚飞分丰仏紑夫旮侅甘冈皋戈根刯工勾估瓜乖关光归丨呙哈咍佄夯茠诃黒拫亨叿齁乎花怀欢巟灰昏吙丌加戋江艽阶巾坕冂丩凥姢噘军咔开刊忼尻匼肎劥空抠扝夸蒯宽匡亏坤扩垃来兰啷捞仂雷崚哩奁良撩毟拎伶溜龙瞜噜驴娈掠抡啰妈埋嫚牤猫嚒枚椚擝咪宀喵乜民名摸哞毪拏腉囡囔孬疒娞恁妮拈娘鸟捏囜宁妞农羺奴女疟喔讴妑拍眅乓抛呸喷匉丕囨剽氕姘乒钋娝仆七掐千呛悄苆亲靑卭丘区奍炔夋呥穣娆惹人扔日戎厹邚堧婑瞤捼仨毢三桒掻閪森杀筛山伤弰奢申升尸収书刷衰闩双脽吮说厶忪凁苏狻夊孙唆他囼坍汤夲忑熥剔天旫帖厅囲偷凸湍推吞乇屲歪弯尢危昷翁挝乌夕呷仙乡灱些心星凶休吁吅削坃丫恹央幺倻一囙应哟佣优込囦曰晕帀災兂匨傮则贼怎囎扎夈枬张佋蜇贞凧之中州朱抓专妆隹宒拙乲宗邹租钻厜尊嘬';
const SOUNDS = ('a ai an ang ao ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu ca cai can cang cao ce cen ceng cha chai chan chang chao che chen '
  + 'cheng chi chong chou chu chuai chuan chuang chui chun chuo ci cong cou cu cuan cui cun cuo da dai dan dang dao de deng di dian diao die ding diu dong '
  + 'dou du duan dui dun duo e en er fa fan fang fei fen feng fo fou fu ga gai gan gang gao ge gen geng gong gou gu gua guai guan guang gui gun guo ha hai '
  + 'han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun ka kai kan kang '
  + 'kao ke ken keng kong kou ku kua kuai kuan kuang kui kun kuo la lai lan lang lao le lei leng li lian liang liao lie lin ling liu long lou lu lv luan '
  + 'lve lun luo ma mai man mang mao me mei men meng mi mian miao mie min ming mo mou mu na nai nan nang nao ne nei nen ni nian niang niao nie nin ning niu '
  + 'nong nou nu nv nve o ou pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu qi qia qian qiang qiao qie qin qing qiong qiu qu quan que '
  + 'qun ran rang rao re ren reng ri rong rou ru ruan rui run ruo sa sai san sang sao se sen sha shai shan shang shao she shen sheng shi shou shu shua '
  + 'shuai shuan shuang shui shun shuo si song sou su suan sui sun suo ta tai tan tang tao te teng ti tian tiao tie ting tong tou tu tuan tui tun tuo wa '
  + 'wai wan wang wei wen weng wo wu xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun ya yan yang yao ye yi yin ying yo yong you yu yuan yue '
  + 'yun za zai zan zang zao ze zei zen zeng zha zhai zhan zhang zhao zhe zhen zheng zhi zhong zhou zhu zhua zhuan zhuang zhui zhun zhuo zi zong zou zu '
  + 'zuan zui zun zuo').split(' ').map((s) => s.replace(/^([zcs])h/, '$1').replace(/^(.*[aei]n)g$/, '$1'));
let order = null;
try {
  const { compare } = new Intl.Collator('zh-Hans-u-co-pinyin');
  // a browser that cannot do it sorts another way: then only the same character counts
  if ([...STARTS].every((ch, i, all) => !i || compare(all[i - 1], ch) < 0)) order = compare;
} catch { /* the same */ }
const known = new Map();
/** The sound of a Chinese character ("zhong" and "zong" are both "zong"), or the character itself. */
export function soundOf(ch) {
  if (!order || !HAN.test(ch)) return ch;
  if (!known.has(ch)) {
    let low = 0, high = STARTS.length;                                     // all of them are one unit long
    while (high - low > 1) { const mid = (low + high) >> 1; if (order(STARTS[mid], ch) <= 0) low = mid; else high = mid; }
    known.set(ch, SOUNDS[low]);
  }
  return known.get(ch);
}

/** How many letters differ, up to `most`; more counts as most + 1. */
function differ(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
/** 1 for the same word, less for one that was probably meant, 0 for another. */
export function alike(a, b) {
  if (a === b) return 1;
  if (HAN.test(a) && HAN.test(b)) return soundOf(a) === soundOf(b) ? 0.8 : 0;
  if (/\d/.test(a) || /\d/.test(b) || HAN.test(a) || HAN.test(b)) return 0;
  const shorter = Math.min(a.length, b.length);
  if (shorter < 5) return 0;
  const most = shorter >= 7 ? 2 : 1;
  return differ(a, b, most) <= most ? 0.7 : 0;
}

// ---- points: ticked off in any order --------------------------------------------------
// The words of a point have to come this close together: two everyday words far apart mean nothing.
const WITHIN = 45, within = (keys) => (keys <= 2 ? 14 : keys === 3 ? 28 : WITHIN);

/** Chinese is compared by pairs of characters, and other text by its words. */
function keysOf(text) {
  const words = wordsOf(text), keys = [];
  words.forEach((t, i) => {
    if (t.common) return;
    if (!HAN.test(t.w)) { keys.push(t.w); return; }
    const next = words[i + 1];
    if (next && !next.common && next.from === t.to && HAN.test(next.w)) keys.push(t.w + next.w);
  });
  return [...new Set(keys)];
}
/** One line of points: "Costs | budget, price" shows "Costs", and is also said with "budget" or "price". */
export function readPoint(line) {
  const [show, ...rest] = String(line).split('|');
  const keys = keysOf(show);
  // "Who we are", "One more thing": nothing but everyday words, so they have to be said just like that
  const phrase = !keys.length || (keys.length === 1 && /^\d$/.test(keys[0])) ? wordsOf(show).map((t) => t.w) : null;
  return { show: show.trim(), keys, phrase, also: rest.join(',').split(/[,，、;；]/).map((s) => keysOf(s)).filter((k) => k.length) };
}
/** The points out of what the person wrote: a line each, without the bullet in front. */
export const pointLines = (text) => String(text ?? '').split('\n').map((l) => l.replace(/^\s*(?:[-*•·–—]|\[[ xX]?\]|\d{1,2}[.):、])\s*/u, '').trim()).filter((l) => /[\p{L}\p{N}]/u.test(l) && !l.startsWith('|'));

/** Listens for points. heard(text) answers the numbers of those that have now been said; again(i)
 *  makes it wait for new words before it says so of point i once more. */
export function pointSpotter(lines) {
  const points = lines.map(readPoint);
  const used = new Map();                                                  // how many points a word is in
  for (const p of points) for (const k of p.keys) used.set(k, (used.get(k) ?? 0) + 1);
  let recent = [], total = 0;                                              // the last words: { w, n }
  const since = points.map(() => 0);
  const heardKey = (key, from) => {
    if (HAN.test(key) && key.length === 2) return recent.reduce((most, t, i) => (t.n >= from && recent[i + 1] ? Math.max(most, Math.min(alike(t.w, key[0]), alike(recent[i + 1].w, key[1]))) : most), 0);
    let best = 0;
    for (let i = 0; i < recent.length && best < 1; i++) {
      if (recent[i].n < from) continue;
      best = Math.max(best, alike(key, recent[i].w));
      if (best < 1 && recent[i + 1] && key.length > 5) {                   // "web site" for "website", "well come" for "welcome"
        const both = recent[i].w + recent[i + 1].w, off = key[0] === both[0] ? differ(key, both, 1) : 2;
        best = Math.max(best, [1, 0.7][off] ?? 0);
      }
    }
    return best;
  };
  const said = (p, i) => {
    const from = (keys) => Math.max(since[i], total - within(keys));
    if (p.also.some((keys) => keys.every((k) => heardKey(k, from(keys.length))))) return true;
    if (p.phrase) return p.phrase.length > 0 && recent.some((t, at) => t.n >= since[i] && p.phrase.every((w, n) => recent[at + n] && alike(w, recent[at + n].w)));
    // a word that is in several points says less about which one is meant
    const weight = p.keys.map((k) => 1 / used.get(k)), whole = weight.reduce((a, b) => a + b, 0);
    let got = 0, count = 0;
    p.keys.forEach((k, n) => { const how = heardKey(k, from(p.keys.length)); if (how) { got += how * weight[n]; count++; } });
    const want = p.keys.length <= 2 ? 0.7 : p.keys.length === 3 ? 0.55 : HAN.test(p.keys[0]) ? 0.45 : 0.5;
    return count >= Math.min(2, p.keys.length) && got >= want * whole;
  };
  return {
    heard(text) {
      for (const t of wordsOf(text)) recent.push({ w: t.w, n: total++ });
      recent = recent.slice(-WITHIN);
      return points.map((p, i) => i).filter((i) => said(points[i], i));
    },
    again(i) { since[i] = total; },
  };
}

// ---- a script: where is the speaker? --------------------------------------------------
const NEAR_BACK = 8, NEAR_AHEAD = 45;      // words around the place where a small match is enough

/** Follows a script. at: the number of the word that comes next. */
export function scriptFollower(text) {
  const words = wordsOf(text), said = new Uint8Array(words.length);
  let at = 0, before = [];                                                 // before: the last words heard, for a short piece
  return {
    words, said,
    get at() { return at; },
    /** The person has moved the script by hand. */
    move(to) { at = Math.max(0, Math.min(words.length, to)); before = []; },
    /** What was heard now. Answers true when it was found in the script (and at has moved). */
    heard(heardText) {
      const fresh = wordsOf(heardText).slice(-60);
      if (!fresh.length || !words.length) return false;
      const h = [...before, ...fresh], old = before.length, n = words.length;
      before = h.slice(-5);
      // the best way to lay what was heard along the script: words may be missing or wrong in both
      const score = [new Float32Array(n + 1)], from = [];
      let best = 0, bestI = 0, bestJ = 0;
      for (let i = 1; i <= h.length; i++) {
        const row = new Float32Array(n + 1), back = new Uint8Array(n + 1), up = score[i - 1];
        for (let j = 1; j <= n; j++) {
          const how = alike(h[i - 1].w, words[j - 1].w);
          const diagonal = up[j - 1] + (how ? how * (h[i - 1].common ? 0.6 : HAN.test(h[i - 1].w) ? 1 : 1.6) : -0.9);
          const skipHeard = up[j] - 0.7, skipScript = row[j - 1] - 0.7;
          let v = 0, b = 0;
          if (diagonal > v) { v = diagonal; b = how ? 1 : 2; }
          if (skipHeard > v) { v = skipHeard; b = 3; }
          if (skipScript > v) { v = skipScript; b = 4; }
          row[j] = v; back[j] = b;
          if (b !== 1 || i <= old) continue;                               // it has to end in a word heard just now
          const far = j < at - NEAR_BACK ? at - NEAR_BACK - j : j > at + NEAR_AHEAD ? j - at - NEAR_AHEAD : 0;
          // near the place three or so words will do; somewhere else in the script it takes a whole phrase
          const worth = v - Math.abs(j - at) * 0.015 - (far ? 5 : 0) - Math.min(3, far * 0.01) + i * 0.05;
          if (v >= (far ? 8 : 2.2) && worth > best) { best = worth; bestI = i; bestJ = j; }
        }
        score.push(row); from.push(back);
      }
      if (!bestJ) return false;
      const hits = [];
      let now = 0;                                                         // how many of the words heard just now fit
      for (let i = bestI, j = bestJ; i > 0 && j > 0;) {
        const b = from[i - 1][j];
        if (!b) break;
        if (b === 1) { hits.push(j - 1); if (i > old) now++; }
        if (b !== 4) i--;
        if (b !== 3) j--;
      }
      // one "the" after a phrase that did fit is not the speaker going on
      if (now < Math.min(3, Math.ceil(fresh.length * 0.34))) return false;
      for (const j of hits) said[j] = 1;
      at = Math.min(n, bestJ + Math.min(2, h.length - bestI));             // the last words were heard, only not understood
      return true;
    },
  };
}

/** The sentences of a script, up to where the speaker got, of which (nearly) nothing was heard. */
export function notHeard(text, follower) {
  const out = [], { words, said, at } = follower;
  let i = 0;                                                               // words and sentences are both in order
  for (const m of String(text ?? '').matchAll(/[^.!?。！？\n]+[.!?。！？]*/gu)) {
    const end = m.index + m[0].length, first = i;
    let heard = 0;
    for (; i < words.length && words[i].from < end; i++) heard += said[i];
    if (first >= at) break;                                                // the speaker stopped before this: it was not left out
    if (i - first < 3) continue;                                           // too short to be sure about
    if (heard < (i - first) * 0.34) out.push(m[0].replace(/\[[^\]\n]*\]/g, ' ').replace(/\s+/g, ' ').trim());
  }
  return out;
}

/** What a pace is measured in: characters for Chinese, words otherwise. */
export const countSpoken = (text) => (String(text ?? '').replace(/\[[^\]\n]*\]/g, ' ').match(TOKEN) ?? []).length;
