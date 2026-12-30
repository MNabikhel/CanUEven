// The model that builds apps: a choice of its own, apart from the one that answers questions. Off
// until the owner chooses: then apps are built by the model that answers questions, as always.
//
// The words that recommend one of the strongest models stand here once and are shown wherever it is offered.
import { makeProvider } from '../providers.mjs';
import { isLocalUrl, isLoopbackAddress, oddKey, oddKeyWords } from '../lib.mjs';
import { COPILOT_GETS, SERVICES, companyOf, serviceOf } from '../settings.mjs';
import { TRAINS } from '../glasses/copilot-words.js';
import { firstOf, keyProblem } from '../copilot-models.mjs';

/** What the services ask for each million tokens in and out, in US dollars, from their published pages. */
export const PRICED_ON = '2026-12-22';
export const PRICE_PAGES = {
  anthropic: 'https://platform.claude.com/docs/en/about-claude/pricing',
  openai: 'https://developers.openai.com/api/docs/pricing',
  copilot: 'https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing',
};
const PRICES = {
  anthropic: { 'claude-fable-5-2': [8, 40], 'claude-opus-5-6': [4, 20], 'claude-opus-5-5': [4, 20], 'claude-sonnet-5-6': [2, 10], 'claude-sonnet-5-5': [2, 10] },
  openai: { 'gpt-6.3-astra': [8, 40], 'gpt-6.2-sol': [2, 10], 'gpt-6.1-terra': [1, 5] },
};
/** The one to start with, by each service's own published advice; the others are its next best for code.
 *  Only a name that is on the service's list for this key is offered. */
const BEST = { anthropic: ['claude-opus-5-6', 'claude-opus-5-5', 'claude-sonnet-5-6'], openai: ['gpt-6.3-astra', 'gpt-6.2-sol'] };
/** "claude-opus-5-6" as people know it: "Claude Opus 5.6". A name nobody here knows stays as it is. */
export const nameOf = (model) => {
  const claude = String(model ?? '').match(/^claude-([a-z]+)-(\d+)(?:[-.](\d{1,2}))?(?:-\d{8})?$/), gpt = String(model ?? '').match(/^gpt-([\d.]+)(?:-([a-z]+))?$/), big = (w) => w[0].toUpperCase() + w.slice(1);
  return claude ? `Claude ${big(claude[1])} ${claude[2]}${claude[3] ? `.${claude[3]}` : ''}` : gpt ? `GPT-${gpt[1]}${gpt[2] ? ` ${big(gpt[2])}` : ''}` : String(model ?? '');
};
export const usualBuilder = (service) => BEST[service]?.[0] ?? '';
export const bestOf = (service, ids) => (service === 'copilot' ? firstOf(ids, 'build') : BEST[service]?.find((id) => ids.includes(id)) ?? '');

/** One app in tokens: the instructions and what the model writes and thinks, from one try to a few corrections. */
const ONE_APP = { low: [6000, 4000], high: [25000, 16000] };
const money = (usd) => (usd < 0.01 ? 'less than 1 cent' : usd < 1 ? `${Math.round(usd * 100)} cents` : `$${usd.toFixed(2)}`);
const priceOf = (service, model, [tokensIn, tokensOut]) => {
  const p = PRICES[service]?.[model];
  return p ? (tokensIn * p[0] + tokensOut * p[1]) / 1e6 : null;
};
/** What one build cost, "about 12 cents", or '' when the price is not known. used: { in, out } tokens. */
export function costOf(service, model, used) {
  const usd = used ? priceOf(service, model, [used.in, used.out]) : null;
  return usd === null ? '' : usd < 0.01 ? money(usd) : `about ${money(usd)}`;
}
/** Roughly what an app costs with this model, for the screen: "10 to 42 cents", or ''. */
export function roughCost(service, model) {
  const low = priceOf(service, model, ONE_APP.low), high = priceOf(service, model, ONE_APP.high);
  return low === null ? '' : high < 1 ? `${Math.max(1, Math.round(low * 100))} to ${Math.round(high * 100)} cents` : `${money(low)} to ${money(high)}`;
}

