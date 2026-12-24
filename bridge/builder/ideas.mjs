// The ideas under the empty field of the screen Apps: pressing one fills the field, and nothing is built before the
// button. None is what an app that came with CanUEven does already (builder.test.mjs counts the words they share).
// needs: 'calendar' is offered only once one is connected, and then comes first.
const idea = (en, zh, hant, needs = '') => ({ en, zh, 'zh-Hant': hant, needs });
export const IDEAS = [
  idea('The free gaps in my week', '我这周的空档', '我這週的空檔', 'calendar'),
  idea('A checklist I go through before I leave', '出门前逐项检查的清单', '出門前逐項檢查的清單'),
  idea('Rehearse my talk: one point per screen, with the time', '练习演讲：每屏一个要点，带时间', '練習演講：每屏一個要點，帶時間'),
  idea('Water today: a tap per glass, a glass that fills', '今天喝水：轻点一次加一杯，杯子慢慢变满', '今天喝水：輕點一次加一杯，杯子慢慢變滿'),
];
/** The three that are shown. has: what is connected ('calendar', 'todos'). */
export const ideasFor = (has = []) => IDEAS.filter((i) => !i.needs || has.includes(i.needs)).slice(0, 3);
