# lane-simpler: take away, nothing added (2026-12-23)

## What a person gets
Shorter screens, the same look. Fewer words, a few buttons and steps gone, unclear words said plainly.
No new features, no new colours.

- **"If it leaks"** under the calendar address is now one visible line: whoever else has the address is stopped
  by pressing "Reset" at Google (the same for Outlook and iCloud).
- **"Flash cards: 3, 3 due today"** is now "3 to practise today".
- **Connecting the phone:** two steps instead of three. "Display" is now "your glasses".
- **Apps:** one way into each app's page, one button name ("Change"), one hint under a computer app.
- **Settings:** technical lines gone (STT_CMD), "Model in memory" is "The model".
- **Phone page:** says only what is wrong, not also everything that is right.
- **Glasses:** shorter sentences ("Writing it out...", "Not translated:"). No touch changed.

Questions before sending, saving, deleting and paying are all still there, and so is what docs/security.md
needs on screen (a second reader, who removed nothing, went through both).

## Count (before 3f8bce8, after 565c723, before the development branch was merged in)
Words and controls on each screen as it first opens, at 1440 wide, LM Studio and hearing as stand-ins.

| Screen | English before | after | Chinese before | after |
|---|---|---|---|---|
| Home | 51 / 1 | 47 / 1 | 77 / 1 | 73 / 1 |
| Try it | 74 / 10 | 70 / 10 | 113 / 10 | 106 / 10 |
| Apps | 95 / 11 | 82 / 10 | 155 / 11 | 133 / 10 |
| My things | 71 / 7 | 60 / 7 | 93 / 7 | 81 / 7 |
| Connectors | 153 / 15 | 150 / 14 | 242 / 15 | 244 / 14 |
| Settings | 138 / 12 | 130 / 12 | 198 / 12 | 193 / 12 |
| **All six** | **582 / 56** | **539 / 54** | **878 / 56** | **830 / 54** |

(Chinese is counted in characters. Connectors gained two: the line that was folded away now shows.)

More went where things are opened or go wrong:
- Apps, "More" open: 445 to 294 words. Claude or GPT: 224 to 203.
- Settings with a saved key: 259 to 207. Work IQ through LM Studio: 383 to 319.
- My things: Notes 261 to 220, Names 127 to 87, empty flash cards 116 to 79.
- Phone page: not ready 63 to 40; the camera set-up screen 100 to 61 words and 28 to 6 controls.
- Glasses: the changed sentences went from 226 to 160 English words.
- **Steps:** phone connection 3 to 2; calendar set-up Google 4 to 3, iCloud 4 to 3, Other 2 to 1.

## Kept, although tempting
Privacy lines; what a cloud build sends and costs; "can be wrong" warnings; every bottom line on the glasses
(it says which touch does what); "LM Studio is ready."; "More choices in Settings"; the long Windows firewall note
(it is what to do next).

## Argued by the second reader, left out
"The finished app runs here" (cloud build); the notes file's path on screen (the docs have it); "Leave empty to
keep it" in key fields and "Leave empty on the same Wi-Fi"; "Built by <model>" in the list of computer games;
"N of these use your calendar. Connect them" under the list of apps (each app says so itself).

## For other teams (sent, not done here)
- lane-chat: word findings, and the three suggestions at the foot take much room on a narrow screen.
- lane-firstday: start window lines that say a thing twice or in developer words.
- lane-overheard: one captions line.
- Nobody's yet: with an old code the glasses say "Can't reach the computer." (app.html, `notReady`), where the
  phone below says the right step. It is a fault in logic, not in words, so it was not touched.
- lane-desk's card (when joined): "Copy it to where you need it. CanUEven does not send it." can be
  "CanUEven does not send it."
- "It does not connect" on Home still says to scan with the phone's camera first, while the step says to scan in
  the Even app (lane-firstday reported it too).

## For README.md and docs/security.md
Nothing to add. docs/apps.md, connect.md and glasses.md follow the new button names.

## Not tried
No glasses, Even app, simulator, real phone, screen reader or keyboard-only pass; no Mac or Windows; no real
LM Studio, cloud key, service account or GitHub update. Many error and in-between states were made with made-up
server replies. Traditional Chinese was not looked at; no Chinese reader has read the changed lines. The chat's
screens came in while this work was running and were not trimmed here.

