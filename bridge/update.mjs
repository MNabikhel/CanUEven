// Updating CanUEven from inside the app.
//
// How it works, and why:
//   * Nothing happens by itself. The app looks for a new version only when its owner
//     presses the button, and installs one only when they press the next button.
//   * A new version comes from this project's own page on GitHub, over an encrypted
//     connection, and from nowhere else: no address in a reply is followed.
//   * "Newer" means a higher version number in bridge/package.json. A lower or equal
//     number is never installed.
//   * What is downloaded names the exact version it is. Every file in it is then compared
//     with GitHub's own copy of that exact version, fetched separately. Anything that
//     differs, or that GitHub does not have, stops the update. (This shows the download
//     is whole and is what GitHub holds. It is the same trust as downloading the ZIP
//     from the project page by hand; it is not a signature.)
//   * Only two GitHub addresses are used, the ones that serve downloads and single
//     files. GitHub's API is not: it turns away shared networks, company ones above all.
//   * The checked files wait in ".local/update". They are put in place at the next start,
//     before any of the app is loaded, by the launcher (app/launch.mjs).
//   * Putting them in place never touches what belongs to this computer: the settings,
//     keys, the speech model, the apps the AI built, the downloaded parts.
//   * The files that are replaced are kept in ".local/previous". If anything fails
//     half-way, they are put back and the app starts as it was.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const REPO = 'MNabikhel/CanUEven';
const GITHUB = { raw: 'https://raw.githubusercontent.com', files: 'https://codeload.github.com' };
const MAX_DOWNLOAD = 40e6, MAX_UNPACKED = 200e6, MAX_FILES = 5000;

/** Where a new version comes from. Always GitHub, except in the automated checks, which
 *  may point it at a stand-in on this same computer and nowhere else. */
export function updateSource(env = process.env) {
  const standIn = env.UPDATE_TEST_SOURCE;
  if (!standIn) return GITHUB;
  const { hostname, protocol } = new URL(standIn);
  if (protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(hostname)) throw new Error('UPDATE_TEST_SOURCE is only for the automated checks, on this computer.');
  const base = standIn.replace(/\/$/, '');
  return { raw: `${base}/raw`, files: `${base}/files` };
}

