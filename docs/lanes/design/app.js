// The sample page. Each screen is a function that answers its HTML; route() puts it in place.
const want = new URLSearchParams(location.search);
let lang = want.get('lang') === 'zh' ? 'zh' : 'en';
const missing = window.missing = new Set(), $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const raw = (en, fill = {}) => { if (!(en in ZH)) missing.add(en); return (lang === 'zh' ? ZH[en] ?? en : en).replace(/\{(\w+)\}/g, (_, k) => fill[k]); };
const t = (en, fill) => esc(raw(en, fill)).replace(/\*([^*]+)\*/g, '<b>$1</b>');      // *Even Hub*: a word to look for

// ---- one set of signs: 20 x 20, a line of 1.5, round ends ----
const SIGNS = {
  down: 'M5.500 8l4.500 4.500L14.500 8', back: 'M12 5.500L7.500 10L12 14.500', menu: 'M3 7h14M3 13h14',
  mic: 'M10 2.500a2.500 2.500 0 0 0-2.500 2.500v4.500a2.500 2.500 0 0 0 5 0V5A2.500 2.500 0 0 0 10 2.500ZM4.500 9.500a5.500 5.500 0 0 0 11 0M10 15v2.500',
};
const sign = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 20 20" aria-hidden="true"><path d="${SIGNS[n]}"/></svg>`;
// The mark: a U filled to a level line. "U", and "even".
const MARK = '<svg class="i" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2v6a6 6 0 0 0 12 0V2M5 7h6"/></svg>';

const byId = new Map(APPS.map((a) => [a.id, a]));
const S = { app: APPS[4], all: false, more: false, code: false, which: 'google', lens: null, home: 'home-daily', job: '', own: '', cloud: '', from: 'lm', low: '' };
const nameOf = (a) => lang === 'zh' ? a.zh : a.en, short = (a) => SHORT[a.id][lang === 'zh' ? 1 : 0], aboutOf = (a) => lang === 'zh' ? `${a.aboutZh}。` : `${a.aboutEn}.`;
const btn = (label, act, { next, val = '', id = '', icon = '', off } = {}) => `<button type="button" class="btn${next ? ' next' : ''}" data-act="${act}" data-val="${esc(val)}"${id && ` id="${id}"`}${off ? ' aria-disabled="true"' : ''}>${icon && sign(icon)}${t(label)}</button>`;
const link = (label, act, val = '', more = '') => `<button type="button" class="text" data-act="${act}" data-val="${esc(val)}" ${more}>${t(label)}</button>`;
/** The one kind of field: a frame with its button inside. The button turns blue once there are words. */
const field = (id, { label, hint, go, act, hide, type = 'text', value = '' }) => `<form data-act="${act}"><label for="${id}" class="${hide ? 'sr' : 'above big'}">${t(label)}</label>
  <div class="field${go ? '' : ' plain'}"><input id="${id}" type="${type}" autocomplete="off" value="${esc(value)}" placeholder="${/^http|^$/.test(hint ?? '') ? hint ?? '' : t(hint)}">${go ? `<button class="btn${value ? ' next' : ''}">${t(go)}</button>` : ''}</div></form>`;
const shot = (a) => `<canvas class="shot" data-app="${a.id}" aria-hidden="true"></canvas>`;
const card = (a) => `<li class="card"><button type="button" data-act="open" data-val="${a.id}" aria-label="${t('Try {n} on this computer', { n: nameOf(a) })}">${shot(a)}<span class="title"><b>${esc(nameOf(a))}</b>${a.person ? `<small class="small soft">${t('Example')}</small>` : ''}</span></button>`;
const head = (title, lead, fill) => `<h1 tabindex="-1">${t(title, fill)}</h1>${lead ? `<p class="lead">${t(lead, fill)}</p>` : ''}`;
const line = (name, state, inside, { open } = {}) => `<details${open ? ' open' : ''} name="line"><summary><span>${t(name)}</span><span><span>${state ? t(state) : ''}</span>${sign('down', 'turn')}</span></summary><div class="in">${inside}</div></details>`;
const less = (name, inside) => `<details class="short"><summary><span>${t(name)}</span>${sign('down', 'turn')}</summary><div class="in arrive">${inside}</div></details>`;
const facts = (list) => `<dl class="facts">${list.map(([a, b]) => `<dt>${t(a)}</dt><dd>${t(b)}</dd>`).join('')}</dl>`;
const radio = (name, list, at = 0) => list.map(([label, about], i) => `<label class="option"><input type="radio" name="${name}" value="${i}"${i === at ? ' checked' : ''}><span>${t(label)}${about ? `<small>${t(about)}</small>` : ''}</span></label>`).join('');
const tick = (name, label, about) => `<label class="option"><input type="checkbox" name="${name}"><span>${t(label)}${about ? `<small>${t(about)}</small>` : ''}</span></label>`;
const quote = (s) => `“${esc(raw(s))}”`;
const said = (list, act = 'ask') => `<ul class="said">${list.map((s) => `<li><button type="button" data-act="${act}" data-val="${esc(s)}">${act === 'ask' ? quote(s) : t(s)}</button></li>`).join('')}</ul>`;

