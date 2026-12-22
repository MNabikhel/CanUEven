# Faults found on 2026-12-22, for: talk

Each was repeated by a second person. Versions: 6844e10; look first whether it is still so. A repair comes with a check that fails before it.

## builder-1 (hurts): Wishes that need no internet are refused as weather or live prices, with no way round

Steps: Start the bridge with a pretend model. On the screen Apps (POST pc/own-apps-build), ask for: 'a packing list for cold weather'; 'sales forecast for my team, I add the deals'; 'converts euros to dollars at the exchange rate I set'; 'splits the ticket price between four people'. Or say 'make me an app that makes a packing list for cold weather'.

Happens: Each is refused at once, before a model is asked: 'An app has no internet, so it cannot show the weather. Ask for one that works with what you say, like a counter or a list.' The sales forecast is also called weather. The person can only guess which word to avoid. The rule function also refuses 'a checklist for bad weather', 'cash forecast by month', 'a sprint burndown forecast', 'works out the fuel price per person on a trip', 'practice my stock market pitch' and '汇率换算，汇率我自己设'.

Should: Only a wish to show live weather, scores or prices is refused. Work forecasts and sums with a number the wearer gives are built. The builder's instructions already let the model answer CANNOT, so in doubt the wish should go through.

Proof: Running bridge: 400 for all four typed wishes and the same sentence as the spoken reply. needsInternet() gave weather or prices for the others listed.

Proposed: bridge/builder/wish.mjs:33 (OWN): add splits?, divides?, packing, checklist, flash ?cards, practi[cs]e, per person, i (set|choose|pick|add|give). Line 37: do not match 'weather' after cold/hot/warm/wet/bad/any, nor 'forecast' after sales/cash/revenue/budget/savings/burndown/pipeline/demand or before 'of/for my|our|when'. Tried in the copy: the English wishes above pass and the existing check 'live scores, the weather and prices are refused ...' still passes. The Chinese wish needs its own word, such as 我自己.

Second person: needsInternet() gave weather or prices for all eight wishes I tried from the report, and maker.begin() refused the two I sent it ('a packing list for cold weather', 'splits the ticket price between four people') before any model was asked. The refusal is skipped only when something other than a calendar is connected. As reported, tried in bridge/builder/wish.mjs: OWN gets splits?, divides?, packing, checklist, flash ?cards, practi[cs]e, per person, i (set|choose|pick|add|give) and 我自己; in OUTSIDE 'weather' does not count after cold/hot/warm/wet/bad/any, nor 'forecast' after sales/cash/revenue/budget/savings/burndown/pipeline/demand. All eight then pass, 'shows the weather' and 'live football scores' are still refused, and the existing 'live scores ...' check passes. The rest of builder.test.mjs did not finish in the time I gave it, so run it.

Files: bridge/builder/wish.mjs

## builder-2 (hurts): A natural answer to the app's question is taken for a new question and goes to the chat model

Steps: Say 'make me an app that counts for me'. The model that builds asks 'What should it count?'. While that is on the display, answer 'How many glasses I drink' or 'What I spend on food'. The same with a bare 'make me an app' ('What should the app do?') answered by 'How many steps are left in my recipe'.

Happens: The answer goes to the model that answers questions, and a chat reply comes back. The app still waits: its state stays 'asking' and nothing is built.

Should: 'How many glasses I drink', 'What I ate today', 'Where I parked' and 'How long I slept' are statements and answer the question. 'How many glasses did I drink' stays a question.

Proof: Running bridge with builder-asked sent as the glasses do: the reply was 'CHAT ANSWER' from the pretend chat model, the request it got was not a build request, and the jobs were still 'asking'.

Proposed: bridge/builder/wish.mjs:66-70: before ASKS counts, let what/when/where/who/how, then up to three words that are no helper verb (is, do, did, can, will, have ...), then 'i' or 'we', count as an answer unless there is a question mark. Tried in the copy: the answers with 'I' or 'we' are taken, seven real questions stay questions, and the two existing checks on answering pass. 'How many steps are left in my recipe' has no 'I', so while job.open is true (nothing said yet about what the app does) such sentences need a wider rule of their own.

