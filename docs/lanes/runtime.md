# Lane "runtime": your own apps on the glasses

`bridge/glassapps/api.md` describes what an app can do. It is written for the model that writes one.
This part is for the other lanes; it goes away with this folder.

## For the lanes builder, connect and showcase

An app is a folder, `bridge/apps/<id>/` with `app.js` and `about.json` (`<id>` is 12 hex digits, as
today). Apps that come with CanUEven are folders with the same two files in `bridge/glassapps/included/`.
Beside them the runtime keeps `data.json` (what `g.save` kept) and `allowed.json` (what the owner said yes to).

`bridge/glassapps/store.mjs`:

    makeGlassStore(folder)   list()  get(id)  code(id)  save(id, about, code)  undo(id)  remove(id)
                             save keeps the version before it (ten at most); undo goes back one
    checkAbout(about)        the same about.json, tidied, or an error in plain words

`bridge/glassapps/trial.mjs`, for the builder:

    await tryApp({ code, about, lang, steps, answers, tools })
      steps     ['tap', 'down', 'up', 'tick', { wait: 3000 }, { say: 'a spoken answer' }]
      answers   { ask: (text) => '...', use: (connector, tool, args) => ({...}) }    made-up ones; both may be async
      tools     { calendar: ['events'] }: what is really connected, so that a made-up connector or tool is found
      ->        { ok, error, line, screens: [{ after: 'start' | 'tap' ..., lines: [] }], calls: [], log: [], warnings: [] }

