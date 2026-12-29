# Live a day with the glasses

For whoever wants to USE CanUEven as an ordinary person would, without glasses, and look at every screen. It is not part of `npm test`,
it checks nothing by itself, and it needs no keys and no network. It needs Chromium for Playwright.
It is a lane's tool: `ears.mjs` depends on one line each of `server.mjs` and `glassapps/box.mjs` and says so when one changes.

~~~~
Run everything in this folder as:  node walk.mjs NAME COMMAND [ARG]     (another checkout: WALK_ROOT=its folder)
It is the REAL computer program and the REAL glasses page (in Chromium), with stand-ins for: the Even app/glasses, the AI, speech-to-text
(it always hears exactly the words you give), the calendar service. Each NAME is a person's own computer; the folder canueven-walk/NAME/ in the temporary folder (or $WALK_DAYS/NAME/) holds its log (day.log),
pictures, ai.jsonl (every request the AI got) and server.log. 

  start '{"at":"08:40","events":["09:00-09:30 Stand-up","10:30-11:30 Budget review @ Room 4","+1 09:00-10:00 Dentist"],"lang":"en"}'
        optional: "newcomer":true (first-day hints), "notesOff":true, "aims":3000 (AI thinks 3 s), "buildms":20000 (app building time), "lang":"zh"
  say "WORDS"        tap, speak, tap            sayhold "WORDS"   hold, speak, let go
  tap | double | up | down | fasttap            the touches (they wait like a person until the screen has stood 1.3 s; fasttap does not)
  hold / letGo       alone, without speaking    pick N            an entry of Even's own menu (the numbers are printed)
  around "WORDS"     somebody near speaks while a tool listens (captions, interpreter, notes)     quiet 5
  type "WORDS"       typed on the phone's page  phone             picture of the phone's page
  clock 10:28 | clock +12m | clock +1d                      moves the clock on computer and phone (then waits 2.5 s)
  wait 6             real seconds               see               what stands on the display now
  shot NAME          PNG of the 576x288 display: open it with Read and LOOK at it
  pc shot | pc click "BUTTON" | pc link "LINK" | pc typed "TEXT" | pc press Enter      the page on the computer (picture + its text)
  ai "ANSWER"        what the AI will answer to the next plain question (several can wait). Give good, realistic answers: you play the AI.
  app FILE           what the AI writes for the next app it has to build: "NAME: ...\nABOUT: ...\n```js\napp({...})\n```" (API: bridge/glassapps/api.md)
  events '["10:30-11:30 X"]'  change the calendar   paper FILE   add a text file as a paper   net off | net on   the phone's Wi-Fi
  restart            the computer program closes and starts again    reload   the phone's page is closed and scanned again
  stop               ALWAYS stop your people when done (memory)
Each command prints what stood on the display and when (+seconds), then what stands there NOW. "(small)" means the quiet green.
"[drawn: ...]" are the words behind a painted picture; block digits there are drawn as big digits on the glasses: judge by the PNG.
~~~~

What misleads:

- The AI is a stand-in. Its form answers are always `{}`, so a sentence that a real AI would sort ends up as a plain question
  (look in `ai.jsonl` whether a `form` was asked).
- While captions, listening along or the interpreter run, use `quiet N` and not `wait N`: without any sound the page says that the glasses
  stopped sending it. A large jump of the clock does the same, and looks like a phone that slept.
- On a card with "Hold: talk" and no "Tap: talk", speak with `sayhold`; `say` would tap the card.
- The interpreter's stand-in reports no language, so the direction can be the wrong way round.
- Included apps follow the pretended clock, also over days (`clock +1d`). One that is open while the clock jumps keeps its old time: close it first.
- Two people of one name group (`anna-1`, `anna-2`) run at a time; `start` stops the one used longest ago. Always `stop` at the end.
- A finding counts only when a second person has tried to refute it and saw it too. Read `docs/known-faults.md` first.
