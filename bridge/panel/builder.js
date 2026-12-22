// The screen Apps, the part for the glasses: say a wish, answer the one question there may be, see the app,
// change it, undo, delete; ideas to start from; and which model builds. Everything from a model, a
// file or the network is put on the page as text, never as HTML.
const make = (tag, props = {}, ...inside) => { const el = Object.assign(document.createElement(tag), props); el.append(...inside); return el; };
const count = (n) => Number(n || 0).toLocaleString('en-US');
const COMPANY = { anthropic: 'Anthropic', openai: 'OpenAI' };
const KEYS_AT = { anthropic: 'https://platform.claude.com/settings/keys', openai: 'https://platform.openai.com/api-keys' };
const OTHER = '*';
const dayOf = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/** get, post: the addresses for this computer ("pc/name"). call: any other. say: read out. buildPage(text): build a
 *  page for this computer. tryIt(text): ask it on Try it. typedEnter(e): an Enter that sends. */
export function makeOwnApps({ $, get, post, call, say, buildPage, tryIt, typedEnter }) {
  let apps = [], jobs = [], connectors = [], builder = null, ideas = [], watching = '', turn = 0;
  let putAway = 0, drawn = '', details = new Map(), asking = '', changing = '', forgetting = '', draft = '';
  const note = (text, kind = '') => { const n = $('app-note'); n.hidden = !text; n.textContent = text; n.className = `note ${kind}`; };

  // ---- building ----
  async function build(where) {
    const text = $('app-want').value.trim();
    if (!text) { $('app-want').focus(); return; }
    if (where === 'computer') return buildPage(text);
    $('app-build-glasses').disabled = true;
    try {
      const r = await post('own-apps-build', { request: text, where });
      if (r.computer) { await buildPage(text); return; }
      watching = r.id; turn++;
      $('app-want').value = '';
      note('The model is building it. This screen and the glasses say when it is ready. Meanwhile you can keep using CanUEven.');
    } catch (e) { note(e.message, 'bad'); } finally { $('app-build-glasses').disabled = false; }
    await refresh();
  }
  $('app-build-glasses').onclick = () => build('glasses');
  $('own-back').onclick = () => act('glassapps-back', {}, 'They are back.');
  $('app-build').onclick = () => build('computer');
  $('app-want').onkeydown = (e) => { if (typedEnter(e)) build(''); };        // Enter: where such an app belongs

  // ---- the list ----
  const minutes = (j) => { const n = j.began ? Math.floor((Date.now() - j.began) / 60000) : 0; return n ? `, ${n} minute${n === 1 ? '' : 's'} so far` : ''; };
  function status(j) {
    const what = j.change ? 'Being changed' : 'Being built';
    if (j.state === 'asking') return 'One question first:';
    if (j.state === 'failed') return j.cannot ? j.error : j.change ? `The change did not work, so the app is as it was. ${j.error}` : `Could not be built. ${j.error}`;
    if (j.step === 'waiting') return 'Waiting its turn: another app is being built first.';
    if (j.step === 'trying') return `${what}: trying it out with made-up data${minutes(j)}.`;
    const doing = j.step === 'fixing' ? 'the trial found a fault, and the model is correcting it' : j.written ? 'the model is writing it' : 'the model is planning it';
    return `${what}: ${doing}${j.written ? `, ${count(j.written)} characters` : ''}${minutes(j)}.`;
  }
  const usesOf = (a) => (a.uses ?? []).map((u) => `It uses ${connectors.find((c) => c.id === u.connector)?.name ?? u.connector}${u.why ? ` ${u.why}` : ''}${a.allowed.length ? '' : ', and asks you on the glasses first'}.`).join(' ');
  const size = (n) => (n < 1024 ? `${n} bytes` : `${Math.ceil(n / 1024)} KB`);
  const sentence = (t) => (!t || /[.!?。！？]$/.test(t) ? t : `${t}.`);
  const about = (a) => [a.fault ? 'It stopped with a mistake the last time it was used.' : '', sentence(a.about), usesOf(a), a.kept ? `It has kept ${size(a.kept)} here.` : '',
    a.included ? 'Came with CanUEven.' : a.model ? `Built by ${a.model}${a.cost ? ` for about ${a.cost}` : ''}.` : ''].filter(Boolean).join(' ');
  const button = (text, kind, id, act, press, label = '') => {
    const b = make('button', { type: 'button', className: `${kind} small`, textContent: text, onclick: press });
    b.dataset.app = id; b.dataset.act = act; if (label) b.setAttribute('aria-label', label);
    return b;
  };
  const find = (id, act) => [...$('own-list').querySelectorAll('button, input')].find((b) => b.dataset.app === id && b.dataset.act === act);

  /** One thing the person asked for; what goes wrong is said under the field. */
  async function act(name, body, done = '') {
    try { await post(name, body); note(done, 'good'); if (done) say(done); return true; } catch (e) { note(e.message, 'bad'); say(e.message); return false; } finally { turn++; await refresh(); }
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
    const buttons = make('div', { className: 'row-buttons' }), name = a?.name ?? j.name;
    if (asking === id) {
      buttons.setAttribute('role', 'group'); buttons.setAttribute('aria-label', `Delete "${name}" for good? What it has kept goes too.`);
      buttons.append(button('Delete', 'plain', id, 'delete-yes', async () => { asking = ''; if (await act('own-apps-delete', { id }, `"${name}" is deleted.`)) $('app-want').focus(); }),
        button('Keep it', 'act', id, 'keep', () => { asking = ''; draw(); find(id, 'delete')?.focus(); }));
    } else if (a) {
      if (a.fault && !working) buttons.append(button('Have it repaired', 'act', id, 'repair', async () => { if (await act('own-apps-repair', { id }, 'The model is repairing it.')) watching = id; }, `Have "${name}" repaired`));
      buttons.append(button('Try it', a.fault ? 'plain' : 'act', id, 'open', () => tryIt(a.lang?.startsWith('zh') ? `打开${a.name}` : `open ${a.name}`), `Try "${name}" on this computer`));
      if (!working) {
        buttons.append(button('Change', 'plain', id, 'change', () => { changing = changing === id ? '' : id; draft = ''; forgetting = ''; draw(); find(id, 'change-text')?.focus(); }, `Change "${name}"`));
        buttons.append(button('Delete', 'plain', id, 'delete', () => { asking = id; draw(); find(id, 'keep')?.focus(); }, `Delete "${name}"`));
      }
    } else if (j.state === 'failed') {
      buttons.append(button('Say it differently', 'act', id, 'again', async () => { $('app-want').value = j.request; await act('own-apps-drop', { id }); $('app-want').focus(); }),
        button('Remove', 'plain', id, 'drop', () => act('own-apps-drop', { id })));
    } else buttons.append(button('Stop', 'plain', id, 'drop', () => act('own-apps-drop', { id }, 'Stopped.'), `Stop building "${name}"`));
    li.append(make('span', { className: 'title', textContent: name }), buttons, detail);
    if (j?.state === 'asking') {
      li.append(field(id, 'answer', { label: j.question, value: draft, go: 'Answer', send: (text) => { draft = ''; return act('own-apps-answer', { id, text }, 'Thank you. The model goes on.'); },
        more: [make('div', { className: 'buttons', style: 'margin-top:8px' }, button('You decide', 'plain', id, 'decide', () => { draft = ''; return act('own-apps-answer', { id, text: '' }, 'All right. The model decides.'); }))] }));
    }
    if (a?.preview && changing !== id && asking !== id && !j) {
      const lens = make('pre', { className: 'own-lens', textContent: a.preview.join('\n') });
      if (a.lang?.startsWith('zh')) lens.lang = 'zh';
      li.append(make('figure', { className: 'own-preview' }, lens, make('figcaption', { className: 'help', textContent: 'Its first screen, with made-up data.' })));
    }
    if (a && changing === id && !working) {
      li.append(field(id, 'change', { label: 'What should be different?', value: draft, hint: 'Make the text shorter', go: 'Change it',
        send: async (text) => { if (await act('own-apps-change', { id, request: text }, 'The model is changing it. Until then the app stays as it is.')) { changing = ''; draft = ''; watching = id; draw(); } },
        more: [make('div', { className: 'buttons', style: 'margin-top:8px' },
          ...(a.canUndo ? [button('Undo the last change', 'plain', id, 'undo', async () => { changing = ''; await act('own-apps-undo', { id }, `"${name}" is as it was before the last change.`); })] : []),
          ...a.allowed.map((x) => button(`Take back: ${x.name || x.connector}`, 'plain', id, `deny ${x.connector}`, () => act('glassapp-deny', { id, connector: x.connector }, `"${name}" has to ask again before it uses ${x.name || x.connector}.`))),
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
    const key = JSON.stringify([rows.map(([a, j]) => [(a ?? j).id, a?.updated, a?.name, j?.state, j?.question]), asking, changing, forgetting, apps.map((a) => [a.fault, Boolean(a.kept), a.allowed, a.canUndo])]);
    if (key !== drawn) {
      drawn = key;
      const had = $('own-list').contains(document.activeElement) ? document.activeElement : null, at = had && [had.dataset.app, had.dataset.act], spot = had?.selectionStart;
      details = new Map();
      $('own-list').replaceChildren(...rows.map(([a, j]) => row(a, j)));
      if (at) { const back = find(...at) ?? $('own-list').querySelector('button') ?? $('app-want'); back.focus({ preventScroll: true }); if (back.setSelectionRange && spot != null) back.setSelectionRange(spot, spot); }
    }
    for (const [a, j] of rows) { const d = details.get((a ?? j).id), t = textOf(a, j); if (d && d.textContent !== t) d.textContent = t; }
  }

  async function refresh() {
    const mine = turn;
    let r;
    try { r = await get('own-apps'); } catch { return; }
    if (mine !== turn) return;
    ({ apps, jobs, ideas, connectors, putAway } = r);
    draw(); drawIdeas(); drawModel(r.builder);
    if (!watching) return;
    const j = jobs.find((x) => x.id === watching), a = apps.find((x) => x.id === watching);
    if (j?.state === 'building') return;
    if (j?.state === 'asking') { if (document.activeElement === document.body || document.activeElement === $('app-want')) find(watching, 'answer-text')?.focus(); note(''); say(j.question); }
    else if (j) { note(''); say(status(j)); }
    else if (a) { const said = `"${a.name}" is ready. Say "open ${a.name}" to the glasses.`; note(said, 'good'); say(said); }
    watching = '';
  }

  // ---- ideas ----
  let ideasDrawn = '';
  function drawIdeas() {
    const lang = navigator.languages?.find((l) => /^(en|zh)/i.test(l)) ?? 'en', key = /^zh-(hant|tw|hk|mo)/i.test(lang) ? 'zh-Hant' : /^zh/i.test(lang) ? 'zh' : 'en';
    const now = `${key}${ideas.length}`;
    if (now === ideasDrawn) return;
    ideasDrawn = now;
    $('app-ideas').lang = key;
    $('app-ideas').replaceChildren(...ideas.map((i) => {
      const b = make('button', { type: 'button', className: 'plain small', textContent: i[key], onclick: () => { $('app-want').value = i[key]; $('app-want').focus(); } });
      return make('li', {}, b, ...(i.needs ? [make('span', { className: 'help', textContent: ` needs your ${i.needs}, under Connectors` })] : []));
    }));
  }

  // ---- the model that builds ----
  const lists = {};                        // service -> the models its key can use
  let open = false, pick = '', formFor = '';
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
    $('build-advice').hidden = b.own && b.cloud;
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
    $('build-price').replaceChildren(service.cost ? `Roughly ${service.cost} for an app with ${service.usual}, by the prices of ${dayOf(b.pricedOn)}. ` : '',
      make('a', { href: service.prices, target: '_blank', rel: 'noopener', textContent: `${COMPANY[pick]}'s prices` }), '.');
    $('build-ok-row').hidden = b.chosen === pick; $('build-ok').checked = false;
    $('build-ok-text').textContent = `Descriptions of apps and their code may be sent to ${COMPANY[pick]}.`;
    drawModels(b.chosen === pick ? b.model : '');
    if (service.key && !lists[pick]) check();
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
  }
  async function check() {
    const mine = pick, key = $('build-key').value.trim();
    note2(`Asking ${COMPANY[mine]} which models this key can use...`);
    try {
      const r = await call('settings/models', { provider: mine, apiKey: key });
      if (mine !== pick || key !== $('build-key').value.trim()) return;
      lists[mine] = { models: r.models, best: r.best };
      const had = $('build-model').value;
      drawModels(had !== OTHER && r.models.some((m) => m.id === had) ? had : '');
      note2('The key works.', 'good');
    } catch (e) { if (mine === pick) note2(e.message, 'bad'); }
  }
  const note2 = (text, kind = '') => { const n = $('build-note'); n.hidden = !text; n.textContent = text; n.className = `note ${kind}`; };
  $('build-choose').onclick = () => { open = true; pick = builder?.chosen || (builder?.own ? '' : 'anthropic'); formFor = '\0'; note2(''); drawForm(); document.querySelector('[name=build]:checked')?.focus(); };
  $('build-cancel').onclick = () => { open = false; drawForm(); $('build-choose').focus(); };
  for (const r of document.getElementsByName('build')) r.onchange = () => { pick = r.value; note2(''); drawForm(); };
  $('build-model').onchange = () => { $('build-model-name').hidden = $('build-model').value !== OTHER; if (!$('build-model-name').hidden) $('build-model-name').focus(); };
  $('build-key').onchange = () => { if ($('build-key').value.trim()) check(); };
  $('build-save').onclick = async () => {
    $('build-save').disabled = true;
    const m = $('build-model').value;
    note2(pick && pick !== 'lmstudio' ? `Trying the model at ${COMPANY[pick]}...` : 'Saving...');
    try {
      await call('settings', { build: { provider: pick, model: pick && pick !== 'lmstudio' ? (m === OTHER ? $('build-model-name').value.trim() : m) : '', apiKey: $('build-key').value.trim(), cloudOk: $('build-ok').checked } });
      $('build-key').value = ''; open = false; builder = null;
      await refresh();
      $('build-choose').hidden = false; $('build-form').hidden = true; $('build-choose').focus(); say($('build-now').textContent);
    } catch (e) { note2(e.message, 'bad'); say(e.message); }
    $('build-save').disabled = false;
  };
  return { refresh, busy: () => Boolean(watching) || jobs.some((j) => j.state === 'building') };
}
