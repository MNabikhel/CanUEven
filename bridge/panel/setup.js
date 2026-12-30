// What Home shows: one state at a time, whose name is the title. How far the phone and the glasses got is worked out
// in steps, and the one that is stuck says what to do. What is known comes from this computer (is the model
// ready, when did a phone last reach it) and from the page on the phone (does it have the
// glasses, how did the last spoken question go; never what was asked).
const HERE_MS = 75000;                                      // the phone's page gives a sign of life every 30 seconds
const BROWSER_MS = [2 * 60000, 30 * 60000];                 // how long after the phone's browser the Even app is missed, and until when
const LONG_MS = 90000;                                      // nothing after this long: say what usually stops it

/** The steps: [{ title, state: 'ok' | 'bad' | 'busy' | '', detail }]. Only the first one that is not
 *  done has a detail; those after it wait. */
export function setupSteps({ health, pc, setup, nowhere = false, openFor = 0, now = Date.now() }) {
  const seenAt = pc?.phoneSeenAt || 0, here = seenAt > 0 && now - seenAt < HERE_MS;
  const recent = (at) => at > seenAt && now - at < 2 * 60000;
  const glasses = setup?.glasses || '', asked = setup?.asked || '', steps = [];
  const step = (title, ok, state, detail) => steps.push(ok ? { title, state: 'ok', detail: '' } : { title, state, detail });

  // why it is not says the title of Home (homeState)
  step('This computer is ready', Boolean(health?.ok), health && !health.ok && (health.stt?.loading || health.llm?.starting) ? 'busy' : nowhere ? '' : 'bad', '');

  // the phone's camera opened the page, and then no Even app came: the network is not what stops it
  const camera = setup?.browserAt || 0, since = now - camera;
  const onlyBrowser = !here && camera > 0 && since >= BROWSER_MS[0] && since < BROWSER_MS[1] && !(pc?.encryptedOnly && pc.phoneRefusedAt > camera);
  const wifi = pc?.targets?.some((t) => t.kind === 'wifi');
  if (pc?.localOnly && !pc.targets?.length) step('The phone opened CanUEven', here, 'bad', 'CanUEven listens only to this computer, so the phone cannot reach it.');
  else if (pc?.encryptedOnly && recent(pc.phoneRefusedAt || 0)) step('The phone opened CanUEven', false, 'bad', 'It came over plain Wi-Fi. While Work IQ is on it needs an encrypted connection. Choose that way under the steps, then scan the code again.');
  else if (!here && pc?.addressChanged) step('The phone opened CanUEven', false, 'bad', 'The address has changed. Scan the code again on your phone.');
  else if (!here && recent(pc?.phoneOldCodeAt || 0)) step('The phone opened CanUEven', false, 'bad', 'A phone came with an old code. Scan the code on this screen.');
  else if (onlyBrowser) step('The phone opened CanUEven', false, 'bad', pc.targets?.[0]?.kind !== 'wifi' ? "Your phone's browser reached this computer, so the connection works. In the Even app, open Even Hub and scan the code there." : "Your phone's browser reached this computer, so the Wi-Fi and the firewall let it through. In the Even app, open Even Hub and scan the code there. On an iPhone, also check Settings, Privacy & Security, Local Network: the Even app must be allowed.");
  else if (!here && seenAt) step('The phone opened CanUEven', false, '', 'It was connected before and is not now. The page stops when the phone locks: scan the code again.');
  else step('The phone opened CanUEven', here, openFor > LONG_MS ? 'bad' : '', openFor > LONG_MS
    ? `No phone has reached this computer yet. ${wifi ? "Check that the phone is on this computer's Wi-Fi (not a guest network, and not on mobile data). If it is, this computer's firewall is the usual reason: open \"It does not connect\"." : 'Check which way in is chosen under the steps, and that it is switched on at the phone too.'}`
    : 'Scan the code on this screen with the Even app.');

  step('The glasses show it', glasses === 'glasses', glasses ? 'bad' : '', {
    browser: "The page is open in an ordinary browser, not in the Even app. The phone's camera does that. In the Even app, open Even Hub and tap Scan QR there.",
    refused: 'The Even app has the page, but the glasses did not take it. Put the glasses on, check in the Even app that they are connected, then scan the code again.',
    lost: 'The Even app lost the glasses. Take them out of the case and keep them near the phone. If they do not come back, scan the code again.',
  }[glasses] ?? 'Put the glasses on. They light up when the page is open.');

  step('Your first question was answered', asked === 'answered', asked ? 'bad' : '', {
    microphone: 'The microphone did not start. Allow the microphone for the Even app in the phone\'s settings, then tap the touchpad again.',
    silent: 'The microphone worked, but heard nothing. Wait until the display says "Listening...", then speak at your normal volume.',
    failed: 'The question got no answer. Ask one under "Try it" on this computer: if that works, ask again on the glasses. If not, it says what is wrong.',
  }[asked] ?? 'Tap the touchpad, ask "Why is the sky blue?", and tap again.');

  const stuck = steps.findIndex((s) => s.state !== 'ok');
  return steps.map((s, i) => (stuck >= 0 && i > stuck ? { title: s.title, state: '', detail: '' } : s));
}

