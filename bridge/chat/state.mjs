// What is true on this computer now, for the rules, the written help and the actions.
// It holds names (apps, services, models): it stays on this computer. See forCloud.
const HERE_MS = 75000;                     // the phone gives a sign of life every 30 seconds

const quiet = async (ask, instead) => { try { return (await ask()) ?? instead; } catch { return instead; } };
const oneLine = (v) => String(v ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 40);

/** The services that answer from somewhere else, as the chat calls them, and as a person does. */
export const CLOUD_AI = { claude: 'Claude', chatgpt: 'ChatGPT', copilot: 'GitHub Copilot' };
export const isCloud = (answers) => Object.hasOwn(CLOUD_AI, answers);

function lmOf(answers, view) {
  if (isCloud(answers)) return '';
  if (view.missing) return 'none';
  if (view.unopened) return 'unopened';
  if (!view.server) return 'off';
  return view.code === 'no model' ? 'no-model' : 'ready';
}

function phoneOf(pc, now) {
  const { phoneSeenAt: seen = 0, phoneRefusedAt: refused = 0, phoneOldCodeAt: old = 0 } = pc;
  if (refused && refused >= seen && now - refused < HERE_MS) return 'refused';
  if (old && old > seen && now - old < HERE_MS) return 'old-code';
  if (seen) return now - seen < HERE_MS ? 'now' : 'earlier';
  return 'never';
}

function glassesOf(setup, phone) {
  if (['refused', 'lost'].includes(setup.glasses) || ['microphone', 'silent', 'failed'].includes(setup.asked)) return 'trouble';
  if (setup.glasses === 'glasses') return phone === 'now' ? 'now' : 'never';
  return 'never';
}

/** hands: see server.mjs. A part that cannot be asked keeps its quiet value. */
export async function look(hands, { language = 'en', now = Date.now() } = {}) {
  const [settings, health, pc, update] = await Promise.all([
    quiet(() => hands.settings(), {}), quiet(() => hands.health(), {}), quiet(() => hands.phone(), {}), quiet(() => hands.updateView(), {}),
  ]);
  const [view, setup, own, connect, shortcut, may] = await Promise.all([
    quiet(() => hands.lm.view(), {}), quiet(() => hands.feature('GET', 'setup'), {}), quiet(() => hands.feature('GET', 'own-apps'), {}),
    quiet(() => hands.feature('GET', 'connect'), {}), quiet(() => hands.feature('GET', 'shortcut'), {}), quiet(() => hands.feature('GET', 'assistant-may'), null),
  ]);
  const where = await quiet(() => hands.where(), 'none');
  // the papers' names; switched off for the assistant, they are not even read
  const mayPapers = !(may?.rows ?? []).some((r) => r.id === 'own:papers' && !r.on);
  const papers = mayPapers ? (await quiet(() => hands.feature('GET', 'papers'), {})).papers ?? [] : [];
  const answers = { anthropic: 'claude', openai: 'chatgpt', copilot: 'copilot' }[settings.provider] ?? (where === 'far' ? 'far' : 'here');
  const modelReady = health.llm?.ok === true;
  const notLoaded = health.llm?.code === 'not loaded';                 // it did not fit into the memory: a question tries again
  const phone = phoneOf(pc, now);
  const jobs = own.jobs ?? [], apps = own.apps ?? [];
  const state = {
    system: pc.platform === 'win32' ? 'windows' : pc.platform === 'darwin' ? 'mac' : 'linux',
    language, version: update.version ?? '', updateWaiting: Boolean(update.ready),
    company: { claude: 'Anthropic', chatgpt: 'OpenAI', copilot: 'GitHub' }[answers] ?? '',
    answers, ai: (modelReady || notLoaded) && where !== 'none' ? answers : 'none',
    noCredit: health.llm?.code === 'no credit',
    // the AI that was chosen is not there now: why, and what to do. '' too when none was ever chosen
    notNow: modelReady || !health.llm ? '' : await quiet(() => hands.notNow?.(language, health.llm), ''),
    code: health.llm?.code ?? '', mayFetch: health.llm?.code === 'no model' && Boolean(view.suggestion) && !['downloading', 'paused'].includes(view.download?.state), starting: Boolean(view.starting), refused: Boolean(view.refused),
    lm: lmOf(answers, view), modelReady, modelTooBig: Boolean(view.model?.tooBig), workIq: Boolean(settings.workIq?.on),
    step: 'daily', trouble: '',
    hearing: health.stt?.ok ? 'ready' : health.stt?.loading ? 'downloading' : 'trouble',
    hears: settings.language ?? 'en,zh', chinese: settings.chinese ?? 'simplified',
    better: Boolean(settings.betterHearing), afterPause: Boolean(settings.sendAfterPause), thinking: Boolean(settings.think), showsThinking: Boolean(settings.showThinking),
    phone, glasses: glassesOf(setup, phone),
    apps: apps.length, building: jobs.filter((j) => j.state === 'building').length,
    calendar: Boolean(own.has?.includes('calendar')), todos: Boolean(own.has?.includes('todos')),
    builder: settings.builds?.cloud ? 'cloud' : 'here',
    window: settings.window?.on ? 'own' : 'browser', shortcut: shortcut.state === 'here',
    names: {
      apps: apps.map((a) => ({ id: a.id, name: oneLine(a.name), own: !a.included })),
      services: (connect.list ?? []).map((c) => ({ id: c.id, ...(c.service ? { service: c.service } : {}), name: c.kind === 'example' && language !== 'en' && c.name === 'Sample' ? '示例' : oneLine(c.name) })),
      models: (settings.models ?? []).map((m) => String(m.id ?? m).replace(/\p{C}/gu, '')),   // whole: a cut name is no model
    },
    // beside design 7.1, for holds(): never for a cloud model
    papers: papers.map((p) => ({ id: p.id, name: String(p.name), title: String(p.title ?? '') })),   // never for any model
    away: Boolean(settings.away), assistantMay: Boolean(may),
    off: (may?.rows ?? []).filter((r) => !r.on).map((r) => r.id),          // switched off for the assistant
  };
  state.trouble = trouble(state);
  state.step = stepOf(state);
  return state;
}

function stepOf(s) {
  if (s.ai === 'none') {
    if (s.answers !== 'here' && s.answers !== 'far') return 'trouble';
    return s.lm === 'none' || s.lm === 'unopened' ? 'choose' : s.lm === 'no-model' ? 'model' : 'trouble';
  }
  if (s.phone === 'never') return 'connect';
  return s.trouble ? 'trouble' : 'daily';
}

/** The first thing that is wrong, as a help id: the model, hearing, the phone, the glasses. */
export function trouble(state) {
  if (state.ai === 'none') {
    if (isCloud(state.answers)) return 'no-ai';
    if (state.lm === 'none') return 'no-ai';
    if (state.lm === 'unopened') return 'lm-unopened';
    if (state.lm === 'off') return 'lm-server';
    return state.modelTooBig ? 'lm-too-big' : 'lm-model';
  }
  if (state.modelTooBig) return 'lm-too-big';
  if (state.modelReady === false) return 'lm-model';
  if (state.hearing === 'trouble') return 'stt';
  if (state.phone === 'never') return 'firewall';
  if (state.phone === 'old-code') return 'old-code';
  if (state.phone === 'refused') return 'phone-refused';
  return state.glasses === 'trouble' ? 'glasses' : '';
}

/** What of the state may go to a model that is not on this computer. Nothing, until the owner agrees (design 6). */
export function forCloud() { return {}; }
