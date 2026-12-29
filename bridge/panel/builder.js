// The screen Apps, and an app's own screen. Apps: say a wish, answer the one question there may be, see the app that is
// ready; the pictures of all apps; and which model builds. An app's own screen: the app itself runs there, with the
// tools of Try it (panel/look.js), and there it is changed, undone and put away. Everything from a model, a file or the
// network is put on the page as text, never as HTML.
import { paintOn } from './picture.js';
import { dimmed } from '../glasses/builder.js';
import { inWords, SHORT } from './words.js';
import { KEYS_AT } from './keys.js';
import { copilotPart, leftOut } from './copilot.js';
import { pageLanguage, inPlace } from '../glasses/language.js';
import { traditional } from '../glasses/traditional.js';
import { SIMPLE_IDEAS } from '../glasses/sayings.js';

const make = (tag, props = {}, ...inside) => { const { style, ...rest } = props, el = Object.assign(document.createElement(tag), rest); if (style) el.style.cssText = style; el.append(...inside); return el; };
const COMPANY = { anthropic: 'Anthropic', openai: 'OpenAI', copilot: 'GitHub' }, SHOWN = { anthropic: 'Claude', openai: 'GPT', copilot: 'GitHub Copilot' };
const OTHER = '*', FEW = 6;
/** The order of the cards: the six that show best what the glasses are for come first. Any other comes after them. */
const ORDER = ['home-by', 'two-hour-plan', 'next-meeting', 'day-board', 'work-bars', 'focus-tree', 'promises', 'my-week', 'meeting-pilot', 'habits', 'fair-talk', 'last-time', 'ready-together', 'look-up', 'friend-sky', 'score', 'spin-it', 'draw-this', 'mind-reader', 'three-cards'];
const place = (a) => ORDER.indexOf(a.id) + 1 || ORDER.length + 1;
/** Their pictures show made-up people, meetings, to-dos or numbers, as if someone had put them in, and say so. (Ready Together and Far Windows say it in the picture.) */
const PEOPLE = new Set(['home-by', 'two-hour-plan', 'next-meeting', 'day-board', 'work-bars', 'promises', 'my-week', 'meeting-pilot', 'habits', 'fair-talk', 'last-time', 'friend-sky',
  'paper-kites', 'big-climb', 'door-run', 'money-tank', 'fridge-shelf', 'fair-split', 'coffee-round']);
const NUMBERS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
/** The line under the list, while some of these wait for something to be connected: [one of them, several]. */
const NEEDS = {
  calendar: ['{n} of these uses your calendar.', '{n} of these use your calendar.'],
  todos: ['{n} of these uses your to-do list.', '{n} of these use your to-do list.'],
  both: ['{n} of these uses your calendar or to-do list.', '{n} of these use your calendar or to-do list.'],
};
/** What happened to a build that is gone: [a build, a change]. */
export const STOPPED = { closed: ['CanUEven was closed meanwhile, so the build stopped.', 'CanUEven was closed meanwhile, so the change stopped.'], other: ['The build was stopped.', 'The change was stopped.'] };
const USES = { calendar: 'Uses your calendar', todos: 'Uses your to-do list' }, CONNECT = { calendar: 'Connect your calendar', todos: 'Connect your to-do list' };

/** Whose key is this? Anthropic's begin with sk-ant-, OpenAI's with sk-, GitHub's with github_pat_. '': not known. */
export const whoseKey = (key) => (key.startsWith('sk-ant-') ? 'anthropic' : key.startsWith('sk-') ? 'openai' : key.startsWith('github_pat_') ? 'copilot' : '');
/** What is said and offered when an app was not built, by the kind of failure (builder/maker.mjs): { title, why, ways }, in
 *  English. The first way is the next step. stays: made while Work IQ was on, so no cloud model is ever offered for it. */
export function failure({ kind = 'broken', change = false, stays = false, to = '', why = '' }) {
  const model = stays ? 'local' : 'stronger', here = !to;                      // to: a company's model tried it already
  if (kind === 'small') return { title: change ? 'This change is too much for the model on this computer.' : 'This one is too much for the model on this computer.', why: stays ? 'It was made or changed while Work IQ was on, so it is not sent to a cloud service.' : '', ways: [model, 'simpler'] };
  if (kind === 'noModel') return { title: 'No model answered, so nothing was built.', why, ways: ['again'] };
  if (kind === 'cannot') return { title: 'This app cannot be built.', why, ways: ['differently'] };
  return { title: change ? 'The change did not work.' : 'This app could not be built.', why, ways: kind === 'brokeOff' ? ['again', 'simpler'] : here ? ['simpler', model] : ['simpler'] };      // brokeOff: no reply came, and a stronger model is no help
}
const WAYS = { ai: 'Choose an AI', stronger: 'Use a stronger model', local: 'Load a stronger model in LM Studio', simpler: 'Make it simpler', differently: 'Say it differently', again: 'Try again' };

/** get, post: the addresses for this computer ("pc/name"). call: any other. say: read out. buildPage(text): build a
 *  page for this computer. typedEnter(e): an Enter that sends. go(name): open that screen. show(id): open an app's own
 *  screen, back(): leave it. play(app, lang, left): run an app on the display that stands there, left() when it was
 *  closed on it; stop(): end it. model(): { ok, canStart, why: what is wrong with a company's } of the model that answers questions. startModel(): starts LM Studio's
 *  server, and answers what is wrong, or ''. chooseAi(): opens the choice of an AI. spoken(t): called with the language's words when it is chosen. */
/** Pressed with the keyboard: a click or a tap leaves no focus ring, and needs none moved. */
const byKeys = (b) => document.activeElement === b && b.matches?.(':focus-visible') !== false;

