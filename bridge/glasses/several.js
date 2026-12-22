// What became of several orders in one sentence: a row for each. A timer or a line on a list is there
// already, and a tap takes it back or does it again. A change at a connected service is only asked for:
// "Do this?" (connect.js) comes up for it afterwards, one after the other, each with a tap of its own.
// What opens something (an app, a time to work) comes last.
import { severalScene } from './scenes.js';
import { canPaint } from './pick.js';
import { cut, wrap, inLanguage, clock, LINE_WIDTH, STAY } from './text.js';

const WORDS = {
  en: { timer: 'Timer', back: 'Swipe: choose   Tap: take back', again: 'Swipe: choose   Tap: do it again', keys: 'Swipe: choose   Double tap: close', go: 'Swipe: choose   Double tap: go on',
    not: 'Not done: {t}', asks: 'Still asks: {t}', opens: 'Opens: {t}', taken: 'Taken back: {t}', dropped: 'Not added: {t}', many: 'There are eight timers already.' },
  zh: { timer: '计时', back: '滑动：选择   轻点：取消这一项', again: '滑动：选择   轻点：重新加上', keys: '滑动：选择   点两下：关闭', go: '滑动：选择   点两下：继续',
    not: '没有做：{t}', asks: '还要确认：{t}', opens: '打开：{t}', taken: '已取消：{t}', dropped: '没有添加：{t}', many: '已经有八个计时器了。' },
  'zh-Hant': { timer: '計時', back: '滑動：選擇   輕點：取消這一項', again: '滑動：選擇   輕點：重新加上', keys: '滑動：選擇   點兩下：關閉', go: '滑動：選擇   點兩下：繼續',
    not: '沒有做：{t}', asks: '還要確認：{t}', opens: '打開：{t}', taken: '已取消：{t}', dropped: '沒有加上：{t}', many: '已經有八個計時器了。' },
};
export const MOST_ROWS = 4;
const GOES_ON_MS = 3000, CLOSES_MS = 6000, READ_MS = 2500, TOLD_MS = 2 * 60000;   // without a touch; how long an answer to "Do this?" is there; how long the first screen says what was dropped
const ICONS = { timer: 'clock', list: 'list', connect: 'calendar', app: 'home', focus: 'bolt' };

