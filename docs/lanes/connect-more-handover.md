# Handover: more services to connect

December 22, 2026. Branch `claude/lane-connect-more`. The result itself is described in
[connect-more.md](connect-more.md); this page is only for whoever goes on.

## Done

- **Services:** 11 added to `bridge/connectors/catalog.mjs` (17 in all), each with its source in connect-more.md. An older
  Home Assistant is found at its older address.
- **Choosing and answering:** `bridge/features/connect-service.mjs` (which tool, which thing is meant, the list, "Do this?"),
  `bridge/connectors/digest.mjs` (what matters of an answer), `toon.mjs` (one table format), `known.mjs` (what services
  document about themselves).
- **Sign-ins that go wrong** end in a plain sentence: `signin.mjs`, `web.mjs`, `service.mjs`, `index.mjs`.
- **Checks:** `connect-parts`, `connect-days` (with `test/fixtures/connect-days/`) and `connect-signin`, all in `npm test`.
- **Several services in one question:** described in connect-more.md, not built here (see below: lane-assistant builds it).
- **Documents:** connect-more.md, connect.md, security.md, `connectors/api.md`, tested.md, and two rows in README.md.

## Checks: what ran, and on which state

- On the code as committed: `connect-parts`, `connect-days` and `connect`, 434 passed, 0 failed.
- Before the last changes to `connect-service.mjs`: all of `npm test`, in three parts: 2,111 checks, 2,108 passed, 0 failed,
  3 skipped.
- `connect-days` and `connect-parts` with the clock moved to seven other days and hours and to other time zones: 408 of 408
  each time. Also before the last few changes.
- A small real model (Qwen3 4B) on 16 sentences: connect-more.md has the result and its two misses.

## Half done

- **The simulator.** The bridge, a stand-in service and a stand-in model were started with it, but the app stopped at
  "Not ready: Can't reach the speech-to-text server", because `STT_URL` pointed at nothing. No answer from a service has been
  seen on the simulated glasses. It needs the built-in speech part, or a stand-in for the speech server. The scripts were in a
  temporary folder and are not in the repository.

## Not started: later messages from the main chat

They were read only after the first version of this page was written. Nothing of them is built or checked. The files named
here are on `claude/peaceful-gates-7kx47g`.

- **Merge that branch into this one** (it has shorter sentences in `features/connect.mjs` and in the services' messages). On a
  conflict in a sentence people read, keep the shorter new one. Then run `node test/make-traditional.mjs` in `bridge`.
- **Ten confirmed faults**, before any new service: `docs/lanes/faults/connect-more.md`. Each repair with a check that fails
  before it. In `panel/connect.js` only the smallest change.
- **For lane-assistant:** check with stand-ins that several services can be read at once for one question, each with its own time
  limit and its own plain failure, and that a tool that is not clearly a read counts as a change.
- **Last:** `docs/lanes/plans/waiting-question.md`, a question that waits until something is connected.

By the main chat's word, the owner has decided that one question may look in several services at once, and lane-assistant builds
it. So the "described, not built" part and question 1 under "Open for the owner" in connect-more.md are out of date.

## Left, in order

1. The merge, then `cd bridge && npm ci && npm test`. The full run on this branch's last code was stopped for this handover.
2. The ten faults.
3. The two checks for lane-assistant.
4. Read the whole change once as a reviewer. Only parts of it were read again after the last rewrite.
5. Look at a list, a long answer and a "Do this?" in the simulator.
6. The two misses of the small model: "delete the newsletter" goes for a note instead of the mail, and "the email of Dana"
   is looked for as "Dana email".
7. The waiting question.

## Files and shapes others need to know

- **Touched outside this lane's own files:** `README.md` (two rows of the table of what was tested), `docs/security.md` (one
  look-up for an order that names a thing; titles and numbers held for five minutes), `docs/connect.md`, `docs/tested.md`,
  `bridge/package.json` (three check files). The first two were not this lane's to change: the main chat should look at them.
- **Shapes:** `list()`, `tools()`, `plan()` and `call()` are asked as before. New: a tool's `title` is tidied; the lines of a plan
  can end with a warning that is no field; `call()` fails with a plain sentence when a service's "yes" really says no; an
  answer can say that the service is still at work (`notDone(data).later` in `known.mjs`).

## Not run, not tried

- GitHub's checks: they run for pull requests, and this lane has none.
- `npm ci` afresh in this session after the changes. No part was added to `package.json`, only the three check files.
- Any real account, real glasses, a Mac or a Windows PC. No sign-in was pressed and nothing was registered.

## Agreements from the main chat's brief

- Push to this branch only. No pull request, no version change, no CHANGELOG entry, no real accounts or keys.
- `panel/connect.js`, `panel.html` and `panel/screens.js` are being rewritten elsewhere: not changed here. The catalog keeps its form.
- Reading and changing stay apart, every change needs the tap, one question is one look-up, and a cloud model sees words
  only with the tick that exists.
- Commit messages end with the two lines the brief gives.
