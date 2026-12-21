// Answers as pictures where words are poor: how something is written ("how do you write thank you
// in Chinese?"), how it is spelled, numbers side by side ("compare the calories of rice, bread and
// potatoes"), and a big clock. The pictures are drawn on the glasses (glasses/write.js, words.js,
// bars.js, clock.js). The strokes and the sound of Chinese characters come from a table on this
// computer (strokes/), the common phrases from the one below, and only the rest from the model.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isChinese } from '../lib.mjs';
import { saidItems } from './basics.mjs';

const HAN = /[\u3400-\u9fff]/u;
const MOST_CHARS = 8, MOST_BARS = 7;       // what fits on the display
const LONGEST_WORDS = 60;                  // characters of a translation that is still shown large
const tidy = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/^[\s,.:;"'“”‘’「」『』《》，。：；-]+|[\s,.:;"'“”‘’「」『』《》，。：；!?！？-]+$/gu, '').trim();
const short = (s, most) => { const chars = [...tidy(s)]; return chars.length > most ? `${chars.slice(0, most - 3).join('').trimEnd()}...` : chars.join(''); };
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---- common phrases, so that they need no model and are surely right ----------------------
const PHRASES = `hello,hi|你好|nǐ hǎo
good morning|早上好|zǎo shang hǎo
good evening|晚上好|wǎn shang hǎo
good night|晚安|wǎn ān
goodbye,bye,good bye|再见|zài jiàn
thank you,thanks|谢谢|xiè xie
thank you very much,many thanks|非常感谢|fēi cháng gǎn xiè
you're welcome,you are welcome|不客气|bú kè qi
sorry,i'm sorry,i am sorry|对不起|duì bu qǐ
excuse me|不好意思|bù hǎo yì si
please|请|qǐng
yes|是|shì
no|不是|bú shì
i love you|我爱你|wǒ ài nǐ
love|爱|ài
happy birthday|生日快乐|shēng rì kuài lè
happy new year|新年快乐|xīn nián kuài lè
congratulations|恭喜|gōng xǐ
good luck|祝你好运|zhù nǐ hǎo yùn
cheers|干杯|gān bēi
welcome|欢迎|huān yíng
friend|朋友|péng you
family,home|家|jiā
mother,mum,mom|妈妈|mā ma
father,dad|爸爸|bà ba
water|水|shuǐ
tea|茶|chá
coffee|咖啡|kā fēi
rice|米饭|mǐ fàn
fire|火|huǒ
mountain|山|shān
person|人|rén
big|大|dà
small|小|xiǎo
good|好|hǎo
peace|和平|hé píng
happiness|幸福|xìng fú
luck,fortune|福|fú
long life|长寿|cháng shòu
strength,power|力量|lì liang
dragon|龙|lóng
cat|猫|māo
dog|狗|gǒu
china|中国|zhōng guó
chinese|中文|zhōng wén
beijing|北京|běi jīng
shanghai|上海|shàng hǎi
hong kong|香港|xiāng gǎng
taiwan|台湾|tái wān
bank|银行|yín háng
music|音乐|yīn yuè
toilet,bathroom|洗手间|xǐ shǒu jiān
exit|出口|chū kǒu
entrance|入口|rù kǒu
doctor|医生|yī shēng
hospital|医院|yī yuàn
teacher|老师|lǎo shī
grow up|长大|zhǎng dà
`.trim().split('\n').map((l) => l.split('|')).map(([en, zh, say]) => ({ en: en.split(','), zh, say: say.split(' ') }));
const BY_ENGLISH = new Map(PHRASES.flatMap((p) => p.en.map((e) => [e, p])));

// ---- the table of characters -------------------------------------------------------------
let table = null;
/** Character -> { say, strokes }: read when it is first needed, from strokes/strokes.txt. */
function characters() {
  if (table) return table;
  table = new Map();
  try {
    for (const line of fs.readFileSync(fileURLToPath(new URL('./strokes/strokes.txt', import.meta.url)), 'utf8').split(/\r?\n/)) {
      const [ch, say, strokes] = line.split('\t');
      if (strokes) table.set(ch, { say, strokes });
    }
  } catch { /* the table is missing: the phone's own letters are drawn, without strokes and sounds */ }
  return table;
}
// Characters with more than one sound, in the words where the table's usual one is wrong; and
// the second halves that lose their tone. The longest match wins.
const SOUNDS = new Map([...PHRASES.filter((p) => [...p.zh].length > 1).map((p) => [p.zh, p.say]), ...Object.entries({
  觉得: 'jué de', 睡觉: 'shuì jiào', 快乐: 'kuài lè', 银行: 'yín háng', 行业: 'háng yè', 旅行: 'lǚ xíng', 自行车: 'zì xíng chē', 重复: 'chóng fù', 重新: 'chóng xīn', 重要: 'zhòng yào',
  还有: 'hái yǒu', 还是: 'hái shi', 都市: 'dū shì', 首都: 'shǒu dū', 成都: 'chéng dū', 重庆: 'chóng qìng', 长城: 'cháng chéng', 长江: 'cháng jiāng', 很长: 'hěn cháng', 校长: 'xiào zhǎng', 成长: 'chéng zhǎng', 家长: 'jiā zhǎng',
  音乐: 'yīn yuè', 乐器: 'yuè qì', 便宜: 'pián yi', 方便: 'fāng biàn', 地方: 'dì fang', 慢慢地: 'màn màn de', 得到: 'dé dào', 目的: 'mù dì', 了解: 'liǎo jiě', 好了: 'hǎo le', 为什么: 'wèi shén me', 什么: 'shén me', 怎么: 'zěn me', 因为: 'yīn wèi',
  头发: 'tóu fa', 理发: 'lǐ fà', 发现: 'fā xiàn', 我们: 'wǒ men', 他们: 'tā men', 你们: 'nǐ men', 儿子: 'ér zi', 孩子: 'hái zi', 房子: 'fáng zi', 桌子: 'zhuō zi', 椅子: 'yǐ zi', 杯子: 'bēi zi', 筷子: 'kuài zi', 饺子: 'jiǎo zi',
  哥哥: 'gē ge', 姐姐: 'jiě jie', 弟弟: 'dì di', 妹妹: 'mèi mei', 爷爷: 'yé ye', 奶奶: 'nǎi nai', 先生: 'xiān sheng', 学生: 'xué sheng', 漂亮: 'piào liang', 喜欢: 'xǐ huan', 时候: 'shí hou', 知道: 'zhī dao', 东西: 'dōng xi',
  大夫: 'dài fu', 会计: 'kuài jì', 参加: 'cān jiā', 人参: 'rén shēn', 教室: 'jiào shì', 教书: 'jiāo shū', 中奖: 'zhòng jiǎng', 空调: 'kōng tiáo', 调查: 'diào chá', 数学: 'shù xué', 少年: 'shào nián', 爱好: 'ài hào', 好奇: 'hào qí', 不对: 'bú duì', 不要: 'bú yào', 不用: 'bú yòng', 不会: 'bú huì',
}).map(([w, s]) => [w, s.split(' ')])]);
const LONGEST_SOUND = Math.max(...[...SOUNDS.keys()].map((w) => [...w].length));

/** The sound of each character of a text in Simplified characters: ['xiè', 'xie']. '' where it is not known. */
export function pinyin(text) {
  const chars = [...text], out = [];
  while (out.length < chars.length) {
    let found = null;
    for (let n = Math.min(LONGEST_SOUND, chars.length - out.length); n > 1 && !found; n--) found = SOUNDS.get(chars.slice(out.length, out.length + n).join('')) ?? null;
    out.push(...(found ?? [characters().get(chars[out.length])?.say ?? '']));
  }
  return out;
}

// ---- what was asked for --------------------------------------------------------------------
const LANGUAGES = { chinese: '中文', mandarin: '中文', japanese: '日语', korean: '韩语', spanish: '西班牙语', french: '法语', german: '德语', italian: '意大利语', portuguese: '葡萄牙语', russian: '俄语', greek: '希腊语', arabic: '阿拉伯语',
  hebrew: '希伯来语', hindi: '印地语', thai: '泰语', vietnamese: '越南语', turkish: '土耳其语', polish: '波兰语', dutch: '荷兰语', swedish: '瑞典语', ukrainian: '乌克兰语', english: '英语' };
const LANGUAGE = Object.keys(LANGUAGES).join('|');
const ZH_LANGUAGE = { 中文: 'chinese', 汉语: 'chinese', 漢語: 'chinese', 普通话: 'chinese', 普通話: 'chinese', 英文: 'english', 英语: 'english', 英語: 'english', 日文: 'japanese', 日语: 'japanese', 日語: 'japanese', 韩文: 'korean', 韓文: 'korean', 韩语: 'korean', 韓語: 'korean',
  法语: 'french', 法語: 'french', 法文: 'french', 德语: 'german', 德語: 'german', 德文: 'german', 西班牙语: 'spanish', 西班牙語: 'spanish', 俄语: 'russian', 俄語: 'russian', 俄文: 'russian', 意大利语: 'italian', 意大利語: 'italian', 泰语: 'thai', 泰語: 'thai', 越南语: 'vietnamese', 越南語: 'vietnamese', 阿拉伯语: 'arabic', 阿拉伯語: 'arabic' };
// something to compose, not something to write out: "how do you write a letter in Spanish"
const COMPOSE = /^(?:an?|the|my|your|his|her|our|their|in|to|about|with|good|great|clean)\b(?! (?:luck|morning|evening|night|afternoon|bye|job|work)\b)|\b(?:letters|e-?mails|messages|essays|poems|stories|reports|reviews|articles|code|programs|dates|times|numbers|sentences|speeches|scripts|notes|recipes|well|better|properly|correctly|this|that|it|these|those|something|stuff)$/i;
const COMPOSE_ZH = /作文|简历|簡歷|信$|报告|報告|论文|論文|邮件|郵件|情书|情書|代码|代碼|程序|合同|小说|小說|诗|詩|日记|日記|文章|总结|總結|计划|計劃|申请|申請|剧本|劇本|歌词|歌詞|通知|检讨|檢討|作业|作業|评语|評語|致辞|致辭|演讲|演講|我|你|他|她|这个|這個|那个|那個/u;
const POLITE = /^(?:(?:hey|ok|okay|so|and|please|can you|could you|would you|will you|i want you to|i'd like you to|tell me|let's)[\s,]+)*/i;
// what is counted or measured in the world. Only these are compared without the word "chart".
const MEASURE = '(?:calories?|calorie content|kilocalories|protein|sugar|fat|fib(?:re|er)|salt|caffeine|carbs|carbohydrates|vitamin c|iron|calcium|potassium|alcohol|(?:average |top |maximum |max )?(?:speeds?|heights?|weights?|lengths?|sizes?|lifespans?|life expectancy|temperatures?|rainfall|ages?)|populations?|population density|(?:land |surface )?areas?|depths?|distances?|diameters?|mass|gravity|density|boiling points?|melting points?|elevation|gdp|energy use)';
const ZH_MEASURE = '(?:热量|熱量|卡路里|蛋白质|蛋白質|糖分|含糖量|脂肪|盐分|鹽分|咖啡因|人口|面积|面積|高度|身高|重量|体重|體重|长度|長度|速度|寿命|壽命|温度|溫度|气温|氣溫|深度|距离|距離|直径|直徑|海拔|密度|质量|質量)';

/** What a sentence asks to see, or null when it is an ordinary question. Narrow on purpose.
 *    { kind: 'write', text, to }        text in another language, or Chinese characters to write
 *    { kind: 'spell', text } | { kind: 'clock' }
 *    { kind: 'bars', about, rows }      rows: the person said the numbers; else the model has them */
export function drawnRequest(text, { workIq = false } = {}) {
  const whole = String(text ?? '').trim().replace(/[.!?。！？\s]+$/u, '');
  if (!whole || whole.length > 300) return null;
  // Chinese characters inside an English sentence count as Chinese only when they are most of it
  return /[A-Za-z]{2}/.test(whole) && !/(?:怎么|怎麼|如何|比较|比較|对比|對比)/u.test(whole) ? english(whole, workIq) : isChinese(whole) ? chinese(whole, workIq) : null;
}

const wordsOf = (s) => tidy(s).split(/\s+/).length;
function written(text, to) {
  text = tidy(text.replace(/^(?:the (?:word|words|phrase|name|character|characters)(?: for)?)\s+/i, ''));
  if (!text || wordsOf(text) > 6 || (COMPOSE.test(text) && !BY_ENGLISH.has(text.toLowerCase()))) return null;
  return { kind: 'write', text, to: to === 'mandarin' ? 'chinese' : to };
}

function english(whole, workIq) {
  const s = whole.replace(POLITE, '');
  if (/^(?:(?:show|open|start|give)(?: me)? )?(?:the |an? )?(?:(?:big|large) (?:digital )?clock|clock (?:mode|face))$/i.test(s) || /^(?:show|open)(?: me)? (?:the |an? )?clock$/i.test(s)
    || /^show (?:me )?the time in (?:big|large) (?:digits|numbers|letters)$/i.test(s)) return { kind: 'clock' };
  const to = `(${LANGUAGE})`, how = '(?:how (?:do|would|can|should) (?:you|i|we|they)|how to|show me how to|how (?:is|are))';
  let m = s.match(new RegExp(`^${how} (?:write|spell|written|spelled) (.+?) (?:in|using) ${to}(?: (?:characters?|letters|script|writing))?$`, 'i'))
    ?? s.match(new RegExp(`^how (?:is|are) (.+?) (?:written|spelled|spelt) in ${to}(?: (?:characters?|letters|script))?$`, 'i'))
    ?? s.match(new RegExp(`^(?:show me|show|write) (.+?) in ${to} (?:characters?|letters|script|writing)$`, 'i'));
  if (m) return written(m[1], m[2].toLowerCase());
  m = s.match(new RegExp(`^(?:what(?:'s| is| are)|show me|show) the ${to} (?:characters?|symbols?|writing) for (.+)$`, 'i'));
  if (m) return written(m[2], m[1].toLowerCase());
  m = s.match(/^(?:how (?:do|would) (?:you|i|we) write|write|(?:show me |what(?:'s| is) )?(?:the )?stroke order (?:of|for)) ([\u3400-\u9fff]{1,8})$/iu);
  if (m) return { kind: 'write', text: m[1], to: 'chinese' };
  m = s.match(/^(?:show me )?(?:the )?stroke order (?:of|for) (.+?)(?: in (?:chinese|mandarin))?$/i);
  if (m) return written(m[1], 'chinese');
  m = s.match(/^(?:how (?:do|would) (?:you|i|we) spell|how to spell|spell)(?: out)?(?: the word| the name)? ([\p{L}'’ -]{2,40})$/iu) ?? s.match(/^how (?:is|are)(?: the word)? ([\p{L}'’ -]{2,40}) (?:spelled|spelt)$/iu);
  if (m) return wordsOf(m[1]) <= 3 && !/\b(?:in|my|your|his|her|their|it|that|this|check|checker|checking)\b/i.test(m[1]) ? { kind: 'spell', text: tidy(m[1]) } : null;

  const chart = s.match(/^(?:(?:show|make|draw|create|give|do)(?: me| us)? )?(?:an? |the )?(?:bar )?(?:chart|graph|bars?)(?: chart| graph)? (?:of|for|with|comparing|showing) (.+)$/i)
    ?? s.match(/^(?:compare|show(?: me)?|draw) (.+?) (?:as|in|with|on) (?:an? )?(?:bar )?(?:bars|chart|graph)$/i);
  if (chart) {
    const rows = saidNumbers(chart[1]);
    if (rows) return { kind: 'bars', about: '', rows };
    return workIq || !severalThings(chart[1]) ? null : { kind: 'bars', about: tidy(chart[1]), rows: null };
  }
  m = s.match(new RegExp(`^compare (?:the )?(${MEASURE}(?: content)?) (?:of|in|between|for) (.+)$`, 'i'));
  if (m && severalThings(m[2])) return { kind: 'bars', about: tidy(`${m[1]} of ${m[2]}`), rows: null };
  m = s.match(new RegExp(`^compare (.+?) by (${MEASURE})$`, 'i'));
  if (m && severalThings(m[1])) return { kind: 'bars', about: tidy(`${m[2]} of ${m[1]}`), rows: null };
  return null;
}

function chinese(whole, workIq) {
  const s = whole.replace(/^(?:请问?|請問?|麻烦|麻煩|帮我|幫我|告诉我|告訴我|我想知道)+\s*/u, '').replace(/(?:呢|啊|呀|吗|嗎|谢谢|謝謝)$/u, '');
  if (/^(?:显示|顯示|打开|打開|看)?(?:一?[个個])?(?:大时钟|大時鐘|大钟|大鐘|时钟|時鐘)$/u.test(s)) return { kind: 'clock' };
  const to = Object.keys(ZH_LANGUAGE).join('|');
  let m = s.match(new RegExp(`^(.+?)(?:用|的)?(${to})(?:是)?(?:怎么|怎麼|如何)(?:写|寫|拼)$`, 'u')) ?? s.match(new RegExp(`^(?:怎么|怎麼|如何)用(${to})(?:写|寫)(.+)$`, 'u'));
  if (m) {
    const [text, lang] = ZH_LANGUAGE[m[1]] ? [m[2], m[1]] : [m[1], m[2]];
    const what = tidy(text);
    return what && [...what].length <= 12 && !COMPOSE_ZH.test(what) ? { kind: 'write', text: what, to: ZH_LANGUAGE[lang] } : null;
  }
  m = s.match(/^[“"「『]?([\u3400-\u9fff]{1,8}?)[”"」』]?(?:这个字|這個字|这两个字|這兩個字|这个词|這個詞|字)(?:怎么|怎麼|如何)(?:写|寫)$/u)
    ?? s.match(/^[“"「『]?([\u3400-\u9fff]{1,8}?)[”"」』]?(?:字)?的(?:笔顺|筆順|笔画|筆畫)(?:是什么|是什麼|怎么写|怎麼寫)?$/u)
    ?? s.match(/^(?:怎么|怎麼|如何)(?:写|寫)[“"「『]?([\u3400-\u9fff]{1,8}?)[”"」』]?(?:这个字|這個字|字)$/u);
  if (m) return { kind: 'write', text: m[1], to: 'chinese' };
  m = s.match(/^[“"「『]?([\u3400-\u9fff]{1,4})[”"」』]?(?:怎么|怎麼)(?:写|寫)$/u);
  if (m) return COMPOSE_ZH.test(m[1]) ? null : { kind: 'write', text: m[1], to: 'chinese' };

  m = s.match(/^(?:用|画|畫|做|显示|顯示)(?:一?[个個张張])?(?:柱状图|柱狀圖|条形图|條形圖|图表|圖表)(?:比较|比較|对比|對比|显示|顯示)?[:：，,]?\s*(.+)$/u);
  if (m) {
    const rows = saidNumbers(m[1]);
    if (rows) return { kind: 'bars', about: '', rows };
    return workIq || !severalThings(m[1]) ? null : { kind: 'bars', about: tidy(m[1]), rows: null };
  }
  m = s.match(new RegExp(`^(?:比较|比較|对比|對比)(?:一下)?(.+?)的(${ZH_MEASURE})$`, 'u'));
  return m && severalThings(m[1]) ? { kind: 'bars', about: tidy(`${m[1]}的${m[2]}`), rows: null } : null;
}

const severalThings = (s) => { const n = saidItems(s.replace(/\b(?:versus|vs\.?|with|to|against)\b/gi, ',').replace(/[与與跟]/gu, '，')).length; return n >= 2 && n <= MOST_BARS; };

// ---- numbers -------------------------------------------------------------------------------
const TIMES = { thousand: 1e3, k: 1e3, million: 1e6, m: 1e6, mn: 1e6, billion: 1e9, bn: 1e9, b: 1e9, trillion: 1e12, 万: 1e4, 萬: 1e4, 亿: 1e8, 億: 1e8, 千: 1e3 };
/** The number a line is about: { value, unit, money }, or null. "1.4 billion people", "about 1,300 kcal", "$400", "120-130". */
export function readNumber(text) {
  const s = String(text ?? '').replace(/\([^)]*\)|（[^）]*）/gu, ' ').replace(/(\d)[,，](?=\d{3}(?!\d))/gu, '$1').replace(/[−–—]/g, '-');
  const m = s.match(/(?:^|[^\w.])(-?)([$€£¥]?)\s?(\d+(?:\.\d+)?)(?:\s*(?:-|to)\s*[$€£¥]?(\d+(?:\.\d+)?))?\s*(thousand|million|billion|trillion|bn|mn|[kmb](?![\w/²³])|[万萬亿億千])?(.*)$/iu);
  if (!m) return null;
  const one = Number(m[3]), two = m[4] ? Number(m[4]) : one, times = TIMES[m[5]?.toLowerCase()] ?? 1;
  // "5 m" is metres and not millions: a lone letter counts as a multiplier only in a capital
  const letter = m[5] && /^[mb]$/.test(m[5]) ? m[5] : '';
  const value = (m[1] ? -1 : 1) * ((one + (two > one ? two : one)) / 2) * (letter ? 1 : times);
  if (!Number.isFinite(value) || Math.abs(value) > 1e15) return null;
  return { value, money: m[2] || '', unit: tidy(`${letter}${m[6]}`.split(/[,;(（，；]/u)[0]).slice(0, 24) };
}
export function showNumber(value, zh = false) {
  const n = Math.abs(value), cut = (v) => String(Number(v.toPrecision(3)));
  const sign = value < 0 ? '-' : '';
  if (zh) return sign + (n >= 1e8 ? `${cut(n / 1e8)}亿` : n >= 1e4 ? `${cut(n / 1e4)}万` : String(Number(n.toFixed(2))));
  if (n >= 1e12) return `${sign}${cut(n / 1e12)} trillion`;
  if (n >= 1e9) return `${sign}${cut(n / 1e9)} billion`;
  if (n >= 1e6) return `${sign}${cut(n / 1e6)} million`;
  return sign + Number(n.toFixed(n < 10 ? 2 : 1)).toLocaleString('en-US');
}
const row = (name, { value, money, unit }, zh) => ({ name: capital(name), value, text: `${money}${showNumber(value, zh)}${/^(?:%|percent)/i.test(unit) ? '%' : ''}` });

/** "rent 900, food 400 and travel 150" -> rows, when every part has a name and one number; else null. */
export function saidNumbers(text) {
  const zh = isChinese(text);
  const parts = saidItems(String(text).replace(/(\d),(?=\d{3}(?!\d))/g, '$1'));
  const rows = parts.map((p) => {
    const m = p.match(/^(\D*?)(?:\s+(?:is|are|was|at|with|has))?[\s:：=]*(-?[$€£¥]?\d+(?:\.\d+)?)\s*(%|percent|thousand|million|billion|[万萬亿億千])?\D{0,12}$/iu);
    const n = m && tidy(m[1]) ? readNumber(`${m[2]} ${m[3] ?? ''}`) : null;
    return n && row(tidy(m[1]), n, zh);
  });
  return rows.length >= 2 && rows.length <= MOST_BARS && rows.every(Boolean) ? rows : null;
}

export const BARS_RULES = 'You give the numbers for a bar chart. Use well-known typical values, and the same unit and the same amount for everything (for food: per 100 g). '
  + 'Reply in exactly this form and with nothing else:\nTITLE: Calories per 100 g (kcal)\nRice: 130\nBread: 265\n\nOne line for each thing asked about, in the order asked, with its number written in digits only. '
  + 'Keep the mark TITLE as it is; write the rest in the language of the request.';
/** { title, rows } out of the model's reply. No rows when there are not two, or when they do not count the same thing. */
export function readBars(reply, zh = false) {
  let title = '';
  const rows = [], units = new Set();
  for (const raw of String(reply ?? '').replace(/\*\*|`/g, '').split('\n')) {
    const line = raw.trim().replace(/^(?:[-*•·]|\d{1,2}[.)])\s+/u, '');
    const head = line.match(/^(?:TITLE|标题|標題)\s*[:：]\s*(.+)$/iu);
    if (head) { title ||= short(head[1], 44); continue; }
    const m = line.match(/^([^:：|=]{1,40}?)\s*(?:[:：|=]|\s-\s)\s*(.+)$/u);
    const n = m && readNumber(m[2]);
    if (!n || rows.some((r) => r.name.toLowerCase() === tidy(m[1]).toLowerCase())) continue;
    if (rows.length === MOST_BARS) break;
    rows.push(row(tidy(m[1]), n, zh));
    units.add(`${n.money}${n.unit.toLowerCase().replace(/s\b/g, '').replace(/[.\s]/g, '')}`);
  }
  units.delete('');
  return { title, rows: rows.length >= 2 && units.size <= 1 ? rows : [], unit: [...units][0] ?? '' };
}

// ---- writing -------------------------------------------------------------------------------
export const CHINESE_RULES = 'You translate into Chinese. Reply with the Chinese characters only, on one line: the shortest usual way to say it. No pinyin, no explanation, no other language.';
const wordsRules = (language) => `You translate into ${language}. Reply with exactly two lines and nothing else.\nLine 1: the translation in the usual writing of ${language}, the shortest usual way to say it.\nLine 2: how it is said, in Latin letters.`;
/** The Chinese in a reply: its first run of characters. '' when there is none. */
export const readChinese = (reply) => String(reply ?? '').split('\n').map((l) => l.match(/[\u3400-\u9fff][\u3400-\u9fff，、]*/u)?.[0]?.replace(/[，、]/gu, '')).find(Boolean) ?? '';
/** { text, say } out of a reply of two lines. */
export function readWords(reply) {
  const [text = '', say = ''] = String(reply ?? '').replace(/\*\*|`/g, '').split('\n').map((l) => tidy(l.replace(/^\s*(?:line\s*\d|translation|pronunciation|\d)\s*[:.)]\s*/i, ''))).filter(Boolean);
  return { text: text.replace(/\s*[(（].*[)）]$/u, ''), say: short(say.replace(/^[(（[/]+|[)）\]/]+$/gu, ''), 44) };
}

async function chineseWord(asked, ctx) {
  let simple, say = null, byAi = false, meaning = asked.text;
  if (HAN.test(asked.text)) { simple = [...asked.text].filter((c) => HAN.test(c)).join(''); meaning = ''; }
  else {
    const known = BY_ENGLISH.get(asked.text.toLowerCase().replace(/’/g, "'"));
    if (known) ({ zh: simple, say } = known);
    else { simple = readChinese(await ctx.write({ system: CHINESE_RULES, want: asked.text, most: 200, enough: (t) => /[\u3400-\u9fff].*\n/u.test(t) })); byAi = true; }
  }
  if (!simple) return { reply: ctx.zh ? '模型没有写出来，请换个说法再试一次。' : 'The model did not write it. Say it another way and try again.' };
  // the sounds are looked up in Simplified, the strokes are those of the characters that are shown
  const plain = [...await simplified(simple)], shown = [...await ctx.script(simple)];
  say ??= pinyin(plain.length === shown.length ? plain.join('') : shown.join(''));
  const word = shown.join(''), mark = byAi ? ctx.mark : '';
  const about = meaning ? capital(meaning) : word;
  const reply = `${meaning ? `${about}: ` : ''}${word}\n${say.join(' ').trim()}${mark ? `\n${mark}` : ''}`;
  if (shown.length > MOST_CHARS) return { reply };
  return { reply, tool: { kind: 'write', meaning: about, byAi, mark, chars: shown.map((ch, i) => ({ ch, say: say[i] ?? '', strokes: characters().get(ch)?.strokes ?? '' })) } };
}
/** Traditional characters as Simplified ones, for looking up how they are said. */
async function simplified(text) {
  try { return (await import('opencc-js')).Converter({ from: 'tw', to: 'cn' })(text); } catch { return text; }
}

async function otherWord(asked, ctx) {
  const language = capital(asked.to);
  const { text, say } = readWords(await ctx.write({ system: wordsRules(language), want: asked.text, most: 300, enough: (t) => t.split('\n').filter((l) => l.trim()).length > 2 }));
  const title = ctx.zh ? `${asked.text}（${LANGUAGES[asked.to]}）` : `${capital(asked.text)} in ${language}`;
  if (!text) return { reply: ctx.zh ? '模型没有写出来，请换个说法再试一次。' : 'The model did not write it. Say it another way and try again.' };
  const reply = `${title}: ${text}${say && say !== text ? `\n${say}` : ''}${ctx.mark ? `\n${ctx.mark}` : ''}`;
  if ([...text].length > LONGEST_WORDS) return { reply };
  return { reply, tool: { kind: 'words', title, text, say: say === text ? '' : say, byAi: true, mark: ctx.mark } };
}

async function chart(asked, ctx) {
  let { rows } = asked, title = ctx.zh ? '你说的数字' : 'Your numbers', byAi = false;
  if (!rows) {
    byAi = true;
    const want = `${ctx.zh ? '比较：' : 'Compare: '}${asked.about}`, things = saidItems(asked.about.replace(/^.*?\bof\b/i, '')).length;
    // everything asked about has its line: a small model would go on with things nobody asked for
    const read = readBars(await ctx.write({ system: BARS_RULES, want, most: 800, enough: (t) => readBars(t.slice(0, t.lastIndexOf('\n') + 1), ctx.zh).rows.length >= things || t.split('\n').length > 25 }), ctx.zh);
    rows = read.rows.slice(0, Math.max(2, things)); title = read.title || capital(asked.about);
    if (read.unit && !title.toLowerCase().includes(read.unit)) title = `${short(title, 30)} (${read.unit})`;
    if (!rows.length) return { reply: ctx.zh ? '模型没有给出可以比较的数字。请换个说法，或在电脑上换一个大一点的模型。' : 'The model gave no numbers that can be compared. Ask another way, or choose a bigger model on the computer.' };
  }
  const reply = [title, ...rows.map((r) => `${r.name}: ${r.text}`), ...(byAi && ctx.mark ? [ctx.mark] : [])].join('\n');
  return { reply, tool: { kind: 'bars', title, rows, byAi, mark: byAi ? ctx.mark : '' } };
}

export default {
  name: 'drawn',
  match: (text, ctx) => drawnRequest(text, { workIq: Boolean(ctx?.cfg?.workIq) }),
  async run(asked, ctx) {
    if (asked.kind === 'clock') return { reply: new Date().toLocaleTimeString(ctx.zh ? 'zh-CN' : 'en-GB', { hour: '2-digit', minute: '2-digit' }), tool: { kind: 'clock' } };
    if (asked.kind === 'spell') return { reply: `${asked.text}\n${[...asked.text].join(' ')}`, tool: { kind: 'words', title: 'Spelling', text: asked.text, say: '', heard: !ctx.typed, byAi: false, mark: '' } };
    const out = asked.kind === 'bars' ? await chart(asked, ctx) : asked.to === 'chinese' ? await chineseWord(asked, ctx) : await otherWord(asked, ctx);
    if (out.tool) ctx.keepInTalk(ctx.text, out.reply);                    // so that "and pasta?" is understood
    return out;
  },
};
