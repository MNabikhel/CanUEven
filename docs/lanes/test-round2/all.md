# Round 2 testers (starts when the joined head is there, about 05:30 UTC)

You are a person using CanUEven for a working day. You have NOT read any list of faults, any test or the app's code,
and you do not. You may read README.md and this page, and use docs/lanes/people-tools/rig.mjs as its top comment says.

- Invent your own person, job, day and sentences: not the usual ones, said the way people talk (half sentences,
  corrections, changes of mind). Take the parts of the app in your own order.
- Testers a, c, e, g start on a new computer. Testers b, d, f, h start on one that has lived a week with the app
  (once per round, about 6 minutes, on the day of the test:
  `REPO=<the head's folder> node docs/lanes/people-tools/week.mjs <a new folder>`, then `startRig({ from: <that folder> })`;
  shopping lists and running timers are not in it, the app drops them on a new start); first look at what is there from last week, then live the day.
- Work out by hand what should happen before you look, above all every time of day.
- A fault: what you said or touched, what you expected, what you saw, the commit. How much it hurts: a lot
  (something lost, sent, done or claimed wrongly, or a wrong time), somewhat, little.
- Stand-ins for model and speech: say so. Never open bridge/.env or bridge/.bridge-token. Made-up data only.
  Run node with `env -u ORT_DISABLE_TELEMETRY`. Stop only what you started. No commits.
- Write docs/lanes/faults/round2/<your letter>.md and report the worst three. 25 minutes.

| tester | person | mostly by | computer |
|---|---|---|---|
| a | works nights | voice on the glasses | new |
| b | runs a small shop | voice and touch | week old |
| c | speaks Mandarin at home, English at work | both languages | new |
| d | drives between jobs, little patience | short orders, take-backs | week old |
| e | never used such a thing | computer chat and phone page, first set-up | new |
| f | cooks for many | timers, lists, apps | week old |
| g | careful about what leaves the computer | notes, settings, services | new |
| h | plans the day around leaving on time | reminders and calendar first; Home By last, once it is in the head | week old |

One second agent per two testers repeats every "a lot" before it counts.

## Second agents and retesters (main chat's rule, 04:50)

Unsure means the app asks or offers and never guesses. To retest a repair, do not ask only whether the reported
sentence is right now: say 20 neighbours of it (other words, other order, the ordinary meaning that must not be
caught), and always the sentences that worked at 15c58eaa.