// ---- the parts of Home ----
const HOW = ['Put the phone on the same Wi-Fi as this computer.', 'In the Even app, open *Even Hub* and tap *Scan QR*.', 'Scan this code.'];
const help = () => less('It does not connect', `<p>${t('No Scan QR button? Sign in once at hub.evenrealities.com with your Even account, then close the Even app fully and open it again.')}</p><p style="margin-top:8px">${t('Nothing happens after scanning? Then this computer\'s firewall is the usual reason. On a company computer, ask IT.')}</p>`);
const setup = () => `<div class="setup"><div><ol class="numbers big">${HOW.map((s) => `<li><span>${t(s)}</span></li>`).join('')}</ol><div style="margin-top:32px">${help()}</div></div>
  <div><div class="code" role="img" aria-label="${t('The code for the phone')}">${CODE}</div><p class="small soft" style="margin-top:16px">${t('Keep this code to yourself. Whoever scans it can ask questions here.')}</p></div></div>`;
const wish = (hide) => S.job ? working() : `<div id="wish">${field('want', { label: 'What app do you want on your glasses?', hint: 'Count my push-ups', go: 'Build it', act: 'build', hide, value: S.wish ?? '' })}<div id="ideas" class="arrive" hidden style="margin:8px 0 -4px">${said(['A checklist I go through before I leave', 'Rehearse my talk: one point per screen, with the time', 'Water today: a tap per glass, a glass that fills'], 'idea')}</div></div>`;
const working = () => `<div class="job arrive"><span class="spin"></span><div><h3>${t('Building: {n}', { n: S.job })}</h3><p class="small soft">${t('You can keep using CanUEven.')}</p></div>${btn('Stop', 'stop')}</div>`;
const works = () => `<div class="ends">${less('Everything works', facts([['Model', 'Ready, on this computer'], ['Hearing', 'Ready, on this computer'], ['Phone', 'Connected'], ['Glasses', 'Show CanUEven']]))}${link(S.code ? 'Hide the code' : 'Show the code for the phone', 'code')}</div>${S.code ? `<div class="arrive near">${setup()}</div>` : ''}`;
const glass = (name, cls = '') => `<div class="lens ${cls}"><canvas data-glass="${name}" role="img" aria-label="${t('What the glasses show')}"></canvas></div>`;
const next = (title, lead) => head(title, lead) + `<div class="stage"><div>${glass('very-first')}<p style="margin-top:20px">${link('Show the code for the phone', 'go', 'home-first')}</p></div></div>`;
const rest = () => less('Everything else works', facts([['Hearing', 'Ready, on this computer'], ['Phone', 'Connected'], ['Glasses', 'Show CanUEven']]));

const ASK = { 'What time is it in Tokyo?': 'It is 11:38 PM in Tokyo.', 'Remind me at three to call home': 'I will remind you at 3:00 PM:\ncall home', 'Open Time Plan': APPS[0], 'Walk me through changing a tyre': '1 / 6\nPark on firm, level ground and put the handbrake on.', 'Shopping list with milk, eggs and bread': 'Shopping list\nMilk\nEggs\nBread', 'Make me an app that tracks my time per project': '' };
const lens = () => `<div class="lens" id="lens" role="group" aria-label="${t('What the glasses show')}">${S.lens?.id ? `<canvas data-app="${S.lens.id}" aria-label="${esc(nameOf(S.lens))}" role="img"></canvas>` : S.lens ? `<p class="arrive">${t(S.lens)}</p>` : `<p style="opacity:.72">${t('The answer appears here.')}</p>`}</div>`;
const touches = () => `<div class="touches" role="group" aria-label="${t('The touchpad')}">${btn('Tap', 'touch')}${btn('Swipe up', 'touch')}${btn('Swipe down', 'touch')}${btn('Double tap', 'go', { val: 'apps' })}</div>`;
const MORE = [['Ask and work out', ['What time is it in Tokyo?', 'What is 18 percent of 64?']], ['Time and lists', ['Timer for ten minutes', 'Shopping list with milk, eggs and bread']], ['Learn, step by step', ['Walk me through changing a tyre']], ['Your apps', ['Open Time Plan', 'Show my apps']], ['Help and privacy', ['What can I say?']]];

