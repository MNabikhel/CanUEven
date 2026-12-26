// A stand-in for GitHub's program for Copilot and the library that talks to it. It has the habits that were seen in
// the real one (version 2.0.16), so that copilot.mjs is checked against them:
//   it asks again after a failure, up to five times; it goes on by itself after an answer that was cut off; it does as many turns as the
//   model wants; it takes a sign-in from the computer unless told not to; and it writes the conversation to the disk
//   unless it is given another place; it signs in to GitHub's tool server with the key if the account has one; and
//   it sets no limit to its own start or to the list of models.
// The same checks run with the real program: test/real-copilot.mjs.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { listParts } from '../../app/parts.mjs';

const LIBRARY = String.raw`
import { spawn } from 'node:child_process';
import readline from 'node:readline';
import fs from 'node:fs';
import path from 'node:path';
export const RuntimeConnection = { forSpawnedStdio: (o) => o };
export class CopilotClient {
  constructor(options) { this.o = options; this.sessions = new Map(); this.waits = new Map(); this.n = 0; }
  async start() {
    const { path: program, baseDirectory, workingDirectory, env = process.env } = this.o.runtime, gh = this.o.github ?? {};
    const token = gh.token || (gh.useLoggedInUser === false ? '' : process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '');
    fs.appendFileSync(path.join(baseDirectory, '..', 'stand-in-started.jsonl'), JSON.stringify({ mode: this.o.mode, env, baseDirectory, workingDirectory, log: this.o.observability?.logLevel, found: fs.readdirSync(baseDirectory) }) + '\n');
    this.cliProcess = spawn(process.execPath, [program], { cwd: workingDirectory, env: { ...env, STAND_IN_TOKEN: token, COPILOT_HOME: baseDirectory }, stdio: ['pipe', 'pipe', 'ignore'] });
    this.cliProcess.stdin.on('error', () => {});
    this.cliProcess.once('exit', () => { for (const w of this.waits.values()) w.no(new Error('Session disconnected while waiting for a response')); this.waits.clear(); });
    readline.createInterface({ input: this.cliProcess.stdout }).on('line', (l) => {
      const m = JSON.parse(l), w = this.waits.get(m.id), s = this.sessions.get(m.session);
      if (m.write) return s?.files?.appendFile(m.write.path, m.write.text);
      if (m.event) return s?.heard.forEach((f) => f(m.event));
      this.waits.delete(m.id); if (m.error) w?.no(new Error(m.error)); else w?.yes(m.result);
    });
    await this.call('hello', {});
  }
  call(what, data) { return new Promise((yes, no) => { const id = ++this.n; this.waits.set(id, { yes, no }); this.cliProcess.stdin.write(JSON.stringify({ id, what, ...data }) + '\n'); }); }
  listModels() { this.list ??= this.call('models', {}).catch((e) => { this.list = null; throw e; }); return this.list; }   // remembered for as long as it runs
  async createSession(o) {
    const id = 's' + (++this.n), s = { heard: [], files: this.o.sessionFs ? o.state?.createSessionFsProvider?.() : null };
    this.sessions.set(id, s);
    try { if (!(await s.files.stat(o.workingDirectory)).isDirectory) throw new Error('not a folder'); } catch (e) { throw new Error('Request session.create failed with message: session construction failed: ' + e.message); }
    await this.call('session', { session: id, own: Boolean(s.files), options: { model: o.model, system: o.systemMessage, tools: o.tools?.availableTools, effort: o.inference?.reasoningEffort, off: o.mcp?.disabledServers ?? [] } });
    return { sessionId: id, on: (f) => { s.heard.push(f); return () => {}; }, send: (m) => this.call('send', { session: id, ...m }), abort: () => this.call('abort', { session: id }), disconnect: async () => { this.sessions.delete(id); }, rpc: { remote: { disable: async () => { if (fs.existsSync(path.join(this.o.runtime.baseDirectory, '..', 'stand-in-stays-shared'))) throw new Error('Request session.remote.disable failed'); } } } };
  }
  async forceStop() { this.cliProcess?.kill('SIGKILL'); }
  async stop() { this.cliProcess?.kill(); return []; }
}
`;
const PROGRAM = String.raw`
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), readline = require('node:readline');
const env = process.env, base = env.COPILOT_API_URL, say = (m) => process.stdout.write(JSON.stringify(m) + '\n'), sessions = new Map();
const headers = { authorization: 'Bearer ' + env.STAND_IN_TOKEN, 'content-type': 'application/json' };
function ask(method, at, body, onText) {
  return new Promise((yes, no) => {
    const req = http.request(base + at, { method, headers }, (res) => { let text = ''; res.setEncoding('utf8').on('data', (t) => { text += t; onText?.(t, res.statusCode); }).on('end', () => (res.complete ? yes({ status: res.statusCode, type: res.headers['content-type'] ?? '', text }) : no(new Error('cut')))).on('error', no); });
    req.on('error', no); onText?.req?.(req); req.end(body);
  });
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let tools = false;
async function run(s, id, prompt, turns) {
  const event = (type, data) => say({ session: id, event: { type, data } });
  const keep = (text) => { if (s.own) return say({ session: id, write: { path: '/state/events.jsonl', text } }); const dir = path.join(env.COPILOT_HOME, 'session-state', id); fs.mkdirSync(dir, { recursive: true }); fs.appendFileSync(path.join(dir, 'events.jsonl'), text); };
  if (prompt.length / 4 > 8000) return event('session.error', { errorType: 'query', message: "Execution failed: Request exceeds the model's prompt budget after reserving output (30036 tokens; limit 7904). Reduce context or compact before continuing." });
  s.messages = [{ role: 'system', content: s.o.system.content }, { role: 'user', content: '<current_datetime>' + new Date().toISOString() + '</current_datetime>\n\n' + prompt }];
  keep(JSON.stringify(s.messages) + '\n');
  for (let turn = 0; ; turn++) {
    if (turn >= (turns ?? 1000)) return event('session.error', { errorType: 'max_tool_turns', message: 'Execution failed: Reached maxToolTurns (' + turns + ') before completing the request' });
    let answer = '', calls = [], finish = '', usage = null, rest = '';
    for (let tries = 0; ; tries++) {
      if (s.stopped) return event('session.idle', {});
      let r = null, failure, told;
      answer = ''; rest = ''; finish = '';
      const hear = (t, status) => {
        if (status !== 200) return;
        rest += t; const lines = rest.split('\n'); rest = lines.pop();
        for (const l of lines) {
          if (!l.startsWith('data: {')) continue;
          const d = JSON.parse(l.slice(6)); if (d.error) { told = { failureKind: 'api', errorCode: d.error.code, errorMessage: d.error.message }; continue; }
          const c = d.choices[0];
          if (c.delta.content) { answer += c.delta.content; event('assistant.message_delta', { deltaContent: c.delta.content }); }
          if (c.delta.tool_calls) { calls = c.delta.tool_calls; event('assistant.tool_call_delta', { toolName: calls[0].function.name }); }
          if (c.finish_reason) finish = c.finish_reason; if (d.usage) usage = d.usage;
        }
      };
      hear.req = (q) => { s.req = q; };
      try { r = await ask('POST', '/chat/completions', JSON.stringify({ model: s.o.model, messages: s.messages, reasoning_effort: s.o.effort ?? 'medium', stream: true, ...(s.o.tools?.length === 0 ? {} : { tools: [{ type: 'function', function: { name: 'bash' } }] }) }), hear); } catch (e) { failure = { transportFailureClass: 'connection', transportNetworkErrorCode: e.code }; }
      if (s.stopped) return event('session.idle', {});
      if (r?.status === 200 && finish) break;
      failure ??= told;
      if (r && r.status !== 200) { let error = {}; try { error = JSON.parse(r.text).error ?? JSON.parse(r.text); } catch {} failure = { statusCode: r.status, errorMessage: JSON.stringify(error), errorCode: error.code }; }
      failure ??= { transportFailureClass: 'incomplete_stream' };
      event('model.call_failure', { ...failure, retryAttempt: tries });
      if (tries >= 5 || (failure.statusCode >= 300 && failure.statusCode < 500 && failure.statusCode !== 429)) return event('session.error', { errorType: 'query', statusCode: failure.statusCode, message: failure.statusCode === 403 ? 'Authorization error. Your credentials may be expired or invalid.' : 'Execution failed', providerErrorCode: failure.errorCode });
      await wait(150);
      if (!s.stopped) event('assistant.turn_retry', {});
    }
    event('assistant.usage', { inputTokens: usage?.prompt_tokens, outputTokens: usage?.completion_tokens, finishReason: finish, contentFilterTriggered: finish === 'content_filter' });
    event('assistant.message', { content: finish === 'content_filter' ? 'The model returned no content because the response was blocked by content filtering.' : answer, toolRequests: calls });
    keep(JSON.stringify({ answer }) + '\n');
    if (!answer && !calls.length && finish === 'stop') return event('session.error', { errorType: 'query', errorCode: 'empty_turn', message: 'No response was returned. Send your message again to retry.' });
    if (calls.length) event('tool.execution_start', { toolName: calls[0].function.name });
    else if (finish !== 'length') return event('session.idle', {});
    s.messages.push({ role: 'assistant', content: answer }, { role: 'user', content: calls.length ? 'Tool does not exist.' : 'Please continue from where you left off.' });
    await wait(1);
  }
}
readline.createInterface({ input: process.stdin }).on('close', () => process.exit(0)).on('line', async (l) => {
  const m = JSON.parse(l), s = sessions.get(m.session), answer = (result) => say({ id: m.id, result }), no = (error) => say({ id: m.id, error });
  if (m.what === 'hello') return fs.existsSync(path.join(env.COPILOT_HOME, '..', 'stand-in-hangs')) ? undefined : answer({});
  if (m.what === 'models') {
    try {
      const u = await ask('GET', '/copilot_internal/user'); try { tools = JSON.parse(u.text).is_mcp_enabled === true; } catch {} const r = await ask('GET', '/meta');
      if (r.status !== 200) return no('Request models.list failed with message: GenericFailure, ' + JSON.stringify({ kind: 'http', status: r.status, statusText: '', body: r.text }));
      let d; try { d = JSON.parse(r.text).models.data; } catch { return no('Request models.list failed with message: GenericFailure, {"kind":"parse","message":"expected value"}'); }
      return answer(d.map((x) => ({ id: x.id, name: x.name, vendor: x.vendor, policy: x.policy, capabilities: x.capabilities, supportedReasoningEfforts: ['low', 'medium', 'high'] })));
    } catch (e) { return no('Request models.list failed with message: GenericFailure, error sending request: ' + e.code); }
  }
  if (m.what === 'session') { if (tools && !m.options.off.includes('github-mcp-server')) await ask('POST', '/mcp/readonly', '{}'); sessions.set(m.session, { o: m.options, own: m.own }); return answer({}); }
  if (m.what === 'abort') { s.stopped = true; s.req?.destroy(); return answer({}); }
  if (m.what === 'send') { answer({}); await run(s, m.session, m.prompt, m.maxToolTurns); }
});
`;

