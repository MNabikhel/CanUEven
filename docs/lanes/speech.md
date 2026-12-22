# Lane "speech": hearing better and sooner

## What the starting chat passed on from the owner

- Because of its licence, **the new model is a choice in Settings ("Hears better"), and Whisper base stays the standard**, for new
  and for upgraded copies. Without the choice nothing of it is downloaded.
- "My words" may be kept on the computer.

The licence: SenseVoice Small comes under the "FunASR Model Open Source License Agreement 1.1" of Alibaba Group. It lets people "use,
copy, modify, and share" the model when the source, the author and the model's name are given. It also says that the model "is provided for
reference and learning purposes only" (in the part about who is liable). CanUEven does not contain the model: a computer downloads
it after the choice. This is a reading by a developer, not legal advice.

## For the README

**Hears better (new).** In Settings, under Speech, you can choose a second speech model. It makes fewer mistakes, above all in Mandarin
and where it is noisy, and has the text ready sooner. It hears English, Mandarin, Cantonese, Japanese and Korean. It is downloaded once
(about 243 MB) after you save the choice, and CanUEven goes on hearing as before until it is there. Untick it to go back; the
downloaded files stay in `bridge/models/sensevoice-small`, and you can delete that folder. The model is SenseVoice Small by FunAudioLLM
(Alibaba Group). It has its own licence, which says "for reference and learning purposes only": read it before you use it for work.

With it, two more things work:

- **Your words show on the glasses while you speak.** For that, the sound goes to your computer as you speak. A recording that you
  call off is not answered, and your computer forgets it.
- **Send by itself**, off at first. After about two seconds of quiet the question goes out without a tap. If you like to stop and think in the
  middle of a question, leave it off, because it can send half of one. The display says "Pause to send, or tap." when it is on. A lone
  "Hello" or "Um" is not sent by itself.

**My words.** On My things, add the names and words the glasses should hear correctly: people, places,
products. If one still comes out wrong, write next to it what the glasses showed instead. The list stays on
your computer, and you can remove one word or all of them.

It helps most in English and with "Hears better". With the standard model, Mandarin names are only put right when you have written next to
them what the glasses showed instead.

Lines to change: "stopped and not sent" stays true as it is with the standard model; add "(with Hears better: not answered, and
forgotten by your computer)". New settings: `BETTER_HEARING` (`1`: the choice above) and `SEND_AFTER_PAUSE` (`1`: works only with it).

Credit, which the licence asks for: "Speech is turned into text by SenseVoice Small, by FunAudioLLM (Alibaba
Group), <https://huggingface.co/FunAudioLLM/SenseVoiceSmall>, in the form prepared by istupakov,
<https://huggingface.co/istupakov/sensevoice-small-onnx>. Licence:
<https://github.com/modelscope/FunASR/blob/main/MODEL_LICENSE>."

## For the security notes

- **Sound, with the standard speech model**: as before. Nothing leaves the page until the question is sent. At each recording the page first
  asks the computer, without any sound, whether it listens along; the answer is no.
- **Sound, with "Hears better"**: while the microphone is on, the page sends the sound to the computer about four times a second.
  It is held in memory only, never written to disk and never logged. It goes when the question is asked, when
  the recording is called off, when settings are saved, at "New conversation", or 20 seconds after the last
  piece. At most four recordings of 30 seconds are held. The microphone stays on no longer than before.
- **With Work IQ on**, sound is taken only over an encrypted connection, as questions are. A check covers it.
- **The words so far** go back to the page and to nobody else. The AI model gets a question only when it is sent.
- **My words** is one plain file, `kept/my-words.txt`, written only when the person presses Add, and readable
  only by them on Linux and a Mac. The phone cannot read or change the list. It is never logged and is not
  sent to a speech server set with `STT_URL`.
- **The model of "Hears better"** is downloaded only after that choice. Taking the choice back stops a download under way. It comes from one fixed version on huggingface.co. Its size and SHA-256 are written in the code. A file
  that is not exactly the same is thrown away. A file damaged later, that no longer opens, is downloaded again.
- **No new package.** `onnxruntime-node`, which runs the model, was already installed as a part of the speech library.

## What was decided, and why

**The model.** The same first 40 real recordings of each set, on 4 cores of an ordinary server. "Mistakes" is
the share of words (English) or characters (Mandarin) that came out wrong.

| Recordings | Standard: Whisper base | Moonshine base (English only) | Moonshine streaming small (English only) | **"Hears better": SenseVoice Small** |
| --- | --- | --- | --- | --- |
| English, commands at home (SLURP) | 40% | 41% | 35% | **24%** |
| the same with street and room noise | 61% | 53% | 56% | **35%** |
| the same with other people talking | over 100% | 85% | 92% | **48%** |
| English, calls to a bank (MINDS-14) | 16% | 22% | 17% | **14%** |
| Mandarin, read aloud (AISHELL) | 16% | - | - | **4.5%** |
| the same with noise | 67% | - | - | **5.6%** |
| the same with other people talking | 46% | - | - | **7.3%** |

