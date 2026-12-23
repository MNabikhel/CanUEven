# The SKETCH block: prompt form (settled)

## Literal text added to the instructions (constant SKETCH_RULE in bridge/builder/sketch.mjs)

    # The sketch of a new app

    For a new app, never for a change or a correction, put a sketch of its first screen between USES and the code: the wearer sees it while you write. SKETCH: on a line, then 4 to 12 lines, each one shape of g.draw as strict JSON (made-up values, no sums), the hero first, then END on a line, as in the example.

Where: once, between the API text (api.md) and the examples. The RULES text with the form NAME / ABOUT / USES / code is NOT changed.

## Examples

examples.md is NOT changed. withSketches() in sketch.mjs puts a block between the lines NAME/ABOUT/USES and the "```js" line of
each example, found by the example's NAME (Tea Timer, Day Left, Book Shelf). Tea Timer, the one local models get:

    SKETCH:
    {"text":"4:00","at":[170,130],"size":60,"bold":true,"align":"center"}
    {"circle":[170,130,100],"line":15,"width":12}
    {"icon":"cup","at":[330,86],"size":56}
    {"text":"How long?","at":[302,160],"size":28}
    END

If an example is renamed, added or gets another first screen: change SKETCHES in sketch.mjs too. A check fails when an example has no sketch.

## Lines in prompt.mjs (all of them)

1. import { SKETCH_RULE, withSketches, withoutSketch } from './sketch.mjs';
2. a comment marked "---- the sketch (lane-instant-apps) ----"
3. in instructions(): `${SKETCH_RULE}\n\n` after `${theApi()}\n\n`
4. EXAMPLES = withSketches(ours('./examples.md').trim())

5. readReply, first line: thin(withoutSketch(String(reply ?? ''))) instead of thin(String(reply ?? ''))
   (CHANGED since the first version of this note. A small model may put ```json marks around the sketch, and the reader then took
   the ```js line into the code, so the app did not start. withoutSketch takes the block out before anything else is read.)

firstMessage and fixMessage: no change.

## How it is read

- By sketch.mjs from the answer as it arrives, never by readReply. Only whole lines (a line break has come) between SKETCH: and END.
- A line must be one strict JSON object. It then goes through checkShapes and drawingProblems; a bad one is left out. 12 shapes at most, fewer than 2: no sketch.
- Reading ends at END, or when the code begins. A block behind the code is not looked at.
- readReply never takes these lines for NAME/ABOUT/USES: each begins with "{", and what it takes for the code has to hold app(.
- Only the first answer to a new app is read, not a change, a correction, or a copy of an app that came with CanUEven.

## Characters

- Model on this computer (short): 24218 before, 24767 after: +549 (limit +600, checked by a test)
- Cloud service: 29502 before, 30695 after: +1193
