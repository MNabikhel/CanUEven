// Where the answers come from. One of:
//   LM Studio on this PC (the default): private, nothing leaves the PC.
//   OpenAI (ChatGPT) or Anthropic (Claude): cloud services. The question's text is sent
//   to them over the internet, using the owner's own API key. Speech is still turned
//   into text on this PC, so no audio ever leaves it.
//   GitHub Copilot: a cloud service too, through GitHub's own program (copilot.mjs).
//
// Each provider offers:
//   name, cloud                     for the status lines
//   model()                         -> { id, loaded, note }, or throws a message a person can act on
//   ask({ system, history, onProgress, cancel, most, timeoutMs, effort, workIq, lookUp })
//                                   most: the longest reply in tokens, for this request only
//                                   workIq: lets the model look things up in Work IQ for this
//                                   question (LM Studio only; see workiq.mjs). With
//                                   workIq.via "program", lookUp does the looking up.
//                                   -> { message: { content, reasoning_content }, model, tools }; from LM Studio also name, as it
//                                   shows the model. An error with from: that model refused ("no") or crashed (refused says which)
//                                   think: false asks a local model that can think to skip it
//                                   schema: { name, schema }, the form a local model's reply must have (JSON); an error
//                                   with noForm when the server does not take one
//                                   exact: true, a local model picks the likeliest words, so that the same is answered to the same
//                                   needs: when the conversation is too long for the model, its oldest turns are
//                                   left out, never the last "needs" messages; how many were comes back as left.
//                                   0, the default: nothing is left out
//   checkWorkIq(workIq, { cancel }) does LM Studio let this bridge use Work IQ? (LM Studio only)
//   load({ again })                 get the model into memory, with room for a long request (local only);
//                                   again: put it away first, to give it that room
//   list()                          -> [{ id, name, loaded, gb, tooBig, answers }], the models to choose from (LM Studio only);
//                                   answers: this one would answer now
//   makeRoom([id])                  put these models away, never the one that answers (LM Studio only)
//   choices()                       -> [{ id, name }], the models this API key can use (cloud only)
//   look()                          -> what LM Studio is doing: server, token, chosen model (LM Studio only)
//   sees()                          -> { can, model, other }: can the chosen model see pictures (LM Studio only)
//   fetchModel(id), fetched(jobId)  have LM Studio download a model from its catalogue (LM Studio only)
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickModel, chatModels, modelFacts, shortName, fitsMemory, contextsToTry, readChatStream, splitReply, isLocalUrl, claudePartMessage, oddKey, oddKeyWords, looksOutOfDate, outOfDateWords } from './lib.mjs';
import { proxyInWay, PROXY } from './update.mjs';
import { netFetch, proxyWords } from './proxy.mjs';
import { memoryHere, wantedContext, lmStudioState, suggestedOf } from './lmstudio.mjs';
import { copilot } from './copilot.mjs';
import { dataPaths } from './settings.mjs';
import { workIqRequest, workIqCheck, workIqProblem, readToolStream, fromOutput, writtenToolCall, readWrittenCall,
  WROTE_IT_OUT, WORK_IQ_SYSTEM, MOST_LOOKUPS, NOTHING_ASKED, LOOKUPS_USED_UP, TOO_MANY_LOOKUPS } from './workiq.mjs';

const MINUTE = 60000;
const FOLDER = path.dirname(fileURLToPath(import.meta.url));

// What the servers and services say when a request is longer than the model can read: LM Studio, llama.cpp and
// others ("the number of tokens to keep ... context length", "exceeds the available context size"), OpenAI, Claude.
const TOO_LONG = /context[ _-]?(?:length|size|window|limit|overflow)|tokens to keep|n_keep[^\n]*n_ctx|(?:prompt|input) is too long/i;
// a model that could not be loaded "for a context length of 32768" is not a question that is too long
const NOT_LOADED = /(?:fail(?:ed)?|unable|could ?n[o']t|cannot|can't|error)[^.\n]{0,40}\bload/i;
// Said for LM Studio, or another server on this computer or in the own network, in place of its own words.
const NOT_THERE_YET = 'is not answering yet. It may be starting or updating. Wait a minute, then try again.';
const PUT_AWAY = 'LM Studio put the model away before the answer was finished. Try again: CanUEven loads it again.';
const CRASHED = 'The model in LM Studio stopped working. Try again. If it happens again, choose a smaller model in Settings.';
const inPlainWords = (said) => (/model (?:was |has been )?unloaded/i.test(said) ? PUT_AWAY : /model has crashed/i.test(said) ? CRASHED : '');
/** Marks an error that says so. said: the server's own words. */
const mark = (error, said) => (TOO_LONG.test(String(said ?? '')) && !NOT_LOADED.test(String(said ?? '')) ? Object.assign(error, { tooLong: true }) : error);
/** Waits for a load, but no longer than the question is wanted: one that hangs would hold up every question after it. The load goes on. */
const orStopped = (load, cancel) => (!cancel ? load : new Promise((done, no) => {
  const stop = () => no(new Error('The question was cancelled.'));
  if (cancel.aborted) stop(); else cancel.addEventListener('abort', stop, { once: true });
  load.then(done, no).finally(() => cancel.removeEventListener('abort', stop));
}));

// How long one answer may take, the time to load a model included. ANSWER_MS: a model that has gone quiet is stopped then. One that is still writing
// goes on, while no pause is longer than a sixth of that, and never past MOST_MS: the phone waits 330 seconds, up
// to 60 of which can go on turning speech into text.
const ANSWER_MS = 180000, MOST_MS = 260000;

/** Watches the time of one request. ms: as ANSWER_MS. end: when it is over however much still arrives (a clock time).
 *  -> { signal (also aborted with cancel), over (aborted: the time ran out), piece() (something arrived), done() } */
export function patience(ms, end, cancel) {
  const over = new AbortController(), quiet = Date.now() + ms;
  let last = 0, timer;
  const look = () => {
    const left = Math.min(end, Math.max(quiet, last + ms / 6)) - Date.now();
    if (left > 0) timer = setTimeout(look, left).unref();
    else over.abort(new DOMException('The answer took too long.', 'TimeoutError'));
  };
  look();
  return { signal: cancel ? AbortSignal.any([cancel, over.signal]) : over.signal, over: over.signal, piece: () => { last = Date.now(); }, done: () => clearTimeout(timer) };
}
/** The error for that, marked: what was written by then is kept (server.mjs). */
export const tooSlow = (words) => Object.assign(new Error(words), { slow: true });

/** The conversation without its oldest turn, or null when only what is needed is left. A picture goes with the first question. */
function withoutOldest(history, needs) {
  let from = 1;
  while (from < history.length && history[from].role !== 'user') from++;
  if (from > history.length - needs) return null;
  const [first, ...rest] = history.slice(from), seen = Array.isArray(history[0].content) ? history[0].content.filter((p) => p.type !== 'text') : [];
  return [seen.length ? { ...first, content: [...seen, { type: 'text', text: first.content }] } : first, ...rest];
}

/** Asks, and asks again without the oldest turn for as long as the conversation is too long for the model: a server
 *  refuses that at once. ask(history, show) is one try. When the model has thought first and ran out of room then,
 *  one more try is made with only what is needed. Once some of the answer is there, it is not asked again.
 *  plain: what the person is told when nothing is left to leave out. */
export async function asFits({ history, needs = 0, onProgress, plain }, ask) {
  for (let left = 0; ;) {
    let thought = false, wrote = false;
    const show = onProgress && ((p) => { thought = true; wrote ||= Boolean(p.answer); onProgress(p); });
    try { const got = await ask(history, show); return left ? { ...got, left } : got; } catch (e) {
      if (!e.tooLong || wrote || !needs) throw e;
      let rest = withoutOldest(history, needs);
      for (let less = rest; thought && less; less = withoutOldest(less, needs)) rest = less;
      if (!rest) throw Object.assign(new Error(plain), { tooLong: true });
      left += history.length - rest.length;
      history = rest;
    }
  }
}

// A web page (the sign-in page of a hotel's Wi-Fi, say), nothing at all, or something else in place of an answer.
const notAnAnswer = (who) => `${who} sent something that is not an answer. Check the internet connection (a guest Wi-Fi may want you to sign in first), then try again.`;

/** Remember a check, so a cloud service isn't asked on every status poll: a success for a
 *  minute, a failure for half that (a wrong key or a blocked network would otherwise be tried
 *  again every few seconds; a fixed key is checked at once, as saving the settings starts
 *  afresh). Callers who ask while a check is under way wait for that one, not a new one.
 *  retry: skip a remembered failure. A question checks again, as the blip the status poll
 *  saw may be over, and a question should never fail with an old error. */
export function remembered(check, { okMs = MINUTE, failMs = 30000 } = {}) {
  let value = null, error = null, at = 0, atClock = 0, pending = null;
  // The longer of two: the computer's clock set back would keep an old failure for as long as it was set back,
  // and performance.now stands still on some computers while they sleep.
  const young = (ms) => Math.max(performance.now() - at, Math.abs(Date.now() - atClock)) < ms;
  const get = async ({ retry = false } = {}) => {
    if (value && young(okMs)) return value;
    if (!retry && error && young(failMs)) throw error;
    pending ??= (async () => {
      try { value = await check(); error = null; return value; }
      catch (e) { value = null; error = e; throw e; }
      finally { at = performance.now(); atClock = Date.now(); pending = null; }
    })();
    return pending;
  };
  get.forget = () => { value = error = null; };                           // a question found it is no longer so
  return get;
}

/** An account with no credit still passes the check, which asks nothing: only a question, which
 *  costs money, shows it. So a question that failed for that is remembered, the status says so,
 *  and the next question that is answered forgets it. check: the status check; ask: a question. */
function creditAware(company, check, ask, isOut, forget = check.forget) {
  let out = false;
  return {
    model: async (opts) => {
      if (out) throw Object.assign(new Error(`The ${company} account is out of credit. Add credit at ${company}, or choose LM Studio in Settings. After adding credit, ask your question again.`), { code: 'no credit' });
      return check(opts);
    },
    ask: async (question) => {
      try { const reply = await ask(question); out = false; return reply; }
      catch (e) { if (isOut(e)) out = true; else if (e.code === 'token') forget(); throw e; }
    },
  };
}

/** OpenAI lists every kind of model it has. Keep the ones that answer a question in text. */
/** Has anything gone to a company since the program started? "Forget everything" says so only then. */
export const sent = { toCompany: false };
export const isChatModel = (id) => /^(gpt-|chatgpt-|o\d)/i.test(id)
  && !/embed|whisper|tts|audio|realtime|transcribe|image|dall-e|moderation|instruct|search|sora|computer-use/i.test(id)
  // "pro" and "codex" models answer only through OpenAI's other address (v1/responses), never
  // here. Whole words only, so a name that merely contains "pro" stays. Any model can still be typed.
  && !/(^|-)(pro|codex)(-|$)/i.test(id);

/** This very computer, not just one on the same network: the only place the bridge can start LM Studio. */
const onThisComputer = (url) => { try { return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname); } catch { return false; } };

