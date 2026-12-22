// Connectors: the owner's own calendar, to-dos, notes and other services, for questions and for
// apps on the glasses. api.md in this folder says what the rest of CanUEven may use and expect.
//
// Every use goes through call() below, which holds the rules:
//   - only what the owner has connected, and only the tools that are switched on;
//   - a tool that does not clearly only read needs a yes for that one use, given to exactly what is sent;
//   - what comes back is cut to a size, cleaned of invisible marks, and is only ever text and data;
//   - no address, key or sign-in is in anything list(), tools() or call() answers, or in an error.
import { makeStore, plain } from './store.mjs';
import { onlyReads, removes, argsOf, checkArgs, linesOf, oneLine, seen } from './rules.mjs';
import { isLocalUrl } from '../lib.mjs';
import { exampleDriver } from './example.mjs';

const MOST_TEXT = 200000;                  // characters of one answer
const PER_MINUTE = 30;                     // uses of connectors by one app, or by questions
const TOOL_NAME = /^[\w.\/-]{1,128}$/;
const DRIVERS = { example: exampleDriver };

export function makeConnectors(folder, { now = Date.now, drivers = DRIVERS } = {}) {
  const store = makeStore(folder);
  const open = new Map();                  // id -> { driver, made, tools }
  const used = new Map();                  // who -> times of the last uses

  function driverOf(c) {
    let o = open.get(c.id);
    if (o && o.made !== c.made) { o.driver.stop(); open.delete(c.id); o = null; }
    if (!o) {
      if (!Object.hasOwn(drivers, c.kind)) throw plain(`"${c.name}" needs a newer version of CanUEven.`, 'not-connected');
      o = { made: c.made, tools: null, driver: drivers[c.kind]({ now, connection: c, store }) };
      open.set(c.id, o);
    }
    return o;
  }
  function connected(id) {
    const c = store.find(String(id));
    if (!c) throw plain('That is not connected. Open Connectors in CanUEven on the computer.', 'not-connected', 404);
    return c;
  }
  /** The tools as the service lists them, once a session; kept apart from what the owner chose. */
  async function rawTools(c, { signal, fresh = false } = {}) {
    const o = driverOf(c);
    if (!o.tools || fresh) {
      const all = await o.driver.tools({ signal, fresh }), names = new Set();
      o.tools = (Array.isArray(all) ? all : []).filter((t) => TOOL_NAME.test(t?.name ?? '') && !names.has(t.name) && names.add(t.name)).slice(0, 200);
    }
    return o.tools;
  }
  /** Only looks: it says so, its name does not say otherwise, and it said so already when the owner connected it. */
  const readsNow = (c, tool) => onlyReads(tool) && c.seen[tool.name] !== 'changes';
  /** Switched on. One that was not there when the owner connected it waits for the owner. */
  const isOn = (c, tool) => !c.off.includes(tool.name) && Object.hasOwn(c.seen, tool.name);
  const viewOf = (c, tool) => ({
    name: tool.name, title: oneLine(tool.title || tool.annotations?.title || tool.name.replace(/[_.\/-]+/g, ' '), 80), about: oneLine(tool.description, 500),
    reads: readsNow(c, tool), on: isOn(c, tool), args: argsOf(tool),
  });

  function count(who) {
    const t = now(), mine = (used.get(who) ?? []).filter((x) => t - x < 60000);
    if (mine.length >= PER_MINUTE) throw plain('That asks a connected service too often. Wait a minute.', 'too-many', 429);
    mine.push(t); used.set(who, mine);
    if (used.size > 200) for (const [k, v] of used) if (t - v.at(-1) > 60000) used.delete(k);
  }

  const api = {
    /** What is connected: [{ id, name, kind, made }]. */
    list: () => store.read().list.map(({ id, name, kind, made }) => ({ id, name, kind, made })),

    /** What it can do: [{ name, title, about, reads, on, args: [{ name, type, needed, about, choices? }] }]. */
    async tools(id, { signal = null, fresh = false } = {}) {
      const c = connected(id);
      return (await rawTools(c, { signal, fresh })).map((t) => viewOf(c, t));
    },

    /** Use a tool: { text, data }. See api.md. */
    async call(id, name, args = {}, { by = null, confirm = null, signal = null, encrypted = false } = {}) {
      const c = connected(id);
      if (store.read().encryptedOnly && !encrypted) throw plain('What is connected is shown only over an encrypted connection, and this one is not. In CanUEven on the computer, open Home and scan the code for "From anywhere".', 'not-encrypted', 403);
      const tool = (await rawTools(c, { signal })).find((t) => t.name === name);
      if (!tool) throw plain(`"${c.name}" has nothing called "${oneLine(name, 60)}".`, 'no-tool', 404);
      if (!isOn(c, tool)) throw plain(`"${viewOf(c, tool).title}" is switched off for ${c.name}, under Connectors on the computer.`, 'off', 403);
      const sent = checkArgs(tool, args), who = by?.app ? `app ${by.app}` : 'questions';
      count(who);
      if (!readsNow(c, tool)) {
        if (typeof confirm !== 'function') throw plain('This changes something, so it needs a yes on the glasses first.', 'needs-yes', 403);
        const lines = linesOf(sent);
        const plan = Object.freeze({ connector: c.name, title: viewOf(c, tool).title, tool: name, by: by?.name ? oneLine(by.name, 60) : '', removes: removes(tool), lines: Object.freeze(lines), text: [`${c.name}: ${viewOf(c, tool).title}`, ...lines].join('\n') });
        if (await confirm(plan) !== true) throw plain('Not done: there was no yes.', 'said-no', 403);
        const still = store.find(c.id);                                    // it may have been disconnected, or switched off, meanwhile
        if (!still || still.made !== c.made || !isOn(still, tool)) throw plain('Not done: this was disconnected or switched off meanwhile.', 'not-connected', 409);
      }
      if (signal?.aborted) throw plain('Stopped.', 'stopped');
      const r = await driverOf(c).driver.call(name, sent, { signal });
      const text = seen(r?.text).slice(0, MOST_TEXT);
      if (r?.failed) throw plain(`${c.name} could not do that. It said: ${oneLine(text, 300) || 'nothing'}`, 'failed', 502);
      return { text, data: r?.data === undefined ? null : r.data };
    },

    /** May the model that answers questions be shown what a connector found? On this computer yes; a
     *  cloud service only after the owner said so for that one service. cfg: the settings (ctx.cfg). */
    mayTell: (cfg) => (!cfg?.provider?.cloud && isLocalUrl(cfg?.llmUrl)) || (Boolean(cfg?.provider?.cloud) && store.read().cloudOk === cfg.provider.name),

    /** The made-up calendar and to-do list. */
    async addExample() {
      if (store.read().list.some((c) => c.kind === 'example')) return 'example';
      return add({ id: 'example', name: 'Example calendar and to-dos', kind: 'example' });
    },
    /** Forget it, with its sign-in. */
    remove(id) {
      open.get(id)?.driver.stop(); open.delete(id);
      store.change((d) => { d.list = d.list.filter((c) => c.id !== id); });
    },
    stop() { for (const o of open.values()) o.driver.stop(); open.clear(); },
  };

  /** Connect: the tools it has now are the ones the owner said yes to. */
  async function add(c) {
    const fresh = { off: [], seen: {}, ...c, made: now() };
    open.get(fresh.id)?.driver.stop(); open.delete(fresh.id);
    try { for (const t of await rawTools(fresh)) fresh.seen[t.name] = onlyReads(t) ? 'reads' : 'changes'; }
    catch (e) { open.get(fresh.id)?.driver.stop(); open.delete(fresh.id); throw e; }
    store.change((d) => { d.list = [...d.list.filter((x) => x.id !== fresh.id), fresh]; });
    return fresh.id;
  }
  return api;
}

const made = new Map();
/** The connectors of this folder (ctx.folder in a feature, paths.kept in server.mjs): always the same ones. */
export function connectorsFor(folder) {
  if (!made.has(folder)) made.set(folder, makeConnectors(folder));
  return made.get(folder);
}
process.on('exit', () => { for (const c of made.values()) c.stop({ now: true }); });
