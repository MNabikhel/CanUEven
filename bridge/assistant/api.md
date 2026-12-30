# The assistant: ask once, and the right apps, tools and services do it

For whoever builds on it (the glasses, the chat on the computer, the screen Settings) and whoever adds something it can use.

**One idea: everything it can use is a phrase with gaps** (`I [just] (watered|fed) {text}`), in the shape of the field `hears`
(`glassapps/api.md`). An app says it in about.json, our own tools in `own.mjs`, a service gets our words for it in `services.mjs`. There is no second list.

## The rules it keeps

1. What will be looked at and changed is settled from **the person's words alone**, before anything is read. Nothing found adds a step.
2. The model picks **once**, from our short menu, and sees nothing that was found. If a second question puts findings into words, it has no tools.
3. Changes in own apps are held back and written together, after a last look whether the person stopped. They can be taken back for ten minutes.
4. A change in a service, sending, spending and taking something away each need **their own tap** ("Do this?"). They come out as `next`.
5. Switched off under "What the assistant may use": not looked in, not named to a model, not changed, also not by way of an app that works with it.
   That holds for all that is said or typed, a direct order too (`features/off.mjs`: the one sentence that says so).
   A timer that runs can still be stopped, and what a person opens by hand is not the assistant.
6. The assistant gives a cloud model no app content and no app names. The one way there is the switch of `sight.mjs` and a tap. It gets content of services after `cloudOk`. Notes and papers go only to a model on this
   very computer. An app that heard Work IQ is never named to a model elsewhere. While Work IQ is on, connected services take no part, and nothing is looked for everywhere: "what do we know about X" is a question for Work IQ.
7. An app whose code a model wrote gets words only when the person names it in that sentence, or when it is on the display. Never because a phrase fits.
8. Nothing found enters the conversation, and the sentences stay out of the log.

## Using it: `index.mjs`

| Call | Answers |
| --- | --- |
| `await planEarly(text, ctx)` | a plan, or `null`. Only for several orders in one sentence, when each is surely understood. No model. Ask before the features for one order |
| `await planWide(text, ctx)` | a plan for "what do I have about ...", or `null`. Looks everywhere at once. Ask before the notes |
| `await planLate(text, ctx)` | a plan, or `null` for an ordinary question. Ask when no feature wants the sentence. May ask the model once (twice when its reply cannot be read) |
| `await run(plan, ctx)` | `{ reply, tool, lines, next }` |
| `await undo(id, ctx)` | `{ ok }`. Twice is once. `false`: too late, or an app kept something else since. With `again: true`: it could not be saved just now, asking once more takes back the rest |
| `seen(id)` | the result was shown. Until then the same words again within two minutes get the first result, and nothing is done twice |
| `forget(why)` | the conversation is forgotten |

`ctx` is that of a feature (`features/index.mjs`). `plan()` has no lasting effect. `reply` is all of it as text.
`lines`: `[{ from, text, no?, done?, answer? }]`, `from` the app or service (`''`: CanUEven itself), `no: true` when that part was not done, `done: true` when it changed something,
`answer: true` when it is the AI's answer to a question said together with the orders. `run` never sets it: `server.mjs` adds that line. It stays on the card after "Up: take back", but not after "undo" by voice.
The features are in `features/assistant.mjs`: `several` stands early, the other last. A chat that asks `featureFor` has both already.

`tool` is the result card, or the one tool itself when nothing else is to be shown:

    { kind: 'did', id, lines, also: [tool], next: [tool], open: tool | null, undo }

- `also`: timers and lists the page starts **quietly**. `next`: questions that need a tap (`kind: 'connect'` or `'kept'`), shown one after another
  after the lines. `open`: an app or tool to open last. `undo`: something here can be taken back.
- `{ kind: 'did', do: 'undone', id }`: it was taken back by voice; the page takes back what `also` started. `late: true`: the computer's part could not be taken back; the card says what the page took back. `do: 'again'`: not all of it could be saved; the card stays for another try.
- The page says with a question what is on the display: `about()` answers `{ kind: 'did', id }`.
- Addresses: `POST do/did-undo { id }` answers `{ ok }`, `POST do/did-seen { id }`.

## "What the assistant may use": `allowed.mjs`

Only on this computer (`pc`): `GET pc/assistant-may`, and `POST pc/assistant-may` with `{ id, on }`. Both answer the list:

    { damaged, rows: [{ id: 'app:promises', kind: 'own' | 'service' | 'app', name, zh, on }] }

For the screen: one switch a row, in this order. Heading "What the assistant may use", under it "All of it is on. Switch off what it should leave alone."
With a cloud service chosen the answer also has `cloud` (its name) and `appsSeen`, and `POST` takes `{ appsSeen, company }`: the one switch
of `sight.mjs`, off until pressed. With it on, a sentence that would go to the model and names one app is answered with `{ reply, sight: { ticket } }`
(and the tool `sight`), and nothing is sent; `POST do/sight-send { ticket, send }` (the chat on the computer: `chat/send`) is the tap.
Only what is off is kept (`kept/assistant.json`), so a new app or service starts on. When that file cannot be read (`damaged`), nothing may be used until one switch is set.
Anyone else who uses apps or services for a question asks `mayUse(ctx.folder)(id)`.

## Adding something

- **An app:** `hears` and `said` (`glassapps/api.md`). Nothing else.
- **A tool of ours:** a rule in `own.mjs` (the feature that understands it), and phrases with the sentence that this feature takes.
- **A service:** nothing. Its own words about itself never stand on the menu; it is meant when the person names it, or when a question looks everywhere.

A way to do a part is `{ of: { id, kind, name, zh }, looks, about?, opens?, prepare?(), go() }`. `prepare` may ask the model about the person's words; `go` looks,
or tries a change without effect, and answers `null` (not mine) or `{ reply?, material?, shown?, tool?, next?, commit?, undo?, less? }`.
`material` is raw and goes to a model only, `shown` is the same for a person; `less: true` takes something away and waits for a tap, in every app.
Also on a way: `ms` its own time limit (ours 90 s, others 20 s), `all` the services of one part that names several, `tells()` may the model that answers read what this service says.
