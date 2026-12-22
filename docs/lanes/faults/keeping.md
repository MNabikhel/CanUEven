# Faults found on 2026-12-22, for: keeping

Each was repeated by a second person. Versions: 6844e10; look first whether it is still so. A repair comes with a check that fails before it.

## apps-1 (hurts): Last Time (Chinese): "二十分钟前" is noted as 10 minutes ago, and "八点二十分" as 8:02

Steps: Open Last Time in Chinese, tap, say "二十分钟前喂了宝宝". Also say "四十五分钟前吃了药", "八点二十分吃了药", "早上八点四十五分吃了药", "二十五天前浇了花", "昨天二十一点吃了药".

Happens: The leading digit of the number ends up in the name and the time is wrong. It offers a new thing called "二 喂了宝宝", 10 minutes ago. 45 minutes becomes 15 minutes with the name "四 吃了药". 8:20 becomes 8:02 with the name "十分吃了药". 8:45 becomes 8:04. 25 days becomes 15 days. The thing already on the list (喂了宝宝) is not found, so its history splits.

Should: 20 minutes ago, 45 minutes ago, 8:20 and 8:45, noted under the thing's own name. This app is meant for feeds and pills, so the time is what matters.

Proof: Real runner and real box with kept data in a temporary folder: open('last-time', zh), tap, words sent through runner.sound. The screen read "二 喂了宝宝 / 还没有记录 / 是今天 20:29做的吗？" when the clock was 20:39. understand() from app.js at 17:00 gave: 二十分钟前喂了宝宝 -> "二 喂了宝宝" 16:50; 四十五分钟前吃了药 -> "四 吃了药" 16:45; 八点二十分吃了药 -> "十分吃了药" 08:02. Digits ("20分钟前") work.

Proposed: bridge/glassapps/included/last-time/app.js line 52 (ZN) and number() just above it: ZN knows only 1 to 19. Let ZN take [二两兩三四五]?十[一二三四五六七八九]? and [零〇]?[一..九], longest first, and let number() work out tens and ones. ready-together has a zhNumber that does this and could be copied. Put a "no Chinese numeral before" guard, (?<![一二两兩三四五六七八九十]), in front of ZN, so that a number is never cut in half. Not tried.

Second person: understand() of the app gave exactly the reported results: 二十分钟前 is 10 minutes ago under "二 喂了宝宝", 八点二十分 is 8:02 under "十分吃了药", 四十五分钟前 is 15 minutes, 二十五天前 is 15 days. 八点零五分 is wrong too (8:00, "零五分吃了药"). included/last-time/app.js, just above and in line 52. ZN = '(\\d+|半|(?<![一二两兩三四五六七八九十])(?:[二两兩三四五]?十[一二三四五六七八九]?|[零〇]?[一二两兩三四五六七八九]))'. In number(), work out tens and ones by splitting at 十 (none before it is 1), after turning 两/兩 into 二 and dropping 零/〇. No extra group may be added, because the patterns count on their group numbers. Tried: all of these sentences, 昨天二十一点 and 十五分钟前 come out right with the plain name.

Files: bridge/glassapps/included/last-time/app.js

## apps-2 (hurts): Last Time: "2 hours and 10 minutes ago" is noted as 10 minutes ago

Steps: Open Last Time, tap, say "fed the baby 2 hours and 10 minutes ago". Also "an hour and ten minutes ago", "took the pill 1 hour 20 minutes ago", "1小时20分钟前喂了宝宝", "two hours and ten minutes ago".

Happens: Only the minutes count and the hours become part of the name: "Fed the baby 2 hours and", 10 minutes ago. "Took the pill 1 hour", 20 minutes ago. The known thing is not recognised, so a second one is offered. The app itself shows times as "2 h 10 min ago", so people will say them that way.

Should: 2 hours 10 minutes ago, under "Fed the baby".

Proof: Real runner and box: the screen read "Fed the baby 2 hours and / Not noted yet / Did you do it today 20:29?" at 20:39. understand() at 17:00 gave 16:50 for "an hour and ten minutes ago" and 16:40 for "1 hour 20 minutes ago" and "1小时20分钟前".

Proposed: bridge/glassapps/included/last-time/app.js line 56: put a pattern for hours with minutes first in the list `ago`: `${N} hours?,?(?: and)? ${N} min(?:ute)?s? ago`, and the Chinese ZN小时(零|又)?ZN分钟?前, each giving hours * HOUR + minutes * MIN. Not tried.

Second person: understand() at 17:00 gave 16:50 with the name 'Fed the baby 2 hours and' for '2 hours and 10 minutes ago', 16:50 for 'an hour and ten minutes ago', and 16:40 for '1 hour 20 minutes ago' and '1小时20分钟前'. Tried: in bridge/glassapps/included/last-time/app.js, first in the list `ago`: `${N} (?:hours?|hrs?|h),?(?: and)? ${N} min(?:ute)?s? ago` (with the optional about/around in front), and the Chinese `${ZN}\s*[个個]?小[时時](?:零|又)?\s*${ZN}\s*分[钟鐘]?前`, each hours * HOUR + minutes * MIN. The times became 14:50, 15:50, 15:40 and 15:40 with clean names, and '2 hours ago' is unchanged. The checks for the included apps were not run.

Files: bridge/glassapps/included/last-time/app.js

## apps-4 (hurts): Ready Together (Chinese): a dinner time with minutes loses its minutes, and "吃饭" becomes a dish

Steps: Open Ready Together in Chinese, tap, say "土豆四十分钟，七点二十分吃饭". Also "七点二十吃饭", "七点四十五吃饭", "六点五十开饭", "7点20分吃饭".

