# lane-e2e: a whole day, end to end

## What there is now

`cd bridge && node test/real-day.mjs`: one program, run by hand, that starts the app as the start
files do and lives a day with it, with stand-ins for LM Studio, a cloud service, a calendar, a
service and the speech model. About 1 to 2 minutes with a browser, 10 seconds without. Without a browser it says at
the end that the screens were not tried. It needs `npm ci`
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

Linux only. All of it passed with the development branch at 3f8bce8 merged in, and on
claude/lane-joined at 7be2e45. The full `npm test` with that merge: 1795 checks, 1792 passed, 3
skipped, none failed.

Reviewed by a helper who built none of it. It broke the app on purpose and found checks that passed
whatever happened; those are closed. Tried again with the app broken on purpose: forgetting that
keeps the conversation, a model that is not told it, and a button that does nothing are each
reported, and it runs through a linked path.

Still weaker than it looks: at most 60 buttons a screen, a button's name is pressed once a screen, and
what a button does is only "something a person can notice", not the right thing.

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
