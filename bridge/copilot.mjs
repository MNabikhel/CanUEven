// GitHub Copilot, through GitHub's own program (copilot-part.mjs). A cloud service like the other two: the words go to
// GitHub, and from there to the company that made the model (copilot-models.mjs).
//
// That program was made to write code: by itself it reads files, runs commands, keeps every conversation on the disk and
// looks for a sign-in on the computer. Here it does one thing: it sends our words and one question, and brings back text.
//   * It gets a new, empty folder at every start and an environment with nothing of this computer's in it, so that it
//     finds no settings, no programs to start and no GitHub sign-in. The one key is the one from Settings.
//   * It has no tools. A model that asks for one gets no second turn, and the answer is given up.
//   * What it wants to write down about a conversation stays in memory (inMemory) and is gone after the answer.
//   * One question is one request. By itself it asks again up to five times, asks for more when an answer was
//     cut off, and does as many turns as the model wants: a check saw 768 in 14 seconds.
import fs from 'node:fs';
import path from 'node:path';
import { asFits, identityOf, patience, proxyCloud, remembered, sent, tooSlow, keyHidden } from './providers.mjs';
import { firstOf, isKept, makerOf, offered, whoGets } from './copilot-models.mjs';
import { loadPart, TAKEN } from './copilot-part.mjs';
import { proxyInWay } from './update.mjs';
import { proxyFor } from './proxy.mjs';
import { oddKey, oddKeyWords } from './lib.mjs';

const REST_MS = 120000;                                                   // the program is ended after that long without a question
const SERVICE = 'https://api.githubcopilot.com';
const STOPPED = "GitHub's program for Copilot stopped before the answer was there. Try again.";

/** What is wrong with this key, or ''. A key with other rights cannot be told apart without trying them, so only its kind is looked at. */
export function keyProblem(key) {
  if (/^github_pat_\w{20,}$/.test(key)) return '';
  if (/^ghp_/.test(key)) return 'This is a classic GitHub key. Copilot does not take it, and it opens much more than Copilot. Make a fine-grained key with the one permission "Copilot Requests".';
  if (/^gh[ousr]_/.test(key)) return 'This is the sign-in of another program, not a key. Make a fine-grained key at GitHub with the one permission "Copilot Requests".';
  return 'This is not a key for GitHub Copilot, or not all of it was copied. A fine-grained key from GitHub begins with github_pat_.';
}

// ---- the program ---------------------------------------------------------------------------------
/** Its environment: what a program needs to start at all, and a home of its own. */
export function cleanSurroundings(home, { env = process.env, platform = process.platform } = {}) {
  const keep = platform === 'win32' ? ['SystemRoot', 'windir', 'SystemDrive', 'NUMBER_OF_PROCESSORS', 'PROCESSOR_ARCHITECTURE'] : ['LANG'];
  const found = (name) => Object.entries(env).find(([k]) => (platform === 'win32' ? k.toLowerCase() === name.toLowerCase() : k === name))?.[1];
  // certificates that this computer's owner or company added
  const out = Object.fromEntries([...keep, 'SSL_CERT_FILE', 'SSL_CERT_DIR', 'NODE_EXTRA_CA_CERTS'].map((name) => [name, found(name)]).filter(([, v]) => v));
  const join = platform === 'win32' ? path.win32.join : path.posix.join;
  const homes = platform === 'win32' ? ['USERPROFILE', 'HOME', 'APPDATA', 'LOCALAPPDATA', 'TEMP', 'TMP'] : ['HOME', 'TMPDIR', 'XDG_CONFIG_HOME', 'XDG_CACHE_HOME', 'XDG_DATA_HOME', 'XDG_STATE_HOME'];
  for (const name of homes) out[name] = home;
  // no folder in which it could find "gh", "git" or anything else a person installed
  out.PATH = platform === 'win32' ? join(out.SystemRoot || 'C:\\Windows', 'System32') : '/usr/bin:/bin';
  return { ...out, COPILOT_CACHE_HOME: join(home, 'cache'), COPILOT_TELEMETRY_DISABLED: 'true' };
}
/** The proxy set on this computer, as for the other services. */
async function throughProxy(env) {
  const p = await proxyFor(SERVICE).catch(() => null);
  if (!p?.host) return env;
  const [name, word] = p.auth ? Buffer.from(p.auth.replace(/^Basic /, ''), 'base64').toString().split(/:(.*)/s) : [];
  const at = `http${p.tls ? 's' : ''}://${name ? `${encodeURIComponent(name)}:${encodeURIComponent(word ?? '')}@` : ''}${p.host.includes(':') ? `[${p.host}]` : p.host}:${p.port}`;
  return { ...env, HTTPS_PROXY: at, HTTP_PROXY: at, NO_PROXY: 'localhost,127.0.0.1' };
}