Happens: With 分 the dinner is set for 7:00 and there is an extra dish "吃饭 20分钟". Without 分, and written in characters, the dinner is set for the full hour: 七点四十五 becomes 19:00, 六点五十 becomes 18:00. Every start time and reminder is then up to 50 minutes early.

Should: 19:20, 19:45, 18:50, and only the dishes that were said. English is right ("eat at seven twenty" gives 19:20).

Proof: Real runner and box: the screen read "土豆 40分钟 / 吃饭 20分钟 / 7:00 开饭". understand() at 17:00: 七点二十吃饭 -> 19:00, 七点四十五吃饭 -> 19:00, 7点20分吃饭 -> 土豆 40, 吃饭 20, 19:00. With the fix below, tried in my own copy, all ten Chinese sentences came out right (19:20, 19:25, 19:40, 19:45, 18:10, 18:50 ...) and the six English ones stayed as they were.

Proposed: bridge/glassapps/included/ready-together/app.js. Line 50 (plainNumbers): add 吃|[开開][饭飯]|上桌 to what may follow a Chinese number: (?=\\s*(?:分|个|個|小|点|點|刻|度|人|吃|[开開][饭飯]|上桌|$|[,，。、])). In plainMinutes, the line that turns "N 分" into minutes: begin it with (?<![点點]\\s*\\d*) so that the minutes of a clock time stay with it.

Second person: Repeated with understand() from app.js at 17:00: 七点二十分吃饭 gives 19:00 and a dish 吃饭 of 20 minutes, 七点四十五 gives 19:00, 六点五十开饭 gives 18:00, and 7点20分吃饭 gives 19:00 with the extra dish. bridge/glassapps/included/ready-together/app.js as proposed: add 吃|[开開][饭飯]|上桌 to what may follow a Chinese number in plainNumbers, and (?<![点點]\s*\d*) in front of the 'N 分' line in plainMinutes. Tried: 19:20, 19:20, 19:45, 18:50 and 19:20, only the dish that was said, and 七点半, 七点 and the English sentence unchanged.

Files: bridge/glassapps/included/ready-together/app.js

## apps-5 (hurts): Promises (Chinese): "这周五" said on a Friday is a week late, and "下下周一" is a week early with a broken text

Steps: In Promises in Chinese: on a Friday say "这周五发给他" or "本周五之前发给他"; on a Sunday "这周日发给他". On any day say "下下周一交报告". On 31 January say "一个月后交报告".

Happens: On Friday 25 December it gives 1 January. On Sunday 20 December it gives 27 December. "下下周一交报告" (said on 22 December) becomes "下交报告", due 28 December. 31 January plus one month gives 3 March. The reminder at nine then comes on the wrong day.

Should: "这周五" on a Friday is today, as the English "this Friday" already does (25 December). "下下周一" is 4 January, with the text "交报告". A month after 31 January is 28 February, as in English.

Proof: Real runner and box: the screen for 下下周一交报告 read "对吗？ / 下交报告 / 期限：12月28日周一". understand() with now = Fri 25 Dec 2026: "send it this Friday" -> 2026-12-25, "这周五发给他" -> 2027-01-01. With now = 31 Jan 2026: "report in one month" -> 2026-02-28, "一个月后交报告" -> 2026-03-03.

Proposed: bridge/glassapps/included/promises/app.js, line 75 (weekdays): when the word before is 这/這/本 and the day is today, return now, as the English line for "this DAY" does. Let NEXT (line 72) take 下下个? first and count two weeks for it, also in the pattern for 下周. In the 个月 line, cut the day to the end of that month with endOfMonth, as dayIn does. Not tried.

Second person: understand() gave 2027-01-01 for 这周五 and 本周五之前 on Friday 25 December, 27 December for 这周日 on a Sunday, "下交报告" due 28 December for 下下周一, and 3 March for a month after 31 January. The English sentences were right. included/promises/app.js, tried: NEXT begins with 下下[个個]?|; the weekday line uses inWeek(now, wd(d), /下下/.test(n) ? 2 : 1) and returns now for 这/這/本 when it is that day; the plain line becomes `下(下)?[个個]?${WEEK}` with 2 weeks when the group is there; the 个月 line uses Math.min(now.getDate(), endOfMonth(now, count(n)).getDate()). Results: 25 December, 20 December, 4 January with "交报告", 28 February. For 下下周末 (line 74) give two weeks as well (not tried).

Files: bridge/glassapps/included/promises/app.js

## apps-6 (hurts): Focus Tree and Meeting Pilot: after CanUEven was restarted, the reminder of a running timer or meeting never comes

Steps: Start a 25-minute Focus Tree (or a 30-minute meeting in Meeting Pilot). Restart CanUEven (an update, a restart of the computer). Open the app again: it goes on with the right time left. Close the app and wait for the end.

Happens: The timer goes on and the first screen says "until 21:05", but no reminder is set any more, so nothing is shown when the time is over (Meeting Pilot: five minutes before the end).

Should: Opening the app sets the reminder again, as Time Plan, Work Time, Promises and Ready Together do.

Proof: Real runner and store, runner ended and made anew on the same folder, clocks real. focus-tree: reminders 1 before, 0 after the restart and opening again, with "25 minutes left" and home line "until 21:05". meeting-pilot: 1, then 0, home line "until 21:10". In the same run two-hour-plan had 2 and 2, work-bars 1 and 1. That no reminder is then shown at the end follows from the empty list; I did not wait it out.

