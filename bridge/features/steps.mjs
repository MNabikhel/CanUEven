// "Walk me through changing a tyre", "How do I make pancakes, step by step?": the steps come to the
// glasses one at a time (glasses/steps.js). Also a focus session and a breathing exercise, which
// need no model.
//
// The model writes the steps as plain lines. The first one is shown as soon as it is there: the
// page then fetches the others while the model goes on ("do/steps-more"). A question asked while
// a step is on the display comes with that step (ctx.about) and is answered about it; that part,
// aboutStep, is the last feature in features/index.mjs, so that "set a timer" still sets a timer.
import { touchRequest } from './touch.mjs';
import { photoRequest, forgetsNow } from './photo.mjs';
import { spokenAgain } from '../answers.mjs';
import { randomUUID } from 'node:crypto';
import { isChinese, tidyForGlasses } from '../lib.mjs';
import { papersWant, modelIsHere } from './papers.mjs';
import { aroundStep, saidThere, aiStepsBegun } from './walk.mjs';
import { leadThrough, doing } from '../talk/steps.mjs';
import { BY_STEP, ZH_STEPWISE, lengthOfTime, short, tidy, bare, bareZh, settingsChanged } from './said.mjs';
import { toolOff, ownOff, offSaid } from './off.mjs';

export const MOST_STEPS = 15;
const LONGEST_STEP = 200;                  // in Latin letters; a Chinese character counts as two
const SHORTEST_TIMER = 20, LONGEST_TIMER = 4 * 3600;   // seconds: what a step offers a timer for

// ---- what was asked for ---------------------------------------------------------------
const URGENT = /\b(?:cpr|chok(?:e|ed|es|ing)|heart attack|cardiac arrest|a stroke|overdos\w*|poison\w*|seizure|unconscious|not breathing|heimlich|severe(?:ly)? bleeding|bleeding (?:badly|heavily)|recovery position|epipen|drown\w*)\b|心肺复苏|心肺復甦|急救|噎|窒息|中毒|昏迷|心脏病发|心臟病發|溺水|大出血|海姆立克/i;

export const isUrgent = (text) => URGENT.test(text);

/** What a sentence asks for, or null when it is an ordinary question.
 *    { kind: 'steps', do: 'make', topic, urgent } | { kind: 'steps', do: 'show' | 'stop' } | { ..., do: 'go', by } | { ..., do: 'go', to }
 *    { kind: 'focus', do: 'start', work, rest } (minutes) | { kind: 'focus', do: 'show' | 'stop' | 'pause' | 'resume' }
 *    { kind: 'breathe', do: 'start', pattern, breaths } | { kind: 'breathe', do: 'stop' } */
export function stepsRequest(text) {
  const whole = String(text ?? '').trim();
  if (!whole || whole.length > 400) return null;
  const asked = isChinese(whole) ? zhRequest(whole) : enRequest(whole), topic = asked ? '' : leadThrough(whole);
  return topic.length > 1 ? make(topic, whole) : asked;
}
/** The title is without what was said around it: "bleeding a radiator, I've not got long". The model gets all of it. */
const make = (topic, whole) => {
  const brief = leadThrough(whole), title = brief && (topic.includes(brief) || /[，,]/u.test(topic)) ? brief : topic;
  return { kind: 'steps', do: 'make', topic: short(title.charAt(0).toUpperCase() + title.slice(1), 100), urgent: URGENT.test(whole) };
};
const numbered = (word) => { const t = lengthOfTime(`${word} seconds`); return t && !/^(?:an?|a few|a couple of)$/i.test(word) ? t.seconds : 0; };
const ORDER = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, last: 'last' };

