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
