# Handover: lane-instant-apps (2026-12-22)

Stopped in the middle at the main chat's request. Branch `claude/lane-instant-apps`. The task: `plans/instant.md`,
then `plans/sketch.md`. No pull request, no other branch, no version change, no CHANGELOG, no real keys.

**Not ready to merge.** Both features work, but a reviewer found that "instant" takes too many wishes as one of its five
kinds: 129 of 277 new look-alikes. The task says "surely". That comes first.

## Done

- **Instant.** `builder/recipes.mjs` (which wish, which change, the app), `builder/recipes/*.js` (count, daily, rounds,
  countdown, picker), `maker.atOnce()` and `maker.recipeChange()`, `recipe` and `hears` in about.json
  (`glassapps/store.mjs`), `keptForm` in `builder/prompt.mjs`, `features/builder.mjs`, the wearer's own words dim for two
  seconds (`tool.said`, `glasses/app.js`), "Made at once, without AI." (`panel/builder.js`, `panel/words.js`).
- **Sketch.** `builder/sketch.mjs`, the prompt, `job.sketch`, `builder-news?sketch=n`, `builder-then`, `own-apps-sketch`,
  `glasses/builder.js` (sketchPicture, readyPicture, dimmed), the card on the screen Apps.
- The development branch at 75eaef8 is merged in, with the new rules for wishes and orders. After the tap on "Build this as
  an app?" a wish that fits is made at once too.
- `docs/apps.md`: the five kinds.
- Checks: recipes, recipes-count-daily, recipes-rounds-picker, instant, sketch (all in `npm test`).

## Half done

- `builder/recipes.mjs`: the faults below. `test/fixtures/instant-near-2.json` (277 wishes that should be none) and
  `instant-wishes-2.json` (62 that should fit) are the reviewer's new sentences. **No check uses them yet**: 129 and 1 fail.
  A few are the reviewer's own judgement ("books I've read"). When they pass, write new ones that nobody has tuned for.
- `docs/apps.md` says nothing of such a wish leaves the computer. Fault 10 breaks that for some changes.

## Faults found, not fixed (reproduced unless it says "read")

High
1. Countdown: any words after the date become the name: "until June 5 at sunset / with confetti / in German / in big letters",
   倒数到6月5日凌晨 / 用大字. Should be none (`targetOf`, `eventOf`, `NOT_AN_EVENT`).
2. Lunar feasts read as solar dates: 八月十五中秋节, 七月七日七夕, 九月九日重阳节. A wrong date shown as fact.
3. Rounds: a total taken as the time of each round: "3 rounds, 9 minutes in total", 8组，一共20分钟.
4. Ordinary sentences change the open app: 叫车, 叫救护车 (call an ambulance), "call the app store", "add up my expenses",
   "add Tom to the call", 加油, 加班 (`ADD`, `ZH_ADD`, `RENAME`, `ZH_RENAME`).
5. Daily list made of people or features: "for my kids", "with rewards and badges", 我和老婆每天打卡.
6. Picker: pairs, groups, "the best", "the tallest", one of each, "or others", "etc", 选两人, 抽签分组, 等等.

Medium
7. Count: too much passes as a thing: two things ("plus", "versus"), amounts (savings, protein, 血压), days (sobriety, 戒烟),
   what needs the phone (missed calls), stock ("eggs I have"); invented plurals ("Moneys", "Sobrieties").
8. "work for 30 minutes", "pause for 5 minutes", "on July 1", "three times a day" change an open app. Should need "make", "set", 改成.
9. A new date keeps the old name: "June 5: 168 days to go | Tuesday, June 8"; Christmas moved to June 8 stays "Christmas", yearly.
10. `atOnce` gives null for "already so" and "changed meanwhile" too, and then a model gets the change, also a cloud one:
    "goal 20" when it is 20; "goal 50" sent twice at once. Tell these apart from "not one of these".
11. **Work IQ mark missing on one path:** `features/builder.mjs`, `run`, `do === 'answer'`: `atOnce(what, { lang })` needs
    `stays: maker.job(asked.id).stays`. A question asked with Work IQ on, answered with it off, gives an unmarked app.
12. **Work IQ mark decided too late:** `maker.atOnce` works out `marked` after `await tryApp`. Read it before as well, and mark
    if either is true.
13. Rounds stand still when the clock is set back (`rounds.js`, `look` / `gone`).

11 and 12 break a promise of docs/security.md. Fix them before anything is merged, each with a check that fails first.