const SERVICES = [['Todoist', 'Your tasks and projects.'], ['TickTick', 'Your tasks and habits.'], ['Any.do', 'Your tasks, and the calendars you connected there.'], ['Notion', 'Your notes and pages.'], ['Fastmail', 'Your mail, contacts and calendars.'], ['Home Assistant', 'Your lights, heating and sensors.'], ['Another service', 'With an address you were given.'], ['A program on this computer', 'For people who know the program.']];
for (const [n] of SERVICES) ZH[n] ??= n;
const row = (name, about, inside, state = '') => `<li><details name="row"><summary><span>${t(name)}<small>${t(about)}</small></span><span><span class="small">${state && t(state)}</span>${sign('down', 'turn')}</span></summary><div class="in arrive">${inside}</div></details></li>`;
const thing = (name, about, inside, state = '') => `<details name="line"><summary><span>${t(name)}</span><span><span style="margin-right:auto">${t(about)}</span><span>${state && t(state)}</span>${sign('down', 'turn')}</span></summary><div class="in arrive">${inside}</div></details>`;
const cloudCare = (c) => `<div class="care"><p>${t('With this choice, questions for the AI and its answers go to {c} over the internet, and {c} charges your account for each one.', { c })}</p><p>${t('Your papers never do, and your calendar and to-dos do not, unless you allow it under Connectors.')}</p><p>${t("Don't use it for company or confidential information unless that is approved.")} ${t('Speech is always turned into text on this computer: no audio is sent.')}</p>${tick('agree', ZH_AGREE(c))}</div>`;
const ZH_AGREE = (c) => { const k = `I understand. Send questions to ${c}.`; ZH[k] ??= `我明白。把问题发送到 ${c}。`; return k; };
const cloudPart = (c, act) => `<div class="arrive" style="margin-top:16px"><label class="small soft" for="key" style="display:block;margin-bottom:6px">${t('Your key from {c}', { c })}</label><div class="field plain"><input id="key" type="password" autocomplete="new-password" spellcheck="false"></div><p class="small soft" style="margin:8px 0 16px">${t('A key is a long password for programs, from your account there. A ChatGPT or Claude subscription is not a key.')}</p>${cloudCare(c)}</div>`;
const ownModel = () => `<div style="margin-top:16px"><label class="small soft" for="model" style="display:block;margin-bottom:6px">${t('The model that answers')}</label><span class="pick"><select id="model"><option>${t('Whichever is loaded in LM Studio')}</option></select>${sign('down')}</span><p class="small soft" style="margin-top:12px">${t('LM Studio is ready.')} ${link('Choose the model that builds apps', 'go', 'apps-better')}</p></div>`;
const calendar = () => `<div class="tabs" role="group" aria-label="${t('Which calendar')}">${[['google', 'Google'], ['outlook', 'Outlook.com'], ['icloud', 'iCloud'], ['other', 'Other']].map(([id, n]) => `<button type="button" data-act="which" data-val="${id}" aria-pressed="${S.which === id}">${t(n)}</button>`).join('')}</div>
  <ol class="numbers tight" style="margin:20px 0">${S.which === 'google' ? `<li><span>${link("Open Google Calendar's settings", 'none')}</span></li><li><span>${t('On the left, under "Settings for my calendars", choose your calendar.')}</span></li><li><span>${t('Go down to "Secret address in iCal format" and press the copy button.')}</span></li>` : `<li><span>${t('Open its settings and look for its iCal address.')}</span></li>`}<li><span>${t('Paste it here.')}</span></li></ol>
  ${field('address', { label: 'The address you copied', hint: 'https://', go: 'Connect', act: 'connect', hide: true })}<p class="small soft" id="address-note" style="margin-top:12px">${t('The address works like a key. It is saved on this computer only.')}</p><p class="small" style="margin-top:12px">${link('Just looking? Use a made-up calendar', 'go', 'connectors-done')}</p>`;

const appsPage = (top) => head('Apps', 'Say what you want. The AI builds it for your glasses.') + `<div class="near">${top ?? wish(true)}</div>${top ? '' : `<p class="small soft ends" style="margin-top:12px"><span>${t('Built on this computer.')} ${link('Want better apps?', 'go', 'apps-better')}</span><span id="here" hidden>${link('I want it on this computer instead', 'build')}</span></p>`}
  <section style="margin-top:36px"><h2 class="sr">${t('Came with CanUEven')}</h2><ul class="three cards">${APPS.slice(0, S.all ? 12 : 6).map((a) => `${card(a)}<p>${esc(short(a))}</p></li>`).join('')}</ul></section>${S.all ? `<section><h2 style="margin-bottom:24px">${t('With friends, and for fun')}</h2><ul class="three cards">${APPS.slice(12).map((a) => `${card(a)}<p>${esc(short(a))}</p></li>`).join('')}</ul></section>` : ''}
  <div class="ends" style="margin-top:40px;align-items:center">${S.all ? '<span></span>' : btn('Show all 19', 'all')}<span class="small soft">${t('Five of these use your calendar or to-do list.')} ${link('Connect them', 'go', 'connectors')}</span></div>`;

