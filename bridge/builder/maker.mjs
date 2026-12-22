// From a wish to a working app. The model writes; the app is read and run with made-up data (check.mjs);
// what went wrong goes back to the model, a few times at most; then the app is saved as a new version.
//
// Only this leaves for the model: the wish, the app's code, what a trial run with made-up data found,
// and the names of what connectors can do. Never what is in a connector, an app's storage or the talk.
import crypto from 'node:crypto';
import { instructions, firstMessage, fixMessage, readReply, MAX_CODE } from './prompt.mjs';
import { checkApp } from './check.mjs';
import { costOf } from './model.mjs';
import { MAX_REQUEST } from '../apps.mjs';

const CORRECTIONS = 3;                     // times the model may correct an app that does not work
const MOST_JOBS = 3;                       // apps being made at the same time; they are made one after the other
const CURRENT_FOR = 20 * 60000;            // "make the text shorter" is about the app looked at this long ago at most
const ANSWER_WITHIN = 3 * 60000;          // the question is on the display: what is said within this time answers it
const newId = () => crypto.randomBytes(6).toString('hex');
const fail = (message, status = 400) => Object.assign(new Error(message), { status });

const RAN_OUT = 'The model ran out of room before the app was finished. Ask for something simpler, or choose another model to build apps.';
const DECLINED = 'The model declined to build this. Say it in other words, or choose another model to build apps.';
const NOT_RUNNING = 'The model could not get this app to work. Say it in other words, or ask for something simpler.';
const OPEN_QUESTION = { en: 'What should the app do?', zh: '这个应用要做什么？', 'zh-Hant': '這個應用要做什麼？' };

/** store: the glasses apps (glassapps/store.mjs). connected(): what is connected, [{ id, name, tools }].
 *  runner: runs them (glassapps/runner.mjs); an open app is closed before it is changed.
 *  builder(): { provider, service } (model.mjs). inTurn(fn): one build at a time. before(): run first, such as
 *  giving a local model more room. told(e): an error in plain words. */
