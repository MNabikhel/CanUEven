# Round 1 retest: privacy items 1 and 2 of promises.md

Tree tested: **d1f11787** (claude/lane-promises-7). Stand-ins only: a stand-in LM Studio, a stand-in OpenAI that kept
every request, the Work IQ stand-in from bridge/test/fixtures, made-up keys and words. Screens in headless Chromium.
No real model, service, glasses, Windows or Mac.

## Verdicts, still there first

| | Verdict |
| --- | --- |
| 2. An ordinary question starts a build | **Half.** The two named questions are answered. Nothing is sent without a press. Some close wordings are still taken as wishes. |
| 1. Work IQ change sent to the cloud builder | **Half.** The named steps are gone. One neighbouring route still sends the words. |

## 1. Half: what still sends the words

On the computer, cloud builder chosen:

1. Work IQ on. Three apps are being built.
2. Open your own app, press Change, type a change, press Change it. It is refused: "Three apps are being built
   already. Wait for one to finish." The words stay in the field.
3. Turn Work IQ off. Once there is room, press Change it again.

Result: the words reached the stand-in cloud service (4 POSTs carried the made-up word; seen in two separate runs).
At the moment of the press the screen read "You can undo it." with no "The wish is sent to OpenAI." The app's job was
not marked (`stays false`, `to OpenAI`). The likely cause, from reading panel/builder.js: typing in the change field
does not set `draftStays`, as typing in the new-app field does (`stays`). Only the "three apps" refusal was tried.

## 1. Gone: the named steps and these routes

Each time: change asked with Work IQ on, local model fails, Work IQ off, press again. **0 cloud POSTs, word never seen.**

| Route | Press |
| --- | --- |
| own app, local answer unusable | Make it simpler, Change it |
| own app, local model drops the connection | Try again |
| own app, local model runs out of room | Make it simpler, Change it |
| the same two buttons from the Apps list | Make it simpler; Try again |
| an app that came with CanUEven | Make it simpler, then build from the field |
| app restarted while the change was being made | Change it (words were still in the field, and stayed marked) |
| new computer app that failed | Try again |
| computer app, failed change | no button that sends the old words again |

With the own app, the screen said "It was made or changed while Work IQ was on, so it is not sent to a cloud service."

Not tried for item 1: the change asked by voice or in the computer chat, then repeated there.

## 2. Half: what is still taken as a wish

The named "Can you make a living writing apps?" and "Can you build a career making apps?" were answered by the local
model: typed, spoken, computer chat, and typed again after a restart. 0 cloud POSTs.

| Wording | Cloud builder chosen | Local builder |
| --- | --- | --- |
| Can you make a living writing an app? | not answered: "Send this to OpenAI and build it? living writing an app" (also after restart); chat shows a Build button | an app build starts |
| Can you make a living building a game? | not answered: "Nothing is built yet... press Build"; chat shows a Build button | a computer app build starts |
| Can you make some money writing some apps? | offered, "money writing some apps" | a build starts |
| Can you make two hundred a month writing apps? | offered | a build starts |

No cloud POST happened for any of these without a press. The spoken offer's screen reads "Send to OpenAI and build?"
with the words, "Tap: build it". A tap on an offer left on screen does send them: that happened once here, when the
script tapped to speak the next sentence. Its double tap ("just answer"), made at once after the offer appeared, had
not dismissed it; whether a slower double tap does was not checked.

能靠写应用赚钱吗 was answered (typed).

## A real request still works

- Voice, cloud builder: offer first, 0 POSTs; after the tap the words reached the stand-in cloud.
- Typed "Create a ping pong game": "Nothing is built yet... press Build"; the build sent 1 POST (before and after restart).
- Change to own app with Work IQ off: screen read "The wish is sent to OpenAI."; the press sent it.
- Local builder: the request started a build.

## Also not tested

The phone page's own type field (the script did not submit it; typed tests used the route `ask-text`). Chinese
wordings beyond one. Work IQ through LM Studio (only through the stand-in program).

## Second retest: 5fac807f

Same stand-ins. "Change refused" means: Work IQ on, words typed and pressed, refused, words stay in the field; Work IQ
off, the refusal gone, the same button pressed again.

### Still there

| Route | Refusal | Cloud POSTs with the words |
| --- | --- | --- |
| own app, Change it | Three apps are being built already | **sent** (4). The screen did not mention OpenAI. |
| own app, Change it | It is being changed right now | **sent** (4). The page mentioned OpenAI. |
| computer app, Change it | Three apps are being built already | **sent** (1) |
| computer app, Change it | It is being changed right now | **sent** (1) |

The diff from d1f11787 adds `stays` to the computer-app route on the server, but `change()` in panel.js sends no
`stays`, and nothing sets `draftStays` when somebody types in an own app's change field (panel/builder.js). The mark
the server keeps (`stayed`) is made for jobs that failed, not for requests that were refused.

### Gone or working

- New-app field, computer button, three building: refused, words kept, pressed again: 0 POSTs.
- Computer app, change failed with Work IQ on, the same words typed again after: 0 POSTs.
- New-app field, glasses button: 0 POSTs, but no refusal was seen and nothing was left to press. Not a full test.
- Real builds with Work IQ off reach the stand-in cloud after a press: own-app change, new computer app, computer-app
  change. "Can you make an app that counts laps?" made "Laps" without a model.

### "Making a living" wordings: unchanged (half)

Typed, cloud builder: "...writing an app?", "...some money writing some apps?" and "...two hundred a month writing
apps?" are offered ("Send this to OpenAI and build it?"), "...building a game?" says "Nothing is built yet". 0 POSTs.
With the local builder all four start a build. "...writing apps?" is answered. Voice and chat were not repeated.

### Not tested this time

Refusals because CanUEven was closed or the request failed on the way; the voice tap on an offer; the Try again and
Make it simpler routes of the first retest.