function enRequest(whole) {
  const s = bare(whole);
  // moving through steps
  if (/^(?:(?:show|open|bring up)(?: me)? my|(?:(?:continue|resume)(?: with)?|(?:go )?(?:back|on) (?:to|with)|carry on with)(?: the| my)?) (?:steps?|walk-?through|instructions)$/i.test(s)
    || /^(?:go )?back to the (?:stamps|stairs|stand|staff|steppes|stabs)$/i.test(s)) return { kind: 'steps', do: 'show' };
  if (/^(?:stop|close|end|quit|forget|cancel) (?:the |my )?(?:steps|walk-?through|instructions)$/i.test(s)) return { kind: 'steps', do: 'stop' };
  if (/^(?:(?:go to |show me )?(?:the )?)?next step$/i.test(s)) return { kind: 'steps', do: 'go', by: 1 };
  // "the last step" by itself is for duringSteps; "go back to the last step" is the one before
  if (/^(?:(?:go (?:back )?to |back to |show me )?(?:the )?previous|(?:go )?back to (?:the )?last) step$/i.test(s)) return { kind: 'steps', do: 'go', by: -1 };
  if (/^(?:go to |show (?:me )?|skip to |jump to )(?:the )?(?:very )?last step$/i.test(s)) return { kind: 'steps', do: 'go', to: 'last' };
  const to = s.match(/^(?:go (?:back )?to |show me |back to )?step (?:number )?([\w-]+)$/i), at = to && numbered(to[1]);
  if (at && at < 100) return { kind: 'steps', do: 'go', to: at };       // a paper of their own can have more than MOST_STEPS
  const breathing = enBreathing(s) ?? enFocus(s);
  if (breathing) return breathing;

  const stepwise = BY_STEP.test(s), plain = tidy(s.replace(BY_STEP, ' '));
  const through = plain.match(/^(?:walk|talk|guide|take|lead|coach) (?:me|us) (?:through|thru)\s+(?:the (?:process|steps) (?:of|for|to)\s+)?(.+)$/i);
  if (through) {
    const what = through[1].replace(/^how (?:to|i can|do i|i)\s+/i, '');
    if (/^(?:it|this|that|them|these|those)$/i.test(what)) return null;
    if (stepwise || what !== through[1] || /\bthe (?:process|steps) (?:of|for|to)\b/i.test(plain) || doing(what) || /\brecipe\b/i.test(what) || URGENT.test(what)) return make(what, whole);
    return null;
  }
  const guide = s.match(/^(?:(?:give|show|write|get|tell)(?: me| us)?\s+)?(?:the |a |an |some )?(?:easy |simple |clear )?step[\s-]*by[\s-]*step (?:instructions?|guide|directions|recipe|steps)\s+(?:for|to|on|of)\s+(?:how to\s+)?(.+)$/i);
  if (guide) return make(guide[1], whole);
  if (!stepwise) return null;
  const how = plain.match(/^(?:(?:show|tell|teach|give|explain)(?: to)?(?: me| us)?\s+)?how (?:do i|do you|do we|can i|can you|should i|would i|to|i can|i)\s+(.+)$/i)
    ?? plain.match(/^(?:teach|help) me (?:to\s+)?(.+)$/i) ?? plain.match(/^to\s+(.+)$/i);        // "I want" is gone already
  return how ? make(how[1], whole) : null;
}

/** Minutes of a length of time: at least one. */
const minutes = (seconds) => Math.max(1, Math.round(seconds / 60));
function focus(times) {
  const work = Math.min(180, minutes(times[0] ?? 1500)), rest = times[1] ? Math.min(60, minutes(times[1])) : work >= 45 ? 10 : 5;
  return { kind: 'focus', do: 'start', work, rest };
}
const FOCUS = '(?:focus(?: session| time| mode| block)?|pomodoro(?: session| timer)?)';
function enFocus(s) {
  const does = s.match(new RegExp(`^(stop|end|cancel|quit|finish|forget|pause|resume|continue|show|open|see)(?: me)? (?:the |my )?${FOCUS}$`, 'i'));
  if (does) return { kind: 'focus', do: { pause: 'pause', resume: 'resume', continue: 'resume', show: 'show', open: 'show', see: 'show' }[does[1].toLowerCase()] ?? 'stop' };
  if (new RegExp(`^how (?:long|much)(?: time)? (?:is )?left (?:in|on|of) (?:the |my )?${FOCUS}$`, 'i').test(s)) return { kind: 'focus', do: 'show' };
  const times = [];
  let m = s;
  for (let t = lengthOfTime(m); t && times.length < 3; t = lengthOfTime(m)) { times.push(t.seconds); m = `${m.slice(0, t.from)}~${m.slice(t.to)}`; }
  if (times.length > 2) return null;
  const REST = '(?:\\s*,?\\s*(?:with|and)\\s+(?:an?\\s+)?~(?:\\s+of)?[\\s-]*(?:breaks?|rests?|pauses?))?';
  if (new RegExp(`^(?:start|begin|do|set|run)(?: up)?(?: me)? (?:an?\\s+|at\\s+|the\\s+|my\\s+|another\\s+)?(?:~[\\s-]*)?${FOCUS}(?:\\s+(?:of|for)\\s+~)?${REST}$`, 'i').test(m)
    || new RegExp(`^(?:help me |to )?focus (?:for )?~${REST}$`, 'i').test(m) || (times.length === 1 && /^~[\s-]*(?:focus session|pomodoro)$/i.test(m)) || /^(?:pomodoro|focus session)$/i.test(m)) return focus(times);
  return null;
}

