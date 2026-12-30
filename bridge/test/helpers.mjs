// Small helpers shared by the check files.
//
// A note on time: the limit in all.mjs, the program behind "npm test", holds for each check
// file as a whole as well as for each check in it (on Node.js 24 a file gets twice as long). A file that comes
// close to it fails on a slower or busier computer although nothing is wrong, and then the
// whole file is reported as cancelled. Keep every file far below it: pages or programs that
// do not depend on each other can be started together, and a long wait belongs only in the
// one check that is about it.
import './fixtures/no-proxy.mjs';
import './fixtures/stays-open.mjs';
import fs from 'node:fs';

/** True while the program with this process id still runs. One that has ended but has not been
 *  cleared away by the system yet counts as ended: on Linux such a program stays visible until
 *  its parent collects it, and some containers only do that every second or two. */
export function stillRunning(pid) {
  try { process.kill(pid, 0); } catch (e) { return e.code !== 'ESRCH'; }
  try {
    const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
    return stat.slice(stat.lastIndexOf(') ') + 2)[0] !== 'Z';
  } catch { return true; }                                                // no /proc (macOS, Windows): the signal test above decides
}

/** Every name in the environment that the bridge, its start files or its window read. The
 *  checks start bridges without any of them, so a setting in the shell of the person running
 *  the checks (WORK_IQ=1, a PROVIDER, a DATA_DIR) cannot change what is checked. A check in
 *  settings.test.mjs keeps this list complete. */
export const SETTING_NAMES = [
  'ALLOWED_HOSTS', 'ALLOW_REMOTE', 'ANSWER_MOST_MS', 'ANSWER_MS', 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_BASE_URL', 'APP_WINDOW',
  'BETTER_HEARING', 'BRIDGE_TOKEN', 'CANUEVEN_UPDATED', 'COPILOT_LAST_MODEL', 'COPILOT_REQUESTS_KEY', 'COPILOT_REST_MS', 'COPILOT_TEST_URL', 'DATA_DIR', 'FORGET_AFTER_MIN', 'G2_NO_CONFIRM', 'HOST', 'LLM_API_KEY',
  'LLM_CONTEXT', 'LLM_MODEL', 'LMSTUDIO_LAST_MODEL', 'BUILD_PROVIDER', 'BUILD_MODEL', 'LLM_URL', 'LM_FETCH_EVERY_MS', 'LM_STUDIO_PROGRAM', 'LM_STUDIO_WINDOW', 'LOG_TEXT', 'MAX_TOKENS', 'OPENAI_API_KEY',
  'OPENAI_BASE_URL', 'OPEN_BROWSER', 'OWN_WINDOW', 'PORT', 'PROVIDER', 'REMOTE_URL', 'SDK_PATH', 'SEND_AFTER_PAUSE', 'SETTINGS_FILE',
  'SHOW_THINKING', 'SIMULATOR_ARGS', 'SSH_CONNECTION', 'START_LM_STUDIO', 'STT_API_KEY', 'STT_CHINESE', 'STT_CMD', 'STT_LANGUAGE',
  'STT_MODEL', 'STT_URL', 'SYSTEM', 'THINK', 'UPDATE_TEST_SOURCE', 'WORK_IQ', 'WORK_IQ_CMD', 'WORK_IQ_SERVER',
  'WORK_IQ_TOOLS', 'WORK_IQ_VIA',
  'ORT_DISABLE_TELEMETRY', 'ORT_RUNNING_UNIT_TESTS', 'ONNXRUNTIME_NODE_INSTALL',
  // a proxy changes what a failed download or a cloud service is said to be
  'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY', 'NODE_USE_ENV_PROXY',
];

/** A copy of this process's environment without any of SETTING_NAMES, and without the names
 *  the Anthropic and OpenAI libraries read by themselves (a sign-in profile, extra headers, a
 *  base address), then with `extra` on top: what a bridge under test is started with. A name
 *  given as undefined in `extra` is left out, as a name that was never set. Names are compared
 *  in capitals, because on Windows work_iq and WORK_IQ are the same setting. */
export function cleanEnv(extra = {}) {
  const env = { ...process.env };
  for (const name of Object.keys(env)) {
    const upper = name.toUpperCase();
    if (SETTING_NAMES.includes(upper) || /^(ANTHROPIC|OPENAI)_/.test(upper)) delete env[name];
  }
  for (const [name, value] of Object.entries(extra)) {
    if (value === undefined) delete env[name]; else env[name] = value;
  }
  return env;
}

