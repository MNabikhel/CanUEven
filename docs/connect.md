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

## Ask first, connect after

You can also just ask. With nothing to answer from, the glasses show "No to-do list yet" or "No calendar
yet". Tap, and an open CanUEven on the computer goes to the button for it (it asks first if you are in the
middle of something there). Once it is connected, the glasses say so and show your question: tap, and it is
answered. "Connect my calendar" or "Connect Todoist" does the same without a question. The question waits
ten minutes, and a double tap ends it. You still connect and sign in on the computer: nothing of that goes
through the phone.

On the Connectors screen you can also paste a calendar's address anywhere outside a field: it goes into
its field, and you press **Connect**.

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
ones make a link that anyone who has it can open. The screen says how to end each one if somebody else gets it. A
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
| Linear, ClickUp | Tasks and projects of a team |
| Sunsama, Morgen | Your day: calendar and tasks together |
| Notion, Evernote, Capacities | Notes and pages |
| Granola | Notes from meetings |
| Fastmail | Mail, contacts, calendars |
| Attio, Close | Customers, deals and calls |
| Intercom | Conversations with customers |
| Everhour | Your timer and time sheet |
| Home Assistant | Lights, heating and sensors at home |

Some need a paid plan at the service, and one that belongs to a team or a company can need a yes from the
person who runs it there. The line under each name on the screen says what we know.

Say the name when you ask: "In Todoist, add buy milk", "Search my Notion for the packing list". With one
to-do list connected, "What is on my to-do list?" and "Add milk to my to-do list" are enough.

After an answer you can go on without the name, for five minutes: "Read me the second one", "Tell me more
about it", "Move it to Friday", "Finish the first one". A question about something else ends that.

One question goes to one service. "What do I need to know before my meeting with Priya?" is not put
together from several of them.

**Another service**, at the end of the list, can be added by its address, if it has an "MCP server" (its help pages say so). People
who know what that is can also connect a program on the computer. Such a program can do everything you
can on this computer, so add only one you trust.

Not on the list, because their makers let in only programs they know, offer nothing official, or need more
set-up than we could make easy: Google's own connectors (Gmail, Drive, Calendar), Outlook.com mail, Microsoft
To Do, Apple Reminders, Slack, Zoom, Asana, Jira, HubSpot, Salesforce, QuickBooks, Dropbox, Spotify, Google
Home. Which others were looked at, and which of them can probably be added by their address, is in
[other services](other-services.md).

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
- **On the same Wi-Fi** answers are hidden from people who only listen, but somebody who tampers with the
  network could read them ([more](security.md#the-same-wi-fi)). Tick **Show it only over an encrypted
  connection** if you do not want that, and set up [From anywhere](../README.md#from-anywhere). Apps that
  have looked at what you connected then do not open on the same Wi-Fi either. Their reminders say only
  that there is one.
- **LM Studio** may write what it is asked, looked-up text included, into its own log files.
- **While Work IQ is on**, "my calendar" and "my next meeting" mean the one from work. Say "Ask My calendar
  about tomorrow" for the one you connected here.

The full description is in [security.md](security.md).
