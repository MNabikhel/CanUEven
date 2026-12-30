// Fetches the app's parts (node_modules) with npm, and says in plain words how far it is and
// what went wrong. Both start files run it at every start, and npmInstall in update.mjs runs it
// for an update, a repair and the window.
//
// How it works, and why:
//   * npm never works on the parts that are in use. The new ones are put together in a folder of
//     their own (.local/parts-<process>) and take the place of the old ones only when they are
//     whole. So a start that breaks off at any moment leaves the old parts, or none, and never
//     half of them, and an update without internet takes nothing away.
//   * One start fetches at a time; a second one waits for it and then uses the same parts.
//
// Uses only what Node.js has itself, because it runs before any part is here.
//
// An update runs this file as the NEW version has it, called by the version BEFORE. So these
// two ways to call it must keep working:
//   node app/fetch-parts.mjs start <DEPS>                     a start file; answers 0 to go on
//   node app/fetch-parts.mjs fetch <folder> [with-window]     npmInstall; answers 0 when the parts are here
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const windows = process.platform === 'win32', computer = `${process.platform}-${process.arch}`;
const again = process.platform === 'linux' ? 'start this file again' : 'double-click this file again';
const LINE = '  App parts:   ';
// Chinese on a computer set to Chinese. Without the file for it (an update under way), English.
const { say: words } = await import('./say.mjs').catch(() => ({ say: (english) => english }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };
const names = (dir) => { try { return fs.readdirSync(dir); } catch { return []; } };
const remove = (dir) => fs.promises.rm(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }).catch(() => { /* in use: it only takes up room */ });
const alive = (pid) => { try { return Boolean(process.kill(pid, 0)); } catch (e) { return e.code === 'EPERM'; } };   // 0: only asks whether it is there

// ---- what went wrong -------------------------------------------------------------------------
const FULL = ['The disk is full.', `Free about 1 GB, then ${again}.`];
const OFFLINE = ['This computer could not find the internet.', `Connect to Wi-Fi, then ${again}. If websites open in your browser, the network is stopping this download: on a company computer, ask IT to allow registry.npmjs.org, where the app parts come from. CanUEven does not try to get around it.`];
const NOT_REACHED = ['registry.npmjs.org, where the app parts come from, could not be reached, or the download was cut off.', `Try again. On a company computer, ask IT to allow registry.npmjs.org: CanUEven does not try to get around a block.`];
const REFUSED = ['The download was refused.', `The network refused it, not this computer, and CanUEven does not try to get around that. On a company computer, ask IT to allow registry.npmjs.org, where the app parts come from. Then ${again}.`];
const NOT_SAVED = ['CanUEven may not save in this folder.', `Move the CanUEven folder into your own user folder, then start it there.`];
const HELD = ['Another program is holding a file.', 'Wait a minute, then start again.'];
const CHECKED = ['A security check on this network stands in between, so the download was not used.', `CanUEven does not try to get around it. On a company computer, ask IT to let registry.npmjs.org through unchanged. Then ${again}.`];
// EINTEGRITY: what arrived is not the part that was asked for, which is what a network's sign-in page in its place gives
const SIGN_IN = ["What arrived was not the app parts, so it was not used. A hotel or company network's sign-in page does this.", `Open any website in your browser, sign in if it asks, then ${again}. On a company computer, ask IT whether registry.npmjs.org is allowed.`];
// Under each of these: once IT has allowed the one name, the next one would be the next wall. huggingface.co sends the files on to servers
// under hf.co, and to more than one of them (seen on 29 and 30 December 2026): one of those names alone would not do for long.
const FOR_IT = 'For IT, everything the first start needs, in one request: nodejs.org (only if the computer has no Node.js), registry.npmjs.org (the app parts), huggingface.co and *.hf.co (the speech model; the servers its files come from change, so far us.aws.cdn.hf.co and us.gcp.cdn.hf.co).';
const REASONS = {
  EINTEGRITY: SIGN_IN,
  ENOSPC: FULL, EDQUOT: FULL, ENOTFOUND: OFFLINE, EAI_AGAIN: OFFLINE,
  ECONNREFUSED: NOT_REACHED, ECONNRESET: NOT_REACHED, ETIMEDOUT: NOT_REACHED, EIDLETIMEOUT: NOT_REACHED, ERR_SOCKET_TIMEOUT: NOT_REACHED, ENETUNREACH: NOT_REACHED, EHOSTUNREACH: NOT_REACHED,
  E401: REFUSED, E403: REFUSED, E407: REFUSED, E451: REFUSED, EACCES: NOT_SAVED, EROFS: NOT_SAVED, EPERM: HELD, EBUSY: HELD,
};
/** What to do, in the window's language: its Chinese words have a place for how the start file is started. */
export const inWords = (text, ...lang) => words(text.replace(again, '${again}'), ...lang).replace('${again}', words(again, ...lang));
/** npm's short code for a failure, as two sentences: what happened, and what to do. */
export function reason(code) {
  return REASONS[code] ?? (/CERT|SELF_SIGNED|UNABLE_TO_VERIFY/.test(code) ? CHECKED
    : ['The download did not finish.', `Check the internet connection and that about 1.5 GB of disk space is free, then ${again}.${code ? ` (code ${code})` : ''}`]);
}
/** The code in what npm printed. A full disk is only a warning to npm, and without internet npm
 *  can stop without naming a code: its own record of the run has it. Nothing else of npm's text
 *  is ever shown, because it holds names of folders. FETCH_ERROR is npm's code for two things: no answer in
 *  time, and an answer that is a web page. Only its text says which. */
