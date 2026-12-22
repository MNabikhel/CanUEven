# lane-hears: apps that hear a sentence while they are not open

Say it with no app open, and the app notes it, shows its picture for a moment and goes away. No model
has a part in it. The contract is in `bridge/glassapps/api.md`, "`hears`".

## What a person can say

- **Last Time:** "I just watered the plants", "fed Milo an hour ago", "when did I last ...", 我刚浇了花
- **My Habits:** "I did my reading", "which habits are still open", 我读了十页书
- **Score, while a match is going on:** "point for us", "what's the score", 对方得一分
- **Friend Sky:** "I just called Anna", "when did I last see Leo", 我刚见了小明
- **Promises:** "I promised Anna the report by Friday", "what did I promise Anna", 我答应了安娜什么
- **Work Time:** "start working on taxes", "I stopped working", "what am I working on", 收工

On the glasses: swipe up takes it back, tap opens, double tap or swipe down closes. When two apps fit,
"Which one?" comes. A sentence that would take something away only shows what would be: tap does it,
double tap leaves it, and after 20 seconds without an answer nothing is done.

## Since the handover

- A single sentence that takes something away waits for a tap, as inside a longer order.
- A comma or colon before or inside a gap of words is a space; "move the call to now" keeps "now".
- From the review: a Chinese wish or request ("我要吃药了", "帮我喂了猫") is not noted as done; a promise
  with a second order after a comma ("..., remind me at five") is not for Promises; "Which one?" says
  what each app is for and "Tap: choose", not what would be noted.
- The line under a visit says 撤回: the checks do not allow 撤销.

## Checks and tries

- Full `npm test` on Linux with Node 22, with lane-joined 5429ca7 and the newest development branch merged:
  1826 passed, 0 failed, 4 skipped. The merge itself was not reviewed by a second reader.
- lane-talk's `talk.jsonl`: none of its ordinary questions reaches an app (run with a copy).
- Somebody who built none of it reviewed it and tried it in Chromium and in Even's simulator, with a
  stand-in model and typed sentences, before the last repairs. The repairs were checked by tests only.

## Left

- lane-repair-keeping's finished first part is in this lane (merged from lane-joined 5429ca7): said() now sits on
  their new Last Time. What they finish later may collide again.
- A timer or reminder that comes while the tap question is up takes the display; the question is dropped
  without a word and nothing is done.
- A new question during a visit over an answer leads back to the first screen, not to that answer.
- An undo that worked but whose reply was lost still says "Not taken back".
- "I took my vitamins" can fit Last Time and My Habits; then "Which one?" comes.
- "No, I said ..." does not take back what an app has noted.
- A bare "stop working" stays a question. Name and text of a promise are 60 characters at most.

## Not tried

Real glasses, a real phone, a screen reader, real speech, a real model, Work IQ or a connector, Windows,
macOS, any Node but 22.

## Words to propose

- **docs/security.md, "An app can":** get a sentence of yours that fits what it listens for; only apps
  that came with CanUEven or were made from its own templates. A sentence that would take something away
  waits for your tap. What is needed to take one back stays in memory for up to ten minutes.
- **README.md, "What was tested":** apps that hear a sentence while closed were tried with stand-ins and
  in Even's simulator, not on real glasses and not with real speech.

## Small changes outside this lane's own files

`app.html` (one line, `before:`), `glasses/index.js` (`passes()` and `leave()`), `glasses/sayings.js`,
`features/glassapps.mjs`, and the made-up ctx in `look.test.mjs` and `touch.test.mjs` (`later`).
