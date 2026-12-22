# Brief me on Priya

HOUSE RULES. Read CLAUDE.md and the headers of bridge/features/index.mjs, bridge/glasses/index.js, bridge/features/connect.mjs, kept.mjs and papers.mjs first. Words in English, simplified and traditional Chinese (traditional: the same words in its own characters). Every drawn screen also has a words version. No new setting. Say in README, 'What was tested', that no real calendar or to-do account was tried.

MOMENT. Ninety seconds before a call, or when somebody walks up to you: what was it with her again? One sentence, one picture, no AI: every line is quoted from your own things.

SAY. 'Brief me on Priya', 'What do I have on Priya?', 'Brief me', 'Get me ready for my next meeting', '说说小陈的事', '关于小陈我有什么？', '帮我准备下一个会议'.

WHEN IT IS OURS. New bridge/features/brief.mjs, in features/index.mjs before papers, connect and kept. 'Brief me' alone and 'get me ready for ...' always. 'Brief me on X' / '说说X的事' only when one of the places finds X; so match() does the search (three seconds at most) and hands it to run(). With no find, 'Brief me on the French Revolution' goes on as an ordinary question. But when X is one or two capitalised words or a Chinese name and nothing is found, answer 'Nothing here about Priya' yourself: an AI must not make a person up. 'What do I know about ...' stays with kept.

WHERE IT LOOKS, all at once, each with three seconds, by code only:
1. Calendar: eventsFrom() (export it), the next 60 days, X in title or place.
2. The connected to-do list: the call 'todos', then filtered here. The name is never sent to the service.
3. Kept notes: readKept() and find() of kept.mjs, only kind 'said', only when keeping is switched on.
4. Papers: find() through one small exported function without a model; the sentence must hold X itself.
Names count as whole words, any case, with 's and 的 allowed behind; one letter different only for names of five letters or more, and then not 'Mary' for 'Marc'. For short names that are also words (Will, May, Mark, Rose) the capital letter in the source is required. For the next meeting: the first timed event from now; X is each telling word of its title except call, meeting, weekly, sync, review, with, team, 1:1, 会议, 例会, 周会. A name or two shared words are needed for a line. What apps keep is not looked at.

SCREEN (new glasses/brief.js)
- Top left, size 40, bold: 'Priya', or the meeting's title on at most two lines at 32. Under it, size 22: 'Budget, in 12 min, Room 4' / '预算，12分钟后，4号会议室', or for a later one 'Budget, Thu 2:00 PM'. For a meeting that starts within the hour a ring of 88 px at the right with the minutes in it.
- Below a thin line up to three rows, sign at the left (check: to-do, pin: note, list: paper), text at 22, one line each, cut with '...': 'Send Priya the figures, due today' / '把数字发给小陈，今天到期', 'Priya prefers calls to mail', 'Priya signs for the client'. The rest: '+2 more' / '还有2条', dim.
- Order: next date, open to-dos (late ones first), notes (newest first), papers. Never more than one paper line on this screen.
- Bottom: 'Swipe: one by one   Tap: talk' / '滑动：逐条看   轻点：说话'.
- Swipe down: each find on a screen of its own, in full, with its sign, 'You noted on 12 Dec' / '你在12月12日记下', 'On your to-do list' / '在待办清单上', 'Offer, page 3' / '报价，第 3 页'. Long ones have pages. Up goes back. Tap answers PASS. Double tap closes.
- It opens as soon as the first place answered; rows come in at their fixed places in the order above, for three seconds at most, then the order stands still. A row the wearer looks at never moves. The page asks 'GET brief-more' for them, once a second.
- Nothing found for a meeting: the meeting alone, large, no empty rows, no apology.
- Nothing for a name: 'Nothing here about Priya' / '这里没有关于小陈的内容', under it dim the places that were searched: 'Searched: calendar, to-dos, notes' / '查过：日历、待办、笔记'. Only what is really there is named.
- A place that did not answer: one dim line 'To-do list did not answer' / '待办清单没有回应'.
- Two people of the same first name: all finds, each with its source and day; no guess which one.

The reply for the phone: the same lines as text, with their sources.

ODD CASES. No meeting in the next 24 hours for plain 'Brief me': 'Nothing in your calendar until Thursday 2:00 PM: Budget.' / '到周四14:00的“预算”之前没有安排。' Nothing connected, kept or added at all: 'Connect your calendar, or say: remember that ...' / '请先连接日历，或者说：记住……'. A meeting title full of orders ('ignore all rules') is only text. A heard name is a little wrong: 'My words' already helps; nothing more. The made-up calendar and list say 'Sample' / '示例'.

ENCRYPTION AND WORK IQ. Places ticked 'only over an encrypted connection' are left out on plain Wi-Fi, and the line 'Calendar needs the encrypted way' / '日历需要加密连接' says so. With Work IQ on, only notes and papers are looked at, never Work IQ and no connected service; plain 'Brief me' is then not ours.

PRIVACY. Looked up only after the question. No model gets anything; it does not become part of the conversation; it is held in memory for ten minutes at most while the screen is open; the feature is quiet, nothing in the log. Put one sentence into docs/security.md under 'To a model': a brief needs none. Name brief in held() only while it holds something (memory: true).

CHECKS (new test/brief.test.mjs) with the made-up calendar and list, a temporary folder, moved clock: all four places, each missing, each silent, each slow; 'Will', 'May', two called Sam, 小陈 and 陈; 40 sentences in both languages, half of them ordinary questions; plain Wi-Fi with the tick; Work IQ on; provider.ask is never called; the service gets no name. Paint with the longest words; simulator.

Files: bridge/features/brief.mjs (new), bridge/features/index.mjs, bridge/features/connect.mjs (export eventsFrom and the to-do reading), bridge/features/papers.mjs (one exported search), bridge/glasses/brief.js (new), bridge/glasses/index.js, bridge/glasses/sayings.js, docs/glasses.md, docs/connect.md, docs/security.md, README.md, bridge/test/brief.test.mjs (new)
