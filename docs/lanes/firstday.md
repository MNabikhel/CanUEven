# lane-firstday: where it stands

UNFINISHED. Part 1 (the faults from the handover) is built. Parts 2 and 3 (ten people to a first answer, what to
remove, the README proposal) are not done.

## What a person can do now
- Without LM Studio the start window says so once, with no "Developer tab". "Not chosen yet" replaces "NOT READY",
  the screen's address is printed once, and on Windows the firewall question is announced before the first start.
- A computer too small for any model is offered none, and is told to use ChatGPT or Claude with a key.
- A key with a stray quote mark is refused in plain words. After a question fails for no credit, Home says so
  instead of "Ready" (until the next answered question, a settings save or a restart). Saving does not test credit.
- A second copy is told apart from a moved folder before the shortcut is pointed at it.
- On a computer set to Chinese the main lines of the start window are Chinese (bridge/app/say.mjs). No native
  speaker has read them. The lines of fetch-parts.mjs and the start files stay English.

## Waits for the owner
- A phone that scans an old code sees only "not found". A page that adds "scan the code again" was built and taken
  out: docs/security.md promises that without the key every request gets "not found". Yes or no?

## For the start files and fetch-parts.mjs (lane-instant's; its session was closed, so not sent)
1. curl exit 5 (proxy name not found) has no words of its own. "This computer is set to use a proxy that could not be
   found. On a company computer, ask IT."
2. curl code 6 and OFFLINE say "Connect to Wi-Fi" although a browser may work. Add: "If websites open in your browser,
   this network uses a proxy that CanUEven does not know. On a company computer, ask IT."
3. "Node.js: not on this computer" is untrue where an old one is there: say it is too old.
4. Mac, why() code 23 says "move the CanUEven folder to Documents"; Documents is protected. "your home folder".

## Screens (proposals, in docs/lanes/firstday-handover.md)
The list there, under "For the screens". One small change was made in panel/shortcut.js (the second-copy question).

## Checked, and not
npm test: 1688 passed, 3 skipped. test/real-start.mjs on Linux: all worked. Not tried: Windows, Mac, real keys,
real companies' "no credit" answers, a browser, the simulator, glasses.
