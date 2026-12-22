# Handover of the joining team (2026-12-22, 21:15 UTC)

Nothing is merged yet, on purpose: no team has written its docs/lanes/<name>.md. The branch is the development branch at 1c3dc7b plus
these notes and tools. No helper runs and no message is scheduled.

## Measured

- Development branch 7239fad, all check files: 1,682 passed, 0 failed, 3 skipped (Linux). 1c3dc7b adds only documents.
- Trial 1 (hears 3917d60, talk b7e7041, assistant c952ecc, overheard e6ac212, instant 27f064e): 1,733 passed, 3 failed, 3 skipped.
  All three are about the words of bottom lines: test/voice.test.mjs (two) and test/first-screen.test.mjs (one), from
  glasses/captions.js of lane-overheard. lane-assistant alone fails one of them too: glassapps/runner.mjs "轻点：打开   上滑：撤销",
  which comes from lane-hears. lane-hears has not been told about that line.
- The 720 ordinary questions in trial 1: none became an action. 22 asked the model an extra time first (assistant/pick.mjs, likely()).
  lane-assistant measured the same 22 and is working towards 0.
- test/measure/all.mjs, trial 1 against the development branch: an ordinary question 77 ms against 69, one request to the model in
  both. One run each, so a difference that small says nothing. The spoken question was not measured (no speech model here).

## Trial 2: only tried for conflicts, no checks run

talk f845c95, assistant 17fa37d, overheard fa0a67b, shapes fee1fc8, calendar 90a7dc5, desk 1fd0286, on 1c3dc7b. Assistant and hears
join without a conflict. Besides package.json and features/index.mjs, which join.mjs settles:

| Pair | File | What |
| --- | --- | --- |
| talk, assistant | server.mjs | not looked at |
| talk, desk | server.mjs | featureContext: talk adds `has` and `last`, desk adds `before`: keep all. "Again" words: keep againIn() and onDraft(). Timers: talk's version, and desk's deskSaw() line |
| talk, overheard | glasses/scenes.js | not looked at |
| calendar, assistant | features/connect.mjs | four places: both imports; plainZh exported; the slots lines and `may = switches(ctx)`; both answers in run() |
| calendar, shapes, desk, talk | glasses/index.js | the TOOLS list: all of them |

## Open between teams

1. **Several orders in one sentence is built twice.** lane-assistant: `several` (planEarly) with the result `{ kind: 'did', ... }`, undo
   and "Do this?". lane-talk: `surely`/twoWishes, and since f845c95 a page tool of its own, glasses/several.js (kind 'several').
   Proposed to both: lane-assistant decides and carries out, `did` is the one shape, twoWishes takes only an order plus an ordinary
   question. lane-assistant agreed. lane-talk had not answered when it changed hands, and f845c95 goes the other way. Neither
   branch had a drawing for `did` when this was looked at (lane-assistant says its card is being built): talk's drawing could be used for it.
   Settle this first, with the main chat if the two do not agree.
2. **`named`.** lane-assistant says it is closed in e34d0cd (namedApps in assistant/apps.mjs, worked out once from the person's
   sentence, four checks). NOT verified here yet. The main chat asks: try it with a model that lies and with apps called Water,
   Today and Tea, written by a model, before that branch goes in.
3. **Papers while listening along.** bestPlaces() in features/papers.mjs (lane-overheard) has to ask mayUse(folder)('own:papers') from
   assistant/allowed.mjs once lane-assistant is in: switched off means not looked in. Told lane-overheard; no answer yet.
4. **lane-hears** (3917d60) said it is not finished: app phrases, the visit on the glasses and its review were still uncommitted.
5. A fault for lane-talk, on the development branch too, not told yet: "Start captions and set a timer for ten minutes" starts a
   timer called "captions and set a".
6. twoWishes must not ask `hears` for half a sentence (its match() runs the app's code). Told lane-talk; no answer yet.

All of these messages went to the chats before the change of hands. Tell the new ones again.

## Next, in this order

1. Take test/fixtures/watch.mjs, watch-hook.mjs and marks.mjs unchanged from claude/lane-promises (bebbaa2) and use them on every
   feature that handles what people say or keep. lane-promises has the right version if two meet. Not done yet.
2. Settle point 1 above, check point 2, then run all checks on a new trial of everything pushed.
3. Merge what is called finished: repairs, hears, talk, then the rest.

## Tools: docs/lanes/joined-tools (not part of the product; take them out before a release)

- `node join.mjs <copy> <branch>...` merges into a throwaway worktree. Settles the test line, features/index.mjs (with order.mjs; read
  the result) and README/security (keeps ours). **Everything else that collides it only reports, then takes the other side to go on:
  good for a trial, never for the real merge.** `STOP=1` stops there instead.
- `node checks.mjs <copy>/bridge <log> [part of a name,...]` runs every check file, four at a time: about 200 seconds, not 5 to 10
  minutes. Names what failed, and files missing from the test line. It does not replace one `npm test` before a push.
- `node who.mjs <copy>/bridge <out.json> [orders.txt]` tells which feature takes each sentence and whether a model was asked, without
  doing it. Without a file: the 1,920 sentences of talk.jsonl, in about 20 seconds. orders.txt has 40 that cross the pieces.
- A copy: `git worktree add --detach <dir> <branch>`, then link bridge/node_modules into it.

## Second chat, 21:23 UTC

- Done: the watch helper is in (d734dbb). Point 2 checked on lane-assistant b98396b with a lying model and apps Water, Today, Tea: nothing
  the model chose reached them. "add milk to my tea" does reach an app called Tea (the person's words, no model), and "open Water and pour
  milk" is not split. lane-assistant was told. Points 1, 3, 5 and 6 are settled on the board.
- New collisions (conflicts only, no checks run): repair-keeping with hears (features/glassapps.mjs, glassapps/store.mjs, glasses/app.js,
  last-time/app.js) and with instant-apps (builder/maker.mjs, store.mjs). Keeping goes first; the teams were told.
- No lane was finished, so nothing is merged. Next look by send_later, every 20 minutes until 2026-12-23 23:00 UTC.

## 22:00 UTC

- In, all checks green (1734 pass): lane-wishes 0c2c568, lane-repair-keeping 5aab1c1, lane-firstday d16899c (5429ca7). Fixed in the join:
  g.parts and digits after Chinese words; a taken-back yes at Disconnect. Teams and main chat were told what is left.
