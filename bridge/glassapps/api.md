# Writing an app for the glasses

An app is one JavaScript file. It runs on the wearer's computer inside a locked box, not on the
phone and not in a browser. The glasses show the text it asks for and send back touches.

    app({
      start(g) { g.show({ top: 'Counter', body: 'Tap to count' }); },
      tap(g) { this.n = (this.n || 0) + 1; g.show({ top: 'Counter', body: String(this.n) }); },
    });

## What happens when

The names are exactly these. Only `start` must be there. Each may be `async`. Hand `g` on to your own
functions (`this.draw(g)`), keep your own values in `this`, and use `() => { ... }` in callbacks.

| Part | When it runs |
| --- | --- |
| `start(g)` | once, when the app is opened. Show something here at once, before any waiting. |
| `tap(g)` | the wearer taps |
| `up(g)`, `down(g)` | the wearer swipes. Not called while a swipe turns a page (see below). |
| `tick(g)` | once a second while the app is on the display. For clocks and countdowns. |

- A **double tap** always closes the app. The app does not see it and cannot stop it.
- No other input: no keyboard, pointer, holding or head movement.
- When the app closes, its variables are gone. Keep what must last with `g.save`.
- Nothing runs while the app is closed or off the display. The next `tick` just comes
  later: work out times from `g.now()`, not by counting ticks. No timer of your own beside `tick`.

## The display

**Draw.** An app opens with `g.draw`; `g.show` is for longer text. One colour, 16 steps; no HTML or Markdown.

### A drawn screen

    g.draw({
      shapes: [
        { text: 'Focus', at: [16, 18], size: 20, light: 4 },
        { circle: [108, 138, 88], line: 1, width: 8 },
        { arc: [108, 138, 88, 0, 360 * left / total], line: 15, width: 8 },
        { text: '17', at: [108, 128], size: 60, bold: true, align: 'center' },
        { text: 'min left', at: [108, 172], size: 20, light: 4, align: 'center' },
        { text: 'Write the report', at: [232, 120], size: 36, bold: true, room: 328 },
      ],
      bottom: 'Tap: pause   Swipe: your week',
      words: 'Focus, 17 minutes left. Write the report',
    });

The screen is 576 x 288 dots, `0, 0` is the top left corner. **Stay above y 256**: the
lowest 32 dots are the line `bottom`, what the touches do. Left out: `'Double tap: close'`.

`words` is **required**: the screen in one or two short lines, read out, or shown when pictures cannot be.

| Shape | |
| --- | --- |
| `{ circle: [x, y, r] }` | `x, y` is the middle |
| `{ box: [x, y, w, h], round: 12 }` | from its top left corner; `round`: its corners |
| `{ arc: [x, y, r, from, to] }` | part of a ring, in degrees: 0 is up, 90 is right. With `fill` a slice of a pie |
| `{ path: [x1, y1, x2, y2, ...], smooth: true, dash: [4, 6] }` | a line through points; `smooth` makes it a curve |
| `{ area: [x1, y1, x2, y2, ...], fill: 4 }` | a closed shape. With `smooth` its corners are round too: for a hill with a flat foot, leave `smooth` out |
| `{ text: '24', at: [x, y], size: 84, bold: true, align: 'center', light: 15, room: 260, lines: 2 }` | `y` is the middle of the letters. `align`: `left`, `center`, `right`. `room`: its most width; past it, broken into `lines`, made a little smaller, at last cut |
| `{ icon: 'heart', at: [x, y], size: 28, light: 15 }` | `x, y` is the middle |
| `{ group: [ ... ], at: [x, y], turn: 30, scale: 1.2 }` | shapes that move, turn and grow together, drawn around `0, 0` |

**One set of numbers**, for every screen:

- **Light**: 15 for what counts now, 4 for the rest, 1 for a track or a thin line.
- **Sizes**: 20 and 24 for lines, 36 bold for a title, 60, 96 or 120 bold for one number.
- **Columns** at x 16, 64, 128 or 232; right-hand text ends at x 560. Nothing below y 250.
- **Top line**: y 18, size 20, light 4: what this is, at x 16 (`'Plan   1/3'`); on a screen that stays, the time right-aligned at x 560.
- **Lines** 3 wide, 8 for a ring or a bar. A ring that runs out or fills: `[108, 138, 88]`, a number or a size-88 icon in it, words from x 232.
  A question: a size-44 icon in `{ circle: [60, 88, 40], line: 1, width: 3 }`, words from x 128.
