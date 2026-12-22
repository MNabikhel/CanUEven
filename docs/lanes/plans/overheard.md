# The answer is already there

HOUSE RULES. Read CLAUDE.md, the headers of bridge/features/index.mjs and bridge/glasses/index.js, and the parts on captions in docs/security.md and docs/glasses.md first. Words in English, simplified and traditional Chinese (traditional: the same words in its own characters). Every drawn screen also has a words version. No new setting, sentence or menu. Say in README, 'What was tested', that no real meeting, microphone or glasses were tried.

MOMENT. In a meeting your mind was elsewhere, and somebody asks you: 'Do you remember how much notice we have to give on the office?' One silent tap shows the question, and the sentence from your own papers that answers it.

TODAY. 'Listen along' holds the last minute of sound. A tap writes it out; a second tap ('what was I asked?') shows the question; the papers need a spoken question. Both halves are there: findAsked() in features/captions.mjs and find() in papers/find.mjs.

WHAT CHANGES
1. Listen along: 'Tap: last 30 seconds' becomes 'Tap: what was I asked?' / '轻点：问了我什么？'. After the tap the newest piece is written out as today. As soon as its text is there, the page goes on by itself to 'captions-asked'. If older pieces that arrive later bring a different, later question, it is put in place; an earlier one never replaces it.
2. The screen: top line 'MIC ON' as today. Under it, size 24, dim, at most two lines, the question in the words it was asked. Below, size 32 to 24, bright, at most three lines, the sentence out of the paper, word for word. Under it, dim, a sheet sign and 'Office lease, page 4' / '办公室租约，第 4 页'. Bottom: 'Tap: back   Swipe up: all words' / '轻点：返回   上滑：所有原话'.
3. The question appears first, alone, at once; the place in the paper follows in the same screen, normally within a second. No 'searching' line.
4. Nothing in the papers, or no papers: the question alone, large, with the sentence that followed it, as today. Nothing says that something was looked for.
5. No clear question: the words of the last half minute, as after the first tap today, with 'Swipe: move   Tap: back' / '滑动：移动   轻点：返回'.
6. Swipe up from the question: all words; down at the end of them: back to the question.
7. Two papers with different sentences (the lease and an older lease): the first one, and a dim line 'Also in: Lease 2023, page 2' / '另见：2023 年租约，第 2 页'. Down shows that one in the same way, up goes back; 'all words' is then behind up at the first.
8. Captions: on 'what did I miss?' the line 'Asked: ...' / '有人问：……' gets the sentence and the paper's name under it, two lines at most, before the summary, which still comes from the model as today and gets what room is left.
9. The words 'the answer is' are used nowhere. The question that was heard and the paper's name always stand beside the sentence, so a wrong match can be seen.

HOW
- features/papers.mjs exports bestPlaces(ctx, question): only openPapers and find(), no model, no other words suggested by one, no change to `shown` (so 'and in the other one?' does not suddenly mean this). It answers at most two { name, page, key }.
- A stricter bar than for a question asked on purpose: write overheard(question, places). At least two telling words of the question stand in the sentence or its heading, or one that is in no more than two places of all papers; if the question asks for a time, an amount or a date, the sentence has one (answersKind). Words such as 'you', 'send', 'slides', 'meeting' never count. In doubt: nothing.
- captions.mjs: 'POST captions-asked' answers { words, after, places }; 'POST captions-missed' gets places for its question. Both at most 300 ms for the search; later than that, no places, and the page gets them with one more small request 'POST captions-places' that takes the words. Work on a copy: the search must not hold up 'captions-hear'.
- The sentence is cut nowhere: longer than the room at size 24 means '...' at the end, and a swipe down shows the rest.
- glasses/captions.js: look() and asked() get this; the drawing is a new askedScene in glasses/scenes.js. The microphone rules, times and tries stay as they are; the page must go on showing 'MIC ON' in every one of these screens, drawn or in words, because the microphone is on.
- For the screen reader on the phone words() stays as it is: only the sign and the keys, never what others said or a paper's text.
- What is brought up leaves the display after two minutes, as today.

ODD CASES. A paper deleted meanwhile: nothing shown. The computer does not answer: 'Tap: try again   Down: back' as today. Work IQ on: papers are the owner's own files and are searched as today; on plain Wi-Fi nothing is answered, as today. A cloud service answers questions: no difference, because no model is asked. A long question: its last two lines. The microphone goes off while this is on the display: today's end screen.

PRIVACY. Nothing new is heard, sent out or saved. The words others said are compared on this computer by code with the owner's papers and forgotten; no model or service gets the question or the paper for this. Nothing is looked for before the tap. Add to docs/security.md, under Captions: 'After your tap, the question that was heard is looked for in your own papers, on this computer and without a model.' Nothing in the log.

CHECKS. New fixture: three made-up papers of 5 to 40 pages (a lease, a handbook, an offer), in English and Chinese. 60 overheard questions: 30 answered there, 30 not ('Can you send me the slides?', 'Are you coming on Sunday?', 'How long have you worked here?'). Wanted: no wrong sentence for the second 30, and at least 24 of the first 30; write the real numbers into the test's comment. Two leases that disagree; misheard words ('novice period'); no papers; a slow search; late older pieces; every touch in every state; provider.ask is never called by captions-asked. Simulator with played speech, if the machine has it, else with typed stand-ins; say which.

Files: bridge/features/captions.mjs, bridge/features/papers.mjs (bestPlaces), bridge/glasses/captions.js, bridge/glasses/scenes.js (askedScene), docs/security.md, docs/glasses.md, README.md, bridge/test/captions.test.mjs, bridge/test/papers.test.mjs, bridge/test/scenes.test.mjs
