// Gets everything running. The app's window runs this; "npm run browser" runs it in a
// terminal and shows the same screen in the web browser.
//
//   1. If LM Studio's server isn't running, open LM Studio and have it start that. That can take a minute
//      or more, so the bridge and the screen do not wait for it.
//   2. Start the bridge.
//   3. If no model is loaded yet, get LM Studio to load one, so the first question isn't slow: as soon as
//      the bridge is up, beside the speech model (when LM Studio had to be started, once it has started).
//   4. Show the app's screen (and, where no browser opens, the QR code for the phone in the terminal).
// With a cloud service chosen in the settings, steps 1 and 3 are skipped.
//
// Settings (in ".env", all optional): START_LM_STUDIO=0 skips step 1, LM_STUDIO_WINDOW=0
// starts LM Studio without its window, OPEN_BROWSER=0 skips the browser.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 20 || (major === 20 && minor < 17)) {
  console.error(`This needs Node.js 20.17 or newer, and this computer has ${process.versions.node}.\nInstall the current LTS version from https://nodejs.org and start again.`);
  process.exit(1);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const { dataPaths, loadSettings, serviceOf, withoutSecrets } = await import('./settings.mjs');
loadSettings(dataPaths(here).settings);
const { isLocalUrl, qrTerminal, openInBrowser, isLocalOnlyHost } = await import('./lib.mjs');
const { serverAnswers, startLmStudio, lmStudioState, onThisComputer, lookForWindow } = await import('./lmstudio.mjs');
const { printApart, firstStartNote } = await import('./app/print.mjs');
const { say } = await import('./app/say.mjs');

const env = process.env;
const inAppWindow = env.APP_WINDOW === '1';                               // started by the app, which shows the screen itself
const LLM_URL = (env.LLM_URL || 'http://127.0.0.1:1234/v1').replace(/\/$/, '');
const usesLmStudio = serviceOf(env) === 'lmstudio';

// The app's window tells this process when to stop.
process.parentPort?.on('message', (e) => { if (e.data?.type === 'quit') process.exit(0); });

// ---- 1. LM Studio's server ----------------------------------------------------------
let lmStarting = null;                                                    // the start under way, finished in step 3
if (usesLmStudio && isLocalUrl(LLM_URL) && !(await serverAnswers(LLM_URL))) {
  if (env.START_LM_STUDIO !== '0') {
    console.log(say({
      ready: "LM Studio's server isn't running. Asking LM Studio to start it...",
      unopened: 'LM Studio is installed but has not been opened yet. The app screen says what to do.',
      none: 'LM Studio was not found on this computer. The app screen shows the ways to get answers.',
      elsewhere: `The model server at ${LLM_URL} isn't answering yet. Start it on that computer; the app will notice by itself.`,
    }[onThisComputer(LLM_URL) ? lmStudioState() : 'elsewhere']));
    // Not awaited: lms can take a minute and a half, and meanwhile the person could not even
    // reach Settings to choose a cloud service instead.
    lmStarting = startLmStudio(LLM_URL);
    lmStarting.catch(() => {});
  } else {
    console.log(`The model server at ${LLM_URL} isn't answering yet. Start it; the app will notice by itself.`);
  }
}

// ---- 2. the bridge ------------------------------------------------------------------
console.log(say('Starting CanUEven...'));
const firstNote = firstStartNote({ platform: process.platform, localOnly: isLocalOnlyHost(env.HOST || '0.0.0.0'), firstTime: !fs.existsSync(dataPaths(here).token) });
if (firstNote) console.log(firstNote);
const { ready, loadModel, loadAtOnce, noteLmStart, showScreenWith } = await import('./server.mjs');
if (!inAppWindow) showScreenWith((url) => openInBrowser(url, env));
if (usesLmStudio && !lmStarting && onThisComputer(LLM_URL)) lookForWindow().catch(() => {});       // not awaited: lms can be slow
if (usesLmStudio && !lmStarting) loadAtOnce();                             // LM Studio is there: its model comes beside the speech model
const { health, startPage, targets, opened, firstLoad } = await ready;

// ---- 4. the screen (before the model has loaded: the screen shows that it is loading) ----
if (inAppWindow) process.parentPort?.postMessage({ type: 'ready', screen: startPage });
else if (!opened) {                                                       // with the browser open, the screen shows all this
  if (targets.length) {
    console.log('Scan this with the Even app (Even Hub tab, then Scan QR) to put the app on the glasses.');
    console.log(`It is for: ${targets[0].label}.${targets.length > 1 ? ' The app screen offers the other ways too.' : ''}\n`);
    console.log(qrTerminal(targets[0].url, { color: Boolean(process.stdout.isTTY) }));
    console.log('');
  } else if (isLocalOnlyHost(env.HOST || '0.0.0.0')) {
    // The bridge's own rule: listening to this computer only, no phone reaches it over Wi-Fi.
    console.log('CanUEven listens only to this computer (HOST in the settings file), so the phone cannot reach it over Wi-Fi. To use the phone, take the HOST line out of the settings file and start CanUEven again, or set up a way in from anywhere (see "From anywhere" in README.md).\n');
  } else if (health.workIq?.on) {
    // With Work IQ on, only an encrypted connection counts: Wi-Fi alone would not help.
    console.log('The phone needs an encrypted connection while Work IQ is on, and none is set up. See "From anywhere" in README.md; the app screen will show the code once there is one.\n');
  } else {
    console.log('This computer has no network connection, so the phone cannot reach it. Connect to Wi-Fi; the app screen will show the code.\n');
  }
  console.log('To open the app screen, copy the address next to "App screen" above into a browser on this computer.\n');
  console.log('Leave this window open while you use the glasses. Close it, or press Ctrl+C, to stop.\n');
}
// From here on a window that stands still must not hold up the answers (app/print.mjs).
if (!inAppWindow && process.stdout.isTTY) printApart(withoutSecrets(env), { streams: [process.stdout, process.stderr].filter((s) => s.isTTY) });

// ---- 3. a loaded model --------------------------------------------------------------
if (lmStarting) {
  // When LM Studio has started its server, get the model into memory (nothing happens if it is there already).
  lmStarting.then(async (r) => {
    if (r.running) console.log(say("LM Studio's server is running."));
    else if (!r.missing) console.log(`${r.why}\n${say('The app will notice by itself when the server is on.')}`);
    if (!r.running) return noteLmStart(r.why);                            // for the app's screen
    if (serviceOf(env) !== 'lmstudio') return;                            // a cloud service was chosen meanwhile
    console.log(say('Getting LM Studio to load the model. This can take a minute...'));
    try { await loadModel(); console.log(`${say('The model is loaded.')}\n`); }
    catch (e) { console.log(`That didn't work: ${e.message}\nLoad a model in LM Studio yourself; the bridge will use it.\n`); }
  }).catch(() => {});
} else if (usesLmStudio && health.llm.ok && health.llm.loaded !== true) {
  console.log(`Getting LM Studio to load "${health.llm.model}". This can take a minute...`);
  try { await (firstLoad ?? loadModel()); console.log(`${say('The model is loaded.')}\n`); }
  catch (e) { console.log(`That didn't work: ${e.message}\nLoad a model in LM Studio yourself; the bridge will use it.\n`); }
}
