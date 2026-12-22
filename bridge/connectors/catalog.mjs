// The short list. A service stands here only when its own public pages say that a program like this
// one may connect, and how (read on 22 December 2026; the page is named with each). None has been
// tried with a real account by the people who made CanUEven: the screen says so.
//
//   id, name, about        about: one plain sentence, for the screen
//   address                where its connector is; '' when it is at the owner's own address
//   steps                  what the person does, for the ones that need more than a sign-in
//   at(home)               for a service at home: its connector's address from the address typed
//   back                   how it wants this computer called when the browser comes back: 'localhost', or 127.0.0.1 when left out
//   note, leak             of a calendar: what to know about its address, and how to end it
//   from                   the page that says so
// Only a service stands here whose own pages say that a program may introduce itself (nobody registers an app),
// and that can answer a question in one look-up. Which were looked at and left out, and why, with every page
// that was read: docs/lanes/connect-more.md. Some of those can be added by their address.
import { typedAddress } from './web.mjs';

export const CALENDARS = [
  { id: 'google', name: 'Google Calendar', open: 'https://calendar.google.com/calendar/r/settings', link: 'Open Google Calendar\'s settings',
    steps: ['On the left, under "Settings for my calendars", choose your calendar.', 'Go down to "Secret address in iCal format" and press the copy button.', 'Come back here and paste it below.'],
    note: 'A work or school account may not have it: then your company does not allow it.', leak: 'Press "Reset" beside it at Google.', from: 'https://support.google.com/calendar/answer/37648' },
  { id: 'outlook', name: 'Outlook.com', open: 'https://outlook.live.com/calendar/', link: 'Open Outlook\'s calendar',
    steps: ['Open Settings, then Calendar, then "Shared calendars".', 'Under "Publish a calendar", choose your calendar and how much is shown, and press Publish.', 'Copy the ICS link (not the HTML one), come back here and paste it below.'],
    note: 'Outlook makes a link that anyone who has it can read.', leak: '"Unpublish" in the same place ends it.', from: 'https://support.microsoft.com/en-us/outlook/share-your-calendar-in-outlook-com' },
  { id: 'icloud', name: 'iCloud (Apple)', open: 'https://www.icloud.com/calendar', link: 'Open iCloud\'s calendar',
    steps: ['Point at your calendar in the list on the left and press the share icon.', 'Switch on "Public Calendar" and press Copy.', 'Come back here and paste it below.'],
    note: 'Apple makes a public link: anyone who has it can read everything in this calendar.', leak: 'Switching "Public Calendar" off ends it.', from: 'https://support.apple.com/guide/icloud/share-a-calendar-mm6b1a9479/icloud' },
  { id: 'other', name: 'Another calendar', open: '', link: '',
    steps: ['In your calendar\'s settings, look for a private address, "iCal", "ICS" or "subscribe".', 'Copy it and paste it below.'], note: 'Anyone who has that address can read the calendar.', leak: '', from: '' },
];

export const SERVICES = [
  { id: 'todoist', name: 'Todoist', address: 'https://ai.todoist.net/mcp', back: 'localhost', about: 'Your tasks and projects.', from: 'https://www.todoist.com/help/todoist/todoist-and-ai/connect-todoist-to-an-ai-assistant-xMSzFfHng' },
  { id: 'ticktick', name: 'TickTick', address: 'https://mcp.ticktick.com', about: 'Your tasks and habits.', from: 'https://help.ticktick.com/articles/7438129581631995904' },
  { id: 'anydo', name: 'Any.do', address: 'https://mcp.any.do/mcp', about: 'Your tasks, and the calendars you connected there.', from: 'https://www.any.do/developers' },
  { id: 'notion', name: 'Notion', address: 'https://mcp.notion.com/mcp', about: 'Your notes and pages.', from: 'https://developers.notion.com/guides/mcp/build-mcp-client' },
  { id: 'fastmail', name: 'Fastmail', address: 'https://api.fastmail.com/mcp', about: 'Your mail, contacts and calendars.', from: 'https://www.fastmail.com/help/articles/15869557281295' },
  { id: 'linear', name: 'Linear', address: 'https://mcp.linear.app/mcp', back: 'localhost', about: 'Your issues and projects. For a team, ask who runs its Linear.', from: 'https://linear.app/docs/mcp' },
  { id: 'clickup', name: 'ClickUp', address: 'https://mcp.clickup.com/mcp', back: 'localhost', about: 'Your tasks, lists and docs. The free plan answers 100 times a day.', from: 'https://developer.clickup.com/docs/connect-an-ai-assistant-to-clickups-mcp-server' },
  { id: 'sunsama', name: 'Sunsama', address: 'https://api.sunsama.com/mcp', back: 'localhost', about: 'Your plan for the day, tasks and calendar.', from: 'https://help.sunsama.com/docs/ai/mcp/' },
  { id: 'morgen', name: 'Morgen', address: 'https://mcp.morgen.so/mcp', back: 'localhost', about: 'Your calendars and tasks. Needs a paid plan or its trial.', from: 'https://www.morgen.so/guides/how-to-connect-claude-chatgpt-cursor-to-morgen' },
  { id: 'granola', name: 'Granola', address: 'https://mcp.granola.ai/mcp', back: 'localhost', about: 'Your notes from meetings. The free plan has the last 30 days.', from: 'https://docs.granola.ai/help-center/sharing/integrations/mcp' },
  { id: 'evernote', name: 'Evernote', address: 'https://mcp.evernote.com/mcp', about: 'Your notes and tasks. Needs a paid plan.', from: 'https://dev.evernote.com/mcp/authentication' },
  { id: 'capacities', name: 'Capacities', address: 'https://api.capacities.io/mcp', about: 'Your notes and daily notes. Needs a paid plan.', from: 'https://docs.capacities.io/developer/model-context-protocol' },
  { id: 'attio', name: 'Attio', address: 'https://mcp.attio.com/mcp', back: 'localhost', about: 'Your customers, deals, notes and tasks.', from: 'https://attio.com/engineering/blog/building-the-attio-mcp-server' },
  { id: 'close', name: 'Close', address: 'https://mcp.close.com/mcp', back: 'localhost', about: 'Your leads, calls and tasks in sales.', from: 'https://developer.close.com/mcp' },
  { id: 'intercom', name: 'Intercom', address: 'https://mcp.intercom.com/mcp', about: 'Your conversations with customers. Not for accounts kept in Europe or Australia.', from: 'https://developers.intercom.com/docs/guides/mcp' },
  { id: 'everhour', name: 'Everhour', address: 'https://api.everhour.com/mcp', back: 'localhost', about: 'Your timer and time sheet.', from: 'https://developers.everhour.com/mcp-connect' },
  // older: before version 2026.8 Home Assistant has only this address
  { id: 'home', name: 'Home Assistant', address: '', typed: 'http://homeassistant.local:8123', about: 'Your lights, heating and sensors.',
    steps: ['In Home Assistant, open Settings, then System, then AI, and switch the MCP server on.', 'CanUEven sees what you let voice assistants see there, and no more.', 'Check that the address below is the one you open Home Assistant with.'],
    at(home) { const u = typedAddress(home); return /\/api\/mcp(?:\/|$)/.test(u.pathname) ? u.href : `${u.origin}/api/mcp/assist`; }, older: (address) => address.replace(/\/api\/mcp\/assist$/, '/api/mcp'), from: 'https://www.home-assistant.io/integrations/mcp_server/' },
];
