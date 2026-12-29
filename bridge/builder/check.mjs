// Is the app the model wrote any good? It is read, and then run a few times in the locked box with
// made-up touches and made-up answers: as it should go, with nothing there, and with everything
// refused. What goes wrong comes back as sentences for the model.
import { kindsOf } from './kinds.mjs';
import vm from 'node:vm';
import { tryApp, trySaid } from '../glassapps/trial.mjs';
import { exampleDriver } from '../connectors/example.mjs';
import { checkArgs } from '../connectors/rules.mjs';
import { MAX_CODE } from './prompt.mjs';
import { drawingProblems } from './drawing.mjs';
import { wordsIn } from '../glassapps/picture.mjs';

const quoted = (s, most = 160) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > most ? `${t.slice(0, most - 3)}...` : t; };
const lineOf = (code, n) => (n > 0 ? quoted(code.split('\n')[n - 1]) : '');

/** What can be seen without running it. [] or sentences; each of them has to be put right. */
export function readProblems(code, about, connected = []) {
  if (Buffer.byteLength(code) > MAX_CODE) return ['The code is longer than 100 KB. Write a smaller app.'];
  try { new vm.Script(code, { filename: 'app.js' }); } catch (e) {
    const n = Number(String(e.stack).match(/app\.js:(\d+)/)?.[1] || 0);
    return [`The code cannot be read: ${e.message}${n ? `, line ${n}: ${lineOf(code, n)}` : ''}. Was it cut off?`];
  }
  const out = [], there = new Map(connected.map((c) => [c.id, c.tools.filter((t) => t.on !== false).map((t) => t.name)]));
  const named = new Set();
  for (const { connector, tools } of about.uses) {
    if (!there.has(connector)) { out.push(`USES names the connector "${connector}", which is not there. ${there.size ? `There is: ${[...there.keys()].join(', ')}.` : 'None is connected: write the app without g.use, or answer CANNOT.'}`); continue; }
    for (const t of tools) { named.add(`${connector} ${t}`); if (!there.get(connector).includes(t)) out.push(`USES names the tool "${t}", which "${connector}" does not have. It has: ${there.get(connector).join(', ')}.`); }
  }
  for (const [, , connector, , tool] of code.matchAll(/\.use\(\s*(['"`])([^'"`$]+)\1\s*,\s*(['"`])([^'"`$]+)\3/g)) {
    if (!named.has(`${connector} ${tool}`) && !out.some((p) => p.includes(`"${connector}"`) || p.includes(`"${tool}"`))) out.push(`The code calls g.use('${connector}', '${tool}'), but no USES line names it.`);
  }
  const bare = code.replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`|\/\/.*$|\/\*[^]*?\*\//gm, '""');       // "Open the window." is not code
  // this.fetch() and a method "fetch(g) {" are the app's own
  const NAMES = '(fetch|XMLHttpRequest|localStorage|require|document|window)', outside = bare.replace(new RegExp(`\\b${NAMES}\\s*\\([^()]*\\)\\s*\\{`, 'g'), '{').match(new RegExp(`(?<![\\w$.])${NAMES}\\s*[.(]`))?.[1];
  // a name the app gives something of its own: const window, window => ..., (i, window) => ..., line(g, window) { ... }
  const own = (name) => new RegExp(`(?:function|const|let|var)\\s+${name}\\b|(?<![\\w$.])${name}\\s*=>|(?<!\\b(?:if|while|for|switch)\\s*)\\([^()]*(?<![\\w$.])${name}\\b(?!\\s*[.(])[^()]*\\)\\s*(?:=>|\\{)`).test(bare);
  if (outside && !own(outside)) out.push(`The code uses ${outside}, which does not exist here. Only g reaches outside the app.`);
  return [...new Set(out)];
}

// ---- made-up answers ----
const refuse = (message, code) => Object.assign(new Error(message), { code });
const rawTool = (t) => ({ name: t.name, inputSchema: { type: 'object', additionalProperties: false, required: t.args.filter((a) => a.needed).map((a) => a.name),
  properties: Object.fromEntries(t.args.map((a) => [a.name, { ...(a.type === 'any' ? {} : { type: a.type }), description: a.about, ...(a.choices ? { enum: a.choices } : {}), ...(a.least === undefined ? {} : { minimum: a.least }), ...(a.most === undefined ? {} : { maximum: a.most }) }])) } });

/** Made-up answers of the connectors. nothing: everything is empty. The arguments are checked the way
 *  the real ones are, so that a wrong field shows here. */
function madeUp(connected, { nothing = false, now = Date.now } = {}) {
  const example = exampleDriver({ now });
  return async (id, name, args = {}) => {
    const tool = connected.find((c) => c.id === id)?.tools.find((t) => t.name === name);
    if (!tool) throw refuse(`There is no tool "${name}" in "${id}".`, 'not connected');
    const sent = checkArgs(rawTool({ ...tool, args: tool.args ?? [] }), args ?? {});
    const known = (await example.tools()).find((t) => t.name === name && (name !== 'events' || /\ballDay\b/.test(tool.about ?? '')) && (name !== 'todos' || /\btodos\b/.test(tool.about ?? '')));
    if (known) {
      const { data, text } = await example.call(name, sent);
      if (!nothing || !tool.reads) return data ?? text;
      return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, Array.isArray(v) ? [] : typeof v === 'number' ? 0 : v]));
    }
    if (!tool.reads) return 'Done.';
    // a tool whose answer nobody described: plain text, as most of them send
    return nothing ? 'No results.' : 'Found 3 results:\n1. Plan the summer party (due 2027-01-08, open)\n2. Send the invoice to Mill Lane (due today, open)\n3. Read chapter four (no date, done)';
  };
}
/** The choices of a field, as the app gets them from g.choices. */
const choicesIn = (connected) => (id, name, field) => String(field).split('.').reduce((at, part) => at.fields?.find((a) => a.name === part) ?? {}, { fields: connected.find((c) => c.id === id)?.tools.find((t) => t.name === name)?.args ?? [] }).choices ?? [];
const SAID = { en: ['twenty five', 'Maria', 'yes'], zh: ['二十五', '小明', '好的'], 'zh-Hant': ['二十五', '小明', '好的'] };
const TOLD = { en: 'Here is a short answer.\nIt has two lines, 12 and 7.', zh: '这是一个简短的回答。\n一共两行，12 和 7。', 'zh-Hant': '這是一個簡短的回答。\n一共兩行，12 和 7。' };

// ---- what is on the screen ----
const GARBAGE = /\bundefined\b|\bNaN\b|\[object \w+\]|\bInvalid Date\b|\bInfinity\b|\$\{|(?:^|[\s:(])null(?:$|[\s.,)])/;
const EMOJI = /(?![#*\d\u00a9\u00ae\u2122\u2194-\u21aa\u25a0-\u25ff\u2600-\u2606\u2713-\u2718\u2764])\p{Extended_Pictographic}/u;
const textOf = (screen) => (screen?.shapes ? [screen.words, ...wordsIn(screen.shapes), screen.bottom] : screen?.lines ?? []).join('\n');

/** An app in a language the wearer does not read: its own words are all the other one. */
function languageProblem(screens, lang) {
  const text = screens.map(textOf).join(' '), bottoms = screens.map((s) => s.bottom ?? s.lines?.at(-1) ?? '').join(' ');
  if (/^zh/.test(lang)) return !/\p{Script=Han}/u.test(text) && (text.match(/[A-Za-z]{3,}/g) ?? []).length >= 2 ? [`The wearer reads ${lang === 'zh-Hant' ? 'Traditional' : 'Simplified'} Chinese, and every word on the screen is English. Write every word on it in Chinese.`] : [];
  return /\p{Script=Han}/u.test(bottoms) && !/[A-Za-z]{3,}/.test(bottoms) ? ['The wearer reads English, and the line of touches is in Chinese. Write every word on the screen in English.'] : [];
}

function screenProblems(screens, how) {
  const out = [], once = (kind, text) => { if (!out.some((p) => p.kind === kind)) out.push({ kind, text }); };
  for (const s of screens) {
    const text = textOf(s), at = `after ${s.after === 'start' ? 'it opened' : `"${s.after}"`}${how}`;
    const bad = text.match(GARBAGE)?.[0].trim();
    if (bad) once('garbage', `The screen said "${bad}" ${at}: ${quoted(text)}`);
    const emoji = text.match(EMOJI)?.[0];
    if (emoji) once('emoji', `The screen has the emoji ${emoji}, which the glasses cannot draw. Use words.`);
    if (/\*\*\S|^#{1,4} \S|<\/?[a-z]+>/m.test(text)) once('marks', `The screen shows Markdown or HTML marks ${at}: ${quoted(text)}. It is plain text.`);
    if (s.shapes) for (const [kind, said] of Object.entries(drawingProblems(s.shapes))) once(kind, `${said} (The picture ${at}.)`);
  }
  return out.map((p) => p.text);
}
const OFFERS = { tap: /(?<!double )\btap\b|(?<![双雙]击?|点两下|點兩下)(?:点一下|點一下|轻点|輕點|点按|點按|(?<!双)点击|(?<!雙)點擊)/i, swipe: /\bswipe:|(?<![上下])滑动[:：]|(?<![上下])滑動[:：]/i };   // "Swipe down: remove one" may do nothing when none is left
/** Screens whose bottom line offers a touch that seemed to do nothing there, however often it was tried. */
function deadTouches(runs, speaks) {
  const seen = new Map();                                                 // touch and screen -> { tried, changed }
  for (const { touches = [], steps = [] } of runs) {
    for (const [i, { touch: way, on, did }] of touches.slice(0, -1).entries()) {
      const touch = way === 'tap' ? 'tap' : 'swipe';
      if (/too often/.test(on)) continue;                                  // these taps are quicker than anyone's: the limits on g.ask and g.use
      if (!on || !OFFERS[touch].test(on.split('\n').at(-1))) continue;
      const key = `${touch}\n${on}`, it = seen.get(key) ?? { tried: 0, changed: false, ways: new Set(), text: on, touch, steps, nth: i };
      it.tried++; it.ways.add(way); it.changed ||= touches[i + 1].did !== did; seen.set(key, it);
    }
  }
  return [...seen.values()].filter((i) => !i.changed && i.tried > 1 && (i.tried > 2 || !speaks) && (i.touch === 'tap' || i.ways.size > 1));
}
/** Once more to the same screen, now as slowly as a person: an app may ignore a touch while something moves or right after
 *  another one. Answers what to tell the model, or '' when the touch does something after all. */
async function surelyDead(dead, again) {
  let left = dead.nth; const before = [], ways = dead.touch === 'tap' ? ['tap', 'tap'] : ['down', 'up'];
  for (const s of dead.steps) { if (['tap', 'up', 'down'].includes(s) && left-- === 0) break; before.push(s); }
  const r = await again([...before, { wait: 3000 }, 'tick', ...ways.flatMap((w) => [w, { wait: 3000 }]), 'tick', ways[0]]), last = r.ok ? r.touches.slice(-3) : [];
  if (last.length < 3 || last[0].on !== dead.text || last.some((t) => t.did !== last[0].did)) return '';
  const way = before.filter((s) => ['tap', 'up', 'down'].includes(s)), led = way.length ? `after these touches: ${way.slice(-8).join(', ')}` : 'when it had just opened';
  return `On this screen the bottom line offers something for a ${dead.touch}, but a ${dead.touch} changed nothing, also not after waiting three seconds: before and after it the glasses showed ${quoted(dead.text, 260)}. It was reached ${led}. Let the touch change what is seen, or leave it out of the bottom line there, for example when a limit is reached.`;
}
/** Touches in no particular order, the same ones every time. */
function wander(seed, steps, words) {
  const out = [];
  for (let i = 0, x = seed; i < steps; i++) {
    x = (x * 1103515245 + 12345) % 2147483648;
    const r = (x >> 8) % 10;
    if (words) out.push({ say: words[i % words.length] });                // whatever it listens for; never the same twice in a row
    out.push(r < 5 ? 'tap' : r < 8 ? 'down' : 'up');
    out.push({ wait: 600 });
    if (i % 5 === 4) out.push('tick');
  }
  return out;
}

const NORMAL = ['tick', { wait: 1500 }, 'tick', 'tap', { wait: 1500 }, 'tick', 'tap', { wait: 1000 }, 'down', { wait: 500 }, 'down', 'up', { wait: 500 }, 'tap', { wait: 1500 }, 'up', 'tick', 'tick'];
const SHORT = ['tick', { wait: 1500 }, 'tap', { wait: 1500 }, 'down', 'tap', { wait: 1500 }, 'up', 'tick'];

const MOST_PREVIEW = 16000;                                               // characters of one picture: more is shown in words
/** What the screen Apps shows of a new app: how it opens, and up to two more screens that look different. */
function previewOf(opens, later) {
  const looks = (s) => (s.shapes ? s.shapes.map((x) => Object.keys(x)[0]).join() : s.lines[0]), seen = new Set([looks(opens)]), out = [opens];
  for (const s of later) if (out.length < 3 && s.shapes && !seen.has(looks(s))) { seen.add(looks(s)); out.push(s); }
  return out.map((s) => (s.shapes && JSON.stringify(s.shapes).length <= MOST_PREVIEW ? { shapes: s.shapes, bottom: s.bottom, words: s.words } : { lines: s.lines }));
}

/** The sentences the app hears, tried: { about, problem }. Lines that do not work are taken out of about, so that whatever
 *  comes of the repair, the app is kept without them. problem: one sentence for the model, or ''. */
async function heard({ code, about, kept, hear }) {
  if (!about.hears) return { about, problem: '' };
  const bad = await hear({ code, about, kept }).catch(() => null);
  if (!bad) return { about: { ...about, hears: undefined }, problem: '' };
  if (!bad.length) return { about, problem: '' };
  const left = Object.fromEntries(Object.entries(about.hears).map(([lang, lines]) => [lang, lines.filter((l) => !bad.some((b) => b.lang === lang && b.line === (l.say ?? l)))]).filter(([, lines]) => lines.length));
  return { about: { ...about, hears: Object.keys(left).length ? left : undefined }, problem: `said(g, words, found) does not work for the line "${bad[0].line}": ${bad[0].error}${bad.length > 1 ? ` The same or something like it for: ${bad.slice(1, 6).map((b) => `"${b.line}"`).join(', ')}.` : ''}` };
}

/** Read it and run it. -> { problems: [], broken, preview }. broken: it cannot be used as it is; problems
 *  without that are faults someone could live with. preview: its first finished screen and up to two more, made-up data and all:
 *  [{ shapes, bottom, words } or { lines }]. about: the same, without the sentences that do not work. draws: an app that only shows text is told to draw. */
export async function checkApp({ code, about, lang = 'en', connected = [], draws = false, run = tryApp, hear = trySaid }) {
  connected = kindsOf(connected).all;
  const read = readProblems(code, about, connected);
  if (read.length) return { problems: read, broken: true, preview: null };
  const said = SAID[lang] ?? SAID.en, told = TOLD[lang] ?? TOLD.en;
  const talk = (steps, words) => steps.flatMap((s) => (s === 'tap' ? [{ say: words.shift() ?? '' }, 'tap'] : [s]))   // what is said waits for the next g.listen;
  const goes = async (steps, answers) => {
    try { return { ...await run({ code, about, lang, steps, answers }), steps }; } catch (e) { return { ok: false, error: `It could not be run: ${e.message}`, line: 0, screens: [], calls: [], log: [], warnings: [] }; }
  };
  const speaks = /\.listen\s*\(/.test(code), asks = /\.ask\s*\(/.test(code), looks = about.uses.length > 0;
  const steps = (list, words) => (speaks ? talk(list, [...words]) : list);
  const led = (r) => r.touches?.slice(0, r.touched ?? 0) ?? [];
  const failed = (r, how) => `${r.error}${r.line ? ` (line ${r.line}: ${lineOf(code, r.line)})` : ''}${how}${led(r).length ? `. Touches before it: ${led(r).slice(-8).map((t) => t.touch).join(', ')}. Before the last of them the glasses showed ${quoted(led(r).at(-1).on, 200)}.` : ''}`;

  // 1. As it should go
  const good = await goes(steps(NORMAL, said), { ask: async () => told, choices: choicesIn(connected), use: madeUp(connected) });
  if (!good.ok) return { problems: [failed(good, '')], broken: true, preview: null, nearly: Boolean(good.screens?.length) };
  const first = good.screens.filter((s) => textOf(s).trim());
  if (!first.length) return { problems: ['Nothing was shown: start() has to call g.draw or g.show at once.'], broken: true, preview: null };
  // The preview: the last screen before the first touch, when what it waited for has arrived
  const touched = good.screens.findIndex((s) => ['tap', 'up', 'down'].includes(s.after));
  const opens = (touched > 0 ? good.screens.slice(0, touched) : good.screens).filter((s) => textOf(s).trim()).at(-1) ?? first[0];
  const preview = previewOf(opens, good.screens.slice(good.screens.indexOf(opens) + 1));
  const problems = [...languageProblem(first, lang), ...screenProblems(good.screens, ''), ...(good.warnings ?? [])];
  if (draws && !good.screens.some((s) => s.shapes) && !/\bshapes\b/.test(code)) problems.push('The app only shows text. Draw its main screen with g.draw: one large number, ring, line or symbol that is understood at the first glance.');
  const walks = [];
  for (const seed of [7, 4242, 99, 31337, 5]) {
    const r = await goes(wander(seed, 80, speaks ? [...said, '7', '30', '4 May', '112', 'blue', '9.50', '18:30'] : null), { ask: async () => told, choices: choicesIn(connected), use: madeUp(connected) });
    if (!r.ok && /too often/.test(r.error)) { walks.push(r); continue; }     // these touches are quicker than anyone's
    if (!r.ok) { problems.push(failed(r, ' after a number of taps and swipes')); break; }
    walks.push(r); problems.push(...screenProblems(r.screens, ' and a number of taps and swipes'));
  }
  for (const dead of deadTouches([good, ...walks], speaks).slice(0, 4)) {
    const said = await surelyDead(dead, (list) => goes(list, { ask: async () => told, choices: choicesIn(connected), use: madeUp(connected) }));
    if (said) { problems.push(said); break; }
  }
  // Written, and never reached: a "listen(g)" that nothing calls, a calendar in USES that is not asked
  const did = [good, ...walks].flatMap((r) => r.calls ?? []);
  if (walks.length === 5) {
    if (speaks && !did.some((c) => c.op === 'listen')) problems.push('The code has g.listen, but no touch ever led to it. The glasses only call start, tap, up, down and tick: call g.listen from one of them.');
    for (const u of about.uses ?? []) if (!did.some((c) => c.op === 'use' && c.connector === u.connector)) problems.push(`USES names "${u.connector}", but the app never asked it for anything, neither at the start nor after many touches. Get what it shows with g.use, or leave USES out.`);
  }
  const changes = new Set(connected.flatMap((c) => c.tools.filter((t) => !t.reads).map((t) => `${c.id} ${t.name}`)));

  // 2. Nothing there, nothing said; 3. everything refused
  if (looks || asks || speaks) {
    const others = [
      [' when nothing was found or said', { ask: async () => '', choices: choicesIn(connected), use: madeUp(connected, { nothing: true }) }],
      [' when the answer was no', { ask: async () => { throw refuse('The model did not answer. Try again in a moment.', 'failed'); }, use: async () => { throw refuse('You said no to that.', 'no'); } }],
    ];
    for (const [how, answers] of others) {
      const r = await goes(steps(SHORT, []), answers);
      if (!r.ok) problems.push(failed(r, how));
      else problems.push(...screenProblems(r.screens, how), ...(r.screens.some((s) => textOf(s).trim()) ? [] : [`Nothing was shown${how}.`]));
    }
  }
  // Before the first touch the app may only look
  if (changes.size) {
    const early = await goes(['tick', { wait: 1500 }, 'tick', 'tick'], { ask: async () => told, choices: choicesIn(connected), use: madeUp(connected) });
    const did = (early.calls ?? []).find((c) => c.op === 'use' && changes.has(`${c.connector} ${c.tool}`));
    if (did) problems.push(`The app called "${did.tool}", which changes something, before the wearer touched anything. Call it only from a tap that says so.`);
  }
  const says = await heard({ code, about, kept: good.kept, hear });
  if (says.problem) problems.unshift(says.problem);                         // first: of many only six are told
  const heads = new Set(), once = problems.filter((p) => { const h = p.split(' (The picture ')[0]; return !heads.has(h) && heads.add(h); });
  return { problems: once.slice(0, 6), broken: false, preview, about: says.about };
}
