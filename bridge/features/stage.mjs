// Speaking without notes: talks (points or a script) that the owner writes on My things and opens on
// the glasses, and "Send to glasses", which shows any pasted text there as pages. What a talk does
// on the display is in glasses/stage.js.
//
// No model has a part in this. The sound of a talk is turned into words on this computer, the words
// go back to the page that compares them with the talk, and neither is kept or logged. A talk is a
// plain text file in the folder "talks" of ctx.folder. A text that is only sent is never written down.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { isChinese } from '../lib.mjs';

export const MOST_TEXT = 100_000;          // characters: an hour and a half of speaking
const MOST_TALKS = 200, LONGEST_TITLE = 60, LONGEST_TALK = 600;            // talks, characters, minutes
const WAIT_MS = 25_000;                    // how long the page's question "is there something for me?" stays open
const SENT_FOR_MS = 10 * 60_000;           // a text that no glasses fetched is forgotten after this
const refuse = (message, status = 400) => Object.assign(new Error(message), { status });

// ---- the talks, a file each ------------------------------------------------------------
const folderOf = (ctx) => path.join(ctx.folder, 'talks');
const fileOf = (ctx, id) => {
  if (!/^[a-f0-9]{12}$/.test(String(id))) throw refuse('That talk is not there any more.', 404);
  return path.join(folderOf(ctx), `${id}.txt`);
};
const oneLine = (s, most) => [...String(s ?? '').replace(/\s+/g, ' ').trim()].slice(0, most).join('');

/** "Title: ...", "Kind: points", "Minutes: 10", an empty line, and the text. */
export const writeTalk = ({ title, kind, minutes, text }) => `Title: ${title}\nKind: ${kind}\nMinutes: ${minutes}\n\n${text}\n`;
export function readTalk(file) {
  const [, head = '', text = ''] = file.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').match(/^((?:(?:Title|Kind|Minutes):.*\n)+)\n?([\s\S]*)$/) ?? [];
  const of = (name) => head.match(new RegExp(`^${name}:[ \\t]*(.*)$`, 'm'))?.[1].trim() ?? '';
  if (!text.trim()) return null;
  return { title: oneLine(of('Title'), LONGEST_TITLE) || 'Talk', kind: of('Kind') === 'script' ? 'script' : 'points', minutes: Math.min(LONGEST_TALK, Math.max(0, Math.round(Number(of('Minutes'))) || 0)), text: text.replace(/\n$/, '') };
}
function talkOf(ctx, id) {
  let file;
  try { file = fs.readFileSync(fileOf(ctx, id), 'utf8'); } catch { throw refuse('That talk is not there any more.', 404); }
  const talk = readTalk(file);
  if (!talk) throw refuse('That talk is empty or its file was changed. Write it again on My things.', 404);
  return { id, ...talk };
}
/** All talks, the last one written first. */
function allTalks(ctx) {
  let names = [];
  try { names = fs.readdirSync(folderOf(ctx)); } catch { /* nothing kept yet */ }
  return names.filter((n) => /^[a-f0-9]{12}\.txt$/.test(n)).flatMap((n) => {
    try { return [{ ...talkOf(ctx, n.slice(0, -4)), at: fs.statSync(path.join(folderOf(ctx), n)).mtimeMs }]; } catch { return []; }
  }).sort((a, b) => b.at - a.at);
}
function textFrom(body) {
  const text = String(body?.text ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\t/g, ' ').replace(/^\n+|\s+$/g, '');
  if (!text) throw refuse('There is no text yet. Write or paste it first.');
  if (text.length > MOST_TEXT) throw refuse(`That text is too long. At most ${MOST_TEXT.toLocaleString('en')} characters fit.`);
  return text;
}
function save(ctx, body) {
  const text = textFrom(body), kind = body.kind === 'script' ? 'script' : 'points', wanted = Number(body.minutes || 0);
  if (!Number.isFinite(wanted) || wanted < 0 || wanted > LONGEST_TALK) throw refuse(`Minutes can be 0 to ${LONGEST_TALK}. Leave it empty to count up.`);
  const title = oneLine(body.title, LONGEST_TITLE) || oneLine(text.split('\n')[0].replace(/^[-*•]\s*/, '').split('|')[0], 40) || 'Talk';
  if (body.id) talkOf(ctx, body.id);                                       // it was deleted in another window meanwhile: say so
  else if (allTalks(ctx).length >= MOST_TALKS) throw refuse(`There are ${MOST_TALKS} talks already. Delete one first.`);
  const id = body.id || crypto.randomBytes(6).toString('hex'), file = fileOf(ctx, id);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(`${file}.new`, writeTalk({ title, kind, minutes: Math.round(wanted), text }), { mode: 0o600 });
  fs.renameSync(`${file}.new`, file);                                      // never half a talk, also when the computer stops now
  return { id, title };
}

