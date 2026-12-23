// "What the assistant may use": every app, connected service and kind of own things, all on until the
// person switches one off. Only what is OFF is written down (kept/assistant.json), so what is added
// later starts on. Off means: not looked in, not named to a model, not changed, also not by way of another app.
// cloudMemory: the one cloud service that may get remembered lines, a tick of its own (memory/note.mjs).
// What apps hold is told to no cloud service: there is no tick for it, and a tick an older file holds counts for nothing.
// (The tick of connectors.json, cloudOk, is about connected services only.)
import fs from 'node:fs';
import path from 'node:path';
import { plainSaveError, isLocalUrl } from '../lib.mjs';
import { replaceFile } from '../update.mjs';
import { connectorsFor } from '../connectors/index.mjs';

export const FILE = 'assistant.json';
/** Our own kinds of things. */
export const OWN = [
  { id: 'own:timers', en: 'Timers', zh: '计时' }, { id: 'own:lists', en: 'Checklists', zh: '清单' },
  { id: 'own:notes', en: 'Notes', zh: '笔记' }, { id: 'own:papers', en: 'Papers', zh: '文件' },
  { id: 'own:memory', en: 'Memory: what you said', zh: '记忆：你说过的话' },
];
const ID = /^(?:own|app|service):[\w.-]{1,80}$/;
function read(folder) {
  let d;
  try { d = JSON.parse(fs.readFileSync(path.join(folder, FILE), 'utf8').replace(/^\uFEFF/, '')); }
  catch (e) { if (e.code === 'ENOENT') return { off: [], cloudMemory: '' }; return { off: [], cloudMemory: '', damaged: true }; }
  if (!Array.isArray(d?.off)) return { off: [], cloudMemory: '', damaged: true };
  return { off: d.off.filter((x) => typeof x === 'string' && ID.test(x)), cloudMemory: typeof d.cloudMemory === 'string' ? d.cloudMemory : '' };
}
function write(folder, data) {
  const file = path.join(folder, FILE), fresh = `${file}.${process.pid}.new`;
  try {
    fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    fs.writeFileSync(fresh, `${JSON.stringify({ ...data, cloudMemory: data.cloudMemory || undefined }, null, 2)}\n`, { mode: 0o600 });
    replaceFile(fresh, file);
  } catch (e) { try { fs.rmSync(fresh, { force: true }); } catch { /* the first problem is the one to tell */ } throw Object.assign(new Error(plainSaveError(e, folder)), { status: 500 }); }
}
/** (id) => may the assistant use it? With a file that cannot be read nobody knows what was switched off, so nothing may be used. */
export function mayUse(folder) { const d = read(folder), off = new Set(d.off); return (id) => !d.damaged && !off.has(id); }
/** Switch one on or off. A damaged file is written anew, with everything else on. */
export function setUse(folder, id, on) {
  if (!ID.test(String(id))) throw Object.assign(new Error('That is not on the list.'), { status: 400 });
  const { off, cloudMemory } = read(folder);
  write(folder, { off: on ? off.filter((x) => x !== id) : [...new Set([...off, id])], cloudMemory });
}
export function setCloudMemory(folder, name) {
  const { off, damaged } = read(folder);
  if (damaged) throw Object.assign(new Error('The file with these switches is damaged. Switch one of them first.'), { status: 500 });
  write(folder, { off, cloudMemory: String(name).slice(0, 60) });
}
/** The cloud service that was ticked to get remembered lines, or ''. */
export const cloudMemory = (folder) => read(folder).cloudMemory;
/** The list for the screen: { damaged, rows: [{ id, kind, name, zh, on }] }. */
export function rows({ folder, apps }) {
  const d = read(folder), on = (id) => !d.damaged && !d.off.includes(id);
  let services = [];
  try { services = connectorsFor(folder).list(); } catch { /* the screen Connectors says so */ }
  const all = [...OWN.map((o) => ({ id: o.id, kind: 'own', name: o.en, zh: o.zh })),
    ...services.map((s) => ({ id: `service:${s.id}`, kind: 'service', name: s.name, zh: s.name })),
    ...apps.filter((a) => !a.broken).map((a) => ({ id: `app:${a.id}`, kind: 'app', name: a.name, zh: a.zh?.name ?? a.name }))];
  return { damaged: Boolean(d.damaged), rows: all.map((r) => ({ ...r, on: on(r.id) })) };
}

/** Is the model that answers on this computer or on the owner's own network? */
export const near = (cfg) => !cfg?.provider?.cloud && isLocalUrl(cfg?.llmUrl);
/** May the model that answers be shown the names, phrases and content of apps, and own things such as timers? */
export const mayTellApps = (cfg) => near(cfg);
