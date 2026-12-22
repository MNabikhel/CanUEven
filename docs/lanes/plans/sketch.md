# Watch your app draw itself while it is being made

HOUSE RULES. Read CLAUDE.md and the headers of bridge/builder/maker.mjs, bridge/builder/prompt.mjs, bridge/glasses/builder.js and bridge/glassapps/api.md first. Words in English, simplified and traditional Chinese (traditional: the same words in its own characters). Every drawn screen also has a words version. Say in README, 'What was tested', that no real model was tried unless you did. It comes after 'instant', because both change maker.mjs; wishes that 'instant' serves never reach this.

MOMENT. A wish that a model has to write: one to ten minutes of looking at a ring and a clock. This is where new owners take the glasses off, and what they show their friends.

WHAT IT DOES. The app's first screen draws itself, shape by shape, dim, while the model writes. When the app works, the same picture turns bright and one tap starts it.

THE REPLY. In builder/prompt.mjs the form becomes NAME, ABOUT, USES, then a block, then the code:
SKETCH:
{"circle":[120,140,80],"line":6}
{"text":"0","at":[120,140],"size":72,"bold":true,"align":"center"}
END
Four to twelve lines, one shape of g.draw on each as strict JSON, the first screen with made-up values, the main thing first. Only for a new app, not for a change or a correction. Add it to the examples too. readReply must ignore the block entirely: missing, broken or after the code, the app is read as today. For models on this computer the instructions may grow by at most 600 characters; compare the size before and after in a check.

READING IT (new bridge/builder/sketch.mjs). sketchFrom(answerSoFar) -> shapes. Only complete lines between SKETCH: and END. Each goes through the existing cleaning in glassapps/picture.mjs and the drawing rules of builder/drawing.mjs; a bad line is left out. At most 12 shapes. Fewer than two good ones: no sketch, today's waiting screen stays. No extra request is ever made to a model.

maker.mjs: onProgress gives the answer so far; today only its length is used. Keep job.sketch, and work it out again only when a new line has ended and END has not come. news() carries it with a number that rises, and the page gets it only when the number changed. It goes with the job: dropped, saved, or 'forget everything'.

GLASSES (glasses/builder.js)
- While making: the sketch at its true size and place, brightness at most 7, the newest shape at 11. Top right a ring of 28 px with the progress that waitPicture already works out, beside it 'Sketch' / '草图', dim. The bottom line as today. While trying out and correcting, the sketch stays and only the ring moves. The line that says to which company the wish goes stays: with a sketch it stands at the top left, dim ('Sent to Anthropic' / '已发送给 Anthropic').
- The wearer may speak: 'make the number bigger', 'count down from 50 instead', '数字大一点', '改成倒数'. The sentence is noted: 'Then: count down from 50' / '然后：从50开始倒数' stands at the top for three seconds and again when the app is ready. Only sentences that changeFor() would take for the open app count, and only while this screen is on the display. One is held; a newer one takes its place.
- Ready: the app's real first picture out of the trial run (first.shapes), full size, full brightness. Bottom: 'Tap: start   Double tap: later' / '轻点：开始   点两下：以后再说'. The words '... is ready' go to the reply, the screen reader and the words version. If the app has no picture, today's ready screen.
- With a noted change the bottom line is 'Tap: start   Down: make that change' / '轻点：开始   下滑：做这个修改', and Down starts it with maker.begin(change, { id }). It never starts by itself: a second build costs money and time.
- If something else took the display meanwhile, nothing changes from today: the app reports when the display is free.
- At most one new picture every two seconds.

COMPUTER. The card of an app being made on the screen Apps shows the same drawing with paint.js and the word 'Sketch' / '草图'.

ODD CASES. A thinking model sends nothing for a long time: today's screen until the first shapes. The model asks a question or says it cannot: the sketch goes. A correction writes a whole new app: the first sketch stays. Text pasted by the model inside a shape is only drawn as text, never as HTML. A sketch with 'Loading' only is still a sketch. Stop: all gone.

PRIVACY. Nothing new travels: it is a part of the same answer from the same model, and the values are made up. In memory only. An app marked to stay here is sketched by the model here, because it is the same request.

CHECKS. A stand-in that sends its text in pieces of 1, 7 and 200 characters, cut in the middle of a line, a number and a Chinese character; broken lines; no block; the block behind the code; 500 lines; NAME missing; a question instead of an app; a change said during the build, then ready, then Down; stop in the middle; provider.ask is called exactly as often as today. All builder checks stay green. Simulator pictures at the start, in the middle and ready, English and Chinese.

Files: bridge/builder/sketch.mjs (new), bridge/builder/prompt.mjs, bridge/builder/examples.md, bridge/builder/maker.mjs, bridge/features/builder.mjs (the noted change), bridge/glasses/builder.js, bridge/panel/builder.js, docs/apps.md, docs/glasses.md, README.md, bridge/test/sketch.test.mjs (new), bridge/test/builder.test.mjs
