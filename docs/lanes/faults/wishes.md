# Faults found on 2026-12-22, for: wishes

Each was repeated by a second person. Versions: 6844e10; look first whether it is still so. A repair comes with a check that fails before it.

## builder-3 (hurts): A working app is thrown away because of a comment or a variable called window or document

Steps: Let the stand-in model answer with the ordinary counter app plus the comment /* Draws the glass near the window. */, or with .filter((window) => window.minutes > 30) for free time in a day. The model repeats its answer, since nothing in it is wrong.

Happens: The code is called broken ('The code uses window, which does not exist here'), is never run, and goes back to the model. After four paid tries: 'The model could not get this app to work.' The model cannot answer NO FAULT either, because that is believed only for an app that ran.

Should: Comments and names the code gives its own values are not the browser's window. The app is run and saved after one try.

Proof: makeMaker with the real checkApp: both versions ended 'failed' after 4 requests. The same apps were 'ready' after 1 request with the fix.

Proposed: bridge/builder/check.mjs:32: also take out block comments (add |\/\*[^]*?\*\/ to the pattern). Line 35: test 'bare' instead of 'code', and also accept the name as a parameter: name =>, or (… name …) followed by => or {. Tried in the copy; the existing check on faults that are found passes.

Second person: Repeated with the real checkApp: a block comment with 'window.' or 'window (', and .filter((window) => window.minutes > 30), both ended 'failed' after 4 requests. bridge/builder/check.mjs:32 and 35 as proposed: take out block comments, test bare instead of code, and accept the name as a parameter (name =>, or in brackets before => or {). Tried: all three versions 'ready' after 1 request. A run of builder.test.mjs was cut off by my time limit, so run it with the change.

Files: bridge/builder/check.mjs

## builder-4 (hurts): An app marked by Work IQ cannot be changed when LM Studio's model has little room and a cloud service is the usual builder

Steps: LM Studio answers questions and Anthropic builds apps. An app is marked as staying on this computer. The model in LM Studio is in memory with 4096 tokens of room, as when it was loaded there by hand. Ask for a change to that app.

Happens: The change goes to the local model, as it must, but the model is not loaded again with more room. It fails: 'The model server answered 400: The number of tokens to keep from the initial prompt is greater than the context length (4096).' Only the local model may change this app, so it cannot be changed.

Should: The same as when LM Studio is the chosen builder: the model is loaded again with more room first, then the app is changed.

Proof: Running bridge and pretend LM Studio. With a cloud builder: failed, no unload or load request. With LM Studio as builder and the same 4096: unload, load 16384, built. With the fix the marked app gave unload, load 16384, changed. The 400 for a request that is too long is the stand-in's; its wording is made up after LM Studio's.

Proposed: bridge/server.mjs:619-620: roomForBuilding looks at cfg.builder.provider (the cloud service) and returns. Give it the provider that does this job: roomForBuilding(provider) with own = provider !== cfg.provider. Pass it on in server.mjs:476 (before: (p) => roomForBuilding(p)), in server.mjs:524 (pages) and in builder/maker.mjs:151 (await before(provider)). Pages have the same fault by the code; only an app for the glasses was tried.

Second person: Repeated with a running bridge: a marked app, Anthropic as builder and a local model with 4096 tokens gave the 400, with no unload or load. With LM Studio as builder it was unloaded, loaded with 16384 and built. The wording of the 400 is the stand-in's. For pages I only read the code: same call, same fault. As proposed. server.mjs:619 roomForBuilding(provider) with own = provider !== cfg.provider; server.mjs:476 before: (p) => roomForBuilding(p); server.mjs:524 roomForBuilding(provider); builder/maker.mjs:151 before(provider). Tried: unload, load 16384, changed. The usual local builder still works.

Files: bridge/server.mjs, bridge/builder/maker.mjs

## builder-5 (small): The cost shown for an app leaves out the paid request that asked the question

Steps: Build with a cloud model that first answers QUESTION: and, after the answer, writes the app. Each of the two requests uses 100,000 tokens in and 10,000 out (60 cents each).

Happens: The app is saved with 'about 60 cents'.

Should: 'about $1.20': both requests were charged to the owner's account.

Proof: Stand-in run: with a question 'about 60 cents', the same as a build of one request. With the fix 'about $1.20'.

Proposed: bridge/builder/maker.mjs:155: keep the count on the job, const used = (job.used ??= { in: 0, out: 0 }); instead of starting at zero after the answer.

Second person: Stand-in run with two requests of 60 cents each: the app is saved with 'about 60 cents', the same as a build of one request. As reported, tried: bridge/builder/maker.mjs:155 `const used = (job.used ??= { in: 0, out: 0 });`. It then says 'about $1.20', and a build of one request still says 'about 60 cents'.

Files: bridge/builder/maker.mjs

## builder-6 (small): Undoing a rename can leave two apps with the same name

Steps: Build an app called Timer. Change it so that it is called Clock. Build another app called Timer. Undo the change to the first one.

Happens: Both apps are called 'Timer'. Builds and changes avoid this with freeName ('open Timer has to mean one app'), but undo does not. By the code, redo does not either.

Should: The one that comes back is called 'Timer 2', as after a build.

Proof: maker.names() after the undo: two entries, both { name: 'Timer' }. What the glasses then do with 'open Timer' was not tried.

Proposed: bridge/builder/maker.mjs:232 (undo) and redo below it: run the returning name through freeName(name, id) and write it to about.json without making a new version. The store needs a small rename for that.

Second person: Repeated with the real maker and store: Timer, renamed to Clock, a second Timer, undo of the first: maker.names() has two apps called 'Timer', and 'change Timer so that ...' picks one of them, the newer. bridge/glassapps/store.mjs undo(id, name = n => n): where files[1][1] is written anew anyway (it already sets stays), add name: name(old.name). In bridge/builder/maker.mjs undo call store.undo(id, (n) => freeName(n, id)). In redo use store.save(id, { ...was.about, name: freeName(was.about.name, id) }, was.code). No separate rename is needed. Not tried.

Files: bridge/builder/maker.mjs, bridge/glassapps/store.mjs

## builder-7 (small): When Claude declines to build a page for the computer, the person is told the model writes bad code

Steps: Claude builds apps. Ask for a page ('a ping pong game', POST apps). The stand-in for Anthropic answers with stop_reason 'refusal'.

Happens: 'The model's reply was not an app. Try again, or use a model that is better at writing code.'

Should: The same as for an app for the glasses: 'The model declined to build this. Say it in other words, or choose another model to build apps.'

Proof: Running bridge, same refusal for both kinds: the glasses app gave the right sentence, the page gave the wrong one.

Proposed: bridge/server.mjs, in startBuild after the first 'await write(buildMessages(...))': the result carries refused: true, which is not looked at. Throw the DECLINED sentence of builder/maker.mjs there.

Second person: Repeated on a running bridge with a stand-in for Anthropic that refuses: the glasses app gave the 'declined' sentence, the page gave 'The model's reply was not an app... better at writing code.' bridge/server.mjs, startBuild, first write(...): also take `refused` from the result and throw the DECLINED sentence when it is set (export it from builder/maker.mjs). Tried: the page then shows the right sentence. A refusal at the later correction can stay as it is, because the first version is kept.

Files: bridge/server.mjs
