// A short menu at the end of a tool: swipe to choose, tap to take it. Items are { text, do }.
import { cut, LINE_WIDTH, LINES } from './text.js';

/** The lines of a screen, with an empty one above the last (what taps and swipes do) if there is room. */
export const spaced = (lines) => (lines.length < LINES && lines.at(-2) ? [...lines.slice(0, -1), '', lines.at(-1)] : lines);

export const MENU_KEYS = { en: 'Swipe: choose   Tap: OK', zh: '滑动：选择   点一下：确定', 'zh-Hant': '滑動：選擇   點一下：確定' };
export function makeMenu(items) {
  items = items.filter(Boolean);
  let at = 0;
  return {
    lines: () => items.map((item, i) => `${i === at ? '>' : '  '} ${cut(item.text, LINE_WIDTH - 4)}`),
    up() { at = Math.max(0, at - 1); },
    down() { at = Math.min(items.length - 1, at + 1); },
    tap: () => items[at].do(),
  };
}
