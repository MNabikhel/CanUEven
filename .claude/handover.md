# Handover: setting the repository up for long-running sessions

Written on 2026-12-17 by the session that published version 0.5.0. The audit below is
done; no fix has been made yet. Delete this file when the setup is finished.

Changed since, on 2026-12-18, because the owner asked for it in a session: GitHub now
runs the checks for every pull request and every push to the default branch, on Linux,
Windows and macOS (`.github/workflows/checks.yml`; row 8 and gap 3 below). It runs
`npm ci` and `npm test`, not a `check.sh`, which still does not exist. The checks are
442 now and take about a minute, not 192 in 8 seconds. Pull request 1 is merged, and the
owner set a review routine with Codex, which is in `CLAUDE.md`. Under it Claude Code
pushes to the development branch; everything else under "Leave to the owner" below
stays with the owner. Still open: the check script, the Stop hook, the deny rules,
CODEOWNERS, `REVIEW.md`, and rules on the default branch, which are the owner's to set.

## What the owner asked for

To hand a big task to a cloud session, leave it running, and trust the pull request that
comes back. Done means: the gaps the owner agrees to fix are committed on a new branch,
the checks have been shown working, and the owner has a list of what is left for them.

How the owner wants the work done:

- Ask what cannot be found, one question at a time, each with a best guess. Then propose
  what to fix and what to skip. A small setup they understand beats a complete one.
- Fix on a new branch, the riskiest first, after checking there are no uncommitted
  changes. For each change: two sentences on what it protects from, the diff, and a
  commit only after a yes. Add the deny rules last, in one edit, because they apply at
  once and block further edits.
- Leave to the owner: pushing, GitHub settings, their own settings files and the cloud
  environment. Give the snippet or the steps. If something is blocked, say what to do
  instead of working around it.
- Show it working in a fresh clone in a temp folder: run `on-stop.sh` with
  `CLAUDE_CODE_REMOTE=true` and `CLAUDE_PROJECT_DIR` set to the clone, once as is (exit
  0) and once with a test broken on purpose (exit 2). Show output and exit codes, then
  remove `/tmp/check.tries`. Only fake secrets; nothing that publishes, pushes or deploys.
- End with: the commands the owner runs themselves (`/doctor prompt-audit`,
  `/permissions`, `/auto-mode-setup`, `/install-github-app`), what to set on GitHub and
  on claude.ai, the values for the cloud environment, a `prompt.txt` for the first task,
  project instructions if they use Projects, and what could not be checked.
- Keep `~/.claude.json` and `.env` files closed. For `~/.claude/settings.json` and
  `.claude/settings.local.json`, list keys and count rules with `jq` only.

## The ten points, as found

| # | Point | Is there | Missing |
|---|---|---|---|
| 1 | Instructions | `CLAUDE.md`, added with this handover | Nothing more; `/doctor prompt-audit` can check it |
| 2 | Auto mode | No allow rules in the repo | Nothing in the repo. The owner's own settings were not visible, and cloud sessions do not read them |
| 3 | Deny rules | `.gitignore` covers `bridge/.env*` and `bridge/.bridge-token` | `.claude/settings.json`: Read rules for those two, Bash rules for what cannot be undone |
| 4 | Sandbox | The checks already run on made-up values, so no env file is needed | Lives in the owner's own settings; not on native Windows; not read in the cloud |
| 5 | Cloud environment | "CanUEven", made on 2026-12-18 (see below) | Only that new sessions are started on it |
| 6 | Checks | `npm test` in `bridge`: 192 checks, 8 seconds. `test/run-simulator-test.sh`: slow, end to end | `scripts/check.sh`, `.claude/skills/verify/SKILL.md`, acceptance tests for the first task |
| 7 | Stop hook | None | The hook entry, the script (below), Edit deny rules for the files that decide a pass |
| 8 | CI | GitHub secret scanning and push protection are on | A workflow that runs `check.sh` on every pull request, CODEOWNERS, rules on the default branch |
| 9 | Review | None | `REVIEW.md` and a reviewer; which one depends on the owner's plan |
| 10 | Projects | Not known whether the owner uses them | Project instructions, if they do |

