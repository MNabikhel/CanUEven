# The app switch: ask, then a tap. Not in until six readers say it holds

`cloudapps-tap.patch` is for `git am` on claude/lane-joined at 2ab02755. A switch, off by default: a question that
names an app sends nothing by itself; CanUEven asks, and only a tap on **Send** lets out what that one app holds,
once. The answer is shown and never kept. The earlier design (word lists and marks) was broken by readers and is gone.

Checked with stand-ins, a browser and Even's simulator. Full run 4214 of 4220 (5 skipped, 1 failed by the
new phone page code; repaired, and the files that touch those pages passed, but the whole run was not repeated).
Not tried: real OpenAI or Claude, real glasses or phone, Mac, Windows.

Not solid, and said in docs/security.md where it is about privacy:
- an older version run from another folder, then coming back, leaves it on;
- a changed Anthropic sign-in that is no key or token is not noticed;
- someone who can change CanUEven's own files on this computer can turn it on;
- a network box that answers in the company's own form is taken for the company;
- the binding to the program folder's file times was tried on Linux only.

It makes a privacy promise go further: the owner sees the new sentences and says yes before it is merged.
