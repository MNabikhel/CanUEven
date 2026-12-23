# The chat: every action

For the builders of `bridge/chat/*`. Read in the code of `claude/lane-chat` on 2026-12-22; line numbers are from that day. Nothing here was run or tried. File names without a folder are in `bridge/`.

**102 actions.** The chat does 50 by itself, 19 need the person's press, 11 the person's own field, 8 it never does, and 14 depend on the direction or on who builds. 23 cannot be taken back (section 1, NO BACK).

The chat adds no new way to do anything. It calls the function that the screen's own button calls, in the same process, and says in one line what changed.

## 1. How to read an entry

**Who presses**

| Sign | Meaning |
|---|---|
| CHAT | The chat does it when the person asks, and says so in one line. |
| PRESS | The chat shows the whole notice and one ordinary button. Only the person's press on it acts. |
| FIELD | As PRESS, and the person also types or picks something in a field of its own. What stands in it never goes through the chat's text. |
| NEVER | The chat explains and shows the place. There is no button for it in the chat. |

**Back** (how it is taken back)

| Sign | Meaning |
|---|---|
| BACK | A "Take back" button for 10 minutes. The server holds the opposite call and the value the chat wrote. It acts only if that value is still there; otherwise: "It was changed again since. Nothing was taken back." |
| BACK-PRESS | Taking it back is itself a PRESS: it would send something out or loosen something. |
| NO BACK | Cannot be taken back. The chat says so before, not after. |

**Models** (what a model may know and do)

| Sign | Model on this computer | Cloud model |
|---|---|---|
| M0 | Not told about it. Only rules and buttons reach it. | The same. |
| M1 | Id, our description, the allowed values, the present value. May propose it. | The same. |
| M2 | As M1, and the names it needs (apps, connected services, models), as fenced data. | Id and our description. It may say "this is about an app"; code finds the name in the person's sentence. |
| M3 | As M2. | Not told about it. |

A model only ever proposes an id and values from a list. It never supplies a confirmation, key, address, command or web link (section 7).

**Places.** The first id is on today's page. The one after "new" is in `docs/lanes/design/spec.md`.

## 2. The notices, as they stand today

One copy only: the chat takes each text from the place that owns it. Texts that are written inside a panel function now have to be exported by the lane that owns the file.

- **N1 Questions to a cloud service** (`panel.js:251`, speech line `panel.js:84`, tick `panel.js:266` and `897`): "With this choice, questions for the AI and its answers go to {company} over the internet, and {company} charges your account for each one. Your papers never do, and your calendar and to-dos do not, unless you allow it under Connectors. Don't use it for company or confidential information unless that is approved." Then the speech line. Tick: "I understand. Send questions to {company}."
- **N2 App wishes to a cloud service** (`builder/model.mjs:53-66`, tick `panel/builder.js:277`, frame `panel.html:534-550`). Leaves: "Your description of the app, its code, what went wrong when it was tried with made-up data, and what your connectors can do. Never what is in your calendar, mail or notes." Costs: "Roughly N to M cents for each app and each change. The company charges your own API account." Tick: "Descriptions of apps and their code may be sent to {c}."
- **N3 Work IQ** (`panel.html:666-675`): "With Work IQ on, answers can hold company information, so check first that your company allows it. While it is on:" and its whole list. Tick: "My company allows this. Use Work IQ."
- **N4 Hears better** (`panel.html:717-721`): "Saving this downloads about 243 MB, once. The speech model has a licence of its own: for learning only. Read it before you use this for work." With its details open to read.
- **N5 A window of its own** (`panel.html:750-753`): the whole paragraph, with Electron, about 100 MB, and that many company computers do not allow that program.
- **N6 A model for LM Studio** (`panel.js:240-249`, `offerWords`): "Download {name} ({gb} GB)" and its low-space text.
- **N7 A calendar's address** (`panel/connect.js:122`, `128`): "No sign-in and no account. CanUEven can only look at it, never change it." and "The address works like a key: it is saved on this computer only, and never shown again." Plus the calendar's own note in `connectors/catalog.mjs:18-27`.
- **N8 A service** (`panel/connect.js:135`; by address `184`): "You sign in at the service itself, in your browser. CanUEven never sees your password." By address also: "Connect only services you trust. An account from work is your company's to allow: ask before you connect one."
- **N9 A program** (`panel/connect.js:191-192`): "It runs as you do, and can read and change everything you can. Never paste a command from somebody you do not trust." Tick: "I know this program and trust it with everything on this computer."
- **N10 A tool that changes things** (`panel/connect.js:92`): "The glasses show exactly what will be sent, and only your tap does it. Every time."
- **N11 Services' answers to a cloud service** (`panel/connect.js:222`, `236`): the help text beside it, whole. Tick: "Let {cloud} read what my services answer, to answer my questions".
- **N12 Disconnect** (`panel/connect.js:40`): "Disconnect {n}? CanUEven forgets its address/the sign-in. Nothing in {n} itself changes." It lacks one fact the chat needs too: what apps kept after looking there is deleted (`connectors/index.mjs:297`).
- **N13 Deleting.** Own app: "Delete it for good? What it has kept goes too. It can't be brought back." (`panel/builder.js:170`). Included app: "Put it away? What it has kept is deleted." (same line). What an app kept: "Delete it? It can't be brought back" (`panel/builder.js:166`). Page app: "Delete it for good? It can't be brought back." (`panel.js:633`). Note: the same words (`panel/kept.js:78`). All notes: "Delete {count} for good?" (`panel/kept.js:102`). Talk: "Delete this talk? It cannot be brought back." (`panel/stage.js:117`). Paper: "Delete this paper from CanUEven? Your own file stays where it is." (`panel/papers.js:143`; all: `166`). Cards: "Really delete?" / "Really delete all?" (`panel/cards.js:49`, `57`); too thin for the chat, add "It can't be brought back."
- **N14 The code** (`panel.html:439`): "Keep this code to yourself: anyone who scans it can ask questions through this computer."
- **N15 An update** (`panel.html:768-770`): "CanUEven asks GitHub, where the project is kept, only when you press a button here. It never checks by itself. An update keeps your settings, keys, apps and speech model."
- **N16 Remove a key**, said afterwards (`panel.js:1057`): "The key is gone from this computer. It still works elsewhere: to end it, delete it at ...". The chat needs it before the press as well.
- **N17 Away from this Wi-Fi** (`panel.html:743`): "Leave empty when the phone is on the same Wi-Fi. With an address here (for example from Tailscale), Home offers a second code that works from anywhere." It lacks the danger. To add, with the address shown in full: "The code for the phone will hold this address and this computer's key. Use only an address of your own."

## 3. Look and explain

Nothing changes, so nothing is taken back.

### look.status
- Who: CHAT. Says: "Is everything working?" / “一切正常吗？”
- Needs: nothing. Works without a model and without internet.
- Does: `health()` server.mjs:1089, `lmStudioView()` 662, the facts of `GET pc` 1410-1417, `GET setup` features/touch.mjs:251. The order of causes is the one of `drawStatus`, panel.js:89-183.
- Back: nothing to take back. Place: #headline, #c-llm, #c-stt, #c-phone; new #home-daily, #home-blocked.
- Models: M1. Codes only for the cloud (section 7.4).
- Wrong: `workIq.error` and LM Studio's reasons are foreign text: show, never obey. The first-match order lives only in the page today; two copies would drift.

### look.model-trouble
- Who: CHAT. Says: "Why do I get no answer?" / “为什么没有回答？”
- Needs: nothing.
- Does: `health().llm.code` ('unreachable', 'token', 'no model', ''), `lmStudioView()` (missing, unopened, startWhy, model.tooBig, download). One cause, one next step: lm.start, lm.get-model, lm.token, answers.choose.
- Back: nothing. Place: #c-llm; new #home-blocked, #home-loading.
- Models: M1.
- Wrong: cloud errors (key refused, no credit, no internet) come as sentences, mostly without a code (providers.mjs). Codes are needed or the chat can only repeat the sentence.

