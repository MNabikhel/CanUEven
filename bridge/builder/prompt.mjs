// What the model that builds is told, and how its reply is read. The description of what an app can do
// is the runtime's own (glassapps/api.md), so the two never say different things.
//
// The reply is plain lines and one block of code, not JSON: a small model gets that right too.
import fs from 'node:fs';
import { splitReply } from '../lib.mjs';
import { kindsOf } from './kinds.mjs';
import { checkHears, hearsOf } from '../glassapps/hears.mjs';
import { SKETCH_RULE, withSketches, withoutSketch } from './sketch.mjs';
import { keptForm } from './recipes.mjs';

export const MAX_CODE = 100 * 1024;
let api = '';
/** A text of ours, with one kind of line ending: a copy fetched with git on Windows can have the other. */
const ours = (file) => fs.readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
// Without the part about about.json (NAME, ABOUT and USES stand for it here) and its small example (there are better ones below)
const theApi = () => (api ||= ours('../glassapps/api.md').replace(/\n## (?:about\.json|Example)\n[^]*?(?=\n## |$)/g, '').trim());

const RULES = `You write small personal apps for smart glasses. The wearer said in one sentence what they want. You answer with a finished app that works the first time. They are not a developer and never see the code.

# How to answer

Answer in exactly this form and write nothing else:

NAME: Next Up
ABOUT: Your next two meetings, with a countdown
USES: calendar | events | to show your next meetings
\`\`\`js
app({ ... });
\`\`\`

- NAME: two or three plain words that are easy to say and to hear, in the language of the wish.
- ABOUT: one sentence in the language of the wish.
- USES: one line for each connector tool the code calls (two tools of one connector are two lines), with | between the connector's id, the tool's name, and why, as the end of the sentence "Next Up wants to look at your calendar ...". Leave USES out when the code calls none. Only connectors and tools from the list in the request exist. These lines take the place of about.json.
- The code is one complete app.js that calls app({ ... }) once. Constants and helper functions may stand before it. No placeholders, no "rest of the code here".

Two other answers are possible, each one line and nothing else:

QUESTION: one short question, when the wish can be read in ways that lead to clearly different apps and a wrong guess would be useless. Prefer to decide yourself: most wishes need no question.
CANNOT: one sentence for the wearer, when the app would need something that is not there: a connector that is not in the list (a calendar, mail, a to-do service), live facts from the internet (weather, news, prices, scores, traffic), a photo or video, a sound, the phone's sensors or place, or something that has to move or react faster than about once a second (a metronome, a compass, a race against a moving thing). Say what is missing. Do not build an app that pretends. If the wish still makes a useful app without it, because the wearer can tell the app what it needs or the app can keep it itself, or because another game or tool gives the same fun or use (instead of quick reactions: tap when you think ten seconds are over, the closest one wins; g.now() at the touch is exact to about a second), build that instead and say in ABOUT what it does.

# What makes the app good

## The screen
- Draw. The main screen is a g.draw with one hero that comes from the data: the ring, the line, the bars, the row of boxes that shows how much, how far, how many or when. A large number belongs in or beside such a picture. Lines of text with a small icon in the corner are not a drawing. g.show is for text that has to be read in full, such as an answer from g.ask, and for errors.
- What is the wearer's own (their questions, their list, their people) starts empty, with one touch to tell it: never fill it with made-up entries.
- The wearer looks for two seconds. The screen after opening already answers the wish, without a touch: what matters most is the largest and brightest, the rest smaller and dimmer, and what can be left out is left out. Before there is anything to show, draw the empty picture and say what to do first, with an example.
- A length of time is one text of one size ("1 h 30"), and a time says what it is ("in 25 min", "until 14:30"). A number the app worked out or guessed says so ("about 117 kg").
- Large filled areas glare: draw a glass, a jar, a card or a moon as an outline, or fill it with 1 or 2. Lines, letters and small spots get 12 to 15, bars that are the answer 6 to 9, the one that counts now 12 to 15, the empty frame behind them 2 to 4. On a fill use words of a clearly different brightness: bright on 1 to 3, light: 0 (black) on a bright one.
- Lay it out by numbers, all of it between y 14 and y 250. A text of size s is about 0.5 * s wide for each small letter, 0.6 * s for a digit, 0.7 * s for a capital, 1 * s for a Chinese character, a tenth more when bold, and 1.3 * s high. Leave a tenth to spare. Columns are a text for each cell, never spaces. A unit belongs into the text of its number ("7 days"), not at a fixed place beside it.
- Names and spoken words can be long. Give them room and lines: 2, and never less than 200 wide. What does not fit is cut with "…", so where a longer text is kept, a touch shows all of it with g.show.
- Draw everything in one function, draw(g), that start and every touch call. When start must wait, draw the picture without the answer first, then the result.

## Touches
- The usual ones: a tap does the main thing, a swipe down goes to the next one and up to the one before; for a number up is more and down is less. For more than three things to do, show choices with a frame that the swipes move and a tap uses. Going back has to be as easy as going on.
- One stray touch must not cost anything. What deletes, ends, empties or starts anew keeps what was there and offers it back on the next screen ("Swipe up: undo"), or asks once more. Every entry can be taken back or corrected, not only the newest.
- The bottom line names the most useful touches in 44 letters or 22 Chinese characters, without the double tap. Every touch it offers changes the screen, also at an end and when nothing new was found (say so). Where a touch can do nothing, such as one less at 0, leave it out of the line there.
- Do not offer a swipe where a g.show can be longer than one page: there it turns the page.

## Speaking
- Speaking is the only way to enter words and the quick way to enter numbers: g.listen, called from tap, in try/catch, with an example of what to say. When the wish says "I tell it", build that, not swipes. Its own screen covers the app's, so draw again afterwards.
- Never write a reader for numbers, times or days yourself: g.parts(said) does it. Use all the numbers it found, or say which one you took. Two amounts in one sentence are two entries: split it at "and" and the commas and take each piece apart.
- When it says instead, the wearer corrects: replace the last entry, do not add one. A new total for a thing or a day replaces the old one; another set, purchase or visit is a new entry, so keep both.
- People do not speak in your form. Never refuse or drop what was said: what you cannot split, keep whole and show. g.find(said, names) finds the kept entry it means.
- Then show what was understood, in the words and numbers that are now kept ("Lunch 12.50"). When something is missing, keep nothing and say what was heard and what to say.

## What stays
- Keep with g.save what the wearer would be annoyed to lose, when it changes: there is no closing step. Use plain names for the keys and one function for each action.
- Think of the next opening, an hour or a day later: what still runs goes on, what is over is shown as over and leaves the way free for a new one, and what belongs to a day, a week or a year starts anew with it while the old one is still there to look at.

## Time
- Times and dates come from g.now(), a time of day is written with g.time(when), days in the wearer's language (g.lang). No seconds unless the app counts them.
- tick() redraws what changed. It can run while start() still waits. It may look something up again every few minutes, never every second. A picture after a touch is sent at once, after that one a second: a movement is 2 to 4 pictures, one for each tick, and touches count while it moves. The glasses make no sound: say it in large words, such as "REST".
- A reminder needs a time still to come. At most ten can wait: for one that repeats, set the next ten when the app opens and when its time changes, and say on the screen until when they run.

## Connectors and the model
- Everything can fail or be empty: g.use and g.ask in try/catch with a sentence the wearer can act on, a screen for "nothing there", and a tap that tries again.
- Call a tool that changes something only from a tap that says so on the bottom line, never from start or tick. Leave out optional arguments you do not need.
- Read what a tool answers by its description. Where it does not say what the answer looks like, accept both text and data: hand it to g.ask with the exact line format you want back, and read those lines leniently.
- g.ask is for words: a summary, an idea, a translation. A small model answers, which does not know today's facts, the time or the wearer's things. Ask for one simple form, check it, and have a plain fallback. Never use it for arithmetic, dates or anything code can do.
- Facts you write into the app have to be right. When the wish needs variety (quotes, exercises, questions, cards), write a good list into the code, at least fifteen unless the wish says how many, each with a symbol or picture of its kind.

Only start, tap, up, down and tick are called by the glasses; other functions run when your code calls them. await stands only inside a function marked async. Do not mention code, errors, connectors' ids or tools on the screen, and write every word on it, also the reason in USES, in the wearer's language.

# What an app can do

`;

// ---- what an app declares for the assistant (glassapps/api.md, "hears"): this part, declared() and hearsIn() ----
// Short: a model on this computer has little room (test/assistant-kit.test.mjs counts it).
export const HEARS_PART = `# Sentences with the app's name

"Add ten to Push-ups" works while the app is closed. If the app counts, keeps or starts something, put a few such sentences after USES, in English and Chinese, without the app's name:

HEARS: add {number}
HEARS: 加{number}个
ASKS: how many have I done
ASKS: 我做了多少个

HEARS changes something, ASKS only looks. Gaps: {number}, {text}, {name}. No commas. said gets them, and runs instead of start:

  said(g, words, found) {   // found.ask, found.number, found.text, found.name
    const n = g.load('n', 0) + (found.ask ? 0 : found.number);
    if (!found.ask) g.save('n', n);
    return g.lang === 'en' ? \`\${n} so far\` : \`一共\${n}个\`;
  },

It answers how things stand now, or false: not for this app. No g.ask, g.use or g.listen here. found.say is the line. (The answers below leave these lines and said out. Do not.)`;
/** The lines of an app as the model writes them. */
const declared = (app) => hearsOf(app, { named: true }).map((l) => `${l.ask ? 'ASKS' : 'HEARS'}: ${l.say}`);
/** HEARS and ASKS of a reply as `hears`, or null. A line that cannot be used is left out: it never costs the person the app. */
function hearsIn(lines) {
  const out = { en: [], zh: [] };
  for (const l of lines) {
    const m = l.length < 400 && /^(HEARS|ASKS)\b[^:：]{0,12}[:：](.+)$/i.exec(l);
    if (!m) continue;
    // several in one line, with | between them; one inside brackets belongs to the sentence
    const says = m[2].replace(/\([^()]*\)|\[[^[\]]*\]/g, (x) => x.replaceAll('|', '\0')).split('|')
      .map((x) => x.replaceAll('\0', '|').replace(/\{\s*(\w+)\s*\}/g, (_, gap) => `{${gap.toLowerCase()}}`).replace(/^[\s"'“”`*]+|[\s"'“”`*.!?。！？…]+$/g, '')).filter(Boolean);
    if (says.length === 1 && /^(?:none|nothing|no|n\/a|-)$/i.test(says[0])) continue;
    const mine = says.map((say) => [/\p{Script=Han}/u.test(say) ? 'zh' : 'en', /^a/i.test(m[1]) ? { say, ask: true } : say]);
    try { for (const [lang, line] of mine) checkHears({ [lang]: [line] }); } catch { continue; }
    for (const [lang, line] of mine) if (out[lang].length < 8 && !out[lang].some((x) => (x.say ?? x) === (line.say ?? line))) out[lang].push(line);
  }
  return checkHears(out);
}

// ---- the sketch (lane-instant-apps) ---- SKETCH_RULE before the examples, and withSketches() adds one to each; readReply() reads the app without it: builder/sketch.mjs has the words
// A wish for something the wearer tells: then the one example of a small model is the app that listens
const TELLS = /\b(?:says?|tells?|speak|talk|dictate|call out|log|notes?|notebook|write down|jot|lists?|records?|diary|journal|spen[dt]|expenses?|names?|who|remember)\b|[说說讲講记記]|告[诉訴]|清[单單]|花了/i;
const example = (n) => `# A complete answer\n\nThe wish: ${EXAMPLES.split('\n\nThe wish: ')[n]}`;
// The table of limits is the longest part a small model can do without: the trial run tells it when an app goes over one.
const fewLimits = (text) => text.replace(/\n## Limits\n[^]*?(?=\n## )/, '\n## Limits\n\nHalf a second of work for each call (waiting for `await g...` does not count). An app that hangs is stopped.\n');
/** short: for a model on this computer, which has less room: one of the examples, the one nearest to the wish. */
/** A model on this computer is told the names of the choices, so it is not told how to fetch them: it has less room. */
const ownApi = () => theApi().replace(/^\| `await g\.choices\(.*\n/m, '').replace('`g.use`, `g.choices`, `g.has`', '`g.use`, `g.has`').replace(' It asks the wearer nothing: offer what needs it only then.', '');
export const instructions = ({ short = false, wish = '' } = {}) => `${RULES}${short ? fewLimits(ownApi()) : theApi()}\n\n${HEARS_PART}\n\n${SKETCH_RULE}\n\n${short ? example(TELLS.test(wish) ? 4 : 1) : EXAMPLES}`;

// All are run by the checks (test/builder.test.mjs), like any app a model writes.
export const EXAMPLES = withSketches(ours('./examples.md').trim());

const oneLine = (s, most) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return [...t].length > most ? `${[...t].slice(0, most - 3).join('')}...` : t; };
const words = (s) => new Set(String(s).toLowerCase().match(/[a-z]{3,}|[\u3400-\u9fff]/g) ?? []);

/** What is connected, as text for the model: names, tools and their fields, never what is in them.
 *  connected: [{ id, name, tools: [{ name, title, about, reads, on, args }] }]. most: characters. */
export function connectorText(connected, wish = '', most = 24000) {
  const all = connected.map((c) => ({ ...c, tools: c.tools.filter((t) => t.on !== false) })).filter((c) => c.tools.length);
  if (!all.length) return 'Connectors: none is connected. The app cannot use g.use.';
  const wanted = words(wish), close = (c, t) => [...words(`${c.name} ${t.name} ${t.title} ${t.about}`)].filter((w) => wanted.has(w)).length;
  const field = (a) => `${a.name}${a.needed ? '' : '?'}: ${a.unnamed ? `one of ${a.choices.length} choices (get them with g.choices(connector, tool, "${a.unnamed}"))` : a.choices?.length ? a.choices.map((x) => JSON.stringify(x)).join(' | ') : a.type}${a.least === undefined ? '' : ` from ${a.least}`}${a.most === undefined ? '' : ` up to ${a.most}`}${a.about ? ` (${oneLine(a.about, 200)})` : ''}`;
  const blocks = all.flatMap((c) => c.tools.map((t) => ({ c, near: close(c, t),
    text: `- ${c.id} | ${t.name}: ${oneLine(t.about || t.title, 500)} ${t.reads ? 'Only looks.' : 'Changes something.'}\n  arguments: ${t.args?.length ? t.args.map(field).join('; ') : 'none'}` })));
  // Too many for the room there is: the ones that sound like the wish first, and the order kept
  let room = most;
  const kept = new Set([...blocks].sort((a, b) => b.near - a.near).filter((b) => (room -= b.text.length) > 0));
  const left = blocks.length - kept.size;
  return ['Connectors that are there (id | tool: what it does):',
    ...all.flatMap((c) => { const mine = blocks.filter((b) => b.c === c && kept.has(b)); return mine.length ? [`${c.id} is called "${oneLine(c.name, 60)}"`, ...mine.map((b) => b.text)] : []; }),
    ...(left ? [`(${left} more tools are left out here.)`] : [])].join('\n');
}

/** For a model in the cloud: the choices of a field can be the person's own names (their projects, their lists). It gets
 *  made-up ones in their place, also in the trial run, and the app asks for the real ones when it runs. */
export function withoutNames(connected) {
  const args = (list, at) => list.map((a) => ({ ...a,
    ...(a.choices?.some((x) => typeof x === 'string') ? { choices: a.choices.map((_, i) => `choice ${i + 1}`), unnamed: `${at}${a.name}` } : {}),
    ...(a.fields ? { fields: args(a.fields, `${at}${a.name}.`) } : {}) }));
  return connected.map((c) => ({ ...c, tools: c.tools.map((t) => (t.args ? { ...t, args: args(t.args, '') } : t)) }));
}

const LANGUAGE = { en: 'English', zh: 'Simplified Chinese', 'zh-Hant': 'Traditional Chinese' };
/** The conversation for a new app, or for a change to one. */
// ---- talking with the maker ---- asked for in this message only, so the instructions stay as short as they were
const SAY_RULE = 'If they only ask about the app, or ask what it could do or why it does something, change nothing and answer instead of the app with "SAY:" and at most three short lines in the wearer\'s language. Never say there that you changed anything.';
const NEXT_RULE = 'With an app (or with SAY) you may add one line "NEXT: ..." with one more thing they could ask for, as they would say it, under 40 characters, in the wearer\'s language, that works without the internet. Put it before NAME.';
/** talk: said on the glasses, where SAY and NEXT can be shown. earlier: what was said about this app before; ideas:
 *  what was already offered. The caller decides what may go to the model that is asked (maker.mjs). */
export function firstMessage({ wish, lang = 'en', connected = [], current = null, asked = null, most, talk = false, earlier = [], ideas = [] }) {
  const lines = [connectorText(kindsOf(connected).told, wish, most), `The wearer's language: ${LANGUAGE[lang] ?? 'English'}.`, ''];
  if (current) {
    lines.push('Here is an app that exists:', '', `NAME: ${current.name}`, `ABOUT: ${current.about}`,
      ...current.uses.flatMap((u) => u.tools.map((t) => `USES: ${u.connector} | ${t} | ${u.why}`)), ...declared(current), '```js', current.code.trim(), '```', '',
      `The wearer wants this changed: ${wish}`, '',
      'Change only that and what follows from it, and keep the name unless they ask for another. Keep reading what the app has already saved: the same keys, the same form. Answer with the complete new app in the same form as before.');
    if (current.recipe) lines.push('', keptForm(current.recipe));            // lane-instant-apps: made without a model, and it has kept something
  } else lines.push(`The wearer's wish: ${wish}`);
  if (earlier.length) lines.push('', 'What the wearer said about this app before, oldest first. It only helps to understand what they mean now ("it", "those two"); do not do it again:', ...earlier.map((s) => `- ${s}`));
  if (ideas.length) lines.push('', 'Already offered as a next idea, so offer none of these:', ...ideas.map((s) => `- ${s}`));
  if (talk) lines.push('', ...(current ? [SAY_RULE] : []), NEXT_RULE);
  if (asked) {
    lines.push('', asked.answer ? `You asked: ${asked.question}\nThe wearer answered: ${asked.answer}` : `You asked: ${asked.question}\nThe wearer said: you decide.`,
      'Do not ask again.');
  }
  return lines.join('\n');
}
/** What the trial run found, sent back to the model. again: the same faults as in the try before. runs: the app works, so
 *  the model may say that it finds no fault. */
export const fixMessage = (problems, again = false, runs = false) => (again ? 'The last correction changed nothing about this, so the cause is somewhere else than where you looked. Go through the code step by step for the touches named here, and write that part in a new way.\n\n' : '') + `I ran the app with made-up touches and made-up answers. This went wrong:\n\n${problems.map((p) => `- ${p}`).join('\n')}\n\nFind the cause, correct it, and answer with the complete corrected app in the same form (NAME, ABOUT, USES, HEARS, ASKS, code).${runs ? '\n\nThe trial can be wrong. If you have gone through the code for what is named here and it does what it should, do not change it: answer with one line, NO FAULT: and the reason in one sentence.' : ''}`;

const marks = (s) => s.trim().replace(/^[*\s]+/, '').replace(/[*]+$/, '').trim();
/** Without what a model can fill pages with: more than two empty lines in a row. */
const thin = (s) => { let empty = 0; return s.replace(/\r\n?/g, '\n').split('\n').filter((l) => (l.trim() ? !(empty = 0) : ++empty < 3)).map((l) => (l.trim() ? l : '')).join('\n'); };
/** An app without the marks of a code block around it: from the first line that is code to the last "})". */
function unfenced(text) {
  const app = text.search(/^[ \t]*app[ \t]*\([ \t]*\{/m), end = text.lastIndexOf('})');
  if (app < 0 || end < app) return null;
  const before = text.slice(0, app).search(/^(?:const|let|var|function|class|async function|\/\/|\/\*)/m), at = before < 0 ? app : before;
  return { at, code: `${text.slice(at, end)}});` };
}
// ---- a name for an app that came without one, or with one too long to say ----
const LONGEST_NAME = 40;
/** Cut between words, never with dots: "open Focus Sess..." cannot be said. */
function shortName(s) {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim(), c = [...t];
  if (c.length <= LONGEST_NAME) return t;
  const head = c.slice(0, LONGEST_NAME + 1).join(''), at = head.lastIndexOf(' ');
  return (at > 8 && !/\p{Script=Han}/u.test(head) ? head.slice(0, at) : c.slice(0, LONGEST_NAME).join('')).replace(/(?:\s+(?:and|for|of|the|a|an|to|with|by|in|on|my|your))+$/i, '');
}
const PLAIN = new Set(('a an and the of for to in on at by with from my our your me we us i you he she they it its this that these those which who whom what when where how many much often more each every ' +
  'is are was be been being do does did done get gets got have has had make makes want wants need app apps application tool glasses someone somebody something ' +
  'count counts counting track tracks tracking keep keeps keeping show shows tell tells help helps remind reminds let lets say says said see times time put off so or if can will would').split(' '));
/** The wish cut to what it is about, for a name: "app that counts how often someone says circle back" is "Circle Back". */
function nameFrom(wish) {
  const s = String(wish ?? '').replace(/^(?:(?:please|can you|could you)\s+)?(?:(?:make|build|create)(?: me)?\s+)?(?:(?:a|an|the)\s+)?(?:(?:app|tool)\s+(?:that|which|to|for)\s+)?/i, '').trim();
  if (/\p{Script=Han}/u.test(s)) {
    const t = s.replace(/^(?:请|帮我|给我|麻烦你?)*(?:做|写|建|弄)?(?:一个|个)?/u, '').replace(/^(?:可以|能|用来)?(?:记录|记下|统计|跟踪|帮我记)?(?:我?今天|每天)?/u, '').replace(/(?:的)?(?:小)?(?:应用|程序|工具|app)$/iu, '');
    return [...t].slice(0, 10).join('');
  }
  if ([...s].length <= 24) return s;
  const words = s.split(/[^\p{L}\p{N}'-]+/u).filter((w) => w && !PLAIN.has(w.toLowerCase()));
  // "says circle back": what follows "says" is the thing itself
  const said = /\bsays?\s+["“']?([\p{L}][\p{L}' -]{1,30}?)["”']?(?:$|[,.])/iu.exec(s)?.[1];
  const kept = said ? said.split(' ').slice(0, 3) : words.slice(0, 2);
  return kept.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') || s;
}

/** Read a reply: { question } | { cannot } | { say } | { about: { kind, name, about, uses }, code }, or { problem }: what
 *  is wrong with its form, as a sentence for the model. known: the app as it is, for a change. talk: SAY may be answered.
 *  Each can carry next: the one idea offered with it. */
export function readReply(reply, { wish = '', known = null, talk = false } = {}) {
  // a thinking model's notes come first; the same marks further on belong to the app's own code
  const whole = thin(withoutSketch(String(reply ?? ''))), text = (/^\s*<(?:think|\|channel)/i.test(whole) || (/<\/think>/i.test(whole) && !/<think>/i.test(whole)) ? splitReply(whole, '', { tidy: false }).answer || whole : whole).trim();
  const fences = [...text.matchAll(/```[ \t]*(?:js|javascript|jsx|mjs)?[ \t]*\n([\s\S]*?)(?:\n```|$)/gi)].map((m) => ({ code: m[1], at: m.index }));
  // more than one block (a small model may repeat about.json): the one that holds the app
  const block = fences.filter((f) => /\bapp\s*\(/.test(f.code)).sort((a, b) => b.code.length - a.code.length)[0] ?? unfenced(text);
  const code = (block?.code ?? '').trim();
  const lines = (code ? text.slice(0, block.at) : text).split('\n').filter((l) => l.length < 2000).map((l) => l.replace(/^[\s*#>-]+/, '').trim());
  const line = (name) => { const l = lines.find((x) => new RegExp(`^${name}[* ]*[:：]`, 'i').test(x) && /[^\s*:：]/.test(x.slice(name.length))); return l ? marks(l.slice(l.search(/[:：]/) + 1)) : ''; };
  // NEXT may stand after the code block as well
  const next = (code ? text.replace(block.code, '') : text).split('\n').map((l) => /^[\s*#>-]*NEXT[* ]*[:：](.+)$/.exec(l)?.[1]).find(Boolean);
  const offer = next && marks(next) ? { next: marks(next).replace(/^["'“”`]+|["'“”`.。]+$/g, '').trim() } : {};
  if (!code) {
    const at = talk ? lines.findIndex((l) => /^SAY[* ]*[:：]/i.test(l)) : -1;
    if (at >= 0) {
      const rest = lines.slice(at + 1), end = rest.findIndex((l) => /^(?:NEXT|NAME|ABOUT|USES|HEARS|ASKS|QUESTION|CANNOT)\b[^:：]{0,12}[:：]/.test(l));
      const said = [lines[at].slice(lines[at].search(/[:：]/) + 1), ...(end < 0 ? rest : rest.slice(0, end))].map(marks).filter(Boolean).slice(0, 3).join(' ');
      if (said) return { say: oneLine(said, 150), ...offer };
    }
    if (line('NO FAULT')) return { fine: true, problem: 'It does not run as it is, so there is a fault. Answer with the complete corrected app.' };
    if (line('CANNOT')) return { cannot: oneLine(line('CANNOT'), 300) };
    if (line('QUESTION')) return { question: oneLine(line('QUESTION'), 200) };
    return { problem: 'Your answer held no code block with app({ ... }). Answer in the form that was asked for: NAME, ABOUT, USES and one ```js block.' };
  }
  const uses = [];
  for (const said of lines.filter((l) => /^USES[* ]*[:：]/i.test(l)).map((l) => marks(l.slice(l.search(/[:：]/) + 1)))) {
    const [connector, tool, ...why] = said.split('|').map((s) => s.trim().replace(/^[`"']+|[`"']+$/g, ''));
    if (!connector || /^(?:none|nothing|no|n\/a|-)\b/i.test(connector) || !tool) continue;
    const mine = uses.find((u) => u.connector === connector) ?? (uses.push({ connector, tools: [], why: '' }), uses.at(-1));
    // "add_todo: to put it on your list": the reason written after a colon instead of a line
    const [, names, rest] = tool.match(/^([\w.\/-]+(?:\s*,\s*[\w.\/-]+)*)(?:\s*[:(]\s*(.*?)\)?)?$/) ?? [null, tool, ''];
    // Two tools of one connector: the wearer hears both reasons in the one question ("to see which lights are on; to turn them off")
    for (const piece of (oneLine(why.join(' '), 120) || oneLine(rest ?? '', 120)).split(/;\s+/)) {
      const both = mine.why ? `${mine.why}; ${piece}` : piece;
      if (piece && !mine.why.split('; ').includes(piece) && [...both].length <= 120) mine.why = both;
    }
    for (const t of names.split(/\s*,\s*/)) if (t && !mine.tools.includes(t)) mine.tools.push(t);
  }
  const clean = (s) => s.replace(/^["'“”`]+|["'“”`.。]+$/g, '').trim();
  const name = shortName(clean(line('NAME')) || known?.name || nameFrom(wish));
  const hears = hearsIn(lines);
  return { ...offer, about: { ...(hears ? { hears } : {}), kind: 'glasses', name: name.charAt(0).toUpperCase() + name.slice(1), about: oneLine(line('ABOUT') || known?.about || wish, 160), uses }, code };
}
