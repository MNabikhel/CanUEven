# The app switch: ask, then a tap. Not in until six readers say it holds

`cloudapps-tap.patch` is for `git am` on claude/lane-joined at 3bbf2ece. A switch, off by default: a question that
names an app sends nothing by itself; CanUEven asks, and only a tap on **Send** lets out what that one app holds,
once. The answer is shown and never kept. The earlier design (word lists and marks) was broken by readers and is gone.

Checked with stand-ins, a browser and Even's simulator; full run 4132 of 4139 (5 skipped), one clock check and one
that failed once under load. Not tried: real OpenAI or Claude, real glasses or phone, Mac, Windows.

Not solid, and said in docs/security.md where it is about privacy:
- an older version run from another folder, then coming back, leaves it on;
- a changed Anthropic sign-in that is no key or token is not noticed;
- editing or copying CanUEven's own files can turn it on;
- if the request left but no answer came, there is no "Sent to" line;
- with it on, the computer chat does not let the cloud AI sort a sentence that names an app.

It makes a privacy promise go further: the owner sees the new sentences and says yes before it is merged.
