// A trial run of an app that was just written: made-up touches, made-up answers, no display, no
// connector, no model, nothing kept. The time goes by at once, so a minute takes no minute. At the
// end it is opened a second time with what it kept: many an app breaks on its own notes.
import { openBox } from './box.mjs';
import { layout, under, underIsCut, seen } from './screen.mjs';
import { wordsIn } from './picture.mjs';
import { checkAbout } from './store.mjs';
import { hearsOf, sentenceOf, whatFits } from './hears.mjs';

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const STEPS = ['tap', 'down', 'up', { wait: 3000 }, 'tap', 'tap'];
const LONGEST = 30000;                     // of the whole trial, in real time

/** Tries an app with made-up answers; it touches no storage, connector, model or display.
 *  steps: ['tap', 'down', 'up', 'tick', { wait: 3000 }, { say: 'a spoken answer' }]
 *  answers: { ask: (text) => '...', use: (connector, tool, args) => ({...}) }, both may be async
 *  tools: { calendar: ['events'] }, what is really connected, so that a made-up connector or tool is found
 *  error is a sentence for the model, line the line of app.js it is about (0: not known).
 *  -> { ok, error, line, screens: [{ after, lines, page, pages, shapes?, words?, bottom? }], touches: [{ touch, on, did }], calls, log, warnings, kept } */
