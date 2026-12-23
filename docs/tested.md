# What was tested, in detail

The short version is in [README.md](../README.md#what-was-tested-and-what-was-not). This page says how
each part was tried, with what, and what nobody has tried. "Stand-in" means a small program that
answers the way the real one is documented to.

- [The state on December 22, 2026](#the-state-on-december-22-2026)
- [Older detail, up to December 21, 2026](#older-detail-up-to-december-21-2026)

## The state on December 22, 2026

**Not tried by anybody:** real G2 glasses and the real Even app on a phone; a paid AI service, for
questions or for building; a real account at any connected service; LM Studio's own window; CanUEven used by
hand on a Mac or a Windows PC; a Microsoft sign-in; a real Tailscale network; other people's voices around
real glasses. No native speaker has read the Mandarin screens or the interpreter's other languages.

**The checks.** `npm test` in `bridge` runs about 2,100 of them, with stand-ins for LM Studio, the cloud
services, GitHub, Work IQ, the Even app, the connected services and the window program. For most faults
that were found, a check was shown to fail before the fix and to pass after it. GitHub runs them on Linux,
Windows and a Mac for every proposed change; a few are left out on Windows, and the report of a run says why.

**No reports from the speech library.** On GitHub's Windows machines, Windows itself lists no source of
reports for the running library once CanUEven's switch is set, and lists one without it
(`bridge/test/windows-reports.test.mjs`). The switch is one the library has for its own tests and does not
promise to keep; the same file checks that the library still has it. The Windows run of the start file
plays a recorded sentence to the app and compares the words, and fails if it cannot
(`bridge/test/real-start.mjs`). No PC of a person's own was tried.

**Even's simulator** (0.9.5) is virtual glasses on a computer. It was used on Linux with the real speech
part. The model there was a small real one (Qwen2.5 of 0.5B or 1.5B, run by another program at LM Studio's
address) or a stand-in. A computer voice spoke most sentences, and it is often misheard. Mandarin from a
computer voice is not understood at all, so most Mandarin screens were tried by typing.

| Part | Tried | Not tried, or known to be weak |
| --- | --- | --- |
| Answers in pages, changing an answer | Simulator with a small real model; Chromium | A real voice. "No, I said Australia" was misheard in most tries with a computer voice; the menu always works |
| Touches | Simulator: tap, swipe, double tap, hold, menu | Late taps, lost screens, the message that the menu can't change a screen, the question whether to leave, Even's menu over the tools, and holding inside them: only with a stand-in for the Even app |
| Taking the glasses off | A stand-in for the Even app | The simulator cannot report it |
| Sums, times, dates | About 3,600 written sentences, results worked out again with another program; 44 recordings in the simulator | Of 36 sentences in a computer voice, 23 were heard well enough. None of the others got a wrong exact answer |
| Timers, steps, focus, breathing | Simulator with a small real model. Corrected timers, commands with a step on the display and steps out of your own papers: stand-ins only | Small models' steps are often partly wrong |
| Interpreter | Simulator with Qwen2.5 1.5B; hearing measured with 15 recordings each in nine languages | Two real people; larger models. "Are you allergic to any medicine?" once came out as "Yes, it is an antibiotic" |
| Captions, listening along | Simulator with a recorded meeting of four people. Half of the words came within 2 seconds of being said. 20 to 39 of 100 words were wrong | A real cafe; what 30 minutes do to the battery |
| Talks | Six minutes of a person reading aloud: the place in the script was off by 8 words at worst. A minute of Mandarin: by 11 characters at worst | A room with people; more than a minute in the simulator |
| Practice, decisions, cards, quiz | Simulator with Qwen2.5 1.5B; Chromium | A larger model. Small ones write wrong cards and quiz answers |
| Pictures that explain | Stand-ins that write slowly, untidily or too much; Even's simulator with a stand-in model and a computer voice: all three shapes, swipes, the whole view, a reply cut off at its longest length, a question asked while it grew. A real small model (Qwen2.5 1.5B) gave a picture for 24 of 24 questions, with many wrong facts, before later repairs of how replies are read | A larger model, a cloud service, LM Studio. Chinese in the simulator. A connection that ends without saying why looks like a whole, shorter picture |
| Remember that | Simulator; Chromium | Real Mandarin speech |
| Papers | 117 PDF and Word files made by six programs; 54 files made to cause trouble. Of 30 questions with an answer in the papers, 26 were right at once, 3 found nothing, 1 was wrong. 10 without an answer: nothing was shown | Files saved by Microsoft Word |
| Pictures | A real small model that sees (Gemma 4 E2B); Chromium; simulator. It misread dates in a Chinese notice, and got an allergy question on a menu wrong when "nuts" was misheard. "Tell me more" about a picture: stand-ins only | Whether Even's app opens the phone's camera |
| Large characters, bars, clock | Simulator; four small real models | How fast pictures reach real glasses |
| Hears better | Recordings of people: see the table below. The real model ran on Linux | Cantonese, Japanese, Korean; the model on Windows or a Mac; a slow computer |
| The 19 included apps | Own checks, thousands of random touches, the real locked box, painted pictures. The first seven by voice in the simulator. Look Up was compared with an astronomy program at 2,000 moments | The other twelve in the simulator, except Spin It and My Week, which were opened there by typing. A real night sky; a dinner in real time |
| Building apps | Helper AIs in the place of a paid model: they got what it would get, one attempt each. In the last round of 12 new wishes, all 12 passed the check. A real 7B model: 3 of 8 simple wishes, before the drawn screens | Real cost and waiting time. Whether an app is pleasant or its facts are right is not something a check can tell |
| The locked box | Checks by its author: endless loops, too much memory, floods of messages, names an app must not see | Nobody has tried to break out on purpose. Have somebody else do that before apps from strangers are allowed |
| Connectors | Stand-ins for the services and the sign-in, services that lie included; the made-up calendar in the simulator. For each of the 17 listed services 15 or more everyday sentences, with the model's part played by the check. A small real model (Qwen3 4B, in another program) chose the look-up for a sample: [what came out](lanes/connect-more.md#what-was-tried-and-with-what) | Every real service: what many of them send is guessed. Their answers on real glasses. The sample is far too small to say how often a small model picks right |
| Changing the model or Work IQ with a tool open, forgetting, the encrypted-only tick, a speech server on the internet | Stand-ins for the AI, the speech server and the services. The box that says where words go was also seen in Chromium | A real cloud service or speech server |
| Drawn screens: the first screen, listening, timers, the alarm, focus, lists, steps, a quiz, flash cards, a talk, the yes for a change, and the six apps for work | 31 screens in English and Mandarin, made by the app's own drawing code with made-up words and shown in Even's simulator by a small test page, not by the whole app; a stand-in for the Even app. Help in groups was only painted. Light on a screen: at most 6% of full, except a running timer, whose large digits take 9%, or 13% with hours | How they look on real glasses, the three steps of light included; how fast such pictures arrive there; a blinking alarm and a running timer over time in the simulator |
| The Chinese words | Checks for left-out words, and for one word for each touch | Nobody who grew up with Chinese has read them |
| Screens on the computer and the phone | Chromium on Linux, light and dark, wide and narrow, with the keyboard. **Settings**, **Connectors** and **My things** were also used in Chinese: connecting a stand-in calendar and a stand-in service with a sign-in, adding papers, notes, talks, cards and names. Saving and removing a cloud key: with a made-up key and a stand-in for the company | Safari, Firefox, a real phone, a screen reader; the question the CanUEven window asks when it is closed with a change not saved |
| The first model, from Home | Stand-ins for LM Studio, its command `lms`, OpenAI and Anthropic, with made-up keys; Chromium on Linux: nothing installed, installed but not opened, a Mac with an Intel chip, a nearly full disk, a model too big for the computer | A real LM Studio's first opening; real keys; LM Studio's download links from a real Mac or PC; whether an Intel program on a newer Mac is recognised there |
| The way to the phone: which connection comes first, the card on the phone's page, what Home says when no Even app follows | Made-up lists of connections for Windows, Mac and Linux; the page and Home in Chromium on Linux at phone and computer size, in English and Chinese | A real work VPN, Tailscale or virtual machine; the Even app itself and the steps on the card; the iPhone's switch for the local network; the firewall and sleep settings of a real Windows PC or Mac |
| A start window that stands still | On Linux, in a made terminal held with Ctrl+S: questions were answered, and closing it left no program behind | The click in a real Windows console that holds it; a Mac's own Terminal |
| Start files | On Linux, and by a program on GitHub's Windows machine and Mac: first start, second start, an update. On Linux also, for real: a first start ended outright while the parts were arriving, two starts at once, and updates from 0.5.0 broken off at several moments, with and without internet. Every reason a download can fail: stand-ins only | Double-clicking them on a person's own Mac or PC, also inside a ZIP; Linux on an ARM chip; a Mac with Apple's chip and a Node.js for Intel; Smart App Control; a virus scanner that holds files |

**Hearing, measured.** The share of words (English) or characters (Mandarin) that came out wrong, with the
same 40 recordings of people for each line:

| Recordings | Standard speech model | Hears better |
| --- | --- | --- |
| English, commands at home, recorded across a room | 40% | 24% |
| The same with street and room noise | 61% | 35% |
| English, calls to a bank | 16% | 14% |
| Mandarin, read aloud | 16% | 4.5% |
| The same with noise | 67% | 5.6% |

Two other models, Moonshine base and Moonshine streaming small, hear only English. They made more mistakes
than "Hears better" (41% and 35% on the first line), so one model does both languages.

**Names, measured** with the standard model, which is told the names before it listens. In 31 English
commands with one of the names in them, mistakes fell from 41% to 33%; in 28 without, they went from 39%
to 40%. In 45 Mandarin sentences they rose from 15.6% to 17.1%. So it is told them for English only. Other
languages were not measured. With "Hears better", 220 recordings: 12 names were put right, none was put
in wrongly; with a computer voice that happened once.

**The pictures in these guides** were made on December 22, 2026. The app pictures are painted from the apps' own
drawing code, with made-up names, dates and meetings. The screens are from Chromium with a stand-in for the
model, and the simulator picture is Even's simulator on Linux. None shows real glasses.

**The shortcut (desktop, Applications, app menu).** On Linux the entry of the app menu was made and opened
with `gio` in a terminal on a virtual screen, and the app came up; again after its folder got another name with
odd letters in it (`bridge/test/real-shortcut.mjs`, with `linux-start.sh`). The box was used in Chromium in English and in Simplified and Traditional Chinese, with
made-up answers for Windows and the Mac. **Nobody has tried it on Windows or on a Mac:** there the checks use a
stand-in for PowerShell and look at the files. When `npm test` runs on Windows, Windows itself writes the shortcut into a made-up
desktop; on a Mac, `plutil` looks at the app. Opening it there is what `real-shortcut.mjs` is for. No real
app menu of a Linux desktop has shown it either.

## Older detail, up to December 21, 2026

This is the record up to version 0.5.0 and the days after it, as it was written then. Numbers of checks,
names of screens and wording are from that time.

Tested on Dec 11, 14, 15 and 17, 2026, on Linux, with LM Studio's real server, four real models
(google/gemma-3-1b, qwen/qwen3-1.7b, qwen2.5-coder-7b-instruct and, for 0.5.0,
google/gemma-4-e2b), Even's simulator 0.9.5 and SDK 0.0.16:

- **Spoken questions, end to end.** Recordings in English and in Mandarin, played into
  the simulated glasses' microphone, were turned into text, answered by the model in
  LM Studio, and drawn on the simulated glasses, Chinese characters included. Seven
  recordings (three English, four Mandarin) were all heard in the right language.
  What counts as room noise changed on Dec 18 and was checked on written text only.
- **The app window.** Started for real: Home, a typed question, changing the model,
  language and script, the cloud warning and key check, opening the simulator, the
  "couldn't start" screen and its **Try again**. The screens changed on Dec 18 and
  have since been seen only in Chromium or the checks, not in the app's own window.
- **A fresh copy** in a folder named `Downloads/CanUEven main`, on a machine with no
  Node.js: the start file fetched its private copy, the parts and the window, and the
  app opened. A second start downloaded nothing. Nothing was written outside the folder
  apart from the exceptions listed above.
- **The download from GitHub.** The ZIP that **Code**, **Download ZIP** gives was
  unzipped and started with its start file. It fetched its parts, opened the window,
  started LM Studio's server by itself and answered typed and spoken questions in
  English and Mandarin. From another address on the network, the page for the glasses
  worked and the settings, apps and code were refused. Stopping LM Studio's server and
  bringing it back with the button on Home worked. This pass found and fixed three
  faults: a question asked the moment the model was switched failed, an entry made
  quickly in Settings could be overwritten, and Home kept saying the phone was
  connected after it had gone. Since Dec 18 the app opens before LM Studio's server is
  on; that was checked only with a stand-in for LM Studio's `lms` command.
- **A second pass on the download, on Dec 15.** The ZIP from GitHub was unzipped into a
  folder with a space in its name and started with its start file again. Fifteen checks
  of the screens passed with real models: Home, the model list and saving in Settings,
  an English question and a follow-up, a Mandarin question, thinking shown and then
  wiped, thinking switched off. Six questions were spoken to the simulated glasses with
  natural-sounding recordings, in English and in Mandarin, and all six were heard,
  answered and drawn. Two of them were work questions with Work IQ on, answered through
  the stand-in program and marked `(from Work IQ)` and `（来自 Work IQ）`. With Work IQ
  on and the app behind a stand-in for Tailscale's encrypted address, ten checks passed:
  the QR code led to the encrypted address, the phone page loaded there and answered a
  work question, and the plain Wi-Fi address got only the message that the connection
  is not encrypted. A phone-sized browser on the same Wi-Fi address passed six checks.
  This pass found and fixed two faults. Gemma 3 1B answered a Mandarin question in
  English when the questions before it were in English; CanUEven now asks for Chinese
  with each Chinese question. And Qwen2.5 Coder 7B built a tip calculator with a typing
  slip in its code, which was shown as ready and then reported its error; CanUEven now
  reads an app's code before showing it (without running it) and has the model correct
  a slip once. Checked with the same model: given a small app with a missing bracket,
  it returned a working one in two minutes. If the correction does not work out, the
  app is shown as before, with its error and the fix button.
- **A computer that blocks the app's window, on Dec 17.** The first report from a real
  company PC was that the window program (Electron) was blocked there. With a stand-in
  for such a network, the download was refused, replaced by a page saying "blocked",
  or accepted and never sent. Each time the start window gave one plain reason,
  CanUEven opened in the browser, and the next start fetched nothing. With the block
  gone and the note deleted, the window was fetched and opened as before. From 0.5.0
  the window is fetched only when it is switched on in Settings. What happens when
  Node.js is too old for the window, or a virus scanner still holds its download folder,
  changed on Dec 18 and was checked only with stand-ins.
- **The double click in the simulator, on Dec 17.** In Even's simulator a double click
  left the display blank and deaf to further clicks. The app now puts a screen back
  there that says it was closed, and a click opened it again. What a double tap does to
  a recording changed on Dec 18, and that was not tried in the simulator.
- **Updating from inside the app, on Dec 17.** A copy downloaded on Dec 15 was moved to
  0.4.0 by hand as the guide says, started with its start file, and then updated twice
  from its Settings screen. GitHub was a stand-in on the same computer that served a
  scratch copy of the project the way GitHub does. The check found 0.5.0, the download
  fetched it and compared its 54 files, and the next start installed it, fetched the
  changed parts with npm and opened as 0.5.0. The update to 0.6.0 also removed a file
  that version no longer has. Settings, the phone's key, a built app, the speech model
  and a note of the owner's were byte for byte the same afterwards. In the first attempt
  npm could not reach its registry, which was not planned: the files were put back, the
  app started as 0.4.0, Settings said why, and the next start downloaded nothing.
  **Don't install it**, a network that refuses GitHub and one that cannot reach it each
  gave their message and changed nothing. Before any button was pressed, the stand-in
  had received no request. The changes to updating of Dec 18 have not been through this
  test, nor against the real GitHub.
- **Updating, against the real GitHub.** An older scratch copy asked the real project
  page, downloaded the version published there (50 files, each compared with GitHub's
  own copy) and installed it. The result was identical to that version, file for file,
  with the Mac start file still runnable and the Windows one with its Windows line ends.
  After 0.4.0 was published, the same was done with it: found, downloaded, compared and
  installed. The check saw the new version about five minutes after the push.
- **From 0.4.0 to 0.5.0, against the real GitHub.** A 0.4.0 copy that held the window
  program found 0.5.0 from its Settings screen, downloaded it, and installed it at the
  next start without fetching any parts. It then ran for the browser, said nothing
  about a window and left the program in the folder alone; Settings showed the box
  unticked. Its files were the same as the project's. The same short question took 39
  seconds before the update and under 2 after it, because 0.5.0 leaves out the model's
  thinking.
- **Apps.** In the real app window, with a stand-in for the model: build, play (the ball
  moves, the keys move a paddle), change, the error message with its fix button, delete.
  Undo was checked in the same screen opened in a browser. A test app that tried 13 ways
  out of its box (the bridge, the internet, the rest of the window, saved data, pop-ups)
  was stopped every time. Saying "create a ping pong game" to the simulated glasses
  started a build, and the glasses showed the confirmation. Since Dec 18 Delete asks
  first and an app takes one change at a time; that was seen only in Chromium.
- **Apps with real models in LM Studio.** Qwen2.5 Coder 7B built a two-player ping pong
  game twice. Both play (ball, paddles and keys work) and both have a flaw: the first
  did not fill the window, which led to a better instruction for the model, and the
  second forgets the score after each point. Asked to fix the score, the model added the
  controls text it was asked for but broke the score display, which is why there is an
  Undo. Each build took 10 to 14 minutes on this computer, which has no graphics chip.
  Gemma 3 1B returned a page that was not a game. Cloud models were not tried.
- **LM Studio looked after by CanUEven (0.5.0), with the real LM Studio.** No token was
  saved and none was asked for. A model that had been loaded with room for 8,192 tokens
  was shown that way in Settings and loaded again with 16,384 at the press of the
  button, in seven seconds, as one copy in memory. Asking for an app did the same by
  itself before the model was asked; Gemma 4 E2B then wrote a tap counter in four and
  a half minutes. It counts taps, and its Reset button leaves 1 in place of 0: a small
  flaw of the kind to expect from a model that size. Loading through LM Studio's own chat route gave
  the room asked for and had LM Studio put the model away after an hour without use.
  With thinking left out, Gemma 4 E2B answered a short question in about 8 seconds in
  place of 54, and Qwen3 1.7B in 9 in place of 36, with the same answers; on a model
  that cannot think the setting changed nothing. LM Studio's download route fetched a
  6 GB model with the progress CanUEven shows. Not staged with the real LM Studio: the
  download button on a computer with no chat model at all, because this one had models.
  On Dec 18 the way thinking is left out changed for models that cannot switch it off;
  that was not tried with the real LM Studio.
- **A start with no window program (0.5.0).** In a fresh copy, in a folder with a space
  in its name, the start file fetched the parts without the window's (npm was watched:
  61 requests, none for Electron), said nothing about a window, and the app ran for
  the browser. With the box in Settings ticked, the next start fetched the window's
  parts and the program and opened the window, and the app answered from inside it.
  The start after that downloaded nothing. With the box unticked again, the program
  stayed in the folder and was not started.
- **442 automated checks** (`npm test` in `bridge`, as of Dec 21): access needs the key,
  settings and apps are reachable only from the computer itself, nothing is logged,
  internet addresses are refused, with LM Studio the bridge connects to nothing outside
  the computer while it answers, the cloud option never reveals the API key, a built
  app is served locked down and never with the bridge key, and the Work IQ rules hold
  on both routes. Others are about updates: only a higher version is offered, a
  download is refused for each of 17 reasons (a file that differs from GitHub's, a file
  that would replace the settings, a link, a blocked network, and so on), settings,
  keys, apps and models are never touched, and a failed update is put back. Others are
  about LM Studio and the window: a token is used only when LM Studio asks for one and
  is never shown, the model on offer follows the computer's memory, the room and the
  thinking are set as described above, and the window program is neither fetched nor
  started unless it was chosen, also where an earlier version left it in the folder.
  Since Dec 18 the checks also run the page for the glasses with the real Even SDK and
  a stand-in for the Even app, the built-in speech-to-text with a stand-in for its
  library, and the Mac start file's steps under bash with stand-ins for its downloads.
  They check that the window's safety settings stay in place, that both start files ask
  for the same Node.js and parts, that every file of the project is one the updater
  accepts, and that the file which has GitHub run these checks can only read the
  repository, is handed none of the owner's keys and tries the Node.js the start files
  fetch. Since Dec 18 GitHub runs them on Linux, on Windows and on a Mac of its own:
  see **The checks on GitHub's machines** below.
- **The start files and an update, on GitHub's Windows machine and Mac (Dec 21).** A
  program (`bridge/test/real-start.mjs`) did what a new owner does, in a folder with a
  space and brackets in its name. The first start found no Node.js, fetched it and the
  app's parts from the real addresses, and the app's screen answered: after about a
  minute on Windows and 11 seconds on the Mac (one with an Apple chip). The real speech
  part and its model loaded. A second start downloaded nothing. An update was then
  downloaded from Settings while the app ran, and the next start installed it, although
  that replaces the start file itself; the settings, the phone's key and a note of the
  owner's were byte for byte the same.
  The start after that was an ordinary one on the new version. The update came from a
  stand-in for GitHub and was a scratch copy of this project with a higher number.
  Nobody double-clicked anything, no question was asked, and LM Studio was not there.
  GitHub now does this on both for every change that is proposed.
- **Repairs at a start (Dec 22).** On Linux, for real: one of the app's parts was cut short
  between two starts, and the next start fetched the parts again and opened the screen, in 37
  seconds. Looking at all 8,419 files took about 0.1 seconds. The standard speech model was cut
  short too: it was fetched again from huggingface.co and was ready. A program file that is gone,
  too little room, a failed download, a window closed halfway and another program on the port were tried with stand-ins
  only. The time the look takes on Windows and a Mac is printed by `bridge/test/real-start.mjs`.
  Nobody has seen a real security tool take a file away.
- **A start that goes wrong (Dec 22).** On Linux, for real: on a disk of 3 MB the download of the
  speech model from huggingface.co filled the disk; CanUEven went on running and said so on Home, in
  English and in Chinese (before, it ended with a program error). A port the system did not
  give, a wrong `PORT`, a `HOST` that is not there, a damaged key file and a second start were tried
  too, each with one sentence that says what to do. A disk or a security tool that refuses the file was tried
  with a stand-in. Two first starts at the same moment were tried 12 times: the key in the file was the one of the copy that ran. That Windows keeps ports for itself, and an Apple silicon Mac with a Node.js for Intel
  chips, were not tried on a real computer: only the sentences were checked.
- **The start files, made to withstand more (Dec 22).** On Linux, for real, by
  `bridge/test/real-start.mjs`: in a folder with an awkward name and without Node.js, a first start
  was ended outright a few seconds into the parts. The file was then started twice within a second,
  and the parts were fetched whole, and once. They came without the graphics-card files, and the
  speech part turned a recording of a person into the right words. A real 0.5.0 was updated to
  this version and ended outright 0.3 to 5 seconds into its parts, with and without internet
  before and after: each next start opened the new version or the one before, never none. The
  Windows start file and its step for the parts ran in a Windows command emulator (Wine 9) with
  stand-ins for curl, tar and npm. The emulator does not pass on some exit codes and lacks part
  of `findstr`, so a few lines were replaced for that. The Mac steps also ran with bash 3.2. The same
  `real-start.mjs` is written for Windows and the Mac, but had not run there when this was written.
- **More questions to the simulated glasses (Dec 21).** On Linux, with the real
  speech-to-text and a very small real model (Qwen2.5 0.5B) at LM Studio's address:
  a computer voice with chatter and rumble mixed in, at two strengths, was heard word for
  word. A long answer filled the display and scrolled. Saying nothing gave
  `I didn't hear anything`, also when nobody tapped and the microphone stopped by itself
  after 30 seconds. A double tap left the app. Two Mandarin sentences, read out by real
  people, were recognised as Mandarin and answered in it, but several words in each were
  misheard. A robotic Mandarin voice was not understood.
- **Microsoft's real Work IQ program, up to the sign-in.** CanUEven started the real
  program (version 1.0.1), listed its tools and offered the model only the one that
  asks. The computer was not signed in to Microsoft and the licence terms had not been
  accepted, so the program refused; CanUEven passed that on with the line to run,
  saved nothing, and did not accept the terms itself.

Checked only with stand-ins:

- **The Windows start file** ran through ten situations in a Windows command emulator
  (first start, later start, no Node.js, a failed or tampered download, and so on), and
  on Dec 17 through being replaced while the app runs, which is what an update does to
  it. For 0.5.0 it ran through three more there: a new copy (the parts are asked for
  without the window's), a later start (nothing is asked for), and a copy that holds
  the window's parts from an earlier version (they are kept). Since Dec 21 the ordinary
  starts and an update also run on GitHub's Windows machine, as described above. What
  happens when a download fails has still run only in the emulator, and on Dec 18 the
  file was changed to stop at once when Node.js is still too old after a failed fetch;
  that change was only read and checked as text, not run. It has not run on a person's
  own Windows PC, or on one with an ARM chip.
- **An update on a person's own computer.** On GitHub's Windows machine and Mac it works
  (see above). Replacing files while a virus scanner looks at them, which Windows
  computers do, is tried again a few times; that has not run on a real Windows PC.
- **The Mac start file, when a download fails.** That has run only with stand-ins. The
  ordinary starts and an update ran for real on GitHub's Mac, as described above. Nobody
  has double-clicked the file on a Mac, which is when macOS asks for permission, and its
  part for Intel Macs has not run on one.
- **LM Studio that asks for a token.** Only a person can switch **Require
  Authentication** on in LM Studio's own window, which this test computer does not
  have. What CanUEven says when a token is needed, refused or accepted was checked
  against a stand-in that answers the way LM Studio's documentation describes.
- **OpenAI and Anthropic.** Requests, and since Dec 17 the list of models a key can
  use (17 checks of the Settings screen in a browser), were checked against local stand-ins that follow
  the companies' published formats, not against the real services. Since Dec 18 the
  OpenAI list leaves out models that cannot answer here; only that filter was checked.
  With no LM Studio on the computer at all, the app still started, said what was
  missing, and answered questions once OpenAI was chosen in Settings (again with a
  stand-in).

- **Work IQ beyond the sign-in.** A stand-in that repeats the real program's start-up
  answer, tool list and licence refusal returned made-up work information. Through a
  real bridge and a real LM Studio, Qwen3 1.7B looked up two English work questions and
  a Mandarin one, answered from what came back (the Mandarin one in Mandarin), and left
  "What is the capital of France?" alone: four out of four. Qwen2.5 Coder 7B looked up
  the first work question correctly, then answered "Do I have any unread mail?" from
  imagination without a look-up, which is why every answer now says whether it was
  looked up. The LM Studio way was checked against a stand-in that answers the way LM
  Studio's documentation describes; a real LM Studio that had not been set up for it
  refused the switch at once, naming the two settings to turn on, and nothing was
  saved. The Work IQ changes of Dec 18 were not tried with a real LM Studio.
- **What changed on Dec 18, 2026.** Many small fixes. On the glasses and the phone page:
  the microphone no longer turns on by itself and always goes off 30 seconds after it is
  asked for, a slow answer is no longer called a Wi-Fi problem, a long answer keeps its
  Work IQ line, an answer cut off by the length limit ends in "...", formulas keep their
  meaning (6/(2+1), 2 x 3) while the formula rules leave a Windows file path (`C:\...` or
  `\\server\...`) as it was written up to its first space, answers come in the Chinese
  characters chosen in Settings, the Enter that picks Chinese characters no longer sends
  the question, a typed question waits while the microphone is starting or on, the
  glasses say what to do when no answer comes and when LM Studio is still starting, and
  a screen reader reads the answer out. Speech: plain words when the speech model, a speech
  server or a speech command fails, recordings over 30 seconds are refused, room noise
  is less often taken for a question, and a recording no longer stays on the disk when
  CanUEven is closed while it is being turned into text. The app's screens: the app
  opens while LM Studio is still starting, Home says plainly when LM Studio cannot be
  started, when the chosen model is gone from it and when CanUEven has stopped, and
  names the port a firewall may block; Settings keeps a speech language chosen in the
  settings file and the first line of one saved by Notepad; the screens are easier to
  see, fit narrow windows and tell a screen reader what happened. LM Studio and the
  cloud: a stalled or blocked service gives up in time and says what to do, a model that
  will not load is not retried every half minute, and a server that tries to pass a
  question or a recording on to another address is refused. Apps the AI builds: no way
  out through WebRTC, code kept as the model wrote it, Esc always reaches the Close
  button, Delete asks first, a failed change says so beside the app, and a question that
  only mentions a game or an app gets an answer, not a build. Work IQ and the
  encrypted-only rule: "(from Work IQ)" only when Work IQ was really asked, switching it
  off also stops a question under way, and a phone on plain Wi-Fi, or a device posing as
  one on the VPN, gets no company text. Privacy: the conversation and Work IQ's last
  error are forgotten after the idle time and after Reset, a failed question is kept out
  of the start window and the Even app's console, and only the app's own screen can
  change settings. Updating and starting: an older download is never installed, a failed
  or cut-off update leaves the copy whole and says why, a second start opens the running
  copy and leaves a waiting update alone, and the Windows start file stops at once when
  Node.js is still too old after a failed fetch. Four more came later that day, while
  the checks were set up on GitHub's machines and the changes were reviewed (see **Found
  and mended that day** below): on Windows, where the app used to say that it had
  stopped, a Work IQ program that is not on the computer is now said to be missing, as
  on a Mac; a question asked while the Work IQ program is still starting waits for that
  start; a start that failed no longer makes the next one fail; and a Work IQ program
  that was stopped after a failed start can no longer be mistaken for the one started
  after it.
- **How the changes of Dec 18 were checked.** At first on Linux only, with the automated
  checks, which use stand-ins for LM Studio, OpenAI, Anthropic, GitHub, Microsoft's Work
  IQ program, the speech part, the Even app and the window program. The whole set, then
  432 checks, ran with Node.js 22 and with Node.js 20.17.0, the oldest the app accepts,
  and passed with both. For most changes the new check was shown to fail on the code
  from before. Home, Try it, Apps, Settings, the "couldn't start" screen and a built app
  were also driven in a headless Chromium browser, the page for the glasses ran with the
  real Even SDK 0.0.16, and the Mac start file's steps ran under bash. At the end, the
  app's screen and the phone page were opened once more in that browser against a
  stand-in for LM Studio: a typed question was answered on both, an app was built and
  opened, and the log and the data folder held no question and no answer. The screens
  were measured there at window sizes from 320x480 to 1440x900: none can be scrolled
  past its end into an empty page, and a reload of Home, Apps or Settings no longer
  hides the menu. Try it still moves down to its question box when it opens, and in a
  narrow, short window that puts the menu and the heading above the top edge. The
  tidying of answers was compared on generated text: in 300,000 sentences that mix
  formulas (also ones with a letter, a colon and a backslash in them, such as
  `f:\mathbb{R}`) and prices in dollars with Windows paths that have no space in them
  (folders named like formula signs or starting with a bracket, and shares such as
  `C$`), no path was changed.
- **What that does not show, for Dec 18.** No real model answered a question. No LM
  Studio, real OpenAI or Anthropic service, Microsoft sign-in, glasses, phone, Even app,
  Even's simulator, Mac or Windows PC was used, and the Windows start file was not run
  at all, not even in the Windows command emulator. (Later that day the automated
  checks, and only those, ran on Windows and on a Mac at GitHub: see the next three
  points.) No screen reader, phone keyboard, Chinese input method or browser other than
  Chromium was used either. What matters only on Windows or a Mac (a Work IQ program in
  a folder with a space in its name, which a stand-in has since tried at GitHub, file
  names that differ only in capitals, whether the firewall asks about Node.js when an
  update is installed) was judged from the code, and so was where the start files keep
  Microsoft's Work IQ program (`bridge/.local/npm-cache`). A known limit: a Windows path
  in an answer is looked after only from its drive letter or `\\server` up to its first
  space, and only against the formula rules. After a folder such as `Program Files`, or
  in a path that starts with neither, a folder named like a formula sign (`pi`, `ge`,
  `times`) or starting with a bracket is still shown changed, and so may a path written
  between the two marks of a formula or between two dollar signs. Markdown marks such as
  `~~` are taken out of a path like anywhere else. And one letter, a colon and a
  backslash look like a drive: a formula written right after them (`x:\(a+b\)`) keeps
  its marks, and inside a formula (`\(a:\frac{1}{2}\)`) the marks are taken out but
  the fraction stays as the model wrote it, and so do other formula signs such as
  `\times` up to the next space (in Chinese written without spaces, the rest of the
  line), while the marks around later formulas there may still be taken out. With
  dollar signs for marks, the dollar signs stay too unless the letter and the colon come
  right after the first one: `$g\circ f:\mathbb{R}\to\mathbb{R}$` is left as it was
  written. Two prices on one line can lose their dollar signs when a formula stands
  between them: `$5, so \(3\times5\) is ($15)` is shown as `5, so 3 x 5 is (15)`, and in
  Chinese `每个$5，所以\(3\times5\)是$15。` loses both as well. A link is shown as
  its words only where its address reads like an address: one to a folder with no file
  ending (`docs/readme`), to a name with a colon that is no usual kind of address
  (`nas:8080`) or to one bare word is left as it was written, because a sum such as
  `[2+3](a/b)` looks the same. The checks show that CanUEven does what was meant with
  the stand-ins; whether the real programs, glasses and computers answer the way the
  stand-ins do is still open.
- **The checks on GitHub's machines (Dec 18).** Until that day the automated checks had
  run on Linux only. Since then GitHub runs them on machines of its own when changes are
  proposed for the project (a "pull request"). On Dec 18 the machines were Linux (Ubuntu 26.04) with Node.js
  20.17.0, 22.24.0 and 26.15.1, and Windows Server 2025 and a Mac with Apple silicon
  (macOS 26), each with Node.js 22.24.0, which the start files fetch, and with 26.15.1,
  the current LTS version that day. GitHub moves on to newer systems and to the newest
  LTS version by itself, so later runs may name others. At the end of that day, on Linux
  and on the Mac all 437 checks ran and passed, the Mac start file's steps among them.
  On Windows 418 ran and passed. The other 19 are left out there, and the report of a
  run gives the reason for each: fifteen have a stand-in that is a small script only
  Linux and a Mac can run (for LM Studio's `lms` command, for the program that opens the
  browser, for npm and for the window program), two stop the app in a way that Windows
  does not let it notice, one is the run of the Mac start file, and one puts a stand-in
  in the place of Windows' own Command Prompt, which Windows has for real. GitHub does
  not always have a Mac free: more than once that day it gave up after waiting 15
  minutes for one, and such a run shows as failed although no check failed. It then has
  to be run again, and twice that day the second try found no Mac either.
- **Found and mended that day.** The first run on Windows found two faults, both mended.
  One was in the app: for a Work IQ program that is not on the computer, it said
  "stopped (code 1)" and a sentence from Windows itself, where a Mac says that the
  program was not found and needs Node.js. The other was a check that allowed too little
  time on a slow machine. Since then a check on Windows also starts a stand-in for the
  Work IQ program, kept in a folder with a space in its name, through the real Command
  Prompt, the way the real program is started there, and gets its answers. Trying
  Node.js 26 beforehand had shown five checks of the settings file failing. What the app
  does was not affected; the settings now come back in the same form with every Node.js.
  Reading the changes again turned up two older faults in the app as well, which no run
  had shown. When the Work IQ program failed to start, a question asked right after
  could fail too, because the app took the end of the first program for the end of the
  second. And a question asked while the program was still starting was sent to it at
  once, before the program had answered its start. Now it waits for the start, and if
  the start fails it is told why at once. A review of these changes then found a third
  older fault, close to the first: when a start failed, the app stopped that program,
  but for half a second it could still be taken for the next one. Its last error words
  showed up in the next one's error message, an error it sent could make the next start
  fail, and when it asked the app something, the answer went to the next program. Now
  the app ignores what a stopped program still sends, and an error message holds only
  the words of the program it is about. Checks with stand-ins cover these three older
  faults, on all three systems. One more run then failed on one Linux machine, again
  because of a check: it gave the glasses page a time limit of 600 ms and expected the
  limit to last no less than that, to the fraction of a millisecond. The page may end
  it up to three milliseconds early. The check now allows for that.
- **Found and mended on Dec 19.** An older fault in Settings, found while the changes
  above were reviewed. When a save was still being checked (by a cloud service, by LM
  Studio or by the Work IQ program) and the settings were saved again from another
  window, the first save could finish last and put its older choices back into use.
  Settings and the settings file then showed the newer ones. Work IQ could stay in use
  after it was switched off there, until the next save or the next start. Now the save
  that comes in last is the one that counts. An earlier one that is not finished saves
  nothing and says so, and the later one does not wait for it. Three checks with
  stand-ins cover this, which makes 440 checks.
- **What those runs do not show.** They use the same stand-ins as on Linux, so no LM
  Studio, model, glasses, phone, Microsoft sign-in or window program took part, and
  nothing was double-clicked. The Windows start file was not run, and the Mac one only
  with stand-ins for its downloads. GitHub's machines are fresh ones in a data centre,
  not a company laptop: no security tool, firewall question or locked-down account stood
  in the way. And what 17 of the 19 left-out checks cover has still not run on Windows:
  starting LM Studio through `lms`, opening the browser, the start with and without the
  window program, and stopping a speech command and the Work IQ program when CanUEven is
  closed.
- **Tried as a whole on Dec 21, on Linux.** The app was started as a person starts it
  and used in a real browser: Home and its code, questions, the language and Work IQ in
  Settings, two Settings windows at once, building and using an app, a narrow screen.
  The other settings were not all tried there, and no cloud service was. It also
  ran in its own window, was stopped and started again, and asked GitHub for a new
  version. A recording of a person speaking went through the glasses simulator, the
  built-in speech-to-text and a small real model (Qwen2.5 0.5B), and the answer appeared
  on the simulated glasses. The model ran in another program that answers at LM Studio's
  addresses, not in LM Studio, and Work IQ was made up. This showed one small fault:
  with a phone connected over plain Wi-Fi, Home went on saying "The phone is connected"
  for up to half a minute after Work IQ was switched on, although that phone got no
  answers any more. Home now says so within a few seconds, and one more check covers it.
- **Settings that keep up (Dec 21).** When two Settings windows save at once, the one
  whose change was not saved used to ask for a reload. It now waits for the other save
  and shows the settings as they are by itself. And what you change after pressing Save,
  while a slow save is still being checked, now stays on the page, which says that it is
  not saved yet; before, it was wiped. Both were tried in a real browser with two
  windows, and one more check covers them: 442.

Not tested, because it needs things that weren't available:

- Real G2 glasses and the real Even app on a phone.
- A Microsoft sign-in and a real work question answered by the real Work IQ: that
  takes an account in a company that has Work IQ. Microsoft's program was run on Linux,
  not on a real Mac or Windows PC. LM Studio's permission for connected servers can
  only be switched on in its desktop app, so that side was not tried either.
- LM Studio's desktop app on a Mac or Windows (the test used the same server without
  its window).
- A real Tailscale network.
