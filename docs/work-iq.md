# Work IQ: questions about your own work

Work IQ is Microsoft's service that answers from a person's own work in Microsoft 365:
mail, calendar, meetings, files and chats. With the Work IQ switch on, a question asked
on the glasses such as "When is my next meeting?" can be looked up there.

> **Status.** The switch is built and its rules are tested, but only against stand-ins:
> real Work IQ needs a company's Microsoft 365, an administrator's consent and a
> sign-in, and none of those were available. Treat the steps below as a starting point
> to go through with IT, not as a tested recipe. The Microsoft side was last checked
> against Microsoft Learn on Dec 14, 2026.

This page holds public setup notes only. Never add your company's tenant or client IDs,
internal addresses, names or data to it, or to anything else in this folder.

## How it works

```mermaid
sequenceDiagram
  participant B as CanUEven on the computer
  participant L as LM Studio on the computer
  participant W as Work IQ (Microsoft)
  B->>L: The question, and "you may use the server workiq, tool ask"
  Note over L: The model decides whether<br/>the question is about work.
  L->>W: The look-up, with the Microsoft sign-in that LM Studio holds
  W-->>L: What it found
  L-->>B: The answer
```

CanUEven never talks to Microsoft. LM Studio does: Work IQ is added to LM Studio as a
connected server (LM Studio calls these MCP servers), and you sign in to Microsoft in
LM Studio. CanUEven only tells LM Studio, for each question, that the model may use that
one server and which of its tools. So CanUEven never holds, sees or saves a Microsoft
password, token or ID.

The model still runs on your computer. What leaves it is the look-up itself, which goes
from LM Studio to Microsoft, where your company's data already is.

## What you need