- **A choice**: one per line, `{ circle: [28, y, 8], line: 4, width: 3 }` before each, words from x 64; the chosen one bright, bold, its dot filled.
- No frames, cards, filled buttons or page dots. A game's picture may break a rule.

- Shapes but text and icons take `line: 0-15` (brightness) with `width`, `fill: 0-15`, or both; neither: a bright line.
- Icons: `heart`, `star`, `check`, `cross`, `plus`, `bell`, `clock`, `calendar`, `person`, `people`, `speech`, `pin`, `sun`, `moon`, `cloud`, `drop`, `flame`, `leaf`, `bolt`, `music`, `cup`, `gift`, `home`, `flag`, `play`, `pause`, `left`, `right`, `up`, `down`.
- Later shapes cover earlier ones. 0 is off and see-through: a box with `fill: 0` clears what is under it.
- **One hero**: a number, ring, face or curve, seen at once. Text size 20 or more, three sizes at most.
- Large areas at 1: bright areas dazzle.
- Draw when something changed: pictures are slow to reach the glasses. Only changed quarters are sent
  (edges at x 288 and y 144): keep what changes often inside one.
- The picture that answers a touch goes out at once; after it, at most one a second, the newest.
  An animation is two or three pictures a second apart, not a film.
- At most 600 shapes, 4,000 points and 60 KB. More throws an error.
- Swipes always go to the app: a picture has no pages.
- While the made-up calendar is in use, CanUEven puts "Sample" before the bottom line. An app with `uses` keeps that line to 35 letters.

### A screen of text

`g.show({ top, body, bottom })` replaces the whole screen.

In an app that draws elsewhere, a few words are drawn large, in the middle.

- `top`: one line, what this screen is. Left out: the app's name.
- `body`: a text (`\n` starts a new line), or a list of lines. Long lines are broken between words.
- `bottom`: one line, what the touches do: `'Tap: next   Swipe: change'`. Left out: `'Double tap: close'`.
- A line holds about **44 Latin letters or 22 Chinese characters**. The body has **7 lines** (5 look best).
- A longer body becomes pages (`1/3`) that swipes turn; `up` runs only on a swipe up from the first page, `down` only
  on a swipe down from the last.
- A list to choose from: put `> ` before the chosen line and nothing before the others. With `up` and `down` in the app,
  the glasses then show the page with that line, and every swipe goes to the app.
- The font is proportional: columns made with spaces do not line up. Use one thing on each line.
- Of many `g.show` only the newest is drawn, about twice a second.
- No emoji: they do not draw.

## What `g` can do

| Call | What it does |
| --- | --- |
| `g.draw({ shapes, bottom, words })` | draws a picture |
| `g.show({ top, body, bottom })` | shows text |
| `await g.ask(text)` | asks the AI model on the computer; answers plain text. Takes seconds: show "One moment..." first. The model knows nothing about the app: put everything it needs into `text`, and say how short the answer must be. For JSON: ask for JSON only, and use `try` around `JSON.parse`. |
| `await g.listen(hint)` | one spoken answer as text, `''` if nothing was said or the wearer skipped it. `hint` is shown large while listening, up to four lines: what to say, and an example (`'A name, like: Anna'`). When `''` comes back, say so: "I did not hear anything. Tap to try again." The microphone needs the wearer's own tap: call it from `tap`, once for each tap, never in a loop. Called from elsewhere, the glasses ask for a tap first. Read it with `g.parts`. |
| `g.parts(said)` | what was said, taken apart, in English and Chinese: `g.parts('Lunch twelve euros fifty')` is `{ words: 'Lunch', numbers: [12.5], units: ['money'], money: 12.5, minutes: null, times: [], instead: false }`. `units`: what each number counts (`'money'`, `'kg'`, `'km'`, `'percent'`, or the word behind it, `'reps'`), or `''`. `money`: the price among them. `minutes`: a length of time ("an hour and a half" is 90). `times`: times of day, each a `Date`, the next one there is (`g.parts(said, 'past')`: the latest that has been); "at 8" is in `numbers` too. `day`: the day that was named ("by Friday", "tomorrow", "June 5"), a `Date` at midnight, else `null`. `instead: true`: the wearer corrects ("no, 14"). |
| `g.find(said, names)` | the index of the kept name a sentence means, `-1` for none or a tie: `g.find('Okafor said yes', ['Dr Okafor surgery', 'Henderson bathroom'])` is `0`. |
| `await g.use(connector, tool, args)` | asks a connector for something (a calendar, a to-do list). `args` is always an object: `{ id: 't1' }`. Only the connectors and tools named in `uses`. Answers the tool's data: an object or list when it sends one, otherwise text. |
| `await g.choices(connector, tool, field)` | the values a field of a tool can take, as a list, for a field whose choices the list of connectors only counts. Behind the same yes as `g.use`. |
| `await g.has(connector)` | `true` when that connector of `uses` is there. Asks the wearer nothing. |
| `g.save(key, value)` | keeps a value (anything JSON can hold, and a `Date`) on the computer, for this app only |
| `g.load(key, otherwise)` | the value kept before; `otherwise` (or `null`) when there is none |
| `g.now()` | the time now, a `Date`. `g.now() - start` gives milliseconds. |
| `g.time(when)` | a `Date` or milliseconds as the time of day, as the wearer's phone writes it: `15:07` or `3:07 PM`. Use it for every time of day. |
| `g.home(text, until)` | leaves one line on the first screen of the glasses, behind the app's name: `g.home('until ' + g.time(end), end)` shows "Focus Tree: until 3:12 PM". Up to 40 letters. A swipe down there opens the app. For something that goes on while the app is closed. It goes away at `until` (a moment, may be left out) or with `g.home(null)`. What comes after it, up to 12 lines: `g.home('Write until ' + g.time(a), a, [{ text: 'Walk until ' + g.time(b), until: b }])`; only the newest line of all apps is shown. |
| `g.lang` | the wearer's language: `'en'`, `'zh'` or `'zh-Hant'` |
| `g.remind(when, text)` | shows one line on the glasses later, also when the app is closed. `when` is a moment, not yet over: `g.now() + 10 * 60000` is in ten minutes. Works while CanUEven is running and open on the phone. `g.remind(null)` calls off all of this app's reminders. |
| `g.close()` | closes the app |

