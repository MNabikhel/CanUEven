# The assistant: second review, by six new reviewers (2026-12-23, on 13ad2eb5)

Each fault was repeated by a second agent. Some may already be gone in later versions: repeat the steps first.

## Old fault that is still there: 2. 'What did I promise Priya, and when do I see her next?' answers 'Calendar found nothing', although the meeting is there

With the sample calendar and a promise for Priya kept, the sentence still returns the promise and then 'Calendar found nothing.', and so does the Chinese form ('日历 没有找到内容'). 'When do I see Priya next' alone finds 'Coffee with Priya'. 'When do I see Priya next and what did I promise her' returns only the stand-in model's 'Four.'. 'her' is still searched as a name, because byService takes the part before the THEM replacement in waysOf() is reached.

## 1. 'Put X on my to-do list and set a timer' goes to the local shopping list instead of the connected to-do list, also when that list is switched off (a lot)

- Steps: Real bridge with the stand-in model. Connect the made-up Sample. From the phone say 'put bread on my to-do list and set a timer for five minutes'. Also try 'set a timer for five minutes and put bread on my to-do list', or 'put bread on my to-do list and give me ten minutes'. Then switch Sample off under 'What the assistant may use' and repeat.
- Happened: Every time the card says 'Checklists: bread / Timers: Timer 5:00', and the page is told to add 'bread' to a local list. This happens with Sample on and with Sample off, and nothing mentions the switch. 'put bread on my to-do list' said alone offers 'Do this?' for Sample when it is on, and answers 'Switched off for the assistant: Sample' when it is off. The 'add bread to my to-do list' wording behaves correctly in the two-part order.
- Expected: Same as for the order alone: ask before adding to Sample's to-do list, or say Sample is switched off. The item should not land in a different list from the one named.
- Where: bridge/assistant: the own-list phrase for 'put ... on my ... list' takes the part when it is in a two-part order (own.mjs byRule; services.mjs oneStep with todoRequest does not claim the 'put' wording)
- Seen again: Reproduced on a copy of 13ad2eb5 with the real bridge, the stand-in model, the made-up Sample and phone requests carrying x-tools. With Sample on, 'put bread on my to-do list' and 'add bread...' alone answer 'Do this? Sample: Add to the to-do list'. 'put bread on my to-do list and set a timer for five minutes', the reversed order, and '... and give me ten minutes' answer 'Checklists: bread / Timers: ...' with tool.also {kind:list,do:add,items:[bread]} and next:[]. After POST pc/assistant-may service:example off, the single order says 'Switched off for the assistant: Sample', but all three two-part 'put' sentences still add bread to the local list and never mention the switch. The 'add bread to my to-do list and set a timer' form behaves correctly both on (Sample offer in next) and off (switched-off line).
- Smallest repair: In a several-part order, let a part that todoRequest() recognises (it already matches add|put) be claimed by the connected or switched-off to-do list (byService/oneStep) before the own-list rule for 'put ... on my ... list' takes it.

## 2. 'Stick bread on my to-do list and give me ten minutes' starts the timer and drops the bread without a word (a lot)

- Steps: Real bridge, from the phone, with or without the Sample to-do list connected: say 'stick bread on my todo list and give me ten minutes'.
- Happened: The reply is only 'Timer 10:00 (Opens on the glasses.)'. No list gets bread, there is no 'Not done' line, and Sample is not offered or named. With 'shopping list' instead of 'todo list' both parts are done.
- Expected: Either both parts are done, or the card says the bread part was not done.
- Where: A single-order feature takes the whole sentence (timer), which the assistant's several-orders path did not claim (bridge/assistant/index.mjs planEarly/partly; features order in features/index.mjs). The exact taker was not traced.
- Seen again: Reproduced both with Sample connected and with no service: 'stick bread on my todo list and give me ten minutes' (also 'to-do') replies only 'Timer 10:00 (Opens on the glasses.)' with a timer tool, no list line and no 'Not done'. With 'shopping list' both parts are done. Traced the taker: the 'talk' feature (index 25 in FEATURES) matches the whole sentence and hands it to basics' timer. Related: 'stick bread on my todo list' alone, or with 'and set a timer for five minutes', gets only the model's 'Four.'.
- Smallest repair: Make the assistant claim the sentence when ways() splits it into an understood part and a list order it cannot place, and say that part as 'Not done' (e.g. add stick|throw|jot|note|write to CANNOT in assistant/index.mjs), or better let todoRequest accept the same verbs as the own-list phrase (add|put|write|note|jot|stick|throw). This stops 'talk' from keeping only the timer.

