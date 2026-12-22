# Faults found on 2026-12-22, for: computer-later

Each was repeated by a second person. Versions: 6844e10; look first whether it is still so. A repair comes with a check that fails before it.

## computer-1 (hurts): Connectors: after a change, the two privacy ticks go back to the old state on screen while the computer has the new one

Steps: Connect the made-up calendar and open Connectors. (a) Tick 'Show it only over an encrypted connection', then press Rename on the connected row. (b) With OpenAI chosen in Settings, untick 'Let OpenAI read what my services answer', then press Rename or 'What it can do'.

Happens: (a) The encrypted tick disappears although the setting is on. (b) The tick for OpenAI comes back although permission was taken away; the same happens the other way round. Somebody who believes the screen and clicks to correct it changes nothing, or thinks a privacy choice did not hold.

Should: Both ticks always show what the computer has saved.

Proof: x/t4.mjs: 'after Rename pressed: shown false real true'. x/t10.mjs: 'cloud tick shown false real OpenAI of OpenAI', and after taking it back 'taken back: shown true real' (empty means not allowed). The change handlers do not update 'all', and draw() then writes the old all.encryptedOnly and all.cloudOk into the boxes.

Proposed: bridge/panel/connect.js lines 226-227: when act() succeeds, update the copy: all.encryptedOnly = safe.checked, and all.cloudOk = cloud.checked ? all.cloud : ''. Otherwise turn the tick back as now.

Second person: Repeated in a real browser: after Rename the encrypted tick was shown off while the setting was on. The OpenAI tick was shown off while allowed, and shown on after permission had been taken away. panel/connect.js:226-227: after act() succeeds set all.encryptedOnly = safe.checked, and all.cloudOk = cloud.checked ? all.cloud : ''. Tried: all three cases then show what is saved.

Files: bridge/panel/connect.js

## computer-2 (hurts): Settings: saving in a window that was open earlier silently undoes what another window saved

Steps: Open Settings in two windows, A and B. In B tick 'Let the model think' and set the language to English, then Save. In A, without reloading, fill in only the address for away from this Wi-Fi, then Save. Second case: OpenAI is in use and both windows are open. B switches to LM Studio and saves. A ticks one other box and saves.

Happens: First case: A says 'Saved. In use from the next question.' and B's two changes are gone. Second case: A says 'Tick the box to confirm that questions may be sent to OpenAI.' but that box is not on the page. Leaving Settings and coming back does not help, because the page keeps its unsaved change; only a reload does.

Should: A should notice that the settings changed since it loaded them, and say so as it already does when two saves overlap. It should not put old values back or ask for a box that is not there.

Proof: x/t5.mjs: after B 'true en'; after A saved only the address, 'false en,zh https://a.example.ts.net'. x/t7.mjs: 'A Tick the box to confirm that questions may be sent to OpenAI. ok row visible false', and the same again after leaving and returning. The form sends every field, and the 409 guard in applySettings only covers saves that overlap in time.

Proposed: Give the settings a save counter: return it from settingsNow() (bridge/server.mjs line 1270), send it along in the submit handler (bridge/panel.js line 1070), and answer 409 in applySettingsNow (bridge/server.mjs line 1196) when it is older. panel.js then runs the existing showOtherSave(). Do not raise the counter for saves of the build model or for removing a key, so that a page does not block itself.

Second person: Seen in a real browser with two windows. First case: B saved think on and language en, then A saved only the address, and the settings were think off and 'en,zh' again. Second case: A was told to tick the OpenAI box, which was not visible, also after leaving Settings and coming back. Rather than a counter, send a mark made from the saved values the form sends (a short hash of those fields of settingsView, without keys and the build model). It needs nothing kept, survives a restart, and removing a key or choosing the build model does not change it. Return it from settingsNow(), send it in the submit handler (panel.js), and answer 409 in applySettingsNow() when it is there and differs; a request without it is accepted as now. Also needed: the keep() ways out of showOtherSave() leave the page with the old mark, so 'save again' would be refused for ever. Take over the new mark there. Not tried.

Files: bridge/panel.js, bridge/server.mjs

## computer-3 (hurts): A double click on Delete at a set of flash cards, or on 'Remove all' at My words, deletes at once without a real question

Steps: My things, My flash cards: open a set and double-click Delete. My things, My words with two or more words: double-click 'Remove all'. (Two clicks 120 ms apart.)

Happens: The whole set, with its practice dates, is gone; all words are gone. The confirmation is the same button in the same place, so the second click of a double click answers it.

Should: A double click should leave everything in place, as it does for papers, kept things, talks and apps.

Proof: x/t2.mjs: one set and two words before; after one double click on each 'cards 0' and 'words 0'. The same double click on the other lists deleted nothing (x/t1.mjs).