`error` is a sentence for the model, `line` is the line of app.js it is about (0 when not known). At the
end the app is opened a second time with what it kept. Code between ``` marks is taken out of them, here and by `save`. A trial
touches no storage, connector, model or display.

Connectors are used exactly as `bridge/connectors/api.md` of the lane connect says (`connectorsFor(ctx.folder)`:
`list`, `tools`, `call`, `mayTell`). An app gets `data`, or `text` when there is none. The yes is bound to `id` and `made`.
`uses[].connector` is a connector's id. When nothing with that id is connected, the first connector that has
**all** the tools named is taken, the owner's own before the example: an app made with the made-up calendar
(or one that comes with CanUEven and says "calendar") works with whatever calendar the owner connects.

On the glasses, `{ kind: 'app', do: 'ready', app: { id, name, about } }` as the `tool` of an answer shows
"Next Up is ready. Tap to open." To open an app at once, for the builder's "Try it" too: ask "open <name>" as text.

For the screen Apps: `GET pc/glassapps`, `POST pc/glassapp-delete {id}`, `glassapp-forget {id}` (what it kept),
`glassapp-deny {id, connector}`, `glassapps-back {}`. `panel/glassapps.js` is a finished part made with them; it stands on My
things for now, and the builder may move it to Apps. `fault` in that list is the last mistake of an app while it was really
used: `{ message, line, what, at }`, to hand to the model that repairs it. From the bridge: `glassApps(ctx)` in
`features/glassapps.mjs` gives `{ store, runner }`; call `runner.drop(id)` before a new version is saved or an app is removed.

## 1. For the README

### Your own apps on the glasses

Small apps can run on your glasses: your next meetings, a to-do list you tick off with a tap, notes on the teas you
liked. Say **"Open Next Up"**, or **"List my apps"** and choose one with a swipe and a tap. **A double tap closes
an app.** "Delete Next Up" asks first, and a tap deletes it.

- **An app gets nothing unless you say yes.** When it wants to look at your calendar, the glasses ask you, with
  the name of the app and of the calendar. One tap allows it from then on; a double tap says no. When an app wants to
  *change* something, it asks every single time and shows what will be sent.
- **An app hears you only after your tap**, and the glasses say "Listening" while it does.
- **An app can remind you**, also when it is closed: "Tea is ready". This works while CanUEven runs on the computer
  and is open on the phone. When CanUEven is closed, the reminders are gone.
- **An app that hangs or has a mistake is stopped.** The glasses say so. Everything else goes on.

On the computer, **My things** lists the apps: what each has kept, what it may look at, and buttons to delete it, to
delete only what it kept, or to take a permission back. Apps that came with CanUEven can be put away and brought back.

If a name is not understood, say "List my apps" and choose it there.

## 2. For the security notes

- **Apps on the glasses run in a locked box.** An app is code that a model wrote, so it is treated as untrusted.
  It runs on the computer, in a JavaScript engine of its own (QuickJS, in WebAssembly) in a thread of its own. The
  engine has no files, no network, no programs and no web page. The app reaches the rest of CanUEven through one
  function that takes and gives only text. Limits on working time, memory, storage, drawing and calls are kept outside
  of the app's reach, and a box that does not answer is ended from outside.
- **Questions that need your yes are drawn by CanUEven, not by the app.** Only a tap counts, only on the last page
  of the question, and only when it was really on the display for at least 0.8 seconds. Characters the glasses cannot draw
  are shown as `[?]` and long texts turn pages, so nothing is sent that was not shown.
- **Connected services.** A yes to looking holds for that app, that connection and those tools; connecting anew or
  an app that wants more asks again. A change asks each time. What an app found can be passed to the AI: with a cloud
  service that needs the separate yes under Connectors, for any app that names a connection at all. When a connection is
  removed, what those apps kept, their reminders and their permission go with it.
- **What an app keeps** (64 KB at most) is a plain file in `bridge/apps/`, on your computer only. An app that may
  look at your calendar can also keep what it saw there, and the question says so. My things shows how much each app
  has kept and deletes it.
- **When an app fails,** its error is kept in memory for whoever repairs it. If the app has looked at something
  connected, the words of the error are left out, because they could quote it.
- **Nothing apps show, ask, hear or write with `console.log` is in the log.**
- **Work IQ:** no app and no question an app asks reaches it.

The point "Nothing is kept unless you ask for it" needs "and what your apps keep" in its list, and "Tools on the
glasses run no code from the model" needs "Apps are the exception: see below". Both are the owner's to approve.

## 3. What was tried, with what, and what was not

- **63 checks** in `test/glassapps.test.mjs`, with stand-ins for the model, the connectors and the phone. The
  rest of the checks pass with them. One check of the lane papers ("a paper deleted while the model reads ...")
  fails about once in six runs, also on the development branch without this lane.
- **The start file for real** (`test/real-start.mjs`) on Linux, with the two new packages.
- **A helper wrote 30 apps the way a hurried small model would,** from `api.md` alone. That was a large model playing a
  small one, not a small model. What was natural to write and failed now works, or the trial run names it and says what
  to write instead.
- **A helper read the code** for faults and broken promises. It found 22; what was fixed has a check that failed before.
- The seven apps of the lane showcase pass the trial run, and that lane's and connect's checks pass, all merged in a copy.
- **Drawn screens** (`g.draw`) in Even's simulator: a ring that counts down, a curve, swiping between them, listening and
  coming back, and the glasses' menu over it. That the same screen comes in words when no picture is taken was
  checked with a stand-in for the glasses. How fast pictures reach real glasses is not known.
- **A helper wore it** in the simulator, on the version before drawn screens: twelve runs with all ten apps, apps that hang,
  fail and use up memory, a reminder and a timer over an app, and My things in Chromium. Nothing took the glasses down. From a tap to an
  app's first screen took 0.13 s, from a touch to the next screen 8 ms (middle values, without Bluetooth). What it found in this
  lane was fixed, with a check that failed before, except for what stands under "Known limits". The layout of My things was only looked at.
  Mandarin was typed, not spoken: the computer voice cannot be understood.

### Not tried

- **Nobody has tried to break out of the box on purpose.** This lane was asked for a helper that does nothing else.
  That helper was stopped by a safety filter for security work before it began, and the work was not done another way.
  What there is: checks written by the author of the box (endless loops, endless promises, endless regular
  expressions, deep recursion, too much memory, functions of the engine that cannot be interrupted, floods of screens,
  saves, calls and timers, and the names an app must not see). **Have it attacked by somebody else before apps from
  strangers are allowed.**
- Real G2 glasses, Windows, macOS, LM Studio itself, a real small model writing apps, a real calendar.

### Known limits

- Some errors that an app shows (from a connector, or about a limit) are in English also for a Mandarin wearer.
- An error in work that an app starts and does not wait for (`this.load(g)` without `await`) is not seen while it is
  used. The trial run notices it when the screen still says "Loading".
- Four apps can be open at once, over all phones; the one unused for longest is closed for a fifth.
- The question before a change shows every field as it is sent, also `id: t1` and `due: 2026-12-22`. It hides nothing,
  but it is not pretty. The name of the entry stands above it.
- An app that hangs is stopped after about four seconds. After one second the glasses say "One moment...".
- Apps have Chinese names only when their `about.json` has `zh`. The seven included ones do not have it yet.
- The page "Apps" on the computer does not mention the apps for the glasses; they stand under My things.
- "Forget everything" also calls off the reminders of apps. What apps keep is deleted under My things only.

### Decided without asking the owner

- The engine is QuickJS (`quickjs-emscripten-core` and one build of it, MIT, nothing to compile). Node's own `vm` is
  no locked box, and a browser is not there on every computer. This raised `DEPS` in the start files to 4.
- An app closes when a question or another tool takes the display; a ringing timer or a reminder only covers it.
- A double tap on a question or while listening means no, and does not close the app. After a no, the app cannot ask
  again until it is touched; a no to looking holds until the app is opened again.
- `calendar` and `todos` mean whatever the owner has connected, their own before the made-up one. With several, the
  wearer picks, once for each app. An app that names a service that is not there is offered one that has all the
  same tools, and the question names it.
- Whatever comes from the made-up calendar shows "Sample" at the end of the top line, on every screen of that app from
  then on, because it may have kept some.
- When a connection is removed, what the apps that were allowed to use it have kept is deleted **whole**, also what did
  not come from there: nobody can tell the two apart. Their reminders and the yes go too.
- An app may keep connector data. Forbidding it would break ordinary apps; so the question says it.
- Drawn screens: the lower two pictures are 112 dots high, not 144, so that the line with the touches is ordinary text
  under them and never covered. After a refused picture the page uses words for a minute, then tries again. "Sample" stands in
  that line. Every question by CanUEven stays text, and a yes counts only from when the glasses have drawn it.
- Reminders are kept in memory only: a text on the disk would be one more thing kept without being asked.
- A name of fewer than eight letters has to be heard exactly, and deleting always does. One letter off after "open", and
  the glasses ask "Did you mean this?". The list begins with the app used last, which is remembered until CanUEven closes.
  Two apps with one name are shown to
  choose from.

### Changed in shared files

One line each in the three `index` files and `package.json`; `DEPS` in the two start files with its fingerprint in
`test/start-files.test.mjs`. In `server.mjs` three small things that features may use (`appsFolder`, `later`, `hears`).
In `glasses/index.js`, `comesUp()` tells a tool that it is about to be on the display. In `app.html`, a tool cannot start the
microphone while another app or the glasses' own menu is in front, or while the glasses are off the head; and a tool
can set a time limit for a request.
