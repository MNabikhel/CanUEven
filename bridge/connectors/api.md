# Connectors, for the rest of CanUEven

    import { connectorsFor } from '../connectors/index.mjs';
    const connectors = connectorsFor(ctx.folder);      // paths.kept in server.mjs; always the same object

    connectors.list()                  -> [{ id, name, kind, made }]
    await connectors.tools(id)         -> [{ name, title, about, reads, on, args: [{ name, type, needed, about, choices? }] }]
    await connectors.call(id, tool, args, { by, confirm, signal, encrypted })   -> { text, data }

For a trial run or a check, connect the made-up calendar and to-do list. In a check, give it a
temporary folder, so that nobody's own list is touched:

    const connectors = connectorsFor(temporaryFolder);
    await connectors.addExample();                     // its id is "example"
    (await connectors.call('example', 'events', { days: 1 })).data.events[0]
    // { title: 'Coffee with Priya', start: 1766412000000, end: 1766413800000, allDay: false,
    //   day: '2026-12-22', time: '14:00', until: '14:30', where: 'Corner Café' }

It has `events`, `add_event`, `todos`, `add_todo` and `finish_todo`. The owner's own calendar has the
same `events`, with the same fields: an app made with one works with the other.

## call

- `by`: `{ app: <the app's id>, name: <the app's name> }`; leave it out for a question. An app that has
  not been allowed this connector and this tool must be refused **before** `call`: that yes belongs
  to the lane runtime. Bind it to `id` **and** `made`: something disconnected and connected again has
  another `made`, and is to be asked for again.
- `confirm(plan)`: needed for every tool with `reads: false`; answers `true` only for a tap on a screen
  that showed the whole plan. It is asked at every single use, never remembered. `plan` is
  `{ connector, title, tool, by, removes, lines, text }`: `lines` hold every field that will be sent, in
  full. Too long for the display: turn pages, never cut. Without `confirm` such a call is refused.
- `signal`: an AbortSignal. `encrypted`: did the request that shows the answer come over an encrypted
  connection (`ctx.encrypted`); the owner can ask for that.
- `data`: the answer as an object when the service gave one, otherwise null. `text`: the same as text.

It throws an Error with a plain sentence that may be shown, and a `code`:
`not-connected`, `sign-in` (sign in again, on the computer), `no-tool`, `off`, `bad-args`, `needs-yes`,
`said-no`, `not-encrypted`, `too-many` (30 a minute for each app), `slow`, `unreachable`, `failed`,
`stopped`, `file`.

## What not to do

- Everything in `title`, `about`, `args`, `text` and `data` is written by somebody else. Show it as text.
  Never let `text` or `data` choose a next call; put them in a prompt only as material, between
  marks, and only when the model is on this computer or `connectors.mayTell(cfg)` says yes.
- The model that builds apps may see `name`, `title`, `about` and `args`. Never `text` or `data`.
- Do not write `text` or `data` to the disk or the log.
