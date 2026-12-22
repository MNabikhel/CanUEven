# Advice from the research group

Nine views collected ideas, three judges scored them and one planner wrote this. It is advice,
not orders: `BRIEF.md` says what your lane is, and all fourteen lanes stay. Take from here the
exact screens, the sentences, the checks and the traps. Where the planner left your lane out,
read why, and either solve that problem or build the smaller thing that does work, and say so.

Sections menu (with answers), heard (with speech) and doubt (nobody's yet) have no chat of their own.

Two agreements between lanes:
- A feature may have `says: [{ en, zh, command }]`, short example sentences; `command: true` for a
  complete sentence with nothing to fill in. Help lists them.
- The order in `FEATURES` is set by the chat that merges. First match wins, so match narrowly.


## Facts and traps

- WHAT NEEDS THE OWNER'S YES: captions changes the 30-second promise in docs/security.md. kept and papers add a second exception to 'Nothing is kept' (allowed by the hard limits, but the sentence in security.md and README changes). answers holds a recording and one finished answer in memory for up to 2 minutes, which needs a line there too. The other lanes need no change to a promise.
- ORDER AND PARALLEL WORK: all nine can start now. sure and the bridge halves of kept, papers, heard, doubt and captions depend on nothing. Only answers owns app.html; menu, touch, heard, papers and doubt each add one marked block there and rebase on answers before their last test. captions uses hear() and deaf(), which exist.
- SHARED CONTRACT 1, to be put into features/index.mjs before the lanes start: each feature may have says: [{ en, zh, command }], short example sentences. Help lists them; 'Did you mean' compares with those marked command: true (complete sentences without blanks). Without this, touch and heard would each invent their own list.
- SHARED CONTRACT 2: order in FEATURES, first match wins: help, again, kept, papers, listen, sure, basics, doubt (addresses only), heard (always last).
- SHARED CONTRACT 3: pages(text) in bridge/glasses/pages.js cuts text into cards. papers, kept and captions import it; until answers is merged they can use wrap() from text.js behind the same name.
- EXPECTED SMALL CONFLICTS: the test list in bridge/package.json, the one-line lists in the three index files, and ctx in server.mjs featureContext(). All are added lines: keep both sides.
- VERIFIED IN THE CODE: text over 999 bytes is cut in glassesText() and fit(); toggle() returns at once while busy; the page gets { heard } and { answer } early only with stream=1 or when showThinking is on (server.mjs api()); endLive() waits for a loop that sleeps 500 ms; the 'reset' route exists and app.html does not use it; the date is not put into any request to the model.
- TRAP: ctx.keepInTalk() puts text into the conversation, and the conversation goes to a cloud service with the next question. Notes, passages and overheard text must never be passed to it.
- TRAP: ctx.write() waits in the same queue as questions (inTurn). A background check that is not cancelled would delay the next question. featureAnswer() passes no cancel signal to a feature's own address today; the doubt lane has to add it.
- TRAP: provider.ask uses a fixed temperature of 0.3 (providers.mjs), and a feature cannot change it. Asking twice more at 0.3 would mostly repeat the same mistake.
- TRAP: '(from Work IQ)' is added after the answer is stored, so the conversation does not know where an answer came from. 'Shorter' would label a Work IQ answer '(not from Work IQ)' unless the source is remembered.
- TRAP: event 5 comes both when the menu closes and when the app is left. The page must keep dropping a recording on every 5; a recording chosen in the menu starts only after it.
- number() and zhNumber() in features/basics.mjs are not exported; the sure lane needs both.
- The only part of the wearing report that can be proven here is a made-up message: the researchers found that the simulator sends no status changes.
- MEASURED BY OTHERS IN THIS WORK, NOT BY ME: three containers draw correctly and every swipe reaches the page when the text fits; the menu sends 4, the choice, then 5 (simulator 0.9.5). Second-opinion test on one Qwen2.5 1.5B model with 20 questions: all 5 wrong answers flagged, 3 of 15 right ones flagged, about 1.5 s extra per question on 4 cores.
- TRAP: test/try-glasses.sh always uses ports 1234, 8799 and 9899 and one test/out folder in each worktree, so two lanes on one machine cannot run it at the same time. Give each lane its own machine, or let the ports be set from outside first.
- NOT TESTED: I ran none of these designs. Line lengths and Chinese texts were written by me and still need a look in the simulator and by someone who reads Mandarin. Nothing here was tried on real glasses. I changed nothing in the repository.

## Left out by the planner, and why

- **Early speech-to-text while the person speaks, sending on a pause, and a streaming speech model** Real gain, wrong moment: it rewrites the most delicate microphone code while eight other lanes change what surrounds it. It also sends sound before the person decides to, against the README's 'stopped and not sent', and the streaming model's licence is not settled. Do it as one lane of its own after these are merged. First step then: measure the quicker English model named in docs/lanes/BRIEF.md with real voices.
- **Continuous captions and 'What did I miss?'** Lines come 2 to 4 seconds late with errors in a noisy room, by the researchers' own measurements, and all speech nearby would be sent all the time. 'Say that again' gives most of the value with one recognition per tap. Reconsider with a better speech model.
- **Notes from a meeting or a doctor's visit** A real 1.5B model failed at it in the buildability test (copied nearly every sentence, gave no sentence numbers), and a misheard dose turned into a tidy line can do harm.
- **Two-way interpreter, and phrase cards for other languages** Whisper base garbled Spanish, German and French in every reported test, and 'Interpret Spanish' was heard as 'Interpret Finish'. The menu entry for the other language covers English and Mandarin, the two languages the product supports. Phrase cards are the first thing to add once translations were read by native speakers.
- **Photo questions through the phone's camera** The simulator refuses the camera call and no real model that sees was tried, so only the file button could be proven. What people would photograph (small print, medicine, allergies) is what small models misread. Second wave, starting with letters and signs.
- **Hold to talk** The glasses use tap and then hold for their own menu, which this plan depends on. The two cannot be told apart safely without real glasses.
- **PDF and Word files, and a whole folder** Reading them well needs new packages or a parser that opens hostile files. Copy and paste into My texts works for every program from the first day.
- **Swipe past the end for more, prepared in advance** Swipes are misread on these glasses, preparing ahead uses battery and writes unasked questions into LM Studio's log, and small models invent more the longer they go on. 'Explain more' in the menu does it on request.
- **Correcting by voice: 'No, I said Australia'** In the speech test both corrections were misheard. 'Not what I said' in the menu, which records again and replaces the wrong question, always works.
- **Saved questions list, first-minute tour, tips under answers** Three ways to teach the same thing. 'Help' with examples that fit the settings, one line on the ready screen and the menu do it without a list to maintain, a tour that can trap people, or a line taken from every answer. Look at the tour again once the screens have settled.
- **Teleprompter, talking points, cue cards, rehearsal** Following a voice needs the streaming model; ticking off points missed a spoken point after one misheard word; cue cards need an open microphone on other people. Reading a pasted text as cards covers the everyday need. Rehearsal is the best of these and stays within 30 seconds: good second wave, but few people use it weekly.
- **Practising hard conversations, flash cards, thinking a decision through** Depends on what small models do worst (staying in a role, judging). Occasional use, and people would say very private things while LM Studio writes them to its log.
- **Drawn answers: big characters, charts, other scripts** The simulator does not enforce the real picture limits, so success there proves little, and charts make invented figures look like data.
- **Step-by-step guides, focus sessions, breathing (lane 'steps' in docs/lanes/BRIEF.md)** They grow out of the timer and checklist already built, and are not in the scored ideas. Add them after the card layout, which they would use.
- **A new look for the phone page and the computer's screens (lane 'look' in docs/lanes/BRIEF.md)** Worth doing, but last and alone: it touches the same screens as touch, heard, kept and papers and would conflict with each.
- **An offline Wikipedia for checked answers** The strongest cure for made-up facts, but the reader found is GPL and builds native code at install, and the files are 283 MB to 4.5 GB. My texts builds the search and the exact-words screen it would need. 'Not sure' is the smaller step now.
- **One key for each phone, with a Lost phone button** The most useful security step now that notes can be kept, but it changes how every address is served and conflicts with all lanes. Build it alone right after this batch; until then the encrypted-only tick protects notes and texts.
- **Guest mode, answers that clear themselves, a fixed answer for medicine and electricity questions** Good safety ideas nobody has measured. Exact answers already refuses dose sums. Guest mode belongs with one key for each phone.
- **Keeping the computer awake** Useful, but it changes how someone's computer behaves on three systems and nobody checked how. It cannot be proven in the simulator. Needs its own look.
- **Head movements, location, dashboard widgets and pop-up notifications** The simulator has no movement data or location. Widgets and notifications need a packaged app and a stable https address, which is the owner's decision.

## sure: Exact answers, worked out by code

WHAT IS SAID (whole sentence or no match; polite openings as in basics.mjs):
- Sums: 'what is 18 percent of 64.50', '7 times 86 plus 19', 'what is 12 squared'. Mandarin: '64.5的18%是多少', '7乘86加19等于多少'.
- Tip and split: 'split 84 by 3 with 15 percent tip', 'tip on 60 at 20 percent'. '84加15%小费三个人分'.
- Units: 'convert 350 Fahrenheit to Celsius', 'how many cups is 350 millilitres', '5 miles in kilometres'. '350华氏度是多少摄氏度'. Fixed table: length, weight, volume (US cup 236.588 ml, US and imperial gallon), temperature, speed, area.
- Dates and clock: 'what time is it', 'what day is it', 'how many days until March 3rd', 'what day is the 14th of June', 'what time is it in Tokyo'. '现在几点', '今天星期几', '离三月三号还有几天', '东京现在几点'. Cities: a fixed list of about 80 names in both languages mapped to IANA zones; an unknown city goes to the model.
- Follow-up within 2 minutes: 'and with 20 percent', 'and in Paris' / '那20%呢', '那巴黎呢' repeats the last sum with that one part changed.

HOW: a hand-written parser for + - x / %, powers and brackets, never eval. Work in integers scaled by decimals so 0.1+0.2 is 0.3. Results: at most 2 decimals for money and percent, 4 significant decimals otherwise; mark a rounded result with 'about' / '约'.

SCREEN (plain reply, so it uses the normal answer card):
line 1 the result, line 2 the sum as understood, line 3 the label.
EN: '11.61' / '18% x 64.50' / 'Worked out, not the AI'
ZH: '11.61' / '18% × 64.50' / '由程序算出，不是 AI'
Tip: 'Each pays 32.20' / '(84 + 15%) / 3 = 96.60 / 3'. ZH '每人 32.20' / '(84 + 15%) / 3 = 96.60 / 3'
Clock: '23:30, Monday 21 December' / 'By your computer\'s clock'. ZH '23:30，12月21日 星期一' / '按电脑的时钟'
Days: '72 days' / 'Monday 21 December 2026 to Wednesday 3 March 2027'. ZH '还有 72 天' / '2026年12月21日 至 2027年3月3日'
Cups: always name the cup or gallon used: '1.48 US cups' / 'US cup = 236.59 ml'. ZH '约 1.48 美制杯' / '美制 1 杯 = 236.59 毫升'
While Work IQ is on, ctx.mark is added as the last line.

ERRORS: divide by zero: 'That sum has no answer: it divides by zero.' / '这道题没有答案：除数是零。' A date that does not exist: 'There is no 30 February.' / '没有2月30日这一天。' Currency: 'I have no exchange rates: that needs the internet.' / '我没有汇率：那需要联网。' Anything half understood returns null and goes to the model.
NOT ANSWERED HERE: any sentence with a medicine word or mg/ml per kg (dose sums), and names that look like sums ('what is 7 Up', 'the 7 percent solution', 'what is 24 about').

DATE FOR THE MODEL: lib.mjs gets nowNote(question, now, zh). For questions with today, tomorrow, yesterday, now, this week/month/year, until, ago, how old, what year, 今天 明天 昨天 现在 这周 今年 还有多久, it returns '(Now it is Monday 21 December 2026, 23:30.)' / '（现在是2026年12月21日星期一 23:30。）'. server.mjs answer() adds it to the model's copy of the question in the same place as languageNote; it is not shown, not kept in the conversation. No time zone or place is named in it.

keepInTalk(q, a) after a result, so 'why?' has context.

Checks:
- 18% of 64.50 = 11.61; 7x86+19 = 621; 350 F = 176.67 C; (84 + 15%)/3 = 32.20; 0.1+0.2 = 0.3
- With a fixed clock of 21 Dec 2026: 72 days until 3 March; leap years; daylight-saving change days in two zones
- At least 60 sentences that must match and 60 that must not, English and Mandarin, including what Whisper base really makes of a dozen of them spoken by a computer voice
- No model call is made (stand-in counts requests), and it answers while the model is unreachable
- nowNote is in the request to the model for 'what day is tomorrow', absent for 'who wrote Dune', and never in history
- Simulator: try-glasses.sh say 'What is eighteen percent of sixty four point five', picture

## answers: Answer cards: at once, whole, and stoppable

DISPLAY: three text containers on every screen, never rebuilt between answers and tools: 'top' (id 2, y 0, height 32, textColor 1), 'main' (id 1, y 34, height 216, textColor 4, isEventCapture 1), 'bottom' (id 3, y 252, height 32, textColor 1). show() accepts a string (goes to main, top and bottom empty) or { top, body, bottom }. Only containers whose text changed are sent. The phone's lens box, the log line '[app] display <-' and try-glasses 'until' keep showing the three joined with newlines. Tool screens that are arrays of 3 or more lines are split the same way: first line to top, last to bottom, the rest to main, so timer, list and quiz look like the answers without changes in their files.

CARDS: new glasses/pages.js: pages(text, { width = LINE_WIDTH, lines = 7 }) -> array of strings. Breaks at a sentence or line end when at least 4 lines are full, otherwise between words; 3.5, e.g. and Dr. do not end a sentence; a Chinese character counts as 2; every page is under 999 bytes. Other lanes import this function.

WHILE ASKING: after the tap: top empty, main 'Thinking...' / '正在想…', bottom 'Tap: stop' / '点一下：停止'. As soon as words are recognised: top = the question, cut to one line. As the answer arrives: main fills card 1 at most every 500 ms. The wearer may swipe to cards that are already full; the shown card is redrawn only when its own text changed, so the text never jumps. Bottom while writing: '1/2  Tap: stop' / '1/2  点一下：停止'.
FINISHED: bottom '1/3  Swipe: more   Tap: ask' / '1/3  滑动：继续看   点一下：提问'; with one card 'Tap: ask' / '点一下：提问'. Last card: '3/3  Tap: ask'. The final text is drawn at once: endLive() no longer waits out its 500 ms pause.
SWIPE down/up: next/previous card; at either end nothing happens. Boundary events within 400 ms of each other count once. TAP when finished: ask the next question, as now.

STOP: a tap while busy stops, but taps in the first 600 ms after sending are ignored. The page posts 'stop' with the question's id; the bridge ends the model, and if at least one whole sentence had arrived it keeps question and part answer in the conversation, otherwise neither. Bottom: 'Stopped   Tap: ask' / '已停止   点一下：提问'. Nothing had arrived: main 'Stopped.' / '已停止。'. A stop never turns the microphone on. If the bridge does not confirm in 2 s the page aborts the request.

STREAMING: ?stream=auto always streams { heard } and { answer }; { thinking } only when 'Show the model\'s thinking' is on. While Work IQ is on nothing of the answer is streamed before its source is known, exactly as today without the setting, and the source '(from Work IQ)' / '(not from Work IQ)' stands on the bottom line of EVERY card: '1/3  (not from Work IQ)'.

SEND AGAIN: each question gets a random id from the page (?id=). The bridge keeps the last finished answer in memory for 2 minutes under its id; the same id again returns it without asking the model. forgetAll() clears it. The page keeps the last recording in memory until an answer has come, for at most 2 minutes. After a lost connection: main 'The connection to the computer was lost.\nYour question is still here.' / '与电脑的连接断了。\n你的问题还在。', bottom 'Tap: send again   Swipe down: drop it' / '点一下：重新发送   向下滑：不要了'. Double tap, leaving, or a new recording throws it away. A recording stopped by a double tap is never kept or sent (unchanged promise).

HOOKS for other lanes, all in app.html, each marked '// lane:<key>': footer(text) puts a line on the bottom of the answer on display if it is still the same answer; onAnswered(fn) called with { id, question, reply, tool, workIq, cloud }; answerOnDisplay() -> { id, page, stopped } or null; askText(text, { asIs, top }). LIMITS: a card has 7 lines of 44 Latin or 22 Chinese characters.

Checks:
- pages(): joined cards give back every word, for English, Chinese, mixed text, a 4,000 character answer and one 300 letter word; every card under 999 bytes and at most 7 lines
- Simulator: a long answer, swipe through all cards and back, picture of each; no card scrolls by itself (every swipe reaches the page)
- A swipe to card 2 while card 3 is being written: card 2 is not redrawn
- Tap at 200 ms after sending is ignored; tap at 1 s stops; the stand-in sees its connection closed; the microphone stays off
- Stopped with one sentence: follow-up has it as context. Stopped with nothing: conversation unchanged
- Work IQ on: every card carries the source line, no { answer } is sent early, plain Wi-Fi still gets no answer, 'stop' and an answer by id obey the same rule
- Kill the bridge mid-question, start it again, tap: the same recording is answered; after a double tap instead, nothing is sent
- The log still has lengths only
- Timer, list and quiz pictures before and after

## menu: Follow up without a word

MENU (menuObject on the start page and on EVERY rebuild; labels at most 32 bytes, ids 1 to 7). Labels follow the language of the last question; rebuild only when that language changes:
1 'Shorter' / '短一点'
2 'Explain more' / '多讲一点'
3 'In Chinese' or 'In English' (the other one; only when Settings allow both) / '用英文说' or '用中文说'
4 'Not what I said' / '我不是这么说的'
5 'New conversation' / '开始新对话'
6 'Help' / '帮助'
7 is reserved for the captions lane.

One path for finger and voice: entries 1, 2, 3, 5 and 6 send a fixed sentence through askText(), the same sentence a wearer can say: 'Say it shorter.' '说短一点。' 'Explain more.' '多讲一点。' 'Say that in Chinese.' 'Say that in English.' '用中文再说一遍。' '用英文再说一遍。' 'New conversation.' '开始新对话。' 'Help.' '帮助。' The top line shows the label. features/again.mjs recognises the first three kinds (plus 'shorter please', 'in simple words', 'tell me more', 'in Mandarin'); 5 and 6 belong to the touch lane.

again.mjs: takes the last question and answer from ctx.talk() and asks with ctx.write. Fixed instructions: shorter = 'Say the answer again in one short sentence. Keep every number and every name.'; more = 'Give up to 4 further facts or steps that are not in the answer yet. One short sentence each.'; language = 'Translate the answer into X. Output only the translation.'
CHECKED IN CODE: shorter must be shorter than the original and hold no number that was not in it; a number that got lost, or a longer text, means: show the first sentence of the original with 'The model could not shorten this safely.' / '模型没能可靠地缩短，这是原文的第一句。' More: sentences that repeat the answer are dropped; nothing left: 'The model has nothing to add.' / '模型没有更多可说的。' Translation that comes back in the wrong script: 'The model did not translate it.' / '模型没有翻译出来。'
The new text is one more answer in the conversation. If the original came from Work IQ, the new one says '(from Work IQ)' too: server.mjs remembers the source of the last answer beside the conversation (forgotten with it) and gives it as ctx.lastMark.
No answer yet: 'There is no answer to change yet. Tap and ask something.' / '还没有回答可以修改。点一下提问。'

NOT WHAT I SAID: page only. Waits until the menu has closed, then records with 'Say it again. Tap to send.' / '请再说一遍，点一下发送。' and sends ask-audio?instead=1. Once words are recognised the bridge removes the last question and its answer from the conversation and answers the new one. Nothing recognised: the old pair stays. Stopped with a double tap: the old answer comes back.

EVENTS: opening the menu sends 4, choosing sends menuItemClickEvent, closing sends 5. On 4: a recording is dropped; if it began less than 1.5 s before (the opening tap), the previous card comes back without a message, otherwise 'Recording stopped.\nTap to talk.' / '录音已停止。\n点一下说话。'. The chosen action waits for 5, at most 1.5 s. On ANY 5 a running recording is dropped, as today: never weaken that, because 5 can also mean really leaving. While a question is being answered a choice is ignored, with bottom line 'One moment, still answering' / '请稍等，正在回答'. While a tool is open, 1 to 4 first close it.

Checks:
- Simulator: menu, down, tap for each entry in both languages, pictures; the menu is still there after an answer, a tool and leaving and coming back
- Event order 4, choice, 5 starts exactly one recording; 4 then 5 alone starts none; 5 without 4 while recording stops the microphone; no 5 at all starts after 1.5 s
- 'Shorter' with a stand-in that drops '3 percent', that writes more, and that answers nonsense: the original first sentence is shown
- With a real small model (one of 1.5B is on this machine, see facts): 20 answers shortened, translated and extended; numbers reported in docs/lanes/menu.md
- An answer from Work IQ keeps its source after 'Shorter'
- instead=1 leaves one pair in the conversation, not two; silence leaves the old pair
- Every entry also works when spoken; 'explain more about black holes' and 'make the bed shorter' stay ordinary questions

## touch: Help from facts, forget from the glasses, and a Home that shows the stuck step

HELP: 'help', 'what can you do', 'show me around' / '帮助', '你会做什么'. Reply in cards built from what is switched on now. Card 1: 'Tap: talk, tap again: send\nSwipe: turn the card\nDouble tap: leave\nTap, then hold: menu' / '点一下：说话，再点一下：发送\n滑动：翻页\n点两下：离开\n点一下再按住：菜单'. Then one line for each feature from its 'says' examples (see facts), under 'You can say:' / '你可以说：'.
ABOUT ITSELF: 'which model is this' / '你是什么模型': 'The model is X, on your own computer.' / '模型是 X，在你自己的电脑上。'; with a cloud service 'The model is X from Y. Your questions go to Y over the internet.' / '模型是 Y 的 X。你的问题会通过互联网发送给 Y。' 'Where do my questions go' / '我的问题会发到哪里': 'To your own computer. CanUEven keeps none of them. LM Studio, the program that runs the model, writes its own log there.' / '发到你自己的电脑。CanUEven 不保存。运行模型的 LM Studio 会在那台电脑上写自己的日志。' On plain Wi-Fi add: 'This Wi-Fi connection is not encrypted.' / '这个 Wi-Fi 连接没有加密。' 'How do I leave' / '怎么退出': 'Double tap. The glasses ask first.' / '点两下，眼镜会先问你。' None of these goes into the conversation or needs the model.

FORGET: 'new conversation', 'start over', 'forget everything' / '开始新对话', '全部忘记'. Calls forgetAll(). 'Started fresh. I have forgotten this conversation.\nTap to talk.' / '已重新开始，刚才的对话已忘记。\n点一下说话。' If notes or texts are kept, add: 'What you asked me to keep is still on the computer, under My things.' / '你让我保存的内容还在电脑上的 My things 里。'
HOLDS: 'what do you hold' / '你记住了什么': 'In memory: 3 questions, forgotten in 7 min.\nKept on the computer: 12 notes, 2 texts.\nLM Studio keeps its own log.' / '记忆中：3 个问题，7 分钟后忘记。\n保存在电脑上：12 条笔记，2 篇文字。\nLM Studio 有自己的日志。' Counts and times only. Needs ctx.forget() and ctx.holds() from server.mjs; a feature may export held(ctx) -> { en, zh }.

READY SCREEN: 'Ready. On this computer.\nTap to talk.' / with a cloud service 'Ready. Cloud: OpenAI.\nTap to talk.' / with Work IQ 'Ready. On this computer, with Work IQ.\nTap to talk.' Bottom line: 'Say \"help\" to see what I can do'. English only until a Mandarin question was asked, then '已就绪，在这台电脑上。\n点一下说话。' and '说“帮助”看看我会什么'. Change the matching sentences on Home and in the README's lane note.

HOME: the page sends health?at=glasses, refused or browser (only these three words are accepted) once after starting and with each sign of life. Steps that tick themselves off, the stuck one opens with its fix:
1 'Scan QR is there in the Even app' (a tick box the person sets) fix: the existing hub.evenrealities.com text, moved here.
2 'The phone reached this computer' fix after pressing 'I scanned it, nothing happened': 'Likely causes: the phone is on another Wi-Fi or a guest Wi-Fi, or a firewall on this computer blocks port N. On a company computer, ask IT about port N.'
3 'The page opened in the Even app' fix for browser: 'The code was opened in the phone\'s browser. Scan it inside the Even app instead: Even Hub, Scan QR.'
4 'The glasses show it' fix for refused: 'The glasses did not take the page. Check in the Even app that they are connected, then scan again.'
The headline says 'Ready' only for step 4, or 'The phone is connected, the glasses are not yet.' The panel is English, as now.

OFF THE HEAD: getDeviceInfo and onDeviceStatusChanged. isWearing === false or isInCase === true (never undefined; ring messages ignored by serial number): a recording or a listening tool stops at once and is thrown away. Settings gets 'Forget the conversation a minute after the glasses come off', off by default: page posts do/off and do/on, the bridge counts the 60 seconds, a running timer is left alone. The help text says: 'Works when the glasses report it. Not tried on real glasses.'

Checks:
- The privacy answer is right in all combinations: LM Studio, each cloud service, Work IQ, plain Wi-Fi, encrypted
- 'help me write an email', 'what can you do with leftover rice', 'forget it' stay ordinary questions, in both languages
- Works while the model is unreachable; no model call; nothing enters the conversation
- New conversation empties the conversation, the answer by id and the undo pair; kept notes stay
- Home in Chromium for browser, in the simulator for glasses, with the Even app stand-in for refused; an unknown at= value is ignored
- A made-up deviceStatusChanged message stops a recording; undefined does nothing; back on within 60 s keeps the conversation
- holds() contains no words from any question

## heard: Being understood

DID YOU MEAN: for a sentence of at most 5 words (8 Chinese characters) that no feature wanted. It is compared with every feature's fixed commands (says entries with command: true). A match needs a small letter distance or the same simple sound key (Chinese: at most one character different), a clear lead over the second best, and the sentence must not be an ordinary question (starts with who, what, why, when, where, how, is, are, do, can, 谁, 什么, 为什么, 怎么, 吗 at the end).
Screen: top 'Heard: Say it, Sharger' / '听到：…', body 'Did you mean\n\"Say it shorter\"?' / '你是不是想说\n“说短一点”？', bottom 'Tap: yes   Swipe: ask it as heard' / '点一下：是   滑动：按听到的提问'. Tap sends the command through ask(). Swipe sends the heard words with { asIs: true }, which this feature never catches again. Double tap closes. Plain reply for Try it: 'Did you mean \"Say it shorter\"?'.
The feature stands LAST in FEATURES and never answers for typed text. Commands that throw something away (new conversation) also go through this question, never straight.

MY WORDS: a part on My things. Title 'Words to hear right'. About: 'Names and words that come out wrong. They stay on this computer.' Each row: 'The word' (Siobhan) and 'What it hears instead' (shiv on, Shivon). Buttons 'Save', 'Delete'. Box 'Try it': type a sentence, see what it becomes. Limits: 200 words, 60 characters each, 5 variants each. Errors: 'Write the word first.' 'That variant is an ordinary English word and would change good sentences.' 'That is more than 200 words. Delete some first.'
First version replaces only the typed variants, exact and whole words, longest first, ignoring case; no guessing by similarity. Called once, right after cleanTranscript(), for spoken questions and for the captions lane. A changed question shows the corrected words on the top line, so the wearer sees it. Stored as words.json in the kept folder, readable only by the owner; never logged, never sent to the phone or a cloud service as a list. Saving happens only on the button.

Checks:
- Real mishearings from a run with the project's Whisper base and computer voices: at least 'Say it, Sharger' is offered as 'Say it shorter'; list every command tried and how it came out
- 100 ordinary short questions and answers ('yes', 'Austria', 'more tea', 'tell me a joke') pass untouched
- Swipe asks exactly the heard words, once, with no loop
- Replacement table: whole words only, longest first, Chinese variants, unchanged sentences stay byte for byte the same
- words.json has owner-only rights on Linux and Mac, survives an update, and its words appear in no log line
- Pages in Chromium with the keyboard only and at a narrow width

## kept: Remember this

Off until switched on: My things, part 'Remembered', about: 'What you asked the glasses to remember, in your own words. A file on this computer.' Switch 'Let the glasses keep what I ask them to'. Under it: 'On ordinary Wi-Fi a note you ask for travels to the phone unencrypted, as answers do.' and the tick 'Show notes only over an encrypted connection'. While off: 'Remembering is switched off. Switch it on in CanUEven on the computer, under My things.' / '记事功能没有打开。请在电脑上的 CanUEven 里打开 My things 把它打开。'

KEEP: 'remember that I parked on level 3, row F', 'remember: ...', 'make a note that ...' / '记住我把车停在三层F排', '帮我记一下…'. Whole sentence; 'remember to ...' is kept the same way, with the extra line 'I cannot remind you by myself.' / '我不会主动提醒你。'
Screen: top 'Keep this?' / '要保存吗？', body the exact words, bottom 'Tap: keep   Swipe: no' / '点一下：保存   滑动：不保存'. Double tap: no. NOTHING is written before the tap. The bridge holds the text for 2 minutes in memory under a one-time ticket; the tap posts only the ticket (do/keep). Then 'Kept.' / '已保存。', or 'Not kept.' / '没有保存。', or after 2 minutes 'Too late, say it again.' / '超时了，请再说一遍。'
'Keep that' / '把这个记下来' after an answer: the same question with the answer's words, labelled 'From the AI' / 'AI 的回答' everywhere.

FIND: 'what do I know about Priya', 'what did I ask you to remember', 'where did I park', 'what is on level 3' only when explicit. Two groups: explicit phrases always answer here; other questions with I, my or 我 answer here only if a note shares at least half of the question's content words, otherwise they go to the model. Simple word endings are ignored (park, parked), Chinese by pairs of characters. Screen: top 'Today, 10:42' or '3 December' / '今天 10:42' or '12月3日', body the kept words exactly, bottom '1/2  Swipe: next   Tap: ask' / '1/2  滑动：下一条   点一下：提问'. Newest first, at most 9. None: 'Nothing kept about that.' / '没有保存过相关内容。' The model is never used and the notes never enter the conversation (a cloud model would get them with the next question).

FORGET: 'forget that' / '忘掉这条' within 2 minutes of a note on display, or 'forget the parking' / '忘掉停车的事'. Always asks: 'Delete this?' + the words, 'Tap: delete   Swipe: no' / '要删除吗？' '点一下：删除   滑动：不删'. Then 'Deleted.' / '已删除。' 'Forget everything' belongs to the touch lane and does not delete notes.

COMPUTER: list newest first, search box, edit, Delete, 'Delete all' with 'Delete all 12 notes? This cannot be undone.', and 'The file is at ...'. Errors: 'The note could not be saved: the disk is full or the folder is locked.' / '保存失败：磁盘已满或文件夹被锁定。' A damaged file is set aside as notes.damaged.json with a sentence on the screen, never overwritten.
LIMITS: 500 notes, 300 characters each: 'That is too long to keep. Say it in a sentence or two.' / '太长了，请用一两句话说。' While Work IQ is on nothing can be kept: 'Nothing is kept while Work IQ is on.' / 'Work IQ 打开时不保存任何内容。' Finding notes then still works, over the encrypted connection, with the source line.

Checks:
- No file exists before the tap, after a swipe, after a double tap, after 2 minutes, or after a made-up or used ticket
- The words shown equal the words stored equal the words found, in English and Chinese
- The stand-in model gets no request for keep, find or forget, and its next request holds no note
- Work IQ on: keep refused, folder unchanged. Encrypted-only tick: plain Wi-Fi gets 'Open the encrypted connection to see your notes.' / '请用加密连接查看笔记。'
- File rights, a full disk, a damaged file, two writes at once, an update leaves the file alone
- No note text in the log, also with LOG_TEXT=1
- 'remember the Titanic?', 'where did I go wrong in this sum', 'forget about it' stay ordinary questions
- Simulator: keep, find, delete, pictures; Chromium: list, edit, delete all, a note that contains HTML is shown as text

## papers: My texts: read them on the glasses, ask them, see the exact words

COMPUTER, My things, part 'My texts', about: 'Text for the glasses: directions, a recipe, a lease. It stays on this computer.' One box to paste into, 'Title' (optional), 'Add a file' (.txt, .md, .csv). Two buttons: 'Show on the glasses' (memory only, gone after 2 hours or when CanUEven closes) and 'Keep for questions' (saved in the kept folder). List of kept texts with size, 'Show on the glasses', 'Delete'. Notes: 'When a passage is given to the model for a short answer, LM Studio writes it to its own log on this computer.' and, on plain Wi-Fi, 'On ordinary Wi-Fi the passages you ask for travel unencrypted, as answers do.' with the tick 'Only over an encrypted connection'.
Errors: 'This is not a plain text file. Open it, select all, copy, and paste it here.' 'That is over 1 MB. Split it, or paste the part you need.' 'That is 50 texts already. Delete one first.'

READ: when something new was sent, the ready screen gets the line 'New text from your computer. Swipe down to read.' / '电脑发来了新文字，向下滑阅读。' It never opens by itself and never covers an answer. The page asks for it every 5 s and only while it is in front and free. Also by voice: 'open my text', 'show my text' / '打开我的文字'. Screen: top the title, body a card (pages()), bottom '2/7  Swipe: turn   Double tap: close' / '2/7  滑动：翻页   点两下：关闭'. It comes back at the same card within the session. A tap asks a question, as everywhere. No model is involved.

ASK: 'in my texts, how long is the notice period' (also papers, notes, documents, 'in the lease') / '在我的文件里，通知期是多久', '合同里…' only when a text has that title. 'In this text, ...' / '这段文字里…' means the one shown last. Texts are cut into passages of about 120 words with neighbours overlapping by one sentence, ranked by plain word search (BM25; Chinese by pairs of characters; the index is in memory).
Screen 1: top the title, body the best sentence with one before and after, copied exactly, bottom '1/3  Swipe: more   Tap: ask' / '1/3  滑动：更多   点一下：提问'. Up to 3 passages. After them one last card, written only when it is swiped to: 'In short (AI, can be wrong): ...' / '简单说（AI，可能有错）：…', from those passages only; if the model says NONE or gives a number that is not in the passages: 'The model found no clear answer. Read the passage.' / '模型没有找到明确答案，请看原文。'
Nothing fits: 'Not in your texts.' / '你的文字里没有。', never a guess. No texts yet: 'There are no texts yet. Add one in CanUEven on the computer, under My things.' / '还没有文字。请在电脑上的 CanUEven 里的 My things 添加。'
Cloud service chosen: passages are shown, the last card is left out, the model is never called: 'Short answers need a model on this computer.' / '简短回答需要这台电脑上的模型。' Passages never enter the conversation.

FOR MY DESK: 'send that to my computer' / '把这个发到电脑' puts the last answer, 'write this down for my desk: ...' / '帮我记到电脑上：…' the words said, into a box 'From your glasses' at the top of the same part, with Copy and Clear. Memory only, at most 10, gone after 2 hours or with Clear. Glasses: 'It is on your computer, under My things.' / '已放到电脑上的 My things 里。' While Work IQ is on it is refused: 'Not while Work IQ is on.' / 'Work IQ 打开时不可用。'

Checks:
- Every passage shown is an exact piece of the file (string compare), English and Chinese
- 30 questions on 5 made-up texts: right passage first, counted and written down; 10 questions with no answer give 'Not in your texts.'
- With a cloud service: the stand-in cloud gets no request from any of this, also not with the next ordinary question
- 'Show on the glasses' leaves no file; 'Keep for questions' leaves exactly one; Delete removes it
- A file name like ../../x, a file full of HTML, a binary file, 1 MB of one long line
- The line on the ready screen does not appear over an answer, a tool or a recording
- With a real small model: the last card on 20 questions, right and wrong counted
- 'what is in my pocket', 'in my opinion', 'send that to my boss' stay ordinary questions
- Simulator: read 7 cards, leave, come back to the same card; ask; pictures

## doubt: Says when it is not sure

No command and no waiting: the answer is shown first, as always. For a finished ordinary answer the page posts do/second with the question's id. The bridge does it only when all of this holds: a model on this computer, Work IQ off, not a tool or feature answer, not stopped, the question asks for a fact (who, when, where, which, how many, how much, how long, what year, what is the / 谁 哪 几 多少 什么时候), the answer is under 300 characters and holds a number or a name that is not in the question. It asks the same question, with the same conversation before it, twice at temperature 0.9 and at most 90 tokens. Code, not the model, compares the first key fact (a number, else a name; 1,912 = 1912; twelve = 12; Chinese numbers too).
Both agree, or nothing can be compared: nothing is shown. Never 'checked' or 'verified'.
One or both differ: the bottom line becomes 'Not sure: another try said 1943' / '不确定：另一次回答是 1943', cut to one line, on every card, with the card number kept in front. If the other answers have no clear fact: 'Not sure: check this' / '不确定：请核实'. If the wearer has moved on, nothing is drawn. The doubt is not added to the conversation.

IT NEVER GETS IN THE WAY: any new question, tap to talk, stop, leaving or 'new conversation' ends it at once: the page aborts the request and the bridge stops the model. It starts 500 ms after the answer. If the first answer took more than 8 s, it is skipped.
SETTINGS, under the model: 'Ask twice more in the background and say when the answers differ'. Help: 'Catches some mistakes, not all: a model can repeat the same mistake. Uses more of the computer. Not used with a cloud service or Work IQ.'
DEFAULT: decided by measuring, not by taste. On if, for at least three models between 1B and 8B and 100 questions with known answers (50 English, 50 Mandarin), at least half of the wrong answers are flagged and at most one in five right ones; otherwise off. The numbers go into docs/lanes/doubt.md. Errors are silent: a second try that fails shows nothing.

Checks:
- Stand-in that contradicts itself: the line appears; one that agrees: nothing; one that answers 'about 1,912 people' and '1912': nothing
- A new question while it runs: the stand-in sees its connection closed and the new question is not delayed (time measured)
- No request with OpenAI, Anthropic, Work IQ, a feature answer or a stopped answer
- The comparison table: numbers in words, thousands separators, years, names with accents, Chinese numbers
- The measurement above with real models, with every question and result in the lane note
- Simulator picture of the line on card 1 and card 2

## captions: Say that again: the last half minute, only when you ask

BUILD IT, BUT MERGE ONLY AFTER THE OWNER'S YES: the microphone is on for up to 15 minutes, while docs/security.md says recordings stop after 30 seconds.
Off until switched on in My things, part 'Say that again': 'Lets you start listening from the glasses. Up to 15 minutes at a time. Only the last 30 seconds are held, in the phone\'s memory, and they reach this computer only when you tap.' and 'In many places you must ask people before you record or transcribe them, and many workplaces do not allow it.' While off: 'Listening along is switched off. Switch it on in CanUEven on the computer, under My things.' / '旁听功能没有打开。请在电脑上的 CanUEven 里的 My things 打开。'

SAID: 'listen along', 'start listening' / '开始旁听', or menu entry 7 'Listen along' / '开始旁听' (shown only when switched on).
Screen 1, every time: 'This listens to the people around you.\nAsk them first.' / '这会听到你周围的人说话。\n请先征得他们同意。', bottom 'Tap: start   Double tap: no' / '点一下：开始   点两下：不要'.
Listening: top 'LISTENING 12:40' / '正在听 12:40' counting down from 15:00, body empty, bottom 'Tap: what was said?' / '点一下：刚才说了什么？'. The top line stays on every screen of this tool for as long as the microphone is on.
TAP: body 'One moment...' / '请稍等…', then the last 20 s as text, newest words last and on the card that is shown, bottom 'Check numbers   Tap: in short   Swipe: back' / '请核对数字   点一下：简短版   滑动：返回'. Listening goes on behind it. A second tap: one sentence from the model on this computer, 'In short (AI): ...' / '简单说（AI）：…', with instruction 'What was said, and was the listener asked to do something? One short sentence, only from this text.' With a cloud service the second tap says 'Needs a model on this computer.' / '需要这台电脑上的模型。' Nothing recognised: 'No words recognised.' / '没有听清。'
ENDS: double tap, 15 minutes ('Listening has ended.' / '旁听已结束。'), leaving, another app or the menu in front, glasses taken off, asking a question, connection lost for 30 s. The sound is overwritten and every text of the tool is dropped. Nothing goes into the conversation, the log or a file.
REFUSED while Work IQ is on: 'Not while Work IQ is on.' / 'Work IQ 打开时不可用。' LIMITS: 960,000 bytes in the ring; the bridge refuses more than 30 s; one piece at a time. No live captions, no speaker names.

Checks:
- The ring never holds more than 30 s; without a tap the bridge receives no sound at all (requests counted)
- Every way of ending switches the microphone off, each with its own check, also while a piece is being recognised and while the microphone is still starting
- The microphone is never on without the top line saying so: checked on every screen
- Switched off, Work IQ on, cloud service: as written above
- Nothing on disk, in the log or in the conversation afterwards
- Simulator: a two-voice recording, tap, pictures; words and numbers compared with the script; time from tap to text written down, with noise added at two levels
- A normal question right after listening works and has its own 30 s limit
