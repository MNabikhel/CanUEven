# Faults found on 2026-12-22, for: connect-more

Each was repeated by a second person. Versions: 6844e10; look first whether it is still so. A repair comes with a check that fails before it.

## connectors-1 (hurts): "Sign in again" can never work for a service that names its sign-in only in its refusal

Steps: Connect a service that needs a sign-in and gives the place of its sign-in document only in the WWW-Authenticate header (the MCP standard allows that instead of the well-known address). Sign in once: works. Later the refresh key is refused, or CanUEven was restarted, or nothing is wrong at all. Press "Sign in again".

Happens: signInAgain fails every time with "This address does not offer a sign-in that CanUEven can use." The state stays 'sign-in', so the only way out is to disconnect and connect anew, which loses the switches and what apps were allowed. Adding the same address anew starts the sign-in normally.

Should: Signing in again should find the same sign-in server as the first time.

Proof: Seen with fakeService({signIn:true, twist:{noResource:true, challenge: resource_metadata=<another port>}}). First sign-in 'done'; signInAgain: ERR no-sign-in both while running and after a restart with both keys revoked; addService on the same address: 'sign-in'. Cause: the challenge is kept only in memory in o.again, and only when an error carries one. An error from renew() carries none.

Proposed: connectors/index.mjs:272: when o.again has no resource_metadata, get the challenge before signIn, for example by one serviceClient(c.secret.address) request without a key (its 401 carries e.challenge). Or keep the resource_metadata address in auth.server at the first sign-in (findSignIn, connectors/signin.mjs:45) and start challenge from it.

Second person: Repeated with the fake service: signInAgain failed with no-sign-in both while running and after a restart with the keys revoked, while adding the same address anew gave 'sign-in'. bridge/connectors/index.mjs:272: when o.again has no resource_metadata, ask once without a key: const seen = await serviceClient(c.secret.address).tools().then(() => null, (e) => e.challenge), and use seen ?? o.again. Better than storing the address, because it also helps services that are connected already. Tried: both cases give 'sign-in', and the connector checks showed no fault from it.

Files: bridge/connectors/index.mjs, bridge/connectors/signin.mjs

## connectors-2 (hurts): Stop during a sign-in says "Nothing is connected", and the service is connected all the same

Steps: Connect a service with a sign-in, allow it in the browser, and press Stop in CanUEven while it is swapping the code and reading the tools (state 'connecting'; seconds with a slow service).

Happens: The flow is forgotten, but the work goes on and the service ends up in the list with its keys saved. The screen has just said "The sign-in was stopped. Nothing is connected."

Should: After Stop nothing is connected, and keys already received are given back.

Proof: Seen with fakeService: stopFlow() called while flow().state === 'connecting'; 400 ms later list() held the service. The sentence is in panel/connect.js:166; I read it there and did not click through the screen.

Proposed: connectors/index.mjs:284: set f.stopped = true whatever the state. connectors/index.mjs:144: after what(auth) resolves, if f.stopped and this was a new connection, call api.remove(r.id), which also gives the keys back. For signInAgain, check f.stopped before the change is saved.

Second person: Repeated with fakeService: stopFlow() while the state was 'connecting'; 500 ms later list() held the service. The sentence "Nothing is connected." is in panel/connect.js:166. Better to stop before anything is saved than to remove it afterwards. connectors/index.mjs: stopFlow sets f.stopped = true in every state; signIn calls what(auth, () => f.stopped); add(c, stopped) checks it just before store.change, gives the keys back with giveBack(fresh.secret.address, fresh.secret.auth) and throws 'The sign-in was stopped.' Tried for a new connection: the list stays empty. In signInAgain check stopped() before change(id, ...) and give the new keys back there too (not tried). For that case the sentence "Nothing is connected" is also wrong, since the old connection stays.

Files: bridge/connectors/index.mjs, bridge/panel/connect.js

## connectors-3 (hurts): "Add call the bank tomorrow to my to-do list" is added without a due day

