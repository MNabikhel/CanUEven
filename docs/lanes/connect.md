# Lane "connect": your calendar, to-dos, notes and home on the glasses

How the rest of CanUEven uses connectors: `bridge/connectors/api.md`. This page is for the README, the
security notes and the owner.

## 1. For the README

**Connect your calendar.** On the computer, open **Connectors**. Choose Google Calendar, Outlook.com, iCloud or
another one, follow the steps (open its settings, copy one address, paste it), and it is connected the moment
you paste. No account and no sign-in at CanUEven. Then ask the glasses "What is on my calendar today?", "What do I
have on Friday?", "When is my next appointment?" or "When is my dentist appointment?". It works in Mandarin
too: 我明天有什么安排？ CanUEven can look at a calendar connected this way, never change it.

**Connect more.** Todoist, TickTick, Any.do, Notion, Fastmail and Home Assistant are on a short list; you sign in
at the service, in your browser. Ask by name: "In Todoist, add buy milk", "Search my Notion for the packing
list". With one to-do list connected, "What is on my to-do list?" is enough. Any other service with an MCP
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
- To look something up, the service gets the words that takes ("wifi note"). That leaves the computer.
- On ordinary Wi-Fi the answers travel to the phone unencrypted, like all answers. The owner can tick "only over
  an encrypted connection".
- Requests go to public addresses, or to the owner's own address when that is the one typed. A service cannot point
  CanUEven at another machine in the house. Redirects are not followed with a key in hand.
- A program connected on this computer can do everything its user can. That is said, with a tick, before it is started.

## 3. What was tried, and what was not

