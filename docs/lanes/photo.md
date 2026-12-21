# Lane "photo": Look at this

## For the README

**Look at this.** On the page on your phone, press **Take or choose a picture**: a letter, a menu,
a label, a sign. The glasses say "Got it. Tap and ask." Tap, and ask what you want to know: "When
do I have to pay?", "Which dishes contain nuts?" If you ask nothing, the glasses show by themselves
what it is and what matters in it; swipe for more. Every question after that is about the same
picture, until you take another one or are done with it: tap twice, say "forget the picture" (or just
"forget it"), or press **Forget this picture** on the phone. The next double tap closes the app as
always. General questions can still be asked meanwhile, though a small model sometimes refuses them.

- It needs a model that can see. In LM Studio these are marked Vision; the Gemma 4 models that
  CanUEven suggests can. If yours cannot, the phone and the glasses say so, and name one that can.
- Pictures are read only by a model on your own computer or network, never by a cloud service.
- **A small model misreads now and then, and sounds just as sure.** Check amounts, dates and above
  all medicine and allergies on the paper itself. The glasses remind you under every answer.
- The glasses have no camera; the picture comes from the phone.
- If the button does nothing in the Even app, open the same address in the phone's own web browser
  and choose the picture there. Questions from the glasses are then about it too.

## For the security notes

- The page on the phone draws the picture again, at most 1536 pixels on the long side, before it
  sends it. What the camera wrote into the file (place, time, kind of phone) is not sent.
- The picture travels from the phone to the computer like a question: with the bridge key, and
  encrypted only on the "from anywhere" route. While Work IQ is on, it is refused on plain Wi-Fi.
- One picture at a time, in the computer's memory only. It is never written to disk or to the log.
  It goes with the conversation: after 10 idle minutes (a computer that slept counts them too), on Reset, when another model or service is
  chosen, when CanUEven closes, or when the wearer is done with it. (Where conversations are set
  not to be kept, it waits two minutes for a question.) What was *said* about it stays part of the
  conversation until that is forgotten; while Work IQ is on, it is not even put into the conversation, so
  that nothing read in a picture goes along with a question to Work IQ.
- A question that is still waiting for the model when the picture is forgotten is called off, so the
  picture is not sent after all.
- With a cloud service chosen, or a model server on the internet, no picture is taken: the phone asks
  before it sends, the computer refuses, and the part that asks the model refuses once more.
- LM Studio is a separate program and keeps logs of its own. Whether pictures end up in them was not
  checked.

## What was decided

- While a picture is held, every question that no other tool wants goes with it. `last: true` in
  features/index.mjs keeps this feature behind the others, wherever its line stands.
- The first look starts by itself, and a question asked meanwhile ends it.
- The reminder that the model can misread is added by code: under the first look and under every
  answer. Picking out only the questions about medicine and allergies missed some of them.
- Questions with words about allergies or medicine get a stronger reminder: "Do not rely on this". That is
  a list of words; every other answer still has the ordinary reminder.
- Every answer says that a picture is in use and that a double tap forgets it, and the first screen says so
  too. The first double tap then forgets the picture, and only the next one closes the app.
- While a picture is held, "forget it" and short sentences that begin with "forget the" forget it. Speech
  recognition had made "forget the big joke" of "forget the picture".
- With Work IQ on, a question about a held picture is not looked up in Work IQ, and is marked so.
- A ringing timer is not covered by a picture; the picture shows once the timer is stopped.
- Without a picture, only sentences that plainly mean one ("What does this letter say?") get the hint to
  send one. Others go to the model as always.
- Shared code: `forget()`, `last`, `says`, `ctx.stay`, `write({ picture, show, unless })` and a hang-up signal for
  "do/" addresses (features/index.mjs, server.mjs); `sees()` (providers.mjs); `takeOver`'s
  `bringBack` and `PASS` moved to text.js (glasses/); `holds()` (timer.js) and `dismiss()` of a glasses tool; a `picture` step in
  test/try-glasses.sh. In server.mjs the idle time is now also checked by the clock when a question comes,
  an answer cut off by its length ends in "...", and a request that is not valid JSON gets a plain
  answer and leaves none of its content in the log.

## Known limits

- A question asked with the phone's own button during the short moment a picture is on its way is
  answered without it.
- A picture sent while an answer is being written does not cover that answer. The phone says that it is ready.
- The glasses' own line breaking can split an amount after its point ("£86." and "40" on the next line).
  This happens in every answer of the app, not only here, and was left as it is.
- If the phone goes away right after sending, the picture stays until the idle time is over.

## What was tried, and what was not

Tried, with made-up letters, menus, labels and notices drawn for it:

- `test/photo.test.mjs`: the real bridge and the real tool code, with a stand-in for LM Studio.
- A real small model that sees (Gemma 4 E2B, run by the speech library behind a stand-in for LM Studio's
  address, four processor cores): "Got it" after 0.2 s, the first look after about 14 s, answers in
  7 to 11 s. It read an English letter, menu and medicine label rightly. It got the dates in a Chinese
  notice wrong. With an earlier instruction it offered peanut noodles to someone allergic to nuts, and made
  up a phone number for a blank page. After the instruction was changed it names the dishes to avoid and
  says that a blank page shows no number. The allergy answer is still untidy: once it listed the trout and
  only then said that the trout contains nuts. When "nuts" was misheard as "hurts", an earlier version
  offered the trout, and the present one said that the menu says nothing about allergies, though it does.
  The stronger reminder stood under it. So nothing rules such mistakes out. Of three general questions asked with a
  picture held, it answered two and refused one ("How many minutes do I boil an egg?").
- The phone page in Chromium, with a 12-megapixel picture stored on its side; Even's simulator, with
  spoken questions.

Not tried: LM Studio itself (its documentation says it takes JPEG pictures and which models see, but
not the exact form of the request; the usual OpenAI form is used). Real glasses. Whether Even's app
lets the page open the camera or the picture chooser, on iPhone or Android. HEIC pictures.

Two helpers who had not written it reviewed it: one read the code for faults (13 found), one tried it on the
simulated glasses as a wearer would (stuck with a held picture, a double tap that closed the app). What
they found is fixed, with checks, except what stands under "Known limits".
