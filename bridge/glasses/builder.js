// An app that is being made: how far it is, the one question there may be, and "Next Up is ready.
// Tap to open." It goes on behind other screens, and takes the display when there is something to say.
import { inChinese } from './copilot-words.js';
import { cut, wrap, clock, inLanguage, pixelsOf, LINE_WIDTH, LINES, PASS, STAY } from './text.js';
import { failure } from './phone.js';

const ASK_EVERY = 3000, GIVE_UP = 3 * 3600000;   // three apps in a row, each corrected three times by a slow model
const NEWS_MS = 15000;                     // how long the computer may take to say how far it is: a request that got lost keeps no other one from being made
const EARLY_MS = 600;                      // a tap this soon was meant for what was on the display before
const STILL_HERE = 30000, COMES_BACK = 75000, TIMES = 3;    // the question: how often the computer hears it is shown, when one nobody answered is shown again, and how often
const WORDS = {
  en: {
    making: 'Building your app', changing: 'Changing your app', waiting: 'Waiting its turn', writing: 'The model is writing it', trying: 'Trying it out', fixing: 'Trying again', buildKeys: 'Tap: stop   Double tap: hide', stopBuild: 'Stop building this app?', stopChange: 'Stop changing this app?', stopKeys: 'Tap: yes   Swipe: go on', stopped: 'Stopped. No app is built.', finished: 'It was already finished.', takeBack: 'To take it back, say “undo that”.', takeAway: 'To drop it, say “delete this app”.', kept: 'Stopped. The app is as it was.', sent: 'The wish goes to {c}',
    ready: '"{n}" is ready.', changed: '"{n}" is changed.', keptName: '"{n}" kept its old name.', openKeys: 'Tap: open   Double tap: later', question: 'About your app:', askKeys: 'Tap: answer   Double tap: you decide', openAskKeys: 'Tap: answer   Double tap: never mind',
    failed: 'The app could not be built.', notChanged: 'It could not be changed.', asItWas: 'The app is as it was.', cannot: 'This app cannot be built.', failKeys: 'Tap: say it again   Double tap: close', small: 'Too much for the model on your computer.', waits: 'Your wish is kept under Apps on the computer.', simplerKeys: 'Tap: say it more simply   Double tap: close', backKeys: 'Tap: open   Double tap: close', note: 'App: {t}', forgets: 'What it had saved is not shown. Say “undo that”.', lost: 'The app is not being built any more.\nAsk for it again.', lostChange: 'The app is not being changed any more.',
    sketch: 'Sketch', sentTo: 'Sent to {c}', then: 'Then: {t}', hintKeys: 'Tap: open   To change it, just say how', thenKeys: 'Tap: open   Down: make that change',
    offer: 'Build this as an app?', offerTo: 'Send to {c} and build?', offerKeys: 'Tap: build it   Double tap: just answer', moreKeys: 'Tap: the rest   Double tap: just answer', more: '… ({n} more words)', starting: 'One moment...', late: 'That was too long ago. Say it once more.', change: 'To change it, just say how',
    forName: 'For your app {n}?', forNameTo: 'Send to {c} for {n}?', yesKeys: 'Tap: yes   Double tap: just answer',
    covers: 'Your words about it go there until you close it. It can take several paid requests.', coverKeys: 'Tap or say yes   Double tap: just answer',
    isReady: 'Ready', isChanged: 'Changed', idea: 'Idea: {t}', ideaKeys: 'Tap: open   Down: try the idea', tryKeys: 'Down: try it   Double tap: close', closeKeys: 'Double tap: close', restKeys: 'Down: the rest   Double tap: close', sendName: 'Send to {c}?', forShort: 'For your app?', unchanged: 'Nothing was changed.',
  },
  zh: {
    making: '正在制作应用', changing: '正在修改应用', waiting: '在排队', writing: '模型正在写', trying: '正在试运行', fixing: '正在再试一次', buildKeys: '轻点：停止   点两下：隐藏', stopBuild: '停止制作这个应用吗？', stopChange: '停止修改这个应用吗？', stopKeys: '轻点：是   滑动：继续', stopped: '已停止，没有制作应用。', finished: '已经做好了。', takeBack: '要改回去，说“撤销”。', takeAway: '不要的话，说“删除这个应用”。', kept: '已停止，应用没有改动。', sent: '你的要求会发送给 {c}',
    ready: '“{n}”做好了。', changed: '“{n}”改好了。', keptName: '“{n}”还是原来的名字。', openKeys: '轻点：打开   点两下：稍后', question: '关于你的应用：', askKeys: '轻点：回答   点两下：让它决定', openAskKeys: '轻点：回答   点两下：算了',
    failed: '应用没有做成。', notChanged: '没有改成。', asItWas: '应用还是原来的样子。', cannot: '这个应用做不了。', failKeys: '轻点：再说一次   点两下：关闭', small: '对你电脑上的模型来说太难了。', waits: '你的要求留在电脑的“应用”页面。', simplerKeys: '轻点：说简单一点   点两下：关闭', backKeys: '轻点：打开   点两下：关闭', note: '应用：{t}', forgets: '之前保存的内容没有显示。可以说“撤销”。', lost: '这个应用已经不在制作了。\n请再说一次。', lostChange: '这个应用已经不在修改了。',
    sketch: '草图', sentTo: '已发送给 {c}', then: '然后：{t}', hintKeys: '轻点：打开   想改的话，直接说', thenKeys: '轻点：打开   下滑：做这个修改',
    offer: '要做成应用吗？', offerTo: '发给 {c} 制作？', offerKeys: '轻点：开始制作   点两下：直接回答', moreKeys: '轻点：看下面   点两下：直接回答', more: '……（还有 {n} 个字）', starting: '请稍等……', late: '时间太久了，请再说一次。', change: '想改的话，直接说',
    forName: '用在“{n}”上？', forNameTo: '发给 {c} 改“{n}”？', yesKeys: '轻点：是   点两下：直接回答',
    covers: '关闭应用前，你说的相关内容也会发去。可能要发几次，每次都可能收费。', coverKeys: '轻点或说“好的”   点两下：直接回答',
    isReady: '做好了', isChanged: '改好了', idea: '建议：{t}', ideaKeys: '轻点：打开   下滑：试试建议', tryKeys: '下滑：试试   点两下：关闭', closeKeys: '点两下：关闭', restKeys: '下滑：看下面   点两下：关闭', sendName: '发给 {c}？', forShort: '用在这个应用上？', unchanged: '什么都没有改。',
  },
  'zh-Hant': {
    making: '正在製作應用', changing: '正在修改應用', waiting: '在排隊', writing: '模型正在寫', trying: '正在試運行', fixing: '正在再試一次', buildKeys: '輕點：停止   點兩下：隱藏', stopBuild: '停止製作這個應用嗎？', stopChange: '停止修改這個應用嗎？', stopKeys: '輕點：是   滑動：繼續', stopped: '已停止，沒有製作應用。', finished: '已經做好了。', takeBack: '要改回去，說「撤銷」。', takeAway: '不要的話，說「刪除這個應用」。', kept: '已停止，應用沒有改動。', sent: '你的要求會發送給 {c}',
    ready: '「{n}」做好了。', changed: '「{n}」改好了。', keptName: '「{n}」還是原來的名字。', openKeys: '輕點：打開   點兩下：稍後', question: '關於你的應用：', askKeys: '輕點：回答   點兩下：讓它決定', openAskKeys: '輕點：回答   點兩下：算了',
    failed: '應用沒有做成。', notChanged: '沒有改成。', asItWas: '應用還是原來的樣子。', cannot: '這個應用做不了。', failKeys: '輕點：再說一次   點兩下：關閉', small: '對你電腦上的模型來說太難了。', waits: '你的要求留在電腦的「應用」頁面。', simplerKeys: '輕點：說簡單一點   點兩下：關閉', backKeys: '輕點：打開   點兩下：關閉', note: '應用：{t}', forgets: '之前儲存的內容沒有顯示。可以說「撤銷」。', lost: '這個應用已經不在製作了。\n請再說一次。', lostChange: '這個應用已經不在修改了。',
    sketch: '草圖', sentTo: '已發送給 {c}', then: '然後：{t}', hintKeys: '輕點：打開   想改的話，直接說', thenKeys: '輕點：打開   下滑：做這個修改',
    offer: '要做成應用嗎？', offerTo: '發給 {c} 製作？', offerKeys: '輕點：開始製作   點兩下：直接回答', moreKeys: '輕點：看下面   點兩下：直接回答', more: '……（還有 {n} 個字）', starting: '請稍等……', late: '時間太久了，請再說一次。', change: '想改的話，直接說',
    forName: '用在「{n}」上？', forNameTo: '發給 {c} 改「{n}」？', yesKeys: '輕點：是   點兩下：直接回答',
    covers: '關閉應用前，你說的相關內容也會發去。可能要發幾次，每次都可能收費。', coverKeys: '輕點或說「好的」   點兩下：直接回答',
    isReady: '做好了', isChanged: '改好了', idea: '建議：{t}', ideaKeys: '輕點：打開   下滑：試試建議', tryKeys: '下滑：試試   點兩下：關閉', closeKeys: '點兩下：關閉', restKeys: '下滑：看下面   點兩下：關閉', sendName: '發給 {c}？', forShort: '用在這個應用上？', unchanged: '什麼都沒有改。',
  },
};

