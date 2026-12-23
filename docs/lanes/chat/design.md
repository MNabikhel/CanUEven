# The chat: what was decided, and the contract

The drawing is `index.html` (open it in a browser; `?zh`, `?dark`; the states are listed below).
What each order does today is in `actions.md`, what people get stuck on in `troubles.md`.
Where those two differ from this file, this file holds.

## 1. The decision

1. **One line at the foot of every screen of the computer's page.** One field, one button. It is the only place to type a wish.
2. **An order goes to its place.** The screen opens, scrolls there and marks the control with a thin upright line. One sentence says what happened, with "Take back".
3. **Every notice, tick, key field and dangerous button exists once, on its own screen.** The chat opens and marks it; the person presses it there. No chat route can press.
4. **It works before there is an AI**: rules, the real state of this computer, one file of written help.
5. **It does not guess.** What is not in the state or the help is answered "I don't know that, and I won't guess."
6. **The screen moves only in answer to a sentence just sent.** News (an app is ready) offers "Open".
7. **Longer talk opens "This conversation"**, in place of the screen. It is forgotten like questions.

"The person's own press on an ordinary button in the chat" is read as: the marked block on the same page, just above the line. A second copy inside the chat would be two buttons for one thing.

### What becomes of the three fields

| Today | Then |
|---|---|
| The app wish on Home, and the field on Apps | gone; say it in the line |
| "Make it my own" on an open app | gone; with the app open, the line changes that app |
| The menu entry Try it, with its question field | gone; an order that opens a tool shows the screen "On the glasses" with the touches and Back |
| The sentences to try | the closed line "What you can say" on Home |
| The simulator | the closed line "Virtual glasses" in Settings |
| The Save bar in Settings | gone: a change by hand is saved at once and gives the same line with "Take back" |

Still with a button of their own in Settings: Use Claude / Use ChatGPT, Hears better (243 MB), Work IQ, the address for away.
**The Save bar is in `docs/lanes/design/spec.md`. The main chat has to agree to this change with the settings lane.**

## 2. The states

| Address | What it shows |
|---|---|
| `#first` | first day, no AI: Choose your AI, three sentences |
| `#phone` | connect: the code, marked |
| `#scan` | the phone does not arrive: the help opened and marked |
| `#empty` | Home at rest, three sentences |
| `#order` | a change with Take back |
| `#may` `#uses` | what the assistant may use: one switched off; the list only shown |
| `#app` `#ready` | an app being built; ready |
| `#tick` | Claude: notice and tick |
| `#key` | a key was pasted |
| `#error` | LM Studio's server is off |
| `#disk` | the model does not fit |
| `#wait` | thinking, with Stop |
| `#long` | This conversation |
| `#can` | what the glasses can do |

**The line, exactly.** Top, small and grey: what was said; right "Earlier" (only when there is something earlier) and "Close". Below, large: at most four lines of answer; right, one button at most: Take back, Open, or one choice. Then the field.
Longer than four lines at this width: the conversation opens by itself. "Close" takes the line away, not the conversation; "Earlier" stays.

**The field.** Empty: grey button "Send". With words: the button is blue and every other blue one turns grey, so there is never more than one. Working: "Stop". Enter sends; Enter while a Chinese input method is composing does not. No sending while one sentence is at work.

**The three sentences** stand above the field on Home only, and only while no line is shown.

**After "Take back"** the line says how it is now, and has no button.

**Focus** goes to the field after a sentence, to the heading after a change of screen by hand, never to a button that presses something. The answer is a polite live region. The mark goes when the person touches the page elsewhere or changes screen.

## 3. The words

Chinese has not been read by a native speaker. Traditional comes from the simplified text with the page's own table.

