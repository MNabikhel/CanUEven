# The main focus: your own apps on your glasses, connected to your own things

The owner decided this on 2026-12-22. In the owner's words: connect "to other types of
connectors with ease", "just ask the ai on there to make personalized apps on demand", and
"encourage users who decide to make personalized apps to use frontier models via Anthropic or
open ai to get the best results". `BRIEF.md` still holds: how a lane works, its rules and facts.

What it should feel like: someone says "make me an app that shows my next two meetings and
counts down to them". A minute later the glasses say "Next Up is ready. Tap to open." It asks
once whether it may read the calendar. From then on: "open Next Up".

## The idea that makes it safe and private

**A strong model writes the app; the app then runs on the owner's computer.** The model that
builds gets the description and the list of what a connector can do (names of tools and their
fields). It never gets what is in the calendar, the mail or the notes. The screens say this in
one sentence, because it is the reason to like it.

**No code from a model runs on the phone.** The app runs on the computer inside a locked box
(JavaScript in WebAssembly, for example quickjs-emscripten: no build step; Node's `vm` is not a
locked box). The phone gets text to draw and sends back touches, as for a timer.

## The four lanes

- **runtime** (`claude/lane-runtime`): glasses apps. The locked box with limits on time, memory,
  drawing and calls; the tool on the glasses that shows an app; open, list, close and delete by
  voice and on the screen Apps; each app's own small storage; asking for permission; an app that
  hangs, crashes or is written badly never takes the display, the bridge or another app with it.
  Three hand-written example apps as the test of the design. Owns `bridge/glassapps/`.
- **builder** (`claude/lane-builder`): from a sentence to a working app. Instructions for the
  model, at most one short question back when the wish is unclear, a trial run in the box with
  made-up touches and made-up connector answers, errors sent back to the model a few times, a
  preview on Try it, changes by voice ("make the text shorter"), versions and undo. Decides
  whether a wish is an app for the glasses or, as today, a page or game on the computer. Owns the
  choice of the model that builds, the screen Apps, and a dozen ideas to start from.
- **connect** (`claude/lane-connect`): connectors. The open standard is MCP: a server on the web
  (Streamable HTTP, sign-in with OAuth in the browser, PKCE, a loopback address) or a program on this
  computer. A screen Connectors: a short list of well-known ones that were checked, "add another" by
  address, what each can do in plain words, a switch for each, disconnect that forgets the sign-in.
  Also usable from a question ("what is on my calendar today?"). Owns `bridge/connectors/`.

- **showcase** (`claude/lane-showcase`): the apps that come with CanUEven, so that everybody sees at once what
  is possible. The owner asked for "a few amazing apps so they can see the potential". Five to seven, no
  more, each finished to the last screen. Most work with nothing connected; two or three show what a
  connector adds, and open with made-up sample data, clearly marked, until one is there. They are
  ordinary apps in the same format and the same locked box, so that anyone can open one, say "change
  it", and make it their own. Owns `bridge/glassapps/included/`.

Connectors are crucial, the owner says: an app without them is a toy to many people. If something has to
give, it is not this.

## What the lanes agree on

An app is a folder in `bridge/apps/`: `app.js` and `about.json`
`{ kind: 'glasses', name, about, uses: [{ connector, tools: [], why }], versions }`. Today's
one-page apps stay as they are and keep working.

    app({
      start(g) {}, tap(g) {}, up(g) {}, down(g) {},   // touches; a double tap always closes and is not the app's
      tick(g) {},                                      // once a second while it is open
    });

    g.show({ top, body, bottom })     lines of text; body may be a list of lines; too much becomes pages
    await g.ask(text)                 the model that answers questions, never the one that builds
    await g.listen(hint)              one spoken answer, with the microphone shown as on, 30 s at most
    await g.use(connector, tool, args)   only what about.json names and the owner has allowed
    g.save(key, value)  g.load(key)   this app's own storage, small
    g.now()  g.lang                   the time; 'en', 'zh' or 'zh-Hant'
    g.remind(when, text)              a line on the glasses later, while CanUEven runs

runtime writes `bridge/glassapps/api.md`, the exact description, within its first hour and pushes
it; builder puts that same file in front of the model. connect offers
`connectors.list()`, `connectors.tools(id)` and `connectors.call(id, tool, args, { by, confirm })`,
and pushes a stand-in connector (a made-up calendar and to-do list) in its first hour, so that the
others can work. Until these exist, use your own stand-in with the same shape.

## Where runtime and connect meet (settled on 2026-12-22; this wins over both api.md files)

1. **The shape is the one in `bridge/connectors/api.md`**: `list()` -> `{ id, name, kind, made }`, `tools(id)` ->
   `{ name, title, about, reads, on, args }`, `call(id, tool, args, { by: { app, name }, confirm(plan), signal, encrypted })`
   -> `{ text, data }`. runtime adapts: `g.use` answers `data`, or `text` when `data` is null. It passes `encrypted`
   on, and turns the codes into the few an app sees: said-no -> `no`; not-connected, sign-in, no-tool, off ->
   `not connected`; too-many -> `limit`; the rest -> `failed`.