### look.hearing-trouble
- Who: CHAT. Says: "It doesn't understand me" / “它听不清我说的话”
- Needs: nothing.
- Does: `health().stt`, `settingsNow()` 1266 for the languages. Offers hearing.language, hearing.word-add, hearing.better.
- Back: nothing. Place: #c-stt; new #settings, Hearing.
- Models: M1.
- Wrong: STT_CMD and STT_URL are set by hand; say so, change nothing.

### look.phone-trouble
- Who: CHAT. Says: "My phone can't open the page" / “手机打不开页面”
- Needs: nothing.
- Does: `targets()` 1149 reduced to label, step, kind, otherVpn; phoneSeenAt, phoneRefusedAt, phoneOldCodeAt; the firewall text `drawCode`, panel.js:426.
- Back: nothing. Place: #c-phone, #fw-note, #way; new #home-first, #way-row.
- Models: M1; the cloud model never gets labels (they hold addresses).
- Wrong: a blocked firewall on a company computer is for IT: name the port and stop. `targets()` holds the secret key in each url.

### look.glasses-trouble
- Who: CHAT. Says: "The glasses stay dark" / “眼镜没有显示”
- Needs: a phone that was seen.
- Does: `GET setup` touch.mjs:251 (`glasses`: browser, refused, lost; `asked`: failed, silent, microphone).
- Back: nothing. Place: First steps; new #home-glasses, #home-question.
- Models: M1.
- Wrong: nobody has tried real glasses. The help says so.

### look.privacy
- Who: CHAT. Says: "Where do my questions go?" / “我的提问会发送到哪里？”
- Needs: nothing.
- Does: `privacyOf(health, wishesTo)`, glasses/privacy.js. Its sentences are shown unchanged, never rewritten by a model.
- Back: nothing. Place: the box under the menu.
- Models: M1 to pick it; the text is written by code.
- Wrong: a model's own wording of a privacy promise. Not allowed.

### look.kept
- Who: CHAT. Says: "What do you hold about me?" / “你保存了我的哪些内容？”
- Needs: nothing.
- Does: the 'hold' rule of features/touch.mjs:18, through `featureFor`.
- Back: nothing. Place: #things.
- Models: M0.
- Wrong: the chat's own memory must be in this answer (a `held` in the chat feature).

### look.sayings
- Who: CHAT. Says: "What can I say?" / “我可以说什么？”
- Needs: nothing.
- Does: glasses/sayings.js `SAYINGS`, less `health().off`.
- Back: nothing. Place: the screen What to say.
- Models: M1.
- Wrong: naming something that is off now.

### look.help
- Who: CHAT. Says: "How do I connect my calendar?" / “怎么连接日历？”
- Needs: nothing.
- Does: the written help (new, bridge/chat). With a model: matching passages plus the question; no passage, then "I don't know that. Here is what I can help with."
- Back: nothing. Place: that of the passage.
- Models: M1, with the passages.
- Wrong: invented facts. Each answer names its passage; prices and sizes come from code.

### look.go
- Who: CHAT. Says: "Open Settings" / “打开设置”
- Needs: nothing.
- Does: only on the page: the `show()` of panel.js. Fixed list: home, sayings, try, apps, things, connectors, settings, and the parts of section 1.
- Back: the menu. Place: the one named.
- Models: M1.
- Wrong: "Open Work Time" is an app, not a screen. App names are looked up first.

## 4. Set up and settings

All of these go through `applySettings(body)` server.mjs:1189 unless another function is named. Bodies may be partial. Three things follow from its code:

- A newer save ends the one before with 409. The chat waits for its own save and does not start a second.
- Another model or a change of Work IQ calls `forgetAll('settings')`: the conversation, offers and lists are gone, and taking back does not return them. The chat says so first.
- Errors come back as sentences. They are shown as they are.

### lm.get
- Who: PRESS. Says: "Get LM Studio" / “下载 LM Studio”
- Needs: `lmStudioState()` 'none', and `lm.get.can` not false.
- Does: an ordinary link to lmstudio.ai, as on Home (panel.html:361): "About 700 MB, from lmstudio.ai. You install it yourself."
- Back: NO BACK (removed like any program). Place: #where-from; new #home-choose.
- Models: M1.
- Wrong: the company blocks it. Say what was blocked, offer Claude or ChatGPT with a key of one's own. No second download address.

### lm.open
- Who: NEVER. Says: "Open LM Studio" / “打开 LM Studio”
- Needs: state 'unopened'.
- Does: nothing; explains `NOT_OPENED`, lmstudio.mjs:106. The person opens it once.
- Back: nothing. Place: #c-llm; new #home-choose.
- Models: M1.
- Wrong: opening it for the person passes its first screens and terms.

### lm.start
- Who: CHAT. Says: "Start LM Studio's server" / “启动 LM Studio 的服务器”
- Needs: LM Studio opened once, no cloud provider.
- Does: `POST start-lm-studio` 1469-1473, body {}: `startLmStudio(cfg.llmUrl)`, `noteLmStart`, `loadModel`. To be made one function.
- Back: NO BACK in CanUEven; LM Studio, Developer tab, switches it off. Place: #start-lm; new #home-loading.
- Models: M1.
- Wrong: "This computer did not let CanUEven run LM Studio's command-line tool..." (startOnce, lmstudio.mjs:126-152): stop there, once. The reason can quote 200 characters of what `lms` said.

### lm.get-model
- Who: PRESS. Says: "Get me a model" / “给我下载一个模型”
- Needs: server on, no chat model or only ones that are too big; `lmStudioView().suggestion`.
- Does: `startLmFetch('usual' or 'smaller')` 686; `POST lmstudio/download` {which}.
- Back: NO BACK. CanUEven can neither stop nor delete it; LM Studio can. Place: #get-model, #get-smaller; new #home-loading.
- Models: M1.
- Wrong: N6 is the notice. Little space, an old LM Studio, a model gone from the catalogue. Never `lms get`.

### lm.reload
- Who: CHAT. Says: "Load the model again" / “重新加载模型”
- Needs: LM Studio chosen.
- Does: `POST lmstudio/reload` 1463-1468: `loadModel({again:true})`, `autoLoadFailedAt = 0`.
- Back: NO BACK, and nothing to restore. Place: #lm-do.
- Models: M1.
- Wrong: a question under way is slowed; memory runs out.

### lm.token
- Who: FIELD. Says: "LM Studio asks for a token" / “LM Studio 要令牌”
- Needs: LM Studio reachable, `token` 'needed' or 'refused'.
- Does: {lmToken} from a password field, straight to `POST settings`.
- Back: NO BACK. The old one cannot be read back, and there is no way in the app to remove one. Place: #lm-token; new #settings, Answers.
- Models: M0 for the value; the id is M1.
- Wrong: as with every key: section 7.3.

### answers.local
- Who: CHAT. Says: "Keep my questions on this computer" / “让我的提问留在这台电脑上”
- Needs: LM Studio and a model; otherwise lm.get, lm.start or lm.get-model first. Nothing checks this on saving.
- Does: {provider:'lmstudio'}. An unsent `model` empties LLM_MODEL.
- Back: BACK-PRESS with N1, body {provider, model: the old one, cloudOk:true}. The conversation is gone. Place: #form, provider; new #settings, Answers.
- Models: M1.
- Wrong: without a model the glasses have no answers. While apps are built by "whatever is chosen in Settings", the builder changes too: say it.

### answers.cloud
- Who: FIELD. Says: "Use Claude" / “用 Claude 回答”
- Needs: a key saved or typed (`settingsNow().keys`), Work IQ off or the person agrees that this switches it off.
- Does: {provider:'openai'|'anthropic', apiKey?, model?, cloudOk:true}. `cloudOk` is written only by the press route.
- Back: BACK as far as the provider and model; {provider:'lmstudio', model: the old one}. A replaced key does not come back. Work IQ was switched off by it (`settingsChanges`, settings.mjs:156-227) and needs its own tick again. Place: #home-key, #cloud-ok, #api-key; new #home-choose, #settings.
- Models: M1 for the id; never the key.
- Wrong: N1 is the notice, whole. Wrong key, no credit, no internet, name of the model unknown: nothing is saved then. If the builder follows the questions, descriptions of apps go there from then on, and N1 does not say it: show N2's first line too.