The three riskiest gaps, in the order to fix them:

1. The default branch is the release channel and nothing guards it. It is `main`,
   called `claude/modest-clarke-qdslbb` until 2026-12-21, the branch a session pushed
   to directly; it has no
   protection, no ruleset, and no pull request has ever been opened on the repository.
2. A session should run in a cloud environment made for this repository, with limited
   network and no keys from other work. Done on 2026-12-18: see "The cloud environment".
3. Nothing proves a pull request is good: the checks run only when the agent chooses to.

## Measured

- Fresh clone: `npm ci` in `bridge` takes 20 seconds (74 packages, 834 MB) and
  `npm test` 8 seconds, 192 passing. No services have to be started.
- The updater reads `HEAD` of the repository (`bridge/update.mjs`), so the default
  branch can be changed, for example to `main`, without breaking copies in use.
- GitHub, read on 2026-12-17: public repository under a personal account; default
  branch as above; no workflows, tags or releases. Environments and the collaborator
  list could not be read with the session's access.
- Claude Code in the cloud session was 2.1.352.
- Ubuntu 24.04 in the cloud session, so the fresh-clone demonstration can run there.

## The cloud environment

The owner's account has a cloud environment named "CanUEven", made on 2026-12-18 for
this repository alone. Start every session for this repository on it: it is in the
environment menu when a new session is started. Network access is Limited with package
managers allowed, there are no environment variables and no network secrets, and this
is its setup script:

    #!/bin/bash
    # CanUEven: the app's parts, so a new session can run the checks at once.
    # Skips quietly when the repository is not in the session, and never stops a session from starting.
    if [ -d CanUEven/bridge ]; then
      (cd CanUEven/bridge && npm ci --no-audit --no-fund) || echo "CanUEven: the parts were not installed. Run 'npm ci' in bridge by hand."
    fi
    exit 0

Checked from a session moved onto its network: a fresh clone from GitHub, the script
(exit 0 in 21 seconds), `npm test` (192 passing in 8 seconds), a read of the repository
through `gh api`, and reaching the branch with `git ls-remote`. The npm registry,
GitHub (clone, raw files, the archive the updater downloads, release downloads),
nodejs.org and code.claude.com answered. Other sites are refused. After
the move, two connectors that have nothing to do with this repository stopped
connecting; nothing here uses a connector.

Not checked: the script running at the start of a new session. That only happens when
a session starts on the environment, so the first one should look for
`bridge/node_modules` and run `npm ci` by hand if it is missing.

Two more sites are allowed, and no others: `huggingface.co` and `lmstudio.ai`. The
owner allowed them on a card on 2026-12-18. Both answered from a session on the environment afterwards. What they are for:

- `huggingface.co`: `bridge/server.mjs` downloads the speech model from there the
  first time speech is turned into text, and `bridge/models/` is not in the
  repository. `test/run-simulator-test.sh` needs it; the 192 checks do not. The
  download may be passed on to a second Hugging Face host.
