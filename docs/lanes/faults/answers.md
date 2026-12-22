# Faults found on 2026-12-22, for: answers

Each was repeated by a second person. Versions: 6844e10; look first whether it is still so. A repair comes with a check that fails before it.

## answers-1 (hurts): Once the conversation is longer than the model's context, every question fails, also a short new one, until the conversation is reset

Steps: The model is in memory with a small context, for example 4096 (LM Studio's own default when it was loaded by hand; CanUEven only reloads it with more room before building an app). Ask four long questions (about 3,900 letters each, a pasted letter), then short ones such as "Which city is number 1?".

Happens: From the moment the history no longer fits, every question gets "The model server answered 400: ... greater than the context length", also a question of five words. Only the new question is taken out again after the failure; the old turns that fill the context stay. Each failed try also restarts the 10-minute idle time, so whoever keeps asking stays stuck. The message does not say that a new conversation would help.

Should: When the old turns are what does not fit, leave them out and answer the question that was asked.

Proof: hunt/answers-x/a5.mjs, with a stand-in that refuses more than 4096 tokens (letters divided by 4): after 4 long questions, 4 of 4 short questions failed with the 400. After POST /reset the next one was answered at once. a3.mjs showed the same with 4 long and 2 short questions. The refusal is the stand-in's; its wording follows what LM Studio says as far as I know, not checked against a real one.

Proposed: bridge/server.mjs, answer(), around the provider.ask call (line 276): when it fails with a context error (match /context (length|size|window)|tokens to keep/i on the message), nothing has been shown yet and talk holds more than this question, drop the older turns (talk.splice(0, talk.length - 1)) and ask once more with only this question.

Second person: Repeated on the current code: after 4 long questions all 4 short ones failed with the 400, and the next one worked right after /reset. The refusal and its wording come from a stand-in, not from a real LM Studio. bridge/server.mjs, answer(), around provider.ask (about line 276). Wrap it in ask(history) and catch: if not cancelled, nothing shown yet (sofar is empty), talk.length > 1 and the message matches /context (?:length|size|window)|tokens to keep/i, then talk.splice(0, talk.length - 1) and return ask(asked.slice(-1)); otherwise throw again. asked.slice(-1) keeps the note about time and language. Tried: all 4 short questions were answered.

Files: bridge/server.mjs:276, bridge/server.mjs:248-306

## answers-2 (hurts): When Claude declines "Shorter", "More" and the like, its refusal replaces or joins the good answer

Steps: PROVIDER=anthropic. Ask "Where is the Eiffel Tower?" and get a good answer. Choose Shorter (ask-again with how: shorter). The service answers with stop_reason "refusal".

Happens: The reply is "(Claude declined to answer that.)" as if it were the shorter version. In the conversation the good answer is overwritten by that sentence; with More it is added behind the answer. By the page's code the card also gets it in place of the answer. Later questions go to Claude with that sentence as its own earlier words.

Should: The answer that was there stays as it was, on the display and in the conversation, and the wearer is told that the change was declined.

Proof: a3.mjs: after Shorter, the next request held {assistant: "(Claude declined to answer that.)"} in place of the Eiffel Tower answer. a5.mjs: after More it held "The Eiffel Tower is in Paris and it was finished in 1889.\n\n(Claude declined to answer that.)". ask() returns refused: true (providers.mjs:590), but changeAnswer() does not look at it.

Proposed: bridge/server.mjs, changeAnswer(): keep the whole result of send() and, before the text is used (line 338 and again after the second try at line 342), throw new Error('Claude declined to answer that.') when it has refused: true. The page already puts the old answer back after an error.

Second person: Repeated with a running bridge and a pretend Claude. After Shorter the next request held "(Claude declined to answer that.)" in place of the good answer; after More it stood behind it. changeAnswer() never looks at refused. bridge/server.mjs, changeAnswer(): take `refused` out of both send() results as well. Skip the second language try when refused, then before `if (!text)` throw new Error('Claude declined to do that. The answer stays as it was.'). Tried: the error is shown and the old answer stays in the conversation for both Shorter and More.

Files: bridge/server.mjs:336-345, bridge/providers.mjs:590

## answers-3 (hurts): A question Claude declined stays in the conversation, with CanUEven's own note as Claude's answer

Steps: PROVIDER=anthropic. Ask something the service declines (stop_reason "refusal"), then ask an ordinary question.

Happens: The next requests carry the declined question and "(Claude declined to answer that.)" as something Claude said, for up to five turns. The code itself says a note for the wearer must keep "neither it nor the question", but this note is not recognised as one. As far as I know, Anthropic also advises removing a refused turn, because later questions can be declined too while it is there; that effect was not tested.

Should: As with every other question that got no answer: the wearer sees the note, and neither the question nor the note stays in the conversation.

Proof: a1.mjs: the request for "Which planet is largest?" held {user: "Tell me about dangerous thing"}, {assistant: "(Claude declined to answer that.)"}. The final reply also carried a turn, so More and Shorter are offered on the note.

Proposed: bridge/server.mjs:276 and 284: take refused from what provider.ask returns, and write `if (refused || noAnswer(message)) talk.splice(talk.indexOf(mine), 1);`. The turn is then left out of the reply by itself (answerOf(turn) is null).

Second person: Repeated with a pretend Anthropic service: after stop_reason refusal, the next request carried the declined question and "(Claude declined to answer that.)" as the assistant's words, and the reply had a turn. With the fix the next request held neither, and the reply had no turn. That later questions get declined more often because of it was not tested. As reported, tried and works: bridge/server.mjs:276 also take `refused` from what provider.ask returns; line 284 `if (refused || noAnswer(message)) talk.splice(talk.indexOf(mine), 1);`. Do not return `refused` from answer(): there it means 'needs encryption'. By the code (not run), changeAnswer() (from about server.mjs:330) has the same gap: a declined 'More' or 'Shorter' puts the note into old.content. Take `refused` from send() there too and throw a plain sentence before old.content is changed.

Files: bridge/server.mjs:276, bridge/server.mjs:284, bridge/providers.mjs:590

## answers-4 (hurts): Powers written with two stars lose them: "2**8 is 256" is shown as "28 is 256"

Steps: Any service. The model answers "2**8 is 256 and 2**10 is 1024."

Happens: The display shows "28 is 256 and 210 is 1024." The two pairs of stars are taken for bold marks. Also: "2**3**2 is 512" becomes "232 is 512", "x**2 + y**2 = z**2" becomes "x2 + y2 = z**2", and "2 ** 8 ... 2 ** 10" becomes "2  8 ... 2  10". The changed text is also what goes back to the model as its own answer. It needs two powers on one line (or across one line break); a single one stays right.

Should: Numbers in an answer are never changed. The comment above tidyForGlasses promises that sums such as 2*3*4 stay as they are.

Proof: a1.mjs, mode "pow": the reply of ask-text was "28 is 256 and 210 is 1024." The other examples came from calling tidyForGlasses in p.mjs.

Proposed: bridge/lib.mjs:484: begin the bold rule with /(?<![\w)\]])\*\*(?=\S)(... so that two stars right after a letter, digit or closing bracket, or before a space, are not an opening bold mark. Tried in my clone: all the examples above stay right, and "**Note: **hi", "这是**巴黎**的" and "(**a**)" are still tidied. test/lib.test.mjs: 54 passed, 0 failed, 1 skipped.

Second person: Seen in my copy by calling tidyForGlasses: '2**8 is 256 and 2**10 is 1024.' becomes '28 is 256 and 210 is 1024.', '2**3**2 is 512' becomes '232 is 512', 'x**2 + y**2 = z**2' becomes 'x2 + y2 = z**2'. bridge/lib.mjs, the bold rule in tidyOnce (about line 484): begin it with /(?<![\w)\]])\*\*(?=\S)(... as proposed. Tried: all four examples stay right; '**Note: **hi', '这是**巴黎**的', '(**a**)', 'Note:**a**', '**a** and **b**' and 'x**2 and **bold** text' are still tidied. Only cost: bold inside a Latin word ('un**believ**able') keeps its stars, which is acceptable. Add the examples to test/lib.test.mjs.

Files: bridge/lib.mjs:484

## hearing-1 (hurts): A connection gap of under five seconds ends the captions for good, and what was being said is lost

Steps: Start captions, tap to start. While people talk, let the phone lose the computer for 5 seconds (a change of Wi-Fi point, a lift), then come back. Tried with the real glasses/captions.js through makeTools, a stand-in microphone and a pretend computer that fails at once. Program: (the hunter's copy)/hx/a.mjs (run in the unchanged clone).

Happens: After 4.5 s the microphone goes off and the display says 'Microphone off / Can't reach the computer. / Tap: start again'. The sentence said during the gap ('The train leaves at nine.') never appears, although the page still held its sound. Nothing starts again by itself once the connection is back. Gaps of 2, 3 and 4 s survive; 5 and 8 s do not.

Should: A short gap should be bridged. The top line already says 'computer not answering', the failed phrase is kept, and up to 60 s of phrases can wait. Only a computer that stays away should end the captions.

Proof: Output in the unchanged clone: 'gap 5000 mic on after: false off after ms 4500 ... Microphone off / Can't reach the computer. / We meet at the office.' After the fix below, in the clone: gaps of 5 s and 8 s keep the microphone on and the sentences appear, and all 51 checks in test/captions.test.mjs still pass, including 'computer gone while they talk' and 'while it is quiet'.

Proposed: bridge/glasses/captions.js: give up by time, not only by count. Line 23: add GONE = 12000. Line 131: also set failedAt: s.tries ? s.failedAt : now(). Line 132: stop only if (s.tries >= TRIES && now() - s.failedAt >= GONE). Line 275: if (!s.tries++) s.failedAt = now(). Line 276: the same condition as line 132. Add a check with a gap of 8 s.

Second person: Repeated with the unchanged captions.js: a 4 s gap survives, a 5 s gap turns the microphone off after 4.5 s with 'Can't reach the computer.', and 'The train leaves at nine.' never appears. Three quick failures 1.5 s apart are enough to end it. As proposed, in bridge/glasses/captions.js: GONE = 12000, failedAt set at the first failure in send() and ping(), and both stop only when tries >= TRIES and now() - failedAt >= GONE. Tried: gaps of 5 and 8 s keep the microphone on and the sentence appears; a 30 s gap still ends after 14.1 s; all 51 checks in captions.test.mjs pass. Add a check with an 8 s gap.

Files: bridge/glasses/captions.js

## hearing-2 (hurts): Interpreter: when the connection fails after someone has spoken, their sentence is thrown away and has to be said again

Steps: Open the Spanish interpreter. Tap, let the other person speak for 4 s, tap. Let the request interpret-hear fail once with 'Can't reach the computer.' Do the same with interpret-hear working and interpret-say failing. Then try every touch: up, down, tap. Program: hx/a.mjs in the same folder.

Happens: The display shows only 'Can't reach the computer.' and 'Tap: talk'. Swiping up or down sends nothing (0 requests), and a tap starts a new recording. The page still holds the recording in turn.sound, but no touch can send it. When only the translation failed, the words that were already heard are not shown either. The translation that stood there before is gone as well.

Should: A tap or swipe should send the same turn once more. Practice already does this with 'Tap: send again   Up: say it again' (glasses/speak.js). A stranger should not have to repeat a sentence because the Wi-Fi dropped.

Proof: Output: 'INT 2 (fails) ... Can't reach the computer. ... Tap: talk   Double tap: end', 'after up 0' (requests sent), 'after tap: mic true posts 0'. The case where interpret-say fails gives the same screen, also with 0 requests. The existing check in test/interpreter.test.mjs only looks for the message and 'Tap: talk'.

Proposed: bridge/glasses/interpreter.js, the catch at the end of take(): remember the turn, for example turn.retry = () => take({ sound: pcm, role, typed: pcm ? '' : typed, side }). In up() (or tap()), when phase is 'ready' and turn?.retry is set, call it, and let the bottom line of screen() say so. If the words were heard already, show them with the message. Not tried.

Second person: Repeated on the current code. After a failed interpret-hear, up and down sent 0 requests and a tap began a new recording. After a failed interpret-say the words already heard were not shown, and 0 requests went out. bridge/glasses/interpreter.js, catch at the end of take(): set turn.retry = () => take({ sound: turn.heard ? null : pcm, role, typed: turn.heard, side: turn.side }), with the turn held in a constant, and put the heard words before the message. In up(), first: if phase is 'ready', turn?.retry is set and says is not empty, call it. Do not reuse turn.failed: up() would then send the turn as the OTHER speaker. Keep the tap for talking, because listens() promises the page a microphone on a tap. The bottom line has to name the swipe. Tried: swipe up sent the turn again and showed the translation; the interpreter checks passed.

Files: bridge/glasses/interpreter.js

## hearing-3 (hurts): Listening along (and captions on a slow computer) loses one of two languages, because several people's phrases are sent as one piece

Steps: Set the languages to English and Spanish (STT_LANGUAGE=en,es) and use the built-in standard model (real Whisper base). Say an English sentence, pause for about a second, then a Spanish one. Tap 'last 30 seconds' in Listen along. Programs: hx/f.mjs and hx/g.mjs. The voices were espeak-ng (robot voices), not people.

Happens: Listen along always joins phrases: four sentences in turn, each 1.5 s apart, went out as only two pieces of 6.6 s and 13.6 s. Captions join waiting phrases too when the computer is behind. The bridge picks one language for a whole piece, so the other one is lost or turned into invented words.

Should: Each phrase should be read in its own language. Two languages is the default setting (en,zh).

Proof: Real Whisper through the running bridge. The Spanish sentence alone: lang es, 'Buenos días, donde estará estaión de plena'. The English sentence alone: lang en, '... report before Friday'. English then Spanish in one piece: lang es, text '' (nothing at all). Spanish then English in one piece: lang es, '¿No te he estado haciendo un tiempo de tiempo?' (the English request to send the report by Friday is gone). hx/g.mjs prints 'listen along sends [captions-hear 6.6], [captions-hear 13.6]'. English with Mandarin could not be judged: the robot Mandarin voice was not understood even alone.

Proposed: Hand the tool the number of languages in use (features/captions.mjs, run(): add several: ctx.cfg.languages.length !== 1). When it is set, do not join phrases that lie apart: in writeOut() of glasses/captions.js (the 'while (said.length && size + ...' line) require a gap below about 900 ms, and in next() of glasses/phrases.js take one waiting phrase at a time. The cost is more passes of the speech model, so on a slow computer it takes longer. Not tried.

Second person: Repeated with real Whisper base and STT_LANGUAGE=en,es. English alone: en, with words. Spanish alone: es, with words. English then Spanish in one piece: es, empty text. Spanish then English: es, the English gone. Listen along sent four alternating sentences as two pieces. For captions on a slow computer I only read the joining in next() of phrases.js. The voices were robot voices; English with Mandarin was not judged. bridge/glasses/captions.js, writeOut(), the `while (said.length && size + ...` line: use a gap limit of 900 ms instead of APART when more than one language is in use. Tried with 900 for everybody: the four sentences went out as four pieces. The tool needs to be told: add `several: ctx.cfg.languages.length !== 1` to the tool in features/captions.mjs run() (line 263) and keep it in s, including in start() and stop(), which rebuild s. In next() of glasses/phrases.js join waiting phrases only when the gap between them is under 900 ms or one language is in use (not tried). Cost: more passes of the speech model. One English and Spanish pass took 7 to 8 s here on a busy machine, so a full minute can take long on a slow computer.

Files: bridge/glasses/captions.js, bridge/glasses/phrases.js, bridge/features/captions.mjs

## phone-1 (hurts): The glasses keep saying "Not ready: Can't reach the computer." after the computer is back

Steps: 1. Page open on the first screen, computer ready. 2. The computer goes away (sleep, restart, Wi-Fi, LM Studio stopped); the first screen changes to "Not ready: ...". 3. It comes back in the moment before the page's 30-second check, so that this check sees it first and not the 9-second one. With lost requests (a sleeping computer) this is more likely, because the 9-second check can hang for up to 60 s and does not ask again meanwhile.

Happens: "Not ready: Can't reach the computer." (or "LM Studio is not running.") stays on the glasses and in the phone's status line until the person touches something. The phone's own model line already says that the model is there. The same happens every time when Work IQ is switched off in Settings while the glasses show "Work IQ is on, and this connection is not encrypted...": that text is never replaced.

Should: The first screen says ready within seconds, whichever of the two checks notices it.

Proof: Even's simulator with a real bridge, a pretend model and a small proxy that drops connections: lost at 34.2 s, back at 62.5 s, the 30 s check answered ok at 64.2 s and again at 94.2 s, and at 107.5 s the display still read "Not ready: Can't reach the computer." Picture: (the hunter's copy)/phone-run/3-back-45s-later.png, script (the hunter's copy)/phone-run/sim.mjs. Also in the page stand-in with times shortened about 1:10: (the hunter's copy)/phone/bridge/test/x1.mjs (health beat wins; workiq off). Cause: the 9 s check returns at once when health.ok is true (app.html:1452 and the line after), and the 30 s check only redraws when ready turns into not ready (app.html:1315).

Proposed: bridge/app.html:1315: replace `if (!was && notReady() && started && isHome() ...` with `if (was !== notReady() && started && isHome() ...`. goHome() already draws either state. Tried in the clone: the stuck cases become "Local AI ready." By reading only, not run: a question answered with "LM Studio is starting its server..." is not isHome(), so that text can still stay if the 30 s check is first; letting the 9 s check go on while the lens still shows one of its own not-ready texts would cover it too.

Second person: Repeated in the page stand-in with a shortened beat: when the 30 s check sees the computer first, the lens and the status line stay on 'Not ready: LM Studio is not running.' while the model line is already right; when the 9 s check sees it first, it becomes ready. Work IQ switched off also stays stuck. The simulator run was not repeated. bridge/app.html:1315: if (was !== notReady() && started && isHome() && ...) goHome(). Tried: all three cases end with 'Local AI ready.' It also shows a changed reason. The page stand-in needs a setting for the beat time to hold a check.

Files: bridge/app.html

## phone-2 (hurts): An answer that arrives while the glasses take nothing for more than about 75 seconds never appears on them

Steps: 1. Ask a question by voice. 2. While "Thinking..." is shown, leave the app (foreground exit) or let the glasses refuse updates; the answer arrives. 3. Come back after 90 s: the Even app sends foreground enter and the display takes updates again.

Happens: The page tries 40 times (about 75 s), then gives up for good. On return nothing is drawn: the glasses still show "Thinking..." with "Tap: stop", though the question is answered. Following that line, a tap starts the microphone, because nothing is under way any more. Tools are drawn again on return (tools.wake()); an answer, a message and the first screen are not.

Should: Coming back to the front draws the answer that the glasses never took, as it already does for tools.

Proof: (the hunter's copy)/phone/bridge/test/x2.mjs: away 20 s gives {"lost":26,"after":["Four."]}; away 90 s gives {"lost":80,"after":[]} after foreground enter and 3 more seconds. The refusal was made by the stand-in for the Even app. Whether real glasses refuse updates in the background was not seen; the page's own retry code (DRAW_GIVE_UP) is written for that case.

Proposed: bridge/app.html put() (loop at line 475): when it ends without success and nothing newer was drawn, remember the redraw (`lensAgain = () => { if (draws === mine) put(content, screen, { stays, ...options }); }`), clear it at the start of each put(), and call `lensAgain?.()` after `tools.wake(); back();` at line 1381. Tried in the clone: 90 s away then gives after:["Four."].

Second person: Repeated with the stand-in for the Even app: away 20 s the answer was drawn on return; away 90 s 80 draws were lost and nothing was drawn after foreground enter. Whether real glasses refuse updates in the background is not known. bridge/app.html put(): clear lensAgain at the start; after the loop, if !ok && draws === mine, set lensAgain to a function that calls put again when draws is still mine; call lensAgain?.() after tools.wake(); back(); in the foreground-enter branch. Tried: 90 s away then gives after:['Four.'].

Files: bridge/app.html

## answers-5 (small): Errors from the model server can reach the glasses as raw JSON

Steps: The model server refuses a question with status 400 and a body in which error is plain text, {"error":"..."}, not an object with a message.

Happens: The wearer reads: The model server answered 400: {"error":"The number of tokens to keep from the initial prompt is greater than the context length..."}, with the brackets and quotes.

Should: Only the sentence, as already happens for the same kind of error inside a streamed answer (readChatStream handles a text error).

Proof: a3.mjs and a5.mjs printed exactly this. problem() reads only error.message and otherwise falls back to the whole body.

Proposed: bridge/providers.mjs:126: `const said = JSON.parse(text).error; detail = typeof said === 'string' ? said : said?.message ?? text;`

Second person: Seen in the same run: the reply held {"error":"The number of tokens..."} with its brackets. problem() reads only error.message. bridge/providers.mjs:126 as proposed: const said = JSON.parse(text).error; detail = typeof said === 'string' ? said : said?.message ?? text. In my copy with this line the settings checks passed; the provider checks were not run and the new wording was not looked at.

Files: bridge/providers.mjs:122-133

## answers-6 (small): With Claude, bold marks and backticks show while the answer is being written, and stay when it is stopped

Steps: PROVIDER=anthropic. Claude streams "**Rome** is the `capital` of Italy. More ...". Tap to stop part-way.

Happens: The live answer sent to the page is "**Rome** is the `capital` of Italy." with all its marks. After a stop that raw text is what is kept in the conversation, and by the page's code it is also what stays on the card. A finished answer is tidied, and LM Studio's and OpenAI's streamed answers are tidied as they arrive.

Should: The same clean text while it is written, after a stop, and at the end.

Proof: a5.mjs printed the live lines with ** and backticks, and the next request held {assistant: "**Rome** is the `capital` of Italy. More ..."}.

Proposed: bridge/providers.mjs:576: `onProgress(splitReply(answer, thinking, { partial: true }));` (splitReply is already imported there). The app builder only counts the length of what arrives, so it is not affected.

Second person: Seen: the live lines were "**Rome** is the `capital` of Italy." and the stopped answer went back to Claude with those marks. bridge/providers.mjs:576: onProgress(splitReply(answer, thinking, { partial: true })). Tried: clean text while it is written and after a stop.

Files: bridge/providers.mjs:566-579

## answers-7 (small): An answer that is still arriving is cut off after three minutes in all

Steps: LM Studio on a slow computer, or a model that thinks for long: the answer streams steadily (two words a second in the test) and is not done after 180 seconds.

Happens: At 180 seconds the bridge stops the model in the middle of the text and answers "The model took too long to answer." The question and what was written are also dropped from the conversation, so a follow-up does not know about them. The short answers CanUEven asks for seldom take this long; a reply that uses all 1,024 tokens at fewer than about 6 a second does.

Should: A model that is still writing is allowed to finish. The page itself waits 330 seconds.

Proof: a2.mjs: 359 of 420 words had arrived, one every half second, when after 180,828 ms the last line was {"error":"The model took too long to answer."} and the stand-in saw its connection closed.

Proposed: Smallest: in bridge/providers.mjs:221 use a longer default for a local model (timeoutMs = cloud ? 180000 : 300000), still below the page's 330 seconds. Better: count the time from the last piece that arrived. In bridge/server.mjs:298, keeping what was written (sofar) also when the time ran out would let a follow-up understand it.

Second person: Repeated in real time: words arrived every half second, and at 180,358 ms, after word 359, the last line was {"error":"The model took too long to answer."} and the model's connection was closed. The page waits 330 s (bridge/app.html:259 and 271). It is rare with the short answers asked for, so small is right. Not tried. Prefer a limit counted from the last piece that arrived (for example 180 s of silence), with an overall limit of about 300 s to stay below the page's 330 s. Only raising the default (it is set in ask(), bridge/providers.mjs:197, not at 221) also makes a silent, stuck model hold up every other question for five minutes, because questions run one at a time. In bridge/server.mjs, in the catch of answer(), also keep `sofar` when the time ran out.

Files: bridge/providers.mjs:221, bridge/server.mjs:298

## hearing-4 (small): A speech model that gets stuck fills the captions with '4-4-4-4-4...': the guard against loops misses repeats joined by a hyphen

Steps: Send unclear speech to captions-hear with the built-in Whisper model and the default languages. It happened with a 6.4 s robot-voice Mandarin sentence. Then put that text through the captions screen (hx/i.mjs).

Happens: The bridge answered with 'Ming-2-Diamond-94-Wu-3-1-3-Worm-N-5-4-4-4-4-4-4...' (hundreds of repeats), and the display shows '...5-4-4-4-4-4-4...' among the captions. looped() removes the hyphens without leaving a gap, so all of it counts as one word and the check ends at 'fewer than 9 words'.

Should: Such a piece should be dropped like 'okay okay okay ...', which is what looped() is for.

Proof: The real answer from Whisper is in the run of hx/f.mjs. looped() on that text and on 'ha-ha-ha-ha-...' gives false in the unchanged code. After the fix below both give true, the bridge answers with empty text, a normal sentence with many hyphenated words still gives false, and all 51 checks in test/captions.test.mjs pass.

Proposed: bridge/features/captions.mjs, looped(): in the branch that is not Chinese, replace punctuation with a space instead of nothing: .replace(/[^\p{L}\p{N}\s']/gu, ' ').

Second person: looped() gave false for 'Ming-2-...-5-4-4-4...' with 200 repeats and for 'ha-ha-ha...' with 50, and true for the same with spaces. The sound itself was not sent through Whisper again; the text from the report was used. As reported, tried: bridge/features/captions.mjs:99, replace punctuation with ' ' instead of ''. Both texts then give true and all 51 checks in captions.test.mjs pass.

Files: bridge/features/captions.mjs

## hearing-5 (small): Practice: answering 'Thank you very much.' or 'Bye.' gives 'I didn't hear anything.'

Steps: Practise a talk. When the other person agrees, tap, say 'Thank you very much.', tap. Tried by sending a recording with speech in it to practice-hear, with a pretend speech model that answers those words (hx/b.mjs).

Happens: practice-hear answers heard: '' for 'Thank you.', 'Thank you very much.', '谢谢。' and 'Bye.', and the glasses then say 'I didn't hear anything.' The clearly spoken answer cannot be given, however often it is said again.

Should: In a talk between two people a thank-you or a goodbye is an answer. The interpreter already treats it so.

Proof: Output of hx/b.mjs: 'Thank you very much. | practice:  | interpreter: Thank you very much.' and the same for the other three. The recording had already passed hasSpeech().

Proposed: bridge/features/practice.mjs, 'POST practice-hear': use the same rule as heardWords() in bridge/features/interpreter.mjs, which keeps thank you / bye / 谢谢 after hasSpeech() said that somebody spoke. Export that function and use it here in place of cleanTranscript().

Second person: Repeated: with a recording that passes hasSpeech(), practice-hear answers '' for 'Thank you.', 'Thank you very much.', '谢谢。' and 'Bye.', while interpret-hear returns the words. Export heardWords from bridge/features/interpreter.mjs (line 272) and use it instead of cleanTranscript in 'POST practice-hear' (bridge/features/practice.mjs:269). The hasSpeech() test before it stays, so silence is still dropped.

Files: bridge/features/practice.mjs, bridge/features/interpreter.mjs

## hearing-6 (small): Captions: 'Tap: start again' wipes what was said before, also right after the 30-minute stop

Steps: Run captions for 30 minutes (pretend clock, a sentence every 3.7 s) until 'It stops by itself after 30 minutes.' Tap 'start again' within a second. Program: hx/d.mjs.

Happens: The display is empty ('Listening. What people say appears here. Swipe up to read back.'). There is nothing to swipe back to, and 'What did I miss?' starts from nothing. The same happens after a stop because of a short connection gap or a timer that rang.

Should: The last ten minutes, which the tool keeps anyway and still shows on the 'Microphone off' screen, should be there after starting again within a minute. In a meeting longer than half an hour this is just when they are needed.

Proof: Output: 487 sentences in 30.03 minutes, the off screen shows sentences 483 to 487, and one tap later the screen is the empty first one. In the code, start() sets s to { lang, listen, stage } and then to fresh(), whose said is [].

Proposed: bridge/glasses/captions.js, start(): keep s.said when the stage was 'off' and it is not listening along, put it back after ...fresh(), and set spokeTo to -NEW_LINE so that the next phrase starts on a new line. forgetOld() goes on removing what is older than ten minutes. Not tried.

Second person: Repeated: 487 sentences, the off screen showed the last ones, and one tap later the screen was the empty first one. start() replaces s with fresh(), whose said is []. docs/security.md allows the text of the last ten minutes on the phone, so keeping it breaks no promise. bridge/glasses/captions.js, start(): before s is replaced, before = s.stage === 'off' && !listen ? s.said ?? [] : []; afterwards s = { lang, listen, ...fresh(), said: before, spokeTo: before.length ? -NEW_LINE : 0 }. A restart after more than a minute goes through the 'ask' stage and still begins empty. Tried: the earlier sentences are there after the tap; the captions checks passed. s.early (a last sentence not finished) is still lost.

Files: bridge/glasses/captions.js

## phone-3 (small): After a slow page change, an answer stands under another screen's keys and without its question

Steps: 1. A timer runs and an answer is on the glasses. 2. The timer rings, and the new page takes the glasses longer than 3 s to confirm (3.5 s here), though they do take it. 3. Tap in the first second to stop the timer: the answer comes back.

Happens: The display shows the answer with "Tap: stop   Up: +1 min" under it, and the line with the question is missing. It was still so 8 s later. A tap there no longer stops anything; it talks.

Should: The answer with its question above it and its own line below.

Proof: (the hunter's copy)/phone/bridge/test/x3.mjs, a display stand-in that keeps the real containers. With 3500 ms: {"touch":" ","main":"Paris is the capital of France.","bottom":"Tap: stop   Up: +1 min"}. With 0 ms: top "capital of France", bottom empty, as it should be. Cause: a page change not confirmed within the limit is taken as not done, so onLens still describes the old page, and the unchanged top and bottom lines are skipped. A page change this slow was made by the stand-in, not seen on glasses.

Proposed: bridge/app.html:413: `if (!onLens || onLens.full !== full) { onLens = null; return false; }`, so that the next screen makes its own page anew. Tried in the clone: the screen is right with 3500 ms as well.

Second person: Repeated with a stand-in display that keeps its containers. When the page change took 3500 ms, the answer stood without its question and with "Tap: stop   Up: +1 min" 8 s later; with 0 ms it was right. A page change this slow comes from the stand-in; nobody has seen it on glasses. bridge/app.html:413: if (!onLens || onLens.full !== full) { onLens = null; return false; }. Tried: right with 0 and with 3500 ms.

Files: bridge/app.html

## phone-4 (small): An old, lost health request says "Can't reach the computer" over a newer good answer

Steps: 1. First screen, ready. 2. One 30-second check is lost on the way and fails only later (its limit is 60 s). 3. The next check meanwhile answers that all is well.

Happens: When the old request fails, its result replaces the newer one: the glasses change to "Not ready: Can't reach the computer." although the computer has just answered, until the next 9-second check (or longer, together with phone-1).

Should: An answer to an older request never replaces that of a newer one.

Proof: (the hunter's copy)/phone/bridge/test/x4.mjs (times shortened about 1:10): request 2 ok at 5974 ms, request 1 fails at 7476 ms, display: ready, then at 7532 ms "Not ready: Can't reach the computer.", then at 8136 ms ready. In real time that is about 6 s of a false message.

Proposed: bridge/app.html:1283 and 1296, checkHealth(): number the requests (`const mine = ++healthAsked`) and, in both the answer and the catch, return without changing anything when `mine < healthSeen`; otherwise set healthSeen = mine. Tried in the clone: the false message is gone.

Second person: Repeated on the unchanged app.html with shortened times: request 2 was fine at 5989 ms, the older request 1 failed at 7490 ms, and the display changed from ready to 'Not ready: Can't reach the computer.' at 7533 ms and back at 8142 ms. In real time it needs a request that is lost for longer than the 30 s between two checks. As reported: bridge/app.html, checkHealth(): `const mine = ++healthAsked`; after the answer and in the catch `if (mine < healthSeen) return health; healthSeen = mine;` before anything is changed. Keep the answer in a local variable until then, because the line now assigns `health` directly. I read this fix in the other copy and did not run it.

Files: bridge/app.html
