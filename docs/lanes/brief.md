See it and use it before any set-up (the real display on the computer)

WHAT CANUEVEN IS. An assistant for Even Realities G2 glasses (green display, 576 by 288 dots, microphone, touches) that runs on the owner's own computer (Node.js, folder bridge/). The computer has its own page (bridge/panel.html) with screens such as Home, Try it and Apps. Read first: CLAUDE.md, docs/product.md, docs/design.md, docs/security.md ('When the microphone is on'), .claude/skills/verify/SKILL.md. Start from origin/claude/lane-joined. Your branch: claude/lane-try-first. Push only there. Never open bridge/.env or bridge/.bridge-token.

WHY. Two gaps hide the best of the product from everybody without glasses, the owner included.
(1) On Try it, 'Set a timer for ten minutes' shows text characters where the glasses show a drawn ring. The cause is small: draw(text, now, picture, drawn, voice) in bridge/panel/look.js is given 'drawn' and 'voice' and paints neither, only 'picture'.
(2) When LM Studio is missing, Home says 'Choose your AI': download a model of several GB or paste a paid key. Yet timers, lists, reminders, world times and simple own apps work with no AI at all.
The goal: within two minutes of opening the page, a newcomer without glasses, account or AI has seen their own sentence turn into a glasses picture, and has made an app of their own.

PART 1: THE SAME PICTURE AS ON THE GLASSES (first; it can ship by itself).
- bridge/test/screens/frame.mjs has a small function, layout(frame), that says where every text box and drawing stands for all kinds of screens: message, picture, voice, drawn, card. Move it to a new file bridge/panel/lens-paint.js and let the test code import it from there, so there is one truth.
- Paint its result on the existing canvas (#lens-picture) through bridge/panel/picture.js and glasses/paint.js, with the light as the glasses show it (asSeen). Use it in look.js for every screen of a tool, and for answers. Keep the words in #lens for screen readers, and as what is shown if painting fails.
- Something that changes every second repaints without flicker, and the page stays quick on a weak laptop: measure it.

PART 2: HOME WITHOUT AN AI.
- homeState and HOME_PARTS in bridge/panel/setup.js: while no AI is chosen, Home is a new state, 'try first'. What the person sees, from the top: the title 'Try it now'; one line, 'This is what the glasses show. No glasses and no AI needed.'; the large black display; under it three sentences to press: 'Set a timer for ten minutes', 'Make me an app that counts my push-ups', 'Shopping list with milk and eggs'. A press runs the sentence on that display at once. In the own app, a press on Tap counts one. A field to type in stands below.
- After the first success two quiet lines appear: 'I have the glasses: connect them' and 'Ask it anything: choose an AI'. The present choice of an AI stays whole, below or one press away. It also comes forward when somebody asks something that really needs an AI, with one plain sentence why. The phone's code must stay reachable: the glasses work without an AI too.
- Follow design.md: one main blue button in view, no cards or lines, light and dark, 390 dots wide, by keyboard, English and Chinese.
- Two dead ends to remove. On Apps, the field to build an app is hidden with 'There is no model to build apps with yet', although apps with a ready recipe need no model: show the field, and ask for an AI only when the wish needs one. And sentences offered on Try it must work with what is set up: with no AI, leave out those that need one ('Walk me through changing a tyre' and the app that tracks time per project were reported to fail). Decide this by running each sentence in a check, not by a list written from memory. The list is FIRST in bridge/glasses/sayings.js.
- Do not open with the app Home By: late at night its sample day begins with 'too long'.

PART 3: TALK ON THE COMPUTER. Last, in commits of its own, behind a switch that is OFF. The computer's page has never used a microphone; this is new, so the owner must say yes before it is merged or switched on. Say so in your report. If parts 1 and 2 are not finished by 07:00 UTC, leave it out.
- New bridge/panel/talk.js: a button, Talk. Press to start, press to stop, 30 seconds at most. The display shows the glasses' own 'Listening' screen the whole time. Sound is changed to 16,000 samples a second, 16 bit, mono, by an audio worklet served from our own address (the page's rules, PANEL_RULES in server.mjs, allow only our own scripts; do not loosen them), and goes to the existing address ask-audio with the same headers as a typed question in panel.js.
- Under it one line says where the sound goes: 'Understood on this computer', or the name of the speech service if one is set up. While the speech part is still downloading (77 MB at the first start), Talk says how far it is, and the sentences can be pressed.
- No microphone in the browser, or refused by the person or the company: say so plainly, offer typing, never work around it. In the app's own window (bridge/app/main.cjs refuses every permission, and docs/security.md promises that) the button is not shown; do not change that file.
- A row for the microphone table in docs/security.md, in the same commit.

YOUR FILES: panel/look.js, panel/lens-paint.js, panel/picture.js, panel/setup.js, panel/builder.js (the field), panel/talk.js, panel.html, panel.js, panel/words.js, glasses/sayings.js, test/screens/frame.mjs. Two other teams work at the same time. Do not touch app.html, glasses/voice.js, glasses/index.js, features/stage.mjs or panel/connect.js. The team 'Take it along' adds one empty box and one import line of its own to panel.html and panel.js, beside the existing card 'desk'; leave those places alone.

ORDER AND TIME. Part 1 by 04:30 UTC, part 2 by 07:00, part 3 only then. Stop adding at 08:45; then all checks, both languages, a reading of the whole change as a reviewer. Finished by 10:30 UTC. Existing checks name every state of Home and expect 'Choose your AI' as the first title: change them in the same commit, and only where the meaning really changed.

ASK YOURSELF at the start and at the end: would somebody who sees this for the first time stay longer because of it? If not, say so and stop.

DONE WHEN
1. Timer, list, world time, focus, steps, an answer and an app are painted on the computer with the same places and words as render.mjs paints for the glasses, compared by a check. The words are still there for a screen reader.
2. A check with an empty folder and no AI, in a real browser: from opening the page to a painted running timer with one press; then the push-up app is made and counts to 1. Nothing leaves the computer meanwhile (test/fixtures/watch.mjs).
3. Every sentence offered without an AI is pressed by a check, and none ends in an error or in 'choose an AI'.
4. With an AI set up, Home is as before; the way to the phone's code and to choosing an AI is never more than one press away.
5. Pictures looked at: light and dark, 1200 and 390 wide, English and Chinese, keyboard only.
6. If part 3 was built: a recorded sentence used as the microphone in Chromium ends as a painted timer; a refused microphone gives a plain sentence; the microphone is off after the second press, after 30 seconds and on leaving the page; with the switch off the button does not exist.
7. The whole check suite is green. The report says what was not tried (Safari, a real microphone, Windows, a Mac) and that Talk waits for the owner's yes.

NOT IN IT
A floating window that stays on top, recording a film, a permanent or automatic microphone, changes to app/main.cjs or to the page's security rules, a tour, new apps, changes to how a sentence is understood, the first screen of the glasses.