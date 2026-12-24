// A clock with large digits. It is drawn again only when the minute changes.
import { clockScene } from './scenes.js';
import { canPaint } from './pick.js';
import { inLanguage, timeText, twelve, PASS } from './text.js';
import { keys } from './menu.js';

const WORDS = {
  en: { keys: keys('en', 'talk', 'close'), locale: undefined },
  zh: { keys: keys('zh', 'talk', 'close'), locale: 'zh-CN' },
  'zh-Hant': { keys: keys('zh-Hant', 'talk', 'close'), locale: 'zh-TW' },
};

export default {
  kind: 'clock',
  create({ open, now, others }) {
    let lang = 'en';
    return {
      take(tool) { lang = tool.lang; return open(); },
      screen() {
        const t = inLanguage(WORDS, lang), date = new Date(now());
        // the phone's own habit: 24 hours, or 12 with AM and PM
        const time = timeText(date, { short: true });
        const day = date.toLocaleDateString(lang === 'en' ? 'en-GB' : t.locale, { weekday: 'long', day: 'numeric', month: 'long' });
        const half = twelve() ? (date.getHours() < 12 ? 'AM' : 'PM') : '', behind = others() ? [others()] : [];   // a timer that runs on
        const whole = `${time}${half ? ` ${half}` : ''}`, words = [day, '', `      ${whole}`, '', ...behind, t.keys];
        return canPaint() ? clockScene({ time: whole, lines: [{ text: day, lit: true }, ...behind], foot: [t.keys], words }) : words;
      },
      tap: () => PASS,
    };
  },
};
