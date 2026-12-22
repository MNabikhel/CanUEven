# Several things in one breath

HOUSE RULES. Read CLAUDE.md and the headers of bridge/features/index.mjs and bridge/glasses/index.js first. Words in English, simplified and traditional Chinese (traditional: the same words in its own characters). Every drawn screen also has a words version. No new setting. Say in README, 'What was tested', what was tried only with stand-ins and the simulator. The coming piece 'Plain orders are understood' adds 'remind me at three': if it is in, it is one more thing that fits here.

MOMENT. Coat on, three things in your head. Tried on the present code: 'Remind me in ten minutes to call Sam and open Day Board' sets a timer named 'call Sam and open Day Board'; 'Shopping list with milk and eggs and set a timer for 20 minutes' puts the timer on the shopping list; 'Set a timer for ten minutes and add milk to my shopping list' goes to the AI. So this also repairs orders that go wrong silently.

SAY. 'Set a ten minute timer, add milk to my shopping list and open Day Board.' '设一个十分钟的计时器，把牛奶加到购物清单，然后打开今日卡片。' 'What time is it in Tokyo and how many days until Christmas?'

RULE FOR CUTTING (new bridge/features/several.mjs, no model)
- Asked right after builder has passed on an answer it waits for, before byName. It does nothing while builder waits for an answer, while a step, practice or interpreter is on the display, or for an app wish, 'remember that ...' or 'in Notion, ...' at the start: those sentences go on whole.
- Cut at a comma, a full stop, 'and', 'then', 'also', 然后, 还有, 再, 并且, ， and 。, but only where the next part begins with an order or question word (set, start, stop, remind, add, put, open, make a list, what, how many, how much; 设, 提醒, 加, 把, 打开, 开始, 现在, 离). Speech recognition drops commas: the words must be enough.
- It counts only if there are two to four parts and EVERY part by itself is a complete request for one of: timers and checklists (toolRequest), the connected to-do list (connectedTodos), opening an app (byName, glassapps), focus, and what code works out (sure, not coin or die). Otherwise the sentence goes on exactly as today. If a cut leaves a part that fits nothing, try joining it to the part before, once: 'remind me to buy milk and set the table' stays one.
- Call only match() of these features, with ctx.text set to the part. At most one part may open an app or focus; it runs last, whatever its place. Two of them: not for us.

DOING IT. run() calls each feature's own run() one after the other with a ctx for that part and answers { reply: all replies as lines, tool: { kind: 'several', rows: [{ part, reply, tool }] } }. One that fails becomes a row with its reason; the others still happen. The strictest rule on encrypted connections of any part holds for the whole answer. Log: 'several: 3', never words. If any part's feature is quiet, all is quiet.

GLASSES (new glasses/several.js)
- Up to four rows, each 48 px high from y 20: sign at the left (clock, list, check, calendar), then the words large: 'Timer 10:00', 'Pasta 10:00', '+ milk', 'Tokyo 5:27 am', 'Day Board'. Chinese: '计时 10:00', '+ 牛奶', '今日卡片'. A bright tick at the right for done; an empty dim box for what still needs a yes; a crossed sign and 'Not done: ...' / '没有做：……' for what failed, in the wearer's own words.
- Bottom: 'Swipe: move   Up on a row' is NOT used. It is 'Swipe: choose   Tap: take back' / '滑动：选择   轻点：取消这一项' for rows done here (timer, list lines); a taken back row is dim with a line through it, and a tap does it again. On a row that cannot be taken back the bottom line is 'Swipe: choose   Double tap: close' / '滑动：选择   点两下：关闭'.
- A change at a connected service is never covered by a tap here. After three seconds without a touch, or with a double tap, the existing question 'Do this?' comes up for the first such row, exactly as today with its own tap, then for the next. Then the app opens, if one was asked for. With neither, the screen closes after six seconds and the first screen shows what is running.
- Timers and lists are started through their own tools without opening them: timer has start(), drop(); give list a function put(title, items, lang) that answers a function which takes just these lines away again. A timer that rings meanwhile goes first, as always; this screen comes back after it.
- untap(): what a tap did is taken back when it was the first half of Even's menu.

SCREEN WITHOUT TOOLS (Try it in words): the replies as lines.

ODD CASES. Nine timers: that row says why not. The same thing twice: two rows, both done. A service that does not answer: its row fails. 'Forget everything': all rows gone. A second sentence while the questions are waiting: the ones not answered are dropped, nothing was sent; the reply says 'Not added: call Sam' / '没有添加：给 Sam 打电话'. This also answers a tap that came too late.

PRIVACY. No part goes anywhere it would not have gone alone, and less goes to the AI. Every tap that is asked for today is still asked, each for one change. docs/security.md stays true without a new sentence.

CHECKS (new test/several.test.mjs). 150 sentences in English and both Chinese scripts, two thirds of them traps that must stay whole: 'milk, eggs and bread', 'remind me to buy milk and bread', 'compare rice and bread', 'how do I open and close the valve', 'what is 5 and 8', 'make me an app that sets a timer and adds milk', 'remember that I parked on level 3 and open the gate with 4471'. The three failing sentences above. One part failing. Taking back each kind. With the made-up to-do list: nothing sent before its own tap, each sent once. The existing test that says every example to all features stays green. Simulator: rows, take back, then the question, then the app.

Files: bridge/features/several.mjs (new), bridge/features/index.mjs, bridge/glasses/several.js (new), bridge/glasses/index.js, bridge/glasses/list.js (put), bridge/glasses/sayings.js, docs/glasses.md, README.md, bridge/test/several.test.mjs (new), bridge/test/look.test.mjs