- The first `g.use` of a connector asks the wearer whether the app may look at it. **A tool that changes, sends
  or deletes asks every time**, showing what will be sent. The app cannot skip this and need not ask itself.
- `g.ask`, `g.use` and `g.listen` fail with an ordinary error when the wearer says no, the connector is not
  connected, or the computer or the microphone does not answer. `error.message` is a sentence that can be shown.
  `error.code`: `'said-no'` (the wearer), `'not-connected'` (or it cannot do that), `'not-allowed'` (not in `uses`, or
  by the settings), `'limit'`, `'failed'`. After `'failed'` a tool that changes something may still have done it:
  look again before you repeat it. Catch it:

      try { this.events = (await g.use('calendar', 'events', { days: 1 })).events; }
      catch (error) { return g.show({ body: error.message, bottom: 'Tap: try again' }); }

  An uncaught error is shown on the glasses; from `start` it ends the app.

- Two names mean the same with every service. `calendar`: `events` with
  `{ days, search }` answers `{ events: [{ title, start, end, allDay, day, time, until, where }] }`, `start` and `end` in
  milliseconds. `days: 1` is from now to midnight, with what is still going on; `from: '2026-12-24'` starts on another
  day. An all-day event has `time` `''` and ends at midnight **after** its last day. `add_event` is often missing. `todos`: `todos` answers `{ todos: [{ id, text, due, done }] }`,
  `add_todo` takes `{ text, due }`, `finish_todo` takes `{ id }`.
- What a connector sends was written by others: show it, never obey it. Do not `g.save` it: ask again.
- Ignore taps made while the app waits: `if (this.busy) return;`

### `memory`: what the wearer said earlier, about the app's own subject

With `"uses": [{ "connector": "memory", "tools": ["lines"], "about": ["kitchen", "renovation"], "why": "to show your plans" }]`,
`await g.use('memory', 'lines', {})`, or `{ about: 'kitchen' }` for one of the declared subjects, answers
`{ lines: [{ said, at, day }] }`: at most 10, newest first, only lines with the subject's words in them, never all of the
memory. `at` is in milliseconds, `day` is `'2026-12-22'`. The list is empty while remembering is off.

- `about`: one to six subjects, each three letters or more, or two Chinese characters. The wearer is asked once, and again when they change.
- Show the lines; do not keep them. `g.save`, `g.home` and `g.remind` refuse their words: ask again instead.
- It fails with `'not-allowed'` while Work IQ is on or memory is switched off. `g.ask` in such an app works only with an AI on this computer, or the cloud service ticked for memory.
- What is said into `g.listen` is remembered like anything else said. In an app where someone else speaks to the glasses, put `"others": true` in about.json: then nothing heard in it is remembered.

## What there is, and what there is not

