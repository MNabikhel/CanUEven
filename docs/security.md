# Privacy and security

**Top privacy means LM Studio. With ChatGPT, Claude or any other service on the internet, assume that nothing you say is private.**  
最高级别的隐私只有 LM Studio。使用 ChatGPT、Claude 或任何其他网络服务时，请当作你说的话没有任何隐私。  
最高等級的隱私只有 LM Studio。使用 ChatGPT、Claude 或任何其他網路服務時，請當作你說的話沒有任何隱私。

Where your words go, what CanUEven promises, what it cannot promise, and what must be in
place before any company information is involved.

## In two minutes

"This computer" is the one CanUEven runs on. The middle column is how CanUEven works until you
change something. The right column says what you would have to choose first.

| What | Where it goes | What changes that |
| --- | --- | --- |
| **Your voice** | From the glasses to the phone, then to CanUEven on this computer, which turns it into text here. | A speech server or speech program of your own, set by hand. |
| **A question, and its answer** | To the model in LM Studio on this computer. | Choosing ChatGPT or Claude, in Settings or with a key on Home: then questions go to OpenAI or Anthropic. Choosing GitHub Copilot: then they go to GitHub and the company that made the model. |
| **A question about your work** | Like any other question. Nothing is looked up, unless a service you connected holds the answer: then words of the question go to it. When you ask what you have about something, the words you look for go to every connected service that can be searched. | Switching on Work IQ: then a look-up goes to Microsoft. The answer is written on this computer and never goes to a cloud AI service. |
| **A wish for an app** ("make me an app that ...") | To the model that answers your questions. | Choosing a cloud service under "The model that builds": then wishes, the apps' code and what you say about an app while you [shape it by talking](#making-an-app-by-talking-one-yes-for-that-app) go there, and your questions do not. While Work IQ is on, they stay here. |
| **A picture** | To the model on this computer. It is never saved. | Only an LM Studio on another computer in your own network. Pictures never go to a cloud service. |
| **A paper you added** | Its text is kept on this computer. When you ask about it, the sentences that answer go to your phone and glasses. A model reads parts of it only when it runs on this computer too. | Nothing. |
| **A calendar entry** | From your calendar's address to this computer, then to the glasses. No AI is needed for "What is on my calendar today?". | An app you allowed to look at your calendar can keep what it saw, on this computer. With a cloud service, that app can pass it on only after you tick that under Connectors. |
| **Notes, flash cards, talks, your own words** | In files on this computer, and only if you asked for it. | Nothing. No cloud service gets the files. When you ask what you have about something, a model reads the notes that fit, but only if it runs on this computer. The names under **Names** on My things are told to the speech model on this computer. |

Three more things to know:

