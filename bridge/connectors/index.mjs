// Connectors: the owner's own calendar, to-dos, notes and other services, for questions and for
// apps on the glasses. api.md in this folder says what the rest of CanUEven may use and expect.
//
// Every use goes through call() below, which holds the rules:
//   - only what the owner has connected, and only the tools that are switched on;
//   - a tool that does not clearly only read needs a yes for that one use, given to exactly what is sent;
//   - what comes back is cut to a size, cleaned of invisible marks, and is only ever text and data;
//   - no address, key or sign-in is in anything list(), tools() or call() answers, or in an error.
import crypto from 'node:crypto';
import { makeStore, plain } from './store.mjs';
import { onlyReads, removes, argsOf, checkArgs, linesOf, titleOf, oneLine, seen, seenAll } from './rules.mjs';
import { careful, notDone, whyNot } from './known.mjs';
import { isLocalUrl, parseCommand } from '../lib.mjs';
import { exampleDriver } from './example.mjs';
import { calendarDriver, calendarAddress } from './calendar.mjs';
import { serviceClient } from './service.mjs';
import { programDriver } from './program.mjs';
import { beginSignIn, renew, giveBack, stale } from './signin.mjs';
import { typedAddress } from './web.mjs';
import { SERVICES } from './catalog.mjs';
import { hasTodos, withShared } from './shared.mjs';
import { named, found, shown, sayThing } from './looked.mjs';

