// Every action of the chat (design 4.4 and 7.3). kind 'chat': the engine runs it. 'press': the chat only opens the place,
// the person presses there. 'show': the chat only opens the place or says who can do it. No action takes an address, a
// command, a key or a confirmation.
//
// Ids, chat: look.status look.model-trouble look.hearing-trouble look.phone-trouble look.glasses-trouble look.privacy look.kept
//   look.sayings look.go lm.start lm.reload answers.local answers.model-local answers.think answers.show-thinking work.off
//   hearing.language hearing.chinese hearing.better-off hearing.pause hearing.word-add page.language window.own-off
//   window.shortcut window.shortcut-remove away.off update.check update.forget phone.code phone.way try.simulator apps.list
//   apps.open apps.build apps.change apps.repair apps.undo apps.redo apps.back apps.builder-local assistant.may connect.list
//   connect.example connect.encrypted-only connect.cloud-forbid notes.encrypted-only papers.open
// press: lm.get lm.get-model lm.token answers.cloud answers.key-check answers.key-remove answers.model-cloud work.on work.way
//   work.server hearing.better hearing.word-remove window.own away.address update.get apps.delete apps.put-away
//   apps.forget-kept apps.builder notes.delete connect.calendar connect.service connect.again connect.remove
//   connect.cloud-reads connect.tool connect.encrypted-off notes.encrypted-off
// show: lm.open connect.program never.hand-settings never.licence-signin never.lm-files never.around-block never.outside
//   phone.new-key
import { ZH as PHONE_ZH } from '../glasses/phone.js';
import { privacyOf, ZH as PRIVACY_ZH } from '../glasses/privacy.js';
import { wordsIn } from '../glasses/language.js';
import { caught } from '../panel/caught.js';
import { CALENDARS, SERVICES } from '../connectors/catalog.mjs';
import { CLOUD_AI, isCloud, look as lookNow } from './state.mjs';
import { papersMeant } from './papers.mjs';

/** With a cloud service that builds apps, these spend money: a press (design 4.4). */
const SPENDS = new Set(['apps.build', 'apps.change', 'apps.repair']);
export const kindOf = (id, state) => (SPENDS.has(id) && state?.builder === 'cloud' ? 'press' : ACTIONS[id].kind);

const CONFIRMATIONS = /^(?:cloudOk|workIqOk|agreed|confirm(?:ed)?|consent|apiKey|api_key|key|token|lmToken|password|command|address|url|remoteUrl)$/i;

/** { id, values } with only what the action declares; null for an unknown id, a confirmation, a key, or a value that does not fit. */
export function checked(id, values) {
  const action = Object.hasOwn(ACTIONS, id) ? ACTIONS[id] : null;
  if (!action) return null;
  const given = values && typeof values === 'object' ? values : {};
  if (Object.keys(given).some((name) => CONFIRMATIONS.test(name))) return null;
  const out = {};
  for (const [name, rule] of Object.entries(action.values ?? {})) {
    const v = typeof given[name] === 'string' ? given[name].replace(/[\p{C}\s]+/gu, ' ').trim() : '';
    if (!v) { if (rule.optional) continue; return null; }
    if (rule.from ? !rule.from.includes(v) : v.length > rule.max || caught(v)) return null;
    out[name] = v;
  }
  return { id, values: out };
}

const say = (en, zh, more = {}) => ({ en, zh, ...more });
const words = (max, optional = false) => ({ words: true, max, ...(optional ? { optional } : {}) });
const YES_NO = { on: { from: ['yes', 'no'] } };
const APP = { app: words(60, true) };

// ---- papers ----------------------------------------------------------------------------
// Opened and marked on My things; way 'text' shows its words there, on this page only. Nothing is deleted here.
function openPaper(hands, { paper, name, way }) {
  if (hands.state.off?.includes('own:papers')) return { ...offSaid('Papers', '文件'), place: 'assistant.may' };
  const found = papersMeant(hands.state.papers, paper ?? name, true);
  if (!found.length) return say('I do not see a paper by that name. Here are your papers.', '没有找到这个名字的文件。你的文件在这里。');
  if (found.length > 1) {
    return say('Which paper do you mean?', '是哪一份文件？', { choose: found.slice(0, 3).map((p) => ({ label: p.name, do: { action: 'papers.open', values: { paper: p.id, ...(way ? { way } : {}) } } })) });
  }
  const [p] = found, more = { values: { paper: p.id, ...(way === 'text' ? { text: 'yes' } : {}) } };
  if (way === 'delete') return say(`Here is "${p.name}". To delete it, press "Delete" beside it, then "Delete it". I never delete from here.`, `这是“${p.name}”。要删除，请按它旁边的“删除”，再按“删掉”。我不会在这里删除。`, more);
  if (way === 'put-away') return say(`A paper cannot be put away, only deleted. Here is "${p.name}".`, `文件不能收起来，只能删除。这是“${p.name}”。`, more);
  if (way === 'text') return say(`The text of "${p.name}" is shown under My things. It is not sent anywhere.`, `“${p.name}”的文字显示在“我的内容”里，不会发送到任何地方。`, more);
  return say(`Here is "${p.name}".`, `这是“${p.name}”。`, more);
}

// ---- changing a setting, and taking it back --------------------------------------------
/** Saves body; Take back saves back(before) as long as field(settings) is still what was saved. None without back. */
async function saving(hands, body, { field, back, now } = {}) {
  const before = field ? await hands.settings() : null;
  await hands.save(body);
  if (!field || !back) return undefined;
  const was = field(before), is = field(await hands.settings());
  if (JSON.stringify(was) === JSON.stringify(is)) return undefined;
  return { is, read: async () => field(await hands.settings()), undo: () => hands.save(back(was, before)), ...(now ? { now: () => now(was) } : {}) };
}
/** A setting that is one field of both the body and the view. */
const setting = (hands, name, value, now) => saving(hands, { [name]: value }, { field: (s) => s[name], back: (was) => ({ [name]: was }), now });

/** An address of a feature. The screens' routes answer { ok: false, error } instead of failing. */
async function call(hands, method, name, body) {
  const got = await hands.feature(method, name, body);
  if (got?.ok === false) throw Object.assign(new Error(got.error ?? 'That did not work.'), { status: 400 });
  return got ?? {};
}