## 3. A question followed by 'and add / and set ...' still carries out the second half (a lot)

- Steps: Say or type any of: 'Why did you set a timer for ten minutes and add milk to my list?', 'How do I set a timer for ten minutes and add milk to my list?', 'Did you set the timer and add the milk to my list?', 'Did you add milk to my list and set a timer for ten minutes?', 'Does it make sense to add milk to my list and set a timer for ten minutes?', 'Tell me whether I should add milk to my list and set a timer for ten minutes', '为什么要计时十分钟然后把牛奶加到清单', '怎么计时十分钟然后把牛奶加到清单'. Tried through featureFor and the feature's run, with stand-ins.
- Happened: The order-and-question path does the second half: it replies '+ milk' or starts 'Timer 10:00', and sends only the first half to the model. 'How do I ...' and 'Why did you ...' add milk. At 663f92f each English sentence only went to the model, so the lane introduced this. (At 663f92f the Chinese ones wrote the whole sentence as a list item.)
- Expected: A question changes nothing and gets an answer.
- Where: bridge/talk/two.mjs orderAndQuestion, which cuts the sentence after 'and' / 然后. bridge/assistant/whole.mjs onlyAsks covers only Should/Do I/Would-type openings (ADVICE, ZH_ADVICE), not why/how/did/does it make sense/whether/为什么/怎么.
- Seen again: Ran all 8 sentences through a real bridge with a stand-in model (copy of 13ad2eb5). The Why, How do I and Did you set sentences replied '+ milk' and sent only the first half to the model. 'Did you add...', 'Does it make sense...' and 'Tell me whether I should...' replied 'Timer 10:00'. Both 为什么/怎么 sentences replied '+ 牛奶'. The computer chat and a spoken question behave the same. At 663f92f the six English sentences went whole to the model with no change, and the two Chinese ones became list items.
- Smallest repair: In two.mjs, do not split when the first piece is itself a question about doing (why, how do I, did you, does it make sense, whether I should, 为什么, 怎么). Equivalently, extend onlyAsks/ADVICE/ZH_ADVICE to those openings and check it before orderAndQuestion.

## 4. Chinese polite orders put 'you', 'I need you' and the like on the list or into the timer's name (a lot)

- Steps: Say: '请你把牛奶加到清单'; '我需要你把牛奶加到清单'; '麻烦你把牛奶加到清单然后计时十分钟'; '我想让你把牛奶加到清单'; '请你帮我计时十分钟'; '我需要你帮我计时十分钟'.
- Happened: The list gets the item '你把牛奶', '我需要你把牛奶' or '让你把牛奶' instead of 牛奶. The timers are named '你帮我' or '我需要你帮我', and '麻烦你计时十分钟，再把牛奶加到清单' names the timer '你'. The same happens at 663f92f.
- Expected: 牛奶 on the list and an unnamed 10:00 timer, as for '帮我把牛奶加到清单然后计时十分钟'.
- Where: The Chinese list-add and timer-label rules (bridge/talk/list.mjs, bridge/talk/timer.mjs): 请你 / 麻烦你 / 我需要你 / 我想让你 are not stripped.
- Seen again: Saw list items 你把牛奶, 我需要你把牛奶 and 让你把牛奶, and timers labelled 你帮我 and 我需要你帮我. 麻烦你计时十分钟，再把牛奶加到清单 started a timer labelled 你, and 麻烦你把牛奶加到清单然后计时十分钟 listed 你把牛奶. The control 帮我把牛奶加到清单然后计时十分钟 gave 牛奶 and an unnamed timer. The single-order cases are identical at 663f92f.
- Smallest repair: Strip leading 请你, 麻烦你, 我需要你, 我想让你 (and a following 帮我) before the Chinese list and timer-label rules.

## 5. A second timer said without the word 'timer' is silently dropped (a lot)