/** Is a phone connected now? */
export const phoneHere = (pc, now = Date.now()) => Boolean(pc?.phoneSeenAt) && now - pc.phoneSeenAt < HERE_MS;

/** Does a phone that is here have the glasses? */
export const glassesHere = (pc, setup, now = Date.now()) => setupSteps({ health: { ok: true }, pc, setup, now })[2].state === 'ok';

/** Has an Even app opened the code here, whatever its glasses did with it? Then it has its Scan QR button: its owner signed in at Even's site. */
export const evenAppCame = (setup) => Boolean(setup?.met || ['refused', 'lost'].includes(setup?.glasses));

const START = { win32: ['double-click windows-start.bat in the CanUEven folder', 'double-click CanUEven on the desktop'], darwin: ['double-click mac-start.command in the CanUEven folder', 'open CanUEven from Applications in your home folder'], linux: ['run linux-start.sh in the CanUEven folder', 'open CanUEven from the app menu'] };
/** How to start it again on this kind of computer. shortcut: there is one that starts this folder (panel/shortcut.js). */
export const startAgain = (platform, shortcut = false) => `To start it again, ${(START[platform] ?? START.linux)[shortcut ? 1 : 0]} and leave its window open.`;

/** No way in for the phone: why, as [state, title, sentence]. null: there is one, or it is not known yet. */
export const noWayIn = (pc) => (!pc || pc.targets?.length ? null : pc.localOnly ? ['blocked', "The phone can't connect yet", 'This computer accepts no connections from other devices.']
  : pc.encryptedOnly ? ['no safe way', 'The phone needs an encrypted way in', 'Work IQ is on, and no encrypted connection is set up.']
    : ['no network', 'No network connection', 'Connect this computer to Wi-Fi. The code appears by itself.']);

/** All that IT has to allow for a first start: the same words as in the start window (app/fetch-parts.mjs, the start files). */
export const FOR_IT = 'For IT, everything the first start needs, in one request: nodejs.org (only if the computer has no Node.js), registry.npmjs.org (the app parts), huggingface.co and *.hf.co (the speech model; the servers its files come from change, so far us.aws.cdn.hf.co and us.gcp.cdn.hf.co).';
/** What Home gives a person to send to IT where the network stopped the speech model: two sentences, or null. No address of this copy, no key. */
export const textForIt = (h) => (h?.stt.forIt && !h.stt.ok && !h.stt.loading ? [FOR_IT, `Where it stopped: server ${h.stt.forIt.server}, code ${h.stt.forIt.code}, Node.js ${h.stt.forIt.node}.`] : null);

