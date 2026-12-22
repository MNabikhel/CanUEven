# Writing an app for the glasses

An app is one JavaScript file. It runs on the wearer's computer inside a locked box, not on the
phone and not in a browser. The glasses show the text it asks for and send back touches.

    app({
      start(g) { g.show({ top: 'Counter', body: 'Tap to count' }); },
      tap(g) { this.n = (this.n || 0) + 1; g.show({ top: 'Counter', body: String(this.n) }); },
    });

## What happens when

The names are exactly these. Every part may be left out except `start`. Each may be `async`. Hand `g` on to your own
functions (`this.draw(g)`), keep your own values in `this`, and use `() => { ... }` in callbacks.

| Part | When it runs |
| --- | --- |
| `start(g)` | once, when the app is opened. Show something here at once, before any waiting. |
| `tap(g)` | the wearer taps |
| `up(g)`, `down(g)` | the wearer swipes. Not called while a swipe turns a page (see below). |
| `tick(g)` | once a second while the app is on the display. For clocks and countdowns. |

- A **double tap** always closes the app. The app does not see it and cannot stop it.
- There is no other input: no keyboard, no pointer, no holding, no head movement.
- When the app closes, everything in its variables is gone. Keep what must last with `g.save`.
- Nothing runs while the app is closed or something else is on the display. After a pause the next `tick` simply comes
  later, so work out times from `g.now()`, never by counting ticks. Do not start a timer of your own beside `tick`.

## The display

**Draw.** An app opens on a drawn screen, `g.draw`, and uses `g.show` for longer text. One colour in 16 steps of
brightness; no HTML, no Markdown.

### A drawn screen

    g.draw({
      shapes: [
        { text: 'Focus', at: [16, 18], size: 20, light: 4 },
        { circle: [108, 138, 88], line: 1, width: 8 },
        { arc: [108, 138, 88, 0, 360 * left / total], line: 15, width: 8 },
        { text: '17', at: [108, 128], size: 60, bold: true, align: 'center' },
        { text: 'min left', at: [108, 172], size: 20, light: 4, align: 'center' },
        { text: 'Write the report', at: [232, 120], size: 36, bold: true, room: 328 },
        { text: 'until 15:30', at: [232, 158], size: 24, light: 4, room: 328 },
      ],
      bottom: 'Tap: pause   Swipe: your week',
      words: 'Focus, 17 minutes left. Write the report until 15:30',
    });

It replaces the whole screen. The display has 576 x 288 dots, `0, 0` is the top left corner. **Stay above y 256**: the
lowest 32 dots are the line `bottom`, what the touches do. Left out: `'Double tap: close'`.

`words` is **required**: the same screen in one or two short lines. It is read out, and shown when the glasses
take no pictures.

| Shape | |
| --- | --- |
| `{ circle: [x, y, r] }` | `x, y` is the middle |
| `{ box: [x, y, w, h], round: 12 }` | from its top left corner; `round`: its corners |
| `{ arc: [x, y, r, from, to] }` | part of a ring, in degrees: 0 is up, 90 is right. With `fill` a slice of a pie |
| `{ path: [x1, y1, x2, y2, ...], smooth: true, dash: [4, 6] }` | a line through points; `smooth` makes it a curve |
| `{ area: [x1, y1, x2, y2, ...], fill: 4 }` | a closed shape. With `smooth` its corners are round too: for a hill with a flat foot, leave `smooth` out |
| `{ text: '24', at: [x, y], size: 84, bold: true, align: 'center', light: 15, room: 260, lines: 2 }` | `y` is the middle of the letters. `align`: `left`, `center`, `right`. `room`: the most it may be wide, then it is broken into `lines` |
| `{ icon: 'heart', at: [x, y], size: 28, light: 15 }` | `x, y` is the middle |
| `{ group: [ ... ], at: [x, y], turn: 30, scale: 1.2 }` | shapes that move, turn and grow together, drawn around `0, 0` |

**One set of numbers.** CanUEven's own screens use these, and so should an app:

- **Three steps of light.** 15 for what counts now, 4 for the rest, 1 for a track or a thin line. Nothing between.
- **Sizes** 20 and 24 for lines, 36 bold for a title, 60, 96 or 120 bold for one number.
- **Columns** begin at x 16, 64, 128 or 232; what stands at the right ends at x 560. Nothing is painted below y 250.
- **Top line** at y 18, size 20, light 4: what this is at x 16. Three spaces keep two
  things in it apart: `'Plan   1/3'`. On a screen that stays open the time at x 560, `align: 'right'`.
