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
export const plain = (message, code = 'failed', status = 400) => Object.assign(new Error(message), { code, status });

export function makeStore(folder) {
  const file = path.join(folder, FILE);
  /** Throws for a file that is there and cannot be read, so that it is never written over with an empty one. */
  function read(tries = 0) {
    let data;
    try { data = JSON.parse(readText(file, tries)); }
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
