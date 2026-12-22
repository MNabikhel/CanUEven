// What CanUEven does in LM Studio for the owner, so that nobody has to find the switches:
// start its server, and when it has no chat model at all, name one that suits this computer.
// (Loading the model with enough room is in providers.mjs.)
//
// The server is started with the command-line tool LM Studio installs, "lms". The command is
// fixed: nothing a visitor sends ends up in it. Everything else goes through LM Studio's own
// API on this computer. CanUEven never reads or writes LM Studio's files.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { isLocalUrl } from './lib.mjs';
import { withoutSecrets } from './settings.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Room for a long request, in tokens. A spoken question needs little; building a small app
 *  (the Apps screen) needs this much. LLM_CONTEXT in the settings file changes it; 0 leaves
 *  the choice to LM Studio. */
export const CONTEXT = 16384;
export function wantedContext(env) {
  const n = Number(env.LLM_CONTEXT);
  return env.LLM_CONTEXT !== undefined && env.LLM_CONTEXT !== '' && Number.isInteger(n) && n >= 0 ? n : CONTEXT;
}

/** This computer's memory, in bytes. */
export const memoryHere = () => os.totalmem();

/** The chat model offered when LM Studio has none, by how much memory the computer has.
 *  The ids are from LM Studio's own catalogue (lmstudio.ai/models) and LM Studio does the
 *  download. gb is the size of the download. Any other chat model works just as well. */
export const SUGGESTIONS = [
  { id: 'google/gemma-4-e2b', name: 'Gemma 4 E2B', gb: 4.4, fromGb: 0 },
  { id: 'google/gemma-4-e4b', name: 'Gemma 4 E4B', gb: 6.3, fromGb: 11 },     // a "12 GB" computer reports a little less
  { id: 'google/gemma-4-12b', name: 'Gemma 4 12B', gb: 7.6, fromGb: 23 },
];
export function suggestModel(memory = memoryHere()) {
  const gb = memory / 2 ** 30;
  const { id, name, gb: size } = SUGGESTIONS.findLast((s) => gb >= s.fromGb) ?? SUGGESTIONS[0];
  return { id, name, gb: size };
}

export async function serverAnswers(llmUrl) {
  // any answer counts, a redirect too; it is not followed, so nothing goes to an address LLM_URL never named
  try { await fetch(`${llmUrl}/models`, { signal: AbortSignal.timeout(2500), redirect: 'manual' }); return true; } catch { return false; }
}

function run(file, args, timeoutMs) {
  return new Promise((resolve) => {
    let out = '', child;
    // lms needs none of CanUEven's keys or the bridge key
    // A spawn error is kept as a kind, not as its message: that holds a file path and an error code.
    // EACCES or EPERM is this computer refusing to run lms, for example a security setting.
    const failed = (e) => resolve({ missing: e.code === 'ENOENT', spawnFailed: true, blocked: e.code === 'EACCES' || e.code === 'EPERM', out: '' });
    try { child = spawn(file, args, { windowsHide: true, timeout: timeoutMs, env: withoutSecrets(process.env) }); } catch (e) { return failed(e); }
    child.stdout?.on('data', (d) => { out += d; });
    child.stderr?.on('data', (d) => { out += d; });
    child.on('error', failed);
    // no exit code but a signal: the time ran out and Node stopped lms
    child.on('close', (code, signal) => resolve({ ok: code === 0, timedOut: code === null && Boolean(signal), out }));
  });
}

/** Ask LM Studio to start its server on this PC. Resolves to
 *  { running: true } or { running: false, why } with a sentence for the owner.
 *  The bridge asks while it starts, and the Settings button can ask at the same time: a second
 *  request for the same server waits for the start already under way instead of running lms twice. */
