# Connect your calendar, to-dos, notes and home

On the computer, open **Connectors**. Nothing is connected until you connect it there, one thing at a
time.

![The screen Connectors: choose your calendar and paste its address](app-connectors.png)

> **Nobody has tried this with a real account yet.** The steps come from each company's public help
> pages, read on December 22, 2026, and can differ from what you see. It was tried with stand-ins.

**An account from work is your company's to allow.** Ask before you connect one. For Microsoft 365 at
work there is a separate way: [Work IQ](work-iq.md).

**Only want to look around?** Press **Just looking? Use a made-up calendar**, then ask "What is on my calendar
today?". Everything from it says "Sample".

## Your calendar

No sign-in. You copy one private address from your calendar and paste it. CanUEven can then look at the
calendar, never change it.

| Calendar | Where the address is |
| --- | --- |
| Google Calendar | Settings, your calendar on the left, **Secret address in iCal format** |
| Outlook.com | Settings, Calendar, **Shared calendars**, **Publish a calendar**, the ICS link |
| iCloud (Apple) | The share icon beside the calendar, **Public Calendar**, Copy |
| Another one | Look in its settings for "iCal", "ICS" or "subscribe" |

**That address works like a key.** Whoever has it can read the calendar. The Outlook.com and iCloud
ones make a link that anyone who has it can open. **If it leaks**, on the screen, says how to end each one. A
change in your calendar can take a while to arrive, perhaps hours.

Then ask: "What is on my calendar today?", "When is my next appointment?", "What do I have on Friday?",
我明天有什么安排？

**When can we meet?** "Find an hour this week", "When am I free tomorrow?", "Find half an hour on Friday
afternoon" or 这周找一个小时 shows three free times, drawn, with your meetings around them. A swipe shows
more. For five minutes you can go on: "not on Friday", "only mornings", "half an hour is enough", "and next
week?". It looks at your calendar only, not at the other person's, and books nothing. It looks from 9 to 6,
Monday to Friday, unless you say something else.

**Brief me.** "Brief me" before a meeting, or "Brief me on Priya", shows the next date and lines from your
to-dos, notes and papers with that name in them, word for word, without the AI. It reads your connected
calendar and to-do list. What you switched off is not read. TickTick and Any.do are not part of a brief yet.

## To-dos, notes, mail and home

You sign in at the service, in your browser. CanUEven never sees your password.

| Service | For |
| --- | --- |
| Todoist, TickTick, Any.do | To-dos |
| Notion | Notes and pages |
| Fastmail | Mail, contacts, calendars |
| Home Assistant | Lights, heating and sensors at home |

Say the name when you ask: "In Todoist, add buy milk", "Search my Notion for the packing list". With one
to-do list connected, "What is on my to-do list?" and "Add milk to my to-do list" are enough.

**Another service**, at the end of the list, can be added by its address, if it has an "MCP server" (its help pages say so). People
who know what that is can also connect a program on the computer. Such a program can do everything you
can on this computer, so add only one you trust.

Not on the list, because their makers do not allow it, offer nothing official, or need more set-up than
we could make easy: Google's own connectors, Microsoft To Do, Apple Reminders, Spotify, Slack,
Google Home.

## Nothing changes without your tap

- Before anything is added, changed, sent or deleted, the glasses show exactly what will be sent. **Tap
  does it. Double tap does not.**
- **Change**, beside each connection, lists what it can do, with a switch for each. What a service adds
  later stays off until you switch it on. **Rename** and **Disconnect** are there too.
- **Disconnect** forgets the address or the sign-in. What your apps kept from it is deleted too.

## Who sees what

- **Calendars and plain to-do questions** are answered by CanUEven's own code. No AI sees them.
- **For free times** the phone gets the times and when you are busy, not what your meetings are called. Only
  the name of a whole-day entry is shown.
- **Other questions**, such as a search in your notes, need the AI to pick what to look up and to read the
  result. That is the model on your computer. If you chose a cloud service for questions, nothing from a
  connection goes to it unless you tick that on this screen.
- **The service** gets the words needed to look something up.
- **Addresses and sign-ins** are in `bridge/kept/connectors.json` on your computer. They are never sent to
  the phone. Whoever can use your account on this computer can read the file.
- **On ordinary Wi-Fi** answers travel to the phone unencrypted. Tick **Show it only over an encrypted
  connection** if you do not want that, and set up [From anywhere](../README.md#from-anywhere). Apps that
  have looked at what you connected then do not open on ordinary Wi-Fi either. Their reminders say only
  that there is one.
- **LM Studio** may write what it is asked, looked-up text included, into its own log files.
- **While Work IQ is on**, "my calendar" and "my next meeting" mean the one from work. Say "Ask My calendar
  about tomorrow" for the one you connected here.

The full description is in [security.md](security.md).
