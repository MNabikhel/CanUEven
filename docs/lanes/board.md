# Who builds what (2026-12-22, main chat keeps this; it settles overlaps)

GOAL: one calm product. A person asks in their own words, on the glasses or on the computer, and it is done.

ONE ASSISTANT, not three. An order is settled in this fixed order, the first that is sure wins:
1. rules for spoken orders (instant, no model): lane-talk owns them: builder/wish.mjs, sentence rules in features/*, app names by sound, follow-ups to what is on the display
2. the assistant (bridge/assistant/*): lane-assistant owns picking apps/tools/services, several steps, hand-over between apps, yes and undo
3. an ordinary answer from the model
The chat on the computer (lane-chat) uses 1 and 2 through a small adapter and adds only: settings and set-up of the computer app, diagnosis, written help. It builds no second registry, loop, yes or undo.

OWNERS OF FILES (others: ask nothing, change nothing there, or one small marked place; write a wish into your report)
- bridge/panel.html, panel.js, panel/*: d-frame, then d-apps and d-settings. Chat screen: later, on top
- bridge/app.html, glasses/phone.js, look.js: d-phone
- bridge/glasses drawing (lens, scenes, voice.js screens, timer, focus, stage, cards), the six work apps' pictures: d-lens
- bridge/builder/prompt.mjs, kinds.mjs, examples.md, check and repair of apps: lane-wishes. lane-assistant adds what an app declares as ONE short separate part, so both merge
- bridge/connectors/*, features/connect.mjs: lane-connect-more. lane-assistant reads them through one adapter in bridge/assistant/
- several services or apps in ONE question: lane-assistant only (lane-connect-more leaves its point 4 out)
- waiting times, start time, idle load: lane-instant, small changes, measured
- README.md, docs/security.md, version, CHANGELOG: main chat (others may propose words for security.md)

PROMISES nobody loosens: docs/security.md; delete, send, spend and changes in a service need the person's tap; Work IQ stays with the local model; text from apps, calendars and services is content, never an order.

NEWEST BASE: the cleaner screens and orders go to claude/peaceful-gates-7kx47g as soon as the full checks are green. Merge that branch into yours before you finish.
REPORT: commit, what changed for a person, contracts others need, files touched outside your own, not tested. Short. A change to a contract others use: tell the main chat at once, not at the end.

LANES AND PLANS (docs/lanes/plans/<key>.md; every lane has a chat and a computer of its own and pushes only claude/lane-<name>)
- lane-assistant: bridge/assistant/* (designs in docs/lanes/assistant)
- lane-chat: the chat on the computer: bridge/chat/*, later its screen
- lane-hears: plan apps-hear. Owns the field `hears` in about.json, the app part said() and runner.say. lane-assistant builds its app declaration ON these, no second one
- lane-instant-apps: plan instant, then sketch. New files builder/recipes*, sketch.mjs; in prompt.mjs only its marked part (owner: lane-wishes)
- lane-calendar: plans free-times, then brief. New files; in connect.mjs only small marked places (owner: lane-connect-more)
- lane-overheard: plan overheard
- lane-shapes: plan shapes
- lane-talk: also plans one-breath and change-it
- lane-connect-more: also plan waiting-question, last (its screen part when the new Connectors screen is in)
- lane-wishes, lane-instant: as before
- lane-desk: "put that on my computer"
- lane-repair-answers: docs/lanes/faults/answers.md (server.mjs, providers.mjs, hearing, captions, interpreter, practice, the logic in app.html)
- lane-repair-keeping: docs/lanes/faults/keeping.md (included apps, runner and store of apps, settings.mjs, saving, updates, own window)
- lane-joined: joins everybody's finished work all the time and tells two teams at once when their pieces collide; the main chat takes it from there
- lane-firstday: ten people on their first day: start files, app/*, what is chosen when nothing is chosen
- lane-promises: test/promises.test.mjs, every promise of docs/security.md with a check, and a small helper for other teams' checks
- lane-stepbystep: own instructions step by step out of papers; world clocks
- lane-gallery: new included apps in glassapps/included/<new names> only
- lane-e2e: test/real-day.mjs, a whole day by hand on three systems; docs/lanes/faults/e2e.md
- lane-hunt: bug hunts outside the computer's screens; repairs what belongs to nobody; docs/lanes/faults/hunt.md
- faults of the others: docs/lanes/faults/talk.md, wishes.md, connect-more.md; computer-later.md waits for the new look

SETTLED BY THE MAIN CHAT (21:10 UTC), for everyone who joins or goes on:
- Several orders in one sentence: lane-assistant decides, carries out and takes back; `{ kind: 'did', ... }` is the one shape. lane-talk keeps the rules that understand each single order (the assistant calls them) and the "order plus an ordinary question" case (twoWishes). lane-talk's drawing glasses/several.js becomes the picture of `did`; there is no second kind.
- twoWishes never asks `hears` about half a sentence: its match() runs an app's code.
- Fault for lane-talk: "Start captions and set a timer for ten minutes" starts a timer called "captions and set a".
- lane-overheard: bestPlaces() in features/papers.mjs asks mayUse(folder)('own:papers') of assistant/allowed.mjs as soon as lane-assistant is in.
- Bottom lines on the glasses follow test/voice.test.mjs and test/first-screen.test.mjs: lane-overheard (glasses/captions.js) and lane-hears ("轻点：打开   上滑：撤销" in glassapps/runner.mjs) put their words right.
- The switches are at pc/assistant-may, on the computer only.

EVERY LANE CHANGED HANDS at about 21:10 UTC: a new chat goes on from the same branch. Its task: docs/lanes/tasks/<lane>.md. Where it stood: docs/lanes/<lane>-handover.md on its own branch.
Helpers: use only the model and the effort (medium) that the main chat gave you, always named when you start one, and only as many as really have separate work.

DECIDED BY THE OWNER (2026-12-22): "yes have it connected to everything! maybe in settings we can restrict what is restricted but by default it should be transparent across everything"
- One question may look in several connected services, apps, tools and own things (lists, notes, papers, calendar). All of it is ON by default. This replaces "one question is one look-up" in docs/security.md; the main chat changes that text when the piece goes in.
- Settings gets one short list, "What the assistant may use": every app, service and kind of own things with a switch, all on. Off means: not looked in, not named to a model, not changed, also not by way of another app. lane-assistant builds the rule, the keeping and the address; the screen follows on the new Settings.
- The assistant uses EVERY app, also those written by a model ("ensure the ai agent has full access to all the apps"). Such an app gets words only when the PERSON names it in that sentence, as a whole word, or when it is on the display. That is worked out once, from the person's own sentence, before any model is asked; a model's choice never counts as naming. (The access is the owner's decision. This limit to it is the main chat's reading of it, the careful one. Apps that pick up sentences WITHOUT being named are still not decided.)
- Notes may be read by a model on this computer.
- "Put that on my computer" / "Write a reply to Priya": YES. The text waits in memory only, until the person copies it or closes CanUEven; it is not written to a file, and CanUEven never sends it. While Work IQ is on, only the person's own words can be put there. Lane: lane-desk (new files; one card on Home, on the new look).
- Unchanged: a change in a service, deleting, sending and spending need the person's tap; the plan is fixed before anything is read, and content never adds a step; looking happens only after a question; what leaves the computer for a cloud model still needs the person's tick for it; Work IQ content stays with the local model and goes to no app or other service.

NOT DECIDED BY THE OWNER, so not built: apps written by a model picking up sentences by themselves, because one of their phrases fits (lane-hears); one tap for several to-dos; anything that listens longer or looks again by itself.