// ---- small pieces -------------------------------------------------------------------
export const isVersion = (v) => typeof v === 'string' && /^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(v);
/** > 0 when a is newer than b. */
export function compareVersions(a, b) {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
const sha256OfFile = (file) => { try { return sha256(fs.readFileSync(file)); } catch { return ''; } };
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.new`, JSON.stringify(value, null, 1));
  fs.renameSync(`${file}.new`, file);
}

/** A path inside the project, as GitHub writes it ("bridge/server.mjs"). Anything that
 *  could point outside the folder, or that Windows would read differently, is refused. */
export function safePath(p) {
  const bad = typeof p !== 'string' || !p || p.length > 300 || /[\\\0:*?"<>|]/.test(p) || p.startsWith('/')
    || p.split('/').some((part) => !part || part === '.' || part === '..' || /[. ]$/.test(part)
      // Windows treats these names as devices, not files, even with an ending ("nul.txt")
      || /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i.test(part));
  if (bad) throw new Error(`The new version holds a file name that is not safe to use (${JSON.stringify(String(p).slice(0, 80))}), so it was not used.`);
  return p;
}

/** What belongs to this computer and is never written, replaced or removed by an update. */
export function isProtected(p) {
  const lower = p.toLowerCase();
  return lower === '.git' || lower.startsWith('.git/')
    || ['bridge/.local', 'bridge/node_modules', 'bridge/models', 'bridge/apps', 'bridge/kept'].some((dir) => lower === dir || lower.startsWith(`${dir}/`))
    || lower === 'bridge/.bridge-token' || lower === 'bridge/window-not-available.txt'
    || (/^bridge\/\.env(\..*)?$/.test(lower) && lower !== 'bridge/.env.example');
}

/** A tar archive: { files: [{ path, data, exec }], commit }. "commit" is the exact version
 *  the archive says it is (GitHub writes that into every archive it makes). Only plain
 *  files and folders are accepted; a link, a device or anything else stops the reading. */
export function readTar(tar) {
  const files = [];
  let commit = '', ended = false;
  const text = (from, length) => { const end = tar.indexOf(0, from); return tar.toString('utf8', from, Math.min(end < 0 ? from + length : end, from + length)); };
  let longName = '';
  for (let at = 0; at + 512 <= tar.length;) {
    const header = tar.subarray(at, at + 512);
    if (header.every((byte) => byte === 0)) { ended = true; break; }       // the end of the archive
    const size = parseInt(text(at + 124, 12).trim() || '0', 8);
    const type = String.fromCharCode(header[156] || 48);
    const body = at + 512;
    if (!Number.isFinite(size) || size < 0 || body + size > tar.length) throw new Error('The download is cut short or damaged, so it was not used.');
    const prefix = text(at + 345, 155), name = text(at, 100);
    const full = longName || (prefix ? `${prefix}/${name}` : name);
    if (type === 'x') {                                                    // a note for the next entry: its full name, when it is long
      const note = tar.toString('utf8', body, body + size);
      longName = note.match(/(?:^|\n)\d+ path=([^\n]*)\n/)?.[1] ?? '';
    } else if (type === 'L') longName = tar.toString('utf8', body, body + size).replace(/\0+$/, '');
    else if (type === 'g') commit ||= tar.toString('utf8', body, body + size).match(/(?:^|\n)\d+ comment=([0-9a-f]{40})\n/)?.[1] ?? '';
    else {
      if (type === '0') files.push({ path: full, data: tar.subarray(body, body + size), exec: Boolean(parseInt(text(at + 100, 8).trim() || '0', 8) & 0o111) });
      else if (type !== '5') throw new Error('The new version holds a kind of file the updater does not handle (a link, for example), so it was not used.');
      longName = '';
    }
    at = body + Math.ceil(size / 512) * 512;
    if (files.length > MAX_FILES) throw new Error('The download holds far more files than CanUEven has, so it was not used.');
  }
  if (!ended) throw new Error('The download is cut short or damaged, so it was not used.');
  return { files, commit };
}

// ---- a network with a proxy -----------------------------------------------------------
/** What is said first where a proxy stands between this computer and the internet. CanUEven cannot go through one. */
export const PROXY = 'This network uses a proxy. CanUEven cannot use it for this yet.';

/** Is a proxy set for this address, which CanUEven does not go through? Asked only after a connection failed: then
 *  "check the internet" would be untrue. NO_PROXY is honoured. The proxy's own address can hold a password, so it
 *  is only looked at for being there. */
export function proxyInWay(url, env = process.env) {
  const value = (name) => String(env[name] || env[name.toLowerCase()] || '').trim();
  if (!['HTTPS_PROXY', 'HTTP_PROXY', 'ALL_PROXY'].some(value)) return false;
  // newer versions of Node.js can be told to go through it: then it is not what is in the way
  if (env.NODE_USE_ENV_PROXY === '1' && ['HTTPS_PROXY', 'HTTP_PROXY'].some(value)) return false;
  let host, port;
  try { const u = new URL(url); host = u.hostname.toLowerCase(); port = u.port || (u.protocol === 'http:' ? '80' : '443'); } catch { return false; }
  if (host === 'localhost' || host === '[::1]' || /^127(\.\d+){3}$/.test(host)) return false;
  return !value('NO_PROXY').toLowerCase().split(/[\s,]+/).filter(Boolean).some((entry) => {
    if (entry === '*') return true;
    const [, name, only] = entry.match(/^(.*?)(?::(\d+))?$/), end = name.replace(/^\*?\./, '');
    return (!only || only === port) && (host === end || host.endsWith(`.${end}`));
  });
}

// ---- asking GitHub ------------------------------------------------------------------
// A company's block page looks the same from here, so who to ask is said too.
const SIGN_IN_PAGE = "This network sent a page of its own instead of GitHub's answer, as a sign-in page or a block page does. Open any website in your browser and sign in if it asks, then try again. On a company computer, ask IT whether GitHub is allowed.";
async function get(url, { accept = '', max = 2e6, timeoutMs = 20000 } = {}) {
  let r;
  try {
    // "redirect: error": a reply that points somewhere else is not followed
    r = await fetch(url, { headers: { 'User-Agent': 'CanUEven-updater', ...(accept ? { Accept: accept } : {}) }, redirect: 'error', signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) {
    // a certificate that is not yet or no longer good is most often this computer's clock
    if (/^CERT_(HAS_EXPIRED|NOT_YET_VALID)$/.test(e.cause?.code ?? '')) throw new Error("GitHub could not be reached safely: its certificate looks out of date to this computer. Check that the date and time on the computer are right (switch on automatic time), then try again.");
    if (/redirect/i.test(e.cause?.message ?? '')) throw new Error(SIGN_IN_PAGE);      // GitHub sends nobody elsewhere here
    const lasting = proxyInWay(url) || /CERT|SELF_SIGNED|UNABLE_TO_VERIFY|LEAF_SIGNATURE|ALTNAME/.test(e.cause?.code ?? '');
    throw Object.assign(new Error(e.name === 'TimeoutError' ? 'GitHub took too long to answer. Try again later.'
      : proxyInWay(url) && !/CERT|SELF_SIGNED|UNABLE_TO_VERIFY|LEAF_SIGNATURE|ALTNAME/.test(e.cause?.code ?? '') ? `${PROXY} To update, ask IT whether this computer may reach GitHub without the proxy. Your copy goes on working as it is.`
      : "Can't reach GitHub from this computer. Check the internet connection. A company network may not allow it."), { again: !lasting });
  }
  // A hotel or company network's sign-in page. GitHub itself sends no web page here.
  if (r.status === 511 || (r.ok && /^text\/html/i.test(r.headers.get('content-type') ?? ''))) {
    await r.body?.cancel().catch(() => {});
    throw new Error(SIGN_IN_PAGE);
  }
  if (r.status === 403 || r.status === 429) throw new Error('GitHub is not answering this network right now: too many requests came from it, or the network blocks GitHub. Try again in an hour. If it stays like this, ask whoever looks after the network.');
  if (r.status === 404) throw new Error('GitHub does not have what was asked for. The project may have moved.');
  if (!r.ok) throw Object.assign(new Error(`GitHub answered ${r.status}. Try again later.`), { again: r.status >= 500 });
  const tooBig = () => new Error('The download is larger than a CanUEven version can be, so it was not used.');
  if (Number(r.headers.get('content-length')) > max) throw tooBig();
  const parts = [];
  let size = 0;
  try {
    for await (const chunk of r.body) {
      size += chunk.length;
      if (size > max) throw tooBig();
      parts.push(chunk);
    }
  } catch (e) { throw /larger than/.test(e.message) ? e : Object.assign(new Error('The download stopped part-way. Try again.'), { again: true }); }
  return Buffer.concat(parts);
}

/** get(), and after a failure that may pass by itself (a dropped connection, a slow or busy
 *  server) up to four times more, waiting longer each time. A refusal is not asked again. */
async function getPatiently(url, options, pauseMs, stop = () => false) {
  for (let tries = 0; ; tries += 1) {
    try { return await get(url, options); } catch (e) {
      if (!e.again || tries >= 4 || stop()) throw e;
      await new Promise((r) => { setTimeout(r, pauseMs * 2 ** tries); });
    }
  }
}

async function versionAt(source, ref) {
  const text = await get(`${source.raw}/${REPO}/${ref}/bridge/package.json`, { max: 100000 });
  let version = '';
  try { version = JSON.parse(text.toString('utf8')).version; } catch { /* not what was expected */ }
  if (!isVersion(version)) throw new Error('GitHub did not send a version number that can be read (a page saying that it is blocked, perhaps).');
  return version;
}

/** Is there a newer version? Sends nothing about this computer but the request itself. */
export async function checkForUpdate({ current, source = GITHUB }) {
  const latest = await versionAt(source, 'HEAD');
  return { current, latest, newer: compareVersions(latest, current) > 0 };
}

export const isCheckout = (projectDir) => fs.existsSync(path.join(projectDir, '.git'));
const CHECKOUT = 'This copy of CanUEven is a Git checkout, so the app leaves its files alone. Update it with "git pull".';

/** Download the newest version, check every file, and leave it ready for the next start.
 *  Throws a message for the screen; on any doubt nothing is left behind. */
export async function downloadUpdate({ current, projectDir, localDir, source = GITHUB, pauseMs = 1000, onProgress = () => {} }) {
  if (isCheckout(projectDir)) throw new Error(CHECKOUT);
  // It is put together in "update.new" and takes the place of "update" only when whole, so
  // a version already waiting is kept when this download fails.
  const dir = path.join(localDir, 'update'), next = path.join(localDir, 'update.new');
  fs.rmSync(next, { recursive: true, force: true });
  try {
    return await fetchAndKeep({ current, projectDir, localDir, source, dir, next, pauseMs, onProgress });
  } catch (e) {
    try { fs.rmSync(next, { recursive: true, force: true }); } catch { /* best effort */ }
    throw e;
  }
}

async function fetchAndKeep({ current, projectDir, localDir, source, dir, next, pauseMs, onProgress }) {
  // 1. the newest version, as one download
  const packed = await getPatiently(`${source.files}/${REPO}/tar.gz/HEAD`, { max: MAX_DOWNLOAD, timeoutMs: 180000 }, pauseMs);
  let tar;
  try { tar = zlib.gunzipSync(packed, { maxOutputLength: MAX_UNPACKED }); } catch {
    throw new Error('What arrived was not the new version (a page saying that it is blocked, most likely), so it was not used.');
  }
  const { files: inArchive, commit: sha } = readTar(tar);
  if (!sha) throw new Error('The download does not say which version it is, so it was not used.');
  const wanted = new Map();
  const seen = new Set();                                                 // names in small letters: Mac and Windows disks see no difference
  for (const { path: withTop, data, exec } of inArchive) {
    const p = safePath(withTop.split('/').slice(1).join('/'));             // without the archive's own top folder
    if (isProtected(p)) throw new Error(`The new version wants to replace "${p}", which belongs to this computer, so it was not used.`);
    if (seen.has(p.toLowerCase())) throw new Error(`The new version holds two files whose names differ only in capital letters ("${p}"). Windows and Mac computers cannot keep both, so it was not used.`);
    seen.add(p.toLowerCase());
    wanted.set(p, { data, exec });
  }
  if (!wanted.has('bridge/package.json') || !wanted.has('bridge/app/launch.mjs') || !wanted.has('bridge/server.mjs')) throw new Error('What arrived is not a version of CanUEven, so it was not used.');

  // 2. is it newer than this one?
  let version = '';
  try { version = JSON.parse(wanted.get('bridge/package.json').data.toString('utf8')).version; } catch { /* refused below */ }
  if (!isVersion(version)) throw new Error('The download does not carry a version number that can be read, so it was not used.');
  if (compareVersions(version, current) <= 0) throw new Error(`There is nothing newer than version ${current}.`);

  // 3. every file must be the one GitHub itself holds for exactly that version
  // (Windows start files are kept with Unix line ends on GitHub and sent with Windows ones.)
  const asKept = (p, data) => (/\.(bat|cmd)$/i.test(p) ? Buffer.from(data.toString('latin1').replace(/\r\n/g, '\n'), 'latin1') : data);
  // A file that is here already, byte for byte, brings nothing new in and is not asked for. What
  // was compared before a download failed is remembered (for this exact version only), so that
  // trying again goes on where it stopped.
  const record = path.join(localDir, 'update-checked.json');
  const old = readJson(record);
  const checked = new Map(old?.sha === sha && old.files ? Object.entries(old.files) : []);
  const remember = () => { try { writeJson(record, { sha, files: Object.fromEntries(checked) }); } catch { /* then it is compared again */ } };
  const todo = [...wanted].filter(([p, { data }]) => {
    const is = sha256(data);
    return checked.get(p) !== is && sha256OfFile(path.join(projectDir, ...p.split('/'))) !== is;
  });
  let done = wanted.size - todo.length;
  onProgress(done, wanted.size);
  // Once one file is refused the download is refused, so the other comparisons stop rather
  // than go on fetching every remaining file from GitHub in the background.
  let stopped = false;
  const compare = async () => {
    for (let next = stopped ? undefined : todo.pop(); next; next = stopped ? undefined : todo.pop()) {
      try {
        const [p, { data }] = next;
        let theirs;
        try { theirs = await getPatiently(`${source.raw}/${REPO}/${sha}/${p.split('/').map(encodeURIComponent).join('/')}`, { max: MAX_DOWNLOAD, timeoutMs: 60000 }, pauseMs, () => stopped); } catch (e) {
          throw new Error(/does not have/.test(e.message) ? `The download holds "${p}", which GitHub does not have in this version, so it was not used.` : e.message);
        }
        if (!theirs.equals(asKept(p, data))) throw new Error(`"${p}" in the download is not the file GitHub holds for this version, so it was not used.`);
        checked.set(p, sha256(data));
        done += 1;
        onProgress(done, wanted.size);
        if (done % 50 === 0) remember();                  // so a window closed half-way loses little
      } catch (e) { stopped = true; throw e; }
    }
  };
  try { await Promise.all(Array.from({ length: 6 }, compare)); } finally { remember(); }

  // 4. keep it for the next start. "ready.json" is written last: without it, nothing is installed.
  try {
    const files = [];
    for (const [p, { data, exec }] of wanted) {
      const to = path.join(next, 'staged', ...p.split('/'));
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.writeFileSync(to, data);
      files.push({ path: p, sha256: sha256(data), exec });
    }
    writeJson(path.join(next, 'ready.json'), { version, sha, from: current, files });
    fs.rmSync(dir, { recursive: true, force: true });
    try { replaceFile(next, dir); } catch (e) {
      if (!['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      // Windows does not rename a folder while a virus scanner still reads the new files in
      // it: they are copied instead, and "ready.json" again comes last.
      const inside = (...p) => [path.join(next, ...p), path.join(dir, ...p)];
      for (const f of files) {
        const [from, to] = inside('staged', ...f.path.split('/'));
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.copyFileSync(from, to);
      }
      const [from, to] = inside('ready.json');
      fs.copyFileSync(from, `${to}.new`);
      replaceFile(`${to}.new`, to);
      try { fs.rmSync(next, { recursive: true, force: true }); } catch { /* removed at the next download */ }
    }
  } catch (e) {
    // a copy cut off half-way, without its "ready.json", is not left behind
    if (!fs.existsSync(path.join(dir, 'ready.json'))) try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ }
    // a full disk, or a folder the app may not write: said plainly, not as a system code
    throw new Error(['ENOSPC', 'EDQUOT'].includes(e.code)
      ? 'There is not enough room on this computer to keep the new version. Free some space, then download it again. Nothing was changed.'
      : `The new version could not be kept in CanUEven's folder (${e.code || e.message}). Nothing was changed. Download it again.`);
  }
  fs.rmSync(path.join(localDir, 'update-failed.json'), { force: true });
  fs.rmSync(record, { force: true });
  return { version, sha };
}

