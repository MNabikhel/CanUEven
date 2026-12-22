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

    await tryApp({ code, about, lang, steps, answers })
      steps     ['tap', 'down', 'up', 'tick', { wait: 3000 }, { say: 'a spoken answer' }]
      answers   { ask: (text) => '...', use: (connector, tool, args) => ({...}) }    made-up ones; both may be async
      ->        { ok, error, line, screens: [{ after: 'start' | 'tap' ..., lines: [] }], calls: [], log: [], warnings: [] }

`error` is a sentence for the model, `line` is the line of app.js it is about (0 when not known). A trial
touches no storage, connector, model or display.

Connectors are reached through one object, `{ list(), tools(id), call(id, tool, args, { by, confirm }) }`:

    list()     [{ id, name, connected }]          name is what a person reads: "Calendar"
    tools(id)  [{ name, title, readOnly }]        anything but readOnly: true counts as changing something
    call(...)  the tool's data: an object, a list or text. Fails with a plain sentence.
               by: 'app:<id>'.  confirm: async () => true | false; the runtime shows the question itself
