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
