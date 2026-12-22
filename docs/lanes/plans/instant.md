# An app before you put your hand down

HOUSE RULES. Read CLAUDE.md and the headers of bridge/features/index.mjs, bridge/glasses/index.js, bridge/builder/maker.mjs and wish.mjs first. Words in English, simplified and traditional Chinese (traditional: the same words in its own characters). Every drawn screen also has a words version. No new setting. Say in README, 'What was tested', what was tried only with stand-ins and the simulator. The coming piece 'Plain orders are understood' also changes wish.mjs and features/builder.mjs: build on it if it is in.

MOMENT. In the gym: 'Make me an app that counts my push-ups.' Today a model writes code for minutes, and in our own try a small local model got only 3 of 8 simple wishes right the first time.

WHAT IT DOES. A wish that fits one of five proven kinds is a finished, working app about a second later, with no AI at all, also when no model is loaded. Everything else goes to today's builder, unchanged. The wearer never chooses between the two.

THE FIVE KINDS (new bridge/builder/recipes.mjs, templates in new bridge/builder/recipes/)
1. count: 'counts my push-ups', 'tracks how many glasses of water I drink, goal 8', '数俯卧撑', '记我喝了几杯水，目标8杯'. Screen: a ring at the left that fills towards the goal (without a goal: a plain ring), the number at size 72 in it, the name large at the right, under it '12 to go' / '还差12' or 'Today' / '今天'. Starts at 0 each day; the last seven days as small bars under the name. Tap: one more. Up: ten more. Down: take one back (not offered at 0).
2. rounds: 'eight rounds of 40 seconds work and 20 seconds rest', '8组，每组40秒，休息20秒'. Ring that empties, thick and bright for work, thin and dim for rest, seconds large in it, 'WORK' / '练' or 'REST' / '休息', 'Round 3 of 8' / '第3组，共8组', a dot for each round. Tap: start, pause. Up: next part. Down: start again. Worked out from the clock, never by counting ticks. Parts of 10 seconds to 60 minutes, 2 to 30 rounds.
3. daily: 'reminds me to tick off stretching, reading and vitamins every day', '每天打勾：拉伸、看书、吃维生素'. One to eight lines with boxes, empty again each morning. Tap: tick. Swipe: move. It sets no reminders: a wish with a time of day in it goes to the full builder.
4. countdown: 'counts the days until my trip on June 5', '倒数到6月5日旅行还有几天'. The number of days as large as it fits, the name and the date under it. On the day: 'Today' / '就是今天'.
5. picker: 'picks who pays: Tom, Anna or Ben', '抽签：小王、小李、小陈谁请客'. Two to twelve choices as cards round the middle; a tap lights them one after the other, three pictures, and one stays large. Never the same three times running.
Each has its own look, at the level of the included apps. English and Chinese in the template. Kept data under one key with a version number.

RULES (recipeFor(wish, lang) -> { kind, name, icon, fields } or null). Every part of the sentence has to be accounted for by a field; one word left over that is not filler ('a small', 'simple', 'please', 'for me') means null. 'Counts my push-ups and shows a graph by month' is null. Anything with a calendar, a list service, a sound, a photo, a person's data to look up, or a colour is null. Name: two or three words out of the wish ('Push-Ups', '俯卧撑'), made free like today (freeName). Icon by a small word table, else none.

HOW. maker.begin(): a new wish (no id) tries recipeFor first. On a hit it writes app.js from the template (fields as one JSON constant at the top; never pasted into code any other way) and saves it through store.save with recipe: { kind, fields } in the about, kept by checkAbout, model '' and cost none. features/builder.mjs then answers with the tool { kind: 'app', do: 'run' }: it opens at once, no waiting screen. The wearer's words stand as the dim top line of the first picture for two seconds.
If Work IQ is on, give the app the same mark 'stays' that an app built then gets.
In the about also write hears for count: 'I did {number} (push-ups)', '{number} (push-ups)', '我做了{number}个(俯卧撑)', with the thing's own word, and for daily 'I did [my] {text}', '我做完了{text}'; and give both templates said(g, words, found), which does it and draws, and returns false when it is not theirs. The piece 'apps-hear' uses these. Without it they are harmless: checkAbout must let hears { en, zh } pass, not refuse it. When 'apps-hear' is in, use its checks.

CHANGING IT. While such an app is on the display or was a moment ago: 'make it ten rounds', 'goal 50', 'add vitamins', '改成10组', '目标50': the fields change, a new version is saved, the picture changes in place and the count stays. 'Undo that' takes it back with today's undo. Any other wish goes to the full builder as today; the app it makes has no recipe any more. Tell that builder (firstMessage in prompt.mjs) which keys are kept and in which form, never their contents.

WORDS. Reply for the phone and a screen reader: 'Push-Ups is ready.' / '“俯卧撑”做好了。' On the computer the card says 'Made at once, without AI' / '立即做好，没有用 AI', no price. In the field on the screen Apps the same path is used, and the ready card appears at once.

ODD CASES. Already an app of that name: the new one gets 'Push-Ups 2'. A name that is a sentence: cut to 40 letters. Midnight while open: a new day begins. Goal reached: the ring closes and stays, counting goes on. A date in the past: the next one with that day. 30 February: null.

PRIVACY. Better than today: such wishes go to no model and no company. No new file besides the ordinary app.

CHECKS. 150 wishes in English and both Chinese scripts, at least 50 near misses that must be null; every template through builder/check.mjs with the smallest and largest fields and with quotes, backslashes and line ends in names; changes keep the count; no model there at all; provider.ask is never called on a hit; a day change with a moved clock. Paint every screen and look for cut or touching words. Simulator: say the wish, tap three times.

Files: bridge/builder/recipes.mjs (new), bridge/builder/recipes/ (new: count.js, rounds.js, daily.js, countdown.js, picker.js), bridge/builder/maker.mjs, bridge/builder/prompt.mjs (firstMessage only), bridge/builder/wish.mjs, bridge/features/builder.mjs, bridge/glassapps/store.mjs (checkAbout: recipe, hears), bridge/panel/builder.js (one line on the card), bridge/glasses/sayings.js, docs/apps.md, docs/security.md (wishes that need no model), README.md, bridge/test/recipes.test.mjs (new), bridge/test/builder.test.mjs