/** The files the program wants to keep about a conversation: in memory, and gone with it. It looks for its folder here too. */
const EMPTY = '/empty';
function inMemory() {
  const files = new Map(), folders = new Set(['/', EMPTY]), now = new Date().toISOString();
  const none = (p) => Object.assign(new Error(`ENOENT: no such file or directory, '${p}'`), { code: 'ENOENT' });
  const isFolder = (p) => folders.has(p) || [...files.keys()].some((k) => k.startsWith(`${p.replace(/\/$/, '')}/`));
  const under = (p) => [...new Set([...files.keys()].filter((k) => k.startsWith(`${p.replace(/\/$/, '')}/`)).map((k) => k.slice(p.replace(/\/$/, '').length + 1).split('/')[0]))];
  const text = (p) => { if (!files.has(p)) throw none(p); return files.get(p); };
  return {
    readFile: async (p) => text(p),
    writeFile: async (p, words) => { files.set(p, words); },
    appendFile: async (p, words) => { files.set(p, (files.get(p) ?? '') + words); },
    exists: async (p) => files.has(p) || isFolder(p),
    stat: async (p) => { const folder = !files.has(p) && isFolder(p); return { isFile: !folder, isDirectory: folder, size: folder ? 0 : Buffer.byteLength(text(p)), mtime: now, birthtime: now }; },
    mkdir: async (p) => { folders.add(p); },
    readdir: async (p) => under(p),
    readdirWithTypes: async (p) => under(p).map((name) => ({ name, type: files.has(`${p.replace(/\/$/, '')}/${name}`) ? 'file' : 'directory' })),
    rm: async (p) => { folders.delete(p); for (const k of [...files.keys()]) if (k === p || k.startsWith(`${p}/`)) files.delete(k); },
    rename: async (from, to) => { files.set(to, text(from)); files.delete(from); },
  };
}