let starting = null;                                                      // { llmUrl, promise } while lms is being asked
export function startLmStudio(llmUrl, { waitMs = 90000 } = {}) {
  if (starting?.llmUrl === llmUrl) return starting.promise;
  const promise = startOnce(llmUrl, waitMs).finally(() => { if (starting?.promise === promise) starting = null; });
  starting = { llmUrl, promise };
  return promise;
}
/** Whether LM Studio is being asked to start the server at llmUrl right now. */
export const lmStudioStarting = (llmUrl) => starting?.llmUrl === llmUrl;
/** Is LM Studio on this computer? Looked for where it puts itself, without starting anything: false only when it is
 *  in none of the usual places, so that a person is not sent to a button that cannot work. system: what Windows, macOS
 *  or Linux says about itself, no settings of CanUEven. */
export function lmStudioHere({ home = os.homedir(), system = process.env, platform = process.platform, there = fs.existsSync } = {}) {
  const exe = platform === 'win32' ? 'lms.exe' : 'lms', join = platform === 'win32' ? path.win32.join : path.posix.join;
  const usual = { darwin: ['/Applications/LM Studio.app', join(home, 'Applications', 'LM Studio.app')],
    win32: [system.LOCALAPPDATA && join(system.LOCALAPPDATA, 'Programs', 'LM Studio'), system.LOCALAPPDATA && join(system.LOCALAPPDATA, 'LM-Studio'), system.ProgramFiles && join(system.ProgramFiles, 'LM Studio')] }[platform] ?? ['/opt/LM Studio', '/usr/bin/lm-studio'];
  const onPath = String(system.PATH ?? system.Path ?? '').split(platform === 'win32' ? ';' : ':').filter(Boolean).map((dir) => join(dir, exe));
  return [join(home, '.lmstudio'), join(home, '.cache', 'lm-studio'), ...usual, ...onPath].filter(Boolean).some((p) => there(p));
}
async function startOnce(llmUrl, waitMs) {
  if (await serverAnswers(llmUrl)) return { running: true };
  const u = new URL(llmUrl);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) || !isLocalUrl(llmUrl)) {
    return { running: false, why: `The model server at ${llmUrl} is on another computer. Start it there.` };
  }
  const exe = process.platform === 'win32' ? 'lms.exe' : 'lms';
  let result = { missing: true };
  for (const lms of [path.join(os.homedir(), '.lmstudio', 'bin', exe), exe]) {
    if (path.isAbsolute(lms) && !fs.existsSync(lms)) continue;
    result = await run(lms, ['server', 'start', '--port', String(u.port || 80)], waitMs);
    if (!result.missing) break;                                           // not installed there: try the next place
  }
  for (let i = 0; result.ok && i < 20 && !(await serverAnswers(llmUrl)); i++) await sleep(500);
  if (await serverAnswers(llmUrl)) return { running: true };
  const how = 'Open LM Studio, go to the Developer tab and switch the server on.';
  if (result.missing) return { running: false, why: `Couldn't find LM Studio on this computer. Install it from lmstudio.ai and open it once. ${how} Or use OpenAI or Anthropic with your own key: choose it in Settings.` };
  // lms launches LM Studio on its own, so LM Studio can still be starting after lms was stopped
  if (result.timedOut) return { running: false, why: 'LM Studio is taking a long time to start its server, and may still be starting. Wait a minute. If it does not start, open LM Studio, go to the Developer tab and switch the server on.' };
  if (result.blocked) return { running: false, why: "This computer did not let CanUEven run LM Studio's command-line tool. A security setting may block it. Open LM Studio yourself, go to the Developer tab and switch the server on." };
  if (result.spawnFailed) return { running: false, why: "CanUEven could not run LM Studio's command-line tool. Open LM Studio yourself, go to the Developer tab and switch the server on." };
  const said = String(result.out || '').trim().split('\n').pop().slice(0, 200).replace(/\.$/, '');   // no "found.)."
  return { running: false, why: `LM Studio didn't start its server${said ? ` (it said: ${said})` : ''}. ${how}` };
}
