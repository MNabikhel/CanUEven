# More services to connect: what was added, what was left out, what nobody has tried

December 22, 2026. **Nobody has tried any of these with a real account.** Everything here comes from public
help pages read that day, and from stand-ins: small programs that answer the way the service documents, or, where
it documents nothing, the way we guessed. No sign-in was pressed, no program registered and no account opened.

## What was added

The rule for the short list (`bridge/connectors/catalog.mjs`): the service's **own pages** say that a program
may register itself, so nobody has to set up an app of their own first, and a question can be answered in
**one look-up**. "Localhost" says whether those pages allow the browser to come back to a program on the same
computer, which CanUEven needs. "Implied" means that they describe such a program (Claude Code or a like one)
without saying the word.

| Service | Address | Localhost | What an account needs | Source |
| --- | --- | --- | --- | --- |
| Linear | `https://mcp.linear.app/mcp` | implied | In a team, who runs it can have to allow it | [page](https://linear.app/docs/mcp) |
| ClickUp | `https://mcp.clickup.com/mcp` | implied | Free plan: 100 calls a day | [page](https://developer.clickup.com/docs/connect-an-ai-assistant-to-clickups-mcp-server) |
| Sunsama | `https://api.sunsama.com/mcp` | implied | An account; names of its tools are not published | [page](https://help.sunsama.com/docs/ai/mcp/) |
| Morgen | `https://mcp.morgen.so/mcp` | implied | A paid plan or its trial | [page](https://www.morgen.so/guides/how-to-connect-claude-chatgpt-cursor-to-morgen) |
| Granola | `https://mcp.granola.ai/mcp` | implied | Free plan: the last 30 days | [page](https://docs.granola.ai/help-center/sharing/integrations/mcp) |
| Evernote | `https://mcp.evernote.com/mcp` | stated | A paid plan | [page](https://dev.evernote.com/mcp/authentication) |
| Capacities | `https://api.capacities.io/mcp` | stated | A paid plan | [page](https://docs.capacities.io/developer/model-context-protocol) |
| Attio | `https://mcp.attio.com/mcp` | implied, in its blog | A workspace | [page](https://attio.com/engineering/blog/building-the-attio-mcp-server) |
| Close | `https://mcp.close.com/mcp` | implied | An account; only what your role may see | [page](https://developer.close.com/mcp) |
| Intercom | `https://mcp.intercom.com/mcp` | stated | Kept in the USA. Europe has another address (`https://mcp.eu.intercom.com/mcp`, by address); Australia is not supported | [page](https://developers.intercom.com/docs/guides/mcp) |
| Everhour | `https://api.everhour.com/mcp` | implied | An account | [page](https://developers.everhour.com/mcp-connect) |

The six that were there before (Todoist, TickTick, Any.do, Notion, Fastmail, Home Assistant) were read again.
Home Assistant moved its address with version 2026.8; an older one is now found at its older address by itself.

## What a person gets from them

- **The right look-up.** The tools of a service are sorted by the words of the question, and the model sees the
  twelve likeliest, not fifty. A number the wearer did not say is made up, and is thrown away. If the model writes
  nothing usable, a search with the wearer's own words is made instead.
- **What matters of the answer.** Addresses, pictures, ids and colours go. Days are written as a person says
  them ("tomorrow, Wed 23 Dec 09:30"). Of a long page the passages stay that the question is about.
- **A plain list without the AI.** "What are my issues this week?" is shown as a numbered list by code.
- **"The second one", "it".** Good for five minutes after an answer, in memory only.
- **A change that names a thing.** "In Linear, move the offer to Friday" uses the sentence's one look-up to find
  the offer by its title. The display then shows which one it is, and every field that will be sent. When two
  fit, it asks. When none fits, nothing happens. Only the tap sends it.
- **Hours, not seconds.** "time: 10800 (3 h)": the number that is sent stays, and what it means stands beside it.
- **Said plainly on the display:** turning a lock "off" in Home Assistant unlocks the door; Any.do only prepares an
  edit, so CanUEven does not offer it; an answer that looks like a yes but says no is told as a no, and one that did only half names what was not done; Notion can still be
  at work after its answer.
- **Each way a sign-in goes wrong** ends in a plain sentence with the next step: not allowed in the browser, company has
  to allow it, plan does not include it, program not approved, window closed, too late, service down, wrong address, sign-in
  run out. What the service itself writes is never shown there; it only helps to recognise the case.

## Several services in one question

The owner has decided that one question may look in several services. lane-assistant builds that. What this
branch adds for it is checked in `bridge/test/connect-together.test.mjs`: several services can be read at
the same time, each with its own time limit and its own plain failure, and whatever does not clearly only
read counts as a change.

## Left out, and why

**Can probably be added by their address** ("Another service" on the screen). Their pages leave open whether a
program on your own computer may sign in, or it takes more than one look-up:

| Service | Address | Remark |
| --- | --- | --- |
| [Cal.com](https://cal.com/docs/mcp-server.md) | `https://mcp.cal.com/mcp` | reports of a list of approved return addresses |
| [Calendly](https://developer.calendly.com/calendly-mcp-server) | `https://mcp.calendly.com` | "localhost may be allowed" |
| [Reclaim](https://help.reclaim.ai/en/articles/17507556-mcp-overview-use-reclaim-in-your-ai-tools) | `https://mcp.reclaim.ai` |  |
| [Akiflow](https://product.akiflow.com/articles/4302815-akiflow-mcp) | `https://mcp.akiflow.com/mcp` |  |
| [Fireflies](https://docs.fireflies.ai/getting-started/mcp-configuration.md) | `https://api.fireflies.ai/mcp` | takes a key too |
| [Fathom](https://developers.fathom.ai/mcp-docs) | `https://api.fathom.ai/mcp` |  |
| [Otter](https://otter.ai/blog/claude-cant-help-with-your-work-if-it-doesnt-know-what-happened-in-your-meetings) | `https://mcp.otter.ai/mcp` | address seen only in a search result |
| [tl;dv](https://support.tldv.io/en/articles/15322415-mcp) | `https://mcp.tldv.io/mcp` |  |
| [Read AI](https://www.read.ai/resources/aconnect-read-ai-to-your-ai-assistant) | `https://api.read.ai/mcp` |  |
| [Superhuman Mail](https://superhuman.com/mail/features/email-mcp) | `https://mcp.mail.superhuman.com/mcp` | address seen only in a search result |
| [Missive](https://missiveapp.com/docs/ai/mcp/server/connect) | `https://mcp.missiveapp.com` |  |
| [Help Scout](https://docs.helpscout.com/article/1779-connect-your-ai-agent-with-help-scout-to-search-conversations-and-pull-reports) | `https://mcp.helpscout.net/mcp` |  |
| [Trello](https://support.atlassian.com/trello/docs/connect-trello-to-ai-assistants-with-trello-mcp/) | `https://mcp.trello.com/v1` |  |
| [Teamwork](https://support.teamwork.com/projects/TeamworkAI/use-ai-assistants-teamwork-mcp) | `https://mcp.ai.teamwork.com` |  |
| [Basecamp](https://basecamp.com/ai) | `https://mcp.basecamp.com/mcp` |  |
| [Shortcut](https://www.shortcut.com/help/integrations/mcp-server.md) | `https://mcp.shortcut.com/mcp` |  |
| [folk](https://developer.folk.app/mcp/connect) | `https://mcp.folk.app/mcp` |  |
| [Day AI](https://day.ai/mcp) | `https://day.ai/api/mcp` |  |
| [Stripe](https://docs.stripe.com/mcp.md) | `https://mcp.stripe.com` | money: takes a key too |
| [Square](https://developer.squareup.com/docs/mcp) | `https://mcp.squareup.com/mcp` | a list of approved programs |
| [Pipedrive](https://support.pipedrive.com/en/article/mcp.md) | `https://mcp.pipedrive.ai/mcp` | approval can be needed |
| [PayPal](https://developer.paypal.com/ai-tools/mcp-server) | `https://mcp.paypal.com/http` | others report that this address is gone |
| [Craft](https://support.craft.do/en/integrate/mcp/setup-guides) | `https://mcp.craft.do/my/mcp` |  |
| [Raindrop.io](https://help.raindrop.io/integrations/mcp.md) | `https://api.raindrop.io/rest/v2/ai/mcp` | takes a key too |
| [Readwise](https://docs.readwise.io/tools/mcp) | `https://mcp2.readwise.io/mcp` |  |
| [Miro](https://developers.miro.com/docs/miro-mcp) | `https://mcp.miro.com/` |  |
| [Slite](https://slite.com/help/77mvFqJWG1tduF/Slite-MCP) | `https://api.slite.com/mcp` |  |
| [Guru](https://help.getguru.com/docs/connecting-gurus-mcp-server) | `https://mcp.api.getguru.com/mcp` |  |
| [Tana](https://tana.inc/learn/features/mcp) | `https://home.tana.inc/mcp` |  |
| [Coda](https://superhuman.com/docs/features/docs-mcp) | on its page | the page has the address |
| [Egnyte](https://developers.egnyte.com/integration/cfs/api-docs/remote-mcp-server) | `https://mcp-server.egnyte.com/mcp` | a company can restrict it |
| [Toggl](https://docs.toggl.com/toggl-mcp-and-cli) | `https://app.toggl.com/mcp` | new accounts only |
| [Harvest](https://support.getharvest.com/hc/en-us/articles/46293697226381-Harvest-MCP) | `https://api.harvestapp.com/mcp` |  |
| [Hubstaff](https://support.hubstaff.com/hubstaff-mcp-server/) | `https://mcp.hubstaff.com/` |  |
| [Productive](https://help.productive.io/en/articles/14817386-mcp-server) | `https://mcp.productive.io/mcp` |  |
| [TimeCamp](https://docs.timecamp.com/mcp-server) | `https://mcp.timecamp.com/mcp` |  |
| [Deel](https://developer.deel.com/mcp) | `https://api.letsdeel.com/mcp` | company accounts, after Deel's check |
| [Jotform](https://www.jotform.com/developers/mcp/) | `https://mcp.jotform.com` |  |
| [Tally](https://tally.so/help/mcp) | `https://api.tally.so/mcp` | takes a key too |
| [Zapier](https://docs.zapier.com/mcp/) | `https://mcp.zapier.com/api/v1/connect` | reaches whatever you set up there |
| [IFTTT](https://ifttt.com/mcp) | `https://ifttt.com/mcp` |  |
| [Make](https://developers.make.com/mcp-server/) | `https://mcp.make.com/v2` |  |
| [Pipedream](https://pipedream.com/docs/connect/mcp/users.md) | `https://mcp.pipedream.net/v2` |  |
| [n8n](https://docs.n8n.io/connect/connect-to-n8n-mcp-server.md) | your own, ending in /mcp-server/http | takes a key too |
| [Kiwi.com](https://github.com/alpic-ai/kiwi-mcp-server-public) | `https://mcp.kiwi.com` | no account; searches flights |
| [Withings](https://static.withings.com/content/v2/app/mcp/en/index.html) | `https://mcp.withings.com/mcp` | health figures |
| [Homey](https://homey.app/en-us/wiki/control-your-smart-home-with-ai/) | `https://mcp.athom.com` |  |
| [Strava](https://support.strava.com/en-us/articles/15401531-strava-mcp-connector) | `https://mcp.strava.com/mcp` | people report refusals |
| [YNAB](https://support.ynab.com/en_us/mcp-S1wvNaXAMe.md) | `https://api.ynab.com/mcp` | checked programs only |
| [AllTrails](https://www.alltrails.com/press/strike-up-a-conversation-with-alltrails-in-claude) | `https://www.alltrails.com/mcp` | address seen only in a listing |

**With a key made in the account there, pasted beside the address:** [monday.com](https://developer.monday.com/api-reference/docs/integrate-with-monday-mcp),
[Smartsheet](https://developers.smartsheet.com/ai-mcp/smartsheet/install-the-smartsheet-mcp-server.md),
[GitHub](https://github.com/github/github-mcp-server) (its address ending in `/mcp/readonly` only looks),
[Hubitat](https://docs2.hubitat.com/en/apps/ai-mcp-connector-integration), [openHAB](https://www.openhab.org/addons/integrations/mcp/),
Zoho [Mail](https://www.zoho.com/mail/help/mcp/getting-started.html) and [CRM](https://www.zoho.com/crm/developer/docs/mcp/overview.html) (there the address itself holds the key).

**Not possible today:**

| Why | Which |
| --- | --- |
| You would have to register an app of your own there | [Google Calendar](https://developers.google.com/workspace/calendar/api/guides/configure-mcp-server), [Gmail](https://developers.google.com/workspace/gmail/api/guides/configure-mcp-server), [Google Drive](https://developers.google.com/workspace/drive/api/guides/configure-mcp-server), [Zoom](https://developers.zoom.us/docs/mcp/servers/connect-to-zoom-mcp-servers/), [Asana](https://developers.asana.com/docs/using-asanas-mcp-server), [Wrike](https://developers.wrike.com/docs/wrike-mcp-server-overview), [Front](https://dev.frontapp.com/docs/mcp-server), [HubSpot](https://developers.hubspot.com/ai-tools/mcp), [Salesforce](https://github.com/forcedotcom/mcp-hosted/wiki/Configuring-an-External-Client-App), [Capsule](https://developer.capsulecrm.com/v2/overview/custom-mcp-connections), [Xero](https://developer.xero.com/faq/remote-mcp), [BambooHR](https://documentation.bamboohr.com/docs/mcp-server), [Canva](https://www.canva.dev/docs/apps/mcp/access.md) |
| Your company's administrator has to make the access | [Zendesk](https://support.zendesk.com/hc/en-us/articles/11458059060250-Zendesk-Bridge-FAQ-EAP), [Box](https://support.box.com/hc/en-us/articles/43847256139923-Managing-Box-MCP-Servers), [Microsoft Teams](https://learn.microsoft.com/en-us/microsoft-agent-365/mcp-server-reference/teams) (Work IQ is the way there) |
| Only programs the maker has approved | [Slack](https://docs.slack.dev/ai/slack-mcp-server/), [Dropbox](https://help.dropbox.com/integrations/connect-dropbox-mcp-server), [QuickBooks](https://quickbooks.intuit.com/ai-integrations/), [Jobber](https://help.getjobber.com/en/articles/connect-jobber-to-ai-assistants/), [Personio](https://support.personio.de/hc/en-us/articles/38314656674333-Set-up-the-Personio-MCP-server), [Monarch](https://www.monarch.com/blog/monarch-mcp), Copper, FreshBooks, SmartThings |
| The program has to be described on a public page (a "client ID metadata document") | [Timely](https://developer.timely.com/mcp), [Typeform](https://www.typeform.com/developers/get-started/mcp/). **One small public page of the owner's would open both.** That is a decision for the owner |
| Takes several look-ups for one question | [Atlassian](https://support.atlassian.com/atlassian-rovo-mcp-server/docs/supported-tools/) (Jira, Confluence: each call needs the number of your site first), [Airtable](https://airtable.com/developers/agents/mcp/tools.md) (numbers of the base and table first) |
| Another kind of key than CanUEven sends | [Clockify](https://clockify.me/help/integrations-and-add-ons/use-clockify-mcp-server-to-connect-to-ai-agent), [Booking.com](https://developers.booking.com/mcp-server/docs/get-started.md) and Instacart (for partners) |
| Closes on January 15, 2027 | [Mem](https://docs.mem.ai/mcp/overview.md) |
| Nothing official found, which is not proof that there is nothing | Outlook.com mail, Motion, Doodle, Discord (only its manual), Shortwave, Proton Mail, Spark, Reflect and Obsidian (on your own computer only), Supernotes, ServiceTitan, Housecall Pro, Tripadvisor (only a listing elsewhere), Oura, Philips Hue, TripIt, Bring!, AnyList |

## What was tried, and with what

- **Stand-ins for all 17 services** (`bridge/test/connect-days.test.mjs`): 15 to 25 everyday questions and orders each,
  sent through the same code that serves the glasses. The model's part is played: the check writes what a model should
  write. Checked: the right tool is among the first six offered, there is one look-up at most, ids and addresses do
  not reach the display, a list fits on it, and nothing is changed before the tap. They were also run as if it
  were another weekday, hour and time zone, because "this week" ends on a Sunday.
- **Sign-ins that go wrong**: stand-ins for each case (`bridge/test/connect-signin.test.mjs`).
- **A small real model** (Qwen3, 4B, run by another program than LM Studio) chose the look-up for 16 of these sentences. In the first round it wrote things that code now stops: for "tick off the dentist" a new task of that name,
  a due date and a priority that nobody asked for, a filter that hid what was there. After that, 14 of the 16 ended with
  the right look-up. "In Fastmail, delete the newsletter" went for a note instead of the mail: nothing was found and
  nothing changed. "In Intercom, what is the email of Dana?" looked for the words "Dana email" and would have missed Dana. These sentences were used to improve the code, so this is **no measure** of how often it picks
  right. A choice took 3 to 36 seconds on the four processors here, without a graphics card. Some take no model.
- **What a sentence can not do in one look-up** is told, not guessed. Examples: tasks in a Notion database that are due today;
  the text of a task that TickTick's search gives only by title ("tell me more about it" reads it).

## Not tried

- A real account at any service, and so: whether each really lets CanUEven register, whether the browser comes back
  to this computer, and what its answers really look like.
- Real glasses. A Mac or a Windows PC.
- Fields and answers that a service does not document. In the stand-ins they are guesses, and each file in
  `bridge/test/fixtures/connect-days/` says which (`assumed`). Nearly everything is a guess for TickTick, Any.do, Sunsama,
  Morgen, Granola, Evernote, Attio and Close. Todoist and Capacities are documented best.
- How long real services take.

## Open for the owner

1. A public page that describes CanUEven, for Timely, Typeform and others that ask for one?
2. An older Home Assistant may not say which of its functions only look. CanUEven then answers no question
   from it and says so. That was not loosened.

## After the merge: what was repaired

The ten faults of `faults/connect-more.md` and points 7 and 8 of `faults/privacy.md`; then what two helpers
who built none of it found in the code, and a third found wearing it (made-up services and model, Even's
simulator, Chromium). Each repair has a check in `bridge/test/connect-faults.test.mjs`.

## Left

- The words a service itself says when it refuses something stay in its own language.
- "Do this?" shows the service's own numbers ("id: ..."), because it shows everything that is sent. The
  made-up list shows a due day without its weekday.
- After Disconnect, "in Todoist, ..." goes to the AI as an ordinary question, which does not know it was
  disconnected.
- On "Another service", Enter in the name field does nothing.
- A question that waits: sayings in "What can I say?" were not added; the words of the question stay on the
  phone (the computer keeps only that one waits, which is less than the plan asked).
- A to-do list that code showed can be followed up by place or name; other changes to it (move, rename,
  delete) are refused in plain words.

## A service that is slow

After 10 seconds the glasses say "<name> is slow. Still waiting..."; after 25 the look-up ends with what to do.
A change with no answer is said to be unsure, and is never sent again by itself. On a Chinese display these
and the other failures are in Chinese. Checks: `bridge/test/connect-slow.test.mjs`, with stand-ins and short
times; the two times were not watched in the simulator with a real service.

## A question that waits until something is connected

"What is on my to-do list?" with nothing connected now keeps the question (`glasses/plug.js`,
`features/connect.mjs`). A tap sends the computer's open screen to the button; once it is connected, a tap
on the glasses asks the question. "Connect my calendar", "Connect Todoist", "连接我的日历" do the same without
a question. A calendar's address pasted outside a field on Connectors goes into its field. Checks:
`bridge/test/connect-waiting.test.mjs`, with stand-ins. No real account was tried.
A review found, and these are repaired (checked with tests only): a tap that was the first half of Even's menu
acted; the news covered what was in use (it is now a line on the first screen, opened with a swipe down); a
second request lost the question; the computer's "waiting" line stayed.
The same reviewer saw the repairs hold (simulator and Chromium). Two limits are left: while a timer runs, a swipe
down opens the timer, not the news (which is dropped after ten minutes; asking again works); and on the phone
page without glasses the first screen has no swipe buttons, so the news line cannot be opened there.

The small model's two misses ("delete the newsletter", "what is the email of Dana") are repaired in code and
checked with stand-ins; no real small model was asked again.

## Words for README.md and docs/security.md (they are the main chat's to change)

README.md, the table of what was tried:

- "About 1,500 automated checks" -> "About 2,200 automated checks".
- The row Connectors: "Stand-ins, and the made-up calendar. For each of the 17 services on the list, 15 or
  more everyday questions and orders to a stand-in; what many real services send is a guess."

docs/security.md, under "To the disk": "The titles and numbers of what was found last are held in memory for
five minutes, or until your next question about something else, so that "the second one" and "move it to
Friday" mean something."

docs/security.md, about a service's answers: "An order that names a thing, such as "in Linear, move the offer
to Friday", also uses one look-up: it finds the number of that thing (or of the list or project it goes into)
by its title. CanUEven's own code compares the titles, no model does. Then you see the title and the change,
and only your tap sends it." The sentence before it, "one question is one look-up", changes with
lane-assistant.

docs/security.md, where it lists what waits for a tap: "A question you asked about something not yet
connected waits for ten minutes: the words stay on the phone, the computer keeps only that one waits, and
"forget everything" or a new conversation ends it."

README.md, "What was tested": "A question that waits until something is connected: with stand-ins, in the
simulator and a browser; no real account was tried."

## Two slips while reading

Two helpers opened an address that is a service's own connector, not its help pages: `docs.discord.com/mcp`
(answered with an error) and `ifttt.com/mcp` (a page, and its public description of the sign-in). No sign-in was begun and
nothing was registered.
