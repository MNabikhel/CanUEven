# lane-firstday: where it stands

Part 1 (first-start faults), part 2 (a first walk) and a second walk on the new screens are done.
README proposal: firstday/readme-proposal.md.

## What a person can do now
- Without LM Studio the start window says so once, with no "Developer tab". With nothing chosen it says "AI model: not
  chosen yet", with no server address. The screen's address is printed once. On Windows the firewall question is
  announced before the first start.
- A computer too small for any model is offered none, and is told to use ChatGPT or Claude with a key.
- A key with a stray quote mark is refused in plain words. After a question fails for no credit, Home says so instead
  of "Ready" (until the next answered question, a settings save or a restart). Saving does not test credit.
- A second copy is told apart from a moved folder.
- A phone that opens an old, missing or wrong key sees "This code is old. Scan the new one on your computer."
  (the owner's yes, relayed by the main chat; docs/security.md changed to match).
- On a computer set to Chinese the main lines of the start window are Chinese (bridge/app/say.mjs). No native speaker
  has read them. fetch-parts.mjs and the start files stay English until lane-instant adds theirs.

## Numbers (part 2: Linux run here; Windows and Mac read, not run; simulator with a stand-in model)
| | actions | words read | decisions | waited |
|---|---|---|---|---|
| Linux, in a hurry, to first page | 3 | README ~180 + page 238 | 3 | 11 s, hearing ready 15 s (datacentre line) |
| Linux, teacher | 6 to 8 | README ~1140 + page 238 | 4 | the same |
| Windows, to first page and a model | about 12 | README ~1270 | 5 to 6 | not measured |
| Mac, the same | about 15 | README ~1360 | 5 to 6 | not measured |
| Glasses, first connection to first answer | 2 taps | 13 on the first screen, ~32 on the answer | 0 | ready in 2 s, answer 3.8 s (11.4 s if the model must load) |
| Phone page | - | 183 | - | typed answer 1 s |
No "before" numbers exist: the first ten helpers were stopped before they counted.

## Second walk, on the new screens (Linux, stand-ins; Mac and Intel Mac by overriding what the server reports)
Seen: with a model ready the phone code is on Home with no click; a typed question on the computer takes 2 clicks; the
glasses take 2 taps to send. Words and seconds were not counted this time.

Repaired, each with a check that failed before: the "Shall I remember what you say?" card on the new Home; the QR code
cut off at 1366x768 and 400% zoom; a quote mark before a key; the no-credit words say where to ask (also in Chinese);
a model that a question could not load left Home "Ready"; hearing that does not work hid the code for the phone (every
Intel Mac); the Chinese for "No Scan QR button?" said the opposite; a computer too small for any model, with LM Studio
open, showed no way on.

## Faults left
lane-instant's files (start files, fetch-parts):
1. Repaired (main chat gave fetch-parts to this lane): behind a refusing proxy the first start never ended, with
   hundreds of thousands of requests. Now 1 to 18 s and at most 4 requests.
2. A proxy's 403 on the Node.js download reads "could not be reached", not "refused".
3. On a Chinese computer the first 6 lines and the no-browser block are English. No-terminal start on Linux runs unseen.
Checks:
4. Around midnight UTC two checks fail, in builder.test.mjs ("drawn screens: the four examples") and
   connectors.test.mjs ("nothing is connected until"). Both pass in another time zone. Same on every system at that hour.
Screens, glasses, phone page:
5. Home on a 4 GB computer without LM Studio still offers "This computer" first; that it cannot work is learned after
   installing. A downloaded model that is too big says "choose a smaller one" when there is none.
6. A company's block page (403) on a cloud service is blamed on the key or the account. "Can't reach OpenAI" names no
   proxy or IT, and says "this PC" on Linux.
7. Camera or Even app? Home says Even app; the camera advice is folded under "It does not connect".
8. Glasses and phone say "Home" or "Settings" without "on your computer".
9. After CanUEven restarts, Try it still shows "has stopped". Stopped is worded two ways (app menu, start file).
10. One question heard or typed with no Chinese characters turns the glasses' words English. The simulator with a
    computer voice heard Mandarin as English nonsense; no real speaker was tried.
11. Calendar steps name English buttons that a Chinese account shows in Chinese.
README (main chat): the proposal; ufw and port 8787 give no next step; CanUEven may move to another port.
Small, mine: a double double-click on a first day opens two browser tabs.

## What the next pass should remove
- The step "Open it once" for LM Studio, and the button for the model: CanUEven could fetch and open LM Studio's
  download page at the right file, and start the model download when the person has said yes once.
- The second and third places that say how to scan: one sentence, one place.
- The server address, "Model server" and "Speech-to-text" lines from a normal start window.
- The choice of three start files in the README: show the one for the visitor's system first.
- "Press Return to close this window" after a second start: nothing to decide.

## Checked, and not
With the development branch at accb13a merged (98edbdf): npm test 2779 passed, 4 skipped, 1 failed, in a time zone
away from midnight. The one failure ("a reminder comes also when the app that set it closed itself",
glassapps.test.mjs) passed when its file was run alone (96 of 96): seen as a timing fault under load.
test/real-start.mjs on Linux passed on the same code. Not tried: Windows, Mac, real keys or companies' "no credit"
answers, a real Even app, glasses, a real LM Studio, spoken Mandarin from a person, a company's real proxy.
