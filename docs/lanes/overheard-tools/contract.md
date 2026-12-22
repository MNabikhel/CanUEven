# Lane overheard: contract between the team members (branch claude/lane-overheard, tree /home/user/CanUEven)
Read /home/user/CanUEven/CLAUDE.md, docs/lanes/board.md, docs/lanes/plans/overheard.md first. Their rules hold.
One working tree is shared. Touch only YOUR files. Do not commit, push, switch branches, stash or reset: the lead does git.
Do not run the whole `npm test` (5 minutes, starves the others): run only the test files you need.
Scratch files: /tmp/claude-0/s/284919839982/scratchpad/<your name>/ . Public repo: everything made up, no real people, firms or addresses.

## Question sets (JSON, UTF-8, in bridge/test/fixtures/)
overheard-tune.json (tuned on) and overheard-held.json (never tuned on; the lead does not read it before the end):
{ "papers": [{ "name": "Office lease.pdf", "text": "page 1 text\fpage 2 text ..." }],     \f between pages, \n between paragraphs, headings on their own lines
  "asked": [{ "id": "t001", "lang": "en"|"zh"|"zh-Hant", "before": "", "q": "the question as somebody says it aloud", "after": "",
              "answer": "exact substring of the ONE sentence in the paper that answers it" | null, "paper": "Office lease.pdf" | null, "why": "for null: which trap" }] }
overheard-tune-heard.json / overheard-held-heard.json: { "t001": [{ "by": "whisper-base"|"sensevoice", "sound": "clean"|"room", "text": "all of before+q+after as written down" }] }

## The computer (lead): bridge/papers/overheard.mjs, bridge/features/papers.mjs, bridge/features/captions.mjs, bridge/test/overheard.test.mjs
POST captions-asked {text}  -> { words, after, places }        places: at most two { name, page, key }; name is the paper's name as the owner sees it ("Office lease.pdf"), page 0 = no pages, key = the sentence word for word
POST captions-missed {text} -> as today + { places }
When the search takes over 300 ms the answer has late: true and places: []; the page then asks once: POST captions-places {words} -> { places }
places: [] means only the question is shown. The page never says that something was looked for.

## The glasses (glasses member): bridge/glasses/captions.js, askedScene in bridge/glasses/scenes.js (one marked place), test/captions.test.mjs, test/scenes.test.mjs, docs/glasses.md