- Steps: Say: 'Set a timer for the pasta for ten minutes and the eggs for six'; 'Ten minutes on the pasta, six on the eggs'; 'Start a ten minute timer for the pasta and another for five'.
- Happened: Only 'Timer 10:00, pasta' starts. The rest ('the eggs for six') is sent to the model as if it were a question, with no egg timer and no 'Not done'. At 663f92f the first and third did not start a single timer this way: the first and second only went to the model, and the third made one timer with an odd name.
- Expected: Two timers, or 'Not done: ...' for the second.
- Where: bridge/talk/two.mjs orderAndQuestion treats the second length as an ordinary question. The several-timers rule in bridge/talk/timer.mjs does not know these forms. 'Set a timer for ten minutes for the pasta and another one for six minutes for the eggs' starts nothing (it does say so).
- Seen again: All three sentences gave only 'Timer 10:00, pasta', with no 'Not done', typed on phone or computer and spoken. One correction to the finding: the rest is not sent to the model either (0 model calls), so it vanishes entirely. The fourth form ('...and another one for six minutes for the eggs') replied 'I could not work that out... Nothing was changed.' At 663f92f the first two went to the model, and the third made one timer named 'pasta and another for five'.
- Smallest repair: Teach the several-timers rule the 'N on the X', 'X for N' and 'another for N' second parts. Failing that, reply 'Not done: <rest>' when a second length is left over.

## 6. Chinese: a reminder for yesterday plus a list order puts two junk lines on the list, sets no reminder and does not say so (a lot)

- Steps: Real bridge, stand-in model, x-tools header. Send ask-text '昨天提醒我给小明打电话，然后把牛奶加到清单' (remind me yesterday to call Xiaoming, then add milk to the list). Same without 然后. The same happens in the computer chat.
- Happened: The list gets two items, '昨天提醒我给小明打电话' and '然后把牛奶' (without 然后: '把牛奶'). The display shows them as a checklist. No reminder is set, nothing says so, and 'milk' is not on the list as its own item.
- Expected: As in English: milk is added, then '什么时候？...' and '没有做：提醒我给小明打电话'.
- Where: The whole sentence falls to the list feature (features/basics.mjs). The split in assistant/index.mjs partly() does not take the 昨天提醒 part (CANNOT only allows ^提醒).
- Seen again: Ran the real bridge with a stand-in model. ask-text (x-tools:1) '昨天提醒我给小明打电话，然后把牛奶加到清单' answered '- 昨天提醒我给小明打电话\n- 然后把牛奶', tool list add with those two items, and nothing about a reminder. Without 然后 the items were '昨天提醒我给小明打电话' and '把牛奶'. chat/say gave the same list add. The English sentence added milk and said 'When?...' and 'Not done: remind me yesterday to call Sam.'
- Smallest repair: In assistant/index.mjs, let partly()/CANNOT accept a leading day word before 提醒 (e.g. ^(?:昨天|前天)?提醒), and use the same pattern in the /^提醒/ test that adds say.when, so the whole sentence does not fall to the list feature.

## 7. Chinese: a reminder for yesterday beside a timer is dropped without a word (a lot)

- Steps: Send ask-text '昨天提醒我给小明打电话，然后计时两分钟', or in the other order '计时两分钟，然后昨天提醒我给小明打电话'. Glasses path and computer chat. Also '昨天提醒我给小明打电话' alone.
- Happened: The reply is only '计时 2:00' and the timer starts; the reminder is not mentioned at all, so the person can think both were done. Said alone, the sentence gets only the stand-in model's 'Done, I did that for you.' with no '什么都没有做' or '什么时候？' line.
- Expected: '什么时候？例如：三点提醒我打电话回家。' and '没有做：提醒我给小明打电话', as the English sentence does.
- Where: Timer feature takes the whole Chinese sentence. assistant/index.mjs partly() (the /^提醒|remind\b/ check does not allow a leading 昨天) and assistant/nothing.mjs.
- Seen again: ask-text '昨天提醒我给小明打电话，然后计时两分钟' and the reverse order both replied only '计时 2:00' with a timer start, and the chat did the same. Said alone it got only 'Done, I did that for you.' with no warning line, on both the glasses path and in the chat. The variant '提醒我昨天给小明打电话，然后计时两分钟' did report 没有做, so only the leading 昨天 form fails.
- Smallest repair: Same day-word allowance before 提醒 in partly(). Also allow it in LEAD_ZH or ORDER_ZH in assistant/nothing.mjs, so the sentence said alone gets the '什么都没有设置' line.

