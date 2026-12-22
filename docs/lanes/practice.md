# Lane "practice"

Practise a conversation, flash cards, help with a decision, and the quiz.

## For the README

**Practise before it is real.** Say "let me practise asking for a raise". The AI plays your
boss and says something. Tap, answer out loud, tap again. After five answers you see one thing
that worked, in your own words, and one thing to try. Then have another go, also with somebody
tougher. It works for interviews, landlords, neighbours, complaints, small talk and more. Swipe up
to say an answer again, swipe down to finish early. Where you cannot speak, type your answer on
the phone.

**Flash cards.** Say "teach me ten Spanish words" or "make flash cards about the periodic
table". Tap turns a card over; swipe up if you knew it, down if not. The ones you missed come
back. At the end you can choose "Keep these cards": they are then a file on your computer,
and "practise my cards" brings each card back on the day it is due (after 1, 3, 7, 14, 30 and 60
days, sooner if you missed it). See, change and delete them on the screen My things, or write
your own there.

**Help with a decision.** Say "help me decide about the job offer", or "help me decide
between the red car and the blue car". You get seven short questions (with two choices, five),
and at the end your own words, for and against. Tap the ones that matter most, and swipe down past the last one to
see just those. The AI takes no part in this and gives no advice.

**A better quiz.** "Quiz me on the planets", or "make a hard quiz about birds". At the end: the
missed ones again, or new questions. The AI writes the questions and still gets some wrong.

## For the security notes

- **Practice conversations.** What the wearer says is turned into words on the computer and goes
  to the chosen model, as a question does; with a cloud service the first screen says so. The
  conversation is held in the page on the phone, sent along with each answer, and gone when the
  practice closes. It does not become part of the ordinary conversation. LM Studio can write what
  it is asked to log files of its own, as it can with every question: a practised conversation may
  then stand there. CanUEven does not write or clear those files.
- **Decisions** use no model. The words are turned into text on the computer and are nowhere but
  in the page on the phone, until it closes.
- **The microphone** in these tools is on only between two taps, while the display says
  "Listening", for 30 seconds at most. A double tap, another app in front or a question from the
  phone page switches it off and throws the recording away. A recording that could not be sent is
  held on the phone until it is sent, said again or closed.
- **Flash cards are kept only when the wearer chooses "Keep these cards"** or writes them on My
  things: plain files in `bridge/kept/cards/`, seen and deleted on that screen, never in the log.
  While Work IQ is on, cards from the glasses cannot be kept. Cards that are kept are not sent
  to a model.
- A line typed on the phone while a practice or a decision asks for an answer is that answer, not
  a question to the model. On the last screen of a decision it is an ordinary question again.
- What goes wrong at a feature's own address is told to the asker and never written to the log,
  and the model is told to stop when the phone goes away.

## Decided here, without asking

- The other person's first line is ours, not the model's, so a practice starts at once.
- What worked and what to try is worked out by code from the wearer's own sentences. A 1.5B
  model asked for advice praised things nobody had said. The model only rephrases one hesitant
  sentence, and that is shown only if it is less hesitant and adds no number.
- Deciding uses fixed questions. Each belongs to one side, so the sorting is always right.
- The quiz asks for the right answer first and code shuffles; a model on this computer is then
  asked its own questions again, and those it answers differently are left out.
- "Practise my Spanish", a speech or a presentation are not taken: the last two are the lane "stage".
- Ordinary sentences stay questions: "the best credit cards", "a decision tree", "help me prepare
  for an interview". "My biology cards" are ours only when a set of that name is kept.
- Closing a practice while the other person is thinking does not call the request back; its answer
  is thrown away when it arrives.
- Shared files: the microphone, `rest()`, `typed()` and `ctx.hear` are used as the lane "interpreter"
  brought them. Changed there: `typed()` may answer null (a question after all) and also reaches a
  tool that a ringing timer covers, and a timer waits while a tool has the microphone.
- `cards.mjs` and `practice.mjs` take `number`, `zhNumber`, `NUMBER` and `unbold` from `basics.mjs`;
  a lane that moves them has to change those two lines.

## What was tried

- **The checks** (`npm test`), with stand-ins: `test/practice.test.mjs`, and additions to the app,
  server and tools checks.
- **Even's simulated glasses**, with a computer voice, the built-in Whisper base and a real model of
  1.5 billion parameters (Qwen2.5 1.5B, run by a stand-in for LM Studio): a practice for a raise, an
  interview and a talk with a landlord, with feedback, redo and early finish; a decision about one
  thing and between two, to the last screen; Spanish and Japanese cards, a round with missed ones,
  "Keep these cards" and "practise my cards"; a quiz to its score and the missed ones again;
  silence, and a double tap while speaking. Two helper agents who had not written it reviewed it,
  one reading the code and one as a wearer in the simulator; what they found is corrected, except
  what stands below. The second tried the version before the corrections. After them the author
  tried the decision, the cards and the silence again there, and, with the development branch
  merged in, an interview with one spoken answer, its feedback and "tougher".
- **The page in Chromium, typing**, with the same model: a practice, a decision and cards in
  Chinese; a whole practice of five answers, a hard quiz with new questions, periodic-table cards.
- **The screen My things in Chromium**: write, change and delete cards, wide and narrow.

Not tried: real glasses, a person's voice, the real LM Studio, a bigger model or a cloud service,
Windows and macOS. Chinese was not spoken, because Whisper base did not understand the computer
voice's Mandarin, and nobody who reads Chinese every day has read the Chinese words.

What does not work well:

- With so small a model the other person sometimes sounds like a helpdesk, gives in quickly even
  when "tougher", and cards and quiz answers can be wrong (one Chinese card said hydrogen is
  "water"). Fewer cards than asked for can come; the first card then says so. "New questions"
  once brought a single one.
- Writing cards or a quiz took 8 to 23 seconds here, and the glasses only say "Thinking...".
- When the request itself is misheard ("Help me decide" became "Hell, me decide"), it goes to the
  model as an ordinary question. The first screen names what is practised, so a misheard scene can
  be seen.