export function makeMaker({ store, runner, connected = async () => [], builder, inTurn, before = async () => {}, told = (e) => e.message, log = () => {}, check = checkApp, now = Date.now }) {
  const jobs = new Map();                  // id -> what is being made, waits for an answer, or did not work
  const done = new Map();                  // id -> { name, change, note, at }: finished a moment ago, for the glasses
  let current = { id: '', at: 0 }, waiting = { id: '', until: 0 };

  // "Make the text shorter" is about the app that was open last
  for (const [what, appOf] of [['open', (id) => id], ['close', (s) => runner.openNow().find((o) => o.session === s)?.app]]) {
    const does = runner[what];
    runner[what] = (first, ...more) => { const app = appOf(first); if (app) look(app); return does(first, ...more); };
  }

  const busy = (job) => job && (job.state === 'building' || job.state === 'asking');
  function look(id) { current = { id, at: now() }; }
  const currentId = () => {
    if (!current.id || now() - current.at > CURRENT_FOR) return '';
    try { store.get(current.id); return current.id; } catch { return ''; }
  };

  function begin(request, { id = '', lang = 'en', unclear = false, from = 'computer' } = {}) {
    const wish = String(request ?? '').replace(/\s+/g, ' ').trim();
    if (!wish) throw fail('Describe what to build first.');
    if (wish.length > MAX_REQUEST) throw fail(`Keep the description under ${MAX_REQUEST} characters.`);
    const was = id ? store.get(id) : null;                                  // "not here any more" if it was deleted
    if (id && busy(jobs.get(id))) throw fail('It is being changed right now. Wait for that to finish, then ask for the next change.', 409);
    if ([...jobs.values()].filter((j) => j.state === 'building').length >= MOST_JOBS) throw fail('Three apps are being built already. Wait for one to finish.', 429);
    // One that came with CanUEven is not changed: the change becomes an app of the owner's own
    const mine = was && !was.included;
    const job = { id: mine ? id : newId(), base: id, wish, lang, from, change: Boolean(mine), name: was?.name ?? '', state: 'building', step: 'waiting', round: 0, written: 0, thinking: 0,
      question: '', asked: null, error: '', cannot: false, startedAt: now(), began: 0, stop: new AbortController() };
    jobs.set(job.id, job); done.delete(job.id);
    if (unclear) { job.state = 'asking'; job.question = OPEN_QUESTION[lang] ?? OPEN_QUESTION.en; job.open = true; } else queue(job);
    return job;
  }

  function queue(job) {
    job.state = 'building'; job.step = 'waiting';
    inTurn(() => make(job)).catch((e) => { job.state = 'failed'; job.error = told(e); });
  }

  /** The glasses show this app's question: the next thing said is its answer. */
  function expect(id) { if (jobs.get(id)?.state === 'asking') waiting = { id, until: now() + ANSWER_WITHIN }; }
  const answering = () => (waiting.id && now() < waiting.until && jobs.get(waiting.id)?.state === 'asking' ? waiting.id : '');

  /** The answer to the one question; '' means "you decide". */
  function answer(id, text) {
    const job = jobs.get(id);
    if (job?.state !== 'asking') throw fail('That question is not open any more.', 409);
    const said = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_REQUEST);
    waiting = { id: '', until: 0 };
    if (job.open) {                                                        // nothing was said yet about what it should do
      if (!said) { jobs.delete(id); return null; }
      job.wish = said; job.open = false;
    }
    job.asked = { question: job.question, answer: said }; job.question = ''; job.stop = new AbortController();
    queue(job);
    return job;
  }

  async function make(job) {
    if (job.stop.signal.aborted) return;
    const t0 = now();
    let { provider, service } = builder();
    job.began = t0; job.step = 'writing';
    try {
      await before();
      const there = await connected();
      const was = job.base ? store.get(job.base) : null;
      const talk = [{ role: 'user', content: firstMessage({ wish: job.wish, lang: job.lang, connected: there, asked: job.asked, most: provider.cloud ? 40000 : 8000, current: was && { ...was, code: store.code(job.base) } }) }];
      const used = { in: 0, out: 0 };
      let best = null, model = '';
      for (job.round = 0; job.round <= CORRECTIONS; job.round++) {
        job.step = job.round ? 'fixing' : 'writing'; job.written = 0; job.thinking = 0;
        let got;
        try {
          ({ provider, service } = builder());                              // Work IQ switched on meanwhile: nothing more goes to a cloud service
          got = await provider.ask({ system: instructions(), history: talk, cancel: job.stop.signal,
            onProgress: ({ thinking, answer: a }) => { job.thinking = thinking?.length || 0; job.written = a?.length || 0; },
            most: provider.cloud ? 32000 : 8000, timeoutMs: 15 * 60000, effort: 'medium', count: true });
          model = got.model;
          used.in += got.usage?.in ?? 0; used.out += got.usage?.out ?? 0;
          if (got.refused) throw new Error(DECLINED);
          if (got.message?.stopped === 'length') throw new Error(RAN_OUT);
        } catch (e) {
          if (best && !best.broken && !job.stop.signal.aborted) { log(`a correction did not arrive (${told(e)}); the version before it is kept`); break; }
          throw e;
        }
        const reply = String(got.message?.content ?? '').slice(0, 3 * MAX_CODE);
        const read = readReply(reply, { wish: job.wish, known: was });
        if (!best && read.cannot) { job.state = 'failed'; job.cannot = true; job.error = read.cannot; log(`no app: the model said it cannot be done (${now() - t0} ms)`); return; }
        if (!best && read.question && !job.asked) { job.state = 'asking'; job.question = read.question; log('the model asks one question first'); return; }
        job.step = 'trying';
        const seen = read.code ? await check({ code: read.code, about: read.about, lang: job.lang, connected: there })
          : { problems: [read.question ? 'No more questions: decide yourself, and answer with the finished app.' : read.problem ?? 'That was not an app. Answer with the finished app.'], broken: true, nothing: true };
        if (job.stop.signal.aborted) return;
        // Faults that can be lived with are kept only when nothing better comes; a later try can be worse.
        if (!seen.nothing && (!best || (best.broken && !seen.broken) || (best.broken === seen.broken && seen.problems.length < best.problems.length))) best = { ...read, ...seen };
        if (!seen.problems.length) break;
        log(`the app has ${seen.broken ? 'a fault' : 'small faults'} (try ${job.round + 1})`, `| ${seen.problems.join(' | ')}`);
        talk.push({ role: 'assistant', content: reply || '(nothing)' }, { role: 'user', content: seen.nothing ? seen.problems[0] : fixMessage(seen.problems) });
        if (talk.length > 5) talk.splice(1, talk.length - 5);                // the wish, and the last two tries: a local model has little room
      }
      if (!best || best.broken) throw new Error(NOT_RUNNING);
      if (job.change) { store.get(job.id); runner.drop(job.id); }                                   // deleted meanwhile: it stays deleted
      const name = freeName(best.about.name, job.id), cost = costOf(service, model, used.in ? used : null);
      store.save(job.id, { ...best.about, name, request: was?.request || was?.name || job.wish, asked: job.wish, model, cost, preview: best.preview, lang: job.lang }, best.code);
      jobs.delete(job.id);
      const note = best.problems.length ? 'It works, but the trial run found something small that the model could not put right.' : '';
      done.set(job.id, { name, change: job.change, note, at: now() });
      look(job.id);
      log(`glasses app ${job.change ? 'changed' : 'built'} by ${model}: ${best.code.length} chars, ${Math.min(job.round, CORRECTIONS)} corrections, ${now() - t0} ms`, `| "${job.wish}"`);
    } catch (e) {
      if (job.stop.signal.aborted) return;
      job.state = 'failed'; job.error = told(e);
      log(`glasses app not ${job.change ? 'changed' : 'built'}: ${job.error}`);
    }
  }

  /** "open Timer" has to mean one app. */
  function freeName(name, id) {
    const taken = new Set(store.list().filter((a) => a.id !== id).map((a) => a.name.toLowerCase()));
    let free = name;
    for (let n = 2; taken.has(free.toLowerCase()); n++) free = `${name} ${n}`;
    return free;
  }

  const view = (job) => ({ id: job.id, name: job.name || job.wish, request: job.wish, state: job.state, step: job.step, round: job.round, written: job.written, thinking: job.thinking, change: job.change,
    question: job.question, error: job.error, cannot: job.cannot, began: job.began, startedAt: job.startedAt, lang: job.lang });

  return {
    begin, answer, expect, answering, look, currentId,
    job: (id) => (jobs.has(id) ? view(jobs.get(id)) : null),
    jobs: () => [...jobs.values()].map(view),
    names: () => store.list().map(({ id, name, included }) => ({ id, name, included })),
    undo(id) {
      if (busy(jobs.get(id))) throw fail('It is being changed right now. Undo when that is done.', 409);
      runner.drop(id); store.undo(id); jobs.delete(id); done.delete(id); look(id);
      return store.get(id);
    },
    /** The apps for the screen, newest first. */
    list: () => store.list().map(({ id, name, about, uses, included, request, asked, model, cost, preview, lang, updated, canUndo }) => ({
      id, name, about, uses, included, request, asked, model, cost, preview, lang, updated, canUndo, kept: store.keptSize(id), fault: Boolean(runner.fault(id)), allowed: store.allowed(id).yes.map(({ connector, name }) => ({ connector, name })) })),
    /** It stopped with a mistake while it was really used. The model hears where and what kind, never the
     *  message: that can quote what a connector sent. */
    repair(id, lang) {
      const f = runner.fault(id), line = f?.line > 0 ? store.code(id).split('\n')[f.line - 1]?.trim().slice(0, 200) : '';
      if (!f) throw fail('This app has not stopped with a mistake.');
      const kind = String(f.message).match(/\b([A-Z][a-z]+Error)\b/)?.[1] ?? 'an error';
      return begin(`Correct the mistake that stopped the app while it was used: ${kind}${/^[a-z]{2,12}$/i.test(f.what ?? '') ? ` in ${f.what}` : ''}${line ? `, line ${f.line}: ${line}` : ''}`.slice(0, MAX_REQUEST), { id, lang });
    },
    remove(id) {
      if (busy(jobs.get(id))) throw fail('It is being changed right now. Delete it when that is done.', 409);
      runner.drop(id); store.remove(id); jobs.delete(id); done.delete(id);
    },
    /** Stop making it, or take a failed one off the list. An app that is there stays. */
    drop(id) { jobs.get(id)?.stop.abort(); jobs.delete(id); done.delete(id); },
    /** For the glasses: how is it going? { state: 'building' | 'asking' | 'failed' | 'ready' | 'gone', ... } */
    news(id) {
      const job = jobs.get(id);
      if (job) return view(job);
      const d = done.get(id);
      return d ? { id, state: 'ready', name: d.name, change: d.change, note: d.note } : { id, state: 'gone' };
    },
  };
}