/** The recommendation: the same words wherever it is offered. Two short lines, and the rest under "More". */
const cents = (service, model) => { const usd = ['low', 'high'].map((x) => priceOf(service, model, ONE_APP[x])); return usd.map((x) => Math.round(x * 100)); };
const RANGE = ['anthropic', 'openai'].map((s) => cents(s, usualBuilder(s)));
const LEAST = Math.min(...RANGE.map((r) => r[0])), MOST = Math.max(...RANGE.map((r) => r[1])), RANGE_TEXT = `${LEAST} to ${MOST} cents`;
export const ADVICE = {
  /** The least and the most an app costs with the two models that are recommended. */
  range: RANGE_TEXT,
  costs: `Roughly ${RANGE_TEXT} for each app and each change, which can take several requests. The company charges your own API account.`,
  leaves: "Your description of the app, its code, what went wrong when it was tried with made-up data, and what your connectors can do. Never what is in your calendar, mail or notes.",
  points: [
    ['Your questions', 'The model that answers your questions does not change. If that is LM Studio on this computer, your questions stay on this computer.'],
    ['What the company keeps', 'Anthropic and OpenAI both say they delete what an API account sends within about 30 days, with some exceptions, such as when the law requires them to keep it.'],
  ],
  /** GitHub Copilot is paid for in another way, and GitHub says less. */
  copilot: {
    costs: "Each app and each change takes several requests from your Copilot allowance, or your company's. Beyond it, GitHub may charge more. What an app costs is not known here.",
    keeps: 'GitHub does not say clearly how long it keeps such requests. The models offered here are ones whose maker has agreed with GitHub not to keep them. Google may hold them for up to 24 hours.',
    trains: TRAINS,
  },
};

const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
const word = (v, max, what) => {
  const s = String(v ?? '').trim();
  if (s.length > max || /[\s\u0000-\u001f\u007f]/.test(s)) fail(`${what} has characters that can't be used, or is too long. Check it and paste it again.`);
  return s;
};
/** The model picked for building, as the settings file has it (the chat puts it back with Take back). */
export const chosenModel = (env) => env.BUILD_MODEL || '';   // chat:
export const chosen = (env) => { const w = (env.BUILD_PROVIDER || '').toLowerCase(); return Object.hasOwn(SERVICES, w) ? w : ''; };

/** What the screen Apps sent about the model that builds, as changes for the settings file.
 *  input: { provider: '' | 'lmstudio' | 'openai' | 'anthropic' | 'copilot', model, apiKey, cloudOk } */
export function buildChanges(input, env) {
  const provider = String(input?.provider ?? '');
  if (provider && !Object.hasOwn(SERVICES, provider)) fail('Choose LM Studio, OpenAI, Anthropic or GitHub Copilot.');
  const service = SERVICES[provider], changes = { BUILD_PROVIDER: provider, BUILD_MODEL: provider ? word(input.model, 200, 'The model name') : '' };
  if (!service?.cloud) return changes;
  const key = word(input.apiKey, 400, 'The API key');
  if (oddKey(key)) fail(oddKeyWords());                                    // see lib.mjs
  if (key && provider === 'copilot' && keyProblem(key)) fail(keyProblem(key));
  if (key) changes[service.keyName] = key;
  else if (!env[service.keyName]) fail(`Paste your ${service.company} API key first.`);
  // descriptions leave this computer from now on: asked for in so many words
  if (provider !== chosen(env) && input.cloudOk !== true) fail(`Tick the box to confirm that descriptions of apps and their code may be sent to ${provider === 'copilot' ? COPILOT_GETS : service.company}.`);
  return changes;
}

/** On this very computer, not only in the same network. */
const isHere = (url) => { try { const at = new URL(url || 'http://localhost').hostname.replace(/^\[|\]$/g, ''); return at === 'localhost' || isLoopbackAddress(at); } catch { return false; } };

/** The provider that builds: { provider, own, service, problem, local, workIq }. local: the model on this computer, for apps that must
 *  not leave it (stays.mjs), or null. own: chosen apart from the one for
 *  questions. A missing key is no error: it must not keep CanUEven from starting. */