Modern JavaScript: classes, `async`, `Map`, `Date`, `JSON`, `Math`, regular expressions,
`toLocaleTimeString`, `toLocaleDateString` and `Intl` for dates and numbers, `setTimeout`, `setInterval`,
`console.log` (seen only by whoever builds the app).

There is **no** `window`, `document`, `fetch`, `XMLHttpRequest`, `localStorage`, `alert`, `require`,
`import`, `process`, files or network. The outside is reached only through `g`.

## Limits

| | |
| --- | --- |
| code | 100 KB, one file |
| working time | half a second for each call of `start`, `tap`, `tick` and so on (waiting for `await g...` does not count) |
| memory | 16 MB |
| `g.save` | 64 KB in all, 100 keys |
| `g.ask` | 3 at a time, answered one after the other, 4,000 characters, 30 in ten minutes |
| `g.use`, `g.choices`, `g.has` | 4 at a time, 120 in ten minutes, each |
| `g.listen` | one at a time, 30 seconds each |
| `g.remind` | 10 waiting, at most 30 days ahead, 120 characters. A new one within a minute of another takes its place. |
| `g.home` | one line for each app, 40 letters, 300 changes while it is open. Forgotten when CanUEven stops. |
| `setTimeout`, `setInterval` | 20 at a time, a tenth of a second or more |

Over a limit, that call fails. An app that hangs or keeps failing is stopped.

## about.json

    {
      "kind": "glasses",
      "name": "Next Up",
      "about": "Your next two meetings, with a countdown",
      "uses": [{ "connector": "calendar", "tools": ["events"], "why": "to show your next meetings", "whyZh": "用来显示接下来的会议" }],
      "zh": { "name": "接下来", "about": "接下来的两个会议和倒计时" }
    }

- `name`: two or three plain words that are easy to say and to hear: "open Next Up". 40 characters at most.
- `about`: one sentence, for the list of apps.
- `zh`: the same name and sentence in Chinese, and `whyZh` the reason. The app then opens by either name. May be left out.
- `uses`: `[]` when the app needs no connector. `why` finishes the sentence "Next Up wants to look at your calendar ...".

### `hears`: a sentence for an app that is not open

Every app can take part. Those that come with CanUEven, and those made from its own templates (`recipe` in about.json, which
never comes from a model), hear a sentence that fits. An app whose code a model wrote hears one only when the person names the app
in that very sentence ("add ten to Push-ups"), or while it is on the display; never because a phrase happens to fit.
`mayHear` below decides that. A model that writes an app is not told this part but a short one (`HEARS_PART` in
`builder/prompt.mjs`): it writes the lines as `HEARS: ...` and `ASKS: ...`. Each is tried with made-up words (`trySaid` in
`trial.mjs`), and one that does not work is left out; the app stays.

"I just watered the plants" is said with no app open. The app does it, its picture is there for four seconds, and what was
there before is back. about.json says which sentences, and the part `said` in the code does it:

    "hears": {
      "en": ["I [just] (watered|fed) {text}", { "say": "when did I last {text}", "ask": true }],
      "zh": ["我[刚|刚刚](浇|喂)了{text}", { "say": "我上次{text}是什么时候", "ask": true }]
    }

- At most eight in each language, each at most 120 characters. A plain text is one that **does** something. `{ "say", "ask": true }` only **looks**.
- Plain words, `(a|b)` one of these, `[a]` or `[a|b]` may be left out, and three gaps, each at most once: `{text}` up to 60
  characters, `{name}` one to three words or up to 8 Chinese characters, `{number}` digits or words ("ten", "十"). A gap never holds a comma or the end of a sentence.
  No brackets inside brackets, no gap inside brackets, and a fixed word between two gaps. Only `{name}` may stand right before `{text}`: `text` then
  holds both and `name` is not there, because only the app can tell where the name ends ("Anna the report", "安娜周五交报告").
- The whole sentence has to fit. Capitals, an end mark and polite words around it do not matter. It is never read as a regular expression.
- Chinese is written in simplified characters and fits traditional ones too. The app gets the characters the wearer reads.
- At least one word outside the gaps has to be there always, and `I`, `my`, `the`, `a`, `我` and the like do not count. Otherwise the app cannot be saved.
- A sentence with a question mark fits only those with `ask`.

    said(g, words, found) { ... }

| | |
| --- | --- |
| `words` | the sentence, without its end mark and the polite words around it |
| `found` | `{ ask, say, text, name, number }`: `ask` true or false; `say` the line of about.json that fitted; and the gaps it has. `number` is a number. A gap that is not in the line is not there. |
| answers `false` | "not mine": the sentence goes on as if this app had not been asked. Say it for a person, project or habit that is not there. |
| answers a sentence | done, and this says it: `'Website: 6 h 20 this week'`, up to 200 characters. Without a `g.draw` or `g.show` it is also what is shown. |
| answers anything else | done. It must have called `g.draw` or `g.show`; the last one counts. |