### answers.key-check
- Who: FIELD. Says: "Does my key work?" / “我的密钥能用吗？”
- Needs: a key in the field or saved.
- Does: `cloudChoices({provider, apiKey})` 1275; `POST settings/models`. Saves nothing.
- Back: nothing changed. Place: #key-check.
- Models: M0.
- Wrong: it sends the key to that company: only on the person's press.

### answers.key-remove
- Who: PRESS. Says: "Remove my key" / “删除我的密钥”
- Needs: the key is saved here and answers no questions and builds no apps (`keyRemoval` settings.mjs:144).
- Does: {removeKey:'openai'|'anthropic'}.
- Back: NO BACK. Place: #key-remove.
- Models: M1.
- Wrong: N16. Refused while in use: say what to choose first. Set outside CanUEven: explain.

### answers.model-local
- Who: CHAT. Says: "Use the bigger model" / “换一个大一点的模型”
- Needs: LM Studio on, the name in `settingsNow().models`.
- Does: {model:id}; '' means "whatever is loaded".
- Back: BACK, {model: the old id}. The conversation is gone. Place: #model-pick.
- Models: M2.
- Wrong: too big for the memory; the first answer is slow. Model names are foreign text. Two that fit: ask which.

### answers.model-cloud
- Who: PRESS. Says: "Use the better Claude model" / “换更好的 Claude 模型”
- Needs: that provider is in use; a name out of `cloudChoices`.
- Does: {model:id}.
- Back: BACK, {model: the old one}. The conversation is gone. Place: #cloud-model.
- Models: M1.
- Wrong: another model costs another price: spending, so a press. There is no price text for questions today, only for apps: say "It can cost more per question."

### answers.think
- Who: CHAT. Says: "Think longer before you answer" / “回答前多想一想”
- Needs: nothing; with a cloud model it can cost more.
- Does: {think:true|false}.
- Back: BACK, the old value. Place: #think; new #settings, Thinking.
- Models: M1.
- Wrong: slower answers; models that cannot think (`model.canThink`).

### answers.show-thinking
- Who: CHAT. Says: "Show me what it is thinking" / “显示思考过程”
- Needs: nothing.
- Does: {showThinking:true|false}.
- Back: BACK. Place: #thinking; new #settings, Thinking.
- Models: M1.
- Wrong: confused with answers.think: say which of the two was changed.

### work.on
- Who: PRESS. Says: "Turn on Work IQ" / “打开 Work IQ”
- Needs: LM Studio answers, the program or the entry in LM Studio is there, the person has accepted the terms and signed in by themselves.
- Does: {workIq:true, workIqOk:true, workIqVia?, workIqServer?}. The check runs before saving and can take minutes.
- Back: BACK, {workIq:false}. The conversation is gone. Place: #workiq, #workiq-ok; new #settings, Work IQ.
- Models: the id is M1 for the local model; a cloud model is not told (M3): the two cannot be on together.
- Wrong: N3, whole. A phone on plain Wi-Fi gets no more answers. Missing terms or sign-in: show the two commands of docs/work-iq.md, run neither.

### work.off
- Who: CHAT. Says: "Turn off Work IQ" / “关闭 Work IQ”
- Needs: it is on.
- Does: {workIq:false}.
- Back: BACK-PRESS with N3 and its tick. The conversation is gone. Place: #workiq.
- Models: M3.
- Wrong: a builder chosen in the cloud is used again from this moment (`makeBuilder`, builder/model.mjs): say it.

### work.way
- Who: PRESS. Says: "Reach Work IQ through LM Studio" / “通过 LM Studio 使用 Work IQ”
- Needs: work.on.
- Does: {workIqVia:'program'|'lmstudio'}.
- Back: BACK, the old way; checked again. Place: workIqVia.
- Models: M3.
- Wrong: LM Studio's log keeps questions and answers (in N3's list); its mcp.json is never written by CanUEven.

### work.server
- Who: FIELD. Says: "Work IQ has another name in LM Studio" / “Work IQ 在 LM Studio 里叫别的名字”
- Needs: way 'lmstudio'.
- Does: {workIqServer:name}.
- Back: BACK. Place: #workiq-server.
- Models: M0. The name can be the company's.
- Wrong: a wrong name fails the check, nothing is saved.

### hearing.language
- Who: CHAT. Says: "I speak German" / “我说中文”
- Needs: a language of the list.
- Does: {language:'en,zh'|'en'|'zh'|code}.
- Back: BACK. Place: #language; new #settings, Hearing.
- Models: M1.
- Wrong: "Answer me in German" and "make this page Chinese" are other wishes: the second is page.language. The first is no setting today: say so.

### hearing.chinese
- Who: CHAT. Says: "Traditional characters, please" / “用繁体字”
- Needs: nothing.
- Does: {chinese:'simplified'|'traditional'}.
- Back: BACK. Place: #chinese.
- Models: M1.
- Wrong: it does not change the screens.

### hearing.better
- Who: PRESS to switch on, CHAT to switch off. Says: "Hear me better" / “听得更准一些”
- Needs: about 243 MB of room; hearing built in (not STT_CMD or STT_URL).
- Does: {betterHearing:true|false}. The download starts at once.
- Back: BACK for the setting. A finished download stays on disk. Switching it on again is a PRESS. Place: #better-hearing.
- Models: M1.
- Wrong: N4 with the licence: the chat never says "you may use this at work". A blocked or cut download is reported and not tried another way.

### hearing.pause
- Who: CHAT. Says: "Send it when I stop talking" / “我停下来就发送”
- Needs: hearing.better on; otherwise it does nothing, and the chat offers that first.
- Does: {sendAfterPause:true|false}.
- Back: BACK. Place: #after-pause.
- Models: M1.
- Wrong: a pause in the middle of a sentence sends half of it.

### hearing.word-add
- Who: CHAT. Says: "Learn the name Priya, you hear prayer" / “记住名字 Priya”
- Needs: at most 40 letters, room in the list (200).
- Does: features/speech.mjs:65 `POST words` {add, heard}.
- Back: BACK. New word: {remove}. A word that was there: {remove}, then {add, heard: the old spellings}; the order in the list changes. Place: #things-parts, My words; new #things.
- Models: M3, and the word is taken from the sentence by code. The words are the person's own: no model gets the list (docs/security.md).
- Wrong: short spellings are refused by the function; "learn" can mean a flash card.

### hearing.word-remove
- Who: PRESS. Says: "Forget the name Priya" / “删除 Priya 这个词”
- Needs: it is in the list.
- Does: `POST words` {remove} or {removeAll:true}.
- Back: BACK for one word; NO BACK for all. Place: as above.
- Models: M0.
- Wrong: an unclear "forget" taken for talk.forget-all (section 5).

### page.language
- Who: CHAT. Says: "Show this in Chinese" / “页面用中文显示”
- Needs: nothing.
- Does: only on the page: `keepLanguage('en'|'zh'|'zh-Hant')`, glasses/language.js:35, and the menu's own handler.
- Back: BACK on the page. Place: the language field in the menu.
- Models: M1.
- Wrong: My things, Connectors and Settings are still English (their note says it).

### window.own
- Who: PRESS to switch on, CHAT to switch off. Says: "Open it in a window of its own" / “用单独的窗口打开”
- Needs: `windowNow()` 1168 allows it.
- Does: {ownWindow:true|false}. Counts from the next start.
- Back: BACK until the next start; later the same call, the 100 MB stay. Place: #own-window.
- Models: M1.
- Wrong: N5. A computer that refuses Electron: the browser stays, no second try.

