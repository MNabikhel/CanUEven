# lane-chat: handover (2026-12-22, 21:10 UTC)

Out of date: this work is finished as far as it can be. See `docs/lanes/chat.md`.

Branch `claude/lane-chat`, on top of `claude/peaceful-gates-7kx47g` at e0c6e9e. Stopped in the middle because the lane goes on in a new chat.
**No line of the product was changed. The engine, the help and the screen do not exist yet.** What exists is the design and its contract.

## Done (step 1 and 2 of the task)

- `docs/lanes/chat/design.md`: the ONE design, the exact words, and the contract for three builders. Read this first.
- `docs/lanes/chat/index.html`, `chat.js`, `chat.css`: the clickable drawing (`?zh`, `?dark`, states such as `#first`, `#order`, `#tick`; list in design.md section 2). It uses files of `docs/lanes/design`.
- `docs/lanes/chat/pics/`: ten pictures, 30 to 91 KB each. The owner wants to see them; the main chat has not been told about them before this handover.
- `docs/lanes/chat/troubles.md`: the likely troubles, how to find out what is true, the answers in both languages, and 14 contradictions between README, screens and code (at its end).
- `docs/lanes/chat/actions.md`: every action and setting, take-back, who presses, what a model may know, security, what server.mjs hands over.
- `bridge/test/fixtures/watch.mjs`, `watch-hook.mjs`, `marks.mjs`: taken unchanged from claude/lane-promises (bebbaa2). Nothing uses them here yet.

The design in one breath: one line at the foot of every screen is the only place to type a wish; an order goes to its place, which is marked, and says one sentence with "Take back"; notices, ticks and key fields stay once, on their own screens, where the person presses.

## Half done, or to be looked at again

- The lead designer was stopped after its last file was written, but before its own report. design.md was read once by the chat that led this lane; nobody has reviewed it against the code.
- `troubles.md` and `actions.md` were written on the base BEFORE e0c6e9e. Line numbers there have moved, and sentences of screens, README and start files are shorter now. Take the words from the code.
- `actions.md` and `troubles.md` do not know the owner's later decision that one question may look everywhere. design.md does (`#may`, `assistant.may`).

## Left, in this order

1. Send the pictures to the owner by way of the main chat, with the five open points of design.md section 6. The Save bar (point 1) touches the settings lane.
2. Three builders at once, by design.md 4.1: engine, words and help, screen files. Tests of section 5.
3. Try the engine with hundreds of real sentences: misspelt, half, angry, Chinese. For what must NOT become an order: `bridge/test/fixtures/talk.jsonl` on claude/lane-talk (b7e7041): 1,920 lines, 720 with `"s": "question"`. 400 lines have `"held": true`: never tune on those.
4. Use `watch.mjs` for: the chat itself, a key pasted into the chat, and names, paths and addresses of this computer with a cloud model chosen. Break the code once to see each check fail.
5. Put the screen in when the new look has arrived in claude/peaceful-gates-7kx47g. It had not at e0c6e9e. If it is not there when the rest is done: say so and stop.
6. A reviewer who built none of it: ten stuck owners (no model, wrong Wi-Fi, old code, full disk, company computer, Chinese, cost, wants to get rid of it, nonsense, angry), then who can call the controls, what leaves the computer, what is kept.
7. Merge the newest base, `node test/make-traditional.mjs`, `npm ci && npm test`, then `docs/lanes/chat.md` (what it can do, what is left, what was not tried) and a short message to the main chat.

## Checks

- On bd518ed, with nothing changed: 1,616 of 1,619 passed, 0 failed, 3 skipped, after `npm ci`.
- Before `npm ci`, 103 failed, because two parts (quickjs) were missing from the installed ones. Always run `npm ci` first.
- NOT run: the checks on the merged base e0c6e9e, or with the three fixture files.
- The drawing: every state at 1360 and 390 wide in Chinese opened in Chromium without an error and without scrolling sideways. The ten pictures were looked at. Not tried: other browsers, a screen reader, Windows or a Mac. No native speaker has read the Chinese.

## Agreements with other lanes

- **lane-assistant** (c75eda3, `bridge/assistant/api.md`; a core, not finished, do not merge it for good yet): planEarly, planLate, run, undo, seen. `run()` answers `{ reply, lines: [{ from, text, no? }], next, tool }`. Every entry of `next` needs the person's press. Undo works for 10 minutes. A chat that asks `featureFor` has the assistant already; design.md 4.7 builds on that.
- **"What the assistant may use"**: `GET` and `POST do/assistant-may`, this computer only, all on, only what is off is kept. "Don't look in my notes" switches off at once, one line, take back. Switching on again is a plain order. "What can you see?" is answered from the list.
- **lane-talk**: orders for the glasses go to its rules. The chat has no rules of its own for timers, notes, lists or the calendar.
- **Main chat**: README, docs/security.md, version and CHANGELOG are its own. On a conflict in a sentence people read, the shorter new one stays. No pull request, push only to claude/lane-chat.
- Always the person's press: keys, sign-in, licence terms, deleting, spending, changes in a service, and what leaves for a cloud. Work IQ content stays with the local model.
