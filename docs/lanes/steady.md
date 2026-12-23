# Lane "steady": where it stopped (2026-12-22, about 22:50 UTC)

Stopped early: the weekly usage limit was reached. Branch `claude/lane-steady`, from `claude/lane-joined` d668ade.
The newest development branch is **not** merged in.

## Done: four repairs, all about a clock that is set back or a phone that slept

| What a person had | Now |
|---|---|
| A clock set back made a timer or focus session longer by the jump | It keeps its length |
| A focus round and its rest both ended while the phone slept, and a rest began hours later | No late rest |
| A clock set back left an old calendar in place, or kept an app out of a connector | Read and allowed again |
| A clock set back repeated an old model-service status, and stopped an app's own timers, for as long as the jump | Neither does |

Checks: `bridge/test/week-clock.test.mjs`, six checks. All six fail without the repairs. Full `npm test` on Linux with
them: 2373 pass, 0 fail, 4 skipped. **Not reviewed** by anybody who did not write them, not tried in the simulator.

## Not finished: measuring

`test/measure/` holds the tools as the helpers left them (`rig.mjs` is lane-instant's, unchanged). No speed, traffic or
idle-load numbers were reported, so there is no before/after table and nothing was repaired there.

One run of `test/measure/week/week.mjs` (5,000 requests, 207 s, stand-in model), read from its output, not repeated:
no problems reported, no request asked of the model twice, open files 34 to 54 and 44 after settling, heap 62 to 85 MB.
To look into: memory of the whole process went from 175 to 670 MB and was 586 MB after settling, cause not known; the
program's log grew by about 70 bytes a question. A helper's script, so check it before relying on it.

## Not tried

Real glasses, a phone, LM Studio, Windows, a Mac, a real sleep or clock change.

## For README.md, if wanted

Tried with a moved clock and stand-ins: timers, focus sessions and the calendar after the computer's clock is set back.

## The last shift (23 December): the checks of each joined head

The last head run whole, `5320acff`: Node 22.24.0 and 20.17.0 with no network, 4244 pass, 0 fail, 5 skipped on each;
`real-day`, `real-start`, and an update from the released 0.5.0 (to a made-up 0.5.1) with the apps switch off after it.

Faults in the app that these runs found, repaired here or by the lane that owns them:

- On Node 20.17 a download through a proxy ended the program.
- With a proxy set, the first request to a cloud service went around it (no key or words in it).
- With no network at all, the address lookup answered `0.0.0.0`.
- Before those: a damaged `remembered.json` switched reminders off.

Many checks passed only at some hours, in some time zones, or on a machine that was not busy. They now set their own
time, zone or longer wait. A file-age check or two still fails when the clock is faked with libfaketime; that is the
faking, not the app.

The scripts of these runs were kept outside the repository and are gone with the session. To do the same again: `npm test`
on both Node versions in a network of its own (`unshare -n`, loopback up), then `test/real-day.mjs`, `test/real-start.mjs`,
and a copy of `real-start.mjs` whose first installed version is `origin/main`.

Not tried: real glasses, a phone, LM Studio, Windows, a Mac, a real proxy.
