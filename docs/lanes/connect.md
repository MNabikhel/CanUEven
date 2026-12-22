# Lane "connect": your calendar, to-dos, notes and home on the glasses

How the rest of CanUEven uses connectors: `bridge/connectors/api.md`. This page is for the README, the
security notes and the owner.

## 1. For the README

**Connect your calendar.** On the computer, open **Connectors**. Choose Google Calendar, Outlook.com, iCloud or
another one, follow the steps (open its settings, copy one address, paste it), and it is connected the moment
you paste. No account and no sign-in at CanUEven. Then ask the glasses "What is on my calendar today?", "What do I
have on Friday?", "When is my next appointment?" or "When is my dentist appointment?". Days can be said as dates ("on December 24th") and with a part of the day ("tomorrow
morning"). It works in Mandarin too: 我明天有什么安排？ CanUEven can look at a calendar connected this way, never change it.

**Connect more.** Todoist, TickTick, Any.do, Notion, Fastmail and Home Assistant are on a short list; you sign in
at the service, in your browser. Ask by name: "In Todoist, add buy milk", "Search my Notion for the packing
list". With one to-do list connected, "What is on my to-do list?" and "Add
milk to my to-do list" are enough; without one, the second starts the glasses' own checklist, as before. Any other service with an MCP
server can be added by its address, and people who know what that is can add a program on their computer.

**Nothing changes without your tap.** Before anything is added, changed, sent or deleted, the glasses show exactly
what will be sent. A tap does it, a double tap does not. For each thing connected there is a list of what it can
do, with a switch for each. **Disconnect** forgets the address or the sign-in.

**Just looking around?** "Try it with a made-up calendar" connects a sample. Everything from it says "Sample".

An account from work is your company's to allow. Ask before you connect one. Work IQ is separate: it is
switched on in Settings, and no connector touches it. While Work IQ is on, "my calendar" and "my next meeting"
mean the one from work; name the other ("Ask My calendar about tomorrow") to reach it.

## 2. For the security notes

- Nothing is connected until the owner connects it, one at a time, on the computer.
- Addresses, keys and sign-ins are in `bridge/kept/connectors.json`, which only this user of the computer can
  read. They are never sent to the phone, shown again, logged, or given to an app or a model. Someone who
  can use this account on the computer can read the file.
- A calendar's private address works like a key: whoever has it can read the calendar. The screen says so, and
  how to end it at Google, Microsoft or Apple.
- Signing in happens in the browser, at the service (OAuth with PKCE and a way back to this computer only). The screen names
  the site to look for. Disconnecting tells the service to take the sign-in back, when it offers that.
- A tool counts as "only looks" when it says so **and** its name does not say otherwise. Every other tool needs
  a tap for each single use, on a screen that shows every field. Tools that turn up later stay off
  until the owner switches them on. A tool that once counted as changing stays so.
- What a service answers is material, not an instruction. The model picks what to look up from the
  wearer's words alone, before it sees any answer; one question is one look-up; nothing is called after that.
- Calendars, and the plain questions about a to-do list, are answered by code. No model sees them.
- With a cloud service answering questions, nothing from a connector is sent to it until the owner ticks that
  for that one service. What a connector said is never part of the conversation, so it cannot go along later.
- What a service answers is not written to the disk and not logged. A calendar is held in memory for up to a day.
- "The AI on this computer" includes one the owner set up on another computer at home: what is looked up goes there too.
  LM Studio may write the question, with what was looked up in it, into its own log files, as for any question.
- What a service, a program or the model's server says in an error is cleaned of the key, the sign-in, the calendar's
  address and the command before it is shown. The log says only that a question failed.
- A yes counts for exactly what was shown: the same connection, tool, fields and description. If the service changed
  any of these meanwhile, nothing is sent.
- A service that is added by its address can name any sign-in site. When that is another company's, the screen says
  whose account the service would get.
- A service that later changes what a tool does behind the same name cannot be noticed by CanUEven when the
  tool still says that it only looks. Connect only services you trust.
- To look something up, the service gets the words that takes ("wifi note"). That leaves the computer.
- On ordinary Wi-Fi the answers travel to the phone unencrypted, like all answers. The owner can tick "only over
  an encrypted connection".
- Requests go to public addresses, or to the owner's own address when that is the one typed. A service cannot point
  CanUEven at another machine in the house. Redirects are not followed with a key in hand.
- A program connected on this computer can do everything its user can. That is said, with a tick, before it is started.

