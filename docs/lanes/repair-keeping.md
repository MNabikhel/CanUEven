# Report: lane repair-keeping (2026-12-22)

## What a person can do now
- **What is kept is not lost any more** when a file is busy, damaged, empty or saved as "Unicode" by a Windows editor, or
  when the disk is full. CanUEven says so in plain words and writes nothing over it.
- **Damaged kept data of an included app** no longer crashes it or draws nonsense. What is sound stays.
- **Last Time and Promises** understand more times and days, in English and Chinese. Last Time asks when it was, rather
  than guess, for "two or three hours ago", "more than an hour ago", "at 911".
- **Reminders** come back after a restart (when the app is opened), also from an app that closed itself.
- **The app's own window** no longer contacts Google at a start.
- **Privacy:** a connection that goes takes what an app kept of it; a calendar leaves memory after a day.
- **On the glasses:** "Not saved" when the disk is full; the same app on the phone and in Try it no longer undoes the
  other's save; Ready Together says which dishes did not fit; an unreadable connections file leaves the list of apps.
- **Updates:** a full disk at the last step is not a failed install, and a half put-back is said as that.

## Each fault
| Fault | What became of it |
|---|---|
| promises-1, 2, 3 | Repaired. |
| privacy 2, 3, 4, 9 | Repaired. The "todo" marks for them in claude/lane-promises can go when that lane comes in. |
| keeping-1, 2, 3, 5, 6, 7, 8, 9, 10 | Repaired. |
| keeping-11 | Words for README below. |
| tools-1, 3 | Repaired. |
| apps-1, 2, 3 | Repaired; what is left is listed below. |
| apps-4 to 8 | Repaired. |
| Six from lane-hunt: full disk says nothing, connections file, ninth dish, "the 31st", two pages, "I stopped working" | Repaired. |

## Left
- Last Time, sentences that are still read wrong and should ask: "a week ago on Sunday", "at a quarter to",
  "around half past", "in March", "两个小时多前", "饭后半小时", "八点一片药", "一小时前和两小时前都吃了药". "a nap for 20 minutes
  an hour ago" adds both lengths; 是 or 的 can stay in front of a name.
- The same causes elsewhere, from reading only: Friend Sky stops at six and has no Chinese weekdays; in Work Bars
  "Project twenty one" and "Project 21" are two; Time Plan reads no 零 or 〇.
- In Chinese, a damaged page app is still named "A damaged app".
- Fair Talk and Meeting Pilot drop a whole damaged record (the names, or the meeting), not only its bad part.
- Time Plan's code is 29 characters under its limit of 40,000 (test/showcase-plan.test.mjs).
- Contacts by themselves not looked into: transformers with a model on the disk, the Anthropic SDK, the simulator,
  Work IQ's own telemetry, linux-start.sh. The window looked up the name of an outside link that was never opened.

- Two pages: the page that is behind stands still, and a tap on it only brings it up to date. While the other page
  runs a clock that saves (a meeting in Fair Talk), that page stays behind for up to a minute after the last touch.
  A save that arrives while a page is listening or waiting for the model can still undo the other page's.
- Update on a disk that stays full: the first start says the version is installed, the next one can go back to the old
  one and say "Nothing was changed". Seen once on a small test disk; older than this lane.
- Deleting and Disconnect: half-written files are removed at the next start, not at the moment of the delete.

## What was not tried
Windows, macOS, other versions of Node.js, the glasses simulator, real glasses. A full disk and a busy file were
stand-ins. A browser was used for damaged card sets and damaged apps only. Last Time and Promises were checked with
tables of sentences, not with real speech.

## Words proposed for the main chat
- README, the table "Your own things": "A cloud key: Settings, **Remove this key**. The rest by hand: delete its line in
  the file, or the whole file to start afresh."
- README, What was tested: "Files that are busy, damaged, empty or saved as Unicode by a Windows editor, and a full
  disk, were tried with stand-ins on Linux only, not on a real Windows computer." "Last Time and Promises were checked
  with tables of sentences in English and Chinese, not with real speech."
- docs/security.md, Downloads: "The app's own window fetches no spelling list, so it does not mark spelling mistakes on
  Windows and Linux, and it does not search the network for a proxy." Also: "If saving a key does not work, the key is
  left in no file."
- docs/security.md, the sentence about the calendar (up to a day) is now true as it stands.
