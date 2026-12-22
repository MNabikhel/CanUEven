// Are the app's parts (node_modules) whole? A file that was cut short or went missing (a full
// disk, a sudden power cut, a folder that is synchronised) used to stop every later start.
// npm does not see a file that was cut short, so CanUEven keeps a list of its own: each file
// with its size, compared at every start. What is damaged is fetched again, with one exception:
// a program file that is gone may have been taken away by a security tool, and that is not
// worked around.
//
// Uses only what Node.js has itself, because it runs before any part is loaded.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { npmInstall, replaceFile } from '../update.mjs';

const GAP = ' '.repeat(15);
const ROOM = 1e9;                                                         // both sets of parts are here for a moment
const MACHINE = /\.(node|dll|dylib|exe|so)(\.\d+)*$/i;
/** A program for the computer's processor: by its ending, or a large file without one in a "bin" folder (Even's simulator). */
const isProgram = (rel, size) => MACHINE.test(rel) || (size > 100000 && /(^|\/)bin\/[^/.]+$/.test(rel));
/** Some parts bring their programs for every system. The other systems' are never used here. */
const forOtherSystem = (rel) => { const on = rel.match(/\/(darwin|linux|win32)\//)?.[1]; return Boolean(on) && on !== process.platform; };
const isWindowPart = (name) => name === 'electron' || name.startsWith('@electron');   // the window looks after itself (window.mjs)

const lockOf = (modules) => path.join(modules, '.package-lock.json');     // npm's own record, written when an install is complete
const complete = (modules) => fs.existsSync(lockOf(modules));
const stamp = (modules) => crypto.createHash('sha256').update(fs.readFileSync(lockOf(modules))).digest('hex');
const sizeOf = (file) => { try { return fs.statSync(file).size; } catch { return -1; } };

/** Every file with its size, the ones a start cannot do without first: { first, files }.
 *  Left out: the window's parts, and names that start with a dot. */
export function listParts(modules) {
  const all = {}, main = new Set();
  const named = (value, dir) => {                                         // the files a package.json names as its way in
    if (typeof value === 'string') main.add(path.posix.join(dir, value));
    else if (value && typeof value === 'object') for (const v of Object.values(value)) named(v, dir);
  };
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(modules, dir), { withFileTypes: true })) {
      if (e.name.startsWith('.') || (!dir && isWindowPart(e.name))) continue;
      const rel = dir ? `${dir}/${e.name}` : e.name, file = path.join(modules, rel);
      if (e.isDirectory()) walk(rel);
      if (!e.isFile()) continue;
      const size = fs.statSync(file).size;
      if (isProgram(rel, size) && forOtherSystem(rel)) continue;
      all[rel] = size;
      if (e.name !== 'package.json') continue;
      try {
        const p = JSON.parse(fs.readFileSync(file, 'utf8'));
        for (const v of [p.main ?? 'index.js', p.module, p.exports]) named(v, dir);
      } catch { /* a sample for the part's own checks: not one that is loaded */ }
    }
  };
  walk('');
  const isMain = (rel) => [rel, rel.replace(/\.[cm]?js$/, ''), rel.replace(/\/index\.[cm]?js$/, '')].some((name) => main.has(name));   // "lib/index" and "lib" are ways to write it too
  const isFirst = (rel) => rel.endsWith('/package.json') || isMain(rel) || isProgram(rel, all[rel]);
  const names = Object.keys(all), first = names.filter(isFirst);
  return { first: first.length, files: Object.fromEntries([...first, ...names.filter((rel) => !isFirst(rel))].map((rel) => [rel, all[rel]])) };
}

/** What differs from the list: { damaged, gone }, where gone are program files. The first ones
 *  of the list are always looked at, the rest for as long as mostMs allows: a start does not
 *  wait for a slow disk. */
export function compareParts(modules, { first, files }, { mostMs = 1000 } = {}) {
  const damaged = [], gone = [], until = Date.now() + mostMs;
  let looked = 0;
  for (const [rel, size] of Object.entries(files)) {
    if (looked++ >= first && Date.now() >= until) break;
    const now = sizeOf(path.join(modules, rel));
    if (now === size) continue;
    (now <= 0 && isProgram(rel, size) ? gone : damaged).push(rel);        // some security tools leave an empty file
  }
  return { damaged, gone };
}

/** The parts npm says it installed that are not here, or not readable. For a start without a
 *  list: what is damaged already must not be written down as good. */
function missingParts(modules) {
  let packages;
  try { packages = Object.entries(JSON.parse(fs.readFileSync(lockOf(modules), 'utf8')).packages); } catch { return ['.package-lock.json']; }
  return packages.filter(([where, p]) => {
    if (!where.startsWith('node_modules/') || p.optional || p.dev || p.devOptional || p.link) return false;
    try { JSON.parse(fs.readFileSync(path.join(modules, where.slice('node_modules/'.length), 'package.json'), 'utf8')); return false; } catch { return true; }
  }).map(([where]) => where);
}

