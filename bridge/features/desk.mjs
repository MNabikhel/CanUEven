// "Write a reply to Priya: yes, but only from March." and "Put that on my computer." A text that waits
// on this computer until the person copies it there. CanUEven sends it to nobody and opens no program
// for mail: it is copied by hand from the card "From your glasses" on Home (panel/desk.js).
//
// Three ways in: a short text the model writes from the person's words and only from them (read on the
// glasses first, put on the computer by a tap), the answer that is there, and the person's own words.
// What a sentence means is worked out in desk-said.mjs, without a model.
//
// In memory only: never in a file, the log or an error's message. A text goes when it is copied, with
// "forget everything" and when CanUEven closes. Only this computer's own screen gets the texts (pc,
// below, asked for with POST so that a page of another website is turned away, see fromOwnScreen in
// server.mjs). No text that waits here is ever given to a model or a service: "shorter" and
// "friendlier" work on a draft, and a draft is made of the person's own words alone.
import crypto from 'node:crypto';
import { isChinese, phonePage } from '../lib.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { deskRequest, draftChange } from './desk-said.mjs';
import { invented } from './desk-facts.mjs';

export { invented };

export const MOST = 5;                     // texts that wait at the same time
export const LONGEST = 3000;               // characters in one
const LONGEST_DRAFT = 1200;                // characters of a text the model wrote
export const BACK_MS = 20000;              // how long a copied text can be put back
const WAITS_MS = 10 * 60000;               // how long a draft waits for its tap
const MOST_DRAFTS = 10;

// ---- what is held -------------------------------------------------------------------------
let texts = [];                            // [{ id, shown, at, text, kind: 'draft' | 'own' | 'answer', to, from, draft }], the newest last.
                                           // id is what the glasses name it by; shown, what the page does: new with new words
const copied = new Map();                  // shown -> { item, timer }: just copied, for "Put it back"
let offed = [];                            // ids the glasses took off again: asked twice, both are answered the same
const drafts = new Map();                  // id -> { words, form, to, in, tone, text, lang, until }: read on the glasses, or waiting for what it should say
// What was answered last beside the conversation, where the glasses were answered and where this computer's page was:
// { text, from } or { draft: id }. The conversation is one for both; whose question an answer was is in its turn's first letter.
let seen = { glasses: null, pc: null };
const sideOf = (turn) => (String(turn ?? '').startsWith('c') ? 'pc' : 'glasses');      // newTurn in server.mjs
const past = new WeakSet();                // answers of the conversation that something else came after, for whoever asked: "that" is not them
let era = 0;                               // counts what was forgotten: a text still being written then is thrown away
let sweeping = null, latest = 0;
const newId = () => crypto.randomBytes(8).toString('hex');
const has = (id) => texts.some((t) => t.id === id);
function sweep() {
  for (const [id, d] of drafts) if (d.until <= Date.now()) drafts.delete(id);
  while (drafts.size > MOST_DRAFTS) drafts.delete(drafts.keys().next().value);
  clearTimeout(sweeping); sweeping = null;
  if (drafts.size) { sweeping = setTimeout(sweep, WAITS_MS / 10); sweeping.unref?.(); }
}
const draftOf = (id) => { const d = drafts.get(String(id ?? '')); return d && d.until > Date.now() ? d : null; };
function hold(id, draft) { drafts.delete(id); drafts.set(id, { ...draft, until: Date.now() + WAITS_MS }); sweep(); return id; }
const sameText = (t, item) => t.text === item.text && (!item.to || t.to === item.to);
/** Puts a text on the computer: '' when it is there, or why not ('full', 'long'). The same tap sent twice does it once,
 *  and a draft that was changed takes its own old place. */
function put(item) {
  if (item.text.length > LONGEST) return 'long';
  offed = offed.filter((id) => id !== item.id);
  const there = texts.find((t) => t.id === item.id) ?? texts.find((t) => sameText(t, item));          // said twice, it is there once
  if (there) {                                                             // or the draft was made shorter since: the words the wearer reads now
    if (there.draft && !item.draft) return '';                              // the draft is there with these words: it stays one
    if (there.text !== item.text) there.shown = newId();                    // a page that still shows the old words cannot copy them as these
    Object.assign(there, item, { from: there.from || item.from || '' });
    return '';
  }
  if (texts.length >= MOST) return 'full';
  latest = Math.max(Date.now(), latest + 1);                               // two in the same moment still have an order
  texts.push({ at: latest, to: '', from: '', shown: newId(), ...item });
  return '';
}
function dropCopied(id) { clearTimeout(copied.get(id)?.timer); copied.delete(id); }

