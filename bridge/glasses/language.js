// A screen in English or Chinese: which of the two, and its words put in place. The English words stand in the
// page; a list gives the Chinese ones (glasses/phone.js for the phone, panel/words.js for the screen Apps).
import { inChinese } from './copilot-words.js';
import { traditional } from './traditional.js';

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, name) => values[name] ?? all);      // a brace that is not ours stays
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY = new RegExp(`^(${MONTHS.join('|')}) (\\d+), (\\d{4})$`);

/** The words of one language: t('Built by {m}.', { m }). list: { English: Chinese }. forms: sentences that come with
 *  something in them already, { 'Model: {m}': '模型：{m}' }. What has no Chinese words stays English. */
export function wordsIn(lang, list, forms = {}) {
  if (lang === 'en') return (text, values = {}) => fill(String(text ?? ''), values);
  const shapes = Object.entries(forms).map(([en, zh]) => [new RegExp(`^${en.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\w+)\}/g, '(?<$1>.+?)')}$`), zh]);
  const chinese = (key) => {
    if (Object.hasOwn(list, key)) return list[key];
    const day = DAY.exec(key);
    if (day) return `${day[3]}年${MONTHS.indexOf(day[1]) + 1}月${day[2]}日`;
    for (const [shape, zh] of shapes) { const m = shape.exec(key); if (m) return fill(zh, Object.fromEntries(Object.entries(m.groups ?? {}).map(([k, v]) => [k, chinese(v) ?? inChinese(v)]))); }
    return null;
  };
  return (text, values = {}) => {
    const said = String(text ?? ''), zh = chinese(said.replace(/\s+/g, ' ').trim()) ?? said;
    return fill(lang === 'zh-Hant' ? traditional(zh) : zh, Object.fromEntries(Object.entries(values).map(([k, v]) => [k, inChinese(v)])));
  };
}

/** A label and what follows it: a full-width colon already has its own room, so no space comes after it. */
export const labelled = (label, rest) => `${label}${label.endsWith('：') ? '' : ' '}${rest}`;

const KEY = 'canueven-language';
let unkept = '';                             // chosen where the browser keeps nothing (storage off or full)
/** 'en', 'zh' or 'zh-Hant': what was chosen on the screen, or else what the browser is in. */
export function pageLanguage() {
  let kept = unkept;
  try { kept ||= localStorage.getItem(KEY) ?? ''; } catch { /* not kept: the browser's own */ }
  const own = globalThis.navigator?.languages ?? [], chinese = own.find((l) => /^zh/i.test(l)) ?? 'zh', zh = /^zh-(?:hant|tw|hk|mo)/i.test(chinese) ? 'zh-Hant' : 'zh';
  return kept === 'en' ? 'en' : kept === 'zh' || /^zh/i.test(own.find((l) => /^(?:en|zh)/i.test(l)) ?? '') ? zh : 'en';
}
export function keepLanguage(lang) { try { localStorage.setItem(KEY, lang); unkept = ''; } catch { unkept = lang; /* it holds until the page is closed */ } }

/** Puts the words of a part of the page in the language of t: its texts as they came, their hints and their names.
 *  skip(node): true for what is to stay as it is. */
const came = new WeakMap();
export function inPlace(part, t, skip = () => false) {
  if (!part?.ownerDocument?.createTreeWalker) return;
  const walk = part.ownerDocument.createTreeWalker(part, 5), first = (node, now) => { if (!came.has(node)) came.set(node, now()); return came.get(node); };
  for (let n = walk.currentNode; n; n = walk.nextNode()) {
    if (skip(n)) continue;
    if (n.nodeType === 3) {
      const was = first(n, () => n.nodeValue);
      if (/[A-Za-z]{2}|^\s*\.\s*$/.test(was)) { const words = t(was.replace(/\s+/g, ' ')); if (n.nodeValue !== words) n.nodeValue = words; }
    } else {
      // written anew by the page since then (the interpreter's box): that counts, not what stood there first
      const all = first(n, () => ({}));
      for (const a of ['placeholder', 'aria-label', 'alt']) {
        const has = n.getAttribute(a);
        if (!has) continue;
        if (all[a]?.put !== has) all[a] = { was: has };
        all[a].put = t(all[a].was);
        if (all[a].put !== has) n.setAttribute(a, all[a].put);
      }
    }
  }
}