const PAGES = {
  'home-choose': () => head('Choose your AI', 'You can change this later in Settings.') + `<section class="pair"><h2>${t('This computer')}</h2><div><p>${t('Free and private. The AI runs in a free program called LM Studio, and nothing you ask leaves this computer.')}</p><p style="margin-top:16px">${btn('Download LM Studio', 'none', { next: true })}</p><p class="small soft" style="margin-top:12px">${t('About 700 MB, from lmstudio.ai. Install it, open it once, and come back here.')}</p></div></section>
    <section class="pair"><h2>${t('Claude or ChatGPT')}</h2><div><p>${t('Works at once, also on a small computer. Your questions go to Anthropic or OpenAI, and the company charges you for each one.')}</p><div style="margin-top:16px">${field('homekey', { label: 'Paste your key', hint: 'Paste your key', go: 'Next', act: 'none', hide: true, type: 'password' })}</div><p class="small soft" style="margin-top:12px">${t('A key is a long password for programs, from your account there. A ChatGPT or Claude subscription is not a key.')}</p></div></section>`,
  'home-loading': () => head('Almost ready', 'The model is loading. That takes a minute and needs nothing from you.') + `<section class="buttons soft"><span class="spin"></span>${t('This screen goes on by itself.')}</section>`,
  'home-first': () => head('Connect your glasses', 'This computer is ready. Three steps are left.') + `<section>${setup()}</section>`,
  'home-away': () => head('Ready for the glasses', 'The page stops when the phone locks. Scan the code again.') + `<section>${setup()}</section>`,
  'home-glasses': () => next('Put your glasses on', 'The phone is connected. The display lights up when CanUEven is open.'),
  'home-question': () => next('Ask your first question', 'Tap the touchpad, ask “Why is the sky blue?”, and tap again.'),
  'home-daily': () => head('Ready', 'Tap the touchpad to talk, tap again to send.') + `<section>${wish()}</section><ul class="three home-shots near">${[APPS[0], APPS[1], APPS[3]].map((a) => card(a) + '</li>').join('')}</ul><section>${works()}</section>`,
  'home-blocked': () => head("The phone can't connect yet", 'This computer accepts no connections from other devices.') + `<section style="max-width:34em"><p>${t('Try it and the simulator work. For the glasses, use another computer, or ask IT to allow CanUEven through the firewall.')}</p><p style="margin-top:24px">${btn('Try it', 'go', { val: 'try' })}</p></section>`,
  error: () => head('LM Studio is not answering', 'Its server is off. The glasses wait until it is back.') + `<section>${btn("Start LM Studio's server", 'start', { next: true })}<p class="small soft" style="margin-top:16px">${t('Or open LM Studio and switch the server on in its Developer tab.')}</p></section><section>${rest()}</section>`,
  stopped: () => head('CanUEven has stopped', 'To start it again, double-click windows-start.bat in the CanUEven folder and leave its window open.') + `<section class="buttons soft"><span class="spin"></span>${t('This screen comes back by itself.')}</section>`,
  try: () => head('Try it', 'Ask in your own words, or press a sentence.') + `<div class="stage"><div>${lens()}<div style="margin-top:16px">${field('q', { label: 'Type a question', hint: 'Type a question', go: 'Ask', act: 'ask', hide: true })}</div></div><div style="margin-top:-10px">${said(Object.keys(ASK))}</div></div>
    <section>${line('More to say', 'Timers, lists, steps, a quiz', MORE.map(([a, l], i) => `<h3 style="margin-top:${i ? 16 : 0}px">${t(a)}</h3>${said(l)}`).join(''))}${line('Try it by voice', "With Even's simulator, in its own window", btn('Open the simulator', 'none'))}</section>`,
  apps: () => appsPage(),
  'apps-building': () => { S.job = raw('Count my push-ups'); return appsPage(working()); },
  'apps-ready': () => appsPage(`<div class="stage arrive" style="margin:0"><div class="lens"><p style="font-size:28px;line-height:40px">${t('Push-ups\n12')}</p></div><div><h2>${t('Push-Up Counter is ready')}</h2><p class="soft" style="margin-top:8px">${t('On the glasses, say “open {n}”.', { n: raw('Push-Up Counter') })}</p><p style="margin:20px 0">${btn('Try it', 'none', { next: true })}</p>${link('Details', 'none')}</div></div>`),
  'apps-hard': () => appsPage(`<div class="arrive"><h2>${t('This one is too much for the model on this computer.')}</h2><p class="soft">${t('Your wish: {n}', { n: raw('A chess game against the AI') })}</p><p class="buttons" style="margin-top:20px">${btn('Use a stronger model', 'go', { next: true, val: 'apps-better' })}${btn('Make it simpler', 'simpler')}${btn('Remove', 'go', { val: 'apps' })}</p></div>`),
  'apps-better': () => appsPage(`${wish(true)}<form id="better" class="arrive" style="margin-top:24px">${radio('builder', [['On this computer', 'Free and private. Good for simple apps.'], ['Claude or GPT', 'Better apps, about 10 to 84 cents each. Needs your own key.']])}<div id="better-more"></div><p class="buttons" style="margin-top:16px" id="better-end">${btn('Done', 'go', { val: 'apps' })}</p></form>`),
  'app-open': () => { const a = S.app; S.lens = a; return `<p style="margin:-32px 0 0">${`<button type="button" class="back" data-act="go" data-val="apps">${sign('back')}${t('Apps')}</button>`}</p>${`<h1 tabindex="-1">${esc(nameOf(a))}</h1>`}
    <div class="stage"><div>${lens()}${touches()}<div id="own">${ownPart()}</div></div><div><p>${esc(aboutOf(a))}</p><p class="soft" style="margin-top:12px">${t('On the glasses, say “open {n}”.', { n: nameOf(a) })}</p>
    <ul style="margin-top:20px;display:grid;gap:12px" id="end"><li>${link('Make it my own', 'own', '', `aria-expanded="${S.own === 'ask'}"`)}</li><li>${link('Put away', 'away')}</li></ul></div></div>`; },
  things: () => head('My things', 'What you give the glasses. It stays on this computer.') + `<section>${field('send', { label: 'Send to glasses', hint: 'A text to read on the glasses', go: 'Send', act: 'none' })}</section><section>${thing('Papers', 'Ask about a lease or a manual', btn('Add a paper', 'none')) + thing('Notes', 'Things you ask it to remember', `<div class="care"><p>${t('What you ask it to remember is kept in a file on this computer. Never let it keep passwords or card numbers.')}</p>${tick('notes', 'I understand. Switch notes on.')}</div>`, 'Off') + thing('Talks', 'Speak without notes', btn('Write a talk', 'none'), '1') + thing('Flash cards', 'Practise what you want to know', btn('Write cards', 'none')) + thing('Names', 'Names it should hear right', field('nm', { label: 'Name', hint: 'Name', go: 'Add', act: 'none', hide: true }), '4')}</section>`,
  connectors: () => head('Connectors', 'Let the glasses look at your calendar, to-dos and notes.') + `<section class="pair"><div><h2>${t('Your calendar')}</h2><p class="small soft" style="margin-top:4px">${t('Only read, never changed')}</p></div><div>${calendar()}</div></section>` + services(),
  'connectors-done': () => head('Connectors', 'Let the glasses look at your calendar, to-dos and notes.') + `<section class="arrive"><h2>${t('Your calendar is connected.')}</h2><p class="soft">${t('Only read, never changed')}</p><p class="buttons" style="margin-top:20px">${btn('Open Next Meeting', 'open', { next: true, val: 'next-meeting' })}${btn('Change', 'go', { val: 'connectors' })}</p></section>` + services(),
  settings: () => head('Settings') + `<form id="choices"><section class="pair"><h2>${t('Where the answers come from')}</h2><div>${radio('from', [['LM Studio on this computer', 'Private. Questions and answers never leave this computer.'], ['ChatGPT', 'Needs the internet and your own key from OpenAI.'], ['Claude', 'Needs the internet and your own key from Anthropic.']])}<div id="from-more">${ownModel()}</div></div></section>
    <section class="pair"><h2>${t('Hearing')}</h2><div><span class="pick" style="margin-bottom:12px"><select aria-label="${t('Questions are spoken in')}"><option>${t('Questions in English or Mandarin')}</option><option>${t('Questions in English only')}</option><option>${t('Questions in Mandarin only')}</option></select>${sign('down')}</span>${tick('better', 'Hears better', 'Fewer mistakes, above all in Mandarin and noise.')}<div id="licence" class="care arrive" hidden><p>${t('It also shows your words while you speak: for that, the sound goes to this computer as you speak.')}</p><p style="padding-bottom:4px">${t('Downloads 243 MB once. Its licence says “for reference and learning purposes only”: read it before using it for work.')} ${link('Read the licence', 'none')}</p></div>${tick('self', 'Send by itself', 'After two seconds of quiet. It can cut you off if you pause to think.')}</div></section>
    <section class="pair"><h2>${t('Updates')}</h2><div class="ends"><span id="version" class="soft">${t('Version 0.5.0')}</span>${link('Look for an update', 'update')}</div></section>
    <section>${line('Work IQ', 'Off', `<p>${t('Answers from your own work in Microsoft 365. Check first that your company allows it.')}</p><p style="margin-top:16px">${btn('Set it up', 'none')}</p>`)}${line('Thinking', 'Off', radio('think', [['Off'], ['Think first: slower, can help with hard questions'], ['Think first, and show it']]))}${line('Away from this Wi-Fi', 'Not set up', `<label for="away">${t('An https:// address for this computer, for example from Tailscale. Leave empty on the same Wi-Fi.')}</label><div class="field plain" style="margin-top:12px"><input id="away" type="text" placeholder="https://"></div>`)}${line('A window of its own', 'Off', radio('window', [['Off'], ['On', 'Uses a program called Electron, about 100 MB, downloaded at the next start. Company computers often block it.']]))}</section>
    <div class="save arrive" id="save" hidden><span role="status">${t('Not saved yet')}</span>${btn('Undo', 'undo')}${btn('Save', 'save', { next: true, id: 'save-go' })}</div></form>`,
};
const services = () => `<section class="pair"><div><h2>${t('To-dos, notes and more')}</h2><p class="small soft" style="margin-top:4px">${t('You sign in at the service. CanUEven never sees your password. Not yet tried with real accounts.')}</p></div><div><ul class="rows" style="margin-top:-12px">${SERVICES.slice(0, S.more ? 8 : 4).map(([n, a]) => row(n, a, btn('Connect', 'none', { next: true }))).join('')}</ul>${S.more ? '' : `<p style="margin-top:12px">${btn('Show all 8', 'more')}</p>`}</div></section>
  <section>${line('Who sees it', 'The service, your phone and the AI', ['The service gets only the words needed to look something up, such as "wifi note".', 'Its answer goes to your glasses through the phone. CanUEven does not save it. An app you allowed to look can keep what it saw.', 'The AI reads it only when your question needs that. LM Studio may keep that question in its own log.'].map((x) => `<p style="margin-bottom:12px">${t(x)}</p>`).join('') + tick('tls', 'Show it only over an encrypted connection', 'On ordinary Wi-Fi these answers are not encrypted. This also applies to apps that looked there.'))}</section>`;