/** A talk as the page gets it. heardAs: the same text in the Chinese characters that speech comes back in. */
async function forGlasses(ctx, { id, title, kind, minutes, text }) {
  const heardAs = /[\u3400-\u9fff]/.test(text) ? await ctx.script(text) : text;
  return { id, title, kind, minutes, text, ...(heardAs !== text && heardAs.length === text.length ? { heardAs } : {}) };
}
const languageOf = (ctx, text) => (isChinese(text.slice(0, 2000)) ? (ctx.cfg?.chinese === 'traditional' ? 'zh-Hant' : 'zh') : 'en');

// ---- on its way to the glasses ---------------------------------------------------------
// One thing at a time, in memory. The page on the phone asks "is there something for me?", and the
// answer waits until there is. It is over only when the page says that the glasses show it.
let sent = null, waiting = [];             // sent: { id, tool, at, shown }
const stillSent = () => { if (sent && !sent.shown && Date.now() - sent.at > SENT_FOR_MS) sent = null; return sent && !sent.shown ? { id: sent.id, tool: sent.tool } : null; };
function sendOut(tool) {
  sent = { id: crypto.randomBytes(6).toString('hex'), tool, at: Date.now(), shown: false };
  setTimeout(stillSent, SENT_FOR_MS + 1000).unref();                       // forgotten, also when nobody asks again
  for (const answer of waiting.splice(0)) answer();
  return { id: sent.id };
}

// ---- what is said ----------------------------------------------------------------------
const NOUN = '(?:talk|speech|presentation|script)', DO = '(?:start|open|begin|show(?: me)?|give|run|bring up|get)', PRACTISE = '(?:rehearse|practi[sc]e|run through)';
const tidy = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/^[\s,.:：，。;"“”]+|[\s,.!?:：，。！？;"“”]+$/gu, '').trim();
/** { do: 'open' | 'list' | 'goOn', rehearse, name, sure }, or null for an ordinary question. sure: it is
 *  about the person's own talks; without it the sentence counts only if a talk has that name. */
export function stageRequest(text) {
  const whole = tidy(text);
  if (!whole || whole.length > 160) return null;
  const s = whole.replace(/^(?:(?:hey|ok|okay|please|can you|could you|would you|will you|i want to|i'd like to|let me|let's|now)[\s,]+)*/i, '').replace(/[\s,]+(?:please|now)$/i, '');
  if (new RegExp(`^(?:go on with|continue|resume|go back to|carry on with) my ${NOUN}$`, 'i').test(s)) return { do: 'goOn' };
  if (new RegExp(`^(?:(?:show|list|open)(?: me)?(?: all)? my|what|which) ${NOUN}(?:e?s)(?: do i have| are there)?$`, 'i').test(s)) return { do: 'list', sure: true };
  let m = s.match(new RegExp(`^(${DO}|${PRACTISE}) my ${NOUN}(?:[\\s,]+(?:about|on|called|named)\\s+(.+))?$`, 'i'));
  if (m) return { do: 'open', rehearse: new RegExp(PRACTISE, 'i').test(m[1]), name: tidy(m[2]), sure: true };
  m = s.match(new RegExp(`^(${DO}|${PRACTISE}) (?:my|the) (.{1,60}?) ${NOUN}$`, 'i')) ?? s.match(new RegExp(`^(${DO}|${PRACTISE}) the ${NOUN}[\\s,]+(?:about|on|called|named)\\s+(.+)$`, 'i'));
  if (m) return { do: 'open', rehearse: new RegExp(PRACTISE, 'i').test(m[1]), name: tidy(m[2]), sure: false };
  const zh = whole.replace(/^(?:请|請|帮我|幫我|我要|我想|现在|現在)+/u, '').replace(/(?:吧|一下)+$/u, ''), ZH_NOUN = '(?:演讲稿?|演講稿?|讲稿|講稿|发言稿?|發言稿?)', ZH_DO = '(开始|開始|打开|打開|显示|顯示|排练|排練|练习|練習|练|練)';
  if (new RegExp(`^(?:继续|繼續|回到)我的${ZH_NOUN}$`, 'u').test(zh)) return { do: 'goOn' };
  if (new RegExp(`^(?:我有(?:哪些|什么|什麼)|(?:列出|显示|顯示)我(?:的)?所有的?)${ZH_NOUN}$`, 'u').test(zh)) return { do: 'list', sure: true };
  m = zh.match(new RegExp(`^${ZH_DO}(我的)?(?:(?:关于|關於)?(.{1,30}?)的?)?${ZH_NOUN}$`, 'u'));
  if (m && (m[2] || m[3])) return { do: 'open', rehearse: /练|練/.test(m[1]), name: tidy(m[3]), sure: Boolean(m[2]) && !m[3] };
  return null;
}