export function codeFrom(text) {
  if (/\bENOSPC\b/.test(text)) return 'ENOSPC';
  const named = (t, form) => [...t.matchAll(form)].at(-1)?.[1] ?? '';
  const code = named(text, /^npm (?:error|ERR!) code ([A-Z][A-Z0-9_]{2,40})\s*$/gm);
  if (code === 'FETCH_ERROR') return /network timeout at|Response timeout while/.test(text) ? 'ETIMEDOUT' : text.includes('invalid json response body') ? 'EINTEGRITY' : code;
  return code || named(read(text.match(/log of this run can be found in: (.+?)\s*$/m)?.[1] ?? ''), /\bfailed with ([A-Z][A-Z0-9_]{2,40})\b/g);
}

/** A folder of CanUEven's own. When it cannot be made, the place is to blame: Windows says EPERM
 *  where nobody may save, which elsewhere means a file that is held; a read-only disk can say ENOENT. */
function makeFolder(dir) {
  try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { throw notSaved(e); }
}
const notSaved = (e) => (['EPERM', 'ENOENT'].includes(e.code) ? Object.assign(e, { code: 'EACCES' }) : e);

// ---- which parts are here ----------------------------------------------------------------------
const whole = (modules) => fs.existsSync(path.join(modules, '.package-lock.json'));   // npm writes it last
const hasWindow = (modules) => fs.existsSync(path.join(modules, 'electron', 'package.json'));
/** A note inside the parts, so that it moves with them: for which computer and which list. */
const NOTE = '.canueven-fetched';
const noteFor = (base, window) => `${computer} ${window ? 'window' : 'no-window'} ${crypto.createHash('sha256').update(read(path.join(base, 'package-lock.json'))).digest('hex')}`;

/** Parts for another kind of computer: a folder copied from there, or a Mac with Apple's chip
 *  that used a Node.js for Intel until now. npm's own record says for what each part is made. */
export function forOtherComputer(modules) {
  const note = read(path.join(modules, NOTE));
  if (note) return !note.startsWith(`${computer} `);
  const fits = (list, mine) => { const all = [list ?? []].flat(), wanted = all.filter((v) => !v.startsWith('!')); return !all.includes(`!${mine}`) && (!wanted.length || wanted.includes(mine)); };
  try { return Object.values(JSON.parse(read(path.join(modules, '.package-lock.json'))).packages).some((p) => !fits(p.os, process.platform) || !fits(p.cpu, process.arch)); } catch { return false; }
}

