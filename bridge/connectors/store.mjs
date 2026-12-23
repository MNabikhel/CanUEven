// What is connected, and the sign-ins that go with it: one file, connectors.json, in the folder for
// what the owner asked to keep (Git and the updater leave that folder alone). Only this user can
// read it. Nothing outside this folder of code gets a connection's "secret" part.
//
// { encryptedOnly, cloudOk, list: [{ id, name, kind, made, off: [tool], seen: { tool: 'reads' | 'changes' }, address?, secret? }] }
import fs from 'node:fs';
import path from 'node:path';
import { plainSaveError, readText } from '../lib.mjs';
import { replaceFile } from '../update.mjs';

export const FILE = 'connectors.json';
const SETTLED = 2500;
export const plain = (message, code = 'failed', status = 400) => Object.assign(new Error(message), { code, status });

export function makeStore(folder) {
  const file = path.join(folder, FILE);
  // What was read is kept while the file stays as it is: it is asked for many times for each status check of a
  // screen and each question, and every opening of a file is looked at by a virus scanner on Windows.
  let seen = null;                                                         // { mark, data }
  function load(tries) {
    const s = fs.statSync(file, { throwIfNoEntry: false }), mark = s ? `${s.mtimeMs} ${s.ctimeMs} ${s.size} ${s.ino}` : '';
    if (!s) { seen = null; throw Object.assign(new Error('not there'), { code: 'ENOENT' }); }
    // a file written a moment ago is opened again: some disks keep times to 2 seconds only, and a change of the same length would not show
    if (seen?.mark !== mark || Date.now() - s.mtimeMs < SETTLED) seen = { mark, data: JSON.parse(readText(file, tries)) };
    return structuredClone(seen.data);                                     // the caller may change its copy
  }
  /** Throws for a file that is there and cannot be read, so that it is never written over with an empty one. */
  function read(tries = 0) {
    let data;
    try { data = load(tries); }
    catch (e) {
      if (e.code === 'ENOENT') return { encryptedOnly: false, cloudOk: '', list: [] };
      throw plain('The file with your connections could not be read, so nothing was changed. It is kept/connectors.json in CanUEven\'s folder.', 'file', 500);
    }
    if (!data || !Array.isArray(data.list)) throw plain('The file with your connections is damaged, so nothing was changed. It is kept/connectors.json in CanUEven\'s folder.', 'file', 500);
    return {
      ...data,                                                             // what a newer CanUEven wrote is written back
      encryptedOnly: data.encryptedOnly === true, cloudOk: typeof data.cloudOk === 'string' ? data.cloudOk : '',
      list: data.list.filter((c) => c && typeof c.id === 'string' && typeof c.kind === 'string').map((c) => ({ ...c, name: String(c.name ?? c.id), off: Array.isArray(c.off) ? c.off : [], seen: { ...c.seen } })),
    };
  }
  /** Written beside the old file and then put in its place: a crash or a full disk leaves the old one whole. */
  function write(data) {
    const fresh = `${file}.${process.pid}.new`;
    try {
      fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
      fs.rmSync(fresh, { force: true });
      fs.writeFileSync(fresh, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600, flush: true });
      replaceFile(fresh, file);
      seen = null;
    } catch (e) {
      try { fs.rmSync(fresh, { force: true }); } catch { /* the first problem is the one to tell */ }
      throw plain(plainSaveError(e, folder), 'file', 500);
    }
  }
  return {
    read: () => read(),
    /** Reads, changes and writes in one go: nothing else in this program runs in between. */
    change(how) { const data = read(5), answer = how(data); write(data); return answer; },
    find: (id) => read().list.find((c) => c.id === id) ?? null,
  };
}
