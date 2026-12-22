# Lane papers: Ask my papers

## 1. For the README

### Ask your papers

Add your lease, a contract, house rules or the manual of the washing machine, and ask the
glasses about them:

> "In my papers, how long is the notice period?"
>
> 在我的文件里，通知期是多久？

The glasses show the sentence that answers it, word for word, with the name of the paper and,
for a PDF, the page. Under it comes one line from the AI in plain words, marked "AI:". Swipe down
to read what stands around the sentence, and other places that fit. If nothing fits, the glasses
say so. They do not guess.

**Adding papers.** On the computer, open CanUEven, then **My things**, then **Add files**. You can
add PDF, Word (.docx), Markdown and plain text files, drop files on the box, or press **Paste
text**, which is handy for short notes such as the Wi-Fi password. Under **Try a question here** you
can see at once what the glasses would find.

**Other ways to ask.** "What does my rental agreement say about pets?" asks one paper by its
name, by its title, or by a name you gave it with **Rename**. Right after an answer you can go on with
"And what about cats?". "What papers do I have?" lists them. "Look in my papers for the deposit" works too.

**Good to know**

- A scan (a paper that was photographed) has no text in it, only pictures, and cannot be read. A
  scanner program that makes a "searchable PDF" makes a copy that works.
- PDFs in Hebrew or Arabic are refused, because their text would come out backwards. Copy the text and
  paste it instead.
- If some letters or a page could not be read, My things says so, and missing letters show as [?].
- A PDF with a password, and old Word files (.doc), are refused. The screen says what to do.
- The AI line can be wrong. The sentence between the quotation marks is what your paper says.
- The AI line needs a model on this same computer. If you chose a cloud service, you get the
  sentences from your papers without it, because your papers are not sent there.

## 2. For the security notes

**Ask my papers keeps something, because that is what it is asked for.** Nothing is kept until the
owner adds a paper.

- **What is kept:** only the text that was read out of a file, not the file. Each paper is one plain
  text file in `kept/papers` in CanUEven's folder. Its first line holds the name, the date and the
  length. It is not encrypted. On Linux and macOS only the owner's user account may read it; on
  Windows the rights of the folder apply. Deleting a paper on My things deletes its file.
- **Where it can be added, listed, read in full and deleted:** only on the computer itself. The
  phone's addresses for this do not exist.
- **What the phone gets:** the places that answer a question (up to three, each up to about 700
  characters), and the AI line. Whoever has the phone's secret address can ask questions about the
  papers, as they can ask any question. On plain Wi-Fi these answers travel unencrypted, like every
  other answer.
- **Finding is done by code on this computer.** No service and no model is needed for it.
- **The model:** a passage is given to the model only when the model server is on this same computer
  (its address is localhost). It is never given to a cloud service or to a model server on another
  computer; then there is no AI line. LM Studio can write what it is asked, passages included, to its
  own log on this computer.
- **The conversation:** passages and the questions about them are not put into the conversation, so
  a later question cannot take them to a cloud service or into a Work IQ look-up.
- **The log** gets the word "papers" and no more: no question, no file name, no text.
- **Files can be hostile.** The readers for PDF and Word are written for this app, without a new
  package. Each file is read in a program of its own, with an almost empty environment (no keys), 45
  seconds and a limit on memory, and then stopped. A file that breaks it does not take CanUEven down.
  Nothing in a file is run: no scripts, no links, no fetching from the network. This is not a sandbox:
  the program runs with the rights of the owner's account.
- **Going on ("and what about cats?")** remembers for three minutes, in memory only, which papers were
  asked. No question and no passage is kept for it. Anything else asked in between ends it.
- **Text from papers, file names and the model's line** are shown as text, never as HTML.

The sentence "Nothing is kept" in README.md and docs/security.md needs "except what you ask it to
keep: papers you add under My things".

## 3. What was tried, and what was not

All papers were made up. There were no real glasses, no Windows PC or Mac and no LM Studio.

**Checks.** `bridge/test/papers.test.mjs`, 47 checks, part of `npm test`.

**Real files.** 117 PDF and Word files written by Chromium, LibreOffice, WeasyPrint, ReportLab, Cairo
and Pandoc: contracts, tables, columns, footnotes, forms, several languages. After the fixes about 93 of
100 expected sentences came out word for word, and 689 of 707 long sentences stayed in one piece. Most
of the rest are narrow tables, small capitals and letters set wide apart.

**Hostile files.** 54 files made to use up time or memory. None stopped the app or held it up for more
than 26 thousandths of a second. One was cut off at the limit of 45 seconds.

**Finding.** 30 questions with an answer in the papers, asked in other words than the paper uses, without a
model: 26 right first, 3 nothing, 1 wrong ("report a stolen suitcase" showed how much is paid for
luggage). 10 questions without an answer: nothing was shown for any of them.

**The simulated glasses**, with a computer voice, the app's own speech recognition and a real small model
(Qwen2.5 1.5B) behind a stand-in for LM Studio. The sentence came 2.5 to 3.6 seconds after the last tap,
nearly all of it speech recognition; the AI line 2 to 3.6 seconds later. "And what about dogs?" went on
about the papers, and was an ordinary question again after one about France.

**My things in Chromium:** adding several files at once, a locked and a broken one, pasting, trying a
question, renaming, deleting one and all, the keyboard, and a width of 390 pixels.

**Three helpers who did not write it** looked for faults: one at promises and privacy, one with difficult
files, one wearing the simulated glasses. The first found no way for a passage to reach the log, a cloud
service, a model on another computer or the conversation. What they found was fixed, apart from the limits
below.

### Not tried

- Real G2 glasses, a real voice, Windows, macOS, LM Studio itself.
- PDFs and Word files saved by Microsoft Word.
- Mandarin spoken to the glasses: the computer voice here was not understood. Typed Mandarin was tried.

### Known limits

- The AI line can be wrong. A number that is not in the passage, a bare yes or no, and a date for a
  sentence without one are thrown away. A right number in a wrong sentence cannot be noticed.
- With a small model the AI line is often no help, or is left out.
- A question in one language about papers in another works only sometimes, through the model's words.
- "How do I clean the filter?" can show "every three months" first and the steps second.
- Tapping by mistake and saying nothing closes the paper; it has to be asked again.
- Scans cannot be read. Tables come out line by line.

### Decided without asking the owner

- The sentence is found by code, not by the model. The model only writes the line under it, and suggests
  other words when nothing was found. A place found that way is called "The closest I found".
- Passages never go into the conversation. So "what does that mean?" after an answer knows nothing of it.
- Only a model on this same computer reads a passage. There is no setting to allow a cloud service.
- Only the text is kept, not the file. At most 200 papers, 30 MB for a file, about 3,000 pages in all.
- "Papers" always means these. "My documents", "the lease" and names heard almost right count only when
  something is found; otherwise it is an ordinary question.
- What is asked about a paper stays out of the log, also when logging of questions is switched on.
- Help lists the feature only once a paper was added.
- Not taken from PLAN.md: showing a whole paper on the glasses, a box for the desk, and a tick for
  "only over an encrypted connection".

### Changed in shared files

One line each in the three `index` files and `package.json`. In `server.mjs`, a feature may say that one of its
addresses takes more than 2 MB (`fn.most`), used only on the computer's own screens.
