// Small helpers shared by the check files.
//
// A note on time: the 60-second limit in the "test" script of package.json (--test-timeout)
// holds for each check file as a whole as well as for each check in it. A file that comes
// close to it fails on a slower or busier computer although nothing is wrong, and then the
// whole file is reported as cancelled. Keep every file far below it: pages or programs that
// do not depend on each other can be started together, and a long wait belongs only in the
// one check that is about it.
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
