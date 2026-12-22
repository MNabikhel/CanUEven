You are one lane of CanUEven, started by the main chat (session_01QPFq2F6pfirJj1nf1xdSdc) because the owner asked on 2026-12-22 for many more agents at once ("aim for the stars", "why not double the agent team size?") and wants the best software there is for these glasses. Read CLAUDE.md first; its rules hold. Your branch is claude/lane-instant, cut from claude/peaceful-gates-7kx47g: push only there. No pull request, no push to any other branch, no version change, no CHANGELOG, no real keys. Work with a team: use Workflow or Agent with about 6 to 8 helpers, effort medium; but MEASURE with only one measurement running at a time, or the numbers are worthless.

THE JOB: everything feels instant. Measure first, then improve what a person really waits for:
- from the last spoken word to the first word on the display (sound pieces, hearing, the way to the model, the first token, the first picture), with stand-in models of realistic speed and the real speech model;
- from a touch to the changed picture, in every tool and app (paint time, size and number of pictures sent; Even's simulator, only one at a time; the way to the glasses is slow, so fewer and smaller pieces matter more than milliseconds of painting);
- opening an app, going back, the list of apps with 60 of them;
- a start of CanUEven that has everything already, until the screen can be used; the computer's page until it can be pressed; the phone page;
- memory and processor use while nothing happens for an hour, and after a full day of use.
For each improvement: number before, number after, how measured. Simple changes with a large effect first; no change that makes code hard to read for a few milliseconds; nothing that keeps sound, questions or answers longer than now, and nothing that sends anything before the person has finished. The microphone is never on without the display saying so.
Do not change words or layout of any screen (others are rewriting them), and keep changes in glasses/voice.js, panel.html and panel.js very small.
Checks for each repair that hold the behaviour and not a time; cd bridge && npm ci && npm test green at the end.
End with docs/lanes/instant.md: the table before and after, what was tried and not kept, what cannot be known without real glasses. Then send the main chat a short message with send_message.