Proposed: bridge/panel/cards.js line 40 and bridge/panel/speech.js line 44: ignore a yes that comes within about 600 ms of the question (remember the time of the first press). Or show separate 'Delete' and 'Keep it' buttons as in the other lists.

Second person: Repeated in a real browser against my copy: one double click on Delete left 0 sets, one on 'Remove all' left 0 words. Simpler than a clock: ignore the second click of a double click by its count. bridge/panel/cards.js, deleting(): async (e) => { if (e?.detail > 1) return; ... } and bridge/panel/speech.js: all.onclick = (e) => { if (e.detail > 1) return; ... }. Tried: after the double click the set and both words are still there. The browser starts counting again after its double-click time, so a deliberate second press works, and the keyboard (detail 0) is not affected.

Files: bridge/panel/cards.js, bridge/panel/speech.js

## computer-4 (hurts): 'Send to glasses' says the text is open on the phone page when no phone was ever connected

Steps: Start CanUEven with no phone connected. My things, Send to glasses: type a text and press the button. 'Open on the glasses' at a talk sends in the same way.

Happens: Within a second it says 'It is open on the phone page, but no glasses are connected there.' It was the computer's own Try it box that took the text. The useful advice ('Open CanUEven in the Even app on the phone, with the phone unlocked') never appears, because the page stops watching. It therefore also never says that the text reached the glasses, if they connect later.

Should: It should go on waiting, and after a few seconds say to open CanUEven in the Even app on the phone.

Proof: x/t2.mjs: that sentence is shown while /pc says phoneSeenAt 0. The computer's own page sent 'do/stage-got {"glasses":false}', and #lens on Try it held the text.

Proposed: bridge/panel/look.js line 114: do not report from this screen, for example post: (name, body) => (name === 'stage-got' ? Promise.resolve({}) : post(`do/${name}`, body)). The text may still be shown on Try it.

Second person: Repeated: phoneSeenAt was 0, the computer's own page posted stage-got with glasses:false, and Send said 'It is open on the phone page, but no glasses are connected there.' One correction: that sentence goes on to say that it opens on the glasses if they connect within ten minutes. bridge/panel/look.js:114 as proposed: post: (name, body) => (name === 'stage-got' ? Promise.resolve({}) : post(`do/${name}`, body)). Tried: 'Waiting for the glasses...' for about 6 seconds, then the advice to open CanUEven in the Even app; the text still shows on Try it.

Files: bridge/panel/look.js, bridge/features/stage.mjs

## computer-5 (hurts): Talks: a double click on Save stores the talk twice

Steps: My things, Talks: write a new talk and double-click Save.

Happens: Two talks with the same name and text are in the list.

Should: One talk.

Proof: x/t9.mjs: four new talks each saved with a double click gave eight talks (Mine3, Mine3, Mine2, Mine2, ...), 8 requests. Save is not switched off while the first save is on its way, and the second still has no id. 'Save cards' does switch itself off and made one set.

Proposed: bridge/panel/stage.js line 88: at the start of save(), return false when a save is already under way, and clear that mark in a finally.

Second person: Repeated in a browser: two talks, each saved with a double click, became four (4 requests). panel/stage.js:88: a `saving` mark; save() returns false while it is set and clears it in finally. Tried: 2 talks, 2 requests.

Files: bridge/panel/stage.js

## computer-6 (small): When CanUEven stops during a question, the black box says only 'network error'

Steps: Try it: ask a question and close CanUEven while the answer is being written, or while the box still says 'Thinking...'.

Happens: The box shows the browser's own words, 'network error'.

Should: The same sentence as everywhere else: CanUEven has stopped, double-click the start file again and leave its window open.

Proof: x/t4.mjs: 'CUT lens: network error' in the middle of an answer. x/t9.mjs: 'stopped while thinking: network error'. Only the fetch in ask() is caught, not the reading of the answer.

Proposed: bridge/panel.js line 512: catch a failure of reader.read() and throw the 'CanUEven has stopped...' error from a few lines above.

Second person: Seen in a real browser: the box showed 'network error' both when CanUEven was stopped in the middle of an answer and when it was stopped while still thinking. As reported, tried: bridge/panel.js in ask(), `await reader.read().catch(() => { throw new Error(<the same 'CanUEven has stopped...' sentence>); })`. Both cases then show that sentence. Put the sentence in one constant.

Files: bridge/panel.js

## computer-7 (small): A build that was under way when CanUEven was restarted: the screen goes on promising the app

Steps: Apps: build a game for this computer. While it is being built, stop CanUEven and start it again, and leave the page open.

Happens: The note 'The model is building it. It opens here when it is done.' stays, above 'Nothing has been built yet.' Nothing is being built and the wish is gone. An app for the glasses disappears from the list in the same way, without a word.

Should: The page says that the build stopped when CanUEven was closed, and puts the wish back in the field.

