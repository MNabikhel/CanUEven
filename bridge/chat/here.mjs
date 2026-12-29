// The glasses' rules and the bridge's refusals are written for someone who is away from this computer
// ("That is done on the computer: open CanUEven, then Connectors."). In the chat of this computer the
// reader is here: the same sentence is said from here, and the screen it names is opened.

import { traditional } from '../glasses/traditional.js';

const PAGE = 'Settings|Connectors|My things|Apps|Home';
const EN = [
  [/That is done on the computer: open CanUEven, then /g, 'That is done under '],
  [/On the computer, open CanUEven(?:,| and) go to /g, 'Go to '],
  [/(?:In|in) CanUEven on the computer, open /g, 'Open '],
  [/[Oo]pen CanUEven on the computer/g, 'Open this screen'],
  [/ in CanUEven on the computer/g, ''], [/ under CanUEven on the computer/g, ''],
  [new RegExp(`\\b(under|in) (${PAGE})((?:, under [^.,"]+)?) on the computer`, 'g'), '$1 $2$3'],
  [/ on the computer, under /g, ' under '],
  [/On the computer, switch it on under /g, 'Switch it on under '],
  [/On the computer: ([a-z])/g, (all, first) => first.toUpperCase()],
  [/On the computer, open /g, 'Open '],
  [/On the computer, (under [^,.]+, )/g, (all, where) => `${where[0].toUpperCase()}${where.slice(1)}`],
  [/On the computer, ([a-z])/g, (all, first) => first.toUpperCase()],
  [/[Oo]pen Connectors in CanUEven/g, 'open Connectors'],
  [/open CanUEven again/g, 'open this page again'],
  [/\bon the computer\b/g, 'on this computer'], [/\bOn the computer\b/g, 'On this computer'], [/\bat the computer\b/g, 'here'], [/\b[Oo]pen CanUEven, then /g, 'Open '],
];
const ZH = [
  [/请在电脑上打开 ?CanUEven，(?:进入)?/g, '请打开'], [/在电脑上打开 ?CanUEven，(?:进入)?/g, '打开'],
  [/在电脑上打开 ?CanUEven ?(?:的)?/g, '打开'], [/请在电脑上打开/g, '请打开'], [/在电脑上打开/g, '打开'],
  [/请在电脑上/g, '请在这里'], [/在电脑上/g, '在这台电脑上'], [/打开这台电脑上的 ?CanUEven/g, '打开这个页面'],
].flatMap(([re, to]) => [[re, to], [new RegExp(traditional(re.source), 'g'), traditional(to)]]);      // a page in traditional characters has them already
const PLACES = [
  ['assistant.may', /What the assistant may use|助手可以使用什[么麼]/], ['connect.add', /Connectors|[“「][连連]接[”」]|[进進]入[“「]?[连連]接/], ['things.notes', /My things|[“「]我的[内內]容[”」]/],
  ['apps.list', /\bunder Apps\b|[“「][应應]用[”」]/], ['answers.from', /\bSettings\b|[“「](?:设置|設置|設定)[”」]/], ['home.connect', /\bopen Home\b|[“「]主[页頁][”」]/],
];

/** A reply written for elsewhere, as said at this computer: { text, place? }. */
export function here(text) {
  const was = String(text ?? '');
  // words in quotes are somebody's own, or a name on a screen: they stay as they are
  const now = was.split(/("[^"\n]*"|“[^”\n]*”|「[^」\n]*」)/).map((piece, i) => (i % 2 ? piece : [...EN, ...ZH].reduce((all, [re, to]) => all.replace(re, to), piece))).join('');
  if (now === was) return { text: was };
  const place = PLACES.find(([, re]) => re.test(was))?.[0];
  return place ? { text: now, place } : { text: now };
}