## 3. What was tried, and what was not

Nobody has tried this with a real account, a real model, real glasses, or on a Mac or a Windows PC.

**Tried, with stand-ins on one Linux computer**

- The checks (`npm test`): the older and newer forms of the standard; signing in, renewing and giving back; services that lie,
  redirect, answer without end, repeat keys, hide that they change something, or write orders into their
  answers; calendar files made to keep the computer busy.
- Two readers who did not write the code, one for security only. What they found and what was done is below.
- The screen in Chromium, with made-up services: a wrong address, a pasted one, a second paste while the first was being
  read, a sign-in, what it can do, rename, disconnect; light, dark, and 380 pixels wide.
- Even's simulator, with a computer voice: tomorrow, tomorrow morning, next week with scrolling,
  the to-do list, adding to it with a tap and refusing with a double tap, and a long "Do this?" over several pages. What was
  sent after the tap was what had been shown.

**Not tried**

- Google, Outlook.com, iCloud, Todoist, TickTick, Any.do, Notion, Fastmail, Home Assistant: only their public pages were
  read, on 22 December 2026. The steps on the screen can differ from what a person sees there. How soon a change in a calendar
  shows at its private address was not found out; it can be hours.
- How well a real small model picks the right tool. The stand-in model always answers what the check needs.
- By voice, a wish to change the calendar: the computer voice was misheard ("and I'm meeting with Bob"), so that
  answer was tried in the checks only.
- Mandarin by voice, the program form with a real MCP program, and opening the sign-in from CanUEven's own window.

**Steps to connect a calendar**, counted from the public help pages: Google about 5 clicks and a paste, Outlook.com about 7,
iCloud about 3. In CanUEven itself it is one paste, with no button to press. A Google sign-in would need every owner to set up
a project of their own at Google Cloud, about 9 steps.

**Decided, and why**

- A calendar goes by its private address, not by a sign-in: fewest steps, no company in between, and it can only be read.
- On the short list: services whose public documentation shows that a program like this may connect. Left out: Google's own
  connectors, Asana and Slack (each owner or CanUEven would have to register an app), Outlook.com and Microsoft To Do (nothing for personal
  accounts), Dropbox and Strava (named programs only), Spotify (its terms rule out this use), Garmin, Apple Reminders and Obsidian (none
  official), Google Home (developers only), Atlassian (for work). Not clear enough: Trello, Evernote. Linear, ClickUp,
  Cal.com and Calendly can be added by their address.
- CanUEven registers itself at a service each time someone signs in. The newer way needs a page on the web that
  names CanUEven; whether to put one up is the owner's to decide.
- Tools that change something are on from the start, because each use needs a tap.
- One question is one look-up. "Tick off the milk" by voice is not offered: it takes two.
- A calendar called Home, Work or Family is only meant next to "calendar", or after "ask" or "check".
- A question such as "When is my flight?" waits 3 seconds for the calendar at most, then it is an ordinary question.
- With Work IQ on, "add milk to my to-do list" also stays with the glasses' own checklist.
- Times are shown as 15:30, not 3:30 PM.

**What the two readers found**

- Security, all fixed with a check that failed before: a field name could switch the tap off for services connected later; the
  model server's error could bring a mail into the log (with LOG_TEXT=1); keys in error messages; small calendar files
  and long streams that froze the program; a service that could keep it sending; two different plans that read the
  same; names such as `get_send_email` that passed as looking. Left as it is, and written down in part 2: a tool that
  changes behind the same name.
- Use, fixed: ordinary questions taken by a calendar called Home; "add a meeting" answered with a list; dates taken
  for today; the wrong "next meeting"; "add milk to my to-do list" not reaching the connected list; parts of a day; events over several
  days; Windows time zones; messages out of sight on the screen. Left: an event that repeats by the hour shows only its first time.

**Changed outside this lane**

- `bridge/mcp.mjs`: two options for connectors. Without them, as for Work IQ, it does what it did.
- `bridge/features/index.mjs`: the connected to-do list is asked before the glasses' own checklist.
- Two Work IQ checks (`workiq.test.mjs`, `workiq-program.test.mjs`) asked about "my next meeting" with Work IQ off. That
  sentence now belongs to the connected calendar, so they ask "which meeting is about the budget" instead.
- The lane runtime can use `connectors.find()`, `onRemoved()` and `plan.mark` (`bridge/connectors/api.md`).
