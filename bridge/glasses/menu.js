// A short menu at the end of a tool: swipe to choose, tap to take it. Items are { text, do }.
import { cut, LINE_WIDTH, LINES } from './text.js';

/** The lines of a screen, with an empty one above the last (what taps and swipes do) if there is room. */
export const spaced = (lines) => (lines.length < LINES && lines.at(-2) ? [...lines.slice(0, -1), '', lines.at(-1)] : lines);

export const MENU_KEYS = { en: 'Tap: choose   Swipe: move', zh: '轻点：选择   滑动：移动', 'zh-Hant': '輕點：選擇   滑動：移動' };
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