/** Said on the computer, the phone and the glasses while neither LM Studio nor a company's model was set up. */
const NO_AI = { en: 'No AI is chosen yet. Open Home and choose where the answers come from.', zh: '还没有选择 AI。请打开“主页”，选择由谁来回答。', 'zh-Hant': '還沒有選擇 AI。請打開「主頁」，選擇由誰來回答。' };

/** A company's service on a network whose proxy CanUEven cannot go through (update.mjs). */
const behindProxy = async (url) => !isLocalUrl(url) && proxyInWay(url);
export const proxyCloud = (name) => `${PROXY} To use ${name}, ask IT whether this computer may reach it without the proxy, or choose LM Studio in Settings.`;
/** A service's own words are passed on. Should they repeat the key or token it was sent, that is taken out. */
export const keyHidden = (key) => (said) => (key && key.length >= 8 ? String(said).replaceAll(key, '(the key)') : String(said));

// ---- LM Studio, or any server that speaks the OpenAI API, including OpenAI itself --------------
//   memory:  this computer's memory in bytes; a model that cannot fit is not picked by itself
//   context: the room, in tokens, to load a model with (0: LM Studio's own setting)
//   here:    is LM Studio on this computer, and was it opened once? Looked for only when its server does not answer
// Models that were in memory since CanUEven started: whatever their size says, this computer can load them (a graphics
// card has memory of its own), so nobody is told that they are too big once LM Studio has put them away.
const didLoad = new Set();
// A hotel or company network that has not let the person in answers in the service's place: with its own page, by
// sending the request on to it, or with a certificate of its own. Said as that, not as the service's fault.
const NETWORK_PAGE = (name) => `This network sent a web page of its own in place of ${name}, as sign-in and block pages do. Open any website in your browser and sign in if it asks. On a company network, ask IT whether that service is allowed.`;
const NOT_PROVEN = (name) => `${name} could not prove who it is, so nothing was sent. On hotel Wi-Fi, open any website in your browser and sign in. On a company network, ask IT.`;
const badCertificate = (e) => { for (let x = e; x; x = x.cause) if (/CERT|SELF_SIGNED|UNABLE_TO_VERIFY|LEAF_SIGNATURE|ALTNAME/.test(x.code ?? '')) return true; return false; };

/** What tells one company account from another, without holding the key: a hash of the whole address and the key. */
export const identityOf = (url, key) => createHash('sha256').update(`${url}\n${key}`).digest('hex').slice(0, 32);

