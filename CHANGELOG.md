# What changed in each version

The version of your copy is shown under **Settings > Updates**. From 0.4.0 on, a newer version can be installed from there:
see [Updating CanUEven](README.md#updating-canueven).

## 0.7.4

One person has now tried CanUEven with real G2 glasses, and it seemed broken to them: a vision model (one for pictures) was in
use in LM Studio. The QR code also disappeared, and getting it back was confusing. We do not know which model it was, nor what
worked on the glasses. The first three points are about that. It is still a beta.

To install a downloaded update, close CanUEven, its small start window too, not only the page, and start it again. Then scan the
code on Home: a page that is still open on your phone stays the old one until you do. If timers or lists are on it, wait two
minutes after the start before you scan. Coming from 0.6.0 or older, read first what stands under 0.7.0.

- **You choose the model that always answers.** If LM Studio has several, Home says which one answers. Press **Always use one
  model** and choose: CanUEven then uses it whatever else is loaded, and loads it when it is needed. Before, unless you
  had chosen one in Settings, the loaded one answered, even one made only for reading text in pictures. To have the old way back,
  choose **Whichever is loaded**.
- **When the model cannot answer, you read which one it is and what to do.** If it did not load, Home names the other models that
  may be taking the memory, and a button unloads them. That happens only when you press it, and nothing is deleted.
- **The QR code no longer goes without a word.** It hides after the scan. A line on Home now says so, and that you scan again when
  the phone has locked. **Show the code for the phone** beside it brings the code back.
- **"Forget what I said" forgets it.** CanUEven answered "OK.", but your next question still went to the AI together with the ones
  before. "Forget what I asked", "forget that question" and "delete my questions" work too, and in Chinese 忘掉我说的话. Your timers
  and lists stay.
- **"Forget everything" on the glasses clears the conversation on the computer's open page too,** within about half a minute. Before,
  it stayed readable there.
- **A question you delete on the computer while it waits for its answer goes from the glasses too.** If you then stopped it, its
  words could stay there until the next touch.
- **Questions about privacy get the facts.** "Is my data private" is answered from your own settings, not by the AI. And before
  you change to a cloud service with Work IQ on, the screen says that Work IQ will be switched off and that questions about your
  work then go to that company too.
- **Timers and reminders do what you said.**
  - "Thanks, that's all" no longer stops the timer or reminder you just set.
  - Two orders and a question in one sentence: both orders are done, and the answer stands under them.
  - "Remind me at 1 pm and again at 9 pm to take my tablets" sets both, when both are still to come today and at most twelve
    hours away. For another day, say each time by itself.
  - "Thanks, that's all" while it asks "Set this reminder?" now tells you that it is not set yet. Before, it said "OK."
  - "How long is left" shows the timer also after you asked something else, and your focus session also when a reminder is set.
  - "Remind me tonight at 8 p.m.", heard with the dots, no longer adds "Not done" to a reminder that is set.
  - "Never mind, keep it" right after you cancel a timer brings it back.
  - After "How long for the timer?", "no, I said fifty" corrects the timer instead of starting a second one.
- **When the computer seems to be asleep, the glasses say so,** about 15 seconds after your question. Before, they said "still
  working" for over a minute.
- **Company networks.** On a computer without Node.js, a blocked first start now names everything IT has to allow. When the
  network stops the speech model, Home has the same list, with **Copy the text for IT**. When a certificate is the reason why an
  update cannot be looked for, Settings says that.
- **The first minutes are clearer.** With LM Studio there but not ready, the chat on the computer says what is missing. Before, it
  said that no AI was chosen. When the model you chose is gone or did not load, it says that, and no longer tells you to download one.
  And once an AI is chosen, Home has **No glasses? Try it here**.
- **Apps.**
  - Ready Together: looking back at the list of dishes no longer calls off the dinner and its reminders.
  - After you change an app on the computer, its screen stays open, with **Undo**. If the change hides what the app had saved,
    it says so there.
  - "Log my blood pressure and show a graph" is now built for the glasses. Where an app may need a bigger screen, the screen
    Apps asks first where you want to use it.
- **Lists and captions.**
  - A list you deleted no longer stays on the first screen as "all done", where it could hide a running timer.
  - "Throw the shopping list away" empties the list, and asks first when more than one thing is on it. Before, it added "away"
    to it.
  - When you tick your way down to the end of a list, it goes back to what you left out above.
  - Captions and Listen along say on every screen that a double tap ends them. What was said is gone then.

Nobody has tried these changes on real glasses, with the real LM Studio, in a company network, or by hand on Windows or a Mac.
They were checked on Linux with stand-ins for the AI, the phone and the glasses. More is in [what was tested](docs/tested.md),
and what still goes wrong in [the known faults](docs/known-faults.md).

## 0.7.3

A small version with repairs. Three of them are about privacy and about what an app keeps, so we recommend it to everybody.
It is still a beta. If you have 0.7.0 or newer, you need not scan the code again.

- **Work IQ switched off means that the work answers are gone.** On a slow connection, when Work IQ was switched off while an
  answer was still being written, the work answer from before could come back on the glasses. It never went to anybody else.
  Now it stays away.
- **"This conversation", deleted before you change to ChatGPT or Claude, goes from the glasses too.** The last question and
  answer stayed there until the next question. They were not sent, but they were still to be read.
- **An app that is closed at once loses nothing.** What it had just kept, or a reminder it had just set, could get lost when the
  app was closed in the same moment its new screen came.
- **An app cannot fill the computer's memory.** The limit counted the pieces an app held, not their size, so an app with a
  mistake in it could take more and more. Now it is stopped at a fixed size. What it had kept stays, and the apps that come with
  CanUEven need a small part of that.

For whoever works on the code: the automatic checks share their work among more computers and take about a quarter to a third of
the time, and checks that failed only because a computer was busy, or because it was close to midnight, are repaired.

None of this was tried on real glasses. It was checked with stand-ins for LM Studio and for Microsoft's Work IQ.

## 0.7.2

A small version for the first start: where the speech model did not arrive, in a company network for example, nobody could
tell why, and a second try could get stuck. It is still a beta. If you have 0.7.0 or 0.7.1, you need not scan the code again.

- **The start window says exactly why the speech model did not arrive,** and Home says it too. Before, both said that
  huggingface.co could not be reached, whatever the reason was. Now they tell apart: no network at all, huggingface.co not
  reached, the server it hands the file on to not reached (with its name, so that IT can allow it), a certificate
  that is not known, a refusal, a proxy that says no or cannot get there, and a web page in place of the file. Under it, the start window has one short line for IT or
  for somebody who helps you, with the name of the server and a code. The same reason is not said twice. When nothing
  arrives for a minute, it says that too.
- **Home says it before an AI is chosen, too,** and while LM Studio is not answering. One line at the top leads to the reason,
  and goes by itself once the speech model is here.
- **IT is asked once.** Where a network blocks the first start, the start window names everything it needs in one line. The
  guide has the same list, and what is optional.
- **It is tried again by itself,** also when no page of CanUEven is open: after five minutes, then less and less often, at
  least once an hour. A network that said no is not asked again.
- **The speech model can arrive in networks that check encrypted connections.** Such a company signs them with a
  certificate of its own, which your browser knows and CanUEven did not. For the two speech models, and nothing else,
  CanUEven now also trusts the certificates your computer trusts. They are always checked, and a network that says no
  is still not gone around. This needs Node.js 22.15 or newer; with an older one it says so.
- **The start window says how to start CanUEven the next time:** which folder to open and which file to start.
- **It notices when the old version is still open.** If you unpacked a new version while the old one was running, the start
  window said only "already running". Now it asks you to close CanUEven and start it again. The page of the old version
  no longer comes up in front of that.
- **A download that stands still ends.** Node.js and each try for the app parts are given up after about two minutes in which
  nothing arrives. While the app parts are coming, the window says so after one minute. The reason is right in more cases: a network
  that does not answer, a download that stops halfway, a sign-in page.
- **The ZIP is now called CanUEven-main.zip,** and in the README the steps for a Mac are open from the start.
- **"Only over an encrypted connection" holds for one more sentence.** With it on, "move my reminder to ten" still showed the
  words of a saved reminder over the same Wi-Fi. Now it says why they are not shown, and the reminder stays as it is.

This was tried with stand-ins on Linux, not on a Mac, on Windows or in a company network. Whether the speech
model arrives in yours we cannot promise. If it does not, the start window now says why.

## 0.7.1

A small version with repairs. It is still a beta: nobody has used it on real glasses yet. If you have 0.7.0, you need
not scan the code again. Coming from an older one, read first what stands under 0.7.0. Finish timers and lists on the phone
before you update, or leave its page open for two minutes afterwards.

- **"Hears better" is set up with one press.** In **Settings**, under **Hearing**, read the lines about its licence and press
  **Set it up for me (243 MB)**. CanUEven switches it on, saves that and downloads it. How far it is stands in the same
  place, and "In use." at the end. The links there are only for reading.
- **A network that refuses the speech model is asked once.** Before, CanUEven asked again every few minutes and with every
  spoken question, which a company may record each time. Now it asks again only after the next start, or when you
  choose "Hears better" anew or press **Try again** there. Your glasses say the real reason, no longer "Getting the speech
  model ready".
- **The phone says sooner which AI answers.** After a change from the AI on your computer to ChatGPT or Claude, the phone's
  page could say "local AI" for up to half a minute, and what you asked in that time went to the company. Now the page
  changes within about a second, or when you have finished speaking. A question from a page that still names another AI
  is held back, and you read, for example, "Your AI is OpenAI now. Ask again to send this there." A timer needs no AI and is set.
  If the glasses still show the name from before, the first tap shows the right one, and only the next tap listens.
- **"Build it" waits until your choice is saved.** If you had marked another choice of who builds your apps, but not saved it,
  your wish still went to the one from before, which could be a company. Now nothing is sent. Your words stay in the field,
  and the screen says which button to press first. The same goes for changing an app.
- **Last Time: a tap after a question no longer notes a time.** When you asked "When did I last take my pill?" in the open app, the
  next tap noted the pill as taken now. Now the answer is only shown, and a tap leads to the list. If you asked it such
  questions before, look through its list for times that are not true.
- **LM Studio opens with its window.** When CanUEven starts it, you now see it, and it stays open when CanUEven closes. Before, it
  ran hidden and could not always be opened. Minimise its window rather than close it: closing it can stop the answers.
  If you want it to start without a window, take the tick away from **Open LM Studio's window** in **Settings**. If LM Studio still runs hidden from before,
  CanUEven leaves it alone and says how to get its window back: on Windows press Ctrl+Shift+Esc, choose LM Studio, press
  "End task", then press **Start LM Studio's server** on Home. This was tried with the real LM Studio on Linux only.

## 0.7.0

This is a beta: nobody has used it on real glasses yet.

**After the update, scan the code on Home again with every phone,** before you leave the house. The old code
may still seem to work, but until a phone has scanned the new one, people on the same Wi-Fi can read along as
before. Once one phone has, codes from before stop working.

**Finish what runs on the phone first.** Its timers, its lists and its reminders for today end with this one scan.
Reminders for another day stay, if you had saved them under **My things**.

- **Your day at a glance.** With reminders today, the glasses' first screen shows what is next and how long
  you have.
- **Timers, lists and today's reminders come back** when the page on your phone is loaded again or you scan the
  code again. Your computer remembers them while CanUEven runs, for about a day. They are in no file, and
  "forget everything" takes them away. While the page is closed nothing rings: what ran out meanwhile is told to you
  afterwards.
- **Quicker.** Your words appear about half a second sooner after you tap, on a slow computer a second or more. The
  first sentence of an answer comes sooner too, and CanUEven and the AI are ready sooner after a start. It keeps
  about 0.15 GB more memory in use.
- **Calmer to look at.** The time looks the same on every screen, and a list no longer goes empty for a moment when you
  tick a line or move through it.
- **Take it along.** Copy a door code, an address or a list and press Ctrl+V on Home (Cmd+V on a Mac). It is
  on your glasses, until midnight at the latest. Home offers this once an AI is chosen and your glasses are connected.
- **Ordinary words do more.** For example "two more minutes on the stew", "move the call mum reminder to
  ten" and "the milk's gone off, put it on the list". For other wordings the AI can offer an order, and you
  tap. Read it first: it can be the wrong one.
- **What you only tell it does less, on purpose.** "The ribs take 50 minutes" and "Can I add bread to my
  list?" offer something to tap. "Can I cancel the tea timer?" stops nothing, and "give me a sec" starts nothing.
- **Making an app by talking:** say a change while the app is being made, and it is offered when the app is ready:
  swipe down to make it. [Which ones are kept together](docs/apps.md#build-it-with-me). A change keeps the
  app's name, and you are told when a change hides what the app had saved.
- **On the same Wi-Fi, people who only listen cannot read along,** once your phone has scanned the new code.
  Only they are kept out: somebody who tampers with the network can still read everything.
  [The difference](docs/security.md#the-same-wi-fi)
- **GitHub Copilot can answer,** if you have a paid plan. It is off until you choose it, and nobody has tried
  it with a real key. Your questions then go to GitHub and to the company that made the model; Claude models may
  run at Amazon or Google. With a plan of your own, GitHub may use what you send and what comes back to train its
  AI, unless you [switch that off at GitHub](docs/guide.md#use-github-copilot-instead-cloud).
- **Try it first.** Until you choose an AI, Home shows what the glasses show, with three sentences to
  press. They need no glasses, no account and no AI.
- **The line at the bottom of the computer's page leads on.** Ask it to remember something and "Keep it" is right there.
  Say "connect my Outlook calendar" and Outlook's steps open. Say "forget my locker" and My things opens, where you
  delete it yourself. Typing "yes" never keeps or deletes anything: that takes a press.
- **You see what rings on every screen of the computer's page.** A timer, a reminder or a text you sent from the glasses
  stands in one line above that field, with a button; in a very low window scroll down for it. The browser tab gets a
  dot, never the words.
- **"Put that on my computer" means the answer on your glasses,** also when you asked something else on the computer
  meanwhile.
- **"Undo" in the chat line** on the computer takes back the timer or list change you just made there.
- **The first steps are clearer.** Home shows the one-time sign-in at Even as the first step, and the phone's code while
  the AI is still being downloaded. Before an AI is chosen, the glasses show what works already, such as timers and lists, and
  say so when an AI is ready; Home says when they are connected. With LM Studio's server off, they say what to start. With no
  model in LM Studio, Home asks for one and uses it as soon as it is there.
- **"No connection" goes away by itself** when the computer is back. When a line broke, the glasses say whether
  something may have been done already, so that you look before you say it again.
- **Repaired: "make the pasta timer two minutes shorter" started a second timer.** Now it changes the first one. "The
  timer" is never a reminder: with only a reminder there, CanUEven says so and the reminder stays.
- **Better answers from the apps that come along.** Next Meeting shows your note just before the meeting, Door Run says
  when to begin, Fair Split shares a cost for some between those only, and Time Plan puts a call at half past nine at half
  past nine. Last Time no longer notes a dose when you only ask "did Tom take the pill".
- **"Hears better" works on older computers too.** On many of them it heard nothing at all, although CanUEven said it was
  ready. If yours is one of them, the speech model is downloaded once more by itself (243 MB).
- **"Ask again" works on the computer** when the AI did not fit into its memory before.
- **"Hears better"** also answers sooner, and its licence is quoted with the note its maker added on 24 December.
- **Repaired: reminders could wait or get lost.** One that was due could wait for hours behind an open message, and a double
  tap meant for the screen before could put it away. Two in the same minute now take turns until you tap.
- **Repaired: a reminder could lose its time.** With a reminder set for today, a sentence about something else ("I've
  put the wash on, it's an hour and ten") could turn it into a timer. Now it changes nothing.
- **Repaired: a timer or reminder could be missed.** After you removed a paused timer with a double tap, the
  next one showed for a second and vanished. It now rings until you put it away.
- **Repaired: the wrong timer could stop.** "Cancel the reminder" with no reminder stopped a kitchen timer, and
  "cancel the potato timer" said twice stopped the potato salad too.
- **Put right: what 0.6.0 said about ChatGPT and Claude.** It said that what your apps saved is sent only if you
  allow it. That was not right: an app that asks the AI itself can send what it saved without asking you. Of the
  apps that come with CanUEven only Three Cards asks, and it sends only the cards drawn and their texts; an app you had
  built can send anything it saved. The screen before you switch now says so. The tick under **Connectors** now says that it
  also covers the apps you let look at your services.
- **Also repaired:** two first starts at once on Windows could say Node.js could not be unpacked, and some
  warnings on the glasses were cut off or left out.

**Not in this version:** the first screen does not read your calendar by itself, and there is no button to
talk to CanUEven through the computer's microphone.

**Good to know.** With ChatGPT, Claude, GitHub Copilot or another service on the internet, assume that nothing you say
or type is private. What has not been tried is in [what was tested](docs/tested.md), and what is known to go
wrong is in the [known faults](docs/known-faults.md). To go back, see
[Going back to 0.6.0](docs/guide.md#going-back-to-060).

## 0.6.0

This is a beta: nobody has used it on real glasses yet.

- **Make your own app by talking.** Tell the glasses what you want, then say what to change.
  The AI builds it; a small model on your computer often fails at this.
- **Apps come ready.** 28 of them, shown on the screen **Apps**. **Home By** says when you can
  really go home, from your meetings and what is left to do.
- **An assistant for everyday things.** Timers, lists and reminders by saying so, several in
  one sentence; "undo" takes a timer or list change back. With your calendar connected, ask
  what is next or when you could meet. It does not always understand. The assistant may use
  your apps and lists unless you switch that off.
- **More on the glasses.** Sums and times, pictures that explain, captions, an interpreter,
  help with giving a talk, and questions about your own papers. See
  [everything the glasses can do](docs/glasses.md).
- **My things.** Notes, reminders for another day, flash cards, talks, names and papers, kept
  on your computer. Nothing is kept until you ask for it.
- **Connectors.** Connect a calendar or another service if you choose to. None is switched on
  for you.
- **A chat line on the computer.** Type what you want done, or ask where something is, without
  the glasses. Some of it works with no AI chosen.
- **Before ChatGPT or Claude**, the computer's screen says to assume nothing is private there.
  When you switch from LM Studio there, it also offers to delete personal information first.
- **Ask ChatGPT or Claude about one of your apps**, only after you switch this on. Each time
  it asks before anything saved in the app is sent.
- **A fault of 0.5.0 is repaired:** after a download that was cut off, CanUEven could say it
  was ready to hear you and then write wrong words.
- **Updating is sturdier:** an update fetches fewer files to check itself, and a dropped
  connection is tried again. (This helps from the update after this one.)
- **With a proxy** set by its address, updates, the speech model and a cloud service now go
  through it. Automatic proxy scripts and SOCKS proxies are not used.
- Your settings, keys, the phone's code, the speech model and the pages the AI built stay as
  they were. No connector and no cloud service is switched on by itself. If you use Work IQ
  together with a speech server on the internet, read
  [this first](docs/guide.md#new-after-an-update-from-050-or-earlier).

**Good to know.** With ChatGPT, Claude or another service on the internet, assume that nothing
you say or type is private. What has not been tried is listed in
[what was tested](docs/tested.md), and what is known to go wrong in the
[known faults](docs/known-faults.md).

## 0.5.0

- **Nothing of Electron unless you ask for it.** CanUEven opens in the web browser. The
  program that draws a window of its own (Electron) is no longer fetched at the first
  start, and it is not started either, also where an earlier version left it in the
  folder. To use the window, tick the box under **Settings**, **Where CanUEven opens**.
  If you used the window before this version: tick that box once; nothing is downloaded.
- **LM Studio needs no setting up.** No API token is asked for; the field appears only
  when LM Studio itself asks for one. Settings shows how LM Studio stands in three
  lines: its server, the token and the model in memory.
- **A first model at the press of a button.** When LM Studio has no chat model, Home
  offers one that suits the computer's memory, LM Studio downloads it, and CanUEven
  loads it. Any other chat model still works.
- **The model is loaded with room for 16,384 tokens**, which building an app needs. A
  model that is in memory with less is loaded again before an app is built, or from
  Settings. While the glasses are connected, a model LM Studio put away is brought back.
- **Faster answers.** A model that can think now answers straight away unless **Let the
  model think before it answers** is ticked in Settings. In testing that was 8 seconds
  in place of 54 for the same answer.
- With several models downloaded and none in memory, CanUEven picks the first that fits
  the computer's memory.

## 0.4.0

- **Updates from inside the app.** Settings has an **Updates** box that shows the
  version, checks for a newer one when you press the button, downloads it, and installs
  it at the next start. Settings, keys, the phone's code, built apps, the speech model
  and the downloaded parts are kept. If an update cannot be completed, the files are
  put back and CanUEven starts as it was. CanUEven never checks by itself.
- **The start files can be replaced while the app runs**, which an update needs.
- Everything listed under 0.3.0, whichever 0.3.0 download you had.

## 0.3.0

Every download before 0.4.0 carried this number, so two copies that both say 0.3.0 can
differ. What was added along the way, oldest first:

- CanUEven as one app with its own window: Home, Try it and Settings.
- Apps: the AI builds small apps and games on request, with Undo.
- Work IQ, through Microsoft's own program or through LM Studio, with answers only over
  an encrypted connection while it is on.
- Chinese answers stay Chinese with small models.
- A built app's code is read before it is shown, and a typing slip is corrected once.
- On a computer that does not allow the window program (Electron), CanUEven says so in
  one line, opens in the web browser, and does not try the download again at every start.
- Cloud models are chosen from a list: paste the API key first, and the models that key
  can use are offered.
- In Even's simulator, a double click shows that the app was closed, and one click
  opens it again, instead of leaving the display blank.

## 0.2.0

- The bridge key, speech-to-text on the computer itself, the start files, and ChatGPT
  or Claude with your own key.

## 0.1.0

- The first bridge between the glasses and a model in LM Studio.
