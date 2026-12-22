# The chat on the computer: where it stands (2026-12-22)

One line at the foot of the computer's page where a person asks for anything. The design and the contract are in
`chat/design.md`; section 7 there holds over section 4.

**The chat is not on the page yet.** The new look was not in `claude/peaceful-gates-7kx47g` when this was finished.
The engine and the written help run behind `chat/*` (this computer only); the screen's files exist and are tested against
a stand-in.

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

## Putting it into the page, when the new look is there

1. Put `<div id="chat"></div>` last in `main`, stuck to the foot.
2. In the page's script, import `startChat` from `./panel/chat.js` and call it once with
   `host, go(screen, {app}), at, language, tool, confirm, changed` (design.md 4.6; `confirm` answers the `ok` of
   `connect-yes` / `kept-yes`).
3. Call `look()` after a change of screen or language and with each look at the state, `change()` from the controls in
   Settings, `did()` after the page's own buttons.
4. Add the `data-place` marks of `panel/chat-places.js`. Company and app arrive as a `chat-show` event.
5. Then: design.md test 9 in a browser (every place found, one blue button at most), and read the help once more
   against the new screens. It follows the drawing, not today's menus ("Try it" is gone, the sentences are on Home).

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

## Left

- The page (above), and the Save bar in Settings: it stays (decided), only the chat gives "Take back".
- `assistant.may` waits for lane-assistant: the chat says "not built yet" until its address is there. Check the names
  in `chat/assistant.mjs` when that lane is merged. With a cloud service the chat only switches things off.
- No typed rules for making, changing or opening apps: those are the glasses' rules. None for renaming or switching a
  connected service's tools.
- With an app open, a sentence no rule knows changes that app (design 4.3), also a complaint. "Take back" is there.
- With a model, a question about the phone or the Wi-Fi that the help does not match gets the model's own answer.
- Set-up facts are not given to a cloud model (decided: `{}` until the owner says otherwise).

## Not tried

- A real model, LM Studio or cloud service; glasses or the simulator; Work IQ through the running bridge.
- The screen in the real page. It was tried on a test page in Chromium only (1360 and 390 wide, English and Chinese,
  light and dark): no Safari, Firefox, screen reader or Chinese input method.
- Windows, macOS and other Node versions than 22 (no pull request, so GitHub ran nothing).
- No native speaker has read the Chinese.
- Sentences: about 430 orders and 120 non-orders were written by the builder of the rules, so they flatter them.
  Of lane-talk's 720 questions none became an order; of its 400 held-back lines, run once, one acted.
