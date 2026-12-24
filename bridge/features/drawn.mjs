// Answers as pictures where words are poor: how something is written ("how do you write thank you
// in Chinese?"), how it is spelled, numbers side by side ("compare the calories of rice, bread and
// potatoes"), and a big clock. The pictures are drawn on the glasses (glasses/write.js, words.js,
// bars.js, clock.js). The strokes and the sound of Chinese characters come from a table on this
// computer (strokes/), the common phrases from the one below, and only the rest from the model.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isChinese } from '../lib.mjs';
import { saidItems } from './basics.mjs';
import { zoneName } from './sure/times.mjs';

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
  音乐: 'yīn yuè', 乐器: 'yuè qì', 便宜: 'pián yi', 方便: 'fāng biàn', 地方: 'dì fang', 慢慢地: 'màn màn de', 得到: 'dé dào', 目的: 'mù dì', 了解: 'liǎo jiě', 好了: 'hǎo le', 为什么: 'wèi shén me', 什么: 'shén me', 怎么: 'zěn me', 月亮: 'yuè liang', 认识: 'rèn shi', 哪里: 'nǎ li', 那里: 'nà li', 这里: 'zhè li', 因为: 'yīn wèi',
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
  法语: 'french', 法語: 'french', 法文: 'french', 德语: 'german', 德語: 'german', 德文: 'german', 西班牙语: 'spanish', 西班牙語: 'spanish', 俄语: 'russian', 俄語: 'russian', 俄文: 'russian', 意大利语: 'italian', 意大利語: 'italian', 泰语: 'thai', 泰語: 'thai', 越南语: 'vietnamese', 越南語: 'vietnamese', 葡萄牙语: 'portuguese', 葡萄牙語: 'portuguese', 阿拉伯语: 'arabic', 阿拉伯語: 'arabic' };
// something to compose, not something to write out: "how do you write a letter in Spanish"
const COMPOSE = new RegExp('^(?:an?|the|my|your|his|her|our|their|in|to|about|with|from|good|great|clean|formal|informal|creative|long|short)\\b(?! (?:luck|morning|evening|night|afternoon|bye|job|work|time)\\b)'
  + '|\\b(?:e-?mail|dialogue|haiku|poetry|code|text|calligraphy|vertically|backwards|better|well|properly|correctly|^(?:this|that|it|these|those)|something|stuff|verbs|and (?:what|how|why)\\b.*|(?!\\w*(?:ss|us|is)$)[a-z]+s)$', 'i');
const COMPOSE_ZH = new RegExp('作文|简历|簡歷|信$|报|報|论文|論文|论$|論$|邮件|郵件|情书|情書|代码|代碼|程序|函数|函數|合同|小说|小說|诗|詩|日记|日記|文章|总结|總結|计划|計劃|申请|申請|剧本|劇本|歌词|歌詞|通知|检讨|檢討|作业|作業|评语|評語|致辞|致辭|演讲|演講'
  + '|纪要|紀要|开头|開頭|结尾|結尾|摘要|标题|標題|支票|欠条|欠條|借条|借條|假条|假條|收据|收據|春联|春聯|对联|對聯|地址|日期|公式|句子|故事|感想|体会|體會|教案|方案|策划|策劃|书$|書$|稿$|^[我你您他她它]们?$|^[我你他她]們$|这|這|那|什么|什麼|才能', 'u');
// what belongs to somebody is not a well-known number, and may be a question for Work IQ
export const SOMEBODY = /\b(?:my|mine|our|ours|your|yours|his|hers?|their|theirs|we|us|this|these|those|that|company|companies|team|teams|office|offices|departments?|customers?|employees|clients?|sales|revenue|pipeline|budget|project)\b|'s\b|’s\b|我|你|他|她|咱|这|這|那|公司|部门|部門|团队|團隊|客户|客戶|员工|員工|项目|項目|销售|銷售/iu;
const NOT_COUNTED = /\b(?:evidence|arguments?|opinions?|concerns?|improvement|words|ideas?|nodes?|edges?|sine|cosine|causes?|effects?)\b/i;
const POLITE = /^(?:(?:hey|ok|okay|so|and|please|can you|could you|would you|will you|i want you to|i'd like you to|tell me|let's)[\s,]+)*/i;
const THANKS = /[\s,]+(?:please|for me|thanks|thank you)$/i;
// what is counted or measured in the world. Only these are compared without the word "chart".
const MEASURE = '(?:calories?|calorie content|kilocalories|protein|sugar|fat|fib(?:re|er)|salt|caffeine|carbs|carbohydrates|vitamin c|iron|calcium|potassium|alcohol|(?:average |top |maximum |max )?(?:speeds?|heights?|weights?|lengths?|sizes?|lifespans?|life expectancy|temperatures?|rainfall|ages?)|populations?|population density|(?:land |surface )?area|distances?|diameters?|mass|gravity|density|boiling points?|melting points?|elevation|gdp|energy use)';
// measures that a question about one's own work can have too: with Work IQ on, those are left to it
const VAGUE = /^(?:average |top |maximum |max )?(?:speeds?|lengths?|sizes?|ages?|area|distances?|weights?)$|^(?:面积|面積|重量|长度|長度|速度|距离|距離|质量|質量)$/iu;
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
  text = tidy(text.replace(/^(?:the )?(?:word|words|phrase|name|characters?|symbols?)(?: for)?\s+(?=\S)/i, '').replace(/^the (?:chinese|japanese|korean) characters? for\s+/i, ''));
  if (!text || wordsOf(text) > 6 || (COMPOSE.test(text) && !BY_ENGLISH.has(text.toLowerCase()))) return null;
  return { kind: 'write', text, to: /mandarin|chinese/.test(to) ? 'chinese' : to };
}
/** A comparison the model is asked for: of what everybody can look up, and only when there is more than one thing. */
function comparison(measure, of, about, workIq) {
  if (SOMEBODY.test(of) || NOT_COUNTED.test(of) || (workIq && (!measure || VAGUE.test(measure)))) return null;
  const n = things(of).length;
  return n >= 2 && n <= MOST_BARS ? { kind: 'bars', about: tidy(about), rows: null } : null;
}
/** "bar chart of ...": the numbers that were said, or a comparison. */
function chartOf(what, isBars, measure, workIq) {
  const rows = saidNumbers(what);
  if (rows) return { kind: 'bars', about: '', rows };
  if (/\d/.test(what) || NUMBER_WORDS.test(what)) return null;                                      // numbers that are not understood are not made up instead
  const named = what.match(measure)?.[0] ?? '';
  return isBars || named ? comparison(named, what, what, workIq) : null;
}

