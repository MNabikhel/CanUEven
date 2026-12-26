// GitHub's own program for Copilot (the package @microsoft/copilot-sdk): about 110 MB to download, up to 300 MB on the disk.
// It is no part of CanUEven's parts. It is fetched when a person presses the button for it, and never otherwise.
//
//   * Which version, and the check sum of every file that is downloaded, stand in app/copilot/package-lock.json. npm
//     refuses what does not match. No script of a package is run.
//   * It is put together in a folder of its own and takes its place (.local/copilot) only when it is whole.
//   * Every file's size is noted then, and compared before the program is started (as app/parts.mjs does).
//   * A block on a company computer is said, and not worked around.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { AT_ONCE, codeFrom, endAll } from './app/fetch-parts.mjs';
import { compareParts, listParts } from './app/parts.mjs';
import { withoutSecrets } from './settings.mjs';

const LISTS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'app', 'copilot');
export const PART_MB = { download: 110, disk: 300 };
const windows = process.platform === 'win32';

/** What GitHub's program needs. An older Node.js is said before anything is downloaded. */
export const nodeFits = (version = process.versions.node) => { const [a, b] = version.split('.').map(Number); return a > 22 || (a === 22 && b >= 12) || (a === 20 && b >= 19); };
export const NODE_OLD = (version = process.versions.node) => `GitHub Copilot needs a newer Node.js than the one on this computer (${version}). Get the version marked LTS at nodejs.org, install it, and start CanUEven again.`;

const NOT_HERE = "GitHub's program for Copilot is not on this computer yet. Open Settings on the computer and choose GitHub Copilot to get it.";
const OLD = "This version of CanUEven needs a newer copy of GitHub's program for Copilot. Open Settings on the computer and choose GitHub Copilot to get it.";
const DAMAGED = "GitHub's program for Copilot is damaged. Open Settings on the computer and choose GitHub Copilot to get it again.";
export const TAKEN = "GitHub's program for Copilot was stopped or taken away, which a security tool can do. CanUEven does not try to get around that. On a company computer, ask IT, or choose something else in Settings.";

const FULL = 'The disk is full. Free about 1 GB, then try again.';
const OFFLINE = 'This computer could not find the internet. Connect to Wi-Fi, then try again. On a company computer, ask IT to allow registry.npmjs.org.';
const CUT = 'The download was cut off. Try again. On a company computer, ask IT to allow registry.npmjs.org.';
const REFUSED = 'The network refused the download, and CanUEven does not try to get around that. On a company computer, ask IT to allow registry.npmjs.org.';
const CHANGED = "What arrived was not GitHub's program, so it was not used. A hotel or company network can do this. Open any website in your browser and sign in if it asks, then try again.";
const NOT_SAVED = 'CanUEven may not save in its folder, or another program holds a file there. Wait a minute, then try again.';
const REASONS = {
  ENOSPC: FULL, EDQUOT: FULL, ENOTFOUND: OFFLINE, EAI_AGAIN: OFFLINE, EINTEGRITY: CHANGED, EJSONPARSE: CHANGED,
  ECONNREFUSED: CUT, ECONNRESET: CUT, ETIMEDOUT: CUT, ERR_SOCKET_TIMEOUT: CUT, ENETUNREACH: CUT, EHOSTUNREACH: CUT,
  E401: REFUSED, E403: REFUSED, E407: REFUSED, E451: REFUSED, EACCES: NOT_SAVED, EROFS: NOT_SAVED, EPERM: NOT_SAVED, EBUSY: NOT_SAVED,
};
/** npm's short code for a failure, in plain words. */
export const partReason = (code) => REASONS[code] ?? (/CERT|SELF_SIGNED|UNABLE_TO_VERIFY/.test(code)
  ? 'A security check on this network stands in between, so the download was not used. CanUEven does not try to get around that. On a company computer, ask IT to let registry.npmjs.org through unchanged.'
  : `The download did not finish. Check the internet connection, then try again.${/^[A-Z]/.test(code) ? ` (code ${code})` : ''}`);