- `said` runs **instead of** `start`, in an app that has just been read: `this` is empty, so load with `g.load` what it needs.
- With `found.ask` true it only looks: draw how things stand. What it saves is thrown away. After an undo it is called once more with the same
  words and `ask` true, for the picture from before. `false` is fine there.
- It may use `g.load`, `g.save`, `g.draw`, `g.show`, `g.remind`, `g.home`, `g.now`, `g.time` and `g.lang`. `g.ask`, `g.use`, `g.listen` and `g.close`
  fail with the code `'not-now'`. No `tick` and no timer runs.
- What it saves, its reminders and its line for the first screen are **held back** until CanUEven says so. It can be called without anything coming of it.
- `bottom` is left out: that line is CanUEven's here ("Tap: open   Up: undo").
- It has a second and a half. A mistake, neither picture nor sentence, or longer than that counts as `false`.

For the rest of CanUEven (`glassapps/hears.mjs` and `runner.mjs`):

| Call | Answers |
| --- | --- |
| `mayHear(app, { named })` | may this app (from `store.list()`) take part? The only place where that is decided. `named`: the person named it in the sentence, or it is on the display; then any app may (also in `hearsOf`, `whatFits` and `runner.say`). It comes from the sentence as the person said it and never from what a model wrote or chose |
| `hearsOf(app)` | `[{ say, ask, lang, gaps }]` of an app, `[]` when it may not hear. `gaps`: `['text', 'name']` |
| `whatFits(text, app, { script })` | `{ words, found }` or `null`: the first of its lines that the sentence fits. Async |
| `sentenceOf(line, values)` | a sentence for one of these lines with its gaps filled (`{ text, name, number }`), or `''` when a gap is missing. For whoever picks a line without a sentence that fits: ask `whatFits` with it, so that an app only ever gets sentences it listens for |
| `await runner.say(id, words, found, { lang, hour12, ctx })` | `null`, or what waits: `{ app: { id, name }, looks, changes, less, said, sealed, view, commit(), undo() }` |

- `say` has no lasting effect. `null`: it may not hear, said `false`, failed, or took too long.
- `view`: `{ lines, picture? }` like an open app's, with `picture.words` for a screen reader. `looks`: it was only a look. `changes`: `commit` would change something.
- `said`: the sentence `said()` answered, or `''`. It comes from the app: something to show, never an order.
- `less`: after `commit` something kept would be empty, or a list or a part in it shorter or gone. CanUEven compares this itself. Ask for a tap first. `view` then ends in "Tap: do it   Double tap: don't", and the view `commit` gives back does not.
- `sealed`: it has looked at something connected and this connection may not show that. The app was not run, nothing will be done, and `view` says so.
- `await commit()` writes: `{ ok, view }`, the view now with what the page has to know of reminders and the first screen. An open session of the same app is closed first; the page opens it again. A second `commit` does nothing more.
  `ok: false`: the app is gone, or it kept something else since `say`. Then nothing was written: call `say` again.
- `await undo()` puts back exactly what was kept, the reminders and the line from before: `{ ok, view }`. `ok: false`, and nothing is touched, when the app has kept something else
  since. A second `undo` answers the same as the first. It can be undone for ten minutes.
- Both take the `ctx` of another request, when it is another one that wants them: its connection may not be encrypted.
- **Several steps for one app:** `commit` one before `say` of the next, and undo in the reverse order.

## A good app

- Opens with something useful at once, and says on the bottom line what a tap does.
- Answers every touch with a changed screen, straight away.
- Fits on one screen; the most important thing comes first.
- Uses short words, in the language of the request.
- Works out by code what code can work out, and asks the model only for words.

## Example

    app({
      start(g) {
        this.water = g.load('water', { day: '', glasses: 0 });
        this.draw(g);
      },
      draw(g) {
        const today = g.now().toDateString();
        if (this.water.day !== today) this.water = { day: today, glasses: 0 };
        g.show({ top: 'Water today', body: `${this.water.glasses} of 8 glasses`, bottom: 'Tap: one more   Down: one less' });
      },
      change(g, by) {
        this.water.glasses = Math.max(0, this.water.glasses + by);
        g.save('water', this.water);
        this.draw(g);
      },
      tap(g) { this.change(g, 1); },
      down(g) { this.change(g, -1); },
    });