/** For the screen: is a version waiting for the next start, and did the last one fail? With
 *  the version running now (current), one that is not newer is not mentioned: it will not be installed. */
export function updateState(localDir, current) {
  const ready = readJson(path.join(localDir, 'update', 'ready.json'));
  const failed = readJson(path.join(localDir, 'update-failed.json'));
  const newer = (v) => isVersion(v) && (!isVersion(current) || compareVersions(v, current) > 0);
  return {
    ready: newer(ready?.version) ? ready.version : '',
    failed: newer(failed?.version) ? { version: failed.version, why: String(failed.why ?? '').slice(0, 200) } : null,
  };
}

/** Throw away a downloaded version that has not been installed yet. */
export function forgetUpdate(localDir) {
  fs.rmSync(path.join(localDir, 'update'), { recursive: true, force: true });
  fs.rmSync(path.join(localDir, 'update.new'), { recursive: true, force: true });
  fs.rmSync(path.join(localDir, 'update-failed.json'), { force: true });
  fs.rmSync(path.join(localDir, 'update-checked.json'), { force: true });
}

// ---- putting a downloaded version in place (at the start, by the launcher) -------------
/** Put a file in the place of another. On Windows a file can be busy for a moment (a virus
 *  scanner reading it): that is tried again a few times before giving up. */
