// Flash cards: "make flash cards about the periodic table", "teach me ten Spanish words". The
// model writes them, the glasses turn them over (glasses/cards.js), and a card that was missed
// comes back. Cards are forgotten with the page unless the wearer picks "Keep these cards":
// then they are a file on this computer, seen and deleted under My things (panel/cards.js), and
// "practise my cards" brings each one back on the day it is due.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { isChinese, plainSaveError, readText, removeFile } from '../lib.mjs';
import { replaceFile } from '../update.mjs';
import { number, zhNumber, NUMBER, unbold } from './basics.mjs';
import { inTaiwan } from './taiwan.mjs';

const MOST = 20, USUAL = 10, FEWEST = 3;    // cards the model is asked for
const FRONT = 80, BACK = 120, TITLE = 60;   // characters
const IN_A_SET = 200, SETS = 100;           // what is kept
const tidy = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/^[\s,.:：，。;-]+|[\s,.:：，。!！?？;-]+$/gu, '').trim();
const cut = (s, most) => { const chars = [...String(s ?? '').replace(/\s+/g, ' ').trim()]; return chars.length > most ? `${chars.slice(0, most - 3).join('').trimEnd()}...` : chars.join(''); };
const big = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const problem = (message, status = 400) => Object.assign(new Error(message), { status });

// ---- what is asked for ----------------------------------------------------------------
export const LANGUAGES = 'Afrikaans|Albanian|Arabic|Basque|Bengali|Bosnian|Bulgarian|Cantonese|Catalan|Chinese|Croatian|Czech|Danish|Dutch|English|Esperanto|Estonian|Filipino|Finnish|French|Gaelic|German|Greek|Hebrew|Hindi|Hungarian|Icelandic|Indonesian|Irish|Italian|Japanese|Korean|Latin|Latvian|Lithuanian|Malay|Mandarin|Norwegian|Persian|Polish|Portuguese|Romanian|Russian|Serbian|Slovak|Slovenian|Spanish|Swahili|Swedish|Tagalog|Tamil|Thai|Turkish|Ukrainian|Urdu|Vietnamese|Welsh';
const WORDS = 'words|phrases|verbs|nouns|adjectives|greetings|expressions|idioms|numbers|letters|colou?rs|sentences|vocabulary|slang';
const COUNT = `(${NUMBER})`;
const LEAD = "^(?:(?:hey|ok|okay|please|so|can you|could you|would you|will you|i want you to|i'd like you to|let's|let us|let me|i want to|i'd like to)[\\s,]+)*";
const howMany = (said, read = number) => { const n = /^an?$/i.test(said) ? 0 : Math.round(read(said)); return n > 0 ? Math.max(FEWEST, Math.min(MOST, n)) : USUAL; };
const CARDS = '(?:flash ?-?cards?|(?:study|learning|vocabulary|vocab|memory) cards)';

/** What a sentence asks this feature for, or null:
 *  { do: 'make', words: is it words of a language, topic, count } | { do: 'open', name: '' or which set }
 *  known(name): is a set of that name kept? "The best credit cards" are none of ours. */
