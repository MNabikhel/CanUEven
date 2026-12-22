# Lane "builder": say a wish, get an app on your glasses

## For the README

### Make your own apps, by saying what you want

Say to the glasses: "Make me an app that shows my next two meetings and counts down to them." You can
go on asking other things. A minute or a few later the display says:

    "Next Up" is ready.

    Tap: open   Double tap: later

After that, "open Next Up" opens it at any time. If the app wants to look at a calendar or a to-do
list that you connected, the glasses ask you first.

- **Change it by voice.** While the app is open, hold the touchpad and say "make the text shorter" or
  "count to 3 August instead". What the app has kept for you stays.
- **Not better?** Say "undo that".
- **A question back.** If your wish can mean quite different apps, the glasses ask one short question. Tap
  and answer, or double tap for "you decide".
- **Some wishes cannot be met.** An app on the glasses has no live weather, news or prices, and shows
  no pictures. Then you are told so, instead of getting an app that makes things up.
- **Games that move** ("create a ping pong game") are built as pages that you play on the computer.

On the computer, the screen **Apps** does the same with the keyboard. It has a dozen ideas to start from,
shows the first screen of each app, and lets you change, undo and delete.

### Which AI builds the apps

Apps are only as good as the model that writes them. For the best ones, choose **a frontier model from
Anthropic or OpenAI** on the screen Apps, under "The model that builds". You need an API key from that
company, and it charges you for each app (the screen shows roughly how much).

- What goes to the company: your description of the app, the app's code, what went wrong in a trial run
  with made-up data, and the names of what your connectors can do. Never what is in your calendar, mail
  or notes.
- Your questions do not go there. They stay with the model you chose for questions.
- You can leave it as it is: the model in LM Studio builds apps too, for free and without the internet.
  A small model manages simple apps, and more often fails at others.

## For the security notes

- **Who writes an app, and what they learn.** The model for questions writes apps too, unless the owner
  chooses a cloud service for building on the computer's own screen, with a key and a ticked box. That model
  gets: the wish, the answer to its question, the code of the app being changed, what a trial run with made-up
  data found, and the names, descriptions and fields of the tools of the connectors that are switched on. It
  never gets a connector's answers, what an app has kept, or the conversation.
- **After a mistake in real use** ("Have it repaired") it gets the kind of mistake and the line of code. It does
  not get the message, because that can quote what a connector sent.
- **While Work IQ is on, no cloud service builds.** This is looked at again before every request, so
  switching Work IQ on stops a build that is under way from sending more.
- **A model's code is not trusted.** It is tried and used only in the locked box (see the runtime's notes).
  The trial uses made-up touches and answers, and reaches no connector and no storage.
- **Not in the log:** wishes, code and the model's words. The log has the name of the model, the length and the time.
- **On the disk:** an app is saved with the words it was asked for in, under `apps`. Delete removes both.
- Only the computer's own screen can choose the service or enter the key.

## What was decided

- **Where a wish goes.** Glasses first. Moving games, drawing and anything with a keyboard become a page on the
  computer. What the person says ("on my glasses", "on the computer") wins. The screen Apps has a button for each.
- **One question at most**, and none when the model can decide for itself. A wish without content
  ("make me an app") gets a fixed question without a model.
- **One build at a time**, in the same queue as questions, three waiting at most.
- **Trial runs.** The app goes through a normal run, five long random walks, one with nothing found and one where
  everything is refused. Errors, unreadable text, touches that do nothing, code that is never reached, and changes
  made before the first touch go back to the model, three times at most. The best version is kept.
- **"Make the text shorter"** means the app that was opened, built or changed last, for 20 minutes.
- **An included app is not changed.** The change is saved as an app of the owner's own.
- **One text about frontier models**, `ADVICE` in `bridge/builder/model.mjs`. Nothing is switched on by itself.
  Claude Opus 5.6 is marked as recommended at Anthropic and GPT-6.3 Astra at OpenAI, and only when the key can use
  them. Prices are from the two companies' published pages on 2026-12-22; they age, so the screen says "about".
- The computer's screen for apps moved from My things to Apps (`bridge/panel/glassapps.js` is gone; its buttons are
  in `bridge/panel/builder.js`).