Steps: With one to-do list connected (tried with the sample one) say "add call the bank tomorrow to my to-do list", tap yes, then ask "what is due tomorrow".

Happens: The to-do is saved as text "Call the bank tomorrow" with due ''. It is missing from "what is due tomorrow", and read on another day the text is wrong. The same happens in Chinese (明天给银行打电话). "In Sample, add call the bank tomorrow" does go to the model, which can fill in the due field.

Should: Both ways of saying it should treat a day alike: it belongs in the due field, as the comment in easyTodo() says.

Proof: Seen. Offer: "text: Call the bank tomorrow". Stored: {text:'Call the bank tomorrow', due:''}. "What is due tomorrow" listed only the oat milk and the train.

Proposed: features/connect.mjs:191 (todoRequest) sets task without the check for a day that easyTodo() has. Share that check (with ZH_WHEN for Chinese) and leave task out when a day is in it, so run() goes on to serviceAnswer. Or take a day at the start or end out in code with daysOf() and send it as due, which also works without a model.

Second person: Seen with the sample list: the offer has only 'text: Call the bank tomorrow' and no due line, the same in Chinese, while 'in Sample, add ...' got 'due: 2026-12-23' from a pretend model. I did not tap yes; the arguments kept for the tap hold only text (features/connect.mjs:488). Do it in code, not by passing it to the model. serviceAnswer() (features/connect.mjs:377) refuses when a cloud model is used and the tick for it is not set, so leaving `task` out would break adding for those people, which works today. In todoRequest() (line 191), and best in easyTodo() too: when the text begins or ends with one single day (WHEN or ZH_WHEN, and daysOf() gives days === 1), cut it off and send it as `due` (YYYY-MM-DD, today when `from` is empty) with add_todo at line 488. A day in the middle ('prepare the Monday meeting notes') and 'this week' stay in the text. Not tried.

Files: bridge/features/connect.mjs

## connectors-4 (hurts): A public Google calendar (holidays, a club) cannot be connected

Steps: Paste https://calendar.google.com/calendar/ical/en.uk%23holiday%40group.v.calendar.google.com/public/basic.ics

Happens: Refused before anything is asked: "That is the public address, which works only for a calendar everyone may see. Copy the one below it...". This calendar is one everyone may see, and somebody who only subscribes to it is not its owner, so has no secret address to copy.

Should: A public calendar is read. The hint about the secret address should come only when Google does not give the calendar.

Proof: Seen: calendarAddress() throws for that address. Not tried against Google itself. test/connectors-web.test.mjs:236 expects the refusal for a personal ...gmail.com/public/basic.ics, so that check changes too.

Proposed: connectors/calendar.mjs:16: remove the refusal, and in check() give this hint when the address ends in /public/basic.ics and the answer was 401, 403, 404 or 410. Smallest version: let addresses of @group.v.calendar.google.com and @group.calendar.google.com through.

Second person: Repeated: calendarAddress() throws 'That is the public address...' for the UK holidays address before anything is asked. Google itself was not asked. bridge/connectors/calendar.mjs:16: drop the refusal. In check(), when the error code is 'sign-in' (401, 403, 404, 410) and the address ends in /public/basic.ics, give the 'Secret address in iCal format' sentence instead of 'has no calendar at this address'. That helps the owner of a private calendar just as well. Change the check at test/connectors-web.test.mjs:236 to match.

Files: bridge/connectors/calendar.mjs, bridge/test/connectors-web.test.mjs

## connectors-5 (hurts): Calendars with thousands of entries in a named time zone stop the program at every question, and big ones fail

Steps: Read a calendar whose single events carry DTSTART;TZID=Europe/Berlin, and ask for one week. Ask twice.

Happens: On this machine every question blocks the whole program for about 0.2 s at 3,000 events, 0.4-0.5 s at 8,000 and 1.3 s at 30,000, the second time too. At 36,000 (4.8 MB, far below the 25 MB and 60,000 allowed) every question fails: "This calendar is too complicated to read in time." The limit is a time, so a slower computer meets it with fewer events (reasoned, not measured). The same number of events in UTC takes 1 to 14 ms.