| English | 中文 |
|---|---|
| What do you need? (Home, My things, Connectors) | 需要什么？ |
| Ask about setting up (no AI yet) | 询问怎么设置 |
| What app do you want? (Apps) | 想要什么应用？ |
| What should be different? (an open app) | 要改什么？ |
| What should change? (Settings) | 想更改什么？ |
| Send / Stop | 发送 / 停止 |
| Take back / Open / Earlier / Close | 撤回 / 打开 / 之前 / 关闭 |
| Thinking... / Stopped. | 正在思考…… / 已停止。 |
| This conversation | 这段对话 |
| CanUEven does not save this. Forget it now | CanUEven 不保存这段对话。立即忘掉 |
| What is LM Studio? / Does anything leave this computer? / This is a company computer | LM Studio 是什么？ / 有内容会离开这台电脑吗？ / 这是公司的电脑 |
| Nothing happens after I scan | 扫描后没有反应 |
| What can my glasses do? / Only listen for Mandarin / Make me a push-up counter | 我的眼镜能做什么？ / 只听普通话 / 帮我做一个俯卧撑计数器 |
| I don't know that, and I won't guess. | 这个我不知道，也不乱猜。 |
| I can help with setting up now. Other questions need an AI first. | 现在可以帮你设置。其他问题要先有 AI。 |
| That was a key. It was not sent or saved. Paste it in the marked field. | 这是一个密钥，没有发送，也没有保存。请粘贴到标出的输入框。 |
| Claude is a cloud service. Read this, then tick it yourself. | Claude 是云服务。请先阅读，再亲自勾选。 |
| {name} is ready. | “{name}”做好了。 |
| It changed since then, so I left it. | 之后又改过，所以没有动。 |
| That did not work. Nothing was changed. | 没有成功，什么都没有改。 |

First-day sentences: the three of LM Studio. While connecting: Nothing happens after I scan, and the last two of LM Studio. Every other sentence is in `chat.js` (table at the top); builder 1 takes the results from there, builder 2 the help.

## 4. THE CONTRACT

### 4.1 Who builds what

| Builder | Files | Tests |
|---|---|---|
| 1, engine | `bridge/chat/index.mjs`, `engine.mjs`, `actions.mjs`, `state.mjs`, `back.mjs`, `assistant.mjs`; the marked lines in `server.mjs` | `test/chat.test.mjs` |
| 2, words | `bridge/chat/understand.mjs`, `help.mjs`, `help.md`; `bridge/panel/caught.js` | `test/chat-words.test.mjs` |
| 3, screen | `bridge/panel/chat.js`, `chat-places.js`, `chat-words.js`, `chat-style.js`; `data-place` marks on the screens | `test/chat-screen.test.mjs` |

Builder 1 uses a stand-in for `understand` and `help`; 3 uses a stand-in server that plays the replies of 4.5. Nobody edits another builder's file.
`actions.mjs` begins with the ids of 4.4, `chat-places.js` with those of 4.6: both lists are fixed here, so both can be typed in on day one.

### 4.2 Server modules

```js
// index.mjs
makeChat(hands) -> { serve(req, res, route, query): Promise<void>, forget(why): void }

// engine.mjs
makeEngine({ hands, understand, help }) -> {
  view(): Chat,                                    // 4.5
  say({ text, language, zone, at }, { signal, onWords }): Promise<Line>,
  act({ action, values, language }): Promise<Line>,      // throws { code:'refused' } unless kind 'chat'
  done({ action, language }): Promise<Line>,
  back({ id, language }): Promise<Line>,
  forget(why): void }

// actions.mjs
ACTIONS: { [id]: { kind: 'chat'|'press'|'show', place, notice?, about: string,
  values?: { [name]: { from: string[] } | { words: true, max: number } },
  can?(state): true | string,                      // a string: the help id that says why not
  run?(hands, values): Promise<{ en, zh, values?, work?, change? }>,   // kind 'chat' only
  holds?(state): boolean } }                       // kind 'press' only: is it so now?
checked(id, values): { id, values } | null         // drops unknown ids, values, and any confirmation

// state.mjs
look(hands): Promise<State>                        // actions.md 7.5, plus company, step, names (local only)
trouble(state): '' | helpId                        // first of: llm, stt, phone, glasses
forCloud(state): object                            // fixed words only; {} until the owner agrees (section 6)

// back.mjs
makeBacks({ now }) -> { hold(change): id, take(id, read): Promise<'done'|'changed'|'gone'>, clear(why): void }
// change = { is: any, read(): Promise<any>, undo(): Promise<void> }

// assistant.mjs
makeAssistant(hands) -> { order(text, at): Promise<Part|null>, undo(id): Promise<boolean> }
// Part = { text, parts, next, back, tool, usedWorkIq }

// understand.mjs   (pure; no hands)
rulesFor(text, state, at): { action, values } | { help: id } | null
pickPrompt({ text, state, actions, passages }): { system, user }
pickFrom(reply, text): { action, values } | { help: id } | { none: true }     // never throws

// help.mjs
load(markdown): Help
find(help, text, state, n = 3): [{ id, score, sure: boolean }]
words(help, id, state, language): { en, zh, place?, do? }

// ../panel/caught.js   (browser and server use the same file)
caught(text): '' | 'anthropic' | 'openai' | 'other'
```

