# teacher (retired teacher, 71, Windows 11, 16 GB): UNFINISHED, stopped on request

Marks: seen = on a screen here; run = printed here; read = in the code or README only; supposed = my guess.
Nothing ran on Windows. My start used the finished install on Linux, port 8801, no LM Studio, no browser opened by the program.

## 1. Numbers
Neither a) first answer on the computer nor b) first answer on the glasses was reached, so there are no totals for steps, decisions, seconds or programs.
Words only: README lines 1-35: 347; README lines 61-215 (set up to the end of Step 3, folded parts included): 1599; Home without LM Studio: 291 (seen, 1366x768).

## 2. Doubts, worst first
1. **The start window contradicts Home about LM Studio.** Window: "Couldn't find LM Studio on this computer. Install it from lmstudio.ai and open it once. Open LM Studio, go to the Developer tab and switch the server on. Or use OpenAI or Anthropic with your own key: choose it in Settings." (run; lmstudio.mjs startOnce, printed by start.mjs step 3). Home: "Open it once." and "Come back here. This screen notices it, and says what is next." (seen). README Step 3: "Nothing has to be set up inside LM Studio" (read). A careful reader looks for a Developer tab and a server. That it also prints when the browser opened is read (start.mjs does not look at "opened" there), not run. Slows. Cure: the program does not print it when LM Studio is missing and the browser opened; else new words: "LM Studio is not on this computer yet. The CanUEven screen in your browser shows how to get it."
2. **Windows prompts are explained only in a folded part.** README "First start on Windows" is inside <details>; Step 2's open text does not mention "Windows protected your PC" or the firewall question (read). This person probably stops at the blue SmartScreen box (supposed). Could stop. Cure, README words to propose, above the folded parts: "Windows may show a blue box, Windows protected your PC. Choose More info, then Run anyway."
3. **The firewall question comes with no word in the start window.** windows-start.bat and print.mjs do not mention it (read). It names Node.js, not CanUEven. The bridge opens its port at about the time the browser opens; which appears first is not known. After Cancel, Home's folded "If it does not work" says Windows does not ask again (panel.js:431, read). Stops the phone later. Cure: print before the bridge starts, on Windows: "Windows may ask about Node.js. That is the program CanUEven runs in. Allow it for Private networks, so your phone can reach this computer."
4. **Two ways to get LM Studio on Windows.** The button "Download LM Studio for this computer" is followed by step 1 "Get it from lmstudio.ai and install it." (read: panel.js drawWaysToAnswer shows lm-direct and keeps lm-steps; here on Linux only the steps were seen). Slows. Cure, propose for step 1 when the button is there: "Press the button, then open the file it downloads and install it."
5. **Which scan first?** On one screen: "Scan the code with the Even app." (Phone row), "New here? Scan the code with the phone's camera first.", and step 2 "In the Even app ... tap Scan QR" (seen). Slows. Cure: Phone row "Not connected yet. See Connect the phone and glasses."
6. **Start window words**: "Node.js", "Starting the bridge and speech-to-text...", "Model server: http://127.0.0.1:.../v1: NOT READY." (run). NOT READY in capitals looks like a fault though nothing is wrong. That line is also meant to print with the browser open (read, print.mjs stateText). Slows. Cure: leave the model line out while no AI is chosen; "Starting the bridge and speech-to-text..." becomes "Starting CanUEven...".
7. **"Paste your API key"** is not explained; "A ChatGPT or Claude subscription is not a key." helps only partly (seen). Small: she takes the free way.
8. **Choosing a model.** With 16 GB the code offers "Download Gemma 4 E4B (6.3 GB)" and "Quicker, but makes more mistakes: Gemma 4 E2B (4.4 GB)" (read). A decision on names she does not know. Small.
9. "Choose above where the answers come from." stands twice on Home, under Model and under First steps (seen). Small.

## 3. Faults
None confirmed. Doubt 1 is the nearest: start without LM Studio and read the last lines of the start window.

## 4. Not done
- The start window's text with a browser open (needs a terminal and a stand-in browser).
- Home as Windows shows it (download button, Windows firewall note).
- LM Studio installed but not opened; LM Studio with no model, the download and loading; LM Studio with a model.
- Try it, first answer, Settings, the other screens, the second screen size, the phone page, the simulator and glasses.
- windows-start.bat was read in full, but its download and error branches were not judged for this person.
- A stand-in LM Studio script was drafted but never saved or run.
