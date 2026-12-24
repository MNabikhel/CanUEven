// The button that puts CanUEven on the desktop, in Applications or in the app menu: one line on Home, once
// everything works, until it was answered, and after that a box in Settings. The page only says which button was pressed (features/shortcut.mjs).
const WORDS = {
  win32: { from: 'Start CanUEven from the desktop', put: 'Put CanUEven on this desktop', what: 'This saves one small file outside the CanUEven folder: the shortcut CanUEven on your desktop. You can remove it here at any time.',
    done: 'Done. Next time, double-click CanUEven on the desktop.', kept: 'This computer did not allow that, so the shortcut is still there. You can delete CanUEven from the desktop yourself.' },
  darwin: { from: 'Start CanUEven from Applications', put: 'Put CanUEven in Applications', what: 'This saves one small file outside the CanUEven folder: CanUEven in Applications in your home folder. You can remove it here at any time.',
    done: 'Done. Next time, open CanUEven from Applications in your home folder, or search for it with Spotlight.', kept: 'This computer did not allow that, so the shortcut is still there. You can move CanUEven from Applications in your home folder to the Trash yourself.' },
  linux: { from: 'Start CanUEven from the app menu', put: 'Put CanUEven in the app menu', what: 'This saves one small file outside the CanUEven folder: canueven.desktop in the folder of your app menu. You can remove it here at any time.',
    done: 'Done. Next time, look for CanUEven in the app menu.', kept: 'This computer did not allow that, so the shortcut is still there. You can delete the file canueven.desktop from the folder of your app menu yourself.' },
};
const MOVED = 'The CanUEven shortcut points to another folder. Point it to this one?';
// the other folder is still there: two copies, and the person should know before choosing
const COPY = 'There is a second copy of CanUEven on this computer, and the shortcut starts the other one. Point it to this one? The other copy keeps its own settings.';
const SAID = {
  refused: 'This computer did not allow the shortcut. Nothing was changed. Start CanUEven from its folder, as before.',
  foreign: 'There is already something called CanUEven there. Nothing was changed. Start CanUEven from its folder, as before.',
  removed: 'Removed. The CanUEven folder is as it was.',
};

/** What stands in the box: { hidden, lines: [[text, class]], buttons: [[text, what it does]] }. now: the computer's answer;
 *  said: what the last press on this page came to; problem: why it did not get there; ready: can this computer answer questions yet. */
export function shortcutBox({ now, said = '', problem = '', home, ready = true }) {
  const hide = { hidden: true, lines: [], buttons: [] };
  if (!now?.offered || !WORDS[now.platform]) return hide;
  const w = WORDS[now.platform], show = (lines, buttons = []) => ({ hidden: false, lines: problem ? [...lines, [problem, 'note bad']] : lines, buttons });
  const make = [w.put, 'make'], point = ['Point it to this folder', 'point'], remove = ['Remove it', 'remove'], no = ['No thanks', 'no'];
  if (home) {
    if (said === 'no') return hide;
    if (said === 'refused' || said === 'foreign') return show([[SAID[said], 'note bad']]);        // and nothing more to press: no second way is tried
    if (said === 'kept') return show([[w.kept, 'note bad']]);
    if (said === 'removed') return show([[SAID.removed, 'note']]);
    if (said === 'made' && now.state === 'here') return show([[w.done, 'note good']], [remove]);
    if (now.ask === 'point' || said === 'elsewhere') return show([[now.copy ? COPY : MOVED, 'now']], [point, no]);
    return now.ask === 'make' && ready ? show([[w.from, 'now'], [w.what, 'small soft']], [['Put it there', 'make'], no]) : hide;
  }
  const last = said === 'kept' ? [[w.kept, 'note bad']] : SAID[said] ? [[SAID[said], said === 'removed' ? 'note' : 'note bad']] : [];
  if (now.state === 'here') return show([[said === 'made' ? w.done : w.done.replace('Done. ', ''), 'now'], ...last], [remove]);
  if (now.state === 'elsewhere') return show([[now.copy ? COPY : MOVED, 'now'], ...last], [point, remove]);
  return show([[w.what, 'help'], ...last], [make]);
}

/** Fills both boxes. Answers { draw, there }: draw(ready) is called by Home whenever it draws itself, there() says
 *  whether a shortcut starts this folder. */
export function mountShortcut({ boxes, get, post, say }) {
  let now = null, ready = false, said = '', problem = '', busy = false;
  const drawn = [];
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  function draw() {
    boxes.forEach((box, i) => {
      const { hidden, lines, buttons } = shortcutBox({ now, said, problem, home: i === 0, ready }), key = JSON.stringify([hidden, lines, buttons, busy]);
      if (drawn[i] === key) return;                                         // Home draws itself every few seconds: only news touches the page
      const focus = box.contains(document.activeElement);
      drawn[i] = key; box.hidden = hidden;
      const line = i ? box.closest('details') : null;                           // in Settings it is a closed line, which says how it stands
      if (line) { line.hidden = hidden; line.querySelector('.how').textContent = now?.state === 'here' ? 'Set up' : 'Not set up'; }
      const head = box.querySelector('h2'), words = make('div', {}), row = make('div', { className: 'buttons' });       // Settings has a heading, the line on Home none
      words.append(...lines.map(([textContent, className]) => make('p', { textContent, className })));
      row.append(...buttons.map(([textContent, what]) => make('button', { type: 'button', className: 'btn', textContent, disabled: busy, onclick: () => press(what) })));
      box.replaceChildren(...(head ? [head] : []), words, ...(buttons.length ? [row] : []));
      if (focus && !busy) refocus(box);
    });
  }
  // the pressed button is gone: the keyboard goes on from what came in its place
  const refocus = (box) => { const to = box.hidden ? null : box.querySelector('button') ?? box.querySelector('h2, p'); if (to?.matches('h2, p')) to.tabIndex = -1; to?.focus({ preventScroll: true }); };
  async function press(what) {
    if (busy) return;
    const box = boxes.find((b) => b.contains(document.activeElement));
    busy = true; problem = ''; draw();
    try { now = await post('shortcut', { do: what }); said = now.said; }
    catch (e) { problem = e.message; busy = false; draw(); if (box) refocus(box); say(problem); return; }
    busy = false; draw();
    if (box) refocus(box);
    say(what === 'no' ? 'You can still do this in Settings.' : box?.querySelector('p')?.textContent ?? '');
  }
  get('shortcut').then((state) => { now = state; draw(); }, () => {});
  return { draw(isReady) { ready = isReady; draw(); }, there: () => now?.offered === true && now.state === 'here' };
}
