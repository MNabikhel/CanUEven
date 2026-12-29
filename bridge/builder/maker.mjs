// From a wish to a working app. The model writes; the app is read and run with made-up data (check.mjs);
// what went wrong goes back to the model, a few times at most; then the app is saved as a new version.
//
// Only this leaves for the model: the wish, the app's code, what a trial run with made-up data found,
// the names of what connectors can do, and, when an app is shaped by talking, the earlier sentences about
// that app (the caller passes only those the wearer agreed to; a private-sounding one never goes to a cloud
// service). Never what is in a connector, an app's storage, or other talk.
// A wish that surely fits one of five proven kinds (recipes.mjs) needs no model: atOnce() has it ready about a second later.
import { renames } from './together.mjs';
import crypto from 'node:crypto';
import { instructions, firstMessage, withoutNames, fixMessage, readReply, MAX_CODE } from './prompt.mjs';
import { checkApp } from './check.mjs';
import { companyFor, costOf, nameOf, sameBuilder, NO_MODEL, nobodyFor, notBuilt } from './model.mjs';
import { whoBuilds, sendToBuild } from './stays.mjs';
import { needsInternet, notForBuilder } from './wish.mjs';
import { sketchReader } from './sketch.mjs';
import { recipeFor, changedRecipe, appOf } from './recipes.mjs';
import { tryApp } from '../glassapps/trial.mjs';
import { MAX_REQUEST } from '../apps.mjs';
import { phonePage, plainSaveError } from '../lib.mjs';

const CORRECTIONS = 3;                     // times the model may correct an app that does not work
const MOST_JOBS = 3;                       // apps being made at the same time; they are made one after the other
const MOST_EARLIER = 6;                    // sentences said about an app before, that go with the next change
const LONGEST_IDEA = 40;
const RECENT_FOR = 3 * 60000;              // "make the text shorter" is about the app looked at this long ago at most
const JUST_NOW = 90000;                    // "make it shorter": speaking takes an app off the display, so this one was on it a moment ago
const ANSWER_WITHIN = 90000;               // the glasses say every half minute that the question is still on the display
/** The same complaints as before, whatever numbers are in them, and none fewer. */
const heads = (problems) => problems.map((p) => p.replace(/ Touches before it:.*$/s, '').replace(/\d+/g, ''));
const same = (now, before) => Boolean(before) && now.length > 0 && now.length >= before.length && heads(now).every((h) => heads(before).includes(h));
const flat = (s) => String(s).replace(/\s+/g, ' ');
// "call it Morning Reps": only then does a change give an app another name (a model likes to, also into another language)
const newId = () => crypto.randomBytes(6).toString('hex');
const fail = (message, status = 400) => Object.assign(new Error(message), { status });

const RAN_OUT = 'The model ran out of room before the app was finished. Ask for something simpler, or choose another model to build apps.';
export const DECLINED = 'The model declined to build this. Say it in other words, or choose another model to build apps.';
const FORGETS = 'The new version does not show what the old code saves. Go on reading and writing the same keys with g.load and g.save, in the same form, so that the wearer keeps their count or their list.';
const NOT_RUNNING = { en: 'The model could not get this app to work. Say it in other words, or ask for something simpler.', zh: '模型没能让这个应用运行起来。请换个说法，或者要一个简单一点的。', 'zh-Hant': '模型沒能讓這個應用運作起來。請換個說法，或者要一個簡單一點的。' };
const TOO_SMALL = { en: 'The model on your computer is too small for this app. On the computer, open Apps and choose a stronger model.', zh: '你电脑上的模型太小，做不出这个应用。请在电脑上打开“应用”，选一个更强的模型。', 'zh-Hant': '你電腦上的模型太小，做不出這個應用。請在電腦上打開「應用」，選一個更強的模型。' };
// Finished, and its file was held that second: said while it is tried again. Short: the picture has two lines for it
const NOT_YET = { en: 'Not saved yet: another program may be using its file.', zh: '还没保存：可能有别的程序正在用它的文件。', 'zh-Hant': '還沒儲存：可能有別的程式正在用它的檔案。' };
/** Is it an error of the store that can be over in a few seconds? (It says it in plain words, with status 500.) A full disk is not: somebody has to make room first. */
const notYet = (e) => !['ENOSPC', 'EDQUOT'].some((code) => e.code === code || e.message === plainSaveError({ code })) && (e.status === 500 || e.code === 'held' || ['EBUSY', 'EACCES', 'EPERM'].includes(e.code));
const OPEN_QUESTION = { en: 'What should the app do?', zh: '这个应用要做什么？', 'zh-Hant': '這個應用要做什麼？' };

// Off means off: what is shown where a build was under way when its switch was pressed
export const STOPPED_OFF = { en: 'Stopped: this app is switched off for the assistant.', zh: '已停止：这个应用对助手已关闭。', 'zh-Hant': '已停止：這個應用對助手已關閉。' };
export const stoppedByWorkIq = (to) => ({ en: `Stopped: Work IQ was switched on, so nothing more goes to ${to}.`, zh: `已停止：Work IQ 已开启，不会再向 ${to} 发送任何内容。`, 'zh-Hant': `已停止：Work IQ 已開啟，不會再向 ${to} 傳送任何內容。` });

