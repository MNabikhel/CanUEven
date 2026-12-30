// Home: which model in LM Studio answers, and choosing one for good. One quiet line under the title; while the phone's
// code stands on Home, under the steps beside it, so that it takes no height from the code. The list opens in place, and stands open by itself where the chosen
// model is gone. Where a model did not load, the one button that helps.

/** A model in a list, here and in Settings. suggested: the one to take where none is chosen. */
export const modelLabel = (m, suggested = '') => `${m.name}${m.gb ? `, ${m.gb} GB` : ''}${m.loaded ? ', loaded now' : m.tooBig ? ', may be too large for this computer' : ''}${m.id === suggested ? ', suggested' : ''}`;
/** What `settings` says is suggested: nothing while a chosen model answers. */
export const suggestedIn = (s) => (s.model && s.models.some((m) => m.answers) ? '' : s.suggested ?? '');
const NONE = '?';                                              // no model's id: nothing is picked in the list yet
/** The one that stands in the list when it opens: whichever answers now, so that a press without a look changes nothing.
 *  gone: none does. Only the suggested one, or the only one, then stands there: the one that is loaded may be made for something else. */
export const firstPick = ({ models, suggested = '' }, gone = false) => gone ? (models.find((m) => m.id === suggested) ?? (models.length === 1 ? models[0] : null))?.id ?? NONE : (models.find((m) => m.answers) ?? models.find((m) => m.id === suggested) ?? models.find((m) => m.loaded) ?? models.find((m) => !m.tooBig) ?? models[0])?.id ?? '';

/** The line for this state of Home: { hidden, says, button, room }. button: what opens the list. room: the models in the
 *  way of the one that did not load, [] when none is, null when that is not what is wrong. gone: the list is the next step.
 *  code: the phone's code stands on Home. The line is then beside it, where there is room for few words. */
export function modelLine({ health: h, lm, state, code = false }) {
  const m = h?.llm, nothing = { hidden: true, says: '', button: '', room: null, gone: false };
  if (!m || m.cloud || !m.name) return nothing;
  if (state === 'model gone') return { ...nothing, hidden: false, gone: true };
  if (!m.how) return nothing;
  const several = m.how === 'several', always = 'Always use one model';
  if (state === 'not loaded') return { ...nothing, hidden: false, button: 'Choose another model', room: lm?.model?.inWay ?? [] };
  if (state === 'loading' && m.loading && (several || m.how === 'chosen')) return { ...nothing, hidden: false, button: several ? always : 'Choose another model' };
  if (several && ['first', 'away', 'glasses', 'question', 'daily'].includes(state)) {
    return { ...nothing, hidden: false, button: always, says: code ? `Answers come from ${m.name}.` : m.loaded === false ? `No model is loaded. ${m.name} would answer.` : `${m.name} answers, because it is loaded in LM Studio.` };
  }
  return !several && state === 'daily' ? { ...nothing, hidden: false, says: `Your model: ${m.name}`, button: 'Change' } : nothing;
}

const HELP = { one: 'CanUEven then always uses this one, whatever is loaded in LM Studio.', any: 'CanUEven then uses the model that is loaded in LM Studio at that moment.' };
const LOOK_MS = 9000;                                          // the list that is open notices a model that was just downloaded

/** news(el, text): writes it when it is new. settings(): the settings with the list, asked for anew. save(model): saves the
 *  choice. load(ids): puts these models away and loads the one that answers. Answers { draw }. */