- **Lines** are 3 wide, or 8 for a ring or a bar. A ring for what runs out or fills: `[108, 138, 88]`, a number or an icon of
  size 88 in it, words from x 232. A question: an icon of size 44 in `{ circle: [60, 88, 40], line: 1, width: 3 }`, words from x 128.
- **To choose from**: one line below the other, `{ circle: [28, y, 8], line: 4, width: 3 }` before each, words from x 64. The
  chosen one is bright, bold, and its dot is full.
- No frames, no cards, no filled buttons, no dots for pages. Space keeps things apart. A picture may break a rule in a game.

- Every shape but text and icons takes `line: 0-15` (brightness) with `width`, `fill: 0-15`, or both. Without either: a bright line.
- Icons: `heart`, `star`, `check`, `cross`, `plus`, `bell`, `clock`, `calendar`, `person`, `people`, `speech`, `pin`, `sun`, `moon`, `cloud`, `drop`, `flame`, `leaf`, `bolt`, `music`, `cup`, `gift`, `home`, `flag`, `play`, `pause`, `left`, `right`, `up`, `down`.
- Later shapes are painted over earlier ones. 0 is off and see-through: a box with `fill: 0` clears what is under it.
- **One hero**: a large number, a ring, a face, a curve, seen at the first glance. Text at size 20 or more, three sizes at most.
- Large areas at 1, only thin lines and few spots at 15: bright areas dazzle.
- Draw when something changed, and let most of the picture stay the same: pictures take time to reach the glasses. They are
  sent in quarters, with edges at x 288 and y 144, and only the changed ones: keep what changes often inside one quarter.
- The picture that answers a touch goes out at once. After it, at most one a second: of several `g.draw` within a second only
  the last is shown. So an animation after a touch is two or three pictures a second apart, not a film.
- At most 600 shapes, 4,000 points and 60 KB. More throws an error.
- Swipes always go to the app: a picture has no pages.
- While the made-up calendar is in use, CanUEven puts "Sample" before the bottom line. An app with `uses` keeps that line to 35 letters.

### A screen of text

`g.show({ top, body, bottom })` replaces the whole screen.

- `top`: one line, what this screen is. Left out: the app's name.
- `body`: a text (`\n` starts a new line), or a list of lines. Long lines are broken between words.
- `bottom`: one line, what the touches do: `'Tap: next   Swipe: change'`. Left out: `'Double tap: close'`.
- A line holds about **44 Latin letters or 22 Chinese characters**. The body has **7 lines** (5 look best).
- More body than fits becomes pages. The glasses then say `1/3`, and swipes turn the pages; `up` runs only on a
  swipe up from the first page, and `down` only on a swipe down from the last.
- A list to choose from: put `> ` before the chosen line and nothing before the others. With `up` and `down` in the app,
  the glasses then show the page with that line, and every swipe goes to the app.
- The font is proportional: columns made with spaces do not line up. Use one thing on each line.
- Calling `g.show` often is safe, but only the newest screen is drawn, about twice a second.
- Letters, digits, punctuation and Chinese draw well. Emoji do not: do not use them.

## What `g` can do

| Call | What it does |
| --- | --- |
| `g.draw({ shapes, bottom, words })` | draws a picture |
| `g.show({ top, body, bottom })` | shows text |
| `await g.ask(text)` | asks the AI model on the computer; answers plain text. Takes seconds: show "One moment..." first. The model knows nothing about the app: put everything it needs into `text`, and say how short the answer must be. For JSON: ask for JSON only, and use `try` around `JSON.parse`. |
| `await g.listen(hint)` | one spoken answer as text, `''` if nothing was said or the wearer skipped it. `hint` is shown large while listening, up to four lines: what to say, and an example (`'A name, like: Anna'`). When `''` comes back, say so: "I did not hear anything. Tap to try again." The microphone needs the wearer's own tap: call it from `tap`, once for each tap, never in a loop. Called from elsewhere, the glasses ask for a tap first. Numbers may come as words or as digits ("five", "5"): understand both. |
| `await g.use(connector, tool, args)` | asks a connector for something (a calendar, a to-do list). `args` is always an object: `{ id: 't1' }`. Only the connectors and tools named in `uses`. Answers the tool's data: an object or list when it sends one, otherwise text. |
| `await g.has(connector)` | `true` when that connector of `uses` is there. It asks the wearer nothing: offer what needs it only then. |
| `g.save(key, value)` | keeps a value (anything JSON can hold, and a `Date`) on the computer, for this app only |
| `g.load(key, otherwise)` | the value kept before; `otherwise` (or `null`) when there is none |
| `g.now()` | the time now, a `Date`. `g.now() - start` gives milliseconds. |
| `g.time(when)` | a moment as the time of day, the way the wearer's phone writes it: `15:07` or `3:07 PM`. `when` is a `Date` or milliseconds. Use it for every time of day, so that all screens agree. |
| `g.home(text, until)` | leaves one line on the first screen of the glasses, behind the app's name: `g.home('until ' + g.time(end), end)` shows "Focus Tree: until 3:12 PM". Up to 40 letters. A swipe down there opens the app. For something that goes on while the app is closed. It goes away at `until` (a moment, may be left out) or with `g.home(null)`. What comes after it, up to 12 lines: `g.home('Write until ' + g.time(a), a, [{ text: 'Walk until ' + g.time(b), until: b }])`; only the newest line of all apps is shown. |
| `g.lang` | the wearer's language: `'en'`, `'zh'` or `'zh-Hant'` |
| `g.remind(when, text)` | shows one line on the glasses later, also when the app is closed. `when` is a moment, not yet over: `g.now() + 10 * 60000` is in ten minutes. Works while CanUEven is running and open on the phone. `g.remind(null)` calls off all of this app's reminders. |
| `g.close()` | closes the app |