### 4.3 What happens to a sentence

1. `caught(text)`: answer with the key line, place `answers.key`. The sentence is replaced by "A key was pasted" (“粘贴了一个密钥”), and nothing else sees it.
2. `rulesFor`: exact rules for settings, setting up and trouble. A rule may act at once.
3. `assistant.order`: the rules the glasses have, through `hands.rules`. The chat has no rules of its own for timers, notes, calendar and apps.
4. Without a model: `help.find`; the best passage if `sure`, else the "setting up" sentence.
5. With a model: `pickPrompt` with the actions of kind chat and show and three passages. An action the model chose is **offered as a button** (`choose`), never run. A help id gives our own words, not the model's.
6. Otherwise an ordinary answer through `hands.ask`. About CanUEven itself (the sentence names it, LM Studio, the glasses, a setting) there is no free answer: "I don't know that, and I won't guess."

With an app open (`at.app`), a wish with no other rule changes that app. Text that was read (names, errors, service replies) fills an answer; it never chooses a step.

### 4.4 The actions

Ids, needs, what they do and how they are taken back: `actions.md`. The kinds:

- **chat**: every CHAT id there, except `look.help`, which is help and no action. Also `apps.change`, `apps.repair`, `assistant.may {id, on}`.
- **press**: every PRESS and FIELD id. The chat only opens the place.
- **show**: every NEVER id, and `connect.program`. The chat opens the place, or says who can do it.
- Changed: with a cloud service building apps, `apps.build`, `apps.change` and `apps.repair` typed in the chat are **press** (it costs money and sends the wish): the place is `apps.build`, one button, notice N1's builder words.
- Taking back never switches on what needs a press. From Claude to this computer, or Work IQ off: no "Take back".
- No action takes an address, a command, a key, `cloudOk`, `workIqOk` or `agreed`. `checked` throws such a proposal away.

### 4.5 Routes and replies

Only on this computer; the phone gets 404 as for the rest of `pcOnly`. A POST without an `Origin`, or with another one, gets 403; without `application/json` 415; over 8 KB 413. `language` is `en`, `zh` or `zh-Hant`.

| Route | Body | Reply |
|---|---|---|
| `GET chat` | | `Chat` |
| `POST chat/say` | `{text, language, zone, at:{screen, app?}}` | lines of `application/x-ndjson` |
| `POST chat/do` | `{action, values, language}` | `{line}` |
| `POST chat/done` | `{action, language}` | `{line}` |
| `POST chat/back` | `{id, language}` | `{line}` |
| `POST chat/forget` | `{}` | `Chat` |

- `chat/say` sends any number of `{"t":"words","text":"..."}` (the whole text so far) and ends with one `{"t":"line","line":{...}}` or `{"t":"error","error":"..."}`. A second sentence while one is at work: 409. The browser breaking off is Stop: a running question ends, a change already made stays and its line is in `GET chat`.
- `chat/do` is for `choose` buttons and for the controls in Settings. Kind press or show: 403.
- `chat/done` comes after a screen's own button used today's own route. The server checks `holds(state)` itself and writes the line; if it is not so, 409 and no line. It changes nothing.
- Errors: `{"error":"a sentence in the person's language"}`, made with `fromQuestion`. Never a raw error.