export function cardsRequest(text, known = () => false) {
  const s = String(text ?? '').replace(/’/g, "'").replace(/\s+/g, ' ').trim().replace(/[.!?。！？\s]+$/u, '').replace(/,? please$/i, '');
  if (!s || s.length > 300) return null;
  if (isChinese(s)) return zhAsked(s, known);
  const mine = s.match(new RegExp(`${LEAD}(?:practi[cs]e|review|study|show(?: me)?|open|revise|go (?:through|over)|(?:test|quiz) me on|repeat) (my|the) ((?:[\\w'-]+ ){0,4}?)(${CARDS}|cards)$`, 'i'));
  if (mine) {
    const name = tidy(mine[2]);
    return !/^cards$/i.test(mine[3]) || (name ? new RegExp(`^(?:${LANGUAGES})$`, 'i').test(name) || known(name) : /my/i.test(mine[1])) ? { do: 'open', name } : null;
  }
  const make = s.match(new RegExp(`${LEAD}(?:make|create|write|give|prepare|build|do|i need|i want)(?: me| us)? (?:(?:a|the) (?:set|deck|stack|pack) of |some |an? )?(?:${COUNT} )?(?:new )?((?:[\\w'-]+ ){0,3}?)${CARDS}(?: (?:about|on|for|of|with|to learn|from) (.+))?$`, 'i'))
    ?? s.match(new RegExp(`^()((?:[\\w'-]+ ){0,3}?)${CARDS} (?:about|on|for|of|with) (.+)$`, 'i'));
  if (make) {
    const [, n = '', kind = '', about = ''] = make;
    if (/\b(?:are|is|do|does|how|what|why|i|my|we|he|she|they|our|his|her|their|uses?|used|needs?|has|have|had|lost|bought|made)\b/i.test(kind)) return null;     // "my daughter uses flash cards"
    const topic = tidy(`${kind}${about}`);
    if (!topic) return null;
    const language = new RegExp(`\\b(?:${LANGUAGES})\\b`, 'i').test(topic) && (new RegExp(`\\b(?:${WORDS})\\b`, 'i').test(topic) || new RegExp(`^(?:learning )?(?:${LANGUAGES})$`, 'i').test(topic));
    return { do: 'make', words: language, topic: cut(language && !new RegExp(`\\b(?:${WORDS})\\b`, 'i').test(topic) ? `${topic} words` : topic, 120), count: howMany(n) };
  }
  const some = s.match(new RegExp(`${LEAD}(?:teach me|help me (?:to )?learn) (?:some|a little|a bit of|basic|some basic) (${LANGUAGES})$`, 'i'));
  if (some) return { do: 'make', words: true, topic: `${big(some[1])} words`, count: USUAL };
  const teach = s.match(new RegExp(`${LEAD}(?:teach me|help me (?:to )?learn|learn) (?:${COUNT} )?((?:(?:some|new|basic|useful|common|easy|simple|important|everyday|difficult|hard|first|the|more) )*)((?:${LANGUAGES}) )?((?:[\\w'-]+ )?)(${WORDS})( (?:in|of) (?:${LANGUAGES}))?((?: (?:about|for|to do with|on) .+)?)$`, 'i'));
  if (teach) {
    const [, n = '', how, language = '', kind, noun, inLanguage = '', about] = teach;
    if (kind && !/^(?:swear|love|travel|food|irregular|regular|kitchen|restaurant|business|medical|slang)\s$/i.test(kind)) return null;
    // without a language, only "teach me ten new words"
    if (!language && !inLanguage && !(n && /^(?:words|expressions|idioms|phrases)$/i.test(noun))) return null;
    return { do: 'make', words: true, topic: cut(tidy(`${how.replace(/\b(?:some|the|more|new)\b\s*/gi, '')}${inLanguage ? '' : language || 'English '}${kind}${noun}${inLanguage}${about}`), 120), count: howMany(n) };
  }
  return null;
}
const ZH_CARDS = '(?:单词卡片?|單詞卡片?|抽认卡|抽認卡|学习卡片?|學習卡片?|记忆卡片?|記憶卡片?|闪卡|閃卡|生词卡|生詞卡|卡片)';
const ZH_LANGUAGES = '(?:英|法|德|日|韩|韓|俄|泰|西班牙|意大利|葡萄牙|阿拉伯|越南|荷兰|荷蘭|希腊|希臘|土耳其|印尼|拉丁|粤|粵|瑞典|波兰|波蘭)(?:语|語|文)';
function zhAsked(s, known) {
  s = s.replace(/^(?:请|請|麻烦|麻煩|帮我|幫我|给我|給我|能不能|可以|我想|我要|[，,\s])+/u, '');
  const mine = s.match(new RegExp(`^(?:复习|複習|练习|練習|打开|打開|看看?)(?:一下)?(?:我的)?(.{0,12}?)的?(${ZH_CARDS})$`, 'u'));
  if (mine) {
    const name = tidy(mine[1]);
    return mine[2] !== '卡片' || !name || new RegExp(`^${ZH_LANGUAGES}$`, 'u').test(name) || known(name) ? { do: 'open', name } : null;
  }
  const n = '(?:一些|几张|幾張|几个|幾個|(\\d{1,3}|[一二两兩三四五六七八九十]+)(?:张|張|个|個|组|組|套)?)?';
  const make = s.match(new RegExp(`^(?:做|写|寫|制作|製作|生成|来|來|准备|準備)${n}(?:关于|關於)?(.{1,40}?)的?${ZH_CARDS}$`, 'u'));
  if (make && !/生日|贺|賀|圣诞|聖誕|邀请|邀請|感谢|感謝/u.test(make[2])) return { do: 'make', words: new RegExp(ZH_LANGUAGES, 'u').test(make[2]), topic: tidy(make[2]), count: /^一$/.test(make[1] ?? '') ? USUAL : howMany(make[1] ?? '', zhNumber) };
  const teach = s.match(new RegExp(`^教我${n}(.{0,8}?${ZH_LANGUAGES}.{0,12}?(?:单词|單詞|词|詞|短语|短語|句子|数字|數字|问候语|問候語|动词|動詞|字母))$`, 'u'));
  if (teach && !/怎么|怎麼|如何/u.test(teach[2])) return { do: 'make', words: true, topic: tidy(teach[2].replace(/^(?:常用的?|的)/u, (m) => (m === '的' ? '' : m))), count: howMany(teach[1] ?? '', zhNumber) };
  return null;
}

