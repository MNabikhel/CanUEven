# lane-calendar: handing over (2026-12-22)

Branch `claude/lane-calendar`. It holds claude/peaceful-gates-7kx47g up to 7239fad, "When can we
meet?" and "Brief me on Priya". The plans: `plans/free-times.md`, `plans/brief.md`.

## Done: "When can we meet?"

`features/connect-slots.mjs` (reads the sentence, works out the times), `glasses/slots.js` (the
screen), `test/slots.test.mjs` (37 checks). In `features/connect.mjs`: a few exports, `eventsFrom`
also answers `more` and `silent`, `wanted()` asks here first, and an old fault mended ("the next 7
days" with a digit was read as one day). The docs are in `docs/connect.md` and `docs/glasses.md`.

- Built, read hard by somebody who had not built it, tried by somebody as a wearer in Even's
  simulator with made-up calendars. What the two found was mended, except what stands under "Left".
- The whole suite on the commit before the brief (merge included): 1719 passed, 0 failed, 3 skipped.
- `test/slots.test.mjs` alone also on Node 20.17.0 and 24.
- After the wearer's trial these were changed and seen only in checks and painted in Chromium, not in
  the simulator again: half an hour when no hour is free, the times coming back after a question
  (`comesBack`), "Tue 29" in next week's rows, the bold row, the shorter wait after a silent calendar.

## Built, not reviewed: "Brief me on Priya"

`features/brief.mjs`, `glasses/brief.js`, `test/brief.test.mjs`; small places in `features/index.mjs`,
`features/papers.mjs` (new exports `sentencesWith`, `toSimple`), `glasses/index.js`,
`glasses/sayings.js`, `package.json`.

- All places are read at the same time, three seconds each; one that is slow or fails is named in one
  line. No model is asked, nothing is written to disk, nothing found starts another look-up.
- `sourcesFor(ctx)` in `features/brief.mjs` is the one list of where it may look: lane-assistant's
  "What the assistant may use" goes there.
- A person can say: "Brief me", "Get me ready for my next meeting", "Brief me on Priya", "What do I
  have on Priya?", 帮我准备下一个会议, 说说小陈的事, 关于小陈我有什么？
- Its builder painted 39 screens in Chromium and opened one brief in the simulator by a computer voice.
- After the merge its own checks and `test/first-screen.test.mjs` pass. Its lowest line now uses the
  shared words of `glasses/menu.js`; that change was not looked at on a painted screen.

## Not run

- The whole suite on this last commit, with the brief in it.
- The brief on any Node but 22; anything here on Windows or macOS.
- Real glasses, a real calendar or to-do account, a real Work IQ sign-in, Chinese by voice.

## Left, in this order

1. `cd bridge && npm ci && npm test` on this commit.
2. The brief: a hard review by somebody who did not build it, and a try as a wearer. The builder was
   unsure about these: papers have no "only over an encrypted connection" rule, so a brief shows their
   sentences on plain Wi-Fi as papers do today; a topic with capitals ("Albert Einstein") is taken for
   a name and answered "Nothing here about ..."; Chinese names come from a short list of surnames;
   "Brief me" was heard as "Breathe me" from the computer voice; TickTick and Any.do cannot be read
   without a model and are not looked in; with Work IQ on, a name that is not found is passed on.
3. Lines for the brief in `docs/connect.md` and `docs/glasses.md` (words below).
4. Merge claude/peaceful-gates-7kx47g again before finishing.
5. `docs/lanes/calendar.md`, the report: what a person can say, what is left, what was not tried. Then
   a short message to the main chat.

Known in free times and left as it is: what "not on Friday" goes on from is kept once for the program,
so two phones share it (`followable` in connect.mjs is the same). "Show me more", "something later",
"the week after" and "in January" are not understood. An entry marked "free" or "tentative" counts as
busy.

For lane-connect-more: the search in `connect.mjs` (FIND_MS) uses `AbortSignal.any` with a timeout in
it, whose timer Node 20.17 loses; `inTime` in `connect-slots.mjs` does not. `eventsFrom` already
answers `more`, which your fault list also asks for. "That asks a connected service too often" came up
in English after a Chinese sentence.

## Agreements

- From the main chat: push to `claude/lane-calendar` only; no pull request, no version change, no
  CHANGELOG, no real accounts or keys. `connectors/*` and `features/connect.mjs` belong to
  lane-connect-more (only small places here). README.md and docs/security.md belong to the main chat:
  words are proposed, not put in. On a conflict in a sentence people read, the shorter new one stays;
  after a merge `node test/make-traditional.mjs` is run.
- From the owner, as the board has it: one question may look in all connected services. Work IQ is not
  a source of a brief.

## Words proposed for the main chat's files

README.md: **Find a time.** "When can we meet?" shows three free times from your calendar. **Get ready
for somebody.** "Brief me on Priya" shows the next date, open to-dos, notes and papers with that name
in them, word for word, without the AI.

README.md, what was tested: Free times and the brief were checked with made-up calendars, lists, notes
and papers, and tried in Even's simulator. Nobody has tried them on real glasses or with a real account.

docs/security.md: For free times the phone gets the times and when you are busy, not what your meetings
are called; only the name of a whole-day entry is shown. A brief looks in your calendar, your to-do
list, your notes and your papers at the same time, and only after you ask. No AI is asked. A connected
service is not told who or what you asked about: its list is read as it is and searched on your
computer. Nothing that is found starts another look-up, and nothing is changed. What was found is not
written to disk; it is held in memory for ten minutes at most. While Work IQ is on, only your notes and
papers are searched.

docs/glasses.md: Say "Brief me" before a meeting, or "Brief me on Priya". You see the next date and up
to three lines from your to-dos, notes and papers, word for word. Swipe to see each in full and where
it comes from.

docs/connect.md: A brief reads your connected calendar and to-do list. What you switch off under
Connectors is not read. TickTick and Any.do are not part of a brief yet.
