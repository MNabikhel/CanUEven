# Connect it, and the question you asked is answered

HOUSE RULES. Read CLAUDE.md, the headers of bridge/features/index.mjs and bridge/glasses/index.js, bridge/features/connect.mjs, bridge/panel/connect.js and docs/connect.md first. Words in English, simplified and traditional Chinese (traditional: the same words in its own characters). Every drawn screen also has a words version. No new setting or menu. START ONLY when the coming piece 'Settings, Connectors and My things: half as long, and in Chinese' is in: it rewrites panel/connect.js and that part of panel.html, and this builds on its order (Your calendar first, then rows). Say in README, 'What was tested', that no real account was tried.

MOMENT. The first evening: 'What is on my to-do list?' Nothing is connected. Today the answer is an instruction, and most people stop there. Now the question waits, and is the first thing answered once the list is connected.

SAY. Any calendar or to-do question that answers 'No calendar is connected yet' or 'No to-do list is connected yet' today (the cases 'none' and 'no-todos'), and 'Connect my calendar', 'Connect my to-do list', 'Connect Todoist', '连接我的日历', '连接待办清单', '连接 Todoist' (names out of connectors/catalog.mjs).

ON THE GLASSES (new bridge/glasses/plug.js)
1. An open plug at the left, painted. Large: 'No to-do list yet' / '还没有待办清单' (or 'No calendar yet' / '还没有日历'; for a named service 'Connect Todoist' / '连接 Todoist'). Under it: 'Connect it on your computer. I'll keep your question.' / '在电脑上连接。你的问题我先记着。' Without a question the second sentence is left out. Bottom: 'Tap: show it there   Double tap: not now' / '轻点：在电脑上打开   点两下：以后再说'.
2. After the tap: 'Now on your computer' / '请看电脑', under it 'Open CanUEven there. The button is waiting.' / '在那里打开 CanUEven，按钮已经准备好了。' The plug's two halves stand apart. Bottom: 'Double tap: not now'. The screen may be left; the question goes on waiting, and the first screen has the line 'Waiting: to-do list' / '等待连接：待办清单'; Down opens it.
3. When it is connected: the plug closes in two pictures, 'Todoist is connected' / 'Todoist 已连接', and below, in quotation marks, the question from before. Bottom: 'Tap: answer it   Double tap: close' / '轻点：回答   点两下：关闭'. It takes the display when that is free, as an app that is ready does. Without a question: closes after three seconds.
4. The tap asks the waiting sentence in the ordinary way (page.ask). Nothing is looked up before that tap.
5. A service connected that does not fit the question (a calendar, but the question was about to-dos): 'Your calendar is connected' and the question stays waiting.

ON THE COMPUTER (panel)
- An open CanUEven page asks 'GET connect-wanted' every three seconds while it is visible and after it becomes visible. When something new is wanted it goes to the screen Connectors, to that service's row, opened, with its black button in view and the focus on it. A line above it: 'Your glasses are waiting for this.' / '眼镜正在等这个。' It does this once for each tap. It never does it while Settings has unsaved changes, a field has text in it, or a dialog is open: then the same line stands at the top of the page with a button 'Go there' / '去连接'.
- CanUEven does not open a browser window by itself because of a phone: only an open page, or the next one opened within ten minutes, shows it.
- 'To-do list' without a name: the row group 'To-dos, notes and more' with the to-do services first.
- Paste for calendars: while the calendar part is open, a paste anywhere outside a field is looked at. If it is an address that calendarAddress() in connectors/calendar.mjs takes or explains, it goes into the field, and the page says 'This looks like your Google calendar.' / '这看起来是你的 Google 日历。' with the ordinary button Connect; for a wrong kind of address, the existing explanation. Any other text is ignored and shown nowhere. Nothing is connected without the press.
- After success the page says 'Connected. Look at your glasses.' / '已连接。请看眼镜。' when a question waits, instead of its usual words.

THE COMPUTER'S SIDE (features/connect.mjs)
- One waiting thing in memory: { ticket, kind: 'calendar' | 'todos', service, question, shown, until }. Ten minutes, counted again at the tap. A newer one takes its place.
- phone: 'POST connect-want' { ticket } (the tap), 'GET connect-state?t=' -> { state: 'waiting' | 'connected' | 'over', name }, 'POST connect-drop'. The tool asks every two seconds while it is open, every ten seconds otherwise.
- pc: 'GET connect-wanted' -> { ticket, kind, service, waits: true | false }. It names no question: the words of the question are never sent to the computer's page.
- The phone can name only a kind or a service from the catalog. It cannot start a sign-in, send an address or key, or tick anything.
- 'Connected' is what the list of connectors says: something of that kind is there, ready, and was made after the question. A sign-in that was broken off leaves it waiting.

ODD CASES. Two pages open on the computer: the one that asked first shows it, the other after it was closed. The question's ten minutes are over: 'Todoist is connected. Ask again.' / 'Todoist 已连接。请再问一次。' CanUEven restarted: over, no error. Several services connected at once: the first that fits. The phone is on plain Wi-Fi and 'only encrypted' is ticked: the ordinary sentence comes when the tap asks. Asked on the computer's Try it: the tool works the same, and the tap goes straight to the row in this page. Work IQ on: calendar questions are not ours; 'Connect Todoist' still works. A phone screen without tools: the present sentences.

PRIVACY. No promise changes. The owner still connects on the computer and signs in at the service. No address, key or sign-in goes to the phone: only a name and waiting, connected or over. Pasted text is looked at in this page only. The waiting question is in memory for ten minutes and goes with 'forget everything' and 'new conversation'; say so in held() (memory: true). It is not logged. Add it to the list of what waits for a tap in docs/security.md.

CHECKS. With the stand-in services of test/fixtures/connect-servers.mjs: question, tap, sign-in, connected, tap, the answer; the same for a calendar address; a broken off sign-in; a service that does not fit; an old ticket; a made-up service name from the phone; the phone asking the pc address gets 'not found'; a paste of ordinary text, of a web page's address and into a field; unsaved Settings are not left. The whole path once in a real browser together with the simulator, both languages.

Files: bridge/features/connect.mjs, bridge/glasses/plug.js (new), bridge/glasses/index.js, bridge/panel/connect.js, bridge/panel.js (go to a screen when wanted), bridge/panel/screens.js (own words), bridge/glasses/sayings.js, docs/connect.md, docs/glasses.md, docs/security.md, README.md, bridge/test/connect.test.mjs, bridge/test/connectors-web.test.mjs, bridge/test/screens.test.mjs
