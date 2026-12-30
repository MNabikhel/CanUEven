# How CanUEven looks and behaves on screen

Calm: few things on a screen, and each one readable at once. There are three places to see it: the
screens on the computer ([panel.html](../bridge/panel.html)), the page on the phone
([app.html](../bridge/app.html)) and the glasses. What the program is for is in
[product.md](product.md).

## Every screen

- **One thing at a time.** The title says how things stand. Good news is one line; a fault is one
  title, one sentence and one button.
- **One main button.** At most one blue button in view. Blue means "do this next" and nothing else.
  When all is well there is no blue.
- **Buttons say what happens:** "Stay with LM Studio", "Use Claude", "Keep it". Not "OK" or "Yes".
- **Nothing is ticked beforehand where something can be lost.**
- **The safe choice has the focus**, and **Esc keeps things as they are**
  ([panel/leaving.js](../bridge/panel/leaving.js)). A question about deleting appears in place of
  what asked it, and starts on "Keep it".
- **Plain words.** A word a newcomer may not know is explained where it first appears.
- **Both languages**, English and Chinese (simplified, and traditional where it is offered). Chinese
  has no extra letter spacing. Check that nothing is cut in either.
- **Light and dark**, following the computer or phone.
- **By keyboard.** Everything can be reached and used; the focus is always visible.
- **390 dots wide** (a phone) works, with no sideways scrolling. Under 800 the screens are one column.
  Large browser text must still fit.
- **For a finger**, at least 44 high and wide.
- **Less motion and high contrast** settings of the system are obeyed.

## The computer and the phone

- No cards, dividing lines, shadows, gradients, pills or emoji. Space separates things. A filled
  ground is for a button, a notice that needs care, and the glasses' display.
- Black is only the glasses' display, and green only what the glasses show.
- Colours are names, written once for light and once for dark, the same in both files:

| Name | For | Light | Dark |
| --- | --- | --- | --- |
| `--paper`, `--ink` | ground, words | `#ffffff`, `#16181a` | `#191b1d`, `#eceeef` |
| `--soft` | quieter words | `#5a6065` | `#a3aaaf` |
| `--edge` | borders only | `#80878c` | `#737b81` |
| `--fill`, `--fill-over` | buttons, notices | `#eceeef`, `#dfe2e4` | `#2a2e31`, `#363b3f` |
| `--next`, `--on-next` | the one next step | `#1d3fd0`, `#ffffff` | `#4164f5`, `#ffffff` |
| `--stop` | what is wrong | `#b3261e` | `#ff9e92` |
| `--lens` | the glasses' green, on black | `#4df08c` | `#4df08c` |

- Words stand at 4.5 to 1 against their ground or better; borders and marks at 3 to 1.
  [look.test.mjs](../bridge/test/look.test.mjs) measures the colours.
- System fonts, nothing downloaded. Sizes 48 (36 on a narrow screen), 20, 16 and 14, nothing smaller
  except inside the drawn picture of the glasses; weights 400 and 600.
- Buttons 44 high with corners of 8; fields 56 high with corners of 12.
- Focus is a 2 dot line in the ink colour, never blue.

## The glasses

The display is **576 by 288 dots, one colour, 16 levels of light**. The numbers live in
[glasses/lens.js](../bridge/glasses/lens.js); a new screen uses them and no others.

| What | Number |
| --- | --- |
| Left edge of everything, right edge | 16, 560 |
| Lowest line (the touches); nothing painted below | 256; 250 for drawings |
| Text sizes | 120 (running timer only), 96, 60, 36, 24, 20 |
| Light: what counts now, supporting words, empty part of a ring or bar | 15, 4, 1 |
| Line widths: outlines and icons, progress | 3, 8 |
| A screen of plain text | about 44 letters a line, 9 lines; a Chinese character takes two letters |

- **One thing is largest.** The same thing is always in the same place: where you are on top, the
  thing in the middle, the touches in the lowest line.
- **The faintest light is never words**, and never the only mark of anything.
- **One sign, one meaning:** a tick is done, a cross is not done, a ring is waiting or chosen.
- **The fact is never cut.** A long name is shortened, not the time, the count or "not done".
- **Touches are called the same everywhere** ([glasses/menu.js](../bridge/glasses/menu.js)): a tap
  talks or does, a swipe moves, a double tap goes one step back. One exception: on a paused timer it takes the timer
  away, and the lowest line says so.
- When the microphone is on, the display says so the whole time. The glasses have no speaker.

The full list is in [glasses.md](glasses.md#the-rules-of-a-screen). The levels of light were looked at
in Even's simulator only; how they look on real glasses is not known.

## Checking a new screen

1. On the computer and phone: light and dark, 390 wide, both languages, keyboard only.
2. On the glasses: `cd bridge && node test/screens/render.mjs <folder>` paints the screens as
   pictures; then look in Even's simulator.
3. Say what was not tried.