export function mountModel({ $, news, settings, save, load }) {
  const box = $('home-model'), pick = $('home-model-pick'), choice = $('model-choice'), change = $('model-change'), use = $('model-use');
  const usual = box.nextElementSibling, beside = $('connect').querySelector('.setup');
  let open = false, busy = false, touched = false, now = {}, list = null, listAt = 0, options = '', asking = null, pressed = false, was = '';
  const help = () => news($('model-choice-help'), pick.value === NONE ? '' : pick.value ? HELP.one : HELP.any);
  const note = (text, bad = false) => { news($('model-note'), text); $('model-note').hidden = !text; $('model-note').classList.toggle('bad', bad); };

  function drawList() {
    const only = list.models.length === 1 && Boolean(list.models[0].answers), mark = suggestedIn(list);
    const key = JSON.stringify([list.models, mark]);
    if (key !== options) {
      const kept = touched && (pick.value === '' || list.models.some((m) => m.id === pick.value)) ? pick.value : firstPick(list, modelLine(now).gone);
      options = key;
      pick.replaceChildren(...(kept === NONE ? [new Option('Choose a model', NONE)] : []), ...list.models.map((m) => new Option(modelLabel(m, mark), m.id)), new Option('Whichever is loaded', ''));
      pick.value = kept;
    }
    $('model-several').hidden = only; $('model-only').hidden = !only;
    news($('model-only'), !only ? '' : list.toGet ? `This is the only chat model in LM Studio. To get another, search for “${list.toGet}” in LM Studio's Discover tab. It then appears here.`
      : "This is the only chat model in LM Studio. You can get another in LM Studio's Discover tab. It then appears here.");
    help();
  }
  /** The list as it is now. One look at a time. */
  const look = () => (asking ??= settings().then((s) => { list = s; listAt = Date.now(); if (open) { drawList(); draw(); } }).finally(() => { asking = null; }));
  async function show() {
    touched = false; options = ''; note('');
    try { await look(); } catch (e) { note(e.message, true); }
  }
  function shut({ focus = false } = {}) { open = false; touched = false; options = ''; note(''); draw(); if (focus && !box.hidden && !change.hidden) change.focus({ preventScroll: true }); }

  /** Under the title, or beside the code. Not from under the hands of who is in the list, and the keyboard stays where it was. */
  function place(code) {
    const at = document.activeElement, within = box.contains(at);
    if ((box.parentElement === beside) === code || (within && at === pick)) return;
    if (code) beside.append(box); else usual.before(box);
    if (within) at.focus({ preventScroll: true });
  }

  function draw(input = now) {
    now = input; place(Boolean(now.code));
    const is = modelLine(now), { room, gone } = is, state = now.state;
    if (state !== was) {
      // the list opened by itself goes with its reason, and one a person opened stays only while the line does
      if (was === 'model gone' || is.hidden) { open = false; options = ''; if (!busy) note(''); }
      if (['daily', 'first', 'away', 'glasses', 'question'].includes(state)) pressed = false;
      was = state;
      if (gone) { open = true; show(); }
    }
    if (is.hidden && box.contains(document.activeElement)) $('headline').focus({ preventScroll: true });
    box.hidden = is.hidden;
    if (is.hidden) return;
    news($('model-says'), is.says); $('model-says').hidden = !is.says;
    news(change, open ? 'Hide the choice' : is.button); change.hidden = gone; change.setAttribute('aria-expanded', String(open));
    $('model-line').hidden = gone;
    choice.hidden = !open || !list;
    use.classList.toggle('next', gone); use.setAttribute('aria-disabled', String(busy));
    if (!room && $('model-room').contains(document.activeElement)) $('headline').focus({ preventScroll: true });      // the button that was pressed goes
    $('model-room').hidden = !room;
    if (room) news($('model-again'), room.length > 1 ? 'Unload the other models' : room.length ? 'Unload the other model' : 'Try again');
    $('model-own').hidden = !(room && pressed);
    if (open && list && !busy && !touched && !asking && Date.now() - listAt > LOOK_MS) look().catch(() => {});
  }

  // The list from the last time is not shown while the new one is on its way: its answer would take the keyboard from who is in
  // it already, and what was chosen since is not in it. Nor does the answer take the keyboard from who went on meanwhile.
  change.onclick = () => { if (busy) return; if (open) return shut(); open = true; list = null; show().then(() => { if (!open || choice.hidden || ![change, document.body].includes(document.activeElement)) return; choice.scrollIntoView({ block: 'nearest' }); (pick.offsetParent ? pick : $('model-only')).focus?.({ preventScroll: true }); }); draw(); };
  pick.onchange = () => { touched = true; note(''); help(); };
  box.onkeydown = (e) => { if (e.key === 'Escape' && open && !busy && !modelLine(now).gone) { e.preventDefault(); shut({ focus: true }); } };
  use.onclick = async () => {
    if (busy || !list) return;
    if (pick.value === NONE) { note('Choose a model in the list first.'); pick.focus(); return; }
    if (pick.value === list.model) { shut({ focus: true }); return; }
    busy = true; draw(); note(list.workIq?.on && list.workIq.via === 'lmstudio' ? 'Checking with LM Studio, which can take a minute if the model is not loaded...' : 'Saving...');
    try {
      await save(pick.value, list.mark);
      busy = false; shut({ focus: true });
      if (!box.contains(document.activeElement) && !$('home').hidden) $('headline').focus({ preventScroll: true });      // the button that had the keyboard is gone
    } catch (e) {
      busy = false; note(e.message, true); draw();
      await look().catch(() => {});                            // saved in another window meanwhile: the next press counts from there
    }
  };
  $('model-again').onclick = async () => {
    if (busy) return;
    busy = true; $('model-again').setAttribute('aria-disabled', 'true');
    try { await load((modelLine(now).room ?? []).map((m) => m.id)); } finally { busy = false; pressed = true; $('model-again').removeAttribute('aria-disabled'); draw(); }
  };
  return { draw };
}
