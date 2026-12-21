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
and at the end your own words, for and against. Tap the ones that matter most. The AI takes no
part in this and gives no advice.

**A better quiz.** "Quiz me on the planets", or "make a hard quiz about birds". At the end: the
missed ones again, or new questions. The AI writes the questions and still gets some wrong.

## For the security notes

- **Practice conversations.** What the wearer says is turned into words on the computer and goes
  to the chosen model, as a question does; with a cloud service the first screen says so. The
  conversation is held in the page on the phone, sent along with each answer, and gone when the
  practice closes. It does not become part of the ordinary conversation.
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
- Added to the shared files: `ctx.heard` (sound to words); a tool's `rest()` and `typed()`; `post`
  sends bytes; a timer no longer takes the display while a tool has the microphone.

## What was tried