function english(whole, workIq) {
  // "write" is often heard as "right"
  if (/\band (?:explain|tell|say|why|how)\b/i.test(whole)) return null;    // more is asked than a picture answers
  const s = whole.replace(POLITE, '').replace(new RegExp(`^(right|(?:how (?:do|would|can|should) (?:you|i|we)|how to) right)(?=,? .+ in (?:${LANGUAGE})\\b)`, 'i'), (w) => w.replace(/right$/i, 'write')).replace(THANKS, (end, at, all) => (/\b(?:write|spell|written)$/i.test(all.slice(0, at)) ? end : ''));
  if (/^(?:(?:show|open|start|give)(?: me)? )?(?:the |an? )?(?:(?:big|large) (?:digital )?clock|clock (?:mode|face))$/i.test(s) || /^(?:show|open|give)(?: me)? (?:the |an? )?clock$/i.test(s)
    || /^show (?:me )?the time in (?:big|large) (?:digits|numbers|letters)$/i.test(s)) return { kind: 'clock' };
  const to = `((?:(?:mandarin|simplified|traditional) )?chinese|${LANGUAGE})`, how = '(?:how (?:do|would|can|should) (?:you|i|we|they)|how to|show me how to)';
  const asked = s.replace(/,/g, '').replace(/^(how .+? in english)$/i, (all) => (/\b(?:spell|spelled|spelt)\b/i.test(all) ? all.replace(/ in english$/i, '') : all));   // its own language: only spelled
  let m = asked.match(new RegExp(`^${how} (?:write|spell) (.+?) (?:in|using) ${to}(?: (?:characters?|letters|script|writing))?$`, 'i'))
    ?? asked.match(new RegExp(`^how (?:is|are) (.+?) (?:written|spelled|spelt) in ${to}(?: (?:characters?|letters|script))?$`, 'i'))
    ?? asked.match(new RegExp(`^(?:show me|show|write) (.+?) in ${to} (?:characters?|letters|script|writing)$`, 'i'));
  if (m) return written(m[1], m[2].toLowerCase());
  m = asked.match(new RegExp(`^(?:what(?:'s| is| are)|show me|show|${how} write) the ${to} (?:characters?|symbols?|writing) for (.+)$`, 'i'));
  if (m) return written(m[2], m[1].toLowerCase());
  m = asked.match(/^(?:how (?:do|would) (?:you|i|we) write|write|(?:show me |what(?:'s| is) )?(?:the )?stroke order (?:of|for)) ([\u3400-\u9fff]{1,8})$/iu);
  if (m) return { kind: 'write', text: m[1], to: 'chinese' };
  m = asked.match(/^(?:show me )?(?:the )?stroke order (?:of|for) (.+?)(?: in (?:chinese|mandarin))?$/i);
  if (m) return written(m[1], 'chinese');
  m = asked.match(/^(?:how (?:do|would) (?:you|i|we) spell|how to spell|spell)(?: out)?(?: the word| the name)? ([\p{L}'’ -]{2,40})$/iu) ?? asked.match(/^how (?:is|are)(?: the word)? ([\p{L}'’ -]{2,40}) (?:spelled|spelt)$/iu);
  // "how do you spell, um, Siobhan": the "um" is no part of the name; "spell um" asks for that word itself
  if (m) m[1] = m[1].replace(/(?<![\p{L}'’-])(?:u+h+m*|u+m+|e+r+m*|e+h+|a+h+|hm+)(?![\p{L}'’-])/giu, ' ').replace(/\s+/g, ' ').trim() || m[1];
  if (m) return wordsOf(m[1]) <= 3 && !/\b(?:in|or|and|my|your|his|her|their|it|that|this|check|checker|checking|bee|casting|book|backwards)\b/i.test(m[1]) ? { kind: 'spell', text: tidy(m[1]) } : null;

  const measure = new RegExp(`\\b${MEASURE}\\b`, 'i');
  m = s.match(/^(?:(?:show|make|draw|create|give)(?: me| us)? )?(?:an? |the )?(bar )?(?:chart|graph)(?: chart| graph)?(?: (?:of|for|with|comparing|showing)|[:,]) (.+)$/i);
  if (m) return chartOf(m[2], Boolean(m[1]), measure, workIq);
  m = s.match(/^(?:compare|show(?: me)?|draw) (.+?) (?:as|in|with|on) (?:an? )?(?:(bar )(?:chart|graph)|(bars)|chart|graph)$/i);
  if (m) return chartOf(m[1], Boolean(m[2] || m[3]), measure, workIq);
  m = s.match(new RegExp(`^compare (?:the )?(${MEASURE}(?: content)?) (?:of|in|between|for) (.+)$`, 'i'));
  if (m) return comparison(m[1], m[2], `${m[1]} of ${m[2]}`, workIq);
  m = s.match(new RegExp(`^compare (.+?) by (${MEASURE})$`, 'i'));
  return m ? comparison(m[2], m[1], `${m[2]} of ${m[1]}`, workIq) : null;
}

const ZH_HOW = '(?:怎么|怎麼|如何)(?:写|寫)';
function chinese(whole, workIq) {
  const s = whole.replace(/^(?:请问|請問|麻烦|麻煩|帮我(?:看看?)?|幫我(?:看看?)?|告诉我|告訴我|我想知道|请(?!假|帖|客|柬|求|教)|請(?!假|帖|客|柬|求|教))+\s*/u, '').replace(/(?:呢|啊|呀|吗|嗎|(?<![写寫])(?:谢谢|謝謝))$/u, '');
  if (/^(?:显示|顯示|打开|打開|看)?(?:一?[个個])?(?:大时钟|大時鐘|大钟|大鐘|时钟|時鐘)$/u.test(s)) return { kind: 'clock' };
  const to = Object.keys(ZH_LANGUAGE).join('|');
  let m = s.match(new RegExp(`^(.+?)(?:用|的)?(${to})(?:是)?(?:怎么|怎麼|如何)(?:写|寫|拼)$`, 'u')) ?? s.match(new RegExp(`^(?:怎么|怎麼|如何)用(${to})(?:写|寫)(.+)$`, 'u'));
  if (m) {
    const [text, lang] = ZH_LANGUAGE[m[1]] ? [m[2], m[1]] : [m[1], m[2]];
    const what = tidy(text);
    return what && [...what].length <= 12 && !COMPOSE_ZH.test(what) ? { kind: 'write', text: what, to: ZH_LANGUAGE[lang] } : null;
  }
  m = s.match(new RegExp(`^([A-Za-z][A-Za-z' -]{1,39})(?:这个词|這個詞)?(?:怎么|怎麼|如何)(?:拼写|拼寫|写|寫|拼)$`, 'u'));
  if (m) return { kind: 'spell', text: tidy(m[1]) };
  // "谢谢的谢字怎么写": one character, named by a word it is in
  m = s.match(new RegExp(`^([\\u3400-\\u9fff]{2,6})的([\\u3400-\\u9fff])(?:字)?(?:${ZH_HOW}|(?:的)?(?:笔顺|筆順)(?:是什么|是什麼)?)$`, 'u'));
  if (m && m[1].includes(m[2])) return { kind: 'write', text: m[2], to: 'chinese' };
  m = s.match(new RegExp(`^[“"「『]?([\\u3400-\\u9fff]{1,8}?)[”"」』]?(?:这个字|這個字|这两个字|這兩個字|这个词|這個詞)${ZH_HOW}$`, 'u'))
    ?? s.match(new RegExp(`^[“"「『]?([\\u3400-\\u9fff]{1,8}?)[”"」』]?(?:这个|這個)?(?:字)?的(?:笔顺|筆順|笔画|筆畫)(?:是什么|是什麼|${ZH_HOW})?$`, 'u'))
    ?? s.match(new RegExp(`^${ZH_HOW}[“"「『]?([\\u3400-\\u9fff]{1,8}?)[”"」』]?(?:这个字|這個字|字)$`, 'u'))
    ?? s.match(new RegExp(`^[“"「『]?([\\u3400-\\u9fff])[”"」』]?字${ZH_HOW}$`, 'u'));
  if (m && !/的/.test(m[1])) return { kind: 'write', text: /^[名数數汉漢文]$/u.test(m[1]) && s.startsWith(`${m[1]}字`) && !/的/.test(s) ? `${m[1]}字` : m[1], to: 'chinese' };
  // without "this character" only a word of one or two: longer ones are things to compose
  m = s.match(new RegExp(`^[“"「『]?([\\u3400-\\u9fff]{1,2})[”"」』]?${ZH_HOW}$`, 'u'));
  if (m) return COMPOSE_ZH.test(m[1]) ? null : { kind: 'write', text: m[1], to: 'chinese' };
  m = s.match(new RegExp(`^([\\u3400-\\u9fff]{2,8})${ZH_HOW}$|^${ZH_HOW}([\\u3400-\\u9fff]{2,8})$`, 'u'));
  const phrase = m && (m[1] ?? m[2]);
  if (phrase && !COMPOSE_ZH.test(phrase) && (PHRASES.some((p) => p.zh === phrase) || /[你您]$/u.test(phrase))) return { kind: 'write', text: phrase, to: 'chinese' };

  const measure = new RegExp(ZH_MEASURE, 'u');
  m = s.match(/^(?:用|画|畫|做|显示|顯示)(?:一?[个個张張])?(?:(柱状图|柱狀圖|条形图|條形圖)|图表|圖表)(?:比较|比較|对比|對比|显示|顯示)?[:：，,]?\s*(.+)$/u);
  if (m) return chartOf(m[2], Boolean(m[1]), measure, workIq);
  m = s.match(new RegExp(`^(?:(?:比较|比較|对比|對比)(?:一下)?(.+?)的(${ZH_MEASURE})|(.+?)的(${ZH_MEASURE})(?:比较|比較|对比|對比)(?:一下)?)$`, 'u'));
  return m ? comparison(m[2] ?? m[4], m[1] ?? m[3], `${m[1] ?? m[3]}的${m[2] ?? m[4]}`, workIq) : null;
}

/** What is compared: "rice vs bread", "米饭与面包" and "rice, bread and potatoes" alike. */
const things = (s) => saidItems(tidy(String(s).replace(/^.*?\b(?:of|for)\s+/i, '').replace(/的[^的]*$/u, '')).replace(/\b(?:versus|vs\.?|with|to|against)\b/gi, ',').replace(/[与與跟]/gu, '，'));

// ---- numbers -------------------------------------------------------------------------------
const TIMES = { thousand: 1e3, k: 1e3, million: 1e6, mil: 1e6, mio: 1e6, m: 1e6, mn: 1e6, billion: 1e9, bn: 1e9, b: 1e9, trillion: 1e12, 万: 1e4, 萬: 1e4, 亿: 1e8, 億: 1e8, 千: 1e3 };
/** Numbers as they are written anywhere: 1,300 or 1.300.000 or 12 000 or 37,68 or 3 x 10^8. */
const evenOut = (text) => String(text ?? '').replace(/\([^)]*\)|（[^）]*）/gu, ' ').replace(/[−–—]/g, '-')
  .replace(/\d{1,3}(?:[,，. ]\d{3}){2,}(?!\d)/gu, (n) => n.replace(/\D/g, '')).replace(/(\d)[,， ](?=\d{3}(?!\d))/gu, '$1').replace(/(\d),(?=\d{1,2}(?!\d))/g, '$1.')
  .replace(/(\d+(?:\.\d+)?)\s*[x×*]\s*10\s*\^?\s*(\d{1,2})(?!\d)/gi, (all, n, e) => String(Number(n) * 10 ** Number(e)))
  .replace(/(\d+)\s*[亿億]\s*(\d+)\s*[万萬]/gu, (all, a, b) => String(a * 1e8 + b * 1e4));
/** The number a line is about: { value, unit, money, times }, or null. "1.4 billion people", "about 1,300 kcal", "$400", "120-130". */
export function readNumber(text) {
  const m = evenOut(text).match(/(?:^|[^\w.])(-?)([$€£¥]?)\s?(\d+(?:\.\d+)?)(?:\s*(?:-|to)\s*[$€£¥]?(\d+(?:\.\d+)?))?(?:\s*(thousand|million|billion|trillion|bn|mn|mil(?![a-z])|[万萬亿億]|千(?![卡米克瓦焦]))|([KkMB])(?![\w/²³]))?(.*)$/u);
  if (!m) return null;
  const one = Number(m[3]), two = m[4] ? Number(m[4]) : one, times = TIMES[(m[5] ?? m[6])?.toLowerCase()] ?? 1;
  const value = (m[1] ? -1 : 1) * ((one + (two > one ? two : one)) / 2) * times;
  if (!Number.isFinite(value) || Math.abs(value) > 1e15) return null;
  return { value, times, money: m[2] || '', unit: tidy(m[7].split(/[,;，；]|\bper\b|\bfor\b/iu)[0]).slice(0, 24) };
}
export function showNumber(value, zh = false) {
  const n = Math.abs(value), sign = value < 0 ? '-' : '', cut = (v) => String(Number(v.toPrecision(3)));
  for (const [size, name] of zh ? [[1e8, '亿'], [1e4, '万']] : [[1e12, ' trillion'], [1e9, ' billion'], [1e6, ' million']]) {
    if (Number(n.toPrecision(3)) >= size) return `${sign}${cut(n / size)}${name}`;
  }
  return sign + (n > 0 && n < 0.01 ? cut(n) : Number(n.toFixed(n < 10 ? 2 : 1)).toLocaleString('en-US'));
}
const row = (name, { value, money, unit }, zh) => ({ name: capital(tidy(name.replace(/^the\s+/i, ''))), value, text: `${money}${showNumber(value, zh)}${/^(?:%|percent)/i.test(unit) ? '%' : ''}` });

const SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const ONES = [...SMALL].reverse().concat(TENS).join('|');
const NUMBER_WORDS = new RegExp(`\\b(?:${ONES}|hundred|thousand)\\b|[一二两兩三四五六七八九][十百千万萬]|十[一二三四五六七八九]`, 'iu');
/** A number said in words at the end of a part, in digits: "rent nine hundred" -> "rent 900", "房租九百" -> "房租900". */
function inDigits(part) {
  const en = part.match(new RegExp(`^(.*?\\s)((?:(?:${ONES}|hundred|thousand|and)[\\s-]+)*(?:${ONES}|hundred|thousand))(\\s+(?:percent|dollars|euros|pounds))?$`, 'i'));
  if (en) {
    let total = 0, now = 0;
    for (const w of en[2].toLowerCase().split(/[\s-]+/)) {
      if (w === 'hundred') now = (now || 1) * 100;
      else if (w === 'thousand') { total += (now || 1) * 1000; now = 0; }
      else if (w !== 'and') now += SMALL.includes(w) ? SMALL.indexOf(w) : (TENS.indexOf(w) + 2) * 10;
    }
    return `${en[1]}${total + now}${en[3] ?? ''}`;
  }
  const zh = part.match(/^(.*?[^零一二两兩三四五六七八九十百千万萬周期第])([零一二两兩三四五六七八九十百千万萬]+)(元|块|塊|度|个|個)?$/u);
  if (!zh) return part;
  let total = 0, section = 0, digit = 0, last = 1;
  for (const ch of zh[2]) {
    const unit = { 十: 10, 百: 100, 千: 1000 }[ch];
    if (ch === '万' || ch === '萬') { total = (total + section + digit) * 1e4; section = digit = 0; last = 1e4; }
    else if (unit) { section += (digit || 1) * unit; digit = 0; last = unit; }
    else { digit = '零一二三四五六七八九'.indexOf(ch.replace(/[两兩]/u, '二')); if (ch === '零') last = 1; }
  }
  return `${zh[1]}${total + section + digit * (last > 10 ? last / 10 : 1)}`;           // 一百五 is 150
}
/** A name that ends in the first half of an amount: "me 1 hour", "you 5 foot", "我1小时". */
const HALF_SAID = new RegExp(`(?:\\d|\\b(?:${ONES}|an?)\\s)\\s*(?:(?:h|hrs?|hours?|mins?|minutes?|days?|weeks?|ft|foot|feet|stone|lbs?|pounds?|m|met(?:re|er)s?)$|小时|小時|米$)`, 'i');
/** "rent 900, food 400 and travel 150" -> rows, when every part has a name and one number, all of the same kind; else null. */
export function saidNumbers(text) {
  const zh = isChinese(text), parts = [];
  for (const p of saidItems(String(text).replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/\b(hundred|thousand) and (?=[a-z])/gi, (all, w, at, s) => (new RegExp(`^(?:${ONES})\\b`, 'i').test(s.slice(at + all.length)) ? `${w} ` : all)))) {
    if (parts.length && !/\d/.test(inDigits(parts.at(-1)))) parts[parts.length - 1] += ` ${zh ? '' : 'and '}${p}`; else parts.push(p);        // "R and D 100"
  }
  const read = parts.map(inDigits).map((p) => {
    const m = p.match(/^(.*?[^\d\s.,$€£¥-].*?|.*?[^\d\s.,$€£¥-])(?:\s+(?:is|are|was|at|with|has))?[\s:：=]*?(?:(?<=\s)(minus|negative)\s+|(?<=\s|[\u3400-\u9fff])(负|負|零下|-))?([$€£¥]?)(\d+(?:\.\d+)?)\s*(thousand|million|billion|mil|bn|k|m|[万萬亿億千])?(?![a-z])\s*(%|[a-z°\u3400-\u9fff]{0,12}(?: [a-z]{1,12})?)$/iu);
    return m && { name: tidy(m[1]), less: Boolean(m[2] || m[3]), money: m[4], n: Number(m[5]), times: m[6]?.toLowerCase() ?? '', unit: m[7].toLowerCase() };
  });
  // "me 1 hour 30 minutes" is one amount in two units, not 30 for somebody called "me 1 hour"
  if (read.length < 2 || read.length > MOST_BARS || !read.every((r) => r?.name && !HALF_SAID.test(r.name))) return null;
  // "5 m" is five metres, but next to 800k or after a currency it is five million
  const metres = read.some((r) => r.times === 'm') && !read.some((r) => r.money || /^(?:k|bn|thousand|billion|mil|million)$/.test(r.times));
  const units = new Set(read.map((r) => (metres && r.times === 'm' ? 'm' : `${r.money}${r.unit}`)));
  if (units.size > 1) return null;
  const unit = [...units][0];
  return read.map((r) => {
    const value = (r.less ? -1 : 1) * r.n * (metres ? 1 : TIMES[r.times] ?? 1), shown = row(r.name, { value, money: r.money, unit }, zh);
    return unit && !/^(?:%|percent)/.test(unit) && !r.money ? { ...shown, text: `${shown.text} ${unit}` } : shown;
  });
}

export const BARS_RULES = 'You give the numbers for a bar chart. Use well-known typical values. Use the same unit for everything, and name it once, in the title (food: per 100 g; drinks: per cup; speed: top speed in km/h). '
  + 'Reply with a line that starts with TITLE: and then one line for each thing: its name, a colon and one number. Keep the order of the request. No sentences.';
// a small model copies what it did before more surely than it follows a description
const BARS_BEFORE = [['Compare: length of a car, a bus and a tennis court', 'TITLE: Length (m)\nCar: 4.5\nBus: 12\nTennis court: 23.8'], ['Compare: calories of rice, bread and potatoes', 'TITLE: Calories per 100 g (kcal)\nRice: 130\nBread: 265\nPotatoes: 87'], ['Compare: population of Italy and Canada', 'TITLE: Population\nItaly: 59 million\nCanada: 40 million']];
const BARS_BEFORE_ZH = [['比较：汽车、公共汽车和网球场的长度', 'TITLE: 长度（米）\n汽车: 4.5\n公共汽车: 12\n网球场: 23.8'], ['比较：米饭、面包和土豆的热量', 'TITLE: 每100克的热量（千卡）\n米饭: 130\n面包: 265\n土豆: 87'], ['比较：意大利和加拿大的人口', 'TITLE: 人口\n意大利: 5900万\n加拿大: 4000万']];
const turns = (pairs) => pairs.flatMap(([q, a]) => [{ role: 'user', content: q }, { role: 'assistant', content: a }]);
// the same unit in the ways a model writes it within one reply
const SAME_UNIT = { meters: 'm', metres: 'm', meter: 'm', metre: 'm', kilometers: 'km', kilometres: 'km', calories: 'kcal', calorie: 'kcal', cal: 'kcal', kilocalories: 'kcal', years: 'y', year: 'y', yrs: 'y', grams: 'g', gram: 'g', milligrams: 'mg', kilograms: 'kg', kph: 'km/h', kmh: 'km/h',
  celsius: '°c', 'degrees celsius': '°c', c: '°c', people: '', inhabitants: '', '千卡': 'kcal', '大卡': 'kcal', '卡路里': 'kcal', '米': 'm', '公里': 'km', '人': '' };
const sameUnit = (unit) => { const u = unit.toLowerCase().replace(/\.$/, ''); return SAME_UNIT[u] ?? u; };
// units that measure the same, so one in place of another is a wrong number: 20 g under "Weight (kg)"
const KINDS_OF_UNIT = [{ mg: ['毫克'], g: ['克'], kg: ['kilos', 'kilo', 'kilogram', '千克', '公斤'], t: ['tonne', 'tonnes', 'ton', 'tons', '吨'], lb: ['lbs', 'pound', 'pounds', '磅'], oz: ['ounce', 'ounces'] },
  { mm: ['毫米'], cm: ['centimeters', 'centimetres', '厘米'], m: [], km: ['千米'], in: ['inch', 'inches'], ft: ['foot', 'feet'], mi: ['mile', 'miles'] },
  { s: ['sec', 'seconds', 'second', '秒'], min: ['mins', 'minute', 'minutes', '分钟'], h: ['hr', 'hrs', 'hour', 'hours', '小时'] }];
const measureOf = (unit) => {
  const u = sameUnit(unit.trim().split(/\s+/)[0]);
  for (const [kind, names] of KINDS_OF_UNIT.entries()) for (const [name, others] of Object.entries(names)) if (u === name || others.includes(u)) return { kind, name };
  return null;
};
/** Does a row give its number in another unit than the title names? */
const against = (title, rows) => {
  const named = measureOf(title.match(/[(（]([^()（）]+)[)）]\s*$/u)?.[1] ?? title.match(/\bin (\S+)$/i)?.[1] ?? '');
  return Boolean(named) && rows.some(({ n }) => { const own = measureOf(n.unit); return own?.kind === named.kind && own.name !== named.name; });
};
const MULTIPLIED = /\b(?:thousands?|millions?|billions?)\b|[百千]?[万萬亿億]/iu;
/** Do two names mean the same thing: "Potato" for "potatoes", "米饭" for "白米饭"? */
const alike = (a, b) => (/[\u3400-\u9fff]/u.test(a + b) ? [...a].some((c) => b.includes(c)) : tidy(a).toLowerCase().split(/\s+/).some((w) => w.length > 1 && b.toLowerCase().includes(w.slice(0, Math.max(3, w.length - 2)))));
/** { title, rows, unit } out of the model's reply. about: what was asked, so that a line about
 *  something else ("Note: 2020") is left out. No rows when there are not two, or when they do not count the same thing. */
export function readBars(reply, zh = false, about = '') {
  let title = '', rows = [];
  for (const raw of String(reply ?? '').replace(/\*\*|`/g, '').split('\n')) {
    const line = raw.trim().replace(/^(?:(?:[-*•·]|\d{1,2}[.)])\s+|[一二三四五六七]、\s*)/u, '');
    const head = line.match(/^(?:TITLE|标题|標題)\s*[:：]\s*(.+)$/iu);
    if (head) { title ||= short(head[1], 44); continue; }
    const m = line.match(/^([^:：|=]{1,40}?)\s*(?:[:：|=]|\s-\s)\s*(.+)$/u), n = m && readNumber(m[2]);
    if (!n || /^(?:(?:notes?|sources?|units?)\b|注|单位|單位|来源|來源)/iu.test(tidy(m[1])) || rows.some((r) => r.name.toLowerCase() === tidy(m[1]).toLowerCase())) continue;
    rows.push({ ...row(tidy(m[1]), n, zh), n });
  }
  const asked = rows.filter((r) => alike(r.name, about));
  if (asked.length >= 2) rows = asked;
  // "Calories of rice" is the row of "rice", and the rows come in the order they were asked for
  const plain = (t) => tidy(t).toLowerCase().replace(/^(?:an?|the) /, ''), parts = about ? things(about).map(plain) : [];
  const named = parts.map((t) => rows.find((r) => plain(r.name).includes(t)));
  if (parts.length >= 2 && named.every(Boolean) && new Set(named).size === parts.length) rows = named.map((r, i) => ({ ...r, name: plain(r.name) === parts[i] ? r.name : capital(parts[i]) }));
  rows = rows.slice(0, MOST_BARS);
  const units = new Set(rows.map(({ n }) => `${n.money}${sameUnit(n.unit)}`));
  units.delete('');
  const mixed = MULTIPLIED.test(title) && new Set(rows.map(({ n }) => n.times > 1)).size > 1;   // 68 under "millions", next to "84 million"
  const good = rows.length >= 2 && units.size <= 1 && !mixed && !against(title, rows);
  return { title, rows: good ? rows.map(({ n, ...r }) => r) : [], unit: units.size ? rows.find((r) => r.n.unit || r.n.money).n.unit : '' };
}

// ---- writing -------------------------------------------------------------------------------
export const CHINESE_RULES = 'You are a dictionary from English into Chinese. For each word or phrase, reply with the usual Chinese for it, in Chinese characters only.';
const CHINESE_BEFORE = [['good afternoon', '下午好'], ['bicycle', '自行车'], ['where is the station', '车站在哪里']];
// one phrase and one word for each language, to show the model what a reply looks like. Languages in Latin letters need no second line.
const BEFORE = { japanese: ['こんばんは|konbanwa', '友達|tomodachi'], korean: ['안녕하세요|annyeonghaseyo', '친구|chingu'], russian: ['Добрый вечер|dobryy vecher', 'друг|drug'], ukrainian: ['Добрий вечір|dobryi vechir', 'друг|druh'],
  greek: ['Καλησπέρα|kalispera', 'φίλος|filos'], arabic: ['مساء الخير|masa al-khayr', 'صديق|sadiq'], hebrew: ['ערב טוב|erev tov', 'חבר|chaver'], hindi: ['शुभ संध्या|shubh sandhya', 'दोस्त|dost'], thai: ['สวัสดีตอนเย็น|sawatdi ton yen', 'เพื่อน|phuean'],
  spanish: ['Buenas tardes', 'amigo'], french: ['Bonsoir', 'ami'], german: ['Guten Abend', 'Freund'], italian: ['Buonasera', 'amico'], portuguese: ['Boa noite', 'amigo'], vietnamese: ['Chào buổi tối', 'bạn'], turkish: ['İyi akşamlar', 'arkadaş'], polish: ['Dobry wieczór', 'przyjaciel'], dutch: ['Goedenavond', 'vriend'], swedish: ['God kväll', 'vän'], english: ['Good evening', 'friend'] };
const LETTERS = { japanese: /[\u3040-\u30ff\u3400-\u9fff]/u, korean: /[\uac00-\ud7af]/u, russian: /\p{Script=Cyrillic}/u, ukrainian: /\p{Script=Cyrillic}/u, greek: /\p{Script=Greek}/u, arabic: /\p{Script=Arabic}/u, hebrew: /\p{Script=Hebrew}/u, hindi: /\p{Script=Devanagari}/u, thai: /\p{Script=Thai}/u };
const wordsRules = (language, two) => `You are a dictionary into ${language}. For each word or phrase, reply with the usual ${language} for it${two ? ', and on a second line how it is said, in Latin letters' : ''}. Nothing else.`;
/** False when a reply is surely not a translation: in other letters than the language has, or far longer than what was asked. */
export function looksRight(text, to, asked) {
  const letters = (text.match(/\p{L}/gu) ?? []).filter((c) => !/\p{M}/u.test(c));
  if (!letters.length || [...text].length > 20 + 4 * [...asked].length * (/[\u3400-\u9fff]/u.test(asked) ? 3 : 1)) return false;
  const own = LETTERS[to] ?? /\p{Script=Latin}/u;
  return letters.every((c) => own.test(c));
}
/** The Chinese in a reply: what is in quotation marks, else its first characters after "好的，翻译：". '' when there is none. */
export function readChinese(reply) {
  for (const line of String(reply ?? '').split('\n')) {
    const quoted = line.match(/[“"「『]([^”"」』]*[\u3400-\u9fff][^”"」』]*)[”"」』]/u)?.[1];
    const text = (quoted ?? line).replace(/^\s*(?:(?:好的|当然(?:可以)?|當然(?:可以)?|没问题|答案|中文|翻译|翻譯|译文|譯文)(?:是|为|為)?\s*[，,！!。：:]\s*)+/u, '');
    const found = text.match(/[A-Z]?[〇\u3400-\u9fff][〇\u3400-\u9fff，、]*/u)?.[0]?.replace(/[，、]/gu, '');
    if (found) return found;
  }
  return '';
}
/** { text, say } out of a reply of two lines. */
export function readWords(reply) {
  const [text = '', say = ''] = String(reply ?? '').replace(/\*\*|`/g, '').split('\n').filter((l) => !/[:：]\s*$/u.test(l)).map((l) => tidy(l.replace(/^\s*(?:line\s*\d|translation|pronunciation|\d)\s*[:.)]\s*/i, ''))).filter(Boolean);
  const [, inBrackets = ''] = text.match(/[(（](.*)[)）]$/u) ?? [];      // how it is said, when it came on the same line
  return { text: tidy(text.replace(/\s*[(（].*[)）]$/u, '')), say: short((say || inBrackets).replace(/^[(（[/]+|[)）\]/]+$/gu, ''), 44) };
}

async function chineseWord(asked, ctx) {
  let simple, say = null, byAi = false, meaning = asked.text;
  if (HAN.test(asked.text)) { simple = [...asked.text].filter((c) => HAN.test(c)).join(''); meaning = ''; }
  else {
    const known = BY_ENGLISH.get(asked.text.toLowerCase().replace(/’/g, "'"));
    if (known) ({ zh: simple, say } = known);
    else { simple = readChinese(await ctx.write({ system: CHINESE_RULES, want: asked.text, history: turns(CHINESE_BEFORE), most: 200, enough: (t) => /[\u3400-\u9fff].*\n/u.test(t) })); byAi = true; }
  }
  if (!simple) return { reply: ctx.zh ? '模型没有写出来，请换个说法。' : 'The model did not write it. Say it another way.' };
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
  let { text, say } = readWords(await ctx.write({ system: wordsRules(language, Boolean(LETTERS[asked.to])), want: asked.text, asIs: true, history: turns((/[\u3400-\u9fff]/u.test(asked.text) ? ['晚上好', '朋友'] : ['good evening', 'friend']).map((q, i) => [q, BEFORE[asked.to][i].replace('|', '\n')])), most: 300, enough: (t) => t.split('\n').filter((l) => l.trim()).length > 2 }));
  const title = ctx.zh ? `${asked.text}（${LANGUAGES[asked.to]}）` : `${capital(asked.text)} in ${language}`;
  if (!LETTERS[asked.to]) say = '';                                       // Latin letters need no help
  if (!looksRight(text, asked.to, asked.text)) return { reply: ctx.zh ? '模型没有写出来，请换个说法。' : 'The model did not write it. Say it another way.' };
  const reply = `${title}: ${text}${say && say !== text ? `\n${say}` : ''}${ctx.mark ? `\n${ctx.mark}` : ''}`;
  if ([...text].length > LONGEST_WORDS) return { reply };
  return { reply, tool: { kind: 'words', title, text, say: say === text ? '' : say, byAi: true, mark: ctx.mark } };
}

async function chart(asked, ctx) {
  let { rows } = asked, title = ctx.zh ? '你说的数字' : 'Your numbers', byAi = false;
  if (!rows) {
    byAi = true;
    const want = `${ctx.zh ? '比较：' : 'Compare: '}${asked.about}`, parts = things(asked.about);
    // each thing asked about has its line: a small model would go on with things nobody asked for. Not
    // when two could be one ("rice bread and potatoes", heard without its comma): then it writes to the end
    const sure = parts.every((p) => !/\s/.test(p));
    const reply = await ctx.write({ system: BARS_RULES, want, history: turns(ctx.zh ? BARS_BEFORE_ZH : BARS_BEFORE), most: 800, enough: (t) => (sure && readBars(t.slice(0, t.lastIndexOf('\n') + 1), ctx.zh, asked.about).rows.length >= parts.length) || t.split('\n').length > 15 });
    const read = readBars(reply, ctx.zh, asked.about);
    rows = read.rows; title = read.title || capital(asked.about);
    if (read.unit && !title.toLowerCase().includes(read.unit.toLowerCase())) title = `${short(title, 30)} (${read.unit})`;
    if (!rows.length) {                                                   // nothing to draw: an answer in words is better than none
      const words = (await ctx.write({ system: 'You answer on a very small display: at most three short sentences of plain text, no lists. If you are not sure of a number, say so.', want: ctx.text, most: 400 })).trim();
      return { reply: `${words || (ctx.zh ? '模型没有给出可以比较的数字，请换个说法。' : 'The model gave no numbers that can be compared. Ask another way.')}${words && ctx.mark ? `\n${ctx.mark}` : ''}` };
    }
  }
  const reply = [title, ...rows.map((r) => `${r.name}: ${r.text}`), ...(byAi && ctx.mark ? [ctx.mark] : [])].join('\n');
  return { reply, tool: { kind: 'bars', title, rows, byAi, mark: byAi ? ctx.mark : '' } };
}

export default {
  name: 'drawn',
  says: [
    { group: 'learn', en: 'How do you write thank you in Chinese?', zh: '谢谢怎么写？', command: true, about: { en: 'Large, with its sound, stroke by stroke.', zh: '大字、拼音，一笔一笔写给你看。' } },
    { group: 'learn', en: 'Compare calories of rice and bread', zh: '比较米饭和面包的热量', command: true, about: { en: 'As bars. The AI gives the numbers.', zh: '画成条形图，数字来自 AI。' } },
    { group: 'time', en: 'Show the clock', zh: '显示时钟', command: true, about: { en: 'The time in large digits.', zh: '大字显示时间。' } },
  ],
  match: (text, ctx) => drawnRequest(text, { workIq: Boolean(ctx?.cfg?.workIq) }),
  async run(asked, ctx) {
    if (asked.kind === 'clock') return { reply: new Date().toLocaleTimeString(ctx.zh ? 'zh-CN' : 'en-GB', { hour: '2-digit', minute: '2-digit', hour12: ctx.hour12, timeZone: zoneName(ctx.zone) || undefined }), tool: { kind: 'clock' } };
    if (asked.kind === 'spell') return { reply: `${asked.text}\n${[...asked.text].join(' ')}`, tool: { kind: 'words', title: 'Spelling', text: asked.text, say: '', heard: !ctx.typed, byAi: false, mark: '' } };
    const out = asked.kind === 'bars' ? await chart(asked, ctx) : asked.to === 'chinese' ? await chineseWord(asked, ctx) : await otherWord(asked, ctx);
    if (out.tool) ctx.keepInTalk(ctx.text, out.reply);                    // so that "and pasta?" is understood
    return out;
  },
};
