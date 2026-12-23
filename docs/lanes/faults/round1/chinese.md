# Test round 1, Chinese. Head tested: 941d1a52

Stand-in model and speech-to-text only; no real glasses, no simulator. "Say X" is tap, speak X, tap.
"Repeated" means a second helper saw it too. Home By (几点下班) is lane-flagship's.

## Home By (tested at 11:00, 14:00 and 17:00, no or empty calendar)

- **a lot, repeated**: "晚上十二点下班". Expected 24:00. Seen: leaving time kept as 12:00 noon.
- **a lot, repeated**: at 11:00 "中午十二点下班". Expected leave 12:00. Seen: 12:30, "比12:00晚30分钟", an invented appointment 12:00-12:30.
- **a lot, repeated**: "写报告45分钟，差一刻六点下班". Expected 17:45. Seen: 18:00 and an invented 30-minute task "差刻".
- **a lot, repeated**: "写报告两小时，我要加班到九点". Expected leave 21:00. Seen: 21:30 and an appointment "加班". "今天干到八点" gives a task "干" (seen once).
- **a lot, repeated**: "写报告俩小时" / "俩钟头". Expected 120 minutes. Seen: a task of 30 minutes named with the whole sentence.
- **a lot, repeated**: "六点以前要走". Expected leave 18:00. Seen: appointment "以前要走" 18:00-18:30.
- **a lot, repeated**: "再过半小时下班" / "一小时后下班". Expected a leaving time. Seen: tasks "过" and "后下班", no leaving time.
- **a lot, repeated**: nothing to do, "六点下班". Expected it to be acknowledged. Seen: the empty card again, only "上滑：撤回".
- somewhat: "下午五点下班之前写完报告，要40分钟". Seen: appointment "下班之前写完报告" at 17:00, home 17:40.
- somewhat: "早上九点下班" said at 14:00. Seen: leave 21:00 and a task "早上". "报告还要一个小时" names the task "报告还".
- somewhat: the example line and the next sentence run together on the empty card.
- somewhat: inside Home By, "几点能下班" answers "什么也没添加" instead of the time.
- little: one app, several names (几点下班, 可以下班, 下班时间, 几点能下班？).

## Traditional (zh-Hant)

- **a lot, repeated**: "開始翻譯" lists all languages in simplified characters (features/languages.mjs).
- somewhat, repeated: "做一個數喝水的應用程式" titles it 數喝水的应用.
- somewhat, repeated: included apps use “” where 「」 is meant (幾點下班, 爬大山, 紙風箏, 公平分帳, 出門賽跑); 爬大山 also 活兒 and a simplified hint while listening.
- somewhat: no calendar, "打開下個會議": “連接” and 添加 (expected 「連接」, 加入). The computer's "怎麼連接日曆" answer has “” too.
- somewhat: "拍照" says 沒有攝像頭 (Taiwan: 相機) with “圖片” in “”.
- somewhat: 我的內容 says 文件 for a computer file (檔案); 語音辨識 list says 普通話 (國語).
- somewhat: 兩小時計劃 in the app list and help, 計畫 in the app's own header.
- little: 示例 for 範例; 每屏 for 每個畫面; 單詞 for 單字; 地址 for 網址; 銀行卡號 for 金融卡/信用卡號.
- little: the computer's app previews show "4:10 PM".
- little: with a custom speech command failing, an English error stands above 輕點再試一次.

## Simplified, other screens

- somewhat: notes off, "我的笔记" says "没有记下：记事功能没有打开" though nothing was being written.
- somewhat: computer 应用 tab previews show English "4:10 PM", "10:30 AM - 11:00 AM".
- little: 笔记 and 记事 name one thing. Home "打开应用" goes to the model ("有什么应用" works).

## Spoken sentences

London time, about 04:00. Timers, same-day reminders, 明天/后天/大后天/下礼拜一, shopping list add, tick,
delete and clear, and ordinary remarks behaved.

- **a lot**, repeated: "提醒我下午两点和四点喝水". Seen: a 2:00 PM reminder and "四点" taken by a tea app; after the swipe-up undo no reminder is left.
- **a lot**, repeated: "提醒我五点开会", "不对，是六点", "撤回". Expected five back. Seen "已恢复。" and then no reminder at all.
- **a lot**, repeated (with no reminder saved): "明天有什么提醒" / "吃药的提醒是几点" go to the model, which cannot know.
- somewhat: "撤回" after a new timer says "已恢复。" though it was removed. Repeated.
- somewhat: "看一下提醒" with reminders running says there is no timer named "一下". Repeated.
- somewhat: "停表", "秒表停一下" leave the stopwatch running. Repeated.
- somewhat: "加到清单：牛奶" with no list yet: "没听明白". The app itself suggests "加牛奶". Repeated.
- somewhat: "礼拜五下班前提醒我交周报" offers 上午9:00 on Friday.
- somewhat: "六点下班", "五点半下班" outside Home By go to the model.
- somewhat: "算了" right after a timer says "好的" and the timer goes on (the agreed rule: only 撤回 undoes; the reply could say so). Repeated.
- somewhat: "撤回" after a failed add, and "刚才那个不算" after a tick, do nothing.
- somewhat: "下午五点提醒我，不对不对，五点半提醒我取快递" and "…开会，不对是后天" are refused, nothing set.
- somewhat: "三点开会，提前十分钟提醒我", "圣诞节那天提醒我送礼物" go to the model; "下个月三号提醒我交房租" asks which day.
- somewhat: "聽日下午三點提醒我開會", "一个字头之后叫我开会", "两粒钟后提醒我出门" go to the model.
- somewhat: "不对是豆浆" after deleting 牛奶 changes nothing.
- somewhat: holding to talk while Home By asks about your day: the app does not get the words; a tap does.
- little: "还有几个计时器", "关掉" go to the model. Home By keeps a leaving time without saying "记下了" and writes "3:00" without 下午. "撤回" inside Home By does nothing.
