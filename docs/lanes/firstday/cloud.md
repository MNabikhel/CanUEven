# cloud: only Claude or ChatGPT, subscription, never heard of an API key. UNFINISHED, stopped early

Marks: run = I started it and saw the output; read = from the code or README only; supposed = my guess about the person.
No screenshot was looked at. One browser script was running when I was stopped; its raw output, if any, is at the end, NOT interpreted.

## 1. Numbers
Not counted, neither a) nor b).

## 2. Doubts, worst first (order is provisional)
1. README.md:20 "You need a Mac, a Windows PC or a Linux PC that can run LM Studio" | read | reads as if LM Studio were required; supposed: gives up or installs it. The skip note comes only at the end of Step 3, README.md:212. Cure: say at line 20 that Claude or ChatGPT with an own key needs no LM Studio.
2. bridge/panel.html:408 "A ChatGPT or Claude subscription is not a key." | read | it is the last line of the key box, below the field "Paste your API key" and the links, and does not say that it costs extra or what an API key is. README.md:504 says it, inside step 1 of a late section. Cure (words): put it above the field: "Your ChatGPT or Claude subscription does not include this. You need an API key, a separate account that is charged per question."
3. How much a question costs: no amount in panel.html's key box, in cloudWarning() (bridge/panel.js) or in the README parts I read (lines 1-350, 489-531, 848-941). They only say the company charges for each question. | read | rest of README and docs not searched.
4. Buying credit first is not mentioned beside the key; I saw it only in the README table, README.md:894 "Check that the account has billing set up." | read
5. bridge/panel.js:284 "CanUEven does not recognise this key. Check that all of it was copied, or choose the service in Settings." | read | supposed: somebody who pasted a password learns nothing about what a key looks like. Cure (words): add how each begins (sk-ant- for Claude, sk- for ChatGPT).
6. bridge/providers.mjs:77 "... did not accept the API key. Check it in the settings." | read | also shown on Home, where the field is on the same screen.
7. The first start (run, no LM Studio, no browser) prints "LM Studio was not found on this computer. ...", then "NOT READY. No AI is chosen yet. Open Home ...", and at the end "Couldn't find LM Studio on this computer. Install it from lmstudio.ai and open it once. ... Or use OpenAI or Anthropic with your own key: choose it in Settings." | run | the key comes last, and it sends the person to Settings although Home has the field.

## 3. Behaviour to confirm (all read, none seen working or failing)
- Key without credit: the check only looks up a model (cloudModel / model in bridge/providers.mjs), so such a key probably passes and Home says ready; the first question then fails. Supposed, not confirmed. Anthropic then gives "The Anthropic account is out of credit. Add credit at Anthropic, or choose LM Studio in Settings."; OpenAI a 429 gives "too many requests, or the account is out of credit." plus OpenAI's own text.
- Key for the other service: Home tells them apart by the beginning (whoseKey). checkKey() in Settings does not, so there it should end as "did not accept".
- Spaces or line breaks around a key are trimmed. One inside gives "An API key has no spaces in it. Paste it again.", on Home only after the tick and the press.
- No internet: "Can't reach OpenAI/Anthropic. Check this PC's internet connection."
- No model chosen: the default Claude model (providers.mjs); gpt-6.3-astra according to .env.example.
- Second start with a cloud service chosen: start.mjs skips starting LM Studio and loading a model, so its LM Studio lines should not appear.
- The tick is asked for on Home and again by settings.mjs when the service changes. Keep it.

## 4. Not reached
Counting; looking at any screen, also at a second size; confirming section 3 in the browser; Settings with a key in the wrong field; no internet; the second start; Try it and the first answer; the phone page; the simulator and glasses; whether Mac and Windows differ for this person.

## Left for the next chat
$S/p/cloud/services.cjs (stand-in for both companies, port 8909; keys with "good" work, "broke" have no credit, others are refused), up.sh (starts the copy; the copy itself is deleted, make a new one), b1.cjs (Home walk), shots/.

## Correction: the browser script did finish (run, one size, stand-in services). This overrides the notes above and section 3
- FAULT, confirmed: a key without credit is accepted. Home then says "Ready for the glasses" and "Cloud AI ready." (repeat: sk-ant-broke-123456 with services.cjs). Only the Anthropic one was tried; the failing first question was not asked.
- FAULT, confirmed: a key with a curly quote at its end shows "Cannot convert argument to a ByteString because the character at index 20 has a value of 8221 which is greater than 255." on Home.
- Refused keys on Home: "Anthropic/OpenAI did not accept the API key. Check it in the settings."
- Password, e-mail, org id, Google key: "CanUEven does not recognise this key. ..."; the tick and button do not appear.
- Space inside: refused only after tick and press. Space or break around: recognised as Claude's; saving such a key was not tried.
- After the refused keys no bridge/.env existed. Model with none chosen: the default Claude model.
- Words on Home before a choice: 291, of them 58 in the key part; the key adds 74 more.