// Ends a program a check has started, and waits until it is gone. One that ended by itself is gone already: waiting
// for its 'exit' then would never end, and the reason it stopped would stay unsaid.
export async function stopped(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const gone = new Promise((r) => { child.once('exit', r); }); child.kill(); await gone;
}

/** Does this program still run? On Linux one that has ended, but that nobody has asked about, still has its number: "Z". */
export function runs(pid) {
  try { process.kill(pid, 0); } catch (e) { return e.code === 'EPERM'; }
  try { return !/^\d+ \(.*\) [ZX]/s.test(fs.readFileSync(`/proc/${pid}/stat`, 'utf8')); } catch (e) { return process.platform !== 'linux' || e.code !== 'ENOENT'; }
}
/** Removes a folder in which programs ran. On Windows none can be removed while a program runs in it, also one that the ended program
 *  had started. So they are waited for (programs: [{ pid, program }]). And rmSync's own maxRetries does not help there: Node.js tries
 *  again only for a folder that said "not empty" first, and one that is in use says "busy" at once. */
export async function cleared(dir, { programs = [], ms = 20000, rm = fs.rmSync } = {}) {
  const pause = () => new Promise((r) => { setTimeout(r, 100); }), left = () => programs.filter((p) => runs(p.pid));
  for (const end = Date.now() + ms; left().length && Date.now() < end;) await pause();
  for (const end = Date.now() + ms; ; await pause()) {
    try { rm(dir, { recursive: true, force: true }); return; } catch (e) {
      if (!['EBUSY', 'ENOTEMPTY', 'EPERM', 'EACCES'].includes(e.code) || Date.now() >= end) throw Object.assign(e, { message: `${e.message}. Still running: ${left().map((p) => `${p.program} (${p.pid})`).join(', ') || 'none of the programs it started'}` });
    }
  }
}

/** Until restored, this file cannot be opened: what a virus scanner, a backup or an editor that holds it does on Windows. (Taking away
 *  the right to read it does nothing there, nor for an administrator elsewhere.) times: only so often, then it is free again. */
export function held(t, file, { times = Infinity, code = 'EACCES' } = {}) {
  const read = fs.readFileSync, open = fs.openSync, refuse = (p) => { if (String(p) === file && times-- > 0) throw Object.assign(new Error(`${code}: held, open`), { code, syscall: 'open' }); };
  const mocks = [t.mock.method(fs, 'readFileSync', function (p, ...rest) { refuse(p); return read.call(this, p, ...rest); }), t.mock.method(fs, 'openSync', function (p, ...rest) { refuse(p); return open.call(this, p, ...rest); })];
  return () => mocks.forEach((m) => m.mock.restore());
}
/** Until restored, the disk is full: a file is begun and nothing fits in it. */
export function fullDisk(t, code = 'ENOSPC') {
  const write = fs.writeFileSync;
  const m = t.mock.method(fs, 'writeFileSync', (file, data, ...rest) => { write(file, '', ...rest); throw Object.assign(new Error(`${code}: no space left on device, write`), { code, syscall: 'write' }); });
  return () => m.mock.restore();
}
/** What Windows calls "Unicode": UTF-16 with its mark. */
export const utf16 = (text) => Buffer.from(`\ufeff${text}`, 'utf16le');

/** Reads a folder that a running program still writes in. A file that is gone between being listed and being read (one
 *  that got its real name just then) has the whole folder looked at once more, so no file is left unread. */
export function lookAgain(read) {
  for (let again = 50; ; again--) {
    try { return read(); } catch (e) { if (e.code !== 'ENOENT' || !again) throw e; }
  }
}

/** The glasses' part sets some limits that it never takes back, such as the eight seconds a microphone may take to start.
 *  On a phone they come and go unseen; here they would keep a file open long after its last check. So the long ones that
 *  are still running then are ended. While the checks run, every timer runs as ever. after: the one of node:test. */
export function endLongTimers(after) {
  const real = globalThis.setTimeout, long = new Set();
  globalThis.setTimeout = Object.defineProperties((f, ms, ...args) => { const t = real(f, ms, ...args); if (ms >= 5000) long.add(t); return t; }, Object.getOwnPropertyDescriptors(real));
  after(() => { for (const t of long) clearTimeout(t); });
}
