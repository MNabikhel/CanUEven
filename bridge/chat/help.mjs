// The written help of the chat (help.md): read once, searched by the words of a question, and handed out as
// it is written. No model writes an answer here. load() takes the file's text; nothing is read from disk here.
import { evenedChinese, evenedEnglish, chinese, simplified, oneOff } from './understand.mjs';

// ---- reading the file -----------------------------------------------------------------------------------------
const FIELDS = { when: 'when', ask: 'ask', 问: 'askZh', en: 'en', zh: 'zh', place: 'place', do: 'do', long: 'long' };

function conditions(text) {
  return text.split(',').map((part) => {
    const m = part.trim().match(/^([A-Za-z]+)(!?=)(.+)$/);
    if (!m) throw new Error(`help.md: "${part.trim()}" is no condition`);
    return { key: m[1], is: m[2] === '=', value: m[3].trim() };
  });
}
function offered(text) {
  const [action, ...pairs] = text.trim().split(/\s+/);
  return { action, values: Object.fromEntries(pairs.map((p) => p.split('='))) };
}

/** help.md as { passages: Map of id -> passage, ... } */
export function load(markdown) {
  const passages = new Map();
  let at = null, field = '';
  for (const line of String(markdown).split(/\r?\n/)) {
    const head = line.match(/^## (\S+)\s*$/);
    if (head) {
      if (passages.has(head[1])) throw new Error(`help.md: "${head[1]}" is there twice`);
      at = { id: head[1], when: [], ask: [], askZh: [], en: '', zh: '', place: '', do: null, long: false };
      passages.set(at.id, at);
      field = '';
      continue;
    }
    if (!at || !line.trim()) continue;
    if (line.startsWith('  ') && (field === 'en' || field === 'zh')) { at[field] += `\n${line.trim()}`; continue; }
    const m = line.match(/^([a-z]+|问):\s*(.*)$/u);
    field = m ? FIELDS[m[1]] ?? '' : '';
    if (!field) throw new Error(`help.md: "${at.id}" has a line that is not understood: ${line}`);
    const value = m[2].trim();
    if (field === 'ask' || field === 'askZh') at[field] = value.split(/[;；]/).map((x) => x.trim()).filter(Boolean);
    else if (field === 'when') at.when = conditions(value);
    else if (field === 'do') at.do = offered(value);
    else if (field === 'long') at.long = value === 'yes';
    else at[field] = value;
  }
  return { passages, index: indexOf(passages) };
}

// ---- the words of a question ----------------------------------------------------------------------------------
// Little words that say nothing about the matter
const EMPTY = new Set(('a an the i me my we you your it its this that these those is are am was be been being do does did can could would will shall should may might '
  + 'to of for in on at with and or so if then than how what why where when which who whom there here have has had get got give some any just really very too also '
  + 'please thanks hi hello hey ok okay about as by from into out up down again still now new one thing something anything im ive id dont doesnt didnt cant cannot wont isnt arent not no '
  + 'want wants need needs like know tell show me work works working use using used make made see say says said canueven').split(' '));
// one word for several that mean the same here
const SAME = {
  cellphone: 'phone', mobile: 'phone', iphone: 'phone', android: 'phone', smartphone: 'phone',
  laptop: 'computer', pc: 'computer', desktop: 'desktop', macbook: 'mac', glass: 'glasses', g2: 'glasses', spectacles: 'glasses',
  conversation: 'question', questions: 'question', answers: 'answer', answering: 'answer', answered: 'answer',
  cost: 'money', costs: 'money', price: 'money', prices: 'money', pay: 'money', paying: 'money', paid: 'money', charge: 'money', charged: 'money', charges: 'money', charging: 'money', expensive: 'money', free: 'money',
  remove: 'delete', removing: 'delete', deleting: 'delete', erase: 'delete', uninstalling: 'uninstall',
  qrcode: 'qr', scanning: 'scan', scanned: 'scan', connecting: 'connect', connected: 'connect', connection: 'connect', connects: 'connect', link: 'connect', pair: 'connect', pairing: 'connect',
  blocked: 'block', blocks: 'block', blocking: 'block', stopped: 'stop', stops: 'stop', stopping: 'stop', disconnecting: 'disconnect', disconnects: 'disconnect', disconnected: 'disconnect',
  downloading: 'download', downloaded: 'download', installing: 'install', installed: 'install', updates: 'update', updating: 'update',
  privacy: 'private', meetings: 'meeting', calender: 'calendar', apps: 'app', application: 'app', models: 'model', words: 'word', files: 'file', notes: 'note',
  timers: 'timer', alarms: 'alarm', costing: 'money', opens: 'open', opened: 'open', opening: 'open', saves: 'save', saved: 'save', company: 'company', corporate: 'company', office: 'office',
  slower: 'slow', slowly: 'slow', faster: 'fast', quicker: 'fast', quick: 'fast', speak: 'speak', speaking: 'speak', talk: 'speak', talking: 'speak',
  microphone: 'mic', languages: 'language', failed: 'fail', fails: 'fail', failing: 'fail', failure: 'fail',
};
const englishWords = (text) => evenedEnglish(text).split(/[\s.\-]+/).filter((w) => w && !EMPTY.has(w)).map((w) => SAME[w] ?? w);

const ZH_EMPTY = /怎么办|怎么样|怎么|怎样|如何|为什么|为何|什么|哪里|哪儿|哪个|哪些|可以|能不能|能否|是不是|有没有|请问|一下|这个|那个|现在|一直|总是|还是|知道|告诉|我们|你们|我的|你的|的|了|吗|呢|啊|吧|呀|么|我|你|它|是|有|要|会|能|在|就|都|很|太|和|跟|把|被|让|用/gu;
/** Chinese as pairs of characters, and Latin words in it as words. */
function pairs(text) {
  const out = [];
  const s = simplified(String(text).normalize('NFKC').toLowerCase()).replace(/电脑端|计算机/g, '电脑').replace(/话筒/g, '麦克风').replace(/付费|付钱|费用|价格|收费|花钱|要钱|多少钱|免费|扣费/g, '收费').replace(/删掉|移除|去掉/g, '删除').replace(/连接|链接/g, '连接');
  for (const [latin] of s.matchAll(/[a-z0-9]+/g)) if (!EMPTY.has(latin)) out.push(SAME[latin] ?? latin);
  for (const run of s.replace(ZH_EMPTY, ' ').match(/[\u3400-\u9fff]+/g) ?? []) {
    if (run.length === 1) out.push(run);
    for (let i = 0; i + 1 < run.length; i++) out.push(run.slice(i, i + 2));
  }
  return out;
}
const tokens = (text) => [...new Set(chinese(text) ? pairs(text) : englishWords(text))];
// a slip in a question ("adress", "memmory") is read as the word of the help that is one letter off. Only here:
// looking something up wrongly costs a wrong passage, never a wrong action
const meant = (word, known) => (word.length < 5 || known.has(word) ? word : [...known].find((k) => k.length >= 4 && k[0] === word[0] && oneOff(word, k)) ?? word);

/** For each passage its ways of being asked, and how much each word says: a word of many passages says little. */
function indexOf(passages) {
  const asked = [], in_ = new Map();
  for (const p of passages.values()) {
    const mine = new Set();
    for (const phrase of [...p.ask, ...p.askZh]) {
      const t = tokens(phrase);
      asked.push({ id: p.id, zh: chinese(phrase), tokens: t, flat: chinese(phrase) ? evenedChinese(phrase) : evenedEnglish(phrase) });
      t.forEach((x) => mine.add(x));
    }
    for (const x of mine) in_.set(x, (in_.get(x) ?? 0) + 1);
  }
  const weight = (word) => Math.log(1 + passages.size / (in_.get(word) ?? 0.7));
  return { asked, weight, known: new Set(in_.keys()) };
}

// ---- finding --------------------------------------------------------------------------------------------------
const holds = (p, state) => p.when.every(({ key, is, value }) => {
  const v = state?.[key], have = v === true ? 'yes' : v === false ? 'no' : String(v ?? '');
  return (have === value) === is;
});
// "it does not work" says nothing: the fault this computer has is the answer
const VAGUE = /^(?:(?:(?:it|this|everything|nothing|canueven|the app) )?(?:(?:is )?(?:not|doesnt|does not|dont|stopped|wont) ?(?:work|working|answer|answering|respond|responding)|(?:is )?broken|works not)(?: at all| anymore| any more)?|nothing (?:works|happens)(?: at all)?|why (?:doesnt|does not|isnt) (?:it|this) work(?:ing)?|why (?:does )?nothing works?|(?:this|it) is (?:useless|broken)|i give up|help it is broken|i have a problem|something is wrong|fix it)$/;
const VAGUE_ZH = /^(?:(?:它|这个|什么都|全部)?(?:不能用|用不了|不工作|没反应|坏)|(?:垃圾)?什么都不能用|什么都不行|出问题|有问题|为什么(?:不能用|用不了|不工作|没反应)|修一下)$/u;

// one word that says by itself what is meant
const TELLING = new Set('vpn uninstall tailscale firewall simulator private setup shortcut 卸载 隐私 模拟器 防火墙 收费'.split(' '));

/** The passages that may answer: [{ id, score (0 to 1), sure }], the best first, n at most. Only the first can
 *  be sure, and only when it takes nearly all of what was said. */
export function find(help, text, state, n = 3) {
  const said = String(text ?? '').slice(0, 300), inChinese = chinese(said);
  const flat = inChinese ? evenedChinese(said) : evenedEnglish(said);
  if (!flat) return [];
  if (state?.trouble && help.passages.has(state.trouble) && (inChinese ? VAGUE_ZH : VAGUE).test(flat)) return [{ id: state.trouble, score: 1, sure: true }];
  const { asked, weight, known } = help.index;
  const mine = [...new Set(tokens(said).map((t) => (inChinese ? t : meant(t, known))))], total = mine.reduce((a, t) => a + weight(t), 0);
  const best = new Map();
  for (const a of asked) {
    if (a.zh !== inChinese) continue;
    let score, mineIn, theirs;
    if (a.flat === flat) { score = 1; mineIn = 1; theirs = 1; }
    else {
      const both = a.tokens.filter((t) => mine.includes(t));
      if (!both.length || !total) continue;
      const w = both.reduce((s, t) => s + weight(t), 0), all = a.tokens.reduce((s, t) => s + weight(t), 0);
      mineIn = w / total; theirs = w / all;
      score = Math.min(0.99, (2 * mineIn * theirs) / (mineIn + theirs));
    }
    if (!(best.get(a.id)?.score >= score)) best.set(a.id, { id: a.id, score, mineIn, theirs, shared: a.tokens.filter((t) => mine.includes(t)).length, strange: mine.filter((t) => !known.has(t)).length });
  }
  const found = [...best.values()]
    .filter((f) => { const p = help.passages.get(f.id); return holds(p, state); })
    // while its condition is true, a passage goes first among equals
    .map((f) => ({ ...f, rank: f.score + (help.passages.get(f.id).when.length ? 0.08 : 0) }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, n);
  return found.map((f, i) => {
    const next = found[1]?.rank ?? 0;
    // sure: the same words, or nearly all of them and clearly ahead of the next passage
    const sure = i === 0 && (f.score === 1
      || (!f.strange && f.mineIn >= (inChinese ? 0.72 : 0.8) && f.theirs >= (inChinese ? 0.6 : 0.55) && (f.shared >= 2 || (mine.length === 1 && TELLING.has(mine[0]))) && f.rank - next >= 0.08));
    return { id: f.id, score: Math.round(Math.min(1, f.score) * 1000) / 1000, sure };
  });
}

/** A passage in words: { en, zh, long, place?, do? }, or null. What State knows goes into {its names}. */
export function words(help, id, state, _language) {
  const p = help.passages.get(id);
  if (!p) return null;
  const fill = (s) => s.replace(/\{(\w+)\}/g, (all, key) => (state?.[key] === undefined || state[key] === '' ? '' : String(state[key]))).replace(/ +([.,](?=\s|$)|[。，])/g, '$1').replace(/ {2,}/g, ' ');
  return { en: fill(p.en), zh: fill(p.zh), long: p.long, ...(p.place ? { place: p.place } : {}), ...(p.do ? { do: { action: p.do.action, values: { ...p.do.values } } } : {}) };
}