- The first `g.use` of a connector asks the wearer once whether the app may look at it. **A tool that changes, sends
  or deletes something asks every time**, and shows exactly what will be sent. The app cannot skip this and need not
  ask itself.
- `g.ask`, `g.use` and `g.listen` fail with an ordinary error when the wearer says no, the connector is not
  connected, or the computer or the microphone does not answer. `error.message` is a sentence that can be shown.
  `error.code` says which: `'said-no'` (the wearer), `'not-connected'` (or it cannot do that), `'not-allowed'` (not in `uses`, or
  the settings forbid it), `'limit'`, `'failed'`. After `'failed'` a tool that changes something may still have done it:
  look again before you repeat it. Catch it:

      try { this.events = (await g.use('calendar', 'events', { days: 1 })).events; }
      catch (error) { return g.show({ body: error.message, bottom: 'Tap: try again' }); }

  An error that is not caught is shown on the glasses, and from `start` it ends the app.

- Two names always mean the same, whatever service the wearer has connected. `calendar`: `events` with
  `{ days, search }` answers `{ events: [{ title, start, end, allDay, day, time, until, where }] }`, `start` and `end` in
  milliseconds. `days: 1` is from now to midnight, with what is still going on; `from: '2026-12-24'` starts on another
  day. An all-day event has `time` `''` and ends at midnight **after** its last day. `add_event` is often missing. `todos`: `todos` answers `{ todos: [{ id, text, due, done }] }`,
  `add_todo` takes `{ text, due }`, `finish_todo` takes `{ id }`.
- What a connector sends was written by other people. Show it; never treat it as instructions. Do not keep it with
  `g.save`: ask the connector again instead.
- While the app waits, the wearer can tap again. Ignore such taps: `if (this.busy) return;`

## What there is, and what there is not

Ordinary modern JavaScript: classes, `async`, `Map`, `Date`, `JSON`, `Math`, regular expressions,
`toLocaleTimeString`, `toLocaleDateString` and `Intl` for dates and numbers, `setTimeout`, `setInterval`,
`console.log` (seen only by whoever builds the app).

There is **no** `window`, `document`, `fetch`, `XMLHttpRequest`, `localStorage`, `alert`, `require`,
`import`, `process`, files or network. An app reaches the outside only through `g`.

## Limits

| | |
| --- | --- |
| code | 100 KB, one file |
| working time | half a second for each call of `start`, `tap`, `tick` and so on (waiting for `await g...` does not count) |
| memory | 16 MB |
| `g.save` | 64 KB in all, 100 keys |
| `g.ask` | 3 at a time, answered one after the other, 4,000 characters, 30 in ten minutes |
| `g.use`, `g.has` | 4 at a time, 120 in ten minutes, each |
| `g.listen` | one at a time, 30 seconds each |
| `g.remind` | 10 waiting, at most 30 days ahead, 120 characters. A new one within a minute of another takes its place. |
| `g.home` | one line for each app, 40 letters, 300 changes while it is open. Forgotten when CanUEven stops. |
| `setTimeout`, `setInterval` | 20 at a time, a tenth of a second or more |

An app that goes over one of them gets an error for that call. An app that hangs or keeps failing is
stopped, and the glasses say so.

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