// said at once, on the glasses and on the computer
const NO_INTERNET = {
  en: ['An app has no internet, so it cannot show {t}. Ask for one that works with what you say, like a counter or a list.', { weather: 'the weather', scores: 'live scores', prices: 'live prices' }],
  zh: ['应用不能上网，所以显示不了{t}。可以要一个用你自己说的内容的应用，比如计数器或清单。', { weather: '天气', scores: '实时比分', prices: '实时价格' }],
  'zh-Hant': ['應用不能上網，所以顯示不了{t}。可以要一個用你自己說的內容的應用，比如計數器或清單。', { weather: '天氣', scores: '即時比分', prices: '即時價格' }],
};
/** looksUp: something is connected that may know it (a service of the person's own choice): then the model decides. */
function mayWish(wish, lang, looksUp) {
  const needs = looksUp() ? '' : needsInternet(wish), [text, names] = NO_INTERNET[lang] ?? NO_INTERNET.en;
  if (needs) throw fail(text.replace('{t}', names[needs]));
}

/** store: the glasses apps (glassapps/store.mjs). connected(): what is connected, [{ id, name, tools }].
 *  looksUp(): is anything among that more than a calendar, so that it may know the weather or a price?
 *  runner: runs them (glassapps/runner.mjs); an open app is closed before it is changed.
 *  builder(): { provider, service } (model.mjs). inTurn(fn): one build at a time. before(): run first, such as
 *  giving a local model more room. told(e): an error in plain words. here(page): is that phone page still open?
 *  writable(id): throws while the files of an app cannot be written. again, most: ms between two tries to save, and for all.
 *  Two pages can be open (a phone and the computer): each has the app it looks at, and the question it was asked. */