Proposed: bridge/glassapps/included/focus-tree/app.js, start(g), after line 239: if (run && !run.done && !run.paused) { g.remind(null); g.remind(new Date(run.start + run.minutes * MINUTE), w.remind); }. bridge/glassapps/included/meeting-pilot/app.js line 81: call remind(g) before `return draw(g)` where a kept meeting is opened again.

Second person: Seen with the stand-in for the glasses that the checks use: after opening again with the same kept data and no reminders, focus-tree and meeting-pilot went on with the right time but had 0 reminders (1 before). glassapps/runner.mjs says reminders are gone when CanUEven closes. I did not wait for the end of a timer. As reported, tried: focus-tree/app.js in start(), before `view = back(); draw(g);`: `if (run && !run.paused) { g.remind(null); g.remind(new Date(run.start + run.minutes * MINUTE), w.remind); }` (run.done is handled above it). meeting-pilot/app.js in look(): `remind(g)` before `return draw(g)` where the kept meeting is opened again. Both then have 1 reminder. The checks for the included apps were not run.

Files: bridge/glassapps/included/focus-tree/app.js, bridge/glassapps/included/meeting-pilot/app.js

## promises-1 (hurts): CanUEven's own window contacts Google at start to fetch a spelling dictionary

Steps: Use CanUEven in a window of its own (Electron). Start it on a computer that has not yet fetched the dictionary, with a logging proxy as the way out. Do nothing else.

Happens: The window's built-in spell checker asks redirector.gvt1.com (Google) for the en-US dictionary. Nobody asked for it and no screen says so. On a managed company network it is also an unexplained outside request.

Should: docs/security.md, "Downloads", lists what is fetched: npm, huggingface.co, nodejs.org, and only on request Electron from GitHub and a model through LM Studio. Google is not in it. Nothing else should be fetched.

Proof: SEEN on Linux: the real app folder with Electron 45.7.0, own data folder and START_LM_STUDIO=0, behind a logging proxy. The only outside request was "CONNECT redirector.gvt1.com:443". A small window with the same webPreferences reported "spellcheck-dictionary-download-begin en-US". Tried fixes in that small window: webPreferences spellcheck:false and session.setSpellCheckerEnabled(false) both still made the request; session.defaultSession.setSpellCheckerLanguages([]) before the window is made gave no request. NOT TRIED: Windows (Electron's documentation describes the same Hunspell download there) and Mac (uses the system's own checker).