// ---- one at a time -----------------------------------------------------------------------------
/** Waits until no other start is fetching, and answers with what ends one's own turn. The turn is
 *  a file that its owner touches every second. A start that broke off leaves it behind: then its
 *  process is gone, or (the number was given to another program) nobody touches it any more. */
async function myTurn(local, say) {
  const file = path.join(local, 'parts-busy'), mine = String(process.pid);
  let last = '', still = 0, said = false, refused = 0;
  // Windows also says EPERM for a moment, while the file of the turn before is being removed.
  const onceMore = async (e) => { if (!(windows && e.code === 'EPERM') || ++refused > 10) throw notSaved(e); await sleep(200); };
  for (;;) {
    try {
      fs.writeFileSync(file, mine, { flag: 'wx' });
      await sleep(150);                                                   // two that found an old one at once: only one of them is still in it
      if (read(file) === mine) break;
    } catch (e) { if (e.code !== 'EEXIST') { await onceMore(e); continue; } }
    let now = '';
    try { now = `${read(file)} ${fs.statSync(file).mtimeMs}`; } catch { await sleep(50); continue; }   // just ended
    still = now === last ? still + 1 : 0;
    last = now;
    if (still >= 15 || (Number.parseInt(now, 10) && !alive(Number.parseInt(now, 10)))) {
      try { fs.rmSync(file, { force: true }); } catch (e) { await onceMore(e); }
      continue;
    }
    if (!said) say(`${words(LINE)}${words('another start is fetching them. Waiting for it...')}`);
    said = true;
    await sleep(1000);
  }
  const touch = setInterval(() => { try { fs.utimesSync(file, new Date(), new Date()); } catch { /* the next one */ } }, 1000);
  return () => { clearInterval(touch); if (read(file) === mine) fs.rmSync(file, { force: true }); };
}

// ---- using again what is here ------------------------------------------------------------------
/** The folder of the part a file belongs to: "a", "@s/b" or "a/node_modules/c". */
const partOf = (file) => file.match(/^(?:(?:@[^/]+\/)?[^/]+\/node_modules\/)*(?:@[^/]+\/)?[^/]+/)[0];
/** A fingerprint of what is in a file. It finds a file that changed and kept its size. */
export const sumOf = (file) => crypto.createHash('sha1').update(fs.readFileSync(file)).digest('base64');
/** Puts the whole parts of "from" into "to", so that npm only fetches the others. A file is not
 *  copied: it gets a second name (a hard link), which takes no time and no room. Every file is read
 *  and compared with the list made when the parts were new (.local/parts.json: size and content);
 *  a part with a file that differs is left out, and without such a list nothing is used. Answers how many bytes did not have to be fetched; when anything
 *  goes wrong, "to" is removed and it answers 0. */
export function useAgain(from, to, listFile) {
  try {
    const list = JSON.parse(read(listFile));
    if (!list.sums || list.lock !== crypto.createHash('sha256').update(fs.readFileSync(path.join(from, '.package-lock.json'))).digest('hex') || forOtherComputer(from)) return 0;
    const bad = new Set();
    for (const [file, size] of Object.entries(list.files)) {
      const at = path.join(from, file);
      if (fs.statSync(at, { throwIfNoEntry: false })?.size !== size || sumOf(at) !== list.sums[file]) bad.add(partOf(file));
    }
    let bytes = 0;
    const walk = (dir) => {
      fs.mkdirSync(path.join(to, dir), { recursive: true });
      for (const e of fs.readdirSync(path.join(from, dir), { withFileTypes: true })) {
        const rel = dir ? `${dir}/${e.name}` : e.name, source = path.join(from, rel);
        // npm's record and the note are not used again, and the window's part looks after itself (letGo)
        if (!dir && (e.name === NOTE || e.name === '.package-lock.json' || e.name === 'electron' || e.name.startsWith('@electron'))) continue;
        if (bad.has(rel) && partOf(rel) === rel) continue;
        if (e.isDirectory()) walk(rel);
        else if (e.isSymbolicLink()) fs.symlinkSync(fs.readlinkSync(source), path.join(to, rel));
        else { fs.linkSync(source, path.join(to, rel)); bytes += list.files[rel] ?? 0; }
      }
    };
    walk('');
    return bytes;
  } catch {
    try { fs.rmSync(to, { recursive: true, force: true }); } catch { /* the folder around it is removed later */ }
    return 0;
  }
}

