// An answer on the glasses: the question dim on the top line, the answer bright in the middle,
// a page at a time, and a dim bottom line that says where you are and what a touch does. Pure
// text in, text out: app.html draws it.
//
// Breaking pages needs to know how wide the letters are. The widths below were measured in
// Even's simulator 0.9.5, letter by letter; its lines are 560 wide and 27 high. Real glasses may
// differ a little, so a line is counted as full a bit early, and a page is one line shorter
// than the room there is: text that does not fit makes the glasses scroll it, and a swipe then
// never reaches the page.
import { TOUCH } from './menu.js';
import { glued, keepCompany } from './text.js';
import { letters, bigPages } from './big.js';

export const PAGE_WIDTH = 540;
export const PAGE_LINES = 7;               // lines of an answer on one page
export const ROOM_LINES = 8;               // lines that fit between the top and the bottom line
export const MAX_BYTES = 990;              // a text container takes 999 bytes
export const TIP_LINES = 6;                // an answer no longer than this has room for a dim line under it

const WIDTHS = {
  4: "!':`l|", 5: ' ,./;Iij\\‘’·', 6: '"()tł', 7: '1[]fr°', 8: "*{}J²“”", 9: 'Lk_z•√', 10: '+-<=>^EFTces…×÷', 11: 'Cabdghnpquvxyoπ2S',
  12: '#$034567890?BDGHKNOPQRUVZ', 13: 'AXY£', 14: '%', 15: '&w–—€æœ½Ω', 16: 'MWm~', 17: '@→',
};
const WIDTH = new Map(Object.entries(WIDTHS).flatMap(([w, letters]) => [...letters].map((l) => [l, Number(w)])));
const CJK = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/;
const SIGN_20 = /[\u2103\u2109\u2160-\u217f\u2460-\u24ff\u25a0-\u25ff\u2605\u2606]/;   // as wide as a Chinese character
function letterWidth(ch) {
  const known = WIDTH.get(ch);
  if (known) return known;
  if (/[\p{M}\u200b-\u200f\ufe00-\ufe0f]/u.test(ch)) return 0;
  if (ch.codePointAt(0) > 0xffff || ch === '❤') return 24;
  if (CJK.test(ch) || SIGN_20.test(ch)) return 20;
  const plain = ch.normalize('NFD')[0];                                 // é is as wide as e
  return WIDTH.get(plain) ?? (/[\u0400-\u04ff]/.test(ch) ? 14 : 17);
}
export const widthOf = (text) => { let w = 0; for (const ch of String(text)) w += letterWidth(ch); return w; };
const utf8 = new TextEncoder();
const bytesOf = (text) => utf8.encode(text).length;

/** The lines the glasses make of a text. Joined again they are the text itself, letter for letter. */
export function linesOf(text, width = PAGE_WIDTH) {
  const lines = [];
  const fits = (s) => widthOf(s) <= width;
  for (const part of String(text ?? '').split(/(?<=\n)/)) {
    const rows = [];
    let row = [], w = 0;
    const push = () => { rows.push(row); row = []; w = 0; };
    // words with the space after them; Chinese and Japanese break anywhere but where a mark would stand at the edge
    for (const word of glued(part.match(/[^\s\u2e80-\ua4cf\uf900-\ufaff\uff00-\uff60]+[^\S\n]*|[\u2e80-\ua4cf\uf900-\ufaff\uff00-\uff60][，。！？、：；）」』”’]*|\s/gu) ?? [])) {
      const ww = widthOf(word.trimEnd());
      if (row.length && w + ww > width) push();
      if (ww <= width) { row.push(word); w += widthOf(word.replace(/\n$/, '')); continue; }
      for (const ch of word) {                                           // longer than a line: broken where the line is full
        if (row.length && w + letterWidth(ch) > width) push();
        row.push(ch); w += letterWidth(ch);
      }
    }
    if (row.length) push();
    // while an answer is still arriving, its last line is left as it is
    if (/[。！？!?.…”」』）)\n]\s*$/.test(part)) keepCompany(rows, fits);
    lines.push(...rows.map((r) => r.join('')));
  }
  return lines;
}

