# lane-flagship: Home By

A glasses app that shows when you can really go home: one big time, counted by code from
the calendar, the to-do list and what was said. No model and no cloud.

- App: `bridge/glassapps/included/home-by/`. Pictures (Even's simulator, made-up data): `docs/lanes/flagship/`.
- Checks: `bridge/test/newapp-home-by*.test.mjs`. One of them is a second calculation written
  separately; it agreed with the app on 10,000 random days.
- Also changed: the app lists (`store.mjs`, `glasses/app.js`, `panel/`), a `parts` helper in the
  checks' stand-in (`test/fixtures/glassapp.mjs`), README.md, docs/apps.md, docs/security.md.

## Open

- A short nonsense phrase still becomes a task ("Delete" removes it).
- Chinese screens show "PM", as every screen of CanUEven does.
- The task screen and the spoken answers still say "over" and "to spare".
- The sample day's times move with the time of day.
- The random days do not cover tasks for tomorrow, the "done?" question or Delete after a tap.
- Not tried: real glasses, LM Studio, real voices, real calendar or to-do services.
