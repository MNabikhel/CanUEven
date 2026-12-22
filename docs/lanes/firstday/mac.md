# Mac: UNFINISHED (stopped by the coordinator, lane moves to another chat)

Person: MacBook Air, Apple silicon, macOS 15 or newer, never saw a terminal.
Marks: SEEN/RUN (here, on Linux), READ (code or a source), SUPPOSED (from memory, no source checked).
No Mac was used. Nothing in mac-start.command was run on macOS.

## 1. Numbers
a) and b): NOT MEASURED. No answer was asked for, no words or steps were counted.
Run here: linux-start.sh in a copy of `ready` (port 8805, no browser) reached "CanUEven is running" within
the 9 s I waited. That is a later start on Linux and says nothing about a Mac's first start.

Windows and questions the Mac may show before the first screen (no count confirmed on a Mac):
| Question | Basis | Can it go away without a paid Apple account? |
| --- | --- | --- |
| Safari: allow downloads from github.com? | supposed | No, it is Safari's |
| "Not Opened": Apple could not verify the file | READ: forum posts, one about a Setup.command | No honest way found for a file downloaded in a browser |
| System Settings, Open Anyway, then a second warning with Open | READ: support.apple.com/en-us/102445 | No. Control-click no longer works from macOS 15 (READ: search result, mjtsai.com 2024-07-05) |
| Mac password at that point | README says so; Apple's page does not mention it | unknown |
| Terminal wants the Downloads folder | READ: Downloads, Desktop and Documents are protected, and Terminal's permission counts (eclecticlight.co 2025-02-24, 2025-11-08). That a double-clicked .command triggers it: supposed | Probably, by keeping the folder outside those three |
| Firewall: incoming connections for node | READ: firewall is off by default (Intego, TechTarget; not Apple itself) | Usually not shown |
| Local Network | READ: Apple TN3179. Tools run from Terminal and their children are allowed automatically; accepting incoming TCP needs no permission | Not expected in the browser way. Electron window: not looked at |

## 2. Doubts, worst first
1. README.md "First start on a Mac": the refusal and Open Anyway. The person sees a malware warning first and
   the help is folded away under the table. READ. Stops. Cure: other words, placed before the double-click:
   "The first time, your Mac will refuse. That is expected: press Done, then ..." The step itself stays.
2. README Step 1 says "for example in Documents", and mac-start.command, why() code 23, says "move the CanUEven
   folder to Documents". Documents is protected like Downloads (READ), so moving there may only change the
   question. README's own Mac notes say "your home folder". With iCloud Drive holding Documents, about 850 MB of
   parts could be synced (supposed). Slows. Cure: say "your home folder" for the Mac in both places.
3. Shortcut: it goes to ~/Applications (READ: app/shortcut.mjs places(), panel/shortcut.js:6 "Put CanUEven in
   Applications"). The person looks in the Applications folder of Finder's sidebar, which is another one
   (supposed). Slows. Cure: after making it, say to press Command-Space and type CanUEven (not tried).
4. Sleep: README "Every day after that" sends a MacBook owner to Battery, Options. That setting covers only the
   power adapter, and a closed lid sleeps anyway (supposed). The glasses then get no answers. Whether the code
   already keeps the computer awake: NOT CHECKED. Idea: macOS' own `caffeinate -i` while CanUEven runs, as a
   choice; a company computer keeps its setting.
5. stop() says "Press Return to close this window." Terminal normally keeps the window with "[Process completed]"
   (supposed: default profile). Small. Cure on a Mac: "Press Return, then close this window."
6. Closing the start window: Terminal asks about terminating running processes (supposed). README and the window
   do not mention it (README read only to about line 420). Small.
7. When no LM Studio is found, the start window says "go to the Developer tab and switch the server on" (RUN);
   README Step 3 says nothing has to be set up inside LM Studio. Contradiction. Slows.

## 3. Faults
None confirmed. To check on a real Mac: the shortcut is an app whose program is a bash script. Developers report
that macOS asks for Rosetta for such apps (READ: developer.apple.com/forums/thread/745221 and 719496, from a
search summary). shortcut.mjs sets LSArchitecturePriority against that; no source found on whether it is enough.

mac-start.command, read, looks right: an Intel Node.js on an Apple chip is refused and a private arm64 copy
fetched (apple_chip, node_ok); an Intel Mac gets the x64 copy; checksum before use. In git both start files
have mode 100755.

## 4. Not reached
- Steps, words, seconds, answers; the screens (no browser opened, no screenshot), LM Studio stand-in, simulator.
- pretend-computer.mjs changes only memory and free disk space, not the system, so it cannot show Mac screens.
  They need `platform: 'darwin'` given to the page, as server.test.mjs:369 does.
- Whether GitHub's real ZIP and Archive Utility keep the right to execute; the unpacked folder's name.
- bash 3.2: neither run nor checked against a source. Quarantine on unpacked files, node and the parts: no source.
- Whether npm or a part can bring up Apple's "command line developer tools" window.
- LM Studio's own first-open questions; changes in macOS 26 and 27
  (unread: eclecticlight.co/2026/08/11/how-can-you-run-code-that-hasnt-been-notarised/).
- My last batch of searches and commands on these points was refused before it ran.
