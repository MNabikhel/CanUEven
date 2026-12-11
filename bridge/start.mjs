// One-step start, used by "npm start" and by the start files in the project folder.
//
//   1. If LM Studio's server isn't running, ask LM Studio to start it.
//   2. Start the bridge.
//   3. If no model is loaded yet, get LM Studio to load one, so the first question isn't slow.
//   4. Show the QR code for the phone and open the start page in the browser.
// With a cloud service chosen in the settings (PROVIDER), steps 1 and 3 are skipped.
//
// Settings (in ".env", all optional): START_LM_STUDIO=0 skips step 1, OPEN_BROWSER=0 skips the browser.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 20 || (major === 20 && minor < 17)) {
  console.error(`This needs Node.js 20.17 or newer, and this PC has ${process.versions.node}.\nInstall the current LTS version from https://nodejs.org and start again.`);
  process.exit(1);
}

const here = path.dirname(fileURLToPath(import.meta.url));
try { process.loadEnvFile(process.env.SETTINGS_FILE || path.join(here, '.env')); } catch { /* no .env file: use defaults */ }
const { isLocalUrl, qrTerminal } = await import('./lib.mjs');

const env = process.env;
const LLM_URL = (env.LLM_URL || 'http://127.0.0.1:1234/v1').replace(/\/$/, '');
const usesLmStudio = ['', 'lmstudio', 'local'].includes((env.PROVIDER || '').toLowerCase());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- 1. LM Studio's server ----------------------------------------------------------
async function serverAnswers() {
  try { await fetch(`${LLM_URL}/models`, { signal: AbortSignal.timeout(2500) }); return true; } catch { return false; }
}

/** LM Studio installs a command-line tool, "lms", that can start its server. */
function startWithLms(port) {
  const exe = process.platform === 'win32' ? 'lms.exe' : 'lms';
  for (const lms of [path.join(os.homedir(), '.lmstudio', 'bin', exe), exe]) {
    if (path.isAbsolute(lms) && !fs.existsSync(lms)) continue;
    const r = spawnSync(lms, ['server', 'start', '--port', String(port)], { encoding: 'utf8', timeout: 90000, windowsHide: true });
    if (r.error?.code === 'ENOENT') continue;                             // not installed there: try the next place
    return r.status === 0 ? 'started' : `it said: ${(r.stderr || r.stdout || r.error?.message || 'nothing').trim().split('\n').pop()}`;
  }
  return 'not found';
}

const llm = new URL(LLM_URL);
const onThisPc = ['localhost', '127.0.0.1', '[::1]'].includes(llm.hostname);
if (usesLmStudio && isLocalUrl(LLM_URL) && !(await serverAnswers())) {
  if (onThisPc && env.START_LM_STUDIO !== '0') {
    console.log("LM Studio's server isn't running. Asking LM Studio to start it...");
    const result = startWithLms(llm.port || 80);
    for (let i = 0; result === 'started' && i < 20 && !(await serverAnswers()); i++) await sleep(500);
    if (await serverAnswers()) console.log("LM Studio's server is running.");
    else {
      console.log(result === 'not found' ? "Couldn't find LM Studio's command-line tool on this PC." : `LM Studio didn't start its server (${result}).`);
      console.log('Open LM Studio, go to the Developer tab and switch the server on. The start page will notice by itself.');
    }
  } else {
    console.log(`The model server at ${LLM_URL} isn't answering yet. Start it; the start page will notice by itself.`);
  }
}

// ---- 2. the bridge ------------------------------------------------------------------
const { ready, loadModel } = await import('./server.mjs');
const { health, startPage, targets } = await ready;

// ---- 3. a loaded model --------------------------------------------------------------
if (usesLmStudio && health.llm.ok && health.llm.loaded !== true) {
  console.log(`Getting LM Studio to load "${health.llm.model}". This can take a minute...`);
  try { await loadModel(); console.log('The model is loaded.\n'); }
  catch (e) { console.log(`That didn't work: ${e.message}\nLoad a model in LM Studio yourself; the bridge will use it.\n`); }
}

// ---- 4. the phone -------------------------------------------------------------------
if (targets.length) {
  console.log('Scan this with the Even app (Even Hub tab, then Scan QR) to put the app on the glasses.');
  console.log(`It is for: ${targets[0].label}.${targets.length > 1 ? ' The start page offers the other ways too.' : ''}\n`);
  console.log(qrTerminal(targets[0].url, { color: Boolean(process.stdout.isTTY) }));
  console.log('');
} else {
  console.log('This PC has no network connection, so the phone cannot reach it. Connect to Wi-Fi and start again.\n');
}

if (env.OPEN_BROWSER !== '0' && process.stdout.isTTY) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', startPage]]
    : process.platform === 'darwin' ? ['open', [startPage]] : ['xdg-open', [startPage]];
  try {
    const p = spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true });
    p.on('error', () => {});                                              // no browser to open: the address is printed below
    p.unref();
  } catch { /* same */ }
}
console.log(`Start page (opens by itself; otherwise copy it into a browser on this PC):\n  ${startPage}\n`);
console.log('Leave this window open while you use the glasses. Close it, or press Ctrl+C, to stop.\n');
