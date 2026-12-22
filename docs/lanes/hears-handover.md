# Handover: lane-hears

Branch `claude/lane-hears`. The plan is `docs/lanes/plans/apps-hear.md`, the contract is in
`bridge/glassapps/api.md` ("`hears`: a sentence for an app that is not open").
**The lane is not finished.** `docs/lanes/hears.md` is the joining team's sign that it is, so it is
not written yet.

## Done

- **The core:** `glassapps/hears.mjs` (lines and matching), `said` in the box, `runner.say` with
  commit and undo, `features/hears.mjs` (right after `kept`, before `lostReminder`), the routes
  `app-said` and `app-undo`.
- **Six apps hear:** Last Time, My Habits, Score, Friend Sky, Promises, Work Time.
- **The glasses:** the picture for 4 to 5 seconds, then back to what was there; up takes it back,
  tap opens, down or double tap closes; "Which one?" when two apps fit.
- **`about()`** in `glasses/app.js` gives `{ kind: 'app', app, id, name }`, null during a visit.
  Lane-talk has nearly the same line without `app` (b7e7041): keep the one with `app`.
- **`claude/peaceful-gates-7kx47g` is merged** (7239fad). "Sample:" before a line on the first
  screen is kept, in `leaveLine`.

## What a person can say

- **Last Time:** "I just watered the plants", "fed Milo an hour ago", "when did I last ...", 我刚浇了花
- **My Habits:** "I did my reading", "which habits are still open", 我读了十页书
- **Score, while a match is going on:** "point for us", "what's the score", 对方得一分
- **Friend Sky:** "I just called Anna", "when did I last see Leo", 我刚见了小明
- **Promises:** "I promised Anna the report by Friday", "what did I promise Anna", 我答应了安娜什么
- **Work Time:** "start working on taxes", "I stopped working", "what am I working on", 收工

## Checks

- **Full `npm test`, once, on the merged tree before its commit:** 1767 passed, 1 failed, 4 skipped.
  Linux, Node 22. The failure was `voice.test.mjs`: the word for "undo" under a picture is 撤回, not 撤销.
- **After that word was changed:** the hears, voice, look, touch, screens and glassapps checks,
  240 passed, 0 failed.
- **A mistake, put right:** changing that word also changed `builder/wish.mjs`, `panel/words.js` and
  `panel/settings-words.js` in cd30dab. All three are the development branch's again in the commit
  that adds this file. The full checks have not been run since.
- **`fixtures/talk.jsonl` (lane-talk's) is not on this branch,** so its check is skipped here. Run with
  a copy, before the merge: none of its 1920 lines reached an app, none of the 400 held ones either.
- **The page** was tried in Chromium with a stand-in model, and in Even's simulator with sentences put
  in by a timer. That was before the merge.

## Left, in this order

1. Run `cd bridge && npm ci && npm test`.
2. A hard review by someone who built none of it. It has not started. Each fault gets a check that
   fails before the fix.
3. Try it as a wearer again on the merged tree: browser and simulator.
4. Write `docs/lanes/apps-hear.md` (the report the start message asks for) and `docs/lanes/hears.md`
   (the sign for the joining team; it can point to the first).
5. Push, then tell the main chat and lane-joined.

Known, and left as it is:

- A new question asked during a visit over an answer leads back to the first screen, not to that
  answer. The place is `endTool()` in `app.html` (`askedOver`).
- An undo that worked but whose reply was lost still says "Not taken back".
- 给我加一分 goes to the timer, as before; 给我们加一分 goes to Score.
- "I took my vitamins" can fit Last Time and My Habits; then "Which one?" comes.
- "No, I said ..." does not take back what an app has noted.
- A bare "stop working" stays a question. Name and text of a promise are 60 characters at most.
- `api.md` could say in one line that an app gets the tidied sentence ("I've fed" arrives as "I fed").

## Not tried

Real glasses, a real phone, a screen reader, real speech, Windows, macOS, any Node but 22. "Which
one?" and a ringing timer over a visit: only with stand-ins.

## Agreements

- From the start message: push only to `claude/lane-hears`; no pull request, no version change, no
  CHANGELOG, no real keys. README.md and docs/security.md belong to the main chat: propose words.
- Apps whose code a model wrote do not take part by themselves: the owner has not decided that. `named`
  in `runner.say` is for lane-assistant only and must come from the person's own sentence. They closed
  a gap there in e34d0cd; nobody here has checked that.
- A sentence that one of today's features takes stays with it.
- Lines marked `held` in talk.jsonl are not tuned on; only their number is reported.
- Order in `FEATURES`: kept, hears, lostReminder. Lane-talk's `talk` comes after hears.

## Words to propose

- **docs/security.md, "An app can":** get a sentence of yours that fits what it listens for; only apps
  that came with CanUEven or were made from its own templates. What is needed to take it back stays in
  memory for up to ten minutes.
- **README.md, "What was tested":** apps that hear a sentence while closed were tried with stand-ins
  and in Even's simulator, not on real glasses and not with real speech.
- **For the main chat to know:** small changes outside this lane's own files are in `app.html` (one line,
  `before:`), `glasses/index.js` (`passes()` and `leave()`), `glasses/sayings.js`, `features/glassapps.mjs`,
  and the made-up ctx in `look.test.mjs` and `touch.test.mjs` (`later`).
