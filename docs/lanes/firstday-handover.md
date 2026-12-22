# lane-firstday: handover (2026-12-22, about 21:10 UTC)

UNFINISHED. Stopped early on the main chat's word. No code was changed: this branch adds only this file and
the ten helpers' notes in docs/lanes/firstday/. The task itself: docs/lanes/tasks/firstday.md.

## Done
- The checks ran green on the starting commit 3afe1a6 (npm test: 1682 passed, 3 skipped, 0 failed, 4 min 53 s).
- Two real first starts on Linux from nothing (made to find no Node.js, fast data line, no browser): screen's address after 13.8 s
  and 19.6 s, speech ready after 17 s and 22.7 s. The finished folder takes 849 MB.
- One daily start with everything there and a stand-in model: running after 0.5 s, model and speech after 3.5 s.
- Ten helpers began; each worked about a minute and a half. NOBODY reached a first answer, on the computer or the glasses, so
  the numbers "before" (steps, words, decisions, seconds) do NOT exist yet. Each note marks what was run, seen, read
  or only supposed, and ends with what was not reached.

## Found, worst first (R = run or seen here, C = read in the code or README, S = supposed)
Server and start text, ours to build:
1. R: without LM Studio the start window says it twice, and the second time wrongly: "Install it ... Open LM Studio, go to
   the Developer tab and switch the server on". Home and README say nothing has to be set up inside LM Studio. Five helpers
   met it. lmstudio.mjs startOnce (result.missing) and start.mjs. Proposed: say it once: "LM Studio is not on this
   computer yet. The app screen shows how to get it, or how to use ChatGPT or Claude with your own key."
2. R: an Anthropic key without credit is accepted, and Home says "Ready for the glasses" (stand-in service). That the first
   question then fails is C. OpenAI was not tried.
3. R: a key with a curly quote at its end shows "Cannot convert argument to a ByteString..." on Home. Refuse it in
   settings.mjs (keyToTry and settingsChanges) with plain words.
4. C: a computer with 4 GB memory is offered a 4.4 GB model as "a good fit", though fitsMemory calls it too big
   (lmstudio.mjs SUGGESTIONS, server.mjs lmOffer, panel.js:125). lmstudio.test.mjs expects this offer today. Repeat it first.
5. C: "NOT READY. No AI is chosen yet" in capitals, "Starting the bridge and speech-to-text..." (print.mjs, start.mjs).
   Without a browser the screen's address is printed twice, with the code between.
6. C: nothing in the start window says that Windows will ask about Node.js (firewall), before it asks.
7. R (Linux): the start window is English for a Chinese computer. Proposed Chinese in firstday/chinese.md; no native speaker read it.
8. C: a wrong or old key on the phone page gets only "not found".
9. C: a second downloaded copy asks to "point the shortcut to this one", with the same words as a moved folder.

For lane-instant (start files, fetch-parts.mjs, parts.mjs, update.mjs). NOT SENT YET:
- curl code 5 (the proxy's name is not found; R with curl on Linux) has no words of its own, in both start files.
- code 6 and OFFLINE in fetch-parts.mjs say "Connect to Wi-Fi" although the browser may work; S: a proxy set only in Windows.
- "Node.js: not on this computer" is untrue where an old one is there.
- Mac: why() code 23 says "move the CanUEven folder to Documents"; Documents is protected like Downloads. Say "your home folder".

For the screens (panel, app.html), proposals. NOT SENT YET:
- R: Home at 1366x768 cuts the code for the phone off at the bottom; at 400% zoom it is taller than the window. Code above the steps,
  and a button that shows it alone, sized to the window.
- R: three places say who scans first, and they disagree (the phone's camera or the Even app). While no glasses were ever
  connected, say everywhere: "First time? Scan the code with the phone's camera."
- R: no other way in than the picture: a button "Copy the address for the phone", with "Send it only to yourself: it holds the key".
- C: "A ChatGPT or Claude subscription is not a key." stands last, below the field. Put it above, and say that a key is a
  separate account that is charged for each question.
- C: on Windows the download button is followed by a step that says to get LM Studio from its site.

README (main chat): Windows' blue box, the Mac's refusal and "Open Anyway" are folded away, though they come first; line 20
reads as if LM Studio were required; no memory figure; on a 10 Mbit/s line LM Studio and the smallest model take about 68
minutes (worked out from sizes). The version of at most 400 words is NOT written.

## Left, in order
1. Send the two lists above: lane-instant's to session_01QPFq2FbN9BNTEpJUo5kEdv, the screens' to the main chat.
2. Go the straight ways to a first answer and count them: Windows-like with a model, without LM Studio, cloud key, daily start;
   then the phone page and the simulator (one at a time).
3. Not begun at all: starts with a site blocked, two copies on one port, a changed address, a moved folder, a full disk, a slow
   model, a Chinese question. The lists "not reached" in firstday/*.md have the rest.
4. Repeat 4, 6, 8, 9, then build 1 to 9, each with a check that fails first. npm test; node test/real-start.mjs after a change to launch.mjs.
5. One text for IT (sites, port, Node.js), company-neutral. Whether Node.js may use the system's certificates and proxy
   settings is open: firstday/company.md says what to check first (nothing for 127.0.0.1 may go to a proxy).
6. README proposal, docs/lanes/firstday.md with numbers before and after, message to the main chat.

## Failed or not run
Nothing failed. Not run: test/real-start.mjs, the simulator, anything on Windows or a Mac, real keys or accounts.

## Agreements
- Main chat, 21:06: until lane-instant says it is done, app/fetch-parts.mjs, app/parts.mjs, update.mjs and the start files are
  its own; send wishes exactly (file, old words, new words, why). app/launch.mjs and the rest of app/* are ours; tell
  lane-instant before changing the order of a start. Real machines then: first start 8 s on a Mac, 66 s on Windows, later 1 s.
- Screens (panel*, app.html, glasses drawing) and the chat: proposals only. README.md: the main chat.
- The tick "questions leave the computer" stays. A block on a company computer is never got round.

## Good to know
- $S in the notes was this computer's scratch folder; its scripts, pictures and copies are not kept.
- For the simulator: apt-get install pulseaudio pulseaudio-utils espeak-ng xvfb libwebkit2gtk-4.1-0 (fonts-noto-cjk for Chinese).
- One finished install, copied for each helper (850 MB each), saves the downloads. pretend-computer.mjs plays memory and disk
  only; for Mac or Windows screens give the page platform, as server.test.mjs does.
- The helpers' notes are their own words, not checked again by the lead.
