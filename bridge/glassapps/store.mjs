// The apps for the glasses on disk: a folder each in bridge/apps, which Git and the updater leave
// alone. app.js and about.json are the app; data.json is what it kept (g.save) and allowed.json
// what the owner said yes to. The ones that come with CanUEven stand in included/, and get a
// folder in bridge/apps only for what they keep.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newAppId } from '../apps.mjs';
import { replaceFile } from '../update.mjs';
import { oneLine } from './screen.mjs';
import { LIMITS } from './box.mjs';
import { tidyCode } from './hints.mjs';
import { checkHears } from './hears.mjs';
import { joined } from '../builder/stays.mjs';
import { isChinese, plainSaveError } from '../lib.mjs';
import { mentions } from '../memory/find.mjs';
import { telling, zhTelling, split, plainZh } from '../features/kept.mjs';

// The order of those that come with CanUEven: for work and the day first. FUN stand after them, under a heading of their own.
const FIRST = ['two-hour-plan', 'work-bars', 'my-week', 'fair-talk', 'next-meeting', 'meeting-pilot', 'day-board', 'promises', 'focus-tree', 'habits', 'last-time', 'ready-together'];
const FUN = ['friend-sky', 'score', 'spin-it', 'draw-this', 'three-cards', 'mind-reader', 'look-up'];
const place = (id) => { const at = [...FIRST, ...FUN].indexOf(id); return at < 0 ? FIRST.length - 0.5 : at; };      // one that is in neither list: after those for work
const MOST_VERSIONS = 10;
const INCLUDED = path.join(path.dirname(fileURLToPath(import.meta.url)), 'included');
const plain = (message, status = 400) => Object.assign(new Error(message), { status });
const gone = () => plain('That app is not here any more.', 404);
const OWN = /^[a-f0-9]{12}$/, COMES_WITH = /^[a-z][a-z0-9-]{0,40}$/;

/** A subject an app may ask the memory about: telling words only, so that "the" or "my" does not stand for all of it. */
function isSubject(s) {
  if (isChinese(s)) return /^\p{Script=Han}{2,}$/u.test(s) && zhTelling(s).join('') === plainZh(s) && mentions({ said: s }, s);
  const words = split(s);
  return words.length > 0 && words.every((w) => /^\p{L}{3,}$/u.test(w)) && telling(s).length === words.length && mentions({ said: s }, s);
}
/** "about" of the memory: 1 to 6 subjects, or an error in plain words. */
function subjects(list) {
  const all = [...new Set((Array.isArray(list) ? list : []).map((s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '')))];
  if (!all.length || all.length > 6 || !all.every((s) => s.length <= 30 && isSubject(s))) throw plain('"memory" needs "about": one to six short subjects, such as "kitchen" (three letters or more, or two Chinese characters).');
  return all;
}
/** about.json, tidied: { kind, name, about, uses: [{ connector, tools, why }] }, or an error in plain words. */
export function checkAbout(about) {
  if (!about || typeof about !== 'object' || Array.isArray(about)) throw plain('about.json has to be an object with a name.');
  const name = oneLine(typeof about.name === 'string' ? about.name : '', 40);
  if (!name) throw plain('The app needs a name.');
  const uses = new Map();
  for (const u of Array.isArray(about.uses) ? about.uses.slice(0, 10) : []) {
    const connector = typeof u?.connector === 'string' ? u.connector.trim() : '';
    const tools = (Array.isArray(u?.tools) ? u.tools : []).filter((t) => typeof t === 'string' && /^[\w./-]{1,128}$/.test(t)).slice(0, 40);
    if (!/^[\w.:-]{1,100}$/.test(connector)) throw plain('Each entry in "uses" needs the id of a connector.');
    if (!tools.length) throw plain(`"uses" has to name the tools of "${connector}" that the app needs.`);
    const before = uses.get(connector);
    // CanUEven's own memory is no connector: it has one tool, and the app names what it is about (api.md)
    if (connector === 'memory' && tools.some((t) => t !== 'lines')) throw plain('"memory" has one tool: "lines".');
    const own = connector === 'memory' ? { about: subjects([...(before?.about ?? []), ...(Array.isArray(u.about) ? u.about : [])]) } : {};
    uses.set(connector, { connector, tools: [...new Set([...(before?.tools ?? []), ...tools])], why: before?.why || oneLine(typeof u.why === 'string' ? u.why : '', 120), whyZh: before?.whyZh || oneLine(typeof u.whyZh === 'string' ? u.whyZh : '', 120) || undefined, ...own });
  }
  const zh = about.zh && typeof about.zh === 'object' ? { name: oneLine(typeof about.zh.name === 'string' ? about.zh.name : '', 40), about: oneLine(typeof about.zh.about === 'string' ? about.zh.about : '', 160) } : null;
  const hears = checkHears(about.hears);
  return { ...(zh?.name ? { zh } : {}), ...(hears ? { hears } : {}), kind: 'glasses', name, about: oneLine(typeof about.about === 'string' ? about.about : '', 160), uses: [...uses.values()] };
}