## Checks
`npm test` on the merged tree: see the message to the main chat. One check (Look Up, showcase) fails when the
computer's time zone is set to Asia/Dubai at night and passes without it; this lane changed nothing in that app or its check.

## Second round (the chat, the assistant's cards, the first ten minutes)

| From the start file to the first answer | Before | After |
|---|---|---|
| ChatGPT with your own key: presses | 10 and a scroll | 10, no scroll (the yes is brought into view) |
| ChatGPT: words on the choosing screen / with the key pasted | 100 / 171 | 85 / 135 |
| ChatGPT: controls on the choosing screen / with the key | 6 / 7 | 4 / 4 |
| LM Studio not installed: words on choosing / model screen | 100 / 68 | 85 / 49 |
| Decisions | the same | the same |

- The "Next" button beside the key is gone: the key is recognised as it is put in. "More choices in Settings" shows
  only when there is no key field (Work IQ on).
- The chat's written help: 15 answers shorter (English 365 to 269 words, Chinese 640 to 499 characters).
- "What the assistant may use": one sentence less, and the message for an unreadable file says that one tick turns
  the whole list on again. The card that asks about remembering is unchanged.

Sent to the owners of those files, not done here: start window and server messages (lane-firstday). lane-screens
keeps every bottom line on the glasses.

Not tried in this round: a real model, key, phone or glasses; the assistant's list and the memory card were pictured
with made-up answers. A second reader went through this round with the keyboard and repaired four things
(a hidden link, a button under the chat box, a box that could not be ticked, one Chinese name).

## Joining this lane to the others (2026-12-23)

Merged `claude/lane-joined-apps` 7338c20 and `claude/lane-assistant` 95b129b (which holds 99a29465,
and had already solved most of the clashes with `claude/lane-joined`). The unapproved `cloudApps`
tick is gone from the screen.

Where the assistant met the new apps, the checks found five faults. Fixed:

- "open my papers" offered the app Paper Kites instead of your papers.
- A question such as 哪个国家的人最爱喝咖啡 was taken by Coffee Round, as if 哪个国家的人 were a name.
- Three ordinary questions (a sum of money, a caption, a change of tone) went to the step that asks
  the model which app is meant.
- Two checks made their test apps in the old form of `recipe`.

Tried with stand-ins only. No model, glasses or phone.

## Reminders typed on the computer (asked by the main chat, 23 December)

A clock-time reminder typed on the computer ("remind me at five to call Sam") now goes the way a
reminder for another day goes, when keeping things is on: offered, one press ("Do this" under the
chat line), in `kept/reminders.json`, rings on glasses and computer. With keeping off it stays a
timer of the page, and the card says "Runs while this page is open." and how to keep it. A plain
timer says the first sentence; after a reload or in another window the card says no timer is running
in that page. Typed on the phone or said on the glasses: unchanged.

Not done: several reminders in one sentence stay page timers (and say so). "No, make that six" typed
in the computer's chat does not move a kept reminder (nor did it for another day). Two open windows
each show a due reminder once; the press in either removes it for good.
`docs/security.md`'s table of files does not list `kept/reminders.json` (it did not before either).
Tried in a browser with stand-ins, English and Chinese; not on glasses or the simulator.

Lists typed in the chat (the main chat's "done only if the person can see it"): the card shows the
whole list and "Stays while this page is open."; after a reload or in another window it says the
list is not there. Chosen over sessionStorage, so the "not saved" promise is not touched. A timer's
card shows its length and when it rings ("Rings at 2:24 PM"), not a running clock; that runs on Try it.

The page and the glasses keep timers and lists apart, and the chat now says so: with nothing of the
kind on the page it answers "None on this page. What runs on your glasses is shown there.", and a
sentence "on my glasses" about a timer or a list is not done, but quoted back to be said there.

Three repairs asked for afterwards: the Work IQ refusal of a draft and the guide now say that switching
Work IQ off brings drafts back; docs/glasses.md says that a list is gone when its screen is closed;
"Forget everything" in Help and the guide says it cannot be undone (its answer already names what went).
