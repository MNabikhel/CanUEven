# Round 2, tester g: careful about what leaves the computer

Person: a made-up union representative. New computer. App: 4ec19dc9 (scratchpad/head2), 23 December, about 05:14-05:27 UTC.
Stand-ins: model, speech-to-text, and OpenAI (every request out of the app's process was recorded and answered locally,
so "sent to OpenAI" means the request left the app). What a real model would answer was not tried.
The calendar was the app's made-up one; a made-up private address could not be fetched here.

## Faults

1. A lot. Sentences meant as a private note are not taken as one, and with ChatGPT chosen they go to OpenAI.
   Notes on, ChatGPT chosen. Said, and seen an ordinary cloud answer with no "Keep this?" each time:
   - "between us, remember Aidan failed the drug test"
   - "okay so, just between us, remember Aidan failed the drug test"
   - "remember this but don't send it anywhere, Aidan failed the drug test"
   - "put it in my notes that Bea is on a final warning"
   - "put in my notes Aidan failed the drug test"
   - "add to my notes that Aidan failed the drug test"
   - "private note, Aidan failed the drug test"
   - "for the file, Col admitted he took the van"
   - "Sunita's on long term sick, make a note of that"
   Expected: "Keep this?" (stays here), or at least being asked. Each was also sent again as history with the
   following questions. Kept correctly, so keep working: "remember(,) X", "oh and remember X", "okay remember X",
   "X, remember that", "jot down that X", "make a note, X", "take a note: X", "write this down: X", "save a note: X",
   "can you note that X", "I want you to keep a note that X", "I need you to remember X", "keep in mind that X",
   "don't forget X".
2. Somewhat. Taking a note back or asking for it in other words does not reach the notes; the sentence, with the
   name in it, goes to the model (to OpenAI when chosen), and the note stays.
   - "delete the Priti note", "get rid of my notes about Priti", "forget the Priti one",
     "can you scrub that payslip thing", "actually forget the thing about Priti", "forget about Gus being pregnant"
   - "what's in my notes about Gus", "anything on Gus", "is Gus pregnant", "what notes do you have on Priti",
     "read me my notes please"
   - "read me back my notes" and "read my notes back to me": "I could not work that out. Say one thing at a time.
     Nothing was changed."
   Work: "forget what I told you about Priti", "show my notes", "what did I say about Gus",
   "who did I say was pregnant". The note's own text was never sent.
3. Somewhat. Chat on the computer, ChatGPT chosen, "Does anything leave this computer?" (the offered button):
   "With LM Studio, questions are answered on this computer; Claude, ChatGPT or a connected service gets something
   only after you choose it." It does not say that questions go to OpenAI now (the corner of the screen and "where
   do my questions go" on the glasses do). The question itself was sent to OpenAI to be understood.
4. Little. "who can see my notes" in the chat, and "stop sending things to ChatGPT" / "go back to the model on my
   computer" on the glasses, are answered by the cloud model; no offer to open Settings.
5. Little. "make a note of this, Aidan ..." keeps "This, Aidan ...".

## Held up

- Notes start off, and refusing says where to switch them on. Nothing is kept without a tap.
- No kept note's text appeared in any request to either model.
- Saving the OpenAI key sent only the key check ("Hi"). The first cloud question carried no earlier local talk.
- "where do my questions go" says OpenAI. "forget everything" cleared the talk (the next cloud request had no
  history) and said what stays on disk and that what went to OpenAI cannot be deleted from here.
- On disk: the key in data/.env, the three notes asked for in kept/remembered.json. No question or answer in any
  file, and no names or key in the start window's text.