// ---- what the model is asked to write, and how its reply is read ------------------------
// Asked in English for cards in Chinese, a small model writes Chinese on both sides.
export const cardRules = (count, zh = false) => (zh ? `你为很小的屏幕写学习卡片。正好写 ${count} 张不同的卡片，每行一张，格式：词 = 答案\n先写一个词或简短的问题，再写答案，最多十五个字。只写你有把握的常识。不要标题，不要编号，不要其他内容。例如“欧洲国家的首都”：\n法国 = 巴黎\n意大利 = 罗马` : `You write flash cards for a very small display. Write exactly ${count} different cards, one on each line, as: word = answer\n`
  + 'First a word or a short question, then its answer in at most 8 words. Only well-known facts you are sure of. No title, no numbers, no explanation before or after. '
  + 'Use the language of the request. For example, for "capitals of Europe":\nFrance = Paris\nItaly = Rome');
export const wordRules = (count, zh = false) => (zh ? `你为很小的屏幕写单词卡。正好写 ${count} 张不同的卡片，每行一张，格式：单词 = 中文意思\n先写要学的外语单词，再写它的中文意思。不要标题，不要编号，不要其他内容。如果单词不是拉丁字母写的，在后面的括号里写读音。例如“意大利语单词”：\ngrazie = 谢谢\nacqua = 水` : `You write flash cards that teach words, for a very small display. Write exactly ${count} different cards, one on each line, as: word = meaning\n`
  + 'First the word in the language to be learned, then what it means in the language of the request. No title, no numbers, nothing else. If the word is not written in Latin letters, '
  + 'put how it is said in brackets after it. For example, for "Italian words":\ngrazie = thank you\nacqua = water');

// a number that counts the cards, not one that is on the card: "1. gato", but "3.14" and "12:30" stay
const BULLET = /^\s*(?:[-*•·–—]\s+|\(?\d{1,3}(?:[.)](?!\d)|:(?=\s)|、)\s*)/u;
/** The lines of a reply; "Front: x" and "Back: y" under each other are made one line. */
function cardLines(reply) {
  const out = [];
  for (const raw of unbold(reply).split('\n')) {
    const line = raw.trim().replace(BULLET, '');
    const back = line.match(/^(?:back|answer|a|meaning|背面|反面|答案)\s*\d*\s*[:：]\s*(.+)$/iu), front = line.match(/^(?:front|question|q|word|正面|问题|問題)\s*\d*\s*[:：]\s*(.+)$/iu);
    if (back && out.at(-1)?.open) out[out.length - 1] = { text: `${out.at(-1).text} = ${back[1]}` };
    else if (front) out.push({ text: front[1], open: !/\s=\s/.test(front[1]) });
    else if (line) out.push({ text: line });
  }
  return out.map((l) => l.text);
}
/** The cards out of a model's reply, or of what the owner pasted: [[front, back], ...].
 *  typed: what the owner wrote is taken as it is: nothing is cut short, and "taxi = taxi" is a card. */
