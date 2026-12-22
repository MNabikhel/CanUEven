# Lane "answers": every answer, better

## For the README

**Reading an answer.** Your question appears at the top of the display as soon as it has been
heard, so you see at once if it was misheard. The answer writes itself below it. A long answer
becomes pages: the bottom line says "1/3", and a swipe down turns the page. Nothing is cut off.

- **Tap while it is thinking or writing** to stop it. What is already there stays.
- **Swipe down on the last page** to hear more about it. The model is only asked then.
- **Swipe up** when something else is on the display, to get the last answer back.

**Changing an answer, without speaking.** Open the glasses' own menu (tap, then press and
hold): Shorter, Explain simply, In Mandarin (or In English), That's not what I said, New
conversation, Help. You can also just say it: "shorter", "explain that simply", "say that in
Mandarin", "tell me more", "new conversation". On the phone the same things are buttons under the
answer.

**If it heard you wrong**, say "No, I said Australia". CanUEven puts the word in your question
right, answers again, and forgets the misheard question. Or choose "That's not what I said" and
say the whole question again.

Small models sometimes make things up when they are asked for more. The first page is the part to
rely on most.

## For the security notes

- An answer now travels to the phone piece by piece as it is written, over the same connection
  and with the same key as before. The model's thinking is only sent when "Show the model's
  thinking" is on.
- "Shorter", "more" and the like never take the answer from the phone: the phone sends only which
  answer it means (a random name), and the text comes from the conversation in the computer's
  memory. Once that is forgotten (the idle time, New conversation, switching Work IQ, another
  model or service), it cannot be sent anywhere, so an answer from Work IQ cannot reach a cloud
  service this way.
- With Work IQ on, an answer that came from company data keeps its "(from Work IQ)" when it is
  shortened, translated or added to, and the line stands on every page. Unencrypted connections
  are refused here as for any question.
- While a Work IQ answer is being written, and after it was stopped, the bottom line says "(source not known
  yet)": whether it was looked up is only known at its end. A stopped one counts as company information
  from then on.
- An answer stopped with a tap stays in the conversation as far as it was read, in memory only. The
  last question is remembered too, for "No, I said ...", and forgotten with the conversation.
- With a cloud service, "more", "shorter" and the like send the answer and its question to it again,
  as a follow-up question always did.
- "That's not what I said" starts the microphone after a touch on the menu; the display says
  "Listening". Opening the menu over a recording switches the microphone off.

## What was decided

- The display has three texts (dim, bright, dim), changed one at a time. The whole page is built
  anew only when a tool needs all the room or the menu's words change.
- A page is 7 lines although 8 fit, counted with letter widths measured in the simulator. A text
  that does not fit would swallow the swipes.
- While an answer is on the display a swipe turns its pages, also when a paused talk waits behind it. On the
  first screen a swipe brings the talk back.
- The page being read never moves by itself. "More" starts on a new page and turns to it.
- A tap within 0.4 s after the last word is taken for a late "stop", not for "talk".
- "That's not what I said" is about the last question asked, also when it was stopped before an answer
  came, or opened a timer. The question before it stays. Leaving the app calls the microphone off.
- Numbers are put right as numbers: "No, I said 30" after "Set a timer for 13 minutes".
- With FORGET_AFTER_MIN=0 nothing is remembered, so an answer cannot be changed or put right.
- All phones on one computer share one conversation, as before: "shorter" said into one phone is about
  the last answer given to any of them.
- A swipe within 0.6 s after turning a page does not ask for more.
- "Shorter" and the others are asked in the language the reply must come in; a reply in the wrong
  language is asked for once more. Qwen 2.5 1.5B answered in English without this.
- "No, I said ..." is worked out by code (the words that sound most alike are replaced), not by the
  model. When nothing sounds alike, the model gets both.
- "Great question!" and "Okay, here is the explanation:" are left out in front of an answer.
- Help asks "help"; the lane "touch" answers it, and "new conversation" said out loud too.
- The one-line tips of "touch" stand on the last page of an answer, only where they fit under it. They
  are not read out, and go when the answer is changed.

- "Shorter" and the other changes, chosen while the answer is still being written, wait until it is
  there; the bottom line says which one is coming. A tap calls both off.
- "More" leaves out sentences the answer had already, and goes on where a stopped answer broke off.

For other lanes: `pages(text)` in `glasses/pages.js` cuts a long text into pages. `show(text)` in `app.html` shows a message, `ctx.keepInTalk(q, a)` makes a feature's
answer one that "Shorter" works on, and an answer with `forget: true` makes the page drop the last card.

## What was tried, and what was not

- **Checks:** `test/answers.test.mjs`, and new ones in `app.test.mjs` and `workiq.test.mjs`, with stand-ins for
  the model, the Even app and Work IQ.
- **Even's simulator 0.9.5, real Whisper (base) and a real small model (Qwen 2.5 1.5B on a processor
  only), questions spoken by a computer voice:** a question appearing before its answer, stopping while
  thinking and while writing, more, every item of the menu, "No, I meant Australia", "tell me more" and others
  said aloud, silence, a timer and then a question. With a stand-in model that writes a lot: an answer of five
  pages, turning pages while it is still being written, and the thinking shown.
- **After merging the development branch** (at 53868f1: look, touch, photo, kept, sure, interpreter, stage, practice, papers):
  all checks (806); in the simulator, with the same real model: the first steps, an answer with a tip, more, the menu,
  Shorter, holding to talk, help, back to the answer, a new conversation. The interpreter, pictures, what is
  kept, talks, practice and papers were only run by the checks after the merge, not in the simulator.
- **Chromium:** the page on the phone and "Try it".
- **Two reviewers who did not write it** (one hunting faults, one wearing the simulator) found about 25 things.
  Fixed, most with a check that failed before the fix, except those below.
- **Waiting** on that slow computer: the question shows about 2 s after the tap, the first words of the answer about
  half a second later.

Known, and left as it is:

- The computer voice is often misheard. "No, I said Australia" became "No, I'm not really a..." in all five
  tries in the simulator; "No, I meant Australia" worked in one try and was misheard in another. What is misheard that badly is
  answered as a question. The menu's "That's not what I said" always works. Nobody has tried it with a real voice.
- "Shorter" after something that is not in the conversation (a passage from a paper, a timer) goes to the model as an
  ordinary question, and it may shorten the answer before that.
- A running timer is not shown while an answer is on the display. Its alarm still comes.
- A last page can hold only a few words.
- Small models repeat themselves, get facts wrong, and write "238, 000".
- Error messages are in English only.

Not tried: real glasses, a real voice, spoken Mandarin with the usual settings, a cloud service, Work IQ in the
simulator or for real, a lost connection outside the checks, LM Studio itself, Windows and Mac.
