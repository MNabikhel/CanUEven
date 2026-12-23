// The app's own screen: Home (is it ready, and the code for the phone), Try it, Apps, Settings.
// The bridge serves it to this computer only. It talks to the bridge with addresses
// relative to this page, which carry the bridge key.
import { drawSetup } from './panel/setup.js';
import { KEYS_AT } from './panel/keys.js';
import { mirror } from './glasses/blocks.js';
import { privacyOf } from './glasses/privacy.js';

const openedAt = Date.now();
const $ = (id) => document.getElementById(id);
// The menu, Home and Try it in the language chosen in the menu (panel/screens.js). Their words are written here in
// English, and put in Chinese as they come. If that file fails, they stay English.
let inScreen = (text, values = {}) => text.replace(/\{(\w+)\}/g, (all, name) => values[name] ?? all);
const wrote = new WeakMap();                                   // the English last written: only news touches the page
const news = (el, text) => { if (wrote.get(el) === text) return false; wrote.set(el, text); el.textContent = text; return true; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(route, init = {}) {
  let r;
  try { r = await fetch(route, init); } catch { throw new Error("CanUEven has stopped. Double-click the start file again and leave its window open."); }
  const body = await r.json().catch(() => ({}));
  if (!r.ok || body.error) throw Object.assign(new Error(body.error || `Something went wrong (code ${r.status}). Close this page and use the one the start file opens.`), { status: r.status });
  return body;
}
const post = (route, data) => call(route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data ?? {}) });