// CanUEven saying that something did not work is not an answer: "that" stays what it was before.
const NOT_DONE = /^(?:not (?:kept|done|changed|saved|started)\b|the model (?:did not|could not|cannot)\b|(?:that|it) did not work\b|sorry\b|没有(?:记|放|做|改|保存)|沒有(?:記|放|做|改|儲存)|模型[没沒]|抱歉)/i;

/** server.mjs tells what a feature has just answered, for "put that on my computer"; null when nothing can be meant by "that". */
export function deskSaw(answered, ctx) { seen[sideOf(ctx.turn)] = thatNow(answered ?? {}, ctx); }
function thatNow({ feature, asked, reply, tool, still }, ctx) {
  if (!feature) return null;
  if (feature === 'desk') return tool?.do === 'draft' ? { draft: tool.id, desk: true } : { ...ctx.before, desk: true };                                 // "put that" again, after "5 texts wait already", is still about the same
  if (still || tool?.kind === 'timer') return ctx.before;                      // set beside what was asked, which "that" still is
  if (!reply || (tool && !['list', 'papers'].includes(tool.kind))) return null;                // "Do this?", a timer, an app: not an answer
  if (!tool && NOT_DONE.test(reply)) return ctx.before;
  let from = '';
  if (feature === 'connect') {
    from = 'connected';
    try { from = connectorsFor(ctx.folder).list().find((c) => c.id === asked?.id)?.name || from; } catch { /* its file cannot be read: the mark stays */ }
  }
  return { text: tool?.kind === 'list' && tool.items ? [tool.title, ...tool.items.map((i) => `- ${i}`)].filter(Boolean).join('\n') : reply, from };
}
/** Words that are surely meant for here, whatever else is waiting for an answer. */
export const forDesk = (text, about) => Boolean(deskRequest(text)) || (onDraft(about) && Boolean(draftChange(text) || sends(text)));
/** What was there before this question, once: whatever is answered now takes its place. Only what the same side was given:
 *  the glasses, or this computer's page. talk: the conversation, turn: of this question. */
export function deskBefore(talk = [], turn = '') {
  const side = sideOf(turn), last = talk.findLast((m) => m.role === 'assistant' && sideOf(m.turn) === side);
  const held = seen[side]?.left && seen[side].page !== phonePage() ? null : seen[side];      // of another phone: not this one's
  const was = last && !past.has(last) ? { text: last.content, from: '' } : held;
  seen[side] = null; if (last) past.add(last);
  return was;
}
/** An answer leaves the conversation because newer ones came (server.mjs): it stays "that" for its side while nothing else took its
 *  place there, only for the phone that asked, and goes with the conversation (forget, below). talk: what is left. */
export function deskLeaves(m, talk) {
  const side = sideOf(m.turn);
  if (m.role === 'assistant' && !past.has(m) && !talk.some((x) => x.role === 'assistant' && sideOf(x.turn) === side)) seen[side] = { text: m.content, from: '', left: true, page: m.page ?? '' };
}
/** How many answers are held here that the conversation no longer has: they count with it. */
export const answersHeld = () => Object.values(seen).filter((s) => s?.left).length;
/** "Shorter" was said to this answer: it is the one on the display again. */
export const deskAgain = (answer) => { past.delete(answer); };
/** Is a draft on the display, which "shorter" is then about? */
export const onDraft = (about) => about?.kind === 'desk' && about.step === 'draft' && Boolean(draftOf(about.id)?.text);

/** Is a draft's "On your computer" on the display? It is changed only after it is taken off. */
const onPut = (about) => about?.kind === 'desk' && about.step === 'there';

/** The place for a service that can really send (the assistant's, with its own tap): then the order is not ours. */
const sentElsewhere = (asked, ctx) => Boolean(asked?.send && ctx.sends?.(asked));