const place = (local) => path.join(local, 'copilot');
const lockSum = () => crypto.createHash('sha256').update(fs.readFileSync(path.join(LISTS, 'package-lock.json'), 'utf8').replaceAll('\r', '')).digest('hex');
const names = (dir) => { try { return fs.readdirSync(dir); } catch { return []; } };
const remove = (dir) => fs.promises.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
const alive = (pid) => { try { return Boolean(process.kill(pid, 0)); } catch (e) { return e.code === 'EPERM'; } };
async function sizeOf(dir) {
  let sum = 0;
  for (const e of await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    if (e.isDirectory()) sum += await sizeOf(path.join(dir, e.name));
    else if (e.isFile()) sum += (await fs.promises.stat(path.join(dir, e.name)).catch(() => null))?.size ?? 0;
  }
  return sum;
}

/** What a download or a run that was cut off left behind, by a CanUEven that has ended: a run's folder holds the account's name. */
export async function tidyPart(local) {
  for (const name of names(local)) { const by = Number(name.match(/^copilot-(?:new|run)-(\d+)/)?.[1]); if (by && by !== process.pid && !alive(by)) await remove(path.join(local, name)).catch(() => {}); }
  if (!busy) await remove(path.join(local, 'copilot-cache')).catch(() => {});
}

/** The folder with the program for this computer. Linux has two kinds, and npm brings the one that fits. */
const forHere = () => [`${process.platform}-${process.arch}`, ...(process.platform === 'linux' ? [`linuxmusl-${process.arch}`] : [])];
export const programIn = (modules, platform = process.platform, kinds = forHere()) => {
  for (const kind of kinds) {
    const file = path.join(modules, '@microsoft', `copilot-sdk-${kind}`, 'prebuilds', kind, platform === 'win32' ? 'copilot-runtime.exe' : 'copilot-runtime');
    if (fs.existsSync(file)) return file;
  }
  return '';
};

/** Is it here? { state: 'here' | 'none' | 'old' }. Looks at the note only, so a screen may ask often. */
function noted(local) {
  try {
    const list = JSON.parse(fs.readFileSync(path.join(place(local), 'files.json'), 'utf8'));
    return { state: list.lock === lockSum() && list.computer === `${process.platform}-${process.arch}` ? 'here' : 'old', list };
  } catch { return { state: 'none' }; }
}

/** The program and the library that talks to it, after every file was compared: { sdk, program }, or a sentence a person can act on. */
export async function loadPart(local) {
  if (!nodeFits()) throw new Error(NODE_OLD());
  const { state, list } = noted(local), modules = path.join(place(local), 'node_modules');
  if (state !== 'here') throw Object.assign(new Error(state === 'old' ? OLD : problem === TAKEN ? TAKEN : NOT_HERE), { code: 'part' });
  const { damaged, gone } = compareParts(modules, list, { mostMs: 2000 }), program = programIn(modules);
  const whole = fs.existsSync(path.join(modules, '@microsoft', 'copilot-sdk', 'package.json'));
  if (whole && (gone.length || !program)) { spoil(local); problem = TAKEN; }   // Settings says it, and offers to get it again once it is allowed
  if (whole && (gone.length || !program)) throw Object.assign(new Error(TAKEN), { code: 'part' });
  if (!whole || damaged.length) { spoil(local); throw Object.assign(new Error(DAMAGED), { code: 'part' }); }
  try { return { sdk: await import(pathToFileURL(path.join(modules, '@microsoft', 'copilot-sdk', 'dist', 'index.js')).href), program }; }
  catch { spoil(local); throw Object.assign(new Error(DAMAGED), { code: 'part' }); }
}
/** Damaged: the note goes, so that Settings offers to get it again. */
const spoil = (local) => { try { fs.rmSync(path.join(place(local), 'files.json'), { force: true }); } catch { /* it is found again the next time */ } };

