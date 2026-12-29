// When no rule knows a sentence: is it for the assistant at all, which few deeds could be meant, and the one
// question to the model that chooses among them. The model sees the person's sentence and our short menu, never
// anything found. It answers in plain lines, which works with and without tool calls and with small models.
//
// The gate (likely) asks two things: how is it said (a report "I fed ...", a question about one's own doings, an order),
// and does a deed of that very kind share words with it that count. So a question never brings a change onto the menu,
// and in doubt a sentence is an ordinary question: that costs an order said again, the other way costs everybody time.
import { shown, partsOf, gapsOf, fill, fits, plain, simple, HAN } from './phrases.mjs';
import { number, zhNumber, lengthOfTime } from '../features/said.mjs';

const MOST_MENU = 8, MOST_EACH = 4, MOST_STEPS = 4, MOST_CHARS = 560, ENOUGH = 3;

// ---- words ----------------------------------------------------------------------------------------------
const IRREGULAR = Object.fromEntries(Object.entries({ feed: 'fed', take: 'took taken', give: 'gave given', meet: 'met', see: 'saw seen', do: 'did done does', drink: 'drank drunk', run: 'ran', write: 'wrote written', grow: 'grew grown', spend: 'spent', eat: 'ate eaten', sleep: 'slept',
  go: 'went gone goes', talk: 'spoke spoken speak', call: 'rang phoned phone', say: 'said', tell: 'told', get: 'got gotten', make: 'made', buy: 'bought', send: 'sent', pay: 'paid', swim: 'swam', ride: 'rode', build: 'built', teach: 'taught', keep: 'kept', lose: 'lost', win: 'won', have: 'had has', begin: 'began begun', bring: 'brought', leave: 'left', hold: 'held', find: 'found', busy: 'busiest busier', meeting: 'meeting meetings' }).flatMap(([to, all]) => all.split(' ').map((w) => [w, to])));
