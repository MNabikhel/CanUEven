# lane-firstday: where it stands

Part 1 (first-start faults) and part 2 (a first walk) are done. The second walk, on the new screens, is not.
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

## Faults left, for whoever owns them
Screens, glasses and phone page (being rebuilt):
1. "Not ready" still invites a question: Listening, record, send, then the same message.
2. Model fails to load: first screen says ready, ~27 s of Thinking, then the server's own words, no next step.
3. While a model loads the glasses say only "Thinking": nothing says it is loading.
4. Glasses say "Home" without saying it is on the computer ("Home offers to download one", "Open Home and choose").
5. Phone, not ready: the same 30-word sentence 3 to 4 times.
6. Camera or Even app? The connect card and README say camera, the Phone row and the start window say Even app.
   Proposed everywhere, first time: "Scan the code with the phone's camera."
7. Swiping down on the first screen shows "Q: show my apps" as if the wearer had asked.
Start files (sent to lane-instant): no-terminal start on Linux runs unseen (seen with setsid; a file manager not tried);
proxy wording; a blocked Node.js is fetched again at each start and names no file for IT; silent unpacking;
"Documents". Its first four wishes are in b1d2d6a on claude/lane-instant.
README (main chat): the proposal; ufw and port 8787 give no next step; CanUEven may move to another port.
Small, mine, not done: a double double-click on a first day opens two browser tabs.

## What the next pass should remove
- The step "Open it once" for LM Studio, and the button for the model: CanUEven could fetch and open LM Studio's
  download page at the right file, and start the model download when the person has said yes once.
- The second and third places that say how to scan: one sentence, one place.
- The server address, "Model server" and "Speech-to-text" lines from a normal start window.
- The choice of three start files in the README: show the one for the visitor's system first.
- "Press Return to close this window" after a second start: nothing to decide.

## Checked, and not
npm test: 1689 passed, 3 skipped. test/real-start.mjs on Linux: all worked. Both on the code of cdde313. Not tried: Windows,
Mac, real keys or companies' "no credit" answers, a real Even app, glasses, a real LM Studio, spoken Mandarin from a
person.