/** Which parts of Home (panel.html) each state shows under its title. */
export const HOME_PARTS = {
  starting: [], 'try first': ['home-try'], loading: ['home-wait'], first: ['connect'], away: ['connect'], glasses: ['home-glass'], question: ['home-glass'], daily: ['home-build', 'works'],
  blocked: ['cannot'], 'no network': ['cannot'], 'no safe way': ['cannot'], fault: ['fix', 'works'], 'no model': ['fix', 'works'], 'model gone': ['works'], 'not loaded': ['works'], stopped: ['home-wait'],
};
/** Why nothing can be heard ends with "Typed questions on Try it still work.": not true while no AI answers. zh: the same in its Chinese words (screens.js). */
export const withoutTyped = (why, zh = false) => (zh ? why.replace('在“试一试”里仍然可以打字提问。', '') : why.replace(/ ?Typed questions on Try it still work\./, ''));
/** What Home shows now: { state, title, lead, stuck, scan }. stuck: the lead says what needs putting right. Answers in English.
 *  scan: a phone that is connected can be read along until it has scanned the code again (#scan-again). Not where the code stands anyway, nor over what stops everything.
 *  code: the code for the phone stands there too, because the phone can come before the AI does.
 *  hearing: why nothing can be heard, where something else comes first: one quiet line under it (#home-hearing). '' while the speech model is on its way.
 *  health: null when CanUEven no longer answers. lm: what LM Studio is doing. getting: how far a download is, in words.
 *  before: a question on the glasses was answered on an earlier day, so a morning does not begin with the first one again. */