// ---- the same as pictures: how far it is, and the app that is ready ----
const EVERY = 2000;                          // a picture now and then: each is a lot to send
const STEPS = ['writing', 'trying', 'fixing'], NOTED = 3000;     // NOTED: how long a change that was said stands on the display
/** The ring in three parts: what is done is full, what is going on fills up again and again. gap: degrees between two parts. */
function ringOf([x, y, r], width, step, beat, gap = 6, blunt = {}) {
  const at = STEPS.indexOf(step), sweep = (beat % 6 + 1) / 6;
  return STEPS.flatMap((_, i) => { const from = i * 120 + gap, to = i * 120 + 120 - gap; return [
    { arc: [x, y, r, from, to], line: 3, width, ...blunt },
    ...(at > i ? [{ arc: [x, y, r, from, to], line: 12, width, ...blunt }] : at === i ? [{ arc: [x, y, r, from, from + (to - from) * sweep], line: 15, width, ...blunt }] : []),
  ]; });
}
/** A ring in three parts for writing it, trying it out and correcting it, the time in it, and lines that grow like the app's code. */
export function waitPicture({ title, wish = '', doing, step, time, written = 0, beat = 0, sent = '', bottom }) {
  const at = STEPS.indexOf(step);
  const rows = Math.min(10, step === 'writing' ? Math.floor(written / 400) : at > 0 ? 10 : 0), long = [70, 110, 46, 92, 60, 120, 84, 40, 100, 66];
  return { bottom, shapes: [
    ...ringOf([130, 128, 92], 10, step, beat),
    { text: time, at: [130, 128], size: 46, bold: true, align: 'center' },
    { text: title, at: [256, 40], size: 26, bold: true, room: 306 },
    ...(wish ? [{ text: wish, at: [256, 92], size: 21, light: 8, room: 306, lines: 2 }] : []),
    { text: doing, at: [256, sent ? 144 : 150], size: 23, light: 13, room: 306 },
    ...(sent ? [{ text: sent, at: [256, 174], size: 19, light: 8, room: 306 }] : []),
    // two columns of short lines: code, being written
    ...long.map((w, i) => { const x = 256 + (i > 4 ? 156 : 0) + (i % 5 && i % 5 < 4 ? 14 : 0), y = (sent ? 205 : 184) + (i % 5) * (sent ? 11 : 14); return { path: [x, y, x + w, y], line: i < rows ? 9 : 2, width: 4 }; }),
  ] };
}

