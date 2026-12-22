// The screen Apps, the part for the glasses: say a wish, answer the one question there may be, see the app,
// change it, undo, delete; ideas to start from; and which model builds. Everything from a model, a
// file or the network is put on the page as text, never as HTML.
import { paintOn } from './picture.js';

const make = (tag, props = {}, ...inside) => { const el = Object.assign(document.createElement(tag), props); el.append(...inside); return el; };
const count = (n) => Number(n || 0).toLocaleString('en-US');
const COMPANY = { anthropic: 'Anthropic', openai: 'OpenAI' };
const KEYS_AT = { anthropic: 'https://platform.claude.com/settings/keys', openai: 'https://platform.openai.com/api-keys' };
const OTHER = '*';
const dayOf = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/** The ideas stand open while nothing was built yet: the apps that came with CanUEven do not count. */
export const openIdeas = (apps) => apps.every((a) => a.included);

/** get, post: the addresses for this computer ("pc/name"). call: any other. say: read out. buildPage(text): build a
 *  page for this computer. tryIt(text): ask it on Try it. typedEnter(e): an Enter that sends. */
export function makeOwnApps({ $, get, post, call, say, buildPage, tryIt, typedEnter }) {
  let apps = [], jobs = [], connectors = [], builder = null, ideas = [], watching = '', turn = 0;
  let pictures = [], has = [], changed = false, putAway = 0, drawn = '', details = new Map(), asking = '', changing = '', forgetting = '', draft = '', stays = false;     // stays: the words in the field are from a time with Work IQ on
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
      if (r.computer) { await page(); if ($('app-want').value.trim()) return; note('This one moves or needs a bigger screen, so it is being built as a page on this computer: under "Pages on this computer", below. It opens here when it is done.'); return; }
      watching = r.id; turn++; stays = false;
      $('app-want').value = '';
      const going = 'The model is building it. This screen says when it is ready. Meanwhile you can keep using CanUEven.';
      note(going); say(going);
    } catch (e) { note(e.message, 'bad'); } finally { $('app-build-glasses').disabled = false; }
    await refresh();
  }
  $('app-build-glasses').onclick = () => build('glasses');
  $('app-want').addEventListener('input', () => { if (!$('app-want').value.trim()) stays = false; else if (builder?.workIq) stays = true; });      // emptied: what comes now is new
  $('own-back').onclick = () => act('glassapps-back', {}, 'They are back.');
  $('app-build').onclick = () => build('computer');
  $('app-want').onkeydown = (e) => { if (typedEnter(e)) build(''); };        // Enter: where such an app belongs

  // ---- the list ----
  const minutes = (j) => { const n = j.began ? Math.floor((Date.now() - j.began) / 60000) : 0; return n ? `, ${n} minute${n === 1 ? '' : 's'} so far` : ''; };
  function status(j) {
    const what = j.change ? 'Being changed' : 'Being built';
    if (j.state === 'asking') return 'One question first:';
    if (j.state === 'failed') return j.cannot ? j.why : j.change ? `The change did not work, so the app is as it was. ${j.why}` : `Could not be built. ${j.why}`;
    if (j.step === 'waiting') return 'Waiting its turn: another app is being built first.';
    if (j.step === 'trying') return `${what}: trying it out with made-up data${minutes(j)}.`;
    const doing = j.step === 'fixing' ? 'the trial found a fault, and the model is correcting it' : j.written ? 'the model is writing it' : 'the model is planning it';
    return `${what}: ${doing}${j.written ? `, ${count(j.written)} characters` : ''}${minutes(j)}.`;
  }
  const KIND = { calendar: 'your calendar', todos: 'your to-do list' };
  const usesOf = (a) => (a.uses ?? []).map((u) => `It uses ${connectors.find((c) => c.id === u.connector)?.name ?? KIND[u.connector] ?? u.connector}${u.why ? ` ${u.why}` : ''}${a.allowed.length ? '' : ', and asks you on the glasses first'}.`).join(' ');
  const size = (n) => (n < 1024 ? `${n} bytes` : `${Math.ceil(n / 1024)} KB`);
  const sentence = (t) => (!t || /[.!?。！？]$/.test(t) ? t : `${t}.`);
  const about = (a) => [a.fault ? 'It stopped with a mistake the last time it was used.' : '', sentence(a.about), usesOf(a), a.kept ? `It has kept ${size(a.kept)} here.` : '',
    a.included ? 'Came with CanUEven.' : a.model ? `Built by ${a.model}${a.cost ? ` for ${a.cost}` : ''}.` : '', a.stays ? 'Only a model on this computer changes it, because it may hold company words from Work IQ.' : ''].filter(Boolean).join(' ');
  const button = (text, kind, id, act, press, label = '') => {
    const b = make('button', { type: 'button', className: `${kind} small`, textContent: text, onclick: press });
    b.dataset.app = id; b.dataset.act = act; if (label) b.setAttribute('aria-label', label);
    return b;
  };
  const find = (id, act) => [...$('own-list').querySelectorAll('button, input')].find((b) => b.dataset.app === id && b.dataset.act === act);

  /** One thing the person asked for: the answer, or null. What goes wrong is said under the field. */
  async function act(name, body, done = '') {
    try { const r = await post(name, body); note(done, 'good'); if (done) say(done); return r ?? {}; } catch (e) { note(e.message, 'bad'); say(e.message); return null; } finally { turn++; await refresh(); }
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
  function row(a, j) {
    const id = (a ?? j).id, li = make('li', { className: j?.state === 'failed' && !a ? 'failed' : '' }), working = j?.state === 'building';
    const detail = make('span', { className: `detail${j?.state === 'failed' ? ' bad' : ''}${working ? ' busy' : ''}`, textContent: '' });
    details.set(id, detail);
    const buttons = make('div', { className: 'row-buttons' }), name = a?.name ?? j.name, away = a?.included;
    if (asking === id) {
      buttons.setAttribute('role', 'group'); buttons.setAttribute('aria-label', away ? `Put "${name}" away? What it has kept is deleted.` : `Delete "${name}" for good? What it has kept goes too.`);
      buttons.append(button(away ? 'Put it away' : 'Delete', 'plain', id, 'delete-yes', async () => { asking = ''; if (await act('own-apps-delete', { id }, away ? `"${name}" is put away. It can be brought back below the list.` : `"${name}" is deleted.`)) $('app-want').focus(); }),
        button('Keep it', 'act', id, 'keep', () => { asking = ''; draw(); find(id, 'delete')?.focus(); }));
    } else if (a) {
      if (a.fault && !working) buttons.append(button('Have it repaired', 'act', id, 'repair', async () => { const r = await act('own-apps-repair', { id }, 'The model is repairing it.'); if (r) watching = r.id; }, `Have "${name}" repaired`));
      if (!a.broken) buttons.append(button('Try it', a.fault ? 'plain' : 'act', id, 'open', () => tryIt(a.lang?.startsWith('zh') ? `打开${a.name}` : `open ${a.name}`), `Try "${name}" on this computer`));
      if (!working) {
        if (!a.broken) buttons.append(button(away ? 'Make it my own' : 'Change', 'plain', id, 'change', () => { changing = changing === id ? '' : id; draft = ''; forgetting = ''; draw(); find(id, 'change-text')?.focus(); }, away ? `Make "${name}" my own` : `Change "${name}"`));
        if (!a.broken) buttons.lastChild.setAttribute('aria-expanded', String(changing === id));
        buttons.append(button(away ? 'Put away' : 'Delete', 'plain', id, 'delete', () => { asking = id; draw(); find(id, 'keep')?.focus(); }, `${away ? 'Put away' : 'Delete'} "${name}"`));
      }
    } else if (j.state === 'failed') {
      buttons.append(button('Say it differently', 'act', id, 'again', async () => { $('app-want').value = j.request; stays = j.stays; await act('own-apps-drop', { id }); $('app-want').focus(); }),
        button('Remove', 'plain', id, 'drop', () => act('own-apps-drop', { id })));
    } else buttons.append(button('Stop', 'plain', id, 'drop', () => act('own-apps-drop', { id }, 'Stopped.'), `Stop building "${name}"`));
    li.append(make('span', { className: 'title', textContent: name }), buttons, detail);
    if (j?.state === 'asking') {
      li.append(field(id, 'answer', { label: j.question, value: draft, go: 'Answer', send: async (text) => { draft = ''; if (await act('own-apps-answer', { id, text }, 'Thank you. The model goes on.')) watching = id; },
        more: [make('div', { className: 'buttons', style: 'margin-top:8px' }, button(j.open ? 'Never mind' : 'You decide', 'plain', id, 'decide', async () => { draft = ''; if (await act('own-apps-answer', { id, text: '' }, j.open ? 'All right. No app is built.' : 'All right. The model decides.') && !j.open) watching = id; }))] }));
    }
    if (a?.preview && changing !== id && asking !== id && !j) {
      const row = make('div', { className: 'own-shots' });
      li.append(make('figure', { className: 'own-preview' }, row, make('figcaption', { className: 'help', textContent: typeof a.preview[1] === 'object' ? 'How it opens, and what comes after a touch, with made-up data.' : 'Its first screen, with made-up data.' })));
      for (const one of a.preview) {
        const s = typeof one === 'string' ? { lines: a.preview } : one;                      // as they were kept before there were pictures: the lines of one screen
        if (s?.lines && s.lines === a.preview && row.childNodes.length) break;
        if (s?.shapes) {
          const canvas = make('canvas', { className: 'own-picture' }); canvas.setAttribute('role', 'img'); if (a.lang?.startsWith('zh')) canvas.lang = 'zh'; canvas.setAttribute('aria-label', `${s.words}. ${s.bottom}`);
          row.append(canvas); pictures.push([canvas, s]);
        } else if (Array.isArray(s?.lines)) { const lens = make('pre', { className: 'own-lens', textContent: s.lines.join('\n') }); if (a.lang?.startsWith('zh')) lens.lang = 'zh'; row.append(lens); }
      }
    }
    if (a && changing === id && !working) {
      const closeChange = () => { changing = ''; draft = ''; draw(); find(id, 'change')?.focus(); };
      li.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeChange(); } };
      if (away) li.append(make('p', { className: 'help', textContent: 'A change makes a version of your own. The one that came with CanUEven stays.' }));
      li.append(field(id, 'change', { label: 'What should be different?', value: draft, hint: 'Make the text shorter', go: 'Change it',
        send: async (text) => { const r = await act('own-apps-change', { id, request: text }, away ? `The model is making your own version of "${name}". The one that came with CanUEven stays.` : 'The model is changing it. Until then the app stays as it is.'); if (r) { changing = ''; draft = ''; watching = r.id; draw(); } },
        more: [make('div', { className: 'buttons', style: 'margin-top:8px' },
          button('Cancel', 'plain', id, 'cancel', closeChange),
          ...(a.canRedo ? [button('Put the undone change back', 'plain', id, 'redo', async () => { changing = ''; await act('own-apps-redo', { id }, `"${name}" has the change again.`); })] : []),
          ...(a.canUndo ? [button('Undo the last change', 'plain', id, 'undo', async () => { changing = ''; await act('own-apps-undo', { id }, `"${name}" is as it was before the last change. Under Change you can put it back.`); })] : []),
          ...a.allowed.map((x) => button(`Stop it using ${x.name || x.connector}`, 'plain', id, `deny ${x.connector}`, () => act('glassapp-deny', { id, connector: x.connector }, `"${name}" has to ask again before it uses ${x.name || x.connector}.`))),
          ...(a.kept ? [button(forgetting === id ? "Delete it? It can't be brought back" : 'Delete what it kept', 'plain', id, 'forget', async () => { if (forgetting !== id) { forgetting = id; draw(); return; } forgetting = ''; await act('glassapp-forget', { id }, `What "${name}" kept is deleted.`); })] : []))] }));
    }
    return li;
  }
  const textOf = (a, j) => (asking === (a ?? j).id ? a?.included ? 'Put it away? What it has kept is deleted.' : "Delete it for good? What it has kept goes too. It can't be brought back." : j ? status(j) : about(a));
  function draw() {
    const rows = [...jobs.filter((j) => !apps.some((a) => a.id === j.id)).reverse().map((j) => [null, j]), ...apps.map((a) => [a, jobs.find((j) => j.id === a.id) ?? null])];
    $('own-none').hidden = rows.length > 0;
    $('own-back').hidden = !putAway;
    // Rebuilt only when more than a counter has moved on, so that the keyboard and a screen reader keep their place
    const key = JSON.stringify([rows.map(([a, j]) => [(a ?? j).id, a?.updated, a?.name, j?.state, j?.question]), asking, changing, forgetting, apps.map((a) => [a.fault, Boolean(a.kept), a.allowed, a.canUndo, a.canRedo])]);
    if (key !== drawn) {
      drawn = key;
      const had = $('own-list').contains(document.activeElement) ? document.activeElement : null, at = had && [had.dataset.app, had.dataset.act], spot = had?.selectionStart;
      details = new Map();
      pictures = [];
      $('own-list').replaceChildren(...rows.map(([a, j]) => row(a, j)));
      for (const [canvas, s] of pictures) paintOn(canvas, s);
      if (at) { const back = find(...at) ?? $('own-list').querySelector('button') ?? $('app-want'); back.focus({ preventScroll: true }); if (back.setSelectionRange && spot != null) back.setSelectionRange(spot, spot); }
    }
    for (const [a, j] of rows) { const d = details.get((a ?? j).id), t = textOf(a, j); if (d && d.textContent !== t) d.textContent = t; }
  }

  async function refresh() {
    const mine = turn;
    let r;
    try { r = await get('own-apps'); } catch { return; }
    if (mine !== turn) return;
    ({ apps, jobs, ideas, connectors, putAway, has } = r);
    draw(); drawIdeas(); drawModel(r.builder);
    if (!watching) return;
    const j = jobs.find((x) => x.id === watching), a = apps.find((x) => x.id === watching);
    if (j?.state === 'building') { changed = j.change; return; }
    if (j?.state === 'asking') { const on = document.activeElement; if (!on || on === document.body || on === $('app-want') || on === $('app-build-glasses')) find(watching, 'answer-text')?.focus(); note(''); say(j.question); }
    else if (j) { note(''); say(status(j)); }
    else if (a) { const said = `"${a.name}" is ${changed ? 'changed' : 'ready'}. Say "open ${a.name}" to the glasses.`; note(said, 'good'); say(said); }
    watching = ''; changed = false;
  }

  // ---- ideas ----
  let ideasDrawn = '';
  function drawIdeas() {
    const lang = navigator.languages?.find((l) => /^(en|zh)/i.test(l)) ?? 'en', key = /^zh-(hant|tw|hk|mo)/i.test(lang) ? 'zh-Hant' : /^zh/i.test(lang) ? 'zh' : 'en';
    const now = `${key}${ideas.length}`;
    if (now === ideasDrawn) return;
    if (!ideasDrawn && openIdeas(apps)) $('app-ideas-box').open = true;
    ideasDrawn = now;
    $('app-ideas').lang = key;
    $('app-ideas').replaceChildren(...ideas.map((i) => {
      const b = make('button', { type: 'button', className: 'plain small', textContent: i[key], onclick: () => {
        $('app-want').value = i[key]; $('app-want').focus();
        const lacks = Object.entries({ calendar: 'calendar', 'to-dos': 'todos' }).filter(([word, kind]) => i.needs.includes(word) && !has.includes(kind)).map(([word]) => word).join(' and '), missing = lacks ? `This one needs your ${lacks}, not connected yet. Connect that first: Connectors, in the menu.` : '';
        note(missing); if (missing) say(missing);
      } });
      return make('li', {}, b, ...(i.needs ? [make('span', { className: 'help', textContent: ` needs your ${i.needs}, under Connectors` })] : []));
    }));
  }

  // ---- the model that builds ----
  const lists = {};                        // service -> the models its key can use
  let open = false, pick = '', formFor = '', saving = false, checks = 0;    // checks: a check of the key that Save overtook says nothing any more
  function drawModel(next) {
    const same = JSON.stringify(next) === JSON.stringify(builder);
    builder = next;
    if (same && formFor === pick) return;
    const b = builder, name = b.model || (b.cloud ? b.company : 'the model loaded in LM Studio');
    $('build-now').textContent = b.own ? `Apps are built by ${name}${b.cloud ? `, at ${b.company}` : ', on this computer'}.${b.cloud && b.cost ? ` An app costs roughly ${b.cost}, by the prices of ${dayOf(b.pricedOn)}.` : ''}`
      : `Apps are built by the model that answers your questions: ${name}${b.cloud ? `, at ${b.company}` : ', on this computer'}.`;
    $('app-help').textContent = b.cloud ? `Building takes a minute or two. The description is sent to ${b.company}.`
      : 'Building takes the model a few minutes on a recent Mac or a PC with a graphics chip, and can take a quarter of an hour or more without one.';
    $('build-problem').hidden = !b.problem; $('build-problem').textContent = b.problem;
    $('build-advice').hidden = $('build-hint').hidden = b.own && b.cloud;
    if (!$('build-why').childNodes.length) {
      $('build-title').textContent = b.advice.title; $('build-why').textContent = b.advice.why; $('build-local').textContent = b.advice.local;
      $('build-points').replaceChildren(...b.advice.points.flatMap(([t, d]) => [make('dt', { textContent: t }), make('dd', { textContent: d })]));
    }
    if (!open) return;
    drawForm();
  }
  function drawForm() {
    const b = builder, box = $('build-form');
    box.hidden = !open; $('build-choose').hidden = open;
    if (!open || formFor === pick) return;
    formFor = pick;
    for (const r of document.getElementsByName('build')) r.checked = r.value === pick;
    const service = b.services[pick];
    $('build-cloud').hidden = !service;
    if (!service) return;
    $('build-key').value = ''; $('build-key').placeholder = service.key ? 'A key is saved. Leave empty to keep it.' : 'Paste the key here';
    $('build-key-help').replaceChildren('The key is saved on this computer only and is never shown again. Create one at ',
      make('a', { href: KEYS_AT[pick], target: '_blank', rel: 'noopener', textContent: KEYS_AT[pick].replace('https://', '') }), '.');
    price();
    $('build-ok-row').hidden = b.chosen === pick; $('build-ok').checked = false;
    $('build-ok-text').textContent = `Descriptions of apps and their code may be sent to ${COMPANY[pick]}.`;
    drawModels(b.chosen === pick ? b.model : '');
    if (service.key && !lists[pick]) check();
  }
  /** Of the model that is chosen in the list, not of the usual one. */
  function price() {
    const s = builder.services[pick], m = $('build-model').value, cost = s.costs[m];
    $('build-price').replaceChildren(m === OTHER || !m ? '' : cost ? `Roughly ${cost} for an app with ${m}, by the prices of ${dayOf(builder.pricedOn)}. ` : `What an app costs with ${m} is not known here. `,
      make('a', { href: s.prices, target: '_blank', rel: 'noopener', textContent: `${COMPANY[pick]}'s prices` }), '.');
  }
  function drawModels(keep = '') {
    const s = $('build-model'), list = lists[pick], usual = builder.services[pick].usual, best = list?.best || (list ? '' : usual);
    s.replaceChildren();
    if (best) s.add(new Option(`${best} (recommended)`, best));
    for (const m of list?.models ?? []) if (m.id !== best) s.add(new Option(m.name && m.name !== m.id ? `${m.name} (${m.id})` : m.id, m.id));
    if (keep && ![...s.options].some((o) => o.value === keep)) s.add(new Option(keep, keep));
    s.add(new Option('Another model: type its name', OTHER));
    s.value = keep || best || s.options[0].value;
    $('build-model-name').hidden = s.value !== OTHER;
    price();
  }
  async function check() {
    if (saving) return;
    const mine = pick, said = ++checks, key = $('build-key').value.trim();
    note2(`Asking ${COMPANY[mine]} which models this key can use...`);
    try {
      const r = await call('settings/models', { provider: mine, apiKey: key });
      if (mine !== pick || key !== $('build-key').value.trim()) return;
      lists[mine] = { models: r.models, best: r.best };
      const had = $('build-model').value;
      drawModels(had !== OTHER && r.models.some((m) => m.id === had) ? had : '');
      if (said === checks) note2(`The key works. ${builder.chosen === mine ? 'Press Save to use it.' : 'Tick the box and press Save to use it.'}`, 'good');
    } catch (e) { if (mine === pick && said === checks) note2(e.message, 'bad'); }
  }
  const note2 = (text, kind = '') => { const n = $('build-note'); n.hidden = false; n.style.visibility = text ? '' : 'hidden'; n.textContent = text || '\u00a0'; n.className = `note ${kind}`; };   // it keeps its room: Save must not move away from under the pointer
  $('build-hint-go').onclick = () => { $('build-box').scrollIntoView(); $('build-choose').focus({ preventScroll: true }); };
  $('build-choose').onclick = () => { open = true; pick = builder?.chosen || (builder?.own ? '' : 'anthropic'); formFor = '\0'; note2(''); drawForm(); document.querySelector('[name=build]:checked')?.focus(); };
  $('build-cancel').onclick = () => { open = false; drawForm(); $('build-choose').focus(); };
  for (const r of document.getElementsByName('build')) r.onchange = () => { pick = r.value; note2(''); drawForm(); };
  $('build-model').onchange = () => { price(); $('build-model-name').hidden = $('build-model').value !== OTHER; if (!$('build-model-name').hidden) $('build-model-name').focus(); };
  $('build-key').onchange = () => { if ($('build-key').value.trim()) check(); };
  $('build-save').onclick = async () => {
    $('build-save').disabled = true; saving = true; checks++;
    const m = $('build-model').value;
    note2(pick && pick !== 'lmstudio' ? `Trying the model at ${COMPANY[pick]}...` : 'Saving...');
    try {
      await call('settings', { build: { provider: pick, model: pick && pick !== 'lmstudio' ? (m === OTHER ? $('build-model-name').value.trim() : m) : '', apiKey: $('build-key').value.trim(), cloudOk: $('build-ok').checked } });
      $('build-key').value = ''; open = false; builder = null;
      await refresh();
      $('build-choose').hidden = false; $('build-form').hidden = true; $('build-choose').focus(); say($('build-now').textContent);
    } catch (e) { note2(e.message, 'bad'); say(e.message); }
    $('build-save').disabled = false; saving = false;
  };
  return { refresh, busy: () => Boolean(watching) || jobs.some((j) => j.state === 'building') };
}
