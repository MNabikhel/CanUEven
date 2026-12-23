// CanUEven opens in the web browser. It can open in a window of its own instead, which is
// drawn by a program called Electron. That program is not part of CanUEven until the owner
// switches the window on in Settings: before that nothing of it is downloaded, nothing of it
// is started (also where an earlier version left it in this folder), and nothing is said
// about it.
//
// Some computers, company ones above all, do not allow that download or do not let the
// program run. This file holds what the launcher needs to deal with that plainly: fetch
// it with one clear line if it fails, notice a download that got stuck, and remember that
// the window is not available here, so a blocked download is not tried again at every
// start. Nothing here tries another way around a block.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

/** The note that says "use the browser on this computer". It sits in the bridge folder, in plain sight. */
export const NOTE_NAME = 'window-not-available.txt';

/** Where the program that draws the window is, if it is already unpacked in this folder; otherwise ''. */
export function programPath(dir) {
  try {
    const program = path.join(dir, 'dist', fs.readFileSync(path.join(dir, 'path.txt'), 'utf8'));
    return fs.existsSync(program) ? program : '';
  } catch { return ''; }
}
export const programOnDisk = (dir) => Boolean(programPath(dir));

/** The parts that fetch the program (the "electron" package). They are left out of the app's
 *  parts until the window is switched on. */
export const partsHere = (dir) => fs.existsSync(path.join(dir, 'install.js'));

/** What the owner chose: '1' the window, '0' the web browser, '' never chose.
 *  OWN_WINDOW is what Settings writes. APP_WINDOW=0 is the earlier way to ask for the browser. */
export function windowChoice({ OWN_WINDOW, APP_WINDOW }) {
  if (OWN_WINDOW === '0' || APP_WINDOW === '0') return '0';
  return OWN_WINDOW === '1' ? '1' : '';
}

/** What the launcher does, from what the owner chose and what is on this computer.
 *    'browser'              the web browser: nothing is fetched, nothing of the window is started,
 *                           and nothing is said about it. Also when the owner never chose.
 *    'open'                 chosen, and the program is here
 *    'fetch'                chosen, and the program is not here yet
 *    'browser, remembered'  chosen, but it could not be used here: the web browser, with the reason */
export function windowPlan({ choice, noted, onDisk }) {
  if (choice !== '1') return 'browser';
  return noted ? 'browser, remembered' : onDisk ? 'open' : 'fetch';
}

/**
 * For the Settings screen: is the window in use from the next start, and if it could not be used, why.
 * tooOld is windowNodeProblem's answer: the start file then does not fetch the window and writes
 * no note (an update of Node.js is enough to try again), so it is said here while the box stays ticked.
 */
export function windowView({ choice, noted, onDisk, why = '', tooOld = '' }) {
  const plan = windowPlan({ choice, noted, onDisk });
  const problem = noted && choice !== '0' ? why || 'it could not be used on this computer'
    : plan === 'fetch' && tooOld ? `${tooOld}. Install the current LTS version of Node.js from https://nodejs.org, then start CanUEven again` : '';
  return { on: plan === 'open' || plan === 'fetch', here: onDisk, problem };
}

function sizeOf(folder) {
  let total = 0;
  try {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const full = path.join(folder, entry.name);
      total += entry.isDirectory() ? sizeOf(full) : fs.statSync(full).size;
    }
  } catch { /* not there (yet), or it changed while being read */ }
  return total;
}

/** The lowest version a range such as ">= 22.12.0" allows, as [major, minor, patch]; null if it says something else. */
function lowest(range) {
  const m = String(range ?? '').trim().match(/^>=\s*v?(\d+)(?:\.(\d+))?(?:\.(\d+))?$/);
  return m ? [Number(m[1]), Number(m[2] ?? 0), Number(m[3] ?? 0)] : null;
}
const before = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/**
 * Is this computer's Node.js new enough to fetch the window? The parts that fetch it
 * (electron and @electron/get) need a newer Node.js than the rest of CanUEven, and on an
 * older one they fail with a technical error about modules. What they need is read from
 * package-lock.json, which is there before the parts are; 22.12 if it cannot be read.
 * Returns '' when it is new enough, otherwise the reason in plain words.
 */
export function windowNodeProblem({ base, version = process.versions.node }) {
  let need = [22, 12, 0];
  try {
    const lock = JSON.parse(fs.readFileSync(path.join(base, 'package-lock.json'), 'utf8'));
    const found = ['node_modules/electron', 'node_modules/@electron/get'].map((name) => lowest(lock.packages?.[name]?.engines?.node));
    if (found.every(Boolean)) need = found.reduce((a, b) => (before(a, b) >= 0 ? a : b));
  } catch { /* not there or not readable: the fallback above */ }
  const have = String(version).match(/^v?(\d+)\.(\d+)\.(\d+)/)?.slice(1).map(Number) ?? [0, 0, 0];
  return before(have, need) >= 0 ? '' : `it needs Node.js ${need[0]}.${need[1]} or newer, and this computer has ${version}`;
}

/** The reason when the fetching parts could not run on this computer's Node.js. */
export const OLD_NODE = "this computer's Node.js is too old for it";

