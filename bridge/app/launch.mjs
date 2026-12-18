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
// Before any of that: if a new version was downloaded from Settings, it is put in place
// here, and the launcher then runs again from the new files.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 20 || (major === 20 && minor < 17)) {
  console.error(`This needs Node.js 20.17 or newer, and this computer has ${process.versions.node}.\nInstall the current LTS version from https://nodejs.org and start again.`);
  process.exit(1);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const base = path.join(here, '..');

/** True when the port the bridge is about to use is taken on this computer. The port and
 *  address are read the way the bridge reads them: typed before starting, else the settings file. */
async function portTaken() {
  const { dataPaths, readSettings } = await import('../settings.mjs');
  const file = readSettings(dataPaths(base).settings);
  const port = Number((process.env.PORT ?? file.PORT) || 8787);
  const host = (process.env.HOST ?? file.HOST) || '0.0.0.0';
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

// A version that was downloaded and checked in Settings is waiting: put it in place now,
// while nothing of the app is loaded yet. If that fails, everything is put back.
if (process.env.CANUEVEN_UPDATED !== '1') {
  let done = { applied: false };
  const localDir = path.join(process.env.DATA_DIR || base, '.local');
  try {
    // Not while CanUEven is still running (closed only its browser tab, then started again):
    // its files would be replaced under it, and it would carry on as the old version. Whether
    // its port is taken is asked of this computer only, by trying to connect to it for a moment;
    // nothing is sent to whatever holds it. The waiting version stays for the next start.
    if (fs.existsSync(path.join(localDir, 'update', 'ready.json')) && await portTaken()) {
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
  if (done.error) {
    console.log(`  Update:      the downloaded version was not installed: ${done.error}.`);
    console.log(`${' '.repeat(15)}Nothing was changed. CanUEven starts as it was; Settings can download it again.`);
  }
}
const { dataPaths, readSettings } = await import('../settings.mjs');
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
