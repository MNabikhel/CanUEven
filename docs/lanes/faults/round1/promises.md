# Round 1, lane-promises: the privacy sentences

Head tested: claude/lane-joined **941d1a52**. Stand-ins only: no real model, cloud service, Work IQ, glasses, Windows or Mac.
"Repeated" means a second helper did it again with a script of their own. The sandbox box for apps was not attacked.

## A lot

### 1. A change asked for with Work IQ on can be sent to the cloud builder
repeated: yes (security.md 359-364)
Cloud builder chosen, Work IQ on, ask for a change to your own app, the local model fails. Work IQ off. On Apps press
"Try again", or "Make it simpler" and then "Change it". The same words go to the cloud service; the job is no longer
marked. The card may still say it is not sent to a cloud service. A failed NEW app keeps its mark.

### 2. An ordinary question starts an app build instead of being answered
repeated: yes (security.md line 18, "your questions do not")
"Can you make a living writing apps?", "Can you build a career making apps?", typed or spoken. With a cloud builder, the
words cut out of the question go to it and a paid build starts. Without one, the question is still not answered.

## Somewhat

### 3. Settings says "Questions and answers never leave this computer" while Work IQ is on
repeated: yes. Settings, under "LM Studio on this computer".

### 4. The computer chat's "Does anything leave this computer?" does not mention Work IQ or Microsoft 365
repeated: yes. Fixed text in chat/help.md, English and Chinese. "Is it listening all the time" gets the same text
(seen once), which says nothing about the microphone.

### 5. "Keep this?" shows the answer only, but the question is saved with it
repeated: yes. "save that answer": kept/remembered.json holds both. My things shows the question afterwards.

### 6. With Work IQ on, the phone page drops the warning about your own speech program
repeated: yes. app.html replaces the whole privacy list by the Work IQ sentence.

### 7. "One question is one look-up" is no longer so
repeated: yes (security.md 268; docs/connect.md 85 too). "what do I know about milk" searches every connected service.
docs/lanes/board.md records the owner's decision (12-22) that it may: the words were not changed. Sentence, not code.

## Little

### 8. A phone with the key can delete a kept note it was shown, and put away an app
repeated: yes (security.md 99-101 reads as if only the computer could). Lines 416-420 and docs say it is meant. Words.

### 9. A recording stays after a hard kill, until the next start removes it
repeated: yes (security.md 54-55, "a minute at most"). Ctrl-C and closing remove it.

### 10. After a tap, "Not done: there was no yes" when the service changed its tool meanwhile
repeated: yes. Nothing is sent, as promised; the words blame the person and give no next step.

### 11. "Nothing goes to it until you tick that" is too absolute
repeated: yes (239-240). A cloud builder gets the names and descriptions of connected services without that tick.
Lines 281-371 say so openly. Words only; the name you gave the service goes too, which the table does not say.

### 12. "CanUEven saves and logs no questions" with LOG_TEXT=1
repeated: yes. The window prints them. Only somebody who edited the settings file gets there.

### 13. "Questions go only to the model on your computer", then "also looked up in Microsoft 365"
repeated: yes. "what do you hold?" with Work IQ on. Wording.

### 14. Host `[::1].evil.example` is accepted (with the key)
repeated: yes (security.md 95-96). No browser can send it. lib.mjs hostAllowed.

### 15. `Expect: x` without the key answers 417, not "not found"
repeated: yes (88-89). Node's own answer; names nothing.

### 16. "To delete everything at once, press Delete what it kept" (security.md 334)
repeated: no. There is one such button per app, not one for everything.

### 17. WORK_IQ_TOOLS written by hand accepts names that sound like changes (rename, purge, execute ...)
repeated: no. Seen by calling the settings function only; no such tool in the stand-in.
