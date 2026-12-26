# Confirmed faults of round 2 (tested on 7f1efdf5), for: words2. Read only; this branch is never merged.

(2) [matters] 'An hour and ten' is offered as 60 minutes
where: bridge/assistant/frame.mjs, seconds() and lengthMeant(), lines 165 to 188
proof: v1.mjs and v2.mjs with the real server and glasses code. 'I've put the wash on, it's an hour and ten' gives 'set a timer for 60 minutes for wash', and the tap starts 1:00:00. The same for 'an hour and twenty', 'one hour and forty-five', 'two hours and five' (120), and 'one hour forty-five and I want to hear about it' (60). The plain order gives 70 minutes. Right already: 'an hour ten', 'an hour and ten minutes', 'one hour forty-five' at the end of a sentence, and 一个小时二十. 两个小时一刻钟 gets no offer. The wrong number does stand on the card before the tap.
in 6b693315: No. 6b693315 offered nothing for these sentences.
repair: Two small changes in frame.mjs, both tried: read 'hour and NUMBER' at the end of a part of a sentence like 'hour NUMBER', and when the words the model points at hold one length, take that one before the sentence's. Then 70 and 105 minutes are offered, and 'an hour and two people are coming' stays 60. Add these sentences to the check.
worth it: Yes. New in this version, a common way to say a length, and the timer rings 10 to 45 minutes early.

(3) [matters] 'Did you mean ...?' cannot be answered with a spoken 'yes'
where: bridge/glasses/meant.js, about(), line 34; bridge/server.mjs line 2349
proof: 'We're nearly out of candles, by the way' offers 'add candles to my shopping list'. 'Yes please', 'yes' and 'Yes, that's what I meant' each went to the model as a new question holding only those words. The card was gone and nothing was added. When the stand-in replied 'Great, candles are added.', that stood on the glasses without a warning, and 'show my list' said there is no list. 好的, 'no' and 'no thanks' also go to the model. The false claim is my stand-in's; what a real model says is not known. The card does say 'Tap: choose'.
in 6b693315: Yes, the same when a card is shown (run). There the candles sentence got a card only when the model wrote the order itself; the new form shows the card more often.
repair: meant.js passes on the marked line, and the server takes a bare yes as that line. Tried in a copy with one line in each file: all three spoken yeses added candles, and the checks meant, orders and counting pass. Also let a bare no close the card. For a card that asks 'Which one?', keep asking for a tap.
worth it: Yes. A yes is the natural answer to a question on glasses, and it already works for sending or using a line.

(8) [matters] In the afternoon and evening, a freely worded reminder is offered without am or pm, and the tap answers "Nothing set"
where: bridge/assistant/frame.mjs, linesOf (set_reminder); the refusal is in features/timers.mjs, clockAnswer ("which")
proof: Real server and glasses code, clock at 20:xx, form filled in correctly. "The bus goes at seven, don't let me miss it" offers "remind me at 7 about bus". The tap gives "Nothing set. 7 AM or 7 PM? Say it all again with am or pm." Same for 7:15, three o'clock and 七点一刻. At 06:xx all of them work, and "seven in the morning" works at 20:xx. Nothing false is claimed and nothing is lost, but the new feature's one tap is a dead end in the evening, when people set reminders for the morning. Script: rv-work/verdict-half1/s6.mjs.
in 6b693315: Partly. If the model itself writes "remind me at 7 about bus", 6b693315 offers it and ends the same way (run). New is that CanUEven builds that line itself.
repair: Tried, 4 lines in linesOf: when no half of the day was said and the clock step would ask, offer the line with am and/or pm, only for times that can still be set. At 20:xx it offers "remind me at 7 am about bus" and the tap sets 7:00. At 14:xx it offers 7 pm. Weak spot: at 20:xx "three" becomes only "3 am", because 3 pm is over 12 hours away. The row says so, but a better second row would be "tomorrow at 3 pm".
worth it: Yes.

(17) [small] After two unusable replies the new form stays off until a restart, also with another model
where: bridge/server.mjs line 383 (model: llmUrl); FAILS in bridge/assistant/frame.mjs line 30
proof: Two broken replies, then the form is not asked for a third time. Settings changed to made-up/bigger (answered 200); the next question went to made-up/bigger, but again without the form and without an offer. Plain orders do not depend on it.
in 6b693315: No, the form is new. The result is about what 6b693315 did with such a sentence.
repair: Clear the count when settings are saved, or count by address and model name, as the comment in the code says. Not tried.
worth it: Yes, because it is one line. How often a real LM Studio returns broken forms is not known.

(18) [small] A finished to-do is said to be on 'my shopping list'
where: bridge/assistant/frame.mjs line 151 (other)
proof: 'Add trim the hedge and call the bank to my to-do list' makes a list without a title. The later sentence offers 'tick off trim the hedge on my shopping list', and the tap ticks the right line. It is known in part: frame.test.mjs line 145 expects exactly this for a list without a title, while docs/tested.md line 213 says it no longer happens.
in 6b693315: No. There the sentence got an ordinary answer and no offer.
repair: Say 'my list' unless the title says shopping: drop '' from the list of titles in line 151. Tried: 'tick off trim the hedge on my list', and the tap still ticks it. A milk list without a title then also reads 'my list', which is fine. One expected line in frame.test.mjs changes with it.
worth it: Yes, a few characters, and it makes docs/tested.md true.