// ---- npm ---------------------------------------------------------------------------------------
async function sizeOf(dir) {
  let sum = 0;
  for (const e of await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    if (e.isDirectory()) sum += await sizeOf(path.join(dir, e.name));
    else if (e.isFile()) sum += (await fs.promises.stat(path.join(dir, e.name)).catch(() => null))?.size ?? 0;
  }
  return sum;
}

let npm = null;
/** Ends a program that was given up on, and all it started. On Windows npm runs through a shell,
 *  and stopping only the shell would leave npm downloading unseen. */
export function endAll(child, platform = process.platform, run = spawnSync) {
  if (!child) return;
  if (platform === 'win32' && child.pid) run('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
  child.kill('SIGKILL');                                                  // outright: a busy npm does not hear the polite way
}
// npm tries again only so often and so soon: enough for a line that drops, and a refusal ends in seconds.
// The time limit counts silence, not the whole download; npm's own is five minutes.
const patient = (retries) => [`--fetch-retries=${retries}`, '--fetch-timeout=120000', '--fetch-retry-mintimeout=1000', '--fetch-retry-maxtimeout=8000', '--no-update-notifier'];
/** More connections than there are parts (86 in the list, at most 60 fetched on one computer; a check
 *  counts them). With fewer, npm (seen with 10.9) never ends when a proxy refuses: the downloads that
 *  wait for a connection are tried without end, thousands a second. */
export const AT_ONCE = '--maxsockets=100';
const QUIET_MS = 60000;                                                   // nothing new for so long: the line with the MB says so
const TRY_MS = 120000;                                                    // one small part that takes longer is not coming
function startNpm(args, place, env) {
  return windows ? spawn(`npm ${args.join(' ')}`, { cwd: place, env, shell: true, stdio: ['ignore', 'pipe', 'pipe'] })
    : spawn('npm', args, { cwd: place, env, stdio: ['ignore', 'pipe', 'pipe'] });
}
function whenDone(child) {
  let text = '';
  for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', (t) => { text = (text + t).slice(-200000); });
  const end = new Promise((r) => { child.once('error', (e) => r(e.code)); child.once('close', (code) => r(code === 0 ? '' : '?')); });
  return { end, text: () => text };
}
/** In a terminal: one line that says how much has arrived, until the answer is called, which wipes it.
 *  had: bytes that were in the folder before, and so are not counted. */
function showCount(place, had) {
  if (!process.stdout.isTTY) return () => {};
  let ended = false, most = 0, rose = Date.now(), blank = 40;             // blank: how much of the line there is to wipe
  (async () => {
    // npm's copies of downloads count too, when they are kept in this folder (the start files see to that)
    const cache = /[\\/]\.local[\\/]npm-cache$/.test(process.env.npm_config_cache ?? '') ? process.env.npm_config_cache : path.join(place, 'none'), before = await sizeOf(cache);
    while (!ended) {
      const here = await sizeOf(place) - had + await sizeOf(cache) - before;
      if (here > most) { most = here; rose = Date.now(); }
      const quiet = Date.now() - rose > QUIET_MS, line = words(quiet ? '{0} MB so far, nothing has arrived for a minute, still trying' : '{0} MB so far');
      if (!ended) process.stdout.write(`${!quiet && blank > 40 ? `\r${' '.repeat(blank)}` : ''}\r${words(LINE)}${line.replace('{0}', Math.round(most / 1e6))} `);
      blank = quiet ? 79 : 40;
      await sleep(2500);
    }
  })();
  return () => { ended = true; process.stdout.write(`\r${' '.repeat(blank)}\r`); };
}
/** Before all the parts, one small one of them is asked for. When the network says no, that is
 *  known after a few requests, and not after one for every part. Answers like runNpm. */
async function tryOne(place, had) {
  let spec = '';
  try {
    const list = Object.entries(JSON.parse(read(path.join(place, 'package-lock.json'))).packages);
    const [at, part] = list.find(([k]) => k === 'node_modules/ms') ?? list.find(([k, p]) => k && !p.dev && !p.optional && !p.link) ?? [];
    spec = `${at.slice(at.lastIndexOf('node_modules/') + 13)}@${part.version}`;
  } catch { /* no list: npm says what it makes of that */ }
  if (!/^(@[\w.-]+\/)?[\w.-]+@\d[\w.+-]*$/.test(spec)) return '';
  npm = startNpm(['pack', spec, '--dry-run', '--prefer-online', AT_ONCE, ...patient(3)], place, { ...process.env });
  const run = whenDone(npm), wipe = showCount(place, had);
  let slow = false;
  const limit = setTimeout(() => { slow = true; endAll(npm); }, TRY_MS);
  const failed = await run.end;
  clearTimeout(limit);
  wipe();
  npm = null;
  return slow ? 'ETIMEDOUT' : failed && (codeFrom(run.text()) || failed);
}
/** Runs npm in that folder. Answers with '' when all went well, else with a code ('?' for none). */
async function runNpm(place, window, had = 0) {
  const args = ['install', '--no-audit', '--no-fund', ...(window ? [] : ['--omit=dev']), AT_ONCE, ...patient(5)];
  const env = { ...process.env };
  // Linux: without 270 MB for graphics cards, which are not used and come from yet another site
  if (process.platform === 'linux') env.ONNXRUNTIME_NODE_INSTALL ??= 'skip';
  npm = startNpm(args, place, env);
  const run = whenDone(npm), wipe = showCount(place, had);
  const failed = await run.end;
  wipe();
  npm = null;
  const code = codeFrom(run.text());
  return failed || code === 'ENOSPC' ? code || failed : '';               // with a full disk npm can say that all went well
}

// ---- putting the new parts in place --------------------------------------------------------------
/** Windows does not move a folder while a virus scanner still reads the new files in it. */
async function move(from, to) {
  for (let tries = 0; ; tries++) {
    try { return fs.renameSync(from, to); } catch (e) {
      if (tries >= 10 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      await sleep(1000);
    }
  }
}
/** The new parts are here: the old ones go. The window's program (about 100 MB) is no part that
 *  npm brings, so it moves over when it belongs to the same version. Broken off at any moment, this
 *  is done once more at the next start: path.txt, which names the program, always goes last. */
export async function letGo(before, modules) {
  const [old, now] = [before, modules].map((dir) => path.join(dir, 'electron'));
  const version = (dir) => { try { return JSON.parse(read(path.join(dir, 'package.json'))).version; } catch { return ''; } };
  try {
    if (version(now) && version(now) === version(old) && fs.existsSync(path.join(old, 'path.txt')) && !fs.existsSync(path.join(now, 'path.txt'))) {
      if (fs.existsSync(path.join(old, 'dist'))) {
        await remove(path.join(now, 'dist'));
        await move(path.join(old, 'dist'), path.join(now, 'dist'));
      }
      if (fs.existsSync(path.join(now, 'dist'))) await move(path.join(old, 'path.txt'), path.join(now, 'path.txt'));
    }
  } catch { /* the window is fetched again when it is wanted */ }
  await remove(path.join(old, 'path.txt'));                               // half a program is never moved over
  await remove(before);
}
async function swap(fresh, modules, before) {
  await remove(before);
  if (fs.existsSync(modules)) await move(modules, before);
  try { await move(fresh, modules); } catch (e) {
    if (!['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) { if (fs.existsSync(before)) await move(before, modules); throw e; }
    // still held after all that waiting: copied, with npm's own record last, because it says "whole"
    const record = path.join(fresh, '.package-lock.json');
    try {
      await fs.promises.cp(fresh, modules, { recursive: true, verbatimSymlinks: true, filter: (from) => from !== record });
      fs.copyFileSync(record, path.join(modules, '.package-lock.json'));
    } catch (e2) { await remove(modules); if (fs.existsSync(before)) await move(before, modules); throw e2; }
  }
  await letGo(before, modules);
}
/** CanUEven up to 0.5.0 let npm work on the parts in use. npm sets those it replaces aside as
 *  ".name-AbCd1234"; cut off, it leaves them there, and every later npm of that version fails.
 *  Each goes back to its name when it is the one npm's record asks for, and away otherwise. */
export function putBackSetAside(modules) {
  const json = (file) => { try { return JSON.parse(read(file)); } catch { return {}; } };
  const recorded = json(path.join(modules, '.package-lock.json')).packages ?? {};
  const version = (dir) => json(path.join(dir, 'package.json')).version;
  for (const scope of ['', ...names(modules).filter((n) => n.startsWith('@')).map((n) => `${n}/`)]) {
    for (const name of names(path.join(modules, scope))) {
      const was = name.match(/^\.(.+)-[A-Za-z0-9]{8}$/)?.[1], aside = path.join(modules, scope, name), place = path.join(modules, scope, was ?? '');
      if (!was || !fs.statSync(aside, { throwIfNoEntry: false })?.isDirectory()) continue;
      const wanted = recorded[`node_modules/${scope}${was}`]?.version;
      try {
        if (wanted && version(aside) === wanted && version(place) !== wanted) {
          fs.rmSync(place, { recursive: true, force: true });
          fs.renameSync(aside, place);
        } else fs.rmSync(aside, { recursive: true, force: true });
      } catch { /* in use: it stays as it is */ }
    }
  }
}

/** One fetch, from an empty folder to parts in their place. Answers like runNpm. */
async function fetchParts(base, window, meanwhile = () => false) {
  const local = path.join(base, '.local'), modules = path.join(base, 'node_modules'), place = path.join(local, `parts-${process.pid}`), fresh = path.join(place, 'node_modules');
  const prepare = async () => {
    await remove(place);
    makeFolder(place);
    for (const name of ['package.json', 'package-lock.json', '.npmrc']) if (fs.existsSync(path.join(base, name))) fs.copyFileSync(path.join(base, name), path.join(place, name));
  };
  try {
    await prepare();
    const had = whole(modules) ? useAgain(modules, fresh, path.join(local, 'parts.json')) : 0;
    let failed = await tryOne(place, had);
    if (failed) return failed;
    failed = await runNpm(place, window, had);
    // With what was here, npm can stumble where an empty folder works: then once more from nothing.
    // Not without internet, a refusal or a full disk: that would only take as long again.
    const noUse = [FULL, OFFLINE, NOT_REACHED, REFUSED, CHECKED].includes(reason(failed));
    if (had && !noUse && (failed || !whole(fresh))) { await prepare(); failed = await runNpm(place, window); }
    if (failed) return failed;
    if (!whole(fresh)) return '?';
    if (!window) for (const scope of ['@electron', '@electron-internal']) try { fs.rmdirSync(path.join(fresh, scope)); } catch { /* npm leaves these two behind, empty */ }
    if (meanwhile()) return '';
    fs.writeFileSync(path.join(fresh, NOTE), noteFor(base, window));
    await swap(fresh, modules, path.join(local, 'parts-before'));
    return '';
  } catch (e) { return e.code || '?'; } finally { await remove(place); }
}

/** The whole step. deps: the number from a start file, or '' when npmInstall asks. True: go on. */
async function run({ base, deps = '', window }) {
  const say = console.log, start = deps !== '';
  const local = path.join(base, '.local'), modules = path.join(base, 'node_modules'), before = path.join(local, 'parts-before'), marker = path.join(local, `deps-${deps}`);
  const marked = () => start && whole(modules) && fs.existsSync(marker);
  const noted = (w) => whole(modules) && read(path.join(modules, NOTE)) === noteFor(base, w) && (!w || hasWindow(modules));
  const here = () => (marked() && !forOtherComputer(modules)) || noted(start ? hasWindow(modules) : window);
  const mark = () => {
    if (!start || fs.existsSync(marker)) return;
    try {
      for (const name of names(local)) if (/^deps-\d+$/.test(name)) fs.rmSync(path.join(local, name), { force: true });   // they named the parts from before
      fs.writeFileSync(marker, '');
    } catch { /* the note inside the parts says the same */ }
  };
  // Folders of a start that broke off. Nothing is cleared while another start still works on parts.
  const places = () => names(local).filter((name) => /^parts-\d+$/.test(name)), ended = (name) => !alive(Number(name.slice(6)));
  const leftOver = () => places().every(ended) && (places().length > 0 || fs.existsSync(before));
  // what a start file's own download of Node.js left behind when it was cut off: not a new one, which may still be running
  for (const name of names(local)) if (name.startsWith('node-')) try { if (Date.now() - fs.statSync(path.join(local, name)).mtimeMs > 3600e3) await remove(path.join(local, name)); } catch { /* gone */ }

  putBackSetAside(modules);                                               // first: during an update, a repair at the end would look like damage
  let failed = '', waited = false;
  if (!here() || leftOver()) {
    let done = () => {};
    try {
      makeFolder(local);
      done = await myTurn(local, (text) => { waited = true; say(text); });
      process.once('exit', done);
      for (const name of places().filter(ended)) await remove(path.join(local, name));
      if (fs.existsSync(before)) {                                        // broke off at the very end, between two moves
        if (whole(modules)) await letGo(before, modules);
        else { await remove(modules); await move(before, modules); }
      }
      if (!here()) {
        if (start) say(`${words(LINE)}${marked() ? 'made for another kind of computer, downloading them again (one time, can take a few minutes)...'
          : words('not here yet, downloading them into this folder (one time, can take a few minutes)...')}`);
        failed = await fetchParts(base, start ? hasWindow(modules) : window, marked() ? undefined : marked);
        if (!failed) say(`${words(LINE)}${words('downloaded.')}`);
        waited = true;
      }
    } catch (e) { failed = here() ? '' : e.code || '?'; }                   // only clearing up did not work: the next start tries again
    // npm's copies of downloads only take up room now; after another failure they save the next try
    // time. Microsoft's Work IQ program, if it was chosen, is in the same folder (_npx) and stays.
    if (!failed || reason(failed) === FULL) await remove(path.join(local, 'npm-cache', fs.existsSync(path.join(local, 'npm-cache', '_npx')) ? '_cacache' : ''));
    done();
  }
  if (!failed) { mark(); if (start && !waited) say(`${words(LINE)}${words('already here, nothing to download')}`); return true; }

  const [what, todo] = reason(failed === '?' ? '' : failed);
  if (!start) {                                                           // the caller says how it goes on
    say(`${LINE}${what}${what === FULL[0] ? ' This needs about 1 GB of free space.' : ''}`);
    return false;
  }
  if (whole(modules) && (marked() || fs.existsSync(path.join(local, 'update', 'ready.json')))) {
    // Parts from before are here. With an update that was cut off, the app puts the version before back.
    say(`${LINE}${what}\n${' '.repeat(LINE.length)}CanUEven goes on with the parts that are here.`);
    return true;
  }
  const [, next, code = ''] = todo.match(/^(.*?)( \(code \w+\))?$/);
  say(`\n${words(what)} ${inWords(next)}${code}`);
  if ([OFFLINE, NOT_REACHED, REFUSED, CHECKED, SIGN_IN].some(([one]) => one === what)) say(`\n${words(FOR_IT)}`);
  return false;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  // the window was closed, or Ctrl+C: npm stops too
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { endAll(npm); process.exit(1); });
  const [, , how, what, window] = process.argv;
  const ok = await run(how === 'start' ? { base: path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), deps: what } : { base: path.resolve(what), window: window === 'with-window' });
  process.exit(ok ? 0 : 1);
}
