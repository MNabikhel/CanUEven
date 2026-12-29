// The settings: where they are kept, and the ones the app's Settings screen can change.
//
// Settings live in a file called ".env" (see .env.example), which stays on this PC and is
// never committed. The bridge reads it at start, and rewrites single lines of it when a
// setting is changed in the app. An API key is only ever written there: no screen, log or
// reply of the bridge shows one.
import path from 'node:path';
import { parseEnv } from 'node:util';
import { keyProblem, whoGets } from './copilot-models.mjs';
import { isLocalHost, speechLanguages, readLines, writeText, oddKey, oddKeyWords, shut, AT_START } from './lib.mjs';

/** Where this computer's own files are kept. Everything the app saves or downloads stays
 *  inside the project folder: the settings, the bridge key, the speech model, apps the AI
 *  made, and (under ".local") the app window's own data and short-lived files.
 *  DATA_DIR moves them all to another folder, for someone who wants that. */
export function dataPaths(here, env = process.env) {
  const dir = env.DATA_DIR || here;
  return {
    dir, settings: env.SETTINGS_FILE || path.join(dir, '.env'), token: path.join(dir, '.bridge-token'), seal: path.join(dir, '.bridge-seal'),
    models: path.join(dir, 'models'), apps: path.join(dir, 'apps'), kept: path.join(dir, 'kept'), local: path.join(dir, '.local'), temp: path.join(dir, '.local', 'tmp'),
  };
}

// Secrets: CanUEven's keys and the bridge key are loaded into its environment, and would otherwise
// reach every program it starts. So would keys that were set on the computer for something else.
// Held back by the end of the name, in capitals or not: Windows does not tell those apart.
const SECRET = /(?:KEY|TOKEN|SECRET|PASSWORD)$/i;
/** npm's own: Microsoft's Work IQ program is started through npx, which needs them where a company has its own registry. */
const NPM_NEEDS = /^(?:npm_config_.*|NPM_TOKEN|NODE_AUTH_TOKEN)$/i;
/** No secret: what server.mjs tells the speech library on Windows, and no business of another program. */
const OURS = /^ORT_RUNNING_UNIT_TESTS$/i;

/** A copy of the environment without keys and passwords, for the programs CanUEven starts
 *  (the Work IQ program, the simulator, a speech command, LM Studio and its lms). */
export function withoutSecrets(env = process.env) {
  return Object.fromEntries(Object.entries(env).filter(([name]) => (!SECRET.test(name) || NPM_NEEDS.test(name)) && !OURS.test(name)));
}

/** Load the settings file into the environment, without replacing what is already set there.
 *  One that is there and holds nothing that can be read is said once, never with what is in it. */
const told = new Set();
const unseen = new Set();                  // files that never opened: what the screen shows is not what is in them
/** Did it never open since the start? Home says so. */
export const settingsUnseen = (file) => unseen.has(file);
export function loadSettings(file) {
  const tell = (what) => { if (!told.has(file)) console.log(`${what}, so CanUEven uses its usual settings now: ${file}`); told.add(file); };
  let text;
  try { text = readLines(file, told.has(file) ? undefined : AT_START); unseen.delete(file); } catch (e) {
    if (shut(e)) unseen.add(file);
    if (e.code !== 'ENOENT') tell(e.code === 'DAMAGED' ? 'The settings file is damaged' : 'The settings file cannot be opened');
    return;                                                                // ENOENT: no settings saved yet
  }
  if (!text) tell('The settings file is empty');
  for (const [name, value] of Object.entries(parseEnv(text))) if (!(name in process.env)) process.env[name] = value;
}

