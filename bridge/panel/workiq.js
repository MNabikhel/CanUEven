// Settings, Work IQ, "Microsoft's Work IQ program on this computer": what is missing, and the one press that comes next.
// The computer does each step (workiq-setup.mjs); nothing is accepted, opened or asked without its own press here.
import { make } from './rows.js';

const EVERY_MS = 1000, TERMS = 'https://github.com/microsoft/work-iq';
const NOW = { terms: "Getting Microsoft's program and passing on your yes. The first time this takes a few minutes.", signin: "Waiting for you in Microsoft's window. This page goes on when you are done.",
  check: "Asking Work IQ. This can take a few minutes. If Microsoft's window opens, sign in there." };
const DONE = { signin: "Microsoft's terms are accepted.", check: 'The sign-in is done.' }, NEAR = 30, HELD_MS = 700;      // a press this soon after a button came belongs to the one that stood there
const ONCE = "That press did not count, because the button had only just come here. If you accept Microsoft's terms, press it again.";
const PRESS = { terms: "I accept Microsoft's terms", signin: 'Sign in to Microsoft', check: 'Check it', answered: 'Check again' };
const ABOUT = {
  terms: "Microsoft's program has terms of its own. Read them first. On a company computer, ask IT whether you may accept them.",
  signin: "Next, sign in. Microsoft's own window opens. CanUEven does not see what you type there, and keeps nothing of it.",
  windows: 'A black window opens as well. Leave it open: it closes by itself. If it stays and names an error, read it, then press a key.',
  check: "See whether it works. One question goes to Work IQ: \u201cWhat is today's date?\u201d Microsoft may bill it to your company. You see only whether an answer came. The answer is not shown or kept.",
};

/** box: where it stands. call(route, data): asks this computer; with data it is a POST. allowed(): "My company allows this" is ticked,
 *  or Work IQ is on. on(): it is in use through this program. onChange(): how it stands was asked.
 *  -> { look(), draw(), stop(), first(): what Save waits for, or '' } */