export function readCards(reply, most = MOST, { typed = false } = {}) {
  const lines = cardLines(reply);
  // the mark most lines have between the sides; "=" is what was asked for
  const marks = [/\s*(?:=|→|=>|\t)\s*/u, /\s+[-–—]\s+/u, /\s*[:：]\s*/u];
  const mark = marks.find((m) => lines.filter((l) => m.test(l)).length >= Math.max(1, lines.length / 3));
  const out = [], seen = new Set();
  for (const line of mark ? lines : []) {
    const at = line.match(/\s+(?:=|→|=>)\s+/u) ?? line.match(mark);          // "a=b = c" is a card about a=b
    if (!at?.index) continue;
    const front = cut(line.slice(0, at.index), typed ? Infinity : FRONT), back = cut(line.slice(at.index + at[0].length), typed ? Infinity : BACK), key = front.toLowerCase();
    if (!typed && /^(?:(?:中文)?意思|答案|meaning|answer)$/iu.test(back)) continue;       // the pattern itself, written out as a title
    if (!front || !back || (!typed && key === back.toLowerCase()) || seen.has(key)) continue;
    seen.add(key); out.push([front, back]);
  }
  return out.slice(0, most);
}
/** Has the model written all that is needed? Also when it has begun to repeat itself. */
export function enoughCards(sofar, count) {
  const lines = cardLines(String(sofar ?? '').split('\n').slice(0, -1).join('\n')), got = readCards(lines.join('\n'), 1000).length;
  return got >= count || lines.length - got > 6;
}

