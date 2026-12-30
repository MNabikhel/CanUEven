// The app's own screen: Home (is it ready, and the code for the phone), Try it, Apps, Settings.
// The bridge serves it to this computer only. It talks to the bridge with addresses
// relative to this page, which carry the bridge key.
import { homeState, faultOnApps, homeFacts, codeStood, inFewWords, phoneWay, startAgain, noWayIn, evenAppCame, glassesHere, HOME_PARTS } from './panel/setup.js';
import { makeTryFirst, WORDS as FIRST_WORDS } from './panel/try-first.js';
import { paintOn } from './panel/picture.js';
import { firstPicture } from './glasses/voice.js';
import { KEYS_AT, CREDIT_AT } from './panel/keys.js';
import { copilotPart, leftOut } from './panel/copilot.js';
import { workIqPart } from './panel/workiq.js';
import { TRAINS } from './glasses/copilot-words.js';
import { mirror } from './glasses/blocks.js';
import { privacyOf } from './glasses/privacy.js';
import { pageLanguage } from './glasses/language.js';

const $ = (id) => document.getElementById(id);
$('late').hidden = true;                                       // the page came whole
// The menu, Home and Try it in the language chosen in the menu (panel/screens.js). Their words are written here in
// English, and put in Chinese as they come. If that file fails, they stay English.
let inScreen = (text, values = {}) => text.replace(/\{(\w+)\}/g, (all, name) => values[name] ?? all);
const wrote = new WeakMap();                                   // the English last written: only news touches the page
const news = (el, text) => { if (wrote.get(el) === text) return false; wrote.set(el, text); el.textContent = text; return true; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let away = false;                                              // CanUEven did not answer, and a screen may say so

async function call(route, init = {}) {
  let r;
  try { r = await fetch(route, init); } catch { away = true; throw new Error("CanUEven has stopped. Double-click the start file again and leave its window open."); }
  const body = await r.json().catch(() => (r.ok ? null : {}));
  // "all is well" with nothing CanUEven would say: another program answers at its address
  if (!body) away = true;
  if (!body) throw new Error("CanUEven has stopped. Double-click the start file again and leave its window open.");
  if (!r.ok || body.error) throw Object.assign(new Error(body.error || `Something went wrong (code ${r.status}). Close this page and use the one the start file opens.`), { status: r.status, look: body.look });
  return body;
}
// Words do not cross from the time with Work IQ on: every field is emptied when this page sees it was on, and when the
// page is loaded. A wish says since when its fields have been so (CanUEven believes no older word for it).
let cleanSince = Date.now();
const WISH = /^(apps(\/\w+\/change)?|pc\/own-apps-(build|change))$/;
/** In the day after Work IQ was on, a cloud builder gets the words only after the person has read them and pressed. */
const post = async (route, data) => {
  try { return await posted(route, data); } catch (e) {
    if (!e.look) throw e;
    if (!await readFirst(e.look)) throw new Error('Nothing was sent.');
    return posted(route, { ...data, look: e.look.look });
  }
};
const posted = (route, data) => call(route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(WISH.test(route) ? { ...data, stays: data?.stays === true, since: cleanSince } : data ?? {}) });
function readFirst({ to, words, until }) {
  return new Promise((done) => {
    const box = document.createElement('dialog'), make = (tag, text, className = '') => Object.assign(document.createElement(tag), { textContent: text, className });
    const yes = make('button', t('Send these words'), 'btn'), no = make('button', t('Keep here'), 'btn next'), shown = make('p', words);
    yes.type = no.type = 'button'; shown.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere';
    box.className = 'look'; box.style.cssText = 'margin:auto;max-width:32rem;padding:24px';
    box.append(make('h3', t('Work IQ was on today. Send exactly these words to {c}?', { c: to })), shown,
      make('p', t('Or wait until {n}.', { n: new Date(until).toLocaleString([], { weekday: 'long', hour: 'numeric', minute: '2-digit' }) }), 'small soft'), no, ' ', yes);
    yes.onclick = () => box.close('send'); no.onclick = () => box.close('');
    box.onclose = () => { box.remove(); done(box.returnValue === 'send'); };
    document.body.append(box); box.showModal();
  });
}
// the fields whose words can go to a builder: a new wish, a change, an answer to its question, a question or chat line.
// Fields that show something saved (notes, names, words to hear) are not here: a Save must never store an emptied one.
const wishFields = () => [...document.querySelectorAll('#home-want, #q, #app-change, #app-want, input[id^="own-"], .chat-field input')];
function emptyFields(say) {
  if (say) ownApps?.empty();                               // and words kept for a field that is not on the screen
  if (say) wipeDisplay();                                  // and the last answer on Try it goes from the screen
  if (say) chat?.wipe?.();                                 // and "This conversation", which the computer has forgotten
  for (const field of wishFields()) {
    const words = field.value;
    if (!words) continue;
    field.value = ''; field.dispatchEvent(new Event('input', { bubbles: true }));
    if (!say) continue;                                      // at loading: only what the browser filled in by itself
    const at = field.closest('.field') ?? field, note = document.createElement('p'), copy = document.createElement('button');
    at.parentNode.querySelector(':scope > .emptied')?.remove();
    note.className = 'small soft emptied'; copy.type = 'button'; copy.className = 'text'; copy.textContent = t('Copy the words');
    copy.onclick = () => navigator.clipboard.writeText(words).then(() => { note.remove(); }, () => { note.textContent = words; });
    note.append(t('Work IQ was on while this was written.'), ' ', copy);
    at.after(note);
  }
  cleanSince = Date.now();
}
// what a browser fills in by itself after a reload goes too
emptyFields(false);
window.addEventListener('pageshow', () => setTimeout(() => emptyFields(false), 0));

// ---- the menu -----------------------------------------------------------------------
const screens = ['home', 'try', 'apps', 'things', 'connectors', 'settings'];
const whenThings = [];                                        // what the parts of My things do each time it opens
let whenConnect = () => {}, whenMay = () => {};
let drawShortcut = () => {}, hasShortcut = () => false;
let chat = null;                                               // panel/chat-page.js, once it is there
// fromPage: a button on the page itself, which the new screen hides; the keyboard goes to the new screen's heading
// #app-<id> is the screen of one app, under Apps (panel/builder.js)
function go(name, fromPage = false) {
  const app = name.startsWith('app-') ? name.slice(4) : '';
  if (app) name = 'apps';
  const sayings = name === 'sayings';                          // "What to say" was a screen of its own: its sentences stand on Try it now
  if (sayings) { name = 'try'; $('more-to-say').open = true; }
  if (!screens.includes(name)) name = 'home';
  for (const s of screens) $(s).hidden = s !== name;
  let at = 0, n = 0;
  for (const b of document.querySelectorAll('.rail [data-go]')) {
    if (b.dataset.go === name) { b.setAttribute('aria-current', 'page'); at = n; } else b.removeAttribute('aria-current');
    if (!b.hidden) n++;
  }
  $('menu-list').style.setProperty('--at', at);                // the short line at the edge slides to it
  const wasOpen = $('menu').classList.contains('open'); openMenu(false);
  if (name !== 'home') forgetHomeKey();
  drawUnsaved();
  const address = app ? `app-${app}` : name;
  if (location.hash.slice(1) !== address) {
    // an app's screen is a step of its own, so that the browser's Back leads out of it
    if (app && location.hash === '#apps') history.pushState({ app }, '', `#${address}`); else history.replaceState(null, '', `#${address}`);
  }
  window.scrollTo(0, 0);
  const placed = ownApps?.show(name === 'apps' ? app : '') && name === 'apps';                  // back on the card that was pressed
  if ((fromPage || wasOpen) && !placed) $(app ? 'app-name' : name).closest('.screen').querySelector(app ? '#app-name' : 'h1')?.focus({ preventScroll: true });       // the button that was pressed is gone
  placeDisplay();
  drawStopped();
  if (name === 'settings') { loadSettings(); loadUpdate(); refreshLm(); whenMay(); }
  if (name === 'apps') { refreshApps(); ownApps?.refresh(); }
  if (name === 'try') showSayings();
  if (name === 'connectors') whenConnect();
  if (name === 'things') for (const fn of whenThings) fn();
  if (typeof chat !== 'undefined') chat?.screen();
}
/** Out of an app's screen, to all apps. Where that screen was a step of its own, the browser takes it back, and the page
 *  follows: going first would lose the keyboard from the card when the browser then takes its step. */
function leaveApp() {
  if (history.state?.app) history.back(); else go('apps', true);
}
// a moment later: the browser first looks for an element by that name, and takes the keyboard off the page for it
window.addEventListener('popstate', () => setTimeout(() => go(location.hash.slice(1) || 'home', true)));
/** In a narrow window the menu is behind a button. */
function openMenu(open) { $('menu').classList.toggle('open', open); $('menu-open').setAttribute('aria-expanded', String(open)); }
$('menu-open').onclick = () => openMenu(!$('menu').classList.contains('open'));
$('menu').addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('menu').classList.contains('open')) { openMenu(false); $('menu-open').focus(); } });
for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => go(b.dataset.go, b.closest('main') !== null));

// ---- the glasses wait for something to be connected (features/connect.mjs) ----------
let wantSeen = '';
const wantLine = document.createElement('p'), wantGo = document.createElement('button');
wantLine.className = 'care small'; wantLine.id = 'wanted-top'; wantLine.hidden = true; wantLine.setAttribute('role', 'status');
const wantText = document.createElement('span'); wantGo.type = 'button'; wantGo.className = 'btn';
wantLine.append(wantText, ' ', wantGo); document.querySelector('main').prepend(wantLine);
const goToWanted = async (wanted) => { wantLine.hidden = true; if ($('connectors').hidden) go('connectors'); await whenConnect.show(wanted); };
/** Somebody is in the middle of something here: they are asked, not moved. */
const inTheMiddle = () => dirty || Boolean(document.querySelector('dialog[open]'))
  || [...document.querySelectorAll('textarea, input[type=text], input[type=password], input[type=search], input:not([type])')].some((f) => f.offsetParent && f.value && f.value !== f.defaultValue && !f.closest('#settings') && !f.dataset.prefilled);
async function lookWanted() {
  if (document.hidden || !whenConnect.wanted) return;
  const got = await whenConnect.wanted();
  if (!got.ticket || got.answered) { wantLine.hidden = true; whenConnect.unwanted?.(); return; }
  const key = `${got.ticket}/${got.tap}`;
  if (key === wantSeen) return;
  wantSeen = key;
  if (!inTheMiddle()) return goToWanted(got);
  wantText.textContent = inScreen('Your glasses are waiting for this.'); wantGo.textContent = inScreen('Go there'); wantGo.onclick = () => goToWanted(got); wantLine.hidden = false;
}
document.addEventListener('visibilitychange', () => { lookWanted().catch(() => {}); });
setInterval(() => { lookWanted().catch(() => {}); }, 3000);         // only while the page is seen

// ---- Home: one state at a time ----------------------------------------------------------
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

// The help under the download button; a problem written there is also read out, once.
function modelHelp(text, bad) {
  const el = $('get-model-help');
  if (news(el, text) && bad) $('say').textContent = text;
  el.className = `small ${bad ? 'bad' : 'soft'}`;
}

