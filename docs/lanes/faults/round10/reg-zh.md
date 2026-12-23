# Round 10: Chinese regressions, head7 (98db0011) against head10

Run by script with stand-ins: the computer chat (`chat/say`, language zh) and the bottom box
(`ask-text`), 157 Chinese scenarios from the round6-9 sentences, each on both trees, state
cleared between scenarios. Not run: glasses by voice in Chromium, the drawn screens, a real
model, real glasses. Tap buttons (Send, button steps) were not pressed.

## Worked on head7, not on head10

1. **Computer chat: "计时器还有多久" says there is no timer while one is running.**
   Type `定个十分钟的计时器` (starts, 计时 10:00), then `计时器还有多久`.
   head7: shows the timer (`在本页画出的眼镜上。`, tool timer/show).
   head10: `现在没有计时器。` Confirmed on a fresh app for each tree. The bottom box is right
   on both, and `我有什么计时器` in the same head10 chat shows the timer.
   Likely cause: the new `bridge/features/have.mjs` (about lines 63-65) answers from
   `about.timers` / `ctx.timers`, which the chat does not send (`panel/chat.js` sends only
   a list in `at`). English "how long is left" probably goes the same way: not tried.

## Behaviour changes to look at (not counted as regressions)

- Chat with an AI chosen: `下一步做什么` used to go to the model; head10 gives the setup line
  (一共四步…) without asking it.
- Chat: `怎么连接手机` now says there is no code to show. The rig listens on 127.0.0.1 only, so
  this looks right for that setup.

Nothing else that worked on head7 differed. Screen texts and whether the model was asked were
compared; contents of lists and timers behind "shown on the glasses" were not.