// ---- the cards that are kept: one file for each set ----------------------------------------
// { title, cards: [{ front, back, box, due }] }. box: how often in a row it was known on a day it
// was due; due: the day it comes back. A card that is missed starts again.
const DAYS = [1, 3, 7, 14, 30, 60];
export const dayOf = (ms = Date.now(), plus = 0) => { const d = new Date(ms); d.setDate(d.getDate() + plus); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const ID = /^[0-9a-f]{12}$/;
export function cardStore(folder, now = Date.now) {
  const dir = path.join(folder, 'cards');
  const file = (id) => { if (!ID.test(String(id))) throw problem('Those cards are not here any more.', 404); return path.join(dir, `${id}.json`); };
  const isCard = (c) => c && typeof c.front === 'string' && typeof c.back === 'string';
  const read = (id, tries = 0) => {
    let text, set = null;
    try { text = readText(file(id), tries); } catch (e) {
      if (e.status || e.code === 'ENOENT') throw problem('Those cards are not here any more.', 404);
      throw Object.assign(problem(`The file with these cards cannot be opened: ${file(id)}. Close other programs that use it, then try again.`, 500), { held: true });
    }
    try { set = JSON.parse(text); } catch { /* said below */ }
    if (!Array.isArray(set?.cards)) throw problem(`The file with these cards is damaged: ${file(id)}. Nothing was changed in it. Delete it here, or put it right in a text editor.`, 500);
    // the owner can open and change the file: what is not a card is passed over, and put back at the next save (strange)
    const cards = set.cards.filter(isCard)
      .map((c) => ({ ...c, front: c.front, back: c.back, box: Math.max(0, Math.min(DAYS.length, Number(c.box) || 0)), due: /^\d{4}-\d\d-\d\d$/.test(c.due) ? c.due : dayOf(now()) }));
    const { title, cards: all, ...more } = set;                           // more: from a newer CanUEven, written back
    return { id, title: cut(title, TITLE) || 'Cards', cards, strange: all.filter((c) => !isCard(c)), more };
  };
  const write = (id, { title, cards, strange = [], more }) => {
    const to = file(id), part = `${to}.part`;
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(part, `${JSON.stringify({ ...more, title, cards: [...cards, ...strange] }, null, 1)}\n`, { mode: 0o600, flush: true });
      replaceFile(part, to);                                               // a full disk never leaves half a file
    } catch (e) { fs.rmSync(part, { force: true }); throw problem(plainSaveError(e, dir), 500); }
    return id;
  };
  const ids = () => {
    try { return fs.readdirSync(dir).filter((f) => f.endsWith('.json') && ID.test(f.slice(0, -5))).map((f) => f.slice(0, -5)); }
    catch (e) { if (e.code === 'ENOENT') return []; throw problem(`The folder with your cards cannot be opened: ${dir}. Close other programs that use it, then try again.`, 500); }
  };
  /** bad: with the sets that cannot be read too, so that each can be seen, and deleted, on My things. */
  const all = (bad = false) => ids().flatMap((id) => {
    try { return [read(id)]; } catch (e) { return bad && e.status !== 404 ? [{ id, title: e.held ? 'Cards that cannot be opened now' : 'Damaged cards', damaged: true, note: e.message, cards: [] }] : []; }
  }).sort((a, b) => a.title.localeCompare(b.title));
  const due = (set) => set.cards.filter((c) => c.due <= dayOf(now()));
  return {
    all, read, due,
    /** Keep a set, new or in the place of an old one: cards that stay keep the day they are due. */
    save({ id = '', title, cards }) {
      const { cards: before, strange, more } = id ? read(id, 5) : { cards: [] };
      if (!id && ids().length >= SETS) throw problem(`${SETS} sets of cards are kept already. Delete one first.`);
      const list = cards.slice(0, IN_A_SET).map(([front, back]) => {
        const old = before.find((c) => c.front === front);
        return { ...old, front, back, box: old?.box ?? 0, due: old?.due ?? dayOf(now()) };
      });
      if (!list.length) throw problem('Write at least one card, as: word = meaning');
      return write(id || crypto.randomBytes(6).toString('hex'), { title: cut(title, TITLE) || 'Cards', cards: list, strange, more });
    },
    /** A card was known or missed. Known on a day it was not due yet changes nothing. */
    mark(id, front, knew) {
      const set = read(id, 5), card = set.cards.find((c) => c.front === front);
      if (!card || (knew && card.due > dayOf(now()))) return;
      card.box = knew ? Math.min(DAYS.length, card.box + 1) : 0;
      card.due = dayOf(now(), knew ? DAYS[card.box - 1] : 1);
      write(id, set);
    },
    remove(id) { removeFile(file(id)); },
    removeAll() { for (const id of ids()) removeFile(file(id)); },
  };
}
/** Does the title of a set have every word of this name? */
const isNamed = (set, name) => name.toLowerCase().split(/\s+/).every((word) => set.title.toLowerCase().includes(word));
/** Which kept set "my Spanish cards" means: the one whose title has most of the words; without a
 *  name, the one with the most cards due. */
export function whichSet(sets, name, due) {
  const parts = name.toLowerCase().split(/\s+/).filter(Boolean), zh = isChinese(name);
  if (!parts.length) return [...sets].sort((a, b) => due(b).length - due(a).length)[0] ?? null;
  const hits = (set) => { const title = set.title.toLowerCase(); return zh ? (title.includes(name) ? 1 : 0) : parts.filter((p) => title.includes(p)).length; };
  return [...sets].filter(hits).sort((a, b) => hits(b) - hits(a) || due(b).length - due(a).length)[0] ?? null;
}