/** Where speech is turned into text, for the screens in Settings. */
function speechGoes(h) {
  const { mode, at } = h?.stt ?? {};
  return mode === 'command' ? 'Speech is turned into text by your own speech program.' : at === 'network' ? 'Speech is turned into text on another computer in your network.'
    : at && at !== 'here' ? `Speech goes over the internet to ${at}, to be turned into text.` :'Speech is always turned into text on this computer: no audio is sent.';
}
let askedHealth = false;                                       // until the first answer is in, nothing has stopped
const stood = codeStood(); let codeFor = 0;                    // how long the code has stood on Home
let shownState = '', codeOpen = false, runningBad = false, scanAgain = false, codeWaits = false;       // codeWaits: the code was opened before the glasses came
// Home while no AI is chosen: the choice of one is a press away, or open where LM Studio waits to be opened. needsAi: something asked for one.
let aiOpen = null, needsAi = false;
const trying = () => !$('home').hidden && shownState === 'try first', aiShown = () => shownState === 'try first' && (aiOpen ?? Boolean(lm?.unopened));
// A question on the glasses was answered once: kept in this browser, so a new day does not begin with "Ask your first question".
let loadingAgain = false;                                       // "Try again" on Home was pressed: LM Studio loads the model
let before = false; try { before = localStorage.getItem('canueven-asked') === '1'; } catch { /* then it is asked for once more */ }
// An Even app has opened the code: kept in this browser too, because the program knows it only until it is closed. Then nobody has to sign in at Even's site.
let came = before; try { came ||= localStorage.getItem('canueven-came') === '1'; } catch { /* then that step stands until the phone is back */ }
const howToStart = () => startAgain(pc?.platform ?? (/Win/.test(navigator.platform) ? 'win32' : /Mac/.test(navigator.platform) ? 'darwin' : 'linux'), hasShortcut());
/** On every other screen one line above the title says that CanUEven has stopped. What was typed there stays. */
function drawStopped() {
  const stopped = askedHealth && !health && $('home').hidden;
  news($('stopped'), !stopped ? '' : silent ? `CanUEven is not answering. ${FROZEN}` : `CanUEven has stopped. ${howToStart()}`); $('stopped').hidden = !stopped;
}
const using = (part) => part.contains(document.activeElement) && document.activeElement.matches('input, select, textarea');
function drawStatus() {
  if (!askedHealth) return;
  const h = health, cloud = h?.llm.cloud ? h.llm.provider : '';
  const noModel = Boolean(h && !h.llm.ok && h.llm.code === 'no model' && lm?.inUse);
  // it has models, and all of them are too big for this computer: they are tried all the same, and one that fits is offered
  const tooBig = Boolean(h?.llm.ok && !cloud && h.llm.loaded === false && !h.llm.loading && lm?.model?.tooBig && lm.suggestion);
  const getting = (noModel || tooBig) && fetching() ? `LM Studio is downloading ${lm.download.name}: ${lm.download.state === 'paused' ? 'paused in LM Studio' : progress(lm.download)}` : '';
  if (setup?.asked === 'answered' && !before) { before = true; try { localStorage.setItem('canueven-asked', '1'); } catch { /* it holds until the page is closed */ } }
  if (!came && evenAppCame(setup)) { came = true; try { localStorage.setItem('canueven-came', '1'); } catch { /* it holds until the page is closed */ } }
  const now = homeState({ health: h, pc, setup, lm, getting, shortcut: hasShortcut(), platform: pc?.platform, before, codeFor }), { state } = now;
  if (!h) now.lead = howToStart();
  if (silent) { now.title = 'CanUEven is not answering'; now.lead = FROZEN; }
  // the title is a live region: it is written only when its words change
  for (const [el, text] of [[$('headline'), now.title], [$('lead'), now.lead]]) news(el, text);
  $('lead').classList.toggle('stuck', now.stuck);

  // the parts of this state, and nothing else. What a person is typing in is not taken away under their hands
  let changedState = false;
  const parts = HOME_PARTS[state], opens = ['glasses', 'question', 'daily', 'try first'].includes(state);
  if (state !== shownState) { if (!opens) codeOpen = false; if (h?.llm.ok) { aiOpen = null; needsAi = false; } shownState = state; $('home').dataset.state = state; changedState = true; }
  if (scanAgain && !now.scan) codeOpen = false;                 // the phone has scanned it
  $('settings-held').hidden = !pc?.settingsShut;
  const glasses = glassesHere(pc, setup);
  if (!codeOpen) codeWaits = !glasses;
  else if (codeWaits && glasses && !now.scan) {                 // they came: it closes once, not when it is opened for a second phone, nor while Home asks for the scan. Who was looking at it sees the title then
    codeOpen = codeWaits = false;
    if ($('connect').contains(document.activeElement)) $('headline').focus({ preventScroll: true });       // also from the list of ways, which would keep it open
    const { top, bottom } = $('qr').getBoundingClientRect();
    if (bottom > 0 && top < innerHeight && !document.activeElement?.matches('input, select, textarea')) setTimeout(() => $('headline').scrollIntoView({ block: 'nearest' }), 60);
  }
  scanAgain = now.scan; $('scan-again').hidden = !scanAgain;
  const above = $(scanAgain ? 'scan-again' : 'works'); if ($('connect').previousElementSibling !== above) above.after($('connect'));
  for (const id of new Set(Object.values(HOME_PARTS).flat())) $(id).hidden = !(parts.includes(id) || (id === 'connect' && (now.code || (opens && codeOpen))) || (!$(id).hidden && using($(id))));
  $('where-from').hidden = !aiShown() && (Boolean(h?.llm.ok) || !using($('where-from')));
  const shut = state === 'try first' && codeOpen ? noWayIn(pc) : null;      // no code to show: why, and what can be done
  if (shut) { $('connect').hidden = true; $('cannot').hidden = shut[0] === 'no network'; }
  codeFor = stood(!$('home').hidden && !$('connect').hidden);
  news($('home-no-code'), shut?.[2] ?? ''); $('home-no-code').hidden = !shut;
  news($('home-why'), needsAi && aiShown() ? FIRST_WORDS.why : ''); $('home-why').hidden = !(needsAi && aiShown());
  tryFirst.draw({ ai: aiShown(), code: codeOpen, noCode: Boolean(shut), glasses, scan: scanAgain });
  placeDisplay();
  if (changedState) { chat?.screen(); if (!$('apps').hidden) ownApps?.refresh(); }       // the chat's line, and what Apps offers, go with the state
  // the texts from the glasses stand above what Home is about; while the phone is not there yet, below its code
  const waiting = state === 'first' || state === 'away' || now.code, card = $('desk');
  if (waiting ? card.previousElementSibling !== $('connect') : card.nextElementSibling !== $('home-glass')) { if (waiting) $('connect').after(card); else $('home-glass').before(card); }
  $('connect').classList.toggle('near', opens); $('connect').classList.toggle('gap', !opens);
  for (const b of document.querySelectorAll('.show-code')) { news(b, codeOpen ? 'Hide the code' : 'Show the code for the phone'); b.setAttribute('aria-expanded', String(codeOpen)); }
  $('scan-code').classList.toggle('next', !codeOpen);
  $('works-code').hidden = state !== 'daily' || scanAgain; $('glass-code').hidden = scanAgain;      // one button for the code
  if (now.code && !getting) $('home-wait').hidden = true;        // its ring alone would push the code down, and up again once all is ready
  news($('home-wait-text'), getting || (state === 'stopped' ? 'This screen comes back by itself.' : ''));
  if (aiShown()) { if (lm) drawWaysToAnswer(); } else if (h && lm) forgetHomeKey();
  $('fix-llm').hidden = !(h && !h.llm.ok && !cloud && h.llm.code === 'unreachable');
  $('start-lm').hidden = Boolean(lm?.refused);                    // pressing it again would be refused again: what to do stands above
  $('start-lm-help').hidden = Boolean(lm?.refused) || (/Developer/.test(now.lead) && /Developer/.test($('start-lm-help').textContent));      // the reason above has said it already
  $('fix-settings').hidden = state !== 'fault' || !h || h.llm.ok || !$('fix-llm').hidden;
  const creditAt = h && !h.llm.ok && h.llm.code === 'no credit' ? CREDIT_AT[h.llm.provider] : '', notLoaded = Boolean(h && !h.llm.ok && h.llm.code === 'not loaded'), first = Boolean(creditAt || notLoaded || loadingAgain);      // the blue button is what helps; Settings steps back
  $('add-credit').hidden = !creditAt; if (creditAt) { $('add-credit').href = creditAt; news($('add-credit'), `Add credit at ${h.llm.provider}`); }
  $('load-again').hidden = !(notLoaded || loadingAgain); if (!notLoaded && !loadingAgain) note('load-again-note', '');
  $('fix-first').hidden = !first; $('fix-open').className = first ? 'text' : 'btn next';
  // LM Studio has no chat model: one that suits this computer is a button away
  const offer = (noModel || tooBig) && !fetching() ? lm.suggestion : null;
  $('fix-model').hidden = !offer;
  if (offer) {
    const words = offerWords();
    news($('get-model'), words.button); news($('get-smaller'), words.smaller);
    $('get-smaller-row').hidden = !words.smaller;
    const help = (lmErrorFor === 'model' && lmError) || words.low
      || `A good fit for this computer's ${lm.memoryGb} GB of memory. LM Studio downloads it, and CanUEven loads it by itself.`;
    modelHelp(help, Boolean(words.low) || help === lmError);
  }
  const closed = shut?.[0] ?? state;
  for (const [id, of] of [['local-only', 'blocked'], ['no-safe-way', 'no safe way']]) $(id).hidden = closed !== of;
  $('cannot-settings').hidden = closed !== 'no safe way';
  $('sign-in').hidden = came || !setup;
  $('new-here').hidden = setup?.met !== false || !pc?.targets?.length;
  if (settings) drawHearing();
  news($('home-hearing').lastElementChild, now.hearing); $('home-hearing').hidden = $('hearing-line').hidden = !now.hearing;
  drawFacts(state, Boolean(now.hearing)); asNext('home-want', 'home-build-go');
  if (state === 'glasses' || state === 'question') drawGlass();
  drawShortcut(state === 'daily');
  if (h) drawHomeApps();
  drawPrivacy(state);
  drawStopped();
}
/** "Everything works": what is running, one fact a line. In a fault it is the rest that works. */
function drawFacts(state, said) {
  const all = homeFacts({ health, pc, setup, said }), bad = all.filter(([, , ok]) => !ok), fault = state !== 'daily', shown = fault && bad.length < 2 ? all.filter(([, , ok]) => ok) : all;
  news($('running-name'), !fault && !bad.length ? 'Everything works' : fault && bad.length < 2 ? 'Everything else works' : 'What is running');
  const more = !fault && bad.length > (scanAgain ? 1 : 0);                                  // the old code is said at the top
  if (more && !runningBad) $('running').open = true;                                        // something turned bad: it is in sight by itself, once
  runningBad = more;
  if (fault && !shown.length) $('works').hidden = true;
  const key = JSON.stringify(shown);
  if (wrote.get($('facts')) === key) return;
  wrote.set($('facts'), key);
  $('facts').replaceChildren(...shown.flatMap(([name, text, ok]) => [el('dt', '', name), el('dd', ok ? '' : 'bad', text)]));
}
/** The first screen of the glasses, painted by the code that paints it there. */
let glassShown = '';
function drawGlass() {
  const lang = pageLanguage(), kind = health?.workIq?.on ? 2 : health?.llm.cloud ? 1 : 0, key = `${lang} ${kind}`;
  if (glassShown !== key && paintOn($('home-lens'), firstPicture({ lang, kind, words: '' }), { asSeen: true })) glassShown = key;
}
/** Private or not: in a few words, and pressed, all of it. Nothing is said while no AI is chosen. */
function drawPrivacy(state, h = health) {
  const box = $('privacy'), goes = privacyOf(h, pc?.wishesTo, inScreen);
  $('speech-goes').textContent = speechGoes(h); $('speech-goes').hidden = !h || / no audio is sent\.$/.test(speechGoes(h));      // as usual: said where a cloud service is chosen
  box.hidden = state === 'try first' && !pc?.wishesTo;
  box.classList.toggle('away', Boolean(goes.kind)); box.classList.toggle('soft', !goes.kind);
  news($('privacy-short'), inFewWords(h, privacyOf(h, pc?.wishesTo)));
  if ($('privacy-all').textContent !== goes.text) $('privacy-all').textContent = goes.text;
}
for (const b of document.querySelectorAll('.show-code')) {
  b.onclick = () => { codeOpen = !codeOpen; drawStatus(); if (codeOpen) $('connect').querySelector('.code').scrollIntoView({ block: 'center' }); };
}
const tryFirst = makeTryFirst({ $, run: tryThis,
  open(what) {                                                  // one of the two at a time
    needsAi = false;
    if (what === 'ai') { aiOpen = !aiShown(); if (aiOpen) codeOpen = false; } else { codeOpen = !codeOpen; if (codeOpen) aiOpen = false; }
    drawStatus();
    const now = what === 'ai' ? aiOpen && 'where-from' : codeOpen && (!$('connect').hidden ? 'connect' : $('cannot').hidden ? 'home-no-code' : 'cannot');
    chat?.screen();                                             // the foot of the page changes its height first
    if (now) setTimeout(() => $(now).scrollIntoView({ block: 'nearest' }), 60);
  } });
