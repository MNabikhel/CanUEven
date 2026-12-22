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
