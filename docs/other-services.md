# Other services: which were looked at

This page goes with [connect.md](connect.md). It was made from the services' public help pages, read on
December 22, 2026. **Nobody has tried any of these with a real account.** No sign-in was pressed, no
program registered and no account opened. Services change their pages, so check theirs if something here
does not fit.

## On the short list, and where that comes from

A service is on the short list in CanUEven when its own pages say that a program may sign itself up, so
you need not set up anything there first, and when a question can be answered with one look-up.
"Localhost" says whether those pages allow your web browser to come back to a program on the same
computer, which CanUEven needs. "Implied" means that they describe such a program without saying the word.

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

Six more are on the short list too: Todoist, TickTick, Any.do, Notion, Fastmail and Home Assistant. Their
pages were read again the same day.

## Not on the short list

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
| The program has to be described on a public page (a "client ID metadata document") | [Timely](https://developer.timely.com/mcp), [Typeform](https://www.typeform.com/developers/get-started/mcp/). No such page exists for CanUEven yet |
| Takes several look-ups for one question | [Atlassian](https://support.atlassian.com/atlassian-rovo-mcp-server/docs/supported-tools/) (Jira, Confluence: each call needs the number of your site first), [Airtable](https://airtable.com/developers/agents/mcp/tools.md) (numbers of the base and table first) |
| Another kind of key than CanUEven sends | [Clockify](https://clockify.me/help/integrations-and-add-ons/use-clockify-mcp-server-to-connect-to-ai-agent), [Booking.com](https://developers.booking.com/mcp-server/docs/get-started.md) and Instacart (for partners) |
| Closes on January 15, 2027 | [Mem](https://docs.mem.ai/mcp/overview.md) |
| Nothing official found, which is not proof that there is nothing | Outlook.com mail, Motion, Doodle, Discord (only its manual), Shortwave, Proton Mail, Spark, Reflect and Obsidian (on your own computer only), Supernotes, ServiceTitan, Housecall Pro, Tripadvisor (only a listing elsewhere), Oura, Philips Hue, TripIt, Bring!, AnyList |
