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
import { isChinese, hasSpeech, cleanTranscript, plainSaveError, readText, writeText, removeFile } from '../lib.mjs';
import { pointLines } from '../glasses/stage-follow.js';

export const MOST_TEXT = 100_000;          // characters: an hour and a half of speaking
const MOST_TALKS = 200, LONGEST_TITLE = 60, LONGEST_TALK = 600;            // talks, characters, minutes
const MOST_SOUND = 32_000 * 31;            // bytes: 30 seconds and a little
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
  if (!text.trim() || text.length > MOST_TEXT + 1) return null;
  return { title: oneLine(of('Title'), LONGEST_TITLE) || 'Talk', kind: of('Kind') === 'script' ? 'script' : 'points', minutes: Math.min(LONGEST_TALK, Math.max(0, Math.round(Number(of('Minutes'))) || 0)), text: text.replace(/\n$/, '') };
}
function talkOf(ctx, id, tries = 0) {
  const at = fileOf(ctx, id);
  let file;
  try { file = readText(at, tries); } catch (e) {
    if (e.code === 'ENOENT') throw refuse('That talk is not there any more.', 404);
    throw refuse(`The file with this talk cannot be opened: ${at}. Close other programs that use it, then try again.`, 500);
  }
  const talk = readTalk(file);
  if (!talk) throw refuse('That talk is empty or its file was changed. Write it again on My things.', 404);
  return { id, ...talk };
}
/** All talks, the last one written first. bad: with the files that cannot be read as a talk too, so
 *  that everything in the folder can be seen, and deleted, on My things. */
function allTalks(ctx, bad = false) {
  let names = [];
  try { names = fs.readdirSync(folderOf(ctx)); } catch (e) {               // ENOENT: nothing kept yet
    if (e.code !== 'ENOENT') throw refuse(`The folder with your talks cannot be opened: ${folderOf(ctx)}. Close other programs that use it, then try again.`, 500);
  }
  return names.filter((n) => /^[a-f0-9]{12}\.txt$/.test(n)).flatMap((n) => {
    const id = n.slice(0, -4);
    try { return [{ ...talkOf(ctx, id), at: fs.statSync(path.join(folderOf(ctx), n)).mtimeMs }]; } catch (e) { return bad && !(e.status === 404 && !fs.existsSync(path.join(folderOf(ctx), n))) ? [{ id, title: n, bad: true, at: 0 }] : []; }
  }).sort((a, b) => b.at - a.at);
}
/** Half-written files of a stop in the middle of saving; the talk itself is as it was before. */
function clearHalves(ctx) {
  try { for (const n of fs.readdirSync(folderOf(ctx))) if (/^[a-f0-9]{12}\.txt\.new$/.test(n)) fs.rmSync(path.join(folderOf(ctx), n), { force: true }); } catch { /* nothing kept yet */ }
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
  if (kind === 'points' && !pointLines(text).length) throw refuse('Write at least one point first.');
  const title = oneLine(body.title, LONGEST_TITLE) || oneLine(text.split('\n')[0].replace(/^[-*•]\s*/, '').split('|')[0], 40) || 'Talk';
  if (body.id) {
    const now = talkOf(ctx, body.id, 5), mark = (x) => JSON.stringify([x?.title, x?.kind, x?.minutes, x?.text]);   // it was deleted in another window meanwhile: say so
    // was: the talk as the form got it. Changed since, and not to these very words: nothing is written over it
    if (body.was && mark(now) !== mark(body.was) && mark(now) !== mark({ title, kind, minutes: Math.round(wanted), text })) return { changed: true, now };
  }
  else if (allTalks(ctx).length >= MOST_TALKS) throw refuse(`There are ${MOST_TALKS} talks already. Delete one first.`);
  const id = body.id || crypto.randomBytes(6).toString('hex'), file = fileOf(ctx, id);
  try { writeText(file, writeTalk({ title, kind, minutes: Math.round(wanted), text })); }   // never half a talk, also when the computer stops now
  catch (e) { throw refuse(plainSaveError(e, folderOf(ctx)), 500); }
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
// answer waits until there is. It is over only when a page says that the glasses show it: a page
// without glasses shows it too, and it still waits for one with them.
let sent = null, waiting = [];             // sent: { id, tool, at, shown }
// The same open question also brings what another feature has for the page (along.mjs), so that there is no second one.
// besides(ctx, query) answers a function that says what is new for this page: an object, or null.
const guests = [];
export const bringBesides = (besides) => { guests.push(besides); };
/** There may be something new: each open question looks, and one that has nothing stays open. */
export const wakeWaiting = () => { for (const answer of [...waiting]) answer(true); };
const stillSent = () => { if (sent && !sent.shown && Date.now() - sent.at > SENT_FOR_MS) sent = null; return sent && !sent.shown ? { id: sent.id, tool: sent.tool } : null; };
function sendOut(tool) {
  sent = { id: crypto.randomBytes(6).toString('hex'), tool, at: Date.now(), shown: false };
  setTimeout(stillSent, SENT_FOR_MS + 1000).unref();                       // forgotten, also when nobody asks again
  wakeWaiting();
  return { id: sent.id };
}

// ---- what is said ----------------------------------------------------------------------
const NOUN = '(?:talk|speech|presentation|script)', DO = '(?:start|open|begin|show(?: me)?|bring up)', PRACTISE = '(?:rehearse|practi[sc]e|run through)';
const tidy = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/^[\s,.:：，。;"“”]+|[\s,.!?:：，。！？;"“”]+$/gu, '').trim();
/** { do: 'open' | 'list' | 'goOn', rehearse, name, sure }, or null for an ordinary question. sure: it is
 *  about the person's own talks; without it the sentence counts only if a talk has that name. */
