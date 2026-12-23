// Apps that stay with the model on this computer. While Work IQ is on, anything said can hold company
// information: a wish, the app made of it, what its trial found. So an app that was made or changed then is
// marked on disk ("stays" in its about.json or <id>.json), and no cloud service gets it later either, also
// not after Work IQ is off. The mark never goes away: not by a change, not by an undo.
//
// stays: true is marked, false was made while Work IQ was off, and missing means nobody knows.

export const NO_LOCAL = 'This app was made or changed while Work IQ was on, or it is not known whether it was. Its words and code are not sent to a cloud service, so only a model on this computer can change it. To do that, open the screen Apps on the computer, press Change beside "Built by", and choose "On this computer".';

/** The mark of an app that comes from both of these: marked if one is, free only if both are. */
export const joined = (a, b) => (a === true || b === true ? true : a === false && b === false ? false : undefined);

/** Who may work on this job, asked again before every request, since the settings can change meanwhile.
 *  job: { stays, here }, and both are written here. b: the builder of the settings as they are now (model.mjs).
 *  Once a job stays it goes on with the model it has here, to its end. */
export function whoBuilds(job, b) {
  if (b.workIq) job.stays = true;
  if (!job.stays) return b;
  const local = b.local === undefined ? (b.provider.cloud ? null : b.provider) : b.local;
  job.here ??= local;
  if (!job.here) throw Object.assign(new Error(NO_LOCAL), { status: 409, code: 'stays' });
  return { ...b, provider: job.here, service: 'lmstudio' };
}

export const NOT_TAPPED = 'Nothing was sent. A cloud service builds only after you press for it, so press Build on the screen Apps on the computer.';

export const TODAY = 'Work IQ was on today, so nothing was sent. You can send it on the computer, on the screen Apps, or wait a day.';
export const DAY_MS = 24 * 60 * 60 * 1000;
let heldToday = () => false;
/** server.mjs says whether Work IQ is on, or was at any time in the last day. */
export const holdsBack = (when) => { heldToday = when; };
let asksTheScreen = () => false;
/** server.mjs says how a press on the computer's screen is asked first. */
export const looksWith = (how) => { asksTheScreen = how; };
/** true: the person was shown exactly these words that day and pressed Send. Throws the question when not. */
export const lookFirst = (body, words) => asksTheScreen(body, words);

/** The one place where a request leaves for the model that builds. A cloud service gets it only for a job that was
 *  started by a tap (job.tapped), never from a sentence alone, and never for one that has to stay here. */
export function sendToBuild(provider, job, request) {
  if (provider.cloud && (job.stays || job.tapped !== true)) throw Object.assign(new Error(job.stays ? NO_LOCAL : NOT_TAPPED), { status: 409, code: job.stays ? 'stays' : 'tap' });
  // behind the marks above, and not from any page: whatever a page remembered or forgot, the words do not leave
  if (provider.cloud && heldToday() && job.looked !== true) throw Object.assign(new Error(TODAY), { status: 409, code: 'today' });
  return provider.ask(request);
}