const ownPart = () => !S.own ? '' : S.own === 'ask' ? `<div class="arrive" style="margin-top:24px">${field('change', { label: 'What should be different?', hint: 'Make the text larger', go: 'Change it', act: 'change' })}<p class="small soft ends" style="margin-top:12px"><span>${t('You get your own version. The original stays.')}</span>${link('Cancel', 'own')}</p></div>`
  : S.own.startsWith('done:') ? `<div class="job arrive" style="margin-top:12px"><div><h3>${t('Changed: {n}', { n: S.own.slice(5) })}</h3></div>${btn('Undo', 'own-undo')}${btn('Change it again', 'own-again')}</div>`
    : `<div class="job arrive" style="margin-top:12px"><span class="spin"></span><div><h3>${t('Changing: {n}', { n: S.own })}</h3></div>${btn('Stop', 'own-undo')}</div>`;

// ---- the page on the phone. Talk needs the glasses' microphone: in an ordinary browser the field takes its place ----
const low = () => S.low === 'type' || state === 'phone-browser' ? `${field('q', { label: 'Type a question', hint: 'Type a question', go: 'Ask', act: 'ask', hide: true })}${state === 'phone-browser' ? btn('Picture', 'none').replace('btn', 'btn wide') : btn('Talk instead', 'low') + btn('Picture', 'none')}`
  : S.lens?.id ? `<button type="button" class="btn next talk" data-act="touch">${t('Tap')}</button>${btn('Swipe up', 'touch')}${btn('Swipe down', 'touch')}${btn('Double tap', 'shut')}`
    : `<button type="button" class="btn next talk" data-act="talk">${S.low === 'hear' ? t('Tap to send') : sign('mic') + t('Talk')}</button>${btn('Type', 'low', { val: 'type' })}${btn('Picture', 'none')}`;
