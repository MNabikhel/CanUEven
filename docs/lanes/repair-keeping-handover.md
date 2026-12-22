# Handover: lane repair-keeping (2026-12-22)

UNFINISHED: do not merge this branch into the development branch yet. It holds the work of five helpers, merged; checks fail (below).
The task: docs/lanes/faults/keeping.md. In that list, "done" means: a check failed before the repair and passes after it.

## Where each fault stands
| Fault | State |
|---|---|
| promises-1 | Done. app/main.cjs empties the spelling languages (not on a Mac) and sets no-proxy-server, before the window is made. Tried with the real Electron on Linux behind a logging proxy: no request to Google at a first start, a second start or with an old profile. The run with proxy search forced on was stopped early; repeat it. |
| keeping-1 | Done. Store and runner; also hidden.json, allowed.json, versions, the Work IQ mark `stays`, and a second damaged data file. |
| keeping-2, keeping-3 | Repaired, checks pass. The Chinese words are missing; the damaged card set was not looked at in a browser. |
| keeping-5, keeping-7 | Repaired, checks pass. The Chinese words are missing. |
| keeping-6 | Done. |
| keeping-8 | Store part done. The part in builder/maker.mjs has a check; the new button in panel/builder.js was not looked at. |
| keeping-9 | Written (apps.mjs, appList() in server.mjs, panel.js), with checks that failed before. Not looked at in a browser. |
| tools-3 | Done (glasses/timer.js ranOut, glasses/steps.js). |
| tools-1 | Written (runner.mjs, glasses/app.js), but its check STILL FAILS. Perhaps the check is wrong: its 'down' round closes the app right after the touch, so the reminder may never be set. Not settled. |
| promises-2 | Written (forget(why) in features/glassapps.mjs), and it works: reminders and first-screen line are gone. Its check still fails only because it does not expect `status: 200` in the reply (builder.test.mjs:785): correct the check. |
| apps-1, apps-2, apps-3 | Last Time: rewritten timeIn, tables of sentences pass. Only the English table was seen failing before the repair. Faults left, see 3 below. |
| apps-5 | NOT repaired. The check is written and fails. |
| apps-6 | Code written in focus-tree and meeting-pilot. No check, not tried. |
| apps-4, apps-7, apps-8 | Not started. |
| keeping-10, promises-3 | Not started; read only. |
| keeping-11 | Words for the main chat, below. |

## Checks on the merged branch
Before any repair, `npm test` was green (1682 passed, 3 skipped, none failed). On the merged branch the files were run in two halves. One half ran to its end:
707 checks, 2 failed. The other half was stopped after 817 checks with 5 failing, so more may fail there. Seen failing:
1. builder.test: "forget everything" takes the reminders and first-screen lines of apps with it ... (promises-2)
2. glassapps.test: on the phone: a reminder comes also when the app that set it closed itself ... (tools-1)
3. server.test: a folder that cannot be used for the bridge key is told in plain words ... savedKey in lib.mjs gets ENOTDIR when DATA_DIR is a file. Likely repair: answer '' for ENOTDIR there, so the mkdir after it says the right sentence. Not tried.
4. showcase.test: Promises: the days people say ... (apps-5)
5. screens.test, three checks about Chinese words: Settings, My things, and "what the computer answers when an app cannot be built or changed".

## Left, in order
1. The failing checks above. For 5: put the words into panel/settings-words.js (ZH, or FORMS with {f} for a path), then node test/make-traditional.mjs.
   Named so far: "The settings file is damaged, so nothing was changed. Correct it...: {f}", "The damaged file is deleted." More follow in speech, cards, stage, papers;
   the check may not catch the new sentences in lib.mjs (EBUSY, EDQUOT, "could not be saved ({n})", "could not be deleted"), "Damaged cards", "Cards that cannot be opened now", and the note on a held paper.
2. apps-5, in the grammar lines of promises/app.js only: 这周五 on that day, 下下周, 下下个月, month ends cut to the last day; 百, 廿, 礼拜, 星期, 年, 半个月, English numbers above twelve; 29 February;
   两三天内 and 100天后 must not be cut in half; "5号电池" is no date.
3. Last Time, still wrong (repair-keeping-tools/last-time-sentences.mjs tries them):
   - should ask "When was that?": "10 to 15 minutes ago", "two or three hours ago", "a week ago on Sunday", "一小时前和两小时前都吃了药", "at a quarter to", "around half past", "in March", "两个小时多前", "饭后半小时", "八点一片药", "早一点吃了药" (now 1:00)
   - "at like eight" and "at approximately 3" are taken as now; "a nap for 20 minutes an hour ago" adds both lengths
   - "more than an hour ago" leaves a piece in the name; 是 or 的 stays in front of the name in "我是昨天晚上八点吃的药" and "两天前的晚上洗了车"
