# The lane "interpreter": two people, two languages

## For the README

**Interpret Spanish.** Say it, and the glasses become an interpreter between you and somebody who
speaks Spanish. Tap, let one of you speak, tap again.

- **What they say** appears on your glasses in your language.
- **What you say** appears on your phone in their language, in letters as large as fit. Hold it out,
  or press **Turn around** and lay it between you. The glasses show it too, with what was heard and
  with what it means when it is translated back ("Means: ..."), so that you can notice a mistake.
- It works out by itself who spoke. If it was wrong, swipe down to the last page and then up
  ("Up: they spoke").
- Either of you can type on the phone instead. **Hide** puts the large words away, **Show large
  words** brings them back. Tap twice on the glasses to end.

**How do I say in Mandarin: where is the station?** shows one sentence, large on the phone and with
pinyin on the glasses, in pieces you can read aloud: 火车站 在 哪儿？ *huǒchēzhàn zài nǎr*. Korean,
Japanese, Russian, Ukrainian and Greek are written in our letters too. Tap to hear the answer.

You can speak English or Mandarin yourself; the other person can speak any of 28 other languages.

**It makes mistakes, and says them just as surely as what is right.** Use short, plain sentences and
read what comes after "Means:". That catches many mistakes, not all. Do not rely on it for medicine,
allergies, contracts or the police: in our own try "Are you allergic to any medicine?" was misheard
and came out as "Yes, it is an antibiotic."

How well a language works depends on two things:

- **Hearing it.** Of every 100 words, the built-in speech model gets this many wrong: English 11,
  Spanish 14, Portuguese 18, German and Italian 26, French 31, Mandarin 39 (characters), Polish 51.
  Czech, Hungarian, Greek, Danish, Romanian and Hebrew are about as bad as Polish or worse.
  Persian and Hindi are hardly understood: type instead. Japanese is sometimes heard as nonsense. A
  larger speech model hears better: with `STT_MODEL=Xenova/whisper-small`, Spanish 9, German 15 and
  French 16. It takes longer.
- **Translating it.** A small model manages Spanish, French, German and Mandarin fairly well (Italian and
  Portuguese should be alike, but were not tried), gets about half of Japanese, Korean and Russian right, and most of Arabic, Polish and
  Finnish wrong. A larger model does better. The glasses say so when you start such a language.

The glasses have no letters for Arabic, Hebrew, Persian, Hindi and Thai. Those words are on the phone
only.

## For the security notes

- The microphone is on only while the glasses say "Listening..." and the phone says so in the other
  person's language, with a red dot: at most 30 seconds after a tap. It goes off with the second tap,
  a double tap, a timer that rings, and when the app is closed or goes to the background.
- Nothing the two say is written to disk or to the log, and it does not become part of the conversation
  with the model. The page holds the sound and words of the last turn, for "it was the other one", until
  the next turn, the end of the interpreter, or 10 idle minutes. The exception: "How do I say ..." is an
  ordinary question, and it and its answer stay in the conversation like any other.
- The other person did not choose a cloud service. So when a cloud service is chosen, or the model or the
  speech server is at an address on the internet (`ALLOW_REMOTE`), the glasses first say where the words
  would go and ask; the phone tells the other person in their language. The computer refuses both the
  sound and the words until that yes, asks again each time the interpreter is started, and asks again if
  the service is changed meanwhile. "How do I say ..." goes where every question goes.
- A speech program of the owner's own (`STT_CMD`) gets the sound without a question: CanUEven cannot
  know what it does with it.
- Between phone and computer the sound and the words travel as questions do: with the bridge key, and
  encrypted only on the "from anywhere" route. While Work IQ is on, plain Wi-Fi is refused. Nothing said
  here is sent to Work IQ.
- What a model writes is put on the page as text, never as HTML.

## What was decided

- The wearer's language is English or Mandarin, by the language of the request.
- A yes to a cloud service holds for one start of the interpreter, not longer: the next person is somebody else.
- Who spoke is told from the language when that is clear, then from what the glasses say (`speakerRole` in
  Even's SDK), then from whose turn it is.
- Pinyin comes from a table (Unihan) and rules, not from the model: a model makes up tones.
- Code looks at every translation: the right letters, not an answer or a refusal, not an example given
  back, not cut off, no numbers lost. It asks once more, and then says that it did not work. "CHECK:" names
  words and a "not" that were lost on the way there and back.
- A speech model that gets stuck and repeats itself is cut to one time.
- "Interpret Finish" opens the list of languages: "Interpret Spanish" was once heard like that.
- The large words are black on white, also when the phone is dark: they are held out to somebody.
- PLAN.md advised to offer only languages that really work, because Spanish, German and French came out
  garbled in its tests. On recordings of people Spanish was good enough, French and German less so. They
  stay, with a plain word on the glasses for each that is often misheard.

## For the other lanes

- `write` in `features/index.mjs` has two new options, `asIs` and `whole`; `hear` is new.
- `glasses/index.js`: `rest()`, `typed()`, `sheet()`, `voice()`, and who is speaking with each piece of sound.
- An error of a feature's own address no longer goes into the log: it can repeat what was said.

## What was tried, with what, and what was not

- `npm test` on Linux; `test/interpreter.test.mjs` is new.
- Even's simulator with a real model (Qwen 2.5, 1.5B) and the real speech model, spoken by a computer voice:
  Spanish and English turns, a wrong speaker put right, silence, a double tap while listening and just after
  a translation, and a Mandarin phrase. A turn took 4 to 8 seconds on four processors without a graphics card.
- The phone page in Chromium with the same model, typed: 390 and 320 pixels wide and on its side, Spanish,
  Mandarin, Korean and Arabic, turned around, hidden and shown again. A Mandarin-speaking wearer there with
  made-up replies only.
- Hearing: 15 recordings of people for each language (FLEURS) with the speech model as it is shipped:
  English, Spanish, French, German, Italian, Portuguese, Mandarin, Polish and Japanese; three of them with
  whisper-small. Each was told apart from English every time. Few recordings, so the numbers are rough.
  For the other languages they come from the Whisper paper; where we measured, ours were often worse.
- Translating: a set of everyday sentences in ten languages with Qwen 2.5 of 0.5B and 1.5B, judged by the
  developer. The 0.5B model is clearly worse. Italian and Portuguese were not in it, nor were the other languages.
- "Interpret ..." for seven languages in two computer voices: 12 of 14 were understood; "Interpret Spanish"
  was once heard as "interpret the issue".
- Two helpers who had not written it reviewed it, one for faults and privacy, one as the wearer. What they
  found was fixed, except this: the list of languages is long and is gone through one swipe at a time.
- **Not tried:** real glasses, so also not whether they tell the two speakers apart; a real phone, Safari;
  two real people; a real cloud service; a larger model; Mac and Windows; LM Studio itself.
- **No native speaker** has read the fixed sentences in the 29 languages, or the readings. Japanese names and
  rare characters are left without a reading.