export function workIqPart({ box, call, allowed, on, onChange = () => {} }) {
  let now = null, before = false, toTerms = false, failed = '', timer = 0, sending = false, ended = '', called = false, came = 0, pressed = null, spot = null, twice = false;      // ended: the step this page saw end well
  const first = make('p', { className: 'small', textContent: 'To set it up, first tick \u201cMy company allows this\u201d above.' });
  const hand = make('p', { className: 'small', textContent: 'The settings file names a command of its own for this program (WORK_IQ_CMD). Set it up in a terminal, as the guide says.' });
  const about = make('p', { className: 'small' }), more = make('p', { className: 'small soft' }), said = make('p', { className: 'small' });
  const terms = make('p', { className: 'small' }, make('a', { className: 'text', href: TERMS, target: '_blank', rel: 'noopener', textContent: "Read Microsoft's terms" }));
  const go = make('button', { type: 'button', className: 'btn' }), stop = make('button', { type: 'button', className: 'btn', textContent: 'Stop' });
  const skip = make('button', { type: 'button', className: 'text', textContent: 'I set this up before: go to the check' }), again = make('button', { type: 'button', className: 'text', textContent: 'Sign in to Microsoft again' }), back = make('button', { type: 'button', className: 'text', textContent: 'Back' });
  const buttons = make('p', { className: 'buttons' }, go, stop, skip, again, back);
  said.setAttribute('role', 'status'); go.id = `${box.id}-go`; about.id = `${box.id}-next`; about.tabIndex = said.tabIndex = -1;      // the keyboard is brought to the words, never onto a button by itself: a second Enter would accept or ask
  box.replaceChildren(said, about, terms, more, buttons, first, hand);
  const write = (e, words) => { if (e.textContent !== words) e.textContent = words; e.hidden = !words; };
  // an answer counts for the page that saw it come: later, somebody may have signed out
  const step = () => (toTerms ? 'terms' : (before && ['terms', 'signin'].includes(now?.step)) || (now?.step === 'answered' && ended !== 'check') ? 'check' : now?.step ?? 'terms');

  // where the mouse pressed last: a button that then comes to that very place was not what the next press there is for
  document.addEventListener('pointerdown', (e) => { pressed = { x: e.clientX, y: e.clientY }; }, true);

  function draw() {
    const stood = `${buttons.hidden} ${go.hidden} ${go.textContent}`;
    const ok = allowed(), v = now ?? { step: 'terms', doing: '' }, busy = Boolean(v.doing), at = step(), open = ok && !v.hand;
    first.hidden = ok; hand.hidden = !ok || !v.hand;
    const why = failed || v.why;
    write(said, !open ? '' : busy ? failed || NOW[v.doing] : (twice && at === 'terms' ? ONCE : '') || why || (at === 'answered' ? (on() ? 'Work IQ answered.' : 'Work IQ answered. Press Save to use it.') : ended === 'terms' && at === 'signin' ? DONE.signin : ended === 'signin' && at === 'check' ? DONE.check : ''));
    said.className = failed || (!busy && why) ? 'small bad' : 'small';
    write(about, !open || busy || at === 'answered' ? '' : ABOUT[at]);
    terms.hidden = !open || busy || at !== 'terms';
    write(more, !open ? '' : busy ? (v.doing === 'signin' && v.windows ? ABOUT.windows : '') : at === 'terms' ? 'This press also downloads the program, about 115 MB.'
      : at === 'signin' ? (v.windows ? ABOUT.windows : '') : at === 'answered' ? 'Checking again asks one more question, which Microsoft may bill to your company.'
        : before ? 'If the program is not on this computer yet, it is downloaded first, about 115 MB.' : '');
    buttons.hidden = !open; go.hidden = busy; stop.hidden = !busy; go.textContent = PRESS[at]; go.disabled = sending;
    skip.hidden = busy || !['terms', 'signin'].includes(at); again.hidden = busy || !['check', 'answered'].includes(at) || !['check', 'answered'].includes(v.step); back.hidden = busy || at !== 'check' || !(before || (v.step === 'check' && v.first && !v.accepted));      // the terms can still be accepted when the check does not pass
    if (stood === `${buttons.hidden} ${go.hidden} ${go.textContent}`) return;
    came = Date.now(); spot = pressed; twice = false;
    if (document.activeElement === go && !go.hidden) words();             // it says something else now: Enter was meant for what it said
  }
  const early = () => Date.now() - came < HELD_MS, words = () => (about.hidden ? said : about).focus();
  const later = () => { clearTimeout(timer); if (now?.doing) timer = setTimeout(() => ask('workiq'), EVERY_MS); };
  async function ask(route, data) {
    const was = Boolean(now?.doing), had = box.contains(document.activeElement);
    sending = Boolean(data); failed = '';
    try { now = await call(route, data); } catch (e) { failed = e.message; }
    sending = false;
    if (was && !now?.doing) { before = toTerms = false; ended = route === 'workiq/stop' ? '' : now.went ?? ''; }      // the step is over: what comes next is what the computer says
    draw(); later(); onChange();
    if (called) { called = false; if (now?.doing) return ask('workiq/stop', {}); }
    // a button that is hidden takes the keyboard with it: it goes to Stop, or to the words of what comes next
    if (had && Boolean(now?.doing) !== was) { if (now?.doing) stop.focus(); else words(); }
  }
  /** The yes to the terms is never a second click for something else, however slow: that one is said not to count. The next one does. */
  const meant = (e) => { if (!e?.detail || !spot || Math.hypot(e.clientX - spot.x, e.clientY - spot.y) > NEAR) return true; spot = null; twice = true; came = Date.now(); draw(); return false; };
  go.onclick = (e) => { if (early() || sending || now?.doing) return; const at = step(); if (at === 'terms') { if (!meant(e)) return; pressed = null; }      // a yes that failed may be given again on the same place
    const what = at === 'answered' ? 'check' : at; ask(`workiq/${what}`, { company: allowed(), ...(what === 'terms' ? { accept: true } : {}) }); };
  again.onclick = () => { if (!early() && !sending && !now?.doing) ask('workiq/signin', { company: allowed() }); };
  stop.onclick = () => { if (!early()) ask('workiq/stop', {}); };      // Enter held down, or pressed twice, is no Stop
  skip.onclick = () => { before = true; toTerms = false; draw(); words(); };
  back.onclick = () => { toTerms = !before; before = false; draw(); words(); };
  draw();
  return { draw, first: () => now?.first ?? '', look: () => ask('workiq'), /** Nothing goes on that the person can no longer see, also not a press that is still on its way. */
    stop: () => { before = toTerms = false; ended = ''; if (sending) called = true; else if (now?.doing) ask('workiq/stop', {}); } };
}
