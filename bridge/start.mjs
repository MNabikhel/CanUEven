// Gets everything running. The app's window runs this; "npm run browser" runs it in a
// terminal and shows the same screen in the web browser.
//
//   1. If LM Studio's server isn't running, ask LM Studio to start it.
//   2. Start the bridge.
//   3. If no model is loaded yet, get LM Studio to load one, so the first question isn't slow.
//   4. Show the app's screen (and, in a terminal, the QR code for the phone).
// With a cloud service chosen in the settings, steps 1 and 3 are skipped.
//
// Settings (in ".env", all optional): START_LM_STUDIO=0 skips step 1, OPEN_BROWSER=0 skips the browser.
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 20 || (major === 20 && minor < 17)) {
  console.error(`This needs Node.js 20.17 or newer, and this computer has ${process.versions.node}.\nInstall the current LTS version from https://nodejs.org and start again.`);
  process.exit(1);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const { dataPaths, loadSettings, serviceOf } = await import('./settings.mjs');
loadSettings(dataPaths(here).settings);
const { isLocalUrl, qrTerminal } = await import('./lib.mjs');
const { serverAnswers, startLmStudio } = await import('./lmstudio.mjs');

const env = process.env;
const inAppWindow = env.APP_WINDOW === '1';                               // started by the app, which shows the screen itself
const LLM_URL = (env.LLM_URL || 'http://127.0.0.1:1234/v1').replace(/\/$/, '');
const usesLmStudio = serviceOf(env) === 'lmstudio';

// The app's window tells this process when to stop.
process.parentPort?.on('message', (e) => { if (e.data?.type === 'quit') process.exit(0); });

// ---- 1. LM Studio's server ----------------------------------------------------------
let lmWhy = '';                                                           // why it could not be started, for the app's screen
if (usesLmStudio && isLocalUrl(LLM_URL) && !(await serverAnswers(LLM_URL))) {
  if (env.START_LM_STUDIO !== '0') {
    console.log("LM Studio's server isn't running. Asking LM Studio to start it...");
    const r = await startLmStudio(LLM_URL);
    console.log(r.running ? "LM Studio's server is running." : `${r.why}\nThe app will notice by itself when the server is on.`);
    if (!r.running) lmWhy = r.why;
  } else {
    console.log(`The model server at ${LLM_URL} isn't answering yet. Start it; the app will notice by itself.`);
  }
}

// ---- 2. the bridge ------------------------------------------------------------------
console.log('Starting the bridge and speech-to-text...');
const { ready, loadModel, noteLmStart } = await import('./server.mjs');
if (lmWhy) noteLmStart(lmWhy);
const { health, startPage, targets } = await ready;

// ---- 4. the screen (before the model has loaded: the screen shows that it is loading) ----
if (inAppWindow) process.parentPort?.postMessage({ type: 'ready', screen: startPage });
else {
  if (targets.length) {
    console.log('Scan this with the Even app (Even Hub tab, then Scan QR) to put the app on the glasses.');
    console.log(`It is for: ${targets[0].label}.${targets.length > 1 ? ' The app screen offers the other ways too.' : ''}\n`);
    console.log(qrTerminal(targets[0].url, { color: Boolean(process.stdout.isTTY) }));
    console.log('');
  } else {
    console.log('This computer has no network connection, so the phone cannot reach it. Connect to Wi-Fi; the app screen will show the code.\n');
  }
  if (env.OPEN_BROWSER !== '0' && process.stdout.isTTY) {
    const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', startPage]]
      : process.platform === 'darwin' ? ['open', [startPage]] : ['xdg-open', [startPage]];
    try {
      const p = spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true });
      p.on('error', () => {});                                            // no browser to open: the address is printed below
      p.unref();
    } catch { /* same */ }
  }
  console.log(`The app screen (opens by itself; otherwise copy it into a browser on this computer):\n  ${startPage}\n`);
  console.log('Leave this window open while you use the glasses. Close it, or press Ctrl+C, to stop.\n');
}

// ---- 3. a loaded model --------------------------------------------------------------
if (usesLmStudio && health.llm.ok && health.llm.loaded !== true) {
  console.log(`Getting LM Studio to load "${health.llm.model}". This can take a minute...`);
  try { await loadModel(); console.log('The model is loaded.\n'); }
  catch (e) { console.log(`That didn't work: ${e.message}\nLoad a model in LM Studio yourself; the bridge will use it.\n`); }
}
