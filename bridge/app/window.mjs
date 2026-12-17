// The app's own window is drawn by a program called Electron, fetched the first time.
// Some computers, company ones above all, do not allow that download or do not let the
// program run. This file holds what the launcher needs to deal with that plainly:
// fetch it with one clear line if it fails, notice a download that got stuck, and
// remember that the window is not available here, so a blocked download is not tried
// again at every start. Nothing here tries another way around a block.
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

/** What the launcher does, from what the owner chose and what is on this computer. */
export function windowPlan({ choice, noted, onDisk }) {
  if (choice === '0') return 'browser, chosen';
  if (noted) return 'browser, remembered';
  return onDisk ? 'open' : 'fetch';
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

/** One plain line from what the download printed when it failed. */
export function plainReason(output) {
  const text = String(output ?? '');
  const refused = text.match(/Response code (\d{3})(?: \(([^)]*)\))?/);
  if (refused) return `the download was refused (${refused[1]}${refused[2] ? ` ${refused[2]}` : ''})`;
  if (/checksum/i.test(text)) return 'what arrived was not the program (most likely a page saying that it is blocked)';
  if (/ENOSPC/.test(text)) return 'the disk is full';
  if (/EPERM|EACCES|operation not permitted|access is denied/i.test(text)) return 'this computer did not allow it to be saved or unpacked';
  if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENETUNREACH|EHOSTUNREACH|fetch failed|socket hang up|CERT_|certificate/i.test(text)) {
    return 'the download address could not be reached from this computer';
  }
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const line = lines.find((l) => /error/i.test(l) && !l.startsWith('at ')) || lines[0] || 'no reason was given';
  return line.replace(/^\w*Error:\s*/, '').slice(0, 160);
}

/**
 * Fetch the program, in a process of its own. Resolves to { ok: true }, or to
 * { ok: false, why, lasting }: "lasting" is false only when trying again later makes sense
 * by itself (a full disk).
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
      for (const folder of [cache, temp]) fs.rmSync(folder, { recursive: true, force: true });
      resolve(why ? { ok: false, why, lasting: why !== 'the disk is full' } : { ok: true });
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

    const arrived = () => sizeOf(cache) + sizeOf(temp) + sizeOf(path.join(dir, 'dist'));
    let last = arrived(), quietSince = Date.now();
    watch = setInterval(() => {
      const now = arrived();
      if (now !== last) { last = now; quietSince = Date.now(); onProgress(now); }
      else if (Date.now() - quietSince > stuckMs) { stuck = true; child.kill(); }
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
    'To let it try again, delete this file and start CanUEven.',
    '',
  ].join('\n'));
}

export const noted = (file) => fs.existsSync(file);
