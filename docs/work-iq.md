# Work IQ: questions about your own work

Work IQ is Microsoft's service that answers from a person's own work in Microsoft 365:
mail, calendar, meetings, files and chats. With the Work IQ switch on, a question asked
on the glasses such as "When is my next meeting?" can be looked up there.

> **Status.** Built, and tested as far as it can be without a company's Microsoft 365:
> against Microsoft's real Work IQ program up to the point where it asks for a sign-in,
> and against stand-ins beyond that. No real work question has been answered through it
> yet. The Microsoft side was last checked against Microsoft Learn and the program
> itself (version 1.0.1) on Dec 14, 2026.

This page holds public setup notes only. Never add your company's tenant or client IDs,
internal addresses, names or data to it, or to anything else in this folder.

## Two ways to reach Work IQ

| | Microsoft's Work IQ program | Through LM Studio |
| --- | --- | --- |
| What it is | The program Microsoft publishes for GitHub Copilot and other AI apps (`@microsoft/workiq`). CanUEven starts it on your computer. | Work IQ is added to LM Studio's `mcp.json`, and LM Studio makes the connection. |
| Who holds the Microsoft sign-in | Microsoft's program | LM Studio |
| What you set up | A tick and three buttons in Settings | An app registration from IT, `mcp.json`, two switches and a token in LM Studio |
| Use it when | Work IQ already answers you in GitHub Copilot, or you want the shortest way to try it | IT wants the connection managed in LM Studio |