export function replaceFile(from, to) {
  for (let tries = 0; ; tries += 1) {
    try { return fs.renameSync(from, to); } catch (e) {
      if (tries >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);   // wait 0.2 s
    }
  }
}

/** Why a file could not be replaced, for someone who is not a developer. The start window
 *  and Settings go on to say that nothing was changed and that it can be downloaded again, so
 *  this is only the reason, without a full stop. The code stays at the end for support. */
function notReplaced(e) {
  if (['EBUSY', 'EPERM', 'EACCES'].includes(e.code)) return `a file could not be replaced because another program had it open or this folder may not be changed (close other CanUEven windows first) [${e.code}]`;
  if (e.code === 'ENOSPC') return 'the disk is full (free some space first) [ENOSPC]';
  return `a file could not be replaced (${e.code || e.message})`;
}

/** A fingerprint of the parts a version needs (its package-lock.json), leaving out the
 *  app's own version number, which changes with every version and needs no download. */
function partsNeeded(lockFile) {
  let text = '';
  try { text = fs.readFileSync(lockFile, 'utf8'); } catch { return ''; }
  try {
    const lock = JSON.parse(text);
    delete lock.version;
    if (lock.packages?.['']) delete lock.packages[''].version;
    return sha256(JSON.stringify(lock));
  } catch { return sha256(text); }
}