export function homeState({ health: h, pc, setup, lm = null, getting = '', platform = pc?.platform, shortcut = false, before = false, openFor = 0, now = Date.now() }) {
  const hearing = !h || h.stt.ok || h.stt.loading ? '' : withoutTyped(h.stt.error ?? '');
  const is = (state, title, lead = '', stuck = false) => ({ state, title, lead, stuck, hearing: state === 'starting' ? '' : hearing, scan: pc?.phoneWay === 'open' && ['glasses', 'question', 'daily'].includes(state) });
  if (!h) return is('stopped', 'CanUEven has stopped', startAgain(platform, shortcut));
  const { llm, stt } = h, own = !llm.cloud, tooBig = Boolean(llm.ok && own && llm.loaded === false && !llm.loading && lm?.model?.tooBig && lm.suggestion), none = !llm.ok && llm.code === 'no model' && Boolean(lm?.inUse);
  // what the phone needs, or can do, while the AI or the hearing is not there. fault: what is wrong is said alone
  const meanwhile = (what, fault = false) => {
    const next = pc ? homeState({ health: { llm: { ok: true }, stt: { ok: true } }, pc, setup, before, openFor, now }) : {};
    const code = ['first', 'away'].includes(next.state) || (next.state === 'glasses' && !setup?.glasses);      // a page that has just opened says within seconds whether it has the glasses
    if (fault) return { ...what, code };
    if (next.stuck && next.state !== 'question') return { ...what, lead: next.lead, stuck: true, code };      // its camera opened the page, or the glasses did not take it
    if (code) return { ...what, lead: `${what.lead} Meanwhile, connect your glasses.`, code };
    if (!['glasses', 'question', 'daily'].includes(next.state)) return what;                                   // no way in, or not asked yet
    return { ...what, lead: stt.ok ? `${what.lead} Your phone is connected: timers and lists work already.` : `${what.lead} Your phone is connected.` };
  };
  const locked = (step) => (step.state === 'bad' && pc.phoneSeenAt ? step.detail : 'The page stops when the phone locks. Scan the code again.');      // a phone was here, or on an earlier day
  if (!llm.ok && own && ['no model', 'not loaded'].includes(llm.code) && !lm) return is('starting', 'Looking for LM Studio...', 'Checking the model and the hearing.');      // whether one is on its way, or what else is in memory, is known only from it
  if (getting) return meanwhile(is('loading', 'Getting a model', 'It is used as soon as it is here.'));
  if (!llm.ok && own && (llm.none || lm?.missing || lm?.unopened)) {
    const [, phone, glasses] = setupSteps({ health: { ok: true }, pc, setup, now });
    if (glasses.state === 'ok') return is('try first', 'Your glasses are connected', `${stt.ok ? 'Timers and lists work already. ' : ''}For questions, choose an AI.`);
    if (phone.state === 'ok' && glasses.state === 'bad') return is('try first', setup.glasses === 'browser' ? 'Connect your glasses' : 'Put your glasses on', glasses.detail, true);
    if (pc?.phoneSeenAt && phone.state !== 'ok' && !noWayIn(pc)) return is('try first', 'Ready for the glasses', locked(phone), phone.state === 'bad');
    return is('try first', 'Try it now', 'This is what the glasses show. No glasses and no AI needed.');
  }
  if ((none || tooBig) && lm.download?.error) return meanwhile(is('no model', 'The download did not work', lm.download.error, true), true);
  if (tooBig) return meanwhile(is('no model', 'This model is too large', `The model in LM Studio needs more memory than this computer has. ${lm.suggestion.name} (${lm.suggestion.gb} GB) fits.`), true);
  if (llm.loading || (none && lm.model)) return meanwhile(is('loading', 'Almost ready', llm.loading && llm.name ? `${llm.name} is loading.` : 'The model is loading.'));      // just downloaded: the health answer does not know it yet
  if (none && !lm.suggestion) return is('fault', 'A model is missing', llm.error);      // none that fits can be offered: the reason, and the settings
  if (none) return meanwhile(is('no model', 'One thing is missing: a model', 'Download one here.'));
  if (!llm.ok && own && (lm?.starting || llm.starting)) return meanwhile(is('loading', 'Almost ready', 'LM Studio is starting.'));
  if (!llm.ok && own && llm.code === 'unreachable') return meanwhile(is('fault', 'LM Studio is not answering', lm?.startWhy || (llm.at && llm.at !== 'here' ? llm.error : 'Its server is off. The glasses wait until it is back.')), true);
  // what puts these two right stands under the title: the list of models, or the button that makes room (panel/model.js)
  if (llm.code === 'model gone' && llm.name) return is('model gone', 'Choose another model', `LM Studio no longer has ${llm.name}.`);
  if (llm.code === 'not loaded' && llm.name) {
    const others = (lm?.model?.inWay ?? []).map((m) => m.name);
    return is('not loaded', `${llm.name} did not load`, others.length > 1 ? `${others.join(', ')} are loaded too and may be taking the memory. Unloading them deletes nothing.`
      : others.length ? `${others[0]} is loaded too and may be taking the memory. Unloading it deletes nothing.` : 'There may be too little memory. Close some programs and try again, or choose a smaller model.');
  }
  if (!llm.ok) return is('fault', llm.code === 'token' && own ? 'LM Studio asks for a token' : 'The AI is not answering', llm.error);
  if (!stt.ok) return stt.loading ? meanwhile(is('loading', 'Almost ready', stt.error))
    : { ...is('fault', 'The hearing is not ready', stt.error), hearing: '', code: Boolean(pc?.targets?.length && !pc.phoneSeenAt && !before) };   // typed questions work: the phone can still come
  if (!pc) return is('starting', 'Starting...', 'Checking the phone and the glasses.');

  const [, phone, glasses, asked] = setupSteps({ health: { ok: true }, pc, setup, openFor, now });
  if (phone.state !== 'ok') {
    if (noWayIn(pc)) return is(...noWayIn(pc));
    if (pc.phoneSeenAt || before) return is('away', 'Ready for the glasses', locked(phone), phone.state === 'bad' && Boolean(pc.phoneSeenAt));
    return is('first', 'Connect your glasses', phone.state === 'bad' ? phone.detail : 'This computer is ready.', phone.state === 'bad');
  }
  if (glasses.state !== 'ok') {
    if (setup?.glasses === 'browser') return is('first', 'Connect your glasses', glasses.detail, true);       // the code has to be scanned again, in the Even app
    if (setup?.glasses === 'refused' && pc.phoneWay !== 'open') return is('first', 'Put your glasses on', glasses.detail, true);      // the same. An old code has its own button (scan)
    return is('glasses', 'Put your glasses on', glasses.state === 'bad' ? glasses.detail : 'The phone is connected. Your glasses light up when CanUEven is open on it.', glasses.state === 'bad');
  }
  if (asked.state === 'bad') return is('question', 'The last question did not work', asked.detail, true);
  if (asked.state !== 'ok' && !before) return is('question', 'Ask your first question', 'Tap the touchpad, ask “Why is the sky blue?”, and tap again.');
  return is('daily', 'Ready', 'Tap the touchpad to talk, tap again to send.');
}