/** An answer as pages. Pages that are full stay as they are while more text arrives behind them. */
export function pagesOf(text) {
  const pages = [];
  let page = '', lines = 0, before = '';
  const done = () => { if (page.trim()) pages.push(page.replace(/^\n+/, '').trimEnd()); page = ''; lines = 0; };
  for (const line of linesOf(String(text ?? '').trim())) {
    if (lines === PAGE_LINES || bytesOf(page + line) > MAX_BYTES) done();
    if (!lines && !line.trim()) continue;                                 // no page starts with an empty line
    // Chinese is broken here, not by the glasses: they would begin a line with a comma and cut a number in two
    if (lines && !page.endsWith('\n') && (CJK.test(before) || CJK.test(line))) page = `${page.trimEnd()}\n`;
    page += line; lines++; before = line;
  }
  done();
  return pages.length ? pages : [''];
}

/** A text cut to one line. */
export function oneLine(text, width = PAGE_WIDTH) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (widthOf(s) <= width) return s;
  let out = '', w = widthOf('...');
  for (const ch of s) { w += letterWidth(ch); if (w > width) break; out += ch; }
  return `${out.trimEnd()}...`;
}

export const isChinese = (text) => {
  const han = (String(text).match(/[\u3400-\u9fff]/g) || []).length;
  return han > 0 && !/[\u3040-\u30fa\uac00-\ud7af]/.test(text) && han >= (String(text).match(/[A-Za-z]+/g) || []).length;
};

export const WORDS = {
  en: {
    voice: { listening: 'Listening', thinking: 'Thinking', translating: 'Translating', ...TOUCH.en, still: 'still working, {s} s', asleep: ['No answer. Is the computer asleep?', 'Is the computer asleep?'], starting: 'Starting...',
      ready: ['Local AI ready.', 'Cloud AI ready.', 'Local AI with Work IQ ready.'], hear: 'Listening...', tapSend: 'Tap to send.', pauseSend: 'Pause to send, or tap.', goSend: 'Let go to send.',
      stopped: 'Recording stopped.\nTap to talk.', nothing: 'I heard nothing', short: 'Hold, speak, then let go', noAnswer: 'No answer yet',
      noConnection: 'No connection', connected: 'Connected again', aiReady: 'The AI is ready', unanswered: 'Your question was not answered. If it was an order, it may be done: look first.' },
    thinking: 'Thinking...', stopped: 'Stopped', cut: 'Cut off', source: '(source not known yet)',
    again: 'Say it again.\nTap to send.', fresh: 'New conversation.\nTap to talk.', problem: 'Up: back to the answer', stoppedAll: 'Stopped.\nTap to talk.',
    talk: 'Tap to talk.', ask: 'Tap to ask.', retry: 'Tap to try again.', gone: 'That conversation is forgotten. Ask again.',
    broken: 'That answer was cut off. Ask the question again.',
    notThis: "The menu can't change this screen.\nAsk for it in your own words.",
    menu: ['Shorter', 'Explain simply', 'In Mandarin', "That's not what I said", 'New conversation', 'Help', 'In English', 'Close this', 'My apps', 'Close this app'],
  },
  zh: {
    voice: { listening: '正在听', thinking: '正在想', translating: '正在翻译', ...TOUCH.zh, still: '还在想，{s} 秒', asleep: ['没有回应。电脑睡眠了吗？', '电脑睡眠了吗？'], starting: '正在启动……',
      ready: ['本地 AI 已就绪。', '云端 AI 已就绪。', '本地 AI 和 Work IQ 已就绪。'], hear: '正在听……', tapSend: '轻点发送。', pauseSend: '停顿就发送，也可以轻点。', goSend: '松开就发送。',
      stopped: '录音已停止。\n轻点说话。', nothing: '没有听到声音', short: '按住，说话，再松开', noAnswer: '还没有回答',
      noConnection: '没有连接', connected: '重新连上了', aiReady: 'AI 已就绪', unanswered: '刚才的问题没有得到回答。如果是让它做事，可能已经做了：先看一看。' },
    thinking: '正在想……', stopped: '已停止', cut: '没有说完', source: '（来源还不清楚）',
    again: '请再说一遍。\n轻点发送。', fresh: '新对话。\n轻点说话。', problem: '上滑：回到回答', stoppedAll: '已停止。\n轻点说话。',
    talk: '轻点说话。', ask: '轻点提问。', retry: '轻点再试一次。', gone: '这段对话已清除，请再问一次。',
    broken: '这个回答没有说完，请再问一次。',
    notThis: '菜单不能修改这个画面。\n请直接说出你想要的。',
    menu: ['短一点', '说简单点', '用中文说', '我说的不是这个', '新对话', '帮助', '用英文说', '关闭这个', '我的应用', '关闭这个应用'],
  },
  'zh-Hant': {
    voice: { listening: '正在聽', thinking: '正在想', translating: '正在翻譯', ...TOUCH['zh-Hant'], still: '還在想，{s} 秒', asleep: ['沒有回應。電腦睡眠了嗎？', '電腦睡眠了嗎？'], starting: '正在啟動……',
      ready: ['本地 AI 已就緒。', '雲端 AI 已就緒。', '本地 AI 和 Work IQ 已就緒。'], hear: '正在聽……', tapSend: '輕點傳送。', pauseSend: '停頓就傳送，也可以輕點。', goSend: '放開就傳送。',
      stopped: '錄音已停止。\n輕點說話。', nothing: '沒有聽到聲音', short: '按住，說話，再放開', noAnswer: '還沒有回答',
      noConnection: '沒有連線', connected: '重新連上了', aiReady: 'AI 已就緒', unanswered: '剛才的問題沒有得到回答。如果是讓它做事，可能已經做了：先看一看。' },
    thinking: '正在想……', stopped: '已停止', cut: '沒有說完', source: '（來源還不清楚）',
    again: '請再說一遍。\n輕點傳送。', fresh: '新對話。\n輕點說話。', problem: '上滑：回到回答', stoppedAll: '已停止。\n輕點說話。',
    talk: '輕點說話。', ask: '輕點提問。', retry: '輕點再試一次。', gone: '這段對話已清除，請再問一次。',
    broken: '這個回答沒有說完，請再問一次。',
    notThis: '選單不能修改這個畫面。\n請直接說出你想要的。',
    menu: ['短一點', '說簡單點', '用中文說', '我說的不是這個', '新對話', '幫助', '用英文說', '關閉這個', '我的應用', '關閉這個應用'],
  },
};
/** The short messages where nothing is painted: "I heard nothing." and what a tap does. which: 'nothing', 'short', 'noAnswer',
 *  'noConnection', 'connected' or 'aiReady'. asked: false when it was no question that met no connection ("Shorter", say): a tap does not
 *  try that again, and no question is waiting. */