- **On the same Wi-Fi, your words are hidden only from people who listen.** Somebody who can tamper
  with the network can still read everything. "From anywhere" protects against both. See
  [The same Wi-Fi](#the-same-wi-fi).
- **LM Studio keeps its own log files.** Questions, and sometimes answers, are in them until you
  delete them.
- **Nobody has tried on purpose to break out of the locked box** that apps run in. See
  [Apps the AI builds](#apps-the-ai-builds).

## What travels where

| Step | What travels | From, to | Protection |
| --- | --- | --- | --- |
| 1 | Your voice, as sound | Glasses to the Even app on the phone, over Bluetooth | Even's own; outside this project |
| 2 | The sound | Phone to CanUEven on the computer | The code the phone scanned. Hidden from listeners on the same Wi-Fi, encrypted on the "From anywhere" route: [the difference](#the-same-wi-fi) |
| 3 | The sound | CanUEven to the speech model | Stays on the computer |
| 4 | The question as text | CanUEven to LM Studio | Stays on the computer |
| 5 | The answer as text or a drawing | Back to the phone, then to the glasses | As steps 2 and 1 |

**The sound (step 3).** The built-in speech model runs on this computer. "Hears better" in
Settings is a second one that you can choose; it runs here too. With it, the sound goes to your
computer while you speak, not only when you send the question. If you call the recording off, it
is not answered, and the computer forgets what it already had, after about 20 seconds at the
latest. Two settings, made only by hand in the settings file, change where the sound goes:

- With a speech server of your own (`STT_URL`), the sound goes to that server. A server on the
  internet is refused unless you also set `ALLOW_REMOTE=1`, and refused always while Work IQ is on.
- With a speech program of your own (`STT_CMD`), each piece of sound is a temporary file on this
  computer while the program reads it, a minute at most, and is then deleted. CanUEven cannot
  know what the program does with it. What others say (captions, listening along, a talk, the
  interpreter) is never handed to your speech program: CanUEven's built-in speech recognition
  hears it, and says so if that is not ready. It may download its model the first time.

**The question (step 4).** If you point CanUEven at an LM Studio on another computer
(`LLM_URL`), questions go there. An address on the internet is refused unless you also set
`ALLOW_REMOTE=1`. The box at the side of the computer's screen says where questions and sound
go now; with a speech program of your own it says "Heard by a program you set up".

**With a cloud service** (off unless you choose it, in Settings or with a key on Home), step 4 goes to OpenAI or
Anthropic over an encrypted connection, with your API key. They get:

- the question, the last few questions and answers, and the instruction to answer briefly;
- a question typed into the chat on the computer, often twice: once to see whether it is an order to CanUEven,
  once for the answer;
- with a sentence about a timer, a reminder or a list that CanUEven did not understand, also one
  that only tells of something, a few fixed words under it, asking for it to be said again in a
  plain form. A time or a length of time in the sentence can be enough for that. Which words are
  added depends on your sentence alone, not on your timers or your lists;
- the date and time, when the question is about "today" or "now";
- what you say in a practice talk, your steps when you ask about one of them, and the subject of
  a quiz, a list or flash cards that it writes;
- what an app asks the AI;
- what you and the other person say through the interpreter, but only after your yes on the glasses;
- what your connected services answer, but only after a tick under Connectors.

**With GitHub Copilot** the same goes to GitHub, over an encrypted connection, and GitHub passes it on to the
company that made the model: OpenAI, Anthropic, Google or xAI. The box at the side of the screen names both.
See [GitHub Copilot](#github-copilot-what-is-different).

What apps keep is not on that list, with one exception:
**the apps switch**, below, which is off. Without it, asking what you have about something, giving an
order or using the chat on the computer sends a cloud service nothing of what your apps keep. The
sentences your apps listen for are never sent. These can go:

- **Your own words.** A sentence that no app takes is a question like any other, with any app name or
  other word in it. With the apps switch on, a sentence that names an app is the exception: it is
  not sent until you tap, unless that app has nothing saved.
- **What an app itself asks the AI** (the line "what an app asks" above). That question can hold what
  the app keeps. Of the apps that come with CanUEven only Three Cards asks: it sends the cards drawn
  and their texts. An app you had built can put anything it keeps into its question. One made or used
  with Work IQ on asks no cloud service.
- **What one app has saved, when you tap Send**, if you switched that on. See below.

#### GitHub Copilot: what is different

Copilot can only be asked through a program made by GitHub. It was made for writing code: by itself it reads files,
runs commands and keeps conversations. CanUEven uses it as a messenger only.

- **It comes only when asked for.** Pressing **Get GitHub's program** fetches one fixed version from the npm registry.
  Every file must match a check sum that is part of CanUEven, and their sizes are compared before each start.
- **It sees nothing of this computer that CanUEven could keep from it.** It starts in an empty folder of its own, which
  is deleted when it ends (after a crash, at the next start), and without your settings, sign-ins, `gh`, or the keys in the computer's settings. It still
  runs as your user account: it is not locked in like an app is.
- **It has no tools.** If the model asks for one, the answer is stopped and nothing is carried out. By itself the program
  would also sign in to GitHub's own tool server with your key; CanUEven switches that off.
- **It writes no question and no answer to the disk.** What it wants to keep of a conversation stays in memory until the
  answer is there. Conversations are not passed to GitHub's website, and its reports on its own use are switched off.
- **GitHub's program sends each request once** and does not ask again by itself. A question typed on the computer can take
  two: one to see whether it is an order to CanUEven, one for the answer.
- **Training.** With a plan of your own (Free, Pro, Pro+ or Max) GitHub may use what you send and what comes back to train its AI.
  You switch that off at GitHub, in your [Copilot settings](https://github.com/settings/copilot/features): **Allow GitHub to use my data for AI model
  training**, **Disabled**. GitHub says it does not do this with a company's plan (Business or Enterprise). CanUEven cannot
  see how yours is set. Read on GitHub's [page about it](https://docs.github.com/en/copilot/how-tos/manage-your-account/manage-policies)
  on December 26, 2026.
- **Where the models run.** GitHub's page says that Claude models can run at Amazon or Google as well as at Anthropic, and
  OpenAI's also in GitHub's own part of Microsoft's cloud.
- **What GitHub gets besides your words:** your key, that the program is used by "canueven", Windows, macOS or
  Linux, the date and time, and a few numbers that hold a conversation together. The one that stands for this computer was a
  new one at each start on Linux, because the program's folder is new. At the start of an answer it also asks GitHub for
  your company's Copilot settings; no question is in that.
- **Left out:** models that GitHub's page names as kept by their maker, and models of makers CanUEven does not know. For
  OpenAI, Google and xAI the page speaks of the company, so a new model of theirs is offered too. Work IQ, your papers
  and pictures never go there, as with every cloud service. The apps switch below is not offered with it.

All of this was seen with GitHub's real program and a stand-in for GitHub, never with a real key: see
[tested.md](tested.md#lm-studio-cloud-services-and-work-iq).

#### The apps switch: an app, after a tap

The switch is in Settings on the computer, under **What the assistant may use**: **Let OpenAI see
what is in your apps, when you tap Send** (Anthropic, for Claude). It is off until you press it
there; a phone, the glasses, your voice and the chat cannot press it.

**What happens with it on.** A sentence that names one of your apps and would go to the AI (a
question, or a wish for a quiz, cards, steps or a picture, or words CanUEven would have the AI sort
out) is sent to nobody. An app is named as in "my Water app", "the Water app", "Water apps", "the app
called Water", the name in quotation marks, or "in Water, ...". CanUEven asks
you instead, in the chat on the computer, on the phone and on the glasses: "Send what your Water app
holds to OpenAI? 14 lines." with **Send** (**Send it** in the computer's chat) and **Don't** (on the
glasses: tap, or double tap). A press on Send counts only if it began after the question had been there
for a moment, and holding a key down is one press. No word
you say or type counts as a yes or a no, and nothing the AI writes can press it. On **Send**, one
request goes: the usual instruction, your question with the date and time where it asks for them,
today's date and time on your computer, and those lines. A time the app saved goes as a date and time
you can read. Nothing of your earlier conversation goes with it. The words of the app are handed to
the AI as material, not as orders, and its answer is only shown: it cannot start, change or remove
anything.

- **An app with nothing saved.** There is nothing to tap. Your sentence is handled as with the switch
  off (a question, steps, a quiz, a draft, a translation), and nothing of any app goes with it. Under
  an ordinary answer to a question stands "(Nothing from your Water app was sent: it has nothing
  saved.)". Where no answer came, or nothing was done, that line is left out.
- **Words a screen asks you for.** What you say for a reply to be written, or for the interpreter to
  translate, is your own words. It goes to the AI as with the switch off, also when it names an app,
  and nothing the app has saved goes with it.
- **One tap, one time.** The yes is tied to that question, those lines, that company, its address
  and your key. If any of them changed, or the app, the switch or the conversation did, nothing is
  sent and you are asked to ask again. A new conversation or "forget everything" also stops a Send
  you have tapped that still waits its turn, and so does Work IQ, another service or switching the
  switch off. A question waits two minutes for your tap, a tapped Send at most two minutes for its turn,
  and both are gone when CanUEven is closed.
- **The answer is not kept.** It is on the screen where you tapped and nowhere else: not in the
  conversation, not in a file or the log, and not in any later question. "Why is that?", "shorter",
  "say that again" or "keep that" cannot use it. Ask again, and you are asked again.
- **One tap is one request.** It is not tried again, whatever comes back. (For Claude it is sent
  without the extras that CanUEven otherwise asks for, so that no second try is needed.)
- **What you are told.** **"Sent to OpenAI: Water"** stands under the answer, and under an error the
  company itself sent back (a refused key, too many requests). If the request went out and nothing at
  all came back, you see "Sent to OpenAI. No answer came back." If a web page or plain text replied (a
  sign-in or block page, a proxy's "bad gateway", being sent on to another address), you see "No answer
  came from OpenAI" and why, ending "Whether it arrived is not known." If the company's answer began
  and then broke off, you see "The answer from OpenAI did not arrive whole." If it
  never got as far as a connection, you see an ordinary error. CanUEven tells the company's answer by
  its form (data, not a page), so a network box that replies in the same form would be taken for the
  company.
- **A second tap**, on an old card too, sends nothing and says what became of the question: "Being sent.",
  "Already sent to OpenAI.", "Nothing was sent. Ask again." or "No answer came from OpenAI. Whether it
  arrived is not known." After CanUEven was closed it says only that
  the question is no longer open. A double tap on the glasses while it says "Sending..." stops it if the
  request has not left yet ("Nothing was sent."); otherwise you see "Being sent.".
- **How much.** At most 2,000 characters, in lines of one entry each, also for lists an app keeps
  inside other lists. If the app has saved more, the newest stay and older entries are left out: by the
  time noted in them, and where none is noted, those nearest the start of their list are taken as the
  oldest. The day something is due is not taken for the time it was noted, nor is a time still to come or a
  date among other words. A few of the apps that come
  with CanUEven are read their own way, so that what is newest stays; of Promises, which keeps its list
  by the day each is due, nothing is sent once it does not all fit. A long text keeps only its end,
  after "...". The question says so ("The newest 40 of 80 entries.", "long texts only their end") and so does what the AI is told. The number asked about is
  the number sent.
- **Never sent:** an app that was made or listened while Work IQ was on, an app that has used a
  connected service, an app switched off under **What the assistant may use**, your notes, papers,
  talks, the timers, reminders and lists of CanUEven itself, and what connected services answer.
  What an app saved itself can include words of a reminder or an appointment you told it. An app
  whose saved data is damaged or forgotten sends nothing. Nothing is sent while Work IQ is on.
- **What is not asked about.** A sentence that CanUEven or an app handles on this computer (a timer,
  an order it knows) is handled as before. A question that names no app goes where it always went,
  without anything your apps saved. A question that names an app and is said in one breath with an
  order is not sent while the app has something saved: ask it on its own. The name counts also
  when only the order says it, as in "Open my Water app and what goes with fish?". An app whose
  `about.json` file is damaged is not recognised by its name: a question naming it goes to the AI like
  any other, without anything the app saved.

**When it turns off by itself.** Choosing another service, or another address or key (in Settings or
the settings file), turns it off. So does an update, putting other files over CanUEven's folder (also
older ones that you then replace again), and copying or moving the folder. The press saves your yes and,
in a second file of CanUEven's own, a random mark that belongs to it, so a copied `kept` folder or a
saved yes written by hand turns nothing on. What it cannot notice: running an older version from
**another folder** and then coming back to this one leaves it as it was; with a sign-in to Anthropic
that is not a key or token, a change of account is not seen; and someone who can change CanUEven's
files on this computer (you, or a program running under your account) can switch it on.

The sound does not go to them. While its screen or the phone page is open, CanUEven also asks
the service about once a minute whether the model is available. That sends the key and the
model's name, not a question.

**With Work IQ** (off unless you switch it on, and never together with a cloud service for
questions), the model can have something about your work looked up at Microsoft, and writes its
answer from what comes back. The look-up is sent by Microsoft's own program, which CanUEven
starts, or by LM Studio. Whichever sends it holds the Microsoft sign-in. Setup and details:
[work-iq.md](work-iq.md).

## What CanUEven guarantees

The automated checks (`npm test` in `bridge`) test these rules, with stand-ins for LM Studio, the
cloud services, Microsoft's program and connected services.

### Who can reach it

- **No access without the key.** The computer's own screens are at `/k/<bridge key>/`. The key is 32
  random characters, made at the first start and kept in `bridge/.bridge-token`. The code for the phone
  holds other secrets, kept in `bridge/.bridge-seal`: with them the phone's page proves that it may
  come in. App pages and the return from a sign-in to a service carry a throwaway code of their own.
  The address in the phone's code opens the page itself, which holds nothing of yours. Any other
  request without the key gets "not found", also one from the computer itself, with two exceptions. A request
  that uses a name CanUEven was not told about gets a short answer that names CanUEven. And a browser
  that opens the phone page's own address with a missing, old or wrong key is shown a short fixed
  page, "This code is old. Scan the new one on your computer.", in English and Chinese. It names
  nothing about the computer, but somebody on the same network who opens that address can tell that
  CanUEven runs there. A second start of CanUEven
  does not send the key to whatever program holds its address.
- **What the phone says cannot be read by somebody who only listens on the same Wi-Fi,** and neither
  can the answers, the sound or the secrets in the code. What such a person recorded opens nothing
  later. This holds from the first time a phone scans the new code, and it has limits:
  [The same Wi-Fi](#the-same-wi-fi).
- **No look-alike addresses.** Requests that name the computer by anything other than its
  network address, `localhost`, or a name you allowed are refused. This stops a web page
  elsewhere from reaching CanUEven through your browser. No other website may call it. A page
  of another website is refused, also with the key.
- **The computer's screens open only on the computer.** Home, Settings, Connectors, Apps and My
  things, with everything that can be set or deleted there, are served only to the computer
  itself. A phone that has the key still gets "not found". The phone has a few actions of its own,
  among them deleting a kept note it was shown, or an app on the glasses, after a tap. A request sent by another web page
  or another program's page is refused.
- **The chat on the computer.** The line at the foot of CanUEven's screens works on this computer
  only: not from the phone, and not from another web page. Its lines are not saved and are
  forgotten like your questions; what you ask it to keep or change is saved, as from the glasses.
  An order or a look-up typed there is carried out as from the glasses, with the same ticks.
  It can change settings and tell you what is wrong. A key, a tick, signing in, deleting apps or
  notes, paying to build an app and anything that changes a connected service wait for your own
  press. The chat can see whether notes are on, and adds one only when you press Keep. It reads
  and changes none. A key it recognises is not sent or kept. To work out what you mean, a cloud service or a
  model on another computer gets your sentence, the list of things the chat can do and passages of
  the written help. An ordinary question goes to it like any other, with the conversation so far,
  the phone's too. What came from Work IQ goes only to the model on this computer.
- **The app's screen can't be turned against you.** It loads scripts and pictures only from
  CanUEven itself. In the app's own window, pages get no access to files or programs, cannot be
  steered to another website, and get no camera, microphone or location.

### What leaves the computer

- **Nothing by accident.** With LM Studio, CanUEven refuses to start if the model or speech
  address is on the internet, unless you allowed that by hand (`ALLOW_REMOTE=1`). Switching to a cloud service for questions needs three things:
  choosing it, pressing the button on a screen that says what you ask will leave the computer, and a
  key that the service accepts. The same screen comes before a cloud service is chosen for building
  apps, and once for one that the settings file chose at the start. From LM Studio it first offers to
  delete what is kept here (nothing is ticked beforehand, and a deletion that fails leaves LM Studio in
  place); Esc or "Stay with LM Studio" (from one cloud service to another: "Stay with ChatGPT", say; where there is no LM Studio: "Change nothing") changes nothing. (For Claude, a sign-in this computer already has, from `ant auth login` or
  `ANTHROPIC_AUTH_TOKEN`, counts as the key.) The key can be pasted in Settings, or on Home while nothing answers questions yet.
  On Home, how the key begins says which company it is for, and the button and that screen name it. A cloud address that isn't encrypted is refused. A server that tries to pass
  a question or a recording on to another address is refused, and nothing is sent there.
- **A proxy sees names, not words.** Where the computer has a proxy set, updates, the speech
  model and a chosen cloud service go through it, each only over an encrypted connection that
  the proxy passes on: it sees the name of the computer asked, not your question, your key or
  what comes back. A speech server you set yourself (`STT_URL`) is asked directly. A certificate that is not trusted is refused, also when a company's proxy is
  the reason. What counts as trusted is Node.js's own list. For the two speech models, and nothing else, the list of
  the computer itself counts too, as in a browser: a company that opens encrypted connections to check them can then
  see which speech model is fetched, and nothing of yours (unless `HF_TOKEN` or `HF_ACCESS_TOKEN`, a key for huggingface.co, is
  set on the computer: the speech library sends it along). LM Studio, addresses in your home network, the phone, Work IQ, connected services
  and apps never go through it. A proxy that says no is not gone around. Its address and
  password are not shown or logged; a name and password that you put into `HTTPS_PROXY`
  yourself are sent to that proxy, and not stored by CanUEven. One exception: if `NODE_USE_ENV_PROXY` is set on the
  computer, Node.js itself sends everything through the proxy except what `NO_PROXY` names, as
  before. Tried only with a stand-in proxy, never on a company network.
- **API keys stay put.** A cloud service's key is saved only in `bridge/.env` (on a Mac or Linux
  readable only by your user account). The app shows only its last four characters. It is never
  sent to the phone and never logged. The field on Home is emptied when the key is saved and when you leave the screen. The programs CanUEven starts, such as Microsoft's, a
  speech program or one you connect under Connectors, are started without keys, tokens, secrets
  and passwords (any setting whose name ends in one of these words), except what npm itself
  needs. A program that read its key from the computer's settings no longer gets it.
- **The Copilot key is a key like the others:** it lies in `bridge/.env`, and everything above holds for it.
  CanUEven asks for one with the single permission "Copilot Requests" and a life of 30 days, and refuses classic
  keys, which open much more. It cannot see whether a key has further permissions without trying them, so it does not.
- **A switch starts afresh.** When you choose another model or service, or switch Work IQ on or
  off, the conversation and the picture are forgotten. The phone can still have a practice talk,
  steps or a quiz open from before. (For the rest of a quiz, the phone sends its subject and the
  questions already asked back to the computer. Nothing of it is saved.) The next answer in the talk, a question about a step, or "more
  questions" is then refused before anything goes to a model, and you start again. The same
  happens after CanUEven was started again.

### What is kept

- **Nothing, unless you ask for it.** Questions, answers and sound are held in memory only. They
  are not written to disk or to the log. The conversation is forgotten after 10 idle minutes,
  when you say "new conversation", and when CanUEven closes. The log line for a question holds its length and timing, not its
  words. Two settings made by hand change this: `FORGET_AFTER_MIN` sets another time, and
  `LOG_TEXT=1` prints questions and answers in CanUEven's window. While Work IQ is on, `LOG_TEXT`
  is ignored. What waits for your tap ("Keep this?", "Do this?"), and steps that are still being
  written, have a short time of their own, ten minutes at most.
- **With a cloud service chosen, some sentences that ask to keep something are not sent.** They open
  plainly, for example "remember that ...", "note that ...", "private note, ...", "between us, ...",
  "记住 ...", "保密 ...". The glasses and the chat say so and let you ask the service anyway with one
  tap; with notes switched on, the glasses also offer to keep the words here. Notes are off until
  you switch them on. This is a short list and not a filter: **everything else you say goes to the
  company you chose, as every question does.**
- **What you take along is held in memory only.** A text you paste on Home goes to the glasses and to
  no model, log or file. It goes at midnight, when CanUEven closes, with **Done with these** and with "forget
  everything". The page on the phone has a copy in its memory; without a connection it keeps that copy until midnight at
  the latest. Whoever has the code for the phone can read what is held. On its way to the phone it is as safe as your
  answers are, and Home says how: see [The same Wi-Fi](#the-same-wi-fi). A text that looks like a password is sent only after your yes, but not
  every password looks like one. CanUEven never reads the clipboard by itself.
- **A copy of your timers, today's reminders and your lists is held in memory only.** They live in the page on the phone.
  So that a reload or a new scan does not lose them, the page leaves a copy with CanUEven on your computer, names and
  lines included, and the next page of the same phone takes it back. The copy is in no file and no log, and no model reads
  it. It goes with "forget everything", when Work IQ is switched on or off, when CanUEven closes, and at the latest about a day
  after that phone was last heard. When CanUEven is opened again, a page that is still open on the phone leaves a new copy.
  A phone is known by a random mark that it keeps; another phone does not get the copy. With two pages open on one
  phone, the one opened last counts. "Forget everything" gives the phone a new mark; the mark goes to no model and into no log.
  A page that comes with an old code on the same Wi-Fi, in the open, leaves no copy and gets none. While Work IQ is on, only an
  encrypted connection carries it, like every answer.
- **What you ask it to keep stays on your computer.** The table shows every file with something of
  yours in it. None of it is in the log. Git and the updater leave these files alone. On a Mac or Linux only your
  user account can read them; on Windows the rights of the folder apply.

| File, in `bridge/` | What is in it | Written when | Where to delete it |
| --- | --- | --- | --- |
| `kept/remembered.json` | What you asked it to remember | You tap on the words it shows, after switching this on under My things | My things |
| `kept/reminders.json` | Reminders for another day: the words, the day and time | You tap on the words it shows, with notes switched on under My things | Say "cancel the ... reminder" or "forget everything". One you cancel is held in memory for three minutes, for "undo". One that has rung goes once your phone has shown it. The file goes with the last one |
| `kept/cards/` | Flash cards | You choose "Keep these cards", or write them on My things | My things |
| `kept/talks/` | Your talks | You save one on My things | My things |
| `kept/papers/` | The text of papers you added, not the files | You add one on My things | My things |
| `kept/my-words.txt` | Names and words it should hear correctly | You press Add on My things | My things |
| `kept/connectors.json` | Addresses, keys and sign-ins of connected services | You connect a service | Connectors, **Disconnect** |
| `kept/assistant.json` | What you switched off under What the assistant may use | You change a switch there | Switch it back on; the file: by hand |
| `kept/apps-seen.json`, `.apps-seen-mark` | Your yes to the [apps switch](#the-apps-switch-an-app-after-a-tap): the company, a fingerprint of its address and your key (not the key), and the random mark that belongs to it | You press the switch | Switch it off |
| `kept/forgot-at` | When you last said "forget everything": the time, nothing else | You say it | By hand |
| `apps/` | Apps, the words you asked for them in, and earlier versions. Also [what an app keeps](#what-the-apps-for-work-keep), which can include things from your calendar, and what each app may look at, with the name you gave that connection | You ask for an app, or use one | Apps |
| `.env` | Your settings and the cloud services' keys | You save Settings | A cloud key: Settings, **Remove this key**. The rest: by hand |
| `.bridge-token` | The bridge key | The first start | By hand; the next start makes a new one, and a new `.bridge-seal` |
| `.bridge-seal` | The secrets in the code for the phone, and fingerprints of the ones given to phones | The first start | With `.bridge-token`, not alone: a code from before the update would work again |

The phone page, and the screen in your computer's browser, also remember a few things in the browser's
or the Even app's own storage: the language, the letter size on the glasses, which first steps and
tips were shown, the phone's random mark with a few numbers (how often its page was opened, how many changes to timers and lists there were, whether there
were any, which of them, by number, are gone or ticked, and when everything was last forgotten), and, if the Even app drops a part of the code, the secret this page was given, until the page is
closed. Nothing you said is in them.

Two more files are not in the table. With a speech program of your own (`STT_CMD`), one recording is
in `bridge/.local/tmp/` until the program has read it. `bridge/.local/shortcut.json` notes where the
shortcut is, or that you did not want one; it holds nothing you said.

- **No model that answers gets the cards and talks that you kept.** CanUEven's own code finds
  your notes and papers. When you ask what you have about something, the notes that fit are given
  to a model, but only when it runs on this same computer. Otherwise they are only shown to you. Your list under **Names** is given to the speech model on this computer, so that it
  hears those names. Papers are different in one point: a passage that answers your question is given
  to a model, but only when that model runs on this same computer.
- **While Work IQ is on, less can be kept.** No answer, and no cards made on the glasses. Your own
  words after "remember that ..." still can.
- **"What do you know about me?"** names what is in memory and on the disk. **"Forget
  everything"** clears the conversation, the picture, the timers, lists and steps, and the
  reminders and first-screen lines of apps. It also stops an app for the glasses that is being built or waits for your answer, and
  drops your wish for it. A page for the computer that is being built is still finished and saved.
  A wish that could not be built waits on the screen Apps, in memory only, until you remove it, say
  "forget everything" or close CanUEven. It is not sent again before you ask for it
  again. If no AI was there to build it, it was sent to nobody.
  Your reminders for another day are deleted too, and their file with them. What you took along goes as well, and so does the copy of the timers and lists. It deletes no other file
  of yours, and says what is still there. It cannot clear LM Studio's log files or
  what a cloud service already got.

### When the microphone is on

The display says so for as long as it is on. No sound is saved. The one exception is the
temporary file for a speech program of your own (see above).

| What | How it starts | How long at most |
| --- | --- | --- |
| A question, or an answer in a practice talk, in the interpreter or in a decision | A tap, or holding the touchpad | 30 seconds |
| Speaking to an app | A tap | 30 seconds |
| Your talk ("Mic on") | A tap on "Start, with the microphone" or "Rehearse" | Two hours, or five minutes of silence |
| Captions and listening along ("MIC ON") | A tap on a screen that says to ask the others first | 30 minutes, or five without speech |

- **These two listen longer than 30 seconds, and only after your tap.** A double tap, another app
  in front or a locked phone switches them off. Going on takes another tap. They hear the
  people near you too: tell them. A timer or a reminder that comes due neither ends them nor keeps
  the microphone on for longer: it is told beside "MIC ON", and a double tap while you read back what was
  said in captions switches the microphone off too, but leaves that text on the display, for five
  minutes at most or until a second double tap.
- **A talk** is sent to your speech-to-text in pieces of a few seconds. The words are compared
  with your talk on the phone and forgotten. No model gets them.
- **Captions** send the parts with speech to your speech-to-text. The phone holds the text of the
  last ten minutes. **Listening along** sends nothing until you tap; until then the phone holds
  only the last 60 seconds of sound. What others say never goes to a cloud model or to a speech
  service on the internet. After a tap on "what did I miss?" your own model gets the text, and
  LM Studio may write it to its log files.
- **The interpreter** can use a cloud service, because the other person's words have to be
  translated. The glasses first say where the words would go. Nothing is sent until you say
  yes, and it asks again each time you start it. The phone tells the other person.

### Pictures

One picture at a time is held in the computer's memory. It is never written to disk or to the
log. It goes when you are done with it, with the conversation, or when CanUEven closes. The
place and time that a camera writes into a picture are not sent along. "Tell me more" sends the
picture to your own model once more. With a cloud service chosen, no picture is taken.

### Work IQ stays inside its rules

- It is off unless you switch it on, with a tick that says the company allows it. It cannot be on
  together with a cloud service for questions, an LM Studio on another computer, or a speech
  service on the internet.
- It only reads. The model is offered only the tool that asks, unless you name other reading tools
  by hand (`WORK_IQ_TOOLS`). The tools that create, change,
  delete or send cannot be offered, and neither can the one that accepts Microsoft's licence
  terms. Those are accepted only by the button in Settings that says so, on this computer. With Microsoft's program, only the question is handed over, with at most two look-ups
  for one question.
- **Answers travel only over an encrypted connection.** A device on the same Wi-Fi gets no answers
  at all while it is on, also with the new code: [hidden from listeners](#the-same-wi-fi) is not enough here. Home, `npm run qr` and `npm run url` offer only the encrypted ways in.
- Questions and answers are never printed, even with `LOG_TEXT=1`. Through LM Studio, LM Studio
  is also told not to store the conversation. CanUEven holds no Microsoft password, token or ID.
- No app and no connected service reaches Work IQ. **Apps made or changed while it is on never go
  to a cloud service**, also not later: see [Apps the AI builds](#apps-the-ai-builds).

### Limits

The recording of a question stops after 30 seconds, and the computer refuses longer ones. Most
uploads over 2 MB are refused; only the papers you add on the computer may be bigger. A question
whose phone has gone away is cancelled at the model.

An earlier version was also checked by tracing every network connection it opened while it
answered questions with LM Studio: it connected only to LM Studio on the same computer. That was
before connected services and apps on the glasses. The automated checks repeat it for questions
and the app's screens, with stand-ins. CanUEven also asks the operating system which of the
computer's addresses faces the network; that sends nothing.

## Connected services: calendar, to-dos, notes, home

Under **Connectors** on the computer you can connect your own calendar and other services.
Nothing is connected until you do it, one at a time.

**What goes where**

- **To the service:** the words needed for a look-up, such as "wifi note", or what is to be added.
  They leave the computer. A calendar's address is only read; nothing can be changed through it.
- **To the glasses:** the answer. On the same Wi-Fi it is only [hidden from listeners](#the-same-wi-fi),
  like every answer. Tick
  **Show it only over an encrypted connection** to refuse it there. An app that has looked at a
  connected service then does not open on the same Wi-Fi either, and its reminder says only that there
  is one.
- **To a model:** calendars need no model, nor does asking what is on your Todoist list or adding a
  simple line to it. With TickTick or Any.do a model picks the look-up for that too. For other
  questions to one service, the model that answers your questions picks what to look up, from your
  words alone. When you ask what you have about something, CanUEven searches your calendar, to-do
  list and each service that can be searched for those words, and no model picks. Then the model
  reads what was found. If that is a cloud service, nothing that was found goes to it, and it picks
  no look-up in a service, until you tick that under Connectors; without the tick, CanUEven shows you
  what it found where it can. The tick counts for that one cloud service, and for everything you
  connected. This tick is for connected services only: what your apps keep has [a switch of its own](#the-apps-switch-an-app-after-a-tap), off
  until you press it. If
  the model is in an LM Studio on another computer of yours, what was found goes there, and so can
  what your apps keep, without a tick.
- **To the disk:** nothing of what the service answers, from CanUEven. A calendar is held in
  memory for up to a day. It does not become part of the conversation or the log. LM Studio may
  write what its model read into its own log files. An app that you allowed can keep what it saw. The titles and numbers of what was
  found last are held in memory for five minutes, or until your next question about something
  else, so that "the second one" means something.

**After whose yes**

- Connecting is done by you, on the computer. You sign in at the service itself, in your browser.
- Looking something up needs your question, or an app that you allowed to look: it can look
  whenever it is open.
- One question can look in several connected services, your notes, papers and apps. Under **What
  the assistant may use** you switch off what it should leave alone. That holds for connected
  services, for "Brief me", for "what do I have about ..." when it looks in more than your notes,
  for several orders in one sentence and for what a model picks: what is off is then not looked in
  and not changed, also not through an app that works with it. A change to an app that is being
  made when you switch that app off stops there, and so does a cloud service's work on an app when
  Work IQ is switched on: nothing more is sent. What was sent before is with that company.
  **The switches do not yet hold
  everywhere.** One order said on its own on the glasses or the phone still reaches your notes,
  papers, timers and checklists, and still opens an app. An app that is switched off still listens
  for its sentences. An app you open still uses its service.
- Adding, changing, sending or deleting in a service needs a tap for each single time, on a screen
  that shows exactly what will be sent. If the service changed anything meanwhile, nothing is sent.
  Two changes in one sentence are two questions.
- Your own lists, timers and apps are changed without a tap. What an order with several parts, or
  one a model picked, changed there can be taken back for ten minutes. Taking something away from
  what an app keeps waits for a tap; an app can remove its own reminders without one.
- For each service there is a list of what it can do, with a switch for each. What a service
  adds later stays off until you switch it on.

**Where keys are kept**

- In `bridge/kept/connectors.json` on your computer. It is not encrypted. They are never sent to
  the phone, shown again, logged, or given to an app or a model.
- A calendar's private address works like a key: whoever has it can read the calendar. The screen
  says how to end it at Google, Microsoft or Apple.
- **Disconnect** forgets the key or sign-in, and tells the service, if the service offers that. What
  apps had kept after looking at it is deleted too.

**What to be careful with**

- A service's answer can hold text written by strangers. It is treated as material, not as an
  order: what is looked up, and where, is settled from your words before anything is read, and
  nothing that is found starts another look-up or change.
- One question can use more than one look-up. An order that names a thing, such as "in Linear,
  move the offer to Friday", first finds that thing by its title: CanUEven's own code compares
  the titles, no model does. Then you see the title and the change, and only your tap sends it. Ticking a to-do reads
  the list once more.
- **Free times and "Brief me".** For free times the phone gets the times and when you are busy,
  not what your meetings are called; only the name of a whole-day entry is shown. A brief looks in
  your calendar, to-do list, notes and papers at once, only after you ask. No AI is asked. A
  connected service is not told who or what you asked about. Nothing is changed or written to disk;
  it is held in memory for ten minutes at most. While Work IQ is on, only your notes and papers are
  searched.
- CanUEven believes a service that says "this only looks", unless the name of the tool says
  otherwise. If a service later does something else under the same name, CanUEven cannot notice.
  Connect only services you trust.
- A program you connect on this computer can do everything you can do there. You see the whole
  command and tick a box before it is started.
- With Work IQ on, "my calendar" means the one from work. If you name a connected service in a
  question, your words go to that service. Leave company matters out of such a question.
- An account from work is your company's to allow.

No real account at any of these services has been tried yet, only stand-ins and made-up data.

## Apps the AI builds

An app is code that a model wrote, so CanUEven does not trust it. There are two kinds.

### Apps on the glasses

They run on your computer, in a locked box: a small engine of its own, cut off from everything
else. Each box has its own memory; all boxes share only the engine's own program, prepared once,
which no app can change. The box is made so that:

| An app can | An app cannot |
| --- | --- |
| show words and drawings on the glasses | reach the internet |
| hear you after your tap, 30 seconds at most, while the display says "Listening" (正在听 in Chinese) | open files, start programs or change settings |
| keep up to 64 KB on this computer | see the bridge key, your API keys, or your services' keys and sign-ins |
| remind you of something, while CanUEven runs here and is open on the phone | see your conversation, what you kept, or another app's things |
| ask the model that answers your questions | use Work IQ |
| look at a connected service, **after your yes** | change anything there without a tap for each time |

- **Some apps that come with CanUEven also hear without being opened.** When what you say or type
  fits what one listens for ("I just watered the plants"), that app gets the sentence, before any
  model. It can keep something, set a reminder or leave a line on the first screen. Swipe up on its
  picture to take it back; a sentence that would take something away waits for a tap. An app you had built does so only if CanUEven made it at once from one of its own designs. One whose code an AI wrote gets a sentence only when you name it in that sentence or have it open. A cloud AI is never shown what apps listen for.
- **The yes is asked by CanUEven, not by the app.** Only a tap counts, and only on the page that
  ends the question. A yes to looking holds for that app and that service until you take it back
  under Apps. An app with a yes for two services can pass things from one to the other; the
  question says so.
- **What an app hears or finds, it can use.** It can keep it, show it, ask the model about it, or
  use it in a look-up at a service you allowed. If a cloud service answers your questions, an app
  that uses connected services may ask it only after the tick under Connectors.
- **An app can stay open behind a question or Help.** Its microphone is off then. It comes back
  afterwards.
- **The first screen shows your reminders of today.** The page on your phone asks your computer for them when it
  opens, every five minutes, and after a reminder changed or an answer came. Notes that are switched off, or allowed only over an encrypted connection, count here
  too. The words stay in the page's memory, are not logged, and go to no model. The same holds when you ask "What do I have
  tomorrow?" or "What is next?": this computer answers with your reminders and timers, and no model is given them.
- **An app can leave one line on the first screen**, and up to 12 more that follow it, each at its
  time. They are held in memory only. A line with a time goes then; one without
  stays until the app takes it away, CanUEven closes, or you say "forget everything". If the app has looked at a connected service and you ticked "only over an
  encrypted connection", no such line is shown on the same Wi-Fi.
- **An app that hangs or uses too much is stopped.** Nothing apps show, hear or ask is in the log.
- **Nobody has tried on purpose to break out of the box.** The checks were written by the maker of
  the box: endless loops, too much memory, floods of calls, and names an app must not see. An
  attack by somebody else has not been done. So use the apps that come with CanUEven and those
  you had built yourself, and none from strangers.

### What the apps for work keep

Everything an app keeps is in `bridge/apps/`, on this computer. These seven are about your work and can hold
names. The other apps keep what you told them too; eight of them have [a table of their own](#what-the-eight-picture-apps-keep).

| App | What it keeps | How long |
| --- | --- | --- |
| Home By | When you leave. The tasks and today's appointments you said, with their words, times and minutes, and which task runs since when. Of your to-do list only each to-do's number, the minutes you gave it, and whether it is done or left for today. No title from your calendar or to-do list | A task of your own until you finish it (something that came up: for that day). About a to-do until it is gone from your list |
| Time Plan | The things you said you want to do, with their times | The plan you are on and the last one, until a newer plan takes its place |
| Work Time | Your projects, and how long you worked on each, day by day | The times for four weeks. A project stays until you take it off and its times are gone |
| Speaking Time | The first names of your last meeting, and who talked how long | The names for 15 days. The times until you finish the meeting |
| Day Board | Of your to-do list only numbers: one for each to-do, where it lies (Now, Later or Not today), and how many you finished, with the date. None of its words. Cards you said yourself, with their words | The numbers until the app next looks at your list. A card of your own until you finish or delete it; a finished one goes when you next open the app on another day. How many you finished: for the last 7 to 14 days you used the board, however long ago that was |
| Next Meeting | The lines you said about a meeting, two at most for each name. The name itself only as a number. The start times of up to 40 coming meetings, with a number for each name and no titles, and beside a line the start of the meeting it is for. A line you said for your next meeting | Lines: until you say "delete it", or 60 newer names have come. Start times: until the app next looks at your calendar. A line for your next meeting: until the app sees that meeting |
| Meeting Pilot | Points you said for a meeting. For the meeting you started: its times and when you ticked each point. Its name only as a number | Points said beforehand: until you next start a meeting, and used only if that is within 12 hours. The meeting: until the next one takes its place |
| My Week | Nothing. It looks in your calendar each time | |

An app deletes what is too old when you next open it. A meeting you did not finish is deleted then too,
if it is more than two hours old. To delete everything at once, press **Delete what it kept** on the
screen Apps.

Next Meeting shows a line you said for a coming meeting as a reminder, two or three minutes before it starts:
your own words, never the name of the meeting. Promises reminds you of what you promised in the same way.

My Habits and Last Time keep your words too, and do not delete them because of their age:

| App | What it keeps | How long |
| --- | --- | --- |
| My Habits | The names of your habits, as you said them, and the days you did each (the last 400 for each at most) | Until you press **Delete what it kept**. A habit you let go is still kept, so that you can bring it back. Only a very long list of let-go habits loses its oldest |
| Last Time | The things you did, in your words ("Fed the baby"), and when. 20 things at most | The last 30 times for each, until you remove the thing in the app or press **Delete what it kept** |

"Forget everything" deletes nothing that these apps, or those above, have kept. It says that apps still
keep something.

### What the eight picture apps keep

Each keeps what is in this table in its own file under `bridge/apps/`, on this computer. Several of them
hold other people's names. **Delete what it kept** on the screen Apps deletes it.

| App | What it keeps | How long |
| --- | --- | --- |
| Far Windows | The one city you chose | Until you choose another |
| Door Run | Which steps you chose, the last time you said you leave, and for a run its leaving time and when you tapped each step | The run: it is over an hour after you are out, or three hours after the leaving time. The rest: until something newer |
| Big Climb | A few of your words for what the pile is ("essays"), how many, how many are done, when you started and finished, the day it is due. The pile before it too | Until newer piles take their places |
| Money Tank | Your budget, and each thing you spent: the amount, a few words for what, and when | The budget until you change it. A spend: 62 days, deleted the next time the app saves after that. Over 300, spends too old to count on any screen go first, then the oldest are added together |
| Paper Kites | For each thing you wait for: the person's name, what it is, since when and by when. 20 at most | Until you say or tap that it arrived, however late |
| Fridge Shelf | The names of the foods and the last day guessed for each | Until you take it out, or 60 days past that day |
| Fair Split | Names, who paid how much for what and who shares it, the payments made, and the table as it was before the last change | Costs and payments until all is paid, then still in that one copy until the next change. Names until you remove them |
| Coffee Round | Names, how each takes their drink, how many rounds each made and when, who is away today, who made the last one | Until you say "remove Sam". The name of who made last stays until somebody else does |

None of the eight asks a model or reaches the internet: their own code works out what they show. That is
not the same as saying their words never reach a model:

- **When you ask CanUEven to look everywhere** ("find everything about Sam"), it looks through what
  apps have kept, these eight included. The model on your computer may read what fits, and so may an
  LM Studio on another computer of yours. A cloud service gets none of it. LM Studio may write it to
  its log files. ("What do I have about Sam?" can be answered by "Brief me" instead, which does not
  look in apps.)
- **A sentence that none of the apps takes** is answered like any other question, so the model gets it. For
  example "I spent 8 on lunch" before Money Tank has a budget, or "I paid 40" while Fair Split has nobody to
  share with.
- **Lines and reminders.** Door Run (the leaving time), Big Climb (how much is left) and Fridge Shelf (the
  food to use first) can leave a line on the first screen. Door Run and Paper Kites can remind you; a kite's
  reminder says the person's name and the thing. On the same Wi-Fi these are only [hidden from listeners](#the-same-wi-fi), like every answer.

### Apps that open on the computer

Games that move, for example, are pages. You can ask for one from the glasses, but it opens only
on the computer, inside a frame in the browser. The browser is told to refuse it every connection,
pop-up and look at the screen around it. It gets no file unless you pick one in a box it opens,
and it cannot send it anywhere. A script that CanUEven adds first also takes away WebRTC,
a way for pages to connect directly to other computers. The page's address is a throwaway
ticket, not the bridge key. Such a page keeps nothing and cannot use connected services. If it
fails and you ask for a repair, the error message goes to the model that builds.

**One gap, in some browsers.** A page can try to leave for an address, or ask the browser to get
ready for one. The page at that address is never loaded, but the browser looks the name up and may
greet it, so a few typed words put into a name can leave the computer. A recent Chrome or Chromium
is told to refuse that too, and Chromium 159 did. Firefox, Safari and older browsers do not know
that rule. Type nothing secret into a page app there.

### What the model that builds gets

By default it is the model that answers your questions. On the screen Apps you can choose a cloud
service only for building. That takes your own key and a press on the screen that says what goes there. Your questions do not go there.

**Nothing goes to a cloud builder unless you press for it.** Said or typed, a wish is only offered,
with the company's name and your words, and nothing leaves until you tap. A wish for an app on the
computer is built from the screen Apps. When the builder asks you one question back, your spoken
answer goes to it without another tap.

#### Making an app by talking: one yes for that app

On the glasses one yes, a tap or a spoken "yes", covers all the changes you then ask for in **that
app**, until you close it. The card says so before anything leaves. Under that yes go the change you
say now, the app's code, and the last few sentences (six at most) you said about this app since then,
so that "do those two" can be understood. A sentence that sounds private is not among the earlier
ones.

The yes ends when you close the app or say "that's it", after ten quiet minutes, on "forget
everything", on a new conversation, when the company or the key changes, when Work IQ is switched on,
when the app is switched off and when CanUEven closes. After that the next change asks again.
Rebuilding the app is not closing it. A sentence that CanUEven takes for private, and one that only might
be about the app, are still asked about each time. What you say aside, about something else, is not meant
for the builder.

**Do not rely on that to keep something private.** CanUEven goes by the words it hears, and it can be
wrong: with the yes given, "add my blood pressure numbers" sounds like a change to the app and is sent.
Whenever a service on the internet builds your apps or answers you, assume that what you say to the
glasses is not private. If it has to be, choose LM Studio, or close the app first.

The builder may answer in words instead of changing the app ("what else could it do?"), and may offer
one next idea. Both are only words on the screen: nothing changes until you ask for it. The words are
the model's, and can be wrong.

A field that held words while Work IQ was on stays on this computer until every field is empty
again, and a window left open from before this rule is told
to copy the words and reload, and nothing is sent.

| It gets | It does not get |
| --- | --- |
| your wish, your changes, and your answer to its question | your questions, the answers to them and the rest of the conversation |
| when you shape an app by talking: the last few sentences you said about that app under your yes | anything said about something else, before your yes or while Work IQ was on |
| the code of the app it changes | what the app has kept |
| what went wrong in a trial run with made-up data | anything from your calendar, mail or notes |
| the names and descriptions of what your connected services can do; a cloud service gets how many choices a field has, not their names | their answers, addresses, keys and sign-ins |
| after a mistake of an app on the glasses: the kind of mistake and the line of code | the words of the error, which could quote your data |

**Apps made with Work IQ on never go to a cloud service.** And for a day after Work IQ was last on, CanUEven sends a cloud service nothing to build
on its own: only a model on this computer builds then. The one way past is on the computer's screen, after
it is switched off: it shows the exact words, and sends them once if you press "Send these words".

- While Work IQ is on, only a model on this computer builds. If you switch it on during a build,
  nothing more is sent.
- An app that was made or changed in that time is marked, for good. Only a model on this
  computer may change or repair it, also after Work IQ is off.
- A marked app asks only a model on this computer. The same holds for an app you only used in
  that time, until you delete what it kept.
- For an app on the glasses where nobody knows, it counts as marked. One gap: a page from an
  older version, with no trace of Work IQ left in the settings, cannot be told apart and is not
  marked.
- The mark cannot see company words that you say yourself in a new wish after Work IQ is off.

## The same Wi-Fi

On the same Wi-Fi the phone opens CanUEven's page over plain HTTP, which is what Even's QR code mode is
built for. The page then scrambles everything it sends and unscrambles what comes back, with secrets that
were in the code you scanned. There is nothing to install and nothing to press.

| Somebody on your Wi-Fi who ... | can |
| --- | --- |
| only listens | see that you use CanUEven, when, and roughly how much is said. Not the words, the sound, the answers or the secrets in the code, and what they recorded opens nothing later |
| can change what travels, for example by posing as your router | read everything and use CanUEven as you, without a sign. The page itself still arrives in the open, so they can hand your phone another page. That can be any guest with the Wi-Fi password |

So this is not a reason to trust a cafe's or a hotel's network. For anything private, use
[From anywhere](../README.md#from-anywhere): there the private network, or the `https://` address, also
stops people who tamper. That is why CanUEven does not count the same Wi-Fi as an "encrypted connection".
Work IQ, and what you allowed only over an encrypted connection, stay off it.

**After an update, scan once.** A phone with a code from before goes on in the open, as before, until any phone
has used the new code. From then on the old code opens nothing on any way in, "From anywhere" included,
so each phone has to scan the new one, best before you leave the house. The phone's page (once it has been opened again after the update) and
Settings say so while a phone still comes with an old code, on the same Wi-Fi and from anywhere.
An older version of CanUEven sent the old code in the open: somebody who listened
then could have kept it, and it ends here too.
Home says it as well while such a phone is connected. On the same Wi-Fi that is a line under the title, with a button that
shows the code; when something more urgent stands there, such as no AI answering, that comes first. From anywhere, where
nobody can read along, it stands under **What is running** once everything is ready.

**If the Even app drops a part of the code.** The secrets stand behind the `#` in the address, a part that
a browser never sends. Even does not say whether its app hands that part to the page; its simulator does, and
nobody has tried the real app. If it does not, the page asks for a secret of its own with a
word in the address that works once, and Home then shows a new code. A listener hears that
word too. If two devices come with the same word within ten minutes, both are put out and the phone has to scan again;
nothing is done for such a phone in its first three seconds. So a listener can make you scan again in that time. One gap
stays: a listener who uses the word while your phone loses the Wi-Fi at that very moment, for more than ten minutes,
stays in. Deleting `bridge/.bridge-token` and starting again puts everybody out.

**How it is made.** No cryptography of our own: the page and the computer both use libsodium
([licence](licences.md)), an exact version that comes with the parts, and only its ready-made pieces for this
purpose: agreeing on keys (`crypto_kx`), one key for each request (`crypto_kdf`), and sealing a stream
(`crypto_secretstream`). The phone knows the computer by the public key in the code. Each time the page is
opened, both make new keys and forget them afterwards, so a secret that gets out later does not open what was recorded
before, except the first message of each connection, which holds the phone's secret and none of your words. Lengths are rounded up. A
request that is sent a second time is not carried out again. A computer that could break today's key agreement (a large
quantum computer) could read recordings. The steps are in `bridge/sealed.mjs`,
`bridge/glasses/line.js` and `bridge/glasses/seal.js`. Nobody outside this project has reviewed them, and nobody but their builder has tried to break them: such a trial was planned and did not take place.

## What it cannot guarantee

- **The same Wi-Fi: it stops somebody who listens, not somebody who tampers.** Anybody who can change
  what travels on the network, such as a guest with the Wi-Fi password and the right program, can
  read everything and use CanUEven as you. You would not notice.
  See [The same Wi-Fi](#the-same-wi-fi).
- **The Even app.** Audio and text pass through Even's app on the phone. Even's
  developer documentation does not say what the app itself records or sends to Even
  Realities. This project cannot see or control that.
- **The glasses' screen.** People nearby cannot read the display, but a phone screen
  showing the app page can be read over a shoulder.
- **The computer.** Anyone who can use your account on the computer can read
  `bridge/.env`, `bridge/.bridge-token`, `bridge/.bridge-seal` and everything in `bridge/kept/` and `bridge/apps/`,
  the sign-ins of connected services included, and can use LM Studio. Lock the computer, and
  use disk encryption.
- **Downloads.** The first start downloads the app's parts from the npm registry (the
  versions are pinned in `bridge/package-lock.json`), a speech model from
  huggingface.co (a second one only if you choose "Hears better"), and, if the computer
  has no Node.js, a copy from nodejs.org that is checked against Node.js's official checksum before it is used. All of it is kept
  inside the project folder. When parts or the standard speech model are found damaged at a later start, they are downloaded again from the same
  two places, the npm registry and huggingface.co; a program file that is gone is not, because a security tool may have removed it. Four more downloads happen only when their owner asks for
  them in the app: the program that draws a window of its own (Electron, from GitHub), Microsoft's Work IQ program (about 115 MB)
  and GitHub's program for Copilot (about 110 MB), both from the npm registry,
  and a first chat model, which LM Studio fetches from its own catalogue.
- **What is written outside the project folder.** Everything CanUEven saves is inside the project folder,
  except the shortcut if you ask for one: `CanUEven.lnk` on the desktop (Windows),
  `CanUEven.app` in `Applications` in your home folder (Mac), or
  `~/.local/share/applications/canueven.desktop` (Linux; under `XDG_DATA_HOME` if that is set). It is made only when you ask for it on
  this computer, with its button or by typing it in the line at the foot of the screen. It holds the place of the start file (on Windows, Windows itself can add
  details such as this computer's name), and is removed by the button **Remove it** in Settings, or by typing that. A file of that name that CanUEven did not make is never
  replaced or removed. On Windows, Windows PowerShell writes it, without any switch that loosens the
  computer's rules; where a computer does not allow it, CanUEven says so and tries no other way.
  It does not start CanUEven when you sign in. If OneDrive or another service copies your desktop, it copies the shortcut too.
- **Updates.** CanUEven looks for a new version only when its owner asks, with the
  button in Settings or by typing it on this computer, never by itself. It then asks GitHub (`raw.githubusercontent.com` and
  `codeload.github.com`) for this project's public files and sends nothing else. A
  download is used only if it names the exact version it is, that version has a higher
  number than the one installed, and every file in it is the same as GitHub's own copy
  of that version, fetched separately. No address in a reply is followed. This is the
  trust of downloading the ZIP from the project page by hand: it rests on GitHub and on
  the project's account there, and it is not a signature. A downloaded version is put
  in place at the next start, never over the settings, keys, built apps, what you kept, models or
  downloaded parts, and the replaced files are put back if anything fails. Only the
  app's own screen on the computer itself can start a check or a download.
- **Someone who has the code for the phone.** They can do what your phone can: ask questions, ask what you
  kept and delete a thing they were shown, open your talks, ask about your papers and connected
  services, open and delete apps on the glasses, ask for new ones, read a reminder that has come
  due, set or remove one that was offered, take back what an order just did, and give the yes that
  the glasses ask for. The copy of your timers and lists they get only with the random mark of your phone, which
  is in no code; but by leaving copies of their own, twelve or more, they can push yours out, and then a reload on
  your phone starts empty. They cannot open the computer's screens or read keys. If a code got into the
  wrong hands, delete `bridge/.bridge-token` and start CanUEven again: every code handed out so far
  then stops working, on every way in.
- **Deleted is not always gone.** The files are not encrypted by CanUEven. That is the job of the
  computer's own disk encryption. A backup can still hold what you deleted.
- **What a built app does inside its box.** The box is there to keep an app away from everything
  else. It does not make the app correct: a model can write an app that miscalculates or
  misleads. Don't rely on one for anything that matters without checking it.
- **A cloud service, if you choose one.** What OpenAI or Anthropic do with questions, wishes and
  code is set by their terms for API customers, not by this project. For GitHub Copilot it is GitHub's terms,
  and those between GitHub and the maker of the model; how long GitHub keeps questions it does not say clearly. What they already got
  cannot be deleted from here.
- **A connected service.** What it does with a look-up is set by its own terms.
- **LM Studio's own records.** LM Studio is a separate program. It writes the requests
  it receives to log files on the computer (the `server-logs` folder inside its
  `.lmstudio` folder): during testing, questions were found there in plain text, and
  some answers. Nothing in them leaves the computer, but they are kept until someone
  deletes them, so "nothing is kept" above is true of CanUEven and not of LM Studio.
  With Work IQ on, what Work IQ returned is in those files too: in a test with made-up
  answers, both the questions and the look-up results were found there in plain text.
- **The library that runs the speech models** (ONNX Runtime, made by Microsoft) would report on its
  own use, such as that a model was started. CanUEven switches these reports off, also on Windows.
  On a Mac and on Linux the library has an off switch for this. On Windows, the version used here
  does not read it; CanUEven sets a switch the library has for its own tests, and then it does not
  sign up as a source of reports to Windows. The library does not promise to keep that switch, so a
  check on GitHub's Windows machines watches it: that the library still has it, that CanUEven sets
  it, and that Windows no longer lists the library as such a source. Nobody has looked on a PC of
  their own.
- **Microsoft's Work IQ program**, if that way is chosen. It is Microsoft's software,
  fetched from the npm registry by `npx` each time a newer version is out, so this
  project does not fix which version runs. It holds the Microsoft sign-in, talks to
  Microsoft's service, and keeps its own files in a `.work-iq-cli` folder in your user
  folder. What it stores and sends is covered by Microsoft's terms, not by this
  project. CanUEven hands it the question, reads back the answer, and stops it when
  CanUEven itself quits. **Sign in to Microsoft** in Settings starts Microsoft's own sign-in: CanUEven
  does not read what it prints. **Save** neither fetches nor starts the program before
  the check there has passed; for whoever had Work IQ on already, nothing changes. **Check it** sends one fixed question, about today's date, and keeps only
  whether an answer with a date came.
- **What a model makes of Work IQ.** A model can answer a work question without looking
  it up, or misreport what came back. While Work IQ is on, every answer to a question ends with
  `(from Work IQ)` or `(not from Work IQ)`. The first says a look-up happened, not that
  the summary is right; the second says the answer is the model's own and, for a work
  question, a guess. An answer that a model words from a connected service names that service
  instead; a calendar or to-do list read out as it stands names none.

## Before any company data is involved

Without Work IQ or a connected work account or calendar, CanUEven fetches nothing from your
company. Company words get in only if you put them in: by saying or typing them, in a photo or in
a paper. Switching Work IQ on brings company data into the answers. The app
enforces some of the conditions for that itself; the rest have to be arranged.

Enforced by the app while Work IQ is on:

1. **Encryption between computer and phone.** Answers go out only through the
   `https://` address or a private VPN such as Tailscale. The same Wi-Fi does not count. A VPN is
   recognised by the name of its connection, not by its address, and the phone's own
   address must not be on one of the computer's ordinary networks.
2. **On this computer only.** Questions are not answered by a cloud service, apps are not built
   by one, and speech does not go to a service on the internet.
3. **Read-only.** Only the tool that asks is offered to the model, unless the settings file names
   other reading tools by hand (`WORK_IQ_TOOLS`).
4. **No logging by CanUEven**, whatever `LOG_TEXT` says.

To arrange before switching it on:

1. **Your company's agreement** to Work IQ for this use. If Work IQ already answers you
   in another app, Microsoft's program will most likely work here without anyone
   setting anything up. That shows it is possible, not that it is allowed: here the
   answers pass through a local model, LM Studio's log files and the Even app. For the
   LM Studio way, IT also has to do the tenant setup in [work-iq.md](work-iq.md); ask
   for the permission to ask questions only (`WorkIQAgent.Ask`), not the permission to
   act (`WorkIQ.Act`), so that sending mail or changing files is impossible even if
   every other safeguard failed.
2. **IT approval of the Even app and glasses** for company information, or use of
   Even's enterprise offering if it has one that fits. This is the one part of the
   path this project cannot inspect.
3. **LM Studio locked down.** "Serve on Local Network" off. For the LM Studio way,
   "Require Authentication" on as well, with the token saved in CanUEven's Settings.
   Decide what to do about LM Studio's log files (see above).
4. **One person, one bridge.** Work IQ acts with the permissions of the person who
   signed in to Microsoft on that computer. A shared computer signed in as one person would let everyone
   who reaches that bridge ask about that person's mail, files and meetings. Until the
   bridge has its own sign-in for each person, run a separate bridge per person, each
   with its own bridge key and its own Microsoft sign-in.
5. **Connected services and old apps.** Disconnect what company words should not reach. An app
   that you allowed to use a service can send it what you say to the app.
6. **The computer itself**: disk encryption and a screen lock. No public tunnel
   services in front of the bridge.
7. **A way to shut it off.** Unticking Work IQ in Settings stops it at once. Deleting
   `bridge/.bridge-token` and starting again invalidates every code handed out so far.

## A shared, hosted computer (the later goal)

One machine runs LM Studio, the bridge and the Work IQ connection, and phones reach it
over the internet. What that needs beyond the lists above:

- **A fixed, encrypted address** that only approved devices can reach: a company VPN
  or Tailscale name with `https://`, entered under **Away from this Wi-Fi** in Settings.
  Not an address open to the
  whole internet.
- **A sign-in for each person** in front of the bridge, tied to their own Microsoft
  account, so that each person only ever sees their own data ("One person, one bridge" above). The
  bridge does not have this yet; it must be built and reviewed before a shared machine
  holds anyone's company data.
- **The app installed on each phone** rather than loaded by QR code (Even's packaged
  app route), so it survives the phone locking.
- **An owner.** Someone who keeps the machine patched, watches who has access, and
  can revoke it.

## Reporting a problem

If you find a way around any of the guarantees above, stop using CanUEven with
anything sensitive and tell the person who set it up. If you set it up yourself, write on the project's
[Issues page](https://github.com/MNabikhel/CanUEven/issues). Everybody can read what is written there: use
made-up data only, and say only that you found a way around a guarantee, not how.

## What was not tried

These rules were checked with automated tests and stand-ins, and by reading the code. Nobody has
tried them by hand with real glasses, a paid AI service, LM Studio's own window, a real Microsoft
sign-in, a real connected account, or on a Mac. One person has used CanUEven on Windows, but did not go through these rules.