const CALM = [4, 0, 6, 0], BOX = [4, 4, 4, 4], LONG = [4, 7, 8, 0];        // seconds: in, hold, out, hold
function breathe(pattern, seconds = 120) {
  const one = pattern.reduce((a, b) => a + b);
  return { kind: 'breathe', do: 'start', pattern, breaths: Math.max(3, Math.round(Math.min(seconds, 1200) / one)) };
}
const BREATHING_ENDS = /^(?:stop|end|cancel|quit|finish|close|forget)(?: about)? (?:the |my |this )?(?:box |deep )?breathing(?: exercises?| session)?$/i;
function enBreathing(s) {
  if (BREATHING_ENDS.test(s)) return { kind: 'breathe', do: 'stop' };
  const time = lengthOfTime(s), m = tidy(time ? `${s.slice(0, time.from)}${s.slice(time.to)}` : s).replace(/\s+(?:for|of)$/i, '').replace(/\s+/g, ' ');
  // "bugs": what Whisper made of "box"
  const got = m.match(/^(?:(?:start|do|begin|open|try|run|give me|show me|guide me through|walk me through|take me through|lead me through)(?: with)?\s+)?(?:an?\s+|at\s+|the\s+|some\s+)?(?:short\s+|quick\s+|little\s+|calming\s+|minute\s+)*(box |boxed |bugs |bucks |square |4[-, ]*7[-, ]*8 |four[- ]seven[- ]eight |deep )?breathing(?: exercises?| session)?$/i);
  if (got && (/box|bugs|bucks|square|7|seven/i.test(got[1] ?? '') || /(?:exercises?|session)$/i.test(m))) return breathe(/box|bugs|bucks|square/i.test(got[1]) ? BOX : /4|four/i.test(got[1]) ? LONG : CALM, time?.seconds);
  return /^breathe with me$/i.test(m) ? breathe(CALM, time?.seconds) : null;
}

function zhRequest(whole) {
  const { s, said } = bareZh(whole);
  const STEPS = '(?:步骤|教程)';
  if (new RegExp(`^(?:回到|继续|看看?|显示|打开|查看)(?:我的)?${STEPS}$`, 'u').test(s)) return { kind: 'steps', do: 'show' };
  if (new RegExp(`^(?:停止|关闭|关掉|结束|取消|忘掉)(?:我的|这些|这个)?${STEPS}$`, 'u').test(s)) return { kind: 'steps', do: 'stop' };
  if (/^(?:到)?下一步$/u.test(s)) return { kind: 'steps', do: 'go', by: 1 };
  if (/^(?:回到)?上一步$/u.test(s)) return { kind: 'steps', do: 'go', by: -1 };
  const to = s.match(/^(?:回到|去|到|看|跳到)?第\s*([\d一二两三四五六七八九十]+)\s*步$/u), at = to && lengthOfTime(`${to[1]}秒`)?.seconds;
  if (at && at < 100) return { kind: 'steps', do: 'go', to: at };       // a paper of their own can have more than MOST_STEPS

  const time = lengthOfTime(s), without = time ? s.slice(0, time.from) + s.slice(time.to) : s;
  if (/^(?:停止|结束|取消|关掉|忘掉)(?:专注(?:时段|模式)?|番茄钟)$/u.test(s)) return { kind: 'focus', do: 'stop' };
  if (/^(?:暂停|继续)(?:专注(?:时段|模式)?|番茄钟)$/u.test(s)) return { kind: 'focus', do: s.startsWith('暂停') ? 'pause' : 'resume' };
  if (/^(?:看看?|查看|显示|打开)(?:我的)?(?:专注(?:时段|模式)?|番茄钟)$/u.test(s)) return { kind: 'focus', do: 'show' };
  if (/^(?:开始|启动|来|开|设置?)(?:一)?(?:个|次)?(?:的)?(?:专注(?:时段|模式|时间)?|番茄钟)$/u.test(without) || (time ? /^专注$/u.test(without) : /^番茄钟$/u.test(s))) return focus(time ? [time.seconds] : []);
  if (/^(?:停止|结束|取消|关掉|关闭|忘掉)(?:这个)?(?:深)?呼吸(?:练习|训练|放松)?$/u.test(s)) return { kind: 'breathe', do: 'stop' };
  const breath = without.match(/^(?:开始|来|做|带我做?|陪我做?)?(?:一)?(?:个|次|下|会儿)?(?:的)?(箱式|方块|盒式|478|四七八)?(?:深)?呼吸(?:练习|训练|放松)?$/u);
  if (breath && s !== '呼吸' && s !== '深呼吸') return breathe(/箱|方|盒/u.test(breath[1] ?? '') ? BOX : breath[1] ? LONG : CALM, time?.seconds);

  const mark = s.match(ZH_STEPWISE);
  if (!mark) return null;
  // the same places in the sentence as it was said
  const rest = `${said.slice(0, mark.index)} ${said.slice(mark.index + mark[0].length)}`.replace(/\s+/g, ' ');
  const what = tidy(rest).replace(/^(?:请|請)?(?:教我|告诉我|告訴我|带我|帶我|带着我|帶著我|教教我|教|说说|說說)/u, '').replace(/^\s*(?:怎么样|怎麼樣|怎么|怎麼|如何|怎样|怎樣)/u, '').replace(/^(?:教我|做一下)|[\s，,]*(?:教我|教教我|来|來|告诉我|告訴我)$/gu, '');
  if (!/(?:教|带|怎么|如何|怎样|手把手)/u.test(s) || !tidy(what)) return null;
  if (/^我[在想要]?教(?!教)/u.test(s) || /是(?:怎么|如何|怎样)/u.test(s) || (/逐步/u.test(s) && !/教/u.test(s))) return null;   // how something came about, or "gradually"
  return make(tidy(what), whole);
}

