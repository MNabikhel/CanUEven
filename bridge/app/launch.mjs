// Opens the app in its own window. This is what the start files in the project folder
// and "npm start" run.
//
// The window is drawn by Electron, which is fetched the first time (about 100 MB). If
// this computer does not allow that program (many company computers don't), the same
// screen opens in the normal web browser instead, and this window keeps the bridge
// running. That is then remembered in a note in the bridge folder, so a blocked
// download is not tried again at every start. Nothing here tries a way around a block.
//
// Before any of that: if a new version was downloaded from Settings, it is put in place
// here, and the launcher then runs again from the new files.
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

// A version that was downloaded and checked in Settings is waiting: put it in place now,
// while nothing of the app is loaded yet. If that fails, everything is put back.
if (process.env.CANUEVEN_UPDATED !== '1') {
  let done = { applied: false };
  try {
    const { applyStaged } = await import('../update.mjs');
    done = applyStaged({ projectDir: path.join(base, '..'), localDir: path.join(process.env.DATA_DIR || base, '.local') });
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
const { NOTE_NAME, programPath, programOnDisk, windowPlan, fetchProgram, rememberNoWindow, noted } = await import('./window.mjs');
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
async function withoutWindow(headline, why, lasting = true) {
  if (lasting) { try { rememberNoWindow(note, why); } catch { lasting = false; } }
  await inBrowser([
    `  App window:  ${headline}: ${why}.`,
    ...(lasting ? [
      `${gap}Many company computers do not allow this program (Electron). Nothing is missing`,
      `${gap}without it: CanUEven opens in your web browser instead and works the same way.`,
      `${gap}It will not be tried again here. To let it try, delete ${noteShown}.`,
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

// APP_WINDOW=0, typed before starting or kept in the settings file, means: always the browser.
const choice = process.env.APP_WINDOW ?? readSettings(paths.settings).APP_WINDOW;
const plan = windowPlan({ choice, noted: noted(note), onDisk: programOnDisk(electronDir) });

if (plan === 'browser, chosen') await inBrowser();
else if (plan === 'browser, remembered') {
  await inBrowser([
    '  App window:  not available on this computer, so CanUEven opens in your web browser.',
    `${gap}Nothing is fetched for it. To let it try the window again, delete ${noteShown}.`,
  ]);
} else {
  let fetched = { ok: true };
  if (plan === 'fetch') {
    console.log('  App window:  not here yet, fetching it into this folder (about 100 MB, one time)...');
    const live = Boolean(process.stdout.isTTY);
    fetched = await fetchProgram({
      dir: electronDir, local: paths.local,
      onProgress: (bytes) => { if (live) process.stdout.write(`\r${gap}${Math.round(bytes / 1e6)} MB so far `); },
    });
    if (live) process.stdout.write(`\r${' '.repeat(40)}\r`);
  } else console.log('  App window:  already here, nothing to download');

  if (!fetched.ok) await withoutWindow('could not be fetched', fetched.why, fetched.lasting);
  else {
    const program = programPath(electronDir);
    console.log('\nOpening CanUEven in its own window...');
    if (program && await openWindow(program)) {
      console.log('It is open. You can close this window; the app keeps running until you close its own window.');
      process.exit(0);
    }
    await withoutWindow('could not be opened', 'the program is here, but this computer did not let it start');
  }
}
