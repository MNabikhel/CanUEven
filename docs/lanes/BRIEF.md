# Building the next version side by side

Working notes for the chats that each build one feature. This folder goes away before a
release; nothing here is for users.

The goal, in the owner's words: the best software for these glasses, with features nobody
thought of. In practice: a small number of things that work every time, start with one plain
sentence or one touch, and look finished. A wearer has their hands busy and their eyes up.

## How a lane works

1. Your lane has a key (below) and the branch `claude/lane-<key>`, started from the
   development branch `claude/peaceful-gates-7kx47g`. Push only there. Never push to another
   branch, open a pull request, merge, release or raise the version.
2. Read `CLAUDE.md` (its rules hold), `bridge/features/index.mjs`, `bridge/glasses/index.js`,
   `bridge/panel/index.js`, `docs/security.md`, and the parts of the code you touch.
3. Build it so that it works for real, with checks in `bridge/test/<key>.test.mjs` (add the
   file to `npm test` in `bridge/package.json`). Try it on the simulated glasses with
   `test/try-glasses.sh` and look at the pictures; try screens in Chromium.
4. The owner asked for many agents: use helper agents freely. At least two that did not write
   the code read it before you finish: one looks for faults and broken promises (security,
   privacy, what happens when the computer, the model or the phone goes away), the other is
   the wearer, who tries it in the simulator and says what is confusing, slow or ugly. Fix
   what they find. A fault gets a check that fails before the fix.
5. Merge the development branch into yours before the end if it has moved, run `npm test`
   once more, commit, push. Then tell the chat that started you, once, with `send_message`:
   the commit, what works, what you tried and how, what does not work.

Stay in your own files as far as you can: `bridge/features/<key>.mjs`,
`bridge/glasses/<key>.js`, `bridge/panel/<key>.js`, and one line in each `index`. Where you
have to change a shared file (`app.html`, `server.mjs`, `panel.*`, `settings.mjs`), keep the
change small and in one place: thirteen others are changing it too. Do not edit `README.md`,
`CHANGELOG.md` or `docs/security.md`; write `docs/lanes/<key>.md` instead, with three parts:
what goes in the README (plain words, for someone who is not a developer), what goes in the
security notes, and what was tried, with what, and what was not. No new packages without a very
good reason, and none that need building or an account.

## Rules that are easy to break

- **Nothing is kept unless the person asks for that thing to be kept.** What is kept is plain
  files in `ctx.folder` on their own computer (Git and the updater leave that folder alone),
  can be seen and deleted on the screen My things, and is never in the log. While Work IQ is on,
  nothing an answer said is written to disk.
- **The model may be a cloud service.** Then everything you put in a prompt leaves the
  computer. Personal material (papers, notes, photos, what was overheard) is not sent to a cloud
  service unless the person has said yes to exactly that; the simple way is to say that the
  feature works with a model on this computer only.
- **The microphone is on only while the display says so.** Leaving, a double tap, another app
  in front or a lost connection switches it off. Anything that listens for longer than one
  question is off until it is started by the wearer each time, and stops by itself.
- **No text from a model, a file or the network is run or put in a page as HTML.**
- Everything a person reads is plain English and has a Mandarin twin (Simplified in the code;
  `ctx.script` turns it into Traditional; on the page use the `zh` and `zh-Hant` words).
- Recognise requests narrowly. An ordinary question must stay a question: write as many checks
  for sentences that must not match as for those that must. Speech-to-text drops commas, adds
  full stops and mishears; try what Whisper really makes of your sentences.
- Small models (0.5B to 4B) are what most people run. Ask for plain lines, not JSON; accept
  untidy replies; stop the model with `enough`; have an answer ready when it gives nonsense.
  Prefer code to the model wherever code can do it.
- Say what is not tested. There are no real glasses.

## Facts, measured or read, to save you the time

- The display is 576 by 288, one colour in 16 levels, a proportional font, about 10 lines of
  about 50 Latin letters. One text container takes 999 bytes. Three text containers (a dim top
  line, a bright middle, a dim bottom line) draw correctly.
- If the text fits its container, every swipe arrives as an event (up 1, down 2) with
  `containerName`. If it does not fit, the glasses scroll it and send an event only at the edge.
- `textContainerUpgrade` draws in 3 to 21 ms in the simulator. On real glasses it goes over
  Bluetooth: keep to about two a second, except right after a touch.
- Even's own menu (`menuObject`, tap then long press; `context_menu` in the simulator) takes up
  to 10 items of 32 bytes. Opening it sends event 4 or 5, which the page today takes for leaving
  the foreground: a recording is dropped.
- There is no speaker. A page opened by code stops when the phone locks.
- Whisper base on four shared cores: about 1.5 s for a 2 s question, and about 0.7 s more to
  tell the language when both English and Mandarin are allowed. Moonshine base (English only,
  same library) was two to four times quicker on short questions and made fewer mistakes on
  one small set (6.9% of words against 11.1%).
- Answers reach the page piece by piece only when "Show the model's thinking" is on; otherwise
  nothing arrives, not even the heard question, until the answer is complete.
- `lms`, LM Studio, Even's app and the glasses are not on this machine. `test/standin_lmstudio.py`
  echoes; write your own stand-in when you need real-looking replies. A real small model can be
  had with `node-llama-cpp` outside the repository if the network allows it.

## The lanes