/** The talks a name can mean: every word of it is in the title (or half of the characters, in Chinese). */
export function named(talks, name) {
  const plain = (s) => s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const want = plain(name).split(' ').filter((w) => !['the', 'a', 'an', 'my', 'talk', 'speech'].includes(w));
  if (!want.length) return [];
  const exact = talks.filter((t) => plain(t.title) === want.join(' '));
  if (exact.length) return exact;
  return talks.filter((t) => { const title = plain(t.title), words = title.split(' '); return want.every((w) => (/[\u3400-\u9fff]/.test(w) ? title.includes(w) : words.some((x) => x === w || (w.length > 4 && (x.startsWith(w) || w.startsWith(x)) && x.length > 4)))); });
}

export default {
  name: 'stage',
  async match(text, ctx) {
    const asked = stageRequest(text);
    if (!asked || asked.do === 'goOn') return asked;
    const talks = allTalks(ctx);
    if (!asked.name) return { ...asked, talks };
    // compared in both ways of writing Chinese: a title typed in one, a name heard in the other
    const inOne = await Promise.all(talks.map(async (t) => ({ ...t, title: await ctx.script(t.title) })));
    const ids = new Set([...named(talks, asked.name), ...named(inOne, await ctx.script(asked.name))].map((t) => t.id));
    if (!ids.size && !asked.sure) return null;                              // "show me the best man speech" is a question
    return { ...asked, talks: ids.size ? talks.filter((t) => ids.has(t.id)) : talks, missed: !ids.size };
  },
  async run(asked, ctx) {
    const { zh } = ctx, say = (en, cn) => (zh ? cn : en);
    if (asked.do === 'goOn') return { reply: say('(Opens on the glasses.)', '（在眼镜上打开）'), tool: { kind: 'stage', do: 'goOn' } };
    const { talks } = asked;
    if (!talks.length) return { reply: say('There are no talks yet. In CanUEven on the computer, open My things, then Talks, and write your points or paste a script.', '还没有演讲。请在电脑上的 CanUEven 里打开“My things”，在“Talks”里写下要点或贴上讲稿。') };
    if (talks.length === 1 && asked.do === 'open' && !asked.missed) {
      const talk = await forGlasses(ctx, talks[0]);
      return { reply: `${talk.title}\n${talk.text}`, tool: { kind: 'stage', do: 'open', rehearse: asked.rehearse, talk } };
    }
    return { reply: `${say('Your talks:', '你的演讲：')}\n${talks.map((t) => `- ${t.title}`).join('\n')}`, tool: { kind: 'stage', do: 'talks', rehearse: Boolean(asked.rehearse), talks: talks.map(({ id, title }) => ({ id, title })) } };
  },
  phone: {
    'GET stage-talk': async (ctx, { query }) => ({ talk: await forGlasses(ctx, talkOf(ctx, query.get('id'))) }),
    /** The words in a piece of a talk. They go back to the page and nowhere else. */
    'POST stage-hear': async (ctx, { query, body }) => {
      if (!Buffer.isBuffer(body)) throw refuse('Send sound.', 415);
      const languages = ctx.cfg.languages ?? [];
      return { text: await ctx.hear(body, query.get('lang') === 'zh' ? ['zh'] : languages.length > 1 ? languages.filter((l) => l !== 'zh') : languages) };
    },
    'GET stage-wait': async () => stillSent() ?? new Promise((resolve) => {
      const answer = () => { clearTimeout(over); waiting = waiting.filter((w) => w !== answer); resolve(stillSent() ?? {}); };
      const over = setTimeout(answer, WAIT_MS);
      over.unref();
      waiting.push(answer);
    }),
    'POST stage-got': async (ctx, { body }) => { if (sent && body?.id === sent.id) Object.assign(sent, { shown: true, tool: null }); return {}; },
  },
  pc: {
    'GET stage-talks': async (ctx) => ({ talks: allTalks(ctx), folder: folderOf(ctx) }),
    'POST stage-save': async (ctx, { body }) => save(ctx, body),
    'POST stage-delete': async (ctx, { body }) => { const file = fileOf(ctx, body?.id); fs.rmSync(file, { force: true }); fs.rmSync(`${file}.new`, { force: true }); return {}; },
    /** { id }: that talk, or { title, text }: only this text, as pages. */
    'POST stage-send': async (ctx, { body }) => {
      if (body?.id) { const talk = await forGlasses(ctx, talkOf(ctx, body.id)); return sendOut({ kind: 'stage', do: 'open', talk, lang: languageOf(ctx, talk.text) }); }
      const text = textFrom(body), lang = languageOf(ctx, text);
      return sendOut({ kind: 'stage', do: 'text', title: oneLine(body.title, LONGEST_TITLE) || (lang === 'en' ? 'From the computer' : lang === 'zh' ? '来自电脑' : '來自電腦'), text, lang });
    },
    'GET stage-sent': async (ctx, { query }) => { stillSent(); return { state: !sent || sent.id !== query.get('id') ? 'gone' : sent.shown ? 'shown' : 'waiting' }; },
    'POST stage-unsend': async (ctx, { body }) => { if (sent && !sent.shown && body?.id === sent.id) sent = null; return {}; },
  },
};
