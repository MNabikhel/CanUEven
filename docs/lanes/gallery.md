# Lane "gallery": eight new apps that are pictures

Branch `claude/lane-gallery`. Pictures of each app's first screen (example data) are in
[gallery/](gallery/).

## What a person can do now

| App | In one line | Picture |
|---|---|---|
| Far Windows | See whether someone in another city is up: two skylines, day and night | [picture](gallery/far-windows.png) |
| Door Run | Get out of the door on time: a path, your place on it and a ghost that is on schedule | [picture](gallery/door-run.png) |
| Big Climb | A pile of essays, emails or boxes as a mountain, one step per finished one | [picture](gallery/big-climb.png) |
| Money Tank | What is left of the month's money, as water in a tank | [picture](gallery/money-tank.png) |
| Paper Kites | Things you are waiting for from people; late ones fly crooked | [picture](gallery/paper-kites.png) |
| Fridge Shelf | What is in the fridge and what to eat first | [picture](gallery/fridge-shelf.png) |
| Fair Split (social) | Who paid what among friends, and the fewest payments that settle it | [picture](gallery/fair-split.png) |
| Coffee Round (social) | Whose turn it is to make the drinks, and how each person takes theirs | [picture](gallery/coffee-round.png) |

Each starts with one tap or one sentence, speaks English and Chinese, shows an example
until it has something of its own, and keeps what it is told on this computer only. None
of them asks the model or the internet.

## How they were chosen and checked

- Ten helpers proposed five ideas each, from ten different lives. A judge who had proposed
  nothing picked these eight. Reserves, not built: Safe Landing, Missing Link.
- One helper built each app; two others reviewed them; faults were repaired.
- A second tester wore them again on top of the joining lane, so that the sentences work
  with no app open; the faults found (money signs, thousands in Chinese, a raw "{who}",
  a climb replaced without asking, among others) were repaired and have checks. Those last
  repairs were not tried in the simulator.
- A helper who built none of it wore them in Even's simulator (real speech recognition on
  a made voice, a stand-in for the model) and listed faults, which were repaired.
- Each app has its own checks (`bridge/test/newapp-<id>.test.mjs`), and
  `bridge/test/newapps-kept.test.mjs` shows that what is said to the six that take private
  words stays in the app's own file and reaches no model.

## What is left

- "I put milk in the fridge" also fits Last Time, and "I ate milk from the fridge" also
  fits Habits, so the glasses ask which app. "I finished 12 essays" fits Big Climb and
  Habits in the same way. Last Time and Habits are not this lane's to change.
- Fair Split's "I paid ..." sentences and Last Time's also overlap.
- Words that are taken the wrong way: "I put the keys in the fridge" is saved as food;
  "add garlic to the split" adds a person called Garlic; "half a sugar" saves 1; "one
  tomorrow" is read as 1 in the morning by Door Run; "the friday report" is read as a due
  date; "Legos" is taken for Lagos; 圣地亚哥 is taken for San Diego.
- Big Climb takes the first of two piles said at once. Changing a kite's day cannot be
  undone. With five or more kites names are cut to six letters. Very long names end in "..".
- Far Windows holds one far city, and its sun and moon follow the clock, not the real
  sunrise.
- The built-in clock answers "what time is it in Tokyo"; Far Windows hears "can I call Sam in
  Tokyo" and "is it too late to call Tokyo" instead.
- "I spent $12.50 on lunch" fits Money Tank and Fair Split (once it has people), so the
  glasses ask which.
- Money Tank reads "1250 on lunch" as 12.50 when 1250 would be over a quarter of the budget:
  speech recognition writes "twelve fifty" that way. It shows 12.50, and it can be taken back.
  It drops spends older than 62 days and does not count spends in another currency.

## What was not tried

Real glasses, a real phone, LM Studio, a real voice, a noisy room, and an app used over
several days.

## Changed outside this lane's own files

- `bridge/glassapps/store.mjs`: the eight added to the lists of which apps come first.
- `bridge/glasses/app.js`: a sign for each of the eight in the list of apps.
- `bridge/test/showcase.test.mjs`, `bridge/test/make-samples.mjs`, `bridge/package.json`
  (the checks), `bridge/glasses/traditional.js` (made again).

## Words for README.md

> Eight apps that are pictures: Far Windows (is it day where they are?), Door Run (will
> you leave on time?), Big Climb (a pile of work as a mountain), Money Tank (what is left
> this month), Paper Kites (what you are waiting for), Fridge Shelf (what to eat first),
> Fair Split (who pays whom) and Coffee Round (whose turn it is).

## Words for docs/security.md

> What you tell these apps (names, amounts, what is in your fridge) is kept in that app's
> own file on your computer. It is not sent to the model or to any service.