const running = new Set();
let count = 0;
/** One run of the program. test: another address for the checks (makeProvider lets only this computer through). */
async function startProgram({ local, key, test }) {
  const { sdk, program } = await loadPart(local);
  fs.mkdirSync(local, { recursive: true });
  const home = path.join(local, `copilot-run-${process.pid}-${++count}`), work = path.join(home, 'empty');
  fs.rmSync(home, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true, mode: 0o700 });
  const env = { ...await throughProxy(cleanSurroundings(home)), ...(test ? { COPILOT_API_URL: test, COPILOT_DEBUG_GITHUB_API_URL: test, HTTPS_PROXY: test, NO_PROXY: '127.0.0.1' } : {}) };   // a check: whatever wants to go elsewhere ends at the stand-in too
  const client = new sdk.CopilotClient({
    mode: 'empty',                                                        // no tools, no keychain, nothing looked for on this computer
    // "path": else the library copies the program to the person's own folder first
    runtime: sdk.RuntimeConnection.forSpawnedStdio({ path: program, baseDirectory: home, workingDirectory: work, env }),
    github: { token: key, useLoggedInUser: false }, observability: { logLevel: 'none' },
    sessionFs: { initialCwd: EMPTY, sessionStatePath: '/state', conventions: 'posix' },   // inMemory: no disk, so the same on every system
  });
  const it = { client, over: false, end: () => {
    if (it.over) return;
    it.over = true; running.delete(it);
    try { client.cliProcess?.kill('SIGKILL'); } catch { /* it has ended */ }
    Promise.resolve(client.forceStop?.()).catch(() => {}).finally(() => fs.promises.rm(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {}));
  }, now: () => {                                                         // CanUEven itself ends: nothing can be waited for
    try { client.cliProcess?.kill('SIGKILL'); } catch { /* it has ended */ }
    try { fs.rmSync(home, { recursive: true, force: true }); } catch { /* the next download clears it */ }
  } };
  running.add(it);
  try { await client.start(); } catch (e) { it.end(); throw Object.assign(new Error(TAKEN), { cause: e }); }
  return it;
}
/** Ends every program at once: another service was chosen, or CanUEven ends. */
export const stopCopilot = ({ now = false } = {}) => { for (const it of [...running]) (now ? it.now : it.end)(); };

// ---- what is sent --------------------------------------------------------------------------------
const wordsOf = (content) => (Array.isArray(content) ? content.filter((p) => p.type === 'text').map((p) => p.text).join('\n') : String(content ?? ''));   // never a picture
/** The conversation so far and the question as one text: every question is a conversation of its own to the program. */
export function asOne(history) {
  const last = wordsOf(history.at(-1)?.content), before = history.slice(0, -1);
  if (!before.length) return last;
  return `The conversation so far:\n\n${before.map((m) => `${m.role === 'assistant' ? 'You' : 'Person'}: ${wordsOf(m.content)}`).join('\n\n')}\n\nWhat the person says now:\n\n${last}`;
}

