# The joined state (claude/lane-joined)

What is in, what waits, and what was tried. How to go on: joined-handover.md (written for
the start of the joining; this page is newer).

**In, at 32ee288 and since:** the development branch up to d83234f; lane-wishes (the earlier head),
repair-keeping, repair-answers, hears, connect-more, shapes, promises (with its later
heads), chat, calendar, hunt (up to 64a22ae), firstday, assistant (00d1afc), talk
(ccbee91), firstday again (555618f), and lane-joined-apps as of 7f892e9 (the eight new apps among it).

**Not in:** lane-understands and lane-memory (both wait for the main chat's word), and
what lane-joined-apps has taken since 7f892e9.

**Checked:** npm test on Linux, 3264 pass, 0 fail, 5 skipped, 0 todo; test/real-day.mjs
all worked. `git grep -l cloudApps -- bridge` names the two checks only: no setting lets a
cloud service read what apps hold.

**Not tried:** Even's simulator and a browser (beyond what real-day presses) with the
screens as joined; Windows and macOS; a real model; real glasses.

**Changed while joining, beyond settling conflicts:** sentences the new apps listen for no
longer catch ordinary questions (a question beginning "which country" is not a person's
name, a sum is not a question about an app's count, "open my papers" opens the papers);
the app builder's words for a model on this computer are a little shorter.

**Words for README.md and docs/security.md:** each lane's report in docs/lanes/ says
which its piece needs. They are not collected here.

## The one head of 2026-12-23, 04:15 UTC

Also joined since what is written below: lane-goes-wrong 0aa536f4 (goes-wrong, desk, simpler, hunt), lane-screens cf38fbc4
(screens, steady, overheard, instant, chinese, promises-3, flagship), everybody (178bd725), flagship 02037ff7,
lane-assistant b612046f and the development branch ace0c9c8. NOT in: understands, memory, lane-assistant 9413574a.

Checked, on Linux only: the full run of 0c02a36a gave 3903 checks, 3897 pass, 1 fail, 5 skipped, 0 todo. The one failure
is repaired in the commit after it, which was checked with the Chinese and assistant files only. The day with stand-ins
(real-day) passed on 0c02a36a before the last one-line repair. Not tried: Even's simulator, Windows, macOS, a real model,
real glasses, a browser beyond what the day presses.

Changes made while joining: finished steps and pictures are still cleared after the computer slept; one of two repairs for
a clock set back was taken out; the switch that would let a cloud service read what apps hold was left out again.