## 8. A promise with 'and send/email/order ...' in it is cut in two: the second half is refused as 'Not done' and the day is lost (a lot)

- Steps: Start the bridge with the stand-in model. Send ask-text with the X-Tools header: 'I promised Priya to call the bank and send her the slides by Friday'. Also tried: 'I promised Priya to check the figures and email them by Friday', 'I promised Priya to tidy up and order a cake by Friday', and 'I promised Sam to stop the timer and clear my list'.
- Happened: The reply is 'Promises: Kept. / Call the bank (Priya) / no day / Not done: send her the slides by Friday.' Half of the promise is not kept, the kept half has no date, and the card treats the person's own words as an order that was refused. The same sentence on the current /home/user/CanUEven checkout (without this lane) keeps 'Call the bank and send Priya the slides, Fri 25 Dec, in 2 days'.
- Expected: The whole sentence is one promise for the Promises app, with its day, as it is without the assistant.
- Where: bridge/assistant/index.mjs partly(): TAKES_REST does not cover 'I promised ...' or other app sentences whose words run on, so CANNOT claims the part after 'and'
- Seen again: Reproduced through the real bridge (server.mjs, stand-in model, ask-text with X-Tools: 1) on a copy of 13ad2eb5. 'I promised Priya to call the bank and send her the slides by Friday' replied 'Promises: Kept. / Call the bank (Priya) / no day / Not done: send her the slides by Friday.', and asking 'What did I promise?' afterwards showed only 'Call the bank (Priya), no day'. The 'email them', 'order a cake' and 'stop the timer and clear my list' sentences behaved the same way. On a copy of /home/user/CanUEven HEAD (7ed87924) all four were kept whole, with 'Fri 25 Dec, in 2 days' for the Friday ones. Control: '... and water the plants by Friday' is kept whole on the lane. Cause: assistant/index.mjs partly(), where TAKES_REST does not include 'promised'.
- Smallest repair: In bridge/assistant/index.mjs add promised? (and probably 答应|答應, which I did not test) to TAKES_REST. I tried adding 'promised?' in my copy: all four English sentences were then kept whole with their day, as on base. A wider fix for other app sentences whose words run on is not covered by this and was not checked.

## 9. A Chinese why or how question is written onto the list (somewhat)

- Steps: Say '为什么要把牛奶加到清单' or '怎么把牛奶加到清单' (why / how put milk on the list).
- Happened: A list item '为什么要把牛奶' or '怎么把牛奶' is added. The same happens at 663f92f.
- Expected: Nothing changes and the question is answered.
- Where: The Chinese list-add rule (bridge/talk/list.mjs): it has no check for 为什么 / 怎么 openings.
- Seen again: 为什么要把牛奶加到清单 added the item 为什么要把牛奶, and 怎么把牛奶加到清单 added 怎么把牛奶, with no model call. The result is the same at 663f92f, so it predates the lane.
- Smallest repair: Have the Chinese list-add rule reject sentences opening with 为什么, 为何, 怎么 or 怎样.

## 10. 'Can you please go ahead and add milk to my list' does nothing and does not say so (somewhat)

- Steps: Say 'Can you please go ahead and add milk to my list', or the same followed by 'and set a timer for ten minutes'. Also 'Would you mind adding milk to my list?'.
- Happened: The sentence goes to the model only and no 'nothing was done' note is added, so the model's answer can sound as if it was done. 'Can you go ahead and set a timer for ten minutes' does work.
- Expected: The order is carried out, or the reply says that nothing was done.
- Where: The list rules (bridge/talk/list.mjs, bridge/assistant/own.mjs) do not accept 'go ahead and' or 'would you mind adding', and bridge/assistant/nothing.mjs adds no note for them.
- Seen again: 'Would you mind adding milk to my list?' went straight to the model, and with a model answering 'Done, I added milk.' that was shown with no note and nothing was added. For the two 'go ahead and' sentences the assistant first asks the model to pick a tool. When it answered NONE, the reply was 'Done, I added milk.' with no note. When it answered unusable text, the reply was 'I could not work that out... Nothing was changed.' So for those two the finding holds only if the model declines to pick; a real model may carry them out (not tried). 'Can you go ahead and set a timer' works.
- Smallest repair: Accept 'go ahead and' and 'would you mind adding' in the list rules' polite openings, or at least make nothing.mjs add its note for them.