// ---- what the model is asked to write, and how its reply is read ------------------------
// Asking for a separate line with what is needed led a 1.5B model astray (it repeated the line in every
// step, or never ended it), so the first step says it. Where a model writes such a list anyway, it is read.
export const STEPS_RULES = 'You guide a person through a task on a very small display, one step at a time. Their hands are busy. '
  + 'Write 4 to 10 numbered steps in the order they are done, and nothing else. Step 1 says in one short sentence what to get ready. '
  + 'Every step is one action in one or two short sentences, at most 25 words, with the amounts, temperatures and times it needs. Put a warning in the step where it matters. '
  + 'No title, no introduction, no tips at the end. Use the language of the request. This is what it looks like:\n'
  + '1. Get an egg, a small pan and a spoon.\n2. Fill the pan with water and bring it to the boil.\n3. Lower the egg in with the spoon.\n4. Boil it for 8 minutes.\n5. Cool it under cold water, then peel it.';

const widthOf = (s) => [...s].reduce((n, ch) => n + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]/.test(ch) ? 2 : 1), 0);
/** A step that is too long for the display, as two or more: broken between sentences. */
function inPieces(text) {
  if (widthOf(text) <= LONGEST_STEP) return [text];
  const out = [''];
  for (const sentence of text.match(/[^.!?。！？]+(?:[.!?。！？]+(?=\s|$|[\u2e80-\ua4cf])|$)\s*|[.!?。！？]+/gu) ?? [text]) {
    if (out.at(-1) && widthOf(out.at(-1) + sentence.trimEnd()) > LONGEST_STEP) out.push('');
    out[out.length - 1] += sentence;
  }
  // a sentence without an end: between words, or anywhere in Chinese
  return out.flatMap((p) => {
    const parts = [''];
    for (const word of p.match(/[^\s\u2e80-\ua4cf\uff00-\uff60]{1,80}\s*|./gu) ?? []) { if (widthOf(parts.at(-1) + word.trimEnd()) > LONGEST_STEP) parts.push(''); parts[parts.length - 1] += word; }
    return parts;
  }).map((p) => p.trim()).filter(Boolean);
}
const ZH_DIGITS = '一二三四五六七八九十';
const NUMBERED = /^(?:\(?(?:steps?\s*)?(\d{1,2})\s*(?:[.):：、](?!\d)|-\s)|step\s+(\d{1,2})\b\s*-?|第\s*(\d{1,2}|[一二三四五六七八九十]{1,3})\s*步\s*[.:：、，]?)\s*(.*)$/iu;
const NEED = /^(?:(?:things |what )?(?:you(?:['’]?ll| will)? )?need(?:ed|s)?|(?:the )?(?:ingredients|materials|tools|equipment|supplies)(?: (?:and|&) \w+)?(?: (?:you(?:['’]?ll| will)? )?need(?:ed)?)?|(?:所)?需要?(?:的)?(?:材料|工具|食材|物品|东西|東西)?|(?:准备|準備)?(?:材料|工具|食材)|准备|準備)\s*[:：]\s*(.*)$/iu;
const HEADING = /^(?:the )?(?:steps|instructions|directions|method|procedure|preparation|步骤|步驟|做法|方法)\s*[:：]?$/iu;
const BULLET = /^(?:[-*•·–—]|\[[ xX]?\]|☐|□)\s+/u;
// after an empty line: what is still part of the step above, and what is the model's goodbye
const WARNS = /^(?:(?:warning|caution|note|important|careful|注意|警告|小心)\s*[:：!！]|(?:do not|don['’]t|never)\b|不要|切勿|千万|千萬)/iu;
const BYE = /^(?:enjoy|(?:i )?hope\b|let me know|good luck|happy |that(?:['’]s| is) (?:it|all)|you(?:['’]re| are) (?:done|all set)|if you (?:have|need)|feel free|祝|希望|如有|以上)/iu;
const NONE = /^(?:none|nothing(?: special)?|no(?: special)? (?:tools|materials|equipment|items).*|n\/a|无|無|没有|沒有|不需要.*)$/iu;

/** The things needed and the steps out of the model's reply, however it marks them:
 *  { need: [text], steps: [{ text, seconds }], more }. seconds: the time in the step, or 0; more: there were too many.
 *  partial: the model is still writing, so lines without numbers may yet be only its introduction. */
export function readSteps(reply, { partial = false } = {}) {
  let need = [], steps = [], loose = [], bullets = [];
  let list = '';                           // what an unnumbered line belongs to: 'need', 'step' or ''
  const things = (s) => tidy(s) && need.push(...(s.match(/\(.*[,，].*\)/) ? [s] : s.split(/[,，、;；]/)).map((p) => short(p.replace(BULLET, ''), 60)).filter((p) => p && !NONE.test(p)));
  let headed = false, was = 0;
  let held = [];                           // lines after an empty one that may be a goodbye: the step's if a number follows
  const goesOn = (line) => {
    const more = tidyStep(line.replace(BULLET, '')), before = steps.at(-1);
    steps[steps.length - 1] = !before ? more : /[:：,，]$/.test(before) ? `${before} ${more}` : `${before}${/[.!?。！？]$/.test(before) ? ' ' : /[\u2e80-\ua4cf]$/.test(before) ? '，' : before.includes(': ') ? '. ' : ': '}${more}`;
    list = 'step';
  };
  for (const raw of String(reply ?? '').replace(/\*\*|__|`/g, '').split('\n')) {
    const line = raw.trim().replace(/^#+\s*/, '');
    if (!line) { if (list === 'step') list = 'parted'; continue; }
    const needs = line.replace(BULLET, '').match(NEED);
    if (needs && !steps.length) { things(needs[1]); list = needs[1] ? '' : 'need'; headed = !needs[1]; was = 0; continue; }
    if (HEADING.test(line)) { list = ''; headed = false; held = []; continue; }
    const step = line.replace(BULLET, '').match(NUMBERED);
    if (step) {
      const said = step[1] ?? step[2] ?? step[3], n = /\d/.test(said) ? Number(said) : ZH_DIGITS.indexOf(said) + 1;
      // a numbered list right under "Ingredients:" is still what is needed, until the numbers begin again
      if (headed && list === 'need' && !/^(?:step|第)/i.test(line) && !(n === 1 && was >= 1) && !bullets.length) { things(step[4]); was = n; continue; }
      held.splice(0).forEach(goesOn);
      list = 'step'; headed = false; steps.push(tidyStep(step[4])); continue;
    }
    if (list === 'need') { things(line); if (BULLET.test(line)) bullets.push(line); continue; }
    // a step's text often comes after an empty line: its amounts, waits and warnings are in it
    const parted = list === 'parted' && !BYE.test(line) && (/[:：,，]$|[^.!?。！？]$/.test(steps.at(-1) ?? '') || /^\s{2,}/.test(raw) || WARNS.test(line.replace(BULLET, '')));
    if (list === 'step' || parted || (steps.length && (!steps.at(-1) || (raw.match(/^\s{2,}/) && BULLET.test(line))))) { held = []; goesOn(line); continue; }
    if (list === 'parted') held.push(line);
    loose.push(line);
  }
  // no numbers at all: marked lines, or simply lines
  if (!steps.length && !partial) {
    const marked = loose.filter((l) => BULLET.test(l));
    steps = (marked.length >= 2 ? marked : loose.filter((l) => !/[:：]$/.test(l))).map((l) => tidyStep(l.replace(BULLET, '')));
    if (steps.length < 2) steps = [];
  }
  // a small model says NEED again in every step, or makes it the first step
  steps = steps.map((text, i) => {
    const again = text.match(/^need(?:ed|s)?\s*[:：]\s*([^.。]*)[.。]?\s*(.*)$/isu) ?? (i === 0 && text.match(/^需要(?:准备)?\s*[:：]?\s*([^。]*)。?()$/u));
    if (!again) return text;
    things(again[1]);
    return again[2];
  });
  const all = steps.filter(Boolean).flatMap(inPieces).filter((text, i, them) => text !== them[i - 1]);
  return { need: [...new Set(need)].slice(0, 20), more: all.length > MOST_STEPS, steps: all.slice(0, MOST_STEPS).map((text) => ({ text, seconds: timeIn(text) })) };
}
const tidyStep = (s) => tidyForGlasses(s).replace(/\s+/g, ' ').trim();

/** The time a step takes, for a timer: the first length of time in it that is one to wait for.
 *  Of "8 to 10 minutes" the shorter one: it is better to look too early. */
export function timeIn(text) {
  let s = String(text).replace(/(\d+(?:\.\d+)?|[a-z]+(?:-[a-z]+)?)\s*(?:-|–|—|to|or)\s*(?:\d+(?:\.\d+)?|[a-z]+(?:-[a-z]+)?)[\s-]*(?=(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b)/gi, (all, low) => (numbered(low) ? `${low} ` : all))
    .replace(/(\d+|[一二两兩三四五六七八九十]+)\s*(?:-|–|—|~|～|到|至)\s*(?:\d+|[一二两兩三四五六七八九十]+)\s*(?=个|個|小时|小時|分|秒)/gu, '$1');
  for (let t = lengthOfTime(s); t; t = lengthOfTime(s)) {
    const before = s.slice(0, t.from), after = s.slice(t.to);
    if (t.seconds >= SHORTEST_TIMER && t.seconds <= LONGEST_TIMER && !/\b(?:every|each|within|last|under|per|less than|up to|next)\s*$|每(?:隔)?\s*$/iu.test(before) && !/^\s*(?:ago|before|earlier|old|early|(?:以|之)?前|以内|以內|内|內)/iu.test(after)) return t.seconds;
    s = after;
  }
  return 0;
}

// ---- steps that are still being written --------------------------------------------------
// Kept in memory until the page has fetched them, and never longer than a few minutes.
const jobs = new Map();
const GONE_MS = 60000;                     // the page asks every second: after this long it is gone, and the model stops
const KEEP_MS = 5 * 60 * 1000;
/** No more is written: at the model too, also when it has gone quiet. What is there stays. */
const halt = (job) => { if (!job.done) { job.done = job.broken = true; job.off.abort(); } };

/** Asks the model for the steps. first: answers as soon as the first step is whole, with a job that goes on. */
function writeSteps(ctx, first) {
  const job = { id: randomUUID(), page: ctx.page, off: new AbortController(), need: [], steps: [], done: false, broken: false, asked: performance.now(), at: Date.now() };
  // the steps this page asked for before end once these are there: a wish that comes to nothing takes nothing away
  const inPlace = () => { for (const old of jobs.values()) if (old !== job && job.page && old.page === job.page) halt(old); };
  return new Promise((resolve, reject) => {
    let shown = false, cut = false, goOn;  // cut: stopped here before the model was done
    const firstOut = new Promise((r) => { goOn = r; });
    const enough = (sofar) => {
      const whole = readSteps(sofar.slice(0, sofar.lastIndexOf('\n') + 1), { partial: true });
      job.need = whole.need;
      job.steps = whole.steps.slice(0, -1);                                // the newest can still get another line
      if (first && !shown && job.steps.length) {
        shown = true; goOn(); inPlace();
        // the second clock is for a computer that slept, when the first one stands still
        for (const [id, old] of jobs) if (performance.now() - old.asked > KEEP_MS || (old.done && Date.now() - old.at > KEEP_MS)) jobs.delete(id);
        jobs.set(job.id, job);
        setTimeout(() => jobs.delete(job.id), KEEP_MS).unref();
        job.asked = performance.now(); job.at = Date.now();
        resolve({ ...job, need: [...job.need], steps: [...job.steps] });
      }
      // a line without an end is a model that repeats itself
      return (cut ||= whole.more || sofar.split('\n').length > 80 || sofar.length - sofar.lastIndexOf('\n') > 500 || (shown && performance.now() - job.asked > GONE_MS));
    };
    // free: once the first step is on the display, what is asked next is answered beside the rest, also a question about the step
    ctx.write({ system: STEPS_RULES, want: ctx.text, enough, unless: job.off.signal, free: firstOut, ranOut: () => { cut = true; } }).then((reply) => {
      if (job.done) return;                                                // ended meanwhile, with what is there
      const { need, steps, more } = readSteps(reply);
      if (steps.length >= job.steps.length) Object.assign(job, { need, steps });
      job.done = true; job.broken = cut || more;                           // never "that was the last step" when it was not
      if (!shown) { if (job.steps.length) inPlace(); resolve(job); }
    }, (e) => { if (!shown) return reject(e); job.done = job.broken = true; return undefined; });
  });
}

/** The steps as text, for a screen without the tools. */
const stepsText = (title, need, steps, zh) => `${title}\n${need.length ? `${zh ? '需要：' : 'You need: '}${need.join(zh ? '、' : ', ')}\n` : ''}${steps.map((s, i) => `${i + 1}. ${s.text}`).join('\n')}`;
const onGlasses = (zh) => (zh ? '（在眼镜上打开）' : '(Opens on the glasses.)');
// "how long is left" with no timer, while a focus session counts: that is the time that is meant
const TIME_LEFT = /^(?:how (?:long|much time|many minutes)(?: is| are)?(?: there| still)? (?:left|to go)|how (?:long|much time|many minutes) (?:do (?:i|we) (?:still )?have|have (?:i|we) (?:still )?got) (?:left|to go)|time left)$/i;
const ZH_TIME_LEFT = /^(?:现在)?还(?:剩|有|剩下)?(?:多久|多少时间|多长时间|几分钟)了?$/u;
const leftOfFocus = (text, ctx) => (ctx.has?.includes('focus') && !ctx.timers?.some((t) => !t.at) && (isChinese(text) ? ZH_TIME_LEFT.test(bareZh(text).s) : TIME_LEFT.test(bare(text))) ? { kind: 'focus', do: 'show' } : null);

export default {
  name: 'steps',
  says: [
    { group: 'learn', en: 'Walk me through changing a tyre', zh: '一步一步教我换轮胎', command: true, about: { en: 'One step at a time. Swipe to move, tap to ask about a step.', zh: '一次一步。滑动前后移动，轻点就这一步提问。' } },
    { group: 'time', en: 'Start a focus session', zh: '开始专注', command: true, about: { en: '25 minutes of work, 5 of rest, and again.', zh: '专注 25 分钟，休息 5 分钟，然后重复。' } },
    { group: 'time', en: 'Start a breathing exercise', zh: '开始呼吸练习', command: true, about: { en: 'Breathe with a hill that rises and sinks, for about two minutes.', zh: '跟着起伏的小山呼吸，大约两分钟。' } },
  ],
  async match(text, ctx) {
    const asked = stepsRequest(text) ?? leftOfFocus(ctx.unplain ?? text, ctx);
    // "according to my papers, step by step": what stands there is shown (papers.mjs), not steps the model makes up
    return asked?.do === 'make' && (asWork(text, ctx) || await papersWant(text, ctx)) ? null : asked;
  },
  async run(asked, ctx) {
    // asking anything takes the exercise off the display, and that ends it (glasses/breathe.js): only say so
    const off = toolOff(ctx, asked);
    if (off) return offSaid(ctx, off);
    if (asked.kind === 'breathe' && asked.do === 'stop') return { reply: ctx.zh ? '呼吸练习已结束。' : 'The breathing exercise has ended.' };
    if (asked.do !== 'make') {
      const say = asked.kind === 'focus' && asked.do === 'start' ? (ctx.zh ? `专注 ${asked.work} 分钟，休息 ${asked.rest} 分钟，然后重复。\n` : `${asked.work} minutes of work, ${asked.rest} of rest, and again.\n`) : '';
      return { reply: say + onGlasses(ctx.zh), tool: asked };
    }
    let job = await writeSteps(ctx, ctx.tools);
    if (!job.steps.length && !ctx.cancel?.aborted) job = await writeSteps(ctx, ctx.tools);     // a small model often does it the second time
    if (!job.steps.length) return { reply: ctx.zh ? '模型没有写出步骤，请换个说法。' : 'The model did not come up with steps. Say it another way.' };
    aiStepsBegun();
    const tool = { kind: 'steps', do: 'start', title: asked.topic, urgent: asked.urgent, need: job.need, steps: job.steps, mark: ctx.mark, ...(job.done ? { broken: job.broken } : { id: job.id }) };
    return { reply: `${stepsText(asked.topic, job.need, job.steps, ctx.zh)}${ctx.mark ? `\n${ctx.mark}` : ''}`, tool };
  },
  /** Steps that are still being written go with "forget everything" and with other settings, at the model too.
   *  A new conversation and the idle time leave them, as they leave the steps on the glasses: KEEP_MS ends them. */
  forget(why) { if (why === 'new' || why === 'idle') return; for (const job of jobs.values()) halt(job); jobs.clear(); },
  phone: {
    'GET steps-more': (ctx, { query }) => {
      const job = jobs.get(query.get('id'));
      if (!job) return { need: [], steps: [], done: true, broken: true };
      job.asked = performance.now(); job.at = Date.now();
      if (job.done) setTimeout(() => jobs.delete(job.id), 30000).unref();  // not at once: this answer can get lost on the way
      return { need: job.need, steps: job.steps, done: job.done, broken: job.broken };
    },
  },
};

// ---- a question about the step on the display ---------------------------------------------
export const ABOUT_RULES = 'A person is in the middle of a task and asks a question. Their hands are busy and the display is very small. Answer in one to three short, plain sentences, the answer first. '
  + 'The question is about the step they are on unless it clearly is not. No lists, no headings. If something could hurt them, say so. If you are not sure, say so. Use the language of the question.';

/** What a sentence means while a step is on the display: a move, the timer, or a question ('ask'). */
export function duringSteps(text) {
  const s = isChinese(text) ? bareZh(text).s : bare(text).replace(/’/g, "'").toLowerCase();
  if (/^(?:(?:the )?next(?: one)?|go on|continue|move on|carry on|(?:i'm |i am |that's |all )?(?:done|finished)|done that|what(?:'s| is) (?:the )?next(?: step| one)?|what(?: do i do)? next|下一步(?:是什么|做什么|怎么做)?|接下来(?:呢|做什么|怎么做)|下一个|继续|好了|做好了|完成了?|弄好了)$/u.test(s)) return { do: 'go', by: 1 };
  if (/^(?:(?:go )?back|(?:the )?previous(?: one)?|go back one|(?:go )?back to (?:the )?last (?:step|one)|后退|返回|上一个)$/u.test(s)) return { do: 'go', by: -1 };
  if (/^(?:repeat(?: that| this| it| (?:the|that|this) step)?(?: again)?|(?:say|show|read)(?: that| this| it| (?:the|that|this) step)? again|what does it say again|again|再说一遍|重复|再来一遍)$/u.test(s)) return { do: 'show' };
  if (/^(?:start (?:over|again)(?: from the (?:start|beginning))?|(?:go )?(?:back )?to the (?:start|beginning)|from the (?:start|beginning)|从头(?:再)?(?:来|开始)|重新开始)$/u.test(s)) return { do: 'go', to: 1 };
  const order = s.match(/^(?:go (?:back )?to |show (?:me )?|repeat )?(?:the )?(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last) (?:step|one)$/);
  if (order) return { do: 'go', to: ORDER[order[1]] };
  if (/^最后一步$/u.test(s)) return { do: 'go', to: 'last' };
  if (/^(?:what (?:do|will) i need(?: again)?|what (?:are )?the ingredients(?: again)?|(?:show me |show )?(?:the )?(?:ingredients|tools|things i need)|(?:我)?需要(?:什么|哪些)(?:材料|东西|工具)?|材料|工具)$/u.test(s)) return { do: 'go', to: 0 };
  if (/^(?:(?:start|set|yes,? start)(?: the| a| that| this)? timer(?: for (?:this|that|it)(?: step)?)?|time (?:this|it)|(?:开始|设)?(?:一个)?计时(?:器)?)$/u.test(s)) return { do: 'timer' };
  if (/^(?:stop|exit|quit|close|end|停止|退出|结束|关闭)$/u.test(s)) return { do: 'stop' };
  return { do: 'ask' };
}
// with Work IQ on, a question about the wearer's work is one for the ordinary way: only that looks things up
// (a name in the middle of a sentence counts as work, too: it is better looked up than guessed)
const ABOUT_WORK = /\b(?:who|whose|said|budgets?|accounts?|documents?|files?|shared?|clients?|customers?|contracts?|presentations?|agenda|schedule|tasks?|messages?|chats?|meetings?|e-?mails?|inbox|calendar|colleagues?|co-?workers?|teams|outlook|sharepoint|onedrive|manager|deadlines?|project)\b|会议|會議|邮件|郵件|日历|日曆|日程|同事|经理|經理|文件|预算|預算|客户|客戶|谁|誰/i;
const asWork = (text, ctx) => Boolean(ctx?.cfg?.workIq) && (ABOUT_WORK.test(text) || /[a-z,] (?!I\b)[A-Z]/.test(text));
/** Is a step on the display? Then "continue" is the next one, and "shorter" is about the step or its last answer. */
export const onStep = (about) => about?.kind === 'steps' && Array.isArray(about.steps);
const line = (s, most) => String(s ?? '').replace(/\s+/g, ' ').slice(0, most);

export const aboutStep = {
  name: 'steps',
  secret: (asked, ctx) => Boolean(ctx.about?.walk),       // a question about their own paper stays out of the log, as in walk.mjs
  /** "Start over" is a new conversation, and "the first step" the tour, only when no step is on the display. */
  claims: (text, ctx) => ctx.about?.kind === 'steps' && (duringSteps(text).do !== 'ask' || !touchRequest(text, true)),
  onDisplay: (text, ctx) => onStep(ctx?.about) && duringSteps(text).do !== 'ask',
  match(text, ctx) {
    if (!onStep(ctx.about)) return null;
    if (['done', 'take'].includes(photoRequest(text))) return null;        // "forget the picture" does that; the model would only say so
    const asked = duringSteps(text);
    if (asked.do === 'ask' && forgetsNow(text)) return null;               // "forget it", with a picture held
    if (asked.do === 'ask' && asWork(text, ctx)) return null;
    // a step out of the wearer's own paper (walk.mjs): only a model on this computer may read it. With another one the
    // paper is looked through by rules, and what is not in it is an ordinary question, sent without a word of the paper
    if (asked.do === 'ask' && ctx.about.walk && !modelIsHere(ctx.cfg)) return saidThere(ctx, ctx.about.walk, text).then((found) => found && { do: 'found', found });
    return asked;
  },
  async run(asked, ctx) {
    if (asked.do === 'found') return { reply: asked.found.map((p) => `“${p.key}”\n(${p.name})`).join('\n\n'), tool: { kind: 'papers', question: ctx.text, places: asked.found, loose: false, plain: false } };
    const off = asked.do === 'timer' && ownOff(ctx, 'own:timers');
    if (off) return offSaid(ctx, off);
    if (asked.do !== 'ask') return { reply: onGlasses(ctx.zh), tool: { kind: 'steps', ...asked } };
    const over = settingsChanged(ctx, ctx.about.since);
    if (over) { const text = await ctx.script(over); return { reply: text, tool: { kind: 'steps', do: 'stop', text } }; }   // the page lets go of them
    const { title, need, steps, at, before, walk } = ctx.about, n = Number(at) || 0, own = walk && aroundStep(ctx, walk, n);
    if (walk && !own) { const text = ctx.zh ? '这份文件已经不在了，或者改过了。' : 'That paper is not here any more, or it was changed.'; return { reply: text, tool: { kind: 'steps', do: 'stop', text: await ctx.script(text) } }; }
    const task = own ? `The task: ${line(own.title, 200)}\nThe person's own written instructions. When they answer the question, answer from them and keep every number as it is written. When they do not, say so first.\n${own.text}` : [`The task: ${line(title, 200)}`, ...(Array.isArray(need) && need.length ? [`Needed: ${line(need.join(', '), 1000)}`] : []),
      ...steps.slice(0, MOST_STEPS).map((s, i) => `${i + 1}. ${line(s, 400)}${i + 1 === n ? '   <- they are on this step' : ''}`), ...(n ? [] : ['They have not started yet.'])].join('\n');
    const history = before?.q && before?.a ? [{ role: 'user', content: line(before.q, 500) }, { role: 'assistant', content: line(before.a, 1000) }] : [];
    let short = false;
    const said = tidyForGlasses(await ctx.write({ system: `${ABOUT_RULES}\n\n${task}`, want: ctx.text, history, most: 600, asIs: spokenAgain(ctx.text) === 'english', ranOut: () => { short = true; } })).trim();
    const answer = said && short ? `${said}...` : said;                    // never taken for the whole advice
    if (!answer) return { reply: ctx.zh ? '模型没有回答，请再问一次。' : 'The model gave no answer. Ask again.' };
    const mark = [own?.says, ctx.mark].filter(Boolean).join(' ');
    return { reply: `${answer}${mark ? `\n${mark}` : ''}`, tool: { kind: 'steps', do: 'answer', ask: ctx.text, answer, mark } };
  },
};
