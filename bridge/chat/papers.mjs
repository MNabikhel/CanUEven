// A paper by its name: "open the lease paper", "what is in the lease", "delete the lease". The paper is opened
// on My things and marked there; nothing is renamed or deleted from here. The names of the papers stay on this
// computer: they are in state.papers, which no model is given (understand.mjs reads facts and names only).
import { named } from '../features/papers.mjs';
import { evenedEnglish, evenedChinese, chinese, simplified } from './understand.mjs';

const MINE = '(?:(?:the|my|our|that|this) )?';
const EN = [
  ['text', `(?:what is|what s) (?:in|inside|written in) ${MINE}(.+)|what does ${MINE}(.+?) say|(?:read|read me|show me what is in|show (?:me )?the text of|show the words of) ${MINE}(.+)`],
  ['put-away', `put away ${MINE}(.+)|put ${MINE}(.+?) away`],
  ['delete', `(?:delete|remove|erase|get rid of|throw away) ${MINE}(.+)`],
  ['', `(?:open|show|show me|bring up|go to) ${MINE}(.+)`],
];
const ZMINE = '(?:(?:我|我们)的|那份|这份|那个|这个)?';
const ZH = [
  ['text', `${ZMINE}(.+?)(?:里面|里边|里|中|上)(?:都)?(?:写了什么|写的什么|写的是什么|写了些什么|有什么(?:内容)?|说了什么|是什么内容)|(?:看看|看一下|查看|读一下|读)${ZMINE}(.+?)的内容`],
  ['put-away', `把${ZMINE}(.+?)收(?:起来|起)|收起${ZMINE}(.+)`],
  ['delete', `(?:删除|删掉|删|移除|扔掉)${ZMINE}(.+)|把${ZMINE}(.+?)(?:删除|删掉|删)`],
  ['', `(?:打开|开一下|看看|看一下|查看|显示|找出)(?:一下)?${ZMINE}(.+)`],
];
const WORD = /^(?:(?:paper|document|file) (?:called |named )?(.+)|(.+?) (?:paper|document|file))$/;
const ZWORD = /^(.+?)(?:这个|那个|这份|那份)?(?:文件|文档)$/u;
/** "my papers", "the file": no one paper is named. */
const ANY = /^(?:(?:all )?(?:papers?|documents?|files?)|文件|文档|我的文件|所有文件)$/u;
const ZSAME = ['租约', '租房合同', '租赁合同', '租房协议'];

const bare = (name) => String(name ?? '').replace(/\.\w{1,8}$/, '').toLowerCase();
/** The papers these words name. explicit: "paper" was said with them, so one word of a longer name is enough. */
export function papersMeant(papers, words, explicit = false) {
  const want = String(words ?? '').toLowerCase().trim();
  if (!want) return [];
  const byId = papers.filter((p) => p.id === want);
  if (byId.length) return byId;
  const is = papers.filter((p) => bare(p.name) === want || p.name.toLowerCase() === want);
  if (is.length) return is;
  if (chinese(want)) {
    const flat = simplified(want).replace(/\s+/g, ''), also = ZSAME.includes(flat) ? ZSAME : [flat];
    return flat.length < 2 ? [] : papers.filter((p) => [bare(p.name), p.title ?? ''].map((x) => simplified(x).replace(/\s+/g, '')).some((has) => also.some((w) => has.includes(w))));
  }
  const ids = named(explicit ? `${want} paper` : want, papers) ?? [];
  return papers.filter((p) => ids.includes(p.id));
}

/** { action: 'papers.open', values } when a sentence opens, reads or takes away one paper by name, else null. */
export function paperWish(text, state) {
  const whole = String(text ?? '').trim();
  if (!whole || whole.length > 200) return null;
  const zh = chinese(whole), said = zh ? evenedChinese(whole) : evenedEnglish(whole);
  for (const [way, pattern] of zh ? ZH : EN) {
    const m = new RegExp(`^(?:${pattern})$`, 'u').exec(said);
    if (!m) continue;
    let words = m.slice(1).find(Boolean);
    if (ANY.test(words)) return null;
    const one = (zh ? ZWORD : WORD).exec(words), explicit = Boolean(one);
    if (one) words = one.slice(1).find(Boolean);
    if (words.length > 60 || (!zh && words.split(' ').length > 6)) return null;
    const values = (more) => ({ action: 'papers.open', values: { ...more, ...(way ? { way } : {}) } });
    // switched off for the assistant: not even the names are read, so only "paper" in as many words is taken
    if (state.off?.includes('own:papers')) return explicit ? values({}) : null;
    const papers = state.papers ?? [];
    // an app of that very name is the one meant, unless "paper" was said
    if (!papers.length || (!explicit && state.names.apps.some((a) => a.name.toLowerCase() === words))) return null;
    const found = papersMeant(papers, words, explicit);
    if (found.length === 1) return values({ paper: found[0].id });
    return found.length || explicit ? values({ name: words }) : null;
  }
  return null;
}
