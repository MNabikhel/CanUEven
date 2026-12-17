# Handover: setting the repository up for long-running sessions

Written on 2026-12-17 by the session that published version 0.5.0. The audit below is
done; no fix has been made yet. Delete this file when the setup is finished.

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
| 5 | Cloud environment | Nothing made for this repo | An environment of its own (values below) |
| 6 | Checks | `npm test` in `bridge`: 192 checks, 8 seconds. `test/run-simulator-test.sh`: slow, end to end | `scripts/check.sh`, `.claude/skills/verify/SKILL.md`, acceptance tests for the first task |
| 7 | Stop hook | None | The hook entry, the script (below), Edit deny rules for the files that decide a pass |
| 8 | CI | GitHub secret scanning and push protection are on | A workflow that runs `check.sh` on every pull request, CODEOWNERS, rules on the default branch |
| 9 | Review | None | `REVIEW.md` and a reviewer; which one depends on the owner's plan |
| 10 | Projects | Not known whether the owner uses them | Project instructions, if they do |

The three riskiest gaps, in the order to fix them:

1. The default branch is the release channel and nothing guards it. It is
   `claude/modest-clarke-qdslbb`, the branch a session pushed to directly; it has no
   protection, no ruleset, and no pull request has ever been opened on the repository.
2. A session should run in a cloud environment made for this repository, with limited
   network and no keys from other work.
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

## Values for a cloud environment

Name it after the repository. Network access: Limited, with "Allow package managers"
ticked and no other domain. No environment variables, no network secrets. Setup script
(run in a fresh clone: 17 seconds, and it exits 0 where the repository is absent):

    #!/bin/bash
    # CanUEven: the app's parts, so a new session can run the checks at once.
    # Skips quietly when the repository is not in the session, and never stops a session from starting.
    if [ -d CanUEven/bridge ]; then
      (cd CanUEven/bridge && npm ci --no-audit --no-fund) || echo "CanUEven: the parts were not installed. Run 'npm ci' in bridge by hand."
    fi
    exit 0

Hosts a particular task may need later, to add only then: `huggingface.co` (the speech
model, for the simulator test), GitHub's release downloads (the window program), and
LM Studio's download hosts (checks against a real LM Studio).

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