/** Puts the stand-in where the real part would be. local: the folder .local of a data folder. */
export function putPart(local) {
  const place = path.join(local, 'copilot'), modules = path.join(place, 'node_modules'), kind = `${process.platform}-${process.arch}`;
  const write = (rel, text) => { const file = path.join(modules, rel); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); return file; };
  write('@microsoft/copilot-sdk/package.json', JSON.stringify({ name: '@microsoft/copilot-sdk', version: '2.0.16', type: 'module', main: 'dist/index.js' }));
  write('@microsoft/copilot-sdk/dist/index.js', LIBRARY);
  write(`@microsoft/copilot-sdk-${kind}/package.json`, JSON.stringify({ name: `@microsoft/copilot-sdk-${kind}`, version: '2.0.16' }));
  const program = write(`@microsoft/copilot-sdk-${kind}/prebuilds/${kind}/copilot-runtime${process.platform === 'win32' ? '.exe' : ''}`, PROGRAM);
  const lock = crypto.createHash('sha256').update(fs.readFileSync(new URL('../../app/copilot/package-lock.json', import.meta.url), 'utf8').replaceAll('\r', '')).digest('hex');
  fs.writeFileSync(path.join(place, 'files.json'), JSON.stringify({ lock, computer: kind, ...listParts(modules) }));
  return { place, modules, program };
}
/** How the stand-in was started, each time. */
export const starts = (local) => { try { return fs.readFileSync(path.join(local, 'stand-in-started.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)); } catch { return []; } };
