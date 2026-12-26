Take it along (copy on the computer, see it on the glasses)

WHAT CANUEVEN IS. An assistant for Even Realities G2 glasses (green one-colour display, 576 by 288 dots, tap, double tap, swipe up and down, no camera, no speaker) that runs on the owner's own computer (Node.js, folder bridge/). The computer has its own page (bridge/panel.html); a page on the phone (bridge/app.html) draws on the glasses. Read first: CLAUDE.md, docs/product.md, docs/design.md, docs/glasses.md ('The rules of a screen'), .claude/skills/verify/SKILL.md, bridge/glasses/lens.js. Start from origin/claude/lane-joined. Your branch: claude/lane-along. Push only there. Never open bridge/.env or bridge/.bridge-token.

THE MOMENT. You leave your desk for a meeting. You copy the room and its door code, click CanUEven, press Ctrl+V. In the same second the code stands on the glasses in huge digits. You paste three figures from a spreadsheet and an address too. In the corridor you swipe from one to the next. Nothing was spoken, no phone taken out, no AI asked, no account needed. It avoids the product's weakest point: understanding free wording.

WHAT EXISTS. 'Send to glasses' on the screen My things sends pasted text, but as pages of text, one at a time, forgotten once shown, and out of sight. The way to the phone is in bridge/features/stage.mjs (stage-send, stage-wait, stage-got; exactly one thing at a time, in memory) and bridge/glasses/stage.js (askForMore, showSent).

ON THE COMPUTER. Paste anywhere on Home while no field has the keyboard. A small part of Home then shows the exact picture the glasses will show, with a line such as 'With you: 3'. Beside each card: 'Show as text instead' and 'Remove'. For all: 'Done with these'. For those who do not know about pasting, one quiet button: 'Take something along', which opens a field. A paste into any field, a key or a calendar address there, stays exactly as it is today. Never look at the clipboard without the person's paste. One line says: 'Kept in memory only, until midnight or until CanUEven closes.' On a connection that is not encrypted it also says: 'On its way to the phone, others on this Wi-Fi could read it.' A text that looks like a password or a key (one unbroken run mixing letters, digits and signs, or a known key beginning) is not sent at once: 'This looks like a password. Send it to the glasses?', with 'Keep it here' having the focus.

WHICH PICTURE. Plain code decides from the form of the text; no model. Four kinds only:
1. NUMBER: a code, a phone number, one figure, or one such line with a few words. The number as large as fits on one line (sizes 96, 60 or 36), the words small above it.
2. NAMES AND VALUES: two to six lines, or rows with a tab as a spreadsheet gives them, each a name and one value. Names quiet on the left, values bright on the right. A tap makes one row large.
3. LIST: lines or bullets. One line large, the next ones quiet under it. A tap ticks it.
4. TEXT: everything else, an address too: large lines if short, otherwise pages.
The strict rule: unsure means text. No character is ever changed, rounded, dropped or reordered; leading zeros, spaces in phone numbers, currency signs and decimal commas stay. What does not fit is reached by a swipe, never cut without a word. A formula, HTML or a script is only text.

ON THE GLASSES. When a card arrives and the display is free, it is shown at once. Top line, quiet: a short name and '1/3'. Middle: the picture. Lowest line: the touches, from menu.js. Swipe up and down: the card before and after (in a long text, first its pages). Tap: as above. Double tap: back to the first screen, where a quiet line says 'With you: 3', and a swipe down opens the cards when that line is the first one. It never covers the microphone, a question, a ringing timer or a running talk; then it waits. The sentences 'show what I took along' and 'done with these' work too, in English and Chinese.

LIMITS. At most seven cards; the eighth asks to take one away first, never drops one silently. At most 4,000 characters each. In memory only: gone at midnight, when CanUEven closes, with 'Done with these', and with 'forget everything' (features/index.mjs says what held() and forget(why) must answer). Never on disk, in the log, in the page's address or storage, or given to a model.

HOW TO BUILD IT
- New bridge/glasses/along-kind.js: the pure function text -> { kind, parts, title }, used by the computer's page and the glasses alike. Write its table of examples first. A spreadsheet's rows arrive with tabs; textFrom() in stage.mjs turns tabs into spaces, so do not use it.
- New bridge/glasses/along-shapes.js: card -> { shapes, bottom, words }, with lens.js only (scenes.test.mjs refuses other sizes and lights). The computer paints the same shapes with paintOn in bridge/panel/picture.js.
- New bridge/features/along.mjs: holds the cards; addresses for the computer (add, remove, as text, clear, list) and for the phone (the whole set).
- New bridge/glasses/along.js: the tool on the glasses. The whole set is copied to the phone's page as soon as it changes, because the connection breaks in the corridor: once there, every card can be swiped without the computer. After a reload of the phone's page it fetches the set again.
- Delivery: do not open a second long wait; browsers allow few connections. Let along.mjs use the existing one through a small export of sendOut in stage.mjs, and let stage.js hand a tool of kind 'along' to page.other('along'). Only one thing can wait there: a card must not push out a talk that is waiting, nor the other way round. Check this.
- New bridge/panel/along.js: the paste, the preview, the buttons. It draws everything itself into one empty box, as panel/desk.js does.

SHARED PLACES. Two other teams work at the same time: one on the first screen of the glasses (app.html, glasses/voice.js), one on Home and Try it (panel.html, panel.js, panel/look.js, panel/setup.js, glasses/sayings.js). In shared files add only: one empty box beside the box 'desk' in panel.html, one import line beside desk's in panel.js, one line each in TOOLS and FIRST in glasses/index.js, and one line in features/index.mjs. The first screen without a connection is the first team's work; you make sure that open cards stay readable without it.

ORDER AND TIME. Until 04:00 UTC: kinds, their examples, painted pictures. Until 06:00: the glasses. Until 07:30: Home. Then both languages, a cut connection, docs/glasses.md and a line in docs/security.md. Stop adding at 08:45; then all checks, a reading of the whole change as a reviewer, the simulator. Finished by 10:30 UTC. If time is short, drop first the ticking, then NAMES AND VALUES (it becomes text); NUMBER and TEXT must be perfect.

ASK YOURSELF at the start and at the end: is this quicker than taking out the phone? If a paste does not reach the glasses in about a second and is not readable at a glance, say so and stop.

DONE WHEN
1. 150 made-up pastes (codes, phone numbers, spreadsheet cells, prices, addresses, agendas, long texts, Chinese, odd signs, HTML): in all 150 no character lost or changed; at least 143 get the expected picture; every other one falls back to text.
2. Every kind painted to pictures and looked at in both languages. Two fresh helpers who have not seen the input name the main fact of 18 of 20 pictures. Say that these were helpers and not people.
3. From paste to picture in Even's simulator: measured, about one second.
4. Connection cut after the paste: all cards can still be swiped. After a reload with the connection back, the set is there again.
5. Checks: a paste into any field is untouched; the clipboard is never read without a paste; a likely password asks first; seven cards at most; nothing on disk, in the log or sent to a model; gone at midnight, on closing and with 'forget everything'; it never covers a question, the microphone, a ringing timer or a talk; a waiting talk and a waiting card do not push each other out.
6. In a real browser: light and dark, 390 wide, keyboard only, English and Chinese.
7. 'Send to glasses' and talks work as before. The whole check suite is green. The report says what nobody has tried: real glasses, a real phone in a corridor, Windows and Mac clipboards.

NOT IN IT
Files and pictures, bars, charts or clock cards, watching the clipboard by itself, keeping cards on disk, a browser extension, sending from the phone or to other people, a model that shortens or explains, listening for words that bring up a card.