/** A fingerprint of the parts that are on the disk: npm's own record of them, and the
 *  names of their folders. It tells whether a download that failed left them as they were. */
function partsOnDisk(bridgeDir) {
  const dir = path.join(bridgeDir, 'node_modules');
  const names = [];
  try {
    for (const name of fs.readdirSync(dir).sort()) {
      names.push(name);
      if (name.startsWith('@')) for (const inner of fs.readdirSync(path.join(dir, name)).sort()) names.push(`${name}/${inner}`);
    }
  } catch { /* no parts at all */ }
  return sha256(JSON.stringify([sha256OfFile(path.join(dir, '.package-lock.json')), names]));
}

/** Fetch the app's parts with npm: true when they are here. The parts of the app's own window
 *  (Electron) are left out unless they are here already, or the window was just switched on
 *  (withWindow). app/fetch-parts.mjs does the work in a program of its own, so that it can show
 *  how far it is. During an update, that is the file of the new version. */
export function npmInstall(bridgeDir, { withWindow = fs.existsSync(path.join(bridgeDir, 'node_modules', 'electron', 'package.json')) } = {}) {
  const program = fileURLToPath(new URL('app/fetch-parts.mjs', import.meta.url));
  return spawnSync(process.execPath, [program, 'fetch', bridgeDir, ...(withWindow ? ['with-window'] : [])], { stdio: 'inherit' }).status === 0;
}

