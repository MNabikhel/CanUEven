// Small helpers shared by the check files.
//
// A note on time: the 180-second limit in the "test" script of package.json (--test-timeout)
// holds for each check file as a whole as well as for each check in it. A file that comes
// close to it fails on a slower or busier computer although nothing is wrong, and then the
// whole file is reported as cancelled. Keep every file far below it: pages or programs that
// do not depend on each other can be started together, and a long wait belongs only in the
// one check that is about it.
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
  'BETTER_HEARING', 'BRIDGE_TOKEN', 'CANUEVEN_UPDATED', 'DATA_DIR', 'FORGET_AFTER_MIN', 'G2_NO_CONFIRM', 'HOST', 'LLM_API_KEY',
  'LLM_CONTEXT', 'LLM_MODEL', 'BUILD_PROVIDER', 'BUILD_MODEL', 'LLM_URL', 'LM_FETCH_EVERY_MS', 'LOG_TEXT', 'MAX_TOKENS', 'OPENAI_API_KEY',
  'OPENAI_BASE_URL', 'OPEN_BROWSER', 'OWN_WINDOW', 'PORT', 'PROVIDER', 'REMOTE_URL', 'SDK_PATH', 'SEND_AFTER_PAUSE', 'SETTINGS_FILE',
  'SHOW_THINKING', 'SIMULATOR_ARGS', 'SSH_CONNECTION', 'START_LM_STUDIO', 'STT_API_KEY', 'STT_CHINESE', 'STT_CMD', 'STT_LANGUAGE',
  'STT_MODEL', 'STT_URL', 'SYSTEM', 'THINK', 'UPDATE_TEST_SOURCE', 'WORK_IQ', 'WORK_IQ_CMD', 'WORK_IQ_SERVER',
  'WORK_IQ_TOOLS', 'WORK_IQ_VIA',
  'ORT_DISABLE_TELEMETRY', 'ONNXRUNTIME_NODE_INSTALL',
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