## 11. Computer chat: an order nobody takes shows the model's 'done' with no 'Nothing was done' line (somewhat)

- Steps: Stand-in model that answers 'Done, I did that for you.' In the computer chat (POST chat/say) type 'turn off the lights', 'order a pizza', 'add milk to my list and undo that', or '关掉客厅的灯'. Compare with the same sentence sent as ask-text.
- Happened: The chat shows only 'Done, I did that for you.'. The same sentence on the glasses path gets 'Nothing was done. This is only an answer.' above it.
- Expected: The same warning line in the chat. The lane doc says an order that no feature took gets that line above the model's answer.
- Where: server.mjs adds nothingDone(text) only in the ask-text/ask-audio route. chatAsk (server.mjs) and chat/engine.mjs's ordinary-question path never call it.
- Seen again: POST chat/say for 'turn off the lights', 'order a pizza', 'add milk to my list and undo that' and '关掉客厅的灯' each returned a line with text only 'Done, I did that for you.'. ask-text for the same sentences put 'Nothing was done. This is only an answer.' (or 什么都没有做) above it. A grep of panel/, panel.js and chat/ finds no nothingDone or equivalent line added on the screen side.
- Smallest repair: In server.mjs chatAsk, prefix nothingDone(text), passed through the chosen script, to got.reply when it is non-empty (an English screen gets the English line).

## 12. Computer chat: a refused or expired 'Do this' says it may have been done elsewhere, to check 'in the service', and drops the reason (somewhat)

- Steps: In the computer chat, type 'take email off my plan'. Wait more than 3 minutes, or change the plan from the phone. Then press 'Do this'.
- Happened: Found by reading the code, not tried in a browser. connect-yes answers {ok:false} with a reason ('has changed since. Say it again' or the too-late text). panel/chat-page.js keeps only the true/false, and panel/chat.js:310 shows 'That may not have been done. Check in the service before you try it again.' Nothing was done, and there is no service: it is the person's own plan.
- Expected: The chat shows the computer's own reason, as the glasses card does ('Not done. ... Time Plan has changed since. Say it again.').
- Where: bridge/panel/chat-page.js confirm; bridge/panel/chat.js yes(), line 310; bridge/panel/chat-words.js unsure
- Seen again: Seen in Chromium against a running bridge with a stand-in model. The finding's steps need one change: a lone 'take email off my plan' gets no 'Do this' button in the chat; it opens the Try it screen with 'Tap: do it'. So I typed 'take email off my plan and add reading for 10 minutes to my plan', then 'add tea for 5 minutes to my plan', opened Earlier and pressed 'Do this'. The chat showed 'Time Plan: This takes something away' / 'That may not have been done. Check in the service before you try it again.' The computer's reason ('has changed since. Say it again') was not shown, and no service is involved. The expired case was not tried; it returns ok:false down the same path in panel/chat.js yes().
- Smallest repair: Have confirm() in panel/chat-page.js return the whole answer (ok, en, zh) and have yes() in panel/chat.js show the en/zh reason when there is one. Keep 'unsure' only for a request that failed with no answer.

## 13. Add then remove in one sentence: after the tap, the addition can no longer be taken back (somewhat)