// ---- the sketch: the app's first screen, while the model still writes it (builder/sketch.mjs) ----
export const FLOOR = 254, SMALL = 18;               // a picture ends where the line with the touches begins
/** The same shape, no brighter than top: what is dimmer than the rest stays so. */
export function dimmed(s, top) {
  const less = (level) => (level > 0 ? Math.max(1, Math.round((Math.min(15, level) * top) / 15)) : 0), out = { ...s };
  if (s.group) return { ...out, group: s.group.map((x) => dimmed(x, top)) };
  if (s.text !== undefined || s.icon !== undefined) out.light = less(s.light ?? 15);
  else if (s.fill === undefined && s.line === undefined) out[s.area ? 'fill' : 'line'] = less(15);       // what paint.js takes when nothing is said
  for (const k of ['fill', 'line']) if (s[k] !== undefined) out[k] = less(s[k]);
  return out;
}
const lengthOf = (text, size, bold) => (pixelsOf(String(text)) * size * (bold ? 1.1 : 1)) / 17.5;
/** The places the shapes take, roughly: [x, y, x2, y2] for each. */
export function placesOf(shapes, dx = 0, dy = 0, k = 1) {
  return shapes.flatMap((s) => {
    if (s.group) return placesOf(s.group, dx + (s.at?.[0] ?? 0) * k, dy + (s.at?.[1] ?? 0) * k, k * (s.scale ?? 1));
    const edge = (s.fill === undefined || s.line !== undefined ? s.width ?? 2 : 0) / 2, [x = 0, y = 0] = s.at ?? [];
    const box = (a, b, c, d) => [[dx + (a - edge) * k, dy + (b - edge) * k, dx + (c + edge) * k, dy + (d + edge) * k]];
    if (s.text !== undefined) {
      const size = s.size ?? 24, all = lengthOf(s.text, size, s.bold), w = s.room ? Math.min(all, s.room) : all, h = size * (0.5 + (s.room ? Math.min(s.lines ?? 1, Math.ceil(all / s.room)) - 1 : 0) * 0.61);
      const left = x - (s.align === 'center' ? w / 2 : s.align === 'right' ? w : 0);
      return box(left, y - h, left + w, y + h);
    }
    if (s.icon) { const h = (s.size ?? 24) / 2; return box(x - h, y - h, x + h, y + h); }
    if (s.box) return box(s.box[0], s.box[1], s.box[0] + s.box[2], s.box[1] + s.box[3]);
    const round = s.circle ?? s.arc;
    if (round) return box(round[0] - round[2], round[1] - round[2], round[0] + round[2], round[1] + round[2]);
    const p = s.path ?? s.area ?? [], xs = p.filter((_, i) => i % 2 === 0), ys = p.filter((_, i) => i % 2);
    return xs.length ? box(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) : [];
  });
}
const meet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
/** The first of these places where nothing is drawn; else the first one, and it is cleared: { at, clear }. */
function freeOf(places, taken) {
  const at = places.find((p) => !taken.some((t) => meet(p, t)));
  return at ? { at, clear: [] } : { at: places[0], clear: [{ box: [places[0][0], places[0][1], places[0][2] - places[0][0], places[0][3] - places[0][1]], fill: 0 }] };
}
/** A change that was said, over one edge of whatever is shown: the upper one, or with low the lower one. */
const noteOn = (then, low = false, done = '') => { const top = low ? FLOOR - 38 : 0, rule = low ? top : 38; return [{ box: [0, top, 576, 38], fill: 0 }, { path: [16, rule, 560, rule], line: 4, width: 2 }, { text: then, at: [16, top + 19], size: 22, room: 544 }, ...(done ? [{ text: done, at: [560, top + 19], size: SMALL, light: 9, align: 'right' }] : [])]; };
/** The sketch at its true size and place, dim, the newest shape brighter; a small ring with how far it is, and to which
 *  company the wish went. These two stand at the top, or in a lower corner when the sketch has something there. */
