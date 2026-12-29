// A short menu at the end of a tool: swipe to choose, tap to take it. Items are { text, do }.
import { cut, LINE_WIDTH, LINES, pixelsOf } from './text.js';

/** The lines of a screen, with an empty one above the last (what taps and swipes do) if there is room. */
export const spaced = (lines) => (lines.length < LINES && lines.at(-2) ? [...lines.slice(0, -1), '', lines.at(-1)] : lines);

// One set of touches: a tap talks or does, a swipe moves, a double tap goes one step back. The words for
// the lowest line stand here once, so that a touch is called the same on every screen.
export const TOUCH = {
  en: {
    hold: 'Hold: talk', bringBack: 'Tap: bring back', talk: 'Tap: talk', ask: 'Tap: ask', askAi: 'Tap: ask the AI', say: 'Tap: say it', again: 'Tap: try again', send: 'Tap: send', pause: 'Pause or tap: send', letGo: 'Let go: send', translate: 'Tap: translate',
    open: 'Tap: open', choose: 'Tap: choose', test: 'Tap: try', tick: 'Tap: tick', untick: 'Tap: untick', show: 'Tap: show', stop: 'Tap: stop', stopAnswer: 'Tap: stop answer', goBack: 'Tap: back',
    move: 'Swipe: move', answer: 'Up: last answer', first: 'Down: open', apps: 'Down: apps', more: 'Down: tell me more',
    close: 'Double tap: close', back: 'Double tap: back', cancel: 'Double tap: cancel', end: 'Double tap: end', leave: 'Double tap: leave',
  },
  zh: {
    hold: '按住：说话', bringBack: '轻点：找回', talk: '轻点：说话', ask: '轻点：提问', askAi: '轻点：问 AI', say: '轻点：说出来', again: '轻点：再试一次', send: '轻点：发送', pause: '停顿或轻点：发送', letGo: '松开：发送', translate: '轻点：翻译',
    open: '轻点：打开', choose: '轻点：选择', test: '轻点：试试', tick: '轻点：打勾', untick: '轻点：取消打勾', show: '轻点：看', stop: '轻点：停止', stopAnswer: '轻点：停止回答', goBack: '轻点：返回',
    move: '滑动：移动', answer: '上滑：上一个回答', first: '下滑：打开', apps: '下滑：应用', more: '下滑：说得更多',
    close: '点两下：关闭', back: '点两下：返回', cancel: '点两下：取消', end: '点两下：结束', leave: '点两下：离开',
  },
  'zh-Hant': {
    hold: '按住：說話', bringBack: '輕點：找回', talk: '輕點：說話', ask: '輕點：提問', askAi: '輕點：問 AI', say: '輕點：說出來', again: '輕點：再試一次', send: '輕點：傳送', pause: '停頓或輕點：傳送', letGo: '放開：傳送', translate: '輕點：翻譯',
    open: '輕點：打開', choose: '輕點：選擇', test: '輕點：試試', tick: '輕點：打勾', untick: '輕點：取消打勾', show: '輕點：看', stop: '輕點：停止', stopAnswer: '輕點：停止回答', goBack: '輕點：返回',
    move: '滑動：移動', answer: '上滑：上一個回答', first: '下滑：打開', apps: '下滑：應用', more: '下滑：說得更多',
    close: '點兩下：關閉', back: '點兩下：返回', cancel: '點兩下：取消', end: '點兩下：結束', leave: '點兩下：離開',
  },
};
export const touchWords = (lang) => TOUCH[lang] ?? TOUCH.en;
/** The lowest line: keys('en', 'talk', 'close') is "Tap: talk   Double tap: close". */
export const keys = (lang, ...which) => which.filter(Boolean).map((k) => touchWords(lang)[k]).join('   ');

/** A key line of a tool that a tap does not talk from: it says how to talk, which is by holding the touchpad.
 *  It stands right after "Tap". Where there is no room, the swipe is left unsaid: talking matters more. */
export function withHold(line, room = 552) {
  const lang = /輕點|點兩下|滑動/.test(line) ? 'zh-Hant' : /轻点|点两下|滑动|上滑|下滑/.test(line) ? 'zh' : 'en';       // 上滑 is written the same in both
  if (!/^(?:Tap: |轻点：|輕點：|Double tap: |点两下：|點兩下：)/.test(line) || /(?:Tap: (?:talk|ask|say)|[轻輕][点點]：(?:说|說|提问|提問|问|問))/.test(line)) return line;
  const parts = line.split('   '), after = /^(?:Tap: |轻点：|輕點：)/.test(line) ? 1 : 0;
  parts.splice(after, 0, keys(lang, 'hold'));
  const fits = (p) => pixelsOf(p.join('   ')) <= room;
  const kept = fits(parts) ? parts : parts.filter((p) => !/^(?:Swipe|Up|Down|滑|上滑|下滑)/.test(p));
  return fits(kept) ? kept.join('   ') : line;
}

export const MENU_KEYS = Object.fromEntries(Object.keys(TOUCH).map((lang) => [lang, keys(lang, 'choose', 'move')]));
/** start: the line the > begins on, counted among the items that are there. */
export function makeMenu(items, start = 0) {
  items = items.filter(Boolean);
  let at = Math.max(0, Math.min(items.length - 1, start));
  return {
    lines: () => items.map((item, i) => `${i === at ? '>' : '  '} ${cut(item.text, LINE_WIDTH - 4)}`),
    up() { at = Math.max(0, at - 1); },
    down() { at = Math.min(items.length - 1, at + 1); },
    tap: () => items[at].do(),
  };
}