const phone = () => `<div class="phone"><h1 class="sr">CanUEven</h1><div class="lens" id="lens" role="region" aria-live="polite" aria-label="${t('What the glasses show')}">${S.low === 'hear' ? `<p>${t('Listening')}</p>` : S.lens?.id ? `<canvas data-app="${S.lens.id}" role="img" aria-label="${esc(nameOf(S.lens))}"></canvas>` : `<p>${S.lens ? t(S.lens) : `${t('Local AI ready.')}<br><span style="opacity:.72">${t('Tap to talk.')}</span>`}</p>`}</div>
  <main>${S.lens && !S.lens.id ? said(['Tell me more', 'Shorter', 'Explain it simply', 'In Mandarin', "That's not what I said"], 'then') + `<p style="margin-top:12px">${link('New conversation', 'shut')}</p>`
    : S.lens?.id ? `<p class="soft">${esc(aboutOf(S.lens))}</p>` : `<h2 class="sr">${t('Tap one, or say it')}</h2>${said(['Open Time Plan', 'What time is it in Tokyo?', 'Remind me at three to call home', 'Shopping list with milk, eggs and bread'])}<div style="margin-top:8px">${line('More to say', '', MORE.map(([, l]) => said(l)).join(''))}${line('The touchpad', '', facts([['Tap', 'Talk, then send'], ['Swipe', 'Move'], ['Double tap', 'Close']]))}<button type="button" class="soft" style="min-height:48px" data-act="lang" lang="${lang === 'en' ? 'zh' : 'en'}">${lang === 'en' ? '中文' : 'English'}</button></div>`}</main>
  <div class="low${S.lens?.id && S.low !== 'type' ? ' four' : ''}" id="low">${low()}</div></div>`;

