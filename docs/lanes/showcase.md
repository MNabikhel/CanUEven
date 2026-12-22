# Lane "showcase": the apps that come with it

Seven small apps for the glasses, in `bridge/glassapps/included/`. They show what an own app can
do, and are meant to be opened again next week.

## For the README

**Seven apps are already there.** Say "open" and the name, or "show my apps" and tap one. A double
tap closes it.

- **Ready Together** gets a whole dinner done at the same moment, shown as bars that end at one line. Say "chicken 75 minutes, potatoes
  40, beans 8, eat at half past six". The glasses say when to start each dish. If you start one late,
  the rest moves along.
- **Look Up** draws your sky tonight: planets, stars and the lines of 32 constellations, at their true places. Say the nearest big
  city once. It says where to look, such as "Look south-west, 5 fists up": a fist at arm's length is
  the measure. It cannot see clouds.
- **Last Time** answers "when did I last do that?". Say "I just watered the plants", tap, done. Next
  time you see how long ago it was. It does not tell you when to do it again, and it is no medical
  advice.
- **Score** keeps the score of table tennis, tennis, padel or badminton: swipe up for your point, down
  for theirs. It knows who serves and who has won. A tap takes a point back.
- **Mind Reader** makes you the magician. Tell anybody the weekday of their birth, repeat ten things in
  any order, find the cube root of a six-figure number, or fill a magic square for any number. Tell people
  afterwards that your glasses listened.
- **Next Meeting** draws your next twelve hours as a clock face, and shows what is next, how long until then, and how much is left while
  it runs. Say one line afterwards, and you see it before the next meeting with the same name. Without a calendar
  it shows made-up meetings marked SAMPLE. To see your own, open Connectors on the computer.
- **Promises** keeps what you said you would do. Say "send Priya the budget by Friday". It works out the
  day and shows it before anything is kept. One more tap puts it in your to-do list, if you connected one.

Reminders from these apps come only while CanUEven runs on the computer and its page is open on the phone.

## For the security notes

- The seven apps run in the same locked box as every other app: no internet, no files, only lines of text.
- None of them asks the AI anything. What you say is turned into words on the computer (or at the
  speech service chosen in Settings), and code does the rest.
- What they keep is in `bridge/apps/<name>/data.json` on the computer: the dinner plan, the city, the
  things of Last Time, the match, the chosen trick, your own lines about meetings, your promises. My things on the computer clears it.
  Birthdays, numbers and things called out in Mind Reader are not kept.
- Next Meeting may only look at the calendar, after a yes on the glasses. It writes nothing of the
  calendar down: your line is kept under a number worked out from the meeting's name. That number is
  not a secret code: someone with the file could test a guessed name.
- Promises names one tool of the to-do list, adding, and only a tap on "also in my to-do list" uses it.
  CanUEven then asks again and shows exactly what will be added.
- The microphone is on after a tap and while the display says so. Mind Reader listens to somebody
  else: its screen says to tell them afterwards.

## The drawn screens

- Every screen of all seven is a picture (`g.draw`), and says the same in words for a screen reader and for glasses
  that take no pictures. The frame's own questions ("wants to change something", "Listening...") stay text.
- Looked at twice: painted with `bridge/glasses/paint.js` in Chromium, and on the simulated glasses. There filled areas are
  brighter than in Chromium, so cards are outlines now, and several spaces in a drawn text become one, so parts are set apart with a dot.
- Look Up holds 327 stars and the lines of the constellations from d3-celestial (BSD licence, its text is in
  `look-up/LICENSE-d3-celestial.txt`). For a city far from the computer's own clock it says "in 6:08 h", not a time of day.
- Next Meeting marks its own made-up meetings SAMPLE in the picture. Data of an example connector gets "Sample" from the frame.
- `paint.js` can begin a line with a Chinese full stop; the text painter should keep it on the line before.

## How they were chosen

There were 36 ideas, and three helper agents added their own while playing six people: a cook, a parent, a student, a
traveller, a team lead and a sceptic of 70. Each said how likely they would open an app again next week (out
of 10, so 60 in all): Last Time 37, Leave At 35, Ready Together 34, Shop Run 34, Promises 34, Score 28,
Look Up 27, a card before a meeting 22, By Heart 21. For the surprise, Mind Reader got 55 and Look Up 50.
These people are made up; nobody real was asked.

- Next Meeting joins four ideas about meetings in one app.
- Leave At and Shop Run were left out to stay at seven. By Heart needs text pasted in, which an app cannot take.
  All three are good ones to make next, and good examples for the builder.
- No app uses `g.ask`: most people have a small model, and the apps with a connector must work with a cloud one.
- An app may be written in Simplified characters only: `runner.mjs` now turns what any app shows, and its
  reminders, into Traditional ones for those who chose them.
- `screen.mjs` keeps up to three spaces in the top and bottom line, so "Tap: go   Up: check" stays readable.
- "Not London, Paris" picks London, and a date like 3/4/2001 is refused because it can mean two days.

## What was tried, and with what

- `bridge/test/showcase.test.mjs`: what each app understands and works out, thousands of touches in random
  order, and all seven in the real locked box in English and Chinese.
- Look Up against the program astronomy-engine, at 2,000 moments and five cities: the sun at most 0.02 degrees off,
  the moon 0.17, the planets 0.09.
- 21 sentences spoken by a computer voice through the real speech recognition (Whisper base): 19 were
  understood at first, and the apps now forgive the two others.
- In Even's simulator, with a spoken sentence each: all seven opened and used, "show my apps", Next Meeting
  and Promises with the made-up calendar and to-do list, both questions for a yes included.
- Two helper agents who did not write the apps: one looked for faults, one used them as a wearer in the simulator.
  The wearer's findings are checks now ("The evening of the wearer"): Last Time denied a tablet it had noted, "last Sunday" was
  taken as now, "two and a quarter hours" became two minutes, "I promised my mum I'd call her" lost the mum, and a kept
  promise could not be moved or deleted. Those spoken sentences were checked again as text, not by voice.
- Left as it is: two swipes in Score within 0.7 seconds count as one, because one swipe can arrive twice.

- Spoken "Chicago" in Look Up, also without the second tap: the microphone then stays on for its 30 seconds. The words were thrown away
  as silence, because one word in half a minute was too rare. `hasSpeech` in `lib.mjs` now looks at three seconds at a time, which
  helps every question where the second tap is forgotten.
- On the simulated glasses, drawn and by voice: all seven opened; a dinner, a city, the dog's tablet, a birthday, a promise to a mum, and the
  example calendar and to-do list.

- Somebody who had not drawn them looked at about 175 pictures with hard inputs and found 15 faults, among them a moon lit on the wrong side,
  a star map in daylight, a headline that lost its time, and pictures sent every second without need. All were changed; names that are very
  long are still shortened with dots. Four of them have a check of their own in `showcase.test.mjs`; the others were looked at again as pictures.
- One more included app is one more folder in `bridge/glassapps/included` (`app.js`, `about.json`). Nothing else lists them;
  the checks that go through all apps pick it up by themselves.

**Not tried:** real glasses (nobody has), a real person's voice, a noisy kitchen or sports hall, a real calendar
or to-do list, spoken Mandarin (only typed), a real night sky, and reminders over a whole dinner in real time.
