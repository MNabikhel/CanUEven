# lane-e2e: a whole day, end to end

## What there is now

`cd bridge && node test/real-day.mjs`: one program, run by hand, that starts the app as the start
files do and lives a day with it, with stand-ins for LM Studio, a cloud service, a calendar, a
service and the speech model. About 1½ minutes with a browser, 10 seconds without. It needs `npm ci`
and no internet, keys or LM Studio. A line for each step; `FAULT` lines say what a person did not
see; it ends with a failure when there is one.

The day: first start with nothing chosen; a cloud service chosen and left again; the phone page, also
with an old code; 42 questions and orders in English and Chinese, typed and spoken; the sound in
pieces with the built-in hearing; notes and papers; an app asked for, built, opened and tapped; a
calendar and a service connected, read, changed after the tap; Wi-Fi lost; the computer asleep; the
app ended outright and started again; Settings saved in two windows at once; "Forget everything" and
deleting; the screens in a browser; the evening. The privacy lane's watcher (fixtures/watch-hook.mjs,
taken unchanged) sees every file written and every connection for the whole day.

## Tried

Linux only. All of it passed on the development branch and on claude/lane-joined up to ed961d4.
The full `npm test`: 1742 checks, 1739 passed, 3 skipped, none failed.

## Not tried

Windows and macOS. No glasses, no real LM Studio, no real speech model, no Work IQ, no real service.
Buttons that would change the computer or go out (shortcut, simulator, update, new connection) are
only played in the browser.

## For the main chat

checks.yml stays as it is. When wanted, this step after "Use the start file" would run the day on the
three systems (without a browser, so the screens are reported as not checked), with the same lines
added to bridge/test/start-files.test.mjs:

      - name: Live a day with the app
        if: ${{ matrix.start }}
        working-directory: bridge
        run: node test/real-day.mjs

No words for README.md or docs/security.md.