2. **An app names a kind of thing, not somebody's service.** `"connector": "calendar"` and `"todos"` are fixed
   names with fixed tools and fields: calendar has `events`, `add_event`; todos has `todos`, `add_todo`,
   `finish_todo`, as in the example connector. connect offers `connectors.find(name)` -> the connected services
   that can be it, the owner's own before the example; `name` may also be an id. With more than one, the
   owner picks when the app asks for its yes; the yes and the choice are kept together, bound to `id` and `made`.
   So an app that comes with CanUEven works with anybody's calendar. `list_events` in runtime's api.md becomes `events`.
   Where a service has its own tools for the same thing, connect translates them.
3. **`g.ask` must not carry private data to a cloud service.** An app with anything in `uses` may call
   `g.ask` only when `connectors.mayTell(cfg)` is true. Otherwise it fails with a sentence that says where to allow it.
   This holds for the whole app, also after a restart: it may have kept what it read.
4. **What an app kept goes when its source goes.** Disconnecting a connector also clears `data.json` and the
   waiting reminders of every app that was allowed to read it, and the yes. "Forget everything" does not delete apps.
   An app that reads a connector says at its yes that it can keep some of it on this computer.
5. The example connector is always recognisable: its data shows "Sample" on the glasses, on every screen.

## Drawn screens (settled on 2026-12-22, the owner's wish: apps that show things, with a wow, not lists of text)

**An app draws; text is what goes with the drawing.** Every included app opens on a drawn screen, and the builder
asks the model for one. `g.show` stays for long text and for glasses that refuse pictures.

    g.draw({
      shapes: [ ... ],                       // on 576 x 288 dots, 0,0 is the top left corner
      bottom: 'Tap: pause   Swipe: next',    // what the touches do; takes the lowest 32 dots, so draw above 256
      words: 'Focus, 17 minutes 42 left',    // required: the same screen in words, one or two lines
    });

`words` is what a screen reader says, and what is shown when the glasses take no pictures. Data from the example
connector says "Sample" in the drawing and in `words`.

The shapes are plain objects, never code. `bridge/glasses/paint.js` on the development branch paints them, in the
page on the phone, on "Try it" and in the checks. Brightness goes from 0 (off, see-through) to 15.

    { circle: [x, y, r], fill: 3 }                       fill, or line: 15 with width: 2, or both
    { box: [x, y, w, h], round: 12, line: 8 }
    { arc: [x, y, r, from, to], line: 15, width: 18 }    part of a ring; 0 is up, 90 is right; with fill a slice of a pie
    { path: [x1, y1, x2, y2, ...], smooth: true, dash: [4, 6] }     a line through points
    { area: [x1, y1, x2, y2, ...], smooth: true, fill: 4 }          a closed shape
    { text: '24', at: [x, y], size: 84, bold: true, align: 'center', light: 15, room: 260, lines: 2 }    y is the middle
    { icon: 'heart', at: [x, y], size: 28 }              ICON_NAMES in paint.js; at is the middle
    { group: [ ... ], at: [x, y], turn: 30, scale: 1.2 } shapes that move, turn and grow together

- Who does what: **runtime** adds `g.draw` to the box, the tool on the page and `trial.mjs` (which answers `shapes` and
  `words`), checks the size (600 shapes, 4,000 points, 60 KB), and describes it in `api.md`. **drawn** sends a painted canvas
  to the glasses (four tiles of 288 x 144, one at a time, only the changed ones). **builder** teaches it to the model,
  with two complete drawn examples, and shows the painted screens of the trial before the app is kept.
  **showcase** redraws the seven included apps.
- Nobody knows yet how fast pictures reach real glasses. Draw at most once a second in `tick`, and let most of
  the picture stay the same: a tile that did not change is not sent.
- Black is see-through. Large bright areas dazzle: thin lines and a few bright spots, large areas at 1 to 4.
- One thing is the hero of the screen: large, bright, in the first glance. Text at 18 or larger. At most three sizes.
- A game or a show may count down or move by itself; a screen for work moves only when something changed.

## Rules

- **Connecting is off until the owner adds a connector, one at a time.** An app gets a connector only
  after a yes on the display that names both ("Next Up wants to read your calendar").
- **Looking is one yes; changing is a yes every time.** Sending, creating, changing or deleting anything
  shows exactly what will happen, and only a tap does it. A tool that does not say it only reads counts
  as one that changes things.
- **What a connector returns is not to be trusted.** A mail can hold instructions. It never leads to a
  call that nobody asked for, and never to a changing one without that tap.
- **The questions model may be a cloud service too.** Connector data goes there only after a separate, plain yes.
- Sign-ins and keys: in a file only this user can read, never in the log, an app, a prompt or a
  screen. Never typed on the phone.
- **Work IQ stays apart.** No app and no connector touches it, and it keeps every rule it has. A connector for
  a work account is the company's to allow: say so where one is added.
- The model that builds is a choice of its own, apart from the one that answers questions. Recommend a frontier
  model from Anthropic or OpenAI openly: it makes better apps. Say what leaves the computer (the
  description, the app's code, the names of tools), that the company charges for it and roughly what one app
  costs, and that questions stay local. Never switch it on for someone, never hide the local way,
  and show the same text wherever it is offered. Take model names from the service's own list, and prices from its
  published page with the date, not from memory.
- A connector needs an account to be tried for real. Use stand-ins, name what was only tried with
  them, and never sign in, sign up or accept terms for anybody.
