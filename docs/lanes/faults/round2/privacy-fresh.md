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
