# lane-repair-answers: what became of it (2026-12-22)

## What a person can do now

- Keep asking in a long conversation: the oldest turns are left out, no "greater than the context length"
  for every question after that.
- Trust what is on the glasses after a refusal, a slow answer or a lost connection: a declined "Shorter" keeps
  the good answer; an answer still arriving finishes (up to about 4 minutes), and a slow one keeps what was
  written; "not ready" goes away by itself; an answer the glasses missed is drawn when they are back.
- Tap while nothing can answer and be told why, and that nothing was recorded. A model that is loading or that
  could not be loaded is said.
- Use captions, the interpreter and practice without losing what was said to a short gap, to a second language,
  to a "thank you", or to a repeating speech model.
- Switch to a cloud service without a question or a wish for an app that was said before going there.

## The faults

All 17 of docs/lanes/faults/answers.md are repaired, each with a check that failed before:
answers-1 to 7, hearing-1 to 6, phone-1 to 4. Also privacy.md 1, 1b, 6 and 10 (given to this lane first).
The main chat's "Not ready" wish (with phone-1) is done.

Found by the reviewer of the first part and repaired: a spoken app wish could still go to a company chosen
while it was being turned into text; captions with two languages fell about a minute behind on a slow
computer (phrases are now joined when more than 20 s is waiting, so two languages can share a piece then); a
failed model load was called a question too long; "Connecting" counted as the glasses being back.

A second reviewer read the newest commits; repaired since: no credit no longer blocks every later tap; LM
Studio quitting during a load is not called a failed load; after a failed load a tap tries again; a tap with
the computer out of reach records nothing; a swipe down opens the apps while a model loads. The join's two
faults are repaired too (a spoken app wish, and a page on the same name with another port).

Choices the main chat may want to change:
- A tool that Claude declines (practice) shows an error, not a stock line.
- While LM Studio is only starting, a tap still records: the computer answers "ask again in a moment".
- While a model is loading a tap records too; the answer is only later.
- The first tap after the connection is back can still be refused until the check it starts has answered.

## Repaired after a third reading

A stream that ends early is no longer shown as the whole answer (also with Work IQ inside LM Studio, and
Claude); the library's "stream ended without producing a Message" is said in plain words; a model that
declines in words is no longer made into a checklist; the reason in a reply that holds an error is kept;
OpenAI's refusals are said as Claude's are; the time to load a model counts toward the answer's time; a
"thank you" at the end of a sentence from Help is kept; no credit and "ask again in a moment" are in Chinese;
the phone no longer says "Ready." while a model loads. Checks: bridge/test/repairs.test.mjs, cloud.test.mjs.
The builder's "not an app" for a Claude refusal had been repaired already (73fe9e7).

## Left

- A server that ends a stream with neither a finish reason nor "[DONE]" is now said to have stopped.
- A refusal in words is recognised only for checklists, and only by how it begins.
- Questions waiting behind another answer can still pass the phone's 330 s.
- The interpreter's unlooped() leaves "4-4-4-4" alone.
- "Too long" is recognised by the wording of the server's refusal, taken from memory for some services.
- A proxy that rewrites Host without X-Forwarded-Host, over plain http, would get 403 for the phone page.
- The hunts with fresh eyes (long talks, two phones, stopping at every moment) were not run.

## Not tried

Real LM Studio, Whisper or cloud services, a real Wi-Fi gap, Even's simulator, the Even app's web view,
glasses, Windows or macOS on a computer at hand. Everything was checked with stand-ins.

## Words for README.md ("What was tested, and what was not")

- The repairs of long conversations, slow and declined answers, lost connections, a model that is loading or
  fails to load, and captions in two languages were checked with stand-ins for LM Studio, the speech program,
  the cloud services and the Even app. No real model, glasses or simulator.

## Words for docs/security.md

- "A question, and a wish for an app, goes only to where it would have gone when you said it. If you switch the
  service while it waits, it is not sent."
- "With `LOG_TEXT=1`, a question is printed only if printing was also on when it came in."
- "A page of another website is refused, also when it has the key."