// ---- apps -----------------------------------------------------------------------------
const ownApps = async (hands) => (await call(hands, 'GET', 'own-apps')).apps ?? [];
/** The apps the person means: by id, by name, by a part of the name; without words the open one, or the only own one. */
export function appsMeant(state, asked, at) {
  const apps = state.names.apps, want = String(asked || at?.app || '').toLowerCase();
  if (!want) { const own = apps.filter((a) => a.own); return own.length === 1 ? own : []; }
  const is = apps.filter((a) => a.id.toLowerCase() === want || a.name.toLowerCase() === want);
  if (is.length) return is.slice(0, 1);
  return apps.filter((a) => a.name && (a.name.toLowerCase().includes(want) || want.includes(a.name.toLowerCase())));
}
/** What is switched off under "What the assistant may use": the answer, with the way to the switch. */
export const offSaid = (en, zh = en) => say(`Switched off for the assistant: ${en}. You can switch it on in Settings.`, `“${zh}”对助手已关闭。可以在设置里打开。`);
/** Runs fn with the one app that is meant; otherwise asks which. */
async function onApp(hands, id, values, fn) {
  const found = appsMeant(hands.state, values.app, hands.at);
  if (found.length === 1) {
    // off means off: it is not read, opened or changed
    if (hands.state.off?.includes(`app:${found[0].id}`)) return { ...offSaid(found[0].name), place: 'assistant.may' };
    return fn(found[0]);
  }
  if (!found.length) return say('I do not see which app you mean. Say its name.', '不知道是哪个应用。请说出它的名字。', { place: 'apps.list' });
  return say('Which app do you mean?', '是哪个应用？', {
    place: 'apps.list', choose: found.slice(0, 3).map((a) => ({ label: a.name, do: { action: id, values: { ...values, app: a.id } } })),
  });
}
const stamp = async (hands, id) => (await ownApps(hands)).find((a) => a.id === id)?.updated ?? null;
/** Take back for an undo or a redo: the other one, while the app is as it was left. */
async function turned(hands, id, other) {
  const is = await stamp(hands, id);
  return { is, read: () => stamp(hands, id), undo: () => call(hands, 'POST', other, { id }) };
}
/** A change being built. Take back stops it, or undoes it once it is there, unless the app changed again since. */
function changing(hands, id, before) {
  let after = null;
  const now = async () => {
    const own = await call(hands, 'GET', 'own-apps');
    if (own.jobs?.some((j) => j.id === id)) return 'building';
    const app = own.apps?.find((a) => a.id === id);
    if (!app || app.updated === before || !app.canUndo) return 'other';
    after ??= app.updated;
    return app.updated === after ? 'made' : 'other';
  };
  let seen = '';
  return {
    is: true, read: async () => (seen = await now()) !== 'other',
    undo: () => call(hands, 'POST', seen === 'building' ? 'own-apps-drop' : 'own-apps-undo', { id }),
    note: now,                                                              // the engine looks when the app is ready, so a later change is noticed
  };
}
/** Nobody is there to build it (builder/maker.mjs, unbuilt): that, and no build is waited for. */
const notBuilt = ({ none, text }) => ({ ...say(text, text), place: '', needsAi: none });
/** It needed no AI (builder/recipes.mjs): there at once, or there already, and nothing was sent. */
const thereNow = (hands, { id, name, had }) => had && hands.state?.off?.includes(`app:${id}`) ? { ...offSaid(name), place: 'assistant.may' } : { ...(had
  ? say(`You have this app already: "${name}". On the glasses, say: open ${name}. For a second one, say: make me another app that ...`, `你已经有“${name}”了。在眼镜上说：打开${name}。想再要一个，请说：做另一个应用，……`)
  : say(`"${name}" is ready. It cost nothing, and nothing was sent. On the glasses, say: open ${name}.`, `“${name}”做好了。没有收费，也没有发送任何内容。在眼镜上说：打开${name}。`)), place: 'apps.list' };
/** The same for a change: made, or it was like that. null: an AI has to make it. */
const changedNow = (hands, name, { id, made, same }, before) => (same ? { ...say('It is already like that.', '已经是这样了。'), place: 'apps.list' }
  : made ? { ...say(`"${name}" is changed. It cost nothing, and nothing was sent.`, `“${name}”改好了。没有收费，也没有发送任何内容。`), place: 'apps.list', change: changing(hands, id, before) } : null);
const BEING_BUILT = say('It is being built. That takes a few minutes.', '正在制作，需要几分钟。');

// ---- what is wrong --------------------------------------------------------------------
export const WRONG = {
  'no-ai': say('There is no AI yet. Choose one on Home.', '还没有 AI。请在主页选择一个。', { place: 'home.choose' }),
  'lm-unopened': say('LM Studio is installed but has not been opened yet. Open it once.', 'LM Studio 已安装，但还没有打开过。请打开一次。', { place: 'home.choose' }),
  'lm-server': say("LM Studio's server is off.", 'LM Studio 的服务器没有打开。', { place: 'home.trouble' }),
  'lm-model': say('No model is ready to answer.', '还没有可以回答的模型。', { place: 'home.model' }),
  'lm-too-big': say('The model is too big for this computer.', '这个模型对这台电脑来说太大了。', { place: 'answers.model' }),
  stt: say('Hearing is not ready.', '语音识别还没有准备好。', { place: 'home.trouble' }),
  firewall: say('No phone has reached this computer yet.', '还没有手机连到这台电脑。', { place: 'home.connect-help' }),   // opens "It does not connect": what to allow is there
  'old-code': say('A phone came with an old code. Scan the code on Home again.', '有手机用了旧的码。请重新扫描主页上的二维码。', { place: 'home.connect' }),
  'phone-refused': say('A phone was turned away: with Work IQ on, the connection has to be encrypted.', '有手机被拒绝：Work IQ 打开时，连接必须加密。', { place: 'home.connect' }),
  glasses: say('The phone is here, but the glasses do not show the answers.', '手机连上了，但眼镜没有显示回答。', { place: 'home.trouble' }),
};
/** What is wrong, of these ids; `fine` when none of it is. */
function lookAt(state, ids, good) {
  if (!ids.includes(state.trouble)) return good;
  return { ...WRONG[state.trouble], help: state.trouble };
}
const look = (about, label, ids, good) => ({ kind: 'chat', place: 'home.trouble', about, label, run: async (hands) => lookAt(hands.state, ids, good) });