const roots = new Map();
/** A word without its ending: "watered", "watering" and "waters" are one word. */
function stem(word) {
  const known = roots.get(word);
  if (known !== undefined) return known;
  let w = word.toLowerCase().replace(/'s$/, '');
  w = Object.hasOwn(IRREGULAR, w) ? IRREGULAR[w] : w;
  if (w !== 'meeting' && /^[a-z]{4,}$/.test(w)) {
    const cut = w.replace(/ies$/, 'y').replace(/ied$/, 'y').replace(/(ss|x|ch|sh)es$/, '$1').replace(/([^s])s$/, '$1').replace(/(?:ing|ed)$/, '');
    if (cut.length > 2 && /[aeiouy]/.test(cut)) w = cut.replace(/([bdgmnprt])\1$/, '$1');
    if (w.length > 3) w = w.replace(/e$/, '');
  }
  if (roots.size > 5000) roots.clear();
  roots.set(word, w);
  return w;
}
const wordsOf = (s) => String(s).toLowerCase().match(/[\p{L}\p{N}]+(?:['-][\p{L}\p{N}]+)*/gu) ?? [];
// no evidence at all
const EMPTY = new Set('i me my mine we us our you your it its he she him her they them this that these those the a an to of in on at for with from by into onto and or but so is are was were be been am do have will would just now then there here what when where who which how much many some any all as if not no more one please up out off down about if long'.split(' ').map(stem));
// in half of what people say: they help, but alone they say nothing
const WEAK = new Set('add put set start stop begin end show give take make get go see tell say call meet change finish plan note write read find look check open close mark log next last left first day week month year today tomorrow yesterday morning evening night time times hour hours minute minutes second work working people thing new old good far full free talk touch run save keep point name word way left everything something'.split(' ').map(stem));
// verbs that ask for the same
const LIKE = Object.fromEntries(Object.entries({ put: 'add put stick throw place pop log note jot write record count get include enter need want slot move', start: 'start begin switch run set put need want', stop: 'stop pause halt end', finish: 'finish complete do tick mark check', give: 'give get need want have set' }).map(([k, all]) => [k, new Set(all.split(' ').map(stem))]));
const verbsAlike = (a, b) => a === b || Object.values(LIKE).some((s) => s.has(a) && s.has(b));
/** Words that belong together become one, so that they count: "to-do list", "work on", "as done". */
const joined = (s) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\bto[- ]?do(?:'?s|[- ]list)?\b|\bmy tasks?(?: list)?\b/g, (m) => (m.startsWith('my') ? 'my todolist' : 'todolist')).replace(/\bbeen (?:busy with|on|at)\b|\bspen[dt] on\b/g, 'worked workon').replace(/\bwork(?:ing|ed)? on\b/g, 'work workon').replace(/\btick off\b/g, 'tickoff asdone').replace(/\btick\b(.{1,60}?)\boff\b/g, 'tickoff asdone$1').replace(/\bas (?:done|finished)\b/g, 'asdone').replace(/\b(?:make|take|add) (?:me )?a (?:quick )?note\b/g, 'note').replace(/下(?:一?个|一?次)(?:会议|會議|会)/gu, '\uE001').replace(/分钟|分鐘/gu, '\uE002').replace(/^(point|figure|find|sort|spell|look|write|work) (?:out|up)\b/, '');

// ---- how it is said --------------------------------------------------------------------------------------
const ADVICE = /\b(?:should|could|can|might|must|would|shall) (?:i|we|my|a|you)\b|^(?:so )?how (?:do|to|does|would|come)\b|\bwhat do (?:i|we) (?:say|do|call|need|wear|write|tell)\b|\bdo (?:i|we) (?:need|have to|look|sound)\b|^why\b|\bwhat (?:does|do|is meant)\b.*\bmean|\bhave (?:i|we) got (?:to|until|left)\b|\b(?:explain|recommend|suggest|translate|advice|tips?|ideas?|poem|joke|haiku|recipe|essay|caption|wrong with|happens?|(?:what|even) if|if (?:i|we|you|it))\b/i;
/** "I ran 5 km, how fast is that": told only to ask something about it. */
const AND_ASKS = /[?;,.:]\s*(?:(?:so|and|but|or|then) )?(?:what|how|why|who|whose|which|where|when|is|are|was|does|do|did|can|could|should|would|will|any|help|tell|explain)\b|\b(?:and|but) (?:what|how|why|which|where|can|could|should|is|are)\b/i;
const SAY_IT = /^(?:tell|show|remind) me (?=(?:when|how|what|which|who|where|if|whether|for how|at what|everything|all|my|our)\b)|^(?:do you (?:know|remember|happen to know)|can you (?:see|tell me)|let me know|let me see|find out|check|look up|i(?:'d like| want| need) to know|i wonder|any idea)[, ]+(?=(?:when|how|what|which|who|where|if|whether)\b)/i;
const MINE = /^(?:(?:for |at |since |on |in )?(?=(?:when|how|what|which|who|where)\b).*\b(?:(?:did|do|have|had|am|was|were|are) (?:i|we)|(?:when|what|how|which|who|where|long|many|much|time|since|\w+s) (?:i|we)|my|our)\b|(?:did|have|had|do|am|was|were) (?:i|we)\b|(?:is|are|was|were) (?:my|our)\b|(?:(?:is|are) )?(?:there )?any\w*\b.*\b(?:on|in|for) (?:my|our)\b|(?:if|whether) (?:i|my)\b|(?:everything|all) (?:that )?i\b)/i;
const NOTED = /^(?:(?:put (?:it )?on record|for the record|just so you know)|(?:make|take|add|leave) (?:me )?a (?:quick )?note|note|jot|write|put|log|record|remember|save|keep (?:a |in )?(?:note|mind))(?: down)?(?: for me)?(?: it)?[,:]?(?: that)?[,:]? (?=(?:i|i've|we)\b)/i;
const WHEN = /\b(?:just|finally|already|today|yesterday|now|ago|tonight|this (?:morning|afternoon|evening|week)|again|back|log it|note it|note that|write (?:it|that) down)\b/i;
/** From here on it is not something that was done: denied, wanted, or on a condition. */
const NOT_DONE = /\b(?:not|never|no|\w+n't|will|i'll|we'll|need|have to|has to|had to|want|wanted|going to|gonna|must|should|would|could|might|if|unless|until|before|after|when|who|whom|whose|almost|nearly|forgot|tried|try|wish|hope)\b/i;
const TAKES_AWAY = /\b(?:delete|remove|erase|cancel|clear|undo|scratch|drop|get rid)\b|\btake\b.*\b(?:off|from|out|away)\b/i, STOPS = /\b(?:stop|pause|end|quit|halt)/i;
const TELLS = new Set(['show', 'list', 'read', 'see', 'check', 'tell', 'look', 'give', 'open', 'what'].map(stem));
const ASIDE = /^(?:i(?:'m| am) (?=\w+ing\b)|i(?:'d| would) like to |i want to |let me |let us |go ahead and |(?:can|could|may) (?:i|we) (?=(?:get|have)\b)|i (?=(?:need|want)\b)|quickly |just |now )+/i;

const MY_ASK = /(?<!自)我(?!们|家|国)/u, ASK_ZH = /什么时候|几时|多久|多长|多少|几|哪|谁|什么|吗|呢|没有|是不是|有没有|怎么样|忙不忙|[?？]/u;
const ADVICE_ZH = /怎么(?!样了?[？?]?$)|怎样|如何|为什么|为何|应该|该(?!项)|能不能|可以|可不可以|要不要|会不会|能.*吗|怎办|意思|翻译|推荐|建议|主意|危险|才算|适合|值得|觉得|关系|好$|好[？?]$|笑话|故事|例子|说到|语气|語氣|[\d一二两三四五六七八九十百][块元].*[\d一二两三四五六七八九十百][块元].*多少/u;
const SAY_IT_ZH = /^(?:告诉我|跟我说|让我看看|帮我看|看看|看一下|看下|查一下|查查|查看|显示|我想知道|你知道|说说)(?:一下)?/u, NOTED_ZH = /记(?:一下|下来?|录|着)|写下来/u;
const WHEN_ZH = /刚|已经|今天|昨天|今早|早上|现在|终于|又/u, NOT_DONE_ZH = /没|不|别|要|想|打算|如果|假如|应该|明天|之后|以后|之前|的时候/u, TAKES_AWAY_ZH = /删|去掉|拿掉|取消|划掉|清空|移除/u, STOPS_ZH = /停|结束/u;
const PUTS_ZH = /加|放|写|记|列/u;
const ORDER_ZH = /^(?:先|现在|再)*(?:把|给|加|打开|开始|停|暂停|移|放|记|标|完成|删|查|看|找|安排|计划|提醒|种|写|来|设|定|下次)|(?:里|上)(?:加上?|放|写)/u;
// what is left of a Chinese phrase without these is what tells it from others
const EMPTY_ZH = /什么时候|几时|多长时间|多久|多少|怎么样|哪些|哪个|哪天|什么|时候|刚刚|今天|明天|昨天|这周|本周|现在|我们|[我你他她它的了过是在把给到里上下中个次杯棵一二两三几得会有没还都和跟就这那吗呢吧请{}[\]()|\s]/gu;
const WEAK_ZH = new Set(['\uE002', '做', '加', '放', '打', '开始', '小时', '分钟', '工作', '接下来', '开会', '记得说', '剩', '完成', '做完', '要', '见', '天', '写', '最']);

/** "how long", "how many", "last": what a question asks for. */
const asksFor = (s) => (/\blast time (?:i|we|with)\b|\bwhen (?:did|have) (?:i|we)\b.*\blast\b|\bi last\b|\bhow long (?:ago|since|has it been|is it) |上一?次|最后一次|(?:多久|几天|多少天)没/iu.test(s) ? 'last'
  : /\bhow long\b|\bhow much time\b|\bhow many (?:hours|minutes)\b|多久|多长时间|几个小时|多少(?:时间|小时)/iu.test(s) ? 'long' : /\bhow many\b|几|多少/iu.test(s) ? 'many' : '');
const NUMBER = /\d|\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|half|quarter|an?|once|twice|couple)\b|[一二两三四五六七八九十百半]/i;

const SOFT_ONE = /一(?:点|點|下|些)/gu;                                    // "friendly一点" is no number
const SUMS = /(?:\d+(?:\.\d+)?|[二两兩三四五六七八九十百]+)\s*(?:块|塊|元)|\$\s?\d+/gu;

// ---- a phrase, taken apart once -----------------------------------------------------------------------------
const known = new Map();
/** Phrases that only open or show something, whatever they say of themselves. */
const LOOKS = /^(?:how|which|when|who|where|is|my|back)\b|^(?:\(what|\(which|go|\(?take\||switch \[back|\(?(?:check|look|see|pull up|show))|^\[?(?:我的|\(?看一下|\(?回到)[^把加]*$|(?:有什么|几|多久|什么时候)[^把]*$/iu;
/** { kind, asks, verb, groups: [{ any: [[word, ...], ...], strong }], mine: words after "my" }. kind: 'did' (a report), 'look' or 'order'. */
function shapeOf(d) {
  const key = `${d.looks ? '?' : ''}${d.say}`;
  if (known.has(key)) return known.get(key);
  const zh = d.lang === 'zh', all = partsOf(joined(d.say)), kind = d.looks || LOOKS.test(d.say) ? 'look' : /^(?:i|we)\b/i.test(d.say) || /^我/u.test(d.say) ? 'did' : 'order';
  const cut = (s) => (zh ? joined(s).replace(EMPTY_ZH, ' ').split(' ').filter(Boolean) : wordsOf(s).map(stem).filter((w) => !EMPTY.has(w)));
  const groups = [], add = (any) => { const open = any.some((a) => !a.length); any = any.filter((a) => a.length); if (any.length) groups.push({ any, open, strong: !open && any.every((a) => a.some((w) => (zh ? !WEAK_ZH.has(w) && (w.length > 1 || /[忙空\uE001]/u.test(w)) : !WEAK.has(w)))) }); };
  for (const p of all) if (p.any && !p.maybe) { if (p.any.length > 1) add(p.any.map(cut)); else for (const w of cut(p.any[0])) add([[w]]); }
  // the word that says what is done: of a report the first after "I", also a plain "did"
  const first = all.filter((p) => p.any && !p.maybe).flatMap((p) => (p.any.length > 1 ? [p.any] : zh ? [p.any] : wordsOf(p.any[0]).map((w) => [w])));
  const verb = zh ? [] : (kind === 'did' ? first.find(([w]) => !/^(?:i|we)$/i.test(w)) : first[0])?.map((a) => stem(wordsOf(a)[0])) ?? [];
  const shape = { kind, asks: kind === 'look' ? asksFor(d.say) : '', puts: zh && PUTS_ZH.test(d.say), verb, groups, mine: zh ? [] : myWords(joined(shown(d.say))), stops: (zh ? STOPS_ZH : STOPS).test(d.say), away: (zh ? TAKES_AWAY_ZH : TAKES_AWAY).test(d.say), number: gapsOf(d.say).includes('number') };
  if (known.size > 2000) known.clear();
  known.set(key, shape);
  return shape;
}
/** What stands after "my", or after "on the", "to the": the board, the plan. */
const myWords = (s) => [...s.matchAll(/\b(?:(?:my|our)|(?:on|onto|to|into|in|from) the) ((?:[\p{L}-]+ ?){1,3})/gu)].flatMap((m) => wordsOf(m[1]).map(stem).filter((w) => !EMPTY.has(w) && !['next', 'last', 'new', 'day'].includes(w)));

/** How it is said: { form: 'did' | 'ask' | 'order', body, verb }, or null for an ordinary sentence. */
function formOf(s, zh) {
  if (zh) {
    const noted = NOTED_ZH.test(s), told = SAY_IT_ZH.test(s), body = s.replace(SAY_IT_ZH, ''), done = (t) => t.replace(new RegExp(`(?:${NOT_DONE_ZH.source}).*`, 'u'), '');
    if (ADVICE_ZH.test(s) || /[?？].*\S/u.test(s.replace(/[?？]$/u, ''))) return null;
    if (noted && /[了过]/u.test(s)) return { form: 'did', noted, body: done(s) };
    // "I have only a quarter of an hour, what can I cook": told to ask something about it
    if (ASK_ZH.test(body)) return !/[，,]/u.test(body) && (told || (MY_ASK.test(s) && !/[跟和对给让叫把被听]我/u.test(s))) ? { form: 'ask', body } : null;
    if (told) return { form: 'ask', body };
    if (/^我(?!们|家)|我(?:已经|刚)/u.test(s) && /[了过]/u.test(s) && !/[，,]/u.test(s)) return WHEN_ZH.test(s) ? { form: 'did', body: done(s) } : null;
    return ORDER_ZH.test(s) || noted ? { form: 'order', body: s } : null;
  }
  const noted = NOTED.test(s), told = s.replace(NOTED, '').replace(SAY_IT, '');
  if (AND_ASKS.test(told) || (ADVICE.test(told) && !ASIDE.test(told))) return null;
  if (noted || (/^(?:i|i've|we|we've)\b/i.test(told) && !ASIDE.test(told))) { if (/\?$/.test(s) || !(noted || WHEN.test(told))) return null; return { form: 'did', noted, body: told.replace(new RegExp(`${NOT_DONE.source}.*`, 'i'), '') }; }
  if (MINE.test(told) || /\bsince i\b/i.test(told) || (told !== s && /^(?:my|our)\b/i.test(told))) return { form: 'ask', body: told };
  if (/^(?:what|who|why|when|where|which|how|is|are|was|were|does|did|do|has|have|will|my|your|the|he|she|it|they|there)\b/i.test(told)) return null;
  const body = told.replace(ASIDE, ''), verb = stem(wordsOf(joined(body))[0] ?? '');
  return { form: /^(?:don't|do not|never)\b/i.test(body) ? 'not' : 'order', body, verb, mine: /\b(?:my|our|i)\b/i.test(body), told: told !== s };
}
/** A number of minutes that belongs to a thing: "a ten minute workout" is no time to wait. */
const LONG_THING = /\b[\w-]+[ -]minutes? (?!timer|for\b|on\b|please|from\b|left|break|now)[a-z]+|分钟的(?!时间|计时)/iu;

const OTHER_CARDS = /(?:银行|銀行|信用|名|贺|賀|会员|會員|公交|明信|电话|電話)卡|\b(?:bank|credit|business|birthday|id|sim|gift)[ -]cards?\b/i;   // not flash cards
/** The deeds that could be meant, the likeliest first, or [] when the sentence is an ordinary question. Of a choice in a
 *  phrase they hold the words the person said: "I (watered|fed) {text}" comes back as "I fed {text}". */
export async function likely(text, deeds) {
  const s = plain(text), zh = HAN.test(s);
  if (s.length > 300 || s.length < 3) return [];
  const low = (await simple(s)).toLowerCase(), how = formOf(low, zh), out = [];
  if (!how) return [];
  const body = joined(how.body), said = new Set(zh ? [] : wordsOf(body).map(stem)), has = (w) => (zh ? body.includes(w) : said.has(w));
  const mine = zh ? [] : myWords(body), asks = asksFor(body), digits = NUMBER.test(body.replace(SOFT_ONE, '')), away = (zh ? TAKES_AWAY_ZH : TAKES_AWAY).test(low), stops = (zh ? STOPS_ZH : STOPS).test(low);
  for (const d of deeds) {
    if (d.lang !== (zh ? 'zh' : 'en') || (d.of.id === 'own:cards' && OTHER_CARDS.test(low))) continue;
    const p = shapeOf(d), named = Boolean(d.named);   // the person named this app (apps.mjs): only its place on the menu, no permission
    // an app's count, asked about by nobody: "how many boxes" is not "a caption for my cat in a box", and a sum is not it
    if (p.kind === 'look' && d.of.kind === 'app' && !named && p.asks === 'many' && (asks !== 'many' || (body.match(/\d+|[二两三四五六七八九十百]+/gu)?.length ?? 0) > 1)) continue;
    if (how.form === 'not' || (how.form === 'ask' && p.kind !== 'look') || (how.form === 'did' && p.kind === 'look')) continue;
    if (how.form === 'order' && (p.kind === 'did' || (p.kind === 'look' && !(zh ? false : TELLS.has(how.verb) && (how.mine || how.told))))) continue;
    if (p.kind !== 'look' && ((p.number && !digits) || p.away !== away || p.stops !== stops)) continue;
    const verb = p.verb.some((v) => (how.verb ? verbsAlike(v, how.verb) : has(v)));
    if (p.kind !== 'look' && !zh && !verb && p.verb.length && !(p.groups[0]?.strong && p.groups[0].any.some((a) => a.every(has)))) continue;
    if (p.kind !== 'look' && p.puts && !(PUTS_ZH.test(body) && /[到进入里上在]|^把/u.test(body))) continue;
    // an app not named: "how many ... are left" only for a sentence that asks how many, and never for a sum the sentence itself sets out
    if (p.kind === 'look' && !named && d.of.kind === 'app' && ((p.asks === 'many' && asks !== 'many') || (body.match(SUMS)?.length ?? 0) > 1)) continue;
    let score = named ? 3 : 0, weak = 0, strong = 0;
    for (const g of p.groups) {
      const hit = g.any.some((a) => a.every(has)) || (verb && p.kind === 'order' && g.any.some((a) => p.verb.includes(a[0]))) || (p.puts && p.kind === 'order' && g.any.every((a) => PUTS_ZH.test(a[0])));
      if (hit && (g.strong || p.mine.some((w) => mine.includes(w) && g.any.some((a) => a.includes(w))))) strong++;
      else if (hit) weak++;
      else if (p.kind !== 'look' && !g.open) score--;
    }
    // "write a to-do list for moving house" is not about my list
    if (p.kind === 'order' && p.mine.length && !p.mine.some((w) => mine.includes(w))) score -= 2;
    score += strong * 2 + Math.min(weak, 2) * (p.kind === 'look' ? 0.5 : 1) + (p.kind === 'look' && p.groups.length > 1 && strong + weak === p.groups.length ? 1 : 0);
    if (how.form === 'ask') { score++; if (p.asks && p.asks === asks) score += asks === 'last' || strong || weak ? 2 : 0; else if (p.asks === 'last') continue; }
    if (how.form === 'did') score += (p.kind === 'did' && (zh ? strong + weak : verb) ? 2 : verb ? 1 : 0) + (how.noted ? 1 : 0);
    if (how.form === 'order') score += (p.kind === 'look' || verb || (zh && strong + weak) ? 1 : 0) + (p.number ? 1 : 0) + (WHEN.test(body) ? 0.5 : 0);
    if (score < ENOUGH || (!named && !strong && !weak && p.asks !== 'last' && !(how.noted && verb)) || (p.number && LONG_THING.test(low))) continue;
    const say = inTheirWords(d, has, low, p.kind === 'look');
    if (say) out.push({ d: { ...d, say, line: d.say }, score });
  }
  const each = new Map(), menu = [];
  let long = 0;
  for (const { d } of out.sort((a, b) => b.score - a.score)) {
    const n = each.get(d.of.id) ?? 0;
    if (n >= MOST_EACH || menu.length >= MOST_MENU || menu.some((m) => m.of.id === d.of.id && m.say === d.say)) continue;
    // it fits as it stands, and yet nobody took it: the app has no such person, project or habit
    if (!d.named && await fits(text, [d.line], d.lang)) continue;
    long += d.say.length + (d.of.name?.length ?? 0) + 6;
    if (long > MOST_CHARS && menu.length) break;
    each.set(d.of.id, n + 1); menu.push(d);
  }
  return menu;
}
/** The phrase with the words the person said where it offers a choice; '' for a change when none of them was said. */
function inTheirWords(d, has, low, looks) {
  const zh = d.lang === 'zh', there = (a) => { const w = zh ? [a.replace(/了$/u, '')] : wordsOf(joined(a)).map(stem).filter((x) => !EMPTY.has(x)); return w.length ? w.every(has) : ` ${low} `.includes(` ${a.toLowerCase()} `); };
  const out = [];
  for (const p of partsOf(d.say)) {
    if (p.gap) out.push(`{${p.gap}}`);
    else if (p.maybe) { const a = p.any.find((x) => !/^(?:just|刚|刚刚)$/i.test(x) && (zh ? low.includes(x) : there(x) && ` ${low} `.includes(` ${x.toLowerCase()} `))); if (a) out.push(a); }
    else { const a = p.any.length < 2 ? p.any[0] : p.any.find(there) ?? (looks || p.any.every((x) => !zh && wordsOf(x).some((w) => LIKE.start.has(stem(w)) || LIKE.finish.has(stem(w)))) ? p.any[0] : ''); if (!a) return ''; out.push(a); }
  }
  return out.join(zh ? '' : ' ').replace(/\s+/g, ' ');
}

// ---- the question to the model --------------------------------------------------------------------------
const SYSTEM = 'You turn one request into steps. Pick only the numbered lines that the request asks for, at most 4. For each write USE and its number, then one line for each {gap} in it, as "gap: value". '
  + 'Copy the values from the request. Never invent a name, a number or a day. Do not answer the request. If no line fits, write only NONE.';
export const menu = (deeds) => deeds.map((d, i) => `${i + 1}. ${d.of.kind === 'own' ? '' : `${d.of.name}: `}${shown(d.say)}`).join('\n');
// numbers that no menu has: a small model that only repeats this has said nothing
const EXAMPLE = 'How a reply looks, for two lines numbered 21 and 22:\nUSE 21\ntext: the report\nUSE 22\nnumber: 25';

const GAP = { text: 'text', name: 'name', number: 'number', 文本: 'text', 文字: 'text', 内容: 'text', 內容: 'text', 名字: 'name', 姓名: 'name', 名称: 'name', 数字: 'number', 數字: 'number', 数量: 'number', 數量: 'number' };
const GAP_LINE = new RegExp(`^(?:[-•–]\\s*)?["'“]?[{<]?(${Object.keys(GAP).join('|')})[}>]?["'”]?\\s*[:：=]\\s*(.*)$`, 'iu'), GAP_IN = new RegExp(`[\\s,，;；(（]*[{<]?\\b(text|name|number)[}>]?\\s*[:：=]|[\\s,，;；(（]*(文本|文字|内容|內容|名字|姓名|名称|数字|數字|数量|數量)\\s*[:：=]`, 'giu');
const tidyValue = (v) => { const s = String(v ?? '').trim().replace(/^["'“”‘’「『{<(]+|["'“”‘’」』}>).,，。;；]+$/gu, '').trim(); return /^(?:none|null|n\/a|unknown|undefined|not given|无|没有|-+)?$/i.test(s) ? undefined : s; };
/** Every {...} and [...] in a text that can be read as JSON, from the outside in. */
function* jsonIn(raw) {
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] !== '{' && raw[i] !== '[') continue;
    let deep = 0, text = false, k = i;
    for (; k < raw.length; k++) {
      const c = raw[k];
      if (text) { if (c === '\\') k++; else if (c === '"') text = false; continue; }
      if (c === '"') text = true; else if (c === '{' || c === '[') deep++; else if ((c === '}' || c === ']') && --deep === 0) break;
    }
    if (deep) continue;
    const it = raw.slice(i, k + 1);
    for (const t of [it, it.replace(/,\s*([}\]])/g, '$1'), it.replace(/'/g, '"').replace(/([{,]\s*)(\w+)\s*:/g, '$1"$2":').replace(/,\s*([}\]])/g, '$1')]) { let v; try { v = JSON.parse(t); } catch { continue; } if (v && typeof v === 'object') { yield v; i = k; } break; }
  }
}
const PLACE = /^(?:(?:use|line|step|tool|deed)[\s_.:#-]*)?(\d{1,2})$/i, HOLDS = ['arguments', 'args', 'parameters', 'params', 'input', 'values', 'gaps'];
/** The calls in such an object: [{ at, values }]. "arguments" may be an object or a text that holds one. none: it says that nothing fits. */
function callsIn(v, deeds, out = { calls: [], none: false }, deep = 0) {
  if (!v || typeof v !== 'object' || deep > 5) return out;
  if (Array.isArray(v)) { if (!v.length) out.none = true; for (const x of v) callsIn(x, deeds, out, deep + 1); return out; }
  const low = Object.fromEntries(Object.entries(v).map(([k, x]) => [k.toLowerCase(), x])), held = HOLDS.map((k) => low[k]).find((x) => x !== undefined);
  let args = held;
  if (typeof held === 'string') { try { args = JSON.parse(held); } catch { args = null; } }
  args = args && typeof args === 'object' && !Array.isArray(args) ? Object.fromEntries(Object.entries(args).map(([k, x]) => [k.toLowerCase(), x])) : null;
  const place = (o, keys) => { for (const k of keys) if (typeof o?.[k] === 'string' || typeof o?.[k] === 'number') { const m = PLACE.exec(String(o[k]).trim()), n = m ? Number(m[1]) : deeds.findIndex((d) => sameLine(d, String(o[k]))) + 1; if (n) return n; if (/^none$/i.test(String(o[k]).trim())) out.none = true; } return 0; };
  const at = place(low, ['use', 'tool', 'line', 'function', 'action', 'step', 'index', 'id', 'name']) || place(args, ['use', 'line', 'tool', 'step', 'index', 'id']);
  if (at) { const from = args ?? low; out.calls.push({ at, values: Object.fromEntries(['text', 'name', 'number'].filter((g) => ['string', 'number'].includes(typeof from[g]) && !(from === low && g === 'name' && PLACE.test(String(low.name)))).map((g) => [g, from[g]])) }); }
  else for (const x of Object.values(v)) if (x && typeof x === 'object') callsIn(x, deeds, out, deep + 1);
  return out;
}
const flatLine = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const sameLine = (d, s) => { const it = flatLine(s), line = flatLine(shown(d.say)); return it.length > 3 && (it === line || it === flatLine(`${d.of?.name ?? ''} ${shown(d.say)}`)); };

/** The model's reply as steps: [{ deed, values }]. [] for NONE, null when it cannot be read. Tool calls written out as text count too. */
export function readSteps(reply, deeds) {
  const raw = String(reply ?? '').replace(/^[\s\S]*<\/think(?:ing)?>/i, '');
  const steps = [], known = new Set();
  let read = false, off = false;                                            // off: the last line named is not on the menu, so its values are nobody's
  const take = (n, values = {}) => {
    const deed = deeds[n - 1];
    read = true; off = !deed;
    if (!deed) return;
    if (steps.length >= MOST_STEPS) { off = true; return; }
    steps.push({ deed, values: Object.fromEntries(Object.entries(values).map(([g, v]) => [g, tidyValue(v)]).filter(([, v]) => v !== undefined)) });
  };
  const calls = { calls: [], none: false };
  for (const v of jsonIn(raw)) callsIn(v, deeds, calls);
  // <function=use_1><parameter=text>the cat</parameter></function>, and use_1(text="the cat")
  for (const m of raw.matchAll(/<function=(?:use_?)?(\d{1,2})>([\s\S]*?)(?:<\/function>|$)/gi)) calls.calls.push({ at: Number(m[1]), values: Object.fromEntries([...m[2].matchAll(/<parameter=(text|name|number)>\s*([\s\S]*?)\s*<\/parameter>/gi)].map((x) => [x[1].toLowerCase(), x[2]])) });
  if (!calls.calls.length) for (const m of raw.matchAll(/\buse_?(\d{1,2})\(([^()]*)\)/gi)) calls.calls.push({ at: Number(m[1]), values: Object.fromEntries([...m[2].matchAll(/(text|name|number)\s*[=:]\s*(?:"([^"]*)"|'([^']*)'|([^,]+))/gi)].map((x) => [x[1].toLowerCase(), x[2] ?? x[3] ?? x[4]])) });
  if (calls.calls.length || calls.none) for (const c of calls.calls) take(c.at, c.values);
  else for (const line of raw.replace(/[*`#]|<\/?\w+>/g, '').split('\n').map((l) => l.trim()).filter(Boolean)) {
    const use = /^(?:[-•–]\s*)?(?:(?:step|第)?\s*\d{0,2}\s*步?\s*[.):：、-]?\s*)?(?:use|使用|用)\s*[:：#]?\s*(?:line\s*|number\s*|第)?[#(]?(\d{1,2})(?!\d|\.\d)[).、]?\s*(.*)$/iu.exec(line) ?? (steps.length || read ? null : /^(\d{1,2})[.)]?()$/.exec(line));
    if (use && restIsFine(use[2], deeds[use[1] - 1])) { take(Number(use[1]), inLine(use[2], deeds[use[1] - 1])); continue; }
    if (/^(?:use\s*[:：]?\s*)?(?:none|无|沒有|没有)\b[.!。]*$/iu.test(line) || /^none\b/i.test(line) || /^(?:无|没有|沒有)[。.]?$/u.test(line)) { read = true; if (!steps.length) return []; continue; }
    const v = GAP_LINE.exec(line);
    if (v && steps.length && !off) { const gap = GAP[v[1].toLowerCase()], got = tidyValue(v[2]); if (got !== undefined && steps.at(-1).values[gap] === undefined) steps.at(-1).values[gap] = got; }
  }
  if (calls.none && !calls.calls.length) return [];
  // the same thing twice is once
  return read ? steps.filter((s) => { const k = `${deeds.indexOf(s.deed)}|${JSON.stringify(s.values)}`; return !known.has(k) && known.add(k); }) : null;
}
/** After "USE 1" on its line: nothing, a mark, the line itself or a gap. "Use 2 of these" is chatter. */
const restIsFine = (rest, deed) => !rest || /^[:：,，;；(（=–—-]/u.test(rest) || rest.search(GAP_IN) === 0 || Boolean(deed && sameLine(deed, rest));
function inLine(rest, deed) {
  if (!rest || !deed || sameLine(deed, rest)) return {};
  const marks = [...rest.matchAll(GAP_IN)], gaps = gapsOf(deed.say);
  if (marks.length) return Object.fromEntries(marks.map((m, i) => [GAP[(m[1] ?? m[2]).toLowerCase()], rest.slice(m.index + m[0].length, marks[i + 1]?.index)]));
  const only = rest.replace(/^[\s:：,，;；(（=–—-]+/u, '');
  return gaps.length === 1 && only && !sameLine(deed, only) ? { [gaps[0]]: only } : {};
}

// ---- only what the person said ----------------------------------------------------------------------------
const SMALL = new Set(['the', 'a', 'an', 'my', 'your', 'our', 'some', 'to', 'of', 'on', 'for', 'and', 'with', 'in', 'at', 'just', 'please']);
/** The numbers in a sentence, as digits or words: "twenty-five" is 25 and not 20 or 5. "a glass" is 1 only before the word the phrase counts. */
function numbersIn(low, counted) {
  if (HAN.test(low)) return [...low.matchAll(/\d+(?:\.\d+)?|[零〇一二两兩三四五六七八九十百]+/gu)].map((m) => zhNumber(m[0]));
  const w = low.replace(/(\d),(?=\d{3}\b)/g, '$1').match(/\d+(?:\.\d+)?|[½¼¾]|[a-z]+/g) ?? [], out = [], is = (x) => (/^an?$/.test(x) ? NaN : number(x));
  for (let i = 0; i < w.length; i++) {
    let to = Math.min(w.length, i + 5);
    while (to > i && !(Number.isFinite(is(w.slice(i, to).join(' '))) && (to - i === 1 || (/^(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)$/.test(w[i]) && to - i === 2 && is(w[i + 1]) < 10 && is(w[i + 1]) > 0) || (w.slice(i, to).includes('hundred') && (w[to - 1] === 'hundred' || is(w[to - 1]) > 0))))) to--;
    if (to > i) { out.push(is(w.slice(i, to).join(' '))); i = to - 1; }
    else if (/^(?:once|twice)$/.test(w[i])) out.push(w[i] === 'once' ? 1 : 2);
    else if (w[i] === 'couple') out.push(2);
    else if (/^(?:an?|another)$/.test(w[i]) && w[i + 1] && counted.includes(stem(w[i + 1])) && !/^(?:timer|alarm|countdown|reminder)s?$/.test(w[i + 1])) out.push(1);       // "a timer" says no number
  }
  return out;
}
/** Is this value there, in this order, with nothing but small words left out in between? */
export function saidSo(value, low) {
  if (HAN.test(value)) return low.replace(/\s/g, '').includes(value.replace(/\s/g, ''));
  const all = wordsOf(low).map((w) => [w, stem(w)]), want = wordsOf(value).map(stem);
  if (!want.length) return false;
  for (let i = 0; i < all.length; i++) {
    let k = i, n = 0;
    while (k < all.length && n < want.length) { if (all[k][1] === want[n]) n++; else if (!n || !SMALL.has(all[k][0])) break; k++; }
    if (n === want.length) return true;
  }
  return false;
}
/** Only what the person said: a value whose words are not in the sentence is thrown out. null: a needed one is missing. */
export async function honest(step, text) {
  const low = (await simple(plain(text))).toLowerCase(), gaps = gapsOf(step.deed.say), values = {}, given = { ...step.values };
  // one gap and one value under another name: "text: Anna" for {name}
  if (gaps.length === 1 && given[gaps[0]] === undefined) { const other = Object.values(given).filter((v) => v !== undefined); if (other.length === 1) given[gaps[0]] = other[0]; }
  for (const gap of gaps) {
    let v = given[gap];
    if (v === undefined) return null;
    v = String(v);
    if (gap === 'number') {
      const n = Number(/^\d+(?:\.\d+)?/.exec(v.replace(/(\d),(?=\d{3}\b)/g, '$1'))?.[0] ?? (HAN.test(v) ? zhNumber(v.replace(/[^零〇一二两兩三四五六七八九十百].*$/u, '')) : numbersIn(v.toLowerCase(), [])[0] ?? NaN));
      const after = step.deed.say.split('{number}')[1] ?? '', minutes = /^\s*(?:minutes?\b|分钟)/i.test(after), time = lengthsIn(low);
      if (minutes && time.length) { const m = time.find((x) => x === n * 60) ?? (time.length === 1 ? time[0] : NaN); if (!(m > 0) || m % 60) return null; values.number = m / 60; continue; }   // "two hours" is 120 minutes, whatever the model made of it
      if (!Number.isFinite(n) || !numbersIn(low, partsOf(after).flatMap((p) => p.any ?? []).flatMap(wordsOf).map(stem)).includes(n)) return null;
      values.number = n;
    } else {
      const flat = (await simple(v)).toLowerCase(), bare = flat.replace(/^(?:the|a|an|my|your)\s+/, ''), it = saidSo(flat, low) ? v : saidSo(bare, low) ? v.replace(/^(?:the|a|an|my|your)\s+/i, '') : '';
      if (!it.trim() || [...it].length > 60 || !wordsOf(bare).some((w) => HAN.test(w) || !SMALL.has(w))) return null;
      values[gap] = it.trim();
    }
  }
  return { deed: step.deed, values };
}
/** The lengths of time in a sentence, in seconds. */
export function lengthsIn(low) { const out = []; let rest = low; for (let i = 0; i < 4; i++) { const t = lengthOfTime(rest); if (!t) break; out.push(t.seconds); rest = rest.slice(t.to); } return out; }

/** One question to the model, and one more try when its reply cannot be read: [{ deed, values, sentence }]. [] when none fits, with lost when neither reply could be used.
 *  Lines that are not on the menu and steps with nothing of the request in them (an example repeated) are noise and fall away.
 *  Any other step that is not honest takes the whole reply with it: the person would believe that both were done. */
export async function choose(text, deeds, ctx) {
  let hint = '', lost = false;
  for (let i = 0; i < 2; i++) {
    const reply = await ctx.write({ system: SYSTEM, want: `${menu(deeds)}\n\n${EXAMPLE}\n\nRequest: ${text}${hint}`, most: 200, asIs: true });
    const steps = readSteps(reply, deeds);
    if (steps && !steps.length) return [];
    if (steps) {
      const good = [];
      let bad = false;
      for (const s of steps) {
        const ok = await honest(s, text);
        if (ok) good.push({ ...ok, sentence: fill(ok.deed.say, ok.values, ok.deed.lang) });
        else if (!await isNoise(s, text)) bad = true;
      }
      if (good.length && !bad) return good;
      lost = true;
      hint = '\nYour last reply used words that are not in the request, or left out a gap. Try once more, or write NONE.';
    } else { lost = true; hint = '\nStart with USE and a number, or write NONE.'; }
  }
  return lost ? Object.assign([], { lost }) : [];                          // lost: two replies that could not be used, which is not NONE
}
/** Values were given, and not one word or number of them was said. */
async function isNoise(step, text) {
  const low = (await simple(plain(text))).toLowerCase(), all = Object.values(step.values).map(String);
  if (!all.length) return false;
  const said = new Set(wordsOf(low).map(stem));
  for (const v of all) { const it = (await simple(v)).toLowerCase(); if (HAN.test(it) ? [...it].some((c) => HAN.test(c) && low.includes(c)) : wordsOf(it).some((w) => !SMALL.has(w) && said.has(stem(w)))) return false; }
  return true;
}
