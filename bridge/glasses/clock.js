// A clock with large digits. It is drawn again only when the minute changes.
import { bigTime } from './draw.js';
import { inLanguage, PASS } from './text.js';

const WORDS = {
  en: { keys: 'Tap: ask   Double tap: close', locale: undefined },
  zh: { keys: '点一下：提问   点两下：关闭', locale: 'zh-CN' },
  'zh-Hant': { keys: '點一下：提問   點兩下：關閉', locale: 'zh-TW' },
};

export default {
  kind: 'clock',
  create({ open, now, others }) {
    let lang = 'en';
    return {
      take(tool) { lang = tool.lang; return open(); },
      screen() {
        const t = inLanguage(WORDS, lang), date = new Date(now());
        // the phone's own habit: 24 hours, or 12 with am and pm
        const twelve = Boolean(new Intl.DateTimeFormat(t.locale, { hour: 'numeric' }).resolvedOptions().hour12), h = date.getHours();
        const time = `${twelve ? h % 12 || 12 : h}:${String(date.getMinutes()).padStart(2, '0')}`;
        const day = date.toLocaleDateString(lang === 'en' ? 'en-GB' : t.locale, { weekday: 'long', day: 'numeric', month: 'long' });
        const half = twelve ? (h < 12 ? 'am' : 'pm') : '', behind = others() ? [others()] : [];   // a timer that runs on
        return bigTime(time, { top: [day], beside: half, bottom: [...behind, t.keys], words: [day, '', `      ${time}${half ? ` ${half}` : ''}`, '', ...behind, t.keys] });
      },
      tap: () => PASS,
    };
  },
};