Second person: Repeated: answerKind gives 'other' for 'How many glasses I drink', 'What I spend on food' and 'How many steps are left in my recipe'. finds() in features/builder.mjs and server.mjs:1607 send 'other' on as an ordinary question, so the app keeps waiting. bridge/builder/wish.mjs, answerKind, before ASKS: count as an answer without a question mark when it matches ^(?:(?:what|where|when|who)|how(?: (?:many|much|long|often|far)(?: (?!AUX\b)[\w'-]+){0,3})?) (?:i|we)\b, where AUX is is/are/was/were/do/does/did/can/could/will/would/shall/should/may/might/must/have/has/had. Narrower than proposed: 'any three words before I' would also take 'what happens when I press it' and 'what if I miss the train'. Tried as a pattern only: 5 answers are taken, and 'how many glasses did I drink', 'how much water should I drink', 'how long have we got' and 'what if I miss the train' stay questions. Leave the sentences without 'I' alone, or a real question would become the wish.

Files: bridge/builder/wish.mjs, bridge/features/builder.mjs

## tools-2 (hurts): "Remove two minutes from the pasta timer" stops the pasta timer

Steps: Say "set a pasta timer for 10 minutes", then "remove two minutes from the pasta timer". "Delete one minute from the egg timer" and "clear 5 minutes from the pasta timer" are read the same way.

Happens: The glasses show "Pasta: stopped." and the timer is gone. With several timers running, the glasses ask "Which one should stop?".

Should: The timer is not stopped. Either it gets two minutes less, or the sentence is not taken as a timer request.

Proof: Run through toolRequest and makeTools: 'remove two minutes from the pasta timer => Pasta: stopped.', and no timer is left. toolRequest answers {kind:'timer',do:'stop',name:'two minutes from the pasta'}. The loose name match in glasses/timer.js (wanted.includes(label)) then finds 'pasta'.

Proposed: bridge/features/timers.mjs, the DOES loop at lines 99-101: skip the match when the words before 'timer' hold a length of time followed by from, off or of (for example lengthOfTime(got[1]) together with /\b(?:from|off|of)\b/i). Better still, answer do:'add' with negative seconds, never below zero.

Second person: Seen through toolRequest and makeTools: 'remove two minutes from the pasta timer' showed 'Pasta: stopped.' and no timer was left. The 'delete' and 'clear' sentences, and 'from the timer' without a name, are read as stop too. bridge/features/timers.mjs, DOES loop in enTimer: skip the match when the length of time is directly followed by from or off. I tried `&& !(lengthOfTime(got[1]) && /\b(?:from|off|of)\b/i.test(got[1]))`: the timer keeps running, 'remove the two minute timer' still stops it, and tools.test.mjs passes. Leave out 'of' and look only at the text right behind the time, so that a timer's name is not caught. The sentence then goes to the model, which cannot change a timer and might say that it did. So better answer it in code: do:'add' with negative seconds, never below zero, also for 'take two minutes off the pasta timer' (not a timer request today either). That part was not tried.

Files: bridge/features/timers.mjs, bridge/glasses/timer.js

## tools-4 (small): "Set two timers for 5 minutes" starts one timer, named "Two"

Steps: Say "set two timers for 5 minutes". "Set three timers for ten minutes" and "start two timers of 3 minutes" do the same.

Happens: One timer starts, with the name "Two".

Should: That many timers of this length start, up to eight. At the least, the number is not taken as a name.

Proof: toolRequest('set two timers for 5 minutes') answers {do:'start',seconds:300,label:'two'}, and the glasses show 'Two'. 'set three timers for ten minutes' answers one timer with label 'three'.

Proposed: bridge/features/timers.mjs, in the part for one length of time (after line 113): when the sentence is VERB, a number word or figure, then 'timers', 'for' or 'of', and the length, start that many, up to MOST_TIMERS. Also keep number words out of NAMED (line 47).

Second person: timerRequest gives one timer with label 'two', 'three' or '2' for these sentences. 'set two timers for 5 minutes each' is not understood at all (null). bridge/features/timers.mjs, in the branch times.length === 1, before enOne(m): match ^VERB (two..eight or 2-8) timers (for|of) ~( each)?$ and return start() with that many one(times[0]). Do NOT take number words out of NAMED as proposed: tried, and 'set a two eggs timer for 5 minutes' is then no longer understood, while the reported sentences return null and would go to the model. The count match itself was not tried.

Files: bridge/features/timers.mjs

## tools-5 (small): "Restart the timer" or "add two minutes" just after it rings answers "No timer is running"

Steps: Set a pasta timer for one minute and let it ring. While "Time's up!" is on the glasses, ask "add 2 minutes to the pasta timer" or "restart the timer".

Happens: Asking takes the ringing timer away before the request arrives. The answer is "No timer is running. Say "set a timer for five minutes"." Only the swipe up (+1 min) works at that moment.

Should: The timer that has just rung gets the two minutes, or starts again from its full length.

Proof: Seen with makeTools, calling away() as the page does for every question and then take(). 65 seconds after a one minute timer started, both sentences gave 'No timer is running.' Cause: away() in glasses/timer.js line 196 removes the ringing timer.

Proposed: bridge/glasses/timer.js line 196: let away() keep the removed timer as 'just rung' for a minute or two. In take(), before line 110, put it back with rang 0 when tool.do is 'add' (end = now + seconds) or 'restart' and it is the one meant.

Second person: Seen with makeTools: 65 s after a one minute timer, away() and then add or restart both gave "No timer is running." In app.html askText() calls endTool(), which calls tools.away(), before the request goes out. On the glasses a tap stops the ringing timer first, so this is met mainly with a typed question or one that is asked without that tap. bridge/glasses/timer.js: away() remembers the removed timer as { t, at }. In take(), before `if (!timers.length) return tell(t.noTimer)`, for `add` and `restart` within 2 minutes put it back when meant(tool) includes it, with rang = 0 and, for add, end = now(). Otherwise leave it out. Clear the memory on every take() and in forget(). Tried: add gives 2:00 and restart gives 1:00. tools.test.mjs passes.

Files: bridge/glasses/timer.js

## tools-6 (small): A length of time with a thousands comma is read as a decimal: "1,200 seconds" rings after one second

Steps: Type, or have written down from speech, "Set a timer for 1,200 seconds" or "Set a timer for 1,440 minutes".

Happens: The first timer is one second long and rings at once. The second one is 86 seconds long.

Should: 20 minutes and 24 hours. "2,5 minutes" still means two and a half.

Proof: toolRequest('set a timer for 1,200 seconds') answers seconds 1, and 'Set a timer for 1,440 minutes.' answers seconds 86. In makeTools the list showed '0:01   0:01 timer', and two seconds later 'Time's up!'.

Proposed: bridge/features/said.mjs line 29, in number(): when the text matches /^[1-9]\d{0,2},\d{3}$/, remove the comma. Otherwise turn it into a point, as now.

Second person: toolRequest('set a timer for 1,200 seconds') gave seconds 1, and lengthOfTime gave 86 for '1,440 minutes'. As reported, tried: bridge/features/said.mjs, number(): `if (/^\d/.test(s)) return Number(/^[1-9]\d{0,2},\d{3}$/.test(s) ? s.replace(',', '') : s.replace(',', '.'));`. This gives 1200 seconds and 86400 seconds, '2,5 minutes' is still 150 seconds, and tools.test.mjs passes.

Files: bridge/features/said.mjs

## tools-7 (small): The second timer in one sentence is named "An egg" instead of "Egg"

Steps: Say "set a pasta timer for 8 minutes and an egg timer for 6 minutes".

Happens: The list shows "Pasta" and "An egg". Stopping the second one says "An egg: stopped."

Should: "Egg", as when it is asked for alone.

Proof: toolRequest answers the labels 'pasta' and 'an egg', and the glasses show '6:00   An egg'.

Proposed: bridge/features/timers.mjs line 137, second pattern: allow (?:the\s+|my\s+|an?\s+)? before the name.

Second person: Repeated: timerRequest gives the labels 'pasta' and 'an egg' for that sentence. bridge/features/timers.mjs line 137, second pattern of 'plain': (?:the\s+|my\s+|an?\s+)? before the name, and the same in the first pattern after for/called/named. Add the sentence to the timer checks.

Files: bridge/features/timers.mjs