// ---- the menu -----------------------------------------------------------------------
const screens = ['home', 'sayings', 'try', 'apps', 'things', 'connectors', 'settings'];
const whenThings = [];                                        // what the parts of My things do each time it opens
let whenConnect = () => {};
let drawShortcut = () => {};
// fromPage: a button on the page itself, which the new screen hides; the keyboard goes to the new screen's heading
function go(name, fromPage = false) {
  if (!screens.includes(name)) name = 'home';
  for (const s of screens) $(s).hidden = s !== name;
  for (const b of document.querySelectorAll('.rail [data-go]')) {
    if (b.dataset.go === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  if (name !== 'home') forgetHomeKey();
  drawUnsaved();
  if (location.hash.slice(1) !== name) history.replaceState(null, '', `#${name}`);
  document.querySelector('main').scrollTop = 0;
  window.scrollTo(0, 0); // in a narrow window the whole page scrolls instead of main
  if (name === 'try') $('q').focus();
  else if (fromPage) $(name).querySelector('h1')?.focus({ preventScroll: true });
  if (name === 'settings') { loadSettings(); loadUpdate(); refreshLm(); }
  if (name === 'apps') { refreshApps(); ownApps?.refresh(); }
  if (name === 'sayings') showSayings();
  if (name === 'connectors') whenConnect();
  if (name === 'things') for (const fn of whenThings) fn();
}
for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => go(b.dataset.go, b.closest('main') !== null));

// ---- Home: what is running ----------------------------------------------------------
let health = null, pc = null, settings = null, setup = null;   // setup: how far the phone got, by its own report
let lm = null;                                                 // what LM Studio is doing: server, token, model, a download

function check(id, state, detail) {
  const li = $(id);
  li.className = state;                                        // 'ok', 'bad', 'busy' or '' (waiting)
  news(li.querySelector('.detail'), detail);
}

const gb = (bytes) => (bytes / 1e9).toFixed(1);
/** "2.1 of 6.3 GB, about 3 minutes left" */
function progress(d) {
  if (!(d.total > 100e6)) return 'starting';                   // LM Studio first looks up what to fetch
  const left = d.perSecond > 0 ? (d.total - d.got) / d.perSecond : 0;
  const time = !left ? '' : left < 90 ? ', about a minute left' : `, about ${Math.round(left / 60)} minutes left`;
  return `${gb(d.got)} of ${gb(d.total)} GB${time}`;
}
const fetching = () => lm?.download?.state === 'downloading' || lm?.download?.state === 'paused';

const LANGUAGES = { en: 'English', zh: 'Mandarin' };
const spoken = (codes) => (!codes?.length ? 'any language' : codes.map((c) => LANGUAGES[c] || c).join(' or '));

// The help under the download button; a problem written there is also read out, once.
function modelHelp(text, bad) {
  const el = $('get-model-help');
  if (news(el, text) && bad) $('say').textContent = text;
  el.className = bad ? 'note bad' : 'help';
}

/** Where speech is turned into text, for the screens in Settings. */
function speechGoes(h) {
  const { mode, at } = h?.stt ?? {};
  return mode === 'command' ? 'Speech is turned into text by the command you set up (STT_CMD).' : at === 'network' ? 'Speech is turned into text on another computer in your network.'
    : at && at !== 'here' ? `Speech goes over the internet to ${at} (STT_URL), to be turned into text.` : 'Speech is always turned into text on this computer: no audio is sent.';
}
let askedHealth = false;                                       // until the first answer is in, nothing has stopped
function drawStatus() {
  if (!askedHealth) return;
  const h = health, cloud = h?.llm.cloud ? h.llm.provider : '';
  // the model
  const noModel = Boolean(h && !h.llm.ok && h.llm.code === 'no model' && lm?.inUse);
  // LM Studio's server could not be started: say why, rather than ask again whether it is running
  const llmError = (h && !h.llm.ok && !cloud && lm?.startWhy ? lm.startWhy : h?.llm.error)?.replace(" on CanUEven's Home screen", '');   // this is that screen
  // LM Studio is nowhere on this computer: a choice is offered, not a button that cannot work
  // (or it was never opened: only that puts in place what the button needs)
  const nowhere = Boolean(h && !h.llm.ok && !cloud && (lm?.missing || lm?.unopened));
  $('where-from').hidden = !nowhere;
  if (nowhere) drawWaysToAnswer(); else if (h && lm) forgetHomeKey();
  // it has models, and all of them are too big for this computer: they are tried all the same, and one that fits is offered
  const tooBig = Boolean(h?.llm.ok && !cloud && h.llm.loaded === false && !h.llm.loading && lm?.model?.tooBig && lm.suggestion);
  if (!h) check('c-llm', 'bad', 'CanUEven has stopped.');
  else if ((noModel || tooBig) && fetching()) check('c-llm', 'busy', `LM Studio is downloading ${lm.download.name}: ${lm.download.state === 'paused' ? 'paused in LM Studio' : progress(lm.download)}. It is loaded by itself when it is here.`);
  else if (nowhere) check('c-llm', '', 'Not chosen yet. Choose above where the answers come from.');
  else if (tooBig) check('c-llm', 'bad', `The model in LM Studio needs more memory than this computer has. ${lm.suggestion.name} (${lm.suggestion.gb} GB) fits.`);
  else if (!h.llm.ok) check('c-llm', lm?.starting && !cloud ? 'busy' : 'bad', llmError);
  else {
    const { at } = h.llm, where = cloud ? `${cloud}, over the internet` : at === 'network' ? 'On another computer in your network' : at && at !== 'here' ? `At ${at}, over the internet` : 'LM Studio on this computer';
    const state = h.llm.loading ? 'LM Studio is loading it now, which can take a minute.'
      : h.llm.loaded === false ? 'Not loaded yet: the first question will be slow while LM Studio loads it.' : '';
    check('c-llm', 'ok', `${h.llm.model}. ${where}.${state ? ` ${state}` : ''}`);
  }
  $('fix-llm').hidden = nowhere || !(h && !h.llm.ok && !cloud && h.llm.code === 'unreachable');
  // LM Studio has no chat model: one that suits this computer is a button away
  const offer = (noModel || tooBig) && !fetching() ? lm.suggestion : null;
  $('fix-model').hidden = !offer;
  if (offer) {
    const words = offerWords();
    news($('get-model'), words.button); news($('get-smaller'), words.smaller);
    $('get-smaller-row').hidden = !words.smaller;
    const help = lm.download?.error || words.low
      || `A good fit for this computer's ${lm.memoryGb} GB of memory. LM Studio downloads it from its own catalogue, and CanUEven loads it when it is here. `
        + "Any other chat model works too: download it in LM Studio's Discover tab.";
    modelHelp(help, Boolean(lm.download?.error || words.low));
  }
  // Work IQ, when it is switched on
  const work = Boolean(h?.workIq?.on);
  $('c-workiq').hidden = !work;
  if (work) {
    if (h.workIq.error) check('c-workiq', 'bad', `The last question could not use it. ${h.workIq.error}`);
    else check('c-workiq', 'ok', `On. Questions about your work are looked up in Microsoft 365, through ${h.workIq.via === 'program' ? "Microsoft's Work IQ program" : 'LM Studio'}. Every answer ends with "(from Work IQ)" or "(not from Work IQ)".`);
  }
  // speech
  if (settings) drawHearing();
  drawHearingRow(h);
  // the phone
  // the page on the phone gives a sign of life every 30 seconds while it is open
  const last = pc?.phoneSeenAt, seen = Boolean(last) && Date.now() - last < 75000;
  const at = last ? new Date(last).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
  // with Work IQ on, a phone on plain Wi-Fi reaches this computer but gets no answers
  const turnedAway = pc?.phoneRefusedAt;
  const refused = Boolean(pc?.encryptedOnly && turnedAway) && Date.now() - turnedAway < 75000 && turnedAway > (last || 0);
  const plainWifi = `The phone reached this computer over plain Wi-Fi. With Work IQ on, it needs an encrypted connection: ${
    pc?.targets?.length ? 'scan the code below again.' : 'none is set up yet. See below.'}`;
  if (refused) check('c-phone', 'bad', plainWifi);
  else check('c-phone', seen ? 'ok' : '', seen ? 'Connected.'
    : last ? `Not connected now. It last reached this computer at ${at}. If the app on the glasses has stopped, scan the code again.`
      : pc?.localOnly && !pc.targets?.length ? "Can't connect: CanUEven listens only to this computer. See below."
        : 'Not connected yet. Scan the code with the Even app.');

  // one sentence that says where things stand
  // worked out first and written only when it changes: the headline is a live region, and this
  // runs every few seconds, so rewriting the same words would have a screen reader repeat them
  const head = { textContent: '', className: '' }, lead = { textContent: '' };
  if (!h) { head.textContent = 'CanUEven has stopped'; head.className = 'bad'; lead.textContent = 'Double-click the start file again (mac-start.command on a Mac, windows-start.bat on Windows, linux-start.sh on Linux) and leave its window open. This screen notices by itself when it is back.'; }
  else if ((noModel || tooBig) && fetching()) { head.textContent = 'Getting a model'; lead.textContent = 'Nothing else needs doing: it is used as soon as it is here.'; }
  else if (nowhere && lm.get?.can === false) { head.textContent = 'Choose where the answers come from'; lead.textContent = 'CanUEven needs an AI model for its answers. On this computer that is Claude or ChatGPT, with your own key.'; }
  else if (nowhere) { head.textContent = 'Choose where the answers come from'; lead.textContent = 'CanUEven needs an AI model for its answers. There are two ways, and you can change your mind later in Settings.'; }
  else if (!h.llm.ok) { head.textContent = 'Not ready: the model'; head.className = 'bad'; lead.textContent = 'Under Model, below, it says why and what to do.'; }
  else if (!h.stt.ok && h.stt.loading) { head.textContent = 'Getting the speech model'; lead.textContent = 'Nothing else needs doing. Under Hearing, below, it says how far it is.'; }
  else if (!h.stt.ok) { head.textContent = 'Not ready: the hearing'; head.className = 'bad'; lead.textContent = 'Under Hearing, below, it says why and what to do.'; }
  else if (refused) { head.textContent = 'Not ready: the phone is on plain Wi-Fi'; head.className = 'bad'; lead.textContent = plainWifi; }
  else if (seen && ['browser', 'refused', 'lost'].includes(setup?.glasses)) { head.textContent = 'The phone is connected, the glasses are not'; lead.textContent = 'First steps, on this screen, says what to do.'; }
  else if (seen && setup && !setup.glasses) { head.textContent = 'The phone is connected'; lead.textContent = 'Waiting for the glasses. The display lights up when the page is open.'; }
  else if (seen && ['failed', 'silent', 'microphone'].includes(setup?.asked)) { head.textContent = 'Connected, but the last question did not work'; lead.textContent = 'First steps, on this screen, says what to do.'; }
  else if (seen) { head.textContent = 'Ready. The phone is connected.'; lead.textContent = 'On the glasses: tap the touchpad to talk, tap again to send, double tap to exit.'; }
  else if (pc?.localOnly && !pc.targets.length) { head.textContent = 'Ready on this computer only'; lead.textContent = "The phone can't reach this computer. See below."; }
  else if (pc?.encryptedOnly && !pc.targets.length) { head.textContent = 'Ready, but the phone has no encrypted way in'; lead.textContent = 'Work IQ is on, so the phone must reach this computer over an encrypted connection. See below.'; }
  else { head.textContent = 'Ready for the glasses'; lead.textContent = 'Scan the code below with the Even app to put the app on the glasses.'; }
  for (const [el, now] of [[$('headline'), head], [$('lead'), lead]]) {
    news(el, now.textContent);
    if (el.className !== (now.className ?? el.className)) el.className = now.className;
  }
  $('dot-home').className = `dot ${h?.ok ? 'ok' : 'bad'}`;
  $('dot-home').setAttribute('aria-label', inScreen(h?.ok ? 'ready' : 'not ready'));

  drawSetup({ health, pc, setup, nowhere, openFor: Date.now() - openedAt });
  drawShortcut(Boolean(h?.ok));
  drawHomeApps(Boolean(h?.ok || (h && pc?.wishesTo)));      // a company's model can build while none answers questions

  drawPrivacy(h);
  // what the glasses will show when the code is scanned: "ready" only when they will say so
  news($('ready-text'), h && !h.llm.ok ? 'what is not ready yet' : cloud || (h && !['here', 'network', undefined].includes(h.llm.at)) ? 'Cloud AI ready.' : work ? 'Local AI with Work IQ ready.' : 'Local AI ready.');
}

// Hearing, and private or not: what the settings say, so known before LM Studio has answered.
function drawHearingRow(h) {
  if (!h) check('c-stt', '', 'Unknown.');
  else if (!h.stt.ok) check('c-stt', h.stt.loading ? 'busy' : 'bad', h.stt.error);
  else check('c-stt', 'ok', `${h.stt.mode === 'built-in' ? `Listens for ${spoken(h.stt.languages)}` : 'Ready'}. ${h.stt.mode === 'command' ? 'Uses the command you set up.' : h.stt.at === 'network' ? 'Runs on another computer in your network.' : h.stt.at && h.stt.at !== 'here' ? `Runs at ${h.stt.at}, over the internet.` : 'Runs on this computer.'}${h.stt.note ? ` ${h.stt.note}` : ''}`);
}
function drawPrivacy(h) {
  // private or not: always in view
  const box = $('privacy');
  $('speech-goes').textContent = speechGoes(h);
  const goes = privacyOf(h, pc?.wishesTo, inScreen), b = document.createElement('b');
  box.className = `privacy${goes.kind ? ` ${goes.kind}` : ''}`;
  b.textContent = goes.title;
  if (box.textContent !== goes.title + goes.text) box.replaceChildren(b, goes.text);
}

// A wish for an app, and how some look: shown once this computer is ready.
const SHOW = ['two-hour-plan', 'next-meeting', 'work-bars'];
let homeAppsIn = '';                                            // the language they were drawn in
function drawHomeApps(ready) {
  $('home-build').hidden = !ready;
  const now = $('menu-zh').getAttribute('aria-pressed') === 'true' ? 'zh' : 'en';
  if (!ready || homeAppsIn === now || !ownApps) return;
  homeAppsIn = now;
  ownApps.pictures(SHOW).then((some) => {
    if (homeAppsIn !== now) return;                             // the language was changed meanwhile
    $('home-apps').replaceChildren(...some.map(({ name, order, canvas, paint }) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', `Try ${name}`);
      b.append(canvas, name); b.onclick = () => tryThis(order);
      setTimeout(paint);
      return b;
    }));
  }).catch(() => { homeAppsIn = ''; });
}
function buildFromHome() {
  const text = $('home-want').value.trim();
  if (!text) { $('home-want').focus(); return; }
  if (!ownApps) return;
  const own = $('app-want').value.trim();
  go('apps', true);
  if (own && own !== text) { note('app-note', t('What you wrote here before is still in the field, so nothing is being built yet. Your new wish is still on Home.')); return; }
  $('home-want').value = '';
  ownApps.build(text);
}
$('home-build-go').onclick = buildFromHome;
$('home-want').onkeydown = (e) => { if (typedEnter(e)) buildFromHome(); };
// ---- Home: where the answers come from ----
const CANNOT = { intel: 'LM Studio does not run on a Mac with an Intel chip. Use Claude or ChatGPT with your own key.', macos: 'LM Studio needs macOS 14 or newer. Use Claude or ChatGPT with your own key.' };
function drawWaysToAnswer() {
  const cannot = lm.get?.can === false, open = !cannot && Boolean(lm.unopened), url = cannot || open ? '' : lm.get?.url ?? '';
  $('lm-cannot').hidden = !cannot;
  if (cannot) news($('lm-cannot'), CANNOT[lm.get.why] ?? '');
  $('lm-about').hidden = cannot; $('lm-unopened').hidden = $('lm-opened').hidden = !open; $('lm-steps').hidden = cannot || open;
  $('lm-direct').hidden = !url;
  if (url && $('lm-get').href !== url) $('lm-get').href = url;
  // the way that works comes first, also for the keyboard and a screen reader
  const first = $(cannot ? 'way-key' : 'way-local'), ways = first.parentElement;
  if (ways.firstElementChild !== first) ways.append($(cannot ? 'way-local' : 'way-key'));
  const workIq = Boolean(health?.workIq?.on);                  // company information: no key is asked for next to it
  $('home-key-box').hidden = workIq;
  if (workIq) forgetHomeKey();
}
/** What stands on the buttons for a download, and what to say when the disk is nearly full.
 *  both: the button for the smaller one is on this screen too. */
function offerWords(both = true) {
  const { suggestion: usual, smaller, low } = lm;
  return {
    button: low ? `Download anyway (${usual.gb} GB)` : `Download ${usual.name} (${usual.gb} GB)`,
    smaller: smaller ? `Quicker, but makes more mistakes: ${smaller.name} (${smaller.gb} GB)` : '',
    low: low ? `This computer has about ${low.freeGb} GB free, and ${usual.name} needs ${usual.gb} GB. ${low.freeGb > usual.gb ? 'That leaves too little for the computer itself. ' : ''}Free some space first${both && smaller && !low.smaller ? ', or take the smaller one' : ''}.` : '',
  };
}
/** What choosing a company means, sentence by sentence: on Home and in Settings. */
const cloudWarning = (company) => [`With this choice, questions for the AI and its answers go to ${company} over the internet, and ${company} charges your account for each one.`,
  'Your papers never do, and your calendar and to-dos do not, unless you allow it under Connectors.', "Don't use it for company or confidential information unless that is approved.", speechGoes(health)];
