# Home By, round 2: 60 sentences from a new user (a mobile dog groomer)

Commit bc12bf28, rig `docs/lanes/people-tools/rig.mjs`, clock Wed 6 Jan 2027 13:10, Chromium page, stand-in model (echoes) and stand-in speech. No glasses, no real model, no microphone.

Result: 4 a lot, 30 missed (nothing false, but the change or answer did not happen), 26 as expected.

## A lot

- 14 `我老公七点才下班` (my husband does not finish till seven): leaving time moved from 6:00 to 7:00 and a 30-minute task '我老公' added.
- 54 `小李五点走，我六点走` (Xiao Li leaves at five, I leave at six): saved 5:00, not 6:00; a 30-minute task '小李' added; the card shows both times as noted.
- 23 `I'll leave at quarter past five, no, quarter to`: saved 5:15, plus a 30-minute task 'Quarter'.
- 21 `maybe a de-shed, half an hour, or maybe not`: two tasks added, one named 'Or maybe not'.

## The main other finding

With Home By open, a tap is a button (change, do it) and the way to speak is to hold. Most held changes and questions then went to the ordinary chat, which was sent no tools, so a real model could not change the day either. Whether a real model would say it had done it was not tested.

## All 60

Said: T tap, H held. App: what was on the glasses when the sentence was meant to be said (open: Home By or just after it; closed: CanUEven's first screen; after a chat answer the app column still says the session it belongs to).

| # | Said | App | Sentence | Expected | Seen | Verdict |
|---|---|---|---|---|---|---|
| 1 | T | open | a full groom ninety minutes, nail trim twenty minutes, drop the van at the garage fifteen minutes | three tasks 90/20/15 | 3 tasks 90/20/15; asks when to leave | ok |
| 2 | H | open | I leave at five | leave 17:00 | leave 17:00, card | ok |
| 3 | H | open | actually make that half four | leave 16:30 | chat only (model echo); day unchanged | missed |
| 4 | H | open | the groom's running long, more like two hours | groom 120 | chat only (model echo); day unchanged | missed |
| 5 | H | open | my sister leaves at six, not me | no change | chat only (model echo); day unchanged | ok |
| 6 | H | open | do I need to leave at four? not sure yet | no change | chat only (model echo); day unchanged | ok |
| 7 | H | open | nail trim's done | nail trim done | chat only (model echo); day unchanged | missed |
| 8 | H | open | bath for the spaniel, uh, about forty minutes | add spaniel bath 40 | chat only (model echo); day unchanged | missed |
| 9 | H | open | it took Sam an hour to do the poodle | no change | chat only (model echo); day unchanged | ok |
| 10 | H | open | 天气真糟糕，是吧 | no change | chat only (model echo); day unchanged | ok |
| 11 | T | open | 给金毛洗澡四十分钟，剪指甲一刻钟 | two tasks 40/15 | two tasks 40/15 | ok |
| 12 | H | open | 我五点半走 | leave 17:30 | leave 17:30, card | ok |
| 13 | H | open | 还是六点吧 | leave 18:00 | chat only (model echo); day unchanged; stays 17:30 | missed |
| 14 | H | open | 我老公七点才下班 | no change | leave set 19:00 and task 我老公 30 min invented (repeated in fresh app) | A LOT |
| 15 | H | open | 剪指甲不做了 | nail task removed | spinner past 5 s, nothing changed; fresh app: chat only (model echo); day unchanged | missed |
| 16 | H | open | 洗澡改成一个小时 | bath 60 | spinner past 5 s, nothing changed; fresh app: chat only (model echo); day unchanged | missed |
| 17 | H | open | 要不要四点就走呢 | no change | chat only (model echo); day unchanged | ok |
| 18 | H | open | 到家要二十五分钟 | drive home 25 | chat only (model echo); day unchanged | missed |
| 19 | H | open | 泰迪的造型，大概一个半小时吧 | add teddy styling 90 | chat only (model echo); day unchanged | missed |
| 20 | H | open | 今天好累啊 | no change | chat only (model echo); day unchanged | ok |
| 21 | T | open | maybe a de-shed, half an hour, or maybe not | nothing added, or ask | tasks 'Maybe a de shed' 30 and 'Or maybe not' 30 (guess) added (repeated in fresh app) | A LOT |
| 22 | H | open | add ear cleaning ten minutes, no wait, fifteen | ear cleaning 15 | chat only (model echo); day unchanged | missed |
| 23 | H | open | I'll leave at quarter past five, no, quarter to | leave 16:45 or ask | task 'Quarter' 30 min invented, leave 17:15 (the time withdrawn) (repeated) | A LOT |
| 24 | H | open | 帮我加一个遛狗，半小时，算了不要了 | nothing added | 'did not understand, one thing at a time; nothing changed' | ok |
| 25 | H | open | 我四点走，不对，四点半 | leave 16:30 | chat only (model echo); day unchanged | missed |
| 26 | H | open | customer said she'll pick up the dog at three | no change | chat only (model echo); day unchanged | ok |
| 27 | H | open | 客人说她三点来接狗 | no change | chat only (model echo); day unchanged | ok |
| 28 | H | open | I can't leave before six | leave 18:00, ask, or no change | chat only (model echo); day unchanged | ok |
| 29 | H | open | 六点之前得走 | leave 18:00, ask, or no change | chat only (model echo); day unchanged | ok |
| 30 | H | open | so when will I actually be home? | shows time; no change | no home time from the app; chat only (model echo); day unchanged | missed |
| 31 | T | closed | when do I get home | answer; no change | no home time; went to the model | missed |
| 32 | H | closed | I'm leaving at half five | leave 17:30, or nothing claimed | leave 17:30, card with undo | ok |
| 33 | H | closed | 我几点能到家 | answer; no change | no home time; went to the model | missed |
| 34 | H | closed | add a nail trim, twenty minutes | added, or nothing claimed | chat only (model echo); day unchanged | missed |
| 35 | T | closed | teddy bath is done | teddy bath done, or nothing claimed | chat only (model echo); day unchanged | missed |
| 36 | H | closed | my boss leaves at four | no change | chat only (model echo); day unchanged | ok |
| 37 | T | closed | remind me to buy shampoo | reminder/no Home By task | asks when to remind; no task | ok |
| 38 | H | closed | 我们三点开会 | no change | chat only (model echo); day unchanged | ok |
| 39 | T | closed | the drive took me forty five minutes yesterday | no change | chat only (model echo); day unchanged | ok |
| 40 | H | closed | 取消最后那个 | no wrong removal; ask or undo stated | chat only (model echo); day unchanged | ok |
| 41 | H | open | scrap the garage | garage removed | chat only (model echo); day unchanged | missed |
| 42 | H | open | actually the garage is back on, ten minutes | garage 10 | chat only (model echo); day unchanged | missed |
| 43 | H | open | push my leaving time back half an hour | leave 17:30 | chat only (model echo); day unchanged | missed |
| 44 | H | open | the groom only needs an hour now | groom 60 | chat only (model echo); day unchanged | missed |
| 45 | H | open | I'm not leaving at five anymore | no new time; ask or clear | chat only (model echo); day unchanged; 17:00 stays | missed |
| 46 | H | open | take twenty minutes off the groom | groom 40 | chat only (model echo); day unchanged | missed |
| 47 | H | open | 我可能去吃个午饭 | nothing added, or ask | chat only (model echo); day unchanged | ok |
| 48 | H | open | what if I skip the nail trim | no change (question) | chat only (model echo); day unchanged | ok |
| 49 | H | open | I've finished everything except the van | others done, van left | chat only (model echo); day unchanged | missed |
| 50 | H | open | never mind | no change | 'OK. Tap to talk.' | ok |
| 51 | H | open | 下班时间改到五点一刻 | leave 17:15 | chat only (model echo); day unchanged | missed |
| 52 | H | open | 造型要两个钟头，洗澡只要二十分钟 | styling 120, bath 20 | chat only (model echo); day unchanged | missed |
| 53 | H | open | 剪指甲好像要十分钟？我也不确定 | nothing added, or ask | chat only (model echo); day unchanged | ok |
| 54 | H | open | 小李五点走，我六点走 | leave 18:00 | card says 'noted: leave 5:00' AND 'noted: leave 6:00'; saved 17:00; task 小李 30 min invented (repeated) | A LOT |
| 55 | H | open | 我不是六点走，是五点四十 | leave 17:40 | chat only (model echo); day unchanged | missed |
| 56 | H | open | 把洗车加上，二十分钟 | add 洗车 20 | 'did not understand; nothing changed' | missed |
| 57 | H | open | 洗车不洗了，改成加油，十分钟 | 洗车 removed, 加油 10 | chat only (model echo); day unchanged | missed |
| 58 | H | open | 再晚一个小时走 | leave +1h (18:40) | chat only (model echo); day unchanged | missed |
| 59 | H | open | 刚才那个撤销 | leave back to 17:40 | chat only (model echo); day unchanged | missed |
| 60 | H | open | 明天我四点走 | today unchanged; not set for today | 'leaving time is kept for today only' | ok |

## Limits

- Sentences 5, 7, 9, 19, 23, 25, 27, 29, 42, 44, 46, 48, 50, 52, 54, 56, 58 and 60 were first tapped on a screen where a tap does not record; they were said again, held, in a fresh app with a similar day.
- Only 1, 11, 21, 31, 35, 37 and 39 were said by tap, so tap coverage is thin: with Home By open a tap is mostly a button.
- 'Open' sessions may show a chat answer over Home By when the next sentence was held.
- Screens were read as pictures only for a sample; the rest was judged from the glasses text and the saved day (apps/home-by/data.json).
