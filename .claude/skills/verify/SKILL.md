---
name: verify
description: How to check CanUEven end to end (test files, start files, computer screens, glasses, what a person would say, GitHub's runs). Use after a change, before a push, before a release, and when asked whether something works or was tested.
---

# Checking CanUEven

CLAUDE.md holds the rules. Commands start in the repository's top folder; run `cd bridge && npm ci`
once first. Start nothing heavy beside a running check: timing checks fail on a loaded computer.

## 1. Which check for which change
All in `bridge/`. Only what failed is printed, then one line with the count; it ends with 1 if anything failed.

    npm test -- orders 'hears*'    # these check files (test/orders.test.mjs, all that begin with hears)
    npm test -- --near             # the check files that fit your change; for a change to one small part the line above is quicker
    npm test -- --near COMMIT      # what changed since that commit (HEAD: what is not committed yet); --list prints only the names

`--near` looks at everything that differs from where the work left the development branch (the first line says which
commit), committed or not. Changed checks and those that use a changed stand-in always run, then the 20 that share the
rarest words with the changed lines. It is a choice and misses some: the full `npm test` is still needed before a push.
A new check file `bridge/test/NAME.test.mjs` is found by itself; nothing has to be listed.

Some changes need more than `npm test`: what the glasses show, section 5; words people say, section 6; screens on the
computer and the phone, section 4; start files, `app/launch.mjs`, `start.mjs` and `update.mjs`, section 3. After a change to the
README, the guide, `checks.yml` or the version also run `start-files`: it holds their words and lines.

Changed words on a screen: search `bridge/test` for the old words and run every file that has them.

## 2. Every check
    cd bridge && npm test

Run it in the background: it says once a minute how far it is and which files are running. One run at a time on a
computer. On GitHub the log also has every file with its time, and why a check was left out.
There, two or three machines share the files (`CHECKS_PART=1/2` and `2/2`, in the name of the run): it is every
check only when all parts are green. For the same files here: `CHECKS_PART=1/2 npm test`.
GitHub's runs have no browser for the checks: `try-first`, `phone-line` and the part of `one-model` about Home are
left out there (`NOT CHECKED: no browser is here`), so a green run says nothing about them. The full `npm test` on a
cloud computer runs them; `npm test -- try-first phone-line one-model` runs only these.
The parts are equally long by `bridge/test/times.json`. When long files have become shorter, or parts on GitHub
end minutes apart, write it anew: `npm test -- --times` (every check, with nothing else running).

## 3. The start files and a day with the app
    cd bridge && env -u ORT_DISABLE_TELEMETRY node test/real-start.mjs   # about 70 s; downloads Node.js, parts, speech model
    cd bridge && env -u ORT_DISABLE_TELEMETRY node test/real-day.mjs     # about 90 s; stand-ins, no internet

`env -u`: a Claude cloud computer sets `ORT_DISABLE_TELEMETRY=1` itself. A user's computer does not, so
it can hide that CanUEven (`server.mjs`) no longer sets it.

- `real-start` copies what `git ls-files` names, as it is on disk: a new file git does not know is
  left out, and a tracked file deleted but not committed or staged stops it with ENOENT.
- `real-day` without a browser says `NOT CHECKED: the screens`. Read the output for that line.

## 4. The screens in a real browser
Playwright and Chromium are on the cloud computer. Open the pictures and look at them.

    D=$(mktemp -d); K=look-at-the-screens-0123456789
    python3 test/standin_lmstudio.py 12391 > $D/model.log 2>&1 & M=$!
    cd bridge
    DATA_DIR=$D/data SETTINGS_FILE=$D/none.env PORT=8791 HOST=127.0.0.1 BRIDGE_TOKEN=$K LLM_URL=http://127.0.0.1:12391/v1 \
      OPEN_BROWSER=0 START_LM_STUDIO=0 node server.mjs > $D/server.log 2>&1 & B=$!
    for i in $(seq 90); do grep -q 'CanUEven is ready' $D/server.log && break; sleep 1; done   # a new folder downloads the speech model, 77 MB
    OUT=$D K=$K node --input-type=module <<'JS'
    import { createRequire } from 'node:module';
    const b = await createRequire(process.cwd() + '/')('playwright').chromium.launch();
    for (const [name, route] of [['computer', 'panel'], ['phone', '']]) for (const width of [1200, 390]) for (const colorScheme of ['light', 'dark']) {
      const p = await b.newPage({ viewport: { width, height: 800 }, colorScheme }), errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(`http://localhost:8791/k/${process.env.K}/${route}`); await p.waitForTimeout(1500);
      const sideways = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2);
      await p.screenshot({ path: `${process.env.OUT}/${name}-${width}-${colorScheme}.png`, fullPage: true });
      console.log(name, width, colorScheme, sideways ? 'SCROLLS SIDEWAYS' : 'ok', errors.join('; '));
      await p.close();
    }
    await b.close();
    JS
    kill $B $M; cd ..; echo $D