Either way the model runs on your computer, the same rules apply (see
[What CanUEven enforces](#what-canueven-enforces)), and CanUEven never holds, sees or
saves a Microsoft password, token or ID.

## The quick way: Microsoft's Work IQ program

If Work IQ already answers you in GitHub Copilot, an administrator has enabled Work IQ
and its billing for your company, and this way will most likely work without anyone
setting anything up. Step 1 below tells you within a minute; it could not be confirmed
here without a company account. Microsoft's own instructions for GitHub Copilot in VS
Code start a small program on your computer, `npx -y @microsoft/workiq mcp`. CanUEven
starts that same program.

```mermaid
sequenceDiagram
  participant L as LM Studio on the computer
  participant B as CanUEven on the computer
  participant P as Microsoft's Work IQ program on the computer
  participant W as Work IQ (Microsoft)
  B->>L: The question, and "there is one tool: ask"
  L-->>B: "Look this up: ..." (only if the question is about work)
  B->>P: The look-up, and nothing else
  P->>W: The look-up, with the Microsoft sign-in the program holds
  W-->>P: What it found
  P-->>B: What it found
  B->>L: What it found
  L-->>B: The answer
```

### Steps

1. **In LM Studio, load a model that can use tools.** Nothing else is needed there: no
   `mcp.json`, no token, no switches.
2. **In CanUEven, open Settings.** Under **Work IQ**, tick **Let questions use Work IQ**,
   read the notice, tick **My company allows this**, and leave **Microsoft's Work IQ program
   on this computer** chosen. Below it stands one button at a time:

   - **I accept Microsoft's terms.** Read them first, with the link beside it. Accepting them is your
     decision, or your company's. This press accepts them on this computer and downloads the program (about 115 MB, 150 MB on the disk, which can take a few minutes).
     Nothing else in CanUEven accepts them.
   - **Sign in to Microsoft.** Microsoft's program opens Microsoft's own window. On Windows a black
     window opens as well: leave it open, it closes by itself. If it stays and names
     an error, read it, then press a key.
   - **Check it.** One question, "What is today's date?", goes to Work IQ. Microsoft may bill it to
     your company. CanUEven shows only that an answer with a date came, or why not, and keeps no answer. If you signed in
     with the wrong account, **Sign in to Microsoft again** stands beside it, also after an answer: the date looks the same for every account.

   If you set the program up before, for GitHub Copilot for example, press **I set this up before:
   go to the check**. If the check says your company has not allowed it or has no billing set up,
   that part is IT's: see [What IT needs to do](#what-it-needs-to-do).

   ![The Work IQ box in Settings, with what switching it on means](app-workiq.png)

3. **Press Save.** It waits until you accepted the terms there or a check has passed, and says which step
   is next. Then CanUEven starts the program and checks that it has the `ask` tool and that its terms are
   accepted. Where Work IQ is on already, nothing is asked again.
4. **Open Try it and ask "When is my next meeting?".** While Work IQ is on, every
   answer to a question ends with a line that says where it came from: `(from Work IQ)` if
   it was looked up, `(not from Work IQ)` if the model answered on its own (`（来自 Work IQ）`
   and `（未使用 Work IQ）` under a Chinese answer; `（來自 Work IQ）` in place of the
   first when Traditional characters are chosen in Settings). A work answer that ends
   with `(not from Work IQ)` is a guess: don't rely on it. This check stays on the
   computer: no phone, no glasses and no Even app are involved.
5. **For the glasses**, set up the encrypted connection ([From anywhere](../README.md#from-anywhere))
   and scan the code on **Home** again. With Work IQ on, Home (and `npm run qr` and
   `npm run url` in a terminal) offers only the encrypted ways in, and a phone on plain
   Wi-Fi gets no answers; Home says so when one came in that way. When no encrypted way is
   set up, Home and both commands say so and point to [From anywhere](../README.md#from-anywhere).

### In a terminal instead

These lines do the same as the buttons, and show Microsoft's own words when something fails:

```
npx -y @microsoft/workiq accept-eula
npx -y @microsoft/workiq ask -q "When is my next meeting?"
```

The first accepts Microsoft's licence terms for the program; read them first at
https://github.com/microsoft/work-iq. The second opens a Microsoft sign-in the first time and then
prints an answer. If it asks you to sign in first, run `npx -y @microsoft/workiq auth login`. If the
terminal does not know `npx`, install Node.js (the LTS version) from https://nodejs.org: the copy
CanUEven fetched works only inside its start window. On a company computer that may be IT's to do.
Then, in Settings, press **I set this up before: go to the check**, **Check it** and **Save**.

### Switching it off

To switch it off, untick the box in Settings and save. CanUEven stops the program,
questions go to the model alone again, and the conversation so far is forgotten. A practice
talk, steps or a quiz from before get no more answers from the model: start them again. A question
that was being answered at that moment makes no more look-ups: it ends with
`Work IQ was switched off or changed in Settings while this question was being answered.
Ask the question again.` The same happens when Settings is changed to reach Work IQ
through LM Studio instead.

### What the program keeps

Microsoft's program keeps its own settings and sign-in in a folder of its own in your
home folder (`.work-iq-cli`), and on Windows it signs in through Windows' own account
service. That is the program's doing, the same as when GitHub Copilot starts it, and it
is why a sign-in made once is still there the next time. To sign out, run
`npx -y @microsoft/workiq auth logout`.

## The other way: through LM Studio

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

Work IQ is added to LM Studio as a connected server (LM Studio calls these MCP servers),
and you sign in to Microsoft in LM Studio. CanUEven only tells LM Studio, for each
question, that the model may use that one server and which of its tools. This way needs
an app registration from IT (point 4 under [What IT needs to do](#what-it-needs-to-do))
and the steps under [Set it up in LM Studio](#set-it-up-in-lm-studio).

## What you need

- **Work IQ enabled for your company** by a Microsoft 365 administrator. If it already
  answers you in GitHub Copilot, it is. Company rules on which programs may handle
  company data still apply, and they are yours to check. See
  [What IT needs to do](#what-it-needs-to-do).
- **LM Studio with a model that can use tools** (version 0.4 or newer for the LM Studio
  way). LM Studio marks those
  models as trained for tool use. Size is not what decides it: in a trial here, a
  1.7-billion-parameter model looked things up correctly and a 7-billion-parameter
  coding model handled it worse (see [What was tested](#what-was-tested)).
- **An encrypted connection for the phone**, once you go beyond trying it on the
  computer. With Work IQ on, CanUEven does not answer over plain Wi-Fi. Set up
  [From anywhere](../README.md#from-anywhere).
- **Approval of the Even app and glasses** for company information. Answers pass
  through Even's app on the phone, which this project cannot inspect.

## What IT needs to do

Research only, not tested. Confirm with your Microsoft account team. Points 1 to 3 and 5
apply to both ways; point 4 only to the LM Studio way.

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

## Set it up in LM Studio

Only for the LM Studio way.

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
   **My company allows this**, choose **Through LM Studio**, and save. CanUEven asks LM
   Studio there and then whether it may use Work IQ. If not, it says which switch is
   missing and saves nothing.
7. Open **Try it** and ask "When is my next meeting?". The answer ends with
   `(from Work IQ)` if it was looked up. If it ends with `(not from Work IQ)`, it is a
   guess: don't rely on it. The Chinese forms are in step 4 of [the quick way](#steps).
8. On **Home**, scan the code again with the Even app. With Work IQ on, Home (and
   `npm run qr` and `npm run url` in a terminal) offers only the encrypted ways in.

To switch it off, untick the box in Settings and save. Questions then go to the model
alone again, and the conversation so far is forgotten.

## What CanUEven enforces

Each of these is in code (`bridge/workiq.mjs`, `bridge/mcp.mjs`, `bridge/providers.mjs`
and `bridge/server.mjs`) and has an automated test (most of them in `bridge/test/workiq.test.mjs` and
`bridge/test/workiq-program.test.mjs`).

- **Off unless you switch it on**, with a tick that says your company allows it.
- **Only with the model on your computer.** It cannot be on together with ChatGPT,
  Claude or GitHub Copilot: company information is never sent to a cloud AI service. Choosing
  one switches Work IQ off. LM Studio must be on the same computer as CanUEven: `LLM_URL` has to use
  `localhost` or an address such as 127.0.0.1, not a name that only looks like one.
- **No speech service on the internet.** What you say is turned into text on this computer or in
  your own network. With a speech address on the internet (`STT_URL`), Work IQ cannot be on: if both
  are set, CanUEven does not start, and says why.
- **Read-only.** The model is offered one tool, `ask`. The Work IQ tools that create,
  change, delete or send cannot be put on the list, under any of the names Microsoft
  gives them (`create_entity`, `update_entity`, `delete_entity`, `do_action`, `create`,
  `update`, `delete`, `do-action`). If the model asks for a tool that is not on the
  list, or LM Studio reports the use of one, the question is stopped.
- **Every answer to a question says where it came from.** While Work IQ is on, it ends with
  `(from Work IQ)` if a look-up was made for it, and with `(not from Work IQ)` if the
  model answered on its own. Only CanUEven writes that line: if a model writes one
  itself, it is taken out. An answer from a service you connected yourself names that service.
- **Encrypted, or not at all.** A phone on plain Wi-Fi gets no answers while Work IQ is
  on, only a line saying why. Answers go out only through the `https://` address or over
  a private VPN such as Tailscale. A VPN counts only when its connection's name shows it
  is one (Tailscale, ZeroTier or WireGuard, for example), whatever its address, and only
  when the phone's own address is not on one of the computer's ordinary networks (with
  Tailscale, it must be a Tailscale address). With a VPN that does not count, use the
  `https://` address.
- **Not kept by CanUEven.** As always, questions and answers are held in memory only and
  forgotten after 10 idle minutes, even if no other question comes. With Work IQ on they
  are never printed in CanUEven's output, even if `LOG_TEXT=1` is set. When Work IQ could
  not answer, the reason goes back only to where the question was asked; the note about
  it on Home is shown on this computer only, and is forgotten with the conversation:
  after the idle time, and when Work IQ or the model is changed in Settings. While Work IQ is on,
  "keep that" does not save an answer, and flash cards made on the glasses are not saved. Your
  own words after "remember that ..." still can be.
- **No drafts.** While Work IQ is on, CanUEven writes no message drafts ("Write a reply to Priya")
  and puts no answer on your computer; your own words ("Put on my computer: ...") still go. Switch
  Work IQ off in **Settings** and both are back.
- **Apps the AI builds never use it.** While it is on, only a model on this computer builds apps.
  An app made or changed in that time never goes to a cloud service, also not after you switch
  Work IQ off.
- **Connected services are separate.** While Work IQ is on, "my calendar" means the one from work.
  If you name a service from the screen Connectors in a question, your words go to that service.
- **No Microsoft sign-in in CanUEven.** There is nothing to steal from its files.

With Microsoft's program, also:

- **Every look-up passes through CanUEven**, which holds the rules above itself rather
  than relying on another program to hold them. The model never reaches Microsoft's
  program directly.
- **Only the question is passed on.** The program's `ask` tool also accepts file
  addresses and the ID of another agent. A model does not get to choose those: CanUEven
  drops them.
- **At most two look-ups for one question.** Each one is billed to your company. After
  the second, the model is told to answer from what it found. If it still asks for more,
  you are told to ask a narrower question. When a look-up is cancelled, or runs past its
  time limit, the program is told to drop it, so that it does not go on working (and
  billing) for nobody.
- **The licence terms are never accepted for you.** The program has a tool for
  accepting them. It is never offered to the model, and CanUEven refuses to pass it on. It is used
  once, when you press **I accept Microsoft's terms** in Settings.
- **The sign-in is Microsoft's.** CanUEven opens it when you press **Sign in to Microsoft**, does not
  read what the program prints, and never asks for a password.
- **The Settings screen cannot change which program is started.** That is fixed to
  Microsoft's documented command unless `WORK_IQ_CMD` is set by hand in `bridge/.env`.
- **CanUEven's own keys are not handed to the program.**

With LM Studio, also: LM Studio is told not to store the conversation, and the only new
secret CanUEven saves is LM Studio's own API token, in `bridge/.env`.

## What it cannot control

- **LM Studio's own log files.** LM Studio writes the requests it receives to log files
  on the computer (the `server-logs` folder inside its `.lmstudio` folder). In testing,
  both the questions and what the look-up returned were found there in plain text. They
  stay on the computer, but they are kept until someone deletes them. Check LM Studio's
  server logging settings (its settings file had entries named `logSensitiveData` and
  `fileLoggingMode` when this was tested), delete old logs, and keep the computer's disk
  encrypted.
- **Microsoft's program.** It is Microsoft's software and talks to Microsoft. What it
  sends besides the look-up, and what it keeps in its own folder, is not CanUEven's to
  see or limit. It is downloaded from the npm registry when first needed, in whatever
  version is current, unless `WORK_IQ_CMD` names a version (see
  [Settings by hand](#settings-by-hand)).
- **The Even app and the glasses.** As in [security.md](security.md).
- **What the model makes of it.** A model can skip the look-up and answer from
  imagination: in testing, one model answered "Do I have any unread mail?" with "Yes,
  you have 2 unread emails" without looking anything up. Such an answer ends with
  `(not from Work IQ)`. A model can also misreport what Work IQ returned: the
  `(from Work IQ)` line tells you a look-up happened, not that the summary is right.
  Check anything that matters in Outlook or Teams.
- **What Work IQ may see.** That is set by the permissions IT grants and by what your
  own account can open. CanUEven adds nothing and removes nothing.
- **Cost.** Each look-up uses your company's Copilot Credits.
- **Sharing.** Work IQ answers as the person signed in to Microsoft's program or to LM
  Studio. Everyone who can
  reach a bridge can ask about that person's work. One person, one computer, one code.

## Settings by hand

These go in `bridge/.env`. The Settings screen writes the first three.

| Setting | Meaning |
| --- | --- |
| `WORK_IQ=1` | Work IQ is on. The app refuses to start if a cloud service is chosen as well. |
| `WORK_IQ_VIA` | `program` for Microsoft's Work IQ program, `lmstudio` (the default) for LM Studio's mcp.json. |
| `WORK_IQ_SERVER` | With `lmstudio`: the server's name in LM Studio's mcp.json. Default `workiq`. |
| `WORK_IQ_CMD` | With `program`: the command that starts the program, if not Microsoft's usual `npx -y @microsoft/workiq mcp`. For example `workiq mcp` after `npm install -g @microsoft/workiq`, or `npx -y @microsoft/workiq@1.0.1 mcp`, which runs that exact version instead of the newest, so IT can approve one version. Write an exact version number, not a range (no `^`, `~`, `<` or `>`). |
| `WORK_IQ_TOOLS` | The tools the model may use, separated by commas. Default `ask`. Tools that change things are refused, however their name is written (for example `acceptEula` or `Do_Action`). With Microsoft's program, so is any tool the program marks as changing things. |
| `LLM_API_KEY` | With `lmstudio`: LM Studio's API token. |

## What was tested

Microsoft's Work IQ program:

- **The three buttons in Settings: with a stand-in only.** Nobody has pressed them with the real
  program. Its tool list was read, and names a tool for accepting the terms that an app may call after
  the person's yes. Not known until somebody tries on a company computer: whether the program takes the
  yes that way, whether the sign-in window opens and is remembered on Windows, a Mac and Linux, and how
  it words a refusal. CanUEven recognises refusals by the wording on Microsoft's pages and in reports,
  and says so when it does not know one.
- **The real program** (`@microsoft/workiq` 1.0.1), on a computer that was not signed in
  to Microsoft. CanUEven started it, both directly and with the documented `npx`
  command, listed its tools (`accept_eula`, `ask`, `list_agents`) and offered the model
  `ask` only, with only a question to fill in. The licence terms had not been accepted,
  so the program refused the look-up. Switching Work IQ on in Settings failed within
  seconds with what to do, nothing was saved, and the program was stopped again.
  CanUEven refused to call `accept_eula`, and the terms were left unaccepted.
- **A real model, a real bridge, and a stand-in for the program.** The stand-in repeats
  the real program's start-up answer, tool list and licence refusal, and returns made-up
  work information. With Qwen3 1.7B in a real LM Studio, four questions out of four
  went right: two English work questions and a Mandarin one were looked up and answered
  from what came back, each ending with the Work IQ line (the Mandarin one in Mandarin),
  and "What is the capital of France?" was answered without a look-up. The stand-in
  received the three work questions and nothing else. Each answer took one to three
  minutes on a computer with no graphics chip.
- **A second real model, the same way.** Qwen2.5 Coder 7B looked up "When is my next
  meeting?" and answered it correctly, and answered the France question on its own.
  It then answered "Do I have any unread mail?" with "Yes, you have 2 unread emails in
  your inbox", without a look-up: made up. That is why every answer now says whether it
  was looked up. Use a model that handles tools well; of the two tried, that was Qwen3.
- **The rules above**, in automated checks against the stand-in.
- **The Settings screen**, in a browser: the choice between the two ways, the refusal
  when the terms are not accepted, the tick, and what gets saved.

Through LM Studio:

- **The rules above**, in automated checks, against a stand-in that answers the way
  LM Studio's documentation describes.
- **A real LM Studio (0.4, without its window) that had not been set up for it.**
  Switching Work IQ on was refused at once with the two switches to turn on, and
  nothing was saved. LM Studio's own refusals in that state were recorded and are what
  the stand-in replays.
- **Whether real models decide well when to look something up.** Qwen3 1.7B got four
  questions out of four right with a stand-in look-up tool. Qwen2.5 Coder 7B answered
  the general question, and for both work questions wrote the look-up out as text
  instead of making it. On this route CanUEven cannot make the look-up for the model,
  so it says to choose another model instead of showing that text on the glasses.

Not tested, on either route: a Microsoft sign-in, and a real work question answered by
the real Work IQ. That takes an account in a company that has Work IQ. Also not tested:
Microsoft's program on a real Mac or Windows PC (it was run on Linux), and LM Studio's
desktop app with **Allow calling servers from mcp.json** switched on.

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