/** The same app as somebody who reads Chinese sees it: its Chinese name, sentence and reasons, where it has them. */
export async function inWords(app, lang, script = async (t) => t) {
  if (lang === 'en' || !app) return app;
  const uses = await Promise.all((app.uses ?? []).map(async (u) => ({ ...u, why: u.whyZh ? await script(u.whyZh) : u.why })));
  return app.zh ? { ...app, name: await script(app.zh.name), about: app.zh.about ? await script(app.zh.about) : app.about, uses } : { ...app, uses };
}

export function makeGlassStore(dir, { included = INCLUDED } = {}) {
  const isOwn = (id) => OWN.test(String(id));
  const folder = (id) => { if (!isOwn(id) && !COMES_WITH.test(String(id))) throw gone(); return path.join(dir, String(id)); };
  const home = (id) => (isOwn(id) ? folder(id) : path.join(included, path.basename(folder(id))));   // where the app itself stands
  const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  function write(file, text) {
    const fresh = `${file}.${process.pid}.new`;
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
      fs.writeFileSync(fresh, text, { mode: 0o600 });
      replaceFile(fresh, file);
    } catch (e) { try { fs.rmSync(fresh, { force: true }); } catch { /* the first problem is the one to tell */ } throw plain(plainSaveError(e, dir), 500); }
  }
  /** Windows may hold a file for a moment (a virus scanner): tried a few times. */
  function away(what) { try { fs.rmSync(what, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 }); } catch (e) { throw plain(plainSaveError(e, dir), 500); } }
  /** An own app whose about.json cannot be read: it can still be deleted. */
  const broken = (id) => { if (!isOwn(id) || !fs.existsSync(path.join(folder(id), 'app.js'))) return false; try { return readJson(path.join(folder(id), 'about.json')) === null; } catch { return true; } };
  const versions = (id) => { try { return fs.readdirSync(path.join(folder(id), 'before')).filter((n) => /^\d{6}$/.test(n)).sort(); } catch { return []; } };
  const hidden = () => { try { const h = readJson(path.join(dir, 'hidden.json')); return Array.isArray(h) ? h.filter((x) => typeof x === 'string') : []; } catch { return []; } };
  function get(id) {
    let raw;
    if (!isOwn(id) && hidden().includes(id)) throw gone();
    try { raw = readJson(path.join(home(id), 'about.json')); } catch { throw gone(); }
    if (raw?.kind !== 'glasses') throw gone();
    // a line of "hears" that cannot be used keeps no app from opening: it then hears nothing
    let tidy; try { tidy = checkAbout(raw); } catch (e) { if (!raw.hears) throw e; tidy = checkAbout({ ...raw, hears: undefined }); }
    return { ...raw, hears: undefined, ...tidy, id, included: !isOwn(id), fun: !isOwn(id) && FUN.includes(id), canUndo: isOwn(id) && versions(id).length > 0 };
  }
  const names = (where, good) => { try { return fs.readdirSync(where, { withFileTypes: true }).filter((e) => e.isDirectory() && good.test(e.name)).map((e) => e.name); } catch { return []; } };
  return {
    get,
    /** The owner's own, newest first, then the ones that came with CanUEven, those for work first. fun: one to play with friends. */
    list() {
      const all = [...names(dir, OWN), ...names(included, COMES_WITH)].map((id) => { try { return get(id); } catch { return broken(id) ? { id, name: 'A damaged app', about: 'Its files cannot be read. It can only be deleted.', uses: [], included: false, canUndo: false, broken: true } : null; } }).filter(Boolean);
      return all.sort((a, b) => a.included - b.included || (b.updated || 0) - (a.updated || 0) || (a.included ? place(a.id) - place(b.id) : 0) || a.name.localeCompare(b.name));
    },
    code(id) {
      get(id);
      try { return fs.readFileSync(path.join(home(id), 'app.js'), 'utf8'); } catch { throw gone(); }
    },
    /** One screen of an app that comes with CanUEven, with made-up data (test/make-samples.mjs): { en, zh }, each { shapes, words, bottom }; or null. */
    sample(id) { try { return isOwn(id) ? null : readJson(path.join(home(id), 'sample.json')); } catch { return null; } },
    /** A new app (id left out) or a new version of one. Answers the id. What else about holds is kept as it is. */
    save(id, about, code) {
      code = tidyCode(code);
      if (Buffer.byteLength(code) > LIMITS.code) throw plain(`The app is too long: ${LIMITS.code / 1024} KB at most.`);
      id ||= newAppId();
      if (!isOwn(id)) throw plain('An app that comes with CanUEven cannot be changed. Save it as one of your own.');
      const at = folder(id), now = Date.now(), tidy = checkAbout(about);
      let before = null;
      try { before = readJson(path.join(at, 'about.json')); } catch { /* a new one */ }
      if (before) {
        const last = versions(id), next = String(Number(last.at(-1) ?? 0) + 1).padStart(6, '0'), to = path.join(at, 'before', next);
        for (const f of ['app.js', 'about.json']) write(path.join(to, f), fs.readFileSync(path.join(at, f), 'utf8'));
        for (const old of [...last, next].slice(0, -MOST_VERSIONS)) away(path.join(at, 'before', old));
      }
      // hears and recipe (see hears.mjs) go with the code they were made for: a new version has them only when it brings them
      const stays = before ? joined(before.stays, about.stays) : about.stays;
      // the mark first: if the rest cannot be written, new code never stands beside an old "free"
      if (before && before.stays !== stays) write(path.join(at, 'about.json'), `${JSON.stringify({ ...before, stays }, null, 1)}\n`);
      write(path.join(at, 'app.js'), code);
      write(path.join(at, 'about.json'), `${JSON.stringify({ ...before, recipe: undefined, hears: undefined, ...about, ...tidy, id: undefined, included: undefined, fun: undefined, canUndo: undefined, stays, created: before?.created ?? now, updated: now }, null, 1)}\n`);
      return id;
    },
    /** Back to the version before the last change. */
    undo(id) {
      const last = versions(id).at(-1);
      if (!isOwn(id) || !last) throw plain('There is no earlier version to go back to.', 409);
      const from = path.join(folder(id), 'before', last);
      let files;
      try { files = ['app.js', 'about.json'].map((f) => [f, fs.readFileSync(path.join(from, f), 'utf8')]); checkAbout(JSON.parse(files[1][1])); }
      catch { throw plain('The earlier version is damaged, so the app stays as it is.', 409); }
      // what was made while Work IQ was on may have gone into what the app kept or was called: the mark stays
      const old = JSON.parse(files[1][1]); files[1][1] = `${JSON.stringify({ ...old, stays: joined(old.stays, get(id).stays) }, null, 1)}\n`;
      for (const [f, text] of files) write(path.join(folder(id), f), text);
      away(from);
    },
    /** For good, with what it kept. One that comes with CanUEven is only put away. */
    remove(id) {
      if (!broken(id)) get(id);
      away(folder(id));
      if (!isOwn(id)) write(path.join(dir, 'hidden.json'), JSON.stringify([...new Set([...hidden(), id])]));
    },
    /** Only the model on this computer may see its words and code. Not known counts as yes; those that come with CanUEven are public. */
    stays: (id) => isOwn(id) && get(id).stays !== false,
    /** Something was said into it, or a model answered it, while Work IQ was on. What it knows since then goes to no cloud service. */
    heardWork(id) { get(id); const f = path.join(folder(id), 'workiq.json'); if (!fs.existsSync(f)) write(f, '{}'); },
    knowsWork: (id) => fs.existsSync(path.join(folder(id), 'workiq.json')),
    putAway: hidden,
    bringBack() { fs.rmSync(path.join(dir, 'hidden.json'), { force: true }); },

    // what it kept, and what it may do
    kept(id) { const at = folder(id); try { const d = readJson(path.join(at, 'data.json')); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; }
      catch (e) { if (e instanceof SyntaxError) try { replaceFile(path.join(at, 'data.json'), path.join(at, 'data.damaged.json')); } catch { /* then the next save takes its place */ } return {}; } },
    keep(id, data) { get(id); write(path.join(folder(id), 'data.json'), JSON.stringify(data)); },
    /** Nothing is kept any more, as before the first time. */
    keepNothing(id) { away(path.join(folder(id), 'data.json')); },
    keptSize(id) { try { return fs.statSync(path.join(folder(id), 'data.json')).size; } catch { return 0; } },
    forgetKept(id) { for (const f of ['data.json', 'data.damaged.json', 'workiq.json']) away(path.join(folder(id), f)); },
    allowed(id) {
      const at = folder(id);
      try { const a = readJson(path.join(at, 'allowed.json')); return { looked: a.looked === true, ...(a.memory === true ? { memory: true } : {}), yes: (Array.isArray(a.yes) ? a.yes : []).filter((y) => y && typeof y.connector === 'string' && Array.isArray(y.tools)) }; }
      catch (e) { return { looked: e.code !== 'ENOENT', ...(e.code !== 'ENOENT' ? { memory: true } : {}), yes: [] }; }                // damaged: it may have looked, so the rule for cloud models stays
    },
    allow(id, allowed) { get(id); write(path.join(folder(id), 'allowed.json'), JSON.stringify(allowed, null, 1)); },
  };
}
