// The screen Apps, the part for the glasses: say a wish, answer the one question there may be, see the app,
// change it, undo, delete; ideas to start from; and which model builds. Everything from a model, a
// file or the network is put on the page as text, never as HTML.
import { paintOn } from './picture.js';
import { dimmed } from '../glasses/builder.js';
import { inWords } from './words.js';
import { KEYS_AT } from './keys.js';
import { pageLanguage, inPlace } from '../glasses/language.js';
import { traditional } from '../glasses/traditional.js';

const make = (tag, props = {}, ...inside) => { const el = Object.assign(document.createElement(tag), props); el.append(...inside); return el; };
const count = (n) => Number(n || 0).toLocaleString('en-US');
const COMPANY = { anthropic: 'Anthropic', openai: 'OpenAI' };
const OTHER = '*';

/** The ideas stand open while nothing was built yet: the apps that came with CanUEven do not count. */
export const openIdeas = (apps) => apps.every((a) => a.included);

/** get, post: the addresses for this computer ("pc/name"). call: any other. say: read out. buildPage(text): build a
 *  page for this computer. tryIt(text): ask it on Try it. typedEnter(e): an Enter that sends. go(name): open that
 *  screen. model(): { ok, canStart } of the model that answers questions. startModel(): starts LM Studio's server, and
 *  answers what is wrong, or ''. spoken(t): called with the language's words when it is chosen. */