- **Your company's go-ahead.** Work IQ has to be enabled by a Microsoft 365
  administrator, and company rules on which tools may see company data apply. See
  [What IT needs to do](#what-it-needs-to-do).
- **LM Studio 0.4 or newer**, with a model that can use tools. LM Studio marks those
  models as trained for tool use. Size is not what decides it: in a trial here, a
  1.7-billion-parameter model looked things up correctly and a 7-billion-parameter
  coding model did not (see [What was tested](#what-was-tested)). Try a work question
  in LM Studio's own chat before relying on a model.
- **An encrypted connection for the phone.** With Work IQ on, CanUEven does not answer
  over plain Wi-Fi. Set up [From anywhere](../README.md#from-anywhere) first.
- **Approval of the Even app and glasses** for company information. Answers pass
  through Even's app on the phone, which this project cannot inspect.

## What IT needs to do

Research only, not tested. Confirm with your Microsoft account team.

1. **Enable Work IQ in the tenant** (one time, Global Administrator): create the Work IQ
   service principal (Microsoft's app ID fdcc1f02-fc51-4226-8753-f668596af7f7) via the
   Entra admin center, Azure CLI or Graph Explorer, per "Enable your tenant for Work IQ".
2. **Billing.** Work IQ is metered in Copilot Credits. Microsoft's enablement page lists
   a usage-based billing plan in Copilot Studio with an Azure subscription and resource
   group, and the user assigned to it.
3. **Licences.** A third-party guide says every user of the `ask` tool needs a
   Microsoft 365 Copilot licence; the Microsoft pages read don't state this.
4. **An app registration in Entra ID for LM Studio as the client**: single tenant; Web
   redirect URI `http://127.0.0.1:33389/mcp-oauth-callback` (LM Studio's sign-in
   callback for remote servers); a client secret; delegated permissions on Work IQ, all
   needing admin consent. Grant **`WorkIQAgent.Ask`** only. `WorkIQ.Read` adds the other
   read tools. **Leave out `WorkIQ.Act`**: it allows changes such as sending mail, and
   CanUEven never uses it. Scopes `api://workiq.svc.cloud.microsoft/WorkIQAgent.Ask` and
   `offline_access`; authority addresses must use the tenant ID, not `common`; app-only
   sign-in isn't supported.
5. **Policy.** Admins can set Work IQ policy in the Microsoft 365 admin center.
   Microsoft says the tools that change things are blocked there by default. Keep it so.

## Set it up

### In LM Studio

1. **Add Work IQ as a connected server.** In a chat, open the **Program** tab in the
   right-hand sidebar, then **Install**, **Edit mcp.json**. Add a server called
   `workiq` that points at Microsoft's address:

   ```json
   {
     "mcpServers": {
       "workiq": { "url": "https://workiq.svc.cloud.microsoft/mcp" }
     }
   }
   ```

   IT supplies the sign-in details that go with it (the client ID and secret from step 4
   above). Those are company values: they belong in LM Studio on your computer, never in
   this project's folder.

   Microsoft also publishes a command-line program, `@microsoft/workiq`, that can run as
   the server on the computer itself (`workiq mcp`). If IT prefers that route, its tools
   may have other names: see `WORK_IQ_TOOLS` under [Settings by hand](#settings-by-hand).
2. **Try it in LM Studio's own chat first.** Switch the `workiq` server on for a chat,
   sign in to Microsoft when LM Studio asks, and ask "When is my next meeting?". If it
   does not work there, it will not work from the glasses.
3. **Let programs on this computer use it.** On the **Developer** page, open
   **Server Settings** and switch on **Require Authentication** and
   **Allow calling servers from mcp.json**. Leave **Allow per-request MCPs** and
   **Serve on Local Network** off: CanUEven needs neither.
4. **Create an API token.** In Server Settings, click **Manage Tokens**, then
   **Create Token**, and give it permission to use the servers from mcp.json. Copy the
   token: LM Studio shows it only once.

### In CanUEven

5. Open **Settings**. Under **Where the answers come from**, with LM Studio chosen,
   paste the token into **LM Studio API token**.
6. Under **Work IQ**, tick **Let questions use Work IQ**, read the notice, tick
   **My company allows this**, and save. CanUEven asks LM Studio there and then whether
   it may use Work IQ. If not, it says which switch is missing and saves nothing.

   ![The Work IQ box in Settings, with what switching it on means](app-workiq.png)

7. Open **Try it** and ask "When is my next meeting?". An answer that came from Work IQ
   ends with `(from Work IQ)`, or `（来自 Work IQ）` under a Chinese answer. An answer
   without that line is the model's own words.
8. On **Home**, scan the code again with the Even app. With Work IQ on, Home offers
   only the encrypted ways in.

To switch it off, untick the box in Settings and save. Questions then go to the model
alone again, and the conversation so far is forgotten.

## What CanUEven enforces

Each of these is in code (`bridge/workiq.mjs` and `bridge/server.mjs`) and has an
automated test (`bridge/test/workiq.test.mjs`).

- **Off unless you switch it on**, with a tick that says your company allows it.
- **Only with the model on your computer.** It cannot be on together with ChatGPT or
  Claude: company information is never sent to a cloud AI service. Choosing one switches
  Work IQ off. LM Studio must be on the same computer as CanUEven.
- **Read-only.** The model is offered one tool, `ask`. The Work IQ tools that create,
  change, delete or send (`create_entity`, `update_entity`, `delete_entity`,
  `do_action`) cannot be put on the list. If LM Studio ever reports the use of a tool
  that is not on the list, the question is stopped and the answer thrown away.
- **Encrypted, or not at all.** A phone on plain Wi-Fi gets no answers while Work IQ is
  on, only a line saying why. Answers go out only through the `https://` address or over
  a private VPN such as Tailscale.
- **Not kept by CanUEven.** As always, questions and answers are held in memory only and
  forgotten after 10 idle minutes. With Work IQ on they are never printed in CanUEven's
  output, even if `LOG_TEXT=1` is set, and LM Studio is told not to store the
  conversation.
- **Apps the AI builds never use it.**
- **No Microsoft sign-in in CanUEven.** There is nothing to steal from its files: the
  only new secret it saves is LM Studio's own API token, in `bridge/.env`.

## What it cannot control

- **LM Studio's own log files.** LM Studio writes the requests it receives to log files
  on the computer (the `server-logs` folder inside its `.lmstudio` folder). Questions
  were found there in plain text during testing, and what Work IQ returned may be there
  too. They stay on the computer, but they are kept. Ask IT whether that is acceptable,
  check LM Studio's server logging settings, and keep the computer's disk encrypted.
- **The Even app and the glasses.** As in [security.md](security.md).
- **What the model makes of it.** A model can skip the look-up and answer from
  imagination, or misreport what Work IQ returned. The `(from Work IQ)` line tells you a
  look-up happened, not that the summary is right. Check anything that matters in
  Outlook or Teams.
- **What Work IQ may see.** That is set by the permissions IT grants and by what your
  own account can open. CanUEven adds nothing and removes nothing.
- **Cost.** Each look-up uses your company's Copilot Credits.
- **Sharing.** Work IQ answers as the person signed in to LM Studio. Everyone who can
  reach a bridge can ask about that person's work. One person, one computer, one code.

## Settings by hand

These go in `bridge/.env`. The Settings screen writes the first two.

| Setting | Meaning |
| --- | --- |
| `WORK_IQ=1` | Work IQ is on. The app refuses to start if a cloud service is chosen as well. |
| `WORK_IQ_SERVER` | The server's name in LM Studio's mcp.json. Default `workiq`. |
| `WORK_IQ_TOOLS` | The tools the model may use, separated by commas. Default `ask`. Tools that change things are refused. |
| `LLM_API_KEY` | LM Studio's API token. |

## What was tested

- **The rules above**, in 16 automated checks, against a stand-in that answers the way
  LM Studio's documentation describes.
- **A real LM Studio (0.4, without its window) that had not been set up for it.**
  Switching Work IQ on was refused at once with the two switches to turn on, and
  nothing was saved. LM Studio's own refusals in that state were recorded and are what
  the stand-in replays.

- **Whether real models decide well when to look something up.** Two models in a real
  LM Studio were given CanUEven's instructions and a stand-in look-up tool with made-up
  answers. Qwen3 1.7B got four questions out of four right: it looked up the three work
  questions and reported what came back, and answered "What is the capital of France?"
  on its own. It answered a Mandarin work question correctly but in English. Qwen2.5
  Coder 7B answered the France question, and for both work questions wrote the look-up
  out as text instead of making it. CanUEven now catches that and says to choose
  another model, instead of showing that text on the glasses.

Not tested: real Work IQ, the Microsoft sign-in in LM Studio, LM Studio's desktop app
with **Allow calling servers from mcp.json** switched on, and a real model reading a
real Work IQ answer.

## Sources

- https://learn.microsoft.com/en-us/microsoft-365-copilot/extensibility/work-iq/mcp/overview
- https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/enable-work-iq
- https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/permissions
- https://learn.microsoft.com/en-us/microsoft-365-copilot/extensibility/work-iq/api-overview
- https://microsoft.github.io/copilot-camp/pages/work-iq/03-work-iq-mcp/
- https://www.truefoundry.com/docs/ai-gateway/mcp/work-iq-mcp-server
- https://lmstudio.ai/docs/app/mcp
- https://lmstudio.ai/docs/developer/core/mcp
- https://lmstudio.ai/docs/developer/core/authentication
- https://lmstudio.ai/docs/developer/rest/chat