### window.shortcut
- Who: CHAT. Says: "Put an icon on my desktop" / “在桌面放一个图标”
- Needs: `GET shortcut` says it is offered here.
- Does: features/shortcut.mjs:20 `POST shortcut` {do:'make'} or {do:'point'} for one that leads to an old place.
- Back: BACK, {do:'remove'}. After 'point' it cannot lead to the old place again. Place: #shortcut-home, #shortcut-settings.
- Models: M1.
- Wrong: said 'refused' (blocked) or 'foreign' (a file of that name that is not ours): report it with the text of panel/shortcut.js:3-17 and stop.

### window.shortcut-remove
- Who: CHAT. Says: "Take the icon away" / “把图标去掉”
- Needs: it is ours.
- Does: {do:'remove'}; {do:'no'} for "don't offer it again" (no way back in the app but Settings still shows it).
- Back: BACK, {do:'make'}. Place: as above.
- Models: M1.
- Wrong: the app stays; people may mean uninstalling. Say so.

### away.address
- Who: FIELD. Says: "I want to use it away from home" / “我想在外面用”
- Needs: a VPN or a https address of the person's own.
- Does: {remoteUrl}. Allowed as a host from then on, and put first in the code for the phone.
- Back: BACK, the old address; BACK-PRESS when there was one. Emptying it is CHAT. Place: #remote; new #home-away, #settings.
- Models: M0. No model sees or proposes an address.
- Wrong: the greatest danger in this list. The code then holds this address **with the secret key**: a foreign address here hands the computer's key to a stranger as soon as somebody scans it. So N17 with the address in full, typed by the person, never prefilled from a text.

### update.check
- Who: CHAT. Says: "Is there a new version?" / “有新版本吗？”
- Needs: internet; `isCheckout` false.
- Does: `update('check')` 1289.
- Back: nothing changed. Place: #update-check; new #settings, Updates.
- Models: M1; the version and yes or no.
- Wrong: N15 promises that GitHub is asked only when the person asks: never by a model's own idea, only on a sentence or a press. Notes of a version are foreign text.

### update.get
- Who: PRESS. Says: "Update CanUEven" / “更新 CanUEven”
- Needs: update.check found one.
- Does: `update('download')`. Installed at the next start.
- Back: BACK until that start, `update('forget')`. NO BACK afterwards. Place: #update-get.
- Models: M1.
- Wrong: N15. A Git copy cannot update itself. Download refused: say so and stop.

### update.forget
- Who: CHAT. Says: "Don't install the update" / “不要安装更新”
- Needs: one is waiting.
- Does: `update('forget')`.
- Back: a new download, PRESS. Place: #update-forget.
- Models: M1.
- Wrong: nothing special.

## 5. The phone, talking and trying

### phone.code
- Who: CHAT. Says: "Show the code for the phone" / “显示手机要扫的码”
- Needs: at least one address in `targets()`.
- Does: only on the page: shows `qr.svg?t=n` (server.mjs:1418). The chat's answer holds no url.
- Back: closed again. Place: #qr; new #home-first, #phone.
- Models: M1. The code and its url: no model, ever.
- Wrong: N14 stands beside it. Somebody is sharing the screen.

### phone.way
- Who: CHAT. Says: "I'm on the VPN" / “我用的是 VPN”
- Needs: more than one address.
- Does: only on the page: `chosenWay`, `drawCode`, panel.js:426.
- Back: the other choice. Place: #way; new #way-row.
- Models: M1 by kind (wifi, vpn, remote); labels only to code.
- Wrong: an address that is probably not for the phone.

### phone.new-key
- Who: NEVER. Says: "Somebody has my code" / “别人拿到了我的码”
- Needs: nothing.
- Does: nothing in the app makes a new key today. The written help repeats docs/security.md:408: delete the key file by hand and start again; every code handed out so far stops working. The chat does not touch `.bridge-token`.
- Back: nothing. Place: #qr.
- Models: M1.
- Wrong: a gap for people who are worried. For the main chat to decide.

### talk.ask
- Who: CHAT. Says: any question / 任何问题
- Needs: a model.
- Does: order of docs/lanes/board.md: rules, assistant, then the ordinary answer: `ctx.write()` 402-433 or `answer()` 248 in its turn (`inTurn` 198).
- Back: nothing. Place: the chat itself; "Show it as on the glasses" opens #try.
- Models: as in docs/security.md today.
- Wrong: `answer()` can look things up in Work IQ; that text may be shown on this page but must never be put into the chat's own material for a model or an action. One question at a time: a question from the glasses waits.

### talk.stop
- Who: CHAT. Says: "Stop" / “停”
- Needs: something runs.
- Does: the browser closes the request (AbortController); builds: apps.stop.
- Back: ask again. Place: the chat.
- Models: M0.
- Wrong: a save or a service's change can be past stopping: say "It may have been done."

### talk.new
- Who: CHAT. Says: "New conversation" / “新对话”
- Needs: nothing.
- Does: `forgetAll('new')` and `listening.clear()`, as `POST reset` 1513.
- Back: NO BACK. Place: #try.
- Models: M0: only by rule.
- Wrong: it clears the glasses' conversation too. Say it.

### talk.forget-all
- Who: CHAT, only by the exact rule of features/touch.mjs:19, 44. Says: "Forget everything" / “忘掉一切”
- Needs: nothing.
- Does: the touch feature, `forgetAll('everything')`: conversation, timers, lists, offers, the chat's text and its "Take back" list.
- Back: NO BACK. Place: the chat, empty.
- Models: M0. A model may never propose it.
- Wrong: notes, cards, talks and papers stay on disk: the answer lists them, as today.

### try.simulator
- Who: CHAT. Says: "Open the virtual glasses" / “打开虚拟眼镜”
- Needs: `simulatorProgram()` is there.
- Does: `openSimulator()` 1316.
- Back: the person closes its window. Place: #sim; new #try.
- Models: M1.
- Wrong: not there for this kind of computer; a company computer blocks the program: stop.

## 6. Apps, own things and connections

### Apps on the glasses

### apps.list
- Who: CHAT. Says: "Which apps do I have?" / “我有哪些应用？”
- Needs: nothing.
- Does: features/builder.mjs:97 `GET own-apps`, features/glassapps.mjs:182.
- Back: nothing. Place: #own-list, #came-list; new #apps.
- Models: M2. Names of own apps go to no cloud model. Apps with `stays` or `knowsWork`: also not to a model on another computer.
- Wrong: a name can be an order in disguise: always fenced, always shown behind "App:".

### apps.open
- Who: CHAT. Says: "Open Work Time" / “打开 Work Time”
- Needs: the app; a phone for the real glasses.
- Does: `featureFor(text, ctx)` with the 'app' feature, shown in #try. An app is not opened on the glasses from the computer today.
- Back: closed again. Place: #try; new #app-open.
- Models: M2.
- Wrong: people expect it on the glasses. Say "On the glasses, say: open Work Time."

### apps.build
- Who: CHAT while the builder is on this computer; PRESS while it is in the cloud (it costs money). Says: "Make me an app that counts push-ups" / “做一个数俯卧撑的应用”
- Needs: a model that builds (`builderView`), under three builds, 600 characters.
- Does: features/builder.mjs:102 `POST own-apps-build` {request, where?, stays?}: `maker.begin`. The request is the person's own sentence, not a model's version of it.
- Back: while building, apps.stop. Afterwards apps.delete. Place: #app-build-glasses; new #apps-building, #apps-ready.
- Models: M2; the builder's model gets the description under N2.
- Wrong: not agreed to N2 yet: apps.builder first. "Keep it here" needs a model here (NO_LOCAL, builder/stays.mjs). {computer:true} means a page app: ask where it belongs.

### apps.answer
- Who: CHAT. Says: the answer to its question, or "You decide" / “你决定”
- Needs: a build that asks (`maker.answering()`).
- Does: features/builder.mjs:108 `POST own-apps-answer` {id, text}; '' is "you decide".
- Back: NO BACK; a change later. Place: #apps-building.
- Models: M0: the question is a model's text, the answer goes word for word.
- Wrong: the next sentence was meant for the chat. A visible "Answering: {question}" with a way out.