export function makeMaker({ store, runner, connected = async () => [], looksUp = () => false, builder, inTurn, before = async () => {}, told = (e) => e.message, log = () => {}, check = checkApp, now = Date.now, here = () => true, writable = () => {}, again: againMs = 5000, most: mostMs = 60000 }) {
  const jobs = new Map();                  // id -> what is being made, waits for an answer, or did not work
  const done = new Map();                  // id -> { name, change, note, at }: finished a moment ago, for the glasses
  const offered = new Map();               // app id -> ideas already offered, none of them twice
  const stopped = new Set(), undone = new Map();                             // ids; id -> [[{ about, code }]]: what each undo took away, the last one at the end
  // By page ('' for the computer's own screens), the newest at the end. looks: { id, at, under }: the app it looked at last; under: one
  // that is still open, with an answer over it on the display. waits: { id, until }: the question it shows. opened: session -> its page
  const looks = new Map(), waits = new Map(), opened = new Map();
  const others = (page) => Boolean(page && phonePage() && page !== phonePage() && here(page));      // what a page left behind is anybody's
  const put = (map, what) => { map.delete(phonePage()); map.set(phonePage(), what); if (map.size > 20) map.delete(map.keys().next().value); };
  const noWait = (id) => { for (const [page, w] of waits) if (w.id === id) waits.delete(page); };

  // "Make the text shorter" is about the app that was open last
  for (const [what, appOf] of [['open', (id) => id], ['close', (s) => runner.openNow().find((o) => o.session === s)?.app]]) {
    const does = runner[what];
    runner[what] = (first, ...more) => {
      const app = appOf(first), page = phonePage(), got = (app && look(app), does(first, ...more));
      if (what === 'open') got?.then?.((it) => { if (it?.view?.id) opened.set(it.view.id, page); }, () => {});
      return got;
    };
  }

  const busy = (job) => job && (job.state === 'building' || job.state === 'asking');
  // a question of its own would never be "done": say what it waits for
  const inHand = (id, building) => (jobs.get(id)?.state === 'asking' ? 'It is waiting for your answer to a question. Answer that first, under Apps on the computer.' : building);
  function look(id) { put(looks, { id, at: now(), under: '' }); }
  /** The apps open on this page, the newest last: its own come after those of the computer's screens and of pages that are gone. */
  function openHere() {
    const all = runner.openNow(), own = (o) => Boolean(phonePage()) && opened.get(o.session) === phonePage();
    for (const s of opened.keys()) if (!all.some((o) => o.session === s)) opened.delete(s);
    return [...all.filter((o) => !own(o) && !others(opened.get(o.session))), ...all.filter(own)].map((o) => o.app);
  }
  /** The app a sentence can be about without naming it: { id, open }. open: on the display, or a moment ago.
   *  seen: the one the page says it shows. That one is meant, whatever was opened elsewhere since. */
  const currentApp = (seen = '') => {
    const own = phonePage() ? looks.get(phonePage()) : null;
    const last = own && (!own.id || now() - own.at <= RECENT_FOR) ? own : [...looks].filter(([page]) => !others(page)).at(-1)?.[1] ?? { id: '', at: 0, under: '' };
    const shown = (seen || openHere().filter((app) => app !== last.under).at(-1)) || undefined, id = shown ?? (now() - last.at <= RECENT_FOR ? last.id : '');
    try { if (id) store.get(id); } catch { return { id: '', open: false }; }
    return { id, open: Boolean(id) && (Boolean(shown) || now() - last.at <= JUST_NOW) };
  };

  function begin(request, { id = '', lang = 'en', unclear = false, from = 'computer', stays = false, tapped = false, looked = false, then = builder(), earlier = [] } = {}) {
    const wish = String(request ?? '').replace(/\s+/g, ' ').trim();
    if (!wish) throw fail('Describe what to build first.');
    if (wish.length > MAX_REQUEST) throw fail(`Keep the description under ${MAX_REQUEST} characters.`);
    if (!id) mayWish(wish, lang, looksUp);
    const was = id ? store.get(id) : null;                                  // "not here any more" if it was deleted
    if (id && busy(jobs.get(id))) throw fail(inHand(id, 'It is being changed right now. Wait for that to finish, then ask for the next change.'), 409);
    if ([...jobs.values()].filter((j) => j.state === 'building').length >= MOST_JOBS) throw fail('Three apps are being built already. Wait for one to finish.', 429);
    // One that came with CanUEven is not changed: the change becomes an app of the owner's own
    const mine = was && !was.included;
    const job = { id: mine ? id : newId(), base: id, wish, lang, from, change: Boolean(mine), name: was?.name ?? '', state: 'building', step: 'waiting', round: 0, written: 0, thinking: 0,
      tapped, looked, earlier: earlier.map((s) => oneSentence(s)).filter(Boolean).slice(-MOST_EARLIER), question: '', asked: null, error: '', cannot: false, startedAt: now(), began: 0, stop: new AbortController(), here: null,
      stays: stays === true || (id !== '' && store.stays(id)) };               // it goes to no cloud service (stays.mjs)
    job.chosen = then;                                                        // what was chosen when it was wished (sameBuilder)
    goesTo(job, whoBuilds(job, job.chosen));                                // refuses when it has to stay here and there is no model here
    for (const [other, j] of jobs) if (j.noModel && j.state === 'failed' && j.wish === wish && j.base === id) jobs.delete(other);      // said again: it is not there twice
    jobs.set(job.id, job); done.delete(job.id);
    if (unclear) { job.state = 'asking'; job.question = OPEN_QUESTION[lang] ?? OPEN_QUESTION.en; job.open = true; } else queue(job);
    return job;
  }

  const oneSentence = (s) => flat(s ?? '').trim().slice(0, 200);
  /** The idea that came with a reply, if it can be offered: short, works without the internet, and new for this app. */
  function idea(job, next) {
    const mine = offered.get(job.id) ?? [], said = oneSentence(next);
    if (!said || job.from !== 'glasses' || [...said].length > LONGEST_IDEA || needsInternet(said) || mine.some((x) => x.toLowerCase() === said.toLowerCase())) return '';
    offered.set(job.id, [...mine, said].slice(-12));
    return said;
  }

  // ---- without a model ----
  /** The fields a sentence would change in this app, when it was made at once and nobody has rewritten it since; or null. */
  function recipeChange(id, said) {
    let was;
    try { was = store.get(id); } catch { return null; }
    if (was.included || !was.recipe || busy(jobs.get(id))) return null;
    return changedRecipe({ ...was.recipe, name: was.name }, String(said), was.lang ?? 'en', new Date(now()), { alreadySo: true });
  }
  /** The app that was made of the same wish before and is still what it was wished to be: it holds what the wearer counted. Not
   *  when they ask for "another" one; one with a goal or a name of its own is another app anyway. */
  function madeBefore({ kind, fields, name }, wish) {
    if (/\banother\b|另一[个個]/iu.test(wish)) return null;
    const plain = (x) => JSON.stringify(x).toLowerCase().replace(/[-\s]/g, '');      // "push ups" is "push-ups": what was heard is written one way or the other
    const same = store.list().filter((a) => !a.included && !a.broken && a.recipe?.kind === kind && plain(a.recipe.fields) === plain(fields) && !busy(jobs.get(a.id)));
    return same.find((a) => plain(a.name) === plain(name)) ?? same[0] ?? null;
  }
  /** A wish, or a change to an app made this way, that needs no model: { id, name, change } once it is saved; had: that app was
   *  there already, and nothing was made. null: it is one for begin(). Nothing of it leaves this computer, also not with a cloud
   *  service chosen. */
  async function atOnce(request, { id = '', lang = 'en', stays = false } = {}) {
    const wish = String(request ?? '').replace(/\s+/g, ' ').trim(), t0 = Date.now();
    if (!wish || wish.length > MAX_REQUEST) return null;
    const was = id ? store.get(id) : null, recipe = was ? recipeChange(id, wish) : recipeFor(wish, lang, new Date(now()));
    if (!recipe) return null;
    const there = () => { const had = was ? null : madeBefore(recipe, wish); if (had) look(had.id); return had && { id: had.id, name: had.name, change: false, had: true }; };
    const had = there();
    if (had) return had;
    if (recipe.same) { look(id); return { id, name: was.name, change: true, same: true }; }       // "goal 20" when it is 20: no model, no new version
    const marked = stays === true || builder().workIq === true;           // as it was said: the settings can change below
    const speaks = was?.lang ?? lang, { about, code } = appOf(recipe, speaks);
    const seen = await tryApp({ code, about, lang: speaks, steps: [] }), first = seen.screens[0];      // its first picture; and it is not saved unless it opens
    if (!seen.ok || !first?.shapes) { log(`an app that needs no model did not open, so a model builds it (${recipe.kind})`); return null; }
    const meanwhile = there();                                             // said twice in one second
    if (meanwhile) return meanwhile;
    if (was && busy(jobs.get(id))) return null;
    if (was && store.get(id).updated !== was.updated) return atOnce(request, { id, lang, stays: marked });   // changed meanwhile: from what is there now
    // a name it got because another app had the same one stays, unless the change was about the name
    const same = was && recipe.name === was.name, name = same ? was.name : freeName(about.name, id);
    if (was) runner.drop(id, { keep: true });
    const stay = marked || builder().workIq === true;
    const mine = store.save(id, { ...about, name, request: was?.request || wish, asked: wish, model: '', cost: '', preview: [{ shapes: first.shapes, bottom: first.bottom, words: first.words }], lang: speaks, stays: stay }, code);
    jobs.delete(mine); done.delete(mine); undone.delete(mine); look(mine);
    logOf({ stays: stay || store.stays(mine) }, `glasses app ${was ? 'changed' : 'made'} at once, without a model (${recipe.kind}): ${Date.now() - t0} ms`, `| "${wish}"`);
    return { id: mine, name, change: Boolean(was) };
  }

  /** The company the wish is sent to, or '' while it stays here: said wherever it shows how far it is. */
  function goesTo(job, who) { job.to = who.provider.cloud ? companyFor(who) : ''; return who; }
  function queue(job) {
    job.state = 'building'; job.step = 'waiting'; job.sketch = job.base ? null : sketchReader(job.sketch?.n);      // only for a new app
    inTurn(() => make(job)).catch((e) => { failed(job, e); });
  }
  /** Why goes to the person. The log gets it only when questions are printed too: a service's error can quote the wish. */
  function failed(job, e) {
    if (job.stop.signal.aborted) return;
    job.state = 'failed'; job.error = String(told(e)); job.noModel = NO_MODEL.has(e.noCredit ? 'no credit' : e.code); job.unchosen = Boolean(e.none); job.kind = job.noModel ? 'noModel' : e.kind ?? 'broken';
    logOf(job, `glasses app not ${job.change ? 'changed' : 'built'}`, `| ${flat(job.error)}`);
  }

  /** Right after a wish was taken: is nobody there to build it? Then that is known now, and the wish waits on the screen Apps as one that
   *  was not built: { none: no AI is chosen, text: that in words }. null: it is being built. */
  async function unbuilt(id) {
    const job = jobs.get(id);
    if (job?.state !== 'building') return null;
    const e = await nobodyFor(job.here ?? builder().provider);
    if (!e || jobs.get(id) !== job) return null;
    if (job.state === 'building') { failed(job, e); job.stop.abort(); }
    return { none: Boolean(e.none), text: notBuilt(e, job.lang, job.change || Boolean(job.base)) };
  }

  /** The glasses show this app's question: the next thing said on that page is its answer. */
  function expect(id, there = true) {
    if (!there) { if (waits.get(phonePage())?.id === id) waits.delete(phonePage()); } else if (jobs.get(id)?.state === 'asking') put(waits, { id, until: now() + ANSWER_WITHIN });
  }
  /** The question what is said now can be the answer to: this page's own, or one whose page is gone. */
  const answering = () => {
    const open = [...waits].filter(([page, w]) => !others(page) && now() < w.until && jobs.get(w.id)?.state === 'asking');
    return (open.find(([page]) => page && page === phonePage()) ?? open.at(-1))?.[1].id ?? '';
  };

  /** The answer to the one question; '' means "you decide". */
  function answer(id, text, looked = false) {
    const job = jobs.get(id);
    if (job?.state !== 'asking') throw fail('That question is not open any more.', 409);
    const said = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_REQUEST);
    if (job.open) mayWish(said, job.lang, looksUp);                                 // the question stays: something else can be wished for
    if (said || !job.open) whoBuilds(job, builder());                      // said while Work IQ is on: marked now, not when its turn comes
    noWait(id);
    if (job.open) {                                                        // nothing was said yet about what it should do
      if (!said) { drop(id); return null; }
      job.wish = said; job.open = false;
    }
    if (said) job.looked = looked;                                          // new words: the yes to the old ones does not cover them (stays.mjs)
    job.asked = { question: job.question, answer: said }; job.question = ''; job.stop = new AbortController();
    queue(job);
    return job;
  }

  /** Stop making it, or take a failed one off the list. An app that is there stays. */
  function drop(id) {
    noWait(id);
    jobs.get(id)?.stop.abort(); jobs.delete(id); done.delete(id);
    stopped.add(id); if (stopped.size > 50) stopped.delete([...stopped][0]);
  }
  /** "Stop", from a person: what really happened. An app that was finished a moment before stays, with its ready
   *  screen: { finished: true, id, name, change }. */
  function stop(id) {
    const d = !busy(jobs.get(id)) && !jobs.has(id) ? done.get(id) : null;
    if (d) { look(id); return { finished: true, id, name: d.name, change: d.change }; }
    drop(id);
    return {};
  }
  /** Calls off the builds under way that which(job) names: no further request goes out, the app stays as it was, and
   *  why(job) is shown where the build was. One whose new version is saved already is finished. */
  function halt(which, why) {
    for (const job of jobs.values()) {
      if (!['building', 'asking'].includes(job.state) || job.saved || !which(job)) continue;
      job.stop.abort();
      noWait(job.id);
      const said = why(job);
      Object.assign(job, { state: 'failed', error: said[job.lang] ?? said.en, kind: 'stopped', question: '', then: null, noModel: false });
    }
  }
  /** "Forget everything": what is being made, waits for an answer or did not work goes, with the wish in it, and so do
   *  undone changes. Finished apps stay. A new conversation: what is said next is no answer to a question from before. */
  function forget(why) {
    if (why === 'everything') { for (const id of [...jobs.keys()]) drop(id); done.clear(); undone.clear(); offered.clear(); }
    else if (why !== 'idle') for (const d of done.values()) d.then = null;
    if (why === 'everything' || why === 'new') for (const page of [...waits.keys()]) if (why === 'everything' || !others(page)) waits.delete(page);
  }
  const modelFor = (job) => goesTo(job, sameBuilder(job.chosen, whoBuilds(job, builder())));
  /** What is printed only when questions are printed too: never of an app that stays here. */
  const logOf = (job, line, text) => (job.stays ? log(line) : log(line, text));

  async function make(job) {
    if (job.stop.signal.aborted) return;
    const t0 = now();
    let { provider, service } = modelFor(job);
    job.began = t0; job.step = 'writing';
    try {
      await before(provider);
      const real = await connected();
      let named = !provider.cloud, there = named ? real : withoutNames(real);
      const was = job.base ? store.get(job.base) : null;
      const talking = job.from === 'glasses';
      // an earlier change hid what was saved: the version that still showed it says whether it stays hidden
      const shown = job.change && was?.hides ? store.shown(job.base) : null;
      // to a cloud service no private-sounding sentence from before, and not what a model offered
      const first = () => firstMessage({ wish: job.wish, lang: job.lang, connected: there, asked: job.asked, most: provider.cloud ? 40000 : 8000, current: was && { ...was, code: store.code(job.base) },
        talk: talking, earlier: provider.cloud ? job.earlier.filter((s) => !notForBuilder(s)) : job.earlier, ideas: provider.cloud ? [] : offered.get(job.id) ?? [] });
      const talk = [{ role: 'user', content: first() }];
      const used = (job.used ??= { in: 0, out: 0 });                            // the request that asked a question was paid for too
      let best = null, model = '', lastFaults = null, nearly = false;
      // a change sent to a cloud service is paid for each time: it is corrected once at most
      for (job.round = 0; job.round <= (job.change && provider.cloud ? 1 : CORRECTIONS); job.round++) {
        job.step = job.round ? 'fixing' : 'writing'; job.written = 0; job.thinking = 0;
        let got;
        try {
          ({ provider, service } = modelFor(job));                              // Work IQ switched on meanwhile: nothing more goes to a cloud service
          if (provider.cloud && named) { named = false; there = withoutNames(real); talk.splice(0, talk.length, { role: 'user', content: first() }); }
          // no reply came, whoever was asked: that says nothing about the wish, unless it was too long or took too long
          got = await sendToBuild(provider, job, { system: instructions({ short: !provider.cloud, wish: job.wish }), history: talk, cancel: job.stop.signal,
            onProgress: ({ thinking, answer: a }) => { job.thinking = thinking?.length || 0; job.written = a?.length || 0; if (!job.round) job.sketch?.feed(a); },
            most: provider.cloud ? 32000 : 8000, timeoutMs: 15 * 60000, effort: 'medium', count: true }).catch((e) => { throw e.tooLong || e.slow ? e : Object.assign(e, { kind: 'brokeOff' }); });
          model = got.model;
          used.in += got.usage?.in ?? 0; used.out += got.usage?.out ?? 0;
          if (job.stop.signal.aborted) return;                                  // stopped while the reply was on its way
          if (got.refused) throw new Error(DECLINED);
          if (got.message?.stopped === 'length') throw new Error(RAN_OUT);
        } catch (e) {
          if (best && !best.broken && !job.stop.signal.aborted) { logOf(job, 'a correction did not arrive; the version before it is kept', `| ${flat(told(e))}`); break; }
          throw e;
        }
        const reply = String(got.message?.content ?? '').slice(0, 3 * MAX_CODE);
        const read = readReply(reply, { wish: job.wish, known: was, talk: talking && job.change });
        if (!best && read.say) {                                             // words, and the app is as it was
          const next = idea(job, read.next);
          jobs.delete(job.id);
          done.set(job.id, { name: was.name, change: true, note: '', first: null, say: read.say, ...(next ? { idea: next } : {}), then: job.then, at: now() });
          look(job.id); log(`the model answered about the app without changing it (${now() - t0} ms)`); return;
        }
        if (!best && read.cannot) { job.state = 'failed'; job.cannot = true; job.kind = 'cannot'; job.error = read.cannot; log(`no app: the model said it cannot be done (${now() - t0} ms)`); return; }
        if (!best && read.question && !job.asked) { job.state = 'asking'; job.question = read.question; log('the model asks one question first'); return; }
        // It runs, and the model has looked again and stands by it: believed. "best" is then the version it was asked about, or a better one.
        // What it hides of the saved things is still said: the model cannot know what the wearer had.
        if (read.fine && best && !best.broken) { best.problems = []; log('the model finds no fault in what the trial run named; the app is kept'); break; }
        job.step = 'trying';
        const seen = read.code ? await check({ code: read.code, about: read.about, lang: job.lang, connected: there, draws: provider.cloud && !job.change && !job.round })
          : { problems: [read.question ? 'No more questions: decide yourself, and answer with the finished app.' : read.problem ?? 'That was not an app. Answer with the finished app.'], broken: true, nothing: true };
        if (was && read.code && !seen.broken && hasKept(job.base)) {
          const fresh = { about: read.about, code: read.code };
          seen.hidden = Boolean(shown) && await forgetsKept(shown, fresh, job.lang);
          // Only what this change hides is asked to be corrected. Going back to what was shown before is no fault.
          if ((!shown || seen.hidden) && await forgetsKept({ about: was, code: store.code(job.base) }, fresh, job.lang)) { seen.forgets = true; seen.problems.unshift(FORGETS); }
        }
        if (job.stop.signal.aborted) return;
        nearly ||= Boolean(seen.nearly);
        // Faults that can be lived with are kept only when nothing better comes; a later try can be worse.
        if (!seen.nothing && (!best || (best.broken && !seen.broken) || (best.broken === seen.broken && (!seen.forgets && best.forgets || seen.forgets === best.forgets && seen.problems.length < best.problems.length)))) best = { ...read, ...seen };
        if (!seen.problems.length) break;
        logOf(job, `the app has ${seen.broken ? 'a fault' : 'small faults'} (try ${job.round + 1})`, `| ${flat(seen.problems.join(' | '))}`);
        const again = same(seen.problems, lastFaults); lastFaults = seen.problems;
        // it works, and asking for the same small thing once more has not helped: the time is better spent using it
        if (again && best && !best.broken && !seen.broken) break;
        talk.push({ role: 'assistant', content: reply || '(nothing)' }, { role: 'user', content: seen.nothing ? seen.problems[0] : fixMessage(seen.problems, again, !seen.broken) });
        if (talk.length > 5) talk.splice(1, talk.length - 5);                // the wish, and the last two tries: a local model has little room
      }
      if (!best || best.broken) { const why = provider.cloud || nearly ? NOT_RUNNING : TOO_SMALL; throw Object.assign(new Error(why[job.lang] ?? why.en), { kind: why === TOO_SMALL ? 'small' : 'broken' }); }
      const cost = costOf(service, model, used.in ? used : null);
      let name = '';
      const lost = best.forgets === true || best.hidden === true;
      await saved(job, () => {
        if (job.change) { store.get(job.id); writable(job.id); runner.drop(job.id, { keep: true }); }     // deleted meanwhile: it stays deleted
        name = freeName(job.change && !renames(job.wish) ? was.name : best.about.name, job.id);
        store.save(job.id, { ...best.about, hides: job.change && lost ? true : undefined, name, request: was?.request || was?.name || job.wish, asked: job.wish, model, cost, preview: best.preview, lang: job.lang, stays: job.stays }, best.code);
      });
      if (job.stop.signal.aborted) return;
      const sameName = job.change && renames(job.wish) && name === was.name;     // a new name was asked for, and it is the old one
      job.saved = true;                                                       // from here on it is done: halt() leaves it
      let picture = best.preview?.[0]?.shapes ? best.preview[0] : null;
      if (job.change && picture) {
        picture = await keptPicture(job.id, best, job.lang, picture);
        if (jobs.get(job.id) !== job) return;                                  // deleted or forgotten while it was drawn
      }
      jobs.delete(job.id); undone.delete(job.id);
      if (lost) picture = null;
      const note = best.problems.length ? 'It works, but the trial run found something small that the model could not put right.' : '';
      const next = idea(job, best.next);
      done.set(job.id, { name, change: job.change, note, ...(sameName ? { sameName } : {}), ...(lost ? { forgets: true } : {}), ...(next ? { idea: next } : {}), first: picture, then: job.then, at: now() });
      look(job.id);
      logOf(job, `glasses app ${job.change ? 'changed' : 'built'} by ${model}: ${best.code.length} chars, ${Math.min(job.round, CORRECTIONS)} corrections, ${now() - t0} ms`, `| "${job.wish}"`);
    } catch (e) {
      failed(job, e);
    }
  }

  /** Saves what is finished. A file that is held is often free again seconds later: the app waits in memory
   *  meanwhile, for a minute, and nothing is asked of the model again. "Stop" and "forget everything" end the wait. */
  async function saved(job, save) {
    const t0 = performance.now(), off = job.stop.signal;
    for (;;) {
      try { save(); job.saving = ''; return; } catch (e) {
        if (!notYet(e) || performance.now() - t0 >= mostMs) { job.saving = ''; throw e; }
        if (!job.saving) log(`a finished app could not be saved yet (its file is held); it is tried again for a minute`);
        job.saving = NOT_YET[job.lang] ?? NOT_YET.en;
      }
      await new Promise((done) => { const go = () => { clearTimeout(timer); off.removeEventListener('abort', go); done(); }, timer = setTimeout(go, againMs); off.addEventListener('abort', go); });
      if (off.aborted) return;
    }
  }

  /** Has the person anything saved in it? Read here to decide whether there is anything to lose. */
  const hasKept = (id) => { try { return Object.keys(runner.keptAll?.(id) ?? store.kept(id)).length > 0; } catch { return false; } };
  /** Would this new version no longer show what the old one had saved? Both are tried with data that the old one made
   *  from made-up touches: nothing the person kept is read, and nothing of it goes anywhere. */
  async function forgetsKept(old, fresh, lang) {
    try {
      const made = await tryApp({ ...old, lang, steps: ['tap', 'tap', 'tap', 'up'], answers: { listen: 'milk' } });
      if (!made.ok || !Object.keys(made.kept).length) return false;
      const looks = async (app, kept) => { const seen = await tryApp({ ...app, lang, steps: [], kept: structuredClone(kept) }); return seen.ok && seen.screens[0] ? JSON.stringify([seen.screens[0].shapes ?? seen.screens[0].lines, seen.screens[0].words]) : null; };
      const [was, none, now, empty] = [await looks(old, made.kept), await looks(old, {}), await looks(fresh, made.kept), await looks(fresh, {})];
      return was !== none && now !== null && now === empty;
    } catch { return false; }
  }

  /** Where a picture says 0 (not 10, not 0:00). One that stands there with nothing kept too may be for a thing that was
   *  kept and is not read: it cannot be told apart, so such a picture is not shown. */
  const zeros = (screen) => { const all = (list) => list.flatMap((x) => (x.group ? all(x.group) : /(?<![\d.,:])0(?![\d.,:])/.test(x.text ?? '') ? [String(x.at)] : [])); return all(screen?.shapes ?? []); };
  /** The picture of a changed app, with what it has kept. A copy is shown to a trial run on this computer and nowhere
   *  else. null when the new version breaks on it, or draws as if there were nothing: then no made-up "0" is shown. */
  async function keptPicture(id, { code, about }, lang, empty) {
    try {
      const kept = runner.keptAll?.(id) ?? store.kept(id);
      if (!Object.keys(kept).length) return empty;
      const draw = async (data) => { const seen = await tryApp({ code, about, lang, steps: [], kept: structuredClone(data) }); return seen.ok && seen.screens[0]?.shapes ? seen.screens[0] : null; };
      const mine = await draw(kept), none = await draw({}), looks = (s) => JSON.stringify([s?.shapes, s?.words]);
      if (!mine || looks(mine) === looks(none) || zeros(mine).some((z) => zeros(none).includes(z))) return null;
      return { shapes: mine.shapes, bottom: mine.bottom, words: mine.words };
    } catch { return null; }
  }
  /** One version back; all: and on, past every change that hides what was saved. */
  function takeBack(id, all) {
    if (busy(jobs.get(id))) throw fail(inHand(id, 'It is being changed right now. Undo when that is done.'), 409);
    const current = () => { try { return { about: store.get(id), code: store.code(id) }; } catch (e) { if (e.code === 'held') throw e; return null; } };      // damaged: nothing to put back later
    const back = () => store.undo(id, (name) => freeName(name, id));         // it can refuse: only then is an open one closed
    const was = current(), group = was ? [was] : [];
    back();
    if (all && was?.about.hides && hasKept(id)) {
      for (let now = current(); now?.about.hides && now.about.canUndo; now = current()) {
        try { back(); } catch { break; }                                    // an earlier one is damaged: this far, then
        group.unshift(now);
      }
    }
    if (was) undone.set(id, [...(undone.get(id) ?? []), group]); else undone.delete(id);
    return changed(id);
  }
  /** Another version is in its place. What it kept and will remind of stays. */
  function changed(id) { runner.drop(id, { keep: true }); jobs.delete(id); done.delete(id); look(id); return store.get(id); }

  /** "open Timer" has to mean one app. */
  function freeName(name, id) {
    const taken = new Set(store.list().filter((a) => a.id !== id).map((a) => a.name.toLowerCase()));
    let free = name;
    for (let n = 2; taken.has(free.toLowerCase()); n++) free = `${name} ${n}`;
    return free;
  }

  // ---- the sketch, and a change said while it is made (sketch.mjs) ----
  const sketchOf = (job) => (job?.state === 'building' && !job.saving ? job.sketch?.now ?? null : null);
  /** A change said meanwhile is kept, one of them, and offered when the app is ready. It never starts by itself. */
  function later(id, text, lang) {
    const job = jobs.get(id);
    if (job?.state !== 'building') throw fail('It is not being built any more.', 409);
    whoBuilds(job, builder());                                             // said while Work IQ is on: marked now
    job.then = { text: String(text).replace(/\s+/g, ' ').trim().slice(0, MAX_REQUEST), lang, chosen: builder() };
  }
  /** yes: that change is started now. Otherwise it is forgotten. */
  function goOn(id, yes = true) {
    const d = done.get(id), then = changeOf(d);
    if (!yes) { if (d) d.then = null; return null; }
    if (!then) throw fail('There is no change waiting for this app.', 409);
    const who = builder();
    if (!who.workIq && !store.stays(id)) sameBuilder(then.chosen, who);      // never a company chosen since it was said: nothing is sent
    return begin(then.text, { id, lang: then.lang, from: 'glasses', tapped: true });      // the swipe on the ready screen
  }

  // why, not error: the pages take an answer with "error" in it for a request that failed
  const WAITS = 10 * 60000;                // docs/security.md: what waits for a tap waits ten minutes
  /** The change that waits for this ready app, or null. */
  const changeOf = (d) => { if (d?.then && now() - d.at > WAITS) d.then = null; return d?.then ?? null; };
  const view = (job) => ({ id: job.id, name: job.name || job.wish, request: job.wish, state: job.state, step: job.step, round: job.round, written: job.written, thinking: job.thinking, change: job.change,
    question: job.question, open: Boolean(job.open), why: job.error, cannot: job.cannot, began: job.began, startedAt: job.startedAt, lang: job.lang, stays: job.stays, to: job.to ?? '', noModel: job.noModel === true, unchosen: job.unchosen === true, kind: job.kind ?? '',      // kind, of a failure: 'small', 'noModel', 'brokeOff', 'cannot' or 'broken'
    sketch: sketchOf(job)?.n ?? 0, then: job.then?.text ?? '' });

  return {
    begin, unbuilt, atOnce, recipeChange, answer, expect, answering, look, drop, stop, halt, forget, current: currentApp,
    /** Something else was said: "make the text shorter" is not about the app from before any more. */
    passed() { put(looks, { id: '', at: 0, under: openHere().at(-1) ?? '' }); },
    openHere,
    job: (id) => (jobs.has(id) ? view(jobs.get(id)) : null),
    /** The app that was finished last since CanUEven was started and is still there: { id, name, change }, or null. */
    lastDone: () => { const d = [...done].reverse().find(([id]) => !jobs.has(id) && store.list().some((a) => a.id === id)); return d ? { id: d[0], name: store.get(d[0]).name, change: d[1].change } : null; },
    jobs: () => [...jobs.values()].map(view),
    /** Its words stay out of the log and away from cloud services. */
    marked: (id) => { try { return jobs.get(id)?.stays === true || store.stays(id); } catch (e) { return e.status !== 404; } },      // cannot be read: rather too careful
    names: () => store.list().map(({ id, name, included }) => ({ id, name, included })),
    undo: (id) => takeBack(id, false),
    /** Said by talking, "undo that": where the last changes hide what was saved, back to the version that showed it. */
    putBack: (id) => takeBack(id, true),
    /** What the last undo took away, once more. Kept until CanUEven closes. */
    redo(id) {
      const group = undone.get(id)?.at(-1);
      if (!group) throw fail('There is no undone change to put back.', 409);
      if (busy(jobs.get(id))) throw fail(inHand(id, 'It is being changed right now. Wait for that to finish.'), 409);
      while (group.length) { const was = group[0]; store.save(id, { ...was.about, name: freeName(was.about.name, id) }, was.code); group.shift(); }
      undone.get(id).pop(); if (!undone.get(id).length) undone.delete(id);
      return changed(id);
    },
    /** The apps for the screen, newest first. */
    list: () => store.list().map(({ id, name, about, zh, uses, included, fun, request, asked, model, cost, preview, lang, updated, canUndo, broken, stays, recipe }) => ({ modelName: nameOf(model),
      id, name, about, zh, uses, included, fun, request, asked, model, cost, preview, lang, updated, canUndo, canRedo: undone.has(id), broken, atOnce: Boolean(recipe) && !model, stays: !broken && !included && stays !== false, kept: store.keptSize(id), fault: Boolean(runner.fault(id)), allowed: store.mayUse(id) })),
    /** It stopped with a mistake while it was really used. The model hears where and what kind, never the
     *  message: that can quote what a connector sent. */
    repair(id, lang = store.get(id).lang ?? 'en', looks = () => false) {
      const f = runner.fault(id), line = f?.line > 0 ? store.code(id).split('\n')[f.line - 1]?.trim().slice(0, 200) : '';
      if (!f) throw fail('This app has not stopped with a mistake.');
      const kind = String(f.message).match(/\b([A-Z][a-z]+Error)\b/)?.[1] ?? 'an error';
      const words = `Correct the mistake that stopped the app while it was used: ${kind}${/^[a-z]{2,12}$/i.test(f.what ?? '') ? ` in ${f.what}` : ''}${line ? `, line ${f.line}: ${line}` : ''}`.slice(0, MAX_REQUEST);
      return begin(words, { id, lang, tapped: true, looked: looks(words) });      // only the button that says so comes here
    },
    remove(id) {
      if (busy(jobs.get(id))) throw fail(inHand(id, 'It is being changed right now. Delete it when that is done.'), 409);
      store.remove(id); runner.drop(id); jobs.delete(id); done.delete(id); undone.delete(id); offered.delete(id);
    },
    /** For the glasses: how is it going? { state: 'building' | 'asking' | 'failed' | 'ready' | 'stopped' | 'gone', ... } */
    news(id, { sketch = 0 } = {}) {
      const job = jobs.get(id), drawn = sketchOf(job);
      // the reason it waits stands where the wish did, on the glasses that show both alike
      if (job) return { ...view(job), ...(job.saving && job.state === 'building' ? { request: job.saving } : {}), ...(drawn && drawn.n !== sketch ? { drawn } : {}) };      // its shapes only when they are other ones
      const d = done.get(id);
      return d ? { id, state: 'ready', name: d.name, change: d.change, note: d.note, ...(d.sameName ? { sameName: true } : {}), ...(d.forgets ? { forgets: true } : {}), first: d.first, then: changeOf(d)?.text ?? '', ...(d.say ? { say: d.say } : {}), ...(d.idea ? { idea: d.idea } : {}) } : { id, state: stopped.has(id) ? 'stopped' : 'gone' };
    },
    sketch: (id) => sketchOf(jobs.get(id)),
    later, goOn,
    /** Changes that wait for a yes, of apps that are ready. */
    waits: () => [...done.values()].filter((d) => changeOf(d)).length,
  };
}