Low
14. A birthday on 29 February skips the next year. 15. The daily list loses its ticks when the day goes back. 16. "call it
Push-Ups" on "Push-Ups 2" says changed, name stays. 17. "goal 9" while a model builds the same app goes on as a question (read).
18. docs/security.md does not name the five kinds (main chat's file). 19. "picks dinner: pizza, sushi or tacos" is none, and
"picks a game: chess, cards or darts" goes to the computer because of "game".

From the try as a wearer (Even's simulator, English, 5 kinds)
- After an ordinary answer and a tap back to the app, "undo that" goes to the AI: `passed()` empties `current` and going back does
  not set it again (cause only read; perhaps older than this work).
- "Undo that" and "redo that" leave the app for a page of text, also over a running round. "Later" is the wrong word there.
- The dim words begin with "app that ..." and long wishes are cut before the date.
- The strokes with a flag in the countdown (weeks and days) are not understood without the words.
- "Add ten" goes to the AI: known, belongs to plans/apps-hear.md.
- Picker: "add Lisa" seems to stand before Ben, because the cards go round clockwise.

Sketch: SUSPECTED only, all from reading, nothing reproduced (that review was stopped after two minutes, so it is no review yet)
- `finds()`: "delete this app" while B is being made and on the display may mean A, the app opened last (it asks first).
- A noted change has no time limit in `done` and stays after "new conversation"; docs/security.md says ten minutes for what
  waits for a tap. It is also not offered again when another screen took the place of the ready one.
- `withoutSketch()`: a SKETCH block inside the ```js marks of the app is not taken out; only the first block is; a line of
  prose that begins with "let " or "class " counts as code (`CODE`).
- Down while three apps are being built: the change is not offered again. Its error texts are English on Chinese glasses.
- `held()` leaves a waiting change out while another app is being made. `noted()`: `$&` in a said change garbles the line.
- To decide: a plain tap on the ready screen drops the noted change without a word.
- Reported by the builder of the sketch, not looked at: switching the screen on the computer to 中文 throws at
  `glasses/language.js:18`, perhaps in the base already. In the simulator, brightness 7 looks nearly as bright as 15.

## Times (simulator, one try each, from the sentence as text to the finished picture)

count 1.06 s (first app after the start), daily 0.88 s, rounds 1.01 s, countdown 0.63 s, picker 0.43 s. Changes by voice 0.3 to
0.6 s. Speech recognition is not in these.

## Not run or not tried

- The full `npm test` on this commit was stopped at the main chat's request: 39 test files had finished, none with a failure. Earlier on the joined code, green: builder,
  sketch, screens, instant, recipes, taps, orders and first-screen (recipes-count-daily and recipes-rounds-picker before the join).
- The five kinds in Chinese in the simulator, "build me a push-up counter" there, the screen Apps in a browser with "Made at
  once, without AI", ends (goal reached, all ticked, rounds over, midnight).
- Sketch after the join with the new base: only the checks and painted pictures. Before the join it was tried in the simulator
  (English, Simplified Chinese) and in Chromium, with a stand-in for the model.
- No real model has written a sketch. Windows, macOS, Node 20.17 and 26, files with Windows line ends, real glasses, real speech.

## What is left, in order

1. Faults 11 and 12, then 1 to 10, then 13 to 19 and the wearer's. For each a check that fails first.
2. The faults of the sketch. Then new look-alikes by somebody who did not write the rules.
3. A wearer's try in Chinese and on the screen Apps; pictures against design/spec.md.
4. Merge `claude/peaceful-gates-7kx47g` again (then `node test/make-traditional.mjs`), full `npm ci && npm test`.
5. `docs/lanes/instant-apps.md`: what can be wished for, how long it takes, what is left, what was not tried, and proposed words
   for README.md and docs/security.md (for the sketch they are below). Then a short message to the main chat.

## Decisions and agreements

- Main chat and lane-wishes know the form of the SKETCH block: `instant-apps-sketch-form.md`. Who changes an example in
  `examples.md` changes `SKETCHES` in `builder/sketch.mjs` too; a check fails otherwise. 549 characters more for a local model (limit 600).
- lane-hears owns `hears` in about.json; its checks are to be used when they land. Apps written by a model hear nothing here.
- When a model rewrites an app made at once, `recipe` and `hears` go, and it is an ordinary app. Undo brings them back.
- Kept data lies under the key `'kept'` with `v: 1`. The first line of each template is `const FIELDS = {};`.
- None of the five: rounds without a number or only "Tabata", lists of colours, lists without commas; 國慶節 and 兒童節 without a
  date (other days in Taiwan and Hong Kong). 29 February without a year is the next one that exists.
- An unclear wish goes to the ordinary builder: better a slower app than the wrong one.
- "Build me a push-up counter" is still asked first (the main chat's rule), then made at once.
- The ready screen says "Tap: open" and not "Tap: start" as in the plan, because of the rule in first-screen.test.mjs: one touch,
  one word. "To change it, just say how" stands in its lowest line.
- A change said while an app is made is found through `ctx.about`; it waits for a swipe down and never starts by itself.

## Proposed words for the sketch


### README.md, where building an app is described
While AI writes a new app, its first screen draws itself on the glasses, dim, one part after another. When the app works, its real first screen stands there bright: tap to open it. If you think of something meanwhile, say it, for example "make the number bigger". It is kept, and when the app is ready a swipe down makes that change. It never starts by itself.

### README.md, "What was tested, and what was not"
The sketch of an app that is being made: checked with a stand-in that sends a made-up answer in pieces, in Even's simulator (start, middle, a change said meanwhile, ready, swipe down; English and Chinese) and on the screen Apps in Chromium. No real model has written a sketch yet, neither one in LM Studio nor a cloud service, so how often a model writes a usable one is not known. Nobody has seen it on real glasses. In the simulator the dim sketch and the bright app look nearly alike.

### docs/security.md
The sketch is a part of the same answer to the same request: nothing more is sent, and no model is asked more often. Its lines are only painted, never run and never read as HTML: at most 12 shapes, cleaned like every drawn screen. The sketch, and a change said while an app is made, are held in memory only. The sketch goes when the app is ready, stopped or deleted, and with "forget everything". The change goes when it is started, when you tap or double tap on the ready screen, when the app is stopped, and with "forget everything". A change said while Work IQ is on marks the app like any other change: no cloud service gets it.

### docs/apps.md
While a new app is written you see a sketch of its first screen, on the glasses and on the screen Apps (under the word "Sketch"). The values in it are made up. A change to an app has no sketch, and neither has a model that writes none: then you see the ring and the time, as before.

### docs/glasses.md
- While an app is made: the sketch, dim; the newest part is brighter. A small ring shows how far it is. With a cloud service it also says which company got the wish ("Sent to Anthropic"). Double tap: close, it goes on.
- Hold the touchpad and say a change: "make the number bigger". It shows "Then: make the number bigger" for three seconds. One change is kept; a newer one takes its place.
- Ready: the app's first screen. Tap: open. Double tap: later. After a change was said: Down makes that change.
