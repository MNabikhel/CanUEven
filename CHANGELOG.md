# What changed in each version

The version of your copy is shown at the bottom left of the app, and under
**Settings > Updates**. From 0.4.0 on, a newer version can be installed from there:
see [Updating CanUEven](README.md#updating-canueven).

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
- **Scan the code on Home again** with every phone. Once one has, codes from before stop working.
- Your settings, keys, the speech model and the pages the AI built stay as they were. No connector and no cloud service is switched on by itself. If you use Work IQ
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