export function shortText(lang, which, asked = true) {
  const w = wordsFor(lang), said = w.voice[which], does = which === 'noAnswer' ? w.talk : ['connected', 'aiReady'].includes(which) ? w.ask : which === 'noConnection' && !asked ? '' : w.retry;
  return [`${said}${/[a-z]$/.test(said) ? '.' : '。'}`, which === 'connected' && asked ? w.voice.unanswered : '', does].filter(Boolean).join('\n');
}
export const wordsFor = (lang) => WORDS[lang] ?? WORDS.en;
const DOES = ['shorter', 'simply', 'mandarin', 'wrong', 'new', 'help', 'english', 'close', 'apps', 'close'];
/** What an item of the glasses' own menu asks for. */
export const menuDoes = (itemID) => DOES[Number(itemID) - 1] ?? '';
export const menuLabel = (lang, does) => wordsFor(lang).menu[DOES.indexOf(does)] ?? '';
/** The menu, with the words in the language of the question. over: 'answer', what can be done with an
 *  answer that is on the display (and the language it is not in); 'app' or 'tool', what is open is closed
 *  there; '' for any other screen. asked: something was asked, and it may have been misheard.
 *  Its key changes only when the menu does: a new menu redraws the page. */
export function menuFor(lang, answerIsChinese, over = 'answer', asked = true) {
  const other = answerIsChinese ? 'english' : 'mandarin', id = (does) => DOES.indexOf(does) + 1, wrong = asked ? [id('wrong')] : [];
  const items = over === 'answer' ? ['shorter', 'simply', other, 'wrong', 'new', 'help'].map(id)
    : over ? [over === 'app' ? DOES.length : id('close'), id('apps'), ...wrong, id('help')] : [id('apps'), ...wrong, id('new'), id('help')];
  return { key: `${lang}:${items}`, menuItems: items.map((itemID) => ({ itemName: wordsFor(lang).menu[itemID - 1], itemID })) };
}

