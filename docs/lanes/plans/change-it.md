# 'Make it fifteen.' 'Take the milk off.' 'Undo.'

HOUSE RULES. Read CLAUDE.md and the headers of bridge/features/index.mjs and bridge/glasses/index.js first. Words in English, simplified and traditional Chinese (traditional: the same words in its own characters). Every drawn screen also has a words version. No new setting, no new screen besides the ones here. Say in README, 'What was tested', what was tried only with stand-ins and the simulator. The coming piece 'Plain orders are understood' adds reminders at an hour to timer.js: such a timer is changed by its hour.

MOMENT. Ten seconds after starting a timer or list: 'Make it fifteen.' Tried on the present code: 'make it fifteen', 'add eggs too', 'take the milk off', 'the other one' and 'undo' match nothing and go to the AI, which then talks as if it had done it.

WHAT IT DOES
1. 'Set a ten minute timer.' Then 'Make it fifteen' / '改成十五分钟'. The same ring becomes 15 minutes, counted from when it was started (after 10 seconds it shows 14:50). No second timer. A new length that is already over starts from now.
2. 'Five minutes more', 'two minutes less' / '再加五分钟', '少两分钟': for this timer.
3. 'Shopping list with milk and bread.' Then 'add eggs too' / '再加鸡蛋', 'take the milk off' / '去掉牛奶', 'tick the bread' / '面包买好了'. 'Add eggs and take the milk off' does both.
4. 'Stop the pasta timer.' Then 'no, the other one' / '不是，另一个': pasta is back with its right time, and the other one stops.
5. 'Undo' or 'take that back' / '撤销', '还原': the last change to a timer or list by voice or by touch is taken back.

WHAT 'IT' MEANS IS SETTLED ON THE PHONE. The page knows what is really there. glasses/index.js holds one lastDone for three minutes, in memory: { kind: 'timer' | 'list', did, label, count, undo(), others() }. timer.js and list.js set it when they do something. With each question the page sends it in the existing 'about' field as last: { kind, did, label (at most 40 letters), count }, beside what the open tool's about() says; keep the whole header under the limit in server.mjs. The server treats it as words from the page: check kinds and lengths, use the label only for matching.

RECOGNISING (new bridge/features/thatone.mjs, no model). In features/index.mjs directly after builder and byName, before touch. It wants a sentence only when ctx.about.last is there and the sentence is one of these short forms and nothing more (eight words at most). Without last, or with a question mark, it is an ordinary question. Order of meaning: a sentence for what is on the display goes first (an open app: builder already takes it; a step on the display: steps do; an answer: 'make it shorter' stays with touch), then last. 'Make it fifteen' without a unit means minutes for a timer; for a timer started in seconds or hours, that unit. For a list 'make it fifteen' is not ours. 'Undo' right after a change to an app stays with the builder.
It answers tools for the existing kinds: { kind: 'timer', do: 'change', seconds | by }, { kind: 'timer' | 'list', do: 'undo' }, { kind: 'timer', do: 'other' }, { kind: 'list', do: 'change', add: [], off: [], tick: [] }. Names are found on the phone the way timer.js finds them today ('egg' and 'eggs'); for lists do the same.

WHAT IS SEEN
- Timer changed: the timer's own screen with the new time; for two seconds the old length small and dim beside it: 'was 10:00' / '原来 10:00'.
- List changed: the list screen on the changed line. A line taken off stays for two seconds with a line through it, then the others move up. New lines come in bright at the end.
- Undo: the screen of that timer or list with the top line 'Back: Pasta 6:12' / '已恢复：意面 6:12' or 'Back: milk' / '已恢复：牛奶'.
- Two could be meant, such as 'the other one' with three timers: the existing pick list of timers, 'Which one?' / '哪一个？', swipe and tap. Not a new screen.
- Nothing found: 'There is no milk on this list.' / '清单上没有牛奶。' with the list under it.
- Undo when the last thing was something else (a note, an app deleted, a change at a service) within the three minutes: 'That can't be undone here.' / '这个在这里不能撤销。' For that the page sets last to { kind: 'other' } after the tools kept, connect and app delete. It never pretends.

UNDO EXACTLY. A timer stopped by mistake comes back with the end time it had, not with the time left when it was stopped. If that has passed meanwhile, it rings at once and says how long ago. An undo can be undone once ('undo' again puts it forward). Eight timers there already: 'There are eight timers already.' / '已经有八个计时器了。' (the existing sentence).

REPLIES for screens without the tools and for a screen reader: 'Changed to 15 minutes.' / '已改成15分钟。', 'Taken off: milk.' / '已去掉：牛奶。', 'Back as it was.' / '已恢复。'

PRIVACY. No model, nothing saved. lastDone goes after three minutes, with 'forget everything' and when the page closes. The label is not logged (the feature is quiet).

CHECKS (new test/thatone.test.mjs, with the page of test/page.mjs and a moved clock). Twenty conversations of 3 to 6 sentences in English and Chinese; the same sentences without last stay ordinary questions; with an open app, a step, an answer on the display; 30 near misses ('undo in Word, how', 'make it fifteen percent' after a sum, 'take the bus or the train', 'add eggs to the batter when'); a wrong or huge about from the page; undo across pause, resume and add; taps undone as well. Simulator: start, change, undo.

Files: bridge/features/thatone.mjs (new), bridge/features/index.mjs, bridge/glasses/index.js, bridge/glasses/timer.js, bridge/glasses/list.js, bridge/glasses/sayings.js, docs/glasses.md, README.md, bridge/test/thatone.test.mjs (new), bridge/test/tools.test.mjs
