// The first steps on Home: how far the phone and the glasses got. Each step ticks itself off, and
// the one that is stuck says what to do. What is known comes from this computer (is the model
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

  const loading = Boolean(health && !health.ok && (health.stt?.loading || health.llm?.starting));
  step('This computer is ready', Boolean(health?.ok), loading ? 'busy' : nowhere ? '' : 'bad', nowhere ? 'Choose above where the answers come from.' : loading ? 'Almost: this takes a minute and needs nothing from you.' : 'Something is missing. "What is running" on this screen says what, and what to do.');

  // the phone's camera opened the page, and then no Even app came: the network is not what stops it
  const camera = setup?.browserAt || 0, since = now - camera;
  const onlyBrowser = !here && camera > 0 && since >= BROWSER_MS[0] && since < BROWSER_MS[1] && !(pc?.encryptedOnly && pc.phoneRefusedAt > camera);
  const wifi = pc?.targets?.some((t) => t.kind === 'wifi');
  if (pc?.localOnly && !pc.targets?.length) step('The phone opened CanUEven', here, 'bad', 'CanUEven listens only to this computer, so the phone cannot reach it. Next to the code it says what you can do.');
  else if (pc?.encryptedOnly && recent(pc.phoneRefusedAt || 0)) step('The phone opened CanUEven', false, 'bad', 'It came over plain Wi-Fi. While Work IQ is on it needs an encrypted connection. Choose that way next to the code.');
  else if (!here && recent(pc?.phoneOldCodeAt || 0)) step('The phone opened CanUEven', false, 'bad', 'A phone came with an old code. Scan the code on this screen.');
  else if (onlyBrowser) step('The phone opened CanUEven', false, 'bad', pc.targets?.[0]?.kind !== 'wifi' ? "Your phone's browser reached this computer, so the connection works. In the Even app, open Even Hub and scan the code there." : "Your phone's browser reached this computer, so the Wi-Fi and the firewall let it through. In the Even app, open Even Hub and scan the code there. On an iPhone, also check Settings, Privacy & Security, Local Network: the Even app must be allowed.");
  else if (!here && seenAt) step('The phone opened CanUEven', false, '', 'It was connected before and is not now. The page stops when the phone locks: scan the code again.');
  else step('The phone opened CanUEven', here, openFor > LONG_MS ? 'bad' : '', openFor > LONG_MS
    ? `Nothing has reached this computer yet. ${wifi ? "Check that the phone is on this computer's Wi-Fi (not a guest network, and not on mobile data). If it is, this computer's firewall is the usual reason: see the note under the code." : 'Check which way in is chosen under the code, and that it is switched on at the phone too.'}`
    : 'Scan the code on this screen with the Even app.');

  step('The glasses show it', glasses === 'glasses', glasses ? 'bad' : '', {
    browser: "The page is open in an ordinary browser, not in the Even app. The phone's camera does that. In the Even app, open Even Hub and tap Scan QR there.",
    refused: 'The Even app has the page, but the glasses did not take it. Put the glasses on, check in the Even app that they are connected, then scan the code again.',
    lost: 'The Even app lost the glasses. Take them out of the case and keep them near the phone. If they do not come back, scan the code again.',
  }[glasses] ?? 'Put the glasses on. The display lights up when the page is open.');

  step('Your first question was answered', asked === 'answered', asked ? 'bad' : '', {
    microphone: 'The microphone did not start. Allow the microphone for the Even app in the phone\'s settings, then tap the touchpad again.',
    silent: 'The microphone worked, but heard nothing. Wait until the display says "Listening...", then speak at your normal volume.',
    failed: 'The question got no answer. Ask one under "Try it" on this computer: if that works, ask again on the glasses. If not, it says what is wrong.',
  }[asked] ?? 'Tap the touchpad, ask "Why is the sky blue?", and tap again.');

  const stuck = steps.findIndex((s) => s.state !== 'ok');
  return steps.map((s, i) => (stuck >= 0 && i > stuck ? { title: s.title, state: '', detail: '' } : s));
}

let drawn = '';
/** Draws the steps. Once all of them are done, one line is enough. */
export function drawSetup(facts) {
  if (!facts.pc || !facts.setup) return;
  document.getElementById('new-here').hidden = facts.setup.met === true || !facts.pc.targets?.length;
  const steps = setupSteps(facts), key = JSON.stringify(steps);
  if (key === drawn) return;                                // looked at every few seconds: only news touches the page
  drawn = key;
  const all = steps.every((s) => s.state === 'ok'), $ = (id) => document.getElementById(id);
  $('setup-box').hidden = false;
  $('setup').hidden = all;
  $('setup-done').hidden = !all;
  $('setup-done').textContent = all ? 'All set: the phone, the glasses and your first question work. Ask the glasses "What can you do?" to see more.' : '';
  $('setup').replaceChildren(...steps.map((s) => {
    const li = Object.assign(document.createElement('li'), { className: s.state });
    const part = (cls, text) => Object.assign(document.createElement('span'), { className: cls, textContent: text });
    const title = part('title', s.title);
    title.append(part('sr-only', s.state === 'ok' ? ' (done)' : s.state === 'bad' ? ' (needs you)' : ' (not yet)'));
    li.append(part('mark', ''), title);
    if (s.detail) li.append(part('detail', s.detail));
    return li;
  }));
}