// The line that ends every answer while Work IQ is on: whether it was looked up in company data.
const WORK_IQ_MARK = /\n([（(](?:not from|from|来自|來自|未使用) Work IQ[)）])$/;
/** An answer without that line, and the line: on the glasses it stands on every page. */
export function splitMark(reply) {
  const m = String(reply ?? '').match(WORK_IQ_MARK);
  return m ? { body: reply.slice(0, m.index), mark: m[1] } : { body: String(reply ?? ''), mark: '' };
}

/** The language of the words around a question until the computer has said which it is: Chinese for a Chinese
 *  one, in the script of the last one or of the hearing; else English. */
export const waitingLang = (q, last, script) => (!isChinese(q) ? 'en' : last.startsWith('zh') ? last : script === 'traditional' ? 'zh-Hant' : 'zh');

/** One question and its answer, as it is written and read.
 *    q lang turn       the question, its language, its name on the computer ('' when it cannot be changed)
 *    parts             the answer; each "more" adds a part, which starts on a page of its own
 *    fresh             the part that is arriving now        writing   is something on its way
 *    thinking          the newest thinking, if that is shown
 *    tip               one line for someone new, under a finished answer (touch.js)
 *    mark note at      the Work IQ line; a short remark for the bottom line; the page on the display */
export const newCard = (q, more = {}) => ({ q, lang: 'en', turn: '', parts: [], fresh: '', thinking: '', mark: '', note: '', tip: '', at: 0, writing: true, ended: false, ...more });
export const cardPages = (card) => [...card.parts, card.fresh].filter(Boolean).flatMap(letters.big ? bigPages : pagesOf);      // bigger letters: fewer words on a page (big.js)

/** What the phone shows, whole, and what a screen reader finds there. */
export function cardText(card) {
  const w = wordsFor(card.lang), all = [...card.parts, card.fresh].filter(Boolean).join('\n\n');
  if (!all) return card.thinking ? `Thinking...\n${card.thinking}` : `Q: ${card.q}\n\n${w.thinking}`;
  return `Q: ${card.q}\n\n${all}${card.mark ? `\n${card.mark}` : ''}${card.tip ? `\n\n${card.tip}` : ''}`;
}
const line = (parts) => parts.filter(Boolean).join('   ');
/** What the glasses show: { top, main, tip, bottom }. back: a tap goes back to what the question was asked
 *  over; wait: how long it has taken, for the time before the first word; up: a timer's name stands there, so the line says what a tap stops. */
export function cardScreen(card, { back = false, wait = '', up = false } = {}) {
  const w = wordsFor(card.lang), t = w.voice, pages = cardPages(card), last = pages.length - 1, at = Math.max(0, Math.min(card.at, last)), ends = at === last;
  const does = card.writing ? [up ? t.stopAnswer : t.stop] : !ends ? [back ? t.goBack : t.talk, t.move] : [back ? t.goBack : t.talk, card.turn && !card.ended ? t.more : ''];
  const count = last > 0 ? `${at + 1}/${last + 1}` : '', note = ends || card.writing ? card.note : '', waited = !pages.length ? wait : '';
  let bottom = line([count, card.mark, note, waited, ...does]);
  if (widthOf(bottom) > PAGE_WIDTH) {
    // where an answer came from is never cut, nor what became of it: what a tap always does gives way first
    const hint = does.at(-1) || does[0], others = widthOf(line([count, card.mark, 'x', waited, hint])) - widthOf('x'), room = PAGE_WIDTH - others;
    bottom = line([count, card.mark, note, waited, hint]);
    // a remark says what did not happen: it is read to the end before the hint is
    // the page count goes before the end of the remark does: it is the last page, where the remark stands
    if (widthOf(bottom) > PAGE_WIDTH && note) {
      const whole = line([card.mark, note, waited]);
      bottom = widthOf(line([count, whole])) <= PAGE_WIDTH ? line([count, whole]) : widthOf(whole) <= PAGE_WIDTH ? whole : line([count, card.mark, oneLine(note, Math.max(80, room + widthOf(`   ${hint}`))), waited]);
    }
    else if (widthOf(bottom) > PAGE_WIDTH) bottom = line([count, card.mark, waited, hint]);
  }
  return {
    top: oneLine(card.q),
    main: pages.length ? pages[at] : card.thinking ? `${w.thinking}\n${card.thinking}` : w.thinking,
    tip: card.tip && ends && linesOf(pages[at] ?? '').length <= TIP_LINES ? oneLine(card.tip) : '',
    bottom: widthOf(bottom) <= PAGE_WIDTH ? bottom : oneLine(bottom),
  };
}
