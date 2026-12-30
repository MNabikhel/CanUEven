# What was tested, in detail

The short version is in [README.md](../README.md#what-was-tested-and-what-was-not). This page says how
each part was tried, with what, and what nobody has tried. Most of it was written up for version 0.6.0, on
December 22 and 23, 2026; what is new in 0.7.0 was added on December 26 and 29, and what is new in 0.7.1 on December 29, what is new in 0.7.2 on December 29 and 30, and what is new in 0.7.3 and 0.7.4 on December 30. Many parts were tried on their own,
before the finished version was put together. The automated checks were run on the finished version.

**One person has used version 0.7.0 on a Windows computer with the real LM Studio,** on December 29, 2026. Questions
were answered. LM Studio's own window did not open; with a test version of 0.7.1 it did, the same day. That was ordinary use, not a test of every part: where this page says that
something was not tried on Windows or with LM Studio, nothing more is known about it than before.

**One person with real G2 glasses has tried CanUEven.** Two things confused them. A vision model (one for pictures) was in
use in LM Studio, so that CanUEven seemed broken. And the QR code disappeared, and they had trouble getting it back. Which model it
was is not known, nor whether the display, the taps, the microphone and the answers worked. So nothing on this page counts as
working on real glasses. Where it says that real glasses, a real phone or the real Even app were not tried, nothing more is known than before.

**What is new in 0.7.4.** All of it was checked on Linux with stand-ins, and none of it on real glasses, in the real Even app, with a
real model in LM Studio, or by hand on Windows or a Mac. No native reader has read the new Chinese words:

| New | Tried with | Not tried |
| --- | --- | --- |
| Choosing the one model that always answers, and making room for it | The real server and Home in a browser (Chromium), with a stand-in for LM Studio that has a set amount of memory | A real LM Studio, two models that both fit but slow the computer down, a model that was loaded in LM Studio under a name of its own |
| **Show the code for the phone**, in one place under the title of Home | See [the code that hides after the scan](#screens-on-the-computer-and-the-phone) | A phone that really locks |
| "Is the computer asleep?" | Checks, and Chromium with the real page and server. Sleep was played by freezing CanUEven: the words came after about 15 seconds | A computer that really sleeps, a real phone and Wi-Fi |
| What the chat on Home says while no AI answers: no model, a download, LM Studio starting or off, too little memory | Checks, and Chromium with a stand-in for LM Studio. Too little memory was a server that was told it has 4 GB | A computer that really has so little, a real download |
| "Thanks, that's all", "forget what I said", questions about privacy, two orders and a question in one sentence, one reminder at two times | Typed sentences, old version against new, with the real server and the code of the glasses: about two thousand, most of them around "Thanks, that's all" | A real voice, a real AI |
| Lists, timers, captions and listening along: what the lowest line says, and where a list goes on | Checks, and Even's simulator in English, the captions there with a computer voice | A person's voice, the Chinese screens in the simulator |
| The whole version, end to end, by AI helpers, not by people; most of the faults they found are repaired, most of the rest is in [the known faults](known-faults.md) | A real update from 0.7.3 to 0.7.4 on Linux, with a stand-in for GitHub: settings, notes, a reminder and an app were still there. The programs that try a first start and a day with the app. Even's simulator. Home and the phone's page in Chromium with several models in a stand-in for LM Studio, one of them for reading text in pictures. About 660 sentences, old version against new | All of it again after the repairs: each repair was tried by itself. Windows, a Mac, the real GitHub |
| Apps: Ready Together goes on when you look back at the list, a line when a change hides what an app had saved, the question whether an app is for the glasses or the computer | Checks, and Chromium | An app built by a real model, the real Work IQ |
| A question that was deleted on the computer and then stopped goes from the glasses too | Checks with the phone's real page and made-up glasses | A real phone |
| The text for IT, on Home and in the start window; a certificate that is refused when looking for an update | Chromium, stand-ins for a network that refuses, and the start file on Linux against a stand-in that refuses the download. The Windows start file was only read and checked as text | A real company network |

**What is new in 0.7.3.** None of it was tried on real glasses:

| New | Tried with | Not tried |
| --- | --- | --- |
| Work IQ switched off, or "This conversation" deleted: the answers go from the glasses at that moment | Checks: the real server and the phone's real page with made-up glasses, slow connections and glasses that take long for a screen, with stand-ins for LM Studio and for Microsoft's program. In a real browser only the first form of it, before the last repair | The real Work IQ, a real phone |
| An app that is closed at once loses nothing it kept | Checks: the real box an app runs in, closed in the same moment as its new screen came | Real glasses |
| An app cannot fill the memory | Checks on Linux: apps written to take more and more, over many turns and within one. The 28 apps that come with CanUEven, in English and Chinese, used at most about 6.5 MB of the 32 | A person's own computer with little memory |

**What is new in 0.7.2.** The speech model does not arrive on every computer; which of the reasons below is the usual one is not known:

| New | Tried with | Not tried |
| --- | --- | --- |
| Why the speech model does not arrive, in the start window and on Home | Checks on Linux: the real server with real encrypted servers on the same computer in place of huggingface.co and of the server it hands the files on to: not found, cut off, refused, a web page, broken off half-way, silent, sent on to a block page of the network, with and without a proxy, and a proxy that says no, wants a sign-in, cannot get there or hangs up. Mostly with a stand-in for the speech library; many causes with the real one too, also with no network at all | A real company network |
| Certificates the computer trusts | Checks on Linux with a made-up authority, in Node.js 22.23, 24.22 and 26.15, also with a certificate for another name and an unknown one; Node.js 20.17, which cannot do it, says so. A list that takes long to read, as on some company Macs, with a stand-in that takes three seconds: Home went on answering. The real speech model was fetched once from huggingface.co through a proxy that leaves the certificates as they are | The keychain of a Mac, the certificate store of Windows, a company's real certificate |
| The start window: how to start it the next time, an old copy that is still open, a download that stands still | Checks and by hand on Linux, with the real start file, a made-up newer version and servers that answer nothing, late or half | A person's own Mac or Windows PC, a network that scans files |

**What is new in 0.7.1.** All of it was checked on Linux with stand-ins, and none of it on real glasses, on a person's own
Windows PC or Mac, or in a real company network:

| New | Tried with | Not tried |
| --- | --- | --- |
| "Hears better" with one press, and "Try again" | Checks: the real server with a stand-in for the download site that sends the model, breaks off or refuses it, and the button's own code with a made-up page | A company network that really refuses it |
| Which AI the phone names, and what is held back | Checks: the phone's real page with made-up glasses, and the real server with a stand-in for OpenAI that records every request. Typed, spoken, a list, a message and an app that asks the AI | A real key, a real phone |
| "Build it" while a choice is not saved | Checks: the screen's own code with a made-up page, for OpenAI, Anthropic and GitHub Copilot | A real key |
| Last Time: a tap after a question | Checks: the app's own code with a stand-in for its locked box, in English and Chinese, asked while it was open and while it was closed | Real glasses, a real voice |
| LM Studio opens with its window | Checks with stand-ins, and the real LM Studio 0.4.32 on Linux up to its welcome screen. On one Windows computer the window opened | A Mac, LM Studio with a model loaded this way |

**What was new in 0.7.0,** and where this page says more:

| New | Tried with | Not tried |
| --- | --- | --- |
| Try it first, on Home | A browser (Chromium) on Linux, no AI and an empty folder | Safari, Windows, a Mac |
| [Your day on the first screen](#on-the-glasses) | Checks and Even's simulator | Real glasses |
| [Take it along](#screens-on-the-computer-and-the-phone) | A browser with a real clipboard, and the simulator | Real glasses, a real phone, the clipboards of Windows and Mac |
| [Orders in your own words](#the-assistant-with-a-real-model) | One small real model, 120 sentences the builders had not seen | LM Studio itself, ChatGPT, Claude, more than one spoken sentence |
| Sentences that now change nothing, saying more while an app is made, "undo" in the chat line | Written sentences with stand-ins | A real voice, a real AI |
| [Hiding from listeners on the same Wi-Fi](#the-same-wi-fi) | A program that recorded everything, on Linux | A real phone, the real Even app, a review from outside |
| Timers, lists and today's reminders that come back after a reload or a new scan | The real page and server with a made-up phone; thousands of random courses with slow and lost answers | A real phone that sleeps, a real day |
| Words and answers that come sooner | Timed with a robot voice on Linux with 4, 2 and 1 processor cores, old and new in turns: 2.6 seconds of speech took about 0.7 / 2.3 / 3.8 seconds. The same words were heard in 139 recordings | Real glasses, a real LM Studio, human voices, a really slow computer |
| Lists, the time of day and step by step on the glasses | Even's simulator, in English and in Chinese (typed) | Real glasses |
| Orders to "the timer" and to a named one | 31 orders in English and Chinese with a timer, a reminder, both, two of each and one that has just rung, and about 7,300 practice sentences, old against new; with a stand-in for the AI | A real voice, a real AI |
| The first steps on Home, "No connection" and "Connected again" | A browser and the glasses' real page, with stand-ins for LM Studio, its download and the phone; parts of it in Even's simulator | Real glasses, a real phone and Wi-Fi, a real LM Studio and a real download, Windows, a Mac |
| The line at the bottom of the computer's page, what rings or arrives on every screen, and "put that on my computer" | The real page in a browser (Chromium) on Linux, at three widths, in English and in both Chinese scripts, and the real server with stand-ins for the AI, the connected services and the glasses. Two AI helpers tried to break it: a double click, two windows, and questions from the glasses and the computer at the same moment, also with two made-up phones | Real glasses, a real AI, a real connected account, a screen reader, Safari, Windows, a Mac |
| What is new in the apps that come along | Written sentences and a made-up calendar | Real glasses, a real calendar |
| [GitHub Copilot](#lm-studio-cloud-services-and-work-iq) | GitHub's real program against a stand-in for GitHub | A real key |

"Stand-in" means a small program that answers the way the real one is documented to. "Simulator" means
Even's simulator (0.9.5): virtual glasses on a computer. "Painted" means a picture made by the drawing
code and looked at. "Helper" means an AI helper, not a person.

| What | How it was tried |
| --- | --- |
| The rules and every tool | Automated checks, with stand-ins for everything outside CanUEven |
| Questions and tools on the glasses | The simulator on Linux, with computer voices, recordings of people and typing |
| Screens on the computer, the page on the phone | Chromium (a web browser) on Linux |
| The 28 included apps | Their own checks and painted pictures; most also random touches; some in the simulator. The newest nine: see [Apps](#apps) |
| Building apps | Helpers in the place of a paid model; one real 7B model |
| Calendars and other services | Stand-ins and a made-up calendar |
| LM Studio | Its real server on Linux with small models, up to version 0.5.0; later with small models in another program, or stand-ins. One person used 0.7.0 with it on Windows |
| Hiding from listeners on the same Wi-Fi | A recorder between Chromium and CanUEven, and between a made-up phone and CanUEven. See [below](#the-same-wi-fi) |
| Start files and updates | For real, by a program, on Linux; GitHub is set up to do the same on its Windows machine and Mac |

## Nobody has tried

- Real G2 glasses with the real Even app, writing down what works. One person has tried CanUEven with real glasses
  ([above](#what-was-tested-in-detail)), but what worked is not known.
- A real Microsoft sign-in with a real work question to Work IQ.
- A real cloud key: no paid AI service has answered a question or built an app. Real cost and waiting
  time are unknown.
- A real account at any connected service: no calendar, to-do list, notes service or anything else.
- Breaking out of the locked box for apps on purpose. Have somebody else do that before apps from
  strangers are allowed.
- Reading the Chinese words: no native Chinese reader has. The interpreter's other languages have not
  been read by native speakers either.
- CanUEven used by hand on a Mac, or LM Studio's own window together with CanUEven on a Mac, or with
  a model loaded.
- A real Tailscale network, work VPN or virtual machine.
- A screen reader, Safari, Firefox, or a Chinese input method.
- Living with it: a noisy kitchen, a real meeting, two people speaking two languages, a whole day's battery.

**No reports from the speech library.** On GitHub's Windows machines, Windows itself lists no source of
reports for the running library once CanUEven's switch is set, and lists one without it
(`bridge/test/windows-reports.test.mjs`). The switch is one the library has for its own tests and does not
promise to keep; the same file checks that the library still has it. The Windows run of the start file
plays a recorded sentence to the app and compares the words, and fails if it cannot
(`bridge/test/real-start.mjs`). This was not looked at on a person's own PC.

## The automated checks

`npm test` in `bridge` runs them. The last full count written down is of version 0.6.0, from Linux, on
December 23, 2026: 4,501 passed, 0 failed, 5 left out. There are more checks now. Shortly before that count, about 13,900 made-up cases were run side
by side with an earlier version, and 27 made-up evenings were played on both, always with stand-ins and
without glasses. What is still wrong is in [the list of known faults](known-faults.md).
The stand-ins are for LM Studio, the cloud services, GitHub, Work IQ, the Even app, the connected services
and the window program. For most faults that were found, a check was shown to fail before the fix and to
pass after it. GitHub is set up to run the checks on its own Linux, Windows and Mac machines for every proposed change, and
on each of the three to use the start file for real and to live a day with the app
(`.github/workflows/checks.yml`). A few checks are left out on Windows, and the report of a run says why.
This page does not say how the newest version did there: the run's own page on GitHub does.

## The same Wi-Fi

What it is, and what it cannot do: [security.md](security.md#the-same-wi-fi).

- **A recorder stood between phone and computer** and kept every byte. With an old code it had the key, the
  question, the sound and the answer; with the new code none of them, also not packed or written another way
  (`bridge/test/sealed.test.mjs`). The same was done with the real page in Chromium, over a network address.
- **What was recorded was sent again,** changed, cut short or mixed with rubbish: nothing was answered or done.
- **All that the phone's page can ask for** gets the same answer as before (`bridge/test/sealed-use.test.mjs`).
- **Speed,** in Chromium on Linux with a slowed-down processor and network, the middle of seven tries: the first answer
  came 4 to 17 thousandths of a second later than before, and the page opened 0.14 to 0.17 seconds later. In another
  browser engine without its fast compiler, as an iPhone may run such a page, a short question cost about a thousandth of a second
  and half a minute of sound about a fifth of a second. No phone was measured.
- **Even's simulator (0.9.5)** hands the part behind `#` to the page: a spoken question went sealed from the simulated
  glasses to the model and back (`test/run-simulator-test.sh`). A whole made-up day with a sealed phone worked too
  (`bridge/test/real-day.mjs`). Whether the real app does is not known. Both ways
  were tried with a made-up phone.
- **Not tried:** a real phone, the real Even app, a real Wi-Fi with a real listener, and a review by somebody
  outside this project. Nobody but its builder has tried to break it: two helpers were to do that, but the safety filter of the
  tool they run on stopped them before they reported anything. That somebody who tampers with the network can still read everything is not a fault that was missed:
  this way cannot stop it.

## On the glasses

The simulator was used on Linux with the real speech part. The model there was a small real one (Qwen2.5 of
0.5B or 1.5B, run by another program at LM Studio's address) or a stand-in. A computer voice spoke most
sentences, and it is often misheard. Mandarin from a computer voice is not understood at all, so most
Mandarin screens were tried by typing.

| Part | Tried | Not tried, or known to be weak |
| --- | --- | --- |
| Answers in pages, changing an answer | Simulator with a small real model; Chromium | A real voice. "No, I said Australia" was misheard in most tries with a computer voice; the menu always works |
| Touches | Simulator: tap, swipe, double tap, hold, menu | Late taps, lost screens, the message that the menu can't change a screen, the question whether to leave, Even's menu over the tools, and holding inside them: only with a stand-in for the Even app |
| Taking the glasses off | A stand-in for the Even app | The simulator cannot report it |
| Sums, times, dates | About 3,600 written sentences, results worked out again with another program; 44 recordings in the simulator | Of 36 sentences in a computer voice, 23 were heard well enough. None of the others got a wrong exact answer |
| Timers, steps, focus, breathing | Simulator with a small real model. Orders as spoken in a kitchen (a time put right in the middle, "never mind" at the end, "the potatoes need five more minutes"): written sentences with stand-ins only. Corrected timers, commands with a step on the display and steps out of your own papers: stand-ins only | Small models' steps are often partly wrong |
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
| Drawn screens: the first screen, listening, timers, the alarm, focus, lists, steps, a quiz, flash cards, a talk, the yes for a change, and the six apps for work | 31 screens in English and Mandarin, made by the app's own drawing code with made-up words and shown in Even's simulator by a small test page, not by the whole app; a stand-in for the Even app. Help in groups was only painted. Light on a screen: at most 6% of full, except a running timer, whose large digits take 9%, or 13% with hours | How they look on real glasses, the three steps of light included; how fast such pictures arrive there; a blinking alarm and a running timer over time in the simulator |
| Your day on the first screen | Ten made-up days played minute by minute in checks; painted screens in English and both Chinese scripts. Two helpers (AI, not people) who had not seen the code read six painted screens at a glance: all right, where the old first screen told them nothing. A made-up day was played in Even's simulator in English and Chinese, with a timer, and with the connection cut and back; the clock was moved and the meetings were handed to the page by the test. There too: a reminder set and removed on the computer, with a card taken along and a timer; and with no AI chosen, a timer, a list and a card, in English and Chinese | Real glasses; people; a real calendar |
| Free times ("When can we meet?") and the brief ("Brief me on Priya") | Checks with made-up calendars, lists, notes and papers; the simulator with made-up data. A helper who had not built the brief read it (ten faults) and another tried it as a wearer (five), all mended | A real calendar or to-do account; speech from a person. The repairs after the wearer's try were seen in checks only |
| Apps that hear a sentence while they are not open ("I just watered the plants") | Checks. A helper who built none of it tried it in Chromium and the simulator, with a stand-in model and typed sentences | The last repairs were checked by tests only. Real speech, a real model, Work IQ or a connected service |

Also seen with the real speech part and Qwen2.5 0.5B (December 21): a computer voice with chatter and rumble
mixed in was heard word for word, saying nothing gave "I didn't hear anything", and the microphone stopped by
itself after 30 seconds. Two Mandarin sentences read by real people were recognised and answered in Mandarin,
with several words misheard. Earlier, with real models in LM Studio, seven recordings in English and Mandarin
went from the simulated microphone to an answer on the simulated display.

Known limits:

- A picture answer: an English picture for a Chinese question is not noticed, a list of tips is drawn as
  steps, and stations saying "up" or "down" show a dot, not an arrow. How the newer, bolder look
  of the pictures looks on real lenses is not known.
- Apps that hear: two apps can fit one sentence ("I took my vitamins"), and then "Which one?" comes. A timer
  that rings while an app asks you to tap drops the question, and nothing is done.
- "Last Time" still reads some ways of saying a time wrongly, for example "a week ago on Sunday" or
  "in March". It and "Promises" were checked with tables of sentences, not with real speech.
- Free times: "Show me more" and "in January" are not understood.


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

**"Hears better" on older processors.** Up to version 0.6.0 it wrote no word on a computer whose processor
lacks a feature called VNNI, as many older laptops do. The file has been repaired where it comes from, and CanUEven now
notices such a model and downloads the repaired one. Tried on one Linux computer with that feature hidden
from the program: before, no word in 280 recordings; after, 22% of the words wrong in 120 English
commands and 3% of the characters in 80 Mandarin sentences, about as many as with the feature. No real older laptop was tried.

**Names, measured** with the standard model, which is told the names before it listens. In 31 English
commands with one of the names in them, mistakes fell from 41% to 33%; in 28 without, they went from 39%
to 40%. In 45 Mandarin sentences they rose from 15.6% to 17.1%. So it is told them for English only. Other
languages were not measured. With "Hears better", 220 recordings: 12 names were put right, none was put
in wrongly; with a computer voice that happened once.

## Apps

- **The first 19 included apps:** own checks, thousands of random touches, the real locked box, painted
  pictures. The first seven were used by voice in the simulator, and Spin It and My Week were opened there
  by typing. The other twelve were not. Look Up was compared with an astronomy program at 2,000 moments. A
  real night sky and a dinner in real time were not tried.
- **Home By:** own checks, among them a second calculation written separately that agreed with the app on
  10,000 made-up days, and pictures from Even's simulator with made-up data. Real glasses, real voices, LM Studio
  and a real calendar or to-do list were not tried.
- **The eight picture apps** (Far Windows, Door Run, Big Climb, Money Tank, Paper Kites, Fridge Shelf, Fair
  Split, Coffee Round): own checks, and a check that what is said to the six that take private words stays in
  the app's own file and reaches no model at that moment. A helper who built none of them wore them in Even's
  simulator (real speech recognition on a computer voice, a stand-in model). The last repairs after that were
  checked by tests only. Real glasses, a real phone, LM Studio, a real voice, a noisy room and use over
  several days were not tried.
- **Building apps:** helpers took the place of a paid model. They got what it would get, one attempt each,
  and in the last round of 12 new wishes all 12 passed the check. A real 7B model made 3 of 8 simple wishes
  right, before the drawn screens. The instructions given to the model were rewritten after that, and
  **whether they help has not been measured**: that round was stopped before its first answer. A check
  cannot tell whether an app is pleasant or its facts are right.
- **Making an app by talking to the glasses** was checked with a stand-in for the AI that builds, on Even's
  simulator and with made-up sentences. Whether anybody has tried it on real glasses is not known. Nobody has tried it with a real ChatGPT, Claude or
  GitHub Copilot key. What is said while an app is still being made was checked with stand-ins only, not in the
  simulator.
- **Pages the AI builds for the computer:** in the app's own window with a stand-in model: build, play,
  change, fix, delete. A test page that tried 13 ways out of its box was stopped every time. Qwen2.5 Coder
  7B built a two-player ping pong game twice; both play and both have a flaw. Each build took 10 to 14
  minutes on a computer without a graphics chip. Gemma 3 1B did not make a game.
- **The locked box** (the closed space apps run in): its author's checks cover endless loops, too much
  memory, floods of messages and names an app must not see. Nobody else has attacked it.

## Calendars and other services

No real account was used at any service. What is known comes from their public help pages and from
stand-ins. For each of the 17 listed services, 15 or more everyday questions and orders go to a stand-in,
with the model's part played by the check. What many real services send is a guess, and so is whether each
lets CanUEven register. The sign-ins that go wrong were tried with stand-ins. A made-up calendar was used in
the simulator. A small real model (Qwen3 4B, in another program) chose the look-up for 16 of these
sentences. At first it wrote things that code now stops, such as a new task where a tick was asked for. After
that, 14 of the 16 ended with the right look-up. The same sentences were used to improve the code, so this is
no measure of how often a small model picks right. A choice took 3 to 36 seconds on four processors without a
graphics card. A slow service was checked with short times, not watched with a real one.

## The assistant with a real model

One small model (Qwen3 4B, in another program than LM Studio, on Linux) was given 189 typed instructions that
the builders had not seen, some with several wishes in one sentence. Helpers who had built none of it read
the results: 69 right, 49 wrong, 61 not done and said so, 8 with no word about it, and 2 where the
model claimed to have done something it had not. In 12 of all 200 sentences something was done wrongly or only
in half, mostly on lists and timers. Nothing was sent without a tap. The apps switch
in Settings was added after this count. The chat on the computer did 36 of 72 things right with this model and
48 of 72 with no AI at all. No larger model, no Claude or ChatGPT, and no spoken sentences were measured in that count.

**Orders in people's own words (December 26, 2026).** For a sentence that no fixed rule takes, the model on this computer
now fills in a short form: what is to be done, with what, how long or when. CanUEven checks each part against
the sentence and offers a plain line to tap; nothing is done before the tap. For the last count, 120 sentences written by helpers
who had not seen the program were kept closed until it was finished: 60 orders, 36 pieces of talk and 24
questions, half English, half Chinese. The model was the same 4B one, in another program than LM Studio, on Linux.

| Of the 60 orders | Before | Now |
| --- | --- | --- |
| Done, or offered rightly | 27 (45%) | 43 (72%) |
| Something wrong was done | 1 | 1 |
| Only something wrong was offered | 5 | 5 |
| Nothing useful | 27 | 11 |

These were judged by a computer, not by a person: a strict AI helper read both results without being told which was which. Our own
counting program was kinder (29 before, 46 now). No person has read them.

None of the 60 other sentences changed anything, before or now. In three of the 120 replies, before and now, the helper found a claim
that something was done or would be, though nothing was. Changed after the count, and so not in it: a finished
to-do is no longer said to be on the shopping list, and a timer is held at once again, without asking the model first; "an hour and ten"
is 70 minutes; in the evening "at seven" is offered as 7 am and, where reminders are kept, as tomorrow at 7 pm; and after "Did you mean ...?" a spoken yes does the one line on the
display, where two lines are shown it asks which. These were tried with the 4B model and the glasses' own code, not on glasses. Forty other orders, which the builders had worked with, were also tried with two more
models: with an 8B one 39 came out right; with the smallest model that CanUEven suggests 31, against 12 before.
A spoken sentence was tried in the simulator, with a computer voice.

After the count, the form was changed once more: of a reminder the model is now given only the words that you said yourself. With the two
sets that the builders had worked with, the 4B model did as well as before: 37 of 40 and 75 of 94 orders right, with and without
the change. That is thin evidence, because only 5 of those orders are about a reminder that is already there.

**The waiting time** was measured with orders, questions and talk taking turns, 16 sentences in one conversation, with the 4B and
an 8B model, in another program than LM Studio. What was counted is how much the model has to read and write; the seconds are reckoned from that
for a computer that reads 300 and writes 30 pieces of words (tokens) a second. For the 4B model, until the answer begins:

| | Before | Now | Now, when nothing read before is kept |
| --- | --- | --- | --- |
| An order | 1.3 s | 0.8 s | 3.9 s |
| A question | 0.3 s | 0.4 s | 1.0 s |
| Talk | 0.4 s | 0.7 s | 3.1 s |

"Before" and "Now" are with four requests side by side, which LM Studio's own pages call its usual setting; the last column is with one at
a time and no store. The first order after a start takes about 3 seconds longer in any case. A slower computer takes longer.
A timer read out of a longer sentence ("Love, five more minutes and then bed") waits for one word from the model, at most 4
seconds; after two answers that came too late, timers start at once for half an hour.

**Not known.** LM Studio itself was not used, neither with this form nor for the time. Whether anybody has spoken such sentences through real glasses is not known.

## Screens on the computer and the phone

- Chromium on Linux, light and dark, wide and narrow, with the keyboard. **Settings**, **Connectors** and
  **My things** were also used in Chinese with stand-ins: connecting a calendar and a service with a
  sign-in, adding papers, notes, talks, cards and names. A cloud key was saved and removed with a made-up
  key.
- The screens got a new look late on December 22 and were looked at in Chromium. Not every case above was
  tried again by hand on the new look.
- Not tried: Safari, Firefox, a real phone, a screen reader, and the question the CanUEven window asks when
  it is closed with a change not saved.
- The chat line at the foot of the computer's page: tried in Chromium only, wide and narrow, in English and
  Chinese, against stand-ins. No real model or LM Studio, no Safari, Firefox or screen reader. Its rules for
  what is an order were written and counted by the same builder, so those figures flatter them.
- **The glasses' display on the computer's screen** is painted at the same places and with the same words as the
  pictures sent to the glasses; a check compares them. It was tried in Chromium on Linux. Nobody has compared it
  with real glasses, or tried it in Safari, on Windows or on a Mac.
- **Take it along:** Chromium on Linux with a real clipboard, wide and 390 dots wide, light and dark, in English and
  Chinese, with the keyboard only, and Even's simulator with stand-ins. 350 made-up pastes: none was changed or
  got a wrong picture. Of the 200 that the program had never seen when they were tried, 51 became a plain text where
  another picture was meant. Two helpers (AI, not people) who had not seen the pastes named the main fact of 20
  pictures of 20. The letters l, I, 1 and |, and O and 0, were compared dot by dot in Chromium with six fixed-width
  fonts, large and small (`bridge/test/screens/alike.mjs`); an iPhone's and an Android phone's own fonts were not at
  hand. The phone's page paints a card, and an app, with more light than it did: eleven pictures were compared before and
  after in Chromium, not on a phone. Not tried: real glasses, a real phone that
  loses its connection in a corridor, and the clipboards of Windows and Mac, with what a real spreadsheet
  or chat program puts there.
- **The way to the phone** (which connection comes first, the card on the phone's page, what Home says when
  no Even app follows): made-up lists of connections for Windows, Mac and Linux, and Chromium at phone and
  computer size, in English and Chinese. The steps on the card were not tried in the real Even app, nor was
  the iPhone's switch for the local network.
- **The code that hides after the scan** (new in 0.7.4): the person with real glasses was confused when it
  went and had trouble getting it back. Since then one line on Home says why it went and has the button for it. Checked in
  Chromium at four sizes, in English and Chinese, light and dark, with a stand-in for the phone: scanned, gone and scanned
  again, a second phone, LM Studio off, no AI, glasses that did not take the page. Nobody has tried it with
  real glasses, the real Even app or a phone that really locks.
- **The pictures in these guides** were made on December 22, 2026. The app pictures are painted from the
  apps' own drawing code, with made-up names, dates and meetings. The screens are from Chromium with a
  stand-in model, and the simulator picture is the simulator on Linux. None shows real glasses.

## Setting up, start files and updates

- **Start files:** used for real on Linux, and by a program on GitHub's Windows machine and Mac: first
  start, second start, an update. One person has used CanUEven on Windows; how the start file behaved there was not
  written down. **Nobody has written down a double-click on any of them**, also not inside a ZIP. Not tried:
  Linux on an ARM chip, a Mac with Apple's chip and a Node.js for Intel, Smart App Control, a virus scanner
  that holds files, and what a Mac or Windows asks on the first opening.
- **The one line to paste** (new on December 30, 2026): a program pasted each system's line with a
  small made-up ZIP in place of the real one, into an empty folder and again over an older copy. It passed on
  GitHub's Linux and Windows machines (in PowerShell and in the older command window) and on one of its Macs. With the
  real ZIP it was run on Linux as far as the unpacked folder of version 0.7.3; the start itself was left out.
  Nobody has written down pasting it on their own Windows PC or Mac.
- **The download from GitHub:** on Linux, the ZIP was unzipped and started with its start file, and it answered
  typed and spoken questions in English and Mandarin (version 0.5.0 and before). A phone-sized browser and a
  stand-in for Tailscale's encrypted address were used for the phone's side.
- **Cut off and repaired (Linux, for real):** a first start ended while the parts were arriving, two starts
  at once, updates from 0.5.0 broken off at several moments with and without internet, a damaged part
  fetched again, a damaged speech model fetched again, and a disk that filled while the speech model was
  downloading. Every reason a download can fail: stand-ins only. The Windows start file's failure branches
  ran in a Windows command emulator, with stand-ins.
- **A computer that blocks the app's own window:** tried with a stand-in for such a network. The first
  report of this came from a real company PC.
- **Updating:** from inside the app against a stand-in for GitHub, and for versions 0.4.0 and 0.5.0 against
  the real GitHub. Settings, the phone's key, apps and the speech model stayed as they were. The latest
  changes to updating have not run against the real GitHub. A full disk at the very end of an update can
  make the next start go back to the old version and say "Nothing was changed".
- **Kept data:** files that are busy, damaged, empty or saved as "Unicode" by a Windows editor, and a full
  disk, were tried with stand-ins on Linux only. Damaged card sets and damaged apps were also seen in a
  browser.
- **The shortcut:** on Linux the app menu entry was made and opened with `gio` on a virtual screen
  (`bridge/test/real-shortcut.mjs`). **Not tried on Windows or a Mac:** there the checks use stand-ins, and on
  GitHub's machines Windows writes the shortcut and the Mac reads the app. No real Linux desktop's app menu
  has shown it.
- **A start window that stands still:** tried on Linux only. The click that holds a real Windows console,
  and a Mac's Terminal, were not.
- **The first model, from Home:** stand-ins for LM Studio, its command `lms` and both cloud companies, with
  made-up keys: nothing installed, installed but not opened, an Intel Mac, a nearly full disk, a model too
  big for the computer. A real LM Studio's first opening and its download links from a real Mac or PC were
  not tried.

- **LM Studio opening with its window** (new after 0.7.0): **not tried on a Mac.** One person saw the
  fault on Windows: after CanUEven had started LM Studio, its window could not be opened. Checks with stand-ins
  cover the order and the count of what is started. The real LM Studio 0.4.32 was tried on Linux, on a virtual
  screen, without a model and only as far as its welcome screen: CanUEven opened it, its window came, one copy
  ran, its server was on after 9 to 14 seconds, and it stayed when CanUEven was ended. Closing its window
  there ended LM Studio and its server. That fault was seen there only for a moment: opened within
  about a second of a hidden start, no window came, and opening it once more showed it. On
  December 29 the person who saw the fault tried a test version of 0.7.1: the window opened.

### First days

No real person's first day was watched or timed. AI helpers played new owners on Linux, but they were stopped
before a first answer, so there are no figures for how many steps or minutes it takes. Lines of the start
window are in Chinese on a Chinese computer; no native speaker has read them.

## LM Studio, cloud services and Work IQ

- **LM Studio, real, on Windows (0.7.0):** one person asked questions and got answers. LM Studio's window did not open.
  Which model it was, and how long an answer took, was not written down.
- **LM Studio, real (Linux, up to 0.5.0):** real models (Gemma 3 1B, Qwen3 1.7B, Qwen2.5 Coder 7B, Gemma 4
  E2B); finding and loading a model, the download route, faster answers without "thinking", spoken and typed
  questions in English and Mandarin. LM Studio asking for a token was checked with a stand-in only, and so
  were the later changes.
- **Cloud services:** stand-ins that follow the companies' published formats, never the real ones. A key
  with no credit is found only when a question is asked.
- **GitHub Copilot: nobody has tried a real key.** Nobody signed in, and no question went to GitHub. GitHub's real
  program (`@microsoft/copilot-sdk` 2.0.16) was downloaded and run on Linux, without internet, against a stand-in
  for GitHub that records every request: the words sent, one request for one question asked from the phone, the files on the disk before and
  after, a model that asks for a tool, a kill in the middle, no network, no answer at all, two questions at once, a refused key, a refusal by a company, planted
  settings files, programs and sign-ins. The folders and settings it is started with on Windows were
  checked as text only. `bridge/test/real-copilot.mjs` does it all again by hand. The screens were looked at in a browser. **Only a real key can show:**
  - whether GitHub's page comes with the name, the 30 days and the permission filled in;
  - whether a key with the one permission "Copilot Requests" is enough to list the models and to answer;
  - which models a real account lists and under which names, so also whether the right ones are left out;
  - what GitHub says when a company forbids it, the allowance is used up or the key has ended (the sentences here follow
    its published numbers, not seen answers);
  - what a question and an app take from the allowance, how long an answer takes, and how good the apps are;
  - whether the program runs on a real Windows PC or Mac with its virus scanner, or behind a company's proxy.
- **A conversation too long for the model, or an answer a service declines:** stand-ins only. How a real
  LM Studio words its refusal was written from memory.
- **Work IQ:** Microsoft's real program (version 1.0.1) was started on Linux up to the point where it needs
  a sign-in and its licence terms; CanUEven passed the refusal on and accepted nothing. Beyond that a
  stand-in returned made-up work information to a real LM Studio with Qwen3 1.7B (four of four as meant) and
  Qwen2.5 Coder 7B (which answered one question from imagination, the reason every answer says whether it
  was looked up). LM Studio's own permission for this can only be switched on in its window, which was not
  tried.

## Privacy and security

The checks in `bridge/test` whose names start with `promises` watch the app from outside for the promises of
[security.md](security.md). Only part of those checks were shown to fail by breaking the code on purpose.
Some promises have no check, for example that a picture's place and time are not sent along. All of
it uses stand-ins, on Linux. The app's own window, run for real without a network, was seen to ask one outside
server for a spelling list; that was repaired afterwards and checked with a stand-in.

Checks for earlier faults were once marked "waiting for a repair". No check in `bridge/test` is marked so now.
Nobody has gone through those faults again by hand.

- **What apps keep, with a cloud service:** stand-ins that record every request. Questions, orders and the
  chat on the computer sent none of it; an app's own question to the AI did carry what it keeps. Models on
  this computer and on another one (the same machine under another name) read what was found. No real
  cloud service or second computer.
- **The apps switch and its tap:** stand-ins for OpenAI and Claude that record every request
  (`bridge/test/apps-tap.test.mjs`), a real browser and Even's simulator. Off, the requests were the
  same as with no app at all. No real cloud service, no real glasses, and no real model reading what
  an app saved.
  Changed after that, and checked with stand-ins only (not in a browser or the simulator): a sentence
  that names an app sends nothing before the tap, saved times go as readable dates, an app with nothing
  saved, and which entries count as the newest.

## Windows paths in answers

CanUEven tidies formulas in an answer and tries to leave Windows file paths alone. The care has limits. A
path is looked after only from its drive letter or `\\server` up to its first space, and only against the
formula rules. After a folder such as `Program Files`, or in a path that starts with neither, a folder named
like a formula sign (`pi`, `ge`, `times`) or starting with a bracket is still shown changed, and so may a path
written between the two marks of a formula or between two dollar signs. Markdown marks such as `~~` are
taken out of a path like anywhere else. One letter, a colon and a backslash look like a drive: a formula
written right after them (`x:\(a+b\)`) keeps its marks, and inside a formula (`\(a:\frac{1}{2}\)`) the marks
are taken out but the fraction stays as the model wrote it. Two prices on one line can lose their dollar
signs when a formula stands between them. A link is shown as its words only where its address reads like an
address, because a sum such as `[2+3](a/b)` looks the same.