// How what the phone says travels (server.mjs, phoneWayNow). Sealed is not secure, and is never called so: docs/security.md, "The same Wi-Fi"
const PHONE_WAY = {
  open: 'Connected on the same Wi-Fi, with an old code. Not encrypted: others on this network may be able to read along. Scan the code on Home again.',
  sealed: 'Connected on the same Wi-Fi. Hidden from people who only listen, not from someone who tampers with the network.',
  old: 'Connected over an encrypted connection, with an old code that will stop working. Scan the code on Home again.',
  encrypted: 'Connected over an encrypted connection.',
};
/** The same in one line for Settings. */
export const phoneWay = (pc, now = Date.now()) => (pc?.phoneSeenAt && now - pc.phoneSeenAt < HERE_MS && PHONE_WAY[pc.phoneWay]) || 'No phone is connected now.';

/** What is running, one fact a line: [[name, how it is, is it well]]. said: why nothing can be heard stands on Home already, as its last line. */
export function homeFacts({ health: h, pc, setup, said = false, now = Date.now() }) {
  if (!h) return [];
  const { llm, stt, workIq } = h, at = (where) => (where === 'network' ? 'on another computer in your network' : `at ${where}, over the internet`);
  const here = Boolean(pc?.phoneSeenAt) && now - pc.phoneSeenAt < HERE_MS, shows = here && setup?.glasses === 'glasses';
  return [
    ['Model', !llm.ok ? 'Not ready' : `Ready, ${llm.cloud ? `at ${llm.provider}, over the internet` : llm.at && llm.at !== 'here' ? at(llm.at) : 'on this computer'}${llm.loaded === false && !llm.loading ? '. The first question will be slow while LM Studio loads it.' : ''}`, llm.ok],
    ['Hearing', !stt.ok ? (said ? 'Not ready. The reason is further down.' : stt.error) : `Ready, ${stt.mode === 'command' ? 'by a program you set up' : stt.at && stt.at !== 'here' ? at(stt.at) : 'on this computer'}${stt.note ? `. ${stt.note}` : ''}`, stt.ok],
    ...(workIq?.on ? [['Work IQ', workIq.error ? `The last question could not use it. ${workIq.error}` : `On. Questions about your work are looked up in Microsoft 365, through ${workIq.via === 'program' ? "Microsoft's Work IQ program" : 'LM Studio'}. Every answer ends with "(from Work IQ)" or "(not from Work IQ)".`, !workIq.error]] : []),
    ...(here ? [['Phone', pc.phoneWay === 'open' ? 'Connected, with an old code' : PHONE_WAY[pc.phoneWay] ?? 'Connected', !['open', 'old'].includes(pc.phoneWay)], ...(shows ? [['Glasses', 'Showing CanUEven', true]] : [])] : []),
  ];
}

/** Where questions go, in the few words that stand in the menu. goes: all of it, by glasses/privacy.js. "On this computer"
 *  is said only when nothing at all leaves it. */
export function inFewWords(h, goes) {
  const to = h?.llm.cloud ? h.llm.provider : h?.llm.at;
  if (goes.kind === 'cloud' && to && to !== 'here' && to !== 'network') return `Questions go to ${to}`;
  if (goes.kind === 'work') return 'Work IQ is on. Its answers pass through the Even app.';
  return goes.title === 'Private' && [h.llm.at, h.stt.at].every((at) => !at || at === 'here') ? 'Private, on this computer' : goes.title;
}
