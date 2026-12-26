# Confirmed faults of round 2 (tested on 7f1efdf5), for: left. Read only; this branch is never merged.

(13) [small] A timer started on Home rings out of sight when the AI becomes ready meanwhile
where: Home, at the change from 'Try it now' to 'Connect your glasses'; bridge/panel/look.js line 234
proof: n1.mjs: typed 'set a timer for 1 minute' on Home without an AI, then started the stand-in for LM Studio. Within 12 s Home read 'Connect your glasses' and the display was gone. After the minute, Home still showed 'Timer 1:00. Rings at 6:24 AM.' and no visible 'Time's up'. Picture shots/n1-new.png. While no AI is ready, the ring is seen on Home as it should be.
in 6b693315: Not this way: there a typed timer moves the person to Try it. By the code, a timer that rings while another screen is open gives only the small mark in the menu there too.
repair: When a timer rings and the display is not in sight, put 'Time's up: ...' in the chat line. Not tried.
worth it: Not by itself. It needs an AI to become ready in the few minutes a trial timer runs. Do it only if the chat line is being changed anyway.

(16) [small] Right after Work IQ goes off, 'Ask again to send this there' is on the glasses for an instant only
where: bridge/app.html, leaveWorkIq(), line 1572
proof: Work IQ (stand-in) on, switched to ChatGPT, asked from the phone page 0.3 s later. The message was drawn at 339 ms and replaced by 'Cloud AI ready. Tap to talk.' at 348 ms. Nothing was sent to OpenAI.
in 6b693315: Yes, the same (334 ms, then 342 ms).
repair: In leaveWorkIq(), do not go to the first screen while that refusal is being shown. Not tried.
worth it: No, not now. It needs a question within about three seconds of a rare change on the computer. Nothing leaks, and asking again works.

(19) [small] After a tap in a changed app, 'undo that' is refused without the words that would work
where: bridge/features/takeback.mjs line 87; the undo words in bridge/features/builder.mjs
proof: u1.mjs: goal changed to 30, one tap, then 'undo that' and 'undo the change' gave 'A tap in an app cannot be taken back by voice.' 'Undo the last change to the app' was not understood and got an ordinary answer from the model; I did not get the tester's card that offers a new build. 'Undo the last change to push-ups' did work. The refusal itself is deliberate and has its own check.
in 6b693315: Yes, word for word the same (run).
repair: Add to the refusal: 'To undo the change, say: undo the change to NAME', when an app of one's own was changed shortly before. Not tried.
worth it: Only along with other work on these words. The refusal is honest and nothing is lost.

(24) [small] Talk about other people lengthens the running timer or starts a new one, without the new "was that for the glasses?" question
where: bridge/assistant/frame.mjs, chatty (asks only when a sentence has more than one part between commas)
proof: With a 15-minute pasta timer: 他再过十分钟就到, 你再睡十分钟吧, 再等我五分钟就好 and "Give him another five minutes" lengthen it at once, and the model is not asked. With a comma (他再过十分钟就到，你准备一下) the model is asked and a card comes. With no timer, "Give me five minutes, and I'll be with you", "Just five more minutes Mum" and 给我十分钟我马上下来 start one. Rated lower than reported: the glasses hear only while the person holds or taps to talk, the answer says "5 minutes more.", and 撤销 right after brings the pasta timer back to 15 minutes (run). Script: rv-work/verdict-half1/s7.mjs.
in 6b693315: Yes, the same. 6b693315 did it with the comma too, so the new version is already better.
repair: In chatty, also ask when no timer is named and the sentence speaks of a person (him, he, her, you, 他, 她, 你). Not tried. Leave "me" and 我 out, or "give me five more minutes" waits for the model. Plain "add five minutes" must stay instant.
worth it: Only if this file is touched anyway. Not a reason to hold the release.

(26) [small] 意面还硬着呢，再来两分钟 starts a second timer instead of lengthening the pasta timer
where: bridge/talk/timer.mjs, the Chinese rules for more time
proof: With 意面 at 15:00, alone or beside 茶, a new 2:00 timer without a name starts and 意面 stays at 15:00. 意面再来两分钟, 再来两分钟 and 意面还硬着呢，再加两分钟 lengthen when 意面 is the only timer, so only 再来 after a comma fails there. With two timers, 意面还硬着呢，再加两分钟 lengthens 茶, although 意面 is named. That is the more misleading one, and docs/known-faults.md already lists its kind. Script: rv-work/verdict-half1/s7.mjs.
in 6b693315: Yes, the same in both cases.
repair: When a running timer is named in the first half, let 再来 or 再加 with a length belong to it. Not tried.
worth it: Only if the Chinese timer rules are touched anyway. The new timer is in plain sight. Otherwise add a line to the known faults.

(27) [small] After a change of service, "make the numbers bigger" is offered for a different app than the one just changed
where: bridge/features/builder.mjs (the app last shaped is forgotten when the service changes)
proof: With "Made By lm" opened, then Seal Wave changed by Claude and "Seal Wave is changed." on the display: after switching to Copilot the card asks "Send to GitHub and OpenAI for Made By lm?". Switching to ChatGPT does the same. Without the switch the sentence goes to Seal Wave. When Seal Wave was opened with a tap after its change, the card names Seal Wave rightly also after the switch. So it needs another app opened before, the change not opened, and a change of service in between. Script: rv-work/verdict-half1/ai/near2.txt.
in 6b693315: Yes, seen on 6b693315 with Claude to ChatGPT.
repair: Keep which app was shaped last when the service changes, and drop only the yes to the company.
worth it: No. Very rare, the card names the app, nothing is sent before the tap, and it can be undone.

(32) [small] In the computer's picture of a card, the touches line is out of line with the rest
where: bridge/panel/picture.js, paintOn (at: [6, 271])
proof: Measured on the card's canvas: the words above start at about x = 17, the line "Hold: talk   Double tap: back" at 7.5. On the glasses and on the phone everything starts at 16 to 18. At the size on Home that is about 4 px, visible only if you look for it.
in 6b693315: The function with x = 6 is the same in 6b693315. The cards that show it are new.
repair: x = 16 and room WIDTH - 32, as in glasses/phone.js. Then look at the app previews that use the same function.
worth it: Only together with the other changes to these pictures. Hardly anybody would notice.

(33) [small] In Chinese at 390 wide, the save bar in Settings breaks apart
where: Settings, bar with 撤回 and 保存, GitHub Copilot chosen while GitHub's program is missing
proof: Seen in rv-work/verdict-half1/eye/shots/e-zh-bar-copilot.png: 撤回 stands at the right of the first line and 保存 alone at the left of the second. With ChatGPT chosen 保存 stands at the right as it should. Both buttons work. This is the computer's page in a window as narrow as a phone, in one language and one state.
in 6b693315: No for this case: Copilot and its long sentence are new.
repair: Put the two buttons in one group that does not wrap.
worth it: No, unless the bar is touched anyway.

(34) [small] The offered sentence moves away under the pointer: a second press in the same place adds a minute
where: Home without an AI, bridge/panel/try-first.js and the row Tap / Swipe up / Swipe down / Double tap
proof: 1200 wide, first visit: the button goes from y 516 to y 576 after the press, and "Swipe up" is then under the pointer. A second press 1.5 s later turns 10:00 into 11:00. The display shows the new time at once, and nothing is lost. Script: rv-work/verdict-half1/h1.mjs.
in 6b693315: No, new: 6b693315 has no display on Home.
repair: Keep the room for the gesture row free from the start, or put it under the three sentences.
worth it: No. Harmless, and it takes a second press that few people make.