/** Whose key is this? Anthropic's begin with sk-ant-, OpenAI's with sk-. '': neither. */
const whoseKey = (key) => (key.startsWith('sk-ant-') ? 'anthropic' : key.startsWith('sk-') ? 'openai' : '');
let homeKeyBusy = false;
const homeKey = () => $('home-key').value.trim();
function drawHomeKey() {
  const p = whoseKey(homeKey());
  $('home-key-part').hidden = !p;
  $('home-key').readOnly = $('home-key-ok').disabled = homeKeyBusy;
  $('home-key-use').disabled = homeKeyBusy || !p || !$('home-key-ok').checked;
  if (!p) return;
  const said = cloudWarning(SERVICES[p].company), warn = $('home-key-warn');
  if (wrote.get(warn) !== said.join(' ')) { wrote.set(warn, said.join(' ')); warn.replaceChildren(...said.map((s) => `${s} `)); }
  news($('home-key-ok-text'), `I understand. Send questions to ${SERVICES[p].company}.`);
  news($('home-key-use'), p === 'anthropic' ? 'Use Claude' : 'Use ChatGPT');
}
/** The key is not left lying in the page: gone once it is saved, and when the screen is left. */
function forgetHomeKey() {
  if (!$('home-key').value) return;
  $('home-key').value = ''; $('home-key-ok').checked = false;
  if (!homeKeyBusy) note('home-key-note', '');
  drawHomeKey();
}
addEventListener('pagehide', forgetHomeKey);
for (const p of ['anthropic', 'openai']) $(`keys-${p}`).href = KEYS_AT[p];
$('home-key').oninput = () => {
  const key = homeKey();
  $('home-key-ok').checked = false;                            // the yes was for the key and the company that stood there
  note('home-key-note', whoseKey(key) || 'sk-'.startsWith(key) ? '' : 'CanUEven does not recognise this key. Check that all of it was copied, or choose the service in Settings.', 'bad');
  drawHomeKey();
};
$('home-key-ok').onchange = drawHomeKey;
$('home-key').onkeydown = (e) => { if (typedEnter(e) && !$('home-key-use').disabled) $('home-key-use').click(); };
$('home-key-use').onclick = async () => {
  const key = homeKey(), p = whoseKey(key), cloudOk = $('home-key-ok').checked;
  if (!p || !cloudOk || homeKeyBusy) return;
  homeKeyBusy = true; drawHomeKey();
  note('home-key-note', `Checking with ${SERVICES[p].company}...`);
  try {
    settings = await post('settings', { provider: p, model: '', apiKey: key, cloudOk });
    forgetHomeKey(); note('home-key-note', '');
    // something typed in Settings and not saved yet stays there; only the choice of the service is the new one
    if (dirty) { form.elements.provider.value = settings.provider; drawProviderPart(); asSaved = ''; changed(); } else drawSettings();   // what is saved is another now: only Save or Undo ends the open change
    await Promise.all([refreshHealth(), refreshPc(), refreshLm()]);
    if (!$('home').hidden) { $('headline').tabIndex = -1; $('headline').focus({ preventScroll: true }); }   // the button that had the keyboard is gone
  } catch (e) { note('home-key-note', e.message, 'bad'); }
  homeKeyBusy = false; drawHomeKey();
};
/** Settings, with the part for a key of one's own open. Nothing is changed before Save. */
$('use-cloud').onclick = async () => {
  go('settings', true);
  await loadSettings();
  if (!SERVICES[chosen()]) { form.elements.provider.value = 'anthropic'; drawProviderPart(); drawLm(); changed(); }
  form.elements.provider[2].closest('.box').scrollIntoView({ block: 'start' });
  document.querySelector('[name=provider]:checked').focus({ preventScroll: true });
};

async function refreshHealth() {
  if (!askedHealth) {
    // the first look: a slow or silent LM Studio is not waited for before what is known without it is shown
    const soon = await call('health?quick=1').catch(() => null);
    if (soon?.llm.checking && !askedHealth) {
      drawHearingRow(soon);
      if (pc) drawPrivacy(soon);                               // not before it is known whether app wishes go to a company
      try { health = await call('health'); } catch { health = null; }
    } else health = soon;
  } else try { health = await call('health'); } catch { health = null; }
  askedHealth = true;
  if (!$('sayings').hidden) showSayings();                      // Work IQ or the language may have changed
  if (health && !health.llm.cloud && (!health.llm.ok || health.llm.loaded === false || !$('settings').hidden)) {
    // the first time, what is known is shown now: a silent LM Studio takes seconds to answer the second question.
    // Not where there is no server at all: the screen may then offer a choice instead, and knows that only afterwards
    if (!lm && health.llm.code !== 'unreachable') drawStatus();
    await refreshLm();
  } else drawStatus();
}

// ---- LM Studio: what CanUEven looks after in it ------------------------------------------
let lmTimer = 0, lmDoing = '', lmError = '';
async function refreshLm() {
  try { lm = await call('lmstudio'); } catch { lm = null; }
  drawStatus();
  drawLm();
  clearTimeout(lmTimer);
  if (fetching() || lm?.loading) lmTimer = setTimeout(async () => { const was = fetching(); await refreshLm(); if (was && !fetching()) { await refreshHealth(); loadSettings(); } }, globalThis.document?.hidden ? 30000 : 2000);
}

/** LM Studio in Settings: one line when all is well, and otherwise only the rows that need something. */
function drawLm() {
  if (!settings) return;
  const viaLm = $('workiq').checked && form.elements.workiqVia.value === 'lmstudio' && !SERVICES[chosen()];
  $('lm-token-part').hidden = !(settings.keys?.lmstudio || viaLm || ['needed', 'refused', 'accepted'].includes(lm?.token));
  if (!lm?.inUse) {                                            // a cloud service is in use: nothing is known about LM Studio until it is chosen and saved
    $('lm-checks').hidden = $('lm-fine').hidden = true;
    return;
  }
  const busy = Boolean(lmDoing);
  // its server
  check('lm-server', lm.server ? 'ok' : lmDoing === 'start' || lm.starting ? 'busy' : 'bad', lm.server ? 'Running.'
    : lm.get?.can === false ? CANNOT[lm.get.why] : lmDoing === 'start' ? 'Asking LM Studio to start it...' : lmError || lm.startWhy || (lm.missing ? 'LM Studio is not on this computer. Get it from lmstudio.ai and open it once, or choose ChatGPT or Claude above.' : 'Not running. Press the button, or open LM Studio.'));
  $('lm-server').hidden = lm.server;
  $('lm-server-fix').hidden = lm.server || lm.missing || lm.unopened;
  $('lm-start').disabled = busy;
  // the token: only when LM Studio asks for one, or Work IQ needs one
  $('lm-key').hidden = !lm.server || lm.token === 'accepted' || (lm.token === 'none' && !viaLm);
  if (lm.token === 'none') check('lm-key', '', 'LM Studio does not ask for one now. Work IQ through LM Studio needs Require Authentication switched on in LM Studio, and then a token from there.');
  else if (lm.token === 'refused') check('lm-key', 'bad', 'LM Studio does not accept the saved token. Create a new one in LM Studio and paste it below, or switch Require Authentication off there.');
  else check('lm-key', 'bad', 'LM Studio asks for one, because Require Authentication is switched on in it. Switch that off in LM Studio (Developer tab, Server Settings), or create a token there and paste it below. Only a person can create one, so CanUEven cannot do it for you.');
  // the model
  const m = lm.model, d = lm.download;
  let state = '', text = '', button = '';
  if (!lm.server || lm.token === 'needed' || lm.token === 'refused') text = '';      // not known yet, and the row above says what to do
  else if (fetching()) { state = 'busy'; text = `LM Studio is downloading ${d.name}: ${d.state === 'paused' ? 'paused in LM Studio' : progress(d)}. It is loaded by itself when it is here.`; }
  else if (lmDoing === 'load' || lm.loading) { state = 'busy'; text = m?.name ? `LM Studio is loading ${m.name}, which can take a minute...` : 'LM Studio is loading it, which can take a minute...'; }
  else if (lm.code === 'no model' && lm.suggestion) {
    const words = offerWords(false);
    state = 'bad'; button = words.button;
    text = d?.error || words.low || `LM Studio has no chat model yet. ${lm.suggestion.name} is a good fit for this computer's ${lm.memoryGb} GB of memory. Any other chat model works too.`;
  } else if (!m) { state = 'bad'; text = lm.problem; }
  else if (m.loaded !== true) { text = `${m.name} is not in memory. CanUEven loads it at the next question, or now.`; button = 'Load it now'; }
  else if (m.context && m.context < Math.min(lm.wantedContext, m.maxContext || lm.wantedContext)) { text = 'Enough for questions, not for building apps.'; button = 'Load it again with more room'; }
  else { state = 'ok'; text = 'Ready.'; }
  // An error from an earlier press stops mattering once the model is fine or LM Studio is busy with it again
  // (not while a press is still waiting for its answer, which would forget where its error belongs)
  if (lmErrorFor === 'model' && lmDoing === '' && (state === 'ok' || state === 'busy')) lmError = lmErrorFor = '';
  if (lmError && lmDoing === '' && lm.server && text && state !== 'busy' && lmErrorFor === 'model') { state = 'bad'; text = lmError; }
  check('lm-model', state, text);
  $('lm-model').hidden = !text || state === 'ok';
  $('lm-model-fix').hidden = !button;
  news($('lm-do'), button);
  $('lm-do').disabled = busy;
  const rows = ['lm-server', 'lm-key', 'lm-model'].some((id) => !$(id).hidden);
  $('lm-checks').hidden = !rows; $('lm-fine').hidden = rows || Boolean(SERVICES[chosen()]);
}

