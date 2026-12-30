// The apps for the glasses on disk: a folder each in bridge/apps, which Git and the updater leave
// alone. app.js and about.json are the app; data.json is what it kept (g.save) and allowed.json
// what the owner said yes to. The ones that come with CanUEven stand in included/, and get a
// folder in bridge/apps only for what they keep.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newAppId, readKept, readOrNone, unreadable, damaged } from '../apps.mjs';
import { plainSaveError } from '../lib.mjs';
import { replaceFile } from '../update.mjs';
import { oneLine } from './screen.mjs';
import { LIMITS } from './box.mjs';
import { tidyCode } from './hints.mjs';
import { checkHears } from './hears.mjs';
import { joined } from '../builder/stays.mjs';

// The order of those that come with CanUEven: for work and the day first. FUN stand after them, under a heading of their own.
const FIRST = ['home-by', 'two-hour-plan', 'work-bars', 'my-week', 'fair-talk', 'next-meeting', 'meeting-pilot', 'day-board', 'promises', 'focus-tree', 'habits', 'last-time', 'ready-together', 'far-windows', 'paper-kites', 'big-climb', 'door-run', 'money-tank', 'fridge-shelf'];
const FUN = ['friend-sky', 'score', 'spin-it', 'draw-this', 'three-cards', 'mind-reader', 'look-up', 'fair-split', 'coffee-round'];
const place = (id) => { const at = [...FIRST, ...FUN].indexOf(id); return at < 0 ? FIRST.length - 0.5 : at; };      // one that is in neither list: after those for work
const MOST_VERSIONS = 10;
const INCLUDED = path.join(path.dirname(fileURLToPath(import.meta.url)), 'included');
const plain = (message, status = 400) => Object.assign(new Error(message), { status });
const gone = () => plain('That app is not here any more.', 404);
const OWN = /^[a-f0-9]{12}$/, COMES_WITH = /^[a-z][a-z0-9-]{0,40}$/;