function readList(file) {
  try {
    const list = JSON.parse(fs.readFileSync(file, 'utf8'));
    return typeof list.lock === 'string' && Number.isInteger(list.first) && list.files && Object.values(list.files).every(Number.isInteger) ? list : null;
  } catch { return null; }                                                // the first start, or the list itself is damaged
}
function writeList(file, modules) {
  try {
    const text = JSON.stringify({ lock: stamp(modules), ...listParts(modules) });
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(`${file}.new`, text);
    replaceFile(`${file}.new`, file);
  } catch { /* no list: the next start writes it */ }
}

const remove = (dir) => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
/** The new parts are in place: the old ones go. The window's program (about 100 MB) is no part
 *  that npm brings, so it moves over when it belongs to the same version. */
function letGo(before, modules) {
  const [old, now] = [before, modules].map((dir) => path.join(dir, 'electron'));
  const version = (dir) => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version; } catch { return ''; } };
  try {
    if (version(now) && version(now) === version(old) && fs.existsSync(path.join(old, 'path.txt')) && !fs.existsSync(path.join(now, 'path.txt'))) {
      remove(path.join(now, 'dist'));
      replaceFile(path.join(old, 'dist'), path.join(now, 'dist'));
      replaceFile(path.join(old, 'path.txt'), path.join(now, 'path.txt'));
    }
  } catch { /* the window is fetched again when it is wanted */ }
  try { remove(before); } catch { /* a file is still in use: the next start removes it */ }
}

/** Fetch all parts again. What was here is put aside, and put back unless the new ones are whole. */
function fetchAgain({ base, modules, before, install }) {
  const withWindow = fs.existsSync(path.join(modules, 'electron'));       // asked before they are moved away
  const cache = path.join(base, '.local', 'npm-cache'), hadCache = fs.existsSync(cache);
  fs.mkdirSync(path.dirname(before), { recursive: true });
  remove(before);
  replaceFile(modules, before);
  let ok = false;
  try { ok = install(base, { withWindow }) && complete(modules) && !missingParts(modules).length; } catch { /* the same as a failure */ }
  if (ok) letGo(before, modules);
  else { remove(modules); replaceFile(before, modules); }
  if (!hadCache) try { remove(cache); } catch { /* it only takes up room */ }
  return ok;
}

/** The look at the parts of one start, and at most one repair. Answers 'whole', 'repaired',
 *  'failed', 'no room', 'gone' (a program file; left alone), 'running' or 'none' (no parts).
 *  running: is another CanUEven using these parts? Asked only before something is changed. */
export async function lookAfterParts({ base, install = npmInstall, running = () => false, say = console.log, mostMs, free = () => { const s = fs.statfsSync(base); return s.bavail * s.bsize; } }) {
  // Always next to node_modules, also when DATA_DIR keeps the person's own files elsewhere: a
  // folder cannot be moved to another disk in one go.
  const modules = path.join(base, 'node_modules'), before = path.join(base, '.local', 'parts-before'), listFile = path.join(base, '.local', 'parts.json');
  if (fs.existsSync(before)) {                                            // the window was closed during a repair
    if (await running()) return 'running';
    if (complete(modules)) letGo(before, modules);
    else { remove(modules); replaceFile(before, modules); }
  }
  if (!complete(modules)) return 'none';                                  // the start file fetches them

  const list = readList(listFile);
  let damaged, gone = [], what = 'file';
  if (list?.lock === stamp(modules)) ({ damaged, gone } = compareParts(modules, list, { mostMs }));
  else { damaged = missingParts(modules); what = 'part'; }
  if (gone.length) {
    say('  App parts:   A program file of CanUEven is gone. A security tool on this computer may have');
    say(`${GAP}removed it, so it is not fetched again. On a company computer, ask IT.`);
    say(`${GAP}Typed questions may still work.`);
    return 'gone';
  }
  if (!damaged.length) {
    if (what === 'part') writeList(listFile, modules);
    return 'whole';
  }
  if (await running()) return 'running';
  const how = damaged.length === 1 ? `one ${what} is` : `${damaged.length} ${what}s are`;
  if (free() < ROOM) {
    say(`  App parts:   ${how} damaged or gone, and there is not enough room on the disk to repair that.`);
    say(`${GAP}Free about 1 GB, then start CanUEven again.`);
    return 'no room';
  }
  say(`  App parts:   ${how} damaged or gone.`);
  say(`${GAP}Fetching the parts again (one time, can take a few minutes)...`);
  let ok = false;
  try { ok = fetchAgain({ base, modules, before, install }); } catch { /* a file is in use: the next start puts back what is still aside */ }
  if (!ok) { say(`${GAP}That did not work. CanUEven tries again at the next start.`); return 'failed'; }
  writeList(listFile, modules);
  say('  App parts:   repaired.');
  return 'repaired';
}