export function makeBuilder(env, questions, { workIq = false } = {}) {
  const which = chosen(env), here = isHere(env.LLM_URL), same = { provider: questions, own: false, service: serviceOf(env), problem: '', workIq, questionsCloud: Boolean(questions.cloud), questionsHere: here && !questions.cloud, local: here && !questions.cloud ? questions : null };
  if (!which) return same;
  // Saved for LM Studio, and LM Studio's address is somewhere else: the same refusal as for questions (server.mjs, readConfig)
  const at = env.LLM_URL || '';
  if (which === 'lmstudio' && at && !isLocalUrl(at) && env.ALLOW_REMOTE !== '1') throw new Error(`LLM_URL (${at}) is not on this PC or the private network.\nDescriptions of apps would leave your network. If that is really intended, set ALLOW_REMOTE=1.`);
  // Work IQ on: company information can be in anything the owner says, so nothing goes to a cloud service.
  if (workIq && SERVICES[which].cloud) return { ...same, problem: `Work IQ is on, so nothing is sent to ${SERVICES[which].company}. Apps are built by LM Studio on this computer until Work IQ is switched off.` };
  try {
    const provider = makeProvider({ ...env, PROVIDER: which, LLM_MODEL: env.BUILD_MODEL || usualBuilder(which) });
    return { provider, own: true, service: which, problem: '', workIq, questionsCloud: same.questionsCloud, questionsHere: same.questionsHere, local: here && !provider.cloud ? provider : same.local };
  }
  catch (e) { return { ...same, problem: `${e.message} Until then, apps are built by the model that answers questions.` }; }
}

/** A wish goes where it would have gone when it was made (then: the builder of that moment), or stays
 *  nearer: never to a company that was chosen since, while it waited for the builds before it. */
export function sameBuilder(then, who) {
  if (who.provider.cloud && !(then.provider.cloud && then.service === who.service && then.provider.name === who.provider.name)) throw new Error('The settings were just changed. Ask again.');
  return who;
}

/** Nothing is wrong with the wish: no model is there to build it. */
export const NO_MODEL = new Set(['unreachable', 'token', 'no model', 'model gone', 'no credit']);
/** Why nobody is there to build, known before anything is asked: the error of a model of one's own (none: no AI is chosen), or null.
 *  A company is not asked beforehand, and a server that takes its time counts as there. */
export function nobodyFor(provider, ms = 2000) {
  if (provider?.cloud || !provider?.model) return Promise.resolve(null);
  let timer;
  return Promise.race([provider.model().then(() => null, (e) => (NO_MODEL.has(e.code) ? e : null)), new Promise((r) => { timer = setTimeout(r, ms, null); })]).finally(() => clearTimeout(timer));
}
const NOT_BUILT = {
  en: (none, change) => `Nothing is ${change ? 'changed' : 'built'} yet: that needs ${none ? 'an AI, and none is chosen. Choose one on Home in CanUEven on the computer' : 'the AI, and it is not ready. Home in CanUEven on the computer says what to do'}. Your wish waits under Apps until CanUEven is closed.`,
  zh: (none, change) => `还没有${change ? '修改' : '制作'}：这需要 AI，${none ? '还没有选好。请在电脑上打开 CanUEven 的“主页”选一个' : '它现在还不能用。请在电脑上打开 CanUEven 的“主页”看怎么办'}。你的要求留在“应用”页面，关闭 CanUEven 后就没有了。`,
  'zh-Hant': (none, change) => `還沒有${change ? '修改' : '製作'}：這需要 AI，${none ? '還沒有選好。請在電腦上打開 CanUEven 的「主頁」選一個' : '它現在還不能用。請在電腦上打開 CanUEven 的「主頁」看怎麼辦'}。你的要求留在「應用」頁面，關閉 CanUEven 後就沒有了。`,
};
/** Another AI builds the apps than the one that answers, and only that one is not ready: Home says nothing of it, the screen Apps does.
 *  Answers which one ('lmstudio', ...), or ''. e: why it cannot. b: from makeBuilder. */