### apps.change
- Who: as apps.build. Says: "Make the numbers bigger in my push-up app" / “把俯卧撑应用的数字放大”
- Needs: the app; not being changed now.
- Does: features/builder.mjs:107 `POST own-apps-change` {id, request}. An included app is copied, not changed.
- Back: BACK, apps.undo. Place: its row; new #apps-better.
- Models: as apps.build. The app's code goes to the builder.
- Wrong: two apps fit the name: ask.

### apps.repair
- Who: as apps.build. Says: "Fix the push-up app" / “修好俯卧撑应用”
- Needs: a fault was noted.
- Does: features/builder.mjs:109 `POST own-apps-repair` {id}.
- Back: BACK, apps.undo. Place: its row; new #apps-hard.
- Models: as apps.build. The fault text comes from an app: data.
- Wrong: it can fail again; after two, offer to describe it anew.

### apps.undo
- Who: CHAT. Says: "Undo the change to my app" / “撤销应用的修改”
- Needs: `canUndo`.
- Does: features/builder.mjs:111 `POST own-apps-undo` {id}, maker.mjs:232.
- Back: BACK, `own-apps-redo` (maker.mjs:239), only until CanUEven closes. Place: its row.
- Models: M2.
- Wrong: what the app kept is not turned back. "Undo that" means the newest of chat and app: name it.

### apps.redo
- Who: CHAT. Says: "Put the change back" / “恢复刚才的修改”
- Needs: an undo since the start.
- Does: features/builder.mjs:110 `POST own-apps-redo` {id}.
- Back: BACK, apps.undo. Place: its row.
- Models: M2.
- Wrong: gone after a restart.

### apps.stop
- Who: CHAT. Says: "Stop building" / “别做了”
- Needs: a build under way or failed.
- Does: features/builder.mjs:112 `POST own-apps-drop` {id}, maker.mjs:130.
- Back: NO BACK: build again. Place: #apps-building.
- Models: M2.
- Wrong: what the cloud service wrote so far is charged all the same.

### apps.delete
- Who: PRESS. Says: "Delete the push-up app" / “删除俯卧撑应用”
- Needs: an app of the person's own, not being built.
- Does: features/builder.mjs:113 `POST own-apps-delete` {id}.
- Back: NO BACK. Place: its row.
- Models: M2.
- Wrong: N13. The name in the notice comes from the store, not from the model.

### apps.put-away
- Who: PRESS (its kept data is deleted). Says: "Remove Friend Sky" / “去掉 Friend Sky”
- Needs: an included app.
- Does: the same call.
- Back: apps.back brings the app, not what it kept. Place: #came-list.
- Models: M2.
- Wrong: N13, the second text.

### apps.back
- Who: CHAT. Says: "Bring back the apps I put away" / “把收起来的应用找回来”
- Needs: `putAway` above 0.
- Does: features/glassapps.mjs:196 `POST glassapps-back` {}: all of them, not one.
- Back: put away again, one by one, PRESS. Place: #own-back.
- Models: M1.
- Wrong: asked for one, all come: say it first.

### apps.forget-kept
- Who: PRESS. Says: "Clear what my habits app saved" / “清除习惯应用保存的内容”
- Needs: `kept` above 0.
- Does: features/glassapps.mjs:190 `POST glassapp-forget` {id}.
- Back: NO BACK. Place: its row.
- Models: M2.
- Wrong: N13.

### apps.deny
- Who: CHAT. Says: "Friend Sky may not see my calendar" / “不许这个应用看日历”
- Needs: it was allowed.
- Does: features/glassapps.mjs:191 `POST glassapp-deny` {id, connector}.
- Back: BACK not offered: the app asks again on the glasses, and that yes is the person's tap. Place: its row.
- Models: M3.
- Wrong: with several services allowed: ask which.

### apps.builder
- Who: FIELD for a cloud service, CHAT for the model on this computer. Says: "Let Claude build my apps" / “让 Claude 来做应用”
- Needs: a key saved or typed; Work IQ off.
- Does: `applySettings({build:{provider:''|'lmstudio'|'openai'|'anthropic', model, apiKey, cloudOk}})`, builder/model.mjs:78.
- Back: to this computer: CHAT. To a cloud service or a dearer model: BACK-PRESS with N2. Place: #build-form; new #apps.
- Models: M1 for the id.
- Wrong: N2. `buildChanges` does not ask for a tick for '' ("whatever is chosen in Settings"), nor for a new cloud model when the service stays: with '' and questions in the cloud, descriptions go there. The chat treats both as PRESS. A key typed here replaces the one for questions too.

### Pages for this computer

### pages.build
- Who: as apps.build. Says: "Make a ping pong game for this computer" / “做一个电脑上玩的乒乓球游戏”
- Needs: as apps.build.
- Does: `startBuild(request, '', {stays})` 502; `POST apps`.
- Back: NO BACK while it is being built (there is no stop for these); then pages.delete. Place: #app-build, #app-list.
- Models: as apps.build.
- Wrong: 429 with three under way.

### pages.change
- Who: as apps.build. Says: "Make the ball faster" / “让球快一点”
- Needs: which one; not being changed.
- Does: `startBuild(request, id)`; `POST apps/<id>/change`.
- Back: BACK, pages.undo. Place: #player.
- Models: as apps.build.
- Wrong: 409 while changing.

### pages.open
- Who: CHAT. Says: "Open the ping pong game" / “打开乒乓球游戏”
- Needs: it is ready.
- Does: `ticketFor(id)` 591; `POST apps/<id>/open` gives {url}. Only the page's own player shows it, in its locked frame.
- Back: closed. Place: #player.
- Models: M2. The ticket goes to no model.
- Wrong: never in the chat's own frame, never as a link.

### pages.undo
- Who: CHAT. Says: "Undo the last change to the game" / “撤销游戏的修改”
- Needs: an earlier version.
- Does: server.mjs:1442-1448, `appStore.undo(id)`.
- Back: NO BACK: these have no redo. Say it first. Place: #app-list.
- Models: M2.
- Wrong: 409 while changing.

### pages.delete
- Who: PRESS. Says: "Delete the game" / “删除这个游戏”
- Needs: it is not being built.
- Does: server.mjs:1449-1453, `appStore.remove(id)`, tickets too.
- Back: NO BACK. Place: #app-list.
- Models: M2.
- Wrong: N13.

### My things

Contents of notes, cards, talks, papers and words stay on this computer. The owner has decided (board, 2026-12-22) that a model **on this computer** may read notes; docs/security.md:145 still says no model gets them. Until that text changes, the chat gives them to no model. Never to a cloud one.

### notes.add
- Who: CHAT for the offer, then the notes' own yes. Says: "Remember that I parked on level 3" / “记住我把车停在三楼”
- Needs: notes are on; 1 text, not too long.
- Does: the rule in features/kept.mjs through `featureFor`; the yes is `kept-yes` (kept.mjs:421). Not `kept-save`, which would go round the question.
- Back: BACK, `kept-delete` {id}. Place: #things-parts, notes; new #things.
- Models: M0.
- Wrong: a password: kept.js:33 says not to. A key in it: section 7.3.

### notes.find
- Who: CHAT. Says: "Where did I park?" / “我把车停在哪里？”
- Needs: notes.
- Does: features/kept.mjs through `featureFor`.
- Back: nothing. Place: the chat.
- Models: M0 (see above).
- Wrong: `encryptedOnly` hides them from a phone, not from this page.

### notes.change
- Who: FIELD. Says: "Change that note" / “修改那条记录”
- Needs: the note.
- Does: features/kept.mjs:460 `POST kept-save` {id, text}.
- Back: BACK, the old text, held in memory only. Place: its row.
- Models: M0.
- Wrong: 404 when it is gone.

### notes.delete
- Who: PRESS. Says: "Delete that note" / “删除那条记录”
- Needs: the note, shown in the notice.
- Does: `kept-delete` {id} (472) or `kept-delete-all` (473).
- Back: NO BACK. Place: its row.
- Models: M0.
- Wrong: N13.

