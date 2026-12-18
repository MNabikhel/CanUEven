// Small helpers shared by the check files.
import fs from 'node:fs';

/** True while the program with this process id still runs. One that has ended but has not been
 *  cleared away by the system yet counts as ended: on Linux such a program stays visible until
 *  its parent collects it, and some containers only do that every second or two. */
export function stillRunning(pid) {
  try { process.kill(pid, 0); } catch (e) { return e.code !== 'ESRCH'; }
  try {
    const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
    return stat.slice(stat.lastIndexOf(') ') + 2)[0] !== 'Z';
  } catch { return true; }                                                // no /proc (macOS, Windows): the signal test above decides
}