// ---- the ones that only open a place ----------------------------------------------------
const NEEDS_PRESS = say('Read it, then press the button yourself.', '请先阅读说明，再亲自按按钮。');
const press = (place, notice, about, label, more = {}) => ({ kind: 'press', place, notice, about, label, en: NEEDS_PRESS.en, zh: NEEDS_PRESS.zh, done: () => say('Done.', '好了。'), ...more });
const show = (place, about, en, zh) => ({ kind: 'show', place, about, label: say('Show me', '打开看看'), en, zh });
const done = (en, zh) => () => say(en, zh);
// What a press says of this computer as it is: which button, by its name on the screen, or that there is nothing to press
// it for (none).
const connected = (words, nothing) => (state) => (state.names.services.length ? words : nothing);
const DISCONNECT = connected(say('Press "Change" beside the one you mean, then "Disconnect".', '请按要断开的那一项旁边的“更改”，再按“断开”。'), say('Nothing is connected.', '还没有连接任何服务。', { none: true }));
const NOTHING_CONNECTED = connected(null, say('Nothing is connected.', '还没有连接任何服务。', { none: true }));
// these two stand on the screen only when there is something to press them for (panel/connect.js)
const SIGN_IN = connected(say('"Sign in again" stands beside the one that needs it. No button there: nothing needs it.', '需要重新登录的那一项旁边有“重新登录”。没有这个按钮，就不用重新登录。'), say('Nothing is connected.', '还没有连接任何服务。', { none: true }));
const LET_READ = (state) => (!state.names.services.length ? NOTHING_CONNECTED(state) : onCloud(state) ? say('Tick it there if you want that.', '如果你想这样，请在那里打勾。')
  : say('No cloud service answers your questions, so none reads them.', '现在没有用云端服务回答问题，所以没有云端会读取。', { none: true }));
// one that is connected already: its own line in the list
const HERE_ALREADY = (state, _, { service }) => {
  const one = service && state.names.services.find((c) => c.service === service);
  return one ? say(`${one.name} is connected already. "Change" beside it shows what it may do.`, `${one.name} 已经连接了。旁边的“更改”里有它可以做的事。`, { place: 'connect.list' }) : null;
};
// "Hears better": one button while it is not on this computer, and the box when it is
const BETTER = async (state, hands) => {
  const { better, ownSpeech } = await hands.settings();
  return ownSpeech ? say('Another speech model is set in the settings file, so "Hears better" cannot be chosen here.', '设置文件里设定了别的语音识别模型，所以这里不能选“听得更准”。', { none: true })
    : state.better ? say('"Hears better" is on already. Settings, under Hearing, says whether it is in use yet.', '“听得更准”已经打开了。“设置”的“语音识别”里写着它是否已在使用。', { none: true })
      : better?.here ? say('It is on this computer already: tick "Hears better", then press Save.', '它已经在这台电脑上了：请勾选“听得更准”，再按“保存”。')
        : say('Read what stands there, then press "Set it up for me".', '请先阅读那里的说明，再按“帮我设置好”。');
};
const CALLED = { anthropic: 'Claude', openai: 'ChatGPT', copilot: 'GitHub Copilot' };
const onCloud = (s) => isCloud(s.answers);

const GO = { home: 'home.trouble', apps: 'apps.list', things: 'things.notes', connectors: 'connect.list', settings: 'answers.from', sayings: 'home.sayings' };
const HEARD = { 'en,zh': say('English or Mandarin', '英语或普通话'), en: say('English', '英语'), zh: say('Mandarin', '普通话') };

/** With a cloud service that builds apps, these spend money: a press (design 4.4). */
/** No sentence announces a code that is not there: nothing to scan while this computer takes no connection. */
async function noCode(hands) {
  const pc = await hands.phone?.();
  return pc && !pc.targets?.length ? say('There is no code to show: a phone cannot reach this computer yet. Home says why.', '现在没有可以扫的码：手机还连不上这台电脑。主页上写了原因。') : null;
}

