# Student, small old Windows laptop: UNFINISHED (stopped by the coordinator)

CanUEven was never started here, no screen was looked at, no stand-in was run. Everything is "measured" (real
downloads and folder sizes), "read" (code or README) or "supposed". a) and b) were not counted.

## 1. Numbers
Measured (Windows x64 files, fetched on Linux):
| What | Download | On disk |
| --- | --- | --- |
| Node.js 22.24.0 zip | 35.7 MB | 95 MB |
| App parts (npm --omit=dev, os win32, install scripts off) | 169 MB (npm cache) | 515 MB |
| Speech model | about 80 MB (its files on disk) | about 80 MB |
| LM Studio 0.4.32 installer | 675 MB (size the server states) | not known |

Finished folder: Linux copy 849 MB (parts 560, Node.js 204, speech 77). Windows about 700 MB (worked out). Highest
point in the first start about 0.8 GB (worked out). README's 1.5 GB is enough.

Worked out at 10 Mbit/s (1.25 MB/s, nothing lost): Node.js 0.5 min, parts 2.3 min, speech 1 min, LM Studio 9 min,
Gemma 4 E2B (4.4 GB, figure from lmstudio.mjs) 59 min. Together about 72 min, 68 of them LM Studio and the model.

12 GB free: the warning wants 4.4 + 3 = 7.4 GB free. After CanUEven and LM Studio that probably still fits
(supposed: LM Studio's unpacked size is not known).

## 2. Doubts, worst first
1. README "You need", "that can run LM Studio" | "Can mine?" No memory figure in the part I read (lines 1-760), no
   word on an older processor | read | may stop, after 72 minutes | Say the memory needed, and the way out: ChatGPT or
   Claude with a key. The program knows the memory and could say it before LM Studio is fetched.
2. README Step 2 "The first start takes a few minutes", Step 3 "(4 to 8 GB)" | expects minutes, gets over an hour;
   LM Studio's own 675 MB is not mentioned there | measured and read | slows | Words: "On a slow line (10 Mbit/s) LM
   Studio and the model take over an hour. You can leave the computer alone meanwhile."
3. "LM Studio is loading it now, which can take a minute." (panel.js:112) | the code allows 5 minutes for each try,
   with up to three tries (providers.mjs load(), contextsToTry) | read; real time on such a laptop not known | slows |
   Show the time that has passed, as the glasses do for an answer from 8 seconds on (app.html:882-885).
4. README "Same Wi-Fi" names "Office and guest Wi-Fi", not a dorm | the hotspot is there, but the student may not
   see that this is meant | read | small | "Office, guest and dorm Wi-Fi often stop ..."
5. Too little disk: "Free some space first." with the button "Download anyway (4.4 GB)" (panel.js offerWords) | does
   not say how much to free; at 8 GB memory there is no smaller model | read | small | Say the amount (7.4 GB free).

## 3. Faults (read, NOT repeated in a run)
1. 4 GB memory: a model that CanUEven itself counts as too big is offered as "A good fit for this computer's 4 GB of
   memory" (panel.js:125).
   - SUGGESTIONS gives E2B from 0 GB up. fitsMemory allows 80% of memory: 3.4 of 4.3 billion bytes, E2B is 4.4.
     It fits from about 5.1 GB up.
   - lmOffer() (server.mjs:657) checks the fit only when a too-big model is already there, not for "no model".
   - After the download lmOffer() gives null, so panel.js:104 does not count it as too big: Home would then show
     "Not loaded yet: the first question will be slow" and never say that memory is short.
   - lmstudio.test.mjs expects this offer at 2 GB ("never nothing").
   - Cure: below that limit offer no download; say why, and offer a cloud key.
   - To repeat: pretend-computer.mjs with memory 4 GB and a stand-in with LM Studio's own list, first empty, then
     with a model of 4.4e9 bytes.
2. 8 GB memory, nothing chosen: pickModel takes the FIRST listed model up to 80% of memory (6.9 billion bytes), so a
   6.3 GB E4B already in LM Studio can win over E2B. That it is slow or fails there is supposed.
3. To check: ask() has a limit of 180 seconds (providers.mjs). Whether a slow answer that is still arriving is cut
   off by it was not followed to the end.

## Read, and found in order
A full disk has words of its own at Node.js, the parts and the speech model, each with what to do (windows-start.bat
105 and 116, fetch-parts.mjs FULL, lib.mjs speechModelProblem). A failed model download names the disk as well.

## 4. Not reached
Any run: start window, screens at 1366x768, phone page, simulator, pretend-computer.mjs, full disk, slow load, slow
answer. Counting steps, words and decisions. Whether Home still offers the cloud key once LM Studio is installed but
too weak (panel.js hides "where-from" then; the rest was not followed). What Home says about a hotspot. README after
line 760 ("If something doesn't work"). LM Studio's own requirements. windows-start.bat was read, not run.