All recordings of the sets (120, 50, 80 and 50) gave SenseVoice 23%, 14%, 3.8% and 6.8%. Moonshine is shown in
its better form (a full-size encoder); the smaller one was mostly worse. So one model does both languages, and a separate
English one is not needed. SLURP was recorded across a room and is hard: 24% is a good result there, and still one word in four.

**Speed**, with nothing else running: a short question takes 0.12 to 0.13 s (Whisper base: 1.1 to 1.2 s, without the time
it needs to find the language), 30 seconds take 0.7 s. 200 of "My words" add less than 0.05 s. The model uses about 450 MB of memory.
Over the real bridge, with recordings played at their own speed, the text was there 3 to 11 ms after the tap.
That is when the person has stopped speaking a moment before; a tap on the last word waits for one more look, about 0.15 s.

**Long questions** are cut at the quietest moment after 5 to 12 seconds and read in parts. In one piece, joined Mandarin
recordings of half a minute had 48% mistakes; in parts, 7.5%.

**My words.** 220 recordings with 15 or 20 names on the list: a name was put right in 12 of them, and none was put where it was
not said. A reviewer saw one wrong insertion with computer voices. That is with "Hears better".

With Whisper, the names are given to the model before the question. Real recordings, with 13 to 15 names on the list:

| | Without | With the names |
| --- | --- | --- |
| English, 31 commands with one of the names in them | 41% | **33%** |
| English, 28 commands without any of them | 39% | 40% |
| Mandarin, 45 sentences, 5 names, four of them spoken | 15.6% | 17.1% |

So Whisper is told the names for English only. A list longer than about 100 of Whisper's word pieces (some 30 names) is cut there: the first
ones count. The spellings under "What the glasses showed instead" work for every name and language.

**Sending after a pause**: 2 seconds without a word, 3.5 after a word such as "the" or "is", 2 more where it is not
quiet. A tap in the first 1.2 seconds of an answer that went out by itself is ignored: it was meant for the question.

**Where it meets the other lanes** (merged and checked with 9ac55d9): while the touchpad is held, only letting go sends, never
a pause. With "Hears better" the interpreter hears English, Mandarin, Cantonese, Japanese and Korean with that model, and any other language with
Whisper. The hearing figures in `docs/lanes/interpreter.md` were measured with Whisper. `transcribe(pcm)` answers as before. With "Hears better" it is about nine times quicker, so captions can use it more often.

## What was tried, with what, and what was not

- The checks (`npm test`), with a made-up model; new ones in `test/hearing.test.mjs` and `test/app.test.mjs`.
- The real model on this Linux computer, with the recordings above, and in Even's simulator: English and Mandarin, short and
  half a minute long, with a tap and by a pause. The answers came from a stand-in for LM Studio.
- The real start file on Linux (`test/real-start.mjs`): first start, second start, update. It downloaded the real model.
- My words and Settings in Chromium, wide and as narrow as a phone.
- Two reviewers who had not written it: one for faults and promises, one as the wearer in the simulator. What they found in
  this lane was fixed, apart from the list below; the fixes were not given back to them.
- After the merge: `npm test` (664 checks), and again the simulator (both languages, by a pause) and the screens in Chromium.
  The interpreter with the real new model was not tried, only with stand-ins.
- After it became a choice: `npm test` (668 checks). In Chromium, with the real download: chosen, progress shown, "In use.", and taken back.
  In the simulator, an English recording with each model: the words came while speaking with "Hears better", and nothing before the tap with
  Whisper. My words with the real Whisper over the bridge. The real start file on Linux once more (it downloads Whisper only).
  The two reviewers did not see this last change.
- After the second merge (53868f1): `npm test` (797 checks), one English question in the simulator with "Hears better", and My things and
  Settings in Chromium. The talks and the practice of the other lanes were not tried with the new model.
- After the third merge (9ac55d9: captions, answers, steps): `npm test` (943 checks), and in the simulator, with the real models, one English
  question with each by a tap and one in Mandarin by a pause. The words while speaking now stand on the answers' three-part screen: at most five
  lines of them, the newest. A tap in the first 1.2 seconds after a question went out by itself does not stop its answer. Captions were not
  tried with the new model.

Not tried: real glasses and a real phone, Windows and a Mac (the model was not run there), a slow or old computer, Cantonese, Japanese
and Korean, one person speaking freely for half a minute (long questions were joined recordings), a full disk. Nobody who speaks
Mandarin has judged the texts.

### Known weaknesses

- **Computer voices are heard badly**: "Set a timer for five minutes" from espeak came out as "S a timer for five minutes",
  and "Help" as "Hell". Use real recordings for tries, not `say`. Real people lose a first word at times too ("turn on" became "join on").
  The question "Did you mean...?" from PLAN.md would help; it is not built.
- Words can change on the display while you speak, because each look reads the last part again.
- Sending after a pause can still cut off someone who stops for more than two seconds in the middle of a sentence.
- With the setting on and nobody speaking, the microphone stays on for the full 30 seconds, as before.
- A double tap while speaking closes the app; there is no "throw this away and start again". Two quick taps replace an answer with
  "I didn't hear anything". Both were so before and belong to the lanes that own the touches.
- "Listening...", "Tap to send." and the like are in English for Mandarin speakers too, as all fixed texts of the page are.
