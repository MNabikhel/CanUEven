# Lane goes-wrong: when things go wrong

Branch claude/lane-goes-wrong, on top of claude/lane-joined 4cb22f8. **Finished.** Full `npm test` at 660334a on Linux:
2908 tests, 2894 pass, 0 fail, 4 skipped, 10 to do.

Tried with the real app and stand-ins. Every repair has a check in `bridge/test/goes-wrong-*.test.mjs`
that failed before it. A second helper, who built none of it, repeated the faults and attacked the repairs.

## What goes wrong, and what the person sees now

| What goes wrong | What the person sees now | Tried how |
| --- | --- | --- |
| A hotel or company network answers every address with its own page, or with its own certificate | It is named as that, with what to do (sign in; on a company network, ask IT). The page is no longer kept as the speech model, nor called a wrong key or a wrong address | Real app, stand-in network |
| A company answers with a web page, nothing, half an answer or an error page | A plain sentence. No program errors, account codes or half an answer shown as whole. A key is not saved as working against a web page | Stand-ins |
| A key is revoked, the account is out of credit, a question is too large for the account | Said at once on Home, the glasses and the computer chat | Stand-ins, Home in a browser |
| A speech server of your own stops working | Said on the question and on Home | Stand-in |
| LM Studio is starting, updating, unloads or loses the model, or a reply just stops | Said in plain words; half a reply or half an app is not taken for the whole | Stand-in; what a real LM Studio sends is assumed |
| A service takes back its key, ends a calendar address, renames or removes a tool | Connectors keeps saying to sign in; a renamed tool is found again (switched off until you switch it on) | Real app and browser, stand-ins |
| A service fails at the moment of your tap | Says first whether nothing was changed, or that it may have been done | Stand-ins |
| One of several calendars cannot be read | It is named, and the answer says it is not all | Stand-in |
| A connected program crashes or is gone | Named, without its error text for programmers | Real child process |
| What an app kept is damaged | The glasses say so; the damaged file is kept aside | Real app |
| A newer version wrote more into a kept file | The extra is no longer thrown away at the next save | Real code |
| A change to an app is cut off | Undo still works | Real code, half folder made by hand |
| A half written settings file or key is left over | Removed at the next start | Real app |
| An update is cut off, and the download is damaged or the port is taken at the next start | The old version is put back, or the new one finished; never a silent mix | Real start program, kill at many points |
| Another program sits where CanUEven was | Not taken for CanUEven | Real browser |
| CanUEven comes back after being closed | The screens stop saying it has stopped | Real browser |
| CanUEven is frozen | "CanUEven is not answering", not "Ready" | Real browser, process stopped |
| The browser keeps nothing | The language buttons work all the same | Real browser |
| The computer sleeps over a reminder | It still comes, and says when it was due | Real runner |
| The computer's date or time is wrong by years | Reminders still come after the right length of time; the phone page says the computer's clock is wrong; a certificate failure names the date and time | Clocks shifted inside the program, a real browser |
| The clock is set back or forward while CanUEven runs | Timers, apps, the idle time, calendar copies, downloads and "too often" limits are not frozen, stretched or cut short | Clocks shifted inside the program |
| The clock is set back after a tap | The tap does not stay good for the microphone | Real runner |
| Something is cut off while the computer's screen chat works | It no longer says "Nothing was changed"; it says it is not known whether that was done | Stand-in page |
| These troubles with a Chinese display or screen | Said in Chinese (was English or garbled in places) | Real browser, stand-ins |

## What is left

- A network that needs a proxy set by hand (`HTTPS_PROXY`): the app's parts download, but updates, the speech model
  and cloud services say to check the internet. Proxy support is a decision for the owner.
