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
import { letGo, sumOf, useAgain } from './fetch-parts.mjs';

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
const isAbsent = (e) => e.code === 'ENOENT' || e.code === 'ENOTDIR';
/** -1: not there. null: it is there, but another program (a virus scanner) holds it: no reason to fetch anything. */
const sizeOf = (file) => { try { return fs.statSync(file).size; } catch (e) { return isAbsent(e) ? -1 : null; } };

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
    if (now === size || now === null) continue;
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
    try { JSON.parse(fs.readFileSync(path.join(modules, where.slice('node_modules/'.length), 'package.json'), 'utf8').replace(/^\uFEFF/, '')); return false; } catch (e) { return e instanceof SyntaxError || isAbsent(e); }
  }).map(([where]) => `${where.slice('node_modules/'.length)}/package.json`);
}

function readList(file) {
  try {
    const list = JSON.parse(fs.readFileSync(file, 'utf8'));
    return typeof list.lock === 'string' && Number.isInteger(list.first) && list.files && Object.values(list.files).every(Number.isInteger) && Array.isArray(list.again ?? []) ? list : null;
  } catch { return null; }                                                // the first start, or the list itself is damaged
}
/** again: the files a repair has just brought back. kept: the list as it was, when the parts are
 *  the same. Else the content of each file is noted, while the parts are new (about a second, once),
 *  for a later repair or update (useAgain). */
function writeList(file, modules, again, kept) {
  try {
    const list = kept ?? listParts(modules);
    // a file that another program holds has no note, and its part is then fetched again
    const sum = (rel) => { try { return sumOf(path.join(modules, rel)); } catch { return ''; } };
    const sums = kept?.sums ?? Object.fromEntries(Object.keys(list.files).map((rel) => [rel, sum(rel)]));
    const text = JSON.stringify({ lock: stamp(modules), again, first: list.first, files: list.files, sums });
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(`${file}.new`, text);
    replaceFile(`${file}.new`, file);
  } catch { /* no list: the next start writes it */ }
}

const remove = (dir) => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
const inFolder = /^parts-(\d+)$/;                                         // .local/parts-<process>: parts that are being fetched
/** Clear what a repair left behind whose window was closed. One that is still at work is left alone. */
function clearLeftOver(local) {
  let names = [];
  try { names = fs.readdirSync(local); } catch { /* the first start */ }
  for (const name of names) {
    const by = Number(name.match(inFolder)?.[1]);
    if (!by) continue;
    try { process.kill(by, 0); continue; } catch (e) { if (e.code === 'EPERM') continue; }   // 0: only asks whether it is there
    try { remove(path.join(local, name)); } catch { /* it only takes up room */ }
  }
}

/** Fetch what is damaged again, into a folder of its own; what is whole is used again (useAgain). The old ones stay where they are until the
 *  new ones are whole: a repair without internet, or whose window is closed, takes nothing away. */
async function fetchAgain({ base, modules, before, install, running }) {
  const local = path.dirname(before), place = path.join(local, `parts-${process.pid}`), fresh = path.join(place, 'node_modules');
  const cache = path.join(local, 'npm-cache'), hadCache = fs.existsSync(cache);
  try {
    remove(place);
    fs.mkdirSync(place, { recursive: true });
    for (const name of ['package.json', 'package-lock.json', '.npmrc']) if (fs.existsSync(path.join(base, name))) fs.copyFileSync(path.join(base, name), path.join(place, name));
    if (useAgain(modules, fresh, path.join(local, 'parts.json'))) {       // and the fetch in "place" uses them again from there
      fs.copyFileSync(lockOf(modules), lockOf(fresh));
      fs.mkdirSync(path.join(place, '.local'));
      fs.copyFileSync(path.join(local, 'parts.json'), path.join(place, '.local', 'parts.json'));
    }
    if (!install(place, { withWindow: fs.existsSync(path.join(modules, 'electron')) }) || !complete(fresh) || missingParts(fresh).length) return 'failed';
    if (await running()) return 'running';                                // started in another window meanwhile
    remove(before);
    replaceFile(modules, before);
    for (let tries = 0; ; tries++) {                                      // a virus scanner may still be reading the new files
      try { replaceFile(fresh, modules); break; } catch (e) { if (tries >= 9) { replaceFile(before, modules); throw e; } }
    }
    await letGo(before, modules);
    return 'repaired';
  } catch { return 'failed'; } finally {
    for (const dir of [place, ...(hadCache ? [] : [cache])]) try { remove(dir); } catch { /* it only takes up room */ }
  }
}

/** The look at the parts of one start, and at most one repair. Answers 'whole', 'repaired',
 *  'failed', 'no room', 'gone' (a program file; left alone), 'again' (damaged once more after a
 *  repair; left alone), 'running' or 'none' (no parts).
 *  running: is another CanUEven using these parts? Asked only before something is changed. */
export async function lookAfterParts({ base, install = npmInstall, running = () => false, say = console.log, mostMs, free = () => { const s = fs.statfsSync(base); return s.bavail * s.bsize; } }) {
  // Always next to node_modules, also when DATA_DIR keeps the person's own files elsewhere: a
  // folder cannot be moved to another disk in one go.
  clearLeftOver(path.join(base, '.local'));
  const modules = path.join(base, 'node_modules'), before = path.join(base, '.local', 'parts-before'), listFile = path.join(base, '.local', 'parts.json');
  if (fs.existsSync(before)) {                                            // the window was closed at the very end of a repair
    if (await running()) return 'running';
    if (complete(modules)) await letGo(before, modules);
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
    // after a repair only the note of it goes: what was noted of the new parts stays
    if (what === 'part') writeList(listFile, modules);
    else if (list.again) writeList(listFile, modules, undefined, list);
    return 'whole';
  }
  // Something takes these files away or changes them each time (a security tool, a program that
  // synchronises the folder): fetching them at every start would be a way around it, and slow.
  if (what === 'file' && list.again && damaged.every((rel) => list.again.includes(rel))) {
    say('  App parts:   Files that were just repaired are damaged or gone again. A security tool or another');
    say(`${GAP}program on this computer may be doing that, so they are not fetched once more.`);
    say(`${GAP}On a company computer, ask IT.`);
    return 'again';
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
  const answer = await fetchAgain({ base, modules, before, install, running });
  if (answer === 'failed') say(`${GAP}That did not work. CanUEven tries again at the next start.`);
  if (answer !== 'repaired') return answer;
  writeList(listFile, modules, damaged);
  say('  App parts:   repaired.');
  return 'repaired';
}
