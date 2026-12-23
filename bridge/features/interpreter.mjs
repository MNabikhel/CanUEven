// Two people, two languages. "Interpret Spanish" opens the interpreter on the glasses
// (glasses/interpreter.js): a tap, one of the two speaks, a tap, and the words appear in the
// language of the other one: on the glasses for the wearer, on the phone for the other person.
// "How do I say in Mandarin: where is the station?" shows one sentence, with how it sounds.
//
// Speech is turned into text on this computer, unless the owner set a speech server elsewhere
// (ALLOW_REMOTE). The model turns it into the other language,
// and back again so that the wearer notices a mistake. With a cloud service, or such a server, the other person's
// words would leave the computer, so nothing is sent until the wearer has said yes to that on the
// glasses, each time (agreed() below). Nothing that was said is kept, not even in the conversation.
import { MODEL, hearsAll } from '../speech.mjs';
import { isChinese, hasSpeech, cleanTranscript, hostOnInternet } from '../lib.mjs';
import { pictureHeld, pointsAt, translatesPicture } from './photo.mjs';
import { LANGUAGES, TYPE, languageOf, codeOf, simplify, EN_NAMES, ZH_NAMES } from './languages.mjs';
import { pieces, hasReading } from './readings.mjs';

const MAX_SOUND = 32000 * 31;              // 30 seconds of 16 kHz 16-bit sound, and one to spare
const MAX_TEXT = 1000;                     // characters in one turn

