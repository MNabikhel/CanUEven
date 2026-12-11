// The app's own screen: Home (is it ready, and the code for the phone), Try it, Settings.
// The bridge serves it to this computer only. It talks to the bridge with addresses
// relative to this page, which carry the bridge key.
const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(route, init = {}) {
  let r;
  try { r = await fetch(route, init); } catch { throw new Error("The bridge isn't answering. Close this app and start it again."); }
  const body = await r.json().catch(() => ({}));
  if (!r.ok || body.error) throw new Error(body.error || `The bridge answered ${r.status}.`);
  return body;
}
const post = (route, data) => call(route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data ?? {}) });

// ---- the menu -----------------------------------------------------------------------
const screens = ['home', 'try', 'settings'];
function go(name) {
  if (!screens.includes(name)) name = 'home';
  for (const s of screens) $(s).hidden = s !== name;
  for (const b of document.querySelectorAll('.rail [data-go]')) {
    if (b.dataset.go === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  if (location.hash.slice(1) !== name) history.replaceState(null, '', `#${name}`);
  document.querySelector('main').scrollTop = 0;
  if (name === 'try') $('q').focus();
  if (name === 'settings') loadSettings();
}
for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => go(b.dataset.go));

// ---- Home: what is running ----------------------------------------------------------
let health = null, pc = null, settings = null;

function check(id, state, detail) {
  const li = $(id);
  li.className = state;                                        // 'ok', 'bad' or '' (waiting)
  li.querySelector('.detail').textContent = detail;
}

const LANGUAGES = { en: 'English', zh: 'Mandarin' };
const spoken = (codes) => (!codes?.length ? 'any language' : codes.map((c) => LANGUAGES[c] || c).join(' or '));

function drawStatus() {
  const h = health, cloud = h?.llm.cloud ? h.llm.provider : '';
  // the model
  if (!h) check('c-llm', 'bad', "The bridge isn't answering.");
  else if (!h.llm.ok) check('c-llm', 'bad', h.llm.error);
  else {
    const where = cloud ? `${cloud}, over the internet` : 'LM Studio on this computer';
    const state = h.llm.loading ? 'LM Studio is loading it now, which can take a minute.'
      : h.llm.loaded === false ? 'Not loaded yet: the first question will be slow while LM Studio loads it.' : '';
    check('c-llm', 'ok', `${h.llm.model}. ${where}.${state ? ` ${state}` : ''}`);
  }
  $('fix-llm').hidden = !(h && !h.llm.ok && !cloud && /reach the model server/.test(h.llm.error || ''));
  // speech
  if (!h) check('c-stt', '', 'Unknown.');
  else if (!h.stt.ok) check('c-stt', 'bad', h.stt.error);
  else check('c-stt', 'ok', `${h.stt.mode === 'built-in' ? `Listens for ${spoken(h.stt.languages)}` : 'Ready'}. Runs on this computer.`);
  // the phone
  const seen = pc?.phoneSeenAt;
  check('c-phone', seen ? 'ok' : '', seen ? `Reached this computer at ${new Date(seen).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`
    : 'Not connected yet. Scan the code with the Even app.');

  // one sentence that says where things stand
  const head = $('headline'), lead = $('lead');
  head.className = '';
  if (!h) { head.textContent = "The bridge isn't answering"; head.className = 'bad'; lead.textContent = 'Close this app and start it again.'; }
  else if (!h.llm.ok) { head.textContent = 'Not ready: the model'; head.className = 'bad'; lead.textContent = h.llm.error; }
  else if (!h.stt.ok) { head.textContent = 'Not ready: speech-to-text'; head.className = 'bad'; lead.textContent = h.stt.error; }
  else if (seen) { head.textContent = 'Ready. The phone is connected.'; lead.textContent = 'On the glasses: tap the touchpad to talk, tap again to send, double tap to exit.'; }
  else { head.textContent = 'Ready for the glasses'; lead.textContent = 'Scan the code below with the Even app to put the app on the glasses.'; }
  $('dot-home').className = `dot ${h?.ok ? 'ok' : 'bad'}`;
  $('dot-home').setAttribute('aria-label', h?.ok ? 'ready' : 'not ready');

  // private or not: always in view
  const box = $('privacy');
  box.className = cloud ? 'privacy cloud' : 'privacy';
  box.innerHTML = '';
  const b = document.createElement('b');
  b.textContent = cloud ? 'Cloud model in use' : 'Private';
  box.append(b, cloud ? `Every question and answer is sent to ${cloud}. Don't use it for company or confidential information unless that is approved.`
    : 'Questions and answers stay on this computer.');
  $('ready-text').textContent = `${cloud ? 'Cloud AI ready.' : 'Local AI ready.'} Tap to talk.`;
}

async function refreshHealth() {
  try { health = await call('health'); } catch { health = null; }
  drawStatus();
}

// ---- Home: the code for the phone ---------------------------------------------------
let waysKey = '';
function drawWays() {
  const ways = pc?.targets ?? [], key = JSON.stringify(ways);
  if (key === waysKey) return;
  waysKey = key;
  const pick = $('way'), before = pick.value;
  pick.innerHTML = '';
  ways.forEach((w, i) => pick.add(new Option(w.label, i)));
  if (before && before < ways.length) pick.value = before;
  $('qr').hidden = !ways.length;
  $('no-net').hidden = ways.length > 0;
  $('way-row').hidden = ways.length < 2;
  drawCode();
}
function drawCode() {
  const way = pc?.targets?.[$('way').value];
  if (!way) return;
  $('qr').src = `qr.svg?t=${$('way').value}&v=${encodeURIComponent(way.label)}`;
  $('step1').textContent = way.step;
}
$('way').onchange = drawCode;

async function refreshPc() {
  try { pc = await call('pc'); } catch { return; }
  $('version').textContent = `Version ${pc.version}`;
  $('sim').disabled = !pc.simulator.available;
  if (!pc.simulator.available) note('sim-note', 'The simulator is not installed for this kind of computer.', 'bad');
  drawWays();
  drawStatus();
}

$('start-lm').onclick = async () => {
  const b = $('start-lm');
  b.disabled = true; b.textContent = 'Starting...';
  try {
    const r = await post('start-lm-studio');
    if (!r.running) check('c-llm', 'bad', r.why);
    else await refreshHealth();
  } catch (e) { check('c-llm', 'bad', e.message); }
  b.disabled = false; b.textContent = "Start LM Studio's server";
};

// ---- Try it -------------------------------------------------------------------------
function note(id, text, kind = '') { const el = $(id); el.hidden = !text; el.textContent = text; el.className = `note ${kind}`.trim(); }
const lens = (text) => { $('lens').textContent = text; };

// A question is answered in one piece, or piece by piece when "show thinking" is on.
async function ask(text, onEvent) {
  let r;
  try {
    r = await fetch('ask-text?stream=auto', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
  } catch { throw new Error("The bridge isn't answering."); }
  if (!(r.headers.get('content-type') || '').includes('ndjson')) {
    const body = await r.json().catch(() => ({}));
    if (!r.ok || body.error) throw new Error(body.error || `The bridge answered ${r.status}.`);
    return body;
  }
  const reader = r.body.getReader(), decoder = new TextDecoder();
  let rest = '', done = null;
  for (;;) {
    const part = await reader.read();
    const lines = (rest + (part.done ? '\n' : decoder.decode(part.value, { stream: true }))).split('\n');
    rest = lines.pop();
    for (const line of lines) {
      if (!line.trim()) continue;
      let ev; try { ev = JSON.parse(line); } catch { continue; }
      if (ev.error) throw new Error(ev.error);
      if (ev.done) done = ev; else onEvent(ev);
    }
    if (part.done) break;
  }
  if (!done) throw new Error('The answer was cut off. Try again.');
  return done;
}

let busy = false;
async function askTyped() {
  const text = $('q').value.trim();
  if (!text || busy) return;
  busy = true; $('ask').disabled = true;
  note('try-note', '');
  lens('Thinking...');
  const t0 = Date.now();
  try {
    const r = await ask(text, (ev) => {
      if (ev.thinking) lens(`Thinking...\n${ev.thinking.slice(-330)}`);
      else if (ev.answer) lens(`Q: ${text}\n\n${ev.answer}`);
    });
    lens(`Q: ${text}\n\n${r.reply}`);
    note('try-note', `Answered in ${((Date.now() - t0) / 1000).toFixed(1)} seconds.`);
    $('q').select();
  } catch (e) { lens(e.message); note('try-note', 'That did not work. Home shows what is not ready.', 'bad'); }
  busy = false; $('ask').disabled = false;
  refreshHealth();
}
$('ask').onclick = askTyped;
$('q').onkeydown = (e) => { if (e.key === 'Enter') askTyped(); };

$('sim').onclick = async () => {
  $('sim').disabled = true;
  try {
    const r = await post('simulator');
    note('sim-note', r.already ? 'The simulator is already open. Look for its window.' : 'The simulator is opening in its own window.', 'good');
  } catch (e) { note('sim-note', e.message, 'bad'); }
  await sleep(1500);
  $('sim').disabled = false;
};

// ---- Settings -----------------------------------------------------------------------
const SERVICES = {
  openai: { company: 'OpenAI', keysAt: 'https://platform.openai.com/api-keys', ideas: [] },
  anthropic: { company: 'Anthropic', keysAt: 'https://platform.claude.com/keys/api-keys', ideas: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'] },
};
const form = $('form');
const chosen = () => form.elements.provider.value;
let dirty = false;

function drawProviderPart() {
  const p = chosen(), service = SERVICES[p];
  $('local-part').hidden = Boolean(service);
  $('cloud-part').hidden = !service;
  if (!service) return;
  const switching = settings && settings.provider !== p;
  $('cloud-warn-text').textContent = `With this choice, every question and answer is sent to ${service.company} over the internet, `
    + `and ${service.company} charges your account for each one. Don't use it for company or confidential information unless that is approved. `
    + 'Speech is still turned into text on this computer: no audio is sent.';
  $('cloud-ok-row').hidden = !switching;
  $('cloud-ok-text').textContent = `I understand. Send questions to ${service.company}.`;
  $('cloud-ok').checked = false;
  const saved = settings?.keys?.[p];
  $('api-key').value = '';
  $('api-key').placeholder = saved ? `A key is ${saved}. Leave empty to keep it.` : 'Paste the key here';
  $('key-help').innerHTML = '';
  const a = Object.assign(document.createElement('a'), { href: service.keysAt, target: '_blank', rel: 'noopener', textContent: service.keysAt.replace('https://', '') });
  $('key-help').append('The key is saved on this computer only and is never shown again. Create one at ', a, '.');
  $('model-name').placeholder = `The usual one: ${settings?.usual?.[p] ?? ''}`;
  $('model-name').value = switching ? '' : settings?.model ?? '';
  $('model-ideas').innerHTML = '';
  for (const id of service.ideas) $('model-ideas').append(new Option(id));
}

function drawModels() {
  const pick = $('model-pick'), wanted = settings.provider === 'lmstudio' ? settings.model : '';
  pick.innerHTML = '';
  pick.add(new Option('Whichever model is loaded in LM Studio', ''));
  for (const m of settings.models) pick.add(new Option(`${m.name}${m.loaded ? ' (loaded now)' : ''}`, m.id));
  if (wanted && !settings.models.some((m) => m.id === wanted)) pick.add(new Option(wanted, wanted));
  pick.value = wanted;
  $('model-help').textContent = settings.models.length ? 'The list shows the chat models downloaded in LM Studio. Choosing one loads it right away.'
    : "The list is empty because LM Studio's server isn't answering, or no chat model is downloaded yet.";
}

function drawSettings() {
  form.elements.provider.value = settings.provider;
  drawModels();
  drawProviderPart();
  $('language').value = ['en,zh', 'en', 'zh'].includes(settings.language) ? settings.language : 'en,zh';
  $('chinese').value = settings.chinese;
  $('chinese-part').hidden = $('language').value === 'en';
  $('thinking').checked = settings.showThinking;
  $('remote').value = settings.remoteUrl;
  dirty = false;
}

async function loadSettings() {
  if (dirty) return;                                           // don't wipe what is being typed
  try { settings = await call('settings'); drawSettings(); }
  catch (e) { note('saved', e.message, 'bad'); }
}

form.addEventListener('input', () => { dirty = true; note('saved', ''); });
for (const r of form.elements.provider) r.addEventListener('change', drawProviderPart);
$('language').addEventListener('change', () => { $('chinese-part').hidden = $('language').value === 'en'; });

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const p = chosen(), cloud = Boolean(SERVICES[p]);
  const data = {
    provider: p, model: cloud ? $('model-name').value.trim() : $('model-pick').value,
    language: $('language').value, chinese: $('chinese').value,
    showThinking: $('thinking').checked, remoteUrl: $('remote').value.trim(),
    ...(cloud ? { apiKey: $('api-key').value.trim(), cloudOk: $('cloud-ok').checked } : {}),
  };
  $('save').disabled = true;
  note('saved', cloud ? `Checking with ${SERVICES[p].company}...` : 'Saving...');
  try {
    settings = await post('settings', data);
    drawSettings();
    note('saved', 'Saved. In use from the next question.', 'good');
    waysKey = '';
    await Promise.all([refreshHealth(), refreshPc()]);
  } catch (err) { note('saved', err.message, 'bad'); }
  $('save').disabled = false;
});

// ---- start --------------------------------------------------------------------------
lens('The answer appears here.');
go(location.hash.slice(1) || 'home');
await Promise.all([refreshPc(), refreshHealth()]);
setInterval(refreshPc, 3000);                                  // has the phone connected? did the network change?
setInterval(refreshHealth, 6000);                              // e.g. LM Studio was started after this screen opened