- Steps: Plan holds Email and Walk. Say 'add reading for 10 minutes to my plan and take email off my plan'. Tap yes on the removal. Then take back.
- Happened: The tap works (Walk, Reading). Take back answers {ok:false} ('That can not be taken back any more') although nothing else changed the plan, and Reading stays. Said the other way round (removal first), take back does remove Reading.
- Expected: The addition can be taken back in either order. Otherwise the card stops offering 'Up: take back' and says why.
- Where: bridge/assistant/run.mjs tapped(): the first r.commit() path sets x.buried on all live writes; bridge/assistant/index.mjs undo()
- Seen again: Function calls with the plan Email, Walk. 'add reading for 10 minutes to my plan and take email off my plan', tap gave {ok:true} and Walk, Reading; take back gave {ok:false} and Reading stayed, with no other change in between. With the removal said first, take back gave {ok:true} and left Walk.
- Smallest repair: In run.mjs tapped(), when r.commit() succeeds directly on top of writes of the same sentence, do not leave the earlier additions buried. For example, always use the lift-off, remove, write-again path when there are live writes with an undo, whichever order they were said in.

## 14. 'Give me five minutes' starts a timer named 'give me' (somewhat)

- Steps: ask-text with the X-Tools header: 'give me five minutes'. Also 'What is the capital of France and give me five minutes'.
- Happened: The reply and tool are 'Timer 5:00 / give me' with label 'give me', so the glasses show a timer called 'give me'. Without this lane the same words are an ordinary question and no timer starts.
- Expected: 'Timer 5:00' with no name. assistant/own.mjs byRule on its own gives an empty label for these words, but what the bridge does with them does not.
- Where: The bridge's handling of 'give me N minutes' (ask-text); compare assistant/own.mjs phrases 'give me {number} minutes'. I did not find which feature adds the label.
- Seen again: Reproduced on the lane: 'give me five minutes' replied 'Timer 5:00 / give me' with tool {kind:'timer', seconds:300, label:'give me'}. 'give me ten minutes' did the same, 'Give me five minutes.' gave label 'Give me', and the two-part sentence replied 'Timer 5:00 / give me' followed by 'Paris.'. 'set a timer for five minutes' and 'five minutes' gave an empty label. On a copy of /home/user/CanUEven HEAD these words started no timer and got the model's answer. Source found: not assistant/ but the joined talk code, bridge/talk/timer.mjs. The LABELS pattern ^NAME ~$ takes 'give me' as the name, and NOT_A_LABEL only rejects single words such as 'give' or 'me'. featureFor shows the rewritten order 'Set a timer for 5 minutes for give me'.
- Smallest repair: In bridge/talk/timer.mjs add (?:give|gimme)(?: me| us)? to the NOT_A_LABEL alternatives. I tried this in my copy: every 'give me N minutes' sentence then started an unnamed timer.

## 15. A focus session asked for with another order is missing from the result card (somewhat)

- Steps: With the real glasses page in Even's simulator, say "Start focusing and add pepper to my list" (in Chinese: "开始专注，再加盐到清单"). Look at the card, and double tap before 3 seconds are over.
- Happened: The card shows one big tick, "On your list: pepper" / "清单加上了：盐", with "Tap: open   Up: take back". Focus is not mentioned, and "open" does not say what would open. Left alone, the focus screen appears by itself after about 3 s. After a double tap, the home screen shows no focus session: it never started, and nothing said so.
- Expected: A second line such as "Focus session: starts next" (as the to-do that waits for a tap is now named), and "Not done" or a start if the card is closed.
- Where: bridge/glasses/did.js: tool.open has no line on the card; close() drops it without a word. Pictures scratchpad/build/r2-simple/run/shots/45.png, 51.png, 60.png, 60b.png.
- Seen again: Reproduced with my own copy: the real bridge (stand-in model), its tool fed to glasses/did.js; no simulator. For "Start focusing and add pepper to my list" the tool has open={kind:'focus',do:'start'}, but the card reads only "On your list: pepper" / "Tap: open   Up: take back". In Chinese it reads "清单加上了：盐" / "轻点：打开   上滑：撤回". After close() at 1 s the list still has 1 item and focus 'show' says "No focus session is running." Nothing said so. The auto-open after 3 s I only read in tick(), I did not run it.
- Smallest repair: In did.js waiting(), when it.open is a focus start, add a row such as "Focus session: starts next" (en, zh, zh-Hant). If the card is closed, either start it or leave a note that it was not started.

## 16. "Looked in: ..." has a cross, the sign for "not done" (somewhat)