- `lmstudio.ai`: checks against a real LM Studio. Installing it and downloading a
  model used more hosts than this one in the session that did it (its installer host
  and Hugging Face's download hosts), so expect to ask for those when that work
  comes up.

## What the docs said on 2026-12-17 (check again; they change)

- A cloud session with one repository loads the repo's `CLAUDE.md`, the hooks and
  deny/ask rules in `.claude/settings.json`, and `.claude/skills`. It loads nothing
  from the owner's home settings. Projects threads load `CLAUDE.md` and skills but not
  hooks or permission rules.
- Stop hook: `{"type": "command", "command": "bash", "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/on-stop.sh"]}`
  is a valid shape. Exit 2 blocks the stop and sends stderr back to Claude.
  `{"systemMessage": ...}` on stdout with exit 0 is shown to the user.
  `CLAUDE_CODE_REMOTE` is "true" in cloud sessions.
- Rules: `Read(./bridge/.env)` and `Read(**/.env)` are relative to the project;
  `//path` is absolute; `~/path` is the home folder. Edit rules also cover Write. A Read
  rule does not stop indirect reads in Bash (`grep -r`, a script), and Bash rules match
  the command text only: the docs say they are not a security boundary. Settings edits
  take effect at once.
- Where the owner's checklist and the docs differ: `sandbox.credentials.envVars` takes
  objects such as `{"name": "GH_TOKEN", "mode": "deny"}`; only broad allow rules are
  dropped in auto mode, narrow ones still skip the classifier unless
  `autoMode.classifyAllShell` is true; `/install-github-app` sets up the GitHub Action
  reviewer, while the managed Code Review and Approvals (`.claude/approvals.yml`,
  `mode: observe`) are for Team and Enterprise plans; a setup script has no hard
  five-minute limit, but its result is cached only if it finishes in about five.
- `REVIEW.md` sits at the repository root and is read from the default branch, never
  from the pull request.

## Still to ask the owner, with best guesses

1. Which plan? Asked, not answered. Guess: an individual plan, which rules out the
   managed Code Review and Approvals.
2. What cannot be undone here? Guess: a push to the default branch (a release, and
   public), a force push, and deleting a person's `bridge/.env`, `bridge/.bridge-token`,
   `bridge/apps/` or `bridge/models/`.
3. Which paths are risky? Guess: `bridge/update.mjs`, both start files, the key and
   own-screen checks in `bridge/server.mjs`, `bridge/workiq.mjs`, `bridge/mcp.mjs`,
   `bridge/package-lock.json`, `.gitignore`, `docs/security.md`, `docs/work-iq.md`, and
   whatever decides a pass (`.claude/`, `scripts/check.sh`, `.github/`).
4. Who reviews? Guess: the owner alone, so no code owner review is required.
5. Can a merge or a comment start a deploy? A merge into the default branch is the
   release. A comment cannot. There are no workflows.
6. Which task comes first, and what does done mean for it? Not known.

## Other open threads

- On a company Windows laptop the owner cannot allow the Windows Firewall prompt for
  Node.js, so a phone cannot reach that laptop. `HOST=127.0.0.1` in `bridge/.env` makes
  the app listen to the computer itself only. A tick box for that in Settings ("this
  computer only") was offered and not answered. A way around the firewall was asked for
  and declined; the two ways given were another computer, or a firewall rule from IT.
- Work IQ: the switch is built; nobody has asked a real work question yet. The option
  preselected in Settings is "through LM Studio"; change it only if the owner says so.
- The session that wrote this had LM Studio installed by hand for real-model checks. A
  new session has none, and the automated checks do not need it.

## The Stop hook script, to be copied as it is

    #!/bin/bash
    # .claude/hooks/on-stop.sh

    # Only do this in a cloud session
    [ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0
    cd "$CLAUDE_PROJECT_DIR" || exit 2

    # Your checks pass, so Claude can stop
    if bash scripts/check.sh > /tmp/check.log 2>&1 < /dev/null; then
      rm -f /tmp/check.tries; exit 0
    fi

    # Still failing after three tries, so let Claude stop
    echo try >> /tmp/check.tries
    if [ "$(wc -l < /tmp/check.tries)" -gt 3 ]; then
      rm -f /tmp/check.tries
      echo '{"systemMessage": "scripts/check.sh is still failing after three tries"}'
      exit 0
    fi

    # Show Claude what failed, and send it back
    echo "scripts/check.sh failed:" >&2
    tail -n 80 /tmp/check.log | tail -c 8000 >&2
    echo "If a check is wrong or you can't reach something, don't work around it. Say what's blocking you." >&2
    echo "Checks failed"
    exit 2