export function makeOwnApps({ $, get, post: ask, call, look = async () => ({}), leave = async () => true, say, buildPage, typedEnter, go = () => {}, show: open = () => {}, back = () => {}, play = () => {}, stop = () => {}, model = () => ({ ok: true }), startModel = async () => '', chooseAi = () => go('home'), known = async () => {}, spoken = () => {} }) {
  let apps = [], jobs = [], connectors = [], builder = null, ideas = [], has = [], putAway = 0, loaded = false;
  let watching = '', seen = null, turn = 0, stays = false;     // seen: what is watched, as it stood last. stays: the words in the field are from a time with Work IQ on
  let fresh = '', met = '', all = false;                       // fresh: the app that was just finished, met: it was on the screen. all: every app is shown
  let one = '', part = '', asking = false, forgetting = false, details = false, draft = '', draftStays = false, wish = '', from = '';      // the app whose own screen is open. part: '' | 'ask' | 'done'. from: the app that a new version was made of
  let out = false;                                             // the computer did not answer the last time it was asked
  let retrying = false;                                        // "Try again" was pressed, and the wish is on its way
  // While a choice of who builds stands there unsaved, nothing that the AI builds from is sent: it would go to the one from before,
  // and the screen would show another ("Never mind" to a question sends nothing to the AI)
  const post = async (name, body) => {
    if (/^own-apps-(build|change|answer|repair)$/.test(name) && undecided() && !(body.text === '' && jobs.find((j) => j.id === body.id)?.open)) throw new Error(undecided());
    return ask(name, body);
  };
  let unsent = null;                                           // { id, text }: a change that is to be tried again, with a stronger model
  // ---- the language of this screen ----
  let lang = pageLanguage(), t = inWords(lang), samples = null;
  const zh = () => lang !== 'en', dot = () => (zh() ? '。' : '.');
  const dayOf = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(zh() ? (lang === 'zh' ? 'zh-CN' : 'zh-TW') : 'en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const drawn = {};                                            // part of the page -> what it was drawn from
  function speak(next) {
    if (next !== lang) { note(''); note2(''); }                             // said in the other language
    lang = next; t = inWords(lang); formFor = '\0'; for (const k of Object.keys(drawn)) delete drawn[k];
    $('apps').lang = lang === 'zh' ? 'zh-Hans' : lang; inPlace($('apps'), t, (n) => Boolean($('glasses')?.contains(n))); spoken(t);
    if (builder) { drawModel(builder, true); draw(); }
  }
  globalThis.addEventListener?.('page-language', () => { if (pageLanguage() !== lang) speak(pageLanguage()); });      // chosen in the menu

  const noteIn = (id, text, kind) => { const n = $(id); n.hidden = !text; n.textContent = text; n.className = `note ${kind}`; };
  /** Something about the wish or an app, where the person is looking: under the field, or on the app's own screen. */
  const note = (text, kind = '') => { noteIn('app-note', one ? '' : text, kind); noteIn('app-one-note', one ? text : '', kind); };
  /** One thing the person asked for: the answer, or null. */
  async function act(name, body, done = '') {
    try { const r = await post(name, body); note(done); if (done) say(done); return r ?? {}; } catch (e) { note(t(e.message), 'bad'); say(t(e.message)); return null; } finally { turn++; await refresh(); }
  }

  // ---- the field ----
  const typed = () => {
    const some = Boolean($('app-want').value.trim());
    $('app-build-glasses').classList.toggle('next', some); $('app-here').hidden = !some; if (some) $('app-ideas').hidden = true;
  };
  function putWish(text, itStays = false) { stays = itStays; $('app-want').value = text; typed(); }
  async function build(where, given) {                        // given: { text, mark } of a job tried again, not from the field
    const text = given ? given.text : $('app-want').value.trim();
    if (!text) { $('app-want').focus(); return; }
    const here = given ? given.mark : stays;
    const none = () => { const { ok, none: unset } = model(); return !ok && unset && !(builder?.own && builder.cloud); };
    const page = async () => { await known(); if (none()) { note(t('This app needs an AI, so nothing was built.')); return; } if (await buildPage(text, here)) { stays = false; typed(); } };      // refused: the words are still in the field, and so is what is known about them
    if (where === 'computer') { if (byKeys($('app-build'))) $('app-want').focus(); return page(); }      // the button goes once the field is empty
    if (byKeys($('app-build-glasses'))) $('app-want').focus();                                                             // and this one is switched off
    $('app-build-glasses').disabled = true;
    try {
      const r = await post('own-apps-build', { request: text, where, stays: here });
      if (r.computer) { if (given) { putWish(text, here); } await page(); if ($('app-want').value.trim() || none()) return; note(t('This needs a bigger screen than the glasses, so it is being built for this computer. It opens here when it is done.')); return; }
      if (r.had) { const said = t('You have this app already: {n}. For a second one, begin your wish with "another app that".', { n: r.name }); note(said); say(said); find('own-list', r.id, 'open')?.focus(); return; }      // the words stay, to be changed
      watching = r.id; seen = { id: r.id, request: text, stays: here }; turn++; fresh = '';
      if (!given) putWish(''); shut(); note(''); if (!r.made && !r.unbuilt) say(t('Building: {n}', { n: text }));
    } catch (e) { note(t(e.message), 'bad'); return; } finally { $('app-build-glasses').disabled = false; }
    await refresh();
    find('app-now', watching, 'drop')?.focus();
  }
  $('app-build-glasses').onclick = () => build('');                        // the same as Enter: where such an app belongs
  $('app-want').addEventListener('input', () => { typed(); if (!$('app-want').value.trim()) { stays = false; showIdeas(); } else if (builder?.workIq) stays = true; });      // emptied: what comes now is new
  $('app-build').onclick = () => build('computer');
  $('app-want').onkeydown = (e) => { if (typedEnter(e)) build(''); };
  $('own-back').onclick = async () => {
    const had = $('own-back').contains(document.activeElement), before = new Set(apps.map((a) => a.id));
    await act('glassapps-back', {}, t('They are back.'));
    if (!had || !$('own-back').hidden) return;
    // the line that was pressed is gone: to an app that came back. The field may not be on the screen (the chat's line stands for it).
    const came = apps.find((a) => !before.has(a.id)), card = came && ['came-list', 'fun-list'].map((l) => find(l, came.id, 'open')).find(Boolean);
    if (card) card.focus(); else toWant();
  };

  // ideas: under the empty field, for as long as the keyboard is there
  const showIdeas = () => { $('app-ideas').hidden = Boolean($('app-want').value.trim()) || !ideas.length; };
  $('app-want').addEventListener('focus', showIdeas);
  $('wish').addEventListener('focusout', () => setTimeout(() => { if (!$('wish').contains(document.activeElement)) { $('app-ideas').hidden = true; if ($('wish').getClientRects?.().length !== 0) document.activeElement?.scrollIntoView?.({ block: 'nearest' }); } }, 150));      // a press on one of them comes first
  $('wish').addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('app-ideas').hidden) { $('app-want').focus(); $('app-ideas').hidden = true; } });
  function drawIdeas() {
    const some = model().none ? SIMPLE_IDEAS : ideas;
    if (!changedSince('ideas', [lang, some])) return;
    $('app-ideas-list').replaceChildren(...some.map((i) => make('li', {}, make('button', { type: 'button', textContent: lang === 'en' ? `“${i.en}”` : lang === 'zh' ? `“${i.zh}”` : `「${i[lang]}」`, onclick: () => { putWish(i[lang]); $('app-want').focus(); $('app-ideas').hidden = true; } }))));
  }

  // ---- parts that come again ----
  /** Is this another state than the one that part of the page was drawn from? What stands there is built anew only then, so
   *  that the keyboard and a screen reader keep their place. */
  function changedSince(which, state) { const key = JSON.stringify(state); if (drawn[which] === key) return false; drawn[which] = key; return true; }
  const button = (text, kind, id, does, press, label = '') => {
    const b = make('button', { type: 'button', className: kind, textContent: text, onclick: press });
    b.dataset.app = id; b.dataset.act = does; if (label) b.setAttribute('aria-label', label);
    return b;
  };
  const find = (box, id, does) => [...$(box).querySelectorAll('button, input')].find((b) => b.dataset.app === id && b.dataset.act === does);
  /** Builds a part anew; the button or field that had the keyboard gets it back, or what stands for it now. */
  function renew(box, kids, next = []) {
    const on = document.activeElement, had = $(box).contains(on) ? on : null, { app, act: does } = had?.dataset ?? {}, spot = had?.selectionStart;
    $(box).replaceChildren(...kids);
    if (!had) return;
    const now = [does, ...next].map((d) => find(box, app, d)).find(Boolean) ?? $(box).querySelector?.('button.next');
    now?.focus({ preventScroll: true }); if (now?.setSelectionRange && spot != null) now.setSelectionRange(spot, spot);
  }
  /** What an app remembers, and how much only when it matters. */
  const kept = (n) => (!n ? '' : n > 1e6 ? t('Remembers what you entered ({size}).', { size: `${(n / 1e6).toFixed(1)} MB` }) : t('Remembers what you entered.'));
  // one whose files cannot be read carries a name CanUEven gave it, which has its Chinese like any sentence
  const nameOf = (a) => (a.broken || (a.included && zh() && a.zh?.name) ? t(a.zh?.name ?? a.name) : a.name);
  /** The words that open it, in the language it is shown in. */
  const orderFor = (a) => (a.included && zh() && a.zh?.name ? `打开${a.zh.name}` : a.lang?.startsWith('zh') ? `打开${a.name}` : `open ${a.name}`);
  const sentence = (text) => (!text || /[.!?。！？]$/.test(text) ? text : `${text}${/[\u3400-\u9fff]/.test(text) ? '。' : '.'}`);
  const aboutOf = (a) => sentence(a.included && zh() && a.zh?.about ? t(a.zh.about) : t(a.about));
  const openSaid = (a) => t('On the glasses, say “open {n}”.', { n: nameOf(a) });
  const sampleOf = (id) => { const s = samples?.[id]?.[zh() ? 'zh' : 'en']; return s && lang === 'zh-Hant' ? JSON.parse(traditional(JSON.stringify(s))) : s; };
  /** Its first screen with made-up data: a drawing, the words of one, or an empty display. later: what to run once it is on the page. */
  function pictureOf(a, later, cls = 'shot') {
    const s = a.included ? sampleOf(a.id) : a.preview?.[0], lines = typeof s === 'string' ? a.preview : s?.lines;     // as they were kept before there were pictures: the lines of one screen
    const chinese = a.included ? zh() : a.lang?.startsWith('zh');
    if (!s?.shapes) { const pre = make('pre', { className: `${cls} words${!cls && lines?.length <= 4 ? ' few' : ''}`.trim(), textContent: lines?.join('\n') ?? '' }); if (chinese) pre.lang = 'zh'; return pre; }
    const canvas = make('canvas', { className: cls }); if (chinese) canvas.lang = a.included ? lang : 'zh';
    later.push(() => paintOn(canvas, { shapes: s.shapes, bottom: cls ? '' : s.bottom }, { asSeen: true }));
    return canvas;
  }
  /** The display on two thirds and words beside it: an app that is ready, and one whose first picture is there while it is built. */
  const stage = (picture, ...beside) => make('div', { className: 'stage arrive' }, make('div', { className: 'lens', ariaHidden: 'true' }, picture), make('div', {}, ...beside));
  const details_ = new Map();                                  // job id -> the line that moves on while it is built
  const minutes = (j) => { const n = j.began ? Math.floor((Date.now() - j.began) / 60000) : 0; return n ? t(n === 1 ? ', {n} minute so far' : ', {n} minutes so far', { n }) : ''; };
  /** How far it is: nothing to watch at first, and what the model is doing once it takes a minute. */
  function status(j) {
    const to = j.to ? t(' The wish was sent to {c}.', { c: j.to }) : '', far = minutes(j), join = zh() ? '' : ' ';
    const doing = j.step === 'trying' ? 'Trying it out with made-up data' : j.step === 'fixing' ? 'Fixing a mistake found while trying it out' : 'The model is writing it';
    return `${j.step === 'waiting' ? t('Waiting its turn: another app is being built first.') : far ? `${t(doing)}${far}${dot()}` : t(j.change ? 'Until then the app stays as it is.' : 'You can keep using CanUEven.')}${to ? `${join}${to.trim()}` : ''}`;
  }
  /** A field with its button, and a line under it. */
  function field(id, name, { label, big = true, hint = '', go: does, send, under }) {
    const input = make('input', { type: 'text', id: `own-${name}`, maxLength: 600, autocomplete: 'off', value: draft, placeholder: hint });
    input.dataset.app = id; input.dataset.act = `${name}-text`;
    const press = () => { if (input.value.trim()) send(input.value.trim()); else input.focus(); }, b = button(does, `btn${draft.trim() ? ' next' : ''}`, id, `${name}-go`, press);
    input.oninput = () => { draft = input.value; b.classList.toggle('next', Boolean(draft.trim())); };
    input.onkeydown = (e) => { if (typedEnter(e)) press(); };
    return make('div', { className: 'arrive' }, make('label', { className: `above${big ? ' big' : ''}`, htmlFor: input.id, textContent: label }), make('div', { className: 'field' }, input, b), make('p', { className: 'small soft ends', style: 'margin-top:12px' }, ...under));
  }
  /** The app a change is for, as far as the page knows it: a version of one's own is made of one with the same name. */
  const changed = (j) => apps.find((a) => a.id === j.id) ?? apps.find((a) => a.name === j.name);
  /** To the field for a wish. While the chat's line stands for it, it is not on the screen and takes no keyboard: then to the title. */
  const toWant = () => { const want = $('app-want'); want.focus(); if (document.activeElement !== want) $('apps').querySelector('h1')?.focus(); };
  /** Stops a build or a change, or takes a failed one off the list; the wish goes back where it can be written on. */
  async function drop(j, back = true) {
    back = back && !(j.stays && builder?.cloud);      // words that stay on this computer are not put back into a field a cloud service reads
    if (watching === j.id) { watching = ''; seen = null; }
    const was = await act('own-apps-drop', { id: j.id });
    if (!was) return false;
    if (was.finished) { open(j.id); note(t('It was already finished: {n}', { n: was.name })); say(t('It was already finished: {n}', { n: was.name })); return false; }
    const at = back && j.change && !one && changed(j);
    if (at) { open(at.id); part = 'ask'; draft = j.request; draftStays = j.stays === true; draw(); find('app-part', at.id, 'change-text')?.focus(); return true; }
    if (one) { draft = back ? j.request : ''; draftStays = back && j.stays === true; part = back ? 'ask' : ''; draw(); find(back ? 'app-part' : 'app-end', one, back ? 'change-text' : 'change')?.focus(); } else if (back && !j.change) { putWish(j.request, j.stays); $('app-want').focus(); $('app-ideas').hidden = true; } else toWant();
    return true;
  }
  // ---- the sketch: the first screen of an app that is still being written, as the glasses show it (builder/sketch.mjs) ----
  const sketches = new Map();                                  // id -> { n, shapes, box, canvas }: the shapes are asked for only when their number has changed
  function sketchOf(j) {
    const s = sketches.get(j.id) ?? { n: 0, shapes: null }; sketches.set(j.id, s);
    s.canvas = make('canvas', {}); s.canvas.setAttribute('role', 'img'); s.canvas.setAttribute('aria-label', t('Sketch'));
    s.box = make('div', { className: 'own-shots', hidden: true, style: 'margin-top:12px;max-width:360px' }, make('div', { className: 'lens' }, s.canvas), make('span', { className: 'small soft', textContent: t('Sketch') }));
    return s.box;
  }
  function drawSketches() {
    for (const [id, s] of sketches) {
      const j = jobs.find((x) => x.id === id && x.state === 'building');
      if (!j) { sketches.delete(id); continue; }
      const show = () => { s.box.hidden = !s.shapes; if (s.shapes) paintOn(s.canvas, { shapes: s.shapes.map((x) => dimmed(x, 7)) }); };
      if (!j.sketch) { s.n = 0; s.shapes = null; }
      show();
      if (j.sketch && j.sketch !== s.n) get(`own-apps-sketch?id=${encodeURIComponent(id)}`).then(({ sketch }) => { if (sketch && sketches.get(id) === s) { s.n = sketch.n; s.shapes = sketch.shapes; show(); } }, () => {});
    }
  }
  /** Is there an AI that builds: 'there', 'none' is chosen, or '' for one that does not answer now. */
  const aiNow = () => { const now = model(); return now.ok || (builder?.own && builder.cloud) ? 'there' : now.none ? 'none' : ''; };
  /** Before a press on a wish that is there already: what builds it, what that costs and to whom the wish goes, in the words under the field. '' for one that stays here. */
  const sentTo = (itStays) => (builder?.cloud && !itStays ? $('build-now').textContent : '');
  /** What is being made: how far it is, its one question, or why it was not built. */
  function making(j, later) {
    const id = j.id, name = j.change && !one ? j.name : j.request;
    if (j.state === 'asking') return field(id, 'answer', { label: j.question, go: t('Answer'), send: async (text) => { draft = ''; const r = await act('own-apps-answer', { id, text }); if (r) { watching = r.id ?? id; seen = r.made ? null : j; if (r.made) await refresh(); } },
      under: [make('span', { textContent: j.open ? '' : t('Your wish: {n}', { n: j.request }) }), button(t(j.open ? 'Never mind' : 'You decide'), 'text', id, 'decide', async () => { draft = ''; if (await act('own-apps-answer', { id, text: '' }, j.open ? t('All right. No app is built.') : '') && !j.open) { watching = id; seen = j; } })] });
    if (j.state === 'failed') {
      // unasked: no AI is chosen. chosen: none was when this was wished, and one is now: its old reason is out of date, and one press builds it
      const ai = aiNow(), unasked = j.kind === 'noModel' && ai === 'none', chosen = j.unchosen === true && !unasked, canNow = chosen && ai === 'there';
      const f = canNow ? { title: j.change ? 'There is an AI now, so this can be changed.' : 'There is an AI now, so this can be built.', why: '', ways: ['again'] }
        : unasked || chosen ? { ...failure(j), title: 'This app needs an AI, so nothing was built.', ...(chosen ? { why: '' } : {}) } : failure(j), to = !unasked && f.ways[0] === 'again' ? sentTo(j.stays) : '', title = t(f.title), ways = {
        ai: () => chooseAi(),
        stronger: async () => {
          const at = j.change ? one || changed(j)?.id : '';
          if (!await drop(j, !j.change)) return;
          if (at) unsent = { id: at, text: j.request, stays: j.stays === true };
          if (one) { go('apps'); putWish(''); } choose('cloud');
        },
        local: () => go('settings'), simpler: () => drop(j), differently: () => drop(j),
        again: async () => {                                  // the words go with their own mark, whatever the fields hold
          if (undecided()) { note(undecided(), 'bad'); say(undecided()); return; }      // before the wish is taken away
          if (retrying) return;                               // pressed twice: one build, and one bill
          retrying = true;
          try {
            const text = j.request, mark = j.stays === true, at = j.change ? one || changed(j)?.id : '';
            if (!await drop(j)) return;
            if (!j.change) return await build('', { text, mark });
            if (!at) return;
            if (one !== at) open(at);
            draftStays = mark; await change(text);
          } finally { retrying = false; }
        },
      };
      return make('div', { className: 'arrive' }, make(j.change ? 'h3' : 'h2', { textContent: title }),
        ...(f.why ? [make('p', { className: 'soft', textContent: t(f.why) })] : []), ...(j.change ? [make('p', { className: 'soft', textContent: t('The app is as it was.') })] : []),
        make('p', { className: 'soft', textContent: t('Your wish: {n}', { n: j.request }) }), ...(to ? [make('p', { className: 'soft', textContent: to })] : []),
        make('p', { className: 'buttons', style: 'margin-top:20px' }, ...(unasked ? ['ai'] : f.ways).map((w, i) => button(t(canNow ? (j.change ? 'Change it' : 'Build it') : WAYS[w]), i ? 'btn' : 'btn next', id, w, ways[w])), button(t('Remove'), 'btn', id, 'remove', () => drop(j, false))));
    }
    const line = make('p', { className: 'small soft', textContent: status(j) }); details_.set(id, line);
    const title = make('h3', { textContent: t(j.change ? 'Changing: {n}' : 'Building: {n}', { n: name }) }), end = button(t('Stop'), 'btn', id, 'drop', () => drop(j), t('Stop building "{n}"', { n: name }));
    if (j.first?.shapes) return stage(pictureOf({ preview: [j.first] }, later, ''), title, line, make('p', { style: 'margin-top:20px' }, end));      // the first picture is there before the app is
    return make('div', { className: 'job arrive' }, make('span', { className: 'spin' }), make('div', {}, title, line, sketchOf(j)), end);
  }
  const ready = (a, later) => stage(pictureOf(a, later, ''), make('h2', { textContent: t('{n} is ready', { n: nameOf(a) }) }), make('p', { className: 'soft', style: 'margin-top:8px', textContent: openSaid(a) }),
    make('p', { style: 'margin:20px 0' }, button(t('Try it'), 'btn next', a.id, 'open', () => open(a.id), t('Try {n} on this computer', { n: nameOf(a) }))),
    make('p', { className: 'small soft', textContent: t('Example') }));

  // ---- all apps ----
  function card(a, later) {
    const name = nameOf(a), short = SHORT[a.id], example = a.included ? PEOPLE.has(a.id) : Boolean(a.preview?.length);
    const b = button('', '', a.id, 'open', () => open(a.id), `${t('Try {n} on this computer', { n: name })}${example ? `${zh() ? '，' : ', '}${t('Example')}` : ''}`), title = make('span', { className: 'title' }, make('b', { textContent: name }));
    if (example) title.append(make('small', { className: 'small soft', textContent: t('Example') }));
    b.append(pictureOf(a, later), title);
    const by = !a.included && a.model ? [make('p', { className: 'small soft', textContent: t('Built by {m}.', { m: a.modelName ?? a.model }) })] : [];
    return make('li', { className: 'card' }, b, make('p', { textContent: a.fault ? t('It stopped with a mistake.') : !a.broken && a.included && short ? (lang === 'en' ? short[0] : lang === 'zh' ? short[1] : traditional(short[1])) : aboutOf(a) }), ...by);
  }
  function drawAll() {
    const later = [], first = apps.find((a) => a.id === fresh && !jobs.some((j) => j.id === a.id));
    if (first) met = fresh;
    const now = [...jobs].reverse();
    if (changedSince('now', [lang, jobs.some((j) => j.state === 'failed') && [aiNow(), sentTo(false)], first && [first.id, first.updated, first.name], now.map((j) => [j.id, j.state, j.kind, j.why, j.question, j.step === 'waiting', Boolean(j.first)])])) {
      details_.clear();
      renew('app-now', [...(first ? [ready(first, later)] : []), ...now.map((j) => making(j, later))], ['answer-text', 'open', 'stronger', 'simpler', 'again', 'differently', 'local', 'ai']);
    }
    // the field is there when nothing stands in its place; a change belongs to an app that is there already
    const taken = Boolean(first) || jobs.some((j) => !j.change), was = $('wish').hidden;
    $('wish').hidden = taken; $('build-line').hidden = taken || formOpen;
    if (was && !taken) typed();
    const own = apps.filter((a) => !a.included && a !== first), came = apps.filter((a) => a.included).sort((a, b) => place(a) - place(b)), work = came.filter((a) => !a.fun), fun = came.filter((a) => a.fun);
    const more = !all && work.length > FEW || !all && fun.length > 0, shown = more ? work.slice(0, FEW) : work;
    const yours = own.length || $('page-apps')?.hidden === false;           // made by this person: then what came with CanUEven has a heading
    $('own-box').hidden = !own.length; $('came-head').className = yours ? '' : 'sr-only'; $('came-head').style.marginBottom = yours ? '24px' : '';
    $('came-box').hidden = !work.length; $('fun-box').hidden = more || !fun.length; $('own-back').hidden = !putAway;
    $('came-all').hidden = !more; $('came-all').textContent = t('Show all {n}', { n: came.length });
    $('came-end').hidden = !more;
    if (changedSince('lists', [lang, all, Boolean(samples), [...own, ...shown, ...(more ? [] : fun)].map((a) => [a.id, a.updated, a.name, a.fault, a.broken])])) for (const [box, some] of [['own-list', own], ['came-list', shown], ['fun-list', more ? [] : fun]]) renew(box, some.map((a) => card(a, later)));
    for (const paint of later) paint();
  }
  $('came-all').onclick = () => { all = true; draw(); $('came-list').querySelectorAll('button')[FEW]?.focus(); };

  // ---- an app's own screen ----
  const here = () => apps.find((a) => a.id === one);
  /** Opens the app with this id, or with '' the screen with all of them. Answers whether it gave the keyboard a place. */
  function show(id) {
    const was = one;
    if (id === was) { if (!id && met) { if (fresh === met) fresh = ''; met = ''; } return false; }      // Apps was pressed again: what was ready has been seen
    if (!id && was) stop();
    one = id; part = ''; draft = ''; draftStays = false; asking = forgetting = details = false; from = ''; note('');
    if (id === fresh || !id) { fresh = ''; met = ''; }
    if (id && unsent?.id === id) { part = 'ask'; draft = unsent.text; draftStays = unsent.stays; unsent = null; }
    $('apps-all').hidden = Boolean(id); $('app-one').hidden = !id;
    for (const k of ['now', 'one', 'part', 'end']) delete drawn[k];
    if (id) { $('app-now').replaceChildren(); details_.clear(); if (loaded) begin(); return false; }
    draw();
    const b = ['own-list', 'came-list', 'fun-list'].map((l) => find(l, was, 'open')).find(Boolean); b?.focus();
    return Boolean(b);
  }
  /** Runs it on the display. One that is not here (any more) has no screen. */
  function begin() {
    const a = here();
    if (!a) { go('apps'); return; }
    draw();
    if (!a.broken) play({ id: a.id, name: a.name }, a.included ? lang : a.lang ?? 'en', left);
  }
  /** It was closed on the display: by a double tap, or because another version takes its place. */
  function left(byHand) { if (byHand) back(); else if (here()) begin(); }
  $('app-back').onclick = () => back();
  $('app-one').addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.isComposing) return;           // it only shuts an input method's list of characters
    if (asking) { asking = false; draw(); find('app-end', one, 'delete')?.focus(); }
    else if (part === 'ask' && $('app-part').contains(e.target)) { part = draft = ''; draw(); find('app-end', one, 'change')?.focus(); } else if (!e.target.matches?.('input')) back();
  });
  async function change(text) {
    const id = one, was = here()?.updated, r = await act('own-apps-change', { id, request: text, stays: draftStays });       // was: a change made at once is done when the answer comes
    if (!r) return;
    if (r.same) { part = draft = ''; draw(); note(t('It is already like that.')); say(t('It is already like that.')); find('app-end', one, 'change')?.focus(); return; }
    from = r.id === id ? '' : id; watching = r.id; seen = { id: r.id, request: text, stays: draftStays, change: true, updated: was }; wish = text; part = draft = '';
    await refresh(); find('app-part', r.id, 'drop')?.focus();
  }
  /** Back to what it was before the change: the version before it, or for a version of one's own the app it was made of. */
  async function undo() {
    const id = one;
    if (!from) { if (await act('own-apps-undo', { id }, t('{n} is as it was before the last change.', { n: nameOf(here()) }))) { part = ''; draw(); begin(); find('app-end', id, 'change')?.focus(); } return; }
    const was = from; stop(); if (await act('own-apps-delete', { id })) { open(was, true); find('app-end', was, 'change')?.focus(); }
  }
  function drawPart(a, j) {
    if (!changedSince('part', [lang, one, part, j?.state === 'failed' && [aiNow(), sentTo(false)], j && [j.id, j.state, j.kind, j.why, j.question, j.step === 'waiting'], a.included])) return;
    details_.clear();
    const id = j ? j.id : a.id, later = [], kids = j ? [making(j, later)]
      : part === 'ask' ? [field(id, 'change', { label: t('What should be different?'), hint: t('Make the text larger'), go: t('Change it'), send: change, under: [make('span', { textContent: `${a.included ? t('You get your own version. The original stays.') : t('You can undo it.')}${builder?.cloud && builder.company && !draftStays && !a.stays ? t(' The wish is sent to {c}.', { c: builder.company }) : ''}` }), button(t('Cancel'), 'text', id, 'cancel', () => { part = draft = ''; draw(); find('app-end', id, 'change')?.focus(); })] })]
        : part === 'done' ? [make('div', { className: 'job arrive' }, make('div', {}, make('h3', { textContent: t('Changed: {n}', { n: wish }) })), button(t('Undo'), 'btn', id, 'undo', undo), button(t('Change it again'), 'btn', id, 'change-again', () => { part = 'ask'; draw(); find('app-part', id, 'change-text')?.focus(); }))] : [];
    renew('app-part', kids, ['answer-text', 'undo', 'stronger', 'simpler', 'again', 'differently', 'local', 'drop']);
    for (const paint of later) paint();
  }
  /** What there is to know and to take back about one app; nothing for one that was never used. */
  function detailsOf(a) {
    const id = a.id, facts = [], ways = [];
    if (a.atOnce) facts.push(t('Made at once, without AI.'));
    else if (!a.included && a.model) facts.push(t(a.cost ? 'Built by {m} for {cost}.' : 'Built by {m}.', { m: a.modelName ?? a.model, cost: t(a.cost ?? '') }));
    if (a.stays) facts.push(t('Only a model on this computer changes it, because it may hold company words from Work IQ.'));
    if (a.kept) facts.push(kept(a.kept));
    for (const u of a.uses ?? []) { const n = connectors.find((c) => c.id === u.connector)?.name ?? u.connector; facts.push((Object.hasOwn(USES, u.connector) ? t(USES[u.connector]) : t('Uses {n}', { n })) + dot()); }
    if (a.canUndo && !a.broken) ways.push(button(t('Undo the last change'), 'text', id, 'undo-last', undoLast)); if (a.canRedo) ways.push(button(t('Put the undone change back'), 'text', id, 'redo', async () => { if (await act('own-apps-redo', { id }, t('"{n}" has the change again.', { n: nameOf(a) }))) begin(); }));
    for (const x of a.allowed ?? []) ways.push(button(t('Stop it using {x}', { x: x.name || x.connector }), 'text', id, `deny ${x.connector}`, () => act('glassapp-deny', { id, connector: x.connector }, t('"{n}" has to ask again before it uses {x}.', { n: nameOf(a), x: x.name || x.connector }))));
    if (a.kept) ways.push(button(t(forgetting ? "Delete it? It can't be brought back" : 'Delete what it kept'), 'text', id, 'forget', async () => { if (!forgetting) { forgetting = true; draw(); return; } forgetting = false; if (await act('glassapp-forget', { id }, t('What "{n}" kept is deleted.', { n: nameOf(a) }))) begin(); }));
    // an app that came with CanUEven, never used: its line about the calendar stands under the title only when it is not connected
    return a.included && !a.kept && !ways.length ? null : { facts, ways };
  }
  async function undoLast() { from = ''; await undo(); }
  function drawEnd(a, j) {
    if (!changedSince('end', [lang, one, part, asking, forgetting, details, Boolean(j), has, a])) return;
    const id = a.id, name = nameOf(a), kids = [], busy = j && j.state !== 'failed';
    const missing = (a.uses ?? []).map((u) => u.connector).filter((k) => ['calendar', 'todos'].includes(k) && !has.includes(k));
    if (asking) {
      const box = make('div', { className: 'arrive' }, make('p', { textContent: t(a.included ? 'Put {n} away? What it has kept is deleted.' : "Delete {n} for good? What it has kept goes too. It can't be brought back.", { n: name }) }));
      const yes = async () => {
        if (!asking) return;                                   // the second half of a double click: the first one is on its way
        asking = false; if (watching === id) watching = '';
        stop();
        if (await act('own-apps-delete', { id })) { const said = t(a.included ? '"{n}" is put away. It can be brought back at the end of this screen.' : '"{n}" is deleted.', { n: name }); back(true); note(said); say(said); } else if (here()) begin();
      };
      const group = make('p', { className: 'buttons', style: 'margin-top:12px' }, button(t(a.included ? 'Put away' : 'Delete'), 'btn', id, 'delete-yes', yes), button(t('Keep it'), 'btn', id, 'keep', () => { asking = false; draw(); find('app-end', id, 'delete')?.focus(); }));
      group.setAttribute('role', 'group'); group.setAttribute('aria-label', box.firstChild?.textContent ?? '');
      box.append(group); kids.push(box);
    } else {
      if (a.fault && !busy) kids.push(make('p', { textContent: t('It stopped with a mistake.') }), button(t('Have it repaired'), 'btn next', id, 'repair', async () => { const r = await act('own-apps-repair', { id }); if (r) { from = r.id === id ? '' : id; watching = r.id; wish = t('repaired'); seen = { id: r.id, request: wish, change: true, updated: a.updated }; await refresh(); } }), ...(builder?.cloud && builder.company && !a.stays ? [make('span', { className: 'small soft', textContent: t(' The app’s code and the line that failed go to {c}.', { c: builder.company }) })] : []));
      // damaged, with the version before still there: the way back is the next step, and it has no Change
      if (a.broken && a.canUndo && !busy) kids.push(make('p', {}, button(t('Bring back the version before'), 'btn next', id, 'back', async () => { if (await act('own-apps-undo', { id }, t('The version before is back.'))) { begin(); find('app-end', id, 'change')?.focus(); } })));
      if (missing.length) kids.push(button(t(CONNECT[missing[0]]), 'text', id, 'connect', () => go('connectors')));
      if (!busy && !a.broken) { const b = button(t('Change'), 'text', id, 'change', () => { part = part === 'ask' ? '' : 'ask'; draft = ''; draftStays = false; draw(); find('app-part', id, 'change-text')?.focus(); }); b.setAttribute('aria-expanded', String(part === 'ask')); kids.push(b); }
      if (!busy) kids.push(button(t(a.included ? 'Put away' : 'Delete'), 'text', id, 'delete', () => { asking = true; draw(); find('app-end', id, 'keep')?.focus(); }));
      const d = detailsOf(a);
      if (d && (d.facts.length || d.ways.length)) {
        const b = button(t('Details'), 'text', id, 'details', () => { details = !details; draw(); }); b.setAttribute('aria-expanded', String(details)); kids.push(b);
        if (details) kids.push(make('div', { className: 'in small arrive' }, ...d.facts.map((f) => make('p', { className: 'soft', textContent: f })), ...d.ways.map((w) => make('p', {}, w))));
      }
    }
    renew('app-end', kids, ['keep', 'back', 'change', 'delete']);
  }
  function drawOne() {
    const a = here(); if (!a) return;
    const j = jobs.find((x) => x.id === one || (from === one && x.id === watching)) ?? jobs.find((x) => x.id === watching && seen?.change && from === one) ?? null;
    if (changedSince('one', [lang, a.id, a.name, a.about, a.broken])) { $('app-name').textContent = nameOf(a); $('app-about').textContent = aboutOf(a); $('app-say').textContent = a.broken ? '' : openSaid(a); }
    drawPart(a, j); drawEnd(a, j);
  }

  function draw() {
    if (!builder) return;
    drawReady(); drawIdeas();
    if (one) drawOne(); else drawAll();
    drawSketches();
    for (const j of jobs) { const line = details_.get(j.id), text = j.state === 'building' ? status(j) : ''; if (line && text && line.textContent !== text) line.textContent = text; }
  }

  async function refresh() {
    const mine = turn;
    let r;
    try { r = await get('own-apps'); } catch { out = true; return; }
    if (!samples && r.apps?.some((a) => a.included)) samples = await get('own-apps-samples').then((x) => x.samples, () => null) ?? null;
    if (mine !== turn) return;                                             // something was pressed meanwhile: this is out of date
    const first = !loaded; loaded = true;
    ({ apps, jobs, ideas, connectors, putAway, has } = r);
    const j = jobs.find((x) => x.id === watching), a = apps.find((x) => x.id === watching), closed = out; out = false;
    if (j) seen = { ...j, change: seen?.change, updated: seen?.updated };     // a job does not say that it changes an app that is there
    const lost = watching && !j && (!a || (seen?.change && seen.updated !== undefined && a.updated === seen.updated));
    if (watching && a && !j && !lost && !(one && (one === from || one === a.id)) && !seen?.change) fresh = watching;        // finished while its own screen is not open
    drawModel(r.builder);
    if (formOpen && service === 'copilot') copilot.look();       // it may have come or gone on Settings
    if (one && first) begin();
    if (one && loaded && !here()) go('apps');
    if (lost) {                                                            // nobody is building it any more, and it is not there
      const { request, change: ofApp, stays: marked } = seen ?? {}, gone = STOPPED[closed ? 'closed' : 'other'];
      const said = `${t(gone[ofApp ? 1 : 0])}${zh() ? '' : ' '}`;
      watching = ''; seen = null;
      if (ofApp) { part = one ? 'ask' : ''; draft = request ?? ''; draftStays = marked === true; draw(); note(`${said}${t('The app is as it was.')}`); } else {
        const free = !$('app-want').value.trim(); if (free && request) putWish(request, marked === true);
        draw(); noteIn('app-note', `${said}${free ? t('Your wish is in the field again.') : ''}`, '');
      }
      say($(one ? 'app-one-note' : 'app-note').textContent); return;
    }
    if (watching && a && !j && seen?.change && (one === a.id || (one && one === from))) {        // the change is done, on the screen of its app
      watching = ''; wish = seen.request; seen = null; part = 'done'; const was = from;
      if (one !== a.id) { stop(); open(a.id, true); part = 'done'; from = was; }
      draw(); if (one === a.id && !was) begin();
      note(''); say(t('Changed: {n}', { n: wish })); return;
    }
    draw();
    if (!watching || j?.state === 'building') return;
    const on = document.activeElement, free = !on || on === document.body || on === $('app-want') || on === $('app-build-glasses');
    if (j?.state === 'asking') { if (free) find(one ? 'app-part' : 'app-now', watching, 'answer-text')?.focus(); note(''); say(j.question); }
    else if (j) { const f = failure(j); note(''); say([f.title, f.why].filter(Boolean).map((x) => t(x)).join(' ')); }
    else if (a) { note(''); say(`${t('{n} is ready', { n: nameOf(a) })}${dot()} ${openSaid(a)}`); }
    watching = ''; seen = null;
  }

  // ---- is there a model to build with? ----
  function drawReady() {
    const now = model(), none = !now.ok && !(builder.own && builder.cloud);
    // while no AI is chosen, the field makes what needs none; a wish that does need one brings the choice with its own refusal
    const lead = t(none && now.none ? 'Say what you want, and it is made for your glasses.' : 'Say what you want. The AI builds it for your glasses.');
    if ($('apps-lead').dataset.says !== lead) { $('apps-lead').dataset.says = lead; $('apps-lead').textContent = lead; }
    $('build-none').hidden = !none || Boolean(now.none); $('build-by').hidden = none; $('build-simple').hidden = !(none && now.none);
    // a company was chosen, and it does not answer (no credit, say): why, and not that there is none
    $('build-none-yet').hidden = Boolean(now.why); $('build-none-why').hidden = !now.why; $('build-none-why').textContent = now.why ? t(now.why) : '';
    $('build-start').hidden = !now.canStart; $('build-get').hidden = now.canStart || !now.missing;
  }
  $('build-start').onclick = async () => {
    const b = $('build-start'), n = $('build-start-note');
    b.disabled = true; b.textContent = t('Starting...'); n.hidden = true;
    const why = await startModel();
    n.hidden = !why; n.textContent = why; if (why) say(why);
    b.disabled = false; b.textContent = t("Start LM Studio's server"); drawReady();
  };
  $('build-get').onclick = () => go('home');
  $('build-ai').onclick = () => chooseAi();
  $('build-use-cloud').onclick = () => choose('cloud');

  // ---- the model that builds ----
  const lists = {};                        // service -> the models its key can use
  let formOpen = false, asked = false, pick = '', service = 'anthropic', formFor = '', saving = false, checks = 0;    // pick: '' | 'lmstudio' | 'cloud'. checks: a check of the key that saving overtook says nothing any more
  /** The way that builds now, as the form names it. */
  const current = () => (COMPANY[builder.chosen] ? 'cloud' : builder.chosen || (builder.here && !builder.questionsCloud ? 'lmstudio' : ''));
  function drawModel(next, anew = false) {
    const same = JSON.stringify(next) === JSON.stringify(builder);
    builder = next;
    if (same && !anew) return;
    const b = builder, name = b.name || b.company;
    $('build-now').textContent = b.cloud ? `${b.cost ? t('Built by {m}, {cost} each.', { m: name, cost: t(b.cost) }) : t('Built by {m}.', { m: name })}${b.company ? t(' The wish is sent to {c}.', { c: b.company }) : ''}` : t(b.here ? 'Built on this computer.' : 'Built by the model that answers your questions.');
    $('player-fix-to').textContent = b.cloud && b.company ? t(' The app’s code and the line that failed go to {c}.', { c: b.company }) : '';
    $('build-choose').textContent = t('Change');
    $('build-problem').hidden = !b.problem; $('build-problem').textContent = t(b.problem);
    $('build-same').hidden = !b.questionsCloud && b.here; $('build-same-name').textContent = b.questionsCloud && !b.own && b.cloud ? name : t('The model that answers my questions');
    $('build-same-also').hidden = !(b.questionsCloud && !b.own && b.cloud);       // only under a model's name
    formFor = '\0'; drawForm();
  }
  // GitHub Copilot needs GitHub's own program first
  const copilot = copilotPart({ box: $('build-copilot'), t: (s, v) => t(s, v), call: (route, data) => (data ? call(route, data) : look(route)), onChange: (here, had) => { formFor = '\0'; drawForm(); if (here && had) $('build-key').focus(); } });
  const lacksProgram = () => service === 'copilot' && !copilot.here();
  const saved = () => builder.services[service].key, using = () => builder.chosen === service;
  /** Another choice than the saved one stands in the open form: what to press first, or ''. */
  const undecided = () => (!formOpen || !builder || (pick === current() && (pick !== 'cloud' || using() && !$('build-key').value.trim())) ? ''
    : t('Nothing was sent, because your choice of who builds your apps is not saved yet. On Apps, press "{b}" first. Or press Esc in that choice to leave it as it was.', { b: pick === 'cloud' ? t('Use {n}', { n: SHOWN[service] }) : t('Done') }));
  function drawForm() {
    const b = builder, s = b.services[service], c = COMPANY[service];
    $('build-form').hidden = !formOpen; $('build-line').hidden = formOpen || $('wish').hidden; $('build-choose').setAttribute('aria-expanded', String(formOpen));
    if (!formOpen) return;
    for (const r of document.getElementsByName('build')) r.checked = r.value === pick;
    $('build-cloud').hidden = pick !== 'cloud';
    if (formFor !== `${pick} ${service}`) {
      formFor = `${pick} ${service}`;
      $('build-key-name').textContent = t('Your key from {c}', { c }); $('build-key').placeholder = saved() ? t('A key is saved. Leave empty to keep it.') : '';
      $('build-key-help').replaceChildren(t('A key is a password for programs. A ChatGPT or Claude subscription is not a key.'), ' ', t('It is saved on this computer only and never shown again. Make one:'), ' ',
        ...['anthropic', 'openai'].flatMap((x, i) => [...(i ? [' · '] : []), make('a', { className: 'text', href: KEYS_AT[x], target: '_blank', rel: 'noopener', textContent: KEYS_AT[x].replace(/^https:\/\/|\/.*$/g, (m) => (m === 'https://' ? '' : '')) })]));
      $('build-costs').textContent = t(b.advice.costs); $('build-sends').textContent = t('Sent to {c}:', { c }); $('build-leaves').textContent = t(b.advice.leaves);
      const isCopilot = service === 'copilot', others = Object.keys(COMPANY).filter((x) => x !== service && (b.services[x].key || x === 'copilot' || isCopilot));
      $('build-other-row').replaceChildren(...others.flatMap((x, i) => { const go = make('button', { type: 'button', className: 'text', textContent: b.services[x].key ? t('Use {n} instead: a key is saved', { n: SHOWN[x] }) : t('Use {n} instead', { n: SHOWN[x] }) }); go.onclick = () => { service = x; $('build-key').value = ''; note2(''); drawForm(); if (x === 'copilot') copilot.look().then(() => { if (service === x && !lacksProgram()) $('build-key').focus(); else copilot.focus(); }); else $('build-key').focus(); }; return i ? [' ', go] : [go]; }));
      $('build-copilot').hidden = !isCopilot; if (isCopilot) { copilot.draw(null, { key: s.key }); if (!asked) { asked = true; copilot.look(); } }
      for (const id of ['build-key-name', 'build-key-row', 'build-key-help']) $(id).hidden = lacksProgram();
      $('build-trains').hidden = !isCopilot; $('build-trains').textContent = isCopilot ? t(b.advice.copilot.trains) : '';
      if (isCopilot) { $('build-key-help').replaceChildren(t('It is saved on this computer only and is never shown again.')); $('build-costs').textContent = t(b.advice.copilot.costs); $('build-sends').textContent = t('Sent to GitHub, and from there to the company that made the model:'); }
      const points = isCopilot ? [b.advice.points[0], [b.advice.points[1][0], b.advice.copilot.keeps]] : b.advice.points;
      $('build-points').replaceChildren(...points.flatMap(([k, d]) => [make('dt', { textContent: t(k) }), make('dd', { textContent: t(d) })]));
      drawModels(using() ? b.model : ''); if (pick === 'cloud' && s.key && !lists[service] && !lacksProgram()) check();
    }
    drawSave();
  }
  const mayUse = () => pick !== 'cloud' || !lacksProgram() && ((Boolean($('build-key').value.trim()) || saved()) );
  function drawSave() {
    const b = $('build-save'), may = mayUse() && !saving;
    b.textContent = pick === 'cloud' ? t('Use {n}', { n: SHOWN[service] }) : t('Done'); b.setAttribute('aria-disabled', String(!may)); b.classList.toggle('next', may && pick === 'cloud');
  }
  const called = (m) => builder.services[service].names?.[m] ?? lists[service]?.models.find((x) => x.id === m)?.name ?? m;
  /** Of the model that is chosen in the list, not of the usual one. */
  function price() {
    const s = builder.services[service], m = $('build-model').value, cost = s.costs[m];
    $('build-price').replaceChildren(m === OTHER || !m ? '' : cost ? t('Roughly {cost} for an app with {m}, by the prices of {day}. ', { cost: t(cost), m: called(m), day: dayOf(builder.pricedOn) }) : t('What an app costs with {m} is not known here. ', { m: called(m) }),
      make('a', { className: 'text', href: s.prices, target: '_blank', rel: 'noopener', textContent: t("{c}'s prices", { c: COMPANY[service] }) }), dot());
  }
  function drawModels(keep = '') {
    const s = $('build-model'), list = lists[service], best = list?.best || (list ? '' : builder.services[service].usual);
    s.replaceChildren();
    if (best) s.add(new Option(t('{m} (recommended)', { m: called(best) }), best));
    for (const m of list?.models ?? []) if (m.id !== best) s.add(new Option(`${m.name && m.name !== m.id ? m.name : called(m.id)}${m.by ? ` (${m.by})` : ''}`, m.id));
    if (keep && ![...s.options].some((o) => o.value === keep)) s.add(new Option(called(keep), keep));
    if (service !== 'copilot') s.add(new Option(t('Another model: type its name'), OTHER));    // there the company behind the model has to be known
    s.value = keep || best || s.options[0]?.value || '';
    $('build-name-row').hidden = s.value !== OTHER;
    $('build-left').textContent = leftOut(list?.left).map((x) => t(x)).join(zh() ? '' : ' '); $('build-left').hidden = !leftOut(list?.left).length;
    price();
  }
  async function check() {
    if (saving) return;
    const mine = service, said = ++checks, key = $('build-key').value.trim();
    note2(t('Asking {c} which models this key can use...', { c: COMPANY[mine] }));
    try {
      const r = await call('settings/models', { provider: mine, apiKey: key });
      if (mine !== service || key !== $('build-key').value.trim()) return;
      lists[mine] = { models: r.models, best: r.best, left: r.left };
      const had = $('build-model').value;
      drawModels(had !== OTHER && r.models.some((m) => m.id === had) ? had : '');
      if (said === checks) note2(t('The key works.'));
    } catch (e) { if (mine === service && said === checks) note2(t(e.message), 'bad'); }
  }
  const note2 = (text, kind = '') => noteIn('build-note', text, kind);
  /** The choice opens right here, under the field. first: the way that is marked. */
  function choose(first = '') {
    if (!builder) return;
    asked = false; formOpen = true; pick = first in COMPANY ? 'cloud' : first || current(); service = first in COMPANY ? first : COMPANY[builder.chosen] ? builder.chosen : Object.keys(COMPANY).find((s) => builder.services[s].key) ?? 'anthropic';
    $('build-key').value = ''; formFor = '\0'; note2(''); drawForm();
    $('build-form').scrollIntoView?.({ block: 'nearest' }); document.querySelector('[name=build]:checked')?.focus({ preventScroll: true });
  }
  function shut(focus = false) { formOpen = false; $('build-key').value = ''; note2(''); if (builder) drawForm(); if (focus) ($('app-want').value.trim() ? $('app-build-glasses') : $('build-choose')).focus(); }
  $('build-choose').onclick = () => choose();
  $('build-form').addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.isComposing) shut(true); });
  for (const r of document.getElementsByName('build')) r.onchange = () => { pick = r.value; note2(''); drawForm(); };
  $('build-model').onchange = () => { price(); $('build-name-row').hidden = $('build-model').value !== OTHER; if (!$('build-name-row').hidden) $('build-model-name').focus(); };
  $('build-key').oninput = () => {
    const of = whoseKey($('build-key').value.trim());
    if (of && of !== service) { service = of; drawForm(); } else drawSave();
  };
  $('build-key').onchange = () => { if ($('build-key').value.trim() && !lacksProgram()) check(); };
  $('build-form').onsubmit = async (e) => {
    e?.preventDefault?.();
    if (saving) return;
    if (!mayUse()) { (lacksProgram() ? $('build-copilot').querySelector('button') : $('build-key'))?.focus(); return; }       // what is still missing
    if (pick !== 'cloud' && pick === current()) { shut(true); return; }                                          // as it was
    saving = true; checks++; drawSave();
    const m = $('build-model').value, cloud = pick === 'cloud';
    if (cloud && !using() && !await leave(service, { builds: true, local: !builder.questionsCloud && !builder.cloud, from: builder.cloud ? builder.service : 'lmstudio', check: () => call('settings/models', { provider: service, apiKey: $('build-key').value.trim() }) }).catch(() => false)) { saving = false; drawSave(); $('build-save').focus(); return; }
    note2(cloud ? t('Trying the model at {c}...', { c: COMPANY[service] }) : t('Saving...'));
    try {
      await call('settings', { build: { provider: cloud ? service : pick, model: cloud ? (m === OTHER ? $('build-model-name').value.trim() : m) : '', apiKey: cloud ? $('build-key').value.trim() : '', cloudOk: cloud } });
      saving = false; turn++; await refresh(); shut(true); say($('build-now').textContent);
    } catch (err) { saving = false; note2(t(err.message), 'bad'); say(t(err.message)); drawSave(); }
  };
  globalThis.addEventListener?.('pagehide', () => { $('build-key').value = ''; });
  // what was asked for in the chat stands in the field, ready for the person's own press: nothing is sent here
  globalThis.addEventListener?.('chat-show', ({ detail }) => {
    if (detail?.wish) { putWish(detail.wish, Boolean(builder?.workIq)); setTimeout(() => $('app-build-glasses').focus({ preventScroll: true }), 250); }
    else if (detail?.change && one) { part = 'ask'; draft = detail.change; draftStays = Boolean(builder?.workIq); draw(); find('app-part', one, 'change-text')?.focus(); }
  });
  speak(lang);
  return { refresh, choose, show, undecided, build: (text) => { putWish(text); return build(''); }, typed, ai: aiNow, sentTo, empty: () => { draft = ''; draftStays = false; unsent = null; },
    /** What to say to open the app that was made from these words, or '' (panel/try-first.js). */
    async madeFrom(text) { const a = (await get('own-apps')).apps.find((one) => !one.included && one.request && text.includes(one.request)); return a ? orderFor(a) : ''; },
    /** How some of the apps that came with CanUEven look, for Home: [{ id, name, open, person, canvas, paint }], in the language
     *  of the screen. open: what to say to open it; person: its picture shows something made up. Not one that was put away. */
    async pictures(ids) {
      samples ??= (await get('own-apps-samples')).samples; const { apps: there } = await get('own-apps');
      return ids.map((id) => [there.find((a) => a.id === id), sampleOf(id)]).filter(([a, s]) => a && s).map(([a, s]) => { const canvas = make('canvas', { className: 'shot', ariaHidden: 'true' }), name = nameOf(a); if (zh()) canvas.lang = lang; return { id: a.id, name, open: orderFor(a), person: PEOPLE.has(a.id), canvas, paint: () => paintOn(canvas, { shapes: s.shapes }, { asSeen: true }) }; });
    }, busy: () => Boolean(watching) || jobs.some((j) => j.state === 'building') };
}