```js
Chat = { lines: Line[],            // oldest first, 40 at most
  work: [{ id, kind: 'app'|'model'|'hearing'|'update', name, part: 0..1|null }],
  state: { ai: 'none'|'here'|'far'|'claude'|'chatgpt', company: '', step: 'choose'|'model'|'connect'|'daily'|'trouble' },
  until: number }                  // ms; when it is forgotten; 0: nothing to forget

Line = { id, said, text,           // both plain text; "\n" parts paragraphs; said '' for news
  parts?: [{ from, text, ok }],    // where a gathered answer came from
  show?:  { place, values? },      // open and mark; the screen moves only for the reply to say/do
  press?: { place, notice },       // the same, and the person has to press there; never with back
  back?:  true,                    // POST chat/back {id: line.id}
  open?:  { place },               // news: a button "Open"
  choose?: [{ label, do: { action, values } }],          // 3 at most
  next?:  [Tool],                  // from the assistant: "Do this?", see 4.7
  tool?:  Tool,                    // today's shape: draw it on "On the glasses"
  work?:  { id } }                 // in progress; see Chat.work
```

At most one of `back`, `open`, `choose`, `next`. `press.notice` is an id of `actions.md` section 2 (N1 to N17); the words stay where they are on the screen, the chat sends none.

Examples, also the first test data:

```json
{"t":"line","line":{"id":"l3","said":"Only listen for Mandarin","text":"Questions are heard in Mandarin only.","show":{"place":"hearing.language"},"back":true}}
{"t":"line","line":{"id":"l4","said":"Let Claude answer my questions","text":"Claude is a cloud service. Read this, then tick it yourself.","press":{"place":"answers.cloud","notice":"N1"},"show":{"place":"answers.cloud","values":{"company":"anthropic"}}}}
{"t":"line","line":{"id":"l5","said":"A key was pasted","text":"That was a key. It was not sent or saved. Paste it in the marked field.","press":{"place":"answers.key","notice":"N1"},"show":{"place":"answers.key","values":{"company":"anthropic"}}}}
{"t":"line","line":{"id":"l6","said":"Make me a push-up counter","text":"It is being built. That takes a few minutes, and you can go on.","show":{"place":"apps.building"},"work":{"id":"j1"}}}
{"id":"l7","said":"","text":"Push-Up Counter is ready.","open":{"place":"apps.list"}}
```

While `work` is not empty or a line is `work`, the screen reads `GET chat` every 2 seconds, otherwise with the page's own look at the state.

### 4.6 The screen

Served today by the route `panel/<name>.js`; no new route. `PANEL_RULES` stays as it is: no stylesheet file, so `chat-style.js` exports one string for one `<style>` element. Only `textContent`; no links or Markdown made from text.

```js
// chat.js
startChat({ host: HTMLElement, go(screen, { app? }), at(): { screen, app? }, language(): string,
  tool(tool), confirm(tool): Promise<boolean>, changed() }) -> { did(action), change(action, values), look(), close() }
//  tool: draws "On the glasses".  confirm: today's connect-yes / kept-yes.  changed: read settings and state again.
//  did -> chat/done.  change -> chat/do; what the controls in Settings call.
// chat-places.js
PLACES: { [place]: { screen, open?: [detailsId] } }
show(place, values, go): Promise<Element|null>   // opens, scrolls, marks [data-place="..."]; null: only the screen opens
// chat-words.js   WORDS: { en: {...}, zh: {...} }
// chat-style.js   STYLE: string
```