const MOST_TEXT = 200000;                  // characters of one answer
const PER_MINUTE = 30;                     // uses of connectors by one app, or by questions
const MOST_CONNECTED = 30;
// A service's address and a program's command can carry a key. Which parts do: what is named like one, and a long mix of
// letters and digits with no name. The rest (folders, ordinary words) stays readable in an answer.
const keyed = (name, value) => /key|token|secret|passw|auth|cred|signature/i.test(name) || /^(?=[^\s/\\:]*\d)(?=[^\s/\\:]*[a-z])[^\s/\\:]{16,}$/i.test(value);
function addressKeys(address) {
  let u; try { u = new URL(address); } catch { return []; }
  const path = u.pathname.split('/').filter((x) => keyed('', x)), query = [...u.searchParams].filter(([k, v]) => keyed(k, v)).map(([, v]) => v);
  return path.length || query.length ? [address, ...path, ...query] : [];
}
function commandKeys(command) {
  return command.slice(1).flatMap((a, i) => {
    if (/^https?:\/\//i.test(a)) return addressKeys(a);
    const m = a.match(/^(-{0,2}[\w.-]+)(?:=|:\s+)(.*)$/s), before = command[i], name = m ? m[1] : before.startsWith('-') && i ? before : '', value = m ? m[2] : a;
    return [value, value.split(/\s+/).at(-1)].filter((v) => !v.startsWith('-') && keyed(name, v));
  });
}
/** Takes every key, sign-in and address of this connection out of a text: a service or a program can repeat what it was given. */
function hider(connection, all = true) {
  const secret = connection?.secret ?? {}, found = [secret.key, secret.auth?.keys?.access, secret.auth?.keys?.refresh, secret.auth?.client?.secret];
  if (connection?.kind === 'calendar' && secret.address) { const u = new URL(secret.address); found.push(secret.address, u.pathname + u.search, u.pathname, u.search.slice(1)); }
  if (connection?.kind === 'web' && secret.address) found.push(...addressKeys(secret.address));
  if (secret.command) found.push(...commandKeys(secret.command));
  if (all) for (const a of secret.command?.slice(1) ?? []) found.push(a, a.slice(a.indexOf('=') + 1));
  const list = [...new Set(found)].filter((s) => typeof s === 'string' && s.length >= 6).sort((a, b) => b.length - a.length);
  return (s) => list.reduce((t, x) => t.replaceAll(x, '[hidden]'), String(s ?? ''));
}
const TOOL_NAME = /^[\w.\/-]{1,128}$/;
const DRIVERS = { example: exampleDriver, calendar: calendarDriver, web: webDriver, program: programDriver };

/** A service on the web, with its key or its sign-in, renewed when it runs out. */
function webDriver({ connection, saveAuth }) {
  const secret = connection.secret ?? {};
  let auth = secret.auth ?? null, renewing = null;
  const client = serviceClient(secret.address, {
    name: connection.name,
    async key({ again, last = false }) {
      if (!auth && again) throw Object.assign(plain(`${connection.name} does not accept its key any more. On the computer, under Connectors, disconnect it and connect it again with a new key.`, 'sign-in', 401), { sent: false });
      if (!auth) return secret.key ?? '';
      if (again || (!last && stale(auth.keys))) {                 // last: only to say goodbye, so no new keys are fetched
        // one at a time: a service takes back both keys when an old one is used twice
        renewing ??= renew(secret.address, auth, { name: connection.name }).then((keys) => { auth = { ...auth, keys }; saveAuth(auth); }).finally(() => { renewing = null; });
        await renewing;
      }
      return auth.keys.access;
    },
  });
  return { tools: (o) => client.tools(o), call: (...a) => client.call(...a), stop: () => client.stop(), get auth() { return auth; } };
}

// Somebody is waiting with the glasses on: after SLOW_MS they are told it is slow, after LIMIT_MS it ends.
const SLOW_MS = 10000, LIMIT_MS = 25000;

export function makeConnectors(folder, { now = Date.now, drivers = DRIVERS, slowMs = SLOW_MS, limitMs = LIMIT_MS } = {}) {
  const store = makeStore(folder);
  const open = new Map();                  // id -> { driver, made, tools }
  const used = new Map();                  // who -> times of the last uses
  const gone = new Set();                  // who wants to know when something is disconnected
  const flows = new Map();                 // sign-ins under way: flow -> { state, url, host, id?, error?, stop }

  function driverFor(c) {
    if (!Object.hasOwn(drivers, c.kind)) throw plain(`"${c.name}" needs a newer version of CanUEven.`, 'not-connected');
    // a sign-in that was renewed is written down, but only while this very connection is still there
    const saveAuth = (auth) => { c.secret = { ...c.secret, auth }; if (store.find(c.id)?.made === c.made) change(c.id, (x) => { x.secret = { ...x.secret, auth }; }); };
    return withShared(c.service, drivers[c.kind]({ now, connection: c, saveAuth }));
  }
  function driverOf(c) {
    let o = open.get(c.id);
    if (o && o.made !== c.made) { close(c.id); o = null; }
    if (!o) { o = { made: c.made, tools: null, driver: driverFor(c), again: null }; open.set(c.id, o); }
    return o;
  }
  const close = (id, o) => { open.get(id)?.driver.stop(o); open.delete(id); };
  const change = (id, how) => store.change((d) => { const c = d.list.find((x) => x.id === id); if (c) how(c); return Boolean(c); });
  function connected(id) {
    const c = store.find(String(id));
    if (!c) throw plain('That is not connected. Open Connectors in CanUEven on the computer.', 'not-connected', 404);
    return c;
  }
  /** Runs something at the service, and remembers when it wants the owner to sign in again. */
  async function at(c, how) {
    try { const r = await how(driverOf(c)); if (c.needs) change(c.id, (x) => { if (x.made === c.made) delete x.needs; }); return r; }
    catch (e) {
      if (e.code === 'sign-in' && store.find(c.id)?.made === c.made) {
        const o = open.get(c.id); if (o && e.challenge) o.again = e.challenge;
        // read again: the mark in hand can be one that was taken off a moment ago
        if (!store.find(c.id).needs) change(c.id, (x) => { x.needs = 'sign-in'; });
      }
      e.message = hider(store.find(c.id))(hider(c)(e.message));
      // connected once, so the address was right: a web page or a turn elsewhere is something in between, often a network's sign-in
      if (e.page) e.message = `${c.name} sent a web page instead of an answer. If this network has a sign-in page, sign in there, then ask again. If not, look in its help pages for a new address.`;
      // what a program printed as it stopped is for whoever wrote it
      if (c.kind === 'program' && e.gone) e.message = `The program "${c.name}" stopped. Ask again. If it stops again, check on the computer that it is still installed.`;
      // the owner knows it by its name: "Todoist did not answer", not the address behind it
      if (c.kind === 'web' && ['slow', 'unreachable'].includes(e.code) && c.secret?.address) e.message = e.message.replaceAll(new URL(c.secret.address).host, c.name);
      throw e;
    }
  }
  /** The tools as the service lists them, once a session; kept apart from what the owner chose. */
  const listed = (all) => { const names = new Set(); return (Array.isArray(all) ? all : []).filter((t) => TOOL_NAME.test(t?.name ?? '') && !names.has(t.name) && names.add(t.name)).slice(0, 200); };
  /** A service or a program can repeat the key it was given in what it says about its tools: taken out before anybody sees them. */
  const clean = (v, hide, depth = 0) => (typeof v === 'string' ? hide(v) : depth > 20 || !v || typeof v !== 'object' ? v : Array.isArray(v) ? v.map((x) => clean(x, hide, depth + 1)) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x, hide, depth + 1)])));
  /** One thing asked of a service, with the time limit. It ends as 'slow', whether or not the driver listens to the signal. */
  async function within(c, signal, onSlow, how) {
    const late = new AbortController(), ours = () => plain(`${c.name} is slow and did not answer. Try again in a few minutes.`, 'slow', 504);
    let off = null;
    const ended = new Promise((_, no) => { off = () => no(ours()); late.signal.addEventListener('abort', off, { once: true }); });
    ended.catch(() => {});
    const limit = setTimeout(() => late.abort(), limitMs), slow = onSlow && setTimeout(() => onSlow(c.name), slowMs);
    try {
      const work = how(signal ? AbortSignal.any([signal, late.signal]) : late.signal);
      work.catch(() => {});
      return await Promise.race([work, ended]);
    } catch (e) {
      if (!late.signal.aborted || signal?.aborted) throw e;
      throw Object.assign(ours(), e.sent === false ? { sent: false } : {});
    } finally { clearTimeout(limit); clearTimeout(slow); }
  }
  const rawTools = async (c, { signal = null, fresh = false, onSlow = null } = {}) => {
    const o = driverOf(c);
    // only a list that was really asked for says that the way is open: not the one kept here, nor a calendar's, which asks nothing
    if (!o.tools || fresh || o.old) {
      const again = fresh || Boolean(o.old);
      const ask = async () => listed(await within(c, signal, onSlow, (s) => o.driver.tools({ signal: s, fresh: again })));
      o.tools = c.kind === 'calendar' ? await ask() : await at(c, ask);
      o.old = false;
    }
    const first = hider(c, false), now = hider(store.find(c.id), false), hide = (s) => now(first(s));
    return o.tools.filter((t) => hide(t.name) === t.name).map((t) => clean(t, hide));
  };
  const known = (c, tool) => Object.hasOwn(c.seen, tool.via ?? tool.name);
  /** Only looks: it says so, its name does not say otherwise, and it said so already when the owner connected it. */
  const readsNow = (c, tool) => onlyReads(tool) && c.seen[tool.via ?? tool.name] !== 'changes';
  /** Switched on. One that was not there when the owner connected it waits for the owner. */
  const isOn = (c, tool) => known(c, tool) && !c.off.includes(tool.name) && !(tool.via && c.off.includes(tool.via));
  const viewOf = (c, tool) => ({
    name: tool.name, title: titleOf(tool, SERVICES.find((s) => s.id === c.service)?.name ?? c.name), about: oneLine(tool.description, 500),
    reads: readsNow(c, tool), on: isOn(c, tool), args: argsOf(tool), ...(known(c, tool) ? {} : { isNew: true }), ...(tool.via ? { via: tool.via } : {}),
  });

  function count(who) {
    const t = now(), mine = (used.get(who) ?? []).filter((x) => Math.abs(t - x) < 60000);   // the clock can be set back
    if (mine.length >= PER_MINUTE) throw plain('That asks a connected service too often. Wait a minute.', 'too-many', 429);
    mine.push(t); used.set(who, mine);
    if (used.size > 200) for (const [k, v] of used) if (t - v.at(-1) > 60000) used.delete(k);
  }

  const stopped = () => plain('The sign-in was stopped. To connect the service, begin again under Connectors.', 'stopped');
  const empty = (c) => plain(c.kind === 'web' ? `${c.name} answers, but offers nothing that can be used. Look in your account there what it lets an AI do, or ask your company's administrator, and try again.` : 'It is there, but it offers nothing that can be used. Check that it is the right one.');
  /** The owner has just signed in, so "sign in" is no advice any more. */
  const stillShut = (c) => (e) => { throw e.code === 'sign-in' ? plain(`You signed in, but ${c.name} still does not let you in. Your plan may not include it, or your company has not allowed it: look in your account there, or ask its administrator.`) : e; };

  /** Connect. The tools it has now are the ones the owner said yes to. Nothing is saved when it does not answer. */
  async function add(c, { wanted = () => true } = {}) {
    const { list } = store.read();
    if (list.length >= MOST_CONNECTED) throw plain('That is the most that can be connected. Disconnect something first.');
    const base = c.id.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'service';
    let id = base, stamp = now();
    for (let n = 2; list.some((x) => x.id === id); n++) id = `${base}-${n}`;
    while (list.some((x) => x.made === stamp)) stamp++;
    const fresh = { ...c, id, name: oneLine(c.name, 40) || 'Service', off: [], seen: {}, made: stamp }, driver = driverFor(fresh);
    try {
      const more = await driver.check?.();                                 // a calendar is read once: a wrong address is found now
      if (fresh.named === false && oneLine(more?.name, 40)) fresh.name = oneLine(more.name, 40);        // the second calendar is called what it calls itself
      delete fresh.named;
      const tools = listed(await driver.tools({}));
      if (!tools.length) throw empty(fresh);
      if (tools.some((t) => /^accept[\s._-]*eula$/i.test(t.name))) notWorkIq('Work IQ');
      for (const t of tools) fresh.seen[t.name] = onlyReads(t) ? 'reads' : 'changes';
      if (!wanted()) { if (fresh.secret.auth) giveBack(fresh.secret.address, driver.auth ?? fresh.secret.auth); throw stopped(); }
      if (driver.auth) fresh.secret.auth = driver.auth;
      store.change((d) => { if (d.list.some((x) => x.id === fresh.id)) throw plain('That was just connected. Look at the top of Connectors: it is in the list.'); d.list.push(fresh); });
      open.set(fresh.id, { made: fresh.made, tools, driver, again: null });
      return { id: fresh.id, name: fresh.name, tools: tools.length, ...(more ? { events: more.count } : {}) };
    } catch (e) { driver.stop(); e.message = hider(fresh)(e.message); throw e; }
  }

  // by its name however it is written, by Microsoft's address for it, or by the tool only its program has
  const notWorkIq = (text) => { if (/work[\s._-]*iq|agent365\.svc\.cloud\.microsoft/i.test(text)) throw plain('Work IQ is not a connector: it has rules of its own. Switch it on in Settings.', 'refused'); };

  /** Begins a sign-in in the browser; what() does the rest when the owner is back. */
  async function signIn(address, { challenge, back }, what) {
    const s = await beginSignIn(address, { challenge, name: back }), flow = crypto.randomBytes(12).toString('hex');
    const f = { state: 'waiting', url: s.url, host: s.host, stop: s.stop, at: now() };
    for (const [k, v] of flows) if (now() - v.at > 20 * 60000 || flows.size >= 10) { v.stop(); flows.delete(k); }
    flows.set(flow, f);
    // Stopped in the meantime: the keys that did come are given back, and nothing is saved.
    s.done.then((auth) => { if (f.state === 'waiting') { f.state = 'connecting'; return what(auth, () => f.state === 'connecting'); } giveBack(address, auth); throw stopped(); })
      .then((r) => { f.state = 'done'; f.result = r; }, (e) => { f.state = 'failed'; f.error = e.status ? e.message : 'The sign-in did not work. Try again.'; f.code = e.code; });
    return { state: 'sign-in', flow, url: s.url, host: s.host, at: new URL(address).host };
  }

  const planOf = (c, tool, sent, by) => {
    const warn = careful(tool, sent), lines = Object.freeze([...linesOf(sent), ...(warn ? [warn] : [])]), title = viewOf(c, tool).title;
    // exactly this: the lines are for reading, and two different things can read the same
    const mark = crypto.createHash('sha256').update(JSON.stringify([c.id, c.made, tool.name, sent, removes(tool), title, tool.description ?? '', tool.inputSchema ?? null])).digest('hex');
    return Object.freeze({ mark, connector: c.name, title, tool: tool.name, by: by?.name ? oneLine(by.name, 60) : '', removes: removes(tool), lines, text: [`${c.name}: ${title}`, ...lines].join('\n') });
  };
  async function usable(id, name, signal, fresh = false, onSlow = null) {
    const c = connected(id), tool = (await rawTools(c, { signal, fresh, onSlow })).find((t) => t.name === name);
    if (!tool) throw plain(`"${c.name}" has nothing called "${oneLine(name, 60)}".`, 'no-tool', 404);
    if (!isOn(c, tool)) throw plain(`"${viewOf(c, tool).title}" is switched off for ${c.name}, under Connectors on the computer.`, 'off', 403);
    return { c, tool };
  }

  // What the last reads showed, by id: that is what the person was told, and the same read is asked again after a yes.
  const SHOWN_MS = 15 * 60000, shownBy = new Map();                     // connection -> Map(id -> { now, read, args, at })
  function remember(c, read, args, answer) {
    const key = `${c.id} ${c.made}`, had = shownBy.get(key) ?? new Map();
    shownBy.set(key, had);
    for (const [id, x] of had) if (now() - x.at >= SHOWN_MS) had.delete(id);
    for (const [id, seenNow] of shown(answer)) { had.delete(id); had.set(id, { now: seenNow, read, args, at: now() }); }
    while (had.size > 500) had.delete(had.keys().next().value);
  }
  const asking = (c, signal) => async (name, args) => seenAll(await at(c, (o) => within(c, signal, null, (s) => o.driver.call(name, args, { signal: s }))), (x) => hider(store.find(c.id), false)(x));
  /** The things this change names, as a read last showed them: [{ field, id, now, read, args }]; only those a read has shown. */
  async function look(c, tool, sent, signal) {
    const had = shownBy.get(`${c.id} ${c.made}`), things = named(tool, sent).filter((t) => had && now() - (had.get(t.id)?.at ?? -Infinity) < SHOWN_MS);
    if (!things.length) return [];
    const reading = (await rawTools(c, { signal })).filter((t) => readsNow(c, t) && isOn(c, t));
    return things.map((thing) => { const { at: _, ...was } = had.get(thing.id); return { ...thing, ...was }; }).filter((x) => reading.some((t) => t.name === x.read));
  }
  /** Nothing goes out when one of them is not as it was when the person was asked. */
  async function unchanged(c, saw, signal) {
    const ask = asking(c, signal), once = new Map();
    for (const was of saw ?? []) {
      const key = JSON.stringify([was.read, was.args]);
      if (!once.has(key)) once.set(key, ask(was.read, was.args));
      const got = await once.get(key).catch(() => null);
      if (!got || got.failed) throw Object.assign(plain(`Not done: ${c.name} could not be asked whether "${was.now.title}" is still the same, so nothing was sent. Try again.`, 'changed', 409), { gone: true });
      const is = found(got, was.id);
      if (!is) throw Object.assign(plain(`Not done: "${was.now.title}" could not be found in ${c.name} any more, so nothing was sent. Look there.`, 'changed', 409), { gone: true });
      if (JSON.stringify(is) !== JSON.stringify(was.now)) {
        shownBy.get(`${c.id} ${c.made}`)?.set(was.id, { now: is, read: was.read, args: was.args, at: now() });
        throw Object.assign(plain(`Not done: it changed in ${c.name} meanwhile, so nothing was sent. It is now: ${sayThing(is)}.`, 'changed', 409), { now: sayThing(is) });
      }
    }
  }

  const api = {
    /** What is connected: [{ id, name, kind, made, state }]; state: 'ready', or 'sign-in' when the owner has to sign in again. */
    list: () => store.read().list.map(({ id, name, kind, made, needs }) => ({ id, name, kind, made, state: needs ? 'sign-in' : 'ready' })),

    /** What can be the "calendar" or the "todos" an app asks for, the owner's own first; or the one with this id. */
    find(name) {
      const { list } = store.read(), rows = api.list(), own = (fits) => [...rows.filter((_, i) => list[i].kind !== 'example' && fits(list[i])), ...rows.filter((r) => r.kind === 'example')];
      if (name === 'calendar') return own((c) => c.kind === 'calendar');
      if (name === 'todos') return own(hasTodos);
      return rows.filter((r) => r.id === name);
    },
    /** fn({ id, made }) is called when the owner disconnects something: what was kept of it goes too. Answers how to stop. */
    onRemoved(fn) { gone.add(fn); return () => gone.delete(fn); },

    /** What it can do: [{ name, title, about, reads, on, args: [{ name, type, needed, about, choices? }] }]. */
    async tools(id, { signal = null, fresh = false, onSlow = null } = {}) {
      const c = connected(id), all = await rawTools(c, { signal, fresh, onSlow });
      return all.map((t) => viewOf(c, t));
    },

    /** Use a tool: { text, data }. See api.md. quiet: a look that nobody asked for just now (the day on the first screen). It has a
     *  count of its own and is not noted as shown, or it would change what a yes on the glasses was given to. It never changes anything. */
    async call(id, name, args = {}, { by = null, confirm = null, signal = null, encrypted = false, onSlow = null, saw = null, quiet = false } = {}) {
      let asked = false;
      try {
      api.mayShow({ encrypted });
      let { c, tool } = await usable(id, name, signal, false, onSlow);
      // before a change the list is asked for again: the service may have changed the tool since the owner was shown it
      if (!readsNow(c, tool)) ({ c, tool } = await usable(id, name, signal, true, onSlow));
      const sent = checkArgs(tool, args), who = quiet ? 'by itself' : by?.app ? `app ${by.app}` : 'questions', reads = readsNow(c, tool);
      count(who);
      if (!reads) {
        if (quiet || typeof confirm !== 'function') throw plain('This changes something, so it needs a yes on the glasses first.', 'needs-yes', 403);
        // what the person is shown: as it was when they were first asked (plan), or as it is now
        const seenThen = saw ?? await look(c, tool, sent, signal), plan = planOf(c, tool, sent, by);
        if (await confirm(plan) !== true) throw plain('Not done: there was no yes.', 'said-no', 403);
        const still = store.find(c.id);                                    // it may have been disconnected, or switched off, meanwhile
        if (!still || still.made !== c.made || !isOn(still, tool)) throw plain('Not done: this was disconnected or switched off meanwhile.', 'not-connected', 409);
        await unchanged(c, seenThen, signal);
      }
      if (signal?.aborted) throw plain('Stopped.', 'stopped');
      let r;
      asked = true;
      try { r = await at(c, (o) => within(c, signal, onSlow, (s) => o.driver.call(name, sent, { signal: s, quiet }))); }
      catch (e) {
        // the service said no to the request itself: its tools may have changed, so the list is asked for again next time
        if (e.rpc !== undefined && open.has(c.id)) open.get(c.id).old = true;
        // Asked to change something, and no answer: nobody knows. Say so, and do not try again by yourself.
        if (!reads && (e.unsure || ['slow', 'unreachable', 'too-big'].includes(e.code)) && e.sent !== false) throw Object.assign(plain(`${c.name} gave no proper answer. It may have been done all the same: look in ${c.name} before you ask for it again.`, e.code, 502), { unsure: true });
        throw e;
      }
      if (store.find(c.id)?.made !== c.made) throw plain('This was disconnected meanwhile.', 'not-connected', 409);
      const secretsIn = (v, all = Boolean(r?.failed)) => { const now = store.find(c.id); return hider(now, all)(hider(c, all)(v)); };
      const text = secretsIn(seen(r?.text)), long = text.length > MOST_TEXT;
      // some say "no" in an answer that looks like a yes
      const no = reads || r?.failed ? null : notDone(r?.data);
      if (no?.partly) throw Object.assign(plain(`${c.name} did it only in part. Not done for: ${oneLine(secretsIn(seen(no.partly), true), 200)}.`, 'failed', 502), { unsure: true });
      if (no && !no.later) throw plain(`${c.name} did not do that.${no.why ? ` It said: ${oneLine(secretsIn(seen(no.why), true), 300)}` : ` Look in ${c.name}.`}`, 'failed', 502);
      if (r?.failed) throw plain(`${c.name} could not do that. It said: ${whyNot(seenAll(r.data ?? null, secretsIn), text) || 'nothing'}`, 'failed', 502);
      if (reads && !quiet) remember(c, name, sent, { data: r?.data === undefined ? null : seenAll(r.data, (x) => secretsIn(x)), text });
      return { text: long ? `${text.slice(0, MOST_TEXT)}\n[The rest was cut off.]` : text, data: r?.data === undefined || long ? null : seenAll(r.data, (x) => secretsIn(x)) };
      // unchanged: nothing can have happened there, and the person may be told so
      } catch (e) { if (!asked || e.sent === false) e.unchanged = true; throw e; }
    },

    /** What a tool that changes something would do, without doing it: the same plan confirm() is given. */
    async plan(id, name, args = {}, { by = null, signal = null } = {}) {
      const { c, tool } = await usable(id, name, signal), sent = checkArgs(tool, args);
      return Object.freeze({ ...planOf(c, tool, sent, by), saw: await look(c, tool, sent, signal) });
    },

    /** Throws when the owner wants what is connected shown only over an encrypted connection, and this one is not. */
    mayShow({ encrypted = false } = {}) {
      if (store.read().encryptedOnly && !encrypted) throw plain('What is connected is shown only over an encrypted connection, and this one is not. In CanUEven on the computer, open Home and scan the code for "From anywhere".', 'not-encrypted', 403);
    },
    /** May the model that answers questions be shown what a connector found? On this computer yes; a
     *  cloud service only after the owner said so for that one service. cfg: the settings (ctx.cfg). */
    mayTell: (cfg) => (!cfg?.provider?.cloud && isLocalUrl(cfg?.llmUrl)) || (Boolean(cfg?.provider?.cloud) && store.read().cloudOk === cfg.provider.name),

    /** The names of the services that are asked with words from a question and are not on this computer. A calendar is only
     *  read, and a program runs here. Never an address. */
    outside: () => store.read().list.filter((c) => c.kind === 'web' && !/^(?:localhost|127(?:\.\d+){3}|\[::1\])$/.test(new URL(c.secret.address).hostname)).map((c) => c.name),

    /** The made-up calendar and to-do list. */
    async addExample() {
      if (store.read().list.some((c) => c.kind === 'example')) return 'example';
      return (await add({ id: 'example', name: 'Sample', kind: 'example' })).id;
    },

    // ---- for the screen Connectors only (features/connect.mjs) ----
    /** For the screen: list() and where each one is. Never a whole address: it can be the key. */
    view() {
      const d = store.read();
      return { encryptedOnly: d.encryptedOnly, cloudOk: d.cloudOk, list: d.list.map((c, i) => ({ ...api.list()[i], service: c.service ?? '', again: c.kind === 'web' && !c.secret?.key, where: c.kind === 'program' ? 'A program on this computer' : c.secret?.address ? new URL(c.secret.address).host : '' })) };
    },
    /** A calendar by its private address. */
    async addCalendar({ address, name = '' }) {
      const u = calendarAddress(address);
      if (store.read().list.some((c) => c.kind === 'calendar' && c.secret?.address === u.href)) throw plain('That calendar is connected already.');
      return add({ id: 'calendar', name: name || 'My calendar', named: Boolean(name) || !store.read().list.some((c) => c.kind === 'calendar'), kind: 'calendar', secret: { address: u.href } });
    },
    /** A service from the short list, or by its address. Resolves to { state: 'connected', id } or, when the owner has to sign in, { state: 'sign-in', flow, url, host }. */
    async addService({ service = '', address = '', name = '', key = '', elder = false }) {
      const s = service ? SERVICES.find((x) => x.id === service) : null;
      if (service && !s) throw plain('That service is not on the list.');
      const u = typedAddress(s ? (elder ? address : s.at ? s.at(address || s.typed) : s.address) : address), token = String(key ?? '').trim();
      notWorkIq(u.href);
      notWorkIq(name);
      if (token && !/^[\x21-\x7e]{1,8000}$/.test(token)) throw plain('A key has no spaces in it. Paste it again.');
      const c = { id: s?.id ?? u.hostname.replace(/^(?:www|mcp|api)\./, ''), name: name || s?.name || u.hostname.replace(/^(?:www|mcp|api)\./, ''), kind: 'web', ...(s ? { service: s.id } : {}), secret: { address: u.href, ...(token ? { key: token } : {}) } };
      try { return { state: 'connected', ...(await add(c)) }; }
      catch (e) {
        const older = s?.older?.(u.href);                                 // the same service, not updated yet, is at another place of the same address
        if (e.code === 'not-found' && !elder && older && older !== u.href) return api.addService({ service, address: older, name, key, elder: true }).catch((x) => { throw x.code === 'not-found' ? e : x; });
        if (e.code !== 'sign-in') throw e;
        if (token) throw plain('The service did not accept that key. Copy the whole key once more, or make a new one in your account there, and paste it.', 'failed');
        return signIn(u.href, { challenge: e.challenge, back: s?.back }, (auth, wanted) => add({ ...c, secret: { address: u.href, auth } }, { wanted }).catch(stillShut(c)));
      }
    },
    /** A program on this computer. agreed: the owner has seen the whole command and said yes. */
    async addProgram({ command, name = '', agreed = false }) {
      const parts = parseCommand(String(command ?? '').trim());
      if (!parts.length || String(command).length > 2000 || /[\u0000-\u001f]/.test(command)) throw plain('Write the command that starts the program, on one line.');
      notWorkIq(command);
      notWorkIq(name);
      if (agreed !== true) throw plain('Tick the box to say that you trust this program.');
      const file = parts[0].split(/[\\/]/).at(-1);
      return { state: 'connected', ...(await add({ id: file.toLowerCase(), name: name || file, kind: 'program', secret: { command: parts } })) };
    },
    /** Sign in once more to something connected: its switches, and what apps were allowed, stay. */
    async signInAgain(id) {
      const c = connected(id);
      if (c.kind !== 'web' || c.secret?.key) throw plain('Disconnect it and connect it again with the new address or key.');
      const o = driverOf(c), before = c.secret.auth?.server.scope ?? '';
      // Some services name their sign-in only in their refusal: asked once without a key, the refusal says it again.
      let said = o.again;
      if (!said?.resource_metadata) {
        const bare = serviceClient(c.secret.address, { name: c.name });
        said = (await bare.tools().then(() => null, (e) => e.challenge)) ?? said;
        bare.stop();
      }
      const challenge = { ...said };
      if (challenge.scope && before) challenge.scope = [...new Set([...before.split(' '), ...challenge.scope.split(/\s+/)])].join(' ');
      return signIn(c.secret.address, { challenge, back: SERVICES.find((s) => s.id === c.service)?.back }, async (auth, wanted) => {
        if (!wanted()) { giveBack(c.secret.address, auth); throw stopped(); }
        if (store.find(id)?.made !== c.made) giveBack(c.secret.address, auth);              // disconnected meanwhile: nothing keeps these keys
        if (!change(id, (x) => { if (x.made === c.made) { x.secret = { ...x.secret, auth }; delete x.needs; } })) throw plain('This was disconnected meanwhile. To use it, connect it again.');
        close(id);
        if (!(await rawTools(connected(id)).catch(stillShut(c))).length) throw empty(c);
        return { id };
      });
    },
    /** How a sign-in stands: { state: 'waiting' | 'connecting' | 'done' | 'failed', error?, id? }. */
    flow(id) { const f = flows.get(id); return f ? { state: f.state, ...(f.error ? { error: f.error } : {}), ...(f.result ?? {}) } : { state: 'failed', error: 'That sign-in is over. To connect the service, begin again.' }; },
    flowUrl: (id) => (flows.get(id)?.state === 'waiting' ? flows.get(id).url : ''),
    stopFlow(id) { const f = flows.get(id); if (f) { if (f.state !== 'done') f.state = 'failed'; f.stop(); flows.delete(id); } },
    async setTool(id, name, on) {
      const c = connected(id), tool = (await rawTools(c)).find((t) => t.name === name);
      if (!tool) throw plain('That one is not there any more.');
      change(id, (x) => {
        x.off = x.off.filter((n) => n !== name);
        if (!on) x.off.push(name);
        if (!Object.hasOwn(x.seen, name)) x.seen[name] = onlyReads(tool) ? 'reads' : 'changes';
      });
    },
    rename(id, name) { const n = oneLine(name, 40); if (!n) throw plain('Write a name first.'); connected(id); change(id, (x) => { x.name = n; }); const o = open.get(id); if (o) close(id); },
    set(values) { store.change((d) => { if (typeof values.encryptedOnly === 'boolean') d.encryptedOnly = values.encryptedOnly; if (typeof values.cloudOk === 'string') d.cloudOk = values.cloudOk.slice(0, 60); }); },
    /** Forget it, with its sign-in. Resolves to whether the service was told, too. */
    async remove(id) {
      const c = store.find(id);
      store.change((d) => { d.list = d.list.filter((x) => x.id !== id); });
      close(id);
      if (c) shownBy.delete(`${c.id} ${c.made}`);
      if (c) for (const fn of gone) { try { await fn({ id, made: c.made }); } catch { /* the others are still told */ } }
      return c?.secret?.auth ? giveBack(c.secret.address, c.secret.auth) : false;
    },
    stop(o) { for (const f of flows.values()) f.stop(); flows.clear(); for (const x of open.values()) x.driver.stop(o); open.clear(); },
  };
  return api;
}

const made = new Map();
/** The connectors of this folder (ctx.folder in a feature, paths.kept in server.mjs): always the same ones. */
export function connectorsFor(folder) {
  if (!made.has(folder)) made.set(folder, makeConnectors(folder));
  return made.get(folder);
}
process.on('exit', () => { for (const c of made.values()) c.stop({ now: true }); });
