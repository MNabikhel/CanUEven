# Confirmed faults of round 2 (tested on 7f1efdf5), for: copilot. Read only; this branch is never merged.

(10) [matters] Going from one cloud service to another, the blue button says "Stay with LM Studio" but keeps the cloud service
where: bridge/panel/leaving.js (stay = W.stay whatever `local` says), English and Chinese
proof: ChatGPT in use, Settings, Claude and then GitHub Copilot chosen, Save. Both dialogs show "Stay with LM Studio" as the blue button. After pressing it the settings file still has PROVIDER=openai, the side says "Questions go to OpenAI", and "Is anything private?" arrived at the OpenAI stand-in. The side line tells the truth. Pictures: rv-work/verdict-half1/ai/stay-anthropic.png and stay-copilot.png.
in 6b693315: Yes. The same button was seen on 6b693315 for ChatGPT to Claude.
repair: When local is false, use the name of the service in use ("Stay with ChatGPT", 继续用 ChatGPT) or "Change nothing". leaving() has to be told that name. About 3 lines.
worth it: Yes. It is a false statement about privacy on the very screen that explains privacy, and a third service makes this switch more common.

(4) [matters] Apps: a wish typed under 'What app do you want?' is answered as a question
where: bridge/panel/chat.js hint(); bridge/panel/chat-style.js line 64
proof: a1.mjs with a stand-in for LM Studio: the only field in sight says 'What app do you want?'. 'A water tracker', 'a scoreboard for darts', 'I want to track my mileage' and 'Counts my push-ups' were sent as questions, and no app was made. The screen's own example 'A checklist I go through before I leave' left Apps and made a one-time checklist under Try it. Only 'an app that keeps my wine notes' was built.
in 6b693315: Yes, exactly the same (run).
repair: Smallest: remove the one style line that hides the screen's own field and 'Build it' while a model on this computer builds. Tried: the field stands at the top of Apps, and 'A water tracker' with 'Build it' made the app. The field at the foot should then ask something else than 'What app do you want?'. Better, but more work: a button 'Build this app' under the answer.
worth it: Yes. It is an older fault, but it stops the main act of that screen with the default AI.

(14) [small] Changing the app builder from one cloud service to another says that your questions now go there
where: bridge/panel/leaving.js (`way = !local ? 'other' : ...`), called from bridge/panel/builder.js line 574
proof: Run in the panel with LM Studio answering and Claude building. Choosing ChatGPT as builder showed 'What you ask or say now goes to OpenAI over the internet ...' with 'Stay with LM Studio / Use ChatGPT'. After 'Use ChatGPT', 'What is a lamp?' went to the LM Studio stand-in only. The first change (LM Studio to Claude) had the right text. Picture c-dlg.png in rv-work/verdict-six-a.
in 6b693315: Yes: the same choice of words stands in its code (read, not run).
repair: A sentence of its own for this case: 'What you say an app should do, and its code, now go to OpenAI ...', and the button 'Keep Claude'. The tester's repair is not quite right: the existing builder text begins 'LM Studio builds your apps on this computer', which is untrue here.
worth it: Yes, but not urgent. It is a wrong statement about privacy, though it warns too much rather than too little. Two texts in two languages.

(15) [small] The switch 'Let OpenAI see what is in your apps' stays ticked on the screen after another service was saved
where: bridge/panel/may.js; bridge/panel.js lines 120 and 513 (whenMay runs only when Settings opens)
proof: ChatGPT with the switch ticked, then GitHub Copilot saved: 'Your apps and OpenAI' still stood there ticked 12 s later, beside 'Questions go to GitHub and OpenAI'. Opening Settings again removed it. The same with Claude: the page showed OpenAI ticked while the server already answered cloud Anthropic, appsSeen false. After going back to LM Studio the line for Anthropic also stayed. The server is right, only the screen is old. Picture c-may.png.
in 6b693315: Yes, the same with ChatGPT to Claude (run).
repair: Call whenMay() after a successful save in Settings. Not tried.
worth it: Yes, one call. Nothing leaks, so it can wait for the next change in Settings.

(28) [small] The computer's chat takes its answer to "stop using Claude" away after about one and a half seconds
where: bridge/panel/chat.js, with the redraw after a settings change
proof: No LM Studio, Claude in use, traced every 30 ms. From Home the answer "Questions stay on this computer now. There is no AI yet. Choose one on Home." stands from 90 ms to 1664 ms. From Settings and Try it, it is replaced after about 30 ms by three suggestions, and at about 1.6 s only the field is left. PROVIDER was gone each time, so the order itself was carried out. Home then says "Try it now", with no word that Claude was switched off.
in 6b693315: Yes, the same trace. There Home then said "Choose your AI", which was a clearer sign.
repair: Do not clear or replace the open answer when Home redraws or the page goes to Home because of the change that this answer reports. Not tried.
worth it: Yes if it is a few lines. The person asked for privacy and never gets to read that they have it. Not a reason to hold the release.
