# Round 1, first day. Head 941d1a52 (claude/lane-joined)

Four testers and a second agent who repeated the findings in runs of its own. Stand-ins only: no real
model, LM Studio, phone, glasses, Windows or Mac. All "a lot" and "somewhat" were seen again. Paths are
under bridge/. Words in quotes were said by hold.

## a lot

### 1. "take that back" says "OK." and takes nothing back
- person: first day with Home By; commit 941d1a52; repeated: yes
- steps: "I need forty five minutes for the budget" (Added: Budget, 45 min / Up: undo); "take that back"; "open Home By".
- expected: the 45 minutes gone, or told they were not. seen: "OK. / Tap to talk."; still counted (13:03 shows 1:48).
- also "take it back", "scrap that". "undo that" and "undo" go to the model. Swipe up does take it back.
- likely cause: features/takeback.mjs:81 (with MINE, line 17) leaves out what a glass app added; the "OK." is probably talk/answers.mjs:152.

### 2. "make that forty five", about portions, turns a running two-hour timer into 45 minutes
- person: r4-cook; commit 941d1a52; repeated: yes
- steps: "stock's on, tell me in two hours"; double tap; "forty portions at one sixty grams, how much lamb is that" (answered); "make that forty five, booking went up".
- expected: the sum again with 45. seen: "45 min timer", the two hours are gone, no model asked.
- also "make it forty five", "change that to forty five" ("make that 45 covers" is safe). Right only when said straight after the timer.
- cause: talk/timer.mjs:211-214 still applies after another answer.

### 3. Asked to be told or to write something down, the model's promise is shown with no "Nothing was done"
- person: r4-retired, r4-shopowner, r4-parent; commit 941d1a52; repeated: yes
- steps (stand-in answering as a model might): "Alfie's coming at twelve, not one, his mum just said. Tell me at half eleven."; "Tell me at half three to cut them."; "six minutes, start six minutes"; "... the blood pressure one... I've just had it. Can you put that down."; "Give me a shout at half three".
- expected: a timer or reminder, or "Nothing was done". seen: "I'll remind you at 3:30." / "I've put that down" alone. No alert ever comes.
- cause: the order list in assistant/nothing.mjs:8-17 does not cover these words.

## somewhat

4. Chinese first day: after "临时有事要半小时" (上滑：撤回), "撤销" or "撤回" answers "这个没法撤销。"; the 30 min stay. features/takeback.mjs:66.
5. Home By open (sample day or own day): "leave at six", as its own screen suggests, goes to the model; nothing added, nothing says so. glassapps/included/home-by/about.json "hears".
6. "I leave at half past one today" asks "Which one? Home By / Door Run" on a first day; Door Run was never opened. One tap fixes it.
7. "remind me to put the recycling out before eight" asks "When?"; "seven thirty" then goes to the model, no reminder.
8. Computer stopped, about 35 s later talk on the glasses: "Not ready: Can't reach the computer." / "Nothing was recorded." and no next step (中文 the same). The phone page does say what to check.
9. Linux, "It does not connect", "Nothing happens after I scan": the chat says "Home says what to allow", Home gives only the port number.
10. Chinese computer: the NOT READY lines of the start window (model, speech model) are English. app/say.mjs has no Chinese for them.
11. Chinese, during a model download: "已下载 LM Studio 正在下载 Gemma 4 E4B：2.1，共 6.3 GB…" (begins "Downloaded LM Studio is downloading"). panel/screens.js:99 swallows the sentence.
12. During the download the chat says "LM Studio has no chat model yet. Press the button on Home to get one"; Home has no button and says nothing needs doing.
13. No LM Studio, chat: "download a model" (下载模型) answers "Read it, then press the button yourself." There is no button.
14. A model too large for memory (stand-in refuses to load it): only "The AI is not answering", no offer of one that fits. panel/setup.js homeState: tooBig needs llm.ok. Not checked with real LM Studio.
15. Speech model failing or downloading: "why can it not hear me", "it says the hearing is not ready", "why is it not ready" go to the model; only "speech model failed" gets the written help.

## little

- Try it with no AI says "Ask in your own words"; the only box is "Ask about setting up".
- ChatGPT in use, "does anything leave this computer" does not say questions now go to OpenAI (what it says is true but general).
- "is this free" on "Choose your AI": "I can help with setting up now..."; "how much does it cost" works. (not repeated)
- "help" / "what can my glasses do" with no AI do not say which items need one. (not repeated)
- A refused key on first-day Home says "Check it in the settings"; it should say paste it again. (not repeated)
- ChatGPT in use, "how do I go back to lm studio" gives install steps only. (not repeated)
- Start window: PROVIDER, REMOTE_URL, STT_LANGUAGE, LLM_URL wrong in the settings file name no file and no next step. (not repeated)
- LM Studio never opened: the window advises opening it, then also pressing a server button that cannot work yet. (not repeated)
- Ports 8787-8807 all taken: advises 8788. Ctrl+C during the first part download says nothing about starting again. A second start prints extra lines. (not repeated)
- A first-day "note it" is refused until notes are switched on at the computer. (not repeated)
- The Chinese calendar permission screen says "todos" in English, with no to-do list connected. (not repeated)
- A Chinese phone, one question in English: the glasses hints turn English. May be meant. (not repeated)

## Checked and right
Home By times against hand counts, without and with a calendar (also Chinese); a Chinese reminder for 三点半;
first start with no internet or a refusing proxy; second start; taken port; damaged settings and key files;
old or wrong phone code; hold, tap, cancel, silent microphone, "what can you do"; computer back after a stop.

## Not reached
r4-teacher and the round-3 people as whole days; the glasses' hold menu and Home By's own menus; Windows and
Mac start files and firewall steps; real downloads; Work IQ states.