export function openAiCompatible({ name, cloud, url, apiKey, wanted, maxTokens, retryMs = 2500, memory = 0, context = 0, elseAny = false, here = () => true, answerMs = ANSWER_MS, mostMs = MOST_MS }) {
  const headers = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
  const hide = keyHidden(apiKey);                                        // a server's words are shown and, here and there, printed
  const nativeBase = url.replace(/\/v1$/, ''), room = onThisComputer(url) ? memory : 0;      // room: 0 where the models are on another computer
  const says = cloud ? {
    unreachable: `Can't reach ${name}. Check this PC's internet connection.`,
    denied: `${name} did not accept the API key. Check it in the settings.`,
    slow: `${name} took too long to answer.`,
    tooLong: `That is too much for ${name} to read at once. Ask something shorter.`,
    passedOn: `${name} tried to pass CanUEven's request on to another address, so it was not sent. Check OPENAI_BASE_URL in bridge/.env, or leave it empty.`,
  } : {
    // The same words show on the screen, in Try it and on the glasses, so they name what to do,
    // not an address. A server on another computer keeps its address: only there can it be started.
    unreachable: onThisComputer(url)
      ? "LM Studio's server isn't answering on the computer. Press Start LM Studio's server on CanUEven's Home screen, or open LM Studio and switch the server on in its Developer tab."
      : `Can't reach the model server at ${url}. Check that it is running on that computer.`,
    denied: apiKey
      ? 'LM Studio did not accept the saved API token. Create a new one in LM Studio (Developer tab, Server Settings, Manage Tokens) and paste it in Settings, or switch Require Authentication off there.'
      : 'LM Studio asks for an API token, because Require Authentication is switched on in it. Switch that off in LM Studio (Developer tab, Server Settings), or create a token there (Manage Tokens) and paste it in Settings.',
    slow: 'The model took too long to answer.',
    tooLong: 'That is too much for the model to read at once. Ask something shorter, or give the model a longer context length in LM Studio.',
    passedOn: `The model server at ${url} tried to pass CanUEven's request on to another address, so it was not sent. Set LLM_URL in bridge/.env to the model server's own address.`,
  };
  // A reply that broke off. When the server said why (an error sent in the stream), say that too.
  // The Wi-Fi advice is for a company: a model server of your own is on this computer or your own network.
  const brokeOff = (e) => (e instanceof SyntaxError ? (cloud ? notAnAnswer(name) : 'The model server sent something that is not an answer. Try again. If it goes on, restart the model server.') : (!cloud && inPlainWords(e?.said ?? '')) || `${cloud ? name : 'The model server'} stopped in the middle of its reply${e?.said ? `: ${hide(e.said).slice(0, 300)}` : '.'}`);

  const notThereYet = () => new Error(`${onThisComputer(url) ? 'LM Studio' : 'The model server'} ${NOT_THERE_YET}`);

  /** No answer from the server. The screen offers to start LM Studio on this code; none: there is no LM Studio to start, so nothing was chosen yet; its words in each language. */
  async function unreachable() {
    const none = !cloud && onThisComputer(url) && !here();
    return Object.assign(new Error(none ? NO_AI.en : cloud && await behindProxy(url) ? proxyCloud(name) : says.unreachable), { code: 'unreachable', ...(none ? { none: NO_AI } : {}) });
  }

  /** plain: hand back a 401 or 403 as it is, for a caller that explains it itself.
   *  timeoutMs 0: the time is watched by the caller, whose signal cancel is (patience). */
  async function call(target, init = {}, timeoutMs = 5000, cancel = null, plain = false) {
    if (apiKey && oddKey(apiKey)) throw Object.assign(new Error(oddKeyWords(cloud ? 'key' : 'token')), { code: 'token' });   // see lib.mjs
    const signal = !timeoutMs ? cancel : cancel ? AbortSignal.any([AbortSignal.timeout(timeoutMs), cancel]) : AbortSignal.timeout(timeoutMs);
    let r;
    try {
      // A redirect is not followed: it would carry the question, the conversation and the key
      // to an address the settings never named.
      // only a company's service goes through the computer's proxy: never a model server of your own
      r = await (cloud ? netFetch : fetch)(target, { ...init, headers: { ...headers, ...init.headers }, signal, redirect: 'manual' });
    } catch (e) {
      if (e.proxyKind && !cancel?.aborted) throw Object.assign(new Error(proxyWords(e.proxyKind, name)), { code: 'unreachable' });
      if (e.name === 'TimeoutError') throw tooSlow(says.slow);
      if (cancel?.aborted) throw new Error('The question was cancelled.');
      if (cloud && looksOutOfDate(e)) throw Object.assign(new Error(outOfDateWords(name)), { code: 'unreachable' });
      if (cloud && badCertificate(e)) throw Object.assign(new Error(NOT_PROVEN(name)), { code: 'unreachable' });
      throw await unreachable();
    }
    if ((r.status >= 300 && r.status < 400) || r.type === 'opaqueredirect') {
      await r.body?.cancel().catch(() => {});
      // OpenAI's own address never sends a request on: that is the network. Another address may be set wrongly.
      throw cloud && url === 'https://api.openai.com/v1' ? Object.assign(new Error(NETWORK_PAGE(name)), { code: 'unreachable' }) : new Error(says.passedOn);
    }
    // an address of your own may be set wrongly, or label its answers oddly: it is read as it is
    // a refusal that is a web page is the network's (a company's block page, say), not a word about the key
    if (cloud && url === 'https://api.openai.com/v1' && (r.ok || [401, 403, 511].includes(r.status)) && /^text\/html/i.test(r.headers.get('content-type') ?? '')) {
      await r.body?.cancel().catch(() => {});
      throw Object.assign(new Error(NETWORK_PAGE(name)), { code: 'unreachable' });
    }
    if (!plain && (r.status === 401 || r.status === 403)) throw Object.assign(new Error(says.denied), { code: 'token' });
    return r;
  }

  /** What the server said went wrong, in one line. */
  async function problem(r) {
    const text = await r.text();
    let detail = text;
    try { const said = JSON.parse(text).error; detail = typeof said === 'string' ? said : said?.message ?? text; } catch { /* not JSON */ }
    detail = hide(detail);
    if (/^\s*</.test(detail)) {                                          // an error page: keep its words, not its markup
      detail = (detail.match(/<pre>([^<]*)<\/pre>/i)?.[1] || detail.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim() || r.statusText;
    }
    // a company's account codes and error pages mean nothing on the glasses
    if (r.status === 429 && cloud && /request too large/i.test(detail)) return `That is too much for this ${name} account to take at once. Ask something shorter.`;   // waiting does not help
    if (r.status === 429 && cloud) return `${name} says: too many requests, or the account is out of credit. Try again in a moment. If it goes on, look at your account at ${name}.`;
    if (cloud && r.status >= 500 && /^\s*</.test(text)) return `${name} had a problem answering (error ${r.status}). Try again in a minute.`;
    if (!cloud && r.status === 503) return notThereYet().message;
    if (!cloud && inPlainWords(detail)) return inPlainWords(detail);
    if (r.status === 429) return `${name} says: too many requests, or the account is out of credit. ${detail}`.slice(0, 300);
    return `${cloud ? name : 'The model server'} answered ${r.status}: ${detail}`.slice(0, 300);
  }
  /** The same as an error, marked when the request was too long for the model. */
  async function refused(r) {
    const why = await problem(r);
    if (r.status === 429) return new Error(why);
    return Object.assign(mark(new Error(why), why), cloud || r.status === 503 || why === PUT_AWAY ? {} : { refused: why === CRASHED ? 'crashed' : 'no' });
  }
  /** A reply that says it went well and holds an error in place of the answer: the server's reason is kept. */
  const inPlace = (error) => {
    const said = hide((typeof error === 'string' ? error : error?.message) || 'no reason given').replace(/\s+/g, ' ').trim();
    return Object.assign(new Error((!cloud && inPlainWords(said)) || `${cloud ? name : 'The model server'} could not answer: ${said}`.slice(0, 300)), { reason: said, ...(cloud || inPlainWords(said) === PUT_AWAY ? {} : { refused: inPlainWords(said) ? 'crashed' : 'no' }) });
  };
  /** Why no whole reply came. */
  const ended = (e, cancel) => (cancel?.aborted ? new Error('The question was cancelled.') : e.reason ? mark(e, e.reason) : e.name === 'TimeoutError' ? tooSlow(says.slow) : mark(new Error(brokeOff(e)), e.said));

  const cloudModel = remembered(async () => {
    const r = await call(`${url}/models/${encodeURIComponent(wanted)}`, {}, 15000);
    if (r.status === 404) throw new Error(`${name} has no model called "${wanted}". Check the model name in the settings.`);
    if (!r.ok) throw new Error(await problem(r));
    const found = await r.json().catch(() => null);
    if (!found || typeof found !== 'object') throw new Error(notAnAnswer(name));
    return { id: wanted, loaded: null, note: `cloud: ${name}` };
  });

  /** LM Studio's own list: it tells chat models from others, and which are loaded. */
  async function nativeList() {
    // nothing back, or "not available": it is starting or updating, which is not the same as having no model
    const r = await call(`${nativeBase}/api/v1/models`).catch((e) => { throw e.message === says.slow && !cloud ? notThereYet() : e; });
    if (r.status === 503) { await r.body?.cancel().catch(() => {}); throw notThereYet(); }
    const list = r.ok ? await r.json().catch(() => null) : null;
    return Array.isArray(list?.models) ? list : null;
  }

  /** The model to ask, with LM Studio's list it was picked from (null for another kind of server). From that list also:
   *  key and name, how: 'chosen', the 'only' one, or one of 'several', and inWay: the other chat models in memory, by
   *  name, which may leave it no room. None where it would not fit alone either: putting them away would not help. */
  async function chosen(listed = null) {
    const native = listed ?? await nativeList();
    let openai = null;
    if (!native && !wanted) {
      const r = await call(`${url}/models`);                            // any OpenAI-compatible server
      if (r.ok) openai = await r.json().catch(() => null);
    }
    const pick = (one) => pickModel({ native, openai, wanted: one, memory }); let picked;
    try { picked = pick(wanted); } catch (e) { if (!elseAny || e.code !== 'model gone') throw e; picked = pick(''); }
    if (picked.loaded) didLoad.add(modelFacts(native, picked.id)?.key ?? picked.id);
    else if (picked.tooBig && didLoad.has(picked.id)) delete picked.tooBig;
    const facts = modelFacts(native, picked.id.replace(/@[^@]*$/, '')) ?? modelFacts(native, picked.id), all = chatModels(native);
    if (facts) Object.assign(picked, { key: facts.key, name: facts.name, how: wanted ? 'chosen' : all.length > 1 ? 'several' : 'only',
      inWay: picked.loaded || !(fitsMemory(facts.sizeBytes, room) || didLoad.has(facts.key)) ? [] : all.filter((m) => m.loaded && m.id !== facts.key).map(({ id, name }) => ({ id, name })) });
    return { native, picked };
  }
  async function model(opts) {
    return cloud ? cloudModel(opts) : (await chosen()).picked;
  }

  async function list() {
    if (cloud) return [];
    try {
      const native = await nativeList(), key = native && await chosen(native).then(({ picked }) => picked.key, () => '');
      return chatModels(native, room).map(({ tooBig, ...m }) => ({ ...m, ...(tooBig && !didLoad.has(m.id) ? { tooBig } : {}), ...(m.id === key ? { answers: true } : {}) }));
    } catch { return []; }
  }

  /** Put away the models that were named on the button, and no other: not one that came meanwhile, not the one that is to
   *  answer, and nothing that is no chat model. One model can be in memory more than once. */
  async function makeRoom(ids) {
    const { native, picked } = await chosen();
    for (const m of (native?.models ?? []).filter((x) => x.type === 'llm' && ids.includes(x.key) && x.key !== picked.key)) {
      for (const { id } of m.loaded_instances ?? []) await putAway(id);
    }
  }
  async function putAway(instance) {
    const r = await call(`${nativeBase}/api/v1/models/unload`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ instance_id: instance }),
    }, 60000);
    if (!r.ok) throw new Error(await problem(r));
    await r.arrayBuffer();
  }

  /** A cloud service: the chat models this API key can use, newest first. Tries the key; asks nothing. */
  async function choices() {
    const r = await call(`${url}/models`, {}, 20000);
    if (!r.ok) throw new Error(await problem(r));
    const found = (await r.json().catch(() => null))?.data;
    if (!Array.isArray(found)) throw new Error(notAnAnswer(name));
    return found.filter((m) => typeof m?.id === 'string' && isChatModel(m.id))
      .sort((a, b) => (Number(b.created) || 0) - (Number(a.created) || 0))
      .map((m) => ({ id: m.id, name: m.id }));
  }

  function body(id, messages, stream, most, effort = '', count = false, schema = null, exact = false) {
    // OpenAI's own models take max_completion_tokens and may refuse a temperature; local servers take the older names.
    const limit = most || maxTokens;
    return cloud
      ? { model: id, messages, stream, ...(stream && count ? { stream_options: { include_usage: true } } : {}), ...(limit ? { max_completion_tokens: limit } : {}) }
      // effort: a model that can skip its thinking is asked to, and one that can only think less is
      // asked for the least. On a laptop, thinking turns a few seconds into most of a minute, for
      // the two sentences the glasses show.
      : { model: id, messages, stream, temperature: 0.3, max_tokens: limit || 1024, ...(effort ? { reasoning_effort: effort } : {}), ...(exact ? { temperature: 0 } : {}), ...(schema ? { response_format: { type: 'json_schema', json_schema: { name: schema.name, strict: true, schema: schema.schema } } } : {}) };
  }

  // LM Studio fails a question that arrives while it is swapping one model for another
  // (it answers 500 at once, and the load fails too). So a question waits for a load that
  // this bridge started, and a 5xx from the local server is tried once more after a moment.
  let loadingNow = null;
  let couldNotLoad = false;                  // the last load did not work, whoever asked for it: the screens do not say it is ready

  async function ask({ system, history, onProgress = null, cancel = null, most = 0, timeoutMs = answerMs, workIq = null, lookUp = null, think = true, count = false, needs = 0, leaving = null, schema = null, exact = false }) {
    if (cloud) sent.toCompany = true;
    const began = Date.now();                                            // a load counts too: the phone's wait has begun
    if (loadingNow) await orStopped(loadingNow.catch(() => {}), cancel);
    let id, asked = '', effort = '', canThinkLess = false;           // asked: LM Studio's name for the model
    if (cloud) ({ id } = await model({ retry: true }));
    else {
      const { native, picked } = await chosen();
      id = picked.id;
      if (picked.name) asked = shortName(picked.name);
      // Not in memory (never loaded, or LM Studio put it away after an idle hour): load it the
      // way load() does, so that it gets its room again. Asking would load it with less.
      if (picked.loaded === false) await orStopped(load().catch(async (e) => { throw Object.assign(new Error(e.message), { code: e.code, slow: e.slow, noLoad: (await chosen().catch(() => ({ picked }))).picked }); }), cancel);
      const quick = modelFacts(native, id)?.quickEffort || '';
      effort = think ? '' : quick;
      canThinkLess = Boolean(quick);                                     // so a note can say whether switching the thinking off would help
    }
    if (workIq && !cloud) {
      const more = { id, system, history, onProgress, cancel, most, timeoutMs: Math.max(timeoutMs, 240000), workIq, needs };
      if (workIq.via !== 'program') return askWithWorkIq(more);
      if (!lookUp) throw new Error('Work IQ is on, but its program is not available.');
      return askWithLookUps({ ...more, lookUp });
    }
    const end = Math.max(began + Math.max(timeoutMs, mostMs), Date.now() + timeoutMs / 6);   // after a very long load there is still a moment
    return asFits({ history, needs, onProgress, plain: says.tooLong }, async (talk, show) => {
      const time = patience(timeoutMs, end, cancel);
      try {
        return await askOnce({ id, system, history: talk, onProgress: show && ((p) => { time.piece(); show(p); }), cancel, signal: time.signal, most, effort, count, canThinkLess, leaving, schema, exact });
      } finally { time.done(); }
    }).then((got) => (asked ? { ...got, name: asked } : got), (e) => { throw asked && e.refused && !e.tooLong ? Object.assign(e, { from: asked }) : e; });
  }
  async function askOnce({ id, system, history, onProgress, cancel, signal, most, effort, count, canThinkLess, leaving, schema, exact }) {
    const send = () => call(`${url}/chat/completions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body(id, [{ role: 'system', content: system }, ...(leaving ? leaving(history) : history)], Boolean(onProgress), most, effort, count, schema, exact)),
    }, 0, signal);
    let r = await send();
    // a server that knows no such form (or not this one) says so at once: the caller goes on without it. never: no use to try again
    // a model that crashed or was put away can be refused with a 400 too: that says nothing about forms
    if (schema && !r.ok) { const said = await r.text().catch(() => ''); throw Object.assign(new Error('The model server does not take a form for its reply.'), { noForm: true, never: r.status < 500 && r.status !== 429 && !inPlainWords(said) }); }
    if (!cloud && r.status >= 500) {
      await r.arrayBuffer().catch(() => {});
      await new Promise((done) => setTimeout(done, retryMs));
      r = await send();
    }
    // A model OpenAI serves only through v1/responses: say so plainly instead of a raw error.
    // The wording is matched loosely, as OpenAI words it differently from model to model.
    if (cloud && (r.status === 400 || r.status === 404)) {
      const said = await r.clone().text().catch(() => '');
      if (/v1\/responses|not a chat model|not supported in (the )?v1\/chat\/completions/i.test(said)) {
        throw new Error(`This ${name} model cannot be used here. Choose another in Settings.`);
      }
    }
    if (cloud && r.status === 429 && /insufficient_quota/.test(await r.clone().text().catch(() => ''))) {   // no credit, not too many questions
      throw Object.assign(new Error(`The ${name} account is out of credit. Add credit at ${name}, or choose LM Studio in Settings.`), { noCredit: true });
    }
    if (!r.ok) throw await refused(r);
    const streamed = onProgress && (r.headers.get('content-type') || '').includes('text/event-stream');
    try {
      let message, spent;
      if (streamed) {
        ({ usage: spent, ...message } = await readChatStream(r.body, onProgress, signal));
      } else {
        const said = await r.json(), choice = said?.choices?.[0];
        if (said?.error?.message || (!choice && said?.error)) throw inPlace(said.error);
        const declined = choice?.message?.refusal || choice?.finish_reason === 'content_filter';
        if (!declined && !choice?.message) throw new SyntaxError('no reply in it');
        spent = said.usage;
        message = choice?.finish_reason === 'length' ? { ...choice.message, stopped: 'length' } : choice?.message;
        if (declined) message = { declined: true };
      }
      // OpenAI declined, or its filter left the answer out: said the way Claude's refusal is
      if (cloud && message?.declined) return { refused: true, message: { content: `(${name} declined to answer that.)` }, model: id, ...(count && spent ? { usage: { in: Number(spent.prompt_tokens) || 0, out: Number(spent.completion_tokens) || 0 } } : {}) };
      return { message, model: id, canThinkLess, ...(count && spent ? { usage: { in: Number(spent.prompt_tokens) || 0, out: Number(spent.completion_tokens) || 0 } } : {}) };
    } catch (e) {
      throw ended(e, cancel);
    }
  }

  // ---- Work IQ (see workiq.mjs) ----
  // The question goes to LM Studio's own chat address, which can use a server from LM Studio's
  // mcp.json. LM Studio makes the connection and holds the Microsoft sign-in.
  const nativeChat = (data, timeoutMs, cancel) => call(`${nativeBase}/api/v1/chat`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  }, timeoutMs, cancel, true);

  const askWithWorkIq = ({ history, needs, onProgress, timeoutMs, cancel, ...more }) => {
    const end = Date.now() + Math.max(timeoutMs, mostMs);
    return asFits({ history, needs, onProgress, plain: says.tooLong }, async (talk, show) => {
      const time = patience(timeoutMs, end, cancel);
      try {
        return await workIqOnce({ ...more, history: talk, onProgress: show && ((p) => { time.piece(); show(p); }), cancel, limit: time.signal });
      } finally { time.done(); }
    });
  };
  async function workIqOnce({ id, system, history, onProgress, cancel, limit, most, workIq }) {
    const stop = new AbortController();                                  // cuts the request off if a tool outside the list is used
    const signal = AbortSignal.any([limit, stop.signal]);
    const send = () => nativeChat(workIqRequest({ model: id, system, history, workIq, most: most || maxTokens }), 0, signal);
    let r = await send();
    if (r.status >= 500) {                                               // the model was being swapped: once more, as above
      await r.arrayBuffer().catch(() => {});
      await new Promise((done) => setTimeout(done, retryMs));
      r = await send();
    }
    if (!r.ok) { const said = await r.text(); throw mark(new Error(workIqProblem(r.status, said, workIq)), said); }
    let stopped = false;
    try {
      const streamed = (r.headers.get('content-type') || '').includes('text/event-stream');
      const got = streamed
        ? await readToolStream(r.body, { onProgress, signal, allowed: workIq.tools, onForbidden: () => { stopped = true; stop.abort(); } })
        : fromOutput((await r.json()).output);
      const off = got.used.find((tool) => !workIq.tools.includes(tool));
      if (off) throw Object.assign(new Error(`The answer was thrown away: the model used "${off}", which is not on the list of Work IQ tools it may use.`), { stopped: true });
      const { used, failed, ...message } = got;
      if (!used.length && writtenToolCall(message.content)) throw Object.assign(new Error(WROTE_IT_OUT), { stopped: true });
      return { message, model: id, tools: { used, failed } };
    } catch (e) {
      if (stopped || e.stopped) throw e;
      if (e.lmStudio) throw mark(new Error(workIqProblem(200, JSON.stringify({ error: e.lmStudio }), workIq)), e.message);
      if (!cancel?.aborted && e.name === 'TimeoutError') throw tooSlow(says.slow);
      throw new Error(cancel?.aborted ? 'The question was cancelled.' : 'The model server stopped in the middle of its reply.');
    }
  }

  // ---- Work IQ through Microsoft's own program (see workiq.mjs) ----
  // The model is told about the look-up tool in the ordinary chat request. When it asks for a
  // look-up, this bridge has the program do it and gives the model what came back. The model
  // never reaches the program itself: every request passes lookUp.call, which holds the rules.
  async function askWithLookUps({ id, system, history, needs, onProgress, cancel, most, timeoutMs, lookUp }) {
    const tools = (await lookUp.offered({ signal: cancel })).map((fn) => ({ type: 'function', function: fn }));
    const messages = [], used = [];                                      // messages: the look-ups, behind the conversation
    let thought = '', left = 0;
    const show = (p) => onProgress?.({
      thinking: [thought, p.thinking].filter(Boolean).join('\n'),
      answer: /^\W{0,12}(?:(?:tool_call|json)\W{0,6})?\{/.test(p.answer.trim()) ? '' : p.answer,   // a request being written out is not an answer
    });
    for (let round = 0; round < MOST_LOOKUPS + 2; round++) {
      const mayLookUp = used.length < MOST_LOOKUPS;
      // What was found can be long: when it does not fit beside the conversation, the oldest turns make room for it.
      const got = await asFits({ history, needs, onProgress: show, plain: says.tooLong }, async (talk, show) => {
        history = talk;
        const data = { ...body(id, [{ role: 'system', content: `${system} ${WORK_IQ_SYSTEM}` }, ...talk, ...messages], true, most), ...(mayLookUp ? { tools } : {}) };
        const time = patience(timeoutMs, Date.now() + Math.max(timeoutMs, mostMs), cancel);
        const send = () => call(`${url}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }, 0, time.signal);
        try {
        let r = await send();
        if (r.status >= 500) {                                             // the model was being swapped: once more, as above
          await r.arrayBuffer().catch(() => {});
          await new Promise((done) => setTimeout(done, retryMs));
          r = await send();
        }
        if (!r.ok) throw await refused(r);
        try {
          if ((r.headers.get('content-type') || '').includes('text/event-stream')) return await readChatStream(r.body, (p) => { time.piece(); show(p); }, time.signal);
          const said = await r.json(), choice = said.choices?.[0];
          if (!choice && said.error) throw inPlace(said.error);
          return { ...(choice?.message ?? {}), ...(choice?.finish_reason === 'length' ? { stopped: 'length' } : {}) };
        } catch (e) { throw ended(e, cancel); }
        } finally { time.done(); }
      });
      left += got.left ?? 0;
      const said = splitReply(got.content ?? '', got.reasoning_content ?? '');
      thought = [thought, said.thinking].filter(Boolean).join('\n');
      let asked = (got.tool_calls ?? []).map((c) => ({ id: c.id, name: c.function?.name ?? c.name, text: c.function?.arguments ?? c.arguments ?? '' }));
      const written = !asked.length && mayLookUp ? readWrittenCall(said.answer) : null;   // some models write the request out as text
      if (written) asked = [{ id: '', name: written.name, text: JSON.stringify(written.args) }];
      // Past the limit, a request is not the model handling tools badly: it wanted more than one
      // question may use. Nothing more is sent to it.
      if (!mayLookUp && (asked.length || writtenToolCall(said.answer))) throw new Error(TOO_MANY_LOOKUPS);
      if (!asked.length) {
        if (writtenToolCall(said.answer)) throw new Error(WROTE_IT_OUT);
        return { message: { content: said.answer, reasoning_content: thought, ...(got.stopped ? { stopped: got.stopped } : {}) }, model: id, tools: { used, failed: [] }, ...(left ? { left } : {}) };
      }
      const now = asked.slice(0, MOST_LOOKUPS - used.length).map((c, i) => ({ ...c, id: c.id || `call_${round}_${i}` }));
      messages.push({ role: 'assistant', content: written ? '' : said.answer,
        tool_calls: now.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: c.text || '{}' } })) });
      for (const c of now) {
        let args = null;
        try { args = JSON.parse(c.text || '{}'); } catch { /* told to the model below */ }
        onProgress?.({ thinking: [thought, 'Asking Work IQ...'].filter(Boolean).join('\n'), answer: '' });
        const found = args ? await lookUp.call(c.name, args, { signal: cancel }) : 'Nothing was looked up: the request could not be read.';
        if (args && found !== NOTHING_ASKED) used.push(c.name);       // only a look-up that reached Work IQ marks the answer "(from Work IQ)"
        messages.push({ role: 'tool', tool_call_id: c.id, content: found });
      }
      // The tool is not offered again; without a word about it, many models still ask for it.
      if (used.length >= MOST_LOOKUPS) messages.push({ role: 'user', content: LOOKUPS_USED_UP });
    }
    throw new Error('The model kept asking Work IQ without answering. Try the question again, or choose another model in Settings.');
  }

  /** Ask LM Studio for one word with Work IQ allowed. Throws what to do if LM Studio refuses.
   *  cancel: a signal that calls the request off (the settings were saved again meanwhile). */
  async function checkWorkIq(workIq, { cancel = null } = {}) {
    if (cloud) throw new Error('Work IQ only works with LM Studio on this computer.');
    if (loadingNow) await loadingNow.catch(() => {});
    const { id } = await model();
    if (cancel?.aborted) throw new Error('The check was called off.');
    const r = await nativeChat(workIqCheck({ model: id, workIq }), 300000, cancel);
    if (!r.ok) throw new Error(workIqProblem(r.status, await r.text(), workIq));
    await r.arrayBuffer();
  }

  /** Get the model into memory now, so that the first question is not the slow one.
   *
   *  LM Studio loads a model the first time it is used. A one-word request to LM Studio's own
   *  chat address gets that out of the way, and can say how much room (context) the model is
   *  loaded with. LM Studio then looks after it as it does any model loaded this way: it puts
   *  it away after an idle hour, and when another model is loaded like this.
   *
   *  A model that is in memory already is left as it is, unless again is set: then it is put
   *  away first, so that it comes back with the room asked for here. */
  function load({ again = false } = {}) {
    if (loadingNow) return loadingNow;                                    // one load at a time; a second caller waits for the same one
    const run = (async () => {
      const { native, picked } = await chosen();
      const id = picked.id, facts = modelFacts(native, id);
      if (picked.loaded === true && !(again && facts?.instance)) return id;
      if (picked.loaded === true) await putAway(facts.instance);
      for (const room of facts ? contextsToTry(facts.maxContext, context) : []) {
        const r = await call(`${nativeBase}/api/v1/chat`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: facts.key, input: 'Hi', max_output_tokens: 1, store: false, ...(room ? { context_length: room } : {}) }),
        }, 300000);
        if (r.ok) { await r.arrayBuffer(); didLoad.add(facts.key); return id; }
        const said = await r.clone().text().catch(() => '');
        if (r.status === 404 && !/model_not_found/.test(said)) break;       // an LM Studio from before 0.4: the older way below
        // No room on this computer for that much context: try the next, smaller one.
        if (room && (r.status >= 500 || /resource|memory|context/i.test(said))) continue;
        throw new Error(await problem(r));
      }
      const r = await call(`${url}/chat/completions`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: id, messages: [{ role: 'user', content: 'Hi' }], max_tokens: 1, stream: false }),
      }, 300000);
      if (!r.ok) throw new Error(await problem(r));
      await r.arrayBuffer();
      didLoad.add(facts?.key ?? id);
      return id;
    })();
    loadingNow = run;
    const clear = () => { if (loadingNow === run) loadingNow = null; };
    run.then(clear, clear);
    run.then(() => { couldNotLoad = false; }, (e) => { if (!e.code) couldNotLoad = true; });   // with a code nothing was loaded at all: no model there yet, or LM Studio quit meanwhile
    return run;
  }

  /** What LM Studio is doing, for the screens: is its server on, does it ask for an API token,
   *  and which model would answer. Never throws. */
  async function look() {
    const out = { server: false, token: 'none', models: 0, model: null, problem: '', code: '' };
    let listed = null;                                                  // the list, when the first request brought it: not asked for twice
    try {
      // asked without a token first: LM Studio only wants one when Require Authentication is on
      // a company's service is reached through the computer's proxy from the first request on: nothing goes around it
      const bare = await (cloud ? netFetch : fetch)(`${nativeBase}/api/v1/models`, { signal: AbortSignal.timeout(5000), redirect: 'manual' });
      const said = await bare.json().catch(() => null);
      out.server = true;
      if (bare.ok && Array.isArray(said?.models) && !(apiKey && oddKey(apiKey))) listed = said;
      if (bare.status === 401 || bare.status === 403) {
        out.token = 'needed';
        if (apiKey) {
          const r = await call(`${nativeBase}/api/v1/models`, {}, 5000, null, true);
          await r.arrayBuffer().catch(() => {});
          out.token = r.status === 401 || r.status === 403 ? 'refused' : 'accepted';
        }
      }
    } catch (e) { out.problem = e.proxyKind ? proxyWords(e.proxyKind, name) : (await unreachable()).message; out.code = 'unreachable'; return out; }
    try {
      const { native, picked } = await chosen(listed);
      out.models = chatModels(native).length;
      const facts = modelFacts(native, picked.id);
      out.model = { id: picked.id, loaded: picked.loaded, name: facts?.name ?? picked.id, context: facts?.context ?? 0, maxContext: facts?.maxContext ?? 0,
        sizeBytes: facts?.sizeBytes ?? 0, canThink: facts?.canThink ?? false, ...(picked.inWay?.length ? { inWay: picked.inWay } : {}), ...(picked.tooBig ? { tooBig: true } : {}) };
    } catch (e) { out.problem = e.message; out.code = e.code || ''; }
    return out;
  }

  /** Can the model that would answer see pictures? can: true, false, or null when the server does not
   *  say. model: its name. other: the name of another one on this computer that can, or ''. Only one that CanUEven
   *  suggests: whoever chooses it gets every answer from it, and one that can see may be made for reading text only. */
  async function sees() {
    const { native, picked } = await chosen();
    const llms = (native?.models ?? []).filter((m) => m.type === 'llm'), key = modelFacts(native, picked.id)?.key;
    const mine = llms.find((m) => m.key === (key ?? picked.id.replace(/@[^@]*$/, ''))), can = mine?.capabilities?.vision ?? null;
    const able = can === false ? llms.filter((m) => m.capabilities?.vision && fitsMemory(m.size_bytes, memory)) : [];
    const good = suggestedOf(able.map((m) => m.key), memory || undefined), other = able.find((m) => m.key === good);
    return { can, model: mine?.display_name || picked.id, other: other ? other.display_name || other.key : '' };
  }

  /** Have LM Studio download a model from its own catalogue. -> { done: true } when it is on
   *  this computer already, otherwise { jobId } for fetched(). */
  async function fetchModel(id) {
    const r = await call(`${nativeBase}/api/v1/models/download`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: id }),
    }, 60000);
    if (!r.ok) {
      if (r.status === 404) throw new Error(/model_not_found/.test(await r.clone().text().catch(() => '')) ? `LM Studio's catalogue has no "${id}" any more. Download a chat model in LM Studio's Discover tab instead; any works.`
        : 'This LM Studio is too old to download a model when asked. Update LM Studio, or download a chat model in its Discover tab.');
      throw new Error(await problem(r));
    }
    const said = await r.json().catch(() => ({}));
    if (said.status === 'already_downloaded' || said.status === 'completed') return { done: true };
    if (said.status === 'failed' || !said.job_id) throw new Error('LM Studio could not start the download. Download a chat model in its Discover tab instead.');
    return { jobId: String(said.job_id) };
  }
  /** How a download is going: { state: 'downloading' | 'paused' | 'completed' | 'failed', got, total, perSecond } (bytes). */
  async function fetched(jobId) {
    const r = await call(`${nativeBase}/api/v1/models/download/status/${encodeURIComponent(jobId)}`, {}, 10000);
    if (!r.ok) throw new Error(await problem(r));
    const said = await r.json().catch(() => ({}));
    return { state: String(said.status || 'failed'), got: Number(said.downloaded_bytes) || 0, total: Number(said.total_size_bytes) || 0, perSecond: Number(said.bytes_per_second) || 0 };
  }

  // a cloud service has nothing to load: "Hi" would be a message nobody wrote, and may cost something
  return { name, cloud, model, ask, load: cloud ? async () => (await model()).id : load, loadFailed: () => couldNotLoad, list, choices, checkWorkIq, look, sees, makeRoom, fetchModel, fetched, ...(cloud ? { identity: identityOf(url, apiKey) } : {}), ...(cloud ? creditAware(name, model, ask, (e) => e?.noCredit, cloudModel.forget) : {}) };
}