export const apartFrom = (e, b) => (b?.own && NO_MODEL.has(e.noCredit ? 'no credit' : e.code) && (b.provider.cloud || b.questionsCloud || e.code === 'model gone') ? b.service : '');
const reason = (e) => (e.none ? 'none' : e.code);
/** The same on the screen Apps, with the way out that is true there: the words of a missing AI name Home, and a button that is not there while a company answers. */
const APART = {
  none: 'LM Studio is chosen to build your apps, and it is not set up on this computer. Install it and open it once, or choose another AI to build them.',
  unreachable: 'LM Studio builds your apps, and its server is not answering. Open LM Studio and switch the server on in its Developer tab, or choose another AI to build them.',
  'no model': 'LM Studio builds your apps, and it has no chat model yet. Download one in LM Studio, or choose another AI to build them.',
  'model gone': 'LM Studio builds your apps, and it no longer has the model chosen for that. Choose another one.',
  token: 'LM Studio builds your apps, and it does not accept CanUEven without the right API token. Switch off Require Authentication in its Developer tab, or choose another AI to build them.',
};
export const apartWhy = (e, b) => (!b.provider.cloud && b.local && APART[reason(e)]) || e.message;
const APART_SHORT = {
  en: { none: 'it is not set up', unreachable: 'it is not answering', 'no model': 'it has no model yet', 'model gone': 'its model for that is gone', token: 'it asks for a token' },
  zh: { none: '但它还没有设置好', unreachable: '但它没有回应', 'no model': '但它还没有模型', 'model gone': '但为此选的模型已经不在了', token: '但它要求令牌' },
  'zh-Hant': { none: '但它還沒有設置好', unreachable: '但它沒有回應', 'no model': '但它還沒有模型', 'model gone': '但為此選的模型已經不在了', token: '但它要求權杖' },
};
const NOT_BUILT_APART = {
  en: (why, change) => `Nothing is ${change ? 'changed' : 'built'} yet: LM Studio builds your apps, and ${why}. Open Apps in CanUEven on the computer: it says what to do. Your wish waits there until CanUEven is closed.`,
  zh: (why, change) => `还没有${change ? '修改' : '制作'}：你的应用由 LM Studio 制作，${why}。请在电脑上打开 CanUEven 的“应用”看怎么办。你的要求留在那里，关闭 CanUEven 后就没有了。`,
  'zh-Hant': (why, change) => `還沒有${change ? '修改' : '製作'}：你的應用由 LM Studio 製作，${why}。請在電腦上打開 CanUEven 的「應用」看怎麼辦。你的要求留在那裡，關閉 CanUEven 後就沒有了。`,
};
/** Said at once in place of "Building it now". e: from nobodyFor. apart: from apartFrom. */
export const notBuilt = (e, lang, change = false, apart = '') => { const of = Object.hasOwn(NOT_BUILT, lang) ? lang : 'en'; return apart ? NOT_BUILT_APART[of](APART_SHORT[of][reason(e)], change) : NOT_BUILT[of](Boolean(e.none), change); };

/** The company a wish goes to with this builder: "OpenAI", or "GitHub and OpenAI". Only for a cloud service. */
export const companyFor = (who) => (who.service === 'copilot' ? who.provider.name : SERVICES[who.service]?.company ?? 'a cloud service');

/** What the screen Apps shows about it. No key, only whether one is saved. */
export function builderView(env, builder) {
  const services = Object.fromEntries(['anthropic', 'openai', 'copilot'].map((id) => [id, {
    company: SERVICES[id].company, usual: usualBuilder(id), names: Object.fromEntries(Object.keys(PRICES[id] ?? {}).map((m) => [m, nameOf(m)])), key: Boolean(env[SERVICES[id].keyName]), cost: roughCost(id, usualBuilder(id)), costs: Object.fromEntries(Object.keys(PRICES[id] ?? {}).map((m) => [m, roughCost(id, m)])), prices: PRICE_PAGES[id],
  }]));
  // the model really in use: with none chosen, the one the service gives for questions
  const cloud = builder.provider.cloud, model = builder.own ? env.BUILD_MODEL || usualBuilder(builder.service) : env.LLM_MODEL || (cloud ? SERVICES[builder.service]?.usual ?? '' : '');
  const best = cloud ? usualBuilder(builder.service) : '', price = (m) => priceOf(builder.service, m, ONE_APP.high) ?? Infinity;
  return { workIq: builder.workIq === true, here: isHere(env.LLM_URL), chosen: chosen(env), own: builder.own, model, name: cloud ? nameOf(model) : model, better: best && best !== model && price(model) <= price(best) ? nameOf(best) : '', service: builder.service, company: companyOf(builder.service, model), cloud, questionsCloud: SERVICES[serviceOf(env)]?.cloud === true,
    cost: roughCost(builder.service, model), problem: builder.problem, services, pricedOn: PRICED_ON, advice: ADVICE };
}