let lmErrorFor = '';
async function lmStep(what, route, forRow, data) {
  if (lmDoing) return;
  lmDoing = what; lmError = ''; lmErrorFor = forRow;
  drawLm();
  try {
    const r = await post(route, data);
    if (r.running === false) lmError = r.why;                  // the server could not be started: why
    else if (r.inUse !== undefined) lm = r;
  } catch (e) { lmError = e.message; }
  lmDoing = '';
  await refreshLm();
  await refreshHealth();
  if (what !== 'start' || lm?.server) loadSettings();          // the list of models may have changed
}
$('lm-start').addEventListener('click', () => lmStep('start', 'start-lm-studio', 'server'));
$('lm-do').addEventListener('click', () => (lm?.code === 'no model' ? lmStep('fetch', 'lmstudio/download', 'model') : lmStep('load', 'lmstudio/reload', 'model')));
for (const [id, which] of [['get-model', 'usual'], ['get-smaller', 'smaller']]) {
  $(id).addEventListener('click', async () => {
    $('get-model').disabled = $('get-smaller').disabled = true;
    await lmStep('fetch', 'lmstudio/download', 'model', { which });
    $('get-model').disabled = $('get-smaller').disabled = false;
    if (lmError) modelHelp(lmError, true);
  });
}

// ---- Home: the code for the phone ---------------------------------------------------
let waysKey = '', chosenWay = '';
/** Which connection a way is, whatever heading it stands under: its address and name. */
const wayOf = (w) => w.label.slice(w.label.indexOf(': '));
function drawWays() {
  const ways = pc?.targets ?? [], key = JSON.stringify(ways);
  if (key === waysKey) return;
  const pick = $('way');
  waysKey = key;
  pick.innerHTML = '';
  ways.forEach((w, i) => pick.add(new Option(w.label, i)));
  // the connection the person chose, wherever it stands in the list now; if none was chosen or it is gone, the likeliest
  pick.value = String(Math.max(0, ways.findIndex((w) => wayOf(w) === chosenWay)));
  $('qr').hidden = !ways.length;
  // listening to this computer only is the reason there is no code, whatever else is set
  $('local-only').hidden = ways.length > 0 || !pc?.localOnly;
  $('no-net').hidden = ways.length > 0 || Boolean(pc?.encryptedOnly) || Boolean(pc?.localOnly);
  $('no-safe-way').hidden = ways.length > 0 || !pc?.encryptedOnly || Boolean(pc?.localOnly);
  $('way-row').hidden = ways.length < 2;
  drawCode();
}
function drawCode() {
  const way = pc?.targets?.[$('way').value];
  // a firewall is the usual reason a phone on the Wi-Fi or the VPN gets nowhere; IT needs the port to allow it.
  // An address from anywhere comes in another way, so the note is left out for it.
  const fw = `Phone can't open the page? This computer's firewall may be stopping it. CanUEven listens on port ${pc?.port}.${
    pc?.platform === 'darwin' ? ' If you did not allow node or Electron when the Mac asked: System Settings, Network, Firewall, Options.'
      : pc?.platform === 'win32' ? ' When Windows asks about Node.js or Electron (the programs CanUEven runs in), allow it for Private networks, and set the Wi-Fi to Private. If you pressed Cancel when Windows asked, it does not ask again: open Windows Security, Firewall & network protection, Allow an app through firewall, and tick Private for Node.js or Electron. On a company computer, IT may need to allow it.' : ''}`;
  // help that is always there, not news: shown without being read out each time the screen opens
  note('fw-note', (way?.kind === 'wifi' || way?.kind === 'vpn') && !pc?.localOnly && pc?.port ? fw : '', '', true);
  $('vpn-note').hidden = !(way?.kind === 'wifi' && pc.targets.some((w) => w.otherVpn));
  if (!way) return;
  $('qr').src = `qr.svg?t=${$('way').value}&v=${encodeURIComponent(way.label)}`;
  $('step1').textContent = way.step;
}
$('way').onchange = () => { const way = pc?.targets?.[$('way').value]; chosenWay = way ? wayOf(way) : ''; drawCode(); };

async function refreshPc() {
  try { pc = await call('pc'); setup = await call('pc/setup'); } catch { return; }
  $('version').textContent = `Version ${pc.version}`;
  $('sim').disabled = !pc.simulator.available;
  if (!pc.simulator.available) note('sim-note', 'The simulator is not installed for this kind of computer.', 'bad', true);
  drawWays();
  drawStatus();
}

$('start-lm').onclick = async () => {
  const b = $('start-lm');
  b.disabled = true; b.textContent = 'Starting...';
  try {
    const r = await post('start-lm-studio');
    if (!r.running) { if (!lm?.missing) check('c-llm', 'bad', r.why); await refreshLm(); }   // the bridge keeps the reason: the row and the lead go on showing it
    else await refreshHealth();
  } catch (e) { check('c-llm', 'bad', e.message); }
  b.disabled = false; b.textContent = "Start LM Studio's server";
};

// ---- Try it -------------------------------------------------------------------------
// A note is also read out by a screen reader, once, when it changes: notes polled again with
// the same words stay quiet, and notes that are a live region of their own are not read twice.
// A quiet note is standing help shown with the screen, not news: it is never read out by itself.
function note(id, text, kind = '', quiet = false) {
  const el = $(id), changed = news(el, text) || el.hidden !== !text;
  el.hidden = !text; el.className = `note ${kind}`.trim();
  if (text && changed && !quiet && !el.hasAttribute('role')) $('say').textContent = text;
}
const lens = (text) => { $('lens-picture').hidden = true; $('lens').parentElement.classList.remove('drawn'); mirror($('lens'), text); };

// The examples of "What to say", and the tools (a timer, a list, a quiz) in the black box:
// both in panel/look.js. If that file fails, a tool is shown as the plain text it comes with.
let look = null, looking = null;
function tryThis(text) {
  go('try');
  if (!busy) look?.away();                                      // an example is a question, also while an app waits for words
  $('q').value = text;
  if (busy) note('try-note', 'The question before it is still being answered. Press Ask when it is done.'); else askTyped();
}
const lookFile = () => (looking ??= import('./panel/look.js').then((m) => (look = m.makeLook({
  $, draw: lens, say: (text) => { $('say').textContent = text; }, busy: () => busy, call, post,
  tryIt: tryThis, go: (name) => go(name, true),
  build(text, examples) {                                       // what the person was writing there is not overwritten
    const want = $('app-want'), own = want.value.trim() && !examples.includes(want.value);
    go('apps');
    if (own) note('app-note', t('Your own description is still here, so the example was not filled in.')); else want.value = text;
    want.focus();
  },
}))));
const showSayings = () => lookFile().then((l) => l.sayings(health)).catch(() => {});
lookFile().catch(() => {});                                       // it also keeps the keyboard and a screen reader in their place
const openTool = (tool) => lookFile().then((l) => l.open(tool)).catch(() => false);

// A question is answered piece by piece as the model writes it.
async function ask(text, onEvent) {
  let r;
  try {
    // as the phone does: what is on the display, and whether the time is written with twelve hours here
    const asking = look ? { 'X-Tools': btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(look.asking)))) } : {};
    r = await fetch('ask-text?stream=live', { method: 'POST', headers: { 'Content-Type': 'application/json', ...asking }, body: JSON.stringify({ text }) });
  } catch { throw new Error("CanUEven has stopped. Double-click the start file again and leave its window open."); }
  if (!(r.headers.get('content-type') || '').includes('ndjson')) {
    const body = await r.json().catch(() => ({}));
    if (!r.ok || body.error) throw new Error(body.error || `Something went wrong (code ${r.status}). Close this page and use the one the start file opens.`);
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
  const took = look?.typed(text) ?? null;                       // said to the app that is open
  if (took !== null) { if (took) $('q').value = ''; note('try-note', took ? '' : 'Wait a moment, then try again.'); return; }
  $('try-home').hidden = true;
  busy = true; $('ask').disabled = true;
  note('try-note', '');
  // a screen reader waits for the whole answer rather than reading every streamed piece
  $('lens').setAttribute('aria-busy', 'true');
  look?.away();
  lens('Thinking...');
  const t0 = Date.now();
  try {
    const r = await ask(text, (ev) => {
      if (ev.thinking) lens(`Thinking...\n${ev.thinking.slice(-330)}`);
      else if (ev.answer) lens(`Q: ${text}\n\n${ev.answer}`);
    });
    // a tool reads itself out: a note in the same breath would cut that off
    if (r.tool && await openTool(r.tool)) note('try-note', '');
    else {
      lens(`Q: ${text}\n\n${r.reply}`);
      note('try-note', `Answered in ${((Date.now() - t0) / 1000).toFixed(1)} seconds${r.workIq ? ', with Work IQ' : ''}.`);
    }
    $('q').select();
  } catch (e) { lens(e.message); note('try-note', 'That did not work. Home shows what is not ready.', 'bad'); $('try-home').hidden = false; }
  finally { $('lens').setAttribute('aria-busy', 'false'); }
  busy = false; $('ask').disabled = false;
  refreshHealth();
}
$('ask').onclick = askTyped;
// The Enter that picks characters in a Chinese (or other) input method is not a send:
// browsers mark it isComposing, and Safari sends it with keyCode 229 just after.
const typedEnter = (e) => e.key === 'Enter' && !e.isComposing && e.keyCode !== 229;
$('q').onkeydown = (e) => { if (typedEnter(e)) askTyped(); };

$('sim').onclick = async () => {
  $('sim').disabled = true;
  try {
    const r = await post('simulator');
    note('sim-note', r.already ? 'The simulator is already open. Look for its window.' : 'The simulator is opening in its own window.', 'good');
  } catch (e) { note('sim-note', e.message, 'bad'); }
  await sleep(1500);
  $('sim').disabled = false;
};

// ---- Apps: small apps and games the AI builds ---------------------------------------
let apps = [], openApp = null, frame = null, watching = '', lastError = '';
// Counts the builds and changes asked for here. A list asked for before the latest one began
// shows how things were before it (an earlier change's error, say), so it is not used.
let watchTurn = 0;
// The words of this screen, in English or Chinese: panel/builder.js puts the chosen language's in place (panel/words.js).
let t = (text, values = {}) => text.replace(/\{(\w+)\}/g, (all, name) => values[name] ?? all);
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text ?? '' });
const count = (n) => Number(n || 0).toLocaleString('en-US');