// ---- the words the model gets -----------------------------------------------------------------
const FORMS = { reply: ['a reply', '回复'], message: ['a message', '消息'], text: ['a text message', '短信'], email: ['an email', '邮件'], note: ['a note', '便条'] };
const RULES = {
  en: 'You write short messages for a person, in that person\'s own voice: first person, plain everyday words, the tone in which they speak. '
    + 'Say what they told you to say and nothing else. Use only what stands in their words: no reasons, names, dates, times, numbers, places, promises or apologies that they did not give. '
    + 'If they gave little, write little. 1 to 4 short sentences. No subject line, no signature, no placeholders in brackets, no markdown, no explanation. Reply with the message only.',
  zh: '你替一个人写简短的信息，用他自己的口吻：第一人称，日常的话，和他说话的语气一样。只写他让你说的内容，不加别的。'
    + '只用他话里有的内容：他没有说的理由、名字、日期、时间、数字、地点、承诺和道歉，一律不写。他说得少，你就写得少。一到四句短句。不要标题、署名、括号里的占位词和说明。只回复信息本身。',
};
const TONES = { friendly: [' Make it warm and friendly.', '语气要亲切友好。'], formal: [' Make it polite and formal.', '语气要礼貌、正式。'], short: [' One short sentence.', '只写一句短话。'] };
const CHANGES = {
  en: { shorter: 'Make this message shorter: at most half as long. Keep what it says.', friendlier: 'Make this message warmer and friendlier. Say nothing new.', formal: 'Make this message more polite and formal. Say nothing new.',
    english: 'Write this message in English. Say nothing new.', mandarin: '用中文写这条信息，不要加新的内容。', words: 'Change this message as the person asks. Keep everything else.' },
  zh: { shorter: '把这条信息缩短到最多一半，意思不变。', friendlier: '把这条信息写得更亲切友好，不要加新的内容。', formal: '把这条信息写得更礼貌、正式，不要加新的内容。',
    english: 'Write this message in English. Say nothing new.', mandarin: '用中文写这条信息，不要加新的内容。', words: '按这个人的要求修改这条信息，其他不变。' },
};
/** What the model is asked for a new draft. */
export function askDraft({ form = 'message', to = '', words, tone = '', in: language = '' }) {
  const zh = language ? language === 'zh' : isChinese(words), [en, cn] = FORMS[form] ?? FORMS.message, [warm, cnWarm] = TONES[tone] ?? ['', ''];
  return { system: RULES[zh ? 'zh' : 'en'], want: zh ? `写一条${cn}${to ? `，给：${to}` : ''}。${cnWarm}\n这个人说要写的内容：${words}\n\n用中文写。` : `Write ${en}${to ? ` to ${to}` : ''}.${warm}\nWhat the person wants to say: ${words}\n\nWrite it in English.` };
}
/** What the model is asked to change a draft: how: 'shorter', 'friendlier', 'formal', 'english', 'mandarin' or 'words' (with what the person said). */
export function askChange({ how, said = '', draft }) {
  const zh = how === 'mandarin' || (how !== 'english' && isChinese(draft.text)), w = CHANGES[zh ? 'zh' : 'en'];
  const first = [draft.words, draft.added].filter(Boolean).join(' ');         // what was added since counts too
  return { system: RULES[zh ? 'zh' : 'en'], want: zh ? `${w[how]}\n${said ? `他的要求：${said}\n` : ''}\n他原来说的：${first}\n\n信息：\n${draft.text}` : `${w[how]}\n${said ? `What they ask: ${said}\n` : ''}\nWhat the person first said: ${first}\n\nThe message:\n${draft.text}` };
}
/** The message out of the model's reply: without "Here is the message:", quotes around all of it, a subject line or "[Your name]". */
export function readDraft(reply) {
  let s = String(reply ?? '').replace(/\r/g, '').replace(/\*\*|__|^#+ /gm, '').trim();
  s = s.replace(/^(?:(?:sure|certainly|of course|okay|ok|好的|当然|當然)[!,.，。！]?\s*)?(?:here(?:'s|’s| is| are)\b[^\n:]{0,40}\b(?:message|reply|response|draft|text|email|note|version)\b[^\n:]{0,40}:|(?:这是|這是|以下是)[^\n：:]{0,20}(?:回复|回覆|信息|訊息|消息|邮件|郵件|短信|便条|草稿|版本)[^\n：:]{0,10}[：:])\s*/i, '');
  s = s.replace(/^(?:subject|re|betreff|主题|主題)\s*[:：][^\n]*\n+/i, '').replace(/^(?:message|reply|email|回复|回覆|信息|訊息)\s*[:：]\s*/i, '');
  s = s.split('\n').filter((l) => !/^\s*[[(（【](?:your|my|name|insert|你的|您的|署名|姓名)[^\])）】]*[\])）】]\s*[.,，。]?\s*$/i.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  s = s.replace(/\n+(?:best|kind|warm)?\s*(?:regards|wishes|sincerely|cheers|thanks)?,?$/i, (m) => (/regards|wishes|sincerely/i.test(m) ? '' : m)).trim();
  const quoted = s.match(/^["“「『]([^"“”「」『』]+)["”」』]$/u);
  return (quoted ? quoted[1] : s).trim();
}
// ---- what is said back ---------------------------------------------------------------------
const SAY = {
  en: {
    draft: (to) => `Draft${to ? ` for ${to}` : ''}. Not sent.`, unsent: (to) => `Not sent. Draft${to ? ` for ${to}` : ''}.`, how: '(Say "put that on my computer", and you can copy it there.)', askWhat: (to) => `What should it say${to ? ` to ${to}` : ''}?`,
    hint: (to) => `Say it in one sentence, for example: "Write a reply${to ? ` to ${to}` : ' to Priya'}: yes, but only from March."`,
    there: 'It waits on your computer, on Home in CanUEven, until you copy it there or close CanUEven. Nothing was sent.',
    none: 'There is no answer to put on the computer. Ask a question first, or say "Put on my computer:" and then your own words.', noneHere: 'There is no answer here to put on the computer. To put an answer from the glasses here, say "Put that on my computer" to the glasses.',
    own: 'Say "Put on my computer:" and then your own words.',
    workIq: 'Not done: Work IQ is on, so no drafts or answers go to the computer. Switch Work IQ off in Settings to have them back. Your own words still go: say "Put on my computer:" and the words.',
    full: `Not done: ${MOST} texts wait on the computer already. Copy or remove one there first.`, long: `Not done: that is too long. ${LONGEST} characters is the most.`,
    late: 'Not done: CanUEven no longer has it. Say it once more.', gone: 'It is not on your computer any more.', failed: 'The model did not write the whole message. Ask for something short and try again.', same: 'Not changed. Say what to change, like "leave out the first sentence".',
    kept: 'OK. Nothing was put on your computer.', notSent: 'Not sent.', send: 'CanUEven sends nothing. Put it on your computer, then copy it there.', sendNot: 'CanUEven sends nothing. Copy it on your computer and send it yourself.', copied: 'It was copied on the computer already.', first: 'Not changed. It is on your computer: swipe down on that screen to take it off, then say it again.',
    check: (list) => `Check this, you did not say it: ${list}`,
  },
  zh: {
    draft: (to) => `${to ? `给${to}的` : ''}草稿，没有发送。`, unsent: (to) => `没有发送。${to ? `给${to}的` : ''}草稿。`, how: '（说“放到我的电脑上”，就可以在电脑上复制。）', askWhat: (to) => `想${to ? `对${to}` : ''}说什么？`,
    hint: (to) => `请用一句话说，例如：“给${to || '小李'}写个回复：可以，但要从三月开始。”`,
    there: '文字在你的电脑上等着：打开 CanUEven 的“主页”就能复制。关闭 CanUEven 后就没有了。没有发送给任何人。',
    none: '还没有可以放到电脑上的回答。先问一个问题，或者说“放到我的电脑上：”，再说你自己的话。', noneHere: '这里还没有可以放到电脑上的回答。要把眼镜上的回答放到这里，请对眼镜说“放到我的电脑上”。',
    own: '请说“放到我的电脑上：”，再说你自己的话。',
    workIq: '没有放上去：Work IQ 已打开，不写草稿，也不把回答放到电脑上。在设置里关闭 Work IQ 就可以了。你自己的话仍然能放：请说“放到我的电脑上：”，再说内容。',
    full: `没有放上去：电脑上已经有 ${MOST} 段文字。请先在电脑上复制或移除一段。`, long: `没有放上去：太长了，最多 ${LONGEST} 个字。`,
    late: '没有放上去：CanUEven 已经没有这段内容了，请再说一次。', gone: '电脑上已经没有这段文字了。', failed: '模型没有写出完整的信息。请让它写短一点，再试一次。', same: '没有改动。请说出要改什么，例如“去掉第一句”。',
    kept: '好的。没有放到电脑上。', notSent: '没有发送。', send: 'CanUEven 不会发送。请放到电脑上，再在那里复制。', sendNot: 'CanUEven 不会发送。请在电脑上复制，再自己发送。', copied: '已经在电脑上复制了。', first: '没有改动。它已在电脑上：请先在那个画面下滑拿掉，再说一次。',
    check: (list) => `请核对，这不是你说的：${list}`,
  },
};
// "Send it" on a draft: CanUEven does not send, and the model is not asked to pretend
const SEND = /^(?:(?:ok(?:ay)?|yes|yeah|now|please|just|and|can you|could you|go ahead and)[,]? )*(?:send(?: (?:that|this) one)?(?: (?:now|please))?[.!?]*$|(?:send|e-?mail|text) (?:it|this|that|(?:(?:her|him|them) )?(?:the|that|this) (?:message|reply|draft|e-?mail|text|note)|(?:her|him|them) it)(?: (?:to|off)(?: [^?]{1,40}?)?)??(?: (?:now|please|for me|tonight|today|tomorrow))*[.!?]*$)|^(?:请|請|帮我|幫我|现在|現在)?(?:把(?:它|这个|這個|信息|訊息|回复|回覆))?(?:发|發)(?:送|出去|了|一下|给.{1,8}|給.{1,8})?吧?[。！!]*$/iu;
// the whole of it calls the draft off: "don't mention the price" changes it
const NOT_THIS = /^(?:(?:no|nah|oh|ok(?:ay)?|actually|sorry)[,.! ]+)*(?:no|don'?t|do not|never ?mind|forget (?:it|that|about it)|cancel(?: (?:it|that))?|scrap (?:it|that)|leave it|don'?t (?:send|write|bother)(?: (?:it|that))?|no need|stop)(?:[, ]+(?:thanks|thank you|please|don'?t|never ?mind))*[.!]*$|^(?:(?:不|哦|啊|那)[，, ]*)*(?:算了|不用了|不要了|不写了|不发了|别写了|别发了|取消(?:吧)?)[吧啦。！!]*$/iu;
const sends = (text) => SEND.test(String(text).trim()) && deskRequest(text)?.do !== 'that';
const wordsFor = (zh) => SAY[zh ? 'zh' : 'en'];
const no = (ctx, why) => ({ ok: false, why, en: SAY.en[why], zh: ctx.script(SAY.zh[why]) });
const answered = async (r) => ({ ...r, zh: await r.zh });

// Refusals that are CanUEven's own sentences, and say what to do. Any other can repeat what the model was given.
const KNOWN = ['unreachable', 'token', 'no credit', 'no model', 'model gone'];
/** Has the model write or change a draft, and holds it. One more try when a number, a day or a month is in it that nobody
 *  said; if it stays, the glasses say so. A message that was cut off is none. accept(text): is it a change at all?
 *  Why a model server refused can repeat what it was given, which stays out of the log: only our own sentence goes on. */
async function compose(ctx, id, draft, ask, lang, accept = () => true) {
  const mine = era, held = drafts.has(id), words = [draft.to, draft.words, draft.added].filter(Boolean).join(' ');
  const once = async (more = '') => {
    let reply;
    try { reply = await ctx.write({ system: ask.system, want: ask.want + more, most: 400, asIs: true, whole: true }); } catch (e) {
      if (ctx.cancel?.aborted || KNOWN.includes(e.code) || e.held || e.status === 409) throw e;      // 409: "Your AI is ... now"
      throw Object.assign(new Error(await ctx.script(wordsFor(lang !== 'en').failed)), { code: e.code });
    }
    const read = ctx.script(readDraft(reply));
    const text = await read;
    return text.length > LONGEST_DRAFT ? '' : text;
  };
  let text = await once(), odd = invented(words, text);
  if (text && odd.length) {
    const zh = isChinese(text), again = await once(zh ? `\n\n不要写这些，他没有说过：${odd.join('、')}` : `\n\nDo not write these, the person did not say them: ${odd.join(', ')}`), left = invented(words, again);
    if (again && left.length < odd.length) { text = again; odd = left; }
  }
  if (mine !== era || (held && !drafts.has(id))) return { over: true };     // forgotten, dropped, or other settings, while it was written
  if (!text) return {};
  if (!accept(text)) return { same: true };
  hold(id, { ...draft, text, lang, odd });
  return { text, odd };
}
/** The draft as the glasses get it. */
async function draftTool(ctx, id, changed = false, note = '') {
  const d = drafts.get(id), say = wordsFor(d.lang !== 'en'), check = d.odd?.length ? await ctx.script(say.check(d.odd.join(', '))) : '';
  return { kind: 'desk', do: 'draft', id, to: d.to, text: d.text, ...(check ? { check } : {}), ...(note ? { note: await ctx.script(say[note]) } : {}), ...(changed ? { changed } : {}), ...(d.send ? { unsent: true } : {}), lang: d.lang };
}
async function showDraft(ctx, id, changed, note) {
  const tool = await draftTool(ctx, id, changed, note), say = wordsFor(tool.lang !== 'en');
  return { reply: [(tool.unsent ? say.unsent : say.draft)(tool.to), '', tool.text, ...(tool.note ? ['', tool.note] : []), ...(tool.check ? ['', tool.check] : []), '', say.how].join('\n'), tool };
}
/** Something is on the computer now: what the glasses say, and the way to take it off again. */
function there(item, ctx) {
  const say = wordsFor(ctx.zh), why = put(item);
  if (why) return { reply: say[why], still: true };
  item = texts.find((t) => t.id === item.id) ?? texts.find((t) => sameText(t, item));
  return { reply: say.there, still: true, tool: { kind: 'desk', do: 'there', id: item.id, text: item.from ? '' : item.text, lang: ctx.lang } };      // what a service said is not sent to the phone a second time: this question may have come unencrypted
}
async function write(ctx, asked, id = newId()) {
  const say = wordsFor(ctx.zh), { form, to = '', say: words = '', tone = '' } = asked, draft = { form, to, words, tone, in: asked.in ?? '', send: Boolean(asked.send) };
  const made = await compose(ctx, id, draft, askDraft(draft), ctx.lang);
  return made.text ? showDraft(ctx, id) : { reply: made.over ? say.late : say.failed };
}

/** How many texts "forget everything" would take: waiting, drafted and not put there, or still to be put back. */
export const textsHeld = () => texts.length + copied.size + [...drafts.values()].filter((d) => d.until > Date.now() && d.text && !texts.some((t) => t.draft?.text === d.text)).length;

export default {
  name: 'desk',
  quiet: true,                             // its sentences stay out of the log, also with LOG_TEXT=1
  group: 'mine',
  says: (ctx) => [
    ...(ctx.cfg?.workIq ? [] : [
    { en: 'Write a reply to Priya: ...', zh: '给小李写个回复：……', about: { en: 'Read it here, then copy it on your computer. It is not sent.', zh: '先在这里看，再到电脑上复制，不会发送。' }, like: { en: 'yes, but only from March', zh: '可以，但要从三月开始' } },
    { en: 'Put that on my computer', zh: '放到我的电脑上', command: true, about: { en: 'The last answer, ready to copy there.', zh: '把上一个回答放到电脑上，方便复制。' } },
    ]),
    { en: 'Put on my computer: ...', zh: '放到我的电脑上：……', about: { en: 'Your own words, ready to copy there.', zh: '把你自己的话放到电脑上，方便复制。' }, like: { en: 'call the plumber at nine', zh: '九点给水管工打电话' } },
  ],
  /** On the display a draft comes first: "shorter" is about it, not about an older answer. */
  onDisplay: (text, ctx) => (onDraft(ctx?.about) && NOT_THIS.test(String(text ?? '').trim())) || (onPut(ctx?.about) && (draftChange(text)?.how ?? 'words') !== 'words') || (onDraft(ctx?.about) && (Boolean(draftChange(text)) || sends(text) || deskRequest(text)?.do === 'that')) || Boolean(ctx?.maker?.answering?.() && deskRequest(text)),
  match(text, ctx) {
    if (sends(text) && (onDraft(ctx?.about) || ctx.before?.desk || texts.length)) return { do: 'send', id: onDraft(ctx?.about) ? ctx.about.id : '' };      // right after a text for the computer too
    if (onDraft(ctx?.about) && NOT_THIS.test(String(text ?? '').trim())) return { do: 'leave' };     // no words for the draft
    if (onPut(ctx?.about) && (draftChange(text)?.how ?? 'words') !== 'words') return { do: 'first' };
    const change = onDraft(ctx?.about) ? draftChange(text) : null;
    if (change) return { do: 'change', id: ctx.about.id, ...change };
    const asked = deskRequest(text);
    return sentElsewhere(asked, ctx) ? null : asked;
  },
  async run(asked, ctx) {
    const say = wordsFor(ctx.zh), workIq = Boolean(ctx.cfg?.workIq);
    if (asked.do === 'leave') return { reply: say.kept, leave: true };
    if (asked.do === 'own') return asked.text ? there({ id: newId(), kind: 'own', text: asked.text }, ctx) : { reply: say.own, still: true };
    if (workIq) return { reply: asked.send ? `${say.notSent}\n${say.workIq}` : say.workIq, still: true };
    if (asked.do === 'first') return { reply: say.first, still: true };
    if (asked.do === 'send') return draftOf(asked.id) ? showDraft(ctx, asked.id, false, 'send') : { reply: say.sendNot, still: true };
    if (asked.do === 'that') {
      const id = onDraft(ctx.about) ? ctx.about.id : ctx.before?.draft, d = draftOf(id);
      if (d?.text) return there({ id, kind: 'draft', text: d.text, to: d.to, draft: d }, ctx);
      const last = ctx.before;                                          // the answer that is there (deskBefore)
      return last?.text ? there({ id: newId(), kind: 'answer', text: last.text, from: last.from ?? '' }, ctx) : { reply: sideOf(ctx.turn) === 'pc' ? say.noneHere : say.none, still: true };      // the same words whether the glasses have one or not: who sits here is not told
    }
    if (asked.do === 'change') {
      const d = draftOf(asked.id);
      if (!d) return { reply: say.late };
      const draft = { ...d, ...(asked.how === 'words' ? { added: [d.added, asked.words].filter(Boolean).join(' ') } : {}) };
      const changes = (text) => text !== d.text && (asked.how !== 'shorter' || text.length < d.text.length);
      const made = await compose(ctx, asked.id, draft, askChange({ how: asked.how, said: asked.words, draft }), d.lang, changes);
      if (made.over) return { reply: [...copied.values()].some((c) => c.item.id === asked.id) ? say.copied : say.late };
      if (made.same) return showDraft(ctx, asked.id, false, 'same');
      return made.text ? showDraft(ctx, asked.id, true) : { reply: say.failed };
    }
    if (asked.say) return write(ctx, asked);
    const id = hold(newId(), { form: asked.form, to: asked.to ?? '', tone: asked.tone ?? '', in: asked.in ?? '', send: Boolean(asked.send), words: '', text: '', lang: ctx.lang, turn: ctx.turn });
    return { reply: `${say.askWhat(asked.to)}\n${say.hint(asked.to)}`, tool: { kind: 'desk', do: 'ask', id, to: asked.to ?? '', lang: ctx.lang } };
  },
  phone: {
    /** The answer to "What should it say?": the words, as they were heard or typed. */
    'POST desk-write': async (ctx, { body }) => {
      const d = draftOf(body?.id), words = String(body?.text ?? '').trim().slice(0, LONGEST), zh = d ? d.lang !== 'en' : isChinese(words), say = wordsFor(zh);
      if (d && NOT_THIS.test(words)) return { why: 'late', reply: await ctx.script(say.kept) };         // "never mind" is no message
      if (!d || !words || ctx.cfg?.workIq) { const why = !d || !words ? 'late' : 'workIq'; return { why, reply: await ctx.script(say[why]) }; }
      const draft = { ...d, words }, made = await compose(ctx, String(body.id), draft, askDraft(draft), d.lang);
      if (!made.text) { const why = made.over ? 'late' : 'failed'; return { why, reply: await ctx.script(say[why]) }; }
      seen[sideOf(d.turn)] = { draft: String(body.id), desk: true };
      return { tool: await draftTool(ctx, String(body.id)) };
    },
    /** The tap on a draft. The page only names it: the words are the ones held here. */
    'POST desk-put': async (ctx, { body }) => {
      const id = String(body?.id ?? ''), d = draftOf(id);
      if ([...copied.values()].some((c) => c.item.id === id)) return answered(no(ctx, 'gone'));
      if (has(id) && !d?.text) return { ok: true };
      if (!d?.text || ctx.cfg?.workIq) return answered(no(ctx, d?.text ? 'workIq' : 'late'));
      const why = put({ id, kind: 'draft', text: d.text, to: d.to, draft: d });
      return why ? answered(no(ctx, why)) : { ok: true };
    },
    /** Off the computer again, after a tap or a sentence that was a mistake. A draft stays one. */
    'POST desk-off': async (ctx, { body }) => {
      const id = String(body?.id ?? ''), item = texts.find((t) => t.id === id);
      if (!item) return offed.includes(id) ? { ok: true } : answered(no(ctx, 'gone'));
      texts = texts.filter((t) => t !== item);
      offed = [...offed, id].slice(-MOST_DRAFTS);
      if (item.draft) hold(id, { ...item.draft, text: item.text });        // it is a draft again, however long it waited
      return { ok: true };
    },
    'POST desk-drop': (ctx, { body }) => {
      const id = String(body?.id ?? '');
      drafts.delete(id);
      texts = texts.filter((t) => t.id !== id);                            // the answer to the tap can have been lost
      return { ok: true };
    },
  },
  pc: {
    /** The card on Home: the newest first. */
    'POST desk': () => ({ texts: texts.map(({ shown: id, at, text, kind, to, from }) => ({ id, at, text, kind, to, from })).reverse(), backMs: BACK_MS }),
    /** It was copied, or is not wanted: gone from the card now, and for good when the time for "Put it back" is over. */
    'POST desk-copied': (ctx, { body }) => {
      const id = String(body?.id ?? ''), item = texts.find((t) => t.shown === id);
      if (!item) return { ok: copied.has(id) };
      texts = texts.filter((t) => t !== item);
      const timer = setTimeout(() => copied.delete(id), BACK_MS); timer.unref?.();
      copied.set(id, { item, timer });
      drafts.delete(item.id);
      return { ok: true };
    },
    'POST desk-back': (ctx, { body }) => {
      const id = String(body?.id ?? ''), item = copied.get(id)?.item;
      if (!item) return { ok: texts.some((t) => t.shown === id) };
      if (texts.length >= MOST) return { ok: false, why: 'full' };          // still to be had until the time is over
      dropCopied(id);
      texts = [...texts, item].sort((a, b) => a.at - b.at);
      return { ok: true };
    },
  },
  held(ctx, why) {
    const n = texts.length, draft = [...drafts.values()].some((d) => d.until > Date.now() && d.text && !texts.some((t) => t.draft?.text === d.text)), back = copied.size;
    if (!(n || draft || back) || why === 'new') return null;
    const en = [n ? `${n === 1 ? 'a text' : `${n} texts`} for you to copy on the computer` : '', draft ? 'a draft you have not put there' : '', back ? `${back === 1 ? 'a copied text' : `${back} copied texts`} you can still put back` : ''].filter(Boolean).join(', ');
    const zh = [n ? `${n} 段等你在电脑上复制的文字` : '', draft ? '一份还没放上去的草稿' : '', back ? `${back} 段还可以放回来的文字` : ''].filter(Boolean).join('，');
    const all = n + back + (draft ? 1 : 0);
    return { memory: true, en: `In memory: ${en}.`, zh: `内存里：${zh}。`, gone: { en: all === 1 ? 'The text for the computer is gone.' : `The ${all} texts for the computer are gone.`, zh: `给电脑的 ${all} 段文字没有了。` } };
  },
  /** The texts outlive the conversation: only "forget everything" takes them. A draft goes with another model or a new conversation. */
  forget(why) {
    seen = { glasses: null, pc: null };
    if (why === 'idle') return;
    era++;
    drafts.clear(); sweep();
    if (why !== 'everything') return;
    texts = []; offed = [];
    for (const id of [...copied.keys()]) dropCopied(id);
  },
};