Proof: x/t6.mjs, nine seconds after the restart: note 'The model is building it...', empty list, 'Nothing has been built yet.' x/t4.mjs for the glasses app: note and list both empty. Neither refresh does anything when the watched app is in no list at all.

Proposed: bridge/panel.js after line 678: if 'now' is undefined and the app was in the list before, clear 'watching', put the request back in an empty #app-want and show one sentence. Do the same in bridge/panel/builder.js at line 210, when neither the job nor the app is found.

Second person: Repeated: after a restart during the build the page shows 'The model is building it. It opens here when it is done.' above 'Nothing has been built yet.', and the wish field is empty. An app for the glasses vanishes with an empty note and an empty field. bridge/panel.js refreshApps: when watching is set, now is undefined and was existed, clear watching, put was.request into #app-want if that is empty, and show one sentence that the build stopped because CanUEven was closed. The same in bridge/panel/builder.js refresh() when neither job nor app is found, keeping the last seen job for its request. Deleting or stopping by the person must clear watching first, so it does not trigger there. Not tried.

Files: bridge/panel.js, bridge/panel/builder.js

## computer-8 (small): What you asked it to keep: changing something that was deleted elsewhere loses the new words, and the list stops updating

Steps: My things: press Change at a kept thing and type. Meanwhile it is deleted in another place, such as a second window. Press Save. Afterwards something new is kept from the glasses; leave My things and come back.

Happens: It says 'That one is not there any more.' and the field with the typed words is gone. From then on the list is not loaded again when the screen is opened, so newly kept things are missing until some other button there is used or the page is reloaded.

Should: The typed words go into 'Write something to keep', and the list is fresh each time the screen opens.

Proof: x/t9.mjs: after coming back twice the list shows only 'one', while the computer has 'kept later by the glasses' and 'one'. After the failed save 'editing' keeps the id of a row that no longer exists, and shown() loads only when nothing is being edited.

Proposed: bridge/panel/kept.js line 72: if kept.items no longer has item.id, leave 'editing' empty and put the draft in the box for new things when that is empty.

Second person: Repeated: after the failed save the typed words were gone, and after coming back twice the list showed only 'one' while the computer had two. `editing` keeps the id of the deleted row, and shown() loads only when nothing is being edited. bridge/panel/kept.js, save() (about line 72), after the failed act: if (kept && !kept.items.some((i) => i.id === item.id)) { leave editing empty; if the box for new things is empty put the draft there; draw(); focus that box; return; }. The `kept &&` matters: after a failed load kept is null, and then the row must stay in editing. Tried without that guard: the list is fresh again on coming back. That the draft lands in the box was not looked at.

Files: bridge/panel/kept.js

## computer-9 (small): A double click on the yes for 'Put it away' or 'Delete' at a glasses app ends with a red error although it worked

Steps: Apps, an app for the glasses: press 'Put away' (or Delete at one of your own), then double-click the confirming button.

Happens: The app is put away, but the message is 'That app is not here any more.' as an error, instead of 'is put away. It can be brought back below the list.'

Should: The message that it worked.

Proof: x/t3.mjs, with 'Put away' and clicks 30 ms apart: two requests 'pc/own-apps-delete' for two-hour-plan, and the note 'That app is not here any more.' Delete at an app of one's own uses the same button code; that one was not tried.

Proposed: bridge/panel/builder.js line 130: in the press handler return at once when asking !== id. The first press already empties 'asking'.

Second person: Repeated in a browser with a double click on Put it away: two own-apps-delete requests and the note "That app is not here any more." The app had been put away. Delete uses the same handler; I did not click that one. panel/builder.js:130: begin the handler with if (asking !== id) return;. Tried: one request and the message that it is put away.

Files: bridge/panel/builder.js

## computer-10 (small): My papers: a new name being typed is lost when a file being added is finished

Steps: My things, My papers: add a file (or several). While they are being read, press Rename at another paper and type the new name.

Happens: As soon as a file is done, the field shows the old name again and the keyboard is no longer in it, so further typing goes nowhere.

Should: The typed name and the keyboard stay in the field.

Proof: x/t8.mjs: 'My long new name' typed at paper B, then a text file added: the field held 'B' and the focus was on BODY. draw() rebuilds all rows and always starts the field with p.name.

Proposed: bridge/panel/papers.js line 134: keep the typed words in a variable (as kept.js does with 'draft'), use it as the field's value, and focus the field again after a redraw if it had the keyboard.

Second person: Seen in a real browser: after 'My long new name' was typed at paper B and a text file was added, the field held 'B' and the focus was on BODY. As reported: bridge/panel/papers.js, in draw(): keep the typed words in a variable (set on input, cleared when a rename starts, is saved or cancelled), use it as the field's value, and when the field had the keyboard before the redraw, focus it again with the cursor where it was, without select(), or the next key would replace the name. Not tried.

Files: bridge/panel/papers.js
