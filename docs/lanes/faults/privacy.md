# Broken promises, found by lane-promises (failing checks for each come in its test/promises.test.mjs)

FIRST, for lane-repair-answers:
1. A question asked while the model on this computer was chosen goes to a cloud service, if it was still waiting its turn when the service was switched. server.mjs, answer(): the provider is read when the turn starts. Remember with the question which service was chosen when it came in; if a cloud service is chosen now and it is another one, refuse: "The settings were just changed. Ask again." Look at the same way from Work IQ to a cloud service, and at a switch while speech is being turned into text.
1b. From lane-desk (its handover, fault 1): with LOG_TEXT=1 the error of a model server can put dictated words into the log. It is lane-desk's own; look whether the same holds for ordinary questions.

For lane-repair-keeping:
2. features/speech.mjs, saveWords: a full disk leaves kept/my-words.txt.new behind, and "remove all" does not delete it (goes with keeping-2).
3. apps.mjs, makeStore write() and remove(): a full disk leaves apps/<id>.html.tmp or .json.tmp (the second holds the wish), also after the page is deleted.
4. glassapps/store.mjs, keptSize(): a damaged data.json is set aside as data.damaged.json and is then not named by "What do you know about me?".

For lane-hears:
5. features/hears.mjs does not look at `less`: a single sentence can take something away in an app without a tap, while the same sentence inside a longer order asks first.
