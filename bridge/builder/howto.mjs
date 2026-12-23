// Finding out that an app of one's own is changed by talking: a quiet line as it opens, the first few times and until
// it was changed once. Counted in memory only; nothing is written anywhere.
const TIMES = 3;
const shown = new Map(), voiced = new Set();
const LINE = { en: 'Hold and say what to change', zh: '按住说话，就能修改', 'zh-Hant': '按住說話，就能修改' };

/** The line for the app that opens now, or ''. An app that came with CanUEven is not changed by talking. */
export function howTo(store, id, lang = 'en') {
  let app;
  try { app = store.get(id); } catch { return ''; }
  if (!app || app.included || app.canUndo || voiced.has(id) || (shown.get(id) ?? 0) >= TIMES) return '';     // canUndo: it has been changed
  shown.set(id, (shown.get(id) ?? 0) + 1);
  return LINE[lang] ?? LINE.en;
}
export const changedByVoice = (id) => { voiced.add(id); };
export const forgetHowTo = () => { shown.clear(); voiced.clear(); };