// How long the model has been at it, once that is a minute or more: a build can take ten.
function minutesSoFar(a) {
  const n = a.began ? Math.floor((Date.now() - a.began) / 60000) : 0;
  return n >= 1 ? t(n === 1 ? ', {n} minute so far' : ', {n} minutes so far', { n }) : '';
}

function appStatus(a) {
  // a build waits while another one is made: only one at a time
  if (a.waiting) return t('Waiting its turn: another app is being built first.');
  const far = minutesSoFar(a), written = a.written ? t(', {n} characters', { n: count(a.written) }) : '';
  if (a.fixing) return t('The model made a slip in the code and is correcting it{how}.', { how: written + far });
  if (a.state === 'building' || a.state === 'changing') {
    // a model that thinks first writes no code for a while: show that it is thinking, not stuck
    const doing = a.written ? 'the model is writing it' : a.thinking ? 'the model is planning it' : 'the model is working on it';
    return `${t(a.state === 'building' ? 'Being built: ' : 'Being changed: ')}${t(doing)}${written}${far}${t('.')}`;
  }
  if (a.state === 'failed') return t('Could not be built. ') + t(a.error ?? '');
  if (a.error) return t('The change did not work, so the app is as it was. ') + t(a.error);
  if (a.broken) return t(a.about);                 // its files are damaged or held by another program (apps.mjs)
  const stays = a.stays ? ` ${t('Only a model on this computer changes it, because it may hold company words from Work IQ.')}` : '';
  return (a.name.toLowerCase() === a.request.toLowerCase() ? '' : `"${a.request}". `) + t('Built by {m}.', { m: a.model }) + stays;
}

// The list is polled every few seconds. Rebuilding it takes the keyboard (and a screen reader)
// out of it and can swallow a click, so it is redrawn only when something shown has changed,
// and then the button that had the keyboard gets it back.
let appsKey = '', askingDelete = '';           // askingDelete: the app whose Delete waits for a yes
let appDetails = [];                           // each row's status line, in the order of apps
// A button held down in the list is not swapped for a new one before it is let go, or the click is lost.
let appsPressed = 0;
$('app-list').addEventListener('pointerdown', () => { appsPressed = Date.now(); });
for (const type of ['pointerup', 'pointercancel']) {
  document.addEventListener(type, () => { if (appsPressed) { appsPressed = 0; setTimeout(drawApps); } }, true);
}

// The list's button for this app and action ('open', 'retry', 'delete', 'delete-yes', 'keep').
const appButton = (id, act) => [...$('app-list').querySelectorAll('button')].find((b) => b.dataset.app === id && b.dataset.act === act);

function drawApps() {
  const list = $('app-list');
  $('app-none').hidden = apps.length > 0;
  const open = openApp && apps.find((a) => a.id === openApp.id);
  $('player-undo-row').hidden = !(open?.canUndo && open.state === 'ready');
  // one change at a time: the next one can be asked for when this one is done
  $('app-change-go').disabled = $('player-fix').disabled = open?.state === 'changing';
  if (askingDelete && !apps.some((a) => a.id === askingDelete && a.state === 'ready')) askingDelete = '';
  // The rows and their buttons are rebuilt only when these change. The counters the bridge sends
  // move on every few seconds while a build runs, so they are not part of it.
  const key = JSON.stringify([t('Open'), apps.map((a) => [a.id, a.name, a.state, Boolean(a.error), Boolean(a.broken && a.canUndo)]), openApp?.id ?? '', askingDelete]);
  const texts = apps.map((a) => askingDelete === a.id ? t("Delete it for good? It can't be brought back.") : appStatus(a));
  // only the status lines moved on (characters written, minutes): change their words in place,
  // so the buttons and the keyboard stay where they are and a screen reader is not interrupted
  if (key === appsKey) { appDetails.forEach((d, i) => { if (d.textContent !== texts[i]) d.textContent = texts[i]; }); return; }
  if (Date.now() - appsPressed < 2000) return;
  appsKey = key; appDetails = [];
  const had = list.contains(document.activeElement) ? document.activeElement : null;
  const keep = had && { app: had.dataset.app, act: had.dataset.act, row: [...list.children].indexOf(had.closest('li')) };
  list.innerHTML = '';
  for (const [i, a] of apps.entries()) {
    const li = el('li', a.state);
    const asking = askingDelete === a.id;
    const detail = el('span', `detail${a.error ? ' bad' : ''}${a.state === 'building' || a.state === 'changing' ? ' busy' : ''}`, texts[i]);
    appDetails.push(detail);
    const buttons = el('div', 'row-buttons');
    const button = (label, kind, act, run) => {
      const b = el('button', `${kind} small`, label);
      b.type = 'button'; b.dataset.app = a.id; b.dataset.act = act; b.onclick = run; buttons.append(b);
    };
    if (asking) {
      // a screen reader hears the question when the keyboard lands on "Keep it"
      buttons.setAttribute('role', 'group'); buttons.setAttribute('aria-label', t('Delete "{n}" for good? It can\'t be brought back.', { n: a.name }));
      button(t('Delete'), 'plain', 'delete-yes', () => removeApp(a));
      button(t('Keep it'), 'act', 'keep', () => { askingDelete = ''; drawApps(); appButton(a.id, 'delete')?.focus(); });
    } else {
      if (a.broken && a.canUndo) button(t('Bring back the version before'), 'act', 'back', () => bringBack(a));
      if (!a.broken && (a.state === 'ready' || a.state === 'changing')) button(t(openApp?.id === a.id ? 'Open again' : 'Open'), 'act', 'open', () => showApp(a.id));
      if (a.state === 'failed') button(t('Try again'), 'act', 'retry', () => build(a.request, a.id, a.stays));
      // an app that took minutes to build is deleted only after a yes; a failed one goes at once
      if (a.state === 'failed') button(t('Remove'), 'plain', 'delete', () => removeApp(a));
      else if (a.state === 'ready') button(t('Delete'), 'plain', 'delete', () => { askingDelete = a.id; drawApps(); appButton(a.id, 'keep')?.focus(); });
    }
    li.append(el('span', 'title', a.name), buttons, detail);
    list.append(li);
  }
  if (keep) (appButton(keep.app, keep.act) ?? list.children[keep.row]?.querySelector('button') ?? $('app-want')).focus({ preventScroll: true });
}

async function refreshApps() {
  let next;
  const turn = watchTurn;
  try { next = (await call('apps')).apps; } catch { return; }
  if (turn !== watchTurn) return;                 // a newer list is on its way
  const was = apps.find((a) => a.id === watching), now = next.find((a) => a.id === watching);
  apps = next;
  drawApps();
  if (!watching) return;
  // the list says why it failed; a screen reader hears it from here
  if (now?.state === 'failed') { watching = ''; note('app-note', ''); $('say').textContent = `${now.name}: ${t('Could not be built. ')}${t(now.error || '')}`.trim(); }
  // a change that did not work: the saved app is listed as ready, with the error. Stop waiting
  // and say so beside the app, also when the change failed before this screen saw it begin.
  else if (now?.state === 'ready' && now.error) {
    watching = '';
    note('app-note', '');
    if (openApp?.id === now.id) note('player-note', t('The change did not work, so the app is as it was. ') + t(now.error), 'bad');
  }
  // the app this screen asked for has just been finished: open it
  else if (now?.state === 'ready' && (was?.state === 'building' || was?.state === 'changing')) {
    watching = '';
    note('app-note', t(was?.state === 'changing' ? '"{n}" is changed' : '"{n}" is ready', { n: now.name }) + t('.'), 'good'); showApp(now.id);
  }
}

async function build(request, failedId = '', stays = false) {
  const text = request.trim();
  if (!text) { $('app-want').focus(); return; }
  let going = false;
  $('app-build').disabled = true;
  try {
    if (failedId) await post(`apps/${failedId}/delete`).catch(() => {});
    watching = (await post('apps', { request: text, stays })).id;
    watchTurn++; going = true;
    $('app-want').value = '';
    note('app-note', t('The model is building it. It opens here when it is done. Meanwhile you can keep using CanUEven and the glasses.'));
  } catch (e) { note('app-note', t(e.message), 'bad'); }
  $('app-build').disabled = false;
  await refreshApps();
  return going;
}
function closeApp() {
  const id = openApp?.id;
  frame?.remove();
  frame = null; openApp = null; lastError = '';
  $('player').hidden = true;
  drawApps();
  // the Close button has just been hidden: give the keyboard to the app's own Open button
  (appButton(id, 'open') ?? $('app-want')).focus();
}
$('player-close').onclick = closeApp;

// Apps for the glasses, and the model that builds: panel/builder.js, which also has the field and its buttons.
let ownApps = null;
import('./panel/builder.js').then((m) => {
  ownApps = m.makeOwnApps({ $, call: post, get: (name) => call(`pc/${name}`), post: (name, body) => post(`pc/${name}`, body), typedEnter, buildPage: (text, stays) => build(text, '', stays),
    say(text) { $('say').textContent = text; }, tryIt: tryThis, go: (name) => go(name, true),
    model: () => ({ ok: !health || health.llm.ok, missing: Boolean(lm?.missing || lm?.unopened), canStart: Boolean(health && !health.llm.cloud && health.llm.code === 'unreachable' && !lm?.missing && !lm?.unopened) }),
    async startModel() { const r = await post('start-lm-studio').catch((e) => ({ why: e.message })); await refreshHealth(); return r.running ? '' : r.why; },
    spoken(words) { t = words; drawApps(); } });
  drawStatus();
  if (!$('apps').hidden) ownApps.refresh();
});