- Steps: Say "Find everything about Lisbon", "到处找Lisbon" or "Find everything about Rome".
- Happened: The list of places ("Looked in: Notes, Push-ups, ..., Calendar, Sample" / "查过：...") has a cross in front, even when the note was found just above it. It reads as if looking there failed. When nothing is found there are two crosses, and the answer "Nothing about Rome was found." stands second, under two lines of place names.
- Expected: A plain dot (information) for "Looked in". When nothing was found, "Nothing about Rome was found." first.
- Where: The result card's line signs (bridge/glasses/did.js sign(); the line comes marked as not done). Pictures run/shots/18.png, 19.png, 41.png, 65.png.
- Seen again: Reproduced for "Find everything about Lisbon", "到处找Lisbon" and "Find everything about Rome": the "Looked in" / "查过" line arrives with no:true, and did.js sign() draws a cross for no. For Rome both lines have no:true, and "Looked in: Notes, Calendar, Sample" stands above "Nothing about Rome was found." My run had no canvas; I saw the cross itself in the earlier reviewer's simulator picture r2-simple/run/shots/19.png.
- Smallest repair: In assistant/index.mjs, have lookedIn() give a line that is not marked 'no' (and keep it out of the material that is put into words). In run(), push plan.nothing so that it stands before the 'Looked in' line.

## 17. With Timers switched off, the list half of a sentence is dropped too, unlike with another thing switched off (somewhat)

- Steps: Switch off Timers under "What the assistant may use". Say "Put rice on my list and give me ten minutes" (or "把米加到清单，然后计时十分钟"). Compare: switch off Sample and say "Add rice to my list and add milk to my to-do list".
- Happened: With Timers off, the screen says "Switched off for the assistant: Timers. ... Nothing was changed." and rice is not put on the list, although the list is on. With Sample off, the rice is added and only the other part is refused.
- Expected: The same rule in both: add the rice, and say that the timer was not started because Timers is switched off.
- Where: Switched-off handling for several orders (bridge/assistant). Pictures run/shots/62.png, 63.png, 66.png.
- Seen again: Reproduced. With own:timers off, "Put rice on my list and give me ten minutes" and the Chinese sentence answer only with the switched-off text plus "Nothing was changed.", and there is no tool, so nothing is added. With service:example off, "Add rice to my list and add milk to my to-do list" adds rice and says Sample is switched off. A code comment in partly() (assistant/index.mjs) shows the whole refusal is intended on that path ("the whole order then says which switch"), so this is an inconsistency in behaviour, not a crash or a false claim.
- Smallest repair: In partly(), treat a switched-off part as left out instead of returning null: do the sure parts and add the switched-off sentence plus "Not done: <part>." Or, if all-or-nothing is wanted, apply it to the service case too.

## 18. A clear correction of a timer's length is refused when another order is in the sentence (little)

- Steps: Say 'Set a timer for five, no, ten minutes and add milk to my list'.
- Happened: 'You took something back, so nothing was done.' Said without the second order, the same words start a 10:00 timer.
- Expected: A 10:00 timer and milk on the list.
- Where: bridge/assistant/whole.mjs NEW_LENGTH needs the unit after the first number, so 'five, no, ten minutes' falls to LEFT_BACK.
- Seen again: 'Set a timer for five, no, ten minutes and add milk to my list' replied 'You took something back, so nothing was done.' Without the milk part it started a 10:00 timer.
- Smallest repair: Let NEW_LENGTH in whole.mjs accept the unit after only the second number ('five, no, ten minutes').

## 19. 'Give me a minute and a half' starts a timer named 'Give me' (little)

- Steps: Say 'Give me a minute and a half'.
- Happened: A 1:30 timer named 'Give me'. With 'and add milk to my list' after it, the milk is added and the reply says 'Not done: Give me a minute and a half.'
- Expected: An unnamed 1:30 timer in both cases.
- Where: bridge/talk/timer.mjs label rule; the 'give me {number} minutes' phrases in bridge/assistant/own.mjs do not cover 'a minute and a half'.
- Seen again: Alone, it started a 1:30 timer labelled 'Give me'. With 'and add milk to my list', the milk was added and the reply said 'Not done: Give me a minute and a half.' At 663f92f both went to the model.
- Smallest repair: Include 'a minute and a half' (and similar lengths) in the 'give me {length}' phrases, or strip 'give me' from the timer label.

