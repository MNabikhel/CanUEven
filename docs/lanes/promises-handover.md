# Handover: lane-promises (2026-12-22)

Branch claude/lane-promises. The job was stopped part way, on request, so that a new chat can go on. The table
docs/lanes/promises.md that the job ends with is NOT written.

## Done

- **The watching helper for every team**: bridge/test/fixtures/watch.mjs (how to use it stands at its head), with
  watch-hook.mjs and marks.mjs. Proved by breaking the bridge three ways: a question printed, a question written to a
  file and deleted again, a connection to an outside name. Tried on Linux with Node 20.17, 22 and 26.
- **Checks** in bridge/test, all in the "test" line of package.json. Each file was run once by itself on Linux with
  Node 22, and nothing failed but the checks marked todo, which stand for faults that are still there:
  promises.test.mjs (the helper itself; questions, answers, sound), promises-reach, promises-leaves, promises-kept,
  promises-services (Work IQ and connected services), promises-apps.
- **What was broken on purpose, and which check noticed**: docs/lanes/promises-work/*-results*.txt; the breaks
  themselves are beside them.

## Faults found

Numbers 1 to 9 were sent to the main chat with their repairs; 10 was not. No repair is in this branch. "Seen by a
helper" means that the lead has not repeated it.

| | What | Where | Who saw it | Check (todo) |
| --- | --- | --- | --- | --- |
| 1 | A question that waits its turn goes to the cloud service chosen meanwhile | server.mjs, answer() | a helper; the lead read the code | promises-leaves |
| 2 | Full disk: my-words.txt.new stays, also after "remove all" | features/speech.mjs, saveWords | a helper | promises-kept |
| 3 | Full disk: apps/<id>.html.tmp or .json.tmp (which holds the wish) stays after deleting the page | apps.mjs, makeStore | a helper | promises-kept |
| 4 | "What do you know about me?" does not name data.damaged.json | glassapps/store.mjs, keptSize | a helper | promises-kept |
| 5 | With "Hears better" on, onnxruntime-node 1.30.0 collects reports for Microsoft and tries to send them | server.mjs, betterSpeech() | the lead, with the real bridge and model | NONE YET |
| 6 | With LOG_TEXT=1: a Work IQ question and answer are printed if Work IQ is switched off while the answer is written | server.mjs, log() | a helper | promises-services |
| 7 | A change is sent although the service changed the tool after "Do this?" | connectors/index.mjs, call() | a helper | promises-services |
| 8 | A key that a service repeats in a tool's description is shown, and given to a model | connectors/index.mjs, viewOf | a helper | promises-services |
| 9 | Disconnect leaves what an app kept, if its yes was taken back before | glassapps/runner.mjs, sourceGone | a helper | promises-apps |
| 10 | "No other website may call it": a page of another website that knows the key can send a question and reach the do/ addresses; it cannot read the answer, and the computer's own screens refuse it | server.mjs | a helper, by the todo check; the lead has not looked at it | promises-reach |

About 5. Measured on Linux without a network, so nothing left. The library wrote ~/.cache/Microsoft/DeveloperTools/
.onnxruntime/deviceid and onnxruntime.db, read /etc/machine-id, and tried 18 times to look up a name. In the waiting
reports stood the system's and the library's version, the kind of processor and run counts; they were not decoded
completely, and no spoken words were seen. Not known: the address it sends to, whether it arrives, Windows, Mac.
The standard model (Whisper) does not do it: the transformers library switches it off. Repair tried with the real
model: process.env.ORT_DISABLE_TELEMETRY = '1'; before the import in betterSpeech(); then no file and no look-up.
TRAP: this cloud computer sets ORT_DISABLE_TELEMETRY=1 itself. Take it out of the environment (env -u) or the fault
cannot be seen. The helper cannot see it either: the library is not JavaScript. A check could start the bridge without
the variable, with a stand-in for onnxruntime-node that says whether it is set when the library is loaded.

Repairs 6 to 8, as tried in a throwaway copy: promises-work/services-repairs-tried.patch (the npm test was not run on it).

Seen again with the real Electron 45.7.0 and no network: the window asks redirector.gvt1.com for a spelling dictionary
(promises-1, lane-repair-keeping has it). No other outside name was in its network log. The start screen was seen, not
Home: the window did not load the bridge's page in that sandbox (ERR_INTERNET_DISCONNECTED), so Home is not covered.

## Half done

- **mic** (microphone, sound, pictures): no check file yet. 11 existing check files were run unbroken and the breaks were written down
  (mic-breaks-1.json, mic-breaks-2.json, run by mic-run.py.txt). Of the first set only the first few have a result
  (mic-results-part.txt); the rest was cut off.
- **reach, leaves, kept**: checks written and largely proved. Lines with "passed" in the results are breaks that the
  check named there did not notice: look whether another one on the same break did, or write one.
- **services, apps**: checks written, but no list of the breaks was saved. Take them as not proved until each has been seen to fail.
- None of the helpers handed in a report: rows for the table and proposed words for security.md are missing.

## Left, in this order

1. A check for fault 5, and look at fault 10.
2. Finish mic; prove services and apps; go through the "passed" lines.
3. The lead's own part, not begun but for the two measurements above: start files, downloads, updates, the shortcut,
   what is written outside the project folder, "no internet connections by itself" at a whole start (start.mjs).
4. When a repair arrives from its lane, take the todo off its check.
5. Words to propose for docs/security.md and README.md. Known so far: README.md says that Settings can replace a key,
   not remove it, but it can (keeping-11). If fault 5 is not repaired, "Downloads" and "What is written outside the
   project folder" are wrong.
6. Maybe one file promises.test.mjs out of the six; the job asked for one "best".
7. Merge claude/peaceful-gates-7kx47g, npm test, then docs/lanes/promises.md with the table, and a message to the main chat.

## Not run

The full npm test with these files; anything on Windows or a Mac; the new promises-* files on Node 20.17 and 26; the
branch with the newest claude/peaceful-gates-7kx47g merged in.

## Agreements

- From the job: push only to claude/lane-promises; no pull request, version change or CHANGELOG; no real keys or
  accounts; repair only files that nobody owns on the board, otherwise a failing check and a message; docs/security.md
  and README.md belong to the main chat; no attacks on the locked box; commit messages end with the two lines it gives.
- Not to be forbidden by a check: one question may look in several services (lane-assistant); a text may wait in
  memory until it is copied (lane-desk).
- From the main chat's last message: the owner decided that all agents run on Sonnet 5.6.