export const ACTIONS = {
  // ---- papers -------------------------------------------------------------------------
  'papers.open': {
    kind: 'chat', place: 'things.papers', about: 'Open one paper by its name', label: say('Open the paper', '打开文件'),
    values: { paper: words(40, true), name: words(60, true), way: { from: ['delete', 'put-away', 'text'], optional: true } },
    run: async (hands, values) => openPaper(hands, values),
  },

  // ---- look ---------------------------------------------------------------------------
  'look.status': look('Check whether everything is working', say('Check everything', '检查一下'), Object.keys(WRONG), say('Everything is working.', '一切正常。')),
  'look.model-trouble': look('Why there is no answer from the model', say('Check the model', '检查模型'), ['no-ai', 'lm-unopened', 'lm-server', 'lm-model', 'lm-too-big'], say('The model is ready.', '模型没有问题。')),
  'look.hearing-trouble': look('Speech is not understood', say('Check hearing', '检查语音识别'), ['stt'], say('Hearing is ready. Check the spoken language, or add a word it gets wrong.', '语音识别没有问题。请看看说话的语言设置，或者添加它常听错的词。', { place: 'hearing.language' })),
  'look.phone-trouble': look('The phone cannot connect', say('Check the phone', '检查手机连接'), ['firewall', 'old-code', 'phone-refused'], say('A phone has reached this computer.', '手机连到过这台电脑。', { place: 'home.connect' })),
  'look.glasses-trouble': look('The glasses show nothing', say('Check the glasses', '检查眼镜'), ['glasses', 'firewall', 'old-code', 'phone-refused'], say('Nothing wrong with the glasses has reached this computer. Nobody has tried CanUEven on real glasses yet.', '这台电脑没有收到眼镜出错的消息。还没有人在真眼镜上试过 CanUEven。')),
  'look.privacy': {
    kind: 'chat', place: '', about: 'Where questions and answers go', label: say('Where do questions go?', '提问会发到哪里？'),
    async run(hands) {
      const [health, pc] = [await hands.health(), await hands.phone()], goes = privacyOf(health, pc.wishesTo);
      // nothing goes anywhere: the written help says that, and how the answer gets to the glasses
      return goes.title === 'Private' ? { help: 'what-leaves' } : say(goes.text, privacyOf(health, pc.wishesTo, wordsIn('zh', PRIVACY_ZH)).text);
    },
  },
  'look.kept': {
    kind: 'chat', place: 'things.notes', about: 'What CanUEven has saved or remembers about the person', label: say('What do you keep?', '保存了什么？'),
    async run(hands) {
      const wanted = await hands.rules(hands.language === 'en' ? 'what do you know about me' : '你保存了什么', hands.at);
      const { reply } = await wanted.run();
      return say(reply, reply);
    },
  },
  'look.sayings': { kind: 'chat', place: 'home.sayings', about: 'What can be said', label: say('What can I say?', '我可以说什么？'), run: async () => say('Here is what you can say.', '这些话你都可以说。') },
  'look.go': {
    kind: 'chat', place: '', about: 'Open a screen', label: say('Open it', '打开'), values: { to: { from: Object.keys(GO) } },
    run: async (hands, { to }) => say('Opened.', '已打开。', { place: GO[to] }),
  },

  // ---- the model ----------------------------------------------------------------------
  'lm.start': {
    kind: 'chat', place: 'home.trouble', about: "Start LM Studio's server", label: say("Start LM Studio's server", '启动 LM Studio 服务器'),
    can: (s) => (onCloud(s) ? 'no-ai' : s.lm === 'none' ? 'no-ai' : s.lm === 'unopened' ? 'lm-unopened' : true),
    async run(hands) {
      const got = await hands.lm.start();
      return got?.running ? say("LM Studio's server is on.", 'LM Studio 的服务器已打开。')
        : say(got?.why || 'That did not work. Nothing was changed.', `没有成功，什么都没有改。${got?.why ? `\n${PHONE_ZH[got.why] ?? '请在“主页”里查看原因。'}` : ''}`);
    },
  },
  'lm.reload': {
    kind: 'chat', place: 'answers.model', about: 'Load the model into memory again', label: say('Load the model again', '重新加载模型'),
    can: (s) => (s.lm === 'ready' || onCloud(s) ? true : 'lm-server'),
    async run(hands) {
      const far = CLOUD_AI[hands.state.answers];
      if (far) return say(`${far} answers at the moment, so there is no model on this computer to load.`, `现在由 ${far} 回答，这台电脑上没有要加载的模型。`);
      await hands.lm.reload();
      return say('The model was loaded again.', '模型已重新加载。');
    },
  },
  'answers.local': {
    kind: 'chat', place: 'answers.from', about: 'Answer questions with the model on this computer', label: say('Keep questions on this computer', '让提问留在这台电脑上'),
    can: (s) => (s.lm === 'none' ? 'no-ai' : s.lm === 'unopened' ? 'lm-unopened' : s.lm === 'off' ? 'lm-server' : s.lm === 'no-model' ? 'lm-model' : true),
    // taking it back would send questions to a cloud service again, and that needs a press: no Take back
    async run(hands) {
      await hands.save({ provider: 'lmstudio' });
      // from a cloud service nothing could be asked about LM Studio before: look now
      const after = await lookNow(hands, { language: hands.language });
      if (after.ai === 'none' && WRONG[after.trouble]) {
        const why = WRONG[after.trouble];
        return say(`Questions stay on this computer now. ${why.en}`, `现在提问留在这台电脑上。${why.zh}`, { place: why.place });
      }
      return say('Questions are answered by the model on this computer.', '现在由这台电脑上的模型回答问题。');
    },
  },
  'answers.model-local': {
    kind: 'chat', place: 'answers.model', about: 'Choose which local model answers', label: say('Use this model', '使用这个模型'), values: { model: words(120) },
    can: (s) => (onCloud(s) ? 'no-ai' : s.lm === 'ready' ? true : 'lm-server'),
    async run(hands, { model }) {
      const want = model.toLowerCase(), all = hands.state.names.models;
      const found = all.filter((m) => m.toLowerCase() === want).concat(all.filter((m) => m.toLowerCase() !== want && m.toLowerCase().includes(want)));
      if (!found.length) return say('I do not see a model by that name in LM Studio.', '在 LM Studio 里没有找到这个名字的模型。');
      if (found.length > 1 && found[0].toLowerCase() !== want) {
        return say('Which model do you mean?', '是哪个模型？', { choose: found.slice(0, 3).map((m) => ({ label: m, do: { action: 'answers.model-local', values: { model: m } } })) });
      }
      const change = await setting(hands, 'model', found[0]);
      return say(`The model is now ${found[0]}. A new conversation has started.`, `模型现在是 ${found[0]}。已开始新的对话。`, { change });
    },
  },
  'answers.think': {
    kind: 'chat', place: 'answers.think', about: 'Think longer before answering, on or off', label: say('Change thinking', '更改思考设置'), values: YES_NO,
    async run(hands, { on }) {
      const text = (yes) => (yes ? say('The model thinks longer before it answers. Answers take longer.', '模型会先多想一想再回答，会慢一些。') : say('The model answers without thinking first.', '模型直接回答，不先思考。'));
      return { ...text(on === 'yes'), change: await setting(hands, 'think', on === 'yes', text) };
    },
  },
  'answers.show-thinking': {
    kind: 'chat', place: 'answers.think', about: 'Show or hide what the model is thinking', label: say('Show or hide thinking', '显示或隐藏思考过程'), values: YES_NO,
    async run(hands, { on }) {
      const text = (yes) => (yes ? say('What the model thinks is shown.', '会显示模型的思考过程。') : say('What the model thinks is hidden.', '不显示模型的思考过程。'));
      return { ...text(on === 'yes'), change: await setting(hands, 'showThinking', on === 'yes', text) };
    },
  },
  'work.off': {
    kind: 'chat', place: 'work.iq', about: 'Turn Work IQ off', label: say('Turn off Work IQ', '关闭 Work IQ'),
    async run(hands) {
      await hands.save({ workIq: false });                                  // on again needs its tick: no Take back
      return say('Work IQ is off. You can switch it on again in Settings.', 'Work IQ 已关闭。可以在设置里再打开。');
    },
  },

  // ---- hearing ------------------------------------------------------------------------
  'hearing.language': {
    kind: 'chat', place: 'hearing.language', about: 'Which language questions are spoken in', label: say('Change the spoken language', '更改说话的语言'), values: { language: { from: Object.keys(HEARD) } },
    async run(hands, { language }) {
      const text = (code) => {
        const heard = HEARD[code] ?? say(code === 'auto' ? 'any language' : code, code === 'auto' ? '任何语言' : code);
        return code === 'en' || code === 'zh' ? say(`Questions are heard in ${heard.en} only.`, `现在只按${heard.zh}识别提问。`) : say(`Questions are heard in ${heard.en}.`, `现在按${heard.zh}识别提问。`);
      };
      return { ...text(language), change: await setting(hands, 'language', language, text) };
    },
  },
  'hearing.chinese': {
    kind: 'chat', place: 'hearing.chinese', about: 'Write Chinese in simplified or traditional characters', label: say('Change Chinese characters', '切换简体/繁体'), values: { chinese: { from: ['simplified', 'traditional'] } },
    async run(hands, { chinese }) {
      const text = (kind) => (kind === 'traditional' ? say('Chinese is written in Traditional characters.', '中文用繁体字写。') : say('Chinese is written in Simplified characters.', '中文用简体字写。'));
      return { ...text(chinese), change: await setting(hands, 'chinese', chinese, text) };
    },
  },
  'hearing.better-off': {
    kind: 'chat', place: 'hearing.better', about: 'Switch "Hears better" off', label: say('Switch "Hears better" off', '关闭“听得更准”'),
    async run(hands) {
      await hands.save({ betterHearing: false });                           // on again may download: no Take back
      return say('"Hears better" is off.', '“听得更准”已关闭。');
    },
  },
  'hearing.pause': {
    kind: 'chat', place: 'hearing.pause', about: 'Send a question by itself when the person stops speaking', label: say('Change sending after a pause', '更改停顿后自动发送'), values: YES_NO,
    can: (s) => s.better || 'not-better',
    async run(hands, { on }) {
      const text = (yes) => (yes ? say('A question is sent when you stop speaking.', '你停下来，问题就会发送。') : say('A question is sent when you tap.', '轻点之后问题才会发送。'));
      return { ...text(on === 'yes'), change: await setting(hands, 'sendAfterPause', on === 'yes', text) };
    },
  },
  'hearing.word-add': {
    kind: 'chat', place: 'hearing.words', about: 'Learn a name or a word that is heard wrong', label: say('Add this word', '添加这个词'), values: { word: words(40), heard: words(80, true) },
    async run(hands, { word, heard }) {
      const read = async () => (await call(hands, 'GET', 'words')).words.find((w) => w.word.toLowerCase() === word.toLowerCase()) ?? null;
      const before = await read();
      await call(hands, 'POST', 'words', { add: word, ...(heard ? { heard } : {}) });
      const is = await read();
      const change = JSON.stringify(before) === JSON.stringify(is) ? undefined : {
        is, read,
        async undo() {
          await call(hands, 'POST', 'words', { remove: is.word });
          if (before) await call(hands, 'POST', 'words', { add: before.word, heard: before.says.join(', ') });
        },
      };
      return say(`Added to My words: ${is.word}.`, `已加到“让它听对人名”（在“我的内容”里）：${is.word}。`, { change });
    },
  },
  'page.language': {
    kind: 'chat', place: 'page.language', about: 'Show this page in English or Chinese', label: say('Change the page language', '更改页面语言'), values: { language: { from: ['en', 'zh', 'zh-Hant'] } },
    // the page does it, and keeps it (show.values)
    run: async (hands, { language }) => (language === 'en' ? say('The page is now in English.', '页面现在是英文。', { values: { language } }) : say('The page is now in Chinese.', '页面现在是中文。', { values: { language } })),
  },

  // ---- window, away, updates ------------------------------------------------------------
  'window.own-off': {
    kind: 'chat', place: 'window.own', about: 'Open in the web browser instead of a window of its own', label: say('Use the web browser', '用浏览器打开'),
    ask: say('Stop using a window of its own? CanUEven then opens in your web browser.', '不再用单独的窗口吗？之后 CanUEven 在浏览器里打开。'), takes: (s) => s.window === 'own',
    async run(hands) {
      const was = Boolean((await hands.settings()).window?.on);
      await hands.save({ ownWindow: false });
      const change = was ? { is: false, read: async () => Boolean((await hands.settings()).window?.on), undo: () => hands.save({ ownWindow: true }) } : undefined;
      return say('From the next start, CanUEven opens in your web browser.', '下次启动起，CanUEven 在浏览器里打开。', { change });
    },
  },
  'window.shortcut': {
    kind: 'chat', place: 'window.shortcut', about: 'Put an icon for CanUEven on the desktop', label: say('Put an icon on the desktop', '在桌面创建快捷方式'),
    async run(hands) {
      const before = await call(hands, 'GET', 'shortcut');
      if (!before.offered) return say('This copy of CanUEven cannot make an icon.', '这个版本的 CanUEven 不能创建快捷方式。');
      if (before.state === 'here') return say('The icon is there already.', '快捷方式已经有了。');
      const got = await call(hands, 'POST', 'shortcut', { do: before.state === 'elsewhere' ? 'point' : 'make' });
      if (got.said === 'refused') return say('This computer did not let CanUEven make the icon. Nothing was changed.', '这台电脑不让 CanUEven 放图标。什么都没有改。');
      if (got.said === 'foreign') return say('A file of that name is there and is not ours. It was left as it is.', '已经有一个同名文件，不是我们的，所以没有动它。');
      const change = before.state === 'none' ? { is: 'here', read: async () => (await call(hands, 'GET', 'shortcut')).state, undo: () => call(hands, 'POST', 'shortcut', { do: 'remove' }) } : undefined;
      return say('The icon is there now.', '图标放好了。', { change });
    },
  },
  'window.shortcut-remove': {
    kind: 'chat', place: 'window.shortcut', about: "Take CanUEven's icon away; CanUEven itself stays", label: say('Take the icon away', '移除快捷方式'),
    ask: say("Take CanUEven's icon off the desktop? CanUEven itself stays.", '把桌面上的 CanUEven 图标去掉吗？CanUEven 本身还在。'), takes: (s) => s.shortcut,
    async run(hands) {
      if ((await call(hands, 'GET', 'shortcut')).state !== 'here') return say('There is no icon of CanUEven to take away.', '没有可以去掉的 CanUEven 图标。');
      await call(hands, 'POST', 'shortcut', { do: 'remove' });
      const change = { is: 'none', read: async () => (await call(hands, 'GET', 'shortcut')).state, undo: () => call(hands, 'POST', 'shortcut', { do: 'make' }) };
      return say('The icon is gone. CanUEven itself stays.', '图标去掉了。CanUEven 本身还在。', { change });
    },
  },
  'away.off': {
    kind: 'chat', place: 'away.address', about: 'Stop using the address for away from home', label: say('Remove the away address', '去掉外出用的地址'),
    ask: say('Remove the address for away from home? A phone that is out cannot reach this computer then.', '要去掉外出用的地址吗？之后在外面的手机就连不上这台电脑了。'), takes: (s) => s.away,
    async run(hands) {
      if (!hands.state.away) return say('There is no address for away from home to remove.', '没有外出用的地址可以去掉。');
      const undo = await hands.away.remove();                               // the address stays in the bridge: the chat never holds it
      const read = async () => Boolean((await hands.settings()).away);
      return say('The address for away from this Wi-Fi is gone.', '外出用的地址已经去掉。', { change: { is: false, read, undo } });
    },
  },
  'update.check': {
    kind: 'chat', place: 'update', about: 'Ask GitHub whether there is a new version', label: say('Check for a new version', '检查新版本'),
    async run(hands) {
      const got = await hands.update('check');
      return got.newer ? say(`Version ${got.latest} is there. You have ${got.current}. Press "Update" to get it.`, `有新版本 ${got.latest}，你现在是 ${got.current}。要更新请按“更新”。`)
        : say(`You have the newest version, ${got.current}.`, `你已经是最新版本 ${got.current}。`);
    },
  },
  'update.forget': {
    kind: 'chat', place: 'update', about: 'Do not install the downloaded update', label: say("Don't install the update", '不安装更新'),
    ask: say('Throw away the downloaded update? To get it again you press "Update".', '把下载好的更新丢掉吗？想要时再按“更新”。'), takes: (s) => s.updateWaiting,
    async run(hands) {
      if (!hands.state.updateWaiting) return say('No update is waiting, so there is nothing to cancel.', '现在没有等待安装的更新，没有可取消的。');
      await hands.update('forget');
      return say('The downloaded version will not be installed.', '下载好的版本不会安装。');
    },
  },

  // ---- phone and trying ------------------------------------------------------------------
  'phone.code': { kind: 'chat', place: 'home.connect', about: 'Show the code the phone scans', label: say('Show the code', '显示二维码'), run: async (hands) => (await noCode(hands)) ?? say('Here is the code for the phone. Keep it to yourself.', '这是给手机扫的码，请不要给别人看。') },
  'phone.way': {
    kind: 'chat', place: 'home.connect', about: 'Which connection the code is for', label: say('Change the connection', '更换连接方式'), values: { kind: { from: ['wifi', 'vpn', 'remote'] } },
    run: async (hands, { kind }) => (await noCode(hands)) ?? say('Here is the code for that connection, if this computer has it.', '如果这台电脑有这种连接，这里就是对应的码。', { values: { kind } }),
  },
  'try.simulator': {
    kind: 'chat', place: 'glasses.virtual', about: 'Open the virtual glasses on this computer', label: say('Open the virtual glasses', '打开虚拟眼镜'),
    async run(hands) { hands.simulator(); return say('The virtual glasses are opening in a window.', '虚拟眼镜正在另一个窗口打开。'); },
  },

  // ---- apps -----------------------------------------------------------------------------
  'apps.list': {
    kind: 'chat', place: 'apps.list', about: 'List the apps', label: say('Show my apps', '显示我的应用'),
    async run(hands) {
      const names = hands.state.names.apps.map((a) => a.name);
      return names.length ? say(`Your apps: ${names.join(', ')}.`, `你的应用：${names.join('、')}。`) : say('You have no apps yet.', '还没有应用。');
    },
  },
  'apps.open': {
    kind: 'chat', place: 'apps.open', about: 'Open an app by name', label: say('Open the app', '打开应用'), values: { app: words(60) },
    run: (hands, values) => onApp(hands, 'apps.open', values, async (app) => {
      const wanted = await hands.rules(`open ${app.name}`, hands.at);
      const got = wanted ? await wanted.run() : null;
      return got ? say(got.reply, got.reply, { tool: got.tool, place: '' }) : say(`On the glasses, say: open ${app.name}.`, `在眼镜上说：打开${app.name}。`, { place: 'apps.list' });
    }),
  },
  'apps.build': {
    kind: 'chat', place: 'apps.building', pressPlace: 'apps.build', notice: 'N2', about: 'Build a new app from a description', label: say('Build this app', '制作这个应用'), values: { wish: words(600) },
    en: 'Building costs money with the service that builds your apps. Press the button to start.', zh: '制作应用的服务会收费。请自己按按钮开始。',
    done: done('It is being built.', '正在制作。'), holds: (s) => s.building > 0,
    // free: only what needs no AI, so nothing is sent and nothing costs; null when it does need one, and then it is a press
    async free(hands, { wish }, what = wish) {
      const got = await call(hands, 'POST', 'own-apps-build', { request: what, free: true });
      return got.made ? thereNow(hands, got) : null;
    },
    async run(hands, { wish }) {
      const got = await call(hands, 'POST', 'own-apps-build', { request: wish });
      if (got.made) return thereNow(hands, got);
      if (got.computer) {
        const job = hands.pages.build(wish), not = await hands.pages.unbuilt?.(job);
        if (not) return notBuilt(not);
        return { ...BEING_BUILT, work: { id: job.id }, job: { id: job.id, page: true } };
      }
      if (got.unbuilt) return notBuilt(got.unbuilt);
      return { ...BEING_BUILT, work: { id: got.id }, job: { id: got.id } };
    },
  },
  'apps.change': {
    kind: 'chat', place: 'apps.building', pressPlace: 'apps.build', notice: 'N2', about: 'Change an app: the one that is open, or the one named', label: say('Change the app', '修改应用'), values: { ...APP, change: words(600) },
    en: 'Changing an app costs money with the service that builds your apps. Press the button to start.', zh: '修改应用的服务会收费。请自己按按钮开始。',
    done: done('It is being changed.', '正在修改。'), holds: (s) => s.building > 0,
    async free(hands, values, what = values.change) {                                             // as for a new one
      const [app, other] = appsMeant(hands.state, values.app, hands.at);
      if (!app || other || hands.state.off?.includes(`app:${app.id}`)) return null;
      const before = await stamp(hands, app.id);
      return changedNow(hands, app.name, await call(hands, 'POST', 'own-apps-change', { id: app.id, request: what, free: true }), before);
    },
    run: (hands, values) => onApp(hands, 'apps.change', values, async (app) => {
      const before = await stamp(hands, app.id);
      const got = await call(hands, 'POST', 'own-apps-change', { id: app.id, request: values.change }), { id, unbuilt } = got, now = changedNow(hands, app.name, got, before);
      if (unbuilt) return notBuilt(unbuilt);
      if (now) return now;
      return { ...BEING_BUILT, work: { id }, job: { id, change: true }, change: id === app.id ? changing(hands, id, before) : undefined };
    }),
  },
  'apps.repair': {
    kind: 'chat', place: 'apps.building', pressPlace: 'apps.build', notice: 'N2', about: 'Repair an app that stopped with a mistake', label: say('Fix the app', '修好应用'), values: APP,
    en: 'Repairing an app costs money with the service that builds your apps. Press the button to start.', zh: '修复应用的服务会收费。请自己按按钮开始。',
    done: done('It is being repaired.', '正在修复。'), holds: (s) => s.building > 0,
    run: (hands, values) => onApp(hands, 'apps.repair', values, async (app) => {
      const before = await stamp(hands, app.id);
      const { id, unbuilt } = await call(hands, 'POST', 'own-apps-repair', { id: app.id });
      if (unbuilt) return notBuilt(unbuilt);
      return { ...BEING_BUILT, work: { id }, job: { id, change: true }, change: id === app.id ? changing(hands, id, before) : undefined };
    }),
  },
  'apps.undo': {
    kind: 'chat', place: 'apps.list', about: 'Undo the last change to an app', label: say('Undo the change', '撤回修改'), values: APP,
    run: (hands, values) => onApp(hands, 'apps.undo', values, async (app) => {
      await call(hands, 'POST', 'own-apps-undo', { id: app.id });
      return say(`"${app.name}" is as it was before the last change.`, `“${app.name}”已恢复到上次修改之前。`, { change: await turned(hands, app.id, 'own-apps-redo') });
    }),
  },
  'apps.redo': {
    kind: 'chat', place: 'apps.list', about: 'Put an undone change back', label: say('Put the change back', '恢复修改'), values: APP,
    run: (hands, values) => onApp(hands, 'apps.redo', values, async (app) => {
      await call(hands, 'POST', 'own-apps-redo', { id: app.id });
      return say(`"${app.name}" has the change again.`, `“${app.name}”又改回来了。`, { change: await turned(hands, app.id, 'own-apps-undo') });
    }),
  },
  'apps.back': {
    kind: 'chat', place: 'apps.list', about: 'Bring back all apps that were put away', label: say('Bring the apps back', '找回收起来的应用'),
    async run(hands) {
      if (!(await call(hands, 'GET', 'own-apps')).putAway) return say('No app is put away.', '没有收起来的应用。');
      await call(hands, 'POST', 'glassapps-back', {});
      return say('All apps you had put away are back.', '收起来的应用都找回来了。');
    },
  },
  'apps.builder-local': {
    kind: 'chat', place: 'apps.build', about: 'Build apps with the model on this computer', label: say('Build apps on this computer', '用这台电脑做应用'),
    async run(hands) {
      // to go back to a cloud builder needs a press: Take back only from another local choice
      const change = await saving(hands, { build: { provider: 'lmstudio' } }, {
        field: (s) => [s.builds?.chosen ?? '', s.builds?.cloud === true],
        back: ([chosen], before) => ({ build: { provider: chosen, model: before.builds?.model ?? '' } }),
      });
      const wasCloud = hands.state.builder === 'cloud';
      return say('Apps are built by the model on this computer.', '应用现在由这台电脑上的模型来做。', { change: wasCloud ? undefined : change });
    },
  },
  'assistant.may': {
    kind: 'chat', place: 'assistant.may', about: 'What the assistant may use, on or off', label: say('Change what it may use', '更改助手能用什么'), values: { id: words(80), ...YES_NO },
    can: (s) => s.assistantMay || 'not-yet',                                // for when the state does not say
    async run(hands, { id, on }) {
      const cloud = onCloud(hands.state);
      // where the answers come from a cloud service, switching it on again lets that service read: the person's own press
      if (cloud && on === 'yes') return say('Answers come from a cloud service, so switch this on yourself in the list.', '回答来自云端服务，请在列表里自己打开。');
      await call(hands, 'POST', 'assistant-may', { id, on: on === 'yes' });
      const read = async () => JSON.stringify(await call(hands, 'GET', 'assistant-may'));
      const is = await read();
      const change = cloud && on === 'no' ? undefined : { is, read, undo: () => call(hands, 'POST', 'assistant-may', { id, on: on !== 'yes' }) };
      return on === 'yes' ? say('The assistant may use it now.', '助手现在可以用它了。', { change }) : say('The assistant no longer uses it.', '助手不再使用它了。', { change });
    },
  },

  // ---- connections and notes --------------------------------------------------------------
  'connect.list': {
    kind: 'chat', place: 'connect.list', about: 'What is connected', label: say('Show what is connected', '显示连接了什么'),
    async run(hands) {
      const names = hands.state.names.services.map((c) => c.name);
      return names.length ? say(`Connected: ${names.join(', ')}.`, `已连接：${names.join('、')}。`) : say('Nothing is connected.', '还没有连接任何服务。');
    },
  },
  'connect.example': {
    kind: 'chat', place: 'connect.list', about: 'Connect a made-up sample calendar and to-do list to try it', label: say('Try it with a sample', '用示例试一试'),
    async run(hands) {
      const had = hands.state.names.services.map((c) => c.id);
      const { id } = await call(hands, 'POST', 'connect-example', {});
      const read = async () => (await call(hands, 'GET', 'connect')).list.some((c) => c.id === id);
      const change = had.includes(id) ? undefined : { is: true, read, undo: () => call(hands, 'POST', 'connect-remove', { id }) };
      return say('A sample calendar and to-do list are connected. Everything in them is made up.', '已连接示例日历和待办清单，里面的内容都是编的。', { change });
    },
  },
  'connect.encrypted-only': {
    kind: 'chat', place: 'connect.list', about: 'Show the calendar to the phone only over an encrypted connection', label: say('Calendar only over a safe connection', '日历只走加密连接'),
    async run(hands) {
      await call(hands, 'POST', 'connect-set', { encryptedOnly: true });
      return say('Your calendar and services are shown only over an encrypted connection.', '日历和服务内容只在加密连接上显示。');
    },
  },
  'connect.cloud-forbid': {
    kind: 'chat', place: 'connect.list', about: 'Do not let a cloud service read what connected services answer', label: say('The cloud may not read my services', '不让云端读取我的服务'),
    async run(hands) {
      await call(hands, 'POST', 'connect-set', { cloudOk: false });
      return say('No cloud service reads what your services answer.', '云端服务不会读取你的服务内容。');
    },
  },
  'notes.encrypted-only': {
    kind: 'chat', place: 'things.notes', about: 'Show notes to the phone only over an encrypted connection', label: say('Notes only over a safe connection', '笔记只走加密连接'),
    async run(hands) {
      await call(hands, 'POST', 'kept-switch', { encryptedOnly: true });
      return say('Notes are shown only over an encrypted connection.', '笔记只在加密连接上显示。');
    },
  },

  // ---- press: the chat only opens the place -------------------------------------------------
  'lm.get': press('home.choose', '', 'Get LM Studio', say('Get LM Studio', '下载 LM Studio'), { holds: (s) => s.lm !== 'none' && s.lm !== '', done: done('LM Studio is here.', 'LM Studio 已经装好。') }),
  'lm.get-model': press('home.model', 'N6', 'Download a model', say('Get a model', '下载模型'), { holds: (s) => s.lm === 'ready', done: done('LM Studio is getting a model.', 'LM Studio 正在下载模型。') }),
  'lm.token': press('answers.from', '', 'Give the token LM Studio asks for', say('Enter the token', '填写令牌'), { holds: (s) => s.lm === 'ready', done: done('LM Studio accepted the token.', 'LM Studio 接受了令牌。') }),
  'answers.cloud': press('answers.cloud', 'N1', 'Answer with Claude, ChatGPT or GitHub Copilot', say('Use a cloud service', '使用云端服务'), {
    values: { company: { from: ['anthropic', 'openai', 'copilot'] } }, holds: onCloud,
    en: (v) => `${CALLED[v.company]} is a cloud service. Choose it and press Save: one screen says what changes, and you decide there.`, zh: (v) => `${CALLED[v.company]} 是云端服务。请选中它再按“保存”：会有一页说明变化，由你决定。`,
    done: (s) => say(`Questions are answered by ${CLOUD_AI[s.answers]} now.`, `现在由 ${CLOUD_AI[s.answers]} 回答问题。`),
  }),
  'answers.key-check': press('answers.key', 'N1', 'Check whether an API key works', say('Check my key', '检查密钥')),
  'answers.key-remove': press('answers.key', 'N16', 'Remove a saved API key', say('Remove my key', '删除密钥')),
  'answers.model-cloud': press('answers.model', 'N1', 'Choose another cloud model; it can cost more', say('Change the cloud model', '更换云端模型'), { holds: onCloud, done: done('The cloud model was changed.', '云端模型已更换。') }),
  'work.on': press('work.iq', 'N3', 'Turn Work IQ on', say('Turn on Work IQ', '打开 Work IQ'), { holds: (s) => s.workIq, done: done('Work IQ is on.', 'Work IQ 已打开。') }),
  'work.way': press('work.iq', 'N3', 'Change how Work IQ is reached', say('Change the way to Work IQ', '更换 Work IQ 的方式'), { holds: (s) => s.workIq, done: done('Work IQ is reached the new way.', 'Work IQ 已换了方式。') }),
  'work.server': press('work.iq', 'N3', "Give Work IQ's name in LM Studio", say('Set the name', '填写名称'), { holds: (s) => s.workIq, done: done('Work IQ answers under that name.', 'Work IQ 用这个名称可以连上。') }),
  'hearing.better': press('hearing.better', 'N4', 'Switch "Hears better" on; downloads 243 MB', say('Hear me better', '听得更准'), { holds: (s) => s.better, tell: BETTER, done: done('"Hears better" is on, and in use as soon as it is downloaded.', '“听得更准”已打开，下载好就开始使用。') }),
  'hearing.word-remove': press('hearing.words', '', 'Remove a word from My words', say('Remove a word', '删除词语')),
  'window.own': press('window.own', 'N5', 'Open in a window of its own; downloads about 100 MB', say('A window of its own', '单独的窗口'), { holds: (s) => s.window === 'own', done: done('From the next start, CanUEven has a window of its own.', '下次启动起，CanUEven 用单独的窗口。') }),
  'away.address': press('away.address', 'N17', 'Set an address for using it away from home', say('Use it away from home', '在外面使用'), { holds: (s) => s.away, done: done('The address is saved.', '地址已保存。') }),
  'update.get': press('update', 'N15', 'Download and install the new version', say('Update CanUEven', '更新 CanUEven'), { holds: (s) => s.updateWaiting, done: done('The new version is installed at the next start.', '新版本会在下次启动时安装。') }),
  'apps.delete': press('apps.list', 'N13', 'Delete an app', say('Delete an app', '删除应用'), { values: APP }),
  'apps.put-away': press('apps.list', 'N13', 'Put an included app away', say('Put an app away', '收起应用'), { values: APP }),
  'apps.forget-kept': press('apps.list', 'N13', 'Delete what an app has saved', say('Clear what an app saved', '清除应用保存的内容'), { values: APP }),
  'apps.builder': press('apps.build', 'N2', 'Let a cloud service build the apps', say('Choose who builds apps', '选择谁来做应用'), { holds: (s) => s.builder === 'cloud', done: done('Apps are built by the cloud service now.', '应用现在由云端服务来做。') }),
  'notes.delete': press('things.notes', 'N13', 'Delete notes', say('Delete notes', '删除笔记'), {
    // how many notes there are is not the chat's to read (server.mjs), and "Delete all notes" is there from two on
    en: 'Press "Delete" under a note, or "Delete all notes" below them.', zh: '按某条记事下面的“删除”，或最下面的“删除全部记事”。',
  }),
  'connect.calendar': press('connect.calendar', 'N7', 'Connect a calendar', say('Connect a calendar', '连接日历'), { values: { calendar: { from: CALENDARS.map((c) => c.id), optional: true } }, holds: (s) => s.calendar, done: done('Your calendar is connected.', '日历已连接。') }),
  'connect.service': press('connect.add', 'N8', 'Connect a service such as a to-do list', say('Connect a service', '连接服务'), { values: { service: { from: SERVICES.map((s) => s.id), optional: true } }, tell: HERE_ALREADY, holds: (s) => s.names.services.length > 0, done: done('It is connected.', '已经连接好。') }),
  'connect.again': press('connect.list', 'N8', 'Sign in to a service again', say('Sign in again', '重新登录'), { tell: SIGN_IN }),
  'connect.remove': press('connect.list', 'N12', 'Disconnect a service', say('Disconnect', '断开连接'), { tell: DISCONNECT }),
  'connect.cloud-reads': press('connect.seen', 'N11', 'Let the cloud service read what connected services answer', say('Let the cloud read my services', '允许云端读取我的服务'), { tell: LET_READ }),
  'connect.tool': press('connect.list', 'N10', 'Switch what a service may do on or off', say('Change a service tool', '更改服务能做的事'), { tell: NOTHING_CONNECTED }),
  'connect.encrypted-off': press('connect.list', '', 'Show the calendar over any connection', say('Allow any connection', '任何连接都可以')),
  'notes.encrypted-off': press('things.notes', '', 'Show notes over any connection', say('Allow any connection', '任何连接都可以')),

  // ---- show: nothing to press from here ------------------------------------------------------
  'lm.open': show('home.choose', 'Open LM Studio', 'Open LM Studio yourself, the way you open any program. No window? On Windows press Ctrl+Shift+Esc, choose LM Studio, press End task, then press Start LM Studio\'s server on Home.', '请像打开别的程序一样打开 LM Studio。没有出现窗口？在 Windows 上按 Ctrl+Shift+Esc，选择 LM Studio，按“结束任务”，再在主页按“启动 LM Studio 的服务器”。'),
  'connect.program': show('connect.add', 'Connect a program on this computer', 'A program is connected only on the Connectors screen, where you see its whole command. It can do everything you can.', '程序只能在“连接”页面接入，在那里能看到完整的命令。它能做你能做的一切。'),
  'never.hand-settings': show('', 'Settings that are changed by hand in the settings file, such as logging questions', 'That cannot be changed from here. docs/guide.md says how to do it by hand, under "For developers".', '这个不能在这里改。docs/guide.md 的“For developers”一节写了怎样手动修改。'),
  'never.licence-signin': show('work.iq', 'Accept terms or sign in for the person', 'Accepting terms and signing in are yours to do. The commands are shown under Work IQ.', '接受条款和登录要你自己做。命令写在 Work IQ 下面。'),
  'never.lm-files': show('work.iq', "Change LM Studio's own files", "CanUEven does not write LM Studio's files. That file is yours to change.", 'CanUEven 不改 LM Studio 的文件。那个文件要你自己改。'),
  'never.around-block': show('home.trouble', 'Get around a block on a company computer', 'I do not get around a block. Ask your IT department, and say what was blocked.', '被拦住的地方我不会绕过去。请告诉你的 IT 部门是什么被拦住了。'),
  'never.outside': show('', 'Run commands, delete files, buy or send things', 'I cannot do that. I only change CanUEven.', '这个我做不了。我只能改 CanUEven。'),
  'phone.new-key': show('home.connect', 'Somebody else has the code for the phone', 'CanUEven cannot make a new code by itself. docs/security.md says how to do it by hand.', 'CanUEven 不能自己换一个新码。docs/security.md 里写了怎样手动换。'),
};

