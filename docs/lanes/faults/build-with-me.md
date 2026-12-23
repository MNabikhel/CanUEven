# "Build it with me" on 10-draft3, 8 evenings, 2026-12-23 19:04

Stand-in models only; no real model, glasses or simulator. "Twice" = seen by a helper and repeated.

## Worst
1. Twice. App open: "Just a minute sweetie." gets "For your app? ... Tap: yes"; a spoken "Yes." then changes the app
   with that sentence. "Put your cup down.", "That's it, no more.", "I need two more eggs." get the card too.
   "Add the butter." said during a build becomes a change with no card. "Stop it." closes the app.
2. Once/twice. Loose wishes are answered as chat ("make me a little thing that counts the glasses of water i drink",
   "can you make me something to keep score for cards"). "also make it cheer..." during a build goes to chat.
3. "go back" closes the app (twice); "get rid of it" says "OK."; "no undo that" (twice) and "this is rubbish" get a card
   to build them. After a failed change, "try again" offers to send those words (once).

## Also
- "goal ten", an aside, double tap, "undo that": "Nothing was changed just now." (twice; "I don't like it" still offers
  Put it back).
- No AI chosen (old, same in 874769c2 and c18fa951): holding does not start the microphone at all.
- Once: hidden build, "make it show the day too": "It is being changed right now..."; "make the writing bigger", double
  tap, changes the glasses' own letter size; 不喜欢 alone is offered as a change; 还能加点什么? goes to chat.

## Found by themselves?
Mostly no. The app screen never says to hold and talk; the ready screen says it once; help says nothing about changing.

## Candidate 10a (9f2249d6) beside 9b, 27 evenings, 19:35

- Worse: with Cups of Tea open (ChatGPT), "Track that I spent 4 pounds on coffee in my money tank" gets a yes card for
  Cups of Tea; a tap sends it as a change to that app. 9b answered it as chat.
- Better: typed "add stamps as well please" adds again; 把洗衣机的定时器也取消了 is answered on the computer.
- Still there: a child's "Yes." after "Just a minute sweetie." changes the app; "Stop it." closes it.

## Candidate 10b (46019cd0) beside 10a, 27 evenings, 20:57

Nothing worse (clock numbers and pictures). Fixed: a child's "Yes." no longer changes the app; "no undo that"; "go back"
no longer closes; "can you make me something to keep score for cards" gets a card. Still: "Stop it." closes the app.

## Candidate 11 (749e105c) beside 10b, 27 evenings and the switch to ChatGPT, 21:39

- Switch from Home without deleting: list, timer, reminder, note and conversation stay here; none goes to ChatGPT.
- With "All of it": all gone, nothing sent. The glasses drop list and timer at their next check (up to 30 s); asked
  before that they still show (twice).
- Evenings: one small thing worse: 取消刷牙的提醒 now asks "停止哪一个？" with only one to choose (it stopped it before).
  "Delete List? 1 thing." is right now; the "money tank" sentence no longer offers to change the open app.
- A company set in the settings file shows the screen once on the computer page; a line typed behind it is not taken.

## Candidate 12 (53bbf6cb) beside 749e105c, 22:24

27 evenings: nothing worse (clock numbers, the order of two timers, the known en5 step). 取消刷牙的提醒 stops at once
again. The switch to ChatGPT, with and without deleting: nothing earlier is sent, and deleting removes it.

## Candidate 13 (0b95925c, release), 22:49

Evenings beside 53bbf6cb, a refusals evening in English and Chinese, and the switch to ChatGPT with "delete all": no
crash, leak, lost data or wrong deed. "I didn't buy the eggs" / 鸡蛋没买 leaves the list as it is.