4. apps-6: checks for exactly one reminder after opening again, none when past, paused, done or ended, in the right language, and Meeting Pilot opened 5 to 6 minutes before the end (its limit on opening again is 5 minutes, not 6).
5. The damaged kept data, half done in 54aa64e: ready-together, focus-tree, meeting-pilot, fair-talk, mind-reader, draw-this, spin-it, three-cards now check what they read. Before that, all my nine apps but Look Up crashed or drew NaN on some of 17,241 damaged values.
   Run repair-keeping-tools/fuzz.mjs (over a minute) and add a short table as a check.
6. apps-4 (zhNumber there does not know 〇, plainNumbers no full-width digits), apps-7 (readNumber), apps-8 (cityIn() gives exact names and guesses alike and tap() saves both at once: ask before a guess is kept, add the eight cities).
7. promises-3: one unref'd timer, renewed at each read or 304, cleared in stop(). call() reads held.at after waiting: calendar() has to return the whole held object. Check with mock timers.
8. keeping-10: as proposed in keeping.md. Also suspected from reading update.mjs: putBack() ignores copy errors and then marks the record finished, and launch.mjs says "Nothing was changed" for any error.
9. The same causes elsewhere, from reading only: friend-sky when() (numbers stop at six, no 礼拜, no Chinese weekdays), work-bars bare() ("Project twenty one" and "Project 21" are two), two-hour-plan ZNUM (no 零/〇);
   features/builder.mjs lines 133-134 (an unreadable connectors.json probably makes the whole Apps list fail).
10. The rest of the hunt for contacts by themselves: transformers with a model on the disk, the Anthropic SDK, the simulator, Work IQ's own telemetry, linux-start.sh.
    Seen: the window looked up the name of an outside link that was put into the page and never opened. Untried idea: X-DNS-Prefetch-Control: off from server.mjs.
11. The spoken sentences in the real app box (QuickJS), long ones too; then npm test; a reviewer who wrote none of it, on the running bridge; then the hunting rounds; then docs/lanes/repair-keeping.md.

## Not run, not tried
The complete suite on the merged branch, the running bridge, a browser, the simulator, real glasses, Windows, macOS, other versions of Node. Busy files and full disks were stand-ins.

## Good to know
- Reading helpers: lib.mjs (asText, readText(file, tries), readLines, writeText, removeFile; tries 0 where a question waits) and apps.mjs (readKept, readOrNone; codes 'held' and 'damaged'). Two families for one job: uniting them is worth a look.
  Test helpers held, fullDisk, utf16 are in test/helpers.mjs. lib.mjs now imports update.mjs. launch.mjs cannot import lib.mjs, so it decodes UTF-16 itself.
- Changed expectations: stage.test (a lone damaged talk says it cannot be read), parts.test (a line at the start when .env cannot be opened).
- Only six included apps set reminders: focus-tree, meeting-pilot, ready-together, promises, two-hour-plan, work-bars.
- docs/lanes/repair-keeping-tools: fuzz.mjs, last-time-sentences.mjs, and window/ (go.sh runs the real window in a network of its own: unshare -n -m -p -f --mount-proc --kill-child go.sh <bridge> <data> <label> <seconds>, with T set). The window scripts were not run again after their paths were changed. Delete the folder at the end.
- Some commits carry the session link of this chat, some that of the main chat, because the two instructions differed.

## Agreements with other lanes
- lane-hears: its branch had changed none of the included apps yet. It touches the same lines in store.mjs (get, kept), features/glassapps.mjs (delete, forget, deny) and runner.mjs (open, close): expect small conflicts.
  Its dropHeard(id) belongs into the reordered delete lines, and its runner.say() has to handle dataOf and samples throwing 'held'.
- docs/lanes/faults/talk.md has two faults in timer.js (away, take), where tools-3 changed a few lines.
- README.md and docs/security.md were not touched. No pull request was opened.

## Words proposed for the main chat
- README, the table "Your own things" (keeping-11): "A cloud key: Settings, **Remove this key**. The rest by hand: delete its line in the file, or the whole file to start afresh."
- README, What was tested, once it is finished: "Files that are busy, damaged, empty or saved as Unicode by a Windows editor, and a full disk, were tried with stand-ins on Linux only, not on a real Windows computer." "Last Time and Promises were checked with tables of sentences in English and Chinese, not with real speech."
- docs/security.md, Downloads: "The app's own window fetches no spelling list, so it does not mark spelling mistakes on Windows and Linux, and it does not search the network for a proxy." Also: "If saving a key does not work, the key is left in no file."
- The sentence about the calendar (up to a day) can stay once promises-3 is repaired.