// How a value is written so that it reads back exactly: Node's reader takes text between
// quote marks as it is, with no escapes, so the quote mark used must not be in the value.
// Inside double quotes it would also turn \n into a line break. null: it cannot be written.
const quote = (v) => {
  if (/^[\w.:/@+=,-]*$/.test(v)) return v;
  if (!v.includes("'")) return `'${v}'`;
  if (!/["\\]/.test(v)) return `"${v}"`;
  if (!v.includes('`')) return `\`${v}\``;
  return null;
};
const line = (name, value) => {
  const text = `${name}=${quote(value)}`;
  // A value that would read back as something else is refused, and the file is left as it was.
  if (quote(value) === null || parseEnv(text)[name] !== value) {
    throw Object.assign(new Error("That value has characters that can't be saved in the settings file. Check it and type or paste it again."), { status: 400 });
  }
  return text;
};

/** Change single settings in the file and leave every other line as it is.
 *  changes: { NAME: 'value' }; an empty value removes the line. Only this user may read the file. */
export function saveSettings(file, changes) {
  let lines = [];
  // the Settings screen sends all it shows, and that would be the usual settings over the real ones
  if (unseen.has(file)) throw Object.assign(new Error('The settings file could not be opened when CanUEven started, so this screen shows the usual settings and nothing was changed. Close CanUEven (its start window too, not only this page) and start it again: your own settings are then back.'), { status: 500 });
  try { lines = readLines(file).split(/\r?\n/); } catch (e) {
    // Only a missing file is a first save: writing over a file that is there but could not be
    // read would throw away every key and setting in it.
    if (e.code === 'DAMAGED') throw Object.assign(new Error(`The settings file is damaged, so nothing was changed. Correct it in a text editor, or move it somewhere else to start with new settings: ${file}`), { status: 500 });
    if (e.code !== 'ENOENT') throw Object.assign(new Error('The settings file could not be read, so nothing was changed. Check that this computer user may open it, then try again.'), { status: 500 });
  }
  if (lines.at(-1) === '') lines.pop();
  for (const [name, value] of Object.entries(changes)) {
    // A setting written twice by hand is read from its last line, so every copy is changed:
    // the first one takes the new value and the others go.
    const match = new RegExp(`^\\s*(export\\s+)?${name}\\s*=`);
    const at = lines.findIndex((l) => match.test(l));
    if (value && at >= 0) lines[at] = line(name, value);
    lines = lines.filter((l, i) => (value && i === at) || !match.test(l));
    if (value && at < 0) lines.push(line(name, value));
  }
  writeText(file, lines.join('\n') + '\n');
}

/** What the file holds now (for tests and tools). Copied into a plain object: from Node.js 26
 *  on, the reader hands back one that is not, and the two do not compare as equal. */
export function readSettings(file) {
  try { return { ...parseEnv(readLines(file)) }; } catch { return {}; }
}

// ---- the choices on the Settings screen ---------------------------------------------
export const SERVICES = {
  lmstudio: { label: 'LM Studio on this computer', cloud: false },
  openai: { label: 'ChatGPT (OpenAI)', company: 'OpenAI', cloud: true, keyName: 'OPENAI_API_KEY', usual: 'gpt-6.3-astra' },
  anthropic: { label: 'Claude (Anthropic)', company: 'Anthropic', cloud: true, keyName: 'ANTHROPIC_API_KEY', usual: 'claude-opus-5-5' },
  // no usual model: which ones there are depends on the account, and the company behind the model gets the words too
  copilot: { label: 'GitHub Copilot', company: 'GitHub', cloud: true, keyName: 'COPILOT_REQUESTS_KEY', usual: '' },
};
/** Who gets the words with this service and model: "OpenAI", "GitHub and OpenAI". '': nobody, it is a model of one's own. */
export const companyOf = (which, model) => (which === 'copilot' ? whoGets(model) : SERVICES[which]?.company ?? '');
export const serviceOf = (env) => ({ '': 'lmstudio', local: 'lmstudio', chatgpt: 'openai', claude: 'anthropic' }[(env.PROVIDER || '').toLowerCase()] ?? (env.PROVIDER || '').toLowerCase());
export const chineseOf = (env) => (/^trad/i.test(env.STT_CHINESE || '') ? 'traditional' : 'simplified');
// The instruction given to the model when SYSTEM is not set (also shown in .env.example).
export const DEFAULT_SYSTEM = 'You answer on smart glasses with a small display. Put the answer itself in the first sentence. Reply in at most 2 short sentences, more only when asked for more, in plain text with no markdown or lists. Answer in the language of the question. You can only answer: never say that you set, sent, saved, ordered or changed anything. Apps can be made for these glasses: if asked for one, tell them to say "make me an app that" and what it should do.';

/** What the Settings screen shows. Never includes an API key, only whether one is saved. */
export function settingsView(env) {
  const saved = (name) => (env[name] ? (env[name].length > 8 ? `saved, ends in ...${env[name].slice(-4)}` : 'saved') : '');
  let language = 'en,zh';
  try { language = speechLanguages(env.STT_LANGUAGE).join(',') || 'auto'; } catch { /* shown as the default */ }
  return {
    provider: serviceOf(env), model: env.LLM_MODEL || '', copilotModel: env.COPILOT_LAST_MODEL || '', language, chinese: chineseOf(env),
    showThinking: env.SHOW_THINKING === '1', think: env.THINK === '1', sendAfterPause: env.SEND_AFTER_PAUSE === '1', betterHearing: env.BETTER_HEARING === '1',
    lmWindow: env.LM_STUDIO_WINDOW !== '0',
    ownSpeech: ['STT_CMD', 'STT_URL', 'STT_MODEL'].find((name) => env[name]) ?? '', remoteUrl: env.REMOTE_URL || '',
    workIq: { on: env.WORK_IQ === '1', via: env.WORK_IQ_VIA === 'program' ? 'program' : 'lmstudio', server: env.WORK_IQ_SERVER || 'workiq' },
    keys: { openai: saved('OPENAI_API_KEY'), anthropic: saved('ANTHROPIC_API_KEY'), copilot: saved('COPILOT_REQUESTS_KEY'), lmstudio: saved('LLM_API_KEY') },
    usual: { openai: SERVICES.openai.usual, anthropic: SERVICES.anthropic.usual, copilot: '' },
  };
}

/** Before a model is chosen, all of those who may get the words. */
export const COPILOT_GETS = 'GitHub and the company that made the model';
const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
const plain = (v, max, what) => {
  const s = String(v ?? '').trim();
  if (s.length > max || /[\u0000-\u001f\u007f]/.test(s)) fail(`${what} has characters that can't be used, or is too long.`);
  return s;
};

/** For "which models can this key use?": the cloud service, and the key to try (the one
 *  typed just now, or else the one already saved). Nothing is changed by asking. */
export function keyToTry(input, env) {
  const which = String(input?.provider ?? '');
  const service = SERVICES[which];
  if (!service?.cloud) fail('Choose ChatGPT, Claude or GitHub Copilot first.');
  const typed = plain(input.apiKey, 400, 'The API key');
  if (/\s/.test(typed)) fail('An API key has no spaces in it. Paste it again.');
  const key = typed || env[service.keyName] || '';
  if (!key) fail(`Paste your ${service.company} API key first.`);
  if (oddKey(key)) fail(oddKeyWords());                                    // typed or saved: see lib.mjs
  if (which === 'copilot' && keyProblem(key)) fail(keyProblem(key));
  return { which, service, key };
}

/** Why a key was refused, for the screen it was pasted on just now. The glasses and the phone say later on: check it in the settings.
 *  Not when the service knows the key and does not allow this (e.known: a permission, a country): copying it again changes nothing. */
export const refusedKey = (e, typed) => (String(typed ?? '').trim() && !e.known ? e.message.replace(/(did not accept the API key\.) Check it in the settings\.$/, '$1 Copy the whole key again and paste it.') : e.message);

/** "Remove this key": the change for the settings file. Not while the key is in use: something else is chosen first,
 *  so that the glasses never end up without a model by this button. saved: what the settings file holds. builds: whose model builds the apps, or ''. */
export function keyRemoval(which, env, saved, builds = '') {
  const service = Object.hasOwn(SERVICES, String(which)) ? SERVICES[which] : null;
  if (!service?.cloud) fail('Choose ChatGPT, Claude or GitHub Copilot first.');
  if (serviceOf(env) === which) fail('This key answers your questions now. Choose something else above and save, then remove the key.');
  if (builds === which) fail('This key builds your apps. Under Apps, choose something else that builds them, then remove the key.');
  if (env[service.keyName] && !(service.keyName in saved)) fail(`This key was not saved here: it is set on this computer as ${service.keyName}, outside CanUEven, and is removed there.`);
  return { [service.keyName]: '', ...(which === 'copilot' ? { COPILOT_LAST_MODEL: '' } : {}) };
}

/** Turn what the Settings screen sent into changes for the settings file.
 *  Only the fields below can be changed this way, and each is checked.
 *  Returns { changes, cloud } or throws a message for the screen. */
export function settingsChanges(input, env) {
  if (!input || typeof input !== 'object') fail('Nothing to save.');
  const changes = {};
  const now = serviceOf(env);
  const provider = input.provider === undefined ? now : String(input.provider);
  const service = SERVICES[provider];
  if (!service) fail('Choose LM Studio, ChatGPT, Claude or GitHub Copilot.');
  changes.PROVIDER = provider === 'lmstudio' ? '' : provider;

  if (service.cloud) {
    const key = plain(input.apiKey, 400, 'The API key');
    if (/\s/.test(key)) fail('An API key has no spaces in it. Paste it again.');
    if (oddKey(key)) fail(oddKeyWords());                                  // see lib.mjs
    if (key && provider === 'copilot' && keyProblem(key)) fail(keyProblem(key));
    if (key) changes[service.keyName] = key;
    // Switching to a cloud service sends questions off this PC: it must be asked for in so many words.
    if (provider !== now && input.cloudOk !== true) fail(`Tick the box to confirm that questions may be sent to ${provider === 'copilot' ? COPILOT_GETS : service.company}.`);
  }
  // with Copilot the model says which company gets the words too: going back to it takes the one from before, not another company's
  const before = provider === 'copilot' && provider !== now ? env.COPILOT_LAST_MODEL : '';
  if (now === 'copilot' && provider !== now) changes.COPILOT_LAST_MODEL = env.LLM_MODEL || '';
  if (input.model !== undefined || provider !== now) changes.LLM_MODEL = plain(input.model || before, 200, 'The model name');

  // LM Studio's own API token, for an LM Studio that has "Require Authentication" switched on
  if (!service.cloud && input.lmToken !== undefined) {
    const token = plain(input.lmToken, 400, 'The API token');
    if (/\s/.test(token)) fail('An API token has no spaces in it. Paste it again.');
    if (oddKey(token)) fail(oddKeyWords('token'));                         // see lib.mjs
    if (token) changes.LLM_API_KEY = token;
  }
  if (!service.cloud && input.lmWindow !== undefined) changes.LM_STUDIO_WINDOW = input.lmWindow === false ? '0' : '';

  // Work IQ: company information. Only with the local model, and switched on in so many words.
  const workIqWas = env.WORK_IQ === '1';
  if (service.cloud) {
    if (input.workIq === true) fail('Work IQ only works with LM Studio on this computer. Company information is never sent to a cloud service.');
    if (workIqWas) changes.WORK_IQ = '';
  } else if (input.workIq !== undefined) {
    if (input.workIq === true && !workIqWas && input.workIqOk !== true) fail('Tick the box to confirm that Work IQ may be used.');
    changes.WORK_IQ = input.workIq === true ? '1' : '';
  }
  if (input.workIqVia !== undefined) {
    if (input.workIqVia !== 'program' && input.workIqVia !== 'lmstudio') fail('Choose how CanUEven reaches Work IQ.');
    changes.WORK_IQ_VIA = input.workIqVia === 'program' ? 'program' : '';
  }
  if (input.workIqServer !== undefined) {
    const name = plain(input.workIqServer, 60, 'The server name');
    if (name && !/^[A-Za-z0-9][\w.-]*$/.test(name)) fail("That is not a server name. Use the name Work IQ has in LM Studio's mcp.json, for example workiq.");
    changes.WORK_IQ_SERVER = name === 'workiq' ? '' : name;
  }

  if (input.language !== undefined) {
    const language = plain(input.language, 40, 'The language').toLowerCase();
    try { speechLanguages(language); } catch { fail('Choose the language from the list.'); }
    changes.STT_LANGUAGE = language === 'en,zh' ? '' : language;
  }
  if (input.chinese !== undefined) {
    if (!['simplified', 'traditional'].includes(input.chinese)) fail('Choose Simplified or Traditional.');
    changes.STT_CHINESE = input.chinese === 'traditional' ? 'traditional' : '';
  }
  if (input.betterHearing !== undefined) changes.BETTER_HEARING = input.betterHearing === true ? '1' : '';
  if (input.setUpHearing === true) changes.BETTER_HEARING = '1';          // the button "Set it up for me", or "Try again" (server.mjs)
  if (input.sendAfterPause !== undefined) changes.SEND_AFTER_PAUSE = input.sendAfterPause === true ? '1' : '';
  if (input.showThinking !== undefined) changes.SHOW_THINKING = input.showThinking === true ? '1' : '';
  if (input.think !== undefined) changes.THINK = input.think === true ? '1' : '';

  if (input.remoteUrl !== undefined) {
    let address = plain(input.remoteUrl, 300, 'The address');
    if (address) {
      if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(address)) address = `https://${address}`;
      let u = null;
      try { u = new URL(address); } catch { /* reported below */ }
      if (!u || !/^https?:$/.test(u.protocol)) fail("That doesn't look like a web address. It should look like https://my-pc.example.ts.net");
      if (u.protocol !== 'https:' && !isLocalHost(u.hostname)) fail('The address must start with https://, so that questions and answers are encrypted on the way.');
      address = u.origin;
    }
    changes.REMOTE_URL = address;
  }
  return { changes, cloud: service.cloud ? service : null };
}
