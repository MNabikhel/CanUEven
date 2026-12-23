# Round 1, lane-everybody: keyboard, screen reader, big text, narrow window

Tested: claude/lane-joined **0c02a36a**, in Chromium with stand-ins, on Linux. No real screen reader,
phone, Windows contrast theme or glasses. "Announced" means text put in a live region or the
accessibility tree. Four testers; a fifth repeated what is marked "repeated: yes". 2 hurts (1 and 2). Number 4 is left out, see the end.

## 1. Captions turn the microphone off and a screen reader is not told
hurts. A blind wearer on the phone page. Commit 0c02a36a.
Steps: type "start captions", press Tap, then leave the screen (or take the glasses off).
Expected: "Microphone off" and why are announced; "listening" too when it starts.
Seen: the display says "Microphone off / You left this screen.", the live region still holds
"Captions Starting the microphone...". "The glasses were taken off." goes only to #st, which is not live.
repeated: yes

## 2. "Read it, then press the button yourself" does not say which button, or where
hurts. Keyboard or screen reader, chat box on the computer. Commit 0c02a36a.
Steps: notes on with one note; type "delete all my notes", Enter. ("disconnect my calendar" with none
connected answers the same.)
Expected: to hear what to press and where, or to be taken there.
Seen: the page changes to My things without saying so, focus stays in the chat field, the place is
marked only by a bar, Notes stays closed, and there is no button for it to be seen.
repeated: yes

## 3. At 400% zoom most of the phone page does not scroll it
annoys. Low vision. Commit 0c02a36a. Steps: phone page in a 320 x 256 window.
Expected: a swipe anywhere reaches Talk, Type and Picture.
Seen: the page is 880 px tall and they start below the window; a swipe below the display scrolls, a swipe
on the display (the top 160 of 256 px) does not move the page.
repeated: yes (first reported as "cannot be reached"; that was too strong)

## 5. Phone page: keyboard loses its place after "Shorter", "Tell me more", "New conversation"
annoys. Keyboard. Commit 0c02a36a. Focus lands on the unnamed main, with no ring.
repeated: yes

## 6. Home By with 32 px text on a phone scrolls sideways
annoys. Low vision. Commit 0c02a36a. 360 x 740: page 436 wide; "Swipe up", "Double tap" cut off.
repeated: yes

## 7. A timer rings while the phone's typing box is open: no Stop button
annoys. Commit 0c02a36a. The display says "Tap: stop"; the button is there only after "Back to the touches".
repeated: yes

## 8. "Bring back the ones you put away" drops the keyboard
annoys. Keyboard, Apps. Commit 0c02a36a. The button goes, focus is on the page; the next Tab is "Earlier".
repeated: no

## 9. A picture app's display shows no focus
annoys. Keyboard, Apps, Home By. Commit 0c02a36a. Tab to the display: the focused box is 1 x 1 and hidden.
repeated: no

## 10. Settings, ChatGPT without a key: why Save does nothing is not announced
annoys. Screen reader. Commit 0c02a36a. "To save, add your key and tick the box." is not tied to Save.
repeated: no

## 11. Phone page: "What did I miss?" announces only "MIC ON / Tap: back"
annoys. Screen reader. Commit 0c02a36a. Nothing says the lines are now on the screen.
repeated: no

## 12. Phone page: no way to drop a recording made from the phone
annoys. Commit 0c02a36a. Only "Tap to send"; "Double tap: cancel" works on the glasses only.
repeated: no

## 13. 32 px text: the chat takes much of the window, and field examples are cut
annoys. Low vision. Commit 0c02a36a. 338 of 768 px on Home; "What do yo".
repeated: no

## 14. Phone page: the first screen's three lines are cut after the first, with no sign of more
annoys. Commit 0c02a36a. 360 x 740; the black box shows 180 of 336 px and scrolls.
repeated: no

## Not repeated, so not counted
"Old glasses text is read out again after Send to glasses": the second tester heard it only while sending.

## Repairs (after the round)
1, 2, 3, 5, 6, 7, 8, 10, 11 are repaired, each with a check that failed first. 9 is not a fault: a ring is
drawn around the whole display (the second look). 14 is left: the only repair tried made the text smaller.
4, 12 and 13 are left.

## Taste
Space does nothing on a focused list on Try it. "Remove" on a failed build takes the typed wish at once.
The phone page ignores the browser's text size. Wide screens leave the right side empty.