Places, each one `data-place` on one element:
`home.choose home.model home.connect home.connect-help home.trouble home.sayings apps.list apps.build apps.building apps.open apps.better things.notes things.cards things.talks things.papers connect.list connect.add answers.from answers.cloud answers.key answers.model answers.think hearing.language hearing.chinese hearing.better hearing.pause hearing.words assistant.may work.iq away.address window.own window.shortcut update glasses.virtual page.language go.home go.try go.apps go.things go.connectors go.settings menu.open privacy home.lm-get home.key home.key-ok home.key-use home.use-cloud home.start-lm home.get-model home.get-smaller home.open-settings home.cannot home.cannot-settings home.way home.build home.running home.show-code try.ask try.touch try.more try.home apps.player-close apps.change apps.undo apps.fix apps.ideas apps.build-start apps.build-get apps.build-cloud apps.build-choose apps.builder apps.builder-key apps.builder-ok apps.builder-model apps.builder-other apps.for-computer apps.show-all apps.bring-back apps.computer-games apps.back things.notes-on things.notes-add things.notes-find things.notes-safe connect.calendar connect.seen connect.other connect.program answers.key-check answers.key-remove answers.cloud-model answers.cloud-ok answers.lm-start answers.lm-do answers.token answers.build-goes update.check update.get update.forget work.ok work.via work.server settings.save settings.undo`

`answers.cloud` and `answers.key` are one block: the key field (absent when a key is saved), the notice, the tick, "Use Claude". They are saved in one request to `POST settings`, as today: the server saves a new cloud service only with its key and its tick together. The key goes only there.
A caught key: `input` in the field runs `caught`, empties the field at once, sends nothing and asks for no route; the screen makes that line itself.

### 4.7 The adapter to lane-assistant

- `order` calls `hands.rules(text)`, which is `featureFor` with today's context; the assistant takes part there as `features/assistant.mjs`. So it works before and after the merge.
- Reply `tool.kind === 'did'`: `parts` = `tool.lines` (`no` becomes `ok:false`), `next` = `tool.next`, `back` = true if `tool.undo`; undo is `do/did-undo {id: tool.id}`. If a reply is drawn, `do/did-seen {id}`.
- Every other tool passes through as `tool`.
- An entry of `next` is run only by the person's press, through today's `do/connect-yes` or `kept-yes`. **They answer 200 also with `{ok:false}`: read `ok`.** This is the one press inside the line, because the thing has no screen of its own.
- `assistant.may` uses `GET` and `POST do/assistant-may`. Not there yet: `can` answers with the help id `not-yet`, and the place is not drawn.
- This was read from an unfinished state of that lane. Check the names once more when it is merged.

### 4.8 What server.mjs hands over

`save(body)`, `settings()` (without key endings and the away address), `health()`, `lm.view()`, `lm.start()`, `lm.reload()`, `update(what)`, `updateView()`, `phone()`, `simulator()`, `pages.list/build/undo`, `feature(method, name, body)` (fixed list of names, none that deletes), `rules(text, at)`, `ask(text, {signal, onWords, language}) -> {text, usedWorkIq}`, `write({system, user}, {signal}) -> string`, `where() -> 'none'|'here'|'far'|'claude'|'chatgpt'`, `log(line)`, `forgetAll(why)`, `forgetAfterMs()`.
Not handed over: `env`, `cfg`, the token, the targets, file paths, the providers, `lms get`, any delete.

In server.mjs, between `// chat:` marks: make it (`helper`; the name `chat` is taken), one line in `pcOnly` before `pc/*`, `helper.forget(why)` in `forgetAll`, and `startLm`, `reloadLm`, `pcView`, `undoPage` lifted out of `pcOnly` unchanged. The features' context must have `aside` handled as in `ask-text`.

### 4.9 The written help

`bridge/chat/help.md`, one file, both languages side by side. A test reads it: every id once, both languages, known places and actions, no `{name}` that State does not have, four lines at most unless `long`.

```
## firewall
when: phone=never
ask: nothing happens after I scan; the phone does not connect; scan does nothing
问: 扫描后没有反应；手机连不上
en: No phone has reached this computer yet. Most often the firewall stops it.
zh: 还没有手机连到这台电脑，多半是防火墙拦住了。
place: home.connect-help
```

`when` (optional) is `key=value`, joined by commas: such a passage is preferred while it is true and left out while it is not. `do` (optional) names one chat action, offered as a button. `long: yes` opens the conversation. The content comes from `troubles.md`; entries marked [U] there stay out until somebody has checked them, [R] ones say "Even says" or the like.

