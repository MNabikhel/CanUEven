// Did GitHub ever give this Mac? checks.yml asks it before a second Mac is asked for, and only a yes lets that one begin.
//   MAC_PART=1/2 node test/mac-never-came.mjs
// GitHub often has no Mac free, and gives a run up that has waited 15 minutes for one. It then calls that run "cancelled",
// the same word as for one that hung until its time was over. So the word alone says nothing: GitHub's own list of the runs
// does. One that never came has no machine and not one step. Of 278 runs on Macs in December 2026 that was so for 147, and
// each of the other 131 had both a machine and steps.
// The list of a public repository can be read by everyone: no key, no sign-in, and nothing is changed. When it cannot be read,
// or says anything else, the answer is no: the run stays red and a person looks at it.
import { pathToFileURL } from 'node:url';

/** jobs: GitHub's list of the runs. part: which of the Macs, such as "1/2". Returns why not, or '' when it never came. */
export function whyNot(jobs, part) {
  const its = jobs.filter((j) => j.name.startsWith('macOS, ') && j.name.endsWith(`, part ${part}`));
  if (its.length !== 1) return `the list has ${its.length} Macs for part ${part}`;
  const [{ status, conclusion, runner_id: machine, steps }] = its;
  if (status !== 'completed') return `it has not ended (${status})`;
  if (conclusion !== 'cancelled') return `it ended as "${conclusion}"`;
  if (machine !== 0 && machine !== null) return 'it had a machine: it began, and was stopped';
  if (!Array.isArray(steps) || steps.length) return 'it has steps: it began, and was stopped';
  return '';
}

/** Asks GitHub for the list, a few times when it does not come or the run has not ended in it yet. */
export async function neverCame({ env = process.env, get = fetch, pause = 15000, say = console.log } = {}) {
  const { GITHUB_API_URL: api, GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: run, GITHUB_RUN_ATTEMPT: attempt, MAC_PART: part } = env;
  if (!api || !repo || !run || !attempt || !part) { say('This is for a run on GitHub (checks.yml).'); return false; }
  let why;
  for (let i = 0; i < 5; i++) {
    if (i) await new Promise((r) => { setTimeout(r, pause); });
    try {
      const res = await get(`${api}/repos/${repo}/actions/runs/${run}/attempts/${attempt}/jobs?per_page=100`, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(20000) });
      if (!res.ok) { why = `GitHub did not give the list (${res.status})`; continue; }
      const { jobs, total_count: all } = await res.json();
      if (!Array.isArray(jobs) || all !== jobs.length) { why = 'the list is not whole'; continue; }
      why = whyNot(jobs, part);
      if (!why) { say(`GitHub had no Mac for part ${part}: it never began. It is asked for once more.`); return true; }
      if (!why.startsWith('it has not ended')) break;
    } catch (e) { why = `GitHub did not give the list (${e.cause?.code ?? e.name})`; }
  }
  say(`No second Mac for part ${part}: ${why}.`);
  return false;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = await neverCame() ? 0 : 1;