async function showApp(id) {
  const a = apps.find((x) => x.id === id);
  if (!a) return;
  let url;
  try { ({ url } = await post(`apps/${id}/open`)); } catch (e) { note('app-note', t(e.message), 'bad'); return refreshApps(); }
  frame?.remove();
  // a locked frame: scripts may run, and nothing else. Its address is a throwaway ticket.
  frame = Object.assign(document.createElement('iframe'), { title: a.name, referrerPolicy: 'no-referrer' });
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.src = url;
  frame.onload = () => frame?.focus({ preventScroll: true });
  $('frame-holder').append(frame);
  openApp = a; lastError = '';
  $('player-name').textContent = a.name;
  note('player-note', '');
  $('player-fix-row').hidden = true;
  $('app-change').value = '';
  $('player').hidden = false;
  document.querySelector('main').scrollTop = 0;
  window.scrollTo(0, 0); // in a narrow window the whole page scrolls instead of main
  drawApps();
}

// Esc in the app: move the keyboard to Close, so nobody is stuck inside the frame.
// Only while the keyboard is in the frame: the app's own code can send this message
// at any time, and must not pull the keyboard away from someone typing elsewhere.
// The app's own code failed: say so, and offer to have it fixed.
window.addEventListener('message', (e) => {
  if (!frame || e.source !== frame.contentWindow) return;
  if (e.data?.canueven === 'leave') { if (document.activeElement === frame) $('player-close').focus(); return; }
  if (e.data?.canueven !== 'error') return;
  lastError = String(e.data.text || 'unknown error').slice(0, 400);
  note('player-note', t('The app hit a problem: {e}', { e: lastError }), 'bad');
  $('player-fix-row').hidden = false;
});

async function change(request) {
  const text = request.trim();
  if (!openApp || !text) { $('app-change').focus(); return; }
  $('app-change-go').disabled = true; $('player-fix').disabled = true;
  try {
    watching = (await post(`apps/${openApp.id}/change`, { request: text })).id;
    watchTurn++;
    note('app-note', '');                         // so that the words said when it is done are heard, also a second time
    $('app-change').value = '';
    $('player-fix-row').hidden = true;
    note('player-note', t('The model is changing it. The new version opens here when it is done.'));
  } catch (e) { note('player-note', t(e.message), 'bad'); }
  await refreshApps();
  drawApps();                                     // gives the buttons back, unless the change is still being made
}
$('app-change-go').onclick = () => change($('app-change').value);
$('app-change').onkeydown = (e) => { if (typedEnter(e)) change($('app-change').value); };
$('player-fix').onclick = () => change(`Fix this error, which happens when the app runs: ${lastError}`);

// a change made it worse: go back to the version before it
$('player-undo').onclick = async () => {
  if (!openApp) return;
  const id = openApp.id;
  $('player-undo').disabled = true;
  try {
    await post(`apps/${id}/undo`);
    await refreshApps();
    await showApp(id);
    note('player-note', t('The last change is undone.'), 'good');
  } catch (e) { note('player-note', t(e.message), 'bad'); }
  $('player-undo').disabled = false;
};

/** A damaged app: its version from before the last change. */
async function bringBack(a) {
  try { await post(`apps/${a.id}/undo`); note('app-note', t('The version before is back.'), 'good'); } catch (e) { note('app-note', t(e.message), 'bad'); }
  await refreshApps();
  appButton(a.id, 'open')?.focus();
}

async function removeApp(a) {
  let gone = false;
  try {
    await post(`apps/${a.id}/delete`);
    gone = true;
    if (openApp?.id === a.id) closeApp();
  } catch (e) { note('app-note', t(e.message), 'bad'); }
  askingDelete = '';
  await refreshApps();
  drawApps();                                     // the question goes away, also when the delete was refused
  if (gone) { note('app-note', t('"{n}" is deleted.', { n: a.name }), 'good'); $('app-want').focus(); }
}

// ---- Settings -----------------------------------------------------------------------
const SERVICES = {
  openai: { company: 'OpenAI', keysAt: KEYS_AT.openai },
  anthropic: { company: 'Anthropic', keysAt: KEYS_AT.anthropic },
};
const form = $('form');
const chosen = () => form.elements.provider.value;
let dirty = false;                                             // something here is changed and not saved
let asSaved = '', asNow = '';                                  // the form as it was drawn from the saved settings, and as it was at the last change
let edits = 0;                                                 // counts every change made to the form, so that a save can tell whether more came after it

// A cloud service: first the key, then a model from the list of the ones that key can use.
const OTHER = '(another)';
const cloudLists = {};                                         // service -> the models its key can use, once checked
const autoChecked = new Set();                                 // a saved key is checked by itself once per service
const modelWanted = () => ($('cloud-model').value === OTHER ? $('model-name').value.trim() : $('cloud-model').value);

const called = (id) => settings?.names?.[id] ?? id;              // "Claude Opus 5.6" for claude-opus-5-6
function drawCloudModels(keep = '') {
  const p = chosen(), pick = $('cloud-model'), list = cloudLists[p];
  const usual = settings?.usual?.[p] ?? '';
  pick.innerHTML = '';
  pick.add(new Option(usual ? `The usual one (${called(usual)})` : 'The usual one', ''));
  for (const m of list ?? []) pick.add(new Option(m.name && m.name !== m.id ? m.name : called(m.id), m.id));
  if (keep && keep !== OTHER && ![...pick.options].some((o) => o.value === keep)) pick.add(new Option(called(keep), keep));   // e.g. the saved one, before the list is fetched
  pick.add(new Option('Another model: type its name', OTHER));
  pick.value = keep;
  $('model-name').hidden = pick.value !== OTHER;
  const company = SERVICES[p].company, saved = settings?.keys?.[p];
  $('cloud-model-help').textContent = list ? `These are the models ${company} offers this key. The usual one is a good choice if you are unsure.`
    : saved ? 'Check the key to choose from the models it can use. Until then the usual one is used.' : 'Check the key to choose from the models it can use, once you have pasted it. Until then the usual one is used.';
}

let keyAgain = false;                                           // a key pasted or checked while a check was running
async function checkKey() {
  const p = chosen(), service = SERVICES[p];
  if (!service) return;
  if ($('key-check').disabled) {                               // check it once the running check is done
    keyAgain = true;
    note('key-note', `Asking ${service.company} which models this key can use...`);
    return;
  }
  $('key-check').disabled = true;
  note('key-note', `Asking ${service.company} which models this key can use...`);
  // The reply counts only for the key it was about: by the time it comes, another key may be in the field.
  const sent = $('api-key').value.trim(), current = () => chosen() === p && $('api-key').value.trim() === sent;
  try {
    const r = await post('settings/models', { provider: p, apiKey: sent });
    // With another service chosen, a list for the saved key (an empty field) still holds when it is chosen again.
    if (current() || (chosen() !== p && !sent)) cloudLists[p] = r.models;
    if (current()) {
      drawCloudModels($('cloud-model').value);
      note('key-note', r.models.length ? 'The key works. Choose a model below, then save.' : `The key works, but ${service.company} listed no models for it.`, r.models.length ? 'good' : '');
    }
  } catch (e) { if (current()) note('key-note', e.message, 'bad'); }
  $('key-check').disabled = false;
  // A key that came in meanwhile is checked now, also after a switch of service; an empty field is not.
  if (keyAgain) { keyAgain = false; if (!current() && $('api-key').value.trim()) checkKey(); }
}

// Work IQ: only with LM Studio; switching it on asks for a tick first
function drawWorkIqPart() {
  const cloud = Boolean(SERVICES[chosen()]), on = $('workiq').checked && !cloud;
  $('workiq').disabled = cloud;
  $('workiq-cloud').hidden = !cloud;
  $('workiq-part').hidden = !on;
  $('workiq-warn').hidden = !on || Boolean(settings?.workIq?.on);        // the warning is for switching it on
  if ($('workiq-warn').hidden) $('workiq-ok').checked = false;
  const program = form.elements.workiqVia.value === 'program';
  $('workiq-program-part').hidden = !program;
  $('workiq-lmstudio-part').hidden = program;
}

function drawProviderPart() {
  const p = chosen(), service = SERVICES[p];
  $('local-part').hidden = Boolean(service);
  $('cloud-part').hidden = !service;
  drawWorkIqPart();
  if (!service) return;
  const switching = settings && settings.provider !== p;
  $('cloud-warn-text').replaceChildren(...cloudWarning(service.company).map((s) => `${s} `));
  $('cloud-ok-row').hidden = !switching;
  $('cloud-ok-text').textContent = `I understand. Send questions to ${service.company}.`;
  $('cloud-ok').checked = false;
  const saved = settings?.keys?.[p];
  $('api-key').value = '';
  $('key-remove').hidden = !saved;
  $('api-key').placeholder = saved ? `A key is ${saved}. Leave empty to keep it.` : 'Paste the key here';
  $('key-help').innerHTML = '';
  const a = Object.assign(document.createElement('a'), { href: service.keysAt, target: '_blank', rel: 'noopener', textContent: service.keysAt.replace('https://', '') });
  $('key-help').append('The key is saved on this computer only and is never shown again. Create one here: ', a);
  note('key-note', '');
  $('model-name').value = '';
  drawCloudModels(switching ? '' : settings?.model ?? '');
  // The service in use, with a key already saved: fetch its list without being asked, once.
  if (!switching && saved && !cloudLists[p] && !autoChecked.has(p)) { autoChecked.add(p); checkKey(); }
}

