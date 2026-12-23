# Round 1: things go wrong (lane-goes-wrong)

Head tested: 941d1a52. Real app and real glasses page in Chromium, stand-in model and speech; the disk was a really full
small tmpfs. Not tried: real glasses, the simulator, a real LM Studio or speech model. "Second tester: yes" means somebody
else did it again with a script of their own.

## A lot

### W1. "Undo the last change" in an old window takes back a change the person never saw — 941d1a52
Apps, an app with two versions, window left open; change it again elsewhere; press "Undo the last change" in the old window.
Expected: told it changed since. Seen: the newer change is gone, "The last change is undone." (Versions written through the app
store, not built by a model.) Second tester: yes (app built and changed through its own routes).

### W2. "Delete all cards" in an old window deletes sets added since — 941d1a52
My things, Flash cards, 2 sets shown; add a third elsewhere; "Delete all cards". Expected: only what was shown (as notes do).
Seen: all 3 gone, "All cards are deleted." Second tester: yes. Already noted in docs/lanes/faults/hunt.md.

### W3. "Delete all papers" says 2 and deletes 3 — 941d1a52
As W2 with papers. Seen: "Delete all 2 papers from CanUEven?", then 0 papers, "All papers are deleted." Second tester: yes.

### W4. A note saved from an old window overwrites a newer edit without a word — 941d1a52
A: Change, type. B: change the same note and Save. A: Save. Expected: told it changed (cards and talks do). Seen: "Changed.",
B's words gone, B's window still shows them. Second tester: yes.

### W0a. A reply lost after the computer acted: "Can't reach the computer", and saying it again does it twice — 941d1a52
"open score", tap, swipe up, double tap, "our point" (1:0). Say it again; the computer gets it and answers, the answer never
reaches the phone. Seen: "Can't reach the computer... Tap to try again." The point was counted; said once more: 3:0.
(Timers and lists are done by the glasses page, so for those the message was true.) Second tester: yes.

## Somewhat

### W0b. Swipes in an app while the computer sleeps are dropped, and nothing is said for 20 seconds — 941d1a52
Score 0:0, computer frozen, 4 swipes up, woken 25 s later. Seen: board unchanged until "The computer does not answer" at 20 s;
after waking it shows 1:0. Three points gone, no word of it. Second tester: yes.

### W5. "Never mind" on one pair of glasses calls off the other's waiting "Keep this?" — 941d1a52
A: "remember that the key is under the pot". B: "never mind". Tap keep on A. Seen: B "Not kept."; A "Not kept: that was too
long ago." which is not why. Second tester: yes.

### W6. An address in bridge/.env without http:// gives an untrue message that advises switching a protection off — 941d1a52
LLM_URL=127.0.0.1:1234/v1 (also STT_URL): "Refusing to start: ... is not on this PC or the private network ... set
ALLOW_REMOTE=1." LLM_URL=localhost:1234 starts and says "Can't reach the model server ... running on that computer", and can
never work. Second tester: yes.

### W7. LLM_URL without /v1: ready, and every question fails — 941d1a52
"OK, will use ..." at start, then "The model server answered 404: Unexpected endpoint". (What a real LM Studio answers there is
not tried.) Second tester: yes.

### W8. LLM_URL at a web page is called a missing model — 941d1a52
"The model server lists no chat model. Load one in LM Studio." Second tester: yes.

### W9. With the model server closed, a spoken timer or list is refused — 941d1a52
"Not ready: ... Nothing was recorded." The same timer typed works. May be intended. Second tester: yes.

### W10. "No AI is chosen yet" although LLM_URL is set — 941d1a52
No LM Studio installed, own server on this computer stopped. Home shows "Choose your AI". Second tester: yes.

### W11. With your own speech program (STT_CMD) and a full disk, every spoken sentence fails in program words — 941d1a52
"ENOSPC: no space left on device, write / Tap to try again.", also for a timer; an empty .wav is left each time.
bridge/server.mjs: the write of the recording is outside its try. Second tester: yes.

### W12. Home By: a tick that could not be saved is mentioned once, then shows as done — 941d1a52
Full disk, tick a task done: "Not saved..." a moment later. Close and open the app: "Done for today", no word. Stop with the disk
still full and start again with room: the tick is lost. Second tester: yes.

## Little

### W13. A reply that breaks off gives no reason on the glasses — 941d1a52
"Cut off   Tap: talk"; the phone page says why. Second tester: yes.

## What held

- Full disk: notes, words, talks, cards, papers, settings, a connection, building an app and a spoken reminder each said the disk
  is full; what was there stayed whole, nothing half written; CanUEven restarted on the full disk.
- 30 times `kill -9` during a burst of saves: everything confirmed was there, no damaged or left-over files.
- A half answer (model unloaded, crash, swap, dropped connection) is marked "Cut off" and not carried into the next question.
- A timer on one pair of glasses is not changed by "never mind" on the other.
