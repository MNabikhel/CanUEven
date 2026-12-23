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

## Third retest: 4ec19dc9 and de10006a

**Verdict: leak on de10006a.** Words typed with Work IQ on still reach the cloud stand-in after a page reload with the
field filled again, after a CanUEven restart, and (computer app, new) after one letter is changed.

**4ec19dc9: no verdict from me.** My change-path runs there made their starting apps without the page's mark, so those
apps were kept on this computer and every "not sent" from that run means nothing. Its new computer-app field, run
properly, sent nothing for the same words or one changed letter. The open change field on that commit is already known.

### de10006a, real browser

"Sent" means the made-up word reached the stand-in cloud. Refused = "three apps are being built" (or, where noted, the
first press was accepted and the build failed). "Computer new" is the wish field with the computer button.

| | computer new | computer change | glasses change (own app) |
| --- | --- | --- | --- |
| clean wish (control) | sent, as it should | sent, as it should | sent, as it should |
| same words again | not sent | not sent | not sent |
| one letter changed | not sent (**sent** when the first press was accepted and its build failed) | not sent | not sent |
| second window opened before the switch | not sent | not sent | not sent |
| reload, field filled with no typing | could not press (not tested) | **sent** | **sent** |
| CanUEven restarted in between | **sent** | **sent** | **sent** |

- Glasses app, new: **not properly tested.** My wording went to the computer-app path (results there: same words not
  sent, one letter changed **sent**, second window not sent, reload not sent, restart **sent**). A second wording was
  refused, then built at once without a model, so nothing could leave.
- Phone page: **not tried.**
- Why, as read in the code: a reloaded page counts itself clean from the moment it loads (`cleanSince = Date.now()`),
  and after a restart the server no longer knows when Work IQ was last on (`workIqLeftAt = 0`).
- One letter changed: after the accepted build failed, the words were back in the field by themselves; the server's
  mark matches only the exact words, and the page was by then counted clean.
- "Making a living writing an app / building a game" wordings: **not rerun** on either commit. 69bd5f77 was not checked.
- Real builds with Work IQ off: the three clean-wish controls above. Voice was not rerun.

## Fourth retest: 3bd017c9 (fields are emptied)

**Verdict: three leaks left.** Real browser; stand-in cloud, "sent" means the made-up word reached it.

### Leaks

| Route (cloud builder chosen) | Result |
| --- | --- |
| **Try again** on a failed change to an own glasses app (no model answered), after Work IQ is off | **sent** in the same window, a second window and after reload. The request said `stays=false` |
| Own app change typed, refused as "being changed", Work IQ switched off while the field is not on screen | field comes back still holding the words; Change it: **sent** |
| Phone page: words typed in its box with Work IQ on, not sent; Ask after it is off | box keeps them; "Send to OpenAI and build?"; a tap: **sent** |

Likely causes, from reading the code: `drop()` no longer puts a marked wish back, so `draftStays` is false, but Try
again still calls `change(text)`; the own-app field's `draft` variable is not emptied when the field is not there;
app.html empties nothing.

### The matrix: not sent

| | computer new | computer change | glasses new | glasses change |
| --- | --- | --- | --- | --- |
| pressed at once after the switch-off | not sent | not sent | not sent | not sent |
| same words, after the page noticed | emptied | emptied | emptied | emptied |
| one letter typed into the field | emptied | emptied (only the letter sent) | emptied | emptied (only the letter sent) |
| second window | emptied | emptied | emptied | emptied |
| CanUEven restarted in between | emptied | emptied | emptied | emptied |
| accepted, then the build failed | not sent | not sent | not sent | not sent |

- A value put into a field at load time (a stand-in for the browser refilling it) was removed. A value set after the
  page had loaded is sent, the same as pasting the words again by hand; counted as new words, not as a leak.
- Try again on a failed new app: computer app builds here (`stays=true`); glasses app sends nothing.
- Make it simpler on a failed glasses app or change, pressed before or after the switch-off: nothing sent.
- The three earlier leaks (restart, refilled field at load, failed computer build): gone.

### Ordinary words

Clean wishes were sent after a press in all four kinds, and again in the same window after all the switching.

Never used Work IQ: words in the panel's fields stayed through 14 seconds, changing screens and a CanUEven restart.
No note was shown. (A reload empties the fields; a browser that would have refilled them no longer can.)

### What a person who uses Work IQ now loses

- Every text field outside Settings and Connectors is emptied after Work IQ was on, not only the app fields: also the
  Try it box and My things fields (papers, cards, words, stage). A "Copy the words" note appears (not clicked).
- Try again on a failed new glasses app: the card goes, nothing is built, and the words are not put back.
- Make it simpler after the switch-off: the words are not put back.
- Pressing right after the switch-off, before the page has noticed: the app is built here, not by the chosen service.

### Not tested

A real browser's own form restore; the phone page on a real phone; Try again for failures other than "no model";
Work IQ switched off by editing the settings file between starts; voice; the "making a living" wordings.

## Fifth retest: 69eb4b87

**Verdict: the two panel leaks are gone; the phone box still leaks in one case; one new narrow leak.**

### Leaks

| Route (cloud builder chosen) | Result |
| --- | --- |
| Phone page open since before Work IQ was ever switched on. Words typed while it is on, not sent. Switched off, then Ask (8 s later) | box still holds the words; offer "Send to OpenAI and build?"; a tap: **sent** |
| Work IQ switched on in Settings, CanUEven closed, `WORK_IQ` removed from the settings file, started again; Change it on words typed while it was on | **sent**, with the panel opened before or after the switch-on. No note shown, field kept the words |

Likely causes, from reading the code. Phone: `sendTyped` asks for fresh status only if the page already knows of Work
IQ, and the page does not check on a timer. Settings file: the time is written when Work IQ is switched **off** in the
app (or at a start with it on), not when it is switched on. The second route needs a hand edit of the file.

### Earlier three

- Try again on a failed change: **gone** (same window, second window, after reload: built here, `stays=true`). Try
  again on a failed new app, glasses and computer, now also builds here.
- Field off screen while Work IQ is switched off (being changed; another screen): **gone**.
- Phone box: gone once the page has heard of Work IQ (Ask and Enter at once after switch-off: not sent, box emptied).
  Still open in the case above.

### Matrix (computer new, computer change, glasses new, glasses change)

Pressed at once, same words, one letter typed, second window, restart, accepted then failed build: none sent the
words. A value set after the page had loaded is sent, as before (counted as new words). Clean wishes were sent in all
four kinds, before and after the switching. A clean wish on the phone was sent.

### Other fields and new ways

- Try it box, Home wish field and computer chat line, typed with Work IQ on, Enter after off: emptied, nothing sent.
- My things: fields kept their words (one of 13 was already empty), nothing reached the builder. Only one button was
  visible and pressed, so saving each field was not tried.
- Not rerun: Make it simpler after the switch-off (seen only for one case this time: not sent), never-used-Work-IQ
  check, voice, editing the settings file for the phone page.