// ---- what was asked for ---------------------------------------------------------------
const POLITE = /^(?:(?:hey|ok|okay|so|now|please|can you|could you|would you|will you|i want you to|i'd like you to|i want to|i need to|i need|i'd like to|let's|help me)[\s,]+)*/i;
const trim = (s) => s.replace(/^[\s,.:;，。：；、"“”'‘’「」『』«»]+|[\s,.:;，。：；、"“”'‘’「」『』«»]+$/gu, '').trim();
/** Words that point at something said before: only the conversation knows what they mean. */
const POINTS_BACK = new RegExp('^(?:(?:it|this|that|these|those|them|so)(?: again)?|(?:something|anything|some words|a few words|a word)(?: .*)?|an? (?:poem|joke|story|song|sentence|prayer)(?: .*)?'
  + '|(?:this|that|these|those|the|your|my|last)\\b.{0,30}\\b(?:answers?|sentences?|questions?|messages?|texts?|words?|phrases?|repl(?:y|ies)|above|one)|the above|(?:everything|what|all) (?:you|i|we) .*'
  + '|(?:再|就|请问|那么?|它|用|你|一下|一遍|一次|一句话?)|(?:你|我)?(?:刚才|刚刚|上面|之前|前面).*|[这那](?:[个段句篇些]|几句)?(?:内容|话|词|字|句子|句|段|答案|回答|文字|文章|意思)?|(?:一)?[个首段]?(?:笑话|故事|诗|绕口令))$', 'i');

/** { do: 'start', to } | { do: 'choose' } | { do: 'phrase', to, text } | null for an ordinary question.
 *  to: a language code, or '' for a language that is known by name but cannot be done. picture: one is held,
 *  so "the menu" is what is in it, not two words to say in another language. */
export function interpreterRequest(text, picture = false) {
  const whole = String(text ?? '').slice(0, 1000).replace(/\s+/g, ' ').replace(/([,.;:，。、；：])(?: ?\1)+/gu, '$1').trim().replace(/[ .!。！]{1,20}$/u, '');
  if (!whole || whole.length > 600) return null;
  return isChinese(whole) ? zhRequest(whole, picture) : enRequest(whole, picture);
}
function phrase(name, said, mine, { picture, translate }) {
  const to = codeOf(name);
  let what = trim(said.replace(/[?？]+$/u, (q) => (trim(said.slice(0, -q.length)).length ? '?' : '')));
  if (mine === 'en') what = what.replace(/^that (?=(?:i|i'm|we|he|she|they|you|my|the|it|there)\b)/i, '');
  if (new RegExp(`\\bin (?:${EN_NAMES}) (?:and|or)$`, 'i').test(what)) return null;       // two languages at once
  if (!what || POINTS_BACK.test(likeSimple(what).replace(/\?$/, '')) || to === mine) return null;
  const seen = pointsAt(what);                                             // "translate this menu": photo.mjs has that, or says how to
  if (picture ? seen || (translate && translatesPicture(what)) : translate && seen === 'this') return null;
  return { do: 'phrase', to, name, text: what };
}

const N = `(${EN_NAMES})`;
const START = [
  // "interpret Spanish", "start interpreting from Spanish", "interpreter for Spanish", "be my Spanish interpreter"
  `(?:start |begin |open |turn on )?(?:an? |the )?interpret(?:er|ing|s|e)?(?: for me| for us)?(?: (?:from|to|in|into|between|for|with|and|english)){0,5}(?: a)? ${N}(?: speaker)?(?: (?:and|to|into|from) english)?(?: for (?:me|us))?`,
  `(?:start |begin |open |turn on |be |act as )(?:an? |the |my |our )*${N}(?: to english| english)? (?:interpreter|translator|interpreting)`,
  `${N} (?:interpreter|interpreting)`,
  `translate ${N}(?: (?:to|into) english)?(?: for (?:me|us))`,
  `(?:talk|speak) (?:to|with) (?:someone|somebody|a person|a man|a woman|people) (?:who (?:only )?speaks|who speak|speaking|in) ${N}`,
].map((s) => new RegExp(`^${s}$`, 'i'));
const PHRASE = [
  // the language first: "how do I say in Mandarin: where is the station"
  [`(?:how (?:do|would|can|should) (?:i|you|we|one) say|how to say|say|translate)[,:]? (?:in|into|to) ${N}(?: language)?[\\s,.:;?-]+(.+)`, 1, 2],
  [`(?:in )${N}[,:]? how (?:do|would|can) (?:i|you|we) say[\\s,:]+(.+)`, 1, 2],
  // the language last: "how do you say where is the station in Mandarin"
  [`(?:how (?:do|would|can|should) (?:i|you|we|one) say|how to say)[\\s,:]+(.+?)[\\s,.?;:"”'-]+in ${N}(?: language)?`, 2, 1],
  [`say[\\s,:]+(.+?)[\\s,.?;:"”'-]+in ${N}`, 2, 1],
  [`translate[\\s,:]+(.+?)[\\s,.?;:"”'-]+(?:in|into|to) ${N}`, 2, 1],
  [`what(?:'s| is) the ${N} (?:word|phrase|expression) for[\\s,:]+(.+)`, 1, 2],
].map(([s, language, said]) => [new RegExp(`^${s}$`, 'i'), language, said]);

function enRequest(whole, picture) {
  const s = whole.replace(/[’]/g, "'").replace(POLITE, '');
  const bare = s.replace(/[?,]+/g, '').trim();
  for (const r of START) { const m = bare.match(r); if (m) return codeOf(m[1]) === 'en' ? null : { do: 'start', to: codeOf(m[1]), name: m[1] }; }
  // "Interpret Spanish" was once heard as "Interpret Finish": it may be that or Finnish, so it asks
  if (/^interpret(?:er|e)? finish$/i.test(bare)) return { do: 'choose' };
  if (/^(?:(?:start|open|show|turn on|go back to|back to) )(?:the |an? |my )?(?:interpreter|interpreting)$|^interpret(?:er)?(?: for (?:me|us))?$/i.test(bare)) return { do: 'choose' };
  const t = s.replace(/[?\s]+$/, '');
  for (const [r, language, said] of PHRASE) {
    const m = t.match(r);
    if (!m) continue;
    // the question mark belongs to the sentence only where the sentence came last and asks something itself
    const asks = said > language && /\?$/.test(s) && /^(?:where|what|when|who|why|how|which|is|are|do|does|did|can|could|may|will|would|have|has)\b/i.test(trim(m[said]));
    return phrase(m[language], m[said] + (asks || /^(?:where|what|when|who|why|how|which)\b/i.test(trim(m[said])) ? '?' : ''), 'en', { picture, translate: /^translate\b/i.test(t) });
  }
  return null;
}

const Z = `(${ZH_NAMES})`;
const ZH_POLITE = /^(?:(?:请|麻烦|帮我|给我|帮忙|你能|能不能|可以|可不可以|我要|我想|我需要)\s*)+/u;
const ZH_START = [
  `(?:开始|打开|启动|进行)?(?:中文?和?|当|做|来)?(?:我的)?(?:一个|个)?${Z}(?:的)?(?:口译|同传|传译|翻译)(?:员|模式)?`,
  `(?:开始)?(?:口译|传译|翻译)${Z}`,
  `(?:和|跟|与)(?:一个|一位)?(?:说|讲)${Z}的人(?:说话|聊天|交谈|讲话|对话)`,
].map((s) => new RegExp(`^${s}$`, 'u'));
const ZH_PHRASE = [
  [`(?:用)?${Z}(?:怎么说|怎么讲|如何说)(?:[\\s，,：:？?]+|(?!得|才|比较|更|的|呢|最))(.+)`, 1, 2],
  [`用${Z}说(?:[\\s，,：:]+|(?![明说說一出过過话話]))(.+)`, 1, 2],
  [`(?:把)?(.+?)[\\s，,：:。？?]*(?:用)?${Z}(?:怎么说|怎么讲|如何说|怎么念)`, 2, 1],
  [`把(.+?)[\\s，,：:。？?]*(?:翻译|译)成${Z}`, 2, 1],
  [`(?:翻译|译)成${Z}[\\s，,：:]+(.+)`, 1, 2],
].map(([s, language, said]) => [new RegExp(`^${s}$`, 'u'), language, said]);
/** Only for finding what is asked for: each character is replaced by one, so places stay the same. */
const ZH_SIMPLE = { 請: '请', 麻: '麻', 煩: '烦', 幫: '帮', 給: '给', 開: '开', 啟: '启', 動: '动', 進: '进', 當: '当', 個: '个', 譯: '译', 傳: '传', 員: '员', 說: '说', 説: '说', 講: '讲', 與: '与', 對: '对', 談: '谈', 剛: '刚', 這: '这', 內: '内', 詞: '词', 話: '话', 麼: '么', 們: '们', 謝: '谢' };
const likeSimple = (s) => simplify(s).replace(/./gu, (c) => ZH_SIMPLE[c] ?? c);
function zhRequest(whole, picture) {
  const like = likeSimple(whole).replace(/[?？吗吧\s]+$/u, ''), skip = like.match(ZH_POLITE)?.[0].length ?? 0;
  const s = like.slice(skip), original = whole.slice(skip);
  for (const r of ZH_START) { const m = s.match(r); if (m) return codeOf(m[1]) === 'zh' ? null : { do: 'start', to: codeOf(m[1]), name: m[1] }; }
  if (/^(?:开始|打开|启动)(?:口译|翻译|传译)(?:模式|器)?$|^(?:口译|传译)$/u.test(s)) return { do: 'choose' };
  for (const [r, language, said] of ZH_PHRASE) {
    const m = s.match(new RegExp(r.source, 'du'));
    if (!m) continue;
    const [from, to] = m.indices[said];
    const words = original.slice(from, to), more = /[吗?？]/u.test(whole.slice(skip + to)) && to === s.length ? whole.slice(skip + to).trim() : '';
    return phrase(m[language], words + more, 'zh', { picture, translate: /译成/u.test(s) });
  }
  return null;
}

// ---- turning one language into the other ------------------------------------------------
// A small model answers a question rather than translating it, unless it is shown first what is
// wanted: two short exchanges do more than any instruction.
const SHOWN = {
  en: ['Where is the toilet?', 'My name is Anna. What is your name?'], zh: ['洗手间在哪里？', '我叫安娜。你叫什么名字？'],
  es: ['¿Dónde está el baño?', 'Me llamo Anna. ¿Cómo se llama usted?'], fr: ['Où sont les toilettes ?', 'Je m’appelle Anna. Comment vous appelez-vous ?'],
  de: ['Wo ist die Toilette?', 'Ich heiße Anna. Wie heißen Sie?'], it: ['Dov’è il bagno?', 'Mi chiamo Anna. Come si chiama Lei?'],
  pt: ['Onde fica o banheiro?', 'Meu nome é Anna. Qual é o seu nome?'], nl: ['Waar is het toilet?', 'Ik heet Anna. Hoe heet u?'],
  sv: ['Var är toaletten?', 'Jag heter Anna. Vad heter du?'], da: ['Hvor er toilettet?', 'Jeg hedder Anna. Hvad hedder du?'], no: ['Hvor er toalettet?', 'Jeg heter Anna. Hva heter du?'],
  fi: ['Missä on vessa?', 'Nimeni on Anna. Mikä sinun nimesi on?'], pl: ['Gdzie jest toaleta?', 'Mam na imię Anna. Jak masz na imię?'], cs: ['Kde je toaleta?', 'Jmenuji se Anna. Jak se jmenujete?'],
  ro: ['Unde este toaleta?', 'Mă numesc Anna. Cum vă numiți?'], hu: ['Hol van a mosdó?', 'Annának hívnak. Hogy hívják Önt?'], el: ['Πού είναι η τουαλέτα;', 'Με λένε Άννα. Πώς σας λένε;'],
  tr: ['Tuvalet nerede?', 'Benim adım Anna. Sizin adınız ne?'], ru: ['Где туалет?', 'Меня зовут Анна. Как вас зовут?'], uk: ['Де туалет?', 'Мене звати Анна. Як вас звати?'],
  ar: ['أين الحمام؟', 'اسمي آنا. ما اسمك؟'], he: ['איפה השירותים?', 'קוראים לי אנה. איך קוראים לך?'], fa: ['دستشویی کجاست؟', 'اسم من آنا است. اسم شما چیست؟'],
  hi: ['शौचालय कहाँ है?', 'मेरा नाम अन्ना है। आपका नाम क्या है?'], th: ['ห้องน้ำอยู่ที่ไหน', 'ฉันชื่อแอนนา คุณชื่ออะไร'], vi: ['Nhà vệ sinh ở đâu?', 'Tôi tên là Anna. Bạn tên là gì?'],
  id: ['Di mana toiletnya?', 'Nama saya Anna. Siapa nama Anda?'], ja: ['トイレはどこですか？', '私の名前はアンナです。お名前は何ですか？'], ko: ['화장실이 어디예요?', '제 이름은 안나예요. 이름이 뭐예요?'],
};
export function translationPrompt(text, from, to, firm = false) {
  const F = languageOf(from).en, T = languageOf(to).en, want = (s) => `Translate from ${F} to ${T}: ${s}`;
  return {
    system: `You are an interpreter between two people. Translate each sentence from ${F} to ${T}. Reply with the ${T} translation only. Never answer the question yourself, explain or add anything. `
      + `Keep names, numbers and prices exactly.${firm ? ` Write in ${T}, not in ${F}.` : ''}`,
    history: SHOWN[from].flatMap((s, i) => [{ role: 'user', content: want(s) }, { role: 'assistant', content: SHOWN[to][i] }]),
    want: want(text),
  };
}
const bare = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const sentences = (s) => (String(s).match(/[.!?。！？؟;।]+(?=\s|$|\p{L})/gu) ?? []).length || 1;
/** The translation out of the model's reply, without a label or quotes around it: its first line, and
 *  the lines right under it as long as the source (what was translated) has more sentences than that. */
export function readTranslation(reply, to, source = '') {
  const lines = String(reply ?? '').replace(/\*\*/g, '').split('\n').map((l) => l.trim());
  const from = lines.findIndex((l) => l && !/^[^:：]{0,60}[:：]$/u.test(l));
  let line = lines[from] ?? '';
  for (let i = from + 1; from >= 0 && lines[i] && !/^(?:[(（]|note\b)/i.test(lines[i]) && sentences(line) < sentences(source); i++) line += ` ${lines[i]}`;
  line = line.replace(/^here(?:'s| is) (?:the|your|a) [^:]{0,60}:\s*(?=\S)/i, '');
  if (to !== 'en') line = line.replace(/^(?:sure|certainly|of course|okay)[!,.:]\s+(?=\S)/i, '');
  const l = languageOf(to);
  let s = line.replace(new RegExp(`^(?:(?:the )?(?:${l.en} )?translation(?: (?:is|in(?:to)? ${l.en}))?|(?:in )?${l.en}|${l.own}|翻译|翻譯|译文|譯文)\\s*[:：]\\s*`, 'iu'), '');
  const quoted = s.match(/^["“”'‘「『«](.+)["”'’」』»][.。]?$/u);
  if (quoted && !/["“”「」『』«»]/u.test(quoted[1])) s = quoted[1];
  return [...s.trim()].slice(0, MAX_TEXT * 2).join('');
}
const latin = languageOf('en').script;
const ANNA = /\bann|\bana\b|安娜|安|анн|ганн|άνν|αννα|آنا|أنا|آن|אנה|अन्ना|แอนนา|アンナ|あんな|안나/iu;
/** Little words that tell languages with the same letters apart. */
const LITTLE = Object.fromEntries(Object.entries({
  en: 'the is are you i my of and to it that this where what how with not have can do for we on', es: 'el la los las es está de que y en un una mi con para por no qué dónde cómo tengo soy al del hay',
  fr: "le la les est de que et en un une mon avec pour pas je vous où comment nous des du il c'est au", de: 'der die das ist und ich sie nicht ein eine mit für wo wie wir zu den dem es auf haben', it: 'il la lo le è di che e un una mio con per non sono dove come ho del al gli',
  pt: 'o a os as é está de que e em um uma meu com para não onde como eu você do da no na', nl: 'de het een is en ik niet met voor waar hoe wij van op u je dat zijn', sv: 'och är jag inte en ett det som var hur med för på vi du har att den', da: 'og er jeg ikke en et det som hvor hvordan med for på vi du har at den de',
  no: 'og er jeg ikke en et det som hvor hvordan med for på vi du har at den', fi: 'on ja ei minä se missä miten olen minun tämä että kun ovat onko', pl: 'jest i nie w na to się gdzie jak mam z do że ja czy', cs: 'je a ne v na to se kde jak mám s do že já jsem', ro: 'este și nu în la un o cu pentru unde cum am eu de să',
  hu: 'a az és nem van egy hogy hol mi én vagyok is ez', tr: 've bir bu ne nerede için değil var ben çok mı mi', vi: 'là tôi không có và ở đâu của bạn một này được cho', id: 'yang dan di ini itu saya tidak ada ke dengan untuk apa mana adalah anda',
}).map(([k, v]) => [k, new Set(v.split(' '))]));
const little = (text, code) => (text.toLowerCase().match(/[\p{L}'’]+/gu) ?? []).filter((x) => LITTLE[code].has(x.replace('’', "'"))).length;
/** Did a translation come, or nonsense? It has to be in the letters of its language, and not be
 *  the sentence itself given back. (A name or one word can be the same in both.) */
export function looksRight(text, source, from, to) {
  // "薬局 (yakkyoku)": how it is said, in brackets, is judged apart from the translation and shown with it
  if (languageOf(to).script !== languageOf('en').script) {
    const bare = text.replace(/\s*[(（][^()（）]{1,80}[)）]/gu, '').trim();
    if (/\p{L}/u.test(bare)) text = bare;
  }
  if (/<\|/.test(text) || (/^\s*[{\[}\]]/.test(text) && !/^\s*[{\[}\]]/.test(source))) return false;      // a model's own marks, or broken JSON
  text = text.replace(/\S+@\S+|\bhttps?:\S+|\bwww\.\S+|\b(?:wi-?fi|app|email|sms|usb|pdf|gps|atm|km|kg|cm|ml)\b/giu, ' ');     // written the same everywhere
  const all = text.match(/\p{L}/gu) ?? [];
  if (!all.length) return /\d/.test(text) && source.trim().split(/\s+/).length <= 5 || /@|https?:|www\.|\d/.test(source);
  const l = languageOf(to), fits = all.filter((c) => l.script.test(c)).length / all.length;
  if (l.script !== languageOf('en').script) { if (fits < 0.5) return false; }
  else if (fits < 0.8) return false;
  // words left as they were: "Я allergic to peanuts", "tomorrow에 ..." (names begin with a capital letter)
  if (l.script !== languageOf('en').script && (text.match(/(?<!\p{L})\p{Ll}{3,}/gu) ?? []).some((word) => /^[a-z]+$/.test(word) && bare(source).includes(word))) return false;
  if (to === 'ko' && /\p{Script=Han}/u.test(text)) return false;
  // one of the sentences it was shown, given back
  if (bare(SHOWN[to][1]) === bare(text) && !ANNA.test(source)) return false;
  if (bare(SHOWN[to][0]) === bare(text) && ['en', 'zh'].includes(from) && !/toilet|bathroom|restroom|washroom|lavator|\bloo\b|\bwc\b|ladies|gents|men's|women's|\bpee\b|洗手|厕|廁|卫生|衛生|化妆|化妝/i.test(source)) return false;
  // an answer or a refusal in the wrong one of two languages with the same letters
  if (l.script === latin && LITTLE[to]) {
    const right = little(text, to);
    for (const wrong of new Set(['en', from])) if (wrong !== to && LITTLE[wrong] && little(text, wrong) >= 2 && little(text, wrong) > right) return false;
  }
  if (/\bas an ai\b|\blanguage model\b/i.test(text)) return false;
  if (to === 'zh' && /[\u3040-\u30ff\uac00-\ud7af]/u.test(text)) return false;
  if (to === 'ja' && all.length > 12 && !/[\u3040-\u30ff]/u.test(text)) return false;      // Chinese, not Japanese
  return bare(text) !== bare(source) || source.trim().split(/\s+/).length < 3 && !/\p{Script=Han}{4}/u.test(source);
}
async function translate(ctx, text, from, to) {
  for (const firm of [false, true]) {
    // stopped as soon as the translation is there, and when it has become far too long to be one
    const enough = (t) => { if (t.length > 300 + text.length * 8) return true; const whole = t.slice(0, t.lastIndexOf('\n') + 1), read = whole && readTranslation(whole, to, text); return Boolean(read) && (/\S\s*\n\s*\n/.test(whole) || sentences(read) >= sentences(text)); };
    const said = readTranslation(await ctx.write({ ...translationPrompt(text, from, to, firm), most: 2000 + text.length * 2, asIs: true, whole: true, enough }), to, text);
    if (looksRight(said, text, from, to)) return to === 'zh' ? ctx.script(said) : said;
  }
  return '';
}
/** Numbers of the source (15, 9:30, 12.50) that are not in the translation as digits: the wearer sees
 *  them as they were heard. Often they are only written in words there. */
export function numbersToCheck(source, text) {
  const digits = (s) => (String(s).match(/\d+(?:[.,:]\d+)*/g) ?? []);
  const there = new Set(digits(text).map((n) => n.replace(/\D/g, '')));
  return [...new Set(digits(source).filter((n) => !there.has(n.replace(/\D/g, ''))))].slice(0, 6);
}

/** English words that stand unchanged in the translation. Some are the same in both languages
 *  (hospital), some were left out of the translation by a small model ("a la peanuts"), and those
 *  read right when they are turned back: so they are named. */
export function sameWords(source, text, from) {
  const words = (s) => String(s).match(/(?<!\p{L})\p{Ll}{5,}(?!\p{L})/gu) ?? [], there = new Set(words(text));
  return from === 'en' ? [...new Set(words(source).filter((x) => there.has(x)))].slice(0, 4) : [];
}

// ---- what the page gets ------------------------------------------------------------------
const onlyEnglish = ({ sttMode, sttModel }) => sttMode !== 'server' && /\.en$|moonshine/i.test(sttModel ?? '');
/** What the page needs to know about a language, with a warning where one is due. */
function described(code, ctx, small = false) {
  const l = languageOf(code), zh = ctx.zh, { sttMode, sttModel } = ctx.cfg;
  // the one that hears better knows a few languages; Whisper base does the others
  const usual = sttMode !== 'server' && (/whisper-base$/.test(sttModel ?? '') || (sttModel === MODEL.name && !hearsAll([code])));
  let note = '';
  if (onlyEnglish(ctx.cfg)) {
    note = zh ? '电脑上的语音模型只懂英语，请让对方在手机上打字。' : `The speech model on the computer knows only English. ${l.en} has to be typed.`;
  } else if (usual && l.ear >= 75) {
    note = zh ? `语音模型几乎听不懂${l.zh}，请让对方在手机上打字。` : `Spoken ${l.en} is hardly understood. Let them type on the phone.`;
  } else {
    const badly = small && !SMALL_MODELS_KNOW.has(code), misheard = usual && l.ear >= 25;
    if (zh) note = `${misheard ? `${l.zh}常会听错（一百个词约错${l.ear}个）。` : ''}${badly ? `小模型翻译${l.zh}效果较差，请核对意思。` : ''}${misheard || badly ? '请说短句。' : ''}`;
    else if (misheard) note = `${l.en} is often misheard: about ${l.ear} words in 100${badly ? ', and a small model translates it badly' : ''}. Keep it short${badly ? ' and check' : ''}.`;
    else if (badly) note = `A small model translates ${l.en} badly. Keep it short, and check what it means.`;
  }
  return { code, name: zh ? l.zh : l.en, own: l.own, type: TYPE[code], listening: l.listening, intro: l.intro, online: l.online, dark: Boolean(l.dark), note };
}
// Tried with Qwen 2.5 of 1.5B: these came out usable. Japanese, Korean and Russian were half right,
// Arabic, Polish and Finnish mostly wrong. The others are taken to be no better.
const SMALL_MODELS_KNOW = new Set(['en', 'zh', 'es', 'fr', 'de', 'it', 'pt']);
/** Is the model a small one (up to 5B)? Its name says so; one that does not say is taken for small. */
export async function isSmall({ provider }) {
  if (provider.cloud) return false;
  let name = '';
  try { name = (await provider.model())?.id ?? ''; } catch { /* it says so itself at the first sentence */ }
  const size = String(name).match(/(?<![\d.])(\d+(?:\.\d+)?)\s?b(?![a-z])/i);
  return !size || Number(size[1]) <= 5;
}
const mineOf = (ctx) => (ctx.zh ? 'zh' : 'en');
/** Where on the internet what the two say would go: the cloud service, or the address of a model or
 *  speech server that is not on this network (ALLOW_REMOTE). '' when it stays here. */
function online({ cfg: { provider, llmUrl, sttMode, sttUrl } }) {
  return [...new Set([provider.cloud ? provider.name : hostOnInternet(llmUrl), sttMode === 'server' ? hostOnInternet(sttUrl) : ''])].filter(Boolean).join(' + ');
}
/** It goes there only after the wearer's yes to exactly that. */
const agreed = (ctx, yes) => !online(ctx) || yes === online(ctx);
const badRequest = (what) => { throw Object.assign(new Error(what), { status: 400 }); };
const both = (...codes) => (codes.every((c) => languageOf(c)) && new Set(codes).size === codes.length ? codes : badRequest('Those are not two languages.'));

const reading = (text, language) => (hasReading(language) ? pieces(text, language) : []);
/** Which of the two spoke. The language counts most, when it is clear; then who the glasses say it
 *  was; then whose turn it is. */
export function whoSpoke({ language, ahead }, { mine, role, turn }) {
  const byWords = language ? (language === mine ? 'me' : 'them') : '';
  if (byWords && ahead >= 2.3) return byWords;
  return (role === 'self' ? 'me' : role === 'other' ? 'them' : '') || byWords || (turn === 'me' ? 'me' : 'them');
}
// A thank-you or a goodbye is dropped from questions, where it is noise that was misheard. Between two
// people it is a sentence.
export const heardWords = (text) => {
  const t = String(text ?? '').replace(/\[[^\]]*\]|\([^)]*\)|（[^）]*）|【[^】]*】|[♪♫]/gu, ' ').replace(/\s+/g, ' ').trim();
  return cleanTranscript(t) || (/^(?:thank you(?: very much| so much)?|bye(?:[ ,-]+bye)?|谢谢|謝謝)[.!。！]?$/iu.test(t) ? t : '');
};

/** The speech model sometimes gets stuck and says the same words over and over: they are kept once.
 *  Only with letters in them: the zeros of 1000000 stay. */
export const unlooped = (text) => text.slice(0, 2000).replace(/((?=[^\p{L}]{0,5}\p{L}).{2,40}?)\1{3,}/gu, '$1');

export default {
  name: 'interpreter',
  match: (text) => interpreterRequest(text, pictureHeld()),
  group: 'people',
  says: [
    { en: 'Interpret Spanish', zh: '英语翻译', command: true, about: { en: 'Two people, two languages: you take turns.', zh: '两个人，两种语言，轮流说。' } },
    { en: 'How do I say in Mandarin: ...', zh: '用英语怎么说：……', about: { en: 'One sentence in another language.', zh: '把一句话说成另一种语言。' }, like: { en: 'where is the station?', zh: '车站在哪里？' } },
  ],
  async run(asked, ctx) {
    const { zh } = ctx, mine = mineOf(ctx), small = await isSmall(ctx.cfg);
    if (asked.do === 'choose') {
      const some = LANGUAGES.filter((l) => l.code !== mine).map((l) => described(l.code, ctx, small));
      return { reply: zh ? '要翻译哪种语言？可以说“西班牙语翻译”。' : 'Which language? Say for example "interpret Spanish".', tool: { kind: 'interpreter', do: 'choose', mine, languages: some, online: online(ctx), mark: ctx.mark } };
    }
    if (!asked.to) return { reply: zh ? `对不起，这里做不了${asked.name}翻译。` : `Sorry, ${asked.name.charAt(0).toUpperCase()}${asked.name.slice(1).toLowerCase()} is not one of the languages the interpreter can do.` };
    const them = described(asked.to, ctx, small);
    if (asked.do === 'start') {
      return {
        reply: zh ? `${them.name}翻译（在眼镜上打开）${them.note ? `\n${them.note}` : ''}` : `${them.name} interpreter. (Opens on the glasses.)${them.note ? `\n${them.note}` : ''}`,
        tool: { kind: 'interpreter', do: 'start', mine, them, online: online(ctx), mark: ctx.mark },
      };
    }
    const text = await translate(ctx, asked.text, mine, asked.to);
    if (!text) return { reply: zh ? `这个模型说不好${them.name}。请在电脑上换一个大一点的模型。` : `The model could not say that in ${them.name}. A bigger model on the computer can do better.` };
    const parts = reading(text, asked.to), sound = parts.some((p) => p.say) ? parts.map((p) => p.say || p.text).join(' ') : '';
    const reply = `${text}${sound ? `\n${sound}` : ''}`;
    ctx.keepInTalk(ctx.text, reply);                                       // "and in French?" can follow
    return { reply: `${them.name}:\n${reply}${ctx.mark ? `\n${ctx.mark}` : ''}`, tool: { kind: 'interpreter', do: 'phrase', mine, them, online: online(ctx), mark: ctx.mark, asked: asked.text, text, parts } };
  },
  phone: {
    /** The sound of one turn -> { heard, side }, or { heard: '' } when there were no words in it.
     *  ?mine=en&them=es, turn: whose turn it is; role: who the glasses say spoke; side: who it was, for sure. */
    async 'POST interpret-hear'(ctx, { query, body }) {
      const [mine, them] = both(query.get('mine'), query.get('them'));
      // a speech model that knows only English hears only the one of the two who speaks it
      const side = onlyEnglish(ctx.cfg) && (mine === 'en' || them === 'en') ? (mine === 'en' ? 'me' : 'them') : query.get('side');
      if (!Buffer.isBuffer(body)) badRequest('Send the sound.');
      if (body.length > MAX_SOUND) throw Object.assign(new Error('That was longer than 30 seconds.'), { status: 413 });
      if (!agreed(ctx, query.get('yes'))) return { online: online(ctx) };
      if (!hasSpeech(body).speech) return { heard: '' };
      const known = side === 'me' ? [mine] : side === 'them' ? [them] : [mine, them];
      const how = { others: true, zh: ctx.zh };          // the other person's words never go to a speech program (STT_CMD)
      let out;
      try { out = await ctx.hear(body, known, how); } catch (e) {
        // after one translation, or on a tap after this failed: the usual way of listening, as for any question
        if (!query.get('fallback')) throw e;
        return { heard: heardWords((await ctx.hear(body, [mine], { zh: ctx.zh })).text).slice(0, MAX_TEXT), side: 'me', plain: true };
      }
      const who = known.length === 1 ? side : whoSpoke(out, { mine, role: query.get('role'), turn: query.get('turn') });
      const spoken = who === 'me' ? mine : them;
      // heard as the language of the other one: once more, as the right one
      if (known.length > 1 && out.language !== spoken) out = await ctx.hear(body, [spoken], how);
      return { heard: unlooped(heardWords(out.text)).slice(0, MAX_TEXT), side: who };
    },
    /** { text, from, to, yes } -> { text, parts, check, same }: in the other language, how it sounds,
     *  numbers to look at and words that were left as they are. { online } instead when the wearer has to say yes to a cloud service first. */
    async 'POST interpret-say'(ctx, { body }) {
      const [from, to] = both(body?.from, body?.to), text = String(body.text ?? '').trim().slice(0, MAX_TEXT);
      if (!text) badRequest('There is nothing to translate.');
      if (!agreed(ctx, body.yes)) return { online: online(ctx) };
      const said = await translate(ctx, text, from, to);
      return { text: said, parts: body.parts ? reading(said, to) : [], check: numbersToCheck(text, said), same: sameWords(text, said, from), mark: ctx.mark };
    },
  },
};
