# The answer that draws itself

HOUSE RULES. Read CLAUDE.md, the headers of bridge/features/index.mjs and bridge/glasses/index.js, and bridge/features/drawn.mjs (it already turns 'compare the calories of rice and bread' into a picture) first. Words in English, simplified and traditional Chinese (traditional: the same words in its own characters). Every drawn screen also has a words version. No new setting. Say in README, 'What was tested', whether a real model was tried, and which.

MOMENT. 'How does rain form?' at the window with a child; 'What are the stages of buying a house?' before the bank. Today these come as pages of text. Now the answer grows as a picture.

SAY. 'Show me how a heat pump works', 'How does rain form?', 'What is the history of Berlin?', 'What are the stages of buying a house?', 'The life cycle of a butterfly', '画给我看热泵怎么工作', '雨是怎么形成的？', '柏林的历史', '买房有哪些步骤？'. After an ordinary answer: 'draw that' / '画出来'. Tried: none of these matches a tool today.

WHEN IT IS OURS (a new file bridge/features/shape.mjs, in features/index.mjs directly after drawn). Narrow: show me how ... works, how does ... work or form, history or timeline of, stages, steps or phases of, life cycle of, and the Chinese forms. Not: how do I ..., show me how to ... (steps and the model), anything with I, my, our, we or a person's own things (reuse the rule SOMEBODY in drawn.mjs), 'show me' + app, list, clock, calendar, anything about medicine, first aid, or an emergency: that stays text. 'Draw that' only when the last answer in ctx.talk() is there and came from the model. While Work IQ is on this feature is off, so everything is an ordinary question. A screen without tools (ctx.tools false): ordinary question.

WHAT THE MODEL WRITES. One request through ctx.write, two worked examples in the wearer's language, plain lines, no JSON:
TITLE: How rain forms
SHAPE: circle
Water rises | sun | The sun warms the sea and water rises as vapour.
Three shapes: line (in order of time; the first field is a year or date), chain (one after the other), circle (repeats). Three to seven lines: at most four words (eight Chinese characters), a sign out of ICON_NAMES in glasses/paint.js or '-', one sentence of at most 20 words. readShape() is tolerant: numbering, bold, a missing sign, an unknown sign (left out). Fewer than three good lines at the end: the same words become an ordinary answer, stations as lines; never an error. Stop at seven or at TITLE again. For 'line', years that do not rise mean 'chain' without years.

GROWING. ctx.write shows the answer so far through enough(sofar). run() comes back as soon as the title and two stations are read, or at the end; the rest goes on with a ctx from ctx.later(), held in memory under a ticket. The page asks 'GET shape-more?id=' once a second while the tool is open. Closed, or ten seconds without being asked: the model is stopped (unless). See how the quiz does it (features/cards.mjs, basics.mjs, glasses/quiz.js).

SCREEN (new bridge/glasses/shape.js, layouts by fixed rules; the model never gives a coordinate)
- Top, 22, dim: the title. Upper part, y 34 to 170, the picture. Line: one horizontal line, stations as dots at equal distances, the year at 24 bold above, the short words at 18 below, neighbours at two heights so that seven fit. Chain: up to four signs in circles of 56 px with arrows; from five on, two rows, the second from right to left with a bent arrow. Circle: the stations round an oval with arrows between them, closed by the last arrow only when all are there. Without a sign: the number of the station in the circle.
- The station we are at 15, the ones before 9, the ones after 6, those not here yet: nothing. A new station comes in bright and becomes the one we are at, until the first swipe; after that the bright spot moves only by swipe.
- Below, y 184 to 250, the bright station's sentence, two lines at 24.
- Bottom: '3/6   Swipe: move   Tap: talk' / '3/6   滑动：移动   轻点：说话'. Right of the title, dim, always: 'By the AI, can be wrong' / 'AI 写的，可能有错'. While it is still being written: three dim dots at the end of the shape.
- Swipe down after the last: the whole picture evenly lit, without a sentence; up goes back.
- Tap answers PASS. about() gives { kind: 'shape', title, station, sentence }, so 'why does it get hot there?' and 'tell me more about that one' are understood; drawn text goes to the model as material only, with the mark `since` (settingsChanged in said.mjs) as steps do. comesBack: after such a question the picture is there again. Double tap closes.
- Only pictures that changed are sent: the shape and the sentence are separate pieces.

CONVERSATION. The words (title and stations) go into the conversation with keepInTalk, as with an ordinary answer; 'shorter' then works on the text. Reply for the phone: title and stations as lines, then the mark that the AI wrote it.

ODD CASES. The model is slow: the page's ordinary 'Thinking' until two stations are there. The connection is lost in the middle: what is there stays, without the dots. Words too long for their place: smaller to 16, then '...'; the full words stand in the sentence part. Very long titles: one line, '...'. Mixed scripts. Same station twice: once.

PRIVACY. The question goes to the model that would have answered it anyway, and nowhere else; nothing is looked up or saved; it goes with the conversation and with 'forget everything'. With a cloud service it is one request, as before.

CHECKS (new test/shape.test.mjs). 80 sentences in English and both Chinese scripts, half of them must stay questions; broken, short, endless and hostile replies; a stand-in model that writes slowly, cut in the middle of a line; closing stops the request; three to seven stations in all three shapes with the longest words painted, no two texts touching (measure the boxes); every touch in every state; Work IQ on. If a real local model can be run on this machine, count for 20 questions how often it keeps the form and write the number into docs. Simulator, all three shapes.

Files: bridge/features/shape.mjs (new), bridge/features/index.mjs, bridge/features/drawn.mjs (export the rule for own things), bridge/glasses/shape.js (new), bridge/glasses/index.js, bridge/glasses/sayings.js, bridge/server.mjs (COMES_BACK, one entry), docs/glasses.md, README.md, bridge/test/shape.test.mjs (new), bridge/test/look.test.mjs
