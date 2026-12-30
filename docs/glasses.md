# Everything the glasses can do

Ask questions in your own words. For the tools below, keep close to the sentences shown.
On the computer, **Try it**, **More to say**, lists many of them to press, so
you can see what happens without glasses. On the glasses, ask **"What can you do?"**
(你能做什么).

- [Touches](#touches)
- [The rules of a screen](#the-rules-of-a-screen)
- [Reading and changing an answer](#reading-and-changing-an-answer)
- [Every tool, and what to say](#every-tool-and-what-to-say)
- [More about some of them](#more-about-some-of-them)
- [The page on the phone](#the-page-on-the-phone)
- [The screen My things](#the-screen-my-things)

Your own apps have a page of their own: [apps.md](apps.md). So do your calendar, to-dos and
notes: [connect.md](connect.md).

## Touches

| Touch | What it does |
| --- | --- |
| Tap | Talk. Tap again to send. While an answer is being written, a tap stops it. Inside a tool or an app, the bottom line says what a tap does. |
| Hold | Listens for as long as you hold; let go to send. In a practice, a decision and the interpreter, holding speaks there. |
| Swipe down | On the first screen: opens the first line shown there, such as a running timer. When there is none, your apps. In an answer: the next page, and on the last one, tell me more. In a tool: the next thing. |
| Swipe up | The page before. When something else covers your last answer: back to that answer. |
| Double tap | One step back. It cancels a recording or an answer, goes from a sentence in Help back to its group, and closes a tool or an app. In a practice and a decision it first ends only what is being said. Only from the first screen does it leave CanUEven; the glasses ask first. |
| Tap, then hold | Even's own menu. What is in it depends on what is open. In an app: close it, or see your apps. On an answer: **Shorter**, **Explain simply**, **In Mandarin**, **That's not what I said**, **New conversation** and **Help**. |

The bottom line names the touches that work at that moment, and no others. The first screen shows the
time, and up to two lines about what is still going on: a timer, a focus session, a paused talk, steps you
left halfway.

**When you have reminders today, the first screen shows your day** without a word from you. It says what
is next and how long you have: "Next 16:00, Call the plumber". In the last hour before it the minutes are
large ("24 min"), and the time moves to the corner. Under it lies the rest of the day as one line: a full dot
is a reminder, an open one is a timer that runs, and the upright mark is now. With two lines about what is still going
on, those stand there instead. The line of the cards you took along does not count: it gives way to another line.
A reminder that you set or remove on the computer is there, or gone, within about a quarter of a minute. When a saved reminder rings on several screens, OK on one of them clears
it on the others in the same time. No AI has a part in this.

**When the computer cannot be reached,** the day, your running timers and your list stay on the first screen, with
"No connection" above them, and a swipe down still opens the first line. A saved reminder for another day does not ring
then; a timer does. **While no AI is chosen,** the first screen is the ordinary one, with "No AI yet" at the top. A tap
listens, and a swipe down opens the first line there, or your apps: timers, lists, apps and the other things that need no
AI work as always. What it suggests to say needs none either. Once an AI is chosen on the computer, the screen changes by itself.
**While LM Studio's server is off** on the computer, it is the same, with "Start LM Studio's server on the computer" at the
top, until this page has seen the AI working once. **If the AI goes away after that,** or is missing for another reason, your
day, your running timers and your list stay, with one line above them: that LM Studio's server has to be started, "The AI is
starting" or "The AI is not ready". A swipe down still opens the first line, or your apps. A tap listens, or says why the AI is not
ready where nothing can be recorded; so does a question that needs the AI. With nothing of yours on it, the screen says "Not ready" and why.

**While the microphone is on, the display shows a microphone and "Listening"**, the same in a
question, a practice, a decision and the interpreter.

**Ask "What can you do?"** and Help shows up to seven groups. Swipe to one and tap. A tap on a
sentence asks it. A sentence that ends in "..." is yours to finish: a tap starts listening and shows
how it begins, with an example. Say the whole sentence, or only the rest. What is switched off or not
connected is left out.

The first screen, listening, lists, steps, a quiz, Help and your apps are drawn as pictures. Where the
glasses take no pictures, the same comes in words. Times are written the way your phone writes them,
with 12 or 24 hours.

Every drawn screen is made of the same few parts: one large thing, a line or two in a quiet green, and the
touches in the lowest line. A ring or a bar is how much is left or done, never decoration. Bright is what
counts now. There are only three steps of light, and nobody has tried them on real glasses yet: in Even's
simulator the quiet words were easy to read, and the empty part of a ring could just be seen, as it should.

The microphone stops by itself after 30 seconds. A talk, captions and listening along
run longer, only after a tap, and the display says so all the while. Taking the glasses off
stops a recording. The glasses have no speaker, so nothing makes a sound.

When something you ask needs a calendar or a service that is not connected, a plug shows. Tap to have
the button for it opened on the computer; after connecting, tap again to have your question answered.

## The rules of a screen

A screen is read in one second, while walking. Every screen, ours and any new one, keeps these.

1. **One thing is largest**: the time, the number, the answer. Everything else is smaller and quieter.
2. **The same place for the same thing.** Top line: where you are, quiet. Middle: the thing. Lowest line: the touches.
3. **Three steps of light.** Bright is what counts now. Quiet is everything else that is read. The faintest is only the
   empty part of a ring or a bar, never words and never the only mark of anything.
4. **One left edge** (16 dots), and nothing past the other one (560). A field's name never touches a sign.
5. **The fact is never cut.** When a line is too long, the name in it is shortened, not the time, the count or
   "not done". "..." stands only where the rest can be reached.
6. **A picture before words**: a ring or a bar for how much is left, large digits for a time or a count.
7. **One sign, one meaning.** A tick is done. A cross is not done. A ring is waiting or chosen. No tick beside "not".
8. **The lowest line lists the touches in one order** (tap, swipe, double tap), with the words of `glasses/menu.js`.
9. **A page count is "2/3"**, never "2 of 3".
10. **Lines break where the language allows**: no line begins with a comma or a full stop, in either language.
11. **What waits for something says so at the bottom**, where the eyes already are, not in the middle of the text.
12. **Built from `glasses/lens.js`**, and checked: nothing outside the edge, nothing on top of anything else.

`node test/screens/render.mjs <folder>` paints every screen into PNG files, to look at them side by side.

## Reading and changing an answer

Your question appears at the top as soon as it was heard, so you see at once if it was
misheard. The answer writes itself below. A long one becomes pages; the bottom line says
"1/3".

You can say, or choose in the menu: "shorter", "explain that simply", "say that in
Mandarin", "tell me more", "new conversation". If one word was heard wrong, say "No, I said
Australia": CanUEven puts the word right and answers again. "That's not what I said" in the
menu lets you say the whole question again.

**Bigger letters.** Say "bigger letters", "I can't read that" or 字大一点 and answers are written
larger, with fewer words on a page; "normal letters" (恢复正常字体) goes back. The phone remembers it.
Only answers change: the glasses have one size for their own text, so a large answer is drawn as
a picture. While it is being written, and where the glasses take no picture, its pages stand in the
ordinary size. The first screen, tools, apps and messages stay as they are. Tried with stand-ins
and in a desktop browser, not in Even's simulator and not on real glasses.

Small models sometimes make things up, above all when asked for more. Rely most on the
first page, and check what matters.

## Every tool, and what to say

"By the AI" means that the model writes it and can be wrong. The others are worked out by
CanUEven itself.

| Tool | Say, for example | In Mandarin | By the AI? |
| --- | --- | --- | --- |
| Sums, tips, units, dates, time zones | "What is 15 percent of 80?", "What time is it in Tokyo?", "How many days until Christmas?", "Flip a coin" | 十五乘以八等于多少 | No |
| How something works, forms or happened | "How does rain form?", "What is the history of Berlin?", "The life cycle of a butterfly", "Draw that" | 雨是怎么形成的？, 柏林的历史, 画出来 | Yes |
| Timers, up to eight | "Set a timer for ten minutes", "Start a ten minute pasta timer", "Increase the pasta timer by five minutes", "Remind me at three to call home" | 十分钟计时, 三点提醒我打电话回家 | No |
| Step by step | "Walk me through changing a tyre", "How do I make pancakes, step by step" | 一步一步教我换轮胎 | Yes |
| Focus, breathing | "Start a focus session", "Start a breathing exercise" | 开始专注 | No |
| Checklist | "Shopping list with milk, eggs and bread", "Make a packing list for a weekend at the beach" | 购物清单，牛奶、鸡蛋和面包 | Only if it makes up the lines |
| Quiz | "Quiz me on the planets" | 考考我行星的知识 | Yes |
| Flash cards | "Teach me ten Spanish words", "Practise my cards" | | The words, yes |
| Practise a conversation | "Let me practise asking for a raise" | | Yes |
| Help with a decision | "Help me decide about the job offer" | | No |
| Interpreter | "Interpret Spanish", "How do I say in Mandarin: where is the station?" | 英语翻译 | Yes |
| Captions | "Start captions", "Listen along" | 开始字幕, 旁听 | Only "What did I miss?" |
| Speak without notes | "Open my talk", "Rehearse my talk" | 打开我的演讲 | No |
| [Take it along](#take-it-along) | Press Ctrl+V on Home at the computer; then "Show what I took along", "Done with these" | 看看我随身带着的东西, 这些用完了 | No |
| Remember that | "Remember that I parked on level 3, row F", "Where did I park?" | 记住我把车停在三楼F排 | No |
| Something you did, for an app that is closed | "I just watered the plants", "When did I last water the plants?" ([more](apps.md#say-it-without-opening-the-app)) | 我刚浇了花 | No |
| Ask my papers | "In my papers, how long is the notice period?" | 在我的文件里，通知期是多久？ | One line, marked "AI:" |
| Look at this | Send a picture from the phone, then ask | | Yes |
| Write it large, compare | "How do you write thank you in Chinese?", "Compare calories of rice and bread", "Show the clock" | 谢谢怎么写？ | Translations and numbers you did not say |
| Your calendar and to-dos | "What is on my calendar today?", "Am I free at 3?", "Add milk to my to-do list" | 我今天有什么安排？, 我三点有空吗？ | No |
| When can we meet? | "Find an hour this week", "When am I free tomorrow?", then "not on Friday" | 这周找一个小时, 我明天什么时候有空？ | No |
| Get ready for somebody | "Brief me", "Brief me on Priya" | 帮我准备下一个会议, 说说小陈的事 | No |
| Your apps | "Show my apps", "Open Look Up", "Make me an app that counts my push-ups", "Change this: bigger numbers", "Delete this app" | 给我做一个记俯卧撑的应用 | Yes, for apps it builds |
| About CanUEven | "What do you know about me?", "Which model is this?", "Forget everything" | 你知道我什么？ | No |

**What it cannot do.** Ask it to call, play music, switch a light or order something and it says that
it cannot yet, with the nearest thing it can do, such as a reminder or a line on your shopping list.
Nothing is done by that answer. It says "cannot yet" for common wordings only; anything else goes to
the AI, which can only answer.

## More about some of them

### Take it along

Copy a door code, an address or some figures on your computer, click **Home** in CanUEven and press
**Ctrl+V** (**Cmd+V** on a Mac). It stands on your glasses at once, and Home shows the same picture. Swipe
from one card to the next. A long text or a list is swiped through first.

- **CanUEven chooses the picture from how the text looks.** One number is large. Two to six lines
  with a name and a value become a table, and a tap makes one line large. A list shows one line at a time, with
  its heading above it, and a tap ticks it and goes on to the next one that is open. Everything else is text;
  a table of three columns or more keeps its columns, and one that is too wide shows an empty cell as a dash. When it is not sure, it shows the text. It never changes,
  rounds or leaves out a character. **Show as text instead** is under each picture.
- **A code that mixes letters and digits** is written so that a small l, a capital I and a 1 differ, and a zero has a mark
  in it and an O has none. This holds for a code or password that stands alone or after its name, not inside a longer text.
- **Seven cards at most**, 4,000 characters each. The eighth asks you to remove one first.
- **What looks like a password is not sent at once.** Home asks first. It cannot recognise every password, and
  sometimes asks about something harmless.
- **It never covers** a question, the microphone, a timer that rings or a talk. It waits until that is over;
  after ten minutes only the line "With you: 3" on the first screen is left. When that line is the
  first one there, a swipe down opens the cards; otherwise say "Show what I took along". On a day with
  reminders it makes room for a timer or a list.
  It comes after a timer, a talk and steps, and before a list.
- **A new card can come over an answer.** A double tap brings the answer back.
- **Without a connection** the glasses still have the cards, as long as the page on the phone stays open.
- **Gone** at midnight, when CanUEven closes, with **Done with these**, and with "forget everything". A phone that
  has no connection keeps its copy until midnight. Ticks on a list are only on the glasses, and a page that is opened
  again starts without them.
- CanUEven never looks at your clipboard by itself. It gets a text only when you paste it. A paste into a field
  goes into that field, as always.

**Timers.** A timer runs on while you do other things, takes the display when time is up (while an
answer is on its way, right after it; until then its name stands below; while captions run, after them), and its ring blinks. A swipe up puts a minute on; with one
timer a swipe down takes one off, with several it shows them all. Heard wrong? Say "No, I said fifty minutes" and the right one takes its place. "Remind
me at three to call home" is a timer too: it is up the next time your phone's clock shows three,
at most twelve hours ahead. If that would be on another day, or late at night, it sets nothing and
asks: AM or PM? One typed in the chat on the computer is instead kept like a reminder for another
day, for today too, when keeping things is switched on under My things: the page can then be closed.
Otherwise it says that it runs only while the page is open. The glasses make no sound, so they cannot wake you: use an alarm on your
phone. The phone has to stay unlocked with the page open, so do not rely on a timer or a reminder
for anything that matters.

**Lists.** Shopping, packing and to-dos are lists of their own when you name them: "add milk to my shopping list", "show my
to-do list". A list, like a timer, lives on the screen it was made on: CanUEven on your phone, or the
page on your computer. Timers, today's reminders and lists on the phone are back after you reload the page
or scan the code again; what ran out meanwhile is said, with its time. When CanUEven on the computer was closed and
opened again, leave the page on the phone open for half a minute before you do that, or they are gone.
They are gone too when the page on the phone was closed, or the phone locked, for more than a day.
Those on your computer's own page are gone when you close or reload it.
Only a reminder for another day (or one typed on the computer) is kept, with keeping switched on.

**Taking it back.** Right after a timer, a list, a stopwatch or a count, say "take that back" or "undo"
(撤销). "Never mind" or "cancel that" (算了) changes nothing that is done: it only drops what still waits
for your tap, such as "Keep this?".

**Pictures that explain.** Ask how something works or forms, for its history, its stages or a life
cycle, and the answer grows as a small picture: a row of steps, a line of years or a circle. Swipe
to move from one station to the next; after the last one you see all of it at once. Tap to ask about
the part you are looking at. "Close the picture" closes it. After an answer, "draw that" (画出来) asks for
a picture of it. Questions about your health, a medicine or an emergency, and about your own things, are
answered in words, and while Work IQ is on there are no pictures. The AI writes the picture, so it can
be wrong.

**Your calendar.** Once it is connected on the computer, also ask "What is my day like?", "What is
next?" or "Am I free at 3?". Events that last all day are named, but do not count as busy.
"Find an hour this week" draws three free times: [more about it](connect.md#your-calendar).

**A brief.** Say "Brief me" before a meeting, or "Brief me on Priya". You see the next date and up to
three lines from your to-dos, notes and papers, word for word. Swipe to see each in full and where it
comes from.

**Your apps.** "Build me a habit tracker" is asked first: a tap builds it, a double tap sends the
sentence to the AI as a question. While an app is being built, say "Stop building the app". To change
an app of yours, open it and say how: "I want it to start at 20", "bigger numbers", or "Change this:"
and what you want. "Delete this app" is about the one you looked at last, and asks first.

**Steps.** Tap to ask about the step you are on, such as "what can I use instead of milk?".
When a step has a time in it, a timer is offered. Do not rely on the steps where a mistake
could hurt someone. In an emergency, call for help first.

**Interpreter.** Tap, let one of you speak, tap again. Their words come on your glasses; yours
come in large letters on your phone, to hold out. After "Means:" you see your sentence
translated back. Read it: it catches many mistakes, not all. Never rely on it for
medicine, allergies, contracts or the police. Spanish, Portuguese, German and Italian are heard
best. Many others, Polish and Mandarin among them, are often misheard; typing
on the phone works too. How good a translation is depends on your model.

**Captions and listening along.** The glasses ask you to check with the people around you
first. **Captions** show what is said two to four seconds later. A tap asks "what did I miss?".
Captions do not translate. When somebody speaks a language that is not set in Settings, the words shown are
wrong. After two longer sentences one line then says "This sounds like Spanish" and what to say to have it
translated. Nothing starts by itself. The line does not come with "Hears better" on.
**Listen along** shows nothing until you tap. Then the last things said are written out, and the
question somebody asked you follows by itself, in their words. It is picked by simple rules, not by a
model, so read it: it can be the wrong one. Without a clear question you see the words themselves.
The bottom line says what a touch does: swipe up for all the words, down at their end for the question
again, tap to go back. After two minutes it goes away by itself. The top line says "MIC ON" while the
microphone is on, for 30 minutes at most. It does not know who is speaking, and several voices at once
come out badly. What others say is never sent to a cloud service.
A timer or a reminder that comes due does not end them. The top line says it beside "MIC ON" ("Time is up: Pasta")
until a swipe down says that you saw it, and the whole message comes when the captions end.
A double tap ends captions and forgets the text. Made while you read what you missed, or read back, it switches
the microphone off and leaves the text to read, for five minutes or until the next double tap. Swipe up there for what
was said before, also when the microphone went off by itself.

**Speak without notes.** Write points or a whole script on **My things**, under **Talks**.
Points tick themselves off as you say them; a script moves along with your voice. A double
tap pauses, so you cannot lose your notes; a second one, a moment later, leaves, and the talk waits on the
first screen. Going on is a tap on **Go on (Mic on)** or **Go on (Mic off)**, and only that tap switches the
microphone on again. **Rehearse** gives a short report at the end. The
microphone is on for two hours at most, and the display says "Mic on".
A timer, a reminder or a focus session's change during a talk does not cover your notes: a small line at the
bottom says it ("Time is up: pasta") until you next tap or swipe, and the whole message comes
when you pause or end the talk.

**Remember that.** Off until you press **Switch on** beside **Notes** on **My things** and tick **Keep what I ask it to keep**. The
display shows the words, and only a tap keeps them. "Forget that" removes the last one. It
keeps, it does not remind: for that, say "Remind me at three to ...". No model sees what is kept.

**Ask my papers.** Add PDF, Word (.docx), Markdown or text files on **My things**. You see the
sentence that answers, word for word, with the paper's name and page. Scans (photographed
paper) cannot be read. Your papers are never given to a cloud service.

**Look at this.** On the phone's page, press **Picture**: a letter, a menu, a
label. The model has to be one that can see (marked Vision in LM Studio). It misreads now and
then and sounds just as sure, so check amounts, dates, and above all medicine and allergies on
the paper itself. Pictures are never given to a cloud service. A double tap forgets the picture.

**Practice, decisions, cards.** The AI plays the other person, and at the end you see what worked,
in your own words. A decision is seven short questions and your own answers, for and against,
with no advice. Cards are kept only if you choose **Keep these cards**; "practise my cards"
then brings each one back on the day it is due.

**A quiz** starts with its first question as soon as that one is written. The others are written while
you answer, and no longer when you close it. With a cloud service they come all at once.

**Sums.** Answers end with "(worked out)". Cups and gallons are American ones unless it says
otherwise. It knows no exchange rates.

**Forget everything.** The conversation, timers, lists and steps are gone at once, and cannot be
brought back. An app for the
glasses that is still being built is stopped, and your wish for it is dropped. Things you asked
CanUEven to keep, and your finished apps, stay; the display says where to delete them.

**"The settings were changed ... Start this again."** You see this in a practice talk, steps or a
quiz when the model, the service or Work IQ was changed meanwhile, or CanUEven was started again.
Nothing of the old one was sent to the new model. Ask for it again.

## The page on the phone

At the top is what the glasses show, at the bottom the buttons: **Talk**, and under it **Type**, for
where you cannot speak, and **Picture**. While a tool or an app is open, the buttons are the touches
of the glasses instead; **Ask something else** brings Talk back. Between them are sentences to tap, and
after an answer what can be done with it. When the model, the hearing or the glasses are not ready,
the page says which and what to do. In an ordinary browser, without glasses,
you type. The page follows the phone's light or dark setting.

## The screen My things

It is on the computer only. The phone cannot open it.

| Part | What it is for |
| --- | --- |
| Send to glasses | Paste any text; it opens on the glasses as pages. It is not saved |
| Papers | Add papers and try a question |
| Notes | What you asked it to remember: switch it on, search, change and delete |
| Talks | Points or a script for speaking without notes |
| Flash cards | See, write and delete cards |
| Names | Names and words the glasses should hear correctly. Helps most in English and with **Hears better** |
