# sales (UNFINISHED: stopped by the coordinator before the walk was done)

Person: sales, in a hurry, Windows 11, LM Studio with a model (stand-in). Port 8802, stand-in on 8902.
Marks: SEEN (screenshot looked at), RUN (measured here), READ (code or README only), SUPPOSED.

## 1. Numbers
a) and b) are NOT counted: neither the first answer on the computer nor on the glasses was reached.
What there is (RUN, once, on Linux, finished install, files probably warm, stand-in model already answering, no browser opened by the program):
- Start file to first line: 0.02 s. To "CanUEven is running": 0.5 s. To model and speech both OK: 3.5 s. "The model is loaded": 3.6 s.
- Home opened in a browser afterwards: 0.2 s. "First answer" of a second start: not measured.
- Home holds 272 words (all visible text, menu included, Linux wording of the shortcut box).
A real PC with a real model will be slower; these figures do not show by how much.

## 2. Doubts, worst first
1. The code for the phone is cut off on a laptop screen. SEEN: Home at 1366x768, the code starts near the bottom edge
   (about y=646 of 768) and its lower half is below the fold; at 1920x1080 all of it is visible. SUPPOSED: the person holds the
   phone up, nothing scans, they do not think of scrolling. Slows or stops. Cure (panel, propose): put the code above the
   three steps, or drop the app-building box below it until First steps is done.
2. The line this person needs first is not bold. SEEN: "New here? Scan the code with the phone's camera first. The page it opens
   says what to do next." is plain text, while the headline's line says "Scan the code below with the Even app to put the app on
   the glasses." and the bold words are "Even Hub" and "Scan QR". READ (README.md, Step 4): the Scan QR button only
   appears after a sign-in at hub.evenrealities.com and a restart of the Even app. SUPPOSED: they go straight to the
   Even app, find no Scan QR button, and stop. Cure (panel, propose), while the glasses were never connected:
   old "Scan the code below with the Even app to put the app on the glasses." new "First time? Scan the code with the
   phone's camera."
3. Two different "scan" orders on one screen: camera (code box) and Even app (headline, Phone row, First steps). SEEN.
   Slows. Same cure as 2, in all four places.
4. The biggest thing on Home is "What app do you want on your glasses?" with a Build it button and three pictures, above
   everything about connecting. SEEN. SUPPOSED: this reader follows pictures and buttons, and starts there. Slows.
5. The start window looks finished. READ (bridge/app/print.mjs, runningText, browser opened): it says "Leave this window open:
   closing it stops CanUEven.", unbolded among other lines. This person closes it. Home then says (READ, bridge/panel.js:160)
   "CanUEven has stopped" and "Double-click the start file again (mac-start.command on a Mac, windows-start.bat on Windows,
   linux-start.sh on Linux) and leave its window open." Slows. Cure, not worked out: name only this computer's file.
6. "Extract All" is needed first. READ (windows-start.bat, :alone): started inside the ZIP, the window says what to do, then waits
   for a key. Whether Windows really gets as far as that text from inside a ZIP: not known here.

What the waiting is for (RUN + READ): after "running", the 3 s go to the first look at model and speech; the start window with a
browser open prints only what is not ready (READ).

## 3. Faults
None confirmed.

## 4. Not reached
- Try it: first answer, double-click on "Try a question" and "Ask". A script for this and the phone page was written, never run.
- The phone page (camera), First steps after it, the Even app part.
- Even's simulator: no run at all, so nothing here about the glasses.
- Second double-click while it runs or during the first download; start window closed with Home open; start again after that.
- Laptop lid: sleep, and a new Wi-Fi address after it.
- windows-start.bat was read once, not checked line by line. Nothing was run on Windows.
- README words were not counted; docs/lanes/faults/*.md was not read, so a doubt above may be known already.