- A window of its own that was switched on while offline is remembered as blocked until the box is ticked again.
- A question that takes more than three minutes across a sleep ends with "took too long"; asking again works.
- A company's 403 for an unsupported country reads as "did not accept the API key".
- Going back to an older version by hand was not tried: newer included apps may show as broken.
- If `ready.json` itself is lost after a cut-off update, the half installed copy starts without a word.
- A program disconnected while a change is in flight: the tap does not say whether it was done.
- A calendar that answers "not found" for one of several: "Am I free?" still begins "Yes", with "Not all is here" below.
- Clock: a phone with a wrong time of day and a computer more than 12 hours off make "at three" follow the phone.
  The idle time is not held if the clock is set back within those ten minutes and the computer then sleeps.
- Damaged data set aside by a spoken sentence is only told when the app is next opened, and not after a restart.

## Words for README.md and docs/security.md

None needed: no promise in docs/security.md changes. A calendar copy is still held for a day at most, and goes with
Disconnect.

## What was not tried

No glasses, simulator (it needs a sound server this machine has not), phone, Windows or Mac, LM Studio, real cloud account, real service, real hotel
or company network, real proxy or real power cut. The new Chinese sentences have not been read by a
native speaker.

## The last three lanes joined here (2026-12-23, after 01:00 UTC)

lane-joined-apps (7338c20), lane-desk (35a1727) and lane-stepbystep (4840ff1) are merged into this branch.

Choices made where two lanes met:

- "Can I call Tokyo now" is answered by the computer's own working-out of the hours, not by the Far Windows app. The app
  still opens by its name. Written down in `bridge/test/hears-all.test.mjs`, in `TAKEN`.
- A step out of a paper that has lines of its own is shown as words, not drawn.

Found, not repaired:

- `test/recipes-count-daily.test.mjs`, "a day goes by while the app is open", fails when it is run in the first hours after
  midnight (UTC here): it lives through every ten minutes up to the next midnight, and that takes longer than a trial run
  may. It does so on lane-joined-apps alone too. Nothing a person sees.
- Behind a proxy, the messages about updates, the speech model and the cloud services still say to check the internet. The
  main chat asked for "This network uses a proxy. CanUEven cannot use it for this yet." That is not done.
- The second round of searching (20 more things that go wrong) was cut off by a restart of the container and found nothing
  to report.

## The night of the test rounds: repaired, and left

Repaired (checks in `bridge/test/goes-wrong-fresh.test.mjs` and `goes-wrong-windows.test.mjs`): a double tap after a
ringing timer or a reminder no longer says yes to what is underneath; an app's reminder no longer cuts off speech,
and waits a short while for "Which one?"; reminders come after the phone's clock is set back; a window left open
takes away and overwrites only what it showed; a lost reply with an app in use says it may have been done.

Left, seen and not repaired:

- An app's question on a short visit ("Reset the count?") does not come back after a timer rang over it.
- "Undo the last change" for a glasses app does not check what the window showed; the game player does.
- A draft dropped while offline may still be on its card. A lost answer to a tap is not said. A second draft
  replaces the first without a word.
- After a restart, an open glasses screen still says "On your computer". "Where was I?" after a restart goes to
  the model. Swipes go on showing a paper that was deleted.
- A time-out at Anthropic or OpenAI says "took too long"; the web connector, the model download and Work IQ name
  the internet. Nothing was tried behind a real proxy.
- A program that dies between two writes of an app, or a cancelled request, can place an order twice. A switch
  turned off during a request is not looked at again.
- With a full disk, undoing a card says the computer does not answer, and saving an app loses a paid build.
- A count app drops days if the clock is set back by more than a day.

## Cut without saying so: known, not repaired (23 December, 09:00)

Read from the code, not reproduced:

- Flash cards over the size of a set (`features/cards.mjs`).
- A picture's timeline or list of stations, and its words (`features/shape.mjs`).
- A quiz question or answer that is too long (`features/basics.mjs`).
- More than 20 things needed for a set of steps (`features/steps.mjs`; steps over their own limit do say "more").
- More bars than a chart takes (`features/drawn.mjs`).
- Very long heard or typed text in the interpreter (`features/interpreter.mjs`).

Repaired: a spoken list over 20 lines, a written list over 60, typed text over 4,000 characters, and the
"rest of that day" line of the calendar over 8 events. Lists from a connected service already said how
many more there were.