Should: Events years away should cost almost nothing.

Proof: Seen, with readCalendar(...).events(now, now + 7 days). offsetAt() (formatToParts) runs several times for the start and end of every event at every question.

Proposed: connectors/ics.mjs, in events() right after `if (e.gone) continue;`: for an event without rule or extra, compare the wall clock first and skip it when it is more than two days outside: const w0 = wall(e.start.t), w1 = e.end ? wall(e.end.t) : w0 + (e.lasts ?? DAY); if (w0 > to + 2 * DAY || Math.max(w0, w1) < from - 2 * DAY) continue; Tried in my copy: 30,000 events in 8 to 12 ms, and the 4,000 generated repeat rules gave the same results as before.

Second person: Repeated with Europe/Berlin: 3,000 events took 100-126 ms and 30,000 took 1.2-1.5 s at every question, the second time too; UTC took 1-21 ms. At 36,000 I measured 1.2-1.4 s, just under the 1.5 s limit, so the refusal itself was not seen here. The code makes it certain on a slower or busier computer. bridge/connectors/ics.mjs, after `if (e.gone) continue;`, the proposed wall-clock check for events without rule or extra dates. Tried: 30,000 and 36,000 events in 6-18 ms. In one full run on the busy machine the timed check 'a calendar made to keep the computer busy' failed; alone it passed twice with the fix and twice without, so it looks like load. Run it again after the change.

Files: bridge/connectors/ics.mjs

## connectors-6 (hurts): A calendar server that hangs makes every question wait 40 seconds, though a copy is there

Steps: Connect a calendar, let six minutes pass, then have its server accept connections without answering. Ask about the calendar twice.

Happens: Both questions take 40.0 s and then answer from the copy that was there all along.

Should: With a copy at hand a question waits a few seconds at most, then uses the copy while the reading goes on in the background.

Proof: Seen with a stand-in that hangs and the clock moved on 6 minutes: "answered after 40.0 s 1 event(s)", twice.

Proposed: connectors/calendar.mjs, calendar(): when held exists and is younger than KEEP_MS, race `mine` against a timer of about 4 s that answers held.calendar. load() carries on, and asking already keeps it to one at a time.

