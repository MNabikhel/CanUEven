# The second walk, on the new look (ready to start; waits for the main chat's word)

Before: merge claude/peaceful-gates-7kx47g into claude/lane-firstday (claude/lane-joined has d16899c and says
settings.mjs imports and the ends of cloud.test and lmstudio.test were joined with other lanes), npm ci,
node test/make-traditional.mjs. Then `bash docs/lanes/firstday/walk-kit.sh HEAD <empty folder>`.
Helpers: model "sonnet", effort "medium", at most 8 at a time; the simulator one at a time.

Every person: go from the start window to a first answer and to the first useful thing on the glasses. Stand-ins
only (test/standin_lmstudio.py; a stand-in for the cloud as in test/cloud.test.mjs), no real keys, no licences,
never `lms get`, stop only your own programs. Count steps, words read, decisions, seconds. Mark RUN, SEEN, READ,
SUPPOSED. Report in at most 40 lines, worst first, with exact words and how to repeat.

| Name, port | Person | What they do that the others do not |
|---|---|---|
| teacher, 8901 | retired, never used a terminal | reads every word; presses the wrong thing once and looks for the way back |
| sales, 8902 | in a hurry | skips all text; wants an answer on the glasses within minutes |
| student, 8903 | old laptop, 4 GB, little disk (test/fixtures/pretend-computer.mjs) | what is offered, and whether a way is left |
| company, 8904 | managed computer | firewall, blocked download; nothing is got round; what to tell IT |
| mac, 8905 | never saw a terminal (screens with platform darwin) | every Mac word on screen true? |
| linux, 8906 | | the screens' Linux words; two tabs at once |
| chinese, 8907 | reads only Chinese (LANG=zh_CN.UTF-8, browser zh-CN) | any English left; a Chinese question, typed and on the glasses |
| sight, 8908 | keyboard only, 400% zoom, 1366x768 | reaches every step, and the phone's code, without a mouse |
| cloud, 8909 | has ChatGPT or Claude only | key, subscription, no credit, stray quote mark |
| back, 8910 | returns after three weeks | old code on the phone, changed address, shortcut, what was kept |

Look again for what part 2 found (docs/lanes/firstday.md): "Not ready" inviting a question; a model that fails to
load; nothing said while it loads; "Home" without "on your computer"; camera or Even app.