export default {
  kind: 'several',
  create({ open, leave, other, hand, isOpen, now, post }) {
    let rows = [], at = 0, lang = 'en', touched = 0, tapped = null, asking = null, dropped = null;
    const w = () => inLanguage(WORDS, lang), fill = (words, t) => words.replace('{t}', t), big = (s) => (/^[a-z]/.test(s) ? s[0].toUpperCase() + s.slice(1) : s);
    const first = (s) => String(s ?? '').split('\n').find((l) => l.trim())?.trim() ?? '';
    /** Does a row, now or once more. */
    function make(row) {
      const { tool } = row, back = tool.kind === 'timer' ? other('timer').put(tool) : other('list').put(tool.do === 'start' ? tool.title : '', tool.items, tool.lang);
      if (back) Object.assign(row, { state: 'done', back }); else Object.assign(row, { state: 'not', back: null, words: w().many });
    }
    const label = (tool, reply, part) => {
      if (tool.kind === 'timer' && tool.do === 'start') return (tool.timers ?? [tool]).map((t) => `${big(t.label || w().timer)} ${t.at ? first(reply) : clock(t.seconds)}`).join(', ');
      if (tool.kind === 'list' && tool.do === 'add') return `+ ${tool.items.join(', ')}`;
      if (tool.kind === 'list' && tool.do === 'start') return tool.title || `+ ${tool.items.join(', ')}`;
      return tool.kind === 'connect' ? part : tool.name || first(reply) || part;
    };
    function rowOf({ part, reply, tool, failed }) {
      const icon = ICONS[tool?.kind] ?? '';
      if (failed) return { part, icon, state: 'not', words: first(reply) || fill(w().not, part) };
      if (!tool) return { part, icon, state: 'done', words: first(reply) };
      const row = { part, icon, tool: { lang, ...tool }, words: label(tool, reply, part) };
      if (tool.kind === 'connect') return { ...row, state: 'asks' };
      if ((tool.kind === 'timer' && tool.do === 'start') || (tool.kind === 'list' && ['start', 'add'].includes(tool.do))) { make(row); return row; }
      if (['timer', 'list'].includes(tool.kind)) { hand(row.tool, true); return { ...row, words: first(reply) || part, state: 'done' }; }
      return { ...row, state: 'opens' };
    }
    const next = () => rows.find((r) => r.state === 'asks') ?? rows.find((r) => r.state === 'opens');
    /** The next one that needs the display: a question, or what opens. False when there is none. */
    function goOn() {
      const row = next();
      if (!row) return false;
      row.state = row.state === 'asks' ? 'asking' : 'done';
      if (row.state === 'asking') { asking = row; return hand(row.tool); }
      const { tool } = row;
      rows = [];                                                           // what it opens stays: nothing comes back over it
      return hand(tool, false, true);
    }
    const waits = () => rows.filter((r) => r.state === 'asks' || (r.state === 'asking' && !['busy', 'done', 'over'].includes(other('connect').step())));
    /** Whatever was not agreed to is not done, and the computer lets go of it. */
    function drop() {
      const left = waits();
      for (const { tool } of left) if (tool.id) Promise.resolve().then(() => post('connect-no', { id: tool.id })).catch(() => {});
      if (left.length) dropped = { text: left.map((r) => r.part).join(', '), at: now() };
      rows = []; asking = null; tapped = null;
    }
    const words = () => {
      const t = w();
      return rows.slice(0, MOST_ROWS).flatMap((r, i) => {
        const says = { asks: t.asks, asking: t.asks, opens: t.opens, back: t.taken }[r.state], [one, two] = wrap(says ? fill(says, r.words) : r.words, LINE_WIDTH - 8, 2), mark = { done: '[x]', back: '[  ]', not: '[!]' }[r.state] ?? '[  ]';
        return [`${i === at ? '>' : '  '} ${mark} ${one}`, ...(two ? [`          ${two}`] : [])];
      });
    };
    const keys = () => { const t = w(), r = rows[at]; return r.back ? t.back : r.state === 'back' ? t.again : next() ? t.go : t.keys; };
    return {
      take(tool) {
        lang = tool.lang ?? lang; at = 0; touched = now(); tapped = null; asking = null; dropped = null;
        rows = (Array.isArray(tool.rows) ? tool.rows : []).slice(0, MOST_ROWS).map(rowOf);
        return rows.length ? open() : false;
      },
      screen() {
        const lines = [...words(), '', keys()];
        return canPaint() ? severalScene({ rows, at, keys: keys(), words: lines }) : lines;
      },
      words: () => words().map((l) => l.replace(/^[> ]*\[[x! ]*\] /, '').trim()).join('\n'),
      up() { touched = now(); at = Math.max(0, at - 1); },
      down() { touched = now(); at = Math.min(rows.length - 1, at + 1); },
      tap() {
        touched = now(); tapped = null;
        const row = rows[at];
        if (row.back) { row.again = row.back(); row.back = null; row.state = 'back'; tapped = row; } else if (row.state === 'back') { if (row.again) { row.back = row.again(); row.state = 'done'; } else make(row); tapped = row; }
      },
      untap() { if (tapped) { const i = rows.indexOf(tapped); if (i >= 0) { at = i; this.tap(); } tapped = null; } },
      /** A double tap goes on to what still asks or opens; with nothing left the screen goes. */
      close() { if (goOn()) return STAY; rows = []; return undefined; },
      away() { if (rows.length) drop(); },
      forget() { drop(); dropped = null; },
      empty: () => !rows.length,
      note() { if (!dropped || now() - dropped.at > TOLD_MS) { dropped = null; return ''; } return cut(fill(w().dropped, dropped.text), LINE_WIDTH); },
      tick() {
        if (asking) {
          if (other('timer').ringing()) return;                            // it goes first, as always
          const step = other('connect').step() || (asking.step && 'gone');
          if (step && step !== 'gone') asking.step = step;
          if (['ask', 'busy'].includes(step)) { asking.seen = 0; return; }
          asking.seen ||= now();
          if (step && step !== 'gone' && now() - asking.seen < (step === 'over' ? 2 * READ_MS : READ_MS)) return;
          const did = asking.step === 'done';
          asking.state = did ? 'done' : 'not'; if (!did) asking.words = fill(w().not, asking.part);
          asking = null; touched = now();
          if (!next() || !goOn()) open();
          return;
        }
        if (!isOpen() || !rows.length) return;
        const quiet = now() - touched;
        if (next()) { if (quiet >= (rows.some((r) => !r.tool) ? CLOSES_MS : GOES_ON_MS)) goOn(); } else if (quiet >= CLOSES_MS && rows.every((r) => r.tool && r.state !== 'not')) { rows = []; leave(true); }
      },
    };
  },
};
