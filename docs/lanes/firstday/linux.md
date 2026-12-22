# Linux person: UNFINISHED (stopped by the coordinator; the lane moves to another chat)

Marks: RUN = done here for real; BRIEF = output quoted in the common brief, not mine; READ = read in the code; SUPPOSED = from general knowledge, not checked.

## 1. The numbers
Not counted, neither a) nor b). Only one real first start from nothing was begun (RUN; text with seconds at the end).

## 2. Doubts, worst first
1. bridge/start.mjs + start window | "LM Studio was not found on this computer. The app screen shows the ways to get answers." and later "Couldn't find LM Studio on this computer. Install it from lmstudio.ai and open it once. Open LM Studio, go to the Developer tab and switch the server on." | Said twice; the second sends the person to a tab, while README Step 3 says "Nothing has to be set up inside LM Studio" | BRIEF + READ | slows | Print it once. New words: "LM Studio is not on this computer yet. The app screen shows how to get it, or how to use ChatGPT or Claude with your own key."
2. README "Every day after that": "Double-click the start file" against "First start on Linux": "Many open the file in a text editor when it is double-clicked" | the person gets an editor full of code, every day | READ; which file managers do so is SUPPOSED | stops | Say there: "On Linux: right-click linux-start.sh, Run as a Program, or use the app menu entry Home offers." The program already makes a canueven.desktop on request (bridge/app/shortcut.mjs), but only once the first start worked.
3. README "If a firewall such as ufw is on, it has to let port 8787 through" | no way to see whether one is on, no command, firewalld not named | READ | stops the phone, not the computer | Give the commands: `sudo ufw status`, `sudo ufw allow 8787/tcp`; `sudo firewall-cmd --add-port=8787/tcp --permanent`, then `sudo firewall-cmd --reload`. Commands not run here; ufw is not on this computer.
4. No browser opened: the screen address is printed twice ("App screen:" in print.mjs runningText, "Open the app screen by copying this into a browser" in start.mjs), with the QR code between | which address is for what? | READ | slows | Print it once, before the QR code.
5. README on sleep names Windows and Mac, not Linux | READ | small | Add one Linux sentence.
6. Old Node.js on the PATH: "Node.js: not on this computer, fetching a private copy" is untrue for someone who has an old one (mac-start.command, get_node) | READ, not run | small | "no Node.js that is new enough on this computer, fetching...".

## 3. Faults
None repeated by me. To check (READ): openInBrowser in bridge/lib.mjs counts the browser as opened when xdg-open merely starts and DISPLAY is set. With xdg-open but no browser, the window would say "Its screen opens in your web browser" and nothing opens. The address is printed below it, so it does not stop the person.

## Other things found
- ZIP made with `git archive --format=zip HEAD`: linux-start.sh and mac-start.command are stored as 755 (RUN). This is not GitHub's own ZIP. Rights after `unzip` are at the end. Archive programs of the desktops: not tried.
- Symbolic link: linux-start.sh uses `readlink -f`, and `sh linux-start.sh` passes on to bash; both should work (READ, not run).
- Neither curl nor wget: a message of its own exists; without curl, wget is used (READ, not run).

## 4. Not reached
Closing midway and starting again; second start during the first; port 8787 taken; old Node.js; without curl; without xdg-open; browser opening; space and apostrophe in the folder name; symbolic link; `sh linux-start.sh`; Nautilus, Dolphin, Nemo (nothing searched); whether a shipped .desktop file helps; the simulator with a spoken question; the browser screens; the phone page; all counts.

## The real first start
Command: ./linux-start.sh, PORT=8806, empty HOME, this computer's Node.js hidden, in a pseudo terminal. First column: seconds.
Folder afterwards: 849M. Written in the empty HOME: nothing. Rights after unzip:
```
755 $S/p/linux/A/CanUEven-HEAD/linux-start.sh
755 $S/p/linux/A/CanUEven-HEAD/mac-start.command
644 $S/p/linux/A/CanUEven-HEAD/windows-start.bat
```
Output up to the moment before I stopped it:
```
    0.0  Checking what is already on this computer...
    0.0    Node.js:     not on this computer, fetching a private copy into this folder (about 50 MB, one time)...
    4.5    App parts:   not here yet, downloading them into this folder (one time, can take a few minutes)...
   19.1     App parts:   0 MB so far    App parts:   54 MB so far    App parts:   190 MB so far    App parts:   352 MB so far    App parts:   641 MB so far                                             App parts:   downloaded.
   19.4  LM Studio was not found on this computer. The app screen shows the ways to get answers.
   19.4  Starting the bridge and speech-to-text...
   19.6  CanUEven is running.
   19.6    App screen:     http://localhost:8806/k/<key>/panel
   19.6                    (on this computer only; it shows the QR code for the phone and the settings)
   19.6    For the phone:  http://192.0.2.2:8806/k/<key>/   [Same Wi-Fi]
   19.7  Downloading the speech model Xenova/whisper-base from huggingface.co (one time, about 77 MB)...
   19.7    Model server:   http://127.0.0.1:1234/v1: NOT READY. No AI is chosen yet. Open Home and choose where the answers come from.
   19.7    Speech-to-text: built-in (Xenova/whisper-base): being downloaded, this window says when it is ready.
   19.7    Privacy:        questions and replies are not logged or saved.
   19.7                    Keep the addresses above private: they hold the key to this bridge.
   19.7  Scan this with the Even app (Even Hub tab, then Scan QR) to put the app on the glasses.
   19.7  It is for: Same Wi-Fi: 192.0.2.2 (eth0).
   19.7      ▀▀▀▀▀▀▀ ▀▀▀▀▀▀  ▀   ▀  ▀▀ ▀▀▀ ▀▀     
   19.7  Open the app screen by copying this into a browser on this computer:
   19.7    http://localhost:8806/k/<key>/panel
   19.7  Leave this window open while you use the glasses. Close it, or press Ctrl+C, to stop.
   19.8  Couldn't find LM Studio on this computer. Install it from lmstudio.ai and open it once. Open LM Studio, go to the Developer tab and switch the server on. Or use OpenAI or Anthropic with your own key: choose it in Settings.
   19.8  The app will notice by itself when the server is on.
   22.7  Speech-to-text: ready.
```