## Raw output of the finished browser script
  PID  PPID COMMAND
12009     1 bash $S/p/cloud/CanUEven/mac-start.command
12009 bash $S/p/cloud/CanUEven/mac-start.command
HOME WORDS 291 where-from 101 way-key 58
Free and private

The AI runs on this computer, in a free program called LM Studio. Nothing you ask leaves it.

Get it from lmstudio.ai and install it.
Open it once.
Come back here. This screen notices it, and says what is next.
Claude or ChatGPT, with your own key

Works at once and needs no strong computer. Your questions go to Anthropic or OpenAI, and the company charges your account for each one.

Paste your API key

No key yet? Make one here:
Claude: platform.claude.com
ChatGPT: platform.openai.com

A ChatGPT or Claude subscription is not a key.

More choices in Settings
PRIV Private
Questions and answers stay on this computer.
H Choose where the answers come from | CanUEven needs an AI model for its answers. There are two ways, and you can change your mind later in Settings.
BAD []
chatgpt password {"note":"CanUEven does not recognise this key. Check that all of it was copied, or choose the service in Settings.","part":false,"val":"hunter2password","btn":""}
google key {"note":"CanUEven does not recognise this key. Check that all of it was copied, or choose the service in Settings.","part":false,"val":"AIzaSyMadeUp123","btn":""}
email {"note":"CanUEven does not recognise this key. Check that all of it was copied, or choose the service in Settings.","part":false,"val":"me@example.com","btn":""}
org id {"note":"CanUEven does not recognise this key. Check that all of it was copied, or choose the service in Settings.","part":false,"val":"org-madeup123","btn":""}
only prefix {"note":"","part":true,"val":"sk-proj-","btn":"Use ChatGPT"}
around {"note":"","part":true,"val":"  sk-ant-good-1234567890","btn":"Use Claude"}
pasted with breaks around {"note":"","part":true,"val":"  sk-ant-good-1234567890 ","btn":"Use Claude"}
break inside {"note":"","part":true,"val":"sk-ant-good-12345 67890","btn":"Use Claude"}
space inside 68 ms {"note":"An API key has no spaces in it. Paste it again.","part":true,"val":"sk-ant-good-123 45678","btn":"Use Claude"}
wrong claude 292 ms {"note":"Anthropic did not accept the API key. Check it in the settings.","part":true,"val":"sk-ant-wrong-12345678","btn":"Use Claude"}
wrong openai 74 ms {"note":"OpenAI did not accept the API key. Check it in the settings.","part":true,"val":"sk-proj-wrong-12345678","btn":"Use ChatGPT"}
openai admin 59 ms {"note":"OpenAI did not accept the API key. Check it in the settings.","part":true,"val":"sk-admin-xyz","btn":"Use ChatGPT"}
trailing quote 57 ms {"note":"Cannot convert argument to a ByteString because the character at index 20 has a value of 8221 which is greater than 255.","part":true,"val":"sk-ant-good-1”","btn":"Use Claude"}
env exists false
KEYPART WORDS 74 With this choice, questions for the AI and its answers go to Anthropic over the internet, and Anthropic charges your account for each one. Your papers never do, and your calendar and to-dos do not, unless you allow it under Connectors. Don't use it for company or confidential information unless that is approved. Speech is always turned into text on this computer: no audio is sent.
I understand. Send questions to Anthropic.
Use Claude
no credit 78 ms {"note":"","part":false,"val":"","btn":"Use Claude"}
H Ready for the glasses | Scan the code below with the Even app to put the app on the glasses. | Model
the default Claude model. Anthropic, over the internet. | Cloud model in use
Questions for the AI, and its answers, go to Anthropic. Your papers never do. Your calendar and to-dos do not, unless you allow it under Connectors. Don't use it for company or confidential information unless that is approved. | Cloud AI ready.
TRY Try it without the glasses

Type a question. The black box shows what the glasses would show. What can I say?

The answer appears here.
Ask

Try talking, with virtual glasses

Even's simulator opens in its own window and shows the glasses display. Press Click, ask out loud into this computer's microphone, and press Click again.

Double Click is the double tap that closes an app on the glasses. In the simulator the display then says so, and one Click opens the app again.

Open the simulator