- **answers** Every answer, better. The heard question shows as soon as it is known, dim on the
  top line; the answer writes itself below as it arrives, whatever the thinking setting is; long
  answers become pages turned with a swipe, with "1/3" on a dim bottom line, and nothing is cut
  off. A tap while it is thinking or writing stops it. A swipe past the end asks for more, and
  the page fetches it only then. Even's menu, without speaking: Shorter, Explain simply, In
  Mandarin / In English, That's not what I said, New conversation, Help (asks "help"). "No, I said
  Australia" replaces the misheard question and its answer. The first card always holds the direct
  answer. You own `app.html`'s showing of answers and the menu.
- **speech** Hearing better and sooner. Turn speech into text while the person is still
  speaking, so that the text is ready at the tap, and show the words as they come. An optional
  setting sends by itself after a pause. For English use a quicker, more exact model if measuring
  bears it out, downloaded like the present one; keep Mandarin as good as it is. "My words" on My
  things: names and words it should hear correctly. You own the speech part of `server.mjs`.
- **kept** "Remember that I parked on level 3, row F." The display shows exactly what will be
  kept; a tap keeps it, a double tap does not. "Where did I park?" and "what do I know about
  Priya?" show the person's own words with the day they were said, found by code, not made up by
  the model. "Forget that" removes it. "Keep that" after an answer keeps the answer. My things
  shows, searches, edits and deletes them, with one button for all. Off until switched on there.
- **papers** Ask my papers. On My things, the owner adds text, Markdown, PDF or Word files, or
  pastes text. "In my papers, how long is the notice period?" shows the passage word for word with
  the file's name, the sentence that matters first, and one line in plain words from the model. If
  nothing matches it says so and does not guess. Finding is done on this computer, without a new
  service. Reading PDF and Word without a new package is the hard part; do text formats perfectly
  first.
- **captions** Say it again. "Start captions" puts what is being said on the display, phrase by
  phrase, with numbers, times and dates held on the top line. "Listen along" keeps the display
  almost empty and only the last minute in memory: a tap shows the last 30 seconds as text, a
  second tap says in one line what was asked of you. A tap in captions answers "what did I miss?".
  Nothing is kept, a clear sign shows that the microphone is on, it ends by itself, and it begins
  with one line about asking the others first. Measure honestly how late the words are and choose
  what works well on an ordinary computer.
- **interpreter** Two people, two languages. "Interpret Spanish": tap, let the other person speak,
  tap: their words appear on the glasses in the wearer's language. The wearer answers; the phone
  shows it in Spanish in letters as large as fit, to hold out, and the glasses show it too with what
  it means when translated back, so a mistake is noticed. "How do I say in Mandarin: where is the
  station?" shows it large with pinyin (made by code or a small table where possible) in pieces that
  can be read aloud. Say plainly which languages a small model does badly.
- **photo** Look at this. A button on the phone page takes or picks a picture; the glasses say
  "Got it. Tap and ask." Without a question they show what it says and what matters. Follow-up
  questions keep to the same picture until another is taken. It works with a model that can see
  (LM Studio lists `vision`); without one it says which kind to get. The picture is made smaller on
  the phone, stays in memory only and is forgotten with the conversation.
- **stage** Speaking without notes. On My things the owner writes points or a script. On the
  glasses: points that tick themselves off when they have been said, in any order, with the time
  left; a script that scrolls along with the voice; and a rehearsal that says afterwards what was
  left out, how long it took and how many words a minute. Also "Send to glasses": any text pasted on
  the computer opens there as pages.
- **sure** Exact answers by code, at once, marked "worked out": sums and percentages, tips and
  splitting a bill, units (kitchen ones too), the time and the date here and in the world's cities,
  days until a date, weekdays, random picks (a coin, a die, a number). Shows the sum as it was
  understood. Everything said in words, in English and Mandarin.
- **steps** Walk me through it. "Walk me through changing a tyre", "How do I make pancakes, step by
  step": one step at a time in the middle of the display with "2 of 6", swipe to move, tap to ask
  about this step and come back to it. A step with a time in it offers the timer. Several timers at
  once, by name. "Start a focus session" is 25 minutes of work and 5 of rest, repeated. A breathing
  exercise that draws itself.
- **practice** Practise before it is real. "Let me practise asking for a raise": the other person
  speaks in a line or two, the wearer answers out loud, and after five turns gets one thing that
  worked and one to try. "Make flash cards about the periodic table", "teach me ten Spanish words":
  cards that come back when they were missed. "Help me decide about the job offer" asks short
  questions and at the end shows the wearer's own words for and against.
- **drawn** Answers as pictures where words are poor. "How do you write thank you in Chinese?" shows
  it large with its pronunciation and strokes where possible; "compare the calories of rice, bread and
  potatoes" is bars; a timer's digits are large enough to read at a glance; a compass, a level, a
  metronome or a big clock if they can be made well. Images on the glasses are small and slow to send:
  measure in the simulator what is possible, and offer the other tools simple functions to draw with.
- **touch** The first hour and every day. "Help" and "what can you do" answer at once from facts,
  with examples to say that fit this computer's settings; a guided first question on the glasses, shown
  once; one tip at a time under early answers, gone when used. "What do you hold?" and "forget
  everything" from the glasses. Holding the touchpad talks and letting go sends, beside tapping.
  Taking the glasses off stops a recording. Home on the computer shows how far the phone got, as steps
  that tick themselves off, with the fix for the one that is stuck.
- **look** What it looks like. The page on the phone is plain; make it something people want to show
  others: the display as it is on the glasses, large controls, what can be said, light and dark,
  readable for everyone. On the computer: Home, Try it and My things as one calm design, and a page of
  what can be said to the glasses, with a "Try" beside each. Keep every element's `id` and what the
  checks read. No outside fonts, pictures or scripts.
