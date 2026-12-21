# Lane "photo": Look at this

## For the README

**Look at this.** On the page on your phone, press **Take or choose a picture**: a letter, a menu,
a label, a sign. The glasses say "Got it. Tap and ask." Tap, and ask what you want to know: "When
do I have to pay?", "Which dishes contain nuts?" If you ask nothing, the glasses show by themselves
what it is and what matters in it; swipe for more. Every question after that is about the same
picture, until you take another one or are done with it: tap twice while the picture's own screen
is showing, say "forget the picture", or press **Forget this picture** on the phone.

- It needs a model that can see. In LM Studio these are marked Vision; the Gemma 4 models that
  CanUEven suggests can. If yours cannot, the phone and the glasses say so, and name one that can.
- Pictures are read only by a model on your own computer or network, never by a cloud service.
- **A small model misreads now and then, and sounds just as sure.** Check amounts, dates and above
  all medicine and allergies on the paper itself. The glasses remind you.
- The glasses have no camera; the picture comes from the phone.
- If the button does nothing in the Even app, open the same address in the phone's own web browser
  and choose the picture there. Questions from the glasses are then about it too.

## For the security notes

- The page on the phone draws the picture again, at most 1536 pixels on the long side, before it
  sends it. What the camera wrote into the file (place, time, kind of phone) is not sent.
- The picture travels from the phone to the computer like a question: with the bridge key, and
  encrypted only on the "from anywhere" route. While Work IQ is on, it is refused on plain Wi-Fi.
- One picture at a time, in the computer's memory only. It is never written to disk or to the log.
  It goes with the conversation: after 10 idle minutes, on Reset, when another model or service is
  chosen, when CanUEven closes, or when the wearer is done with it. (Where conversations are set
  not to be kept, it waits two minutes for a question.) What was *said* about it stays part of the
  conversation until that is forgotten.
- With a cloud service chosen, or a model server on the internet, no picture is taken: the phone asks
  before it sends, the computer refuses, and the part that asks the model refuses once more.
- LM Studio is a separate program and keeps logs of its own. Whether pictures end up in them was not
  checked.

## What was decided

- While a picture is held, every question that no other tool wants goes with it. `last: true` in
  features/index.mjs keeps this feature behind the others, wherever its line stands.
- The first look starts by itself, and a question asked meanwhile ends it.
- The reminder that the model can misread is added by code: always under the first look, and under
  answers about allergies and medicine.
- With Work IQ on, a question about a held picture is not looked up in Work IQ, and is marked so.
- Shared code: `forget()`, `last`, `ctx.stay`, `write({ picture, show })` and a hang-up signal for
  "do/" addresses (features/index.mjs, server.mjs); `sees()` (providers.mjs); `takeOver`'s
  `bringBack` and `PASS` moved to text.js (glasses/); a `picture` step in test/try-glasses.sh.

## What was tried, and what was not

Tried, with made-up letters, menus, labels and notices drawn for it:

- `test/photo.test.mjs`: the real bridge and the real tool code, with a stand-in for LM Studio.
- A real small model that sees (Gemma 4 E2B, run by the speech library behind a stand-in for LM Studio's
  address, four processor cores): "Got it" after 0.2 s, the first look after about 14 s, answers in
  7 to 11 s. It read an English letter, menu and medicine label rightly. It got the dates in a Chinese
  notice wrong. With an earlier instruction it offered peanut noodles to someone allergic to nuts, and made
  up a phone number for a blank page; the instruction was changed and the first no longer happened,
  but nothing rules such mistakes out.
- The phone page in Chromium, with a 12-megapixel picture stored on its side; Even's simulator, with
  spoken questions.

Not tried: LM Studio itself (its documentation says it takes JPEG pictures and which models see, but
not the exact form of the request; the usual OpenAI form is used). Real glasses. Whether Even's app
lets the page open the camera or the picture chooser, on iPhone or Android. HEIC pictures.