/** One plain line from what the download printed when it failed. */
export function plainReason(output) {
  const text = String(output ?? '');
  const refused = text.match(/Response code (\d{3})(?: \(([^)]*)\))?/);
  if (refused) return `the download was refused (${refused[1]}${refused[2] ? ` ${refused[2]}` : ''})`;
  if (/checksum/i.test(text)) return 'what arrived was not the program (most likely a page saying that it is blocked)';
  if (/ENOSPC/.test(text)) return 'the disk is full';
  if (/ERR_REQUIRE_ESM/.test(text)) return OLD_NODE;
  if (/EPERM|EACCES|operation not permitted|access is denied/i.test(text)) return 'this computer did not allow it to be saved or unpacked';
  if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENETUNREACH|EHOSTUNREACH|fetch failed|socket hang up|CERT_|certificate/i.test(text)) {
    return 'the download address could not be reached from this computer';
  }
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const line = lines.find((l) => /error/i.test(l) && !l.startsWith('at ')) || lines[0] || 'no reason was given';
  return line.replace(/^\w*Error(?: \[[A-Z0-9_]+\])?:\s*/, '').slice(0, 160);
}

// Reasons that go away by themselves or with a change the person makes: not remembered.
const passing = new Set(['the disk is full', OLD_NODE]);

/**
 * Fetch the program, in a process of its own. Resolves to { ok: true }, or to
 * { ok: false, why, lasting }: "lasting" is false only when trying again later makes sense
 * (a full disk, or a Node.js that is too old).
 *   dir      the "electron" folder among the app's parts
 *   local    the app's ".local" folder: the download stays inside the project while it arrives
 *   stuckMs  give up when nothing has arrived for this long
 */
export function fetchProgram({ dir, local, stuckMs = 60000, env = process.env, onProgress = () => {} }) {
  const cache = path.join(local, 'electron-cache'), temp = path.join(local, 'electron-tmp');
  return new Promise((resolve) => {
    let out = '', stuck = false, watch = null, child = null, settled = false;
    const done = (why) => {
      if (settled) return;
      settled = true;
      clearInterval(watch);
      // A virus scanner can still be reading what just arrived: a folder left behind only takes up room.
      for (const folder of [cache, temp]) {
        try { fs.rmSync(folder, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }); } catch { /* removed next time */ }
      }
      resolve(why ? { ok: false, why, lasting: !passing.has(why) } : { ok: true });
    };
    try {
      fs.mkdirSync(temp, { recursive: true });
      child = spawn(process.execPath, [path.join(dir, 'install.js')], {
        env: { ...env, electron_config_cache: cache, TMPDIR: temp, TEMP: temp, TMP: temp, ELECTRON_GET_NO_PROGRESS: '1' },
        stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
      });
    } catch (e) { return done(plainReason(e.message)); }
    const take = (chunk) => { if (out.length < 20000) out += chunk; };
    child.stdout.on('data', take);
    child.stderr.on('data', take);

    // The count shown is the download alone: unpacking it into "dist" afterwards takes several
    // times its size, and would run far past the size the person was told. Both count as
    // arriving, so a slow unpacking does not look stuck. A "dist" left from an earlier try is
    // where unpacking starts from.
    const dist = path.join(dir, 'dist');
    const fetched = () => sizeOf(cache) + sizeOf(temp);
    const unpackedAtStart = sizeOf(dist);
    let last = fetched() + unpackedAtStart, quietSince = performance.now();   // not Date.now: a clock that is set while this runs is not a stuck download
    watch = setInterval(() => {
      const got = fetched(), unpacked = sizeOf(dist), now = got + unpacked;
      if (now !== last) {
        last = now; quietSince = performance.now();
        if (unpacked === unpackedAtStart) onProgress(got);
        else onProgress(got, 'unpacking');
      }
      else if (performance.now() - quietSince > stuckMs) { stuck = true; child.kill(); }
    }, Math.min(2000, Math.max(50, stuckMs / 4)));

    child.on('error', (e) => done(plainReason(e.message)));
    child.on('exit', (code) => {
      if (stuck) return done('the download stopped arriving');
      if (code !== 0) return done(plainReason(out));
      done(programOnDisk(dir) ? '' : 'it did not arrive whole');
    });
  });
}

/** Write the note. It is for the person in front of the computer, and it is what stops further tries. */
export function rememberNoWindow(file, why, when = new Date()) {
  const day = when.toISOString().slice(0, 10);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, [
    'CanUEven opens in your web browser on this computer.',
    '',
    `Its own window could not be used here (${day}):`,
    `  ${why}`,
    '',
    'The window is drawn by a program called Electron. Many company computers do not',
    'allow it. Nothing is missing without it: the browser shows the same screens.',
    '',
    'While this file exists, CanUEven does not try to fetch or open the window again.',
    'To let it try again, tick the box for the window in Settings and save, or delete',
    'this file. Then start CanUEven again.',
    '',
  ].join('\n'));
}

export const noted = (file) => fs.existsSync(file);

/** The reason the note gives, with its day: "the download was refused (403 Forbidden), on 2026-12-17". */
export function noteReason(file) {
  try {
    const text = fs.readFileSync(file, 'utf8');
    const day = text.match(/\((\d{4}-\d{2}-\d{2})\):/)?.[1], why = text.match(/\):\r?\n\s+(.+)/)?.[1]?.trim();
    return why ? `${why}${day ? `, on ${day}` : ''}` : '';
  } catch { return ''; }
}

/** The owner asked for the window again: the next start tries once more. */
export function forgetNoWindow(file) { fs.rmSync(file, { force: true }); }
