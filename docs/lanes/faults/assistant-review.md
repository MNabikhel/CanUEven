# The assistant: 31 faults found by six fresh reviewers (2026-12-23)

Found in claude/lane-assistant ecd0620, each repeated by a second helper. Made-up data and stand-ins only.

## wrong-deeds

### 1. A question about two things carries one of them out (a lot)
- Steps: Say or type: "Should I add milk to my list and set a timer for ten minutes?" Also: "Do I need to set a timer for one minute and add bread to my list?", "Should I move my report to tomorrow and set a timer for ten minutes?", "Is ten minutes enough to boil eggs, and add eggs to my list", "我需要把牛奶加到清单然后计时十分钟吗".
- Happened: The first and third start a 10:00 timer and then give the model's answer. The second adds bread to the list. The Chinese one adds an item "我需要把牛奶" and starts a 10:00 timer. (The eggs sentence adds eggs; that one does contain an order.) Without this lane, the English and Chinese "Should I / Do I need / 需要…吗" examples I compared only got an answer.
- Expected: A question changes nothing and gets an answer.
- Where: Order-and-question splitting (bridge/talk/two.mjs, bridge/features/assistant.mjs): the half after "and" ("set a timer...", "add bread...") is read as its own order, although the leading "Should I / Do I need to" governs both halves.
- Seen again: Real bridge on a lane copy. "Should I add milk to my list and set a timer for ten minutes?" gave "Timer 10:00" plus the model's answer. "Do I need to set a timer for one minute and add bread..." gave "+ bread". "Should I move my report to tomorrow and set a timer..." gave a 10:00 timer. The Chinese sentence added the item "我需要把牛奶" and started a 10:00 timer. The eggs sentence added eggs, but it does contain an order, so it is not counted as a fault. At 663f92f all five only got the model's answer, so the lane introduced this.
- Smallest repair: When the whole sentence opens as an asking question (Should I / Do I need to / Is it) or ends in 吗, do not let the second half after "and"/然后 be read as its own order unless it is clearly separated as an imperative after a comma. Polite "can you ..." stays an order. Apply this both to the assistant's split and to the order-and-question path.

### 2. A correction inside a two-order sentence is ignored: the timer gets the old time (a lot)
- Steps: "Put milk on my list and give me ten minutes for the pasta, no, twelve". Also "Set a timer for ten minutes, sorry, I mean five, and add milk to my list".
- Happened: Both start a 10:00 timer and add milk. The card reads "Timer 10:00, pasta no twelve" and "Timer 10:00, sorry, I mean five": the correction became the timer's name.
- Expected: A 12 minute timer and a 5 minute timer. If the correction cannot be understood, no timer with the old time, and say so.
- Where: bridge/assistant/split.mjs and index.mjs hand the part to bridge/talk/timer.mjs, which keeps the trailing words as a label.
- Seen again: "Put milk on my list and give me ten minutes for the pasta, no, twelve" gave milk and "Timer 10:00 / pasta no twelve". "Set a timer for ten minutes, sorry, I mean five, and add milk to my list" gave "Timer 10:00 / sorry, I mean five" and milk. At 663f92f the first only got an answer. The second already started a 10:00 timer there, with the correction in its name.
- Smallest repair: In a split part, when a timer's trailing words begin with a take-back (no, / sorry, / I mean / wait / not) followed by a number, use the new length. If it cannot be parsed, start no timer and say so.