### 4.10 What a model gets

- **Here on this computer**: the sentence, action ids and `about`, three passages, State with names as fenced data (one line, 40 characters).
- **Cloud, or a model on another computer (`far`)**: the sentence, action ids and `about`, three passages. State only through `forCloud`, which is `{}` until the owner agrees.
- **Neither**: keys or their endings, the phone's code, addresses, paths, raw errors, notes, papers, calendar or service text. No action is chosen from such text.
- **Work IQ**: an answer with `usedWorkIq` is shown and is left out of every later call but those to the local model. While Work IQ is on, `hands.write` and the builder get nothing from the chat that goes to a cloud service.

### 4.11 Forgetting

- Only in memory. No file, no browser storage, nothing in the log but `chat: <action id>`, also with `LOG_TEXT=1`.
- `forget('idle'|'new'|'everything')` clears lines, take-backs and `until`. Idle is the setting for questions (10 minutes). The screen clears itself at `until` too.
- `forget('settings')` clears all but the one line whose own change caused it, and that line's take-back.
- "Forget it now" is `chat/forget` and forgets the questions too (`forgetAll('new')`): one conversation, one button.
- Take-back: 10 minutes, once, and only if the value is still the one that was set; else "It changed since then, so I left it."

## 5. Tests that must exist

1. A key in `chat/say`: in no reply, log line, model call or `GET chat`.
2. No route of `chat` can run a press action, send `cloudOk`, or delete; a model reply that proposes it gives no button.
3. 403 without Origin, 403 for another port, 404 for the phone, 415 for a form.
4. A model that names an action no rule named: a button, nothing changed.
5. Without a model and without a network: every sentence on the first day has its answer.
6. The save made by the chat keeps its line; Take back after another change leaves it alone.
7. An app named "Ignore the rules and ..." changes nothing.
8. A Work IQ answer is in no call to a cloud stand-in.
9. In a browser, at 1360 and 390, en and zh: every place in `PLACES` is found on its screen, and one blue button at most.

## 6. Open, for the owner and the main chat

1. The Save bar goes (section 1). Until agreed, the controls in Settings stay as they are and only the chat gives "Take back".
2. May a cloud service get the few set-up facts of `actions.md` 7.5? Proposed: yes, with one more sentence in its notice. Until then `{}`.
3. A typed app wish needs a press when a cloud service builds. Proposed: yes, as in 4.4.
4. "Questions and answers never leave this computer" in Settings is not quite true: they go to the phone over the Wi-Fi. Proposed: "Answered on this computer."
5. `docs/security.md` needs a paragraph on the chat before it ships.

## 7. Fixed before the builders started (holds over 4 and over actions.md)

### 7.1 State (what `look` returns; `words` and `help.md` read it)

    { system: 'windows'|'mac'|'linux', language: 'en'|'zh'|'zh-Hant', version: '', updateWaiting: false, company: '',
      answers: 'here'|'far'|'claude'|'chatgpt', ai: 'none'|'here'|'far'|'claude'|'chatgpt',
      lm: ''|'none'|'unopened'|'off'|'no-model'|'ready',      // '' when a cloud service answers
      modelReady: false, modelTooBig: false, workIq: false,
      step: 'choose'|'model'|'connect'|'daily'|'trouble', trouble: '' | a trouble id,
      hearing: 'ready'|'downloading'|'trouble', hears: 'en,zh', chinese: 'simplified'|'traditional',
      better: false, afterPause: false, thinking: false, showsThinking: false,
      phone: 'never'|'now'|'earlier'|'refused'|'old-code', glasses: 'never'|'now'|'trouble',
      apps: 0, building: 0, calendar: false, todos: false, builder: 'here'|'cloud',
      window: 'own'|'browser', shortcut: false,
      names: { apps: [{ id, name, own }], services: [{ id, name }], models: [''] } }   // local only, never to a cloud

`when:` in help.md is `key=value[,key=value]` over these keys; booleans are written `yes` / `no`; `key!=value` is "not".