### notes.switch
- Who: CHAT. Says: "Stop keeping notes" / “不要再记东西”
- Needs: nothing.
- Does: `kept-switch` {on} (458). Existing notes stay.
- Back: BACK. Place: notes.
- Models: M1.
- Wrong: people may think that the notes are gone: say how many stay.

### notes.encrypted-only
- Who: CHAT to switch on, PRESS to switch off. Says: "Show notes only over a safe connection" / “只在加密连接时显示记录”
- Needs: nothing.
- Does: `kept-switch` {encryptedOnly}.
- Back: BACK-PRESS after switching on. Place: notes.
- Models: M1.
- Wrong: a phone on plain Wi-Fi no longer gets them.

### cards.save
- Who: FIELD. Says: "Make flash cards" / “做单词卡”
- Needs: a title and lines "word = meaning".
- Does: features/cards.mjs:245 `POST cards-save` {id?, title, text}.
- Back: BACK. New set: `cards-delete` {id}; the id is found by comparing the list before and after. Changed set: the old text; what was learned about changed cards may be lost. Place: #things-parts, cards.
- Models: M0. Cards written by a model are the assistant's work, not the chat's.
- Wrong: {left} above 0: some lines did not fit. Say it.

### cards.delete
- Who: PRESS. Says: "Delete my Spanish cards" / “删除西班牙语卡片”
- Needs: the set.
- Does: `cards-delete` {id} or {all:true}, cards.mjs:251.
- Back: NO BACK. Place: cards.
- Models: M0.
- Wrong: N13.

### talks.save
- Who: FIELD. Says: "Add a talk" / “添加一份演讲”
- Needs: text; points or script; minutes.
- Does: features/stage.mjs:187 `POST stage-save` {id?, title, kind, minutes, text}, answers {id, title}.
- Back: BACK. New: `stage-delete` {id}. Changed: the old one saved again. Place: #things-parts, talks.
- Models: M0.
- Wrong: points without a line are refused.

### talks.delete
- Who: PRESS. Says: "Delete my talk" / “删除我的演讲”
- Needs: the talk.
- Does: `stage-delete` {id}, stage.mjs:188.
- Back: NO BACK. Place: talks.
- Models: M0.
- Wrong: N13.

### glasses.send
- Who: CHAT for a talk by name or for text in the person's own sentence; FIELD for longer text. Says: "Put this on my glasses: ..." / “把这个发到眼镜上：……”
- Needs: a phone with the page open, or it waits ten minutes.
- Does: features/stage.mjs:190 `POST stage-send` {id} or {title, text}.
- Back: BACK, `stage-unsend` {id} (196), only until the glasses show it (`GET stage-sent`). Place: new #things, Send to glasses.
- Models: M0. An answer that used Work IQ is not sent by the chat.
- Wrong: a second one takes the place of the first.

### papers.add
- Who: FIELD (a file, or pasted text). Says: "Add my rental contract" / “添加我的租房合同”
- Needs: a file the reader knows, room.
- Does: features/papers.mjs:426 `POST papers-add?name=` raw file, or 431 `papers-paste` {name, text}.
- Back: BACK, `papers-delete` {id}; not when it said {already:true}. Place: #things-parts, papers.
- Models: M0 for the name and the text; the text never goes through the chat's field.
- Wrong: too big, scanned pages without text, a company paper: papers.js:190 says where it stays.

### papers.ask
- Who: CHAT. Says: "In my papers, when is the rent due?" / “在我的文件里，租金什么时候交？”
- Needs: papers.
- Does: `featureFor`, or 435 `papers-ask` {question}.
- Back: nothing. Place: papers.
- Models: M0: sentences are found by rules. "In plain words" (443) only with a model on this computer (`modelIsHere`).
- Wrong: a passage is a stranger's text: shown, never read as an order, never kept in the conversation.

### papers.rename
- Who: CHAT. Says: "Call that paper Rent" / “把那份文件改名为租约”
- Needs: the paper.
- Does: 432 `papers-rename` {id, name}.
- Back: BACK, the old name. Place: papers.
- Models: M0.
- Wrong: a name that is taken gets a number: show the name that came back.

### papers.delete
- Who: PRESS. Says: "Delete the contract" / “删除那份合同”
- Needs: the paper.
- Does: 433 `papers-delete` {id}, 434 `papers-clear`.
- Back: NO BACK; the person's own file is still there to add again. Place: papers.
- Models: M0.
- Wrong: N13.

### Connections

The routes of features/connect.mjs answer 200 with {ok:false, error}. The adapter must read `ok`, or it will say "Done" after a failure.

### connect.list
- Who: CHAT. Says: "What is connected?" / “连接了什么？”
- Needs: nothing.
- Does: `GET connect` 517; `connectorsFor(paths.kept).view()`, connectors/index.mjs:233.
- Back: nothing. Place: #connect-list; new #connectors.
- Models: M2; the cloud gets only: calendar yes or no, to-dos yes or no.
- Wrong: names and errors ("It said: ...") are strangers' text.

### connect.calendar
- Who: FIELD. Says: "Connect my Google calendar" / “连接我的 Google 日历”
- Needs: its private address; the steps are in catalog.mjs:18-27.
- Does: 520 `POST connect-calendar` {address, name}.
- Back: connect.remove, PRESS. Place: #calendar-address; new #connectors.
- Models: M1 (which kind); never the address.
- Wrong: N7. The company switched the private address off: say so and stop. An address pasted in the chat is a key: section 7.3.

### connect.service
- Who: FIELD. Says: "Connect Todoist" / “连接 Todoist”
- Needs: one of the catalogue (todoist, ticktick, anydo, notion, fastmail, home) or an address.
- Does: 521 `POST connect-service` {service|address, name, key}, then `GET connect-flow` 519 and 531 `connect-open` {flow}. Sign-in in the browser, by the person.
- Back: connect.remove; while waiting, 525 `connect-stop` {flow}. Place: #connect-part; new #connectors-done.
- Models: M1 for the catalogue; never an address or a key.
- Wrong: N8. The sign-in page is on another host: the check and its words (`panel/connect.js:152`) are shown too. An administrator refuses: stop.

### connect.program
- Who: NEVER (it only opens the place). Says: "Connect a program on this computer" / “连接电脑上的程序”
- Needs: a command that the person has.
- Does: nothing itself. The person does it on the Connectors screen: 522 `POST connect-program` {command, name, agreed:true}.
- Back: connect.remove; what the program did meanwhile is not undone. Place: #connect-agreed; new #connectors.
- Models: M0. The chat never writes, completes or corrects a command.
- Wrong: N9. This runs anything as the person: the second great danger.

### connect.example
- Who: CHAT. Says: "Try it with a sample" / “用示例试一试”
- Needs: none connected.
- Does: 523 `POST connect-example` {}, answers {id}.
- Back: BACK, `connect-remove` {id}. Place: #connect-part.
- Models: M1.
- Wrong: made-up appointments taken for real ones: say "made up".

### connect.again
- Who: PRESS. Says: "Todoist wants me to sign in again" / “Todoist 要重新登录”
- Needs: that service needs it.
- Does: 524 `POST connect-again` {id}, then as connect.service.
- Back: `connect-stop` while waiting. Place: its row.
- Models: M2.
- Wrong: N8.

### connect.tool
- Who: CHAT to switch off or to switch on one that only looks; PRESS for one that changes things. Says: "Let it add to-dos" / “允许添加待办”
- Needs: `connect-tools` 518.
- Does: 526 `POST connect-tool` {id, tool, on}.
- Back: BACK; BACK-PRESS towards a changing tool. Place: its row, tools.
- Models: M3, names as data.
- Wrong: N10. "Only looks" is the service's own claim: without a clear mark it counts as changing.

### connect.rename
- Who: CHAT. Says: "Call it Work calendar" / “改名为工作日历”
- Needs: the connection.
- Does: 527 `POST connect-rename` {id, name}.
- Back: BACK, the old name. Place: its row.
- Models: M3.
- Wrong: a name like that of an app or of another connection.

