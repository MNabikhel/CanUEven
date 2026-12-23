# Handover: lane-desk (branch claude/lane-desk), 2026-12-22

UNFINISHED. It works from sentence to Copy, but the card is not on Home and the faults below are not repaired.
The owner's yes, the job and the rules: `board.md`, "desk texts", and "What was asked" at the end of this file.

## What is done
| Part | Files (in bridge/) |
|---|---|
| The memory, the prompts, the check for invented facts, the addresses | `features/desk.mjs` |
| Which sentences are meant (no model) | `features/desk-said.mjs` |
| The screens on the glasses, and the example on the phone page | `glasses/desk.js`, a line in `glasses/index.js`, an entry in `glasses/sayings.js` |
| The card "From your glasses" | `panel/desk.js` (built, NOT mounted) |
| Three small marked places | `server.mjs`: the import, `deskBefore()` and `onDraft` before "shorter" is taken, `deskSaw(...)` after a feature has answered |
| Checks | `test/desk.test.mjs`, `desk-said`, `desk-glasses`, `desk-panel` (all `.test.mjs`), `test/fixtures/desk-questions.mjs` (over 220 sentences that must stay questions) |

How it hangs together:
- `ctx.before` is what the last feature answered when that is not in the conversation ("that"). `deskSaw` notes it.
- The glasses send `about: { kind: 'desk', step: 'draft', id }` while a draft is on the display.
- The phone has only `POST do/desk-write`, `desk-put`, `desk-off`, `desk-drop`. This computer's page has `POST pc/desk`,
  `desk-copied`, `desk-back`. Reading is a POST so that a page of another website is turned away.
- 5 texts at most, 3000 characters each. "Put it back" works for 20 seconds. A draft waits 10 minutes.
- "Forget everything" takes all; a new conversation or other settings take only the drafts; a pause takes neither.

## Faults to repair, in this order
Found by a try as a wearer and by a review by someone who built none of it. Both were stopped early. Reproduced by them, not again by me.

1. **The words can get into the log.** With LOG_TEXT=1, when the model server answers with an error that repeats the message, the
   catch in `server.mjs` (`http.createServer`) prints it: "Write a reply ...", `desk-write` and "shorter". This breaks a promise.
   In `compose()` replace such an error with a fixed sentence and keep the codes `unreachable` and `token`, as `run()` in `connect.mjs` does.
2. **"That" and "shorter" mean the draft although a newer answer is on the display.** Draft, then "How long is a marathon?", then "Put that
   on my computer" puts the draft there. `about()` in `glasses/index.js` falls back to the tool that waits behind.
3. **"No, I said April" on a draft goes wrong.** `correction()` in `server.mjs` runs first and replaced the name instead of the month. Skip it while
   `onDraft(tools.about)`; let `draftChange` take "no, X", "not X, Y", "I said X", "I meant X".
4. **"Forget everything" does not hold for a feature's answer still on its way.** Call `deskSaw` only when `cameIn === forgotten`.
5. **CanUEven's own refusals count as an answer** ("The model did not come up with a list", "Not kept: ..."), and the real answer is lost.
   `deskSaw` takes every reply without a tool.
6. **A draft that was cut off looks finished.** Pass `whole: true` to `ctx.write`, say that it was too long, and do not cut silently.
7. **"send it", "send it to Priya" on a draft goes to the model.** Take it, and say that CanUEven does not send and how to put it on the computer.
8. **"Shorter" after "add that ..." may lose what was added:** `askChange` gives the model only the first words, not `draft.added`.
9. **"Changed." is said when nothing changed,** or when "shorter" came back longer. The sentence for it (`SAY.same`) is there and unused.
10. **Untrue sentences after "Down: take it off":** a draft older than 10 minutes, a text copied more than 20 seconds ago, a text removed with Remove.
11. **"What do you know about me?"** does not name a waiting draft or a text that can still be put back (`held()`).
12. **"Check this, you did not say it" is untrue** for "the third", "the twenty-third", "quarter to eight", "noon", "a dozen", "half an hour", 三千, 三万.
    Each also costs a second model call. Invented places and promises are not seen at all.
13. **Sentences.** Taken wrongly: "Write on my computer keeps freezing why", "Put on the computer the lights in the office", "Put on my laptop jazz from
    the sixties", "Put on my mac lipstick tonight or tomorrow", 放到笔记本里, 把它放到桌面上; "Write a reply to Priya and remind me at five" makes the
    reminder the message; "Write a message to Tom in Slack: hi" is for "Tom in Slack". Missed: "Write a reply to Mrs Chen from
    accounting: approved", "Stick that on my computer", 放我电脑上, 写给小李：可以.
14. After the tap, "shorter" says "There is no answer yet." The screen does not say to swipe down first.
15. Small: the same reply put twice waits twice; `desk-back` can bring more than 5; a page that is open could, within one look (3 seconds), copy the old
    words of a changed draft (a new id for each put would end that).