let busy = null;                                                          // { child, stopped, mb, done }
let problem = '';
/** For the screen Settings. mb: so far. */
export function partView(local) {
  return { state: busy ? 'busy' : noted(local).state, mb: busy ? Math.round(busy.mb) : 0, problem, download: PART_MB.download, disk: PART_MB.disk, ...(nodeFits() ? {} : { node: NODE_OLD() }) };
}

/** Fetches it. Answers once it is there or could not be fetched, never throws: partView says which. */
export function fetchPart(local, seams = {}) {
  if (busy) return busy.done;
  if (!nodeFits() || noted(local).state === 'here') return Promise.resolve();
  problem = '';
  const mine = busy = { child: null, stopped: false, mb: 0, done: null };
  mine.done = fetchNow(local, mine, seams).then((code) => { if (code && !mine.stopped) problem = partReason(code); }).finally(() => { busy = null; });
  return mine.done;
}
export function stopFetch() { if (busy) { busy.stopped = true; endAll(busy.child); } }

/** '' when all went well, else a code. */
async function fetchNow(local, mine, { npm = 'npm' }) {
  const fresh = path.join(local, `copilot-new-${process.pid}`), cache = path.join(local, 'copilot-cache'), modules = path.join(fresh, 'node_modules');
  let watching = null;
  try {
    await tidyPart(local);
    await remove(fresh);
    fs.mkdirSync(fresh, { recursive: true });
    for (const name of ['package.json', 'package-lock.json']) fs.copyFileSync(path.join(LISTS, name), path.join(fresh, name));
    if (mine.stopped) return 'stopped';
    // The arguments hold nothing that a person typed, and no folder: on Windows npm runs through a shell
    const args = ['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--no-update-notifier', AT_ONCE, '--fetch-retries=3', '--fetch-retry-mintimeout=1000', '--fetch-retry-maxtimeout=8000'];
    const env = { ...withoutSecrets(), npm_config_cache: cache }, how = { cwd: fresh, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true };
    const child = mine.child = windows ? spawn(`${npm} ${args.join(' ')}`, { ...how, shell: true }) : spawn(npm, args, how);
    let text = '';
    for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', (t) => { text = (text + t).slice(-200000); });
    const ended = new Promise((r) => { child.once('error', (e) => r(e.code || '?')); child.once('close', (code) => r(code === 0 ? '' : '?')); });
    watching = setInterval(async () => { mine.mb = Math.max(mine.mb, await sizeOf(cache) / 1e6); }, 1000);
    const failed = await ended, code = codeFrom(text);
    if (mine.stopped) return 'stopped';
    if (failed || code === 'ENOSPC') return failed === 'ENOENT' ? 'ENPM' : code || failed;
    const program = programIn(modules);
    if (!program) return 'ETAKEN';
    if (!windows) fs.chmodSync(program, 0o755);
    fs.writeFileSync(path.join(fresh, 'files.json'), JSON.stringify({ lock: lockSum(), computer: `${process.platform}-${process.arch}`, ...listParts(modules) }));
    await seat(fresh, place(local));
    await remove(cache).catch(() => {});                                  // npm's copies only take up room now
    return '';
  } catch (e) { return e.code || '?'; } finally {
    clearInterval(watching);
    await remove(fresh).catch(() => {});
    if (mine.stopped || problem === FULL) await remove(cache).catch(() => {});
  }
}
REASONS.ETAKEN = TAKEN;
REASONS.ENPM = 'The program that downloads parts (npm, which comes with Node.js) was not found. Get Node.js again at nodejs.org, then start CanUEven again.';
/** The new one takes the place of the old. A virus scanner may still be reading the new files. */
async function seat(fresh, to) {
  await remove(to);
  for (let tries = 0; ; tries++) {
    try { return fs.renameSync(fresh, to); } catch (e) { if (tries >= 20 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; await new Promise((r) => setTimeout(r, 500)); }
  }
}

/** Takes it off the computer again, with everything it left here. */
export async function removePart(local) {
  stopFetch();
  problem = '';
  for (const name of names(local)) if (/^copilot(?:-(?:new|run|cache)\b.*)?$/.test(name)) await remove(path.join(local, name)).catch(() => {});
}
