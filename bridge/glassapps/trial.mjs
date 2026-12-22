// A trial run of an app that was just written: made-up touches, made-up answers, no display, no
// connector, no model, nothing kept. The time goes by at once, so a minute takes no minute. At the
// end it is opened a second time with what it kept: many an app breaks on its own notes.
import { openBox } from './box.mjs';
import { layout, seen } from './screen.mjs';
import { checkAbout } from './store.mjs';

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const STEPS = ['tap', 'down', 'up', { wait: 3000 }, 'tap', 'tap'];
const LONGEST = 30000;                     // of the whole trial, in real time

/** See docs/lanes/runtime.md. -> { ok, error, line, screens: [{ after, lines, page, pages }], touches: [{ touch, on, did }], calls, log, warnings, kept } */
export async function tryApp(trial) {
  const first = await once(trial);
  if (!first.ok || !Object.keys(first.kept).length || trial.steps?.length === 0) return first;
  const again = await once({ ...trial, kept: first.kept, steps: ['tap'] });
  return again.ok ? first : { ...first, ok: false, line: again.line, error: `When the app is opened again, with what it kept: ${again.error}` };
}
const EMPTY = /\[object |\bundefined\b|\bNaN\b|\[Function|Invalid Date/;
const nameOf = (text) => text.match(/\[object[^\]]*\]?|\bundefined\b|\bNaN\b|\[Function|Invalid Date/)[0];
async function once({ code, about = { name: 'App' }, lang = 'en', steps = STEPS, answers = {}, kept = {}, tools = null }) {
  const out = { ok: false, error: '', line: 0, screens: [], touches: [], calls: [], log: [], warnings: [], kept: { ...kept } };
  let tidy;
  try { tidy = checkAbout(about); } catch (e) { out.error = e.message; return out; }
  // tools: { connector: [names] }, what is really connected, when the builder knows it
  if (tools) for (const u of tidy.uses) {
    const has = Object.hasOwn(tools, u.connector) ? tools[u.connector] : null, wrongOne = has && u.tools.find((t) => !has.includes(t));
    if (!has) out.error = `"uses" names the connector "${u.connector}", and there is none. There is: ${Object.keys(tools).join(', ') || 'no connector'}.`;
    else if (wrongOne) out.error = `The connector "${u.connector}" has no tool "${wrongOne}". It has: ${has.join(', ')}.`;
    if (out.error) return out;
  }
  const said = [], open = new Set();
  let after = 'start', last = '', over = false, lates = 0, newest = null, page = 0, pages = 1, marked = false, has = [], did = 0;     // did: screens drawn and calls made so far
  const wrong = (error, line = 0) => { if (!out.error) { out.error = error; out.line = line; } };
  const warn = (text) => { if (!out.warnings.includes(text)) out.warnings.push(text); };
  const answer = async ({ id, op, args }) => {
    did++;
    out.calls.push({ after, op, ...args });
    if (op === 'ask' && EMPTY.test(args.text)) wrong(`g.ask is sent "${nameOf(args.text)}": a value is missing, or an object is not text. Use JSON.stringify(...) for an object.`);
    const use = tidy.uses.find((u) => u.connector === args.connector);
    if (op === 'use' && !use?.tools.includes(args.tool)) {
      wrong(`The app calls g.use(${JSON.stringify(args.connector)}, ${JSON.stringify(args.tool)}), but "uses" in about.json does not name that tool. It names: ${tidy.uses.map((u) => `${u.connector} (${u.tools.join(', ')})`).join('; ') || 'nothing'}.`);
      return box.refuse(id, 'This app may not use that.', 'not-allowed');
    }
    try {
      const value = op === 'listen' ? said.shift() ?? answers.listen ?? 'hello' : op === 'ask' ? await (answers.ask?.(args.text) ?? 'A short answer.') : await (answers.use?.(args.connector, args.tool, args.args) ?? {});
      return box.answer(id, value ?? null);
    } catch (e) { return box.refuse(id, e.message, e.code ?? 'failed'); }
  };
  const box = openBox({
    code, lang, kept, trial: true,
    on: {
      show(screen) {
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
        last = key;
        if (out.screens.length > 200) out.screens.shift();
      },
      save: (changed) => { for (const [k, v] of changed) out.kept[k] = JSON.parse(v); },
      call(c) { const p = answer(c).finally(() => open.delete(p)); open.add(p); },
      failed: (e) => wrong(`${e.ours && e.what !== 'code' && e.code !== 'limit' && !e.message.startsWith('g.') ? `An error was not caught in ${e.what}: ${e.message}` : e.message}${e.hint ? ` ${e.hint}` : ''}`, e.line),
      late() { lates++; wrong(`The app works for more than half a second without a pause after "${after}". Is there a loop that does not end?`); },
      remind: (r) => { out.calls.push({ after, op: 'remind', ...(r.none ? { none: true } : { at: r.at, text: r.text }) }); },
      log: (line) => { out.log.push(line); },
      close() { over = true; },
      ended: (why) => { over = true; wrong(why === 'slow' ? `The app does not come back after "${after}". Is there a loop that does not end?` : 'The app used up its memory, or broke the engine it runs in.'); },
    },
  });
  function lay() { const l = layout(newest, { name: tidy.name, page, follow: has.includes('up') && has.includes('down') }); page = l.page; pages = l.pages; marked = l.marked; return l; }
  /** A swipe turns a page first, as on the glasses. */
  function turns(what) {
    if (!newest || pages < 2 || marked || (what === 'up' ? page === 0 : page === pages - 1)) return false;
    page += what === 'up' ? -1 : 1; did++;
    const l = lay();
    out.screens.push({ after, lines: l.lines, page: l.page + 1, pages: l.pages }); last = l.lines.join('\n');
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
    if (!out.screens.length && !over) wrong('The app shows nothing when it opens: start(g) has to call g.show(...).');
    for (const step of steps) {
      if (over || lates || (out.error && !out.screens.length)) break;
      after = typeof step === 'string' ? step : step.say !== undefined ? 'say' : 'wait';
      if (['tap', 'up', 'down'].includes(step)) out.touches.push({ touch: step, on: last, did });            // for the builder: a touch that does nothing
      if (typeof step === 'string') { if (['tap', 'up', 'down', 'tick'].includes(step)) { if (step === 'tick') await box.wait(1000); else if (!(step !== 'tap' && turns(step))) await box.event(step); } }
      else if (step.say !== undefined) { said.push(String(step.say)); continue; }                     // for the next g.listen
      else if (step.wait) await box.wait(Number(step.wait) || 1000);
      await settle();
    }
    const stands = newest ? [newest.top, ...newest.body].join(' ') : '';
    if (!over && !open.size && /\b(?:loading|one moment|please wait|thinking)\b|请稍等|正在加载/i.test(stands)) wrong('The last screen still says that the app is busy, but nothing is under way. Did something fail after it? Write await before every call of an async function: await this.load(g).');
  })();
  let timer;
  await Promise.race([all, new Promise((r) => { timer = setTimeout(() => { wrong('The trial run took too long.'); r(); }, LONGEST); })]);
  clearTimeout(timer);
  box.end();
  out.ok = !out.error;
  return out;
}