const MENU = [['home', 'Home'], ['try', 'Try it'], ['apps', 'Apps'], ['things', 'My things'], ['connectors', 'Connectors'], ['settings', 'Settings']];
const menuOf = (s) => /^(home|error|stopped)/.test(s) ? 'home' : /^app/.test(s) ? 'apps' : s.split('-')[0];
let state = '', shown = '', dirty = false;
function rail() {
  const r = $('.rail'), at = MENU.findIndex(([id]) => id === menuOf(state)), key = `${lang}${S.cloud}${dirty}`;
  if (r.dataset.key !== key) { r.dataset.key = key; r.innerHTML = `<span class="name">${MARK}CanUEven</span><button type="button" class="menu-open" data-act="menu" aria-expanded="false" aria-label="${t('Menu')}">${sign('menu')}</button><div class="menu">${MENU.map(([id, n]) => `<button type="button" data-act="go" data-val="${id}">${t(id === 'settings' && dirty ? 'Settings: not saved' : n)}</button>`).join('')}</div>
    <footer class="small"><p class="where${S.cloud ? ' away' : ' soft'}">${S.cloud ? t('Questions go to {c}', { c: S.cloud }) : t('Private, on this computer')}</p><button type="button" class="soft lang" style="height:32px;margin-top:4px" data-act="lang" lang="${lang === 'en' ? 'zh' : 'en'}">${lang === 'en' ? '中文' : 'English'}</button></footer>`; }
  $$('.menu button', r).forEach((b, i) => i === at ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('.menu', r).style.setProperty('--at', at); $('.where', r).hidden = state === 'home-choose';
}
function draw(focus) {
  const open = shown === state ? $$('main details').map((d) => d.open) : []; shown = state;      // what a person opened stays open
  document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en';
  if (state === 'sheet') $('#root').innerHTML = `<div class="sheet">${SHEET.map(([n], i) => `<figure><canvas data-sheet="${i}"></canvas><figcaption>${esc(n)}</figcaption></figure>`).join('')}</div>`;
  else if (state.startsWith('phone')) $('#root').innerHTML = phone();
  else {
    if (!$('.app')) $('#root').innerHTML = `<div class="app"><nav class="rail" aria-label="CanUEven"></nav><main></main></div>`;
    rail(); $('.rail').classList.remove('open'); $('main').innerHTML = PAGES[state]();
  }
  $$('main details').forEach((d, i) => { if (open[i]) d.open = true; });
  paintAll();
  const el = focus && $(focus); if (el) el.focus({ preventScroll: focus === 'h1' });
}
function paintAll() {
  for (const c of $$('canvas')) {
    const d = c.dataset, app = byId.get(d.app), big = !c.classList.contains('shot'); let shapes, even = true;
    if (d.sheet) shapes = SHEET[d.sheet][1];
    else if (d.glass) shapes = GLASS[d.glass][lang];
    else { const p = app.pic[lang] ?? app.pic.en; even = app.pic.even; shapes = big ? p.full ?? [...p.shapes, { text: p.bottom ?? '', at: [16, 270], size: 20, light: 8, room: WIDTH - 24 }] : p.shapes; }
    const k = 2, x = c.getContext('2d', { willReadFrequently: true }); c.width = WIDTH * k; c.height = HEIGHT * k; paint(x, shapes);
    if (even) {                                                    // as the glasses show it: even the faintest step is well above black
      const im = x.getImageData(0, 0, c.width, c.height), v = im.data;
      for (let i = 0; i < v.length; i += 4) { const l = v[i] / 17; v[i] = v[i + 1] = v[i + 2] = l < .5 ? l * 170 : Math.min(255, 85 + 21 * l); }
      x.putImageData(im, 0, 0);
    }
    x.setTransform(k, 0, 0, k, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = getComputedStyle(c).color; x.fillRect(0, 0, WIDTH, HEIGHT);
  }
}
const say = (text) => { $('#say').textContent = text; };
let focusNext = '', timer = 0;
function go(to, focus) { if (to === 'home') to = S.home; if (`#${to}` === location.hash) return draw(focus); focusNext = focus ?? 'h1'; location.hash = to; }
function route() {
  const to = location.hash.slice(1) || 'home-daily'; clearTimeout(timer);
  state = to === 'sheet' || to.startsWith('phone') || PAGES[to] ? to : 'home-daily';
  if (state.startsWith('home')) S.home = state;
  if (state !== 'app-open') S.own = '';
  if (!/^(home|apps)/.test(state) || state === 'apps') S.job = '';
  S.low = state === 'phone-type' ? 'type' : ''; S.lens = state === 'phone-answer' ? 'It is 11:38 PM in Tokyo.' : state === 'phone-app' ? APPS[4] : null;
  if (state !== 'settings') S.from = 'lm';
  draw(focusNext); focusNext = ''; scrollTo(0, 0);
}
addEventListener('hashchange', route);

const need = (id) => { const v = $(id).value.trim(); if (!v) $(id).focus(); return v; };
const keyIn = () => !!$('#key')?.value.trim(), agreed = () => !!$('[name=agree]')?.checked;
/** The bar says what is missing; Save stays grey until then. */
function bar() {
  const cloud = S.from !== 'lm', ok = !cloud || (keyIn() && agreed()); dirty = true; $('#save').hidden = false; rail();
  $('#save span').textContent = raw(ok ? 'Not saved yet' : !keyIn() && !agreed() ? 'To save, add your key and tick the box.' : !keyIn() ? 'To save, add your key.' : 'To save, tick the box.');
  const b = $('#save-go'); b.classList.toggle('next', ok); b.setAttribute('aria-disabled', !ok);
}
const ACT = {
  go: (v) => go(v), menu: (v, b) => b.setAttribute('aria-expanded', $('.rail').classList.toggle('open')), lang: () => { lang = lang === 'en' ? 'zh' : 'en'; draw('[data-act=lang]'); },
  code: () => { S.code = !S.code; draw('[data-act=code]'); if (S.code) $('.setup').scrollIntoView({ block: 'end' }); }, open: (v) => { S.app = byId.get(v); go('app-open'); },
  all: () => { S.all = true; draw(); $$('.card > button')[6].focus(); }, more: () => { S.more = true; draw(); $$('.rows summary')[4].focus(); },
  build: () => { const v = need('#want'); if (!v) return; S.wish = ''; S.job = v; draw('[data-act=stop]'); say(raw('Building: {n}', { n: v })); }, stop: () => { S.wish = S.job; S.job = ''; if (state === 'apps-building') return go('apps', '#want'); draw('#want'); },
  idea: (v) => { const w = $('#want'); w.value = raw(v); typed(w); w.focus(); $('#ideas').hidden = true; }, simpler: () => { S.wish = raw('A chess game against the AI'); go('apps', '#want'); },
  own: () => { S.own = S.own ? '' : 'ask'; draw(S.own ? '#change' : '[data-act=own]'); }, 'own-undo': () => { clearTimeout(timer); S.own = ''; draw('[data-act=own]'); }, 'own-again': () => { S.own = 'ask'; draw('#change'); },
  change: () => { const v = need('#change'); if (!v) return; S.own = v; draw('[data-act=own-undo]'); timer = setTimeout(() => { S.own = `done:${v}`; draw('[data-act=own-undo]'); }, 1800); },
  away: () => { $('#end').innerHTML = `<li class="arrive">${t('Put {n} away? What it has kept is deleted.', { n: nameOf(S.app) })}</li><li class="buttons">${btn('Put away', 'go', { val: 'apps' })}${btn('Keep it', 'keep', { id: 'keep' })}</li>`; $('#keep').focus(); }, keep: () => draw('[data-act=away]'),
  ask: (v) => { if (!v) { v = need('#q'); if (!v) return; } if (v.startsWith('Make me an app')) { S.wish = raw(v); return go('apps', '#want'); }
    S.low = ''; S.lens = ASK[v] || 'This page is a sample. In CanUEven the answer comes from your model.'; draw(); say($('#lens').textContent || $('#lens canvas')?.getAttribute('aria-label') || ''); if (innerWidth < 801) $('#lens').scrollIntoView({ block: 'nearest' }); },
  then: () => { S.lens = 'This page is a sample. In CanUEven the answer comes from your model.'; draw(); }, shut: () => { S.lens = null; draw('.talk'); }, talk: () => { if (S.low === 'hear') return ACT.ask('What time is it in Tokyo?'); S.low = 'hear'; draw('.talk'); }, low: (v) => { S.low = v; draw(v ? '#q' : '.talk'); },
  which: (v) => { S.which = v; draw(`[data-val=${v}]`); }, connect: () => { if (!$('#address').value.trim()) { const n = $('#address-note'); n.textContent = raw('Paste the address first.'); n.style.color = 'var(--stop)'; $('#address').closest('.field').classList.add('wrong'); $('#address').setAttribute('aria-describedby', 'address-note'); return $('#address').focus(); } go('connectors-done'); },
  start: (v, b) => { b.setAttribute('aria-disabled', 'true'); b.innerHTML = `<span class="spin"></span>${t('Starting...')}`; setTimeout(() => go('home-daily'), 1400); }, update: () => { $('#version').textContent = raw('This is the newest version.'); },
  save: (v, b) => { if (b.getAttribute('aria-disabled') === 'true') return (keyIn() ? $('[name=agree]') : $('#key')).focus(); S.cloud = S.from === 'lm' ? '' : S.from; dirty = false; rail(); $('#save').hidden = true; $('h1').focus({ preventScroll: true }); say(raw('Saved')); }, undo: () => { dirty = false; S.from = 'lm'; draw('h1'); },
  none: () => {}, touch: () => {},
};
document.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) ACT[b.dataset.act]?.(b.dataset.val, b); });
document.addEventListener('submit', (e) => { e.preventDefault(); ACT[e.target.dataset.act]?.(''); });
/** Words in a field: its button becomes the next step. */
function typed(el) { const some = !!el.value.trim(); el.closest('.field')?.querySelector('.btn')?.classList.toggle('next', some); el.closest('.field')?.classList.remove('wrong'); if (el.id === 'want') { $('#ideas').hidden = some; if ($('#here')) $('#here').hidden = !some; } }
document.addEventListener('focusin', (e) => { if (e.target.id === 'want' && !e.target.value.trim() && state === 'apps') $('#ideas').hidden = false; });
document.addEventListener('focusout', (e) => { if (e.target.closest?.('#wish')) setTimeout(() => { if ($('#ideas') && !$('#wish').contains(document.activeElement)) $('#ideas').hidden = true; }, 150); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (state === 'app-open' && !e.target.matches('input')) go('apps'); else if (e.target.closest?.('#wish')) $('#ideas').hidden = true; } });
document.addEventListener('input', (e) => { const f = e.target; if (f.matches('.field input')) typed(f);
  if (f.name === 'builder') { const cloud = f.value === '1'; $('#better-more').innerHTML = cloud ? cloudPart('Anthropic') : ''; $('#better-end').innerHTML = cloud ? btn('Use Claude', 'none', { next: false, off: true }) : btn('Done', 'go', { val: 'apps' }); }
  if (f.closest('#choices')) { if (f.name === 'from') { S.from = ['lm', 'OpenAI', 'Anthropic'][f.value]; $('#from-more').innerHTML = S.from === 'lm' ? ownModel() : cloudPart(S.from); } if (f.name === 'better') $('#licence').hidden = !f.checked; bar(); } });
route();
