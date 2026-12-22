# back: the return after three weeks (UNFINISHED, stopped on request)

Marks: run = done here, read = from the code or README, supposed = not checked.
Only one start (section 5) was run. No browser, phone page, second copy or simulator was opened.

## 1. Numbers (read, not measured)
- README "Every day after that": 281 words.
- a) Daily, to the first answer on the computer: about 5 steps (start file or shortcut, Try it, click the field, type, Ask).
- b) Daily, to the first answer on the glasses: about 10 steps: start file; unlock phone; open Even app; Even Hub; Scan QR; aim at the code; glasses on; tap; speak; tap. Two devices besides the computer.
- The return: not counted. Extra steps depend on the case below. Seconds, screen words, decisions: not counted.

## 2. Doubts, worst first
1. The code must be scanned every day, and after every phone lock. README "Every day after that" says the app stops when the phone locks. (read) Slows, daily. The cause named there is Even's developer mode, so CanUEven's key is not the reason: key (.bridge-token) and port are kept between starts. Whether the Even app can reopen an earlier address: not known.
2. A new Wi-Fi address makes the old code or page useless. lib.mjs phoneTargets() puts the number address in the code. (read) The computer's own name (my-pc.local) is refused: hostAllowed(), server.mjs WRONG_HOST. Cure to examine: also accept exactly this computer's own .local name and offer it. It touches the guard against web pages reaching the bridge, so it needs a security look; that phones and the Even app resolve .local is supposed.
3. Second, empty copy: Home asks "The CanUEven shortcut points to another folder. Point it to this one?" (panel/shortcut.js MOVED; shortcut.mjs state 'elsewhere'). (read) The same words serve a moved folder and a second download; a yes would send the shortcut to the copy without settings. Slows. Cure: when the old folder still exists, say so and name both folders. Proposed: "The shortcut starts another CanUEven, in {folder}. Your settings may be there. Start this one from now on instead?"
4. Computer off, asleep or at another address: a page already open says "Can't reach the computer. Is the app running there, is it awake, and is the phone on the same Wi-Fi?" (app.html:232). (read) It does not mention a changed address or scanning again. Proposed addition: "If it is, scan the code on Home again." An old page opened anew can only get the browser's own error, as CanUEven serves it. (supposed)
5. Old key, for example the second copy on the same port: a freshly opened old link gets only the plain text "not found" (server.mjs notFound). An open page has "This code is old..." and Home says "A phone came with an old code. Scan the code on this screen." (read) Proposed: answer a wrong key with that sentence.
6. Forgotten folder: the shortcut is only offered on Home once the computer is ready; without one, the person must search. (read) Small once made.

## 3. Faults
None confirmed. To try: with the first copy running, the second writes PORT=8788 (or the next free one) into its own settings and keeps it after the first is closed (launch.mjs). (read; the start window announces it)

## 4. Other things read
- The old browser tab says "CanUEven has stopped" and that it notices by itself when it is back; each start also opens the screen again, so probably two tabs (supposed).
- CanUEven never looks for a new version by itself (README, a promise). Update: Settings, Check, Download, close, start again.
- README tells the person to change the sleep setting. Whether the program could hold sleep off was not looked into.
- test/real-start.mjs read up to the update step only; not run.

## Not reached
Address change, sleep, moved folder, two copies on one port, deleted model or updated LM Studio, update, old tab, phone page, glasses: none run. windows-start.bat and mac-start.command were opened, but not checked line by line against those systems.

## 5. The one start (run)
Finished install in a private network of its own, made-up lms and model server, a stand-in for the browser opener. Times are not reliable. Start window (key removed):
```
Checking what is already on this computer...
  Node.js:     already here (v22.24.0), nothing to download
  App parts:   already here, nothing to download
LM Studio's server isn't running. Asking LM Studio to start it...
Starting the bridge and speech-to-text...

CanUEven is running. Its screen opens in your web browser.
Leave this window open: closing it stops CanUEven.
No screen? Copy this address into a browser on this computer:
  http://localhost:8787/k/<key>/panel
Keep that address to yourself: it holds the key to CanUEven.

  Model server:   http://127.0.0.1:1234/v1: LM Studio is starting its server. This can take a minute, and there is nothing to press: the app notices by itself when it is on.

LM Studio's server is running.
Getting LM Studio to load the model. This can take a minute...
The model is loaded.

```