// ---- Claude, through Anthropic's own SDK --------------------------------------------------------
//   checkMs: the longest wait for the status check (the model is there, the key is accepted)
export function anthropic({ wanted, maxTokens, apiKey = '', baseURL = '', checkMs = 15000, answerMs = ANSWER_MS, mostMs = MOST_MS }) {
  const name = 'Anthropic', BROKE_OFF = 'Anthropic stopped in the middle of its reply.';
  const id = wanted || 'claude-opus-5-5';
  let sdk = null, client = null, behind = false;
  const A_PAGE = 'canueven: a web page', A_PROXY = 'canueven: the proxy';
  const hide = keyHidden(apiKey);

  /** fetch, with a network's page turned into an answer the library passes on: it would otherwise try to read it. */
  const seen = async (input, init) => {
    let r;
    try { r = await netFetch(input, init); } catch (e) {
      if (!e.proxyKind) throw e;
      // answered as a refusal of the request, so that the library does not try it again
      return new Response(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: `${A_PROXY} ${e.proxyKind}` } }), { status: 400, headers: { 'content-type': 'application/json' } });
    }
    if (baseURL) return r;                                                // an address of your own is read as it is
    const redirected = r.status >= 300 && r.status < 400;
    if (!redirected && !(r.status === 511 || ((r.ok || r.status === 401 || r.status === 403) && /^text\/html/i.test(r.headers.get('content-type') ?? '')))) return r;
    await r.body?.cancel().catch(() => {});
    return new Response(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: A_PAGE } }), { status: 400, headers: { 'content-type': 'application/json' } });
  };
  async function start() {
    if (apiKey && oddKey(apiKey)) throw new Error(oddKeyWords());           // see lib.mjs
    if (client) return;
    behind = await behindProxy(baseURL || 'https://api.anthropic.com');
    try { sdk = (await import('@anthropic-ai/sdk')).default; } catch (e) {
      throw new Error(claudePartMessage(e));
    }
    // Signs in with the API key from the settings. Without one, the SDK looks for an
    // "ant auth login" sign-in on this PC.
    // A redirect is not followed: it would carry the question and the key (sent in a header
    // that fetch keeps across sites) to an address nobody chose. explain() says so.
    // logLevel: the SDK otherwise listens to ANTHROPIC_LOG, which a person may have set for other programs, and
    // then prints requests and replies in CanUEven's window
    client = new sdk({ logLevel: 'off', timeout: 180000, fetch: seen, fetchOptions: { redirect: 'manual' }, ...(apiKey ? { apiKey } : {}), ...(baseURL ? { baseURL } : {}) });
  }

  /** A message a person can act on, from the SDK's error classes. */
  function explain(e, cancel, deadline, began = false) {
    // Before the cancel line: when our own deadline aborts the request, the SDK reports it as
    // a user abort. A time-out is a connection error to the SDK, but nothing is wrong with
    // the internet connection, so it is not called one.
    if (deadline?.aborted || e instanceof sdk.APIConnectionTimeoutError) return tooSlow('Anthropic took too long to answer.');
    if (cancel?.aborted || e instanceof sdk.APIUserAbortError) return new Error('The question was cancelled.');
    if (e instanceof sdk.AuthenticationError) return Object.assign(new Error('Anthropic did not accept the API key. Check it in the settings.'), { code: 'token' });
    if (e instanceof sdk.APIError && e.status >= 300 && e.status < 400) return new Error("Anthropic tried to pass CanUEven's request on to another address, so it was not sent. Check ANTHROPIC_BASE_URL in bridge/.env, or leave it empty.");
    // Only the service's own sentence is shown: the SDK's message adds the status, request id
    // and address, which mean nothing on the glasses.
    if (reasonOf(e) === A_PAGE) return notReached(NETWORK_PAGE(name));
    if (reasonOf(e).startsWith(A_PROXY)) return notReached(proxyWords(reasonOf(e).slice(A_PROXY.length + 1), name));
    const reason = (reasonOf(e) || 'no reason given').slice(0, 200);
    if (outOfCredit(e)) return Object.assign(new Error('The Anthropic account is out of credit. Add credit at Anthropic, or choose LM Studio in Settings.'), { noCredit: true });
    // A streamed answer that breaks off reports the trouble without a status, only its type.
    if (e instanceof sdk.OverloadedError || (e instanceof sdk.APIError && e.type === 'overloaded_error')) return new Error('Anthropic is busy right now. Try again in a minute.');
    if (e instanceof sdk.InternalServerError || (e instanceof sdk.APIError && e.type === 'api_error')) return new Error('Anthropic had a problem answering. Try again in a minute.');
    if (e instanceof sdk.PermissionDeniedError) return new Error(`This Anthropic account may not use "${id}". ${reason}`.slice(0, 300));
    if (e instanceof sdk.NotFoundError) return new Error(`Anthropic has no model called "${id}". Check the model name in the settings.`);
    if (e instanceof sdk.RateLimitError) return new Error('Anthropic says: too many requests right now. Try again in a moment.');
    if (e instanceof sdk.APIConnectionError && looksOutOfDate(e)) return notReached(outOfDateWords('Anthropic'));   // before: the clock is the likelier cause
    if (e instanceof sdk.APIConnectionError && badCertificate(e)) return notReached(NOT_PROVEN(name));
    if (e instanceof sdk.APIConnectionError) return notReached(behind ? proxyCloud(name) : "Can't reach Anthropic. Check this PC's internet connection.");
    if (e instanceof sdk.APIError) return mark(new Error(`Anthropic could not answer: ${reason}`.slice(0, 300)), reason);
    // the SDK's own words for a stream that ended with nothing whole in it
    if (e instanceof sdk.AnthropicError && !e.noStream && /stream ended|without sending any chunks|message_stop/i.test(e.message)) return new Error(BROKE_OFF);
    if (/auth|api[ _-]?key|credential/i.test(e?.message ?? '')) return new Error('No Anthropic API key is saved. Add it in the settings.');
    return new Error(began ? `${name} stopped in the middle of its reply.` : notAnAnswer(name));   // what is left comes from reading what arrived
  }
  const notReached = (message) => Object.assign(new Error(message), { code: 'unreachable' });   // as for the other services
  const reasonOf = (e) => hide(e?.error?.error?.message ?? '');
  /** Anthropic says no credit with a 402, or with a 400 that names the credit balance. */
  const outOfCredit = (e) => e instanceof sdk.PaymentRequiredError
    || (e instanceof sdk.BadRequestError && /credit balance|billing/i.test(reasonOf(e)));

  const model = remembered(async () => {
    await start();
    // Checks the key and the model; costs nothing. Bounded and tried once, like OpenAI's check:
    // the screens ask every few seconds, and a network that swallows the request would
    // otherwise keep each check open for minutes, with the SDK's retries on top.
    let m;
    try { m = await client.models.retrieve(id, {}, { timeout: checkMs, maxRetries: 0 }); } catch (e) { throw explain(e); }
    if (!m || typeof m !== 'object') throw new Error(notAnAnswer(name));
    // A retired model is still listed, but every question naming it fails.
    if (m?.lifecycle === 'retired') throw new Error(`Anthropic has retired "${id}". Choose another Claude model in Settings.`);
    if (m?.lifecycle === 'deprecated') return { id, loaded: null, note: 'cloud: Anthropic; this model is being retired, choose another in Settings soon' };
    return { id, loaded: null, note: 'cloud: Anthropic' };
  });

  /** The Claude models this API key can use, newest first. Tries the key; asks nothing. */
  async function choices() {
    await start();
    const found = [];
    try {
      for await (const m of client.models.list({ limit: 100 }, { timeout: 20000, maxRetries: 0 })) {
        found.push(m);
        if (found.length >= 300) break;
      }
    } catch (e) { throw explain(e); }
    if (!found.length) throw new Error(notAnAnswer(name));
    return found.filter((m) => m.lifecycle !== 'retired')
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .map((m) => ({ id: m.id, name: m.display_name || m.id }));
  }

  async function ask({ system, history, onProgress = null, cancel = null, most = 0, timeoutMs = answerMs, effort = 'low', count = false, needs = 0, leaving = null }) {
    sent.toCompany = true;
    await start();
    const end = Date.now() + Math.max(timeoutMs, mostMs);
    return asFits({ history, needs, onProgress, plain: `That is too much for ${name} to read at once. Ask something shorter.` }, async (talk, show) => {
      const time = patience(timeoutMs, end, cancel);
      try { return await askOnce({ system, history: talk, onProgress: show, cancel, time, most, timeoutMs, effort, count, leaving }); } finally { time.done(); }
    });
  }
  async function askOnce({ system, history, onProgress, cancel, time, most, timeoutMs, effort, count, leaving }) {
    const base = { model: id, max_tokens: most || maxTokens || 16000, system, messages: history.map(({ role, content }) => ({ role, content })) };
    // The short answers wanted here need little effort (building an app asks for more). If the
    // model declines a question for safety reasons, Anthropic re-runs it on another Claude
    // model ("fallbacks").
    // One deadline for the whole answer. The SDK's own timeout covers each try only until the
    // answer starts, and it tries three times, so a stream that goes quiet would wait forever
    // and a silent service would take three times as long.
    const deadline = time.over;
    // no tries of the library's own where something may be taken back: they would send it again after a switch was turned off
    const how = { signal: time.signal, timeout: timeoutMs, ...(leaving ? { maxRetries: 0 } : {}) };
    const full = {
      ...base, output_config: { effort },
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      ...(onProgress ? { thinking: { type: 'adaptive', display: 'summarized' } } : {}),
    };
    let began = false;                                                   // some of the answer arrived
    const run = async (asked) => {
      const params = leaving ? { ...asked, messages: leaving(history) } : asked;
      if (!onProgress) return client.beta.messages.create(params, how);
      const stream = client.beta.messages.stream(params, how);
      let thinking = '', answer = '';
      try {
        for await (const event of stream) {
          if (event.type !== 'content_block_delta') continue;
          if (event.delta.type === 'thinking_delta') thinking += event.delta.thinking;
          else if (event.delta.type === 'text_delta') answer += event.delta.text;
          else continue;
          time.piece();
          began = true;
          onProgress(splitReply(answer, thinking, { partial: true }));      // without the marks, like the finished answer
        }
        return await stream.finalMessage();
      } catch (e) {
        // what came was no stream at all (a page, say): that is not a reply that stopped in the middle
        const type = stream.response?.headers.get('content-type');
        if (type && !type.includes('text/event-stream') && e && typeof e === 'object') e.noStream = true;
        throw e;
      }
    };
    let reply;
    try {
      // what may be taken back goes once: without the extras, which every Claude model takes, so that there is no second try
      try { reply = await run(leaving ? base : full); } catch (e) {
        // An older Claude model can reject the extras above; ask again without them.
        if (leaving || !(e instanceof sdk.BadRequestError) || cancel?.aborted || deadline.aborted || outOfCredit(e) || TOO_LONG.test(reasonOf(e)) || reasonOf(e) === A_PAGE || reasonOf(e).startsWith(A_PROXY)) throw e;
        reply = await run(base);
      }
      if (!Array.isArray(reply?.content)) throw new Error('not a reply');
    } catch (e) { throw explain(e, cancel, deadline, began); }
    // a stream that ends early hands back what it had, with no reason to stop: that is not the whole answer
    if (onProgress && !reply.stop_reason) throw new Error(BROKE_OFF);
    const text = (type, field) => reply.content.filter((b) => b.type === type).map((b) => b[field]).join('\n');
    const u = reply.usage ?? {}, usage = count ? { usage: { in: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0), out: u.output_tokens || 0 } } : {};
    if (reply.stop_reason === 'refusal') return { refused: true, ...usage, message: { content: '(Claude declined to answer that.)' }, model: reply.model || id };
    // the answer was cut off by the length limit or the end of what the model can read, marked the way the other services' are
    const stopped = ['max_tokens', 'model_context_window_exceeded'].includes(reply.stop_reason) ? { stopped: 'length' } : {};
    return { message: { content: text('text', 'text'), reasoning_content: text('thinking', 'thinking'), ...stopped }, model: reply.model || id, ...usage };
  }

  return { name, cloud: true, identity: identityOf(baseURL || 'https://api.anthropic.com', apiKey || process.env.ANTHROPIC_AUTH_TOKEN || ''), ...creditAware(name, model, ask, (e) => e?.noCredit), load: async () => id, list: async () => [], choices };
}