Proposed: bridge/app/main.cjs, in app.whenReady().then(() => {  (line 124), before createWindow() (line 133): if (process.platform !== 'darwin') session.defaultSession.setSpellCheckerLanguages([]);  Add a check that the line comes before createWindow(). Do not rely on spellcheck:false alone.

Second person: Repeated on Linux with Electron in a small window with the same settings as app/main.cjs, behind a logging proxy: 'spellcheck-dictionary-download-begin en-US' and CONNECT redirector.gvt1.com:443. main.cjs has nothing about spelling, and docs/security.md does not name Google. I did not start the whole app, nor try Windows or a Mac. bridge/app/main.cjs, first thing in app.whenReady().then: if (process.platform !== 'darwin') session.defaultSession.setSpellCheckerLanguages([]); before createWindow(). Tried in the small window: no request at all. Add a check of the order.

Files: bridge/app/main.cjs

## keeping-1 (hurts): What an app has kept is overwritten with nothing when its file cannot be opened once

Steps: An own glasses app keeps 50 entries with g.save (apps/<id>/data.json). Make the file unreadable for a moment (chmod 000, run without root's right to pass over it; on Windows a virus scanner, backup or sync program holding the file is the likely equivalent, not tried there). Open the app, which loads its list, adds one entry and saves. Close it and make the file readable again.

Happens: The app opens as if it were brand new, without a message, and its first save replaces the 50 entries. data.json then holds only {"all":["new"]}. No copy is left: data.damaged.json is made only when the JSON itself is broken.

Should: Only a missing file means "nothing kept yet". If the file is there but cannot be opened, nothing may be written over it; the app should say that it cannot get at what it kept.

Proof: Real makeGlassStore and makeRunner with the real app box: before, 50 entries plus a second key; after open and end the file read {"all":["new"]}, and the folder held only about.json, app.js and data.json. store.kept() catches every error and returns {}. runner.dataOf() then holds that empty map for the life of the program and writeData() writes it out.

Proposed: glassapps/store.mjs, kept(id): return {} only for ENOENT and for a SyntaxError that was moved aside; try again a few times for EBUSY/EPERM/EACCES (as replaceFile does) and otherwise throw a plain sentence. In glassapps/runner.mjs dataOf() (line 68) do not store a map when kept() throws, so that opening fails with that sentence and the next opening reads the file again.

Second person: Seen with the real store, runner and app box, with data.json unreadable for a moment: the app opened with no fault, and afterwards the file held only {"all":["new"]} instead of 50 entries and a second key, with no copy left. A file held by another program on Windows was not tried. Tried: in bridge/glassapps/store.mjs kept(), return {} only for ENOENT or a SyntaxError, otherwise throw a plain sentence. The 50 entries then stay and opening fails with that sentence. runner.mjs dataOf() needs no change: when kept() throws, nothing is stored in the map. Two additions: a few short retries for EBUSY/EPERM/EACCES, and do not record this as a fault of the app in the runner. As it is now, r.fault(id) held it, so the owner would be told the app has a mistake and be offered a repair by the model.

Files: bridge/glassapps/store.mjs, bridge/glassapps/runner.mjs

## keeping-2 (hurts): The names and words it should hear correctly are all lost when one is added while the file cannot be opened

Steps: Add Priya (= prayer) and Zed under My things. Make kept/my-words.txt unreadable. GET pc/words, then POST pc/words {add:'Nova'}. Make the file readable again.

Happens: The list shows as empty, adding is answered with 200, and my-words.txt then holds only "Nova". The earlier words are gone. A file full of zero bytes (as a power cut can leave) is also shown as an empty list and written over without a word, though there is little to rescue in that case.

Should: As remembered.json, connectors.json and .env already do: only a missing file counts as empty. A file that is there but cannot be read is said plainly and never written over.

Proof: Bridge run with made-up data: GET gave {"words":[]}, POST gave 200 with [Nova], and the file afterwards was "Nova\n" where it had been "Priya = prayer\nZed\n".

Proposed: features/speech.mjs readWords (its catch returns []): return [] only for ENOENT and otherwise throw a plain 500. Where it is only used to put heard text right, and in held(), catch that and go on without words, so that a question is still answered. Only the pc routes need to show the error.

Second person: Repeated with the feature run as an ordinary user and the file made unreadable: GET gives an empty list, adding Nova succeeds, and my-words.txt then holds only 'Nova' where Priya and Zed were. bridge/features/speech.mjs: readWords throws a plain error with status 500 for anything but ENOENT; the two pc routes let it through. held() and the places that only put heard text right catch it and go on without words. Leave the zero-bytes case out: there is nothing to rescue.

Files: bridge/features/speech.mjs

## keeping-3 (hurts): A set of flash cards whose file is damaged, busy or saved by a Windows editor disappears without a word

Steps: Keep a set called Spanish. Then do one of these to kept/cards/<id>.json: put a byte-order mark in front (as PowerShell 5's Set-Content -Encoding UTF8 and some Notepad versions do), cut it in half, empty it, or make it unreadable. Open the cards list and say "Practise my Spanish cards".

Happens: The list is empty and the glasses say "No cards are kept on the computer yet." The file is still on the disk but appears nowhere, so it cannot be deleted by itself, and "What do you hold?" does not count it. The byte-order-mark case is a completely sound file: the code says the owner may open and change it, and all other kept files accept such a mark.

Should: A byte-order mark is passed over. A set that cannot be read is shown as damaged with a way to delete it, as papers and talks already do.

Proof: GET pc/cards gave sets: [] for all five variants (mark, empty, zero bytes, half, unreadable). In the same run papers showed "Damaged paper" and talks showed the entry with bad: true.

Proposed: features/cards.mjs, read() in cardStore (about line 137): add .replace(/^\uFEFF/, '') before JSON.parse. In all(), return for the pc list and for held() an entry { id, title, damaged: true, cards: [] } instead of dropping it, and leave those out of due() and whichSet().

Second person: Repeated for a byte-order mark, an empty file, zero bytes and half a file: pc/cards gave sets [] and the reply was 'No cards are kept on the computer yet.' The unreadable-file case was not repeated. read() throws and all() drops the set without a word. bridge/features/cards.mjs, read(): add .replace(/^\uFEFF/, '') before JSON.parse (tried: the set is back and practising starts). For the others, as a separate step, list a damaged entry with a way to delete it in the pc list and in held(), and leave it out of due() and whichSet() (not tried).

Files: bridge/features/cards.mjs

## tools-1 (hurts): A reminder set by an app that then closes itself never appears on the glasses

Steps: Use an app of your own that sets a reminder and closes on the same touch: tap(g) { g.remind(g.now() + 60000, 'Tea is ready'); g.close(); }. Open it, tap, and wait with the page open. An app that sets the reminder but stays open was run next to it.

Happens: The app closes and the reminder never comes, although the computer holds it (runner.reminders().length is 1). 150 seconds later the glasses still show the first screen. The reminder only appears once the page on the phone is opened anew.

Should: The reminder takes the display when it is due, as it does for an app that stays open.

Proof: Seen with the real runner and the real page tools (the phone() stand-in in bridge/test/glassapps.test.mjs), with the page's clock moved forward. Closing app: 'held by the computer 1', 'after 150 s: HOME', 'a page opened anew: My App Reminder / Tea is ready'. App that stays open: 'after 150 s: My App Reminder / Tea is ready'. Cause: the view of a closed app carries no reminders, and arrived() returns at view.closed before it reads them. The page asks for app-reminders only once, when it opens. None of the included apps calls g.close(), so this concerns apps people build.

Proposed: bridge/glassapps/runner.mjs line 125: add the app's waiting reminders (the same list as in the open view) to the closed view. bridge/glasses/app.js: move line 94 (for r of view.reminders) above line 91 (if view.closed). Tried in the copy: the reminder then appears, and all 77 tests of glassapps.test.mjs pass.

Second person: Repeated with the real runner and page tools: the app closes, runner.reminders() holds 1, and after 150 s the display still shows HOME. A page opened anew shows the reminder. The app that stays open shows it in time. As proposed. bridge/glassapps/runner.mjs view(): add the same `reminders` list to the closed view. bridge/glasses/app.js arrived(): move the `for (const r of view.reminders ?? [])` line above `if (view.closed)`. Tried: the reminder appears.

Files: bridge/glassapps/runner.mjs, bridge/glasses/app.js

## tools-3 (hurts): A step's timer that was stopped is shown as "Timer: done" and cannot be started again

Steps: Open steps with "Boil the eggs for 8 minutes." Swipe down and tap to start the 8 minute timer. Say "stop the timer", then tap to go back to the step. Then ask for this step's timer again.

Happens: The step says "Timer: done" although the 8 minutes never ran. The offer of a timer is gone ("Down: next" instead of "Down: 8 min timer"). Asking for this step's timer only shows the step again and starts nothing.

Should: After a timer is stopped, the step offers it again and does not say that it is done.

Proof: Seen with makeTools: 'Eggs, step 1: stopped.', then on the step 'Timer: done / Tap: ask   Down: next'. After {kind:'steps',do:'timer'} the same screen comes and tools.note is empty, so no timer runs. Cause: leftOf() answers null both for a timer that ran out and for one that was removed, and it.timers keeps the old number.

Proposed: bridge/glasses/timer.js: remember the ids that were taken away before they rang (DO.stop at line 69, stop all at line 112, close() of a paused timer at line 195) and offer stopped(id) beside leftOf (line 129). bridge/glasses/steps.js line 48: in timerOf(), delete it.timers[it.at] when other('timer').stopped(id) is true.

Second person: Repeated with makeTools: after starting the 8 minute timer from the step and stopping it, the step shows 'Timer: done' and 'Down: next'; {kind:'steps',do:'timer'} shows the same screen and tools.note stays empty, so no timer runs. Simplest: in bridge/glasses/timer.js remember the ids of timers that rang (a Set, filled in tick() and in tap() where rang is set) and offer rangOut(id) beside leftOf. In bridge/glasses/steps.js timerOf(): when leftOf(id) is null and rangOut(id) is false, delete it.timers[it.at] and answer undefined. That covers every way a timer goes away (stop, stop all, close while paused, misheard, forget) without marking each one. Clear the Set in forget(). Not tried.

Files: bridge/glasses/steps.js, bridge/glasses/timer.js

## apps-3 (small): Last Time: "at ten past eight", "at eight twenty" and "at noon" are taken as now; "at 8.20 this morning" as 8:00

Steps: In Last Time say "took the pill at ten past eight", "took the pill at twenty past eight", "took the pill at eight twenty", "took the pill at noon", "took the pill at 8.20 this morning".

Happens: The first four get no time at all (0 = now). The app offers a new thing named "Took the pill at ten past eight" and asks "Did you do it now?". The last one becomes 08:00.

Should: 8:10, 8:20, 8:20, 12:00 and 8:20 under "Took the pill". Where a time is not understood, it should show the app's own "When was that?" screen, as it does for "a few minutes ago".

Proof: understand() from app.js, clock 17:00: "Took the pill at ten past eight | 0", "Took the pill at eight twenty | 0", "Took the pill at noon | 0", "at 8.20 this morning" -> 08:00. "at 8:20" gives 08:20.

Proposed: bridge/glassapps/included/last-time/app.js line 60: let the hour be whole numbers only (N takes "8.20" as 8.2, so the minutes are lost); accept "(five|ten|twenty|twenty-five|\\d+) (past|to)", "ten/twenty/forty..." after the hour, and noon/midnight. In the line that returns -1 for unclear times, add /\\bat (?:\\w+ (?:past|to) )?(?:number|noon|midnight)/, so that what stays unread asks instead of meaning now. Not tried.

Second person: Repeated with understand() at 17:00: 'at ten past eight', 'at eight twenty' and 'at noon' give 0 (now) with the time left in the name; 'at 8.20 this morning' gives 08:00; 'at 8:20' gives 08:20. bridge/glassapps/included/last-time/app.js, timeIn: in oclock take the hour as (\d{1,2}|one..twelve) instead of N, so that '8.20' leaves its minutes; accept (five|ten|twenty|twenty-five|\d+) (past|to), and ten/twenty/twenty-five/forty/fifty after the hour; noon as 12:00 and midnight as 0:00. As a safety net, let the last line that returns -1 also match 'at' followed by a number word, noon or midnight at the end of the sentence, so what is not understood asks 'When was that?'. The net alone is the smallest useful fix; keep it off things such as 'at one go'. Not tried.

Files: bridge/glassapps/included/last-time/app.js

## apps-7 (small): Speaking Time: "0" as the number of people shows "undefined people", then "NaN people", then an error

Steps: Open Speaking Time, tap to say who is there, and say (or type, on a page without a microphone) "0". Then swipe up, then tap.

Happens: The screen says "undefined people", after the swipe "NaN people", after the tap "That did not work. The app has a mistake."

Should: The app's own sentence that it is for 2 to 8 people, as for "1" or "10".

Proof: Seen in the real runner and box with exactly these three screens; also found by the random run (RangeError: Invalid array length, fair-talk/app.js:319).

Proposed: bridge/glassapps/included/fair-talk/app.js line 66: `Number(han[1]) || ...` takes 0 for "no number". Use: return /^\\d/.test(han[1]) ? Number(han[1]) : han[1].length > 1 ? 10 : HAN[han[1]];

Second person: Repeated: readNumber('0') is undefined, while 'zero' and '0 people' give 0. The caller tests n !== null, and undefined < 2 is false, so number becomes undefined and the count screen shows it; Array(NaN) then throws. bridge/glassapps/included/fair-talk/app.js line 66: return /^\d/.test(han[1]) ? Number(han[1]) : han[1].length > 1 ? 10 : HAN[han[1]]; The caller then answers 0 with its own 2 to 8 sentence.

Files: bridge/glassapps/included/fair-talk/app.js

## apps-8 (small): Look Up: a city it does not have is silently taken for one far away (Hanover becomes Vancouver)

Steps: Open Look Up and say "Hanover". Also "Genoa", "Bologna", "Nantes", "Darwin", "Haifa", "Lusaka", "Santos".

Happens: It takes Vancouver, Geneva, Cologne, Naples, Harbin, Halifax, Osaka and San Jose, and keeps that place for next time. Only the small "Place: ..." line shows it. For Hanover, Darwin, Haifa, Lusaka and Santos the sky shown is that of another part of the world.

Should: For a city that is only guessed from its sound, ask first ("Vancouver? Tap: yes"), or say that the city is not known and to name a bigger one near by, as it does for Basel or Eindhoven.

Proof: cityIn() from app.js, called with about 130 city names: exactly these eight came back as another city; the others were right or not known.

Proposed: bridge/glassapps/included/look-up/app.js, sounds(): the limit 0.34 allows three wrong letters in nine. The smallest fix is to add these eight cities to CITIES; safer is to ask for a yes when the answer came from sounds(). A lower limit alone would lose the misheard names it was made for.

Second person: cityIn() repeated: Hanover to Vancouver, Genoa to Geneva, Bologna to Cologne, Nantes to Naples, Darwin to Harbin, Haifa to Halifax, Lusaka to Osaka, Santos to San Jose. The tap handler saves the city at once. bridge/glassapps/included/look-up/app.js: smallest is to add these eight cities with their Chinese names to CITIES, since an exact name is taken before sounds(). That mends only these eight; asking for a yes when the answer came from sounds() would cover the others too. Not tried.

Files: bridge/glassapps/included/look-up/app.js

## promises-2 (small): "Forget everything" does not clear app reminders and the first-screen line on the computer, and its answer says the reminder is still there

Steps: Open the app Focus Tree and tap to plant (this sets a reminder and the first-screen line "until 8:56 PM"). Send "forget everything" to ask-text. Read do/app-reminders.

Happens: The answer says: "Still on the computer: 1 reminder from your apps." The reminder and the first-screen line are still held after it. They go only when the page that asked then sends a second request, do/app-forget. From the code: the page's forget sends that request after the answer was written, so the wearer reads that the reminder is still there just as it is removed; and if that request is lost (phone locked, connection gone), the reminder really stays, because its failure is ignored (quietly).

Should: docs/security.md: "Forget everything" clears "the reminders and first-screen lines of apps". That should happen on the computer with the sentence itself, and the answer should not list them as still there.

Proof: SEEN against the running bridge with a pretend model: before and after "forget everything", do/app-reminders gave the same reminder id and the same home line; only after POST do/app-forget were they [] and null. With the fix below in my copy, both were empty right after the sentence, and the answer no longer named a reminder. The display order on real glasses or in the simulator was not tried, only read in the code (bridge/glasses/touch.js:74-76, bridge/glasses/app.js:270).

Proposed: bridge/features/glassapps.mjs, in the glassapps feature object, before phone: (about line 156): forget(why) { if (why === 'everything') runner?.forgetReminders(); },  The server already calls every feature's forget(why) before the answer looks at what is still held. Keep app-forget as it is. Add a check that asks only ask-text.

Second person: Repeated on a running bridge: after 'forget everything' the reminder and the first-screen line were still held and the answer listed '1 reminder from your apps'; only do/app-forget removed them. docs/security.md is quoted from the report, I did not look that line up. bridge/features/glassapps.mjs, in the feature object before phone: forget(why) { if (why === 'everything') runner?.forgetReminders(); }. Keep do/app-forget. Tried: reminders [] and home null right after the sentence, and the answer no longer names a reminder.

Files: bridge/features/glassapps.mjs

## promises-3 (small): A connected calendar stays in memory longer than the promised day

Steps: Connect a calendar, ask about it once, then leave CanUEven running for days without asking about the calendar again.

Happens: The whole calendar stays in memory until the next successful read, a disconnect, or CanUEven closes. The 24-hour limit (KEEP_MS) is only looked at when a new question comes and the calendar cannot be reached; even then the old copy is refused, not dropped.

Should: docs/security.md: "A calendar is held in memory for up to a day."

Proof: NOT SEEN RUNNING, the code makes it certain: in bridge/connectors/calendar.mjs, held is set to null only in tools({fresh}), check() and stop(); KEEP_MS is used once, as a condition in calendar(). There is no timer.

Proposed: bridge/connectors/calendar.mjs: after held is set in load() (line 32) and after a 304 renews it (line 29), start one timer of KEEP_MS that sets held = null, unref'd, replacing the earlier one, and clear it in stop(). Take care that call() reads held.at after awaiting the calendar (line 52): use the value that came back. Or, if a day is not meant as a limit, correct the sentence.

Second person: Not run for a day; the code leaves no doubt. In connectors/calendar.mjs held is emptied only in tools({ fresh }), check() and stop(). KEEP_MS is only a condition when a reading fails, and there is no timer. docs/security.md:235 says that a calendar is held in memory for up to a day. connectors/calendar.mjs: one unref'd timer of KEEP_MS, started anew whenever held is set or renewed (lines 29 and 32), that sets held = null; clear it in stop(). Let calendar() return the whole held object, so that call() uses its `at` and does not read held.at after the wait. Not tried.

Files: bridge/connectors/calendar.mjs, docs/security.md

## keeping-5 (small): A settings file saved as "Unicode" (UTF-16) or left as zero bytes is ignored without a word, and the next save mixes both encodings

Steps: Save .env with PROVIDER=openai, a made-up key and SHOW_THINKING=1 as UTF-16 with its mark (Windows PowerShell 5's > and Out-File, or Notepad's "Unicode"). Start the bridge, look at Settings, and save any setting.

Happens: The bridge starts as if nothing had ever been set (LM Studio, no keys, thinking off) and prints nothing about it. Saving answers 200 and rewrites the file as damaged UTF-16 with UTF-8 lines behind it: the first two bytes become EF BF BD EF BF BD, so no editor opens it properly any more. A file of zero bytes is passed over just as silently. A file that may not be read also starts with the defaults, silently; there at least saving is refused with a clear sentence.

Should: UTF-16 is read properly, and a settings file that is there but cannot be understood or opened is mentioned at the start and never written over.

Proof: Run with the real bridge: GET settings gave provider lmstudio and empty keys for all three variants, POST settings gave 200 for UTF-16 and zero bytes, and the bytes of the file afterwards were 239,191,189,239,191,189,80,0,82,0... For the unreadable file POST gave 500 "could not be read, so nothing was changed".

Proposed: settings.mjs readText (about line 40): read the bytes, decode as utf16le when they begin with FF FE, and throw when the text still holds a \u0000. In loadSettings, for every error except ENOENT, print one plain line that names the file and says that the usual settings are used. saveSettings already refuses anything readText throws that is not ENOENT.

Second person: Seen with the real bridge: a UTF-16 file and a file of zero bytes both gave LM Studio, no keys and thinking off, with nothing about it in the lines I printed. Saving answered 200, and the UTF-16 file then began with 239,191,189,239,191,189,80,0. The unreadable file also started with the defaults, but saving was refused with 500. bridge/settings.mjs readText(): read the bytes and decode as utf16le when they begin with FF FE; the next save then writes ordinary UTF-8. A file of only zero bytes has nothing left to lose: treat it as empty, so that Settings keep working, and say so at the start. Throw only when other text holds \u0000, and give that its own sentence in saveSettings(), because 'Check that this computer user may open it' would be wrong there. In loadSettings(), for every error except ENOENT, print one plain line that names the file and says the usual settings are used, never its contents. Not tried.

Files: bridge/settings.mjs

## keeping-6 (small): Full disk: adding a word or saving a talk shows a system code instead of the plain sentence

Steps: Data folder on a 400 KB disk, filled up. POST pc/words {add:'Zed'} and POST pc/stage-save with a new talk.

Happens: Both answer "ENOSPC: no space left on device, write" and leave an empty my-words.txt.new and talks/<id>.txt.new behind. Notes, papers, cards and Settings answer "The disk is full. Free some space, then try again." in the same situation. The older files stayed whole in every case.

Should: The same plain sentence everywhere, and nothing half-written left behind.

Proof: Replies and folder listing of the running bridge on a full tmpfs.

Proposed: features/speech.mjs saveWords (lines 28 to 34) and features/stage.mjs save (lines 72 to 74): put mkdir, write and rename in a try, use replaceFile from update.mjs instead of fs.renameSync, and in the catch remove the .new file and throw plainSaveError(e, folder) with status 500, as features/cards.mjs does.

Second person: Repeated with a running bridge on a full 400 KB disk: pc/words and pc/stage-save answer 'ENOSPC: no space left on device, write' and leave my-words.txt.new and talks/<id>.txt.new; cards-save answers 'The disk is full. Free some space, then try again.' As proposed: in bridge/features/speech.mjs saveWords and bridge/features/stage.mjs save, put mkdir, write and rename in a try, use replaceFile, and in the catch remove the .new file and throw plainSaveError(e, folder) with status 500, the way features/cards.mjs does around line 149.

Files: bridge/features/speech.mjs, bridge/features/stage.mjs

## keeping-7 (small): Saving Settings gives up at once when the file is busy, with a system message, and leaves the API key in a second file

Steps: Let another program hold .env so that it cannot be replaced (tried on Linux with a mount over the file; on Windows a virus scanner does this for a moment, not tried there). Save a cloud key.

Happens: saveSettings throws "EBUSY: resource busy or locked, rename '.../.env.new' -> '.../.env'". By the code this reaches the screen as it stands, because EBUSY is not in SAVE_FAILED. The key that was "not saved" stays in .env.new until the next save that works. A full disk leaves an empty .env.new.

Should: It is tried again for a second, as notes, cards and app data already are; if it still fails there is a plain sentence, and the key is in no file.

Proof: saveSettings run directly: afterwards .env held only THINK=1 and .env.new held OPENAI_API_KEY=made-up-key-1234567890. The message on the screen is read from the code (server.mjs lines 179 and 1241), not seen.

Proposed: settings.mjs lines 84 to 87: use replaceFile(temp, file) in a try, and in the catch fs.rmSync(temp, { force: true }) and throw again. Add 'EBUSY' to SAVE_FAILED in server.mjs line 179 and a sentence for it in plainSaveError in lib.mjs ("Another program is using the file. Try again in a moment."). apps.mjs lines 298 and 299 and features/papers.mjs line 114 rename without another try too.

Second person: Repeated on Linux with a mount over .env: saveSettings threw EBUSY at once with the system's message, .env was unchanged and .env.new held OPENAI_API_KEY=made-up-key-1234567890. That the raw message reaches the screen is certain from server.mjs:1241-1242, because EBUSY is not in SAVE_FAILED. Not tried on Windows. bridge/settings.mjs:84-86: put writeFileSync and replaceFile(temp, file) (from ./update.mjs, which imports nothing of the project) in one try; in the catch fs.rmSync(temp, { force: true }) and throw again. Tried: no .env.new is left, and the settings checks pass. Then add EBUSY to SAVE_FAILED (server.mjs:179) and a sentence for it in plainSaveError (lib.mjs); not tried. The same plain renameSync is also in apps.mjs:299 and 328, features/papers.mjs:114, features/stage.mjs:74 and features/speech.mjs:33.

Files: bridge/settings.mjs, bridge/server.mjs, bridge/lib.mjs

## keeping-8 (small): An own app with a damaged about.json can only be deleted, although a sound earlier version lies beside it

Steps: An own glasses app with an earlier version in before/000001. Cut its about.json off. Open the list of apps and call own-apps-undo for it.

Happens: The list says "A damaged app. Its files cannot be read. It can only be deleted." with canUndo false, and undo answers 404 "That app is not here any more." Following that advice deletes the good earlier version and what the app kept.

Should: With a readable earlier version the app can be brought back.

Proof: Replies of the running bridge with a made-up app: {"name":"A damaged app", ..., "canUndo":false, "broken":true} and undo status 404, while before/000001 held a whole about.json and app.js.

Proposed: glassapps/store.mjs: in list(), give a broken app canUndo: versions(id).length > 0 and a sentence that says so. In undo(), take the mark from get(id) in a try and count it as stays: true when that cannot be read (the careful side for cloud models). builder/maker.mjs has to let undo through for a broken app; I did not trace that path.

Second person: Repeated with a made-up app whose about.json was cut off and a whole version in before/000001: the list says "It can only be deleted.", canUndo false, and own-apps-undo answers 404. How the file would get damaged was not shown: CanUEven writes it to a new file and then swaps it in, so this should be rare. Three places, not two; not tried. glassapps/store.mjs: list() gives a broken app canUndo: versions(id).length > 0 and a sentence that says the earlier version can be brought back; undo() reads get(id).stays in a try and takes true when it cannot be read. builder/maker.mjs undo(): read `was` in a try, and only set `undone` when there is one. panel/builder.js: the Undo button stands inside Change, which a broken app does not have (lines 137 and 164), so a broken app with canUndo needs a button of its own in the row.

Files: bridge/glassapps/store.mjs, bridge/builder/maker.mjs

## keeping-9 (small): An app that is a page and whose .json is damaged vanishes from the list and can never be deleted there

Steps: Put apps/00000000000a.html beside a cut-off 00000000000a.json. Open the list of apps.

Happens: GET apps gives an empty list. The page and the request it came from stay on the disk without a word, and nothing in the app can remove them.

Should: It is shown as a damaged app that can be deleted, as the apps for the glasses are.

Proof: GET apps answered [] with both files there. In the same run the damaged glasses app was shown as "A damaged app".

Proposed: apps.mjs list(): when get() throws, return { id, name: 'A damaged app', broken: true, updated: 0 } instead of null; remove(id) already works without reading the file. markUnknown() has to pass over those entries.

Second person: Seen: with 00000000000a.html and a cut-off 00000000000a.json in the folder, GET apps answered [], while the damaged glasses app was listed as 'A damaged app'. More places than reported. bridge/apps.mjs list(): return { id, name: 'A damaged app', broken: true, updated: 0 } when get() throws, and let markUnknown() pass over those, or it writes a new note over the damaged one. bridge/server.mjs appList() (line 576) picks out single fields, so it must pass `broken` on. bridge/panel.js drawApps() must leave out 'Open' for it, because open needs appStore.get() and would answer that the app is not there any more; Delete works as it is, since remove() does not read the file. Not tried.

Files: bridge/apps.mjs

## keeping-10 (small): An update that ran out of disk at its very last step is reported as "not installed, nothing was changed" although the new version is in place

Steps: applyStaged with a waiting version 1.1.0 over 1.0.0, where writing .local/installed.json fails with ENOSPC (made with a stand-in for that one write).

Happens: applyStaged throws. By then package.json and server.mjs are already those of 1.1.0. By its code app/launch.mjs then prints "the downloaded version was not installed: ENOSPC: no space left on device, write. Nothing was changed. CanUEven starts as it was" and carries on with the new files. The next start with room finishes the install properly.

Should: The sentence is true, and the reason is in plain words.

Proof: Output: THROWS ENOSPC; bridge/package.json {"version":"1.1.0"}, server.mjs new; next start { applied: true, version: '1.1.0', from: '1.0.0' }. The printed sentence is read from app/launch.mjs lines 76 to 85, not seen.

Proposed: update.mjs line 468: put writeJson(installed.json) and markFinished() in one try. If it fails, leave the record unfinished and ready.json in place, so that the next start finishes it as it does now, and return { applied: true, version, from }. The launcher starts again after applied: true, so it must not try the same install again in that start (CANUEVEN_UPDATED=1 is already set and can be asked).

Second person: Repeated: applyStaged throws ENOSPC when only installed.json cannot be written, while package.json and server.mjs are already 1.1.0. launch.mjs catches it and by its code prints 'was not installed ... Nothing was changed'. That line was read, not seen. The next start finishes the install. Only bridge/update.mjs line 468 has to change: try { writeJson(installed.json) } catch { return { applied: true, version, from: ready.from }; } before markFinished(), leaving ready.json and the unfinished record in place. Tried: it answers applied: true, and the next start finishes it. launch.mjs needs no change: the copy it starts again has CANUEVEN_UPDATED=1 and skips the install.

Files: bridge/update.mjs, bridge/app/launch.mjs

## keeping-11 (small): README says Settings cannot remove a key, but it can

Steps: Read the table "Your own things" in README.md, line 804, then open Settings with a saved cloud key.

Happens: The table says "By hand: Settings can replace a key, not remove it." The button "Remove this key" exists (panel.html line 639), and README line 524 and docs/security.md line 142 describe it.

Should: The table says that a cloud key is removed with "Remove this key" in Settings, and the rest by hand.

Proof: Read in the files; the button itself was not pressed.

Proposed: README.md line 804: use the wording of docs/security.md line 142.

Second person: README.md:804 says 'Settings can replace a key, not remove it', while panel.html:639 has the button 'Remove this key' and README.md:524 and docs/security.md:142 describe it. The button was not pressed. README.md:804, last cell: 'A cloud key: Settings, **Remove this key**. The rest by hand: delete its line in the file, or the whole file to start afresh'.

Files: README.md