/**
 * Only one start at a time puts a version in place: two that did at once used the same folders,
 * and the second said that nothing was installed while putting old files back. Another waits
 * until the first has finished (and then finds nothing waiting). A turn left by a program that
 * is gone, or older than a quarter of an hour, is taken over.
 */
function myTurn(localDir, log) {
  const file = path.join(localDir, 'update-busy'), sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  for (let said = false; ;) {
    try { fs.writeFileSync(file, String(process.pid), { flag: 'wx' }); return () => { try { fs.rmSync(file, { force: true }); } catch { /* taken over later */ } }; } catch (e) {
      if (e.code !== 'EEXIST') return () => {};                        // a folder that cannot be written says so itself
    }
    const left = () => {                  // by a start that is gone
      const pid = Number(fs.readFileSync(file, 'utf8'));
      if (pid > 0) try { process.kill(pid, 0); } catch (e) { if (e.code === 'ESRCH') return true; }
      return Date.now() - fs.statSync(file).mtimeMs > 15 * 60000;
    };
    let stale = false;
    try { stale = left(); } catch { sleep(50); continue; }             // just ended
    if (stale) {
      // one at a time, and looked at again: or a second start would remove the turn the first has just taken
      const taking = `${file}.taking`;
      try { fs.writeFileSync(taking, '', { flag: 'wx' }); } catch {
        try { if (Date.now() - fs.statSync(taking).mtimeMs > 60000) fs.rmSync(taking, { force: true }); } catch { /* gone */ }
        sleep(200); continue;
      }
      try { if (left()) fs.rmSync(file, { force: true }); } catch { sleep(200); } finally { fs.rmSync(taking, { force: true }); }
      continue;
    }
    if (!said) log('  Update:      another start is installing the new version. Waiting for it...');
    said = true;
    sleep(500);
  }
}

/**
 * If a checked version is waiting, put it in place. Returns
 *   { applied: false }                     nothing was waiting
 *   { applied: true, version, from }       done: start again with the new files
 *   { applied: false, error, version }     it could not be done; everything is as it was
 *   { applied: false, half: true, error, version }
 *                                          it could not be done, and not every file could be put
 *                                          back: do not start; the next start tries again
 */
export function applyStaged(options) {
  const { localDir, log = console.log } = options;
  if (!fs.existsSync(path.join(localDir, 'update', 'ready.json'))) return { applied: false };
  const done = myTurn(localDir, log);
  try { return applyWaiting(options); } finally { done(); }
}

