// A few words as large as they fit: how something is spelled, or written in another language.
import { around, bigWords, LINE } from './draw.js';
import { cut, wrap, inLanguage, PASS } from './text.js';
import { keys } from './menu.js';

const WORDS = {
  en: { byAi: 'The AI translated this and can be wrong.', heard: 'Spelled as the computer heard it.', keys: keys('en', 'talk', 'close') },
  zh: { byAi: '由 AI 翻译，可能有错。', heard: '按电脑听到的词拼写。', keys: keys('zh', 'talk', 'close') },
  'zh-Hant': { byAi: '由 AI 翻譯，可能有錯。', heard: '按電腦聽到的詞拼寫。', keys: keys('zh-Hant', 'talk', 'close') },
};

export default {
  kind: 'words',
  create({ open }) {
    let now = null, picture = null, made = '';  // made: what the picture shows
    return {
      take(tool) { now = tool; return open(); },
      screen() {
        const t = inLanguage(WORDS, now.lang);
        const top = [cut(now.title), ...(now.say ? [cut(now.say)] : [])], bottom = [...(now.byAi ? [t.byAi] : now.heard ? [t.heard] : []), ...(now.mark ? [now.mark] : []), t.keys];
        const words = [top[0], '', ...wrap(now.text), ...top.slice(1), '', ...bottom];
        const y = 12 + top.length * LINE, most = Math.min(144, 288 - 12 - bottom.length * LINE - y), shows = `${now.text}/${most}`;
        if (made !== shows) { picture = bigWords(now.text, 560, most); made = shows; }   // once: the screen is asked for every second
        if (!picture) return words;
        return { words, ...around(top, [{ x: 8, y: y + Math.round((most - picture.h) / 2), w: picture.w, h: picture.h, key: now.text, draw: () => picture }], bottom) };
      },
      tap: () => PASS,
      close() { now = picture = null; made = ''; },
    };
  },
};
