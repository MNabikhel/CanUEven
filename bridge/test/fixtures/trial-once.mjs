// Takes the place of glassapps/trial.mjs for the maker and its check (trials-once.mjs). A trial that was run before, with the same
// code, words, touches and kept things, is not run again. Only for an app whose trial cannot come out otherwise: one that asks for
// the time, for chance, for an answer or for a connector is really tried each time, and so is a trial that broke off by the clock.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as real from '../../glassapps/trial.mjs';
import { checkAbout } from '../../glassapps/store.mjs';

export const { trySaid } = real;
const OPEN = /\bDate\b|\bIntl\b|\bMath\s*\.\s*random\b|toLocale|\bset(?:Timeout|Interval)\b|\.\s*(?:now|time|parts|ask|use|choices|listen|has|remind|home)\s*\(|\[\s*['"`]/, SLOW = /took too long|half a second|does not come back|used up its memory/;
const dir = process.env.TRIALS_DIR, known = new Map();
export async function tryApp(trial) {
  let about; try { about = checkAbout(trial.about ?? { name: 'App' }); } catch { /* the trial says so */ }      // all a trial reads of it: not when it was saved
  if (!about || OPEN.test(trial.code)) return real.tryApp(trial);
  const key = crypto.createHash('sha256').update(JSON.stringify({ ...trial, about, answers: undefined })).digest('hex'), file = dir && path.join(dir, `${key}.json`);
  if (!known.has(key) && file) try { known.set(key, fs.readFileSync(file, 'utf8')); } catch { /* not tried yet */ }
  if (known.has(key)) return JSON.parse(known.get(key));
  const got = await real.tryApp(trial), text = JSON.stringify(got);
  if (SLOW.test(got.error)) return got;
  known.set(key, text);
  if (file) try { fs.writeFileSync(`${file}.${process.pid}`, text); fs.renameSync(`${file}.${process.pid}`, file); } catch { /* another bridge has it open, or the folder is gone: then it is tried again there */ }
  return JSON.parse(text);
}
