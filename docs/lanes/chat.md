# The chat on the computer: where it stands (2026-12-22)

One line at the foot of the computer's page where a person asks for anything. The design and the contract are in
`chat/design.md`; section 7 there holds over section 4.

The chat is on the computer's page, in the new look. `panel/chat-page.js` puts it there.

On the page:

- One field at the foot of every screen. The "Try it" question field and the wish fields on Home and Apps stay away
  while they are empty, so there is one place to type. With a cloud service building apps the Apps field stays, since
  "Build it" is pressed there. "Make it my own" on an app's screen stays.
- The "Try it" menu entry and screen stay.
- The Save bar in Settings sits just above the chat line.
- If the chat cannot start, the page is as it was without one.

## What it can do

- **Without a model and without internet:** answers about setting up and trouble from one written help
  (`bridge/chat/help.md`, English and Chinese), picks the answer by what is true on this computer (no model, the phone
  never arrived, an old code, and so on), and carries out plain orders: LM Studio's server, settings, the shortcut,
  updates, what the glasses' own rules already do (timers, notes, apps, calendar).
- **With a model:** a wish no rule knows is offered as a button, never carried out by itself. Other questions get an
  ordinary answer. About CanUEven itself it says "I don't know that, and I won't guess" when the help has no answer.
- **Changes** say one sentence, with "Take back" for 10 minutes where that is possible.
- **The person's own press** stays for keys, ticks, signing in, licence terms, deleting, spending and changes in a
  service. With a cloud service that builds apps, a typed app wish needs a press too.
- **A key pasted into the line** is caught, not sent and not kept.
- Nothing of it is saved or logged beyond `chat: <action>`. It is forgotten like questions.

## For the main chat

- **The sentence in Settings** (`panel.html`, "Private. Questions and answers never leave this computer."): say
  **"Answered on this computer."** / **“在这台电脑上回答。”** The answers go to the phone over the Wi-Fi.
  `glasses/privacy.js` ("Questions and answers stay on this computer.") has the same gap.
- **For `docs/security.md`**, a paragraph to add:

  > **The chat on the computer.** The line on CanUEven's own screens reaches only this computer's page: not the phone
  > and no other web page. What you type there is not saved or written to the log, and is forgotten like your
  > questions. It can change settings and tell you what is wrong; a key, a tick, signing in, deleting, spending and
  > anything that changes a connected service wait for your own press. A key pasted into the line is not sent or kept.
  > With a cloud service, or a model on another computer, the model gets your sentence, the list of things the chat
  > can do and passages of the written help: no names, addresses, keys or folders from this computer. What came from
  > Work IQ goes only to the model on this computer.

## Since the chat went on the page

- What a second reader, lane-promises, lane-hunt and a fresh tester found is repaired, each with a check where one
  could be written without a browser.
- lane-assistant is merged here. Off means off: what is switched off for the assistant is not read, changed or named
  to a model from the chat, and the answer has a button to the switch.
- A service (Claude, ChatGPT) is never picked for the person: the choice is marked until they press it.

## Left

- The written help follows the new look's drawing: read it once more against the screens as they are now.
- A place that is hidden in the present state opens its screen without a mark.
- Turning Work IQ off has no "Take back": on again needs its own tick. The line says where.
- "Make me an app" and then an order ("open time plan"): the order is taken as the wish, as on the phone.
- The made-up calendar is called "Sample" in Chinese too (`connectors/index.mjs`, not the chat's file).
- With an app open, only a sentence that says what to do changes it. With a model, a question about the phone or the
  Wi-Fi that the help does not match gets the model's own answer.
- Set-up facts are not given to a cloud model (decided: `{}` until the owner says otherwise).

## Not tried

- A real model, LM Studio or cloud service; glasses or the simulator; Work IQ through the running bridge.
- The page with the chat was tried in Chromium only, against stand-ins (1440 and 390 wide, English and Chinese, light
  and dark): no Safari, Firefox, screen reader or Chinese input method.
- Windows, macOS and other Node versions than 22 (no pull request, so GitHub ran nothing).
- After the lane-assistant merge: the new cards and screens on the glasses (no simulator run here).
- No native speaker has read the Chinese.
- Sentences: about 430 orders and 120 non-orders were written by the builder of the rules, so they flatter them.
  Of lane-talk's 720 questions none became an order; of its 400 held-back lines, run once, one acted.
