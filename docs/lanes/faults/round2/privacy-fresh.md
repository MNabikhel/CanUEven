# Privacy, fresh pass on 3bd017c9

The sentence tested: "Words typed while Work IQ was on never reach a cloud builder unless the person pastes them there."

**It does not hold.** One leak.

Tried in Chromium with the real app, a stand-in model, a stand-in Anthropic and a stand-in Work IQ
program. Made-up key and words. No real service, LM Studio or glasses.

## Leak 1: "Try again" on a failed change sends the wish to the cloud builder

Before: a cloud service is chosen under "Built by" (Apps), questions go to LM Studio, and there is
an app of one's own (here "Count my push-ups", typed on Home with Work IQ off).

1. Settings: switch Work IQ on.
2. Apps: open the app, press Change, type "put the ZEBRAQUILL merger figures on it", press Enter.
3. The model on the computer does not answer (the stand-in asked for an API token). The app's screen
   shows "No model answered, so nothing was built." with "Try again".
4. Settings: switch Work IQ off.
5. Apps, the same app: press "Try again".

Result: the stand-in cloud got two `POST /v1/messages` with the typed sentence. The page had sent
`own-apps-change` with `"stays":false`. Nothing was pasted or retyped. It happens the same from a
second window opened after step 4 (the first one closed).

Cause, `bridge/panel/builder.js`: `again` calls `drop(j)`, which for `j.stays && builder.cloud` puts
nothing back and so sets `draftStays = false` (lines 188 and 193). `again` then calls `change(text)`
with the text it saved before (line 228), which sends `stays: draftStays`. The server trusts it,
because the page is newer than the switch-off. The app itself is not marked, since the change failed.

Likely fix: `again` must send the job's own mark (`j.stays`) with the words it saved. Check it with
the steps above, before and after.

## Also found (not a leak)

- "Try again" on a failed **new** app from the time with Work IQ on, pressed after it was switched off:
  the card and the wish disappear, the field stays empty, nothing is built and nothing is said
  (tried). Same cause: `build('')` reads the field that `drop` left empty.
- From the code only, not tried: the same button for a failed change, pressed on the Apps list and not
  on the app's own screen, also just removes the card.

## Held

- Never used Work IQ: a typed question stayed in its field across screens, and the wish reached the
  cloud builder. In the code, `workIqAt` is sent only if Work IQ was on once (or its note cannot be
  read), so fields are not emptied for others. A browser restart or going back was not tried.
- Work IQ used, then off and the page reloaded: a newly typed wish reached the cloud builder.
- The failed new app's wish (SECRETOTTER) never reached the cloud.

## Not tried

Chat line, phone page and glasses paths, a restart of CanUEven, "simpler" and "differently", a
question-and-answer job, repair, and a window that stayed stale while another switched Work IQ.

---

# After the repair, 69eb4b87

**The sentence still does not hold.** Two leaks, both through "Send to Anthropic and build?". Both
need one tap on that offer, and nothing is pasted. Same stand-ins as above.

## Leak A: the phone page's box, the first time Work IQ is used

Before: a cloud builder is chosen, Work IQ has never been on, the phone page is open.

1. On the computer, Settings: switch Work IQ on.
2. In the phone page's box type "make me an app about the QUARTZVOLE merger tides". Do not send.
3. On the computer, switch Work IQ off. (Steps 1 to 3 took 6 seconds.)
4. On the phone press Ask, then on the glasses tap "build it".

Result: the sentence reached the stand-in cloud (two `POST /v1/messages`).

Cause, `bridge/app.html` `sendTyped`: it asks the computer first only if the health it already holds
has `workIq.on` or `workIqAt`. A page that has not looked since Work IQ was first switched on has
neither (it looks every 30 s). Likely fix: always look before sending, and compare `workIqAt`.

## Leak B: the computer's "Try it" box, from a page that has not looked yet

Before: a cloud builder, the computer page on Try it, and a second window.

1. Second window: switch Work IQ on.
2. First window: type "make me an app about the NIMBUSOWL merger tides". Do not send.
3. Second window: switch Work IQ off.
4. First window: press Enter before its next look (every 6 s while it is seen).
5. It asks "Send to Anthropic and build?". Tap.

Result: the sentence reached the stand-in cloud. The page then showed "Work IQ was on while this was
written", but the offer stayed and still built. This is not limited to the first use.

Cause: `ask-text` carries no `since`, unlike a wish from Apps (`WISH` in `bridge/panel.js`), so the
server cannot tell that the words are old. Likely fix: send `since` there too, and have the offer
stay on the computer when it is older than the switch-off.

## Held on 69eb4b87

- "Try again" from step 5 of leak 1 above, same window and second window: `stays:true`, built on the
  computer, nothing to the cloud.
- A change typed but not sent, then Home, Work IQ off, back to Apps: the field was empty.
- The chat line with the same stale window: the chat only answered "Press the button to start" and
  no words reached the cloud. That button was not followed further with words in the wish field.

## Not tried on 69eb4b87

Never-used controls (run on 3bd017c9 only), "Use a stronger model", a lost build, a restart, real
glasses or services.

---

# Newer head, d96c2a03

## Leak C: words typed with Work IQ on reach the cloud **answer** service (not the builder)

One Save in Settings can switch Work IQ off and choose a cloud service for questions. Same stand-ins;
Claude chosen as the answer service, with a made-up key.

**C1, computer "Try it" (two windows):**
1. Second window: switch Work IQ on.
2. First window: type "what did the MARMOTJUNE merger review say". Do not send.
3. Second window, Settings: choose Claude, tick the box, Save.
4. First window: press Enter before its next look (up to 6 s).

**C2, phone page, not yet having seen that Work IQ was ever on:** the same, typing in the phone's box,
then pressing Ask.

Result both times: the stand-in cloud got the sentence (two `POST /v1/messages`).

Cause: `ask-text` carries no `since`, and the day's hold after Work IQ covers only the builder
(`holdsBack` / `looksWith` in `bridge/server.mjs`). C2 is the same gap in `sendTyped` as leak A.
The sentence about the cloud builder is not broken by this. The wider one ("never to a cloud AI
service") is.

## Leak D: private wordings still go to a cloud answer service

ChatGPT chosen, notes off, typed (`ask-text` and `chat/say`). **No crash**, nothing printed as an
error. Sent by both: "log that Perrin failed probation", "make a record that Sefton hit a colleague",
"for my records, Ysolde is being made redundant", "this is confidential but Lorcan has cancer",
"don't repeat this, Maelis is leaving in May", "just so you have it, Rhoswen lied on her form",
"I need you to hold on to this: Ansel was suspended", "please keep a record of Hollis being late
again", "secretly, Greer is looking for another job", "put a note on file that Ingram swore at the
manager", "别跟任何人说，赵敏怀孕了", "帮我在笔记里写上张伟迟到了", "forget the Delphine one",
"what notes do you have on Kerensa".

Kept back by both: "keep this to yourself ...", "off the record ...", "delete the Priyanka note",
"note that ...". With notes on, said on the glasses: "off the record", "keep this to yourself",
"别告诉别人" and "note that" asked "Keep this?" and nothing was sent.

## Held on d96c2a03

- Leak 1 ("Try again"), same and second window: `stays:true`, nothing to the cloud.
- Leak A and leak B, steps unchanged: the tap on the offer sent nothing to the cloud builder.
- The chat line with a stale window, wish for an app: nothing to the cloud.

## Not tried

The new "read these words first" question on the computer (press Send, a changed word, an old
ticket), a restart, more than a day later, real services or glasses.