Second person: Repeated with a calendar server that hangs and the clock 6 minutes on: 40.0 s for each of two questions, both answered from the copy. connectors/calendar.mjs, calendar(): when held is younger than KEEP_MS, add a promise to the race that resolves to held after 4 s (timer unref'd). Tried: 4.0 s both times. A second question while the reading is still under way waits 4 s again; it could answer from the copy at once.

Files: bridge/connectors/calendar.mjs

## connectors-7 (small): A service that answers 400 to an ended session stays broken until CanUEven restarts

Steps: Connect a service of the older standard. It restarts and forgets its sessions, and answers 400 "Bad Request: No valid session ID provided" instead of the 404 the standard asks for. Use it again.

Happens: Every use fails with "... said no: Bad Request: No valid session ID provided". Loading its tools afresh fails as well. Nothing on the way back begins a new session.

Should: Begin again once, as with 404.

Proof: Seen with fakeService({era:'old'}) behind a proxy that turns its 404 for an unknown session into that 400: two calls and tools({fresh:true}) all failed. That real servers answer like this is from memory (it is the wording of the standard's own example servers) and was not checked here.

Proposed: connectors/service.mjs:128: also begin again, once, when r.status === 400, a session is held and the error message matches /session/i. Such a refusal comes before anything is done, so nothing happens twice. Also let tools({fresh:true}) set way = null.

Second person: Seen with the older-standard stand-in behind a proxy that answers 400 'No valid session ID provided': two calls and tools({fresh:true}) all failed, and nothing began a new session. Whether real services answer this way was not checked. Tried and enough: bridge/connectors/service.mjs, request(): `if (!modern && session && !again && (r.status === 404 || (r.status === 400 && /session/i.test(r.answer?.error?.message ?? '')))) { way = null; continue; }`. Both calls and the fresh tools then worked. Setting way = null in tools({fresh:true}) is not needed.

Files: bridge/connectors/service.mjs

## connectors-8 (small): Todoist's shared "todos" stays off for good when its tool only fits later

Steps: Connect Todoist while find-tasks lacks a field the shared name needs (here limit), so "todos" is not offered. Later the tool has it. An app asks for todos; the owner also switches find-tasks on again.

Happens: The app gets '"Read the to-do list" is switched off for Todoist, under Connectors on the computer.' There it cannot be switched on: GET connect-tools leaves shared names out, and the tool behind it is already on. Only disconnecting and connecting anew helps.

Should: A shared name follows the switch of the tool behind it.

Proof: Seen with a stand-in driver: todos is {on:false, isNew:true, via:'find-tasks'} while find-tasks is on; setTool(id,'find-tasks',true) changes nothing.

Proposed: connectors/index.mjs:100, isOn: for a tool with via, ask whether the tool behind it is known and on: const n = tool.via ?? tool.name; return Object.hasOwn(c.seen, n) && !c.off.includes(n) && !c.off.includes(tool.name). The yes before a change is still decided by the annotations, which are copied from the tool behind it.

Second person: Repeated with a stand-in driver: when find-tasks gets 'limit' later, todos is on:false and isNew while find-tasks is on; switching find-tasks on again changes nothing, and the call says it is switched off. GET connect-tools filters out tools with via, so the screen cannot help. It is rare: it needs a changed tool or a newly added shared name. bridge/connectors/index.mjs:100, isOn: Object.hasOwn(c.seen, tool.via ?? tool.name) && !c.off.includes(tool.name) && !(tool.via && c.off.includes(tool.via)). Tried: todos is on at once, and connect.test.mjs passes (24 of 24). In readsNow use c.seen[tool.via ?? tool.name] too, so that a tool that was 'changes' when it was connected still needs the yes under its shared name; in viewOf take isNew from the same name.

Files: bridge/connectors/index.mjs

## connectors-9 (small): "and 88 more" when there are 138 more

Steps: Have 150 events next month and ask "what is on my calendar next month".

Happens: The answer ends with "and 88 more". Twelve are shown, so 138 are left.

Should: The true number.

Proof: Seen. eventsFrom() asks for at most 100 and drops the `more` that the calendar answers.

Proposed: features/connect.mjs, eventsFrom(): also return more: the sum of g.more ?? 0. In calendarAnswer, line 287, add got.more when no part of the day was asked for.

Second person: Repeated: 150 events next month end with 'and 88 more'. eventsFrom asks for 100 at most and drops the `more` that the calendar answers. bridge/features/connect.mjs, eventsFrom(): also return more: good.reduce((n, g) => n + (g.more ?? 0), 0). In calendarAnswer: left = all.length - shown.length + (hours ? 0 : got.more), and show say.more(left) when left is not 0. Tried: 'and 138 more'.

Files: bridge/features/connect.mjs

## connectors-10 (small): Stopping one question also stops another that waits for the same service to begin

Steps: Right after a start (or a rename), let a question and an app use the same web service at once, and stop the question before the service has answered the first contact.

Happens: The app's call fails too, with "Stopped.", although nobody stopped it.

Should: Only the stopped one ends.

Proof: Seen: two calls, the first aborted after 1 ms; both ended with "Stopped."

Proposed: connectors/service.mjs:118: start the opening without anybody's signal (start(null), it has its own time limits) and let each caller race it against its own signal, as calendar.mjs already does with `asking`.

Second person: Repeated after a rename: two calls at once, the first aborted after 1 ms, both rejected with "Stopped." connectors/service.mjs:118: opening ??= start(null)..., add opening.catch(() => {}), and let each caller race it against its own signal (also when that is already aborted). Tried: the first ends with "Stopped.", the second is answered.

Files: bridge/connectors/service.mjs
