# Round 4: taking back

Version tried: the tree at `scratchpad/head4` (head 95be052a). Real app and page in Chromium, stand-in model and
speech-to-text, rig `docs/lanes/people-tools/rig.mjs`, every sentence spoken by hold. No glasses, no simulator,
no real model. State was read afterwards with "show my timers", "show my shopping list", "what reminders do I
have" and the app's own data file.

"Before" below is what should happen, written down before the run or following the rule in takeback.mjs.

## Faults, worst first

### 1. "put it back" removes an older list, after something else was just done

| Said | Should | Did |
|---|---|---|
| add milk; I just watered the plants; **put it back** | at most the plant note is touched; milk stays | "Back as it was." **The milk list is gone**; the plant note stays |
| same, ending **change it back** | the same | the same |
| same, ending **恢复** | the same | 已恢复, milk gone, plant note stays |
| 把牛奶加到购物清单; 我刚浇了花; **放回去** | the same | the same |
| add milk; I just watered the plants; undo that; **put it back** | nothing older goes | plant note taken back (right), then the **milk list is removed** |
| add milk; add eggs; watered; take that back; **put it back** | nothing older goes | **eggs removed** |
| add milk; note that the door code is blue (notes on, "Keep this?" waits); **put it back** | milk stays | **milk list removed** |

This removes something the person did not just make, and says "Back as it was". The words are not in
takeback.mjs's `undoWord`/`PHRASE`, so the sentence falls through to talk/list.mjs, which undoes the list's last
change however many sentences ago it was. The guard in talk/timer.mjs (line 414) that stops this for timers has
no counterpart for lists after an app or a kept note.

### 2. "put it back" after stopping a timer refuses, says nothing changed, and uses up the chance

| Said | Should | Did |
|---|---|---|
| pasta timer; stop the pasta timer; **put it back** | the timer comes back | "Nothing was changed just now." (the timer had just been stopped) |
| ... then **undo** | the timer comes back | "Nothing was changed just now." **The timer cannot be got back by voice** |
| 面条计时器; 停止面条计时器; **放回去**; **撤回** | comes back | 刚才什么都没有改, twice; the timer stays stopped |
| two timers; stop all timers; put it back; put it back | both come back | nothing comes back |
| reminder for 6pm; cancel the reminder to call mum; put it back; undo | reminder comes back | **reminder stays cancelled** |
| pasta timer; add five minutes; **put it back** | five minutes taken off | "Nothing was changed just now." |

With "undo" or "take that back" said first, each of stop, stop all and cancel does come back. So only the
"put it back" wording fails, and it is the natural one after removing something. It works for a list.

### 3. "Nothing was changed just now" after something was changed

- pasta timer; I just watered the plants; **put it back**: says nothing changed; the plant note was just written.
- add milk; add eggs; undo; **put it back**: says nothing changed, right after "undo" removed the eggs. Not offering
  a redo may be meant, but the sentence is untrue to the person.

### 4. A question in between: taking back is refused

add milk; clear my shopping list; what is the capital of France; **put it back**: "Nothing was changed just now.",
the milk stays off. The same for a list line, a timer, added minutes, a reminder and a plant note followed by a
question. Refusing to *remove* after a question is the written rule; here it also refuses to *restore*, and the
words say nothing was changed. The owner's decision.

## Worked

- One deed, then undo / take that back / 撤销 / 撤回, once: timer, list add, list removal, clear list, app note,
  "Keep this?" offer, stopped timer, stopped all, cancelled reminder.
- Twice: the second changed nothing in every run with "undo", "take that back", 撤销, 撤回.
- Two and three deeds: only the last one was taken back (apart from fault 1).
- App note then take that back: the note went, the list stayed (the joined exception holds for these words).

## Not tried

- A score or a card given to an app: "point for Sam", "we scored a point", "add ... to my day board" went to the
  stand-in model with apps not set up, so nothing was made. (Those runs show only that "undo" then removed
  nothing.)
- Reminders for another day, stopwatch, count, focus session, steps, taking back after more than 3 minutes,
  Traditional Chinese, the glasses simulator, real glasses, LM Studio.
