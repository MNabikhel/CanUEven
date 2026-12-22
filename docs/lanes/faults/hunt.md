# Faults the hunt found (lane-hunt), 2026-12-22

Each was found by one helper and repeated by a second from the description alone. "Sent" means
the lane that owns the file has it; look there before repairing.

## Round 1, sent to owners

- Timers (lane-talk, repaired in afbc360 on claude/lane-talk): "set a timer for five minutes
  from now", "for 1 day", "for one thousand seconds" became a clock alarm hours away;
  "ten to midnight" set 10:00; 定一个一小时二十的计时器 lost the 20 minutes; "set a timer for about
  five minutes" reached the model. No general catch for an unread "set a timer" yet.
- To-do list connected, kept/connectors.json unreadable: list sentences go to the model
  (lane-connect-more, repaired in 11bc980).
- Full disk: a glasses app shows "Done today", nothing is saved, the glasses say nothing
  (lane-repair-keeping). glassapps/runner.mjs writeData: a soft problem on the open screen.
- Unreadable kept/connectors.json: the Apps list answers 500 and no app can be built
  (lane-repair-keeping). features/builder.mjs 'GET own-apps', server.mjs looksUp/connected().
- Ready Together drops the ninth dish without a word; said last, the longest dish is missed and
  the dinner time is wrong (lane-repair-keeping). included/ready-together/app.js take().
- Promises: "by the 31st" said in a 30-day month is kept with no day (lane-repair-keeping).
  included/promises/app.js ofMonth().
- For whoever joins lane-instant-apps (2b45813): builder/recipes.mjs ZH_RENAME renames an open
  app to junk ("改名称为晨练" -> "称为晨练"; "改名了没有" -> "了没有"). Use 改名(?:称|稱)?(?:为|叫|成).
  And NOT_AN_EVENT misses "ahead of".