That is the first screen of each page (with `HOST=127.0.0.1` Home says that a phone cannot connect; that is
right here). Also go to the screen that changed, with `p.getByRole('button', { name: '...' }).click()`, and
press its buttons. Delete the folder afterwards.

## 5. The glasses
With Even's simulator, speech to display (about 35 s; pictures in `test/out/`; options at the top of
the file; `test/try-glasses.sh` takes steps such as say, tap, shot):

    env -u ORT_DISABLE_TELEMETRY test/run-simulator-test.sh

One simulator run at a time on a computer: it uses fixed ports. `cd bridge && node test/screens/render.mjs <folder> time`
paints the timer screens as pictures without it.

Without the simulator: sentences to the real server and real glasses code, a stand-in model. Run in `bridge/`:

    env -u ORT_DISABLE_TELEMETRY node --input-type=module <<'JS'
    import { together } from './test/fixtures/together.mjs';
    const g = await together();
    for (const text of ['set a tea timer for ten minutes', 'do not cancel it', "I don't need the tea timer", '定一个十分钟的计时器', '不要取消计时器']) {
      const r = await g.say(text);                       // also: g.tap(), g.doubleTap(), g.down(), g.screen()
      console.log(`> ${text}\n  reply: ${r.reply}\n  screen: ${r.screen.replaceAll('\n', ' | ')}`);
    }
    await g.close(); process.exit(0);
    JS

`An ordinary answer.` is the stand-in model: the sentence was not taken as an order.
`test/fixtures/watch.mjs` is for checks of what is written, printed or sent (usage at its top).

## 6. Try what a person would say
After a repair to how words are understood, try more than the reported sentence, before and after it.
For "before", do not stash: `git clone . "$(mktemp -d)/before"`, check out the older commit there and
link `bridge/node_modules` into it. Then try:

- the sentence itself, said politely, shortly, or with a correction halfway
- refusals: "do not cancel it", "I don't need the tea timer", "no, leave it", "不要取消", "不用定闹钟了"
- questions that must change nothing: "did I cancel it?", "how do I cancel a timer?" ("can you cancel it?" is an order), "怎么取消计时器？"
- the words in ordinary talk ("my tea timer broke yesterday", "我昨天取消了会议"), and traditional Chinese
Each repair gets a check that fails before it and passes after.

## 7. GitHub's runs
A push to a development branch starts no run unless it has a pull request. In a cloud session use
`gh api`; `gh pr` does not work there.

    B=$(git branch --show-current)
    gh api -X POST repos/{owner}/{repo}/actions/workflows/checks.yml/dispatches -f ref=$B      # start
    gh api "repos/{owner}/{repo}/actions/runs?branch=$B&per_page=3" --jq '.workflow_runs[]|[.id,.status,.conclusion,.head_sha[0:8]]|@tsv'
    gh api repos/{owner}/{repo}/actions/runs/RUN/jobs --jq '.jobs[]|[.name,.conclusion,.id]|@tsv'
    gh api repos/{owner}/{repo}/check-runs/JOB/annotations --jq '.[].message'                  # why cancelled
    gh api repos/{owner}/{repo}/actions/jobs/JOB/logs                                          # why failed
    gh api -X POST repos/{owner}/{repo}/actions/runs/RUN/rerun-failed-jobs

Check that `head_sha` is the commit you mean. Macs are often not free: the job is `cancelled`, with a
note saying so. Rerun once; then tell the owner which run is missing and why. (The reading commands were
tried when this was written; starting and rerunning were not.)

## 8. Traps
- A check that fails once in a while is looked into, not repeated until green. Twice on 23 December it
  was a real fault.
- Some checks depend on the hour or the date. Ask whether it would fail at night or near midnight;
  `test/fixtures/set-clock.mjs` and `moved-clock.mjs` set the clock.
- The local hour can be moved for one file: `TZ=Etc/GMT-9 npm test -- NAME` (nine hours ahead of UTC).
- A check file is stopped after 7 minutes, on Node.js 24 after 14 (`420_000` in `bridge/test/all.mjs`). Keep every file far below that.
- In a copy or worktree, `bridge/node_modules` may be a link. Never add it (no `git add -f`); read
  `git status` before anything is added.

## 9. What to report
The commit; which checks ran and their result (with failed and repeated runs); which parts were
stand-ins (model, cloud, connectors, recordings, simulator); and what the change was not tried with (real
glasses, a real LM Studio, a Mac or Windows PC by hand, a real sign-in). One person has tried CanUEven on
real glasses, before 0.7.4. What worked there is not known: do not report anything as working on them.
Keep README.md, "What was tested, and what was not", true.
