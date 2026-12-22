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
- **Several services in one question:** described in connect-more.md, not built. It would change a promise in
  docs/security.md, so it needs the owner's yes.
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

## Left, in order

1. `cd bridge && npm ci && npm test` on the last commit. The full run on it was stopped for this handover.
2. Read the whole change once as a reviewer. Only parts of it were read again after the last rewrite.
3. Look at a list, a long answer and a "Do this?" in the simulator.
4. The two misses of the small model: "delete the newsletter" goes for a note instead of the mail, and "the email of Dana"
   is looked for as "Dana email".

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