/** "hears" with the lines that cannot be used left out, or null when nothing of it is left. */
function goodHears(hears) {
  const lines = (lang) => (Array.isArray(hears?.[lang]) ? hears[lang] : []).filter((l) => { try { return Boolean(checkHears({ [lang]: [l] })); } catch { return false; } }).slice(0, 8);
  return checkHears({ en: lines('en'), zh: lines('zh') });
}
/** What an app was made from without a model (builder/recipes.mjs): { kind, fields }, or undefined. */
const tidyRecipe = (r) => (r && typeof r === 'object' && /^[a-z]{1,20}$/.test(r.kind) && r.fields && typeof r.fields === 'object' && !Array.isArray(r.fields) ? { kind: r.kind, fields: r.fields } : undefined);
/** about.json, tidied: { kind, name, about, uses: [{ connector, tools, why }], hears?, recipe? }, or an error in plain words. */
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
    uses.set(connector, { connector, tools: [...new Set([...(before?.tools ?? []), ...tools])], why: before?.why || oneLine(typeof u.why === 'string' ? u.why : '', 120), whyZh: before?.whyZh || oneLine(typeof u.whyZh === 'string' ? u.whyZh : '', 120) || undefined });
  }
  const zh = about.zh && typeof about.zh === 'object' ? { name: oneLine(typeof about.zh.name === 'string' ? about.zh.name : '', 40), about: oneLine(typeof about.zh.about === 'string' ? about.zh.about : '', 160) } : null;
  const hears = goodHears(about.hears), recipe = tidyRecipe(about.recipe);
  return { ...(zh?.name ? { zh } : {}), ...(hears ? { hears } : {}), ...(recipe ? { recipe } : {}), kind: 'glasses', name, about: oneLine(typeof about.about === 'string' ? about.about : '', 160), uses: [...uses.values()] };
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
  function write(file, text) {
    const fresh = `${file}.${process.pid}.new`;
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
      fs.writeFileSync(fresh, text, { mode: 0o600, flush: true });
      replaceFile(fresh, file);
    } catch (e) { try { fs.rmSync(fresh, { force: true }); } catch { /* the first problem is the one to tell */ } throw plain(plainSaveError(e, dir), 500); }
  }
  /** The files of one change, all or none: when one cannot be written, those before it go back as they were. */
  function together(files) {
    const had = files.map(([file]) => readKept(file));
    let done = 0;
    try { for (const [file, text] of files) { write(file, text); done++; } }
    catch (e) {
      for (let i = 0; i < done; i++) try { if (had[i] === null) away(files[i][0]); else write(files[i][0], had[i]); } catch { /* the first problem is the one to tell */ }
      throw e;
    }
  }
  /** Windows may hold a file for a moment (a virus scanner): tried a few times. */
  function away(what) { try { fs.rmSync(what, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 }); } catch (e) { throw plain(plainSaveError(e, dir), 500); } }
  const awayVersion = (at) => { away(path.join(at, 'about.json')); away(at); };
  const isObject = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
  const parsed = (text) => { try { return JSON.parse(text ?? ''); } catch { return null; } };
  /** An own app that is there and whose about.json is damaged: it can still be deleted. One that is gone or held by another program is an error. */
  const broken = (id) => { try { get(id); return false; } catch (e) { if (e.status === 404 || e.code === 'held') throw e; return true; } };
  // what is about to be written needs them for sure; a screen does without for a moment
  const versionsForSure = (id) => (readOrNone(() => fs.readdirSync(path.join(folder(id), 'before'))) ?? []).filter((n) => /^\d{6}$/.test(n) && readOrNone(() => fs.statSync(path.join(folder(id), 'before', n, 'about.json'))) !== null).sort();   // about.json is written last and goes first: without it, a save or a removal was cut off
  const versions = (id) => { try { return versionsForSure(id); } catch { return []; } };
  /** The newest earlier version that still showed what was saved (none of its "hides", maker.mjs), by its folder's name. */
  const showing = (id, names) => names.findLast((n) => { const a = parsed(readKept(path.join(folder(id), 'before', n, 'about.json'))); return isObject(a) && !a.hides; });
  let lastHidden = [];
  const setAside = new Set();                // whose kept file was damaged and put aside, and nobody was told yet
  const hiddenForSure = () => { const h = parsed(readKept(path.join(dir, 'hidden.json'))); return (lastHidden = Array.isArray(h) ? h.filter((x) => typeof x === 'string') : []); };
  const hidden = () => { try { return hiddenForSure(); } catch { return lastHidden; } };
  // about.json of an app that comes with CanUEven changes only with an update: read again only when the file has changed
  const shipped = new Map();                                               // id -> { mark, text }
  function aboutText(id) {
    const file = path.join(home(id), 'about.json');
    if (isOwn(id)) return readKept(file);
    let mark = '';
    try { const s = fs.statSync(file, { throwIfNoEntry: false }); if (s) mark = `${s.mtimeMs} ${s.size}`; } catch { /* the reading says what is wrong */ }
    const was = shipped.get(id);
    if (mark && was?.mark === mark) return was.text;
    const text = readKept(file);
    if (mark && text !== null) shipped.set(id, { mark, text });
    return text;
  }
  /** away: the ones put away, when the caller has read them already. */
  function get(id, away = null) {
    if (!isOwn(id) && (away ?? hidden()).includes(id)) throw gone();
    const text = aboutText(id), raw = parsed(text);
    if (raw?.kind !== 'glasses') throw isOwn(id) && (text !== null || fs.existsSync(path.join(home(id), 'app.js'))) ? damaged() : gone();
    // a line of "hears" that cannot be used keeps no app from opening: it then hears nothing
    let tidy; try { tidy = checkAbout(raw); } catch (e) { if (!raw.hears) throw e; tidy = checkAbout({ ...raw, hears: undefined }); }
    return { ...raw, hears: undefined, recipe: undefined, ...tidy, id, included: !isOwn(id), fun: !isOwn(id) && FUN.includes(id), canUndo: isOwn(id) && versions(id).length > 0 };
  }
  const names = (where, good) => { try { return fs.readdirSync(where, { withFileTypes: true }).filter((e) => e.isDirectory() && good.test(e.name)).map((e) => e.name); } catch { return []; } };
  return {
    get,
    /** The owner's own, newest first, then the ones that came with CanUEven, those for work first. fun: one to play with friends. */
    list() {
      const put = hidden();                                                 // read once, not once for each app
      const all = [...names(dir, OWN), ...names(included, COMES_WITH)].map((id) => { try { return get(id, put); } catch (e) { return e.status === 404 || (!isOwn(id) && e.code !== 'held') ? null : { ...unreadable(id, e, isOwn(id) && versions(id).length > 0), uses: [], included: !isOwn(id) }; } }).filter(Boolean);
      return all.sort((a, b) => a.included - b.included || (b.updated || 0) - (a.updated || 0) || (a.included ? place(a.id) - place(b.id) : 0) || a.name.localeCompare(b.name));
    },
    code(id) {
      get(id);
      const code = readKept(path.join(home(id), 'app.js'));
      if (code === null) throw gone();
      return code;
    },
    /** One screen of an app that comes with CanUEven, with made-up data (test/make-samples.mjs): { en, zh }, each { shapes, words, bottom }; or null. */
    sample(id) { try { return isOwn(id) ? null : JSON.parse(readKept(path.join(home(id), 'sample.json'))); } catch { return null; } },
    /** For an app whose last changes hide what it had saved: the version that still showed it, { about, code }; or null. */
    shown(id) {
      const n = isOwn(id) && showing(id, versions(id));
      if (!n) return null;
      const from = path.join(folder(id), 'before', n), about = parsed(readKept(path.join(from, 'about.json'))), code = readKept(path.join(from, 'app.js'));
      return about && code !== null ? { about, code } : null;
    },
    /** A new app (id left out) or a new version of one. Answers the id. What else about holds is kept as it is. */
    save(id, about, code) {
      code = tidyCode(code);
      if (Buffer.byteLength(code) > LIMITS.code) throw plain(`The app is too long: ${LIMITS.code / 1024} KB at most.`);
      id ||= newAppId();
      if (!isOwn(id)) throw plain('An app that comes with CanUEven cannot be changed. Save it as one of your own.');
      const at = folder(id), now = Date.now(), tidy = checkAbout(about);
      const was = readKept(path.join(at, 'about.json')), before = isObject(parsed(was)) ? parsed(was) : null;      // null: a new one, or damaged
      const last = before ? versionsForSure(id) : [], next = String(Number(last.at(-1) ?? 0) + 1).padStart(6, '0'), to = path.join(at, 'before', next), old = before && readKept(path.join(at, 'app.js'));
      try {
        if (before) for (const [f, text] of [['app.js', old], ['about.json', was]]) { if (text === null) throw gone(); write(path.join(to, f), text); }
        // hears and recipe (see hears.mjs) go with the code they were made for: a new version has them only when it brings them
        const stays = before || was !== null ? joined(before?.stays, about.stays) : about.stays;      // damaged: not known
        // the mark first: if the rest cannot be written, new code never stands beside an old "free"
        if (before && before.stays !== stays) write(path.join(at, 'about.json'), `${JSON.stringify({ ...before, stays }, null, 1)}\n`);
        together([[path.join(at, 'app.js'), code], [path.join(at, 'about.json'), `${JSON.stringify({ ...before, recipe: undefined, hears: undefined, hides: undefined, ...about, ...tidy, id: undefined, included: undefined, fun: undefined, canUndo: undefined, stays, created: before?.created ?? now, updated: now }, null, 1)}\n`]]);
      } catch (e) {
        // nothing was changed, so nothing is kept of it either. Only if the old code could not be put back, this copy is the one that has it
        if (before) try { if (old === null || readKept(path.join(at, 'app.js')) === old) awayVersion(to); } catch { /* the first problem is the one to tell */ }
        throw e;
      }
      if (before) {
        // the one that still shows what was saved stays, however many changes come after: "undo that" goes back to it
        const all = [...last, next], keep = about.hides ? showing(id, all) : undefined;
        for (const n of all.filter((n) => n !== keep).slice(0, -MOST_VERSIONS)) try { awayVersion(path.join(at, 'before', n)); } catch { /* it is saved: one version too many goes with the next change */ }
      }
      return id;
    },
    /** Back to the version before the last change. named: gives the name it comes back with, since another app can have its old one now. */
    undo(id, named = (name) => name) {
      const last = isOwn(id) && versionsForSure(id).at(-1), stays = broken(id) || get(id).stays;      // damaged: its mark is not known, so it stays here
      if (!last) throw plain('There is no earlier version to go back to.', 409);
      const from = path.join(folder(id), 'before', last);
      const files = ['app.js', 'about.json'].map((f) => [f, readKept(path.join(from, f))]);
      try { if (files[0][1] === null) throw gone(); checkAbout(JSON.parse(files[1][1])); }
      catch { throw plain('The earlier version is damaged, so the app stays as it is.', 409); }
      // what was made while Work IQ was on may have gone into what the app kept or was called: the mark stays
      const old = JSON.parse(files[1][1]); files[1][1] = `${JSON.stringify({ ...old, name: named(old.name), stays: joined(old.stays, stays) }, null, 1)}\n`;
      together(files.map(([f, text]) => [path.join(folder(id), f), text]));
      awayVersion(from);
    },
    /** For good, with what it kept. One that comes with CanUEven is only put away. */
    remove(id) {
      broken(id);                                                          // gone, or held by another program: said before anything is deleted
      const own = isOwn(id), others = own ? [] : hiddenForSure(), note = path.join(dir, 'hidden.json');
      // one that comes with CanUEven is noted as put away first: a full disk stops here, and nothing is gone yet
      if (!own) write(note, JSON.stringify([...new Set([...others, id])]));
      // what it kept goes before the folder: if something cannot be deleted, the app is still listed and can be deleted again
      try {
        for (const kept of ['data.json', 'data.damaged.json', 'data.damaged.2.json', 'allowed.json']) away(path.join(folder(id), kept));
        away(folder(id));
      } catch (e) { if (!own) try { write(note, JSON.stringify(others)); } catch { /* it stays put away */ } throw e; }
      setAside.delete(id);
    },
    /** Only the model on this computer may see its words and code. Not known counts as yes; those that come with CanUEven are public. */
    stays: (id) => isOwn(id) && get(id).stays !== false,
    /** Something was said into it, or a model answered it, while Work IQ was on. What it knows since then goes to no cloud service. */
    heardWork(id) { broken(id); const f = path.join(folder(id), 'workiq.json'); if (!fs.existsSync(f)) write(f, '{}'); },
    knowsWork(id) { const f = path.join(folder(id), 'workiq.json'); try { fs.statSync(f); return true; } catch (e) { return e.code !== 'ENOENT'; } },
    putAway: hidden,
    bringBack() { away(path.join(dir, 'hidden.json')); },

    // what it kept, and what it may do
    /** Damaged: put aside, so that the next save does not write over it. The first copy stays (it may hold the most), and the newest. */
    kept(id) {
      const at = folder(id), file = path.join(at, 'data.json'), text = readKept(file), d = parsed(text), first = path.join(at, 'data.damaged.json');
      if (text === null || isObject(d)) return d ?? {};
      try { replaceFile(file, fs.existsSync(first) ? path.join(at, 'data.damaged.2.json') : first); } catch (e) { throw Object.assign(plain(plainSaveError(e, dir), 500), { code: 'held' }); }
      setAside.add(id);
      return {};
    },
    /** Is a damaged file of what it kept put aside? */
    keptAside: (id) => ['data.damaged.json', 'data.damaged.2.json'].some((f) => fs.existsSync(path.join(folder(id), f))),
    /** true once after what it kept was put aside as damaged. */
    toldAside: (id) => setAside.delete(id),
    keep(id, data) { broken(id); write(path.join(folder(id), 'data.json'), JSON.stringify(data)); },
    /** Nothing is kept any more, as before the first time. */
    keepNothing(id) { away(path.join(folder(id), 'data.json')); },
    /** Of everything it kept, also what was set aside as damaged: that is kept too. */
    keptSize(id) { return ['data.json', 'data.damaged.json', 'data.damaged.2.json'].reduce((n, f) => { try { return n + fs.statSync(path.join(folder(id), f)).size; } catch { return n; } }, 0); },
    forgetKept(id) {
      setAside.delete(id); for (const f of ['data.json', 'data.damaged.json', 'data.damaged.2.json', 'workiq.json']) away(path.join(folder(id), f));
      // nothing is hidden any more that an undo could bring back (its "hides", maker.mjs). It is deleted even when this cannot be written
      try { const file = path.join(folder(id), 'about.json'), a = isOwn(id) ? parsed(readKept(file)) : null; if (isObject(a) && a.hides) write(file, `${JSON.stringify({ ...a, hides: undefined }, null, 1)}\n`); } catch { /* only the line about it stays */ }
    },
    allowed(id) {
      const text = readKept(path.join(folder(id), 'allowed.json')), a = parsed(text);
      if (!isObject(a)) return { looked: text !== null, damaged: text !== null, yes: [], from: [] };   // damaged: it may have looked, so the rule for cloud models stays
      const yes = (Array.isArray(a.yes) ? a.yes : []).filter((y) => y && typeof y.connector === 'string' && Array.isArray(y.tools));
      // every yes is in from, also in a file written before there was a from: one that is taken back now stays there
      return { looked: a.looked === true, yes, from: [...(Array.isArray(a.from) ? a.from : []), ...yes].filter((y) => y && typeof y.connector === 'string') };
    },
    /** What it may use, for the screens: they do without for a moment when the file cannot be opened. */
    mayUse(id) { try { return this.allowed(id).yes.map(({ connector, name }) => ({ connector, name })); } catch { return []; } },
    /** from: what it may have something of. A yes that is taken back stays here until the connection itself goes. */
    allow(id, allowed) {
      broken(id);
      const from = new Map([...(allowed.from ?? []), ...(allowed.yes ?? [])].map(({ connector, made }) => [JSON.stringify([connector, made]), { connector, made }]));
      write(path.join(folder(id), 'allowed.json'), JSON.stringify({ ...allowed, from: [...from.values()] }, null, 1));
    },
  };
}