function applyWaiting({ projectDir, localDir, installParts = npmInstall, log = console.log }) {
  const dir = path.join(localDir, 'update');
  const ready = readJson(path.join(dir, 'ready.json'));
  if (!ready) return { applied: false };
  const version = isVersion(ready.version) ? ready.version : '?';
  const giveUp = (why) => {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
      writeJson(path.join(localDir, 'update-failed.json'), { version, why, at: new Date().toISOString() });
    } catch { /* the reason is still shown at this start */ }
    return { applied: false, error: why, version };
  };
  const live = (p) => path.join(projectDir, ...p.split('/'));
  const staged = (p) => path.join(dir, 'staged', ...p.split('/'));
  const previous = path.join(localDir, 'previous');
  const usable = (list) => (Array.isArray(list) ? list : []).filter((p) => { try { return typeof p === 'string' && !isProtected(safePath(p)); } catch { return false; } });
  /** The files of the version before take their place again. True when every one did. */
  const putBack = (kept, added) => {
    // the new files go first: on a full disk, the old ones need their room
    for (const p of added) for (const file of [live(p), `${live(p)}.updating`]) { try { fs.rmSync(file, { force: true }); } catch { /* best effort */ } }
    let whole = true;
    for (const p of kept) {
      try { fs.rmSync(`${live(p)}.updating`, { force: true }); } catch { /* best effort */ }
      const from = path.join(previous, 'files', ...p.split('/')), was = sha256OfFile(from);
      if (was && sha256OfFile(live(p)) === was) continue;                // never replaced: not written over, a full disk would empty it
      try { fs.copyFileSync(from, live(p)); } catch { /* looked at below */ }
      if (!was || sha256OfFile(live(p)) !== was) whole = false;          // no kept copy to go by: not called put back
    }
    return whole;
  };

  // 1. look at everything once more before touching anything
  if (version === '?' || !Array.isArray(ready.files) || !ready.files.length) return giveUp('the downloaded version could not be read');
  // This copy may be newer already (a ZIP unpacked over the folder after the download, which
  // keeps .local): a lower or equal number is never installed. An install of this very version
  // that was cut off halfway, after bridge/package.json was replaced, is still finished (such a
  // copy holds exactly this version; a higher one never comes from an install of this one).
  const liveVersion = readJson(live('bridge/package.json'))?.version;
  const prev = readJson(path.join(localDir, 'previous', 'previous.json'));
  const cutOff = liveVersion === version && prev?.replacedBy === version && prev?.finished !== true;
  if (isVersion(liveVersion) && compareVersions(version, liveVersion) <= 0 && !cutOff) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.rmSync(path.join(localDir, 'update-failed.json'), { force: true });
    } catch { /* it is looked at again, and refused again, at the next start */ }
    log(`  Update:      this copy is already version ${liveVersion}, so the downloaded version ${version} was not needed.`);
    return { applied: false };
  }
  if (isCheckout(projectDir)) return giveUp('this copy is a Git checkout');
  try {
    for (const f of ready.files) {
      safePath(f.path);
      if (isProtected(f.path)) throw new Error('protected');
      if (sha256OfFile(staged(f.path)) !== f.sha256) throw new Error('changed');
    }
  } catch {
    const why = 'the downloaded version was changed or damaged after it was checked';
    // An install of it that was cut off has left some files new: those go back first.
    const halfway = prev?.replacedBy === version && prev.finished !== true && Array.isArray(prev.files) && [prev.version, version].includes(liveVersion);
    if (!halfway) return giveUp(why);
    const closeRecord = () => { try { writeJson(path.join(previous, 'previous.json'), { ...prev, finished: true }); } catch { /* best effort */ } };
    // Every file of the new version is here already (all were written before the cut, or its ZIP was unzipped
    // over the folder): it needs the download no more, and is not taken back.
    const here = ready.files.every((f) => { try { return !isProtected(safePath(f.path)) && sha256OfFile(live(f.path)) === f.sha256; } catch { return false; } });
    if (here) {
      try {
        writeJson(path.join(localDir, 'installed.json'), { version, sha: ready.sha, files: ready.files.map((f) => f.path) });
        closeRecord();
        fs.rmSync(dir, { recursive: true, force: true });
        fs.rmSync(path.join(localDir, 'update-failed.json'), { force: true });
      } catch { /* looked at again at the next start */ }
      log(`  Update:      version ${version} is here whole, so its download was not needed any more.`);
      return { applied: false };
    }
    if (!putBack(usable(prev.files), usable(prev.added))) return { applied: false, half: true, error: why, version };
    closeRecord();
    return giveUp(why);
  }

  // 2. what changes: files with other content, and files the version before had that this one drops
  const changed = ready.files.filter((f) => sha256OfFile(live(f.path)) !== f.sha256);
  const now = new Set(ready.files.map((f) => f.path));
  // A file renamed only in its capitals ("Foo.mjs" -> "foo.mjs") is the same file on Mac and
  // Windows disks, so removing the old name would remove the new file. It is never removed.
  const nowLower = new Set([...now].map((p) => p.toLowerCase()));
  const before = readJson(path.join(localDir, 'installed.json'));           // left by the update before this one, if there was one
  const dropped = (Array.isArray(before?.files) ? before.files : []).filter((p) => {
    try { return !now.has(safePath(p)) && !nowLower.has(p.toLowerCase()) && !isProtected(p) && fs.existsSync(live(p)); } catch { return false; }
  });

  // 3. keep what is about to be replaced, then replace it
  const kept = [], added = [];
  // An install of this very version that was cut off part-way (the window closed, the power
  // went) left its record unfinished. It is carried on from there: the files it kept are the
  // true ones of the version before, and some live files are new already, so they are neither
  // kept again nor forgotten. (This holds for installs done by a copy that already has this code.)
  const resumed = prev?.replacedBy === version && prev?.version === ready.from && prev.finished !== true && Array.isArray(prev.files);
  const record = { version: ready.from, replacedBy: version, files: kept, added, finished: false };
  const markFinished = () => { try { writeJson(path.join(previous, 'previous.json'), { ...record, finished: true }); } catch { /* best effort */ } };
  // Where a file could not be put back, the record stays unfinished and the download stays, so
  // that the next start carries on with it: it finishes the install, or puts everything back.
  const undo = (why) => {
    if (!putBack(kept, added)) return { applied: false, half: true, error: why, version };
    markFinished();
    return giveUp(why);
  };
  try {
    if (resumed) {
      kept.push(...usable(prev.files));
      added.push(...usable(prev.added));
    } else fs.rmSync(previous, { recursive: true, force: true });
    for (const p of [...changed.map((f) => f.path), ...dropped]) {
      if (kept.includes(p) || added.includes(p)) continue;
      if (!fs.existsSync(live(p))) { added.push(p); continue; }
      const to = path.join(previous, 'files', ...p.split('/'));
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(live(p), to);
      kept.push(p);
    }
    writeJson(path.join(previous, 'previous.json'), record);
    for (const f of changed) {
      const to = live(f.path);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(staged(f.path), `${to}.updating`);
      if (f.exec) fs.chmodSync(`${to}.updating`, 0o755);
      replaceFile(`${to}.updating`, to);
    }
    for (const p of dropped) fs.rmSync(live(p), { force: true });
    // a file that is started by a double click must be allowed to run, changed or not
    if (process.platform !== 'win32') {
      for (const f of ready.files) if (f.exec && !(fs.statSync(live(f.path)).mode & 0o100)) fs.chmodSync(live(f.path), 0o755);
    }
  } catch (e) {
    return undo(notReplaced(e));
  }

  // 4. a version that needs other parts gets them now. What the version before needed is read
  // from its own kept lock file: after an install that was cut off, the live one may be new already.
  const partsBefore = partsNeeded(kept.includes('bridge/package-lock.json') ? path.join(previous, 'files', 'bridge', 'package-lock.json') : live('bridge/package-lock.json'));
  if (partsNeeded(live('bridge/package-lock.json')) !== partsBefore) {
    log('  Update:      this version needs other parts. Downloading them...');
    const partsWere = partsOnDisk(path.join(projectDir, 'bridge'));
    let ok = false;
    try { ok = installParts(path.join(projectDir, 'bridge')); } catch { /* same as a failure */ }
    if (!ok) {
      const undone = undo('the parts the new version needs could not be downloaded');
      // npm undoes a download that fails. If the parts are not as they were all the same,
      // the start file is told to fetch them again at the next start.
      if (partsOnDisk(path.join(projectDir, 'bridge')) !== partsWere) {
        try { for (const name of fs.readdirSync(localDir)) if (/^deps-\d+$/.test(name)) fs.rmSync(path.join(localDir, name), { force: true }); } catch { /* nothing to clear */ }
      }
      return undone;
    }
    // tell the start file that the parts are the right ones, so it does not fetch them again
    try {
      const mark = fs.readFileSync(live('mac-start.command'), 'utf8').match(/^DEPS=(\d+)/m)?.[1];
      if (mark) fs.writeFileSync(path.join(localDir, `deps-${mark}`), '');
    } catch { /* then the start file checks them once more, which does no harm */ }
  }

  // Every file is in place by now. A disk that is full here must not call the install failed:
  // the record stays unfinished and the download stays, and the next start writes what is left.
  try { writeJson(path.join(localDir, 'installed.json'), { version, sha: ready.sha, files: [...now] }); } catch { return { applied: true, version, from: ready.from }; }
  markFinished();                                       // after installed.json: cut off in between, it is carried on once more
  // The new version is in place now, so tidying up may not fail it. ready.json goes first: a folder a
  // virus scanner still holds stays behind, but is no longer a version waiting to be installed.
  try { fs.rmSync(path.join(dir, 'ready.json'), { force: true }); } catch { /* the folder below goes with it */ }
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }); } catch { /* it only takes up room */ }
  try { fs.rmSync(path.join(localDir, 'update-failed.json'), { force: true }); } catch { /* replaced at the next failure */ }
  return { applied: true, version, from: ready.from };
}