// ---- the service ---------------------------------------------------------------------------------
export function copilot({ wanted = '', key, local, test = '', answerMs, mostMs, restMs = REST_MS }) {
  const name = whoGets(wanted), hide = keyHidden(key);
  let program = null, starting = null, asking = 0, rest = null, out = false, efforts = {};

  async function ready() {
    if (oddKey(key)) throw new Error(oddKeyWords());
    if (keyProblem(key)) throw Object.assign(new Error(keyProblem(key)), { code: 'token' });
    if (program && !program.over && program.client.cliProcess?.exitCode == null && program.client.cliProcess?.signalCode == null) return program;
    program?.end(); program = null;
    starting ??= startProgram({ local, key, test }).then((p) => { program = p; return p; }).finally(() => { starting = null; });
    return starting;
  }
  /** Nothing is asked: the program goes after a while, and starts again with the next question. */
  const idle = () => { clearTimeout(rest); if (!asking) rest = setTimeout(() => { if (!asking) { program?.end(); program = null; } }, restMs).unref(); };
  const during = async (work) => { asking += 1; clearTimeout(rest); try { return await work(); } finally { asking -= 1; idle(); } };

  const unreachable = async () => Object.assign(new Error(!test && await proxyInWay(SERVICE).catch(() => false) ? proxyCloud('GitHub Copilot')
    : "Can't reach GitHub Copilot. Check this computer's internet connection. On a company network, ask IT to allow api.github.com and githubcopilot.com."), { code: 'unreachable' });
  /** status: GitHub's answer, 0 for none. said: its own words. */
  async function explain({ status = 0, said = '', code = '', transport = '' }) {
    const own = hide(plainOf(said)).slice(0, 200);
    if (status === 401) return Object.assign(new Error('GitHub did not accept the key. It may have expired, or been removed at GitHub. Make a new one and save it in Settings.'), { code: 'token' });
    if (status === 402 || /quota|out of credit/i.test(`${code} ${said}`)) return Object.assign(new Error('The Copilot allowance is used up. See GitHub, under Copilot in your settings, or ask who looks after Copilot at work. You can also choose something else in Settings.'), { noCredit: true });
    if (status === 403) return Object.assign(new Error(`GitHub refused this. The key may lack the permission "Copilot Requests", the account may have no Copilot, or your company does not allow it. CanUEven does not try to get around that: ask who looks after Copilot at work.${own ? ` GitHub says: ${own}` : ''}`), { code: 'refused' });
    if (status === 404) return new Error('GitHub Copilot was not found for this account. Copilot of a company with an address of its own at ghe.com does not work with CanUEven yet.');
    if (status === 429) return new Error('GitHub Copilot says: too many requests right now. Try again in a few minutes.');
    if (status >= 500) return new Error('GitHub Copilot had a problem answering. Try again in a minute.');
    if (/prompt budget|max_prompt_tokens|context[ _-]?(?:length|window|limit)|token count .* exceeds|too long/i.test(`${code} ${said}`)) return Object.assign(new Error('That is too much for GitHub Copilot to read at once. Ask something shorter.'), { tooLong: true });
    if (/CERT|certificate|SELF_SIGNED|UnknownIssuer/i.test(`${transport} ${said}`)) return Object.assign(new Error('GitHub could not prove who it is, so nothing was sent. On hotel Wi-Fi, open any website in your browser and sign in. On a company network, ask IT.'), { code: 'unreachable' });
    if (transport === 'incomplete_stream' || (status >= 300 && status < 400)) return Object.assign(new Error('What came back was not an answer from GitHub Copilot. A guest Wi-Fi may want you to sign in first. On a company network, ask IT whether it is allowed.'), { code: 'unreachable' });
    if (/not available/i.test(said)) return new Error(`GitHub Copilot does not offer "${wanted}" for this account. Choose another model in Settings.`);
    if (transport || !status) return unreachable();
    return new Error(`GitHub Copilot could not answer${own ? `: ${own}` : '.'}`.slice(0, 300));
  }

  /** The models of this account that CanUEven may use. Tries the key; asks nothing. */
  const listed = () => during(async () => {
    const { client } = await ready();
    let list;
    try { list = await client.listModels(); } catch (e) {
      const m = String(e?.message ?? ''), status = Number(m.match(/"status":(\d{3})/)?.[1]) || 0;
      if (/disconnected|connection.*closed/i.test(m) && !status) throw new Error(STOPPED);
      if (/"kind":"parse"/.test(m)) throw await explain({ transport: 'incomplete_stream' });
      let said = ''; try { said = JSON.parse(`"${m.match(/"body":"((?:[^"\\]|\\.)*)"/)?.[1] ?? ''}"`); } catch { /* its number is enough */ }
      throw await explain({ status, said, transport: status ? '' : /cert/i.test(m) ? 'certificate' : 'connection' });
    }
    const got = offered(list);
    efforts = Object.fromEntries((list ?? []).map((m) => [m.id, m.supportedReasoningEfforts ?? []]));
    if (!got.models.length) throw Object.assign(new Error(got.off ? 'No model is switched on for this account. That is done at GitHub, under Copilot in your settings, or by who looks after Copilot at work.'
      : 'GitHub Copilot offers this account no model that CanUEven uses. With Copilot Free, GitHub picks the model itself, and then nobody can say which company gets your words.'), { code: 'no model' });
    return got;
  });
  const model = remembered(async () => {
    if (wanted && isKept(wanted)) throw new Error(`CanUEven does not use "${wanted}" through GitHub Copilot: the company behind it keeps what is asked. Choose another model in Settings.`);
    if (wanted && !makerOf(wanted)) throw new Error(`CanUEven does not use "${wanted}" through GitHub Copilot, because it is not known here what the company behind it keeps. Choose another model in Settings.`);
    const { models } = await listed(), ids = models.map((m) => m.id);
    if (wanted && !ids.includes(wanted)) throw new Error(`GitHub Copilot does not offer "${wanted}" for this account. Choose another model in Settings.`);
    const id = wanted || firstOf(ids);
    return { id, loaded: null, note: `cloud: ${whoGets(id)}` };
  }, { okMs: 600000 });

  async function ask({ system, history, onProgress = null, cancel = null, timeoutMs = answerMs, effort = 'low', needs = 0, count: counted = false }) {
    if (cancel?.aborted) throw new Error('The question was cancelled.');
    const { id } = await model({ retry: true });                          // so that nothing goes to a model that is not to be used
    sent.toCompany = true;
    const end = Date.now() + Math.max(timeoutMs, mostMs);
    try {
      const reply = await during(() => asFits({ history, needs, onProgress, plain: 'That is too much for GitHub Copilot to read at once. Ask something shorter.' }, async (talk, show) => {
        const time = patience(timeoutMs, end, cancel);
        try { return await askOnce({ id, system, talk, show, cancel, time, effort, counted }); } finally { time.done(); }
      }));
      out = false;
      return reply;
    } catch (e) { if (e.noCredit) out = true; else if (e.code === 'token' || e.code === 'refused') model.forget(); throw e; }
  }

  async function askOnce({ id, system, talk, show, cancel, time, effort, counted }) {
    const { client } = await ready();
    const stopped = () => (time.over.aborted ? tooSlow('GitHub Copilot took too long to answer.') : new Error('The question was cancelled.'));
    let answer = '', thinking = '', usage = null, session = null, failed, done;
    const result = new Promise((yes, no) => { done = yes; failed = no; });
    result.catch(() => {});
    const quit = (error) => { failed(error); session?.abort().catch(() => {}); };
    const hear = (e) => {
      const d = e.data ?? {};
      if (e.type === 'assistant.message_delta' || e.type === 'assistant.reasoning_delta') {
        if (e.type === 'assistant.message_delta') answer += d.deltaContent ?? ''; else thinking += d.deltaContent ?? '';
        time.piece(); show?.({ thinking, answer });
      } else if (e.type === 'assistant.message') { if (d.toolRequests?.length) quit(noTools()); else answer = d.content || answer; }
      else if (e.type === 'assistant.usage') usage = d;
      else if (/^(?:assistant\.tool_call|tool\.|permission\.requested|mcp\.|subagent\.|skill\.invoked)/.test(e.type)) quit(noTools());
      // a first try that failed is the only one: by itself the program would send the question again
      else if (e.type === 'model.call_failure') {
        explain({ status: d.statusCode ?? 0, said: d.errorMessage ?? '', code: d.errorCode ?? '', transport: d.transportFailureClass ?? '' }).then((why) => failed(answer && !d.statusCode ? new Error('GitHub Copilot stopped in the middle of its reply.') : why));
        session?.abort().catch(() => {});
      } else if (e.type === 'assistant.turn_retry') session?.abort().catch(() => {});
      else if (e.type === 'session.error') {
        if (d.errorType === 'max_tool_turns') done();                     // the one turn is over: the answer was cut off by its length
        else explain({ status: d.statusCode ?? 0, said: d.message ?? '', code: d.providerErrorCode ?? '' }).then(failed);
      } else if (e.type === 'session.idle') done();
    };
    const noTools = () => new Error('The model wanted to use a tool instead of answering. CanUEven gives it none. Ask again in other words, or choose another model in Settings.');
    const gaveUp = () => quit(stopped()), broke = () => failed(new Error(STOPPED)), child = client.cliProcess;
    child?.once('exit', broke);
    time.signal.addEventListener('abort', gaveUp, { once: true });
    try {
      if (time.signal.aborted) throw stopped();
      session = await Promise.race([result, client.createSession({
        model: id, clientName: 'canueven', enableConfigDiscovery: false, workingDirectory: EMPTY,
        tools: { availableTools: [] }, systemMessage: { mode: 'replace', content: system }, events: { streaming: true },
        ...(efforts[id]?.includes(effort) ? { inference: { reasoningEffort: effort } } : {}),
        mcp: { oauthTokenStorage: 'in-memory', servers: {} }, hooks: { enableRepositoryHooks: false, enableHostHooks: false },
        skills: { enabled: false, includedBuiltinSkills: [] }, agents: { localDiscoveryOnly: true, includedBuiltinAgents: [] },
        git: { enableHostGitOperations: false, coauthorEnabled: false }, instructions: { skipCustomInstructions: true, onDemandDiscovery: false },
        github: { telemetryEnabled: false }, experiments: { enableExperimentalMode: false }, extensions: { enabled: false },
        state: { infiniteSessions: { enabled: false }, memory: { enabled: false }, enableCrossSessionStore: false, skipEmbeddingRetrieval: true, embeddingCacheStorage: 'in-memory', createSessionFsProvider: inMemory },
      })]);
      session.on(hear);
      // what a company set at GitHub could switch it on: conversations do not go to GitHub's website from here
      await session.rpc.remote.disable().catch(() => {});
      if (time.signal.aborted) throw stopped();
      session.send({ prompt: asOne(talk), maxToolTurns: 1 }).catch((e) => { if (time.signal.aborted) return; explain({ said: String(e?.message ?? '') }).then(failed); });
      await result;
    } catch (e) {
      if (time.signal.aborted) throw stopped();
      if (/disconnected|connection.*closed|EPIPE/i.test(e?.message ?? '')) throw new Error(STOPPED);
      if (/^Request session\.create/.test(e?.message ?? '')) {
        const status = Number(e.message.match(/"status":(\d{3})|\bHTTP (\d{3})\b/)?.slice(1).find(Boolean)) || 0;
        throw status || /sending request|connect|dns|timed? ?out/i.test(e.message) ? await explain({ status, said: status ? '' : e.message, transport: status ? '' : 'connection' }) : new Error("GitHub's program for Copilot had a problem of its own. Try again, or choose something else in Settings.");
      }
      throw e;
    } finally {
      time.signal.removeEventListener('abort', gaveUp); child?.off('exit', broke);
      const old = session;
      // a conversation that does not end within two seconds ends with the program
      if (old) Promise.race([old.disconnect(), new Promise((_, no) => setTimeout(no, 2000).unref())]).catch(() => { program?.end(); program = null; });
    }
    const count = counted && usage ? { usage: { in: usage.inputTokens || 0, out: usage.outputTokens || 0 } } : {};
    if (usage?.contentFilterTriggered || usage?.finishReason === 'content_filter') return { refused: true, ...count, message: { content: '(GitHub Copilot declined to answer that.)' }, model: id };
    return { message: { content: answer, reasoning_content: thinking, ...(usage?.finishReason === 'length' ? { stopped: 'length' } : {}) }, model: id, ...count };
  }

  return {
    name, cloud: true, identity: identityOf(test || SERVICE, key), appsStay: true,
    model: async (opts) => {
      if (out) throw Object.assign(new Error('The Copilot allowance is used up. See GitHub, under Copilot in your settings. When there is some again, ask your question again.'), { code: 'no credit' });
      return model(opts);
    },
    ask, load: async () => wanted, list: async () => [], choices: async () => { const got = await listed(); return Object.assign(got.models, { kept: got.kept, off: got.off, other: got.other }); },
    close: () => { clearTimeout(rest); program?.end(); program = null; },
    pid: () => program?.client.cliProcess?.pid, kill: () => { try { program?.client.cliProcess?.kill('SIGKILL'); } catch { /* it has ended */ } },   // for the checks
  };
}
/** What a service said, without the JSON around it. */
function plainOf(said) {
  try { const o = JSON.parse(said); return String(o?.error?.message ?? o?.message ?? ''); } catch { return /[{<]/.test(said) ? '' : String(said); }
}