// ---- the feature, as features/index.mjs wants it ------------------------------------------
const NOT_KEPT = { en: 'While Work IQ is on, nothing from an answer is kept.', zh: 'Work IQ 打开时，不会保存任何回答内容。' };
const summary = (store) => ({ today: dayOf(), sets: store.all(true).map((s) => ({ id: s.id, title: s.title, ...(s.damaged ? { damaged: true, note: s.note } : {}), due: store.due(s).length, cards: s.cards.map(({ front, back, due }) => ({ front, back, due })) })) });
export default {
  name: 'cards',
  group: 'learn',
  says: [
    { en: 'Teach me ten Spanish words', zh: '教我十个西班牙语单词', command: true, about: { en: 'Flash cards to keep. The AI makes them and can be wrong.', zh: '可以保存的卡片。由 AI 制作，可能有错。' } },
    { en: 'Practise my flash cards', zh: '复习我的卡片', command: true, about: { en: 'The cards you kept, each on the day it is due.', zh: '你保存的卡片，到了该复习的那天出现。' } },
  ],
  // files that cannot be read must not stand in the way of ordinary questions
  match: (text, ctx) => cardsRequest(text, (name) => { try { return Boolean(ctx?.folder) && cardStore(ctx.folder).all().some((set) => isNamed(set, name)); } catch { return false; } }),
  async run(asked, ctx) {
    const zh = ctx.zh, open = zh ? '（在眼镜上打开）' : '(Opens on the glasses.)';
    if (asked.do === 'open') {
      const store = cardStore(ctx.folder), sets = store.all(), set = whichSet(sets, asked.name, store.due);
      const unread = store.all(true).length - sets.length;
      const own = (text) => (ctx.lang === 'zh-Hant' ? inTaiwan(text) : text);
      const sorry = !unread ? '' : zh ? own(`有 ${unread} 组卡片无法读取。请看电脑上的“我的内容”。`) : `${unread === 1 ? '1 set of cards' : `${unread} sets of cards`} cannot be read. Look under My things on the computer.`;
      if (!sets.length && unread) return { reply: sorry };
      if (!sets.length) return { reply: zh ? own('电脑上还没有保存的卡片。可以说“教我十个西班牙语单词”，最后选“保存这些卡片”。') : 'No cards are kept on the computer yet. Say "teach me ten Spanish words", and at the end choose "Keep these cards".' };
      if (!set) return { reply: `${zh ? own('没有找到这组卡片。现有：') : 'There are no cards by that name. You have: '}${sets.slice(0, 8).map((s) => s.title).join(zh ? '、' : ', ')}${sorry && `\n${sorry}`}` };
      const due = store.due(set), cards = (due.length ? due : set.cards).slice(0, MOST).map((c) => [c.front, c.back]);
      return { reply: `${set.title}\n${open}`, tool: { kind: 'cards', do: 'start', id: set.id, title: set.title, cards, early: !due.length } };
    }
    const { count, topic, words } = asked;
    // "Spanish = Chinese" on each line: without it a small model wrote Chinese on both sides
    const language = zh && words ? topic.match(new RegExp(ZH_LANGUAGES, 'u'))?.[0] : '';
    const wish = (n) => (!zh ? `${n} cards${words ? '' : ' about'}: ${topic}` : language ? `写${n}个${topic}。每行：${language} = 中文` : `${n}张卡片：${topic}。`), want = wish(count);
    const cards = readCards(await ctx.write({ system: words ? wordRules(count, zh) : cardRules(count, zh), want, enough: (t) => enoughCards(t, count) }), count);
    // a small model stops early or repeats itself: it is asked once for what is missing
    const missing = count - cards.length;
    if (missing > 0) {
      const other = `${wish(missing)}${cards.length ? `\n${zh ? '不要这些' : 'Other ones than these'}: ${cards.map(([f]) => f).join(', ')}` : ''}`;
      const more = readCards(await ctx.write({ system: words ? wordRules(missing, zh) : cardRules(missing, zh), want: other, enough: (t) => enoughCards(t, missing) }).catch((e) => { if (ctx.cancel?.aborted) throw e; return ''; }));
      const have = new Set(cards.flat().map((s) => s.toLowerCase()));
      cards.push(...more.filter(([f, b]) => !have.has(f.toLowerCase()) && !have.has(b.toLowerCase())).slice(0, missing));
    }
    if (cards.length < 2) return { reply: zh ? '模型没有写出卡片，请换个主题，或在电脑上换一个大一点的模型。' : 'The model could not write those cards. Try another subject, or a bigger model on the computer.' };
    const title = cut(big(topic), TITLE);
    return { reply: `${title}\n${cards.map(([f, b]) => `${f} = ${b}`).join('\n')}\n${open}${ctx.mark ? `\n${ctx.mark}` : ''}`, tool: { kind: 'cards', do: 'start', title, cards, wanted: count, mark: ctx.mark, keep: !ctx.cfg.workIq } };
  },
  held(ctx) {
    let n; try { n = cardStore(ctx.folder).all(true).length; } catch { return { en: 'On disk: flash cards. Their folder cannot be opened: see My things.', zh: '电脑上：卡片。文件夹无法打开，请看“我的内容”。' }; }
    return n ? { en: `On disk: ${n} ${n === 1 ? 'set' : 'sets'} of flash cards. Delete under My things.`, zh: `电脑上：${n} 组卡片。可在“我的内容”里删除。`, few: { en: `${n} ${n === 1 ? 'set' : 'sets'} of flash cards`, zh: `${n} 组卡片`, at: 'My things' } } : null;
  },
  phone: {
    /** The wearer chose "Keep these cards". missed: the fronts that were missed the first time. */
    'POST cards-keep': async (ctx, { body }) => {
      if (ctx.cfg.workIq) throw problem(NOT_KEPT[/^zh/.test(body?.lang) ? 'zh' : 'en'], 403);
      const cards = (Array.isArray(body?.cards) ? body.cards : []).filter((c) => Array.isArray(c) && c.length === 2 && c.every((s) => typeof s === 'string' && s.trim())).map(([f, b]) => [cut(f, FRONT), cut(b, BACK)]);
      const store = cardStore(ctx.folder), title = String(body?.title ?? ''), sides = JSON.stringify(cards.slice(0, IN_A_SET));
      // the answer to the first tap can be lost, and "Keep these cards" tapped again: it is one set
      const same = store.all().find((s) => s.title === (cut(title, TITLE) || 'Cards') && JSON.stringify(s.cards.map((c) => [c.front, c.back])) === sides);
      if (same) return { id: same.id };
      const id = store.save({ title, cards }), missed = new Set(Array.isArray(body?.missed) ? body.missed : []);
      for (const [front] of cards.slice(0, IN_A_SET)) store.mark(id, front, !missed.has(front));
      return { id };
    },
    'POST cards-mark': async (ctx, { body }) => { cardStore(ctx.folder).mark(body?.id, String(body?.front ?? ''), Boolean(body?.knew)); return { ok: true }; },
  },
  pc: {
    'GET cards': async (ctx) => summary(cardStore(ctx.folder)),
    'POST cards-save': async (ctx, { body }) => {
      const store = cardStore(ctx.folder);
      const text = String(body?.text ?? ''), list = readCards(text, IN_A_SET, { typed: true });
      // never cut short without saying so: nothing is saved, and what was typed stays in the box
      const long = list.find(([f, b]) => [...f].length > FRONT || [...b].length > BACK);
      if (long) throw problem(`Not saved. The card "${cut(long[0], 40)}" is too long for the glasses: the word can have 80 characters and the meaning 120. Shorten it, then save again.`);
      // was: the set as the form got it. Changed since, and not to these very cards: nothing is written over it
      if (body?.id && body.was) {
        const now = store.read(body.id), mark = (title, cards) => JSON.stringify([title, cards]), there = mark(now.title, now.cards.map((c) => [c.front, c.back]));
        if (there !== mark(body.was.title, body.was.cards) && there !== mark(cut(body.title, TITLE) || 'Cards', list)) return { ...summary(store), changed: true };
      }
      store.save({ id: body?.id || '', title: String(body?.title ?? ''), cards: list });
      return { ...summary(store), left: Math.max(0, cardLines(text).length - list.length) };
    },
    'POST cards-delete': async (ctx, { body }) => { const store = cardStore(ctx.folder); if (Array.isArray(body?.ids)) body.ids.forEach((id) => store.remove(id)); else if (body?.all === true) store.removeAll(); else store.remove(body?.id); return summary(store); },
  },
};