### 3. The second order is swallowed into the timer's name and never done (a lot)
- Steps: "Give me 25 minutes for my report now and move it to this afternoon" (the owner's own order, turned around). Also "Give me 25 minutes for the report and then move it to tomorrow" and "Give me ten minutes for the pasta and five for the eggs".
- Happened: One timer only, named "report now and move it to this afternoon", "report and then move it to tomorrow" or "pasta and five for the eggs". The card on the Day Board is not moved and there is no egg timer. Nothing says "Not done".
- Expected: The timer and the move (or two timers, as "Five minutes for the eggs and ten for the pasta" does), or a line saying what was not done.
- Where: The timer feature takes everything after "for" as the label when the assistant cannot take the sentence apart (bridge/talk/timer.mjs; TAKES_REST and itself() in bridge/assistant/index.mjs).
- Seen again: "Give me 25 minutes for my report now and move it to this afternoon" gave one 25:00 timer named "report now and move it to this afternoon", and the Day Board card stayed pile "now". "...and then move it to tomorrow" did the same. "ten minutes for the pasta and five for the eggs" gave one 10:00 timer named "pasta and five for the eggs". At 663f92f these only got an answer.
- Smallest repair: Do not accept a timer label that contains "and (then) <order verb>" or "and <length>". Either plan the two parts ("for the report now" plus "move it", with "it" meaning the report) or show "Not done: ...".

### 4. The second of two named timers is silently lost (a lot)
- Steps: "Start the pasta timer for ten minutes and the egg timer for five".
- Happened: One unnamed 10:00 timer starts. There is no egg timer, neither name is kept, and nothing says so. "Start a pasta timer for ten minutes and an egg timer for five" starts nothing ("Nothing was set. Try: remind me at nine to call Sam.").
- Expected: Two timers, pasta 10:00 and egg 5:00.
- Where: bridge/talk/timer.mjs (several lengths with "the ... timer for").
- Seen again: "Start the pasta timer for ten minutes and the egg timer for five" gave a single 10:00 timer with label "" and no message about the egg timer. "Start a pasta timer ... and an egg timer for five" gave "Nothing was set. Try: remind me at nine to call Sam." plus the model's answer. At 663f92f both only got an answer.
- Smallest repair: Teach the timer rule the form "(the|a|an) X timer for N and (the|a|an) Y timer for M" as two named timers. Until then, never start only one of two lengths without saying so.

### 5. An order next to a timer is dropped without a word (a lot)
- Steps: (a) With "Write the report" and "Email report to Bob" on the Day Board: "Move the report to tomorrow and give me 25 minutes for it". (b) With only "Write the report": "Move my report to this afternoon, no, tomorrow, and give me 25 minutes for it". (c) "Set a timer for ten minutes and clear my shopping list", or "... and tick off the milk".
- Happened: Only the timer starts. The reply is just "Timer 25:00" or "Timer 10:00": no card moved, nothing ticked or cleared, no "Not done" line, so it looks as if all was done.
- Expected: Both done, or a question about which card, or "Not done: ..." beside the timer.
- Where: bridge/assistant/index.mjs: planEarly returns null when one part has no way (partly() only covers the CANNOT verbs), and a later single-order rule takes the timer and ignores the rest.
- Seen again: With cards "Write the report" and "Email report to Bob", "Move the report to tomorrow and give me 25 minutes for it" replied only "Timer 25:00" and both cards were unchanged. "Move my report to this afternoon, no, tomorrow, and give me 25 minutes for it" did the same. "...and clear my shopping list" and "...and tick off the milk" replied only "Timer 10:00" with no list open. At 663f92f the move sentences only got an answer, and the list ones set an odd timer whose name showed the words.
- Smallest repair: When one part is a sure order and another begins with an order verb (move, clear, tick, remove, take) that found no way, do the sure part and add "Not done: <part>". Extend partly() beyond the CANNOT verbs.

### 6. "Set a timer and remove milk from my list" does neither (somewhat)
- Steps: With a list open to the page: "Set a timer for ten minutes and remove milk from my list" (also "take the milk off my list", and "计时十分钟，再把牛奶从清单删掉").
- Happened: "Nothing was set. Try: remind me at nine to call Sam." followed by the model's answer. No timer, nothing removed. "remove milk from my list" and "把牛奶从清单删掉" work when said alone.
- Expected: The timer starts and milk is taken off (or waits for a tap), like "Add milk to my list and remove eggs from my list".
- Where: Two-order handling in bridge/assistant/own.mjs and index.mjs has no way to do a list removal as one part.
- Seen again: Sent with a list open (x-tools about list with milk and eggs). The remove milk, take the milk off and 计时十分钟，再把牛奶从清单删掉 sentences each replied "Nothing was set. Try: remind me at nine to call Sam." (or the Chinese line) plus the model's answer. Clear and tick off did the same. "remove milk from my list", 把牛奶从清单删掉 and "Add milk ... and remove eggs ..." worked with the list open. Without a list open, only the timer starts, silently. At 663f92f a timer started whose name held the whole removal, so ending with neither is new.
- Smallest repair: Let the assistant's part matching use the open-list rule (the same ctx.about) for removal parts. Failing that, start the timer and say "Not done: remove milk from my list".

### 7. Chinese "don't" and "no, I mean" write the sentence itself onto the list (somewhat)
- Steps: "别设计时器，把牛奶加到清单" (don't set a timer, add milk). Also "设一个五分钟的计时器，不对，十分钟，然后把牛奶加到清单" and "计时十分钟，然后别把面包加到清单".
- Happened: List items are added: "别设计时器", "把牛奶"; then "设一个五分钟的计时器", "不对", "十分钟", "然后把牛奶"; then "计时十分钟", "然后别把面包" (the bread that was to be left off). No timer is set. The first two also happen in the joined version without this lane.
- Expected: Milk (not bread) goes on the list and the timer follows the correction, or nothing is written and it says so.
- Where: The Chinese list rule (bridge/talk/list.mjs) takes everything before 加到清单 as items when the assistant does not take the sentence.
- Seen again: 别设计时器，把牛奶加到清单 added "别设计时器" and "把牛奶". The 不对 sentence added four items, including "不对" and "然后把牛奶". 计时十分钟，然后别把面包加到清单 added "计时十分钟" and "然后别把面包". No timer started. The output at 663f92f is identical for all three, so this is not new in the lane.
- Smallest repair: In the Chinese list-add rule, refuse items that contain 别/不要/不对, 计时/计时器 or a leading 把 or 然后. Then either do the understood parts or say nothing was written.

### 8. "Forget the push-ups" still adds them (somewhat)
- Steps: With a Push-ups app: "Add ten to Push-ups and set a timer for one minute, no wait, forget the push-ups".
- Happened: 10 push-ups are added, and a 1:00 timer starts named "no wait, forget the push-ups".
- Expected: Only the timer, or nothing until it is said again.
- Where: bridge/assistant/split.mjs and index.mjs treat the take-back as part of the timer's words.
- Seen again: With a Push-ups app, "Add ten to Push-ups and set a timer for one minute, no wait, forget the push-ups" showed "10 today" with the app's stored n=10, plus "Timer 1:00 / no wait, forget the push-ups". At 663f92f it only got an answer and nothing was stored.
- Smallest repair: When a sentence with several orders has a take-back clause (no wait / forget / scratch that) after a part, either drop the named part or do nothing and ask for it to be said again. Never make the take-back into a timer name.


## taps

### 1. A removal said before an addition to the same app always fails after the tap (a lot)
- Steps: Real bridge with stand-in model. Time Plan holds Email and Walk. Ask from the phone with tools: "take email off my plan and add reading for 10 minutes to my plan". The card asks "Do this? / Time Plan: This takes something away / take email off my plan". Tap yes (POST do/connect-yes).
- Happened: Reading is added at once. The yes then answers {ok:false} with "Time Plan has changed since. Say it again." Email stays. The only change since the question was shown is the addition from the same sentence. In run.mjs the removal is held for a tap while the later part is written, and the held commit then fails its sameAs(before) check.
- Expected: The tap removes exactly what was shown. Alternatively, the question is prepared after the other parts of the sentence are written.
- Where: bridge/assistant/run.mjs carryOut/write (the r.less branch); the sameAs(before.kept) check in bridge/glassapps/runner.mjs say().commit
- Seen again: Seen in the real bridge (own copy, stand-in model, x-tools header). Plan held Email and Walk. 'take email off my plan and add reading for 10 minutes to my plan' added Reading at once and offered 'This takes something away'. POST do/connect-yes answered {ok:false,'Time Plan has changed since. Say it again.'}. The plan stayed Email, Walk, Reading.
- Smallest repair: In the offer callback in assistant/run.mjs write(), when commit(c) returns ok:false, run r.way.go() again for that same part and commit the fresh result. Alternatively, prepare held removals only after all the other writes of the sentence. Add a check for this exact sentence.

### 2. Two removals in one sentence: the second tap always says 'has changed since' (None)
- Steps: None
- Happened: None
- Expected: None
- Where: None
- Seen again: 'take email off my plan and take walk off my plan' gave two questions. The first connect-yes answered {ok:true} and left only Walk. The second answered {ok:false,'Time Plan has changed since. Say it again.'} and Walk stayed.
- Smallest repair: Same repair as the first finding: at tap time, if the held commit is stale, run the part again and commit that.

### 3. After 'take back' the card still goes on to ask to delete (None)
- Steps: None
- Happened: None
- Expected: None
- Where: None
- Seen again: Ran the real card (glasses/did.js through makeTools) with post routed to the bridge. 'take walk off my plan and give me five minutes', then up: the card showed 'Taken back. / Tap: go on'. After 4 s of ticks with no touch it showed 'Do this? Time Plan: This takes something away / take walk off my plan'. One tap sent connect-yes {ok:true} and Walk was deleted.
- Smallest repair: In did.js undo(), call decline(was.next) and set was.next = [] next to was.open = null. Add a check in did.test.mjs.

### 4. Take back says it cannot be done, but has deleted part of the deed (somewhat)
- Steps: Ask "add reading for 10 minutes to my plan and I promised Sam the notes". Then ask "add tea for 5 minutes to my plan". Then take back the first card (POST do/did-undo with its id).
- Happened: Answer {ok:false}, which the card shows as "That can not be taken back any more." (by code in did.js, since rec.own is false). In fact the promise to Sam was removed; only the plan change stayed.
- Expected: Either nothing is taken back, or the card says which part was taken back and which was not.
- Where: bridge/assistant/index.mjs undo() (keeps going after one undo fails and reports only ok:false); wording in bridge/glasses/did.js
- Seen again: 'add reading for 10 minutes to my plan and I promised Sam the notes', then 'add tea for 5 minutes to my plan', then up on the first card. did-undo answered {ok:false} and the card showed 'That can not be taken back any more.' Promises data was then empty, so the promise to Sam had been removed. The plan still held Reading and Tea.
- Smallest repair: In assistant/index.mjs undo(), also report whether any undo succeeded. In did.js, show a 'Only part of it was taken back.' line (with the other languages) in that case.

### 5. In the computer chat, the same order typed again within 2 minutes does nothing ('Already done') (None)
- Steps: None
- Happened: None
- Expected: None
- Where: None
- Seen again: POST chat/say (with the page's Origin) 'I promised Sam the notes and add reading for 10 minutes to my plan', then pc/glassapp-forget for promises, then the same chat/say. The reply began 'Already done:' and Promises stayed empty. A phone ask-text with the same words right after also got 'Already done:' and Promises stayed empty.
- Smallest repair: In chat/assistant.mjs order(), when tool.kind is 'did', call hands.feature('POST','did-seen',{id: tool.id}) (the chat already allows that route).


## leaves

### 1. With the connected to-do list switched off, a two-part order quietly puts the to-do item on the local checklist (a lot)
- Steps: Connect the made-up Sample calendar and to-do list. Under "What the assistant may use", switch Sample off. From the phone say "add bread to my to-do list and set a timer for five minutes". For comparison, say "add bread to my to-do list" on its own.
- Happened: Said on its own, the answer is "Sample is switched off for the assistant..." and nothing is added. In the two-part sentence the card says "Checklists: bread / Timers: Timer 5:00" and bread is added to the local shopping checklist. Nothing says the to-do list is switched off. The order "set a timer ... and add bread to my to-do list" does the same. "put bread on my to-do list and milk on my shopping list" adds a line reading "bread on my to-do list" to the local list.
- Expected: The same "Sample is switched off" sentence for the to-do part (the timer may still run). The item should not land in a different list than the one named.
- Where: bridge/assistant/services.mjs byService/open (theList returns null when the connected list is off), so bridge/assistant/own.mjs takes the part as the local checklist
- Seen again: Reproduced with the real bridge in my copy (stand-in model, made-up Sample connected, service:example switched off). 'add bread to my to-do list' answers 'Sample is switched off for the assistant...'. 'add bread to my to-do list and set a timer for five minutes' answers 'Checklists: bread / Timers: Timer 5:00', and the page is told to add 'bread' to a list. The reversed order does the same. 'put bread on my to-do list and milk on my shopping list' opens a local list with 'bread on my to-do list' and 'milk'. Nothing mentions the switch. Control with Sample left on: the same two-part orders offer 'Do this?' for Sample's to-do list, so switching it off moves the item to a different list.
- Smallest repair: In assistant/services.mjs oneStep: when todoRequest(said) matches, o.list is null and a connected list does exist but is off (theList(o.c) without the switch filter), return offStep for that service instead of null, so own.mjs's checklist is not taken. Check the 'to-do list ... and ... shopping list' sentence separately, since it goes to the local list as one order. Not tried.

### 2. An ordinary "what do we know about ..." question sends its words to every connected service, and nothing says so (somewhat)
- Steps: Connect a service that has a search tool (a stand-in named Notion was used). Ask "what do we know about black holes". With a cloud model chosen, ask "what do I know about my cholesterol results". Or ask "where did I write something about the door code". The stand-in search finds nothing.
- Happened: Notion's search_pages was called with "black holes", "my cholesterol results" and "the door code". Nothing was found, so the sentence then went to the model as an ordinary question. The answer gives no sign that the service was searched.
- Expected: A general knowledge question ("what do we know about ...") goes to the model only and no connected service receives its words. Where services are searched, the answer says they were looked in, also when nothing was found.
- Where: bridge/assistant/index.mjs planWide (EVERYWHERE phrases; lookEverywhere runs all searches before it decides the sentence is not for it)
- Seen again: Reproduced with the real bridge and a stand-in 'Notion' with search_pages returning no results. Both with a local model and with a cloud model, search_pages was called with 'black holes', 'my cholesterol results' and 'the door code'. Each reply was only the model's answer (MODEL-ANSWER / CLOUD-ANSWER), with no sign that the service was searched. The words go to the connected service even when the question is general knowledge.
- Smallest repair: In assistant/index.mjs EVERYWHERE, drop 'know about' for general questions ('what do (I|we) know about {text}'), or limit it to 'what do I have about'. If services are searched and find nothing, add a short line saying they were looked in. Not tried.

### 3. "What do I have about Lisbon?" leaves out what apps hold, because the brief feature takes the sentence (somewhat)
- Steps: Keep a note "The Lisbon hotel is Hagelzucker" and have an app (Garden Log) that holds "Lisbon flat: Quastelhof". Connect nothing. Ask "what do I have about Lisbon", then "find everything about Lisbon".
- Happened: The first question is answered by the brief feature with only the note: "Lisbon - The Lisbon hotel is Hagelzucker (You noted today)". The app's line is missing, with no sign that apps were not looked in. "find everything about Lisbon" shows both the note and Garden Log. The same happens with a cloud model and with Work IQ on.
- Expected: As the lane report says: asking what you have about something gets notes, apps and connected services together.
- Where: bridge/features/index.mjs order (brief stands before the assistant's `everywhere`)
- Seen again: Reproduced with the real bridge: a note 'The Lisbon hotel is Hagelzucker', Garden Log holding 'Lisbon flat: Quastelhof', nothing connected. 'what do I have about Lisbon' (with and without '?') returns the brief with only the note, both with a local and a cloud model, and does not say apps were not looked in. With a local model 'find everything about Lisbon' answers '(From Notes, Garden Log)'. With a cloud model (run alone) it shows 'Garden Log: - Lisbon flat: Quastelhof' beside the note. 'what do I have about the Lisbon flat' does include Garden Log, so the gap is for name-like words that brief takes. Work IQ on was not tried.
- Smallest repair: Let brief decline the 'what do I have about X' wording when apps (or other places it does not read) hold X, so that the assistant's 'everywhere' answers it. The simplest form is to drop that wording from brief and leave it 'brief me on X'. Not tried.


## material

### 1. Chat on the computer: two orders in one sentence show as done, but the timer and the list line are never made (a lot)
- Steps: Start the bridge with the stand-in model. POST chat/say from the computer page with 'Put milk on my list and give me ten minutes for the pasta'. Then send 'Give me ten minutes for the pasta' alone.
- Happened: The two-order line comes back with parts 'Checklists: milk' and 'Timers: Timer 10:00, pasta', both ok:true, back:true, and no tool. panel/chat.js only opens line.tool, and chat/assistant.mjs passes tool.lines and tool.next but drops tool.also, which is what starts timers and list lines. So nothing is started or added. The single order returns tool {kind:'timer',do:'start'} and does run on the screen.
- Expected: The timer starts and milk is added, or the chat says these were not done here. It must never tick them as done. The person would otherwise wait for a timer that never rings.
- Where: bridge/chat/assistant.mjs (order(), the tool.kind === 'did' branch drops tool.also and tool.open); panel/chat.js
- Seen again: Ran the real bridge with the stand-in model and posted chat/say from the computer. 'Put milk on my list and give me ten minutes for the pasta' returned a line with parts 'Checklists: milk' ok:true and 'Timers: Timer 10:00, pasta' ok:true, back:true, and no tool and no 'also'. 'Give me ten minutes for the pasta' alone returned tool {kind:'timer',do:'start',seconds:600}. In the code, chat/assistant.mjs passes only tool.lines, next, undo and id for kind 'did' and drops tool.also and tool.open. panel/chat.js runs only line.tool, so nothing starts the timer or adds milk. The page itself was not opened in a browser.
- Smallest repair: In chat/assistant.mjs pass tool.also (and tool.open) through, and have panel/chat.js run each one as it runs line.tool, with the undo button taking them back. If the chat is not meant to do them, mark those parts ok:false and say they were not done here.

### 2. 'What did I promise Priya, and when do I see her next?' answers 'Calendar found nothing', although the meeting is there (None)
- Steps: None
- Happened: None
- Expected: None
- Where: None
- Seen again: Sample calendar connected and a promise for Priya kept. 'When do I see Priya next' gave 'Coffee with Priya, in 21 min'. The two-part sentence gave 'Promises: ... Delete my list (Priya) / Calendar found nothing.' The Chinese form '我答应了Priya什么，下次什么时候见她' also said the calendar found nothing. The reverse order 'When do I see Priya next and what did I promise her' got only the stand-in model's 'Four.'.
- Smallest repair: In assistant/index.mjs waysOf(), when before.about is set and the part holds a pronoun, replace the pronoun before asking byService/byRule (or try the replaced sentence first), so 'her' is never searched as a name. The reverse order needs its own handling.

### 3. A question about your own promises, said together with a timer, is given to the model instead of the Promises app (somewhat)
- Steps: Keep a promise for Anna in Promises. Type 'What did I promise Anna'. Then type 'What did I promise Anna and set a timer for one minute', or the two parts in the other order.
- Happened: Alone, Promises shows the promise. With the timer, the reply is 'Timer 1:00' plus the model's own answer ('Four.' from the stand-in). The app is never asked, and the model has none of the promises, so a real model can only say it does not know or make one up.
- Expected: The timer starts and Promises answers, as it does when the question is asked alone.
- Where: bridge/talk/two.mjs orderAndQuestion via features/talk.mjs 'surely', which runs before the assistant
- Seen again: With a promise for Anna kept, 'What did I promise Anna' showed it from Promises. 'What did I promise Anna and set a timer for one minute', and the two parts in the other order, both replied 'Timer 1:00' followed by the stand-in model's 'Four.'; Promises was not asked. In the computer chat the same sentence returned only 'Timer 1:00', so there the question got no answer at all.
- Smallest repair: In the two-wishes path (talk/two.mjs orderAndQuestion, via features/talk.mjs 'surely'), do not hand the question half to the model when an app or the assistant claims it; let the assistant's plan run for that sentence.

### 4. The result card says 'Promises: Promises' before the promise (little)
- Steps: Type 'What did I promise Priya, and when do I see her next?' with a promise for Priya kept.
- Happened: The card reads 'Promises: Promises / delete my list (Priya) / no day': the app's heading is repeated after its name and takes one of the few lines on the display.
- Expected: 'Promises: delete my list (Priya), no day' without the repeated heading.
- Where: bridge/assistant/apps.mjs step() (the reply is the view lines, heading included) with run.mjs adding 'from'
- Seen again: The two-part sentence returned the reply 'Promises: Promises\nDelete my list (Priya)\nno day' and a did-card line with from 'Promises' and text 'Promises\nDelete my list (Priya)\nno day'. The Chinese form showed '承诺: 承诺'. It was seen in the reply data, not on a display.
- Smallest repair: In assistant/apps.mjs step(), drop the first view line when it equals the app's name or heading.


## said-done

### 1. A timer plus a second order: the second order is dropped and nothing says so (a lot)
- Steps: Start the bridge with a stand-in model. Send ask-text with the x-tools header: "set a timer for five minutes and remove eggs from my list". Also tried with "...and clear my shopping list", "reply to Anna", "forward that email", "schedule a meeting with Anna", "move my dentist appointment", "turn off the lights", "turn on the heating" and "tell Sam I am late".
- Happened: Every one answers only "Timer 5:00" with a plain timer-start tool. There is no card and no "Not done" line, so the person can believe both were done. By contrast, "...and email Bob" or "...and unlock the door" does say "Not done: ...".
- Expected: The timer starts and the card says "Not done: remove eggs from my list" (and likewise for the others). docs/lanes/assistant.md says a left-out part that sends, spends or deletes is named.
- Where: bridge/assistant/index.mjs: CANNOT/VERBS lacks remove, clear, reply, forward, schedule, move and turn on/off, so partly() returns null and the single-timer feature takes the whole sentence
- Seen again: Ran the real bridge from a copy of the branch with a stand-in model and the x-tools header. 'set a timer for five minutes and' followed by each of: remove eggs from my list, clear my shopping list, reply to Anna, forward that email, schedule a meeting with Anna, move my dentist appointment, turn off the lights, turn on the heating, tell Sam I am late. All nine replied only 'Timer 5:00\n(Opens on the glasses.)' with a plain timer start tool: no card, no 'Not done'. The controls 'and email Bob' and 'and unlock the door' did give 'Not done: ...'. Remove, clear, reply and forward are deletes or sends, so this breaks the lane doc's promise.
- Smallest repair: In bridge/assistant/index.mjs, add remove|clear|reply|forward|schedule|move|turn (on|off)|switch (on|off)|tell to the verbs CANNOT accepts (and to VERBS/MORE for the sending and deleting ones), with Chinese equivalents. Words that follow remind, say or tell stay protected by TAKES_REST. Add a check.

### 2. The card shows "Timers: Stop the pasta timer" although no such timer exists and nothing was stopped (somewhat)
- Steps: With no timer running, say "stop the pasta timer and add milk to my list". The server reply was fed to glasses/did.js through makeTools, as in test/did.test.mjs. Also tried "stop the focus session and add milk to my list" with no focus session.
- Happened: The card reads "Timers: Stop the pasta timer", then the list line, then "Timer: not clear which one. Nothing was changed there." For focus it reads "Timers: Stop the focus session", then "Focus session: none is running...". When the pasta timer does run, both "Timers: Stop the pasta timer" and "Pasta: stopped" appear.
- Expected: Only the page's own line, saying what really happened. The computer's placeholder line, which is just the order repeated, is replaced.
- Where: bridge/glasses/did.js begin(): the computer's line is replaced only when it contains a time such as /\d:\d\d/; for stop, pause and resume the line is the sentence itself (answer() in bridge/assistant/own.mjs)
- Seen again: Fed the bridge's real reply to makeTools with the card kinds. With no timer running the card read 'Timers: Stop the pasta timer / On your list: milk / Timer: not clear which one. Nothing was changed there.' With no focus session: 'Timers: Stop the focus session / On your list: milk / Focus session: none is running that this could be done to.' With a pasta timer running: both 'Timers: Stop the pasta timer' and 'Pasta: stopped'.
- Smallest repair: In bridge/glasses/did.js begin(), for a timer tool that is not a start, and for focus, replace the computer's 'Timers' line whether or not it holds a time. PLACES has no focus entry, so focus must use the timer names.

### 3. A reminder in the past silently drops the other order in the same sentence (somewhat)
- Steps: Say "remind me yesterday to call Sam and add milk to my list", or "remind me yesterday to call Sam and set a timer for two minutes".
- Happened: The whole reply is "When? Say, for example: remind me at three to call home." Milk is not added and the two-minute timer is not started, and neither is mentioned.
- Expected: The other part is done, with the reminder's question beside it, or the reply says that nothing was done, including the milk or timer.
- Where: The single timer/reminder feature takes the whole sentence (bridge/talk or features/basics.mjs) after assistant planEarly returns null
- Seen again: Real bridge: 'remind me yesterday to call Sam and add milk to my list' and '... and set a timer for two minutes' both replied only 'When? Say, for example: remind me at three to call home.' No tool came back, so no milk was added and no timer started, and neither was mentioned.
- Smallest repair: When the feature that takes the whole sentence only asks 'When?' and the sentence has other parts, either plan the sure parts and show the question beside them, or add 'Nothing was done.' to the reply.

### 4. An order with one part nobody knows gets only the model's answer, without "Nothing was done" (somewhat)
- Steps: Use a stand-in model that answers "Done, I did that for you." Say "stop focusing and set a timer for five minutes", "open my flying app and add milk to my list" (no such app) or "show my camping list and add milk to my list" (no such list).
- Happened: The display shows just "Done, I did that for you." No timer is set and no milk is added, and no "Nothing was done" line appears. "start focusing" is understood and so is "stop the focus session", but "stop focusing" is not. The lane doc lists the model fallback as a known fault, but these orders also get past the warning line.
- Expected: "Nothing was done. This is only an answer." above the model's words. "stop focusing" should be understood like "start focusing".
- Where: bridge/assistant/nothing.mjs (ORDER does not cover "stop focusing", "open ... and ..." or "show ... and add"); bridge/assistant/own.mjs PHRASES for focus
- Seen again: Real bridge with a stand-in model answering 'Done, I did that for you.': 'stop focusing and set a timer for five minutes', 'open my flying app and add milk to my list', 'show my camping list and add milk to my list', 'stop focusing' and 'stop focusing and add milk to my list' each replied exactly that text, with no tool and no warning line. The model fallback itself is a listed known fault; the missing warning line and 'stop focusing' not being understood are what remain.
- Smallest repair: Add 'stop (focusing|focussing)' to the focus phrases in bridge/assistant/own.mjs. In nothing.mjs, also show the line when a later part of a sentence (after 'and' or 'then') matches ORDER, and add 'stop focus' to ORDER.


## simple

### 1. Card repeats your own order as if it were a result ("Timers: Stop all timers") (a lot)
- Steps: Have a few timers running. Say "Stop all timers and add bread to my list", or in Chinese "停止所有计时，然后把茶加到清单".
- Happened: The first line of the card, with a plain dot, reads "Timers: Stop all timers" / "计时：停止所有计时". Below it come "On your list: bread" and one "... : stopped" line per timer. With "Set a timer for two minutes and stop the tea timer" (no tea timer running) it shows "Timers: Stop the tea timer" and then "Timer: not clear which one. Nothing was changed there."
- Expected: Only what happened. The echoed order should be replaced by the result lines, as it already is for a timer that is started.
- Where: bridge/glasses/did.js begin(): the computer's own line is replaced only when it matches /\d:\d\d/ (timers) or "- " (lists), so the stop, pause and resume lines stay. Screenshots run/A.png (10) and run/C.png (21-23) under scratchpad/build/rv-simple.
- Seen again: Ran the real bridge (stand-in model) with the page tools from glasses/, on my own copy; text rendering, no simulator. "Stop all timers and add bread to my list" with 2 timers gave the card "Timers: Stop all timers / On your list: bread / 5:00 timer: stopped / Tea break: stopped". "停止所有计时，然后把茶加到清单" gave "计时：停止所有计时 / 清单加上了：茶 / 5:00 timer：已停止". "Set a timer for two minutes and stop the tea timer" gave "Timer 2:00, running / Timers: Stop the tea timer / Timer: not clear which one. Nothing was changed there."
- Smallest repair: In glasses/did.js begin(), for a timer or focus step that is not 'start', also replace the computer's own line from that place (it has no m:ss), for example by falling back to the first remaining non-own, non-no line in mine when each.do is not 'start'.

### 2. In a two-part order, the "Do this?" for a connected service is English in Chinese and worded differently from the single order (a lot)
- Steps: Connect the sample service. Say "把牛奶加到我的待办清单，然后计时三分钟", then decline the question. Compare with saying only "把牛奶加到我的待办清单". The same in English with "Set a timer for three minutes and add milk to my to-do list".
- Happened: Said alone: "加到待办清单？ 牛奶 Sample (示例) 轻点：添加". In the two-part card the result line is "没有执行。Sample：Add to the to-do list", half English and without saying milk. In English the card asks "Do this? Sample / Add to the to-do list / text Milk / Tap: do it", while the single order asks "Add to your to-do list? Milk / Tap: add it". "text" is a raw field name.
- Expected: The same question and words as for the single order, all in Chinese, and the result line should name what was not added (牛奶).
- Where: Connected-service question inside the result card (bridge/assistant/services.mjs and glasses/did.js settle()). Screenshots run/D.png (26b, 26c, 27b) against 06 and 33.
- Seen again: Two-part zh showed "要这样做吗？ / Sample (示例): Add to the to-do list / text: 牛奶", and after decline "没有执行。Sample：Add to the to-do list" (no 牛奶). Single zh showed "加到待办清单？ / 牛奶 / Sample (示例) / 轻点：添加". English differs the same way ("Do this? ... text: Milk" vs "Add to your to-do list? Milk ... Tap: add it"). The single tool carries todo:{do:'add',text}; the two-part next entry does not.
- Smallest repair: assistant/services.mjs:128 calls offer(conn, name, args, plan) without the asTodo(...) extra that features/connect.mjs:640 passes. Export asTodo and pass it there; in did.js settle() use the to-do text in the result line.

### 3. Chinese "我答应了谁什么？" answers that there is no promise mentioning "who" (a lot)
- Steps: Keep two promises in the Promises app ("Send the slides (Priya)", "Call the bank (Anna)"). Say "我答应了谁什么？".
- Happened: A large card reads "没有提到“谁”的承诺。" (no promise mentions "who"), although two promises are kept.
- Expected: The list of promises, as "What did I promise?" gives in English.
- Where: Promises app's heard sentences: 谁 is taken as a person's name. Screenshot run/B.png (16).
- Seen again: With two promises kept, the reply was "承诺 / 没有提到“谁”的承诺。". "What did I promise?" listed both. The sentence in included/promises/about.json "我[都]答应(了|过){name}(什么|...)" takes 谁 as the name.
- Smallest repair: In promises/app.js (or with an earlier heard line in about.json), treat 谁/誰 as no name and show the whole list.

### 4. Your own note is shown with "Sample: this is made up." under it (somewhat)
- Steps: Keep a note "The Lisbon hotel is near the river", connect the sample service, and say "What do I have about Lisbon?" (or 我有什么关于里斯本的东西).
- Happened: The only item on the card is the person's own note, and under it stands "Sample: this is made up." / "示例：内容是虚构的。" It reads as if their note were invented. Nothing from the sample is shown.
- Expected: No sample label when nothing shown came from the sample, or a label that names what it refers to.
- Where: Result of "everywhere" search (bridge/assistant). Screenshots run/A.png (05) and run/B.png (18).
- Seen again: With the sample service connected, "What do I have about Lisbon?" returned a brief with one item (the person's own note) and notes "Sample: this is made up.". Rendering glasses/brief.js shows "Note: The Lisbon hotel is near the river / Sample: this is made up.". The zh query gives "示例：内容是虚构的。". Cause: features/brief.mjs:412 sets sample when any searched place is a sample, even one that found nothing.
- Smallest repair: In brief.mjs set sample only when a shown item came from a sample source.

### 5. With no timer running, a two-part stop says "not clear which one" (somewhat)
- Steps: With no timers running, say "Stop all timers and put jam on my list".
- Happened: "Timers: Stop all timers / On your list: jam / Timer: not clear which one. Nothing was changed there." The person said "all", so there is nothing unclear. Said alone, "停止所有计时" correctly answers that no timer is running.
- Expected: "No timer is running."
- Where: bridge/glasses/did.js quiet(): every empty result of the timer's quietly() becomes t.which. Screenshot run/C.png (23) and the display log for order 31.
- Seen again: After "Stop all timers" (none left), "Stop all timers and put jam on my list" gave "Timers: Stop all timers / On your list: jam / Timer: not clear which one. Nothing was changed there.". "停止所有计时" alone said 现在没有计时.
- Smallest repair: In did.js quiet(), when tool.all is set and quietly() returns nothing, show a "No timer is running." line.

### 6. The first view of a mixed card shows nothing about the part that still needs a tap (somewhat)
- Steps: Say "Set a timer for three minutes and add milk to my to-do list" (sample service connected) and look at the card as it appears.
- Happened: A large tick with "Timer 3:00, running" and "Tap: go on   Up: take back". The to-do is not mentioned anywhere, so it looks as if the whole order is finished or the milk was forgotten. The question appears only after 3 seconds.
- Expected: A second line such as "To-do list: waits for your tap" (the wording "This waits for your tap." already exists).
- Where: Result card, bridge/glasses/did.js screen(). Screenshots run/D.png (26, 27).
- Seen again: "Set a timer for three minutes and add milk to my to-do list" first showed only "Timer 3:00, running / Tap: go on   Up: take back". The to-do question appeared only after the 3 s ticks. The only hint of more is "Tap: go on". Minor: it looks like intended pacing, but the milk is not mentioned in that view.
- Smallest repair: When next is not empty, add a line to the card such as "To-do list: this waits for your tap."

### 7. App name printed twice: "Promises: Promises", "Push-ups: Push-ups" (little)
- Steps: Say "What did I promise Priya, and when do I see her next?" or "Open my push-up app and add ten."
- Happened: The first line reads "Promises: Promises" (and "Push-ups: Push-ups"; in Chinese "俯卧撑：Push-ups" for an app whose screen title is English).
- Expected: The name once, followed by the content.
- Where: The card puts the app name before the app screen's own title (glasses/did.js linesOf, from + colon + text). Screenshots run/shots/03.png and 04.png.
- Seen again: The cards showed "Promises: Promises / Send the slides (Priya) / no day", "Push-ups: Push-ups / 10 today" and in zh "俯卧撑：Push-ups / 20 today". The zh case comes from my test app, whose own screen title is English.
- Smallest repair: In did.js linesOf (or where the line is made), leave out the from prefix, or the first text line, when the text's first line equals from.