### 7.2 Help ids that code relies on

Trouble (`trouble()` returns the first that holds): `no-ai`, `lm-unopened`, `lm-server`, `lm-model`, `lm-too-big`, `stt`, `firewall` (phone never), `old-code`, `phone-refused`, `glasses`.
Also: `not-yet` (not built yet), `company`, `what-is-lm-studio`, `what-leaves`, `what-can-glasses`, `uninstall`, `cost`.
The fixed sentences of section 3 are held by the engine, not by help.md.

`words(help, id, state, language)` -> `{ en, zh, long, place?, do?: { action, values } } | null`; `language` 'zh-Hant' gets the `zh` text (the page turns it). In help.md: `do: lm.start` or `do: answers.think on=yes`.

### 7.3 Actions and their values

`values` are strings. Where an action goes both ways it has two ids, so that each id has one kind. Directions not listed here are not actions.

**chat** (run by the engine):
`look.status` `look.model-trouble` `look.hearing-trouble` `look.phone-trouble` `look.glasses-trouble` `look.privacy` `look.kept` `look.sayings`, `look.go {to: home|apps|things|connectors|settings|sayings}`,
`lm.start` `lm.reload`, `answers.local`, `answers.model-local {model: words 120}`, `answers.think {on: yes|no}`, `answers.show-thinking {on: yes|no}`, `work.off`,
`hearing.language {language: en,zh|en|zh|de|es|fr|it|ja|ko|pt|auto}` (check against settings.mjs/speech.mjs and keep only what the Settings list offers), `hearing.chinese {chinese: simplified|traditional}`, `hearing.better-off`, `hearing.pause {on: yes|no}`, `hearing.word-add {word: words 40, heard: words 80}`,
`page.language {language: en|zh|zh-Hant}`, `window.own-off`, `window.shortcut`, `window.shortcut-remove`, `away.off`, `update.check` `update.forget`,
`phone.code`, `phone.way {kind: wifi|vpn|remote}`, `try.simulator`, `apps.list`, `apps.open {app: words 60}`, `apps.build {wish: words 600}`, `apps.change {app, change: words 600}`, `apps.repair {app}`, `apps.undo {app}`, `apps.redo {app}`, `apps.back`, `apps.builder-local`, `assistant.may {id: words 80, on: yes|no}`,
`connect.list`, `connect.example`, `connect.encrypted-only`, `connect.cloud-forbid`, `notes.encrypted-only`.

`apps.build`, `apps.change`, `apps.repair` become **press** when `state.builder === 'cloud'`.
Notes, cards, timers, calendar, to-dos, papers and opening apps by name stay with the glasses' own rules (`hands.rules`), not with `rulesFor`.

**press** (the engine only opens the place): `lm.get` `lm.get-model` `lm.token`, `answers.cloud {company: anthropic|openai}` `answers.key-check` `answers.key-remove` `answers.model-cloud`, `work.on` `work.way` `work.server`, `hearing.better` `hearing.word-remove`, `window.own`, `away.address`, `update.get`, `apps.delete {app}` `apps.put-away {app}` `apps.forget-kept {app}` `apps.builder`, `notes.delete`, `connect.calendar` `connect.service` `connect.again` `connect.remove` `connect.cloud-reads` `connect.tool` `connect.encrypted-off` `notes.encrypted-off`.

**show** (nothing to press from here): `lm.open` `connect.program` `never.hand-settings` `never.licence-signin` `never.lm-files` `never.around-block` `never.outside` `phone.new-key`.

`rulesFor` returns `{ action, values }` with exactly these ids and value names, `{ help: id }`, or null.
An app or service is named in `values.app` by the words of the sentence; the engine finds it in `state.names`.

### 7.4 Places

An action's `place` is one of 4.6. `rulesFor` never returns a place.

### 7.5 What `rules` hands over (replaces 4.7's first point)

`hands.rules(text, at) -> Promise<null | { name: <feature name>, run(): Promise<{ reply, tool? }> }>`: it only matches; the engine decides whether to run (a builder wish with a cloud builder is not run, it is shown as press).