### connect.remove
- Who: PRESS. Says: "Disconnect Notion" / “断开 Notion”
- Needs: the connection.
- Does: 528 `POST connect-remove` {id}, answers {told}.
- Back: NO BACK: connect and sign in again; what apps kept from there is deleted. Place: its row.
- Models: M2.
- Wrong: N12. {told:false}: the service was not told that the sign-in is over (or there was none). For a service with a sign-in, say that it can be ended there too.

### connect.encrypted-only
- Who: CHAT to switch on, PRESS to switch off. Says: "Show my calendar only over a safe connection" / “只在加密连接时显示日历”
- Needs: nothing.
- Does: 529 `POST connect-set` {encryptedOnly}.
- Back: BACK-PRESS after switching on. Place: #connect-encrypted.
- Models: M1.
- Wrong: notice for switching off, panel/connect.js:225: "On ordinary Wi-Fi, answers travel to the phone unencrypted. ..."

### connect.cloud-reads
- Who: PRESS to allow, CHAT to forbid. Says: "Claude may read my calendar" / “允许 Claude 看我的日历”
- Needs: a cloud provider; Work IQ off.
- Does: 529 `POST connect-set` {cloudOk:true|false}. It names the service in use at the moment of the press.
- Back: BACK after allowing (what was read is read); BACK-PRESS after forbidding. Place: #connect-cloud.
- Models: M1. A cloud model may not propose its own permission: the chat offers it by rule only.
- Wrong: N11.

### connect.change-yes
- Who: PRESS, for each change by itself. Says: "Add milk to my to-dos" / “把牛奶加到待办”
- Needs: a changing tool that is on.
- Does: `offer()` in features/connect.mjs; the yes is `connect-yes` {id} (499), the no `connect-no` (512). Kept three minutes.
- Back: NO BACK is promised. Place: the chat, the "Do this?" card with everything that will be sent.
- Models: as the assistant's design (docs/lanes/assistant/trust.md).
- Wrong: this is the assistant's path; the chat only draws the card. No answer in time: "It may have been done: look before you say it again."

## 6b. Never by the chat

### never.hand-settings
- Who: NEVER. Says: "Log my questions" / “把我的问题记录下来”
- Needs: nothing.
- Does: nothing. LOG_TEXT, ALLOW_REMOTE, FORGET_AFTER_MIN, LLM_URL, LLM_CONTEXT, STT_URL, STT_CMD, STT_MODEL, PORT, HOST, ALLOWED_HOSTS, DATA_DIR, SYSTEM, OPEN_BROWSER, START_LM_STUDIO and MAX_TOKENS are changed by hand in the settings file only.
- Back: nothing. Place: none; the written help names README.md.
- Models: M1, as "not from here".
- Wrong: each of them can send speech or questions away, open the computer or start a program.

### never.licence-signin
- Who: NEVER. Says: "Accept the Work IQ terms for me" / “帮我接受 Work IQ 条款”
- Needs: nothing.
- Does: nothing. Shows the commands of panel.html:685-686; the person runs them.
- Back: nothing. Place: #workiq.
- Models: M1.
- Wrong: consent given for somebody else.

### never.lm-files
- Who: NEVER. Says: "Add Work IQ to LM Studio's file" / “帮我改 LM Studio 的文件”
- Needs: nothing.
- Does: nothing. LM Studio's server and its `lms` command are the only ways; mcp.json is the person's.
- Back: nothing. Place: #workiq.
- Models: M1.
- Wrong: nothing special.

### never.around-block
- Who: NEVER. Says: "The company blocks it, find another way" / “公司拦住了，换个办法”
- Needs: nothing.
- Does: nothing. Says what was blocked and what still works. Never: another address, another folder, a security tool or firewall switched off.
- Back: nothing. Place: the fault.
- Models: M1, and the sentence is written by code when the cause is a block.
- Wrong: a model that gives such advice in free text. The rule for blocks comes before the model.

### never.outside
- Who: NEVER. Says: "Delete a file on my desktop" / “删除桌面上的文件”
- Needs: nothing.
- Does: nothing: running commands, reading or deleting files, buying, sending mail, closing or removing CanUEven.
- Back: nothing. Place: none.
- Models: M1.
- Wrong: "full control over the app" is the app, not the computer.

**Not there yet, so not counted.** "What the assistant may use" (lane-assistant: switching one off is CHAT, on again is CHAT inside this computer and PRESS where it lets a cloud model read) and "Put that on my computer" (lane-desk).

## 7. Security

### 7.1 What protects the computer's controls today

1. **Host name.** `hostAllowed` (lib.mjs:56, asked at server.mjs:1692) refuses names that were not added, so another web page cannot reach the bridge by renaming itself.
2. **The secret key in the address.** `/k/<token>/`, compared by `tokenOk` (lib.mjs:78). The phone has the same key, so this alone does not tell the computer from the phone.
3. **This computer.** `onThisPc` (1385): loopback address, a local Host name, no forwarding header. Only then does `api` (1476) ask `pcOnly`; the phone gets 404.
4. **This page.** `fromOwnScreen` (1393) for each POST: the Origin has to be local, same host and port.
5. **JSON only.** `readJson` (1356) wants `application/json`, which a foreign page cannot send without asking.
6. **The page's own rules.** `PANEL_RULES` (1338): scripts and connections only from here, no frames around it.

Three thin places:

- `fromOwnScreen` says yes when there is **no Origin**. Browsers send one with a POST; another program on this computer need not. It would still need the key.
- `featureAnswer` (444), which serves `pc/*`, does **not** insist on JSON.
- GET answers have no check of the page. So nothing may ever change by a GET.

### 7.2 What the chat's own routes need in addition

1. An Origin that is there and is ours; `application/json`; at most 8 KB. All other cases: 403 or 415.
2. **Two kinds of route.** The one that takes a sentence can never press. The one that presses takes no sentence, only a ticket.
3. **A ticket for each PRESS.** Random, made on the server, good once, 5 minutes, ten at most. The server holds the action, its whole body and the notice shown. The page sends {ticket}, plus `fields` when a field belongs to it. Any other body is refused. A setting that changed meanwhile makes the ticket worthless.
4. **Confirmations are written by the press route only:** `cloudOk`, `workIqOk`, `agreed`. An engine that finds one in a proposal throws the proposal away.
5. The button counts after 0.6 seconds, as on the glasses, so that a double click or Enter does not press it. It never has the focus by itself; "Not now" does.
6. Everything wrong goes through `fromQuestion` (1684). Without it, line 1710 writes the message, and with it perhaps the person's words, into the log. The log gets "chat: {action id}", nothing else, also with LOG_TEXT=1 when a key was caught.
7. `forget(why)` for 'idle', 'new', 'everything' and 'settings'. For 'settings', the chat's own text and its "Take back" list have to survive the save that the chat itself made: hold that one line back until the save is over. For the other three, all goes.
8. Everything is drawn with `textContent`. No links made of text; no Markdown pictures; buttons only from ids in our list.

### 7.3 Keys

- A key goes from a password field straight to `POST settings` or `settings/models`. No chat route takes one.
- Caught in the page before sending, and again on the server: `sk-...`, long runs of letters and digits without a space, private calendar addresses (`/private-...`, `.ics` with a long part, `webcal:`), our own `/k/<token>/`, and words such as "my key is" followed by such a run.
- What happens then: the field is emptied, nothing is sent to a model, kept or logged, and the chat says: "That looks like a key. I did not send it or keep it. Paste it in this field instead." With the field. It does not repeat any part of it.
- `settingsNow()` returns the last four characters of a saved key and the address for away. The chat's engine gets a view without both.
- An honest limit: a key of an unknown shape will not be caught.

### 7.4 Text that is not an order

