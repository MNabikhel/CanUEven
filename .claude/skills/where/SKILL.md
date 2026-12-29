---
name: where
description: Where things are in CanUEven - which file holds a rule for a sentence, a screen, its Chinese words, or a promise of docs/security.md. Use before searching the code or opening server.mjs, panel.js, app.html or features/index.mjs.
---
Paths start in `bridge/`. Each file says at its top what it is for: `head -5`. Lines are long, so read no big file whole:
`grep -n '^// ----' server.mjs` (also `panel.js`, `app.html`) lists its parts, then `sed -n A,Bp`.
What the other files are: docs/guide.md, "For developers". `bridge/test/where.test.mjs` fails when a file or name below is gone.

## A sentence, from the microphone to the answer
1. `app.html` sends it. `server.mjs` `api` takes `ask-audio`, `ask-text` and `ask-again`; `transcribe` turns sound into text.
2. `server.mjs`, before any feature: yes to an offer (`saysYes`), "shorter" (`spokenAgain`, `againIn`), "no, I said" (`correction`), an app for the computer (`wishFor`).
3. `features/index.mjs` `featureFor`: what only asks or tells changes nothing (`onlyAsks`, for Chinese also `asks`; `onlyTold`); a command for what is on the display comes first; then the first match in `FEATURES`, whose lines give the reasons for their order.
4. No match: `server.mjs` `answer` asks the model (`providers.mjs`). An order nobody took is offered to be tapped (`assistant/meant.mjs`, `assistant/reword.mjs`).
5. `glasses/index.js`: the file that draws the reply's tool.

Typed on the computer: `chat/engine.mjs`, `chat/understand.mjs`; the same features through `server.mjs` `chatRules`.

## Who knows the wording
| | Plain | As people talk (`features/talk.mjs`) | Chinese (`features/chinese.mjs`) |
|---|---|---|---|
| Timers | `features/timers.mjs` | `talk/timer.mjs`, `talk/redo.mjs` | `features/chinese/timers.mjs` |
| Lists | `features/basics.mjs` | `talk/list.mjs`, `talk/on-list.mjs` | `features/chinese/lists.mjs` |
| Reminders | `features/reminders.mjs`; for a time of day `features/timers.mjs` | `talk/again.mjs` | `features/chinese/clock.mjs` |
| Calendar | `features/connect.mjs` | `talk/calendar.mjs` | `features/chinese/calendar.mjs` |
| Apps | `features/glassapps.mjs`, `builder/wish.mjs` | `talk/apps.mjs` | `features/chinese/apps.mjs` |

"Undo", "never mind": `features/takeback.mjs`, `features/calledoff.mjs`. Several orders at once: `assistant/split.mjs`, `features/several.mjs`. An order and a question: `talk/two.mjs`.

## Screens (the English stands where it is used)
| | Drawn by | Chinese |
|---|---|---|
| Home, Try it | `panel.html`, `panel.js`, `panel/setup.js`, `panel/look.js` | `panel/screens.js` |
| Settings | `panel.html`, `panel.js` | `panel/settings-words.js` |
| My things, Connectors | `panel/index.js`, `panel/connect.js` | `panel/settings-words.js` |
| Apps | `panel/builder.js`, `panel.js` | `panel/words.js` |
| Chat | `panel/chat.js` | `panel/chat-words.js` (both languages) |
| Phone | `app.html`, `glasses/phone.js` | `glasses/phone.js` |

A tool on the glasses holds both languages itself. `glasses/traditional.js` is written by `test/make-traditional.mjs`, not by hand.

## Promises of docs/security.md
| Promise | Kept by |
|---|---|
| Who gets in | `server.mjs` `handle`, `keyIn`; `lib.mjs` `hostAllowed`; `sealed.mjs` |
| Computer screens only here, no other website | `server.mjs` `onThisPc`, `pcOnly`, `fromOwnScreen`, `fromAnotherSite` |
| No question to a service chosen since | `server.mjs` `notElsewhere` |
| Words not logged | `server.mjs` `log`, `answered` |
| Programs get no keys | `settings.mjs` `withoutSecrets` |
| Forgetting | `server.mjs` `forgetAll`; `features/index.mjs` `forgetFeatures` |
| Switched off is off | `assistant/allowed.mjs` `mayUse`; `features/off.mjs` |
| App data to a cloud only after a tap | `assistant/sight.mjs` `sightOn` |
| Work IQ only reads; what was made with it stays here | `workiq.mjs` `WRITE_TOOLS`; `builder/stays.mjs` |
| An update spares the person's files | `update.mjs` `isProtected` |

Their checks: `test/promises*.test.mjs`, `test/sec-*.test.mjs`, `test/privacy.test.mjs`.
