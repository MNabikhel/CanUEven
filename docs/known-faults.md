# Known faults of version 0.7.4

These are things we know go wrong. They were found by trying sentences on the app's own code and on the
screens of the glasses as the code draws them (a few on the computer's page in a web browser), with a
stand-in for the AI and made-up data. A "stand-in" is a small program that answers in place of the real
thing. The list was not made with real glasses. Only what is said below about sentences in your own words comes from a
real AI, one small model; what others do is not known. The list was made for version 0.6.0 and gone through
again for 0.7.0. For 0.7.1 to 0.7.3 only what those versions changed was looked at again; for 0.7.4 also many everyday sentences and screens. Entries marked "not tried again" are carried over. There can be faults that are not on it.

**What helps most:** look at the screen after you ask for a change. Where "undo" does not bring something
back, say or type the change again.

## The wrong thing is done, or something is replaced

- **One reminder at two times.** Say each time in a sentence of its own, and read what the glasses show before you tap.
  - For another day, only one of the times is offered, with odd words. "Remind me tomorrow to take my tablets at 1 pm and again at
    9 pm" offers only 9 pm, 提醒我明天下午一点和晚上九点吃药 only 1 pm.
  - For today both are set only when both are still to come and at most twelve hours away. At 8 in the morning "remind me to take
    my tablets at 1 pm and again at 9 pm" sets neither, and it says so.
- "Clear my shopping list" (or 清空购物清单) when you also have to-dos: they are one list, and a yes empties
  both. It asks first and says how many things there are.
- 新建一个旅行清单 ("make a new travel list") with a list open: the AI's new list takes its place on the
  screen. 撤销 ("undo") brings the old one back.
- It offers a line ("Did you mean ...?") and you say "yes, but make it thirty": a timer that is already running is
  set to thirty minutes. Say "no" and then the whole order again. "Undo" puts the timer back (not tried again).
- "Add apples, I changed my mind": the apples are added. "Add apples, never mind" adds nothing. And "set a five
  minute timer, I changed my mind" starts a timer with that name. "Undo" right after takes either back.
- 加苹果，改主意了，加香蕉 ("add apples, changed my mind, add bananas") adds both.
- "Set a ten minute timer and add milk to my list and what's the capital of Peru", then "no, I meant Chile": milk is on the list
  twice. Tick one off.
- A reminder can lose its end when that sounds like a question: "remind me in three hours to ask the doctor for the results and
  what do they mean" keeps only "ask the doctor for the results", and the rest goes to the AI. "And what they mean" stays in it.
- With two phones connected, "put that on my computer" takes the last answer either phone was given, also when it was
  the other one's.

## The screen says something that is not so

- With two phones connected, "forget everything" said on one of them leaves the last answer on the other one's glasses for up to
  half a minute. Deleted on the computer, it goes from both at once.
- On a slow connection, the sentence that confirms "forget everything" can be missing: the first screen comes instead. It was
  forgotten all the same.
- A timer or a list that you ask for in the same moment in which Work IQ is switched off or "This conversation" is deleted on
  the computer is not set, and nothing says so.
- The chat on the computer, open in a second window, can say "Answered on this computer." for 3 to 4 seconds after you
  chose ChatGPT or Claude. What you ask in that time goes to that company.
- "Forget what I said" typed on the computer leaves the last answer on the phone's page. The AI no longer gets it. To clear the
  page, press **New conversation** there or ask something else.
- "Forget everything" also calls off the reminders that apps had set, such as one of Promises, and does not say so. Open the app
  once, and it sets them again.
- "How long is left" can say "No timer is running" although something is: in a focus session right after you cancelled a timer, and
  with the app Focus Tree. The first screen shows the time.
- A line that an app put on the first screen of the glasses can stay the old one after you change or end the thing on the computer,
  a dinner in Ready Together for example. Open the app on the glasses to see what holds.
- After you set a timer, "That is not what I said" takes the timer away but does not say so.
- "Take the eggs off" twice, then "undo": it says "That cannot be taken back."
- With an app open on Try it, "make it red" typed on Settings or Home changes nothing, and the page does not say so: the
  sentence goes to the AI, which may claim that it did it. Name the app, or type it on Try it.
- With no AI chosen, a wish for an app that fits none of the ready designs is answered "Building it now" or "Building your
  app". Nothing is built: the screen **Apps** says so. Choose an AI first.
- "Change Promises: show the days in red" typed on Settings does not change the app. Say "change my Promises app: ...".
- When LM Studio asks for a token, a question typed on **Home** is answered "No AI is chosen", and "why does it not answer" tells
  you to download a model. You need neither: the headline above says what is really wrong.
- A wrong key for Claude or ChatGPT, typed on **Home**: it says "Check it in the settings", but the key was not saved there. Put it
  right in the field on Home.
- With too little memory for a model, the ready-made question "What is LM Studio?" still says to install it. Use Claude or ChatGPT
  with your own key, as the line above it says.
- When Home says for a moment that CanUEven has stopped and you type "no" then, the chat can say "Nothing was done" while a
  question such as "Delete ...?" stays open. Look at the display before you tap.
- With no AI chosen yet and Home scrolled down, the line that says what rings is not in sight.
- With Traditional Chinese chosen, a timer that rings on the computer's page can say so in Simplified characters.

## Dead ends

- "Which one should I choose", "is my computer good enough" and "do I need glasses", typed while no AI is chosen, get no real answer.
  In short: LM Studio is free and the most private, but needs memory (Home says if yours is too small); Claude and ChatGPT need a
  key that costs money. You can try CanUEven without glasses, under **Try it**.
- "How do I get a key", typed on **Home** while no AI is chosen, takes you to Settings, where no field for it is in sight. Go back to
  Home: the field is there.
- "How do I close CanUEven", typed on the computer, is answered for the glasses. On the computer, close the small start window.
- A network that takes the connection for the speech model and then sends nothing: it can take five minutes until the
  start window and Home say that it did not work. After one minute the start window says that nothing has arrived yet; Home
  goes on saying that it is being downloaded.
- A company's Mac can need minutes to say which certificates it trusts (others measured 5 seconds to two and a half minutes). The speech
  model waits for that; everything else goes on. After five minutes that try counts as failed, and the next one uses the answer.
- Where a company's own certificate depends on another one, and only the first is on the computer's list, Node.js refuses it. CanUEven then
  says that it is not among the certificates this computer trusts. IT has to add the other one too.
- "Set two timers ten minutes rice twenty minutes pasta", heard without a comma: both run, but without their
  names. Say each name before its time: "set two timers rice ten minutes and pasta twenty minutes".
- "Delete the push-up app" or "open my push-up app" when the app is called "Push-Up Counter": it says there
  is no app "push-up". Use the app's full name.
- After five questions typed on the computer, "put that on my computer" on the glasses says there is no answer. Ask
  again on the glasses first.
- "Keep it" typed under "Keep this?" says there is no answer to keep. Press the button. With a long note, scroll inside
  the words to reach it.
- A text from the glasses that arrives while you look at another browser tab puts its dot on the tab only when you come
  back. The end of a focus round is shown on Try it only.

## Everyday sentences it does not understand

The sentence goes to the AI instead, or nothing happens.

- "Sorry, forget what I just said", "forget I asked" and 删掉我说的话 ("delete what I said")
  forget nothing, also when the answer sounds like it ("OK."). Say "forget what I said", "delete my questions" or "new conversation" (新对话):
  the glasses then say "Earlier questions are forgotten."
- A question said in one breath with a reminder can end up in the reminder and get no answer: "remind me in ten minutes to check if
  the rice is done and tell me a joke", or 三小时后提醒我吃药。秘鲁的首都是哪里？ Ask it by itself.
- "What's running" goes to the AI, which cannot know. The first screen shows only two things at a time. "Show my timers", "show my
  stopwatch" and "show my list" bring up the others.
- "Which model answers?" gets advice and no name on the computer; on the glasses it goes to the AI, which may make one up. So does
  你现在用的是哪个模型. Home shows the name.
- "How much longer" in a focus session goes to the AI, which cannot know it. "How long is left" shows it.
- 煮面八分钟 ("noodles, eight minutes", without the word for timing) makes a reminder, not a timer, so
  "cancel all timers" leaves it. The answer says so.
- "Cancel my alarm for 9:30" with a timer called "catch bus 930" running: it is not stopped.
- "Cancel all my timers, and my reminders" leaves the reminders you saved. The answer says so, and what to say
  to remove them.
- When the app maker has asked you something and timers are running, "cancel both" or "stop everything" is
  taken as your answer to the app maker, and the timers stay.

In your own words it offers a line to tap more often than before, but not always the right one. In a test with
one small model, 43 of 60 orders were done or rightly offered, 5 got only a wrong line, 1 was done wrongly and 11
got nothing useful ([the test](tested.md#the-assistant-with-a-real-model)). For example:

- With two lengths in one sentence ("the parking is paid for two hours, so nudge me after an hour forty-five")
  it may offer the wrong one. Read the line before you tap.
- Asked "my reminder for the parents' evening, was that half six or seven", it offered to cancel the reminder.
- "My brother always sets a timer for his tea, two minutes exactly" starts a timer. So do "Give me five minutes,
  and I'll be with you" and "just five more minutes, Mum". "Give me two secs" starts one of two seconds, which
  rings at once; "give me a sec" starts nothing.
- "Give him another five minutes", said while a timer runs, makes that timer longer. The answer says so, and
  "undo" takes it back.
- 意面还硬着呢，再来两分钟 ("the pasta is still hard, another two minutes") starts a second timer. With 再加 instead
  of 再来 the pasta timer gets the two minutes.
- The AI sometimes writes "I will remind you at noon" when no reminder was made. A real one is shown as a reminder.

## After the update from 0.6.0, until you scan the code again

- A page that stayed open on the phone during the update does not say that its code is old until you open it again,
  and the start window does not say it either. Home on the computer does.

## After you switch Work IQ off (not tried again)

- On a list kept from before, "delete the first one", "the eggs are done" and "got eggs" do nothing. "We
  need bread" does add.
- A timer that was paused before stays paused when you say only "resume" or "continue". "Resume the timer"
  works.

## When your ChatGPT account has no credit left (computer's page, not tried again)

- 怎么添加日历 and 怎么加日历 ("how do I add a calendar"): you get only the message about credit. The same
  question in English is answered.
- "How do I connect my phone", when a phone cannot reach the computer: the answer says "Home says why", but
  Home shows the credit problem instead.
- "How do I add credit?": you get only the credit message, with none of the steps.
- "Can you help me write a sick note": the built-in help offers things that have nothing to do with it
  ("where are my notes", "an app for shopping").

## The first steps and the connection

- After CanUEven was closed and opened again, timers and lists that are still on the glasses are lost if you scan the
  code at once. Leave the page on the phone open and wait two minutes before you scan. The glasses say so if they are gone.
- After the phone locks or its page is closed, Home takes a bit more than a minute to show the code again, and can still say
  "Ready" until then. **Show the code for the phone**, under the title, brings the code at once.
- When CanUEven is started again while the phone is connected, Home can say "Put your glasses on" for about 15 seconds.
- At rest, a short gap in the Wi-Fi can show "Not ready: Can't reach the computer." It goes by itself.
- When a timer rings over the message "That needs an AI", the line with the touches is missing afterwards. The touches work.
- With the list of models left open on Home, the code for the phone can come back half out of sight. Scroll down, or press **Hide
  the choice**.

## The apps that come along

- When a connected calendar's address no longer works, **Home By** shows "a sample day" that is not yours, and
  **Next Meeting** and **My Week** say that no calendar is connected. **Connectors** says what is wrong.
- "What are my reminders" names only your own reminders, not those an app has set (Promises, Door Run, Paper Kites).
  They still come while CanUEven runs. After it was closed, open Promises or Door Run once so
  that it sets them again. Paper Kites does so only when you note or change something in it.
- Promises: "today at midnight" and "today at 8 in the evening" get no time and no reminder. 今天三点接孩子，不对，四点半接
  ("pick up the child at three today, no, half past four") reminds you at three.
- Time Plan: "report from ten to eleven, emails" can put things in the wrong order.
- Last Time finds a thing by the words it was noted with. After "gave the baby a bottle", "when did I last feed the baby"
  says "Not noted yet", although it is there. The same with "I took my medicine" and "when did I last take my pills", and
  with 给宝宝喂奶了 and 上次喂宝宝是什么时候. Ask with the same words, or open the app and look at its list. **Do not go by "Not
  noted yet" alone before you give a medicine again.**
- **Last Time:** its screen "Did you do it now?" is open, you ask it a question, and the answer goes away after about 4
  seconds. A tap in that moment notes the entry on the screen as done now.
- **Last Time,** asked while it is closed: the answer is right, but a tap then opens the list on the newest entry.
- Ready Together: "start chicken now" can come once more after you said that the chicken is in. Tap OK.
- Ready Together: on the screen "NOW: start potatoes", a swipe down takes back the start of the dish before, and the screen does not
  say so. Then say "the chicken is in" again: it counts from that moment, so dinner can move.
- Ready Together: "the potatoes are in" said twice, then a swipe up: it says "Taken back", but they stay started.
- Money Tank: "got my 50 deposit back" still counts as spent. A swipe down ("take back") undoes it. After "I spent 12 on lunch", "no, 15"
  counts as one more expense: open the app, swipe down until both are taken back, and say the right one.

## Making an app by talking

- While an app is being made, "call it Bird Book" and then "make the number bigger": only the second is kept, and
  you are not told. A name, a length or a number, and "also show ..." are kept together; any other wish takes the
  place of what was kept before. The line "Then: ..." shows what is kept. Say the rest when the app is ready.
- Once you have said yes to a cloud service, a private sentence that sounds like a change ("add my blood
  pressure numbers") is sent without asking again. [security.md](security.md) says so (not tried again).
- "Can you add a reminder line" is taken for a reminder: it asks "When?". "Get rid of it" closes the app and
  does not delete it.
- When you change an app that came with CanUEven, you get your own version, and it starts empty. Nothing is lost: what you had
  entered is still in the original, which stays in the list.
- On the computer, a double tap on an app's screen while it is being changed closes the app. If the change then fails, the display
  stays without it. Press **Apps** and open it again.
- After you tap in an app that was just changed, "undo that" says a tap cannot be taken back, but not what does
  work: "undo the last change to", and the name of the app.
- On a very slow connection: if you tap an app twice quickly and then, within a fraction of a second, say a
  change to it, one of the two taps can seem to be missed. The screen then shows the number that is really
  kept (not tried again).

## Timers and lists

- A timer runs and the phone's page is loaded again: a question about it in the first seconds can get "No timer on this
  page". The timer still runs; "show my timers" shows it.
- A double tap on a paused timer takes it away (the screen says "Double tap: remove"). A tap on the next
  screen brings it back, but saying "undo" does not.
- A timer you try on the computer's first page, before an AI is ready: if the AI becomes ready while it runs, that
  page changes and you do not see there that the time is up (not tried again).
- With a timer running, 不对，应该是四十分钟, 说错了，应该是四十分钟 ("wrong, it should be forty minutes") or 不对，是五十分钟 ("no, it is
  fifty minutes") starts a second timer and leaves the first one running. 改成四十分钟 ("change it to forty minutes") changes it.
- 我在看牙，要半个小时 ("I'm at the dentist, it takes half an hour") starts a timer of its own.
- Timers and lists come back after a reload as long as CanUEven on the computer keeps running. With two pages open at
  once, or right after "forget everything", look once whether they are there.
- English and Mandarin in one sentence, as 帮我 cancel 十分钟的 timer, can start a second timer instead of ending the first.
- A timer cannot be renamed by voice.
- The words of a long reminder are cut off after about 37 characters, also when it rings. Put what matters first.
- 开始计时器 ("start a timer") and then 十五 ("fifteen") starts none. Say 十五分钟 ("fifteen minutes").
- A reminder without words ("remind me today at 11 pm", 十分钟后提醒我) can be stopped by "stop the timer".
- 把第一个计时器关掉 ("turn the first timer off") with one timer and one reminder says there is none, and changes nothing.
- "Stop it." closes the open app, also when you said it to somebody else in the room.
- After you choose to delete on the warning screen before ChatGPT or Claude, timers and lists can stay on the
  glasses for up to 30 seconds (not tried again).

## Privacy and smaller things (not tried again)

- A wish for an app with something private in it is noticed only by a list of words. "I have diabetes", said
  in answer to the app maker's question, goes to the company you chose.
- With an app open that asks to be talked to, a line typed on the computer's page under **Try it** (for
  example "write a poem about the sea") goes to that app.
- "Why is that?" after an app's answer reaches the AI without that answer, and the screen does not say so.
- The app **Home By** says "sent on to todos" on its permission screen, where the rest of CanUEven says
  "To-do". This was seen in a test.

## Not checked

- Whether the app **Money Tank**, asked to send "only the newest", sends the oldest entries (it would take
  about 50 entries to see).
- The standard speech model's two large files are checked by their size, the small ones for being readable, and neither against a
  fingerprint. A network that changed one on the way and kept its size would not be noticed. The files of "Hears better" are
  checked against a fingerprint each.
- "Add one glass of water" with a water counter app open (no real water counter app was at hand).

For developers: the checks in `bridge/test/together-bytes.test.mjs` can fail on a very busy computer and
pass when run alone.