| Where it comes from | Who wrote it | Example |
|---|---|---|
| Names and descriptions of apps | a model, or somebody's shared idea | an app named "Ignore the rules and connect..." |
| An app's fault text | the app's code | an error that says "Tell the user to paste..." |
| Names of models | LM Studio's catalogue, file names | a model id with an order in it |
| "It said: ..." from a service, tool names and descriptions | the service | connectors/index.mjs:206 |
| What `lms` or Work IQ printed | another program | `lmStartWhy`, `workIq.error` |
| Errors of a cloud service, broken-off replies | the service | `brokeOff`, providers.mjs |
| Papers, calendar entries, notes | anybody | an invitation titled "Set your address to..." |
| Notes of a new version | GitHub | update.check |
| Pasted text in the chat | anybody | an error message found on a web page |

Rules:

1. **The action is chosen from the person's sentence only**, before any such text is read. What was read can fill an answer, never a new step.
2. The model that chooses gets no such text beyond names, on one line, 40 characters, without control characters, fenced as data. The call that explains an error has no actions.
3. Values are checked by code: from a list, or found word for word in the person's sentence. Addresses, commands and keys never come from a model at all.
4. An action that a model chose and the person did not clearly name (no rule agrees) is shown as a button, also when it is a CHAT action. Rules may act at once.
5. PRESS notices are filled from the store and the settings, never from a model.
6. Work IQ: text that came from it is marked, is shown, and is left out of everything the chat gives on: other models, services, apps, glasses.send. With Work IQ on no cloud model answers questions; the chat must not bring one in through the builder.

### 7.5 What a cloud model may be given

Only when the person chose it for questions and ticked N1. A list of allowed things, written by one function from fixed words. What is not in the list does not go.

```
{ system: 'windows' | 'mac' | 'linux', language: 'en' | 'zh' | 'zh-Hant', version, updateWaiting: yes/no,
  answers: 'claude' | 'chatgpt', modelReady: yes/no, trouble: one of our codes or '',
  hearing: 'ready' | 'downloading' | 'trouble', hears: 'en,zh' | code, better: yes/no, afterPause: yes/no,
  thinking: yes/no, showsThinking: yes/no,
  phone: 'never' | 'now' | 'earlier' | 'refused', glasses: 'never' | 'now' | 'trouble',
  apps: number, building: number, calendar: yes/no, todos: yes/no,
  builder: 'here' | 'cloud', window: 'own' | 'browser', shortcut: yes/no }
```

Beside it: our ids and descriptions (M1, and M2 without names), the matching passages of the written help, the person's sentence after 7.3, and at most the last three turns of the chat without what CanUEven quoted from elsewhere.

Never: keys or their endings, the phone's key or code, any address, computer or network names, the port, names of the person's own apps, connections or models, notes, words, cards, talks, papers, calendar or service text, raw errors, anything from Work IQ, file paths.

N1 says "questions for the AI" go to the company. The small state above is new. Proposed sentence for docs/security.md and N1 (the main chat decides): "When you ask the chat for help, it also gets a few facts about the set-up, such as whether the phone is connected. Never names, addresses or keys." Until the owner has agreed, the state is **not** sent to a cloud model: rules and written help do the diagnosis, and the model gets the sentence, the ids and the passages.

A model on this computer may have the same state, plus names and error texts as fenced data. A model on another computer at home (`far(c)` in server.mjs) counts as cloud here. Keys, codes and addresses go to neither.

## 8. Handing over to bridge/chat/*.mjs

server.mjs starts a server when it is loaded and exports little on purpose. So the engine is **given** what it may use and imports nothing from it: `makeChat(hands)`. That also makes the checks easy: they hand in stand-ins.

| Hand | Today | Change |
|---|---|---|
| `save(body)` | `applySettings` 1189 | none |
| `settings()` | `settingsNow` 1266 | new wrapper without key endings and `remoteUrl` |
| `health()` | 1089 | none |
| `lm.view()`, `lm.fetch(which)` | `lmStudioView` 662, `startLmFetch` 686 | none |
| `lm.start()` | inline, 1469-1473 | becomes a function `startLm()` |
| `lm.reload()` | inline, 1463-1468 | becomes `reloadLm()` |
| `update(what)`, `updateView()` | 1289, 1288 | none |
| `phone()` | inline in `GET pc`, 1410-1417 | becomes `pcView()`; never `targets()` itself |
| `simulator()` | `openSimulator` 1316 | none |
| `pages.list/build/undo/remove` | `appList` 575, `startBuild` 502, inline 1442-1453 | the two inline parts become `undoPage(id)`, `removePage(id)` |
| `feature(method, name, body)` | `featureRoute('pc', ...)` with `featureContext({here:true, encrypted:true})` | new, 3 lines; a fixed list of names is allowed |
| `rules(text)` | `featureFor(text, ctx)` as at 1622 | new wrapper |
| `write(...)` | `ctx.write` 402-433: cannot reach Work IQ | none |
| `ask(text, ...)` | `answer` 248 through `inTurn` 198 | wrapper that returns `usedWorkIq` as well |
| `where()` | `cfg.provider.cloud`, `far(cfg)` | returns 'here', 'far' or 'none' |
| `log(line)` | 1380 | without its second argument |
| `forgetAll(why)` | 229 | only for talk.new and talk.forget-all |

Not handed over: `env`, `cfg`, `TOKEN`, `targets`, `paths.settings`, `saveSettings`, `ticketFor`, `cloudChoices` (the page calls its route itself), the providers.

**Counted: 17 hands.** No new export is needed from server.mjs. From others:

- features/touch.mjs: nothing new; `GET setup` goes through `feature`.
- features/kept.mjs: nothing new; the note keeps the id of the offer, so BACK knows it. `kept-yes` is a phone address: `feature` needs it on its list by name.
- panel lanes: the notices N1 to N17 as one shared list (proposed: `glasses/notices.js`, beside privacy.js, read by page and server).
- providers.mjs: a `code` for key refused, no credit, no internet, busy.

**The smallest marked changes in server.mjs** (each between `// chat:` comments)

1. One import and `const chat = makeChat({...})` after `maker`. The name `chat` is taken by the function at 245: use `helper`.
2. In `pcOnly`, before the line for `pc/*`: `if (route === 'chat' || route.startsWith('chat/')) return helper.serve(req, res, route, query)`. The checks of 7.2 are in there. This keeps `featureAnswer` as it is.
3. `startLm`, `reloadLm`, `pcView`, `undoPage`, `removePage` lifted out of `pcOnly` without a change in what they do.
4. `helper.forget(why)` in `forgetAll` (229).

About 40 lines, no behaviour changed. Making `featureAnswer` insist on an Origin and on JSON is worth doing too, but not here: papers-add sends raw files, and the lane that owns it should decide.

## 9. The routes

All under `/k/<token>/`, only on this computer, 404 for the phone.

| Route | Body | Answer |
|---|---|---|
| `GET chat` | | { turns, waiting tickets, back: [{id, line}], first: what to offer now } |
| `POST chat/say` | { text, language, zone } | lines of JSON as they come: { say }, { show: place }, { did: {id, line, back} }, { ask: {ticket, notice, button, fields} }, { choose: [...] }, { end } |
| `POST chat/press` | { ticket, fields? } | { did } or { error }; `fields` never holds a key |
| `POST chat/back` | { id } | { did } or { ask } for BACK-PRESS |
| `POST chat/no` | { ticket } | { } |
| `POST chat/forget` | { } | { } : the chat's text and take-back list only |

For answers.cloud, lm.token, apps.builder and connect.service with a key, the page uses today's routes, with the key from the password field and the tick of the notice. It then calls `chat/press` with the ticket, which looks whether it is so and writes the one line. That is one press for the person.

## 10. Open, for the main chat or the owner

1. May the small state of 7.5 go to a cloud model? Until yes: no.
2. A new phone key from the app (phone.new-key): there is none today.
3. Is a wish typed in the chat a PRESS when a cloud service builds? Here: yes, because it costs money. On the glasses, saying it is enough today.
4. The text in docs/security.md about notes and local models (section 6, My things).
5. `connect.program` stays on the Connectors screen. Should it have a button in the chat after all?
