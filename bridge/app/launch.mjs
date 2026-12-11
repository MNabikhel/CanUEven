// Opens the app in its own window. This is what the start files in the project folder
// and "npm start" run.
//
// The window is drawn by Electron, which is fetched the first time (about 100 MB). If it
// can't be fetched or won't start on this computer, the same screen opens in the normal
// web browser instead, and this window keeps the bridge running.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 20 || (major === 20 && minor < 17)) {
  console.error(`This needs Node.js 20.17 or newer, and this computer has ${process.versions.node}.\nInstall the current LTS version from https://nodejs.org and start again.`);
  process.exit(1);
}

const here = path.dirname(fileURLToPath(import.meta.url));

async function inBrowser(why) {
  if (why) console.log(`${why}\nOpening the app in your web browser instead. It works the same way.\n`);
  await import('../start.mjs');
}

/** Is the program that draws the window already unpacked in node_modules? */
function programOnDisk() {
  try {
    const dir = path.join(here, '..', 'node_modules', 'electron');
    return fs.existsSync(path.join(dir, 'dist', fs.readFileSync(path.join(dir, 'path.txt'), 'utf8')));
  } catch { return false; }
}

function findWindowProgram() {
  if (process.env.APP_WINDOW === '0') return null;                        // the owner prefers the browser
  // The download is kept inside the project folder while it is unpacked, then removed.
  const cache = path.join(process.env.DATA_DIR || path.join(here, '..'), '.local', 'electron-cache');
  process.env.electron_config_cache = cache;
  const have = programOnDisk();
  console.log(have ? '  App window:  already here, nothing to download'
    : '  App window:  not here yet, fetching it into this folder (about 100 MB, one time)...');
  try { return createRequire(import.meta.url)('electron'); }              // fetches it only if it is missing
  catch { return ''; }
  finally { fs.rmSync(cache, { recursive: true, force: true }); }
}

/** Start the app and wait a moment: if it stops straight away, it can't run here. */
function openWindow(program) {
  const args = [path.join(here, '..')];
  if (process.platform === 'linux' && process.getuid?.() === 0) args.unshift('--no-sandbox');
  return new Promise((resolve) => {
    let child;
    try { child = spawn(program, args, { detached: true, stdio: 'ignore' }); } catch { return resolve(false); }
    const timer = setTimeout(() => { child.removeAllListeners(); child.unref(); resolve(true); }, 5000);
    child.once('error', () => { clearTimeout(timer); resolve(false); });
    child.once('exit', (code) => { clearTimeout(timer); resolve(code === 0); });   // 0: another copy is open and came to the front
  });
}

const program = findWindowProgram();
if (program === null) await inBrowser('');
else if (!program) await inBrowser("Couldn't fetch the program that draws the app's window (Electron).");
else {
  console.log('\nOpening CanUEven in its own window...');
  if (await openWindow(program)) {
    console.log('It is open. You can close this window; the app keeps running until you close its own window.');
    process.exit(0);
  }
  await inBrowser("The app's window couldn't open on this computer.");
}
