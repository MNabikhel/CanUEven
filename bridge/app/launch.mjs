// Starts CanUEven. This is what the start files in the project folder and "npm start" run.
//
// CanUEven opens in the web browser, and this window keeps it running. Nothing more is
// downloaded for that, and nothing is said about windows.
//
// With "a window of its own" switched on in Settings, it opens in that window instead. The
// window is drawn by Electron, which is fetched the first time (about 100 MB). If this
// computer does not allow that program (many company computers don't), the web browser is
// used after all, and that is remembered in a note in the bridge folder, so a blocked
// download is not tried again at every start. Nothing here tries a way around a block.
// Where the window was in use before it became a choice, it stays in use.
//
// Before any of that:
//   * if a new version was downloaded from Settings, it is put in place here, and the
//     launcher then runs again from the new files
//   * parts that are damaged are fetched again (parts.mjs)
//   * if another program holds CanUEven's usual port, CanUEven moves to the next free one
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import util from 'node:util';   // not { parseEnv }: before Node.js 20.12 that import fails, ahead of the sentence below

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 20 || (major === 20 && minor < 17)) {
  console.error(`This needs Node.js 20.17 or newer, and this computer has ${process.versions.node}.\nInstall the current LTS version from https://nodejs.org and start again.`);
  process.exit(1);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const base = path.join(here, '..');

const USUAL_PORT = 8787, LAST_PORT = 8807;
const ASK_TIMES = 5;                                                      // of 4 seconds each: a CanUEven that is just loading its speech model answers late
const dataDir = process.env.DATA_DIR || base, localDir = path.join(dataDir, '.local');
/** A setting the way the bridge reads it: typed before starting, else from the settings file.
 *  Not through settings.mjs: that needs a part (node_modules), which may be damaged here. Like
 *  there (lib.mjs, asText), a file that Windows saved as UTF-16 means the same. */
let settingsHeld = false;                                                 // there, and could not be opened: nothing may be decided from it
function setting(name) {
  if (process.env[name] !== undefined) return process.env[name];
  try {
    const bytes = fs.readFileSync(process.env.SETTINGS_FILE || path.join(dataDir, '.env'));
    return util.parseEnv(bytes.toString(bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf16le' : 'utf8').replace(/^\uFEFF/, ''))[name];
  } catch (e) { if (e.code !== 'ENOENT') settingsHeld = true; return undefined; }
}

/** True when the port the bridge is about to use (or the one given) is taken on this computer. */
async function portTaken(port = Number(setting('PORT') || USUAL_PORT)) {
  const host = setting('HOST') || '0.0.0.0';
  if (!Number.isInteger(port) || port < 1 || port > 65535) return false;   // not a port number: the bridge says what is wrong itself
  const net = await import('node:net');
  // Asked by connecting, never by listening: a listen on all addresses would make the
  // firewall ask about Node.js, which the window never needs. Bound to all addresses, the
  // bridge also answers on this computer's own address.
  const target = (host === '0.0.0.0' || host === '::') ? '127.0.0.1' : host;
  return new Promise((resolve) => {
    const s = net.connect({ port, host: target });
    const done = (taken) => { s.destroy(); resolve(taken); };
    s.setTimeout(1000, () => done(false));   // no answer in time (a refusal can be slow on Windows): taken as free
    s.once('connect', () => done(true));
    s.once('error', () => done(false));      // refused, or an address that is not here: the bridge says it itself
  });
}

/** An install was cut off, so some files are new and some old: that is finished also while the
 *  port is taken, unless it is CanUEven itself that holds it. */
async function otherThanCutOff() {
  try {
    if (JSON.parse(fs.readFileSync(path.join(localDir, 'previous', 'previous.json'), 'utf8')).finished !== false) return false;
    const { runningCopyAnswers } = await import('./again.mjs');
    return !(await runningCopyAnswers(localDir, Number(setting('PORT') || USUAL_PORT), 'here'));
  } catch { return false; }
}

// A version that was downloaded and checked in Settings is waiting: put it in place now,
// while nothing of the app is loaded yet. If that fails, everything is put back.
if (process.env.CANUEVEN_UPDATED !== '1') {
  let done = { applied: false };
  try {
    // Not while CanUEven is still running (closed only its browser tab, then started again):
    // its files would be replaced under it, and it would carry on as the old version. Whether
    // its port is taken is asked of this computer only, by trying to connect to it for a moment;
    // nothing is sent to whatever holds it. The waiting version stays for the next start.
    if (fs.existsSync(path.join(localDir, 'update', 'ready.json')) && await portTaken() && !(await otherThanCutOff())) {
      console.log('  Update:      a new version is waiting. It is installed at the next start when CanUEven\'s port is free: close CanUEven if it is running (its start window too), then start it again.');
    } else {
      const { applyStaged } = await import('../update.mjs');
      done = applyStaged({ projectDir: path.join(base, '..'), localDir });
    }
  } catch (e) { done = { applied: false, error: e.message }; }
  if (done.applied) {
    console.log(`  Update:      version ${done.version} is installed (this was ${done.from}). Settings, keys, apps and models are as they were.`);
    const again = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { stdio: 'inherit', env: { ...process.env, CANUEVEN_UPDATED: '1' } });
    process.exit(again.status ?? 1);
  }
  if (done.half) {                                 // some files are new and some old: that is not started
    console.log(`  Update:      version ${done.version} is only partly installed: ${done.error}.`);
    console.log(`${' '.repeat(15)}CanUEven is not started like this. Close other programs that may use its folder`);
    console.log(`${' '.repeat(15)}(if the disk is full, free some space), then start CanUEven again.`);
    console.log(`${' '.repeat(15)}If this comes again: download CanUEven's ZIP from its project page and unzip it`);
    console.log(`${' '.repeat(15)}next to this folder, not over it. docs/guide.md says which of your things to`);
    console.log(`${' '.repeat(15)}copy across, under "Coming from a version before 0.4.0". Keep this folder`);
    console.log(`${' '.repeat(15)}until the new one works.`);
    process.exit(1);
  }
  if (done.error) {
    console.log(`  Update:      the downloaded version was not installed: ${done.error}.`);
    console.log(`${' '.repeat(15)}Nothing was changed. CanUEven starts as it was; Settings can download it again.`);
  }
}

/** Is it CanUEven itself that holds its port? Asked through its data folder (again.mjs), and with
 *  patience: what follows a "no" (another port for good, other parts) must not hit a running copy. */
let itself = false;
async function running() {
  const { runningCopyAnswers } = await import('./again.mjs');
  for (let i = 0; i < ASK_TIMES && !itself && await portTaken(); i++) {   // free meanwhile: it was just closing
    if (i === 1) console.log("  Address:     CanUEven's port is in use. Looking whether that is CanUEven itself (some seconds)...");
    itself = await runningCopyAnswers(localDir, Number(setting('PORT') || USUAL_PORT), 'here');
  }
  return itself;
}

// Parts that are damaged stop everything below, so they are looked at first. A fault in the
// look itself stops nothing.
try {
  const { lookAfterParts } = await import('./parts.mjs');
  await lookAfterParts({ base, running });
} catch { /* the start goes on */ }

const { dataPaths, readSettings, saveSettings } = await import('../settings.mjs');

// Another program holds the usual port: take the next free one and keep it, so the phone's
// code changes once and not at every start. Not when a port was chosen (from then on this one
// is), nor with an address of the person's own that leads to the usual one. Where it does not
// work out, the bridge says what is wrong.
if (process.env.PORT === undefined && !setting('PORT') && !setting('REMOTE_URL') && !settingsHeld && await portTaken() && !(await running()) && await portTaken()) {   // asked once more: one that was just closing is gone by now
  let port = USUAL_PORT + 1;
  while (port <= LAST_PORT && await portTaken(port)) port++;
  try {
    if (port <= LAST_PORT) {
      saveSettings(dataPaths(base).settings, { PORT: String(port) });
      console.log([
        `  Address:     Another program on this computer is using port ${USUAL_PORT}, so CanUEven uses ${port} from now on.`,
        'If CanUEven is still open in another window, close that one.',
        'If a phone was connected before, scan the new code on Home.',
        `On a company computer, the number IT needs to allow is now ${port}.`,
      ].join(`\n${' '.repeat(15)}`));
    }
  } catch { /* the settings file cannot be written */ }
}

const { NOTE_NAME, programPath, programOnDisk, partsHere, windowChoice, windowPlan, windowNodeProblem, OLD_NODE, fetchProgram, rememberNoWindow, noted } = await import('./window.mjs');
const paths = dataPaths(base);
const note = path.join(paths.dir, NOTE_NAME);
const electronDir = path.join(base, 'node_modules', 'electron');
const fromProject = path.relative(path.join(base, '..'), note);
const noteShown = fromProject.startsWith('..') ? note : fromProject;   // "bridge/window-not-available.txt", unless the data is kept elsewhere
const gap = ' '.repeat(15);

async function inBrowser(lines = []) {
  for (const line of lines) console.log(line);
  if (lines.length) console.log('');
  await import('../start.mjs');
}

/** The window is not available here: say so once, remember it, and carry on in the browser. */
async function withoutWindow(headline, why, lasting = true, advice = []) {
  if (lasting) { try { rememberNoWindow(note, why); } catch { lasting = false; } }
  await inBrowser([
    `  App window:  ${headline}: ${why}.`,
    ...advice,
    ...(lasting ? [
      `${gap}Many company computers do not allow this program (Electron). Nothing is missing`,
      `${gap}without it: CanUEven opens in your web browser instead and works the same way.`,
      `${gap}It will not be tried again here, unless you tick the box for it in Settings again.`,
    ] : [`${gap}CanUEven opens in your web browser this time. It works the same way.`]),
  ]);
}

/** Start the app and wait a moment: if it stops straight away, it can't run here. */
function openWindow(program) {
  const args = [base];
  if (process.platform === 'linux' && process.getuid?.() === 0) args.unshift('--no-sandbox');
  return new Promise((resolve) => {
    let child;
    try { child = spawn(program, args, { detached: true, stdio: 'ignore' }); } catch { return resolve(false); }
    const timer = setTimeout(() => { child.removeAllListeners(); child.unref(); resolve(true); }, 5000);
    child.once('error', () => { clearTimeout(timer); resolve(false); });
    child.once('exit', (code) => { clearTimeout(timer); resolve(code === 0); });   // 0: another copy is open and came to the front
  });
}

// The owner's choice: typed before starting, or kept in the settings file by the Settings screen.
const saved = readSettings(paths.settings);
const choice = windowChoice({ OWN_WINDOW: process.env.OWN_WINDOW ?? saved.OWN_WINDOW, APP_WINDOW: process.env.APP_WINDOW ?? saved.APP_WINDOW });
const plan = windowPlan({ choice, noted: noted(note), onDisk: programOnDisk(electronDir) });

if (plan === 'browser') await inBrowser();
else if (plan === 'browser, remembered') {
  await inBrowser([
    '  App window:  switched on in Settings, but it could not be used on this computer, so',
    `${gap}CanUEven opens in your web browser. Nothing is fetched for it. Settings says why.`,
  ]);
} else {
  let fetched = { ok: true };
  // The parts that fetch the window need a newer Node.js than the rest of CanUEven. Say so
  // before downloading anything, and do not remember it: after an update of Node.js the
  // next start tries again.
  const tooOld = plan === 'fetch' ? windowNodeProblem({ base }) : '';
  if (tooOld) fetched = { ok: false, why: tooOld, lasting: false };
  else if (plan === 'fetch') {
    // Switched on in Settings: first the parts that do the fetching, then the program itself.
    if (!partsHere(electronDir)) {
      console.log('  App window:  switched on in Settings. Fetching its parts into this folder (one time)...\n');
      const { npmInstall } = await import('../update.mjs');
      if (!npmInstall(base, { withWindow: true }) || !partsHere(electronDir)) fetched = { ok: false, why: 'its parts could not be downloaded', lasting: true };
      console.log('');
    }
    if (fetched.ok) {
      console.log('  App window:  fetching it into this folder (about 100 MB, one time)...');
      const live = Boolean(process.stdout.isTTY);
      fetched = await fetchProgram({
        dir: electronDir, local: paths.local,
        onProgress: (bytes, stage) => {
          if (!live) return;
          // padded so it covers the longer "MB so far" line it replaces
          process.stdout.write(stage === 'unpacking' ? `\r${gap}unpacking...       ` : `\r${gap}${Math.round(bytes / 1e6)} MB so far `);
        },
      });
      if (live) process.stdout.write(`\r${' '.repeat(40)}\r`);
    }
  }

  if (!fetched.ok) {
    const newerNode = tooOld || fetched.why === OLD_NODE
      ? [`${gap}For the window, install the current LTS version of Node.js from https://nodejs.org,`, `${gap}then start CanUEven again.`] : [];
    await withoutWindow('could not be fetched', fetched.why, fetched.lasting, newerNode);
  } else {
    const program = programPath(electronDir);
    console.log('\nOpening CanUEven in its own window...');
    if (program && await openWindow(program)) {
      console.log('It is open. You can close this window; the app keeps running until you close its own window.');
      process.exit(0);
    }
    await withoutWindow('could not be opened', 'the program is here, but this computer did not let it start');
  }
}
