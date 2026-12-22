# sight: poor sight, keyboard only, large type, sometimes a screen reader (UNFINISHED, stopped early)

Marks: RUN = done in a real browser (Chromium, Linux) on my copy, port 8808, no LM Studio. READ = code or text only. SUPPOSED = not checked.

## 1. Numbers
Not counted: neither the first answer on the computer (a) nor on the glasses (b) was reached.
Partial (RUN): on the first Home screen, 17 Tab stops before focus leaves the page; the first link that helps (lmstudio.ai) is stop 10, after 9 in the menu.

## 2. Doubts, worst first
1. **The code does not fit on the screen at 400%.** Home, "Connect the phone and glasses". RUN: viewport 342x192, the code is 266 px wide (and square), so it is taller than the window and cannot be scanned whole. It starts 2358 px down a 2812 px page. At 200% (683x384) it is 268 px and fits only when scrolled exactly; it starts at 1679 of 2093 px. Bad: stops this person unless they think of zooming out (that this then works is SUPPOSED). Cure: a button "Show the code alone", which fills the window with the code, sized to the smaller side of the window; Escape goes back.
2. **No other way in than the picture, on Home.** RUN (accessibility tree): the code is one image with no address, link or copy button beside it. The start window does print the phone's address when no browser was opened, but its key is 32 random characters, hard to type. READ (runningText in bridge/app/print.mjs): when the browser opens, the window does not print it at all. Bad: stops whoever cannot aim a camera. Cure: under the code a button "Copy the address for the phone", with the words "Send it only to yourself: it holds the key to CanUEven." This opens the phone page only. Whether the Even app takes a typed address instead of Scan QR was not found out.
3. **The code cannot be reached with Tab.** RUN: Tab goes from "What can I say?" to "If it does not work", which stands after the code. Bad: slows. Cure: the button from 1, placed at the code, is a Tab stop.
4. **Which program scans first?** RUN: Home says "Scan the code with the phone's camera first", but the image is named "QR code with this computer's address, for the Even app to scan" and the Phone row says "Scan the code with the Even app." Bad: slows, more so with a screen reader. Cure, new name: "QR code for the phone: scan it with the camera first, later with the Even app". New Phone row on a first day: "Not connected yet. Scan the code with the phone's camera."
5. **The start window's code is noise to a screen reader.** RUN (output to a file, OPEN_BROWSER=0): 21 lines of blocks and spaces, before "Open the app screen by copying this". That it is read out sign by sign is SUPPOSED. READ: not printed when the browser opens. Bad: slows. Cure: print the app screen's address and the LM Studio advice first, the code last, after a line "A picture of a code follows. It is also on the app screen."
6. **Progress lines rewritten in place.** READ: bridge/app/fetch-parts.mjs:142 rewrites "... MB so far" with \r about every 2.5 s in a terminal; launch.mjs:204 does so for the window program. That a screen reader repeats or misses it is SUPPOSED. Cure: a whole new line every 30 s or so.
7. **The reason is not announced.** RUN: the live region gave "Starting..." and then "Choose where the answers come from". The sentence under it ("There are two ways...") is not in a live region. Small. Cure: include it in the announcement.
8. **Nine menu stops before the content, no skip link.** RUN. Small. Cure: a "Skip to the screen" link as the first stop.

## What was fine (RUN, first Home screen only)
Every Tab stop had a 3 px outline by computed style; none was covered. No sideways scrolling at 683x384 or 342x192. The key field has a name. Steps are read with "(not yet)".
READ: panel.html and app.html have rules for forced colours and reduced motion.

## 3. Faults
None confirmed beyond 1 above. Repeat it: Home without LM Studio, viewport 342x192, scroll to the code.

## 4. Not reached
- Home with a model, whether "ready" is announced, focus after a screen change, Try it, Apps, Connectors, Settings. A script for these was written but never ran.
- The phone page in a browser: large text, names, announcements. Only its markup was searched.
- Contrast measured, forced colours and reduced motion in a browser, dark screen, the code's white edge.
- System text size (only viewport sizes were tried). Text cut off inside boxes.
- The glasses' text size: a word search of the README, docs/glasses.md, the panel and the glasses' code showed no setting for it; not looked into further.
- The simulator, a real screen reader, Windows and Mac. windows-start.bat was not read; mac-start.command only in part.
- README read to about "Use it on the glasses"; its words were not counted.
- Screenshots were taken in $S/p/sight/shots but not looked at.