export function makeOwnApps({ $, get, post, call, say, buildPage, tryIt, typedEnter, go = () => {}, model = () => ({ ok: true }), startModel = async () => '', spoken = () => {} }) {
  let apps = [], jobs = [], connectors = [], builder = null, ideas = [], watching = '', turn = 0;
  let pictures = [], has = [], changed = false, putAway = 0, drawn = '', details = new Map(), asking = '', changing = '', forgetting = '', draft = '', fresh = '', stays = false;     // fresh: the app that was just finished. stays: the words in the field are from a time with Work IQ on
  // ---- the language of this screen ----
  let lang = pageLanguage(), t = inWords(lang), samples = null, allIdeas = false;
  const zh = () => lang !== 'en';
  const dayOf = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(zh() ? (lang === 'zh' ? 'zh-CN' : 'zh-TW') : 'en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  function speak(next) {
    if (next !== lang) { note(''); note2(''); }                             // said in the other language
    lang = next; t = inWords(lang); drawn = ideasDrawn = ''; formFor = '\0';
    $('apps').lang = lang === 'zh' ? 'zh-Hans' : lang; inPlace($('apps'), t); spoken(t);
    if (builder) { const b = builder; builder = null; draw(); drawIdeas(); drawModel(b); drawForm(); }
  }
  globalThis.addEventListener?.('page-language', () => { if (pageLanguage() !== lang) speak(pageLanguage()); });      // chosen in the menu

  const note = (text, kind = '') => { const n = $('app-note'); n.hidden = !text; n.textContent = text; n.className = `note ${kind}`; };

  // ---- building ----
  async function build(where) {
    const text = $('app-want').value.trim();
    if (!text) { $('app-want').focus(); return; }
    const here = stays;
    const page = async () => { if (await buildPage(text, here)) stays = false; };      // refused: the words are still in the field, and so is what is known about them
    if (where === 'computer') return page();
    $('app-build-glasses').disabled = true;
    try {
      const r = await post('own-apps-build', { request: text, where, stays: here });
      if (r.computer) { await page(); if ($('app-want').value.trim()) return; note(t('This one moves or needs a bigger screen, so it is being built for this computer: under "Games and apps for this computer", below. It opens here when it is done.')); return; }
      watching = r.id; changed = false; turn++; stays = false; fresh = '';
      $('app-want').value = '';
      note(''); if (!r.made) say(t('The model is building it. This screen says when it is ready. Meanwhile you can keep using CanUEven.'));
    } catch (e) { note(t(e.message), 'bad'); } finally { $('app-build-glasses').disabled = false; }
    await refresh();
  }
  $('app-build-glasses').onclick = () => build('');                        // the same as Enter: where such an app belongs
  $('app-want').addEventListener('input', () => { if (!$('app-want').value.trim()) stays = false; else if (builder?.workIq) stays = true; });      // emptied: what comes now is new
  $('own-back').onclick = () => act('glassapps-back', {}, t('They are back.'));
  $('app-build').onclick = () => build('computer');
  $('app-want').onkeydown = (e) => { if (typedEnter(e)) build(''); };        // Enter: where such an app belongs

  // ---- the list ----
  const minutes = (j) => { const n = j.began ? Math.floor((Date.now() - j.began) / 60000) : 0; return n ? t(n === 1 ? ', {n} minute so far' : ', {n} minutes so far', { n }) : ''; };
  const dot = () => (zh() ? '。' : '.');
  function status(j) {
    if (j.state === 'asking') return t('One question first:');
    if (j.state === 'failed') return (j.cannot ? '' : t(j.change ? 'The change did not work, so the app is as it was. ' : j.noModel ? 'No model answered, so nothing was built. ' : 'Could not be built. ')) + (j.noModel && !$('build-none').hidden ? t('Choose above what builds your apps. Then press Try again.') : t(j.why));
    if (j.step === 'waiting') return t('Waiting its turn: another app is being built first.');
    const what = t(j.change ? 'Being changed: ' : 'Being built: ');
    if (j.step === 'trying') return `${what}${t('trying it out with made-up data')}${minutes(j)}${dot()}`;
    const doing = j.step === 'fixing' ? 'the trial found a fault, and the model is correcting it' : j.written ? 'the model is writing it' : 'the model is planning it';
    return `${what}${t(doing)}${j.written ? t(', {n} characters', { n: count(j.written) }) : ''}${minutes(j)}${dot()}${j.to ? t(' The wish was sent to {c}.', { c: j.to }) : ''}`;
  }
  /** How much an app has kept matters only when it is a lot. */
  const kept = (n) => (!n ? '' : n > 1e6 ? t('Remembers what you entered ({size}).', { size: `${(n / 1e6).toFixed(1)} MB` }) : t('Remembers what you entered.'));
  const sentence = (text) => (!text || /[.!?。！？]$/.test(text) ? text : `${text}${/[\u3400-\u9fff]/.test(text) ? '。' : '.'}`);
  const nameOf = (a) => (a.included && zh() && a.zh?.name ? t(a.zh.name) : a.name);
  /** The words that open it, in the language it is shown in. */
  const orderFor = (a) => (a.included && zh() && a.zh?.name ? `打开${a.zh.name}` : a.lang?.startsWith('zh') ? `打开${a.name}` : `open ${a.name}`);
  const about = (a) => [a.fault ? t('It stopped with a mistake the last time it was used.') : '', sentence(a.included && zh() && a.zh?.about ? t(a.zh.about) : t(a.about)), kept(a.kept),
    a.atOnce ? t('Made at once, without AI.') : !a.included && a.model ? t(a.cost ? 'Built by {m} for {cost}.' : 'Built by {m}.', { m: a.modelName ?? a.model, cost: t(a.cost ?? '') }) : '', a.stays ? t('Only a model on this computer changes it, because it may hold company words from Work IQ.') : ''].filter(Boolean).reduce((all, one) => `${all}${all && !/[。！？]$/.test(all) ? ' ' : ''}${one}`, '');
  /** What it uses of the person's own things, as a small label; when that is not connected, the way there. */
  const KIND = { calendar: 'Uses your calendar', todos: 'Uses your to-do list' }, CONNECT = { calendar: 'Connect your calendar', todos: 'Connect your to-do list' };
  const connect = (kind) => make('button', { type: 'button', className: 'link', textContent: t(CONNECT[kind]), onclick: () => go('connectors') });
  const needs = (a) => (a.uses ?? []).map((u) => { const kind = KIND[u.connector] && u.connector, known = connectors.find((c) => c.id === u.connector)?.name;
    return make('span', { className: 'need' }, known && !kind ? t('Uses {n}', { n: known }) : t(KIND[u.connector] ?? 'Uses {n}', { n: u.connector }), ...(kind && !has.includes(kind) ? [' ', connect(kind)] : [])); });
  const button = (text, kind, id, act, press, label = '') => {
    const b = make('button', { type: 'button', className: `${kind} small`, textContent: text, onclick: press });
    b.dataset.app = id; b.dataset.act = act; if (label) b.setAttribute('aria-label', label);
    return b;
  };
  const LISTS = ['app-now', 'own-list', 'came-list', 'fun-list'];
  const find = (id, act) => LISTS.flatMap((l) => [...$(l).querySelectorAll('button, input')]).find((b) => b.dataset.app === id && b.dataset.act === act);

  /** One thing the person asked for: the answer, or null. What goes wrong is said under the field. */
  async function act(name, body, done = '') {
    try { const r = await post(name, body); note(done, 'good'); if (done) say(done); return r ?? {}; } catch (e) { note(t(e.message), 'bad'); say(t(e.message)); return null; } finally { turn++; await refresh(); }
  }
  /** A field with a button beside it, in a row of the list. */
  function field(id, name, { label, value = '', go, hint = '', send, more = [] }) {
    const input = make('input', { type: 'text', id: `own-${name}`, maxLength: 600, autocomplete: 'off', value, placeholder: hint });
    input.dataset.app = id; input.dataset.act = `${name}-text`;
    input.oninput = () => { draft = input.value; };
    const press = () => { if (input.value.trim()) send(input.value.trim()); else input.focus(); };
    input.onkeydown = (e) => { if (typedEnter(e)) press(); };
    return make('div', { className: 'own-field' }, make('label', { className: 'field', htmlFor: input.id, textContent: label }),
      make('div', { className: 'ask wide', style: 'margin-top:0' }, input, button(go, 'act', id, `${name}-go`, press)), ...more);
  }
  const sampleOf = (id, all = samples) => { const s = all?.[id]?.[zh() ? 'zh' : 'en']; return s && lang === 'zh-Hant' ? JSON.parse(traditional(JSON.stringify(s))) : s; };
  // ---- the sketch: the first screen of an app that is still being written, as the glasses show it (builder/sketch.mjs) ----
  const sketches = new Map();                                              // id -> { n, shapes, box, canvas }: the shapes are asked for only when their number has changed
  function sketchOf(j) {
    const s = sketches.get(j.id) ?? { n: 0, shapes: null }; sketches.set(j.id, s);
    s.canvas = make('canvas', { className: 'own-picture' }); s.canvas.setAttribute('role', 'img'); s.canvas.setAttribute('aria-label', t('Sketch'));
    return (s.box = make('div', { className: 'own-shots', hidden: true }, s.canvas, make('span', { className: 'need', style: 'width:100%', textContent: t('Sketch') })));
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
  /** Its first screen, painted with made-up data; for the app that was just finished, also what comes after a touch. */
  function picturesOf(a, both) {
    const shots = make('div', { className: 'own-shots' }), chinese = a.included ? zh() : a.lang?.startsWith('zh'), sample = a.included && sampleOf(a.id), all = sample ? [sample] : a.preview ?? [];
    for (const one of both ? all : all.slice(0, 1)) {
      const s = typeof one === 'string' ? { lines: a.preview } : one;                        // as they were kept before there were pictures: the lines of one screen
      if (s?.lines && s.lines === a.preview && shots.childNodes.length) break;
      if (s?.shapes) {
        const canvas = make('canvas', { className: 'own-picture' }); canvas.setAttribute('role', 'img'); if (chinese) canvas.lang = a.included ? lang : 'zh'; canvas.setAttribute('aria-label', `${s.words}. ${s.bottom}`);
        shots.append(canvas); pictures.push([canvas, s]);
      } else if (Array.isArray(s?.lines)) { const lens = make('pre', { className: 'own-lens', textContent: s.lines.join('\n') }); if (chinese) lens.lang = 'zh'; shots.append(lens); }
    }
    return shots.childNodes.length ? [shots] : [];
  }
  function row(a, j, now = false) {
    const id = (a ?? j).id, li = make('li', { className: j?.state === 'failed' && !a ? 'failed' : '' }), working = j?.state === 'building';
    const detail = make('span', { className: `detail${j?.state === 'failed' ? ' bad' : ''}${working ? ' busy' : ''}`, textContent: '' });
    details.set(id, detail);
    const buttons = make('div', { className: 'row-buttons' }), quiet = make('div', { className: 'quiet' }), name = a ? nameOf(a) : j.name, away = a?.included;
    const link = (...x) => { const b = button(...x); b.className = 'link'; return b; };
    if (asking === id) {
      li.className = 'wide';
      buttons.setAttribute('role', 'group'); buttons.setAttribute('aria-label', t(away ? 'Put "{n}" away? What it has kept is deleted.' : 'Delete "{n}" for good? What it has kept goes too.', { n: name }));
      buttons.append(button(t(away ? 'Put it away' : 'Delete'), 'plain', id, 'delete-yes', async () => { asking = ''; if (await act('own-apps-delete', { id }, t(away ? '"{n}" is put away. It can be brought back below the list.' : '"{n}" is deleted.', { n: name }))) $('app-want').focus(); }),
        button(t('Keep it'), 'act', id, 'keep', () => { asking = ''; draw(); find(id, 'delete')?.focus(); }));
    } else if (a) {
      if (a.fault && !working) buttons.append(button(t('Have it repaired'), 'act', id, 'repair', async () => { const r = await act('own-apps-repair', { id }); if (r) { watching = r.id; changed = true; } }, t('Have "{n}" repaired', { n: name })));
      if (a.broken && a.canUndo) buttons.append(button(t('Bring back the version before'), 'act', id, 'back', () => act('own-apps-undo', { id }, t('The version before is back.'))));      // damaged: it has no Change
      if (!a.broken) buttons.append(button(t('Try it'), a.fault ? 'plain' : 'act', id, 'open', () => tryIt(orderFor(a)), t('Try "{n}" on this computer', { n: name })));
      if (!working) {
        const press = () => { changing = changing === id ? '' : id; draft = ''; forgetting = ''; draw(); find(id, 'change-text')?.focus(); }, says = t(away ? 'Make it my own' : now ? 'Change it' : 'Change'), label = t(away ? 'Make "{n}" my own' : 'Change "{n}"', { n: name });
        if (!a.broken) { const b = now ? button(says, 'plain', id, 'change', press, label) : link(says, '', id, 'change', press, label); b.setAttribute('aria-expanded', String(changing === id)); (now ? buttons : quiet).append(b); }
        quiet.append(link(t(away ? 'Put away' : 'Delete'), '', id, 'delete', () => { asking = id; draw(); find(id, 'keep')?.focus(); }, t(away ? 'Put away "{n}"' : 'Delete "{n}"', { n: name })));
      }
      if (j?.state === 'failed') quiet.append(link(t('All right'), '', id, 'seen', () => act('own-apps-drop', { id })));
    } else if (j.state === 'failed') {
      const again = async () => { stays = j.stays; $('app-want').value = j.request; if (await act('own-apps-drop', { id }) && j.noModel) await build(''); else $('app-want').focus(); };
      buttons.append(button(t(j.noModel ? 'Try again' : 'Say it differently'), 'act', id, 'again', again), button(t('Remove'), 'plain', id, 'drop', () => act('own-apps-drop', { id })));
    } else buttons.append(button(t('Stop'), 'plain', id, 'drop', () => act('own-apps-drop', { id }, t('Stopped.')), t('Stop building "{n}"', { n: name })));
    const done = now && a && !j && asking !== id;
    if (a && changing !== id && asking !== id && (!j || !now)) li.append(...picturesOf(a, now));
    if (working && !a) li.append(sketchOf(j));
    li.append(make('span', { className: 'title', textContent: done ? t(changed ? '"{n}" is changed' : '"{n}" is ready', { n: name }) : name }), detail, ...(done ? [make('span', { className: 'need', textContent: t('On the glasses, say "open {n}".', { n: name }) })] : []), ...(a ? needs(a) : []));
    if (a?.preview && done) li.append(make('span', { className: 'need', textContent: t('The pictures show it with made-up data.') }));
    if (j?.state === 'asking') {
      li.append(field(id, 'answer', { label: j.question, value: draft, go: t('Answer'), send: async (text) => { draft = ''; const r = await act('own-apps-answer', { id, text }); if (r) watching = r.id ?? id; if (r?.made) await refresh(); },
        more: [make('div', { className: 'buttons', style: 'margin-top:8px' }, button(t(j.open ? 'Never mind' : 'You decide'), 'plain', id, 'decide', async () => { draft = ''; if (await act('own-apps-answer', { id, text: '' }, j.open ? t('All right. No app is built.') : '') && !j.open) watching = id; }))] }));
    }
    li.append(buttons); if (quiet.childNodes.length) li.append(quiet);
    if (a && changing === id && !working) {
      li.className = 'wide';
      const closeChange = () => { changing = ''; draft = ''; draw(); find(id, 'change')?.focus(); };
      li.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeChange(); } };
      if (away) li.append(make('p', { className: 'help', textContent: t('A change makes a version of your own. The one that came with CanUEven stays.') }));
      li.append(field(id, 'change', { label: t('What should be different?'), value: draft, hint: t('Make the text shorter'), go: t('Change it'),
        send: async (text) => { const r = await act('own-apps-change', { id, request: text }); if (r) { changing = ''; draft = ''; fresh = ''; watching = r.id; changed = true; draw(); $('app-now').scrollIntoView?.({ block: 'nearest' }); if (r.made) await refresh(); else say(t(away ? 'The model is making your own version of "{n}". The one that came with CanUEven stays.' : 'The model is changing it. Until then the app stays as it is.', { n: name })); } },
        more: [make('div', { className: 'buttons', style: 'margin-top:8px' },
          button(t('Cancel'), 'plain', id, 'cancel', closeChange),
          ...(a.canRedo ? [button(t('Put the undone change back'), 'plain', id, 'redo', async () => { changing = ''; await act('own-apps-redo', { id }, t('"{n}" has the change again.', { n: name })); })] : []),
          ...(a.canUndo ? [button(t('Undo the last change'), 'plain', id, 'undo', async () => { changing = ''; await act('own-apps-undo', { id }, t('"{n}" is as it was before the last change. Under Change you can put it back.', { n: name })); })] : []),
          ...a.allowed.map((x) => button(t('Stop it using {x}', { x: x.name || x.connector }), 'plain', id, `deny ${x.connector}`, () => act('glassapp-deny', { id, connector: x.connector }, t('"{n}" has to ask again before it uses {x}.', { n: name, x: x.name || x.connector })))),
          ...(a.kept ? [button(t(forgetting === id ? "Delete it? It can't be brought back" : 'Delete what it kept'), 'plain', id, 'forget', async () => { if (forgetting !== id) { forgetting = id; draw(); return; } forgetting = ''; await act('glassapp-forget', { id }, t('What "{n}" kept is deleted.', { n: name })); })] : []))] }));
    }
    return li;
  }
  const textOf = (a, j) => (asking === (a ?? j).id ? t(a?.included ? 'Put it away? What it has kept is deleted.' : "Delete it for good? What it has kept goes too. It can't be brought back.") : j ? status(j) : about(a));
  function draw() {
    const jobOf = (a) => jobs.find((j) => j.id === a.id) ?? null, first = apps.find((a) => a.id === fresh && !jobOf(a));
    // what is being made and what was just finished stand under the field; the others in the two lists
    const now = [...jobs.map((j) => [apps.find((a) => a.id === j.id) ?? null, j]).reverse(), ...(first ? [[first, null]] : [])];
    const rest = apps.filter((a) => a !== first && !jobOf(a)), own = rest.filter((a) => !a.included), came = rest.filter((a) => a.included);
    $('own-box').hidden = !own.length;
    $('own-back').hidden = !putAway;
    // Rebuilt only when more than a counter has moved on, so that the keyboard and a screen reader keep their place
    const key = JSON.stringify([lang, now.map(([a, j]) => [(a ?? j).id, j?.state, j?.question]), rest.map((a) => a.id), asking, changing, forgetting, has, Boolean(samples), apps.map((a) => [a.updated, a.name, a.fault, Boolean(a.kept), a.allowed, a.canUndo, a.canRedo, a.broken])]);
    if (key !== drawn) {
      drawn = key;
      const on = document.activeElement, had = LISTS.some((l) => $(l).contains(on)) ? on : null, at = had && [had.dataset.app, had.dataset.act], spot = had?.selectionStart;
      details = new Map();
      pictures = [];
      $('app-now').replaceChildren(...now.map(([a, j]) => row(a, j, true)));
      $('own-list').replaceChildren(...own.map((a) => row(a, null)));
      $('came-list').replaceChildren(...came.filter((a) => !a.fun).map((a) => row(a, null)));
      $('fun-list').replaceChildren(...came.filter((a) => a.fun).map((a) => row(a, null))); $('fun-head').hidden = !came.some((a) => a.fun);
      for (const [canvas, s] of pictures) paintOn(canvas, s);
      if (at) { const back = find(...at) ?? find(at[0], 'open') ?? $('app-want'); back.focus({ preventScroll: true }); if (back.setSelectionRange && spot != null) back.setSelectionRange(spot, spot); }
    }
    for (const [a, j] of [...now, ...rest.map((x) => [x, null])]) { const d = details.get((a ?? j).id), text = textOf(a, j); if (d && d.textContent !== text) d.textContent = text; }
    drawSketches();
  }

  async function refresh() {
    const mine = turn;
    let r;
    try { r = await get('own-apps'); } catch { return; }
    if (!samples && r.apps?.some((a) => a.included)) samples = await get('own-apps-samples').then((x) => x.samples, () => null) ?? null;
    if (mine !== turn) return;                                             // something was pressed meanwhile: this is out of date
    ({ apps, jobs, ideas, connectors, putAway, has } = r);
    if (watching) { const j = jobs.find((x) => x.id === watching); if (j) changed = j.change; else if (apps.some((x) => x.id === watching)) fresh = watching; }
    builder ??= r.builder; drawReady(); draw(); drawIdeas(); drawModel(r.builder);
    if (!watching) return;
    const j = jobs.find((x) => x.id === watching), a = apps.find((x) => x.id === watching);
    if (j?.state === 'building') return;
    if (j?.state === 'asking') { const on = document.activeElement; if (!on || on === document.body || on === $('app-want') || on === $('app-build-glasses')) find(watching, 'answer-text')?.focus(); note(''); say(j.question); }
    else if (j) { note(''); say(status(j)); }
    else if (a) { note(''); say(`${t(changed ? '"{n}" is changed' : '"{n}" is ready', { n: a.name })}. ${t('On the glasses, say "open {n}".', { n: a.name })}`); }
    watching = '';
  }

  // ---- is there a model to build with? ----
  function drawReady() {
    const here = model(), none = !here.ok && !(builder.own && builder.cloud);
    $('build-none').hidden = !none; $('build-start').hidden = !here.canStart; $('build-get').hidden = here.canStart || !here.missing;
  }
  $('build-start').onclick = async () => {
    const b = $('build-start'), n = $('build-start-note');
    b.disabled = true; b.textContent = t('Starting...'); n.hidden = true;
    const why = await startModel();
    n.hidden = !why; n.textContent = why; if (why) say(why);
    b.disabled = false; b.textContent = t("Start LM Studio's server"); drawReady();
  };
  $('build-get').onclick = () => go('home');
  $('build-use-cloud').onclick = () => choose('anthropic');

  // ---- ideas ----
  let ideasDrawn = '';
  function drawIdeas() {
    const now = `${lang}${ideas.length}${has}`;
    if (now === ideasDrawn) return;
    if (!ideasDrawn && openIdeas(apps)) $('app-ideas-box').open = true;
    ideasDrawn = now;
    // a few at first: the apps that are there already stand below, with their pictures
    const few = 4, more = $('app-ideas-more'); more.hidden = allIdeas || ideas.length <= few; more.onclick = () => { allIdeas = true; ideasDrawn = ''; drawIdeas(); $('app-ideas').children[few]?.querySelector('button')?.focus(); };
    $('app-ideas').replaceChildren(...(allIdeas ? ideas : ideas.slice(0, few)).map((i) => {
      const kinds = [['calendar', 'calendar'], ['to-dos', 'todos']].filter(([word]) => i.needs.includes(word)).map(([, kind]) => kind), missing = kinds.filter((kind) => !has.includes(kind));
      const lacks = missing.length > 1 ? 'This one needs your calendar and your to-do list. Connect both first, under Connectors.' : missing[0] === 'calendar' ? 'This one needs your calendar. Connect it first, under Connectors.' : missing[0] ? 'This one needs your to-do list. Connect it first, under Connectors.' : '';
      return make('li', {}, make('button', { type: 'button', className: 'plain small', textContent: i[lang], onclick: () => { $('app-want').value = i[lang]; $('app-want').focus(); note(t(lacks)); if (lacks) say(t(lacks)); } }),
        ...kinds.map((kind) => make('span', { className: 'need' }, ' ', missing.includes(kind) ? connect(kind) : t(KIND[kind]))));
    }));
  }

  // ---- the model that builds ----
  const lists = {};                        // service -> the models its key can use
  let open = false, pick = '', formFor = '', saving = false, checks = 0;    // checks: a check of the key that Save overtook says nothing any more
  function drawModel(next) {
    const same = JSON.stringify(next) === JSON.stringify(builder);
    builder = next;
    if (same && formFor === pick) return;
    const b = builder, name = b.cloud ? b.name || b.company : t('the model on this computer');
    $('build-now').textContent = t('Built by: {m}.', { m: name }) + (b.cloud && b.cost ? t(' An app costs roughly {cost}.', { cost: t(b.cost) }) : '') + (b.cloud && b.company ? t(' The wish is sent to {c}.', { c: b.company }) : '');
    // one of the strongest models builds already: nothing to advise, or only the one that may do better
    $('build-hint').textContent = !b.cloud ? t('Better apps: Claude or GPT, roughly {cents} each.', { cents: t(b.advice.range) }) : b.better ? t('{m} may build better apps.', { m: b.better }) : '';
    $('build-choose').textContent = t(b.cloud ? 'Change' : 'Choose');
    $('build-problem').hidden = !b.problem; $('build-problem').textContent = t(b.problem);
    $('build-costs').textContent = t(b.advice.costs); $('build-leaves').textContent = t(b.advice.leaves);
    $('build-points').replaceChildren(...b.advice.points.flatMap(([k, d]) => [make('dt', { textContent: t(k) }), make('dd', { textContent: t(d) })]));
    if (!open) return;
    drawForm();
  }
  function drawForm() {
    const b = builder, box = $('build-form');
    box.hidden = !open; $('build-choose').setAttribute('aria-expanded', String(open));
    if (!open || formFor === pick) return;
    formFor = pick;
    for (const r of document.getElementsByName('build')) r.checked = r.value === pick;
    const service = b.services[pick];
    $('build-cloud').hidden = !service;
    if (!service) return;
    $('build-key').value = ''; $('build-key').placeholder = t(service.key ? 'A key is saved. Leave empty to keep it.' : 'Paste the key here');
    $('build-key-help').replaceChildren(t('The key is saved on this computer only and is never shown again. Create one at '),
      make('a', { href: KEYS_AT[pick], target: '_blank', rel: 'noopener', textContent: KEYS_AT[pick].replace('https://', '') }), dot());
    price();
    $('build-ok-row').hidden = b.chosen === pick; $('build-ok').checked = false;
    $('build-ok-text').textContent = t('Descriptions of apps and their code may be sent to {c}.', { c: COMPANY[pick] });
    drawModels(b.chosen === pick ? b.model : '');
    if (service.key && !lists[pick]) check();
  }
  const called = (m) => builder.services[pick].names?.[m] ?? m;
  /** Of the model that is chosen in the list, not of the usual one. */
  function price() {
    const s = builder.services[pick], m = $('build-model').value, cost = s.costs[m];
    $('build-price').replaceChildren(m === OTHER || !m ? '' : cost ? t('Roughly {cost} for an app with {m}, by the prices of {day}. ', { cost: t(cost), m: called(m), day: dayOf(builder.pricedOn) }) : t('What an app costs with {m} is not known here. ', { m }),
      make('a', { href: s.prices, target: '_blank', rel: 'noopener', textContent: t("{c}'s prices", { c: COMPANY[pick] }) }), dot());
  }
  function drawModels(keep = '') {
    const s = $('build-model'), list = lists[pick], usual = builder.services[pick].usual, best = list?.best || (list ? '' : usual);
    s.replaceChildren();
    if (best) s.add(new Option(t('{m} (recommended)', { m: called(best) }), best));
    for (const m of list?.models ?? []) if (m.id !== best) s.add(new Option(m.name && m.name !== m.id ? m.name : called(m.id), m.id));
    if (keep && ![...s.options].some((o) => o.value === keep)) s.add(new Option(called(keep), keep));
    s.add(new Option(t('Another model: type its name'), OTHER));
    s.value = keep || best || s.options[0].value;
    $('build-model-name').hidden = s.value !== OTHER;
    price();
  }
  async function check() {
    if (saving) return;
    const mine = pick, said = ++checks, key = $('build-key').value.trim();
    note2(t('Asking {c} which models this key can use...', { c: COMPANY[mine] }));
    try {
      const r = await call('settings/models', { provider: mine, apiKey: key });
      if (mine !== pick || key !== $('build-key').value.trim()) return;
      lists[mine] = { models: r.models, best: r.best };
      const had = $('build-model').value;
      drawModels(had !== OTHER && r.models.some((m) => m.id === had) ? had : '');
      if (said === checks) note2(t(builder.chosen === mine ? 'The key works. Press Save to use it.' : 'The key works. Tick the box and press Save to use it.'), 'good');
    } catch (e) { if (mine === pick && said === checks) note2(t(e.message), 'bad'); }
  }
  const note2 = (text, kind = '') => { const n = $('build-note'); n.hidden = false; n.style.visibility = text ? '' : 'hidden'; n.textContent = text || '\u00a0'; n.className = `note ${kind}`; };   // it keeps its room: Save must not move away from under the pointer
  /** The choice opens right here, under the field. */
  function choose(first = '') {
    open = true; pick = first || builder?.chosen || (builder?.own || builder?.questionsCloud ? '' : 'anthropic'); formFor = '\0'; note2(''); drawForm();
    $('build-form').scrollIntoView?.({ block: 'nearest' }); document.querySelector('[name=build]:checked')?.focus({ preventScroll: true });
  }
  const shut = () => { open = false; drawForm(); $('build-choose').focus(); };
  $('build-choose').onclick = () => (open ? shut() : choose());
  $('build-cancel').onclick = shut;
  for (const r of document.getElementsByName('build')) r.onchange = () => { pick = r.value; note2(''); drawForm(); };
  $('build-model').onchange = () => { price(); $('build-model-name').hidden = $('build-model').value !== OTHER; if (!$('build-model-name').hidden) $('build-model-name').focus(); };
  $('build-key').onchange = () => { if ($('build-key').value.trim()) check(); };
  $('build-save').onclick = async () => {
    $('build-save').disabled = true; saving = true; checks++;
    const m = $('build-model').value;
    note2(pick && pick !== 'lmstudio' ? t('Trying the model at {c}...', { c: COMPANY[pick] }) : t('Saving...'));
    try {
      await call('settings', { build: { provider: pick, model: pick && pick !== 'lmstudio' ? (m === OTHER ? $('build-model-name').value.trim() : m) : '', apiKey: $('build-key').value.trim(), cloudOk: $('build-ok').checked } });
      $('build-key').value = ''; open = false; builder = null; formFor = '\0';
      await refresh();
      drawForm(); $('build-choose').focus(); say($('build-now').textContent);
    } catch (e) { note2(t(e.message), 'bad'); say(t(e.message)); }
    $('build-save').disabled = false; saving = false;
  };
  speak(lang);
  return { refresh, choose, build: (text) => { $('app-want').value = text; return build(''); }, 
    /** How some of the apps that came with CanUEven look, for Home: [{ name, canvas, paint }]. Not one that was put away. */
    async pictures(ids) {
      const all = samples ?? (await get('own-apps-samples')).samples, { apps: there } = await get('own-apps');
      return ids.map((id) => [there.find((a) => a.id === id), sampleOf(id, all)]).filter(([a, s]) => a && s).map(([a, s]) => { const canvas = make('canvas', { className: 'own-picture' }); if (zh()) canvas.lang = lang; return { name: nameOf(a), order: orderFor(a), canvas, paint: () => paintOn(canvas, s) }; });
    }, busy: () => Boolean(watching) || jobs.some((j) => j.state === 'building') };
}