/** Something was asked that only an AI can answer: the choice of one comes forward, and says why. */
/** A sentence was done without an AI: that one is needed is not said any more, and the choice that came with it closes. */
function worked() { tryFirst.worked(); if (needsAi) { needsAi = false; aiOpen = null; drawStatus(); chat?.screen(); } }
$('hearing-why').onclick = () => { $('home-hearing').scrollIntoView({ block: 'center' }); $('home-hearing').firstElementChild.focus({ preventScroll: true }); };
function askForAi() { needsAi = true; aiOpen = true; codeOpen = false; drawStatus(); chat?.screen(); setTimeout(() => { if (trying()) $('home-why').scrollIntoView({ block: 'center' }); }, 60); }
// "Open Home", under the display of Try it: when it was an AI that was missing, Home opens at the choice
$('try-home').querySelector('button')?.addEventListener('click', () => { if (health?.llm.none) setTimeout(askForAi); });

// A wish for an app, and how some look: shown once this computer is ready.
const SHOW = ['two-hour-plan', 'next-meeting', 'work-bars'];
let homeApps = '';
function drawHomeApps() {
  const lang = pageLanguage();
  if ($('home-build').hidden || homeApps === lang || !ownApps) return;
  homeApps = lang;
  ownApps.pictures(SHOW).then((some) => {
    if (homeApps !== lang) return;                              // another language was chosen meanwhile
    $('home-apps').replaceChildren(...some.map(({ name, open, person, canvas, paint }) => {
      const li = el('li', 'card'), b = el('button'), title = el('span', 'title');
      b.type = 'button'; b.setAttribute('aria-label', `${inScreen('Try {n} on this computer', { n: name })}${person ? `${lang === 'en' ? ', ' : '，'}${inScreen('Example')}` : ''}`); b.translate = false;
      title.append(el('b', '', name), ...(person ? [el('small', 'small soft', inScreen('Example'))] : []));
      b.append(canvas, title); b.onclick = () => tryThis(open);
      li.append(b); setTimeout(paint);
      return li;
    }));
  }).catch(() => { homeApps = ''; });
}
/** Words in a field: its button becomes the next step. */
const asNext = (id, button) => $(button).classList.toggle('next', Boolean($(id).value.trim()) && (id !== 'home-want' || shownState === 'daily'));      // where something is wrong, that comes first
$('home-want').oninput = () => asNext('home-want', 'home-build-go');
function buildFromHome() {
  const text = $('home-want').value.trim();
  if (!text) { $('home-want').focus(); return; }
  if (!ownApps) return;
  const own = $('app-want').value.trim();
  go('apps', true);
  if (own && own !== text) { note('app-note', t('What you wrote here before is still in the field, so nothing is being built yet. Your new wish is still on Home.')); return; }
  $('home-want').value = ''; asNext('home-want', 'home-build-go');
  ownApps.build(text);
}
$('home-build-go').onclick = buildFromHome;
$('home-want').onkeydown = (e) => { if (typedEnter(e)) buildFromHome(); };
// ---- Home: where the answers come from ----
const CANNOT = { intel: 'LM Studio does not run on a Mac with an Intel chip. Use Claude or ChatGPT with your own key.', macos: 'LM Studio needs macOS 14 or newer. Use Claude or ChatGPT with your own key.', small: 'This computer has too little memory to run a model itself. Use Claude or ChatGPT with your own key.' };
function drawWaysToAnswer() {
  const cannot = lm.get?.can === false, open = !cannot && Boolean(lm.unopened), url = cannot || open ? '' : lm.get?.url ?? '';
  $('lm-cannot').hidden = !cannot;
  if (cannot) news($('lm-cannot'), CANNOT[lm.get.why] ?? '');
  $('lm-about').hidden = cannot || open; $('lm-unopened').hidden = $('lm-opened').hidden = !open; $('lm-steps').hidden = cannot || open || Boolean(url);
  $('lm-direct').hidden = !url;
  if (url && $('lm-get').href !== url) $('lm-get').href = url;
  // the way that works comes first, also for the keyboard and a screen reader
  const first = $(cannot ? 'way-key' : 'way-local'), ways = first.parentElement;
  if (ways.firstElementChild !== first) ways.append($(cannot ? 'way-local' : 'way-key'));
  const workIq = Boolean(health?.workIq?.on);                  // company information: no key is asked for next to it
  $('home-key-box').hidden = workIq;
  $('use-cloud-line').hidden = !(workIq || unknownKey());      // without the field, or with a key of another kind, the way on is through Settings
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
const COPILOT_GOES = ['With this choice, questions for the AI and its answers go to GitHub over the internet, and from there to the company that made the model: OpenAI, Anthropic, Google or xAI.', 'Claude models may run at Amazon or Google.',
  "They use your Copilot allowance, or your company's. Beyond it, GitHub may charge more.", 'GitHub does not say clearly how long it keeps them. At work, ask IT first.'];
/** What choosing a company means, sentence by sentence: on Home and in Settings. */
const cloudWarning = (company) => [company === 'GitHub' ? COPILOT_GOES : `With this choice, questions for the AI and its answers go to ${company} over the internet, and ${company} charges your account for each one.`,
  'Your papers never do, and your calendar and to-dos do not, unless you allow it under Connectors.', "Don't use it for company or confidential information unless that is approved.", speechGoes(health)];
/** Whose key is this? Anthropic's begin with sk-ant-, OpenAI's with sk-. '': neither. */
const whoseKey = (key) => (key.startsWith('sk-ant-') ? 'anthropic' : key.startsWith('sk-') ? 'openai' : '');
/** Something in the field that is neither company's key, nor the start of one. */
function unknownKey() { const key = $('home-key').value.trim(); return !key.startsWith('sk-') && !'sk-'.startsWith(key); }
let homeKeyBusy = false;
const homeKey = () => $('home-key').value.trim();
function drawHomeKey() {
  const p = whoseKey(homeKey());
  const some = homeKey() !== '', may = !homeKeyBusy && Boolean(p);
  const opening = Boolean(p) && $('home-key-part').hidden;
  $('home-key-part').hidden = !p;
  $('home-key-help').hidden = $('home-key-make').hidden = Boolean(p);       // there is a key now: how to get one is read
  $('use-cloud-line').hidden = !(health?.workIq?.on || unknownKey());
  $('home-key').readOnly = homeKeyBusy;
  // one blue button: with something in the field it is this way, and the other one steps back
  $('lm-get').classList.toggle('next', !some || !p);
  $('home-key-use').classList.toggle('next', may); $('home-key-use').setAttribute('aria-disabled', String(!may));
  if (!p) return;
  // the screen before the company says the rest (panel/leaving.js): here one line stays
  const said = [cloudWarning(SERVICES[p].company)[2]], warn = $('home-key-warn');
  if (wrote.get(warn) !== said.join(' ')) { wrote.set(warn, said.join(' ')); warn.replaceChildren(...said.map((s) => `${s} `)); }
  news($('home-key-use'), p === 'anthropic' ? 'Use Claude' : 'Use ChatGPT');
  if (opening) $('home-key-use').scrollIntoView?.({ block: 'nearest' });    // its button came below the window
}
/** The key is not left lying in the page: gone once it is saved, and when the screen is left. */
function forgetHomeKey() {
  if (!$('home-key').value) return;
  $('home-key').value = '';
  if (!homeKeyBusy) note('home-key-note', '');
  drawHomeKey();
}
addEventListener('pagehide', forgetHomeKey);
for (const p of ['anthropic', 'openai']) $(`keys-${p}`).href = KEYS_AT[p];
$('home-key').oninput = () => {
  const key = homeKey();
  const stray = /[^\x00-\x7e]/.test(key);                     // a curly quote from a chat, say: before the key it hides whose it is
  note('home-key-note', stray ? 'That key has a character in it that no key has, often a quote mark from a chat or a document. Copy it again.'
    : /^github_pat_/.test(key) ? 'This is a key for GitHub Copilot. Open Settings and choose GitHub Copilot there.'
    : whoseKey(key) || 'sk-'.startsWith(key) ? '' : 'CanUEven does not recognise this key. Check that all of it was copied, or choose the service in Settings.', 'bad');
  drawHomeKey();
};
$('home-key').onkeydown = (e) => { if (typedEnter(e) && whoseKey(homeKey())) $('home-key-use').click(); };   // else what is wrong stands under the field
$('home-key-use').onclick = async () => {
  const key = homeKey(), p = whoseKey(key);
  if (!p || homeKeyBusy) return;
  homeKeyBusy = true; drawHomeKey();
  try {
    const answer = await askToLeave(p, { check: () => post('settings/models', { provider: p, apiKey: key }) });
    if (answer === null) return;
    if (!answer) { homeKeyBusy = false; drawHomeKey(); $('home-key-use').focus(); return; }
    note('home-key-note', `Checking with ${SERVICES[p].company}...`);
    settings = await post('settings', { provider: p, model: '', apiKey: key, cloudOk: true });
    forgetHomeKey(); note('home-key-note', '');
    chat?.screen();                                            // it asks the computer again which AI answers
    // something typed in Settings and not saved yet stays there; only the choice of the service is the new one
    if (dirty) { form.elements.provider.value = settings.provider; drawProviderPart(); asSaved = ''; changed(); } else drawSettings();   // what is saved is another now: only Save or Undo ends the open change
    await Promise.all([refreshHealth(), refreshPc(), refreshLm()]);
    if (!$('home').hidden) $('headline').focus({ preventScroll: true });   // the button that had the keyboard is gone
  } catch (e) { note('home-key-note', e.message, 'bad'); $('home-key-use').scrollIntoView?.({ block: 'nearest' }); }
  homeKeyBusy = false; drawHomeKey();
};
/** Settings, with the part for a key of one's own open. Nothing is changed before Save. */
$('use-cloud').onclick = async () => {
  go('settings', true);
  await loadSettings();
  if (!SERVICES[chosen()]) { form.elements.provider.value = 'anthropic'; drawProviderPart(); drawLm(); changed(); }
  form.elements.provider[2].scrollIntoView({ block: 'center' });
  document.querySelector('[name=provider]:checked').focus({ preventScroll: true });
};

/** The screen before the AI goes to a company (panel/leaving.js). more: local, from, builds, info, check. */
async function askToLeave(to, more = {}) {
  const { leaving } = await import('./panel/leaving.js');
  return leaving({ to, language: pageLanguage(), get: (route) => call(route), post: (route, data) => posted(route, data), forgotten: () => { wipeDisplay(); chat?.wipe?.(); },
    local: !health?.llm?.cloud && (!settings?.provider || settings.provider === 'lmstudio'), ...(SERVICES[settings?.provider] ? { from: settings.provider } : {}), ...more,
    ...(health?.llm?.none && !SERVICES[more.from] ? { from: '' } : {}),      // no LM Studio here, or never opened: there is none to stay with
    ...(more.check ? { check: () => more.check().catch((e) => { throw new Error(inScreen(e.message)); }) } : {}) });      // that screen is not put into Chinese by itself
}
/** One that the settings file chose, so no button was pressed for it: said once, with the way back. */
async function toldAlready() {
  const { untold } = await call('holding');
  if (!untold) return;
  const answer = await askToLeave(untold.to, { info: true, local: true, from: 'lmstudio', builds: untold.builds });
  if (!answer) return;                                         // closed, or the screen is there already
  if (answer === 'back') { settings = await post('settings', untold.builds ? { build: { provider: '' } } : { provider: 'lmstudio' }); drawSettings(); await refreshHealth(); }
  else await posted('holding/told', { to: untold.to });
}
let silent = false;                                            // it takes the question and says nothing: frozen, not closed
const FROZEN = 'Look at its start window. If text is marked there, press Enter in it. If nothing changes, close that window and double-click the start file again.';
async function refreshHealth() {
  const patience = AbortSignal.timeout(45000);
  try {
    if (!askedHealth) {
      // the first look: a slow or silent LM Studio is not waited for before what is known without it is shown
      const soon = await call('health?quick=1', { signal: patience }).catch(() => null);
      if ((soon?.llm?.checking || soon?.stt?.checking) && !askedHealth) {
        // the title says what is being waited for, and nothing about how it is: that is not known yet
        if (soon.llm.checking) news($('headline'), soon.llm.cloud ? `Checking with ${soon.llm.provider}...` : 'Looking for LM Studio...');
        if (pc) drawPrivacy(null, soon);                             // not before it is known whether app wishes go to a company
        health = await call('health', { signal: patience });
      } else health = soon?.llm ? soon : await call('health', { signal: patience });
    } else health = await call('health', { signal: patience });
    if (health.llm && globalThis.document?.documentElement?.dataset) document.documentElement.dataset.shownAi = health.llm.cloud ? health.llm.provider : 'here';
    if (health.workIqAt && !health.workIq?.on && health.workIqAt > cleanSince) emptyFields(true);
  } catch {
    // busy, not frozen (a long load of the speech model): what needs no waiting is still answered, and the screen stays
    if (patience.aborted && await call('update', { signal: AbortSignal.timeout(5000) }).then(() => true, () => false)) return;
    health = null;
  }
  if (!health?.llm) health = null;
  silent = !health && patience.aborted;
  askedHealth = true;
  if (health && away) backAgain();
  if (!$('try').hidden) showSayings();                          // Work IQ or the language may have changed
  if (health && !health.llm.cloud && (!health.llm.ok || health.llm.loaded === false || !$('settings').hidden)) {
    // the first time, what is known is shown now: a silent LM Studio takes seconds to answer the second question.
    // Not where there is no server at all: the screen may then offer a choice instead, and knows that only afterwards
    if (!lm && health.llm.code !== 'unreachable') drawStatus();
    await refreshLm();
  } else drawStatus();
}

/** CanUEven was away and is back: what was written about that is no longer so, and the open screen is read again. */
function backAgain() {
  away = false; betterTrouble = '';
  for (const el of document.querySelectorAll('main p, main span, main div, main pre')) {
    if (el.children.length || !/^CanUEven (has stopped\.|已经?停止)/.test(el.textContent)) continue;
    wrote.delete(el);
    const back = 'CanUEven is running again. If something did not work, try it once more.';
    if (el.id === 'lens') shows.tells(inScreen(back)); else el.textContent = back;          // the display is painted, and is not put into Chinese by itself
  }
  if (!$('settings').hidden) { loadSettings(); loadUpdate(); whenMay(); }
  if (!$('apps').hidden) refreshApps();
  if (!$('connectors').hidden) whenConnect();
  if (!$('things').hidden) for (const fn of whenThings) fn();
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
  $('lm-server-fix').hidden = lm.server || lm.missing || lm.unopened || lm.refused;
  $('lm-start').disabled = busy;
  // the token: only when LM Studio asks for one, or Work IQ needs one
  $('lm-key').hidden = !lm.server || lm.token === 'accepted' || (lm.token === 'none' && !viaLm);
  if (lm.token === 'none') check('lm-key', '', 'Work IQ through LM Studio needs one: switch on Require Authentication in LM Studio first.');
  else if (lm.token === 'refused') check('lm-key', 'bad', 'LM Studio does not accept the saved token. Paste a new one below, or switch Require Authentication off there.');
  else check('lm-key', 'bad', 'LM Studio asks for a token, because Require Authentication is on there. Paste one below, or switch that off in LM Studio.');
  // the model
  const m = lm.model, d = lm.download;
  let state = '', text = '', button = '';
  if (!lm.server || lm.token === 'needed' || lm.token === 'refused') text = '';      // not known yet, and the row above says what to do
  else if (fetching()) { state = 'busy'; text = `LM Studio is downloading ${d.name}: ${d.state === 'paused' ? 'paused in LM Studio' : progress(d)}. It is loaded by itself when it is here.`; }
  else if (lmDoing === 'load' || lm.loading) { state = 'busy'; text = m?.name ? `LM Studio is loading ${m.name}, which can take a minute...` : 'LM Studio is loading it, which can take a minute...'; }
  else if (lm.code === 'no model' && lm.suggestion) {
    const words = offerWords(false);
    state = 'bad'; button = words.button;
    text = d?.error || words.low || `LM Studio has no chat model yet. ${lm.suggestion.name} is a good fit for this computer's ${lm.memoryGb} GB of memory.`;
  } else if (!m) { state = 'bad'; text = lm.problem; }
  else if (m.loaded !== true) { text = `${m.name} is not loaded yet. It loads at your next question.`; button = 'Load it now'; }
  else if (m.context && m.context < Math.min(lm.wantedContext, m.maxContext || lm.wantedContext)) { text = 'It has room for questions, not for building apps.'; button = 'Load it again with more room'; }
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
  if (rows) $('model-help').hidden = true;                     // the row says why the list is empty, and what to do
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
  const ways = pc?.targets ?? [], key = JSON.stringify([ways, pc?.codeAt]);     // codeAt: a phone used the code, and the next one is another
  if (key === waysKey) return;
  const pick = $('way');
  waysKey = key;
  pick.innerHTML = '';
  ways.forEach((w, i) => pick.add(new Option(w.label, i)));
  // the connection the person chose, wherever it stands in the list now; if none was chosen or it is gone, the likeliest
  pick.value = String(Math.max(0, ways.findIndex((w) => wayOf(w) === chosenWay)));
  $('qr').hidden = !ways.length;
  $('way-row').hidden = ways.length < 2;
  drawCode();
}
/** The squares fill the column from edge to edge, and the four squares of white around them lie outside it (qrSvg in lib.mjs). */
function codeFits(img) {
  const squares = img.naturalWidth / 10 - 8;
  if (squares > 0) Object.assign(img.style, { width: `${100 + 800 / squares}%`, margin: `${-400 / squares}%` });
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
  $('qr').onload = (e) => codeFits(e.target);
  $('qr').src = `qr.svg?t=${$('way').value}&v=${encodeURIComponent(way.label)}&n=${pc.codeAt ?? 0}`;
  $('step1').textContent = way.step;
}
$('way').onchange = () => { const way = pc?.targets?.[$('way').value]; chosenWay = way ? wayOf(way) : ''; drawCode(); };

async function refreshPc() {
  try { const now = await call('pc'); if (!now.version) return; const far = await call('pc/setup'); pc = now; setup = far; } catch { return; }      // both at once: with one of them a step too few would be shown
  $('sim').disabled = !pc.simulator.available;
  if (!pc.simulator.available) note('sim-note', 'The simulator is not installed for this kind of computer.', 'bad', true);
  drawWays();
  drawStatus();
  drawNoWay();
  news($('phone-way'), phoneWay(pc));
}

$('start-lm').onclick = async () => {
  const b = $('start-lm');
  if (b.getAttribute('aria-disabled') === 'true') return;
  b.setAttribute('aria-disabled', 'true'); b.replaceChildren(el('span', 'spin'), 'Starting...');
  try {
    const r = await post('start-lm-studio');
    if (!r.running) await refreshLm();                         // the bridge keeps the reason: the lead goes on showing it
    else await refreshHealth();
    if (!r.running && !$('home').hidden) $('say').textContent = $('lead').textContent;
  } catch (e) { news($('start-lm-help'), e.message); $('say').textContent = e.message; }
  b.setAttribute('aria-disabled', 'false'); b.textContent = "Start LM Studio's server";
  if (b.closest('[hidden]') && document.activeElement === document.body) $('headline').focus({ preventScroll: true });   // it worked, and the button is gone
};
$('load-again').onclick = async () => {
  const b = $('load-again');
  if (loadingAgain || lmDoing) return;
  loadingAgain = true; note('load-again-note', '');
  b.setAttribute('aria-disabled', 'true'); b.replaceChildren(el('span', 'spin'), 'Loading the model...'); $('say').textContent = 'Loading the model...';
  await lmStep('load', 'lmstudio/reload', 'model');
  loadingAgain = false; b.setAttribute('aria-disabled', 'false'); b.textContent = 'Try again';
  drawStatus();
  if (health?.llm.code === 'not loaded') { note('load-again-note', 'It did not load this time either. Choose another model in Settings.', 'bad'); if (document.activeElement === document.body && !$('home').hidden) b.focus(); }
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
const lens = (text) => { $('lens-picture').hidden = true; $('lens').parentElement.classList.remove('drawn', 'empty'); mirror($('lens'), text);
  $('lens').classList.remove('long'); if ($('lens').scrollHeight > $('lens').clientHeight) $('lens').classList.add('long'); };   // smaller letters before it has to scroll

// The sentences to press, and the tools (a timer, a list, a quiz) on the display:
// both in panel/look.js. If that file fails, a tool is shown as the plain text it comes with.
let look = null, looking = null;
/** The conversation was deleted: its answer goes from the display too, also one that is still on its way. */
let wipes = 0;
function wipeDisplay() { wipes += 1; after = []; if (look) look.wipe(); else lens(''); }
let after = [];                                                // the sentences pressed on Home while the one before is being answered
let looks = false;                                             // it is being looked up which app a pressed sentence made: the next press waits its turn
async function tryThis(wish) {
  chat?.rest?.();
  if ((busy || looks) && trying()) { if (after.at(-1) !== wish) after.push(wish); return; }      // in the order they were pressed
  // without an AI a wish is made at once: the same wish again opens the app it made, and builds no second one
  const mine = wipes, here = inSight();
  looks = true;
  const text = (health?.llm.none && await ownApps?.madeFrom(wish).catch(() => '')) || wish;
  looks = false;
  if (mine !== wipes) { const next = after.shift(); return next && tryThis(next); }      // the conversation was forgotten during that look: this sentence too, not one pressed since
  if (!here) go('try', true);                              // a sentence on Try it itself is answered in place: nothing moves; whoever has gone on during that look is not fetched back
  if (!busy) look?.away();                                      // an example is a question, also while an app waits for words
  $('q').value = text;
  if (busy && trying()) after.unshift(wish);                    // something was typed during that look: this one is next
  else if (busy) note('try-note', 'The question before it is still being answered. Press Ask when it is done.'); else askTyped();
}
const lookFile = () => (looking ??= import('./panel/look.js').then((m) => (look = m.makeLook({
  $, draw: lens, say: (text) => { $('say').textContent = text; }, busy: () => busy, call, post,
  tryIt: tryThis, go: (name) => go(name, true), settled: (id) => chat?.settled?.(id),
  rings: (rings, seen, starts) => chat?.news({ rings, seen, starts }),
  type: () => { const line = $('chat')?.querySelector('textarea, input'); if (line && !$('q').getClientRects().length) line.focus({ preventScroll: true }); else $('q').focus(); },
  build(text, examples) {                                       // what the person was writing there is not overwritten
    const want = $('app-want'), own = want.value.trim() && !examples.includes(want.value);
    go('apps', true);
    if (own) note('app-note', t('Your own description is still here, so the example was not filled in.')); else want.value = text;
    want.focus();
  },
}))));
// Under 800 wide the line one types in is at the foot: there the sentences stand first and the display under them.
// The page itself is put in that order, so that Tab goes the way one reads.
const narrow = globalThis.matchMedia?.('(max-width: 800px)');
function placeTry() {
  const stage = $('try-stage'), said = $('said-first'), glasses = $('glasses');
  if (!narrow || glasses.closest('.screen')?.id !== 'try') return;   // the display is with an app just now
  if (narrow.matches) stage.append(said, glasses); else stage.append(glasses, said);
}
narrow?.addEventListener?.('change', placeTry);
placeTry();
/** Where the display stands: on Home while no AI is chosen, else on Try it. An app's own screen keeps it (playOnScreen). */
function placeDisplay() {
  const glasses = $('glasses'), at = glasses.closest('.screen')?.id;
  if (trying()) { if (at === 'try') { $('home-stage').append(glasses); note('try-note', ''); $('try-home').hidden = true; } } else if (at === 'home') { $('try-stage').prepend(glasses); placeTry(); }
}
/** Is the display on the screen that is open? */
const inSight = () => !$('try').hidden || trying();
/** All of the display, its buttons and its note come above the chat, once the chat has grown to its height. */
const seeTry = () => { if (innerWidth <= 800 || trying()) setTimeout(() => { if (inSight()) $('glasses').scrollIntoView({ block: 'nearest' }); }, 150); };
const showSayings = () => lookFile().then((l) => l.sayings(health)).catch(() => {});
lookFile().catch(() => lens(inScreen('The answer appears here.')));                                       // it also keeps the keyboard and a screen reader in their place
// The question on the display: painted as the glasses show it (panel/look.js), or its plain words without that file.
const shows = {
  thinks: (q, whole, thinking) => (look ? look.thinks(q, whole, thinking) : lens(whole)),
  writes: (q, answer) => { const whole = `Q: ${q}\n\n${answer}`; if (look) look.writes(q, whole, answer); else lens(whole); },
  answers: (q, answer, lang) => { const whole = `Q: ${q}\n\n${answer}`; if (look) look.answers(q, whole, answer, lang); else lens(whole); },
  tells: (text) => (look ? look.tells(text) : lens(text)),
};
const openTool = (r) => lookFile().then((l) => l.answer(r)).then((shown) => { seeTry(); return shown; }).catch(() => false);
const held = () => lookFile().then((l) => l.held()).catch(() => null);

// A question is answered piece by piece as the model writes it.
const STOPPED = 'CanUEven has stopped. Double-click the start file again and leave its window open.';
async function ask(text, onEvent) {
  let r;
  try {
    // as the phone does: what is on the display, and whether the time is written with twelve hours here
    const asking = look ? { 'X-Tools': btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(look.asking)))) } : {};
    // which AI this page says is answering: compared before words go to a company (server.mjs)
    const shown = globalThis.document?.documentElement.dataset.shownAi;
    if (shown) asking['X-CanUEven-Shown'] = shown;
    r = await fetch('ask-text?stream=live', { method: 'POST', headers: { 'Content-Type': 'application/json', ...asking }, body: JSON.stringify({ text }) });
  } catch { throw new Error(STOPPED); }
  if (!(r.headers.get('content-type') || '').includes('ndjson')) {
    const body = await r.json().catch(() => ({}));
    if (!r.ok || body.error) throw Object.assign(new Error(body.error || `Something went wrong (code ${r.status}). Close this page and use the one the start file opens.`), { noAi: body.noAi });
    if (!('reply' in body)) throw new Error("CanUEven has stopped. Double-click the start file again and leave its window open.");
    return body;
  }
  const reader = r.body.getReader(), decoder = new TextDecoder();
  let rest = '', done = null;
  for (;;) {
    const part = await reader.read().catch(() => { throw new Error(STOPPED); });                   // closed in the middle of an answer
    const lines = (rest + (part.done ? '\n' : decoder.decode(part.value, { stream: true }))).split('\n');
    rest = lines.pop();
    for (const line of lines) {
      if (!line.trim()) continue;
      let ev; try { ev = JSON.parse(line); } catch { continue; }
      if (ev.error) throw Object.assign(new Error(ev.error), { noAi: ev.noAi });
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
  if (took !== null) { if (took) { $('q').value = ''; asNext('q', 'ask'); } note('try-note', took ? '' : 'Wait a moment, then try again.'); return; }
  $('try-home').hidden = true;
  busy = true; $('ask').setAttribute('aria-disabled', 'true'); $('ask').classList.remove('next');
  note('try-note', '');
  // a screen reader waits for the whole answer rather than reading every streamed piece
  $('lens').setAttribute('aria-busy', 'true');
  look?.away();
  shows.thinks(text, inScreen('Thinking'));
  const mine = wipes;
  try {
    const r = await ask(text, (ev) => {
      if (mine !== wipes) return;
      if (ev.thinking) shows.thinks(text, `${inScreen('Thinking')}\n${ev.thinking.slice(-330)}`, ev.thinking);
      else if (ev.answer) shows.writes(text, ev.answer);
    });
    if (mine === wipes && !await openTool(r)) shows.answers(text, [r.reply, r.under].filter(Boolean).join('\n\n'), r.lang);
    note('try-note', '');
    if (health?.llm.none && r.tool?.kind === 'builder' && r.tool.do === 'unbuilt') askForAi();      // an app that a model has to build
    else worked();
    $('ask').classList.toggle('next', Boolean($('q').value.trim()) && $('q').value.trim() !== text);      // other words were put there meanwhile
    if (document.activeElement === $('q')) $('q').select(); else if ($('q').value.trim() === text) $('q').value = '';      // answered: the field is free for the next one
    if (!trying() && r.tool?.kind === 'list' && ['start', 'add'].includes(r.tool.do)) note('try-note', 'Only on this page, while it is open. For the glasses, say it there.');
  } catch (e) {
    const none = Boolean(health?.llm.none) && (e.noAi || [health.llm.error, ...Object.values(health.llm.none)].includes(e.message));
    if (mine === wipes) shows.tells(inScreen(e.message));
    if (none) askForAi();                                        // on Home the choice stands under the display; from Try it Home is a press away
    if (!trying()) { note('try-note', none ? 'That needs an AI. Home has the choice.' : 'That did not work. Home shows what is not ready.', none ? '' : 'bad'); $('try-home').hidden = false; }
  }
  finally { $('lens').setAttribute('aria-busy', 'false'); }
  busy = false; $('ask').setAttribute('aria-disabled', 'false');
  seeTry();
  refreshHealth();
  const next = after.shift(); if (!trying()) after = []; else if (next) tryThis(next);      // whoever has gone to another screen is not fetched back
}
$('ask').onclick = () => ($('q').value.trim() ? askTyped() : $('q').focus());
$('q').oninput = () => asNext('q', 'ask');
// The Enter that picks characters in a Chinese (or other) input method is not a send:
// browsers mark it isComposing, and Safari sends it with keyCode 229 just after.
const typedEnter = (e) => e.key === 'Enter' && !e.isComposing && e.keyCode !== 229;
$('q').onkeydown = (e) => { if (typedEnter(e)) askTyped(); };

$('sim').onclick = async () => {
  $('sim').disabled = true;
  try {
    const r = await post('simulator');
    $('sim-help').hidden = false;                               // what to press in its window: said once it is there
    note('sim-note', r.already ? 'The simulator is already open. Look for its window.' : 'The simulator is opening in its own window.', 'good');
  } catch (e) { note('sim-note', e.message, 'bad'); }
  await sleep(1500);
  $('sim').disabled = false;
};

// ---- Apps: small apps and games the AI builds ---------------------------------------
let apps = [], openApp = null, frame = null, watching = '', lastError = '';
let appsOut = false;                                            // the computer did not answer the last time the list was asked for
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

/** A wish from before an AI was chosen, and one that builds is there now. */
const canNow = (a) => a.state === 'failed' && Boolean(a.unchosen) && ownApps?.ai() === 'there';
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
  if (a.state === 'failed') return [canNow(a) ? t('There is an AI now, so this can be built.') : t('Could not be built. ') + t(a.error ?? ''), ownApps?.sentTo(a.stays)].filter(Boolean).join(pageLanguage() === 'en' ? ' ' : '');
  if (a.error) return t('The change did not work, so the app is as it was. ') + t(a.error);
  if (a.broken) return t(a.about);                 // its files are damaged or held by another program (apps.mjs)
  const stays = a.stays ? ` ${t('Only a model on this computer changes it, because it may hold company words from Work IQ.')}` : '';
  const by = a.model ? ` ${t('Built by {m}.', { m: a.model })}` : '';
  return `${a.name.toLowerCase() === a.request.toLowerCase() ? '' : `"${a.request}".`}${by}${stays}`.trim();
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
  $('page-apps').hidden = !apps.length;                        // the line is there only when there is something under it
  const head = apps.length && $('came-head');
  if (head?.style) { head.className = ''; head.style.marginBottom = '24px'; }   // what came with CanUEven is told apart from them
  const open = openApp && apps.find((a) => a.id === openApp.id);
  $('player-undo-row').hidden = !(open?.canUndo && open.state === 'ready');
  // one change at a time: the next one can be asked for when this one is done
  $('app-change-go').disabled = $('player-fix').disabled = open?.state === 'changing';
  if (askingDelete && !apps.some((a) => a.id === askingDelete && a.state === 'ready')) askingDelete = '';
  // The rows and their buttons are rebuilt only when these change. The counters the bridge sends
  // move on every few seconds while a build runs, so they are not part of it.
  const key = JSON.stringify([t('Open'), apps.map((a) => [a.id, a.name, a.state, Boolean(a.error), canNow(a), Boolean(a.broken && a.canUndo)]), openApp?.id ?? '', askingDelete]);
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
    const detail = el('span', `detail${a.error && !canNow(a) ? ' bad' : ''}${a.state === 'building' || a.state === 'changing' ? ' busy' : ''}`, texts[i]);
    appDetails.push(detail);
    const buttons = el('div', 'row-buttons');
    const button = (label, kind, act, run) => {
      const b = el('button', kind, label);
      b.type = 'button'; b.dataset.app = a.id; b.dataset.act = act; b.onclick = run; buttons.append(b);
    };
    if (asking) {
      // a screen reader hears the question when the keyboard lands on "Keep it"
      buttons.setAttribute('role', 'group'); buttons.setAttribute('aria-label', t('Delete "{n}" for good? It can\'t be brought back.', { n: a.name }));
      button(t('Delete'), 'btn', 'delete-yes', () => removeApp(a));
      button(t('Keep it'), 'btn', 'keep', () => { askingDelete = ''; drawApps(); appButton(a.id, 'delete')?.focus(); });
    } else {
      if (a.broken && a.canUndo) button(t('Bring back the version before'), 'btn', 'back', () => bringBack(a));
      if (!a.broken && (a.state === 'ready' || a.state === 'changing')) button(t(openApp?.id === a.id ? 'Open again' : 'Open'), 'btn', 'open', () => showApp(a.id));
      if (a.state === 'failed') button(t(canNow(a) ? 'Build it' : 'Try again'), 'btn', 'retry', () => build(a.request, a.id, a.stays));
      // an app that took minutes to build is deleted only after a yes; a failed one goes at once
      if (a.state === 'failed') button(t('Remove'), 'btn', 'delete', () => removeApp(a));
      else if (a.state === 'ready') button(t('Delete'), 'btn', 'delete', () => { askingDelete = a.id; drawApps(); appButton(a.id, 'keep')?.focus(); });
    }
    li.append(el('span', 'title', a.name), buttons, detail);
    list.append(li);
  }
  if (keep) (appButton(keep.app, keep.act) ?? list.children[keep.row]?.querySelector('button') ?? $('app-want')).focus({ preventScroll: true });
}

