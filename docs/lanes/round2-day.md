# Confirmed faults of round 2 (tested on 7f1efdf5), for: day. Read only; this branch is never merged.

(5) [matters] Without an AI, the running timer, the list and what was taken along vanish from the glasses' first screen, and swiping down does nothing
where: bridge/app.html, lost(), line 746, goHome(), and the swipe down at line 1719
proof: j1.mjs, real server without an AI and the real phone page with a stand-in for the Even app. After the pasted card, a tea timer and a list line, each double tap led to only 'Not ready: No AI is chosen yet. Open Home and choose where the answers come from.' Swiping down changed nothing. The timer did ring at 8:10. docs/glasses.md promises the lines and the swipe.
in 6b693315: Yes for timer and list (run). New: things can be taken along there, and Home now says no AI is needed.
repair: Let lost() also hold when only the AI is missing and hearing works. Tried: with the timer running, the first screen shows 'Tea: up at 8:10 AM / With you: 1', and swiping down opens the timer. Two things are still open. It then says 'No connection to the computer', so it needs its own words such as 'No AI is chosen yet'. And right after the card alone, the bare screen still came.
worth it: Yes. Small but not one line: own words in three languages and a check. A person who starts without an AI would think the timer is gone.

(6) [matters] "Undo that" after changing your own app takes back an older list or timer, and the app stays changed
where: bridge/features/talk.mjs (surely runs before builder in features/index.mjs), talk/list.mjs, talk/timer.mjs; bridge/features/builder.mjs gives way to them
proof: Run on the real phone page in Chromium with the real server. First way (list added, then "make the goal 30", "undo that"): "The list is gone again."; the app still shows 0 of 30, and "show my shopping list" says "There is no list yet". Second way (rice timer, "make the goal 80", "I don't like it", tap on "Put it back as it was"): "Back as it was."; the app still shows 80, and "No timer is running." Third way (Copilot stand-in, card "Send to GitHub and OpenAI for Water Glass?", "undo that"): "Back as it was." and the running tea timer is gone. Scripts: rv-work/verdict-half1/am/c1.mjs and f4.mjs. It only happens when a list or timer was changed shortly before.
in 6b693315: Yes. The first and second way were run on 6b693315 with the same result. The third was not run there.
repair: Tried in my own copy, about 5 lines: takeback.mjs remembers that the last order was the builder's, also when it returned no tool. While that is fresh, the early list/timer rule (surely) leaves "undo" alone, and builder takes it when canUndo is true. The first and second way are then right: goal back to 50, list and timer kept. The test files takeback-list, builder, hears and did pass with it. The diff is rv-work/verdict-half1/trial.diff. The third way (card still waiting) needs one more line: "undo" on that card closes it.
worth it: Yes. A list or running timer is lost while the answer sounds right, and one way there is a button the app offers itself.

(11) [matters] After one sentence with two orders, "undo that" says "Nothing was changed just now" although both were done
where: bridge/features/takeback.mjs, the branch beginning `if (did && ['timer', 'list'].includes(shown) ...`
proof: With a list changed before: "add two beans to bean jar and set a timer for ten minutes" shows the card with "Up: take back". "Undo that" answers "Nothing was changed just now.", and the timer runs on. Same with "I just watered the plants and set a timer for ten minutes". A timer and a list line in one sentence are taken back rightly. Run with the real server and glasses code, script rv-work/verdict-half1/am/d4.mjs. The phone page was not run again for this one.
in 6b693315: Yes, the same answers on 6b693315.
repair: Tried, one condition: add `ctx.about?.kind !== 'did'` to that branch, so that the result card takes itself back. All four cases then say "Taken back.", and the test files takeback-list, builder, hears and did pass.
worth it: Yes. One condition, in the same place as the undo repair for apps.