/** An API key must not cross the internet unencrypted. */
function encrypted(name, url) {
  if (url && !/^https:\/\//i.test(url) && !isLocalUrl(url)) throw new Error(`${name} (${url}) must start with https://, or the API key would be sent unencrypted.`);
}

/** Choose the provider from the settings. Throws a message a person can act on. */
/** elseAny: a model that LM Studio no longer has is no fault, and another one is used: nothing on the screens could change the choice. */
export function makeProvider(env, { elseAny = false } = {}) {
  const which = (env.PROVIDER || 'lmstudio').toLowerCase();
  const maxTokens = Number(env.MAX_TOKENS) || 0;
  const times = { answerMs: Number(env.ANSWER_MS) || ANSWER_MS, mostMs: Number(env.ANSWER_MOST_MS) || MOST_MS };   // shorter ones are for the checks
  if (which === 'anthropic' || which === 'claude') {
    encrypted('ANTHROPIC_BASE_URL', env.ANTHROPIC_BASE_URL);
    return anthropic({ wanted: env.LLM_MODEL || '', maxTokens, apiKey: env.ANTHROPIC_API_KEY || '', baseURL: env.ANTHROPIC_BASE_URL || '', ...times });
  }
  if (which === 'openai' || which === 'chatgpt') {
    if (!env.OPENAI_API_KEY) throw new Error('No OpenAI API key is saved. Add it in the settings.');
    encrypted('OPENAI_BASE_URL', env.OPENAI_BASE_URL);
    return openAiCompatible({
      name: 'OpenAI', cloud: true, url: (env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
      apiKey: env.OPENAI_API_KEY, wanted: env.LLM_MODEL || 'gpt-6.3-astra', maxTokens, ...times,
    });
  }
  if (which === 'copilot') {
    if (!env.COPILOT_REQUESTS_KEY) throw new Error('No key for GitHub Copilot is saved. Add it in the settings.');
    const test = env.COPILOT_TEST_URL || '';                              // for the checks: this computer only, so that the key goes nowhere else
    if (test && !onThisComputer(test)) throw new Error('COPILOT_TEST_URL is for the checks, and has to be on this computer.');
    return copilot({ wanted: env.LLM_MODEL || '', key: env.COPILOT_REQUESTS_KEY, local: dataPaths(FOLDER, env).local, test: test.replace(/\/$/, ''), restMs: Number(env.COPILOT_REST_MS) || undefined, ...times });
  }
  if (which !== 'lmstudio' && which !== 'local') throw new Error(`PROVIDER is "${env.PROVIDER}". Use lmstudio, openai, anthropic or copilot.`);
  return openAiCompatible({
    name: 'LM Studio', cloud: false, url: (env.LLM_URL || 'http://127.0.0.1:1234/v1').replace(/\/$/, ''),
    apiKey: env.LLM_API_KEY || '', wanted: env.LLM_MODEL || '', maxTokens: maxTokens || 1024,
    memory: memoryHere(), context: wantedContext(env), elseAny, here: () => lmStudioState() === 'ready', ...times,
  });
}
