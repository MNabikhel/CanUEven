// The day on the first screen (glasses/day.js): its five screens, and what is hard for them.
import { dayPicture } from '../../../glasses/day.js';
import { homePicture } from '../../../glasses/voice.js';

const at = (h, m = 0) => new Date(2026, 11, 28, h, m).getTime();
const NAMES = { en: ['Budget review', 'Room 4', 'Design', 'Weekly', 'Call the plumber', 'Pasta: up at 10:12', 'Quarterly review of the budget for the northern region with everybody', 'Shopping list: 3 left'],
  zh: ['预算评审', '4 号会议室', '设计', '周会', '给水管工打电话', '意面：10:12 到点', '北部地区全体人员参加的第四季度预算执行情况评审会议以及明年计划', '购物清单：还剩 3 项'],
  'zh-Hant': ['預算評審', '4 號會議室', '設計', '週會', '打電話給水管工', '義大利麵：10:12 到點', '北部地區全體人員參加的第四季度預算執行情況評審會議以及明年計畫', '購物清單：還剩 3 項'] };

export default async function ({ add }) {
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const hour12 of [false, true]) {
    const [budget, room, design, weekly, call, pasta, long, list] = NAMES[lang], tag = hour12 ? '12h' : '24h', up = lang === 'en' ? `${call}: up at ${hour12 ? '4:00 PM' : '16:00'}` : `${call}：${hour12 ? '下午4:00' : '16:00'} 到${lang === 'zh' ? '点' : '點'}`;
    const meet = (title, start, end, where = '') => ({ kind: 'meeting', title, start, end, where });
    const pieces = [meet(weekly, at(8, 30), at(9)), meet(budget, at(10, 30), at(11, 30), room), meet(design, at(13), at(14)), meet(design, at(14, 15), at(15)), { kind: 'reminder', title: call, start: at(16) }, meet(weekly, at(16, 30), at(17, 30))];
    const day = (id, h, m, more = {}, note = '') => { const picture = dayPicture({ now: at(h, m), pieces, calendar: true, readAt: at(h, m), lang, hour12, ...more }); add(`${id}-${tag}`, lang, picture && { picture }, note); };
    day('1-free', 9, 12); day('2-soon', 10, 6); day('3-meeting', 11, 5); day('4-just-free', 11, 33); day('5-done', 17, 45);
    if (lang === 'en' || !hour12) {
      const full = Array.from({ length: 11 }, (_, i) => meet(budget, at(9, i * 45), at(9, i * 45 + 30)));
      day('free-long', 9, 12, { pieces: pieces.map((p) => ({ ...p, title: long })) }); day('soon-long', 10, 6, { pieces: pieces.map((p) => ({ ...p, title: long })) });
      day('full-day', 8, 40, { pieces: full }); day('free-list', 9, 12, { notes: [{ text: list, opens: true }] });
      day('soon-pasta', 10, 6, { pieces: [...pieces, { kind: 'timer', start: at(10, 12) }], notes: [{ text: pasta, opens: true }] });
      day('meeting-list', 11, 5, { notes: [{ text: list, opens: true }] });
      day('off', 9, 32, { off: true, readAt: at(9, 10) }); day('cloud', 9, 12, { kind: 1 });
      day('ai-gone', 9, 12, { off: 'deaf', notes: [{ text: pasta, opens: true }] }); day('ai-starts', 10, 6, { off: 'starts' });
      for (const off of ['gone', 'starts', 'lm']) add(`home-${off}-${tag}`, lang, { picture: homePicture({ lang, off, time: hour12 ? '9:12 AM' : '9:12', notes: [{ text: pasta, opens: true }, { text: list, opens: false }], words: '' }) }, 'the AI is missing, and something runs on');
      day('reminders-only', 9, 12, { calendar: false }); day('reminder-soon', 15, 40, { calendar: false }); day('hour-away', 9, 30);
      day('silent', 9, 12, { partly: true }); day('silent-all', 9, 12, { pieces: [], calendar: false, partly: true }); day('silent-old', 9, 32, { partly: true, kind: 1, readAt: at(9, 10) });
      day('one-reminder', 9, 12, { calendar: false, pieces: [{ kind: 'reminder', title: call, start: at(16), line: up }], notes: [{ text: up, opens: true }] });
      add(`today-${tag}`, lang, { picture: homePicture({ lang, time: hour12 ? '9:12 AM' : '9:12', words: '' }) }, "today's first screen");
    }
  }
}