export function sketchPicture({ shapes, last = -1, step, beat = 0, label, sent = '', then = '', bottom }) {
  const taken = placesOf(shapes), wide = 36 + lengthOf(label, SMALL), high = 34, w = lengthOf(sent, SMALL) + 6;
  // while a change stands at the top, both go to the lower edge
  const rows = (up, down) => (then ? down : [...up, ...down]), beside = 536 - wide - w;
  const corner = freeOf(rows([[560 - wide, 2, 562, 2 + high]], [[560 - wide, FLOOR - high, 562, FLOOR]]), taken), y = corner.at[1] + high / 2;
  const line = sent && freeOf(rows([[14, 6], [beside, 6]], [[14, FLOOR - 30], [560 - w, FLOOR - 30], [beside, FLOOR - 30]]).map(([a, b]) => [a, b, a + w, b + 26]), [...taken, corner.at]);
  return { bottom, shapes: [
    ...shapes.map((s, i) => dimmed(s, i === last && step === 'writing' ? 11 : 7)),
    ...corner.clear, ...ringOf([546, y, 12], 4, step, beat, 9, { blunt: true }), { text: label, at: [524, y], size: SMALL, light: 7, align: 'right' },
    ...(line ? [...line.clear, { text: sent, at: [line.at[0] + 2, line.at[1] + 13], size: SMALL, light: 7, room: 300 }] : []),
    ...(then ? noteOn(then) : []),
  ] };
}
/** An app that is ready and has no picture of its own: its name large, a check, and what may be said or done next. */
export const donePicture = ({ name, done, note = '', bottom }) => ({ bottom, shapes: [
  { circle: [90, 116, 58], line: 15, width: 8 },
  { icon: 'check', at: [90, 118], size: 68, width: 7, light: 15 },
  { text: name, at: [176, 96], size: 42, bold: true, room: 376, lines: 2 },
  { text: done, at: [176, 164], size: 28, light: 9, room: 376 },
  ...(note ? [{ text: note, at: [28, 220], size: 23, light: 11, room: 520, lines: 2 }] : []),
] });
// "an app that counts my laps" is shown as "Counts my laps" while it is built: only on this screen, what is sent stays.
const shortWish = (w) => String(w).replace(/^(?:an? )?(?:app|application) (?:(?:that|which|where|to|for|with) )?(.)/i, (_, c) => c.toUpperCase()).replace(/^(?:一个|一個|个|個)?(?:应用|應用)(?=.)/u, '');
// Words that would leave for a company are never cut off unseen: a long wish is read in pages before the tap builds.
// A card with an app's name, or one that says what the yes covers, keeps to 6 lines.
const perPage = (s) => (s.name || s.covers ? 3 : 4);
const rowsOf = (wish) => wrap(wish, LINE_WIDTH, 99);
const long = (s) => Boolean(s.to) && rowsOf(s.wish).length > 2;          // too much for the picture
const countWords = (s) => (s.match(/[\u3400-\u9fff]|[^\s\u3400-\u9fff]+/g) ?? []).length;
/** What is read page by page: the words that would leave, then what a yes to this card covers. */
const cardRows = (s, t) => [...rowsOf(s.wish), ...(s.covers ? rowsOf(t.covers) : [])];
const pagesOf = (s) => Math.ceil(cardRows(s, inLanguage(WORDS, s.lang)).length / perPage(s));
function wishPage(s, t) {
  const rows = cardRows(s, t), size = perPage(s), from = (s.page ?? 0) * size, rest = rowsOf(s.wish).slice(from + size);
  const more = rows.length > from + size;
  return [...rows.slice(from, from + size), ...(more ? [rest.length ? t.more.replace('{n}', countWords(rest.join(' '))) : '…'] : [])];
}
const unseen = (s) => long(s) && (s.seen ?? 0) < pagesOf(s) - 1;
const turn = (s, by) => { s.page = Math.max(0, Math.min(pagesOf(s) - 1, (s.page ?? 0) + by)); s.seen = Math.max(s.seen ?? 0, s.page); };

/** The words that came back, a page of them: all of it is read, the idea stands under the last page. */
function sayPage(s) {
  const rows = wrap(String(s.say).replace(/\s*\n\s*/g, ' '), LINE_WIDTH, 99), size = s.idea ? 3 : 4;
  const page = Math.min(s.page ?? 0, Math.ceil(rows.length / size) - 1), from = page * size;
  return { rows: rows.slice(from, from + size), page, more: rows.length > from + size };
}
/** The card's question, with the app's name when it is about one that is there. */
/** The company, or both of them, in the words of this language. */
const whoOf = (s, t) => (t === WORDS.en ? s.to : inChinese(s.to));
const titleOf = (s, t, most = 20) => (s.to ? (s.name ? t.forNameTo : t.offerTo).replace('{c}', () => whoOf(s, t)) : s.name ? t.forName : t.offer).replace('{n}', () => cut(s.name ?? '', most));
const keysOf = (s, t) => (s.covers ? t.coverKeys : s.name ? t.yesKeys : t.offerKeys);
/** "Idea: add a goal", or '': a change that was said meanwhile goes first. */
const ideaLine = (s, t) => (s.idea && !s.then ? t.idea.replace('{t}', () => s.idea) : '');
/** For the drawn card: the company and the question stay whole and large; a long name goes under them. */
function drawnTitle(s, t) {
  const whole = titleOf({ ...s, name: s.name }, t, 99);
  if (!s.name || lengthOf(whole, TITLE, true) <= TITLE_ROOM) return { title: whole };
  return { title: (s.to ? t.sendName : t.forShort).replace('{c}', () => whoOf(s, t)), name: s.name };
}
/** "Build this as an app?" in large letters, and the wish under it. */
const TITLE = 38, TITLE_ROOM = 470;
/** name: the app's, on a line of its own, when the question with it in would not be whole. */
export const offerPicture = ({ title, name = '', wish, covers = '', bottom }) => ({ bottom, shapes: [
  { icon: 'plus', at: [50, 52], size: 48 },
  { text: title, at: [92, 50], size: Math.min(TITLE, Math.floor((TITLE * TITLE_ROOM) / lengthOf(title, TITLE, true))), bold: true, room: TITLE_ROOM },
  ...(name ? [{ text: name, at: [28, 94], size: 21, light: 15, room: 520, lines: 2 }] : []),
  { text: wish, at: [28, name ? (covers ? 152 : 172) : covers ? 122 : 144], size: 27, light: 11, room: 520, lines: covers ? 2 : name ? 2 : 3 },
  ...(covers ? [{ text: covers, at: [28, 204], size: 21, light: 8, room: 520, lines: 2 }] : []),
] });
/** The app that is ready: its own first picture out of the trial run, as it will look. */
export const readyPicture = ({ first, then = '', done = '', bottom }) => {
  // where nothing of the app stands, so that its title stays whole
  const low = then && freeOf([[0, 0, 576, 40], [0, FLOOR - 40, 576, FLOOR]], placesOf(first.shapes)).at[1] > 0;
  return { bottom, shapes: [...first.shapes, ...(then ? noteOn(then, low, done) : [])] };
};

