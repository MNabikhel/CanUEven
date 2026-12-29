# Ordinary troubles, walked

Scripts that live through a trouble and print what the glasses and the computer page say, with the second it came.
Not part of `npm test`: they judge nothing, a person reads them. Stand-ins only (LM Studio, ChatGPT, Claude, the Even
app, a "Wi-Fi" that can be cut); no real glasses, phone or AI. Needs `cd bridge && npm ci` and Playwright's Chromium.
Run from the top folder; `REPO=/another/copy` tries another copy. The pictures' folder is printed; it is removed at the end
unless `lab({ out: 'folder' })` names one.

| Script | Trouble |
|---|---|
| `node test/walk-trouble/lm-studio-off.mjs` | LM Studio is quit, a question is typed on the computer, LM Studio comes back |
| `node test/walk-trouble/restart-then-scan.mjs restart 12` | a list on the glasses, CanUEven closed and opened, the code scanned 12 s later (`control 12`: without the restart) |
| `node test/walk-trouble/computer-out-of-reach.mjs drop` | a question to a computer that sleeps: packets vanish (`host`: "no route to host"). Needs root and `iptables`; its rules are for its own port only and are taken out at the end |
| `node test/walk-trouble/update-download-fails.mjs` | the download of a new version fails, then works |

`kit.mjs` is the room they live in: `lab()` starts the program with a new data folder. `g.model.mode`, `.on()`, `.off()`,
`.firstMs`, `.loaded`, `.loadMs`: how the AI behaves. `g.line.cut()`, `.heal()`: the Wi-Fi. `g.stop()`, `g.start()`,
`g.sleepComputer(ms, minutes)`. `g.computer()` and `g.phone()` open the two pages; `ph.scan()`, `.say()`, `.type()`,
`.tap()`, `.until(/words/)`. Its line accepts connections and then says nothing, which is harder than most real gaps.
The storage of the stand-in Even app is kept for each address, the real one is one for all: scan at one address only.