export function stageRequest(text) {
  const whole = tidy(text);
  if (!whole || whole.length > 160) return null;
  const s = whole.replace(/^(?:(?:hey|ok|okay|please|can you|could you|would you|will you|i want to|i'd like to|let me|let's|now)[\s,]+)*/i, '').replace(/[\s,]+(?:please|now)$/i, '');
  if (new RegExp(`^(?:go on with|continue|resume|go back to|carry on with) my talk$`, 'i').test(s)) return { do: 'goOn' };
  if (new RegExp(`^(?:show|list|open)(?: me)?(?: all)? my ${NOUN}(?:e?s)$`, 'i').test(s) || /^(?:what|which) (?:talks|speeches) do i have$/i.test(s)) return { do: 'list', sure: /^(?:show|list|open)/i.test(s) };
  let m = s.match(new RegExp(`^(${DO}|${PRACTISE}) my ${NOUN}(?:[\\s,]+(?:about|on|called|named)\\s+(.+))?$`, 'i'));
  if (m) return { do: 'open', rehearse: new RegExp(PRACTISE, 'i').test(m[1]), name: tidy(m[2]), sure: !m[2] || new RegExp(`^(?:open|${PRACTISE})$`, 'i').test(m[1]) };
  m = s.match(new RegExp(`^(${DO}|${PRACTISE}) (?:my|the) (.{1,60}?) ${NOUN}$`, 'i')) ?? s.match(new RegExp(`^(${DO}|${PRACTISE}) the ${NOUN}[\\s,]+(?:about|on|called|named)\\s+(.+)$`, 'i'));
  if (m) return { do: 'open', rehearse: new RegExp(PRACTISE, 'i').test(m[1]), name: tidy(m[2]), sure: false };
  const zh = whole.replace(/^(?:请|請|帮我|幫我|我要|我想|现在|現在)+/u, '').replace(/(?:吧|一下)+$/u, ''), ZH_NOUN = '(?:演讲稿?|演講稿?|讲稿|講稿|发言稿?|發言稿?)', ZH_DO = '(开始|開始|打开|打開|显示|顯示|排练|排練|练习|練習|练|練)';
  if (new RegExp(`^(?:继续|繼續|回到)我的(?:演讲|演講)$`, 'u').test(zh)) return { do: 'goOn' };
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
  group: 'people',
  says: [
    { en: 'Open my talk', zh: '打开我的演讲', command: true, about: { en: 'Your points tick themselves off as you say them.', zh: '说到哪一点，哪一点就自动打勾。' } },
    { en: 'Rehearse my talk', zh: '排练我的演讲', command: true, about: { en: 'Ends with what you left out, and how fast you spoke.', zh: '最后告诉你漏了什么，说得多快。' } },
    { en: 'Continue my talk', zh: '继续我的演讲', command: true, about: { en: 'Back to a talk you paused.', zh: '回到暂停的演讲。' } },
  ],
  held(ctx) {
    let n = 0, shut = false; try { n = allTalks(ctx, true).length; } catch { shut = true; }
    const on = stillSent();
    const en = [shut && 'talks on disk; their folder cannot be opened: see My things', n && `${n} ${n === 1 ? 'talk' : 'talks'} on disk, to delete under My things`, on && 'a text sent to the glasses, in memory for ten minutes at most'].filter(Boolean).join('; ');
    const zh = [shut && '存着演讲，但文件夹无法打开，请看“我的内容”', n && `存着 ${n} 个演讲，可在“我的内容”里删除`, on && '暂存着一段发给眼镜的文字，最多留十分钟'].filter(Boolean).join('；');
    return en ? { en: `From the computer: ${en}.`, zh: `来自电脑：${zh}。`, ...(n ? { few: { en: `${n} ${n === 1 ? 'talk' : 'talks'}`, zh: `${n} 个演讲`, at: 'My things' } } : {}) } : null;
  },
  async match(text, ctx) {
    const asked = stageRequest(text);
    if (!asked || asked.do === 'goOn') return asked;
    let talks;                                                             // a folder that cannot be opened must not stand in the way of ordinary questions
    try { talks = allTalks(ctx); } catch (e) { return asked.sure ? { ...asked, talks: [], problem: e } : null; }
    if (!asked.name) return asked.sure || talks.length ? { ...asked, talks } : null;
    // compared in both ways of writing Chinese: a title typed in one, a name heard in the other
    const inOne = await Promise.all(talks.map(async (t) => ({ ...t, title: await ctx.script(t.title) })));
    const ids = new Set([...named(talks, asked.name), ...named(inOne, await ctx.script(asked.name))].map((t) => t.id));
    if (!ids.size && !asked.sure) return null;                              // "show me the best man speech" is a question
    return { ...asked, talks: ids.size ? talks.filter((t) => ids.has(t.id)) : talks, missed: !ids.size };
  },
  async run(asked, ctx) {
    const { zh } = ctx, say = (en, cn) => (zh ? cn : en);
    if (asked.do === 'goOn') return { reply: say('(Opens on the glasses.)', '（在眼镜上打开）'), tool: { kind: 'stage', do: 'goOn' } };
    if (asked.problem) throw asked.problem;
    const { talks } = asked;
    if (!talks.length && allTalks(ctx, true).length) return { reply: say('Your talk on the computer cannot be read. Look under Talks on My things there.', '电脑上的演讲无法读取。请在那里的“我的内容”里看“演讲”。') };
    if (!talks.length) return { reply: say('There are no talks yet. In CanUEven on the computer, open My things, then Talks, and write your points or paste a script.', '还没有演讲。请在电脑上的 CanUEven 里打开“我的内容”，在“演讲”里写下要点或贴上讲稿。') };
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
      if (body.length > MOST_SOUND) throw refuse('That is more than 30 seconds of sound.', 413);
      if (!hasSpeech(body).speech) return { text: '' };
      const languages = ctx.cfg.languages ?? [], others = languages.filter((l) => l !== 'zh');
      // the room is heard too: never by a speech program set up with STT_CMD
      return { text: cleanTranscript((await ctx.hear(body, query.get('lang') === 'zh' ? ['zh'] : others.length ? others : languages, { others: true, zh: ctx.zh })).text) };
    },
    'GET stage-wait': async (ctx, { query }) => {
      const looks = guests.map((besides) => besides(ctx, query));
      const news = () => { const got = [stillSent(), ...looks.map((look) => look())].filter(Boolean); return got.length ? Object.assign({}, ...got) : null; };
      return news() ?? new Promise((resolve) => {
        const answer = (onlyNews = false) => {
          const got = news();
          if (!got && onlyNews) return;
          clearTimeout(over); waiting = waiting.filter((w) => w !== answer); resolve(got ?? {});
        };
        const over = setTimeout(answer, WAIT_MS);
        over.unref();
        waiting.push(answer);
      });
    },
    'POST stage-got': async (ctx, { body }) => { if (sent && body?.id === sent.id) Object.assign(sent, body.glasses === false ? { page: true } : { shown: true, tool: null }); return {}; },
  },
  pc: {
    'GET stage-talks': async (ctx) => { clearHalves(ctx); return { talks: allTalks(ctx, true) }; },
    'POST stage-save': async (ctx, { body }) => save(ctx, body),
    'POST stage-delete': async (ctx, { body }) => { const file = fileOf(ctx, body?.id); removeFile(file); removeFile(`${file}.new`); return {}; },
    /** { id }: that talk, or { title, text }: only this text, as pages. */
    'POST stage-send': async (ctx, { body }) => {
      if (body?.id) { const talk = await forGlasses(ctx, talkOf(ctx, body.id)); return sendOut({ kind: 'stage', do: 'open', talk, lang: languageOf(ctx, talk.text) }); }
      const text = textFrom(body), lang = languageOf(ctx, text);
      return sendOut({ kind: 'stage', do: 'text', title: oneLine(body.title, LONGEST_TITLE) || (lang === 'en' ? 'From the computer' : lang === 'zh' ? '来自电脑' : '來自電腦'), text, lang });
    },
    'GET stage-sent': async (ctx, { query }) => { stillSent(); return { state: !sent || sent.id !== query.get('id') ? 'gone' : sent.shown ? 'shown' : sent.page ? 'page' : 'waiting' }; },
    'POST stage-unsend': async (ctx, { body }) => { if (sent && !sent.shown && body?.id === sent.id) sent = null; return {}; },
  },
};