export default {
  kind: 'builder',
  create({ now, open, leave, tell, takeOver, isOpen, redraw, get, post, ask, other, sure = () => true }) {
    const watched = new Map();             // id -> { lang, since }: apps to hear about
    let startedAt = -Infinity;             // when a tap on the offer began a build
    let shown = null;                      // what this tool shows: { id, lang, state, ... }
    let held = null;                       // the picture of an app being made that is on the display: { at, picture }
    const waiting = [];                    // news that found the display taken
    let askedAt = 0, asking = false, saidAt = -Infinity;
    let stopping = null;                   // { id, at }: a tap on the building screen asks before anything is stopped
    const asks = () => Boolean(stopping && shown?.id === stopping.id && shown.state === 'building');
    const w = (lang = shown?.lang) => inLanguage(WORDS, lang);
    const doing = (s) => (s.step === 'waiting' ? w(s.lang).waiting : s.step === 'trying' ? w(s.lang).trying : s.step === 'fixing' ? w(s.lang).fixing : w(s.lang).writing);
    /** Changes every five seconds: each change is a message to the glasses. */
    const since = (s) => clock(Math.floor(Math.max(0, now() - s.since) / 5000) * 5);
    const settled = (s) => s.state !== 'building';
    let turns = 0;                                 // counts what took the display from here: what was asked before is old
    const keys = (s) => w(s.lang).buildKeys;
    /** Nobody is there to build it: why, in the computer's words, and nothing is waited for. */
    const unbuilt = ({ id, lang, text }) => ({ id, lang, state: 'failed', late: true, why: text });
    /** Building can cost money, so it waits until the tap was surely one, and not the start of Even's menu. */
    async function start() {
      const was = shown;
      was.step = 'busy';
      if (!await sure()) { was.step = 'ask'; if (shown === was) redraw(); return; }
      let got;
      try { got = await post('builder-start', { ticket: was.ticket }); } catch (e) { got = { why: failure(was.lang, e.message) }; }
      if (got.again) { if (shown === was) { shown = { ...got.again, state: 'offer', step: 'ask', at: now() }; redraw(); } return; }      // another company now: asked again
      if (got.unbuilt) { if (shown === was) { shown = unbuilt(got.unbuilt); redraw(); } return; }
      if (got.made && shown === was) { shown = null; other('app').take({ kind: 'app', do: 'run', app: { id: got.id, name: got.name }, lang: was.lang, said: got.said ?? was.wish }); return; }   // it needed no model
      if (got.id) watched.set(got.id, { lang: was.lang, since: now(), seenAt: now() });
      if (got.made) { heard(got.id, { state: 'ready', name: got.name, change: false }); return; }
      if (got.id) { askedAt = 0; look(); }
      if (shown !== was) return;                                           // something else is on the display: it says when it is ready
      startedAt = now();
      shown = got.id ? { id: got.id, lang: was.lang, change: Boolean(was.name || got.change), state: 'building', step: 'writing', since: now(), request: was.wish } : { lang: was.lang, state: 'failed', late: got.late, why: got.late ? w().late : got.why };
      redraw();
    }

    /** Swipe down on an idea: the computer answers with the card to tap (a company would build it), or with what it builds. Once. */
    async function tryIdea(tool) {
      const was = shown;
      if (was.taken) return;
      was.taken = true;
      let got;
      try { got = await post('builder-idea', { id: was.id }); } catch (e) { got = { why: failure(was.lang, e.message) }; }
      if (got?.id && !got.made) watched.set(got.id, { lang: was.lang, since: now(), seenAt: now() });
      if (shown !== was || !isOpen()) return;
      if (got?.made) { shown = null; other('app').take({ kind: 'app', do: 'run', app: { id: got.id, name: got.name }, lang: was.lang }); return; }
      if (got?.tool) { tool.take(got.tool); return; }
      if (got?.id) { shown = { id: got.id, lang: was.lang, state: 'building', step: 'writing', since: now(), change: true, request: was.idea }; held = null; askedAt = 0; look(); }
      else if (got?.why || got?.late) shown = { lang: was.lang, state: 'failed', late: true, why: got.why ?? w(was.lang).late };
      redraw();
    }

    /** The second tap: the app is not built. */
    async function stop() {
      const was = stopping, { lang, change } = shown;
      was.busy = true;
      if (!await sure()) { was.busy = false; return; }
      let got;
      try { got = await post('builder-stop', { id: was.id }); } catch (e) { stopping = null; shown = { lang, state: 'failed', late: true, why: e.message }; redraw(); return; }
      watched.delete(was.id);
      const mine = stopping === was && shown?.id === was.id && isOpen();
      if (stopping === was) stopping = null;
      if (!mine) return;
      // it was finished a moment before the second tap: it is there, and the screen says so
      if (got?.finished) { shown = { id: was.id, lang, state: 'ready', name: got.name, change: got.change, finished: true }; redraw(); return; }
      shown = null; tell(change ? w(lang).kept : w(lang).stopped);
    }

    /** News of one app. Something to say takes the display, once it is free. */
    function heard(id, news) {
      const mine = watched.get(id);
      if (!mine) return;
      const s = { ...news, id, lang: mine.lang, since: mine.since };
      if (s.state === 'ready' && s.say) s.state = 'said';                  // no new version: words about the app
      if (s.state === 'gone' || s.state === 'stopped') { const was = mine.last ?? (shown?.id === id ? shown : null); s.change = Boolean(was?.change); s.name = was?.name; }      // that news does not say what it was
      mine.last = s;
      if (news.drawn) mine.sketch = news.drawn; else if (!news.sketch) mine.sketch = null;       // the shapes come only when they are new
      if (news.then && news.then !== mine.then) { mine.then = news.then; mine.thenAt = now(); }
      s.sketch = mine.sketch; s.thenAt = mine.thenAt;
      if (s.state !== 'building' && s.state !== 'asking') watched.delete(id);
      if (s.state === 'asking' && mine.told === s.question) {
        if (isOpen() && shown?.id === id) { mine.seenAt = now(); return; }
        if (waiting.some((x) => x.id === id) || mine.times >= TIMES || now() - mine.seenAt < COMES_BACK) return;
        waiting.push(s); tellNext(); return;                               // something else was said or came in between
      }
      if (!settled(s)) { if (shown?.id === id) { shown = s; redraw(); } return; }
      // stopped on the computer, or dropped by what the wearer said next: nothing to say unless its screen is looked at
      if (s.state === 'stopped' && (shown?.id !== id || !isOpen())) {
        const at = waiting.findIndex((x) => x.id === id);
        if (at >= 0) waiting.splice(at, 1);
        if (shown?.id === id) shown = null;
        return;
      }
      waiting.push(s);
      tellNext();
    }
    function tellNext() {
      const s = waiting[0];
      if (!s || (isOpen() && shown && shown.id !== s.id && settled(shown))) return;   // the one before it is still being read
      if (!takeOver(() => { shown = s; })) return;
      waiting.shift();
      if (s.state === 'asking') { const mine = watched.get(s.id); if (mine) { mine.told = s.question; mine.seenAt = now(); mine.times = (mine.times ?? 0) + 1; } here(); }
    }
    /** The question is on the display: what is said now answers it. */
    function here() { saidAt = now(); post('builder-asked', { id: shown.id }).catch(() => {}); }
    async function look() {
      asking = true; askedAt = now();
      for (const [id, mine] of [...watched]) {
        if (now() - mine.since > GIVE_UP) { watched.delete(id); continue; }
        try {
          const before = turns, news = await get(`builder-news?id=${id}${mine.sketch ? `&sketch=${mine.sketch.n}` : ''}`, NEWS_MS);
          // asked before the wearer said something else, answered after: it may be about a question that is answered by now
          if (turns === before) heard(id, news);
        } catch { /* no answer right now: ask again in a moment, and go on with the next one */ }
      }
      asking = false;
    }
    /** The change that was said while it was made: for a moment then, and as long as the ready app waits for a tap. */
    const noted = (s) => (s.then && (s.state === 'ready' || now() - s.thenAt < NOTED) ? w(s.lang).then.replace('{t}', () => s.then) : '');
    /** "... is ready.", "... is changed.", or that a new name was asked for and the old one stayed. */
    const titled = (s, t) => (s.sameName ? t.keptName : s.change ? t.changed : t.ready).replace('{n}', () => s.name);
    const readyKeys = (s, t) => (s.then ? t.thenKeys : s.idea ? t.ideaKeys : s.hint && s.first?.shapes ? t.hintKeys : t.openKeys);
    const unsaid = (s) => { if (s.then) post('builder-then', { id: s.id, off: true }).catch(() => {}); };
    return {
      take(tool) {
        if (tool.do === 'unbuilt') { watched.delete(tool.id); shown = unbuilt(tool); return open(); }
        if (tool.do === 'said') { shown = { ...tool, state: 'said' }; return open(); }     // words about the app: no new version
        if (tool.do === 'changed') { shown = { id: tool.id, lang: tool.lang, state: 'ready', name: tool.name, change: true, text: tool.text }; return open(); }
        if (tool.do === 'offer') {
          shown = { ...tool, page: 0, state: 'offer', step: 'ask', at: now() };       // tool.page is turned to below, not copied: no page is skipped
          if (tool.page) turn(shown, tool.page);                             // the same card again, a page on: a yes came before it was read
          return open();
        }
        if (tool.do === 'ask') {                                           // the question again, as it stood: nothing is being built
          const mine = watched.get(tool.id) ?? { lang: tool.lang, since: now() };
          watched.set(tool.id, { ...mine, told: tool.question, seenAt: now() });
          shown = { id: tool.id, lang: tool.lang, state: 'asking', question: tool.question, open: tool.open };
          here();
          return open();
        }
        const before = watched.get(tool.id);
        watched.set(tool.id, { lang: tool.lang, since: before?.since ?? now(), told: before?.told, seenAt: now(), times: before?.times, sketch: before?.sketch, then: tool.then ?? before?.then, thenAt: tool.then ? now() : before?.thenAt });
        shown = { id: tool.id, lang: tool.lang, state: 'building', step: 'writing', since: before?.since ?? now(), change: tool.change, ...(tool.request ? { request: tool.request } : {}), ...(before?.last?.state === 'building' ? before.last : {}), ...(tool.then ? { then: tool.then, thenAt: now() } : {}) };
        held = null;
        askedAt = 0; look();
        return open();
      },
      screen() {
        const s = shown, t = w();
        if (!s || s.state === 'gone' || s.state === 'stopped') return s?.change ? [t.lostChange, t.asItWas, '', t.backKeys] : [t.lost, '', t.failKeys];
        const room = LINES - 4;
        if (s.state === 'offer') return [titleOf(s, t), '', ...(long(s) ? wishPage(s, t) : [...wrap(s.wish, LINE_WIDTH, s.covers || s.name ? 3 : room), ...(s.covers ? ['', ...wrap(t.covers, LINE_WIDTH, 2)] : [])]), '', s.step === 'busy' ? t.starting : unseen(s) ? t.moreKeys : keysOf(s, t)];
        if (asks()) return [s.change ? t.stopChange : t.stopBuild, '', t.stopKeys];
        if (s.state === 'building') return [s.change ? t.changing : t.making, cut(noted(s)), ...(s.request ? wrap(shortWish(s.request), LINE_WIDTH, 3) : []), '', cut(`${doing(s)}  ${since(s)}`), ...(s.to ? [cut(t.sent.replace('{c}', whoOf(s, t)))] : []), keys(s)];
        if (s.state === 'asking') return [t.question, '', ...wrap(s.question, LINE_WIDTH, room), '', s.open ? t.openAskKeys : t.askKeys];
        if (s.finished) return [t.finished, ...wrap(titled(s, t), LINE_WIDTH, 2), '', ...wrap(s.change ? t.takeBack : t.takeAway, LINE_WIDTH, 2), '', t.openKeys];
        if (s.state === 'said') {                                      // a model's words may claim a change: the line under them is always true
          const { rows, more } = sayPage(s);
          return [...rows, '', t.unchanged, ...(more || !s.idea ? [] : [cut(ideaLine(s, t))]), '', more ? t.restKeys : s.idea ? t.tryKeys : t.closeKeys];
        }
        if (s.state === 'ready') {
          // the kept changes are read whole: the swipe makes them. The empty lines go first when it gets full.
          const rows = [...wrap(s.text ?? titled(s, t), LINE_WIDTH, s.forgets || s.then ? 2 : s.idea ? 3 : 4), ...(s.forgets ? ['', ...wrap(t.forgets, LINE_WIDTH, 2)] : []), ...(s.then ? ['', ...wrap(noted(s), LINE_WIDTH, 3)] : s.idea ? ['', cut(ideaLine(s, t))] : s.hint && !s.first?.shapes ? ['', t.change] : []), '', readyKeys(s, t)];
          return rows.length > LINES ? rows.filter(Boolean) : rows;
        }
        if (s.late) return [...wrap(s.why, LINE_WIDTH, room), '', s.id ? t.closeKeys : t.failKeys];      // with an id it waits on the computer: nothing has to be said again
        if (s.kind === 'small' && !s.change) return [...wrap(t.small, LINE_WIDTH, 2), '', ...wrap(t.waits, LINE_WIDTH, 2), '', t.simplerKeys];
        return [s.change ? t.notChanged : s.cannot ? t.cannot : t.failed, '', ...wrap(s.why, LINE_WIDTH, room - 1), ...(s.change ? [t.asItWas] : []), '', s.change ? t.backKeys : t.failKeys];
      },
      /** The same as shapes, while it is made and when it is ready. A question and bad news are read, so they stay text. */
      picture() {
        const s = shown, t = w(), words = () => [this.screen()].flat().filter(Boolean).join('\n');
        if (s?.state === 'offer' && long(s)) return null;      // read as text, page by page
        if (s?.state === 'offer' && s.covers && rowsOf(s.wish).length > 1) return null;   // drawn, it would be cut
        if (s?.state === 'offer') return { words: words(), ...offerPicture({ ...drawnTitle(s, t), wish: s.wish, covers: s.covers ? t.covers : '', bottom: s.step === 'busy' ? t.starting : keysOf(s, t) }) };
        if (asks()) return null;                              // a question is read: text
        if (s?.state === 'building') {
          if (held && now() - held.at < EVERY) return held.picture;        // one picture every two seconds at most, whatever has changed
          const how = { step: s.step, beat: Math.floor(Math.max(0, now() - s.since) / EVERY), bottom: keys(s) }, then = noted(s);
          const picture = { words: words(), ...(s.sketch ? sketchPicture({ ...s.sketch, ...how, label: t.sketch, sent: s.to ? t.sentTo.replace('{c}', whoOf(s, t)) : '', then })
            : waitPicture({ ...how, title: s.change ? t.changing : t.making, wish: then || shortWish(s.request ?? ''), doing: doing(s), time: since(s), written: s.written, sent: s.to ? t.sent.replace('{c}', whoOf(s, t)) : '' })) };
          held = { at: now(), picture };
          return picture;
        }
        // a notice is words the wearer has to get: what was hidden, a name that stayed, finished before the stop
        if (s?.state === 'ready' && (s.forgets || s.sameName || s.finished)) return null;
        // over the app's own picture stands that it is ready: without that it looks open, and a tap seems to count. What does not fit is read as text
        const said = s?.state === 'ready' ? noted(s) || ideaLine(s, t) : '', done = s?.change ? t.isChanged : t.isReady;
        if (lengthOf(s?.first?.shapes ? said : noted(s ?? {}), 22) + (said && s.first?.shapes ? 24 + lengthOf(done, SMALL) : 0) > 544) return null;
        if (s?.state === 'ready' && !s.first?.shapes && !s.text && s.name) return { words: words(), ...donePicture({ name: s.name, done, note: said || (s.hint ? t.change : ''), bottom: readyKeys(s, t) }) };
        if (s?.state === 'ready' && s.first?.shapes) {
          const title = titled(s, t), line = said || (lengthOf(title, 22) > 544 ? done : title);
          return { words: words(), ...readyPicture({ first: s.first, then: line, done: said ? done : '', bottom: readyKeys(s, t) }) };
        }
        return null;
      },
      tap() {
        const s = shown;
        if (!s || (!s.change && (s.state === 'gone' || s.state === 'stopped'))) return PASS;
        if (s.state === 'offer') {
          if (s.step === 'ask' && now() - s.at >= EARLY_MS) { if (unseen(s)) { turn(s, 1); s.at = now(); redraw(); } else start(); }
          return undefined;
        }
        if (s.state === 'building') {                          // one touch never stops it: it asks, and the second says yes
          if (now() - startedAt < EARLY_MS) return undefined;  // the second of two quick taps on the offer
          if (!asks()) stopping = { id: s.id, at: now() };
          else if (now() - stopping.at >= EARLY_MS && !stopping.busy) stop();
          return undefined;
        }
        if (s.state === 'ready' || (s.change && ['failed', 'gone', 'stopped'].includes(s.state))) { unsaid(s); shown = null; other('app').take({ kind: 'app', do: 'run', app: { id: s.id, name: s.name }, lang: s.lang }); return undefined; }      // by its id: a name nobody has any more would become a question
        return PASS;                                                       // the microphone: the answer, or the wish once more
      },
      /** On the ready screen of an app for which a change was said meanwhile: make it now. Never by itself: it costs time, and money with a cloud service. */
      up() { if (asks()) stopping = null; else if (shown?.state === 'said') { shown.page = Math.max(0, sayPage(shown).page - 1); redraw(); } else if (shown?.state === 'offer' && long(shown)) { turn(shown, -1); redraw(); } },
      down() {
        if (asks()) { stopping = null; return; }
        const s = shown;
        if (s?.state === 'offer' && long(s)) { turn(s, 1); redraw(); return; }
        if (s?.state === 'said' && sayPage(s).more) { s.page = sayPage(s).page + 1; redraw(); return; }
        if ((s?.state === 'ready' || s?.state === 'said') && s.idea && !s.then) { tryIdea(this); return; }
        if (s?.state !== 'ready' || !s.then) return;
        const mine = shown = { id: s.id, lang: s.lang, state: 'building', step: 'waiting', since: now(), change: true, request: s.then }; held = null;
        post('builder-then', { id: s.id, lang: s.lang }).then(() => { watched.set(s.id, { lang: s.lang, since: mine.since, seenAt: now() }); look(); },
          (e) => { if (shown === mine) { shown = { ...mine, state: 'failed', why: e.message }; redraw(); } });
      },
      close() {
        const s = shown;
        stopping = null;
        if (s?.state === 'offer' && s.step === 'ask') {                    // the same sentence, for the AI this time
          s.step = 'busy';
          // no connection: asking says so, in the words it always has
          post('builder-ask', { ticket: s.ticket, text: s.ask }).catch(() => ({})).then((got) => {
            if (shown !== s || !isOpen()) return;
            if (got.late) { shown = { lang: s.lang, state: 'failed', late: true, why: w().late }; redraw(); } else ask(s.ask);
          });
          return STAY;
        }
        shown = null; if (s?.state === 'ready') unsaid(s);
        if (s?.state === 'asking') post('builder-decide', { id: s.id }).catch(() => {});
        return undefined;
      },
      covered() { stopping = null; if (shown?.state === 'asking') post('builder-asked', { id: shown.id, off: true }).catch(() => {}); saidAt = -Infinity; },
      comesUp() { if (shown?.state === 'asking' && watched.get(shown.id)?.told === shown.question) here(); },
      asks: () => shown?.state === 'offer' && shown.step === 'ask',
      away() { turns += 1; shown = null; stopping = null; },
      /** What is said while it is made or has just become ready can be about it: "stop", "make the text bigger". */
      // also: the card that waits (a spoken yes is for it), and the app that words or a failure were about
      about: () => (shown?.state === 'offer' && shown.step === 'ask' ? { kind: 'builder', offer: shown.ticket, ...(unseen(shown) ? { unread: true, page: (shown.seen ?? 0) + 1 } : {}) }
        : shown?.id && ['building', 'asking', 'ready', 'said', 'failed'].includes(shown.state) ? { kind: 'builder', id: shown.id, ...(asks() ? { stops: true } : {}) } : null),     // stops: "Stop building this app?" is up
      note() { const last = [...watched.values()].at(-1)?.last; return last?.state === 'building' ? w(last.lang).note.replace('{t}', `${doing(last)}  ${since(last)}`) : ''; },
      forget() { stopping = null; waiting.length = 0; watched.clear(); shown = null; },
      tick() { if (isOpen() && shown?.state === 'building') redraw(); if (isOpen() && shown?.state === 'asking' && now() - saidAt >= STILL_HERE) here(); tellNext(); if (watched.size && !asking && Math.abs(now() - askedAt) >= ASK_EVERY) look(); },
    };
  },
};