## 20. After the first of two removal taps, the second is no longer stopped by a change made elsewhere (little)

- Steps: Plan holds Email and Walk. Say 'take email off my plan and take walk off my plan'. Tap the first. From another order (or phone) say 'Plan writing 30 minutes then a walk 45 minutes'. Within 3 minutes, tap the second.
- Happened: The plan was Walk, Writing after the new order. The second tap answered {ok:true} and removed Walk, leaving Writing. With a single removal, the same kind of change in between is refused with 'has changed since'.
- Expected: A change from anywhere else stops the second tap too.
- Where: bridge/assistant/run.mjs tapped(): after the first removal no 'live' write is left, so the stands() check is skipped (live.length && ...), and r.way.go() runs on whatever the app holds now
- Seen again: Function calls. 'take email off my plan and take walk off my plan', tap 1 gave Walk. Then 'Plan writing 30 minutes then a walk 45 minutes' gave the plan Walk (45 min), Writing. Tap 2 gave {ok:true} and the plan was Writing, so the newly planned Walk was removed. It hurts little: the item removed is still the one the person tapped to remove.
- Smallest repair: In tapped(), check stands() on the newest written record for the app, including 'gone' removals (each already stores done.stands), not only on live ones.

## 21. The switched-off line in a two-part card does not say what was left undone (little)

- Steps: Switch off the sample service. Say "Add rice to my list and add milk to my to-do list".
- Happened: The card shows "On your list: rice" and "Switched off for the assistant: Sample. You can switch it on in Settings ...". Milk is not named, and it does not say that anything was not added.
- Expected: "Not done: add milk to my to-do list." together with the reason.
- Where: Result card. Picture run/shots/66.png.
- Seen again: Reproduced with Sample off: the card reads "On your list: rice" and then "Switched off for the assistant: Sample. You can switch it on in Settings on the computer, under \"What the assistant may use\"." Milk is not named, and nothing says that something was not added.
- Smallest repair: In withOff() (features/assistant.mjs), add "Not done: <the switched-off part>." before the reason.

## 22. Two Chinese wordings for "Not done" (little)

- Steps: Say "设一个五分钟的计时器，然后订外卖". Then say "把牛奶加到我的待办清单，然后计时三分钟", tap on, and double tap the question.
- Happened: The first card says "没有做：订外卖。", the second "没有执行。Sample：牛奶". English also differs in punctuation: "Not done: order a pizza." and "Not done. Sample: Milk".
- Expected: One wording for the same thing.
- Where: bridge/assistant/say.mjs (left: 没有做) and bridge/glasses/did.js (no: 没有执行). Pictures run/shots/15.png, 08d.png.
- Seen again: Reproduced. "设一个五分钟的计时器，然后订外卖" shows "没有做：订外卖。". The to-do question declined with a double tap shows "没有执行。Sample：牛奶". English shows "Not done: order a pizza." and "Not done. Sample: Milk". This is cosmetic; the meaning is clear in both.
- Smallest repair: Use one form in both assistant/say.mjs (left) and glasses/did.js (no), for example "没有执行：{x}" and "Not done: {x}", in all three languages.

## 23. A to-do list inside a two-part card starts "Sample: - Buy oat milk" (little)

- Steps: With the sample service connected, say "What is on my to-do list and add bread to my shopping list" (or in Chinese "我的待办清单上有什么，然后把面包加到清单").
- Happened: The first line reads "Sample: - Buy oat milk (due Today)", with the colon running into the list dash. The other entries start under it with their own dashes.
- Expected: "Sample:" on its own line, or a heading such as "To-do list", with the entries below.
- Where: bridge/glasses/did.js linesOf (source name joined to the first line of a list). Picture run/shots/21.png.
- Seen again: Reproduced with the sample service connected: the card's first line is "Sample: - Buy oat milk (due Today)" in English and "Sample：- Buy oat milk (截止 今天)" in Chinese. The other entries follow below with their own dashes.
- Smallest repair: In linesOf() (glasses/did.js), when r.from is set and r.text starts with "- ", put a line break after the colon.
