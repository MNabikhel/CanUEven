// A clock with large digits. It is drawn again only when the minute changes.
import { bigTime } from './draw.js';
import { inLanguage, timeText, twelve, PASS } from './text.js';

const WORDS = {
  en: { keys: 'Tap: ask   Double tap: close', locale: undefined },
  zh: { keys: '轻点：提问   点两下：关闭', locale: 'zh-CN' },
  'zh-Hant': { keys: '輕點：提問   點兩下：關閉', locale: 'zh-TW' },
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
        return bigTime(time, { top: [day], beside: half, bottom: [...behind, t.keys], words: [day, '', `      ${time}${half ? ` ${half}` : ''}`, '', ...behind, t.keys] });
      },
      tap: () => PASS,
    };
  },
};
