# Confirmed faults of round 2 (tested on 7f1efdf5), for: try-first. Read only; this branch is never merged.

(1) [matters] Own words on Home: 'This conversation' opens and hides the glasses' display (merged: newcomer 1 and eye 1)
where: bridge/panel/chat.js, tooLong(), line 557
proof: Real server without an AI, real page, h1.mjs, widths 1200 and 390. The display was hidden and the heading became 'This conversation' for: 'remind me to call mum at 9', 'remind me at eleven to send the report', Open Time Plan, Home By, Next Meeting, Day Board, Work Time, Spin It, and a list with five things. It stayed for 'timer 5 min', Focus Tree and a list with one thing. The right picture was drawn underneath each time. Pictures: rv-work/verdict-six-a/shots/h1-new-1200-remind_me.png and m2.png (today beside repaired).
in 6b693315: Partly. The same rule hides the display on Try it in 6b693315 (run). Home as the place to try things is new, so it now hits a newcomer's first own sentence.
repair: One condition in tooLong(): also return when `trying() && line.tool`. Tried in a copy: reminder, Time Plan and the five-item list stay on Home with the display in sight at both widths. The checks chat-screen, first-screen, try-first and chat still pass. Limit it to about eight lines: with a 12-item list the chat then covers much of the display at 1200 wide. Try it can have the same with inSight(); I did not try that.
worth it: Yes. One line, and it is the first minute of a person without glasses.

(9) [matters] "No" to "Delete this app?" says "Nothing was done", but the question stays and the next Tap deletes the app
where: bridge/chat/engine.mjs, smallTalk ('notDone'), together with the display on Home and Try it, while no AI is chosen
proof: Run on Home and on Try it. After "delete push-ups" and "no" the line says "All right. Nothing was done." and the display still asks "Delete this app? ... Tap: delete". It also stands after "what can you do?". Tap gives "Push-Ups" is deleted. Same with 不要 ("好的，什么都没有做。"). "Double tap" does work: "Push-Ups" stays. Softening: the display still says "Tap: delete" when Tap is pressed. By the code this answer is given only while no AI is chosen. Script: rv-work/verdict-half1/h1.mjs and h2.mjs.
in 6b693315: Partly. In 6b693315 the question also outlived a typed "no", but the answer was unrelated help text and the page moved to Home. The false "Nothing was done" is new.
repair: When the chat answers with notDone and the display on the page holds a question, close it as a double tap does. Not tried. If that is not easy, answer "Double tap to keep it" in that case.
worth it: Yes, small. It is on the first screen a new person tries, and the loss is final.

(12) [small] The words under a typed reminder: '.,' in the middle, and a switch that is not called that (merged: newcomer 2 and the second half of eye 1)
where: bridge/chat/assistant.mjs line 12 (oneLine); bridge/features/reminders.mjs line 500 (PAGE)
proof: Seen in every run: 'Runs while this page is open., To keep it when the page closes, open My things and switch keeping things on.' Chinese: '页面打开时才会计时。，想在页面关闭后也保留'. My things as printed has the row 'Notes / Things you ask it to remember / Off' and nothing called 'keeping things'. The display says 'Works while CanUEven is open on the phone.' although the sentence was typed on the computer.
in 6b693315: Yes, the same words in both languages (run).
repair: In oneLine, join with a space after a full stop, and with nothing in Chinese. Tried: 'Runs while this page is open. To keep it ...'. In PAGE write 'open My things, Notes, and switch notes on', and the same in Chinese. Leave the phone line on the display as it is.
worth it: Yes, words only, together with the first one.

(29) [small] "That needs an AI, and none is chosen yet" stays under a timer that is running
where: bridge/panel.js, needsAi and #home-why
proof: No AI. "Why is the sky blue?", then the button "Set a timer for ten minutes": the display shows Timer 10:00 and the line under it still says "That needs an AI, and none is chosen yet. Choose one here. The sentences above work without." It also stays after a typed "set a tea timer for five minutes", and after going to Settings and back. Script: rv-work/verdict-half1/h2.mjs, picture shots/h1-stale.png.
in 6b693315: No, new: 6b693315 has no such Home.
repair: Set needsAi = false and redraw where a sentence worked without an AI: the two places that call tryFirst.worked().
worth it: Yes. One or two lines, on the first screen a new person sees.

(23) [small] The three sentences on Home are not aligned the same way when one wraps
where: bridge/panel.html line 319, #home-sentences .btn
proof: At 390 wide, 'Make me an app that counts my push-ups' wraps and starts at the left (36), while the sentences above and below it stand centred (93 to 297 and 70 to 320). At 1200 wide all three wrap and are all on the left, so nothing looks off there.
in 6b693315: No, the sentences on Home are new.
repair: text-align: center on that rule. Tried: all three are centred at both widths.
worth it: Yes, one property, but only for looks.
