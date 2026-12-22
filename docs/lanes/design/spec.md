# The new design

The clickable page is index.html in this folder.

THE BUILT PAGE IS THE REFERENCE. F = docs/lanes/design/. Where this text and F/style.css differ on a number, F/style.css wins. For words and behaviour, clean.json ((main chat)/clean.json, plan.build) stays in force except for the changes listed under 5.

===== 1. RULES =====
1. Two edges: everything starts at the left edge of the content or one third in (two thirds in for the words beside a display). Only exception: the 288 px code, which stands at the right edge.
2. No cards, no dividing lines, no shadows, no gradients, no pills, no emoji. Distance separates. A filled ground is allowed for: a button, a care notice, the glasses' display.
3. Blue (--next) means "do this next" and nothing else. At most one blue button in view. A field's button is grey until there are words in the field, then blue. When all is well there is no blue. On the phone Talk (or Tap) is the blue one.
4. Black (#000) is only the glasses' display. Green is only what the glasses show.
5. Four sizes, two weights (400, 600). Nothing under 14 px.
6. Good news in one line; a fault in one title, one sentence, one button.
7. An unknown word is explained the first time: a key is "a long password for programs, from your account there".

===== 2. TOKENS =====
Written twice, as today: in :root and in @media (prefers-color-scheme: dark). Do not use light-dark(): the phone page may open in an older browser.

LIGHT / DARK
--paper #ffffff / #191b1d
--ink #16181a / #eceeef
--soft #5a6065 / #a3aaaf
--edge #80878c / #737b81 (borders only, 3 to 1)
--fill #eceeef / #2a2e31
--fill-over #dfe2e4 / #363b3f
--next #1d3fd0 / #4164f5
--next-over #1631ab / #3556e0
--on-next #ffffff in both
--stop #b3261e / #ff9e92
--lens #4df08c on #000 in both
Lowest measured text contrast 4.8 (white on --next, dark). look.test.mjs must measure: ink and soft on paper and fill, ink on fill-over, on-next on next and next-over, stop on paper, lens on black; edge on paper at 3.

FONT, nothing loaded
--font: -apple-system, BlinkMacSystemFont, "Segoe UI Variable Text", "Segoe UI", system-ui, "PingFang SC", "Microsoft YaHei", sans-serif
--display: the same with "Segoe UI Variable Display"; for 20 px and up.
No font file earns its place.
SIZE/LINE: 48/56, -.03em, weight 400, margin-left -.05em (screen title; 36/44 up to 800 px wide). 20/28, -.01em (lead, h2, text in fields, first steps, sentences on the phone). 16/24 (everything). 14/20 (notes, second lines). Text on the display: 20/30 on the computer, 26/36 on the phone. Chinese: no letter spacing.

SPACE: 4 8 12 16 20 24 32 40 56 64. Sections 56 apart (40 narrow). Title to first content: 56, or 32 when a field or display follows.
FRAME: grid clamp(200px, 21vw, 420px) + minmax(0, 960px), gap 40, window margin 40 (24 up to 800 px). Content columns: three with 24 between; --third = (100% - 48px) / 3.
HEIGHTS: button 44; field 56; select 48; menu row 40 (48 narrow); closed line 48 (52 narrow); service row 60; phone: Talk 72, others 52.
RADIUS: 8 buttons and small pictures; 12 fields, selects, display, care notice, code on dark; 16 Talk; 4 focus on text.
SIGNS: inline SVG 20 x 20, line 1.5, round ends: down, back, menu, mic. No others.
MARK: 16 x 16, line 2, flat ends, "M2 2v6a6 6 0 0 0 12 0V2M5 7h6" (a U filled to a level line), shown at 18 px; F/mark.svg is the tab icon.
FOCUS: 2 px ink outline, 4 px away (2 on buttons, -2 inside the menu). Fields: border turns ink plus 1 px inset ink. Never blue.
MOTION: 120 ms colour; 220 ms cubic-bezier(.2,0,0,1) for the menu pointer, chevrons and a fade of what just arrived; waiting ring one turn a second. With prefers-reduced-motion all off, the ring becomes a still dotted ring.
BREAK: 800 px, one column.
forced-colors: 1 px border on buttons, care, display.

===== 3. COMPONENTS (class names from F/style.css) =====
- .rail: mark and name; six words; at the bottom where questions go, then the other language as one word (中文 / English). Rest: soft. Hover: ink. Current: ink, 600, aria-current, and a 24 x 2 px line at the window's edge that slides there. "Settings: not saved" replaces "Settings" while a change waits. A rung timer: the word "new" in ink after "Try it". Bottom line: "Private, on this computer" (soft), hidden until an AI is chosen; with a cloud service "Questions go to OpenAI" (ink), and in a narrow window that line stays in view under the name with the menu closed. Work IQ on: "Work IQ is on. Its answers pass through the Even app." Keep the facts of privacyOf(); only shorten. Narrow: name and a menu button (44 px, aria-expanded) that opens the list in the page.
- .btn: --fill, 600. Hover --fill-over. Pressed 1 px down. .next: blue. Not yet possible: aria-disabled="true", soft words, stays focusable; pressing it moves to what is missing.
- .text: underlined with an --edge line, 5 px below; hover: line in its own colour.
- .field: one frame, the input, its button inside at the right with 6 px around. States: rest, hover (ink border), focus, filled (button blue), wrong (stop border, and the note below says what to do in --stop, tied with aria-describedby, focus in the field). Empty and pressed: focus goes into the field.
- .pick select: same frame, own chevron.
- .option: radio 20 px (chosen: 6 px ink ring) or checkbox (chosen: ink with a tick in paper); name 16, note 14 soft.
- .tabs: words, the chosen one 600 with a 2 px ink line; aria-pressed.
- Closed line (details/summary): name at the left edge, how it stands on the second edge, chevron right; content opens on the second edge. One open at a time per group (name="..."). Short form (.short): name and chevron only.
- .care: --fill ground, radius 12, padding 16 20 12, 16 px text, the tick inside it. For the cloud, Work IQ, notes and speech licence notices. Replaces the yellow and blue tints.
- .said: sentences as buttons in real quotation marks, no lines, 44 px each; hover underlined.
- .card: the picture is the button with the name in it ("Try Time Plan on this computer"); below one 14 px line. "Example" / "示例" at the right of the name for pictures that show a person, an appointment or a to-do. Hover: picture 15 % brighter.
- .lens: 2 to 1, black, radius 12; painted pictures get 4 % inner margin, small ones 2.5 %.
- .job: ring, "Building: ..." 600 with a soft second line, Stop at the right.
- .save: sticky at the bottom of Settings on paper; the message left, Undo and Save right.
- A question in place ("Put Focus Tree away? What it has kept is deleted.") replaces the link that asked; focus goes to "Keep it".

===== 4. SCREENS =====
HOME is one thing at a time. The state decides the title; nothing is said twice.
a. No AI yet (#home-choose): "Choose your AI" / "You can change this later in Settings." Two rows: "This computer" with blue "Download LM Studio"; "Claude or ChatGPT" with the key field. After a key: its cloud notice, tick and "Use Claude" appear under the field, as today. The unopened, cannot-run and Linux variants of today's #where-from take the place of the first row's text. When the key field holds something, its button is blue and the other turns grey.
b. Loading (#home-loading): "Almost ready".
c. First day (#home-first): "Connect your glasses" / "This computer is ready. Three steps are left."; three steps at 20 px, code 288 px, "Keep this code to yourself...", and "It does not connect", which holds the hub sign-in, the firewall note, the VPN note and "scan with the phone's camera first". The choice of way (#way-row) stands under the steps only when there is more than one way.
d. Phone there, glasses not (#home-glasses): "Put your glasses on". e. Glasses there, no question (#home-question): "Ask your first question". Both show what the glasses show, and the link to the code. When setupSteps() reports what is stuck, its sentence is the lead in ink.
f. Works (#home-daily): "Ready"; build field; three pictures; "Everything works" (opens to four plain facts) and "Show the code for the phone" (opens below and scrolls into view).
g. Phone gone (#home-away): "Ready for the glasses" and the code.
h. No connections accepted (#home-blocked). No network and Work IQ without a safe way: the same shape with their own texts from today.
i. A fault (#error): title says what, lead what it means, one blue button, one soft alternative, "Everything else works" closed. Same shape for "no model" (button: get the recommended one, link: a smaller one) and a failed download.
j. Stopped (#stopped): title, sentence with the right file name, ring. On other screens one line above the title.
The shortcut offer: on Home in state f one line above "Everything works", "Start CanUEven from the desktop" with Put it there / No thanks, until answered; in Settings a closed line.

TRY IT (#try): display on two thirds with the field under it; six sentences on the last third; below "More to say" and "Try it by voice" as closed lines. A press asks at once and nothing scrolls on a wide window. While waiting, "Thinking" in the display. An open tool or app puts the four touch buttons under the field. Its lead stays one line.

APPS (#apps): field; "Built on this computer. Want better apps?"; six pictures; "Show all 19"; the calendar line only while something is missing. Ideas appear under the field only while it is used and empty; choosing one fills it. "I want it on this computer instead" appears once there are words. Own apps come first, under "Made by you", when there are any. States #apps-building, #apps-ready, #apps-hard, #apps-better.
AN OPEN APP (#app-open): a screen of its own with "Apps" as the way back, the display, Tap / Swipe up / Swipe down / Double tap, what it does and how to say it, "Make it my own", "Put away" (own apps: "Change", "Delete"; after a fault "Have it repaired" as the blue button). Keys while the display has the focus: Enter, arrows, Escape; Escape closes. "Make it my own" opens the field under the touches; then Changing with Stop; then Changed with Undo and Change it again.

MY THINGS (#things): Send to glasses, then five closed lines with name, sentence, and a number or Off.
CONNECTORS (#connectors, #connectors-done): what is connected stands on top; else the calendar with four words to choose from, steps and field; then four services and "Show all 8", each opening in its place to a blue Connect; "Who sees it" as a closed line with the encryption tick.
SETTINGS (#settings): three open parts (answers, hearing, updates), then closed lines Work IQ, Thinking, Away from this Wi-Fi, A window of its own, Start more easily. A cloud choice opens key and full notice; the bar says "To save, add your key and tick the box." and Save stays grey until both are there. "Hears better" shows its licence and sound notice as soon as it is ticked, before saving.

THE PHONE (#phone...): display on top at full width, the middle scrolls, the buttons stay at the thumb. Rest: four sentences, More to say, The touchpad, the other language; Talk, Type, Picture. Listening: "Tap to send". After an answer: Tell me more, Shorter, Explain it simply, In Mandarin, That's not what I said, New conversation, as plain words in the middle. An open tool or app: Tap (blue), Swipe up, Swipe down, Double tap. In an ordinary browser there is no microphone of the glasses: the field takes the place of Talk (#phone-browser), and the way on to the Even app (today's #next) stands first in the middle. The cloud notice of today (#cloud) stays, as the first line of the middle.

THE GLASSES (#sheet, pics/sheet-dark.png; numbers in (main chat)/design/lens/lens.js, compositions in final-tools/data.mjs)
- Columns 16 (left edge of everything), 64, 128, 232, right edge 560. Text boxes x 16, width 552.
- Sizes 96, 60, 36, 24, 20, and 120 for the timer only. Widths 3 (outlines) and 8 (progress).
- Light 15 (now), 4 (support), 1 (empty part, never words).
- One large ring (centre 108,138, radius 88) for focus, next meeting, meeting, plan. One bar for comparing.
- TIMER: "Timer" and the clock on the top line; digits 120 bold at x 11, y 108; bar 8 wide at y 184 for what is left; name at 16,222 (24, bright), "up at 9:46" right at 560,222 (24, quiet). No ring: it is read at a glance and cannot be taken for a meeting. Shown with 1:04:59.
- TIME'S UP: full ring with the bell (88), blinking as a whole; "Time's up" 36, name 24.
- The touch line is dim, except on the very first screen until the first question is answered: there it is the instruction.
- The clock stands top right only on screens that stay open.

===== 5. DIFFERENT FROM clean.json, ON PURPOSE =====
- build[2] A, B: no list beside the code; the state is the title. The facts of the list live in "Everything works" and in the fault screens. No build field before the glasses work.
- build[2] C: no green tick; "Connect your calendar or to-do list" is not on Home (it is on Apps).
- build[2] G: six sentences beside the display, all groups behind one "More to say". The row of touches goes from Try it: the open app has buttons for them.
- build[4] A: no "..." on cards; its two entries stand on the app's own screen. The calendar sign on cards goes; the line below the list says it.
- build[4] B: changing happens on the app's own screen, so a card never moves.
- build[4] D: ideas only while the field is used.
- build[5] A: "Hears better" and "Send by itself" under Hearing; Hears better's long text only after the tick. build[5] B: four services, then "Show all 8". build[5] C: rows open as closed lines instead of having a button each.
- build[6] A: as written, with the ring size above; the running timer has the bar.
Later, only with the owner's yes: the next thing in the day as Home's title; a row on Home with what is on the glasses now and a Close button.

# The glasses

Take the number set of "One lens" in full, with these decisions. Drawn, not running: seen only as pictures in Chromium, with the brightness curve copied from earlier simulator pictures; not run in the simulator and never seen on real glasses.

NUMBERS
- Left edge 16 for everything, words after a small mark 64, beside a small ring 128, beside the large ring 232, right edge 560. Text boxes x 16, width 552.
- Sizes: 96 the clock on the first screen, 60 the number in a ring (36 if longer than 5 characters), 36 the one main line, 24 supporting words, 20 units and heads. 120 only for the running timer.
- Light: 15 what counts now, 4 supporting words, 1 the empty part of a ring or bar (never words). To be tried in the simulator first; fall back to 5 and 2.
- Line widths: 3 for outlines and icons, 8 with round ends for progress.
- Small ring centre 60,88 radius 40. Large ring centre 108,138 radius 88. Touch line at y 256, one line. Nothing painted below y 250.

DECISIONS AFTER THE JUDGEMENTS
1. Timer: digits stay 120 high. No ring; a bar at y 184 shows what is left, the name and the end time stand under it. This keeps it readable at a glance and tells it apart from focus and meetings. An hour (1:04:59) fits.
2. The large ring means time left in focus, next meeting, a running meeting and the time plan; the unit under the number says which (min, min to go, min left).
3. Time's up: the full ring with the bell, blinking as a whole.
4. The touch line is bright on the very first screen until the first question is answered, and dim everywhere else.
5. The clock stands at the top right only on screens that stay open.
6. No frames, dots, letter circles, ticks on dials or filled buttons. "3/9" after the title says which one of several.
7. The answer stays plain text and only moves to the same left edge.
8. The six work apps are redrawn (the new pictures already stand in the design for the computer). The playful apps keep their pictures and take the edges, sizes and steps of light.

See docs/lanes/design/pics/sheet-dark.png for 18 screens, (main chat)/design/lens/lens.js for the numbers and docs/lanes/design-tools/data.mjs for the compositions.