async function refreshApps() {
  let next;
  const turn = watchTurn;
  try { next = (await call('apps')).apps; } catch { appsOut = true; return; }
  if (turn !== watchTurn) return;                 // a newer list is on its way
  const was = apps.find((a) => a.id === watching), now = next.find((a) => a.id === watching), closed = appsOut;
  appsOut = false;
  apps = next;
  drawApps();
  if (!watching) return;
  // nobody is building it any more, and it is not there: CanUEven was started again, or it was stopped elsewhere
  if (!now && was) {
    watching = '';
    const changing = was.state === 'changing', words = closed ? ['CanUEven was closed meanwhile, so the build stopped.', 'CanUEven was closed meanwhile, so the change stopped.'] : ['The build was stopped.', 'The change was stopped.'], stopped = t(words[changing ? 1 : 0]);
    const free = !changing && !was.stays && !$('app-want').value.trim();      // words that stay here are not put back
    if (free) { $('app-want').value = was.request; ownApps?.typed(); }
    const said = free ? `${stopped}${pageLanguage() === 'en' ? ' ' : ''}${t('Your wish is in the field again.')}` : stopped;
    note('app-note', said); $('say').textContent = said;
    return;
  }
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
  if ($('app-build').disabled) return;                       // pressed twice: once is enough
  if (ownApps?.undecided()) { note('app-note', ownApps.undecided(), 'bad'); return; }      // who builds is not saved yet (panel/builder.js)
  let going = false;
  // pressed with the keyboard: the button is switched off, and then goes. A click or a tap moves nothing, so that no phone opens its keyboard
  if ([$('app-build'), $('app-build-glasses')].some((b) => document.activeElement === b && b.matches?.(':focus-visible') !== false)) $('app-want').focus();
  $('app-build').disabled = true;
  try {
    if (failedId) await post(`apps/${failedId}/delete`).catch(() => {});
    watching = (await post('apps', { request: text, stays })).id;
    watchTurn++; going = true; $('page-apps').open = true;
    $('app-want').value = '';
    note('app-note', t('Building it. It opens here when it is done. You can keep using CanUEven.'));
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

// The display of Try it, with its touches, stands on an app's own screen while that app is open: there is one
// player, and it runs the same code as the glasses.
function playOnScreen(app, lang, left) {
  $('app-display').prepend($('glasses'));
  lookFile().then((l) => l.play(app, lang, left, (words) => {
    const inField = $('q').parentElement.contains(document.activeElement);      // the field goes, and the keyboard with it
    $('app-display').classList.toggle('words', words);
    if (words) $('q').focus(); else if (inField) $('t-tap').focus();
  })).catch(() => {});
}
function stopPlaying() {
  $('try-stage').prepend($('glasses'));
  placeTry();                                                   // under the sentences on a narrow window
  placeDisplay();
  $('app-display').classList.remove('words');
  lookFile().then((l) => l.stop()).catch(() => {});
}

// Apps for the glasses, and the model that builds: panel/builder.js, which also has the field and its buttons.
let ownApps = null;
import('./panel/builder.js').then((m) => {
  ownApps = m.makeOwnApps({ $, call: post, look: (route) => call(route), leave: askToLeave, get: (name) => call(`pc/${name}`), post: (name, body) => post(`pc/${name}`, body), typedEnter, buildPage: (text, stays) => build(text, '', stays),
    say(text) { $('say').textContent = text; }, go: (name) => go(name, true),
    show: (id) => go(`app-${id}`, true), back: leaveApp, play: playOnScreen, stop: stopPlaying,
    model: () => ({ ok: !health || health.llm.ok, none: Boolean(health?.llm.none), missing: Boolean(lm?.missing || lm?.unopened), why: !health || health.llm.ok || health.llm.code === 'no model' || lm?.missing || lm?.unopened ? '' : faultOnApps(health.llm, lm).why, canStart: Boolean(health && faultOnApps(health.llm, lm).canStart) }),
    known: async () => { if (!health) await refreshHealth(); },      // is there an AI: asked first, when somebody is faster than that answer
    chooseAi() { aiOpen = true; codeOpen = false; needsAi = false; go('home', true); drawStatus(); chat?.screen(); $('where-from').scrollIntoView({ block: 'nearest' }); },
    async startModel() { const r = await post('start-lm-studio').catch((e) => ({ why: e.message })); await refreshHealth(); return r.running ? '' : r.why; },
    spoken(words) { t = words; drawApps(); } });
  drawStatus();
  if (!$('apps').hidden) { if (location.hash.startsWith('#app-')) ownApps.show(location.hash.slice(5)); ownApps.refresh(); }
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
  $('player-fix-to').hidden = Boolean(a.stays);      // its words go to no company, so none is named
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
  if (ownApps?.undecided()) { note('player-note', ownApps.undecided(), 'bad'); return; }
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
    await post(`apps/${id}/undo`, { seen: openApp.updated });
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
  if (watching === a.id) watching = '';                        // taken away by the person: nothing to report about it
  try {
    await post(`apps/${a.id}/delete`);
    gone = true;
    if (openApp?.id === a.id) closeApp();
  } catch (e) { note('app-note', t(e.message), 'bad'); }
  askingDelete = '';
  await refreshApps();
  drawApps();                                     // the question goes away, also when the delete was refused
  if (gone) { note('app-note', t('"{n}" is deleted.', { n: a.name }), 'good'); toWant(); }
}
/** The field for a wish is not on the screen while the chat's line stands for it: then the keyboard goes to the title. */
function toWant() {
  $('app-want').focus();
  if (document.activeElement !== $('app-want')) $('apps').querySelector('h1').focus();
}

// ---- Settings -----------------------------------------------------------------------
const SERVICES = {
  openai: { company: 'OpenAI', keysAt: KEYS_AT.openai },
  anthropic: { company: 'Anthropic', keysAt: KEYS_AT.anthropic },
  copilot: { company: 'GitHub', keysAt: KEYS_AT.copilot },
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
  const usual = settings?.usual?.[p] ?? '', named = p === 'copilot';      // named: the company behind the model gets the words too, so one is always chosen
  pick.innerHTML = '';
  if (named && !keep) keep = (settings?.provider === p ? settings.model : settings?.copilotModel) || cloudFirst;   // the one chosen before: another could be another company's
  if (!named) pick.add(new Option(usual ? `The usual one (${called(usual)})` : 'The usual one', ''));
  for (const m of list ?? []) pick.add(new Option(`${m.name && m.name !== m.id ? m.name : called(m.id)}${m.by ? ` (${m.by})` : ''}`, m.id));
  if (keep && keep !== OTHER && ![...pick.options].some((o) => o.value === keep)) pick.add(new Option(called(keep), keep));   // e.g. the saved one, before the list is fetched
  if (!named) pick.add(new Option('Another model: type its name', OTHER));
  pick.value = keep;
  $('model-name-part').hidden = pick.value !== OTHER;
  const saved = settings?.keys?.[p];
  $('cloud-model-part').hidden = !(list || saved || $('api-key').value.trim()) || !pick.options.length;      // without a key there is nothing to choose from
  $('key-does').hidden = !(saved || $('api-key').value.trim());
}

/** The model to start with, for a service that has no usual one. */
let cloudFirst = '';
/** Under the list for GitHub Copilot: why it is shorter than GitHub's own. */
function drawLeftOut(left) {
  const said = leftOut(left);
  $('cloud-left').replaceChildren(...said.flatMap((x, i) => (i ? [' ', el('span', '', x)] : [el('span', '', x)]))); $('cloud-left').hidden = !said.length;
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
    if (current() || (chosen() !== p && !sent)) { cloudLists[p] = r.models; if (p === 'copilot') cloudFirst = r.first ?? ''; }
    if (current()) {
      drawCloudModels($('cloud-model').value); drawLeftOut(r.left);
      note('key-note', r.models.length ? 'The key works.' :`The key works, but ${service.company} listed no models for it.`, r.models.length ? 'good' : '');
    }
  } catch (e) { if (current()) note('key-note', e.message, 'bad'); }
  $('key-check').disabled = false;
  // A key that came in meanwhile is checked now, also after a switch of service; an empty field is not.
  if (keyAgain) { keyAgain = false; if (!current() && $('api-key').value.trim()) checkKey(); }
}

/** With Work IQ on, the phone is answered only over an encrypted connection: is there none? An address just typed counts. */
const noSafeWay = () => pc?.safeWay === false && !/^https:\/\/./i.test($('remote').value.trim());
const drawNoWay = () => { $('workiq-no-way').hidden = !noSafeWay(); };
$('remote').addEventListener('input', drawNoWay);

// Work IQ: only with LM Studio; switching it on asks for a tick first
function drawWorkIqPart() {
  const cloud = Boolean(SERVICES[chosen()]), on = $('workiq').checked && !cloud;
  $('workiq').disabled = cloud;
  $('workiq-cloud').hidden = !cloud;
  $('workiq-part').hidden = !on;
  $('workiq-warn').hidden = !on || Boolean(settings?.workIq?.on);        // the warning is for switching it on
  if ($('workiq-warn').hidden) $('workiq-ok').checked = false;
  drawNoWay();
  const program = form.elements.workiqVia.value === 'program';
  $('workiq-program-part').hidden = !program;
  $('workiq-lmstudio-part').hidden = program;
  const shown = on && program && (workIqOn() ? 'in use' : 'not yet');      // how it stands is asked when the box comes into sight, and after a save
  if (shown && shown !== workIqShown) workIqSetUp.look(); else if (!shown) workIqSetUp.stop();      // switched off, or LM Studio's way chosen: nothing goes on
  workIqShown = shown;
  workIqSetUp.draw();
}
let workIqShown = '';
const workIqOn = () => Boolean(settings?.workIq?.on && settings.workIq.via === 'program');
const workIqSetUp = workIqPart({ box: $('workiq-setup'), call: (route, data) => (data ? post(route, data) : call(route)), allowed: () => Boolean(settings?.workIq?.on) || $('workiq-ok').checked, on: workIqOn, onChange: () => drawUnsaved() });

/** GitHub's program came or went: only then is a key of use. */
const copilot = copilotPart({ box: $('copilot-part'), call: (route, data) => (data ? post(route, data) : call(route)), onChange: (here, had) => {
  if (settings) settings.copilot = undefined;                 // it knows better than what was loaded with the settings
  if (chosen() !== 'copilot') return;
  drawKeyPart(); drawUnsaved(); note('key-note', '');
  if (!here) return;
  $('say').textContent = "GitHub's program is here.";
  if (had) $('api-key').focus({ preventScroll: true });          // not while somebody types elsewhere: the download takes a while
  if (settings?.keys?.copilot) checkKey();
} });

/** Without GitHub's program a key cannot be tried, but one that is saved can still be removed. */
function drawKeyPart() {
  const p = chosen(), lacks = p === 'copilot' && !copilot.here(), saved = Boolean(settings?.keys?.[p]);
  $('key-part').hidden = lacks && !saved;
  for (const id of ['key-field', 'key-check', 'cloud-models']) $(id).hidden = lacks;
  $('key-saved').hidden = !lacks || !saved;
}
function drawProviderPart() {
  const p = chosen(), service = SERVICES[p];
  $('local-part').hidden = Boolean(service);
  $('cloud-part').hidden = !service;
  drawWorkIqPart();
  $('copilot-part').hidden = p !== 'copilot';
  if (p === 'copilot') copilot.draw(settings?.copilot, { key: Boolean(settings?.keys?.copilot) });
  drawKeyPart();
  if (!service) return;
  const switching = settings && settings.provider !== p;
  const [goes, never, ...rest] = cloudWarning(service.company), trains = p === 'copilot' ? [TRAINS] : [];
  $('cloud-warn-text').replaceChildren(...[goes, never, ...trains, rest].map((said) => { const p = el('p'); p.append(...[said].flat().flatMap((x, i) => (i ? [' ', el('span', '', x)] : [el('span', '', x)]))); return p; }));
  $('key-label').textContent = `Your key from ${service.company}`;
  const saved = settings?.keys?.[p];
  $('api-key').value = '';
  $('key-remove').hidden = !saved;
  $('key-help').hidden = Boolean(saved) || p === 'copilot';                       // what a key is: only while there is none
  $('api-key').placeholder = saved ? `A key is ${saved}.` : '';
  $('key-at').href = service.keysAt; $('key-at').hidden = p === 'copilot' && !saved;      // the steps above lead there
  // not checked by itself: that would start GitHub's program and send the key before anything is saved
  note('key-note', p === 'copilot' && switching && saved && copilot.here() && !cloudLists[p] ? 'Press Check the key to choose the model.' : '');
  $('model-name').value = ''; drawLeftOut();
  drawCloudModels(switching ? '' : settings?.model ?? '');
  // The service in use, with a key already saved: fetch its list without being asked, once.
  if (!switching && saved && !cloudLists[p] && !autoChecked.has(p) && !(p === 'copilot' && !copilot.here())) { autoChecked.add(p); checkKey(); }
}

function drawModels() {
  const pick = $('model-pick'), wanted = settings.provider === 'lmstudio' ? settings.model : '';
  pick.innerHTML = '';
  pick.add(new Option('Whichever is loaded', ''));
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
  $('lm-token').placeholder = token ? `A token is ${token}.` : 'Paste the token here';
  $('workiq').checked = Boolean(settings.workIq?.on);
  form.elements.workiqVia.value = settings.workIq?.on ? settings.workIq.via : 'program';   // the easier way is offered first
  $('workiq-server').value = settings.workIq?.server && settings.workIq.server !== 'workiq' ? settings.workIq.server : '';
  $('api-key').value = ''; $('workiq-ok').checked = false; workIqShown = '';
  $('lm-window').checked = settings.lmWindow;
  drawProviderPart();
  drawLanguage();
  $('chinese').value = settings.chinese;
  $('better-hearing').checked = settings.betterHearing;
  pauseWanted = settings.sendAfterPause;
  drawHearing();
  form.elements.thinks.value = settings.showThinking ? 'shown' : settings.think ? 'first' : 'off';
  $('own-window').checked = Boolean(settings.window?.on); $('own-window-off').checked = !settings.window?.on;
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
  const think = settings.showThinking ? 'On, and shown' : settings.think ? 'On' : 'Off';
  for (const [id, how, on] of [['workiq', settings.workIq?.on ? 'On' : 'Off', settings.workIq?.on], ['thinking', think, think !== 'Off'],
    ['remote', settings.remoteUrl ? 'Set up' : 'Not set up', settings.remoteUrl], ['window', settings.window?.on ? 'On' : 'Off', settings.window?.on]]) {
    const line = $(`line-${id}`);
    news(line.querySelector('.how'), how);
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
    ...(cloud ? { apiKey: $('api-key').value.trim(), workIq: false }
      : { lmToken: $('lm-token').value.trim(), lmWindow: $('lm-window').checked, workIq: $('workiq').checked, workIqOk: $('workiq-ok').checked,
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
/** Microsoft's program is started by Save only after the check in its box passed: the sentence that says which, or ''. */
const workIqWaits = () => ($('workiq').checked && form.elements.workiqVia.value === 'program' && !workIqOn() && ($('workiq-ok').checked || settings?.workIq?.on) ? workIqSetUp.first() : '');
/** What Save still waits for: the fields and ticks that are missing, in the order they stand. */
function lacking() {
  const p = chosen(), cloud = Boolean(SERVICES[p]);
  return [p === 'copilot' && !copilot.here() && 'copilot-part-get', cloud && !$('api-key').value.trim() && !settings?.keys?.[p] && 'api-key', !cloud && $('workiq').checked && !settings?.workIq?.on && !$('workiq-ok').checked && 'workiq-ok', !cloud && workIqWaits() && 'workiq-setup-next'].filter(Boolean);
}
/** The bar under Settings is there while something is not saved, or was just answered (panel.html); the menu says it on every screen. */
function drawUnsaved() {
  if (!dirty && $('save-bar').contains(document.activeElement)) $('settings').querySelector('h1').focus({ preventScroll: true });
  $('unsaved').hidden = $('undo').hidden = $('save').hidden = !dirty;
  const no = dirty ? lacking() : [], part = no.includes('copilot-part-get'), key = no.includes('api-key'), tick = no.includes('workiq-ok'), steps = no.includes('workiq-setup-next');
  news($('unsaved'), part ? "To save, get GitHub's program first." : key && tick ? 'To save, add your key and tick the box.' : key ? 'To save, add your key.' : tick ? 'To save, tick the box.' : steps ? workIqWaits() : 'Not saved yet');
  $('save').classList.toggle('next', !no.length); $('save').setAttribute('aria-disabled', String(no.length > 0));
  news(document.querySelector('.rail [data-go=settings]'), dirty ? 'Settings: not saved' : 'Settings');
}
// closing or loading the page again would lose it; what was typed is in no address and in no question
addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

// A language set in the settings file that the list does not offer (any language, or Japanese)
// is shown as it is, so that saving another setting keeps it rather than putting back the default.
function drawLanguage() {
  const pick = $('language'), language = settings.language;
  pick.querySelector('option.extra')?.remove();
  if (!['en,zh', 'en', 'zh'].includes(language)) {
    const label = language === 'auto' ? 'Any (settings file)' : `Settings file (${language.split(',').join(', ')})`;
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
let betterDoing = false, betterTrouble = '';                       // the button was pressed; why that could not be saved
function drawHearing() {
  const own = settings.ownSpeech, box = $('better-hearing'), note = $('better-note'), stt = health?.stt;
  const hears = (language) => language.split(',').every((code) => BETTER_HEARS.includes(code)), other = !hears($('language').value);
  // not on this computer yet: one button does it all. The box is there for the rest: to switch it off, or on again
  const offer = !own && !settings.betterHearing && settings.better?.here === false && !other && hears(settings.language);
  if (offer) box.checked = false;
  box.hidden = offer; box.disabled = Boolean(own) || offer;
  $('after-pause').disabled = Boolean(own) || other || !box.checked;
  $('after-pause').checked = pauseWanted && !$('after-pause').disabled;
  $('better-part').hidden = $('pause-part').hidden = Boolean(own);        // else "Send by itself" asks for a box that is not there
  $('better-own').hidden = !own;
  $('after-pause-note').hidden = !$('after-pause').disabled;
  $('licence').hidden = !offer && (!box.checked || settings.betterHearing);    // what to know before saying yes
  const button = $('better-set-up'); button.hidden = !offer;
  button.textContent = betterDoing ? 'Setting it up...' : 'Set it up for me (243 MB)';
  const saved = settings.betterHearing && box.checked, inUse = stt?.ok && stt.model === settings.better?.name;
  const text = betterTrouble ? betterTrouble
    : box.checked && other ? 'It does not hear every language chosen above, so the standard speech model goes on doing the work.'
      : !saved || !stt ? '' : betterDoing ? 'Setting it up...' : stt.note || (inUse ? 'In use.' : stt.error || 'Setting it up...');
  $('better-again').hidden = !(saved && !other && stt?.failed) || betterDoing;
  const figures = (s) => s?.replace(/[\d.,]+/g, '0'), was = wrote.get(note);      // a download moves on: its percentage is not read out each time
  if (was !== undefined && was !== text) note.setAttribute('aria-live', figures(was) === figures(text) ? 'off' : 'polite');
  news(note, text);                                                       // a screen reader says it only when it changes
  note.hidden = !text;
}
/** "Set it up for me" and "Try again": switched on, saved and fetched with one press. What else was changed on this page stays, unsaved. */
async function setUpHearing() {
  if (betterDoing) return;
  const had = [$('better-set-up'), $('better-again')].includes(document.activeElement);
  betterDoing = true; betterTrouble = ''; drawHearing();
  try {
    settings = await post('settings', { setUpHearing: true, ...(dirty ? { mark: settings.mark } : {}) });      // an open change: not over what another window saved
    $('better-hearing').checked = true;
    if (dirty) { if (asSaved) asSaved = JSON.stringify({ ...JSON.parse(asSaved), betterHearing: true }); changed(); } else drawSettings();
    drawHearing(); chat?.rest();                                          // the chat may still say to press it
    if (had) $('better-hearing').focus({ preventScroll: true });          // the button that had the keyboard is gone
    await refreshHealth();
  } catch (e) { betterTrouble = e.message; }
  betterDoing = false; drawHearing();
}

let windowSaved = '';                                          // said once, after the choice was changed and saved
function drawWindow() {
  const w = settings.window ?? {}, ticked = $('own-window').checked;
  if (windowSaved) note('window-note', windowSaved, 'good');
  else if (w.problem && !w.on && !ticked) note('window-note', `It could not be used on this computer: ${w.problem}. Switching it on and saving tries once more at the next start.`);
  else if (w.problem && w.on && ticked) note('window-note', `The window cannot be fetched yet: ${w.problem}. Until then CanUEven opens in the web browser.`);
  else if (w.here && !w.on && !w.problem) note('window-note', 'The program is here already, from an earlier version. Switching it on downloads nothing.');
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
  const keep = async () => {
    note('saved', 'Another window saved the settings, so this page was not saved. What you changed here is still on the page: look it over, then save again. To see the settings as they are, reload the page.', 'bad');
    for (;;) {                                                 // looked over: the next save counts from what is saved now
      const now = await call('settings').catch(() => null);
      if (!now) return;
      if (!now.saving) { settings.mark = now.mark; return; }
      await sleep(1000);
    }
  };
  if (edits !== sent) return keep();
  dirty = false;
  note('saved', 'Another window is saving the settings, so this change was not saved. The settings will be shown here as soon as that is done...', 'busy');
  for (;;) {
    let fresh;
    try { fresh = await call('settings'); } catch (e) { if (edits === sent) note('saved', e.message, 'bad'); else await keep(); return undefined; }
    if (edits !== sent) return keep();
    if (!fresh.saving) { settings = fresh; break; }
    await sleep(1000);
    if (edits !== sent) return keep();
  }
  drawSettings();
  note('saved', 'The settings were saved from another window, so this change was not saved. This page now shows the settings as they are. If something is still missing, change it and save again.', 'bad');
  waysKey = '';
  return Promise.all([refreshHealth(), refreshPc(), refreshLm()]);
}

form.addEventListener('input', changed);
form.addEventListener('change', changed);                      // after the listeners below have drawn what a choice brings with it
let lastField = null;                                          // where the keyboard was before it went to Save or Undo
form.addEventListener('focusin', (e) => { if (!$('save-bar').contains(e.target)) lastField = e.target; });
$('undo').addEventListener('click', (e) => {
  const near = lastField;
  dirty = false; note('saved', ''); drawSettings(); loadSettings();
  // Undo has just gone: a keyboard goes back to what was changed, not to the top. A click or a tap stays where it is.
  if (!e?.detail) (near?.type === 'radio' ? form.querySelector(`[name="${near.name}"]:checked`) : near)?.focus();
});
$('settings-build-go').addEventListener('click', () => { go('apps', true); ownApps?.refresh().then(() => ownApps.choose()); });
$('key-check').addEventListener('click', checkKey);
for (const id of ['home-key', 'api-key', 'build-key']) $(id).addEventListener('paste', () => $(id).select());      // a pasted key takes the place of the one that was refused, which nobody can see behind the dots
$('api-key').addEventListener('paste', () => setTimeout(checkKey, 0));     // a pasted key is checked straight away
$('api-key').addEventListener('input', () => {                           // another key may see other models
  delete cloudLists[chosen()];
  note('key-note', '');
  drawCloudModels($('cloud-model').value);
});
$('cloud-model').addEventListener('change', () => {
  $('model-name-part').hidden = $('cloud-model').value !== OTHER;
  if (!$('model-name-part').hidden) $('model-name').focus();
});
for (const r of form.elements.provider) r.addEventListener('change', () => { askToRemove(); drawProviderPart(); drawLm(); drawUnsaved(); });     // the form's "input" came first, and drew the bar for what stood here before
let removeAsked = '', removeTimer;                             // whose key waits for a second press: it cannot be brought back
function askToRemove(p = '') {
  clearTimeout(removeTimer);
  removeAsked = p;
  $('key-remove').textContent = p ? 'Really remove it?' : 'Remove this key';
  if (p) removeTimer = setTimeout(askToRemove, 5000);
}
$('key-remove').addEventListener('click', async (e) => {
  const p = chosen(), { keysAt } = SERVICES[p];
  if (e?.detail > 1) return;                                   // the second click of a double click is no yes
  if (removeAsked !== p) { askToRemove(p); return; }
  askToRemove();
  $('key-remove').disabled = true;
  try {
    const { keys, copilot: part } = await post('settings', { removeKey: p });
    settings.keys = keys; settings.copilot = part; delete cloudLists[p]; autoChecked.delete(p);
    if (chosen() === p) { drawProviderPart(); note(p === 'copilot' ? 'saved' : 'key-note', p === 'copilot' ? "The key and GitHub's program are gone from this computer. To end the key, delete it at github.com/settings/personal-access-tokens." : `The key is gone from this computer. It still works elsewhere: to end it, delete it at ${keysAt.replace('https://', '')}.`, 'good'); drawUnsaved(); if (p === 'copilot') copilot.focus(); else $('api-key').focus(); }
  } catch (e) { if (chosen() === p) note('key-note', e.message, 'bad'); }
  $('key-remove').disabled = false;
});
$('workiq').addEventListener('change', () => { drawWorkIqPart(); drawLm(); });
$('workiq-ok').addEventListener('change', () => { if (!$('workiq-ok').checked) workIqSetUp.stop(); workIqSetUp.draw(); });
for (const radio of form.elements.workiqVia) radio.addEventListener('change', () => { drawWorkIqPart(); drawLm(); });
for (const id of ['own-window', 'own-window-off']) $(id).addEventListener('change', () => { windowSaved = ''; drawWindow(); });
$('language').addEventListener('change', () => { drawChinesePart(); drawHearing(); });
$('better-hearing').addEventListener('change', () => { betterTrouble = ''; drawHearing(); });
for (const id of ['better-set-up', 'better-again']) $(id).addEventListener('click', setUpHearing);
$('after-pause').addEventListener('change', () => { pauseWanted = $('after-pause').checked; });

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!dirty) return;                                          // Enter in a field, with nothing to save
  const [missing] = lacking();
  if (missing) { if (missing.startsWith('workiq-')) $('line-workiq').open = true; $('say').textContent = $('unsaved').textContent; $(missing).focus(); return; }
  const data = filledIn(), p = data.provider, cloud = Boolean(SERVICES[p]);
  const viaProgram = data.workIq && data.workIqVia === 'program';
  const switching = cloud && settings?.provider !== p;
  const answer = switching ? await askToLeave(p, { local: settings?.provider === 'lmstudio', check: () => post('settings/models', { provider: p, apiKey: data.apiKey }) }) : true;
  if (answer === null) return;                                 // Save pressed twice: the first one's screen decides
  if (!answer) {
    form.elements.provider.value = settings.provider; drawProviderPart(); changed(); $('say').textContent = $('unsaved').textContent; return;
  }
  const sent = edits;
  // a button that is switched off, and then hidden, takes the keyboard with it: the title has it meanwhile
  const had = typeof document !== 'undefined' && $('save-bar').contains(document.activeElement), title = had ? $('settings').querySelector('h1') : null;
  if (had) title.focus({ preventScroll: true });
  const again = () => { $('save').disabled = $('undo').disabled = false; if (had && dirty && document.activeElement === title) $('save').focus(); };
  $('save').disabled = $('undo').disabled = true;           // Undo could not call this save back
  note('saved', cloud ? `Checking with ${SERVICES[p].company}...` : viaProgram ? 'Starting the Work IQ program. If it is not on this computer yet, it is downloaded (about 115 MB), which can take a few minutes...'
    : data.workIq ? 'Checking with LM Studio, which can take a minute if the model is not loaded...' : 'Saving...');
  try {
    const windowWas = Boolean(settings?.window?.on), remoteWas = settings?.remoteUrl ?? '', workWas = Boolean(settings?.workIq?.on);
    settings = await post('settings', { ...data, ...(switching ? { cloudOk: true } : {}), mark: settings?.mark });
    if (switching) chat?.screen();
    if (data.workIq && !workWas) await refreshPc();            // Tailscale may have been switched on meanwhile
    const noWay = data.workIq && !workWas && noSafeWay();
    windowSaved = Boolean(settings.window?.on) === windowWas ? '' : settings.window.on
      ? settings.window.problem
        ? `Saved, but the window cannot be fetched yet: ${settings.window.problem}. Until then CanUEven opens in the web browser.`
        : settings.window.here ? 'Saved. It opens in its own window from the next start: close CanUEven (its start window too, not only this page), then start it again.' : 'Saved. It opens in its own window from the next start: close CanUEven (its start window too, not only this page), then start it again. The first time, the window is downloaded.'
      : 'Saved. It opens in the web browser from the next start.';
    if (edits === sent) {
      drawSettings();
      const newCode = Boolean(settings.remoteUrl) && settings.remoteUrl !== remoteWas;      // the phone still has the old one: this stays until something else is changed
      note('saved', noWay ? 'Saved. The phone and the glasses get no answers until “Away from this Wi-Fi” is set up, further down on this page.' : newCode ? 'Saved. Scan the new code on Home with the phone.' : windowSaved ? 'Saved.' : 'Saved. In use from the next question.', 'good');   // the window says its own "next start"
      if (!newCode && !noWay) setTimeout(() => { if (edits === sent && !dirty) { note('saved', ''); } }, 6000);
    } else {                                                   // more was changed while this was being checked: it stays, unsaved
      asSaved = JSON.stringify(data);
      drawWindow(); drawLines();
      note('saved', 'Saved. What you changed on this page after that is not saved yet: save again to keep it.', 'good');
    }
    waysKey = '';
    await Promise.all([refreshHealth(), refreshPc(), refreshLm()]);
    whenMay();                                                 // its switch names the service that answers
  } catch (err) {
    if (err.status === 409) { again(); await showOtherSave(sent).catch((e) => note('saved', e.message, 'bad')); return; }
    note('saved', err.message, 'bad'); if (viaProgram) workIqSetUp.look();      // the save may have found that the terms are missing
  }
  drawUnsaved();
  again();
});

// ---- Settings: updates ----------------------------------------------------------------
// Nothing is asked of GitHub until a button is pressed. A downloaded version is installed
// by the start file, the next time CanUEven starts.
let upd = null;                                                // what the bridge knows: this version, one that is waiting, a failure
let found = null;                                              // what the last check found
let updDoing = '', updError = '';

function drawUpdate() {
  if (!upd) return;
  $('update-now').textContent = `Version ${upd.version}`;
  const newer = found?.newer && ![upd.ready, upd.version].includes(found.latest) ? found.latest : '';
  const busy = Boolean(updDoing) || upd.busy;
  let text = '', kind = '';
  if (updDoing === 'forget') text = '';
  else if ((updDoing === 'download' || upd.busy) && upd.count) { text = `Checking the new version: ${upd.count.done} of ${upd.count.total} files...`; kind = 'busy'; }
  else if (updDoing === 'download' || upd.busy) { text = newer ? `Downloading version ${newer} and checking it. This can take a minute...` : 'Downloading the new version and checking it. This can take a minute...'; kind = 'busy'; }
  else if (updDoing === 'check') { text = 'Asking GitHub...'; kind = 'busy'; }
  else if (updError) { text = updError; kind = 'bad'; }
  else if (newer) text = upd.checkout ? `Version ${newer} is available. This copy is a Git checkout, so the app leaves its files alone: update it with "git pull".` : `Version ${newer} is available.`;
  else if (upd.ready) { text = `Version ${upd.ready} is downloaded and checked. Close CanUEven (its start window too, not only this page) and start it again to install it.`; kind = 'good'; }
  else if (upd.failed) { text = `Version ${upd.failed.version} was not installed at the last start: ${upd.failed.why}. Nothing was changed. You can download it again.`; kind = 'bad'; }
  else if (found) { text = 'This is the newest version.'; kind = 'good'; }
  note('update-note', text, kind);
  $('update-check').disabled = busy; $('update-asks').hidden = !(found || upd.ready || updError);
  $('update-get').hidden = !newer || upd.checkout;
  $('update-get').disabled = busy;
  $('update-get').textContent = `Download version ${newer}`;
  $('update-forget').hidden = !upd.ready || busy;
  $('update-does').hidden = $('update-get').hidden && $('update-forget').hidden && !newer;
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
  const look = what === 'download' && setInterval(async () => {   // how far it is
    try { const now = await call('update'); if (updDoing === 'download') { upd = now; drawUpdate(); } } catch { /* the download itself says what is wrong */ }
  }, 700);
  try {
    const r = await post(`update/${what}`);
    upd = r;
    if (what === 'check') found = { latest: r.latest, newer: r.newer };
  } catch (e) { updError = e.message; if (upd) upd = { ...upd, busy: false, count: null }; }      // it is over: the last count is not
  clearInterval(look);
  updDoing = '';
  drawUpdate();
}
$('update-check').addEventListener('click', () => updateStep('check'));
$('update-get').addEventListener('click', () => updateStep('download'));
$('update-forget').addEventListener('click', () => updateStep('forget'));

// ---- the language -------------------------------------------------------------------
await import('./panel/screens.js').then(({ makeScreens }) => { const s = makeScreens({ $ }); inScreen = s.t; addEventListener('page-language', () => { drawStatus(); }); }).catch(() => {});

// "From your glasses" on Home: the texts put on this computer (panel/desk.js).
toldAlready().catch(() => {});                              // nothing is lost when it cannot be asked: it comes again
await import('./panel/desk.js').then(({ mountDesk }) => mountDesk($('desk'), { post: (name, body) => post(`pc/${name}`, body), say: (text) => { $('say').textContent = text; }, news: (texts) => chat?.news({ texts }) })).catch(() => {});
await import('./panel/along.js').then(({ mountAlong }) => mountAlong($('along'), { post: (name, body) => post(`pc/${name}`, body), say: (text) => { $('say').textContent = text; } })).catch(() => {});       // what is pasted on Home, for the glasses

// ---- start --------------------------------------------------------------------------
// The parts of My things, a file each in panel/. One that fails leaves the others standing.
async function drawThings() {
  const { mountThings } = await import('./panel/index.js');
  // notes were switched on: "Not set: ... notes are switched off" no longer stands in the chat's line
  const turnedOn = (name, body, got) => { if (name === 'kept-switch' && body.on) chat?.rest?.(true); return got; };
  mountThings($('things-parts'), { get: (name) => call(`pc/${name}`), post: async (name, body) => turnedOn(name, body, await post(`pc/${name}`, body)), say: (text) => { $('say').textContent = text; }, shown: (fn) => whenThings.push(fn) });
  // the days in the lists are written in the page's language
  addEventListener('page-language', () => { if (!$('things').hidden) for (const fn of whenThings) fn(); });
}
await drawThings().catch(() => { $('go-things')?.toggleAttribute('hidden', true); });   // nothing to open there
await import('./panel/connect.js').then(({ mountConnect }) => {
  whenConnect = mountConnect($('connect-part'), { get: (name) => call(`pc/${name}`), post: (name, body) => post(`pc/${name}`, body), say: (text) => { $('say').textContent = text; }, tryIt: () => go('try', true), openApp: tryThis, words: (text) => inScreen(text) });
}).catch((e) => { const box = $('connect-part'); if (box) box.textContent = `This part did not open: ${e.message}`; });
await import('./panel/shortcut.js').then(({ mountShortcut }) => {
  ({ draw: drawShortcut, there: hasShortcut } = mountShortcut({ boxes: [$('shortcut-home'), $('shortcut-settings')], get: (name) => call(`pc/${name}`), post: (name, body) => post(`pc/${name}`, body), say: (text) => { $('say').textContent = text; } }));
}).catch(() => {});
await import('./panel/may.js').then(({ mountMay }) => {
  whenMay = mountMay({ line: $('line-may'), box: $('assistant-may'), get: (name) => call(`pc/${name}`), post: (name, body) => post(`pc/${name}`, body), say: (text) => { $('say').textContent = text; }, language: pageLanguage });
  addEventListener('page-language', () => { if (!$('settings').hidden) whenMay(); });
}).catch(() => {});
go(location.hash.slice(1) || 'home');
// The line at the foot of every screen, where a wish is typed (panel/chat.js). Without it the page is as before.
await import('./panel/chat-page.js').then(({ mountChat }) => {
  chat = mountChat({ $, go, openTool: (tool) => openTool({ tool }).then((shown) => { if (shown) worked(); return shown; }), held, post, inSight, trying: () => trying() && (!aiShown() || needsAi), free: () => Boolean(health?.llm.none) && inSight(), needsAi: askForAi, cleared: wipeDisplay,
    confirmed: (entry) => lookFile().then((l) => l.confirmed(entry)), quiet: () => look?.quiet(),
    // where the display is in sight, a typed question's answer stands on it too
    answered: (said, text) => { if (!inSight()) return; look?.away(); shows.answers(said, text);
      seeTry(); },
    changed: () => { refreshPc(); refreshHealth(); loadSettings(); if (!$('apps').hidden) { refreshApps(); ownApps?.refresh(); } whenMay(); drawShortcut(); },
    way: (kind) => { const i = pc?.targets?.findIndex((w) => w.kind === kind) ?? -1; if (i >= 0) { $('way').value = String(i); $('way').onchange(); } } });
}).catch(() => {});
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
