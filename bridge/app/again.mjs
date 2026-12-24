// Is it CanUEven itself that holds the port? A second start asks the running copy through a
// note in the data folder, named after the port, and never through the port: whatever holds it
// is sent nothing, so a program that is not CanUEven never sees the bridge key. The note holds
// no secret, only what is asked: "show" (open the screen) or "here" (only say you are running).
// The running copy answers by removing it (server.mjs).
//
// Uses only what Node.js has itself: the launcher asks before any part is loaded.
import fs from 'node:fs';
import path from 'node:path';

const AGAIN_WAIT_MS = 4000;                                               // the running copy looks every second
export const AGAIN_FRESH_MS = 10_000;                                     // older: left by a second start that was stopped
export const againNote = (local, port) => path.join(local, `started-again-${port}`);

/** True when a CanUEven running from this data folder on this port took the note in time.
 *  local: the data folder's ".local". */
export async function runningCopyAnswers(local, port, ask) {
  const note = againNote(local, port);
  try {
    fs.mkdirSync(local, { recursive: true });
    fs.writeFileSync(note, ask + '\n');
  } catch { return false; }                                               // cannot ask: not taken for CanUEven
  for (let waited = 0; waited < AGAIN_WAIT_MS; waited += 200) {
    await new Promise((r) => setTimeout(r, 200));
    if (!fs.existsSync(note)) return true;
  }
  try { fs.unlinkSync(note); return false; }                             // taken back: nobody answered
  catch (e) { return e.code === 'ENOENT'; }                               // taken at the last moment
}