function drawModels() {
  const pick = $('model-pick'), wanted = settings.provider === 'lmstudio' ? settings.model : '';
  pick.innerHTML = '';
  pick.add(new Option('Whichever model is loaded in LM Studio', ''));
  for (const m of settings.models) pick.add(new Option(`${m.name}${m.loaded ? ' (loaded now)' : ''}`, m.id));
  if (wanted && !settings.models.some((m) => m.id === wanted)) pick.add(new Option(wanted, wanted));
  pick.value = wanted;
  $('model-help').hidden = settings.models.length > 0;
  $('model-help').textContent = settings.models.length ? '' : "The list is empty because LM Studio's server isn't answering, or no chat model is downloaded yet.";
}

function drawSettings() {
  form.inert = false;                                          // until the saved settings are here, there is nothing to change (panel.html)
  form.elements.provider.value = settings.provider;
  drawModels();
  const token = settings.keys?.lmstudio;
  $('lm-token').value = '';
  $('lm-token').placeholder = token ? `A token is ${token}. Leave empty to keep it.` : 'Paste the token here';
  $('workiq').checked = Boolean(settings.workIq?.on);
  form.elements.workiqVia.value = settings.workIq?.on ? settings.workIq.via : 'program';   // the easier way is offered first
  $('workiq-server').value = settings.workIq?.server && settings.workIq.server !== 'workiq' ? settings.workIq.server : '';
  $('api-key').value = ''; $('cloud-ok').checked = $('workiq-ok').checked = false;
  drawProviderPart();
  drawLanguage();
  $('chinese').value = settings.chinese;
  $('better-hearing').checked = settings.betterHearing;
  pauseWanted = settings.sendAfterPause;
  drawHearing();
  form.elements.thinks.value = settings.showThinking ? 'shown' : settings.think ? 'first' : 'off';
  $('own-window').checked = Boolean(settings.window?.on);
  drawWindow();
  $('remote').value = settings.remoteUrl;
  drawLm();
  drawLines();
  asSaved = asNow = JSON.stringify(filledIn());
  dirty = false;
  drawUnsaved();
}

/** The rare choices, a line each: what is saved. One that is on is open when the screen is first seen. */
let linesDrawn = false;
function drawLines() {
  const think = settings.showThinking ? 'on, and shown' : settings.think ? 'on' : 'off';
  for (const [id, name, how, on] of [['workiq', 'Work IQ', settings.workIq?.on ? 'on' : 'off', settings.workIq?.on], ['thinking', 'Thinking', think, think !== 'off'],
    ['remote', 'Away from this Wi-Fi', settings.remoteUrl ? 'set up' : 'not set up', settings.remoteUrl], ['window', 'A window of its own', settings.window?.on ? 'on' : 'off', settings.window?.on]]) {
    const line = $(`line-${id}`);
    news(line.querySelector('summary'), `${name}: ${how}`);
    if (!linesDrawn && on) line.open = true;
  }
  linesDrawn = true;
}

/** What Save sends: the form as it is filled in now. */
function filledIn() {
  const p = chosen(), cloud = Boolean(SERVICES[p]), thinks = form.elements.thinks.value;
  return {
    provider: p, model: cloud ? modelWanted() : $('model-pick').value,
    language: $('language').value, chinese: $('chinese').value, betterHearing: $('better-hearing').checked, sendAfterPause: pauseWanted,
    showThinking: thinks === 'shown', think: thinks !== 'off', ownWindow: $('own-window').checked, remoteUrl: $('remote').value.trim(),
    ...(cloud ? { apiKey: $('api-key').value.trim(), cloudOk: $('cloud-ok').checked, workIq: false }
      : { lmToken: $('lm-token').value.trim(), workIq: $('workiq').checked, workIqOk: $('workiq-ok').checked,
          ...($('workiq').checked ? { workIqVia: form.elements.workiqVia.value, workIqServer: $('workiq-server').value.trim() || 'workiq' } : {}) }),
  };
}
/** After every change. Put back by hand to what is saved, nothing is open any more. */
function changed() {
  const now = JSON.stringify(filledIn());
  if (now === asNow) return;                                   // leaving a field says "change" once more
  asNow = now; edits += 1; dirty = now !== asSaved;
  note('saved', ''); drawUnsaved();
}
/** The bar under Settings is there while something is not saved, or was just answered (panel.html); any other screen has it in the menu. */
function drawUnsaved() {
  if (!dirty && $('save-bar').contains(document.activeElement)) $('settings').querySelector('h1').focus({ preventScroll: true });
  $('unsaved').hidden = $('undo').hidden = $('save').hidden = !dirty;
  news(document.querySelector('.rail [data-go=settings]'), dirty && $('settings').hidden ? 'Settings: not saved' : 'Settings');
}
// closing or loading the page again would lose it; what was typed is in no address and in no question
addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

// A language set in the settings file that the list does not offer (any language, or Japanese)
// is shown as it is, so that saving another setting keeps it rather than putting back the default.
function drawLanguage() {
  const pick = $('language'), language = settings.language;
  pick.querySelector('option.extra')?.remove();
  if (!['en,zh', 'en', 'zh'].includes(language)) {
    const label = language === 'auto' ? 'Any language (set in the settings file)' : `As set in the settings file (${language.split(',').join(', ')})`;
    pick.add(Object.assign(new Option(label, language), { className: 'extra' }));
  }
  pick.value = language;
  drawChinesePart();
}
// How to write Chinese matters only when Chinese may be heard.
function drawChinesePart() {
  const v = $('language').value;
  $('chinese-part').hidden = !(v === 'auto' || v.split(',').includes('zh'));
}

// Sending after a pause needs the speech model that hears better: without it, that box cannot be
// ticked, and what was chosen there comes back with it.
let pauseWanted = false;
const BETTER_HEARS = ['en', 'zh', 'yue', 'ja', 'ko'];                 // as in speech.mjs
function drawHearing() {
  const own = settings.ownSpeech, language = $('language').value.split(','), box = $('better-hearing'), note = $('better-note');
  const other = !language.every((code) => BETTER_HEARS.includes(code));
  box.disabled = Boolean(own);
  $('after-pause').disabled = Boolean(own) || other || !box.checked;
  $('after-pause').checked = pauseWanted && !$('after-pause').disabled;
  const stt = health?.stt, saved = settings.betterHearing && box.checked;
  $('better-part').hidden = Boolean(own);
  $('after-pause-note').hidden = !$('after-pause').disabled;
  const text = own ? 'Another speech model is set in the settings file, so "Hears better" cannot be chosen here.'
    : box.checked && other ? 'It does not hear every language chosen above, so the standard speech model goes on doing the work.'
      : saved && stt ? (stt.note || (stt.ok ? 'In use.' : stt.error)) : '';
  news(note, text);                                                       // a screen reader says it only when it changes
  note.hidden = !text;
}

let windowSaved = '';                                          // said once, after the choice was changed and saved
function drawWindow() {
  const w = settings.window ?? {}, ticked = $('own-window').checked;
  if (windowSaved) note('window-note', windowSaved, 'good');
  else if (w.problem && !w.on && !ticked) note('window-note', `It could not be used on this computer: ${w.problem}. Ticking the box and saving tries once more at the next start.`);
  else if (w.problem && w.on && ticked) note('window-note', `The window cannot be fetched yet: ${w.problem}. Until then CanUEven opens in the web browser.`);
  else if (w.here && !w.on && !w.problem) note('window-note', 'The program is here already, from an earlier version. Ticking the box downloads nothing.');
  else note('window-note', '');
}

async function loadSettings() {
  if (dirty) return;                                           // don't wipe what is being typed
  let fresh;
  // the first time, without waiting for LM Studio's list of models: the rest can be read and changed meanwhile
  try { fresh = await call(settings ? 'settings' : 'settings?quick=1'); } catch (e) { note('saved', e.message, 'bad'); return; }
  if (dirty && settings) return;                               // something was changed while this was on its way: keep it
  const late = fresh.models === null;
  if (late) fresh.models = [];
  settings = fresh;
  drawSettings();
  if (late) { $('model-help').hidden = true; await lateModels(); }  // not known yet, so not said to be empty
}
/** The list of models, once LM Studio has sent it. Only the list is drawn: what is chosen on the page stays. */
async function lateModels() {
  let models;
  try { ({ models } = await call('settings')); } catch { return; }
  const pick = $('model-pick'), chose = pick.value;
  settings.models = models;
  drawModels();
  pick.value = chose;
}

/** Another window saved while this one's change was still being checked, so this change was not
 *  saved. The other save can still be under way: wait for it, then show the settings as they
 *  are. Whatever was changed here after Save was pressed ("sent" is the count at that moment)
 *  is kept, and the page says so. */
async function showOtherSave(sent) {
  const keep = () => note('saved', 'Another window saved the settings, so this page was not saved. What you changed here is still on the page: look it over, then save again. To see the settings as they are, reload the page.', 'bad');
  if (edits !== sent) { keep(); return; }
  dirty = false;
  note('saved', 'Another window is saving the settings, so this change was not saved. The settings will be shown here as soon as that is done...', 'busy');
  for (;;) {
    let fresh;
    try { fresh = await call('settings'); } catch (e) { if (edits === sent) note('saved', e.message, 'bad'); else keep(); return; }
    if (edits !== sent) { keep(); return; }
    if (!fresh.saving) { settings = fresh; break; }
    await sleep(1000);
    if (edits !== sent) { keep(); return; }
  }
  drawSettings();
  note('saved', 'The settings were saved from another window, so this change was not saved. This page now shows the settings as they are. If something is still missing, change it and save again.', 'bad');
  waysKey = '';
  await Promise.all([refreshHealth(), refreshPc(), refreshLm()]);
}

