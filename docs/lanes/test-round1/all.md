# Test round 1: what holds for every tester

The round runs from the head until **04:50 UTC**; the first list goes to the main chat at **04:30**; round 2 has new testers.
The one list of faults, with who repairs what, is `docs/lanes/faults/round1.md` (lane-people writes it).
The author of a part repairs it, and nobody repairs a file somebody else is repairing.

You test ONE head, the joined version. The lead names it and its folder (a worktree) when you start.
Test no older head. Read this page and your own. Made-up data only; the repository is public; never
open bridge/.env or bridge/.bridge-token. You change no code, commit nothing and push nothing.

## Starting the app with stand-ins

- `docs/lanes/people-tools/rig.mjs`: `REPO=<worktree> node yours.mjs`, with `startRig({ name })`. It runs the
  real app and the real glasses page in Chromium, with a stand-in model and speech-to-text:
  `r.say(words, { hold })`, `r.tap/doubleTap/swipeUp/swipeDown/holdMenu`, `r.screen()`, `r.png(file)`
  (look at it with Read), `r.api(route, body)`, `r.asked`, `r.took`.
- The computer's screens and the phone page: open them in Playwright from `r.base`.
- Calendar stand-in: `fakeCalendar` in `bridge/test/fixtures/connect-servers.mjs`; `calendarFor()` in
  `bridge/test/people-score.mjs` shows how to connect it.
- Set-up from zero and a cloud service stand-in: `bridge/test/real-day.mjs` shows how.
- Run everything with `env -u ORT_DISABLE_TELEMETRY`. Stop what you start, by its process id.
- Put your scripts and pictures in the scratchpad folder the lead names, never in the repository.

## Playing a person

Your people are in `bridge/test/people-round3/` (first day and working day, in order). Play each moment as
that person: what did they want, was it done, how many touches and seconds, readable at a glance, what
would make them take the glasses off. A moment may ask for something that does not exist: that is a
finding only if the app pretends, stays silent about it, or does something else.

**Every working day also uses Home By.** Open it, ask when you can go home, add something, say you leave at
a time, take it back. Work out the right time yourself, by hand, from the calendar, tasks and what was
said, then compare. A wrong time there is the worst fault of all.

The stand-in model only repeats the sentence. What a real model would say is not a finding.

## Counting and writing

The head is **0c02a36a** (from 04:07; before it 941d1a52) on claude/lane-joined (folder for testing: the worktree the lead names). Not in it:
memory. Accessibility, the assistant's third head and Look Up are in 0c02a36a. Write the commit beside each fault.

- **a lot**: a wrong thing done, something lost, a claim that something was done and was not, a wrong time, no way out.
- **somewhat**: it works only the second way, too many touches, unreadable, nothing said when nothing happened.
- **little**: you would do it otherwise.

One finding per heading: how much (a lot / somewhat / little), person, commit, exact steps (words said, touches),
expected, seen (screen text or picture path), and `repeated: no`. Write each finding when you find it, and
message the lead at once about an "a lot" that a second agent has seen too.
