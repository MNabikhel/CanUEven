# Connectors, for the rest of CanUEven

    import { connectorsFor } from '../connectors/index.mjs';
    const connectors = connectorsFor(ctx.folder);      // paths.kept in server.mjs; always the same object

    connectors.list()                  -> [{ id, name, kind, made, state }]          state: 'ready' or 'sign-in'
    await connectors.tools(id)         -> [{ name, title, about, reads, on, args: [{ name, type, needed, about, choices?, fields? }] }]
    await connectors.call(id, tool, args, { by, confirm, signal, encrypted, quiet })   -> { text, data }

For a trial run or a check, connect the made-up calendar and to-do list. In a check, give it a
temporary folder, so that nobody's own list is touched:

    const connectors = connectorsFor(temporaryFolder);
    await connectors.addExample();                     // its id is "example"
    (await connectors.call('example', 'events', { days: 1 })).data.events[0]
    // { title: 'Coffee with Priya', start: 1766412000000, end: 1766413800000, allDay: false,
    //   day: '2026-12-22', time: '14:00', until: '14:30', where: 'Corner Café' }

It has `events`, `add_event`, `todos`, `add_todo` and `finish_todo`. The owner's own calendar has the
same `events`, with the same fields: an app made with one works with the other.

`fields` are the ones inside an object, or inside each thing of a list. A tool with `isNew: true` came after the
owner connected the service: it is off until the owner switches it on.

## What an app asks for

    connectors.find('calendar')        -> like list(): what can be it, the owner's own before the sample
    connectors.find('todos')           -> the same for a to-do list (the sample, and Todoist)
    connectors.find(id)                -> that one, or nothing
    const stop = connectors.onRemoved(({ id, made }) => { ... })     the owner disconnected it: what was kept of it goes

| Name | Tools |
| --- | --- |
| `calendar` | `events`: `{ from?, days?, search?, most? }`. `add_event` only in the sample: a calendar connected by its address can only be read. |
| `todos` | `todos` -> `{ todos: [{ id, text, due, done }] }`, `add_todo`: `{ text, due? }`, `finish_todo`: `{ id }` |

An app that wants `add_event` has to do without it: ask `tools(id)` first. For Todoist the three are made from
its own tools (`shared.mjs`); such a tool has `via`, the name of the one behind it. Something whose `kind` is
`example` is made up: show the word "Sample" with everything that comes from it.

## call

- `by`: `{ app: <the app's id>, name: <the app's name> }`; leave it out for a question. An app that has
  not been allowed this connector and this tool must be refused **before** `call`: that yes belongs
  to the lane runtime. Bind it to `id` **and** `made`: something disconnected and connected again has
  another `made`, and is to be asked for again.
- `confirm(plan)`: needed for every tool with `reads: false`; answers `true` only for a tap on a screen
  that showed the whole plan. It is asked at every single use, never remembered. `plan` is
  `{ mark, connector, title, tool, by, removes, lines, text }`: `lines` hold every field that will be sent, in
  full. Too long for the display: turn pages, never cut. Without `confirm` such a call is refused.
  The last line can be a warning that is no field ("for a lock, "off" means UNLOCK the door", `known.mjs`): show it too.
- To show the plan first and send it later: `connectors.plan(id, tool, args)` answers the same `plan` without
  doing anything. On the tap, `call` with `confirm: async (p) => p.mark === plan.mark`.
  Compare `mark`, not `text`: two different things can read the same, and `mark` also changes when the
  service changes what the tool is.
- `signal`: an AbortSignal. `encrypted`: did the request that shows the answer come over an encrypted
  connection (`ctx.encrypted`); the owner can ask for that.
- `quiet: true`: for a look that nobody asked for just now, such as the day on the first screen
  (`features/day.mjs`), and only after the person switched that on. Every rule above holds, but the look
  counts neither as a question nor as an app's (30 a minute of its own), and what it found is not noted
  as "what the person was last shown", which is what a change is compared with after a yes. It can only
  read: anything else is refused (`needs-yes`), also with `confirm`. A calendar then answers only what has a time
  and takes some, up to 500 events, with `readAt`, when it was read.
- `data`: the answer as an object when the service gave one, otherwise null. `text`: the same as text.
  After a change, an answer that says it was not done is an error here (`failed`). One that says it is still
  being worked on is an answer: `notDone(data)` in `known.mjs` tells `{ later: true }`.

It throws an Error with a plain sentence that may be shown, and a `code`:
`not-connected`, `sign-in` (sign in again, on the computer), `no-tool`, `off`, `bad-args`, `needs-yes`, `changed` (the thing is not as it was when it was shown: nothing was sent),
`said-no`, `not-encrypted`, `refused` (an address or an answer that was not safe to use), `too-big`, `address`, `not-calendar`, `too-many` (30 a minute for each app), `slow`, `unreachable`, `failed`,
`stopped`, `file`.

## What not to do

- Everything in `title`, `about`, `args`, `text` and `data` is written by somebody else. Show it as text.
  Never let `text` or `data` choose a next call; put them in a prompt only as material, between
  marks, and only when the model is on this computer or `connectors.mayTell(cfg)` says yes.
- The model that builds apps may see `name`, `title`, `about` and `args`. Never `text` or `data`.
- Do not write `text` or `data` to the disk or the log.