form.addEventListener('input', changed);
form.addEventListener('change', changed);                      // after the listeners below have drawn what a choice brings with it
$('undo').addEventListener('click', () => { dirty = false; note('saved', ''); drawSettings(); loadSettings(); });
$('settings-build-go').addEventListener('click', () => { go('apps', true); ownApps?.refresh().then(() => ownApps.choose()); });
$('key-check').addEventListener('click', checkKey);
$('api-key').addEventListener('paste', () => setTimeout(checkKey, 0));     // a pasted key is checked straight away
$('api-key').addEventListener('input', () => {                           // another key may see other models
  delete cloudLists[chosen()];
  note('key-note', '');
  drawCloudModels($('cloud-model').value);
});
$('cloud-model').addEventListener('change', () => {
  $('model-name').hidden = $('cloud-model').value !== OTHER;
  if (!$('model-name').hidden) $('model-name').focus();
});
for (const r of form.elements.provider) r.addEventListener('change', () => { drawProviderPart(); drawLm(); });
$('key-remove').addEventListener('click', async () => {
  const p = chosen(), { keysAt } = SERVICES[p];
  $('key-remove').disabled = true;
  try {
    const { keys } = await post('settings', { removeKey: p });
    settings.keys = keys; delete cloudLists[p]; autoChecked.delete(p);
    if (chosen() === p) { drawProviderPart(); note('key-note', `The key is gone from this computer. It still works elsewhere: to end it, delete it at ${keysAt.replace('https://', '')}.`, 'good'); $('api-key').focus(); }
  } catch (e) { if (chosen() === p) note('key-note', e.message, 'bad'); }
  $('key-remove').disabled = false;
});
$('workiq').addEventListener('change', () => { drawWorkIqPart(); drawLm(); });
for (const radio of form.elements.workiqVia) radio.addEventListener('change', () => { drawWorkIqPart(); drawLm(); });
$('own-window').addEventListener('change', () => { windowSaved = ''; drawWindow(); });
$('language').addEventListener('change', () => { drawChinesePart(); drawHearing(); });
$('better-hearing').addEventListener('change', drawHearing);
$('after-pause').addEventListener('change', () => { pauseWanted = $('after-pause').checked; });

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = filledIn(), p = data.provider, cloud = Boolean(SERVICES[p]);
  const viaProgram = data.workIq && data.workIqVia === 'program';
  const sent = edits;
  $('save').disabled = true;
  note('saved', cloud ? `Checking with ${SERVICES[p].company}...` : viaProgram ? 'Starting the Work IQ program. The first time it is downloaded, which can take a few minutes...'
    : data.workIq ? 'Checking with LM Studio, which can take a minute if the model is not loaded...' : 'Saving...');
  try {
    const windowWas = Boolean(settings?.window?.on);
    settings = await post('settings', data);
    windowSaved = Boolean(settings.window?.on) === windowWas ? '' : settings.window.on
      ? settings.window.problem
        ? `Saved, but the window cannot be fetched yet: ${settings.window.problem}. Until then CanUEven opens in the web browser.`
        : settings.window.here ? 'Saved. It opens in its own window from the next start: close CanUEven, then start it again.' : 'Saved. It opens in its own window from the next start: close CanUEven, then start it again. The first time, the window is downloaded.'
      : 'Saved. It opens in the web browser from the next start.';
    if (edits === sent) {
      drawSettings();
      note('saved', 'Saved. In use from the next question.', 'good');
      setTimeout(() => { if (edits === sent && !dirty) { note('saved', ''); } }, 6000);
    } else {                                                   // more was changed while this was being checked: it stays, unsaved
      asSaved = JSON.stringify(data);
      drawWindow(); drawLines();
      note('saved', 'Saved. What you changed on this page after that is not saved yet: save again to keep it.', 'good');
    }
    waysKey = '';
    await Promise.all([refreshHealth(), refreshPc(), refreshLm()]);
  } catch (err) {
    if (err.status === 409) { $('save').disabled = false; await showOtherSave(sent).catch((e) => note('saved', e.message, 'bad')); return; }
    note('saved', err.message, 'bad');
  }
  $('save').disabled = false;
  drawUnsaved();
});

// ---- Settings: updates ----------------------------------------------------------------
// Nothing is asked of GitHub until a button is pressed. A downloaded version is installed
// by the start file, the next time CanUEven starts.
let upd = null;                                                // what the bridge knows: this version, one that is waiting, a failure
let found = null;                                              // what the last check found
let updDoing = '', updError = '';

function drawUpdate() {
  if (!upd) return;
  $('update-now').textContent = `This is version ${upd.version}.`;
  const newer = found?.newer && found.latest !== upd.ready ? found.latest : '';
  const busy = Boolean(updDoing) || upd.busy;
  let text = '', kind = '';
  if (updDoing === 'forget') text = '';
  else if (updDoing === 'download' || upd.busy) { text = newer ? `Downloading version ${newer} and comparing every file with GitHub's copy. This can take a minute...` : "Downloading the new version and comparing every file with GitHub's copy. This can take a minute..."; kind = 'busy'; }
  else if (updDoing === 'check') { text = 'Asking GitHub...'; kind = 'busy'; }
  else if (updError) { text = updError; kind = 'bad'; }
  else if (newer) text = upd.checkout ? `Version ${newer} is available. This copy is a Git checkout, so the app leaves its files alone: update it with "git pull".` : `Version ${newer} is available.`;
  else if (upd.ready) { text = `Version ${upd.ready} is downloaded and checked. It is installed the next time CanUEven starts: close CanUEven, then start it again the way you always do.`; kind = 'good'; }
  else if (upd.failed) { text = `Version ${upd.failed.version} was not installed at the last start: ${upd.failed.why}. Nothing was changed. You can download it again.`; kind = 'bad'; }
  else if (found) { text = 'This is the newest version.'; kind = 'good'; }
  note('update-note', text, kind);
  $('update-check').disabled = busy;
  $('update-get').hidden = !newer || upd.checkout;
  $('update-get').disabled = busy;
  $('update-get').textContent = `Download version ${newer}`;
  $('update-forget').hidden = !upd.ready || busy;
}

async function loadUpdate() {
  if (updDoing) return;
  try { upd = await call('update'); } catch { return; }
  drawUpdate();
  if (upd.busy) setTimeout(loadUpdate, 2000);                  // a download started before this screen was opened again
}

async function updateStep(what) {
  if (updDoing) return;
  updDoing = what; updError = '';
  drawUpdate();
  try {
    const r = await post(`update/${what}`);
    upd = r;
    if (what === 'check') found = { latest: r.latest, newer: r.newer };
  } catch (e) { updError = e.message; }
  updDoing = '';
  drawUpdate();
}
$('update-check').addEventListener('click', () => updateStep('check'));
$('update-get').addEventListener('click', () => updateStep('download'));
$('update-forget').addEventListener('click', () => updateStep('forget'));

// ---- the language -------------------------------------------------------------------
await import('./panel/screens.js').then(({ makeScreens }) => { const s = makeScreens({ $ }); inScreen = s.t; addEventListener('page-language', () => { drawStatus(); }); }).catch(() => {});

// ---- start --------------------------------------------------------------------------
// The parts of My things, a file each in panel/. One that fails leaves the others standing.
async function drawThings() {
  const { mountThings } = await import('./panel/index.js');
  mountThings($('things-parts'), { get: (name) => call(`pc/${name}`), post: (name, body) => post(`pc/${name}`, body), say: (text) => { $('say').textContent = text; }, shown: (fn) => whenThings.push(fn) });
  $('go-things').hidden = false;
  // the days in the lists are written in the page's language
  addEventListener('page-language', () => { if (!$('things').hidden) for (const fn of whenThings) fn(); });
}
await drawThings().catch(() => {});
await import('./panel/connect.js').then(({ mountConnect }) => {
  whenConnect = mountConnect($('connect-part'), { get: (name) => call(`pc/${name}`), post: (name, body) => post(`pc/${name}`, body), say: (text) => { $('say').textContent = text; }, tryIt: () => go('try', true), openApp: tryThis, words: (text) => inScreen(text) });
}).catch((e) => { const box = $('connect-part'); if (box) box.textContent = `This part did not open: ${e.message}`; });
await import('./panel/shortcut.js').then(({ mountShortcut }) => {
  drawShortcut = mountShortcut({ boxes: [$('shortcut-home'), $('shortcut-settings')], get: (name) => call(`pc/${name}`), post: (name, body) => post(`pc/${name}`, body), say: (text) => { $('say').textContent = text; } });
}).catch(() => {});
lens(inScreen('The answer appears here.'));
go(location.hash.slice(1) || 'home');
await Promise.all([refreshPc(), refreshHealth()]);
// Each refresh waits for the last one to finish: while LM Studio is busy loading a model,
// one health check can take about 10 s, and overlapping ones would pile onto it and could
// draw an older status over a newer one. The next one is set up even if this one failed.
// While nobody can see the page (another tab, a minimised window), it looks only as often as away() says, and at
// once when it is back. All well: not at all. Something not ready: every half minute, so that LM Studio's server
// is still started by itself when LM Studio is installed meanwhile.
const every = (ms, fn, away) => {
  let busy = false, timer = 0, last = performance.now();
  const run = async (back) => {
    busy = true;
    if (back || !globalThis.document?.hidden || performance.now() - last >= away()) { last = performance.now(); try { await fn(); } catch {} }
    busy = false; timer = setTimeout(run, ms);
  };
  timer = setTimeout(run, ms);
  globalThis.document?.addEventListener('visibilitychange', () => { if (!document.hidden && !busy) { clearTimeout(timer); run(true); } });
};
const allWell = () => Boolean(health?.ok) && health.llm.loaded !== false;
every(3000, refreshPc, () => (allWell() ? Infinity : 30000));                  // has the phone connected? did the network change?
every(6000, refreshHealth, () => (allWell() ? Infinity : 30000));              // e.g. LM Studio was started after this screen opened; also asks LM Studio how it is doing
every(2500, async () => { if (!$('apps').hidden || watching) await refreshApps(); if (!$('apps').hidden || ownApps?.busy()) await ownApps?.refresh(); }, () => Infinity);   // builds finish in the background
