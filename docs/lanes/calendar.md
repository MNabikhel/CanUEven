# lane-calendar: report (2026-12-22)

Branch `claude/lane-calendar`, with claude/peaceful-gates-7kx47g up to 44c47fb merged.

## What a person can do now

- **Find a time.** "When can we meet?", "Find an hour this week", 这周找一个小时: three free times,
  drawn. For five minutes: "not on Friday", "only mornings".
- **Get ready for somebody.** "Brief me", "Brief me on Priya", 帮我准备下一个会议, 说说小陈的事: the
  next date, to-dos, notes and papers, word for word, without the AI.

## Checked

- Full `npm test` on this head: 1752 passed, 0 failed, 3 skipped (Linux, Node 22).
- The brief was read hard by a helper that had not built it (ten faults) and tried by another as a
  wearer in Even's simulator with made-up data (five). All fifteen are mended; each repair has a check.

## Merging with lane-assistant

`features/connect.mjs` now merges by itself. Two list lines collide: `TOOLS` in `glasses/index.js`
(keep `slots`, `brief` and `did`) and the test list in `package.json` (keep every file).

`features/brief.mjs` asks `assistant/allowed.mjs` when it is there: a calendar, to-do list, notes or
papers that are off are neither read nor named. Without that file all is on. Free times get the
switches through `connect.mjs`. **Not yet run with the real `allowed.mjs`**: the brief's check gives
its own. After the merge, try "Brief me" and "When can we meet?" with one switched off.

## Left

- Free times: what "not on Friday" goes on from is shared by two phones. "Show me more", "something
  later" and "in January" are not understood. "Free" and "tentative" entries count as busy.
- Brief: TickTick and Any.do are not looked in. Papers have no "only over an encrypted connection"
  rule. A topic with capitals and no "the" ("Albert Einstein") is taken for a name. A Chinese full
  name with nothing kept about it goes to the AI (only 小陈 or 王总 get "nothing here"). Chinese names
  come from a short list of surnames.
- For lane-connect-more: `AbortSignal.any` with a timeout in `connect.mjs` (FIND_MS) loses its timer
  on Node 20.17.

## Not tried

Real glasses, a real calendar or to-do account, Work IQ, speech heard from a person, Windows, macOS.
The brief on any Node but 22. The repairs after the wearer's try were seen in checks only, not on the
simulator again.

## Words for the main chat's files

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

(`docs/connect.md` and `docs/glasses.md` have their lines already.)
