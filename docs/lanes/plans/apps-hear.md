# Say it anywhere, and the right app does it

HOUSE RULES. Read CLAUDE.md and the headers of bridge/features/index.mjs and bridge/glasses/index.js first. Words in English, simplified and traditional Chinese (traditional: the same words in its own characters). Every drawn screen also has a words version for glasses that take no pictures. No new setting or menu. Say in README, 'What was tested', that this was tried with stand-ins and Even's simulator only.

MOMENT. Hands full, no app open: 'I just watered the plants.' Today that sentence matches nothing and goes to the AI (tried), so personal apps die in the second week.

WHAT IT DOES. The wearer taps, speaks, taps. The app's own picture comes up with the job already done, stays four seconds, and what was there before is back. Asking works the same way: 'When did I last water the plants?' shows the picture and changes nothing.

WHO TAKES PART NOW: apps that come with CanUEven, and apps whose about has the field `recipe` (made from CanUEven's own templates by the piece 'instant'; it may not be there yet). Apps whose code a model wrote do NOT take part: that waits for the owner. Keep this rule in one function mayHear(app), with a check. The model's reply never carries `hears` or `recipe` (readReply builds the about itself): add a check for that.

PATTERNS. about.json gets hears: { en: [...], zh: [...] }, at most eight each. Allowed: plain words, (a|b) choices, [optional] words, and the gaps {text} {name} {number}. It is never read as a regular expression. checkAbout in glassapps/store.mjs refuses a pattern without a fixed word besides I, my, the, a. An entry may have ask: true: it only looks.
- Last Time: 'I [just] (watered|fed|walked|cleaned|changed|washed|took|gave) {text}', '我(刚|刚刚)(浇|喂|遛|洗|换|吃)了{text}'; ask: 'when did I last {text}', '我上次{text}是什么时候'
- Friend Sky: 'I [just] (called|met|saw|texted) {name}', '我[刚](见了|联系了){name}', '我[刚]给{name}打了电话'; only a person already in the sky
- My Habits: 'I (did|finished) [my] {text}', '我(做完|完成)了{text}'; only a habit already there
- Promises: 'I promised {name} {text}', '我答应了{name}{text}'
- Work Time: '(start|switch to) working on {text}', '开始做{text}'; only a project already there
- Score: 'point for {name}', '{name}得一分'; only while a game is running

HOW
- New optional app part said(g, words, found), beside start and tap (glassapps/inside.js, box-worker.mjs). It returns false for 'not mine'. In it g.use, g.ask, g.listen and g.close are refused; it may load, save, draw and set or call off its reminders.
- runner.say(id, words, found, ctx): a short session with the same checks as open (sealed on plain Wi-Fi, marked for Work IQ). Saves and reminders are held back; it answers { view, commit(), undo() } or null (false, a mistake, or longer than 1.5 s). A look (ask: true) can never save. If the same app is open behind the question, close that session first, writing nothing of its own, and open it again after commit. commit writes; undo puts back exactly the kept values and reminders from before.
- New small feature `hears` in features/index.mjs after kept and before aboutStep. match() finds the pattern, calls runner.say and returns what waits; it has no lasting effect, because other features' match() functions are also called on trial. run() commits. Numbers through number() and zhNumber() in features/said.mjs. A sentence with a question mark matches only ask entries. No model is used. The feature is quiet: its words stay out of the log.
- Two apps fit: the existing list 'Which one?' / '是哪一个？' with these apps; a tap does it there.

SCREEN. The app's picture; only the bottom line is CanUEven's: 'Tap: open   Up: undo' / '轻点：打开   上滑：撤销'. For a look: 'Tap: open' / '轻点：打开'. Four seconds count from when the display has shown it. Up: the picture from before with 'Taken back' / '已撤销' for two seconds, then away. Down or double tap: close at once. Tap: the app opens as an ordinary app. Add this visit to glasses/app.js beside run, list, ready.

ODD CASES. The phone sends undo twice: done once. The answer is lost on the way: opening the app shows the truth. A ringing timer covers the visit: it ends, the work stays done. App deleted meanwhile: 'not here any more', as today. FORGET everything: a visit goes, kept data stays, as today.

PRIVACY. An app gets only the one sentence that fits, never others or the conversation; no model sees it; nothing is logged. In docs/security.md, table 'An app can', add: 'get a sentence of yours that fits what it listens for, only apps that came with CanUEven or were made from its own templates'. One line in docs/apps.md and api.md.

CHECKS (new test/hears.test.mjs). All patterns in both languages against all features at once; 60 near misses that stay questions ('how many push-ups should I do', 'I just moved to Berlin', 'I saw a film', 'I took the wrong train, what now'); undo restores data byte for byte; a look saves nothing; an app that hangs; plain Wi-Fi with a sealed app; a model-made app with hears in its file is not asked. Simulator: the picture, the return after four seconds, undo.

Files: bridge/features/hears.mjs (new), bridge/features/index.mjs, bridge/glassapps/store.mjs (checkAbout), bridge/glassapps/inside.js, bridge/glassapps/box-worker.mjs, bridge/glassapps/box.mjs, bridge/glassapps/runner.mjs, bridge/glassapps/api.md, bridge/glasses/app.js, bridge/glassapps/included/{last-time,friend-sky,habits,promises,work-bars,score}/*, bridge/glasses/sayings.js, docs/apps.md, docs/glasses.md, docs/security.md, README.md, bridge/test/hears.test.mjs (new), bridge/test/showcase*.test.mjs