export async function tryApp(trial) {
  const first = await once(trial);
  if (!first.ok || !Object.keys(first.kept).length || trial.steps?.length === 0) return first;
  const again = await once({ ...trial, kept: first.kept, steps: ['tap'] });
  return again.ok ? first : { ...first, ok: false, line: again.line, error: `When the app is opened again, with what it kept: ${again.error}` };
}
const EMPTY = /\[object |\bundefined\b|\bNaN\b|\[Function|Invalid Date/;
/** A text or icon that stands where the bottom line is, or ''. */
const lowest = (shapes) => { const s = shapes.find((x) => (x.text || x.icon) && x.at?.[1] > 256); return s ? `"${s.text ?? s.icon}"` : ''; };
const nameOf = (text) => text.match(/\[object[^\]]*\]?|\bundefined\b|\bNaN\b|\[Function|Invalid Date/)[0];
async function once({ code, about = { name: 'App' }, lang = 'en', steps = STEPS, answers = {}, kept = {}, tools = null }) {
  const out = { ok: false, error: '', line: 0, screens: [], touches: [], calls: [], log: [], warnings: [], kept: { ...kept } };
  let tidy;
  try { tidy = checkAbout(about); } catch (e) { out.error = e.message; return out; }
  // tools: { connector: [names] }, what is really connected, when the builder knows it
  if (tools) for (const u of tidy.uses.filter((x) => x.connector !== 'memory')) {
    const has = Object.hasOwn(tools, u.connector) ? tools[u.connector] : null, wrongOne = has && u.tools.find((t) => !has.includes(t));
    if (!has) out.error = `"uses" names the connector "${u.connector}", and there is none. There is: ${Object.keys(tools).join(', ') || 'no connector'}.`;
    else if (wrongOne) out.error = `The connector "${u.connector}" has no tool "${wrongOne}". It has: ${has.join(', ')}.`;
    if (out.error) return out;
  }
  const said = [], open = new Set(), tag = !tidy.uses.some((u) => u.connector !== 'memory') ? '' : lang === 'en' ? 'Sample' : '示例';
  let after = 'start', last = '', stood = '', over = false, lates = 0, newest = null, page = 0, pages = 1, marked = false, has = [], did = 0;     // did: screens drawn and calls made so far
  const wrong = (error, line = 0) => { if (!out.error) { out.error = error; out.line = line; out.touched = out.touches.length; } };      // touched: how many touches came before it
  const warn = (text) => { if (!out.warnings.includes(text)) out.warnings.push(text); };
  const answer = async ({ id, op, args }) => {
    did++;
    out.calls.push({ after, op, ...args });
    if (op === 'ask' && EMPTY.test(args.text)) wrong(`g.ask is sent "${nameOf(args.text)}": a value is missing, or an object is not text. Use JSON.stringify(...) for an object.`);
    const use = tidy.uses.find((u) => u.connector === args.connector);
    if ((op === 'use' || op === 'choices') && !use?.tools.includes(args.tool)) {
      wrong(`The app calls g.${op}(${JSON.stringify(args.connector)}, ${JSON.stringify(args.tool)}), but "uses" in about.json does not name that tool. It names: ${tidy.uses.map((u) => `${u.connector} (${u.tools.join(', ')})`).join('; ') || 'nothing'}.`);
      return box.refuse(id, 'This app may not use that.', 'not-allowed');
    }
    if (op === 'has') return box.answer(id, Boolean(use));
    // the memory: always a made-up line, never a real one, whoever gives the answers
    if (op === 'use' && args.connector === 'memory') {
      const about = args.args?.about;
      if (about !== undefined && !use.about.includes(about)) return box.refuse(id, '"about" has to be one of the subjects in about.json.', 'not-allowed');
      const lines = [{ said: `A made-up remark about ${about ?? use.about[0]}.`, at: Date.now() - 86400000, day: new Date(Date.now() - 86400000).toISOString().slice(0, 10) }];
      box.guard(lines.map((l) => l.said), 'What was said is not kept by an app. Ask again instead.');
      return box.answer(id, { lines });
    }
    try {
      const value = op === 'choices' ? await (answers.choices?.(args.connector, args.tool, args.field) ?? []) : op === 'listen' ? said.shift() ?? answers.listen ?? 'hello' : op === 'ask' ? await (answers.ask?.(args.text) ?? 'A short answer.') : await (answers.use?.(args.connector, args.tool, args.args) ?? {});
      return box.answer(id, value ?? null);
    } catch (e) { return box.refuse(id, e.message, e.code ?? 'failed'); }
  };
  const box = openBox({
    code, lang, kept, trial: true,
    on: {
      show(screen) {
        if (screen.shapes) { drawn(screen); return; }
        newest = screen; page = 0;
        const l = lay(), key = l.lines.join('\n');
        const all = [screen.top, ...screen.body, screen.bottom].map((x) => x ?? '').join('\n');
        if (EMPTY.test(all)) wrong(`A screen after "${after}" shows "${nameOf(all)}": a value is missing or is not text.`);
        if (!screen.body.join('').trim()) warn(`A screen after "${after}" has an empty body. g.show takes { top, body, bottom }.`);
        if ([...all].some((c) => /\p{Extended_Pictographic}/u.test(c) && !seen(c))) warn('A screen uses emoji. The glasses cannot draw them, so they are left out.');
        if (/<\/?(?:b|i|br|p|div|span|h\d)\b[^>]*>|\*\*\w/.test(all)) warn('A screen has HTML or Markdown in it. The glasses show it as it is written.');
        if (screen.bottom && seen(screen.bottom).trim() && !l.lines.at(-1).replace(/\s+/g, ' ').includes(seen(screen.bottom).replace(/\s+/g, ' ').trim())) warn(`The bottom line is too long and is cut: "${l.lines.at(-1)}".`);
        if (screen.top && l.lines[0].endsWith('...') && !seen(screen.top).trim().endsWith('...')) warn(`The top line is too long and is cut: "${l.lines[0]}".`);
        did += key !== last;
        if (key !== last) out.screens.push({ after, lines: l.lines, page: l.page + 1, pages: l.pages });
        last = stood = key;
        if (out.screens.length > 200) out.screens.shift();
      },
      save: (changed) => { for (const [k, v] of changed) out.kept[k] = JSON.parse(v); },
      call(c) { const p = answer(c).finally(() => open.delete(p)); open.add(p); },
      failed: (e) => wrong(`${e.ours && e.what !== 'code' && e.code !== 'limit' && !e.message.startsWith('g.') ? `An error was not caught in ${e.what}: ${e.message}` : e.message}${e.hint ? ` ${e.hint}` : ''}`, e.line),
      late() { lates++; wrong(`The app works for more than half a second without a pause after "${after}". Is there a loop that does not end?`); },
      home: (h) => { out.calls.push({ after, op: 'home', ...(h.none ? { none: true } : { text: h.lines[0]?.text ?? '' }) }); },
      remind: (r) => { out.calls.push({ after, op: 'remind', ...(r.none ? { none: true } : { at: r.at, text: r.text }) }); },
      log: (line) => { out.log.push(line); },
      close() { over = true; },
      ended: (why) => { over = true; wrong(why === 'slow' ? `The app does not come back after "${after}". Is there a loop that does not end?` : 'The app used up its memory, or broke the engine it runs in.'); },
    },
  });
  /** A picture: { after, shapes, words, bottom, lines }, lines being what the glasses show when they take no pictures. */
  function drawn(screen) {
    newest = screen; page = 0; pages = 1; marked = false;
    const all = [screen.words, screen.bottom, ...wordsIn(screen.shapes)].map((x) => x ?? '').join('\n'), key = JSON.stringify(screen);
    for (const o of screen.odd) wrong(`g.draw after "${after}": ${o}`);
    if (EMPTY.test(all)) wrong(`A picture after "${after}" shows "${nameOf(all)}": a value is missing or is not text.`);
    if (!screen.shapes.length) wrong(`g.draw after "${after}" has no shapes.`);
    if (screen.mute) wrong(`g.draw after "${after}" has no words. Give words: the same screen in one or two short lines, for glasses that take no pictures.`);
    // with the made-up calendar, "Sample" stands before it
    if (screen.bottom && underIsCut(screen.bottom, tag)) warn(`The bottom line under a picture is too long and is cut${tag && !underIsCut(screen.bottom) ? ` when "${tag}" stands before it, as it does with the made-up calendar` : ''}: "${under(screen.bottom, '', tag)}".`);
    const low = lowest(screen.shapes); if (low) warn(`${low} is below y 256, where the bottom line stands. It will not be seen.`);
    did += key !== last;
    if (key !== last) out.screens.push({ after, shapes: screen.shapes, words: screen.words, bottom: under(screen.bottom, 'Double tap: close'), lines: layout({ top: null, body: screen.words, bottom: screen.bottom }, { name: tidy.name }).lines, page: 1, pages: 1 });
    last = key; stood = [screen.words, ...wordsIn(screen.shapes), under(screen.bottom, 'Double tap: close')].join('\n');
    if (out.screens.length > 200) out.screens.shift();
  }
  function lay() { const l = layout(newest, { name: tidy.name, page, follow: has.includes('up') && has.includes('down') }); page = l.page; pages = l.pages; marked = l.marked; return l; }
  /** A swipe turns a page first, as on the glasses. */
  function turns(what) {
    if (!newest || newest.shapes || pages < 2 || marked || (what === 'up' ? page === 0 : page === pages - 1)) return false;
    page += what === 'up' ? -1 : 1; did++;
    const l = lay();
    out.screens.push({ after, lines: l.lines, page: l.page + 1, pages: l.pages }); last = stood = l.lines.join('\n');
    return true;
  }
  /** Until everything the app is waiting for has been answered. */
  const settle = async () => { for (let i = 0; i < 40 && open.size && !over; i++) await Promise.race([Promise.all([...open]), sleep(500)]); };
  const all = (async () => {
    const ready = await box.ready;
    if (out.error || over) return;
    if (!ready.has.includes('start')) { wrong('The code never calls app({ start(g) { ... } }).'); return; }
    has = ready.has;
    await box.event('start'); await settle();
    if (!out.screens.length && !over) wrong('The app shows nothing when it opens: start(g) has to call g.draw(...) or g.show(...).');
    for (const step of steps) {
      if (over || lates || (out.error && !out.screens.length)) break;
      after = typeof step === 'string' ? step : step.say !== undefined ? 'say' : 'wait';
      if (['tap', 'up', 'down'].includes(step)) out.touches.push({ touch: step, on: stood, did });            // for the builder: a touch that does nothing
      if (typeof step === 'string') { if (['tap', 'up', 'down', 'tick'].includes(step)) { if (step === 'tick') await box.wait(1000); else if (!(step !== 'tap' && turns(step))) await box.event(step); } }
      else if (step.say !== undefined) { said.push(String(step.say)); continue; }                     // for the next g.listen
      else if (step.wait) await box.wait(Number(step.wait) || 1000);
      await settle();
    }
    const now = () => (newest?.shapes ? `${newest.words} ${wordsIn(newest.shapes).join(' ')}` : newest ? [newest.top, ...newest.body].join(' ') : ''), busy = /\b(?:loading|one moment|please wait|thinking)\b|请稍等|正在加载/i;
    if (!over && !open.size && !out.error && busy.test(now())) { await box.wait(2100); await settle(); }       // the next tick may be what ends it
    if (!over && !open.size && busy.test(now())) wrong('The last screen still says that the app is busy, but nothing is under way. Did something fail after it? Write await before every call of an async function: await this.load(g).');
  })();
  let timer;
  await Promise.race([all, new Promise((r) => { timer = setTimeout(() => { wrong('The trial run took too long.'); r(); }, LONGEST); })]);
  clearTimeout(timer);
  box.end();
  out.ok = !out.error;
  return out;
}

// ---- the sentences an app hears (api.md, "hears") ----
const SAID_MS = 1500, MADE_UP = { en: { text: 'apples', name: 'Maria', number: 3 }, zh: { text: '苹果', name: '小明', number: '三' } };
/** Tries said() with a made-up sentence for each line of about.hears, in a box like that of runner.say. kept: what the app keeps by then.
 *  -> [{ line, lang, error }], the lines that do not work, each error a sentence for the model. Nothing lasts. */
export async function trySaid({ code, about, kept = {} }) {
  const lines = hearsOf(about, { named: true }), out = [];
  for (let i = 0; i < lines.length; i += 3) {
    const errors = await Promise.all(lines.slice(i, i + 3).map((l) => sayOne(code, l, kept)));
    errors.forEach((error, k) => { if (error) out.push({ line: lines[i + k].say, lang: lines[i + k].lang, error }); });
  }
  return out;
}
async function sayOne(code, l, kept) {
  const text = sentenceOf(l, MADE_UP[l.lang]), one = { hears: { [l.lang]: [l.ask ? { say: l.say, ask: true } : l.say] } };
  const fit = await whatFits(text, one, { named: true });
  if (!fit) return 'No sentence fits this line.';
  let error = '', answer = '', screen = null, saves = false, notMine = false, isOver, timer;
  const over = new Promise((r) => { isOver = r; }), wrong = (e) => { error ||= e; isOver(); };
  const box = openBox({ code, lang: l.lang, kept, said: true, on: {
    show: (s) => { screen = s; }, save: () => { saves = true; }, notMine: () => { notMine = true; }, sentence: ({ text: t }) => { answer = t.trim(); }, settled: (what) => { if (what === 'said') isOver(); },
    failed: (e) => wrong(`${e.message}${e.hint ? ` ${e.hint}` : ''}${e.line ? ` (line ${e.line}: ${(code.split('\n')[e.line - 1] ?? '').trim().slice(0, 160)})` : ''}`),
    late: () => wrong('It works for more than half a second without a pause.'), ended: () => wrong('It does not come back.') } });
  try {
    const ready = await box.ready;
    if (error) return error;
    if (!ready.has.includes('said')) return 'The code has no said(g, words, found).';
    timer = setTimeout(() => wrong('It takes longer than a second and a half.'), SAID_MS);
    await Promise.all([box.said(fit.words, fit.found), over]);
  } finally { clearTimeout(timer); box.end(); }
  if (error) return error;
  // a person or a thing that is not there is not the app's; a number always is
  if (notMine) return !l.ask && l.gaps.length === 1 && l.gaps[0] === 'number' ? 'It answers false, so nothing happens.' : '';
  if (!screen && !answer) return 'It answers nothing: return one short sentence that says how things stand now.';
  if (l.ask && saves) return 'It calls g.save although found.ask is true. Then it may only look.';
  const words = !screen ? [] : screen.shapes ? [screen.words, ...wordsIn(screen.shapes)] : [screen.top, ...screen.body], seenOn = [answer, ...words].map((x) => x ?? '').join('\n');
  if (EMPTY.test(seenOn)) return `It says "${nameOf(seenOn)}": in said, this is empty until g.load fills it.`;
  return screen?.odd?.length ? `g.draw: ${screen.odd[0]}` : '';
}
