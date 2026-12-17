# CanUEven

Answers for Even Realities G2 glasses from a model in LM Studio on the owner's own
computer. README.md explains the product and how it is built. This file holds only what
the code and the README do not show.

## Run the checks

    cd bridge && npm ci && npm test

They take under ten seconds and use stand-ins for LM Studio, GitHub, the cloud services
and the window program, so they need no keys and no network. Use plain `npm ci`: the
start files install with `--omit=dev`, which leaves out a part the checks need.

## Rules, and why

- **A push to the default branch is a release.** The updater inside the app installs
  whatever version `bridge/package.json` holds on the default branch, on every copy whose
  owner presses the button. So the default branch always has to start and pass the
  checks, and the version is raised (with a CHANGELOG.md entry) only when the owner wants
  a release. README.md, "For developers", has the steps.
- **The repository is public, and a push cannot be taken back.** Keep out of every file
  and commit message: keys, tokens, `.env` values, and anything about the owner's
  employer (internal hostnames, addresses or IPs, Microsoft 365 or Entra tenant and
  client IDs, Work IQ app registration values, employee names or emails, company
  documents or data). `docs/work-iq.md` stays generic, public setup notes. The owner's
  first requirement for this project is that nothing exposes company data.
- **Leave `bridge/.env` and `bridge/.bridge-token` closed.** They hold the owner's keys
  and the phone's secret. Nothing in the work needs their contents: the checks use
  made-up values.
- **Do not get around a block on a company computer** (a refused download, a firewall
  prompt, a security tool). Say what was blocked and carry on with what is allowed. The
  owner tests on a managed laptop, and the README promises this to every user.
- **Some decisions belong to the person at the computer.** Do not accept Microsoft's
  licence terms for Work IQ for anyone, do not sign in for them, and do not write LM
  Studio's own files. Talk to LM Studio only through its server and its `lms` command.
  (`lms get <model>` downloads several GB at once without asking: do not use it to look
  a model up.)
- **The promises in docs/security.md hold.** Questions and answers are not logged or
  saved, the model stays on the same computer unless the owner picks a cloud service,
  and Work IQ answers travel only over an encrypted connection. A change that weakens
  one of them needs the owner's yes first.
- **Everything a person reads is written for someone who is not a developer:** the
  app's screens, the start windows, README.md. Plain words, and what to do next.
- **Say what was not tested.** A cloud session has no glasses, no Mac or Windows PC, no
  LM Studio window and no Microsoft sign-in. README.md, "What was tested, and what was
  not", is kept truthful: add what a change was checked with, and what only with
  stand-ins.

## Unfinished

Setting this repository up for long-running sessions (a check script, a Stop hook, CI,
deny rules) was audited and not started. Read `.claude/handover.md` before doing that
work. Delete that file and this section when the setup is done.