Suspected, not confirmed: `desk` stands before `connect` and may take a message meant for a connected service.

## Then, in this order
1. When the new Home has arrived in claude/peaceful-gates-7kx47g: merge it and put the card on it. It needs
   - an empty `<section id="desk" hidden></section>` on Home;
   - `import('./panel/desk.js').then(({ mountDesk }) => mountDesk($('desk'), { post: (name, body) => post(`pc/${name}`, body), say: (text) => { $('say').textContent = text; } })).catch(() => {});`
   - the translation of the page (`inPlace()`, called in `panel/screens.js`) must skip `$('desk')`: it takes the line breaks out of the texts on the screen.
   **Until then the glasses say "On your computer" and "open Home", and no page shows the text. Do not release it like that.**
2. `docs/lanes/desk.md`: what a person can say, what is left, what was not tried.
3. The whole `npm test`, then the main chat gets a short message.

## What was run, and what not
- The whole `npm test` ran on the merge 80e7a00 (Node 22, Linux), with the card's two files in the folder: 1734 passed, 3 skipped, 2 failed (names of touches, and "Home" in Chinese
  sentences). Both were repaired in 46dc462, and the four check files concerned pass (61). **The whole set was not run again after that.**
- `test/desk.test.mjs` watches the real program with `fixtures/watch.mjs` (taken unchanged from claude/lane-promises, bebbaa2): not printed, not in a file,
  sent nowhere. It does not cover fault 1. Broken on purpose, it failed as it should.
- The card in Chromium with stand-ins for a refused clipboard and a hidden tab: 21 of 21, before the last change to it (a changed draft shows its new words), which only `desk-panel` checks.
- Electron 45.7.0 with every permission denied, in a small window of its own: `navigator.clipboard.writeText` is refused, `document.execCommand('copy')` after a
  click works. The card itself was not tried in CanUEven's window.
- NOT tried: Even's simulator, real glasses, the microphone, a real model, LM Studio, a real Work IQ, Windows, macOS, the card in Safari or Firefox, a screen reader,
  apps' frames against the addresses, two phone pages at once, a cloud service chosen between an answer and "put that". A run with a badly behaved
  model and with Chinese was stopped before anybody read it.

## Decisions, and agreements with other lanes
- A draft is made of the person's own words alone. It is not part of the conversation, and no text that waits here is given to a model.
- While Work IQ is on: only the person's own words; drafts and answers are refused with a sentence.
- What a connected service said is put there marked (`from`), and is not sent to the phone a second time.
- When five wait, a sixth is refused; nothing is dropped silently.
- A tap puts a draft there from any of its pages: it goes no further than the wearer's own computer and can be taken off again.
- A bare "Write a note to my boss" stays a question for the AI, as `test/orders.test.mjs` (lane-talk) and `test/kept.test.mjs` want. "Write a reply to Priya" asks what it should say.
- Changed in others' files: help shows the examples under "Your own things" (the group "Ask" was full), so that group is always there: one line in
  `test/touch.test.mjs`. The touches of this screen stand in the list in `test/first-screen.test.mjs`.
- From the main chat: on a conflict in a sentence people read, keep the shorter new one; after a merge run `node test/make-traditional.mjs`.
- README.md and docs/security.md belong to the main chat.

## Words proposed for docs/security.md (true only once faults 1 and 4 are repaired)
> Texts you put on the computer from the glasses wait in CanUEven's memory, at most five, until you copy or remove them, say "forget everything", or close
> CanUEven. They are not written to a file or the log, and CanUEven sends them to nobody. Only CanUEven's own page on this computer shows them. After Copy a
> text can be put back for 20 seconds. What you copy is then in your computer's clipboard; Windows can keep a history of that and share it between your
> devices if you switched this on. LM Studio can keep log files of its own, with drafts in them.

For README.md: "Say 'Write a reply to Priya: yes, but only from March', read it, tap, and copy it on your computer. CanUEven does not send it."

## What was asked
"Write a reply to Priya: yes, but only from March": a short text in the wearer's own tone, no invented facts, read on the glasses, one tap puts it on the
computer; "shorter" or "friendlier" before that. "Put that on my computer" after any answer, and "Put on my computer: ..." with own words, without a model. English and
Chinese. One calm card on Home, "From your glasses", the newest first, few and short, with Copy; the text goes once it was really copied, with a short way back.
Memory only, limits on number and length, only this computer's own page reads it, nothing is sent, no mail program is opened. While Work IQ is on, only own
words. Text from services stays marked and never goes to a cloud model. Nobody may think that the reply was sent. No ordinary question is taken (100 collected).
Push only to claude/lane-desk; no pull request, no version change, no CHANGELOG, no real keys. Checks for Windows, macOS, Linux and Node 20.17 to 26.
