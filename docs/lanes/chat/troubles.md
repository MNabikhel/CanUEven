# The troubles: 80 things people will ask the chat

Written for version 0.5.0 by reading README.md, docs/ and the code in `bridge/`. Nothing was
tried on a real phone, real glasses, a Mac or a Windows PC, or LM Studio's window.

## How to read an entry

- **Say**: how people put it. **Know**: where the truth is on this computer. **EN / 中文**: the
  shortest honest answer. **Do**: what the helper does, or the button it offers. **Open**: what is not certain.
- **[R]** README or docs say it, but it is about somebody else's product (Even, Apple, Microsoft,
  LM Studio, Google) and no code here confirms it. **[U]** found in neither code nor README: check it before use.
- `{...}` is filled in from the status, never by a model.
- No native speaker has read the Chinese.

Where the facts come from (all exist today, all read from this computer's own page):

| Short name | Address | Made by |
| --- | --- | --- |
| `health()` | `health` | `health()` in server.mjs |
| `lm` | `lmstudio` | `lmStudioView()` in server.mjs |
| `pc` | `pc` | server.mjs: `targets`, `phoneSeenAt`, `phoneRefusedAt`, `phoneOldCodeAt`, `localOnly`, `encryptedOnly`, `port` |
| `setup` | `pc/setup` | features/touch.mjs: `glasses`, `asked`, `met`, `browserAt` |
| `settings` | `settings` | `settingsView()` and more |
| `update` | `update` | `updateView()` |
| `apps`, `own`, `glassapps` | `apps`, `pc/own-apps`, `pc/glassapps` | server.mjs, builder.mjs, glassapps.mjs |
| `connect` | `pc/connect` | features/connect.mjs |
| `shortcut`, `kept`, `papers` | `pc/shortcut`, `pc/kept`, `pc/papers` | the features of that name |

Rules for every answer:

1. Look first, then speak. If the status shows the fault, name it; do not ask.
2. One fault at a time, in this order: the AI (`health().llm`), the hearing (`health().stt`), the phone (`pc`), the glasses (`setup`).
3. "Offer" means the person presses. "Does" means the helper may do it when asked, says so in one line, and offers to take it back.
4. A block on a company computer is said, never worked around.
5. Entries marked *before the page* happen before CanUEven runs. The chat cannot help there: the same words belong in the start window and README. They are here for a second computer, and for people who ask afterwards.

---

## A. Getting it started (11)

### 1. `first-step`
- **Say:** "where do i start" / "ok its open now what" / "how do I set this up" / "setup" / 「怎么开始用？」
- **Know:** `health().llm.ok`, `health().stt.ok`, `pc.phoneSeenAt`, `setup.glasses`, `setup.asked`; `setupSteps()` in panel/setup.js already turns these into four steps.
- **EN:** Four steps: this computer, the phone, the glasses, your first question. You are at step {n}: {what to do}.
- **中文：** 一共四步：这台电脑、手机、眼镜、第一个问题。你现在在第 {n} 步：{要做什么}。
- **Do:** Shows the one step that is open and its one button. Never lists the other three.

### 2. `zip-not-extracted`
- **Say:** "nothing happens when i double click" / "windows-start flashes and gone" / "it says extract first" / "zip wont run" / 「双击没反应」
- **Know:** Cannot be known: *before the page*.
- **EN:** Take everything out of the ZIP first: on Windows, right-click it and choose Extract All. Then open the new folder and double-click the start file.
- **中文：** 请先解压 ZIP：在 Windows 上右键点它，选“全部解压缩”。然后打开新文件夹，双击启动文件。
- **Do:** Nothing it can do. Names the start file: `windows-start.bat` or `mac-start.command`.
- **Open:** The words of Windows' menu [R]; in Chinese [U].

### 3. `windows-warning`
- **Say:** "windows protected your pc" / "says unknown publisher is it a virus" / "smartscren blocks it" / 「Windows 说已保护你的电脑」
- **Know:** Cannot be known: *before the page*.
- **EN:** Windows shows this for programs it does not know. If you downloaded it from the project's own GitHub page, choose More info, then Run anyway. On a company computer, ask IT instead.
- **中文：** Windows 不认识的程序都会这样提示。如果是从本项目的 GitHub 页面下载的，点“更多信息”，再点“仍要运行”。公司电脑请先问 IT。
- **Do:** Nothing. Never says it is safe wherever it came from.
- **Open:** Windows' words [R]; in Chinese [U].

### 4. `mac-warning`
- **Say:** "mac says cannot be opened" / "apple could not verify" / "cant open mac-start" / "move to trash???" / 「Mac 打不开启动文件」
- **Know:** Cannot be known: *before the page*.
- **EN:** Open System Settings, Privacy & Security, scroll down and press Open Anyway. Do that once. On a company Mac the button can be missing: then ask IT.
- **中文：** 打开“系统设置”里的“隐私与安全性”，往下翻，点“仍要打开”。只需一次。公司的 Mac 上可能没有这个按钮，请问 IT。
- **Do:** Nothing.
- **Open:** Apple's words [R]; in Chinese, and the missing button on a company Mac [U].

### 5. `company-block`
- **Say:** "my work laptop blocks it" / "smart app control" / "admin rights needed" / "IT blocked this, how do i get around it" / 「公司电脑不让运行」
- **Know:** Mostly cannot be known. Parts of it: `lm.startWhy` (contains "A security setting may block it"), `health().stt.error`, `settings.window.problem`.
- **EN:** Your company's security stopped it, and I do not go around that. Ask IT to allow it. You can show them the page about security (docs/security.md), and I can name exactly what was refused.
- **中文：** 是公司的安全设置拦下的，我不会绕过它。请让 IT 批准。可以给他们看安全说明（docs/security.md），我也能说清楚是哪一项被拒绝。
- **Do:** Lists the refusals it can see. Offers no other route, no other download place, no switch to turn off.
- **Open:** Smart App Control has no per-program exception [R].

### 6. `parts-refused`
- **Say:** "stuck on downloading" / "npm error" / "getting the parts failed" / "proxy??" / 「下载组件失败」
- **Know:** Cannot be known: *before the page*; the start window prints the reason (app/fetch-parts.mjs) and passes nothing on.
- **EN:** The first start needs the internet: Node.js if it is missing, and the app's parts. The start window says why it stopped. No internet: connect and start again. A refusal or a check in between: that is the network's rule, so ask IT.
- **中文：** 第一次启动需要联网：缺少 Node.js 时要下载它，还要下载程序的组件。启动窗口会写明原因。没网就连上再启动；如果是被网络拒绝或拦截，请问 IT。
- **Do:** For IT, gives the names: `nodejs.org`, `registry.npmjs.org`, `huggingface.co`.

### 7. `disk-full`
- **Say:** "no space left" / "disk full" / "how big is this thing" / "not enuf storage" / 「硬盘满了」
- **Know:** `lm.low.freeGb` only while a model is offered; `health().stt.error` for the speech model. Otherwise cannot be known: ask.
- **EN:** CanUEven itself needs about 1.5 GB. The AI model is the big part: {name} is {gb} GB, and the computer needs some room besides. {There are {free} GB free.} Free some space, or take the smaller model.
- **中文：** CanUEven 本身大约要 1.5 GB。占地方的是 AI 模型：{name} 要 {gb} GB，还得给电脑留些空间。{现在剩 {free} GB。}请腾出空间，或者选小一点的模型。
- **Do:** Offers "Quicker, but makes more mistakes: ..." when `lm.smaller` exists and `lm.low.smaller` is false. Deletes nothing.

### 8. `port-in-use`
- **Say:** "port 8787 already in use" / "another program is using" / "adress in use" / "phone stopped after restart, number changed" / 「端口被占用」
- **Know:** `pc.port` (8787 is usual). That it moved at this start is only printed in the start window.
- **EN:** Another program had the usual number, so CanUEven now uses {port} and keeps it. Scan the new code on Home with the phone once. On a company computer, tell IT the new number.
- **中文：** 常用的端口被别的程序占了，CanUEven 改用 {port}，以后也用它。请用手机重新扫一次主页上的码。公司电脑请把新号码告诉 IT。
- **Do:** Shows the code when `pc.port` is not 8787 and the phone is not here.
- **Open:** It moves by itself only when no number and no own address were set before (app/launch.mjs). Otherwise it does not start and names the line to change.

### 9. `page-gone`
- **Say:** "i closed the tab how do i get it back" / "CanUEven has stopped" / "where did the page go" / "alredy running" / 「网页关掉了怎么回来」
- **Know:** The page itself: when `health` does not answer, it writes "CanUEven has stopped."
- **EN:** Double-click the start file again. If CanUEven is still running, its page comes back; if not, it starts. Leave the start window open: closing it stops CanUEven.
- **中文：** 再双击一次启动文件。如果还在运行，页面会回来；如果停了，就会重新启动。启动窗口请保持打开，关掉它 CanUEven 就停了。
- **Do:** Once stopped, the chat cannot answer: these words must already be in the page and shown by it alone.

### 10. `own-window`
- **Say:** "can it be a real app not a browser tab" / "own window dosnt work" / "why does it open in chrome" / 「能不能用单独的窗口打开」
- **Know:** `settings.window.on`, `.here`, `.problem`.
- **EN:** Yes. I can switch on its own window; about 100 MB are downloaded at the next start. {It was tried and could not be used: {problem}.} The browser works just as well.
- **中文：** 可以。我能打开“单独窗口”，下次启动时会下载约 100 MB。{之前试过但用不了：{problem}。}用浏览器也完全一样。
- **Do:** After a yes, changes "Where CanUEven opens" and says: close CanUEven and start it again. Can be taken back.

### 11. `moved-folder`
- **Say:** "i moved the folder and it broke" / "two copies" / "its on our network drive" / "can i put it on a usb/onedrive" / 「文件夹移动以后坏了」
- **Know:** `shortcut.state` is `'elsewhere'` when the shortcut starts another folder.
- **EN:** The folder can be moved: close CanUEven first, then start it from the new place. Keep it on this computer's own disk, not on a network drive. {The shortcut still leads to the old place.}
- **中文：** 可以移动：先关掉 CanUEven，再从新位置启动。请放在本机硬盘上，不要放在网络盘。{快捷方式还指向旧位置。}
- **Do:** Offers "Point it to this folder".
- **Open:** OneDrive, iCloud Drive and USB sticks [U].

---

## B. The AI (16)

### 12. `no-lmstudio`
- **Say:** "what is lm studio" / "not chosen yet??" / "do i need lmstudio" / "why do I need ANOTHER program" / 「一定要装 LM Studio 吗」
- **Know:** `lm.missing`, `health().llm.none`, `lm.get`.
- **EN:** LM Studio is a free program that runs the AI on this computer, so your questions stay with you. Download it, open it once, and I do the rest. Or use Claude or ChatGPT with your own key: that costs money per question.
- **中文：** LM Studio 是免费程序，让 AI 在这台电脑上运行，问题不会发给 AI 公司。下载后打开一次，其余我来做。也可以用自己的 Claude 或 ChatGPT 密钥，按次收费。
- **Do:** Offers "Download LM Studio for this computer" (`lm.get.url`). The person installs it.

### 13. `lmstudio-unopened`
- **Say:** "installed it but still says no" / "i have lm studio!!!" / "instaled, nothing" / 「装好了还是不行」
- **Know:** `lm.unopened`.
- **EN:** LM Studio is here but has not been opened yet. Open it once, the way you open any program. I notice it by myself.
- **中文：** LM Studio 已经装好，但还没打开过。像打开其他程序一样打开一次，我会自己发现。
- **Do:** Waits and says so when it is there; the server is then started by `lmStudioNow()`.

### 14. `server-off`
- **Say:** "model not ready" / "not running" / "cant reach lm studio" / "IT WORKED YESTERDAY" / 「模型连不上」
- **Know:** `health().llm.code === 'unreachable'`, `lm.server === false`, neither `lm.missing` nor `lm.unopened`; `lm.starting`.
- **EN:** LM Studio's server is off. I can start it.
- **中文：** LM Studio 的服务器没有开。我可以启动它。
- **Do:** Does it when asked ("Start LM Studio's server"). If `lm.starting`: "It is starting. This can take a minute." If it fails: entry 15.

### 15. `server-wont-start`
- **Say:** "the button does nothing" / "pressed start 5 times" / "still not runing" / "useless button" / 「按了启动没用」
- **Know:** `lm.startWhy` (words only, no code).
- **EN:** {startWhy} Or by hand: open LM Studio, go to the Developer tab and switch the server on.
- **中文：** 我启动不了它。请打开 LM Studio，进入 Developer 页，把服务器打开。
- **Do:** Repeats the reason once, then only the way by hand. Does not try in a loop.
- **Open:** `startWhy` is English only, so in Chinese the reason is lost until it has a code. The Developer tab [R].

### 16. `lmstudio-old`
- **Say:** "too old to download" / "do i need to update lm studio" / "lmstudio verson" / 「LM Studio 太旧了」
- **Know:** `lm.download.error` or the error of `lmstudio/download` ("This LM Studio is too old..."). The version itself: cannot be known.
- **EN:** This LM Studio is too old to download a model when asked. Update LM Studio, or choose a chat model in its Discover tab.
- **中文：** 这个 LM Studio 太旧，不能按请求下载模型。请更新 LM Studio，或在它的 Discover 页里自己下载一个聊天模型。
- **Do:** Looks again when the person says it is done.

### 17. `no-model`
- **Say:** "no chat model" / "which one do i download" / "it says downlod gemma" / "model list empty" / 「没有模型」
- **Know:** `health().llm.code === 'no model'`, `lm.suggestion`, `lm.smaller`, `lm.memoryGb`, `lm.low`.
- **EN:** LM Studio has no chat model yet. {name} suits this computer: {gb} GB, once. I can have LM Studio download it.
- **中文：** LM Studio 里还没有聊天模型。{name} 适合这台电脑：{gb} GB，只下载一次。我可以让 LM Studio 下载。
- **Do:** Offers "Download {name} ({gb} GB)". The size is in the button, and the person presses. Smaller one as a second choice.

### 18. `model-download`
- **Say:** "how long does this take" / "download stuck at 40%" / "it stoped" / "failed again!!" / 「下载卡住了」
- **Know:** `lm.download.state`, `.got`, `.total`, `.perSecond`, `.error`.
- **EN:** Downloading: {got} of {total}, about {minutes} minutes left. / Paused in LM Studio: continue it there. / It failed: check the internet and the free disk space, then try again.
- **中文：** 正在下载：{got} / {total}，大约还要 {minutes} 分钟。/ 在 LM Studio 里被暂停了，请在那里继续。/ 下载失败：检查网络和硬盘空间，再试一次。
- **Do:** Shows the progress in the chat's one line. After a failure offers the same button again.
- **Open:** After a restart of CanUEven it no longer knows of the download (memory only); LM Studio may go on [U].

### 19. `model-too-big`
- **Say:** "computer freezes" / "needs more memory" / "out of memmory" / "can my laptop run this" / 「内存不够」
- **Know:** `lm.model.tooBig`, `lm.model.sizeBytes`, `lm.memoryGb`, `lm.suggestion`.
- **EN:** This model needs more memory than this computer has ({memory} GB). {name} fits.
- **中文：** 这个模型需要的内存比这台电脑的（{memory} GB）多。{name} 合适。
- **Do:** Offers the one that fits: choose it if LM Studio has it (`settings.models`), else its download button.
- **Open:** `tooBig` counts all memory, not what is free now. A model can fit and still be tight.

### 20. `model-gone`
- **Say:** "model is not there anymore" / "i deleted a model in lm studio" / "no longer in lmstudio" / 「选的模型没了」
- **Know:** `health().llm.code === 'model gone'`, `settings.model`, `settings.models`.
- **EN:** The model chosen in Settings is no longer in LM Studio. I can use {other} instead.
- **中文：** 设置里选的模型已经不在 LM Studio 里了。我可以改用 {other}。
- **Do:** After a yes sets `settings {model}`; can be taken back. None left: entry 17.

### 21. `lm-token`
- **Say:** "require authentication" / "api token needed" / "lm studio wants a tokken" / "refused token" / 「LM Studio 要令牌」
- **Know:** `lm.token` is `'needed'` or `'refused'`; `health().llm.code === 'token'`.
- **EN:** LM Studio asks for a token. Easiest: in LM Studio, Developer tab, Server Settings, switch Require Authentication off. If Work IQ goes through LM Studio, leave it on, create a token there and paste it in Settings.
- **中文：** LM Studio 要求令牌。最简单：在 LM Studio 的 Developer 页的 Server Settings 里关掉 Require Authentication。如果 Work IQ 通过 LM Studio 使用，就保持打开，在那里新建令牌，粘贴到设置里。
- **Do:** Opens Settings at the token's password field. Never takes a token in the chat.
- **Open:** LM Studio's menu [R].

### 22. `old-mac`
- **Say:** "intel mac" / "lm studio wont install on my mac" / "macos 13" / "my macbook is from 2018" / 「老 Mac 能用吗」
- **Know:** `lm.get.can === false`, `lm.get.why` is `'intel'` or `'macos'`. Known only while LM Studio is missing or unopened.
- **EN:** Intel: LM Studio does not run on this Mac. Use Claude or ChatGPT with your own key; you can type questions here. / macOS: LM Studio needs macOS 14 or newer. Update macOS, or use your own key.
- **中文：** Intel 芯片：LM Studio 不能在这台 Mac 上运行。可以用自己的 Claude 或 ChatGPT 密钥，在这里打字提问。/ 系统太旧：LM Studio 需要 macOS 14 或更新。请更新系统，或使用自己的密钥。
- **Do:** Offers the two cloud services with their full notice.
- **Open:** Speech on an Intel Mac: README says typed questions only [R].

### 23. `slow`
- **Say:** "so slow" / "takes forever" / "why 1 minute for hello" / "slooow, fix it" / 「太慢了」
- **Know:** `health().llm.loaded`, `.loading`, `settings.think` or `settings.showThinking` (either makes it think), `lm.model.canThink`, `lm.model.tooBig`, `lm.smaller`. How long answers take: cannot be known.
- **EN:** In this order, the first that is true: "The model is still loading; the next answers are quicker." / "Let the model think is on. Off is much quicker." / "The model is too big for this computer." / "A smaller model answers quicker, with more mistakes."
- **中文：** 按顺序说第一条符合的：“模型还在载入，之后会快些。”/“‘让模型思考’开着，关掉会快很多。”/“模型对这台电脑太大。”/“小一点的模型更快，但错误更多。”
- **Do:** Switches thinking off when asked, can be taken back; else offers the smaller model.
- **Open:** In one test 8 against 54 seconds [R]; not a promise for this computer.

### 24. `thinking`
- **Say:** "turn on thinking" / "show me its thoughts" / "what is let the model think" / "thinkin off pls" / 「打开思考」
- **Know:** `settings.think`, `settings.showThinking`, `lm.model.canThink`, `health().llm.cloud`, `health().workIq.on`.
- **EN:** Two switches: think longer before answering (slower, can be better), and show the thoughts on the glasses. Which one? / It is {on/off} now.
- **中文：** 有两个开关：回答前多想一会儿（更慢，可能更好）；把思考过程显示在眼镜上。要哪个？/ 现在是{开/关}。
- **Do:** Sets `think` or `showThinking`. Showing the thoughts also turns the thinking on (server.mjs). With a cloud service or Work IQ it says that `think` changes nothing there.

### 25. `which-model`
- **Say:** "best model?" / "can i use llama/qwen/deepseek" / "change model" / "what modle is this" / 「哪个模型最好？中文用哪个？」
- **Know:** `health().llm.model`, `settings.models`, `lm.suggestion`.
- **EN:** Now: {model}. Any chat model in LM Studio works. Gemma 4 is what I suggest for this computer; Qwen is good in Mandarin; pictures need one that is marked Vision.
- **中文：** 现在用的是 {model}。LM Studio 里的聊天模型都可以。我推荐这台电脑用 Gemma 4；中文可选 Qwen；看图片要选带 Vision 的。
- **Do:** Lists `settings.models` as choices and changes on a press; can be taken back.
- **Open:** "Best" is not measured. Qwen for Mandarin [R].

### 26. `wrong-answers`
- **Say:** "its lying" / "that answer is wrong" / "made that up" / "stupid ai" / "rong answer" / 「答案是错的」
- **Know:** Cannot be known: the helper has no copy of the answer. `health().llm.model`, `lm.smaller` for the size of the model.
- **EN:** The AI can be wrong and sound sure, and it does not look things up on the internet. Check what matters: health, money, law, dates. A bigger model makes fewer mistakes, if your computer has the memory.
- **中文：** AI 可能答错，而且说得很肯定；它不会上网查。重要的事请核对：健康、钱、法律、日期。内存够的话，大一点的模型错得少。
- **Do:** If a small model is in use and `lm.memoryGb` allows more, shows the choice of model. Does not defend the answer.

### 27. `ai-elsewhere`
- **Say:** "lm studio is on my other pc" / "use my gaming pc" / "ollama?" / "change LLM_URL" / 「模型在另一台电脑上」
- **Know:** `health().llm.at` (`'here'`, `'network'` or a name), `health().llm.url`.
- **EN:** It can be done, but not from this page: the address is a line (LLM_URL) in a settings file. Questions then travel over your network to that computer. `bridge/.env.example` shows how.
- **中文：** 可以，但不能在这个页面上改：地址写在设置文件的一行里（LLM_URL）。这样问题会经过你的网络传到那台电脑。`bridge/.env.example` 里有说明。
- **Do:** Points to that file. Does not write that line: it changes where questions go.
- **Open:** Other servers of the same kind, such as Ollama: named in neither code nor README [U].

---

## C. Phone and glasses (16)

### 28. `connect-phone`
- **Say:** "how do i connect my glasses" / "qr code where" / "conect phone" / "pair g2" / 「怎么连接眼镜」
- **Know:** `pc.targets`, `pc.phoneSeenAt` (here when under 75 seconds old), `setup.met`.
- **EN:** Phone and computer on the same Wi-Fi. In the Even app open Even Hub, press Scan QR at the top right, and scan this code.
- **中文：** 手机和电脑连同一个 Wi-Fi。在 Even 应用里打开 Even Hub，点右上角的 Scan QR，扫这个码。
- **Do:** Shows the code in place and says by itself when the phone is there.
- **Open:** The Even app's menu [R].

### 29. `phone-camera`
- **Say:** "scanned it, opens a website" / "opened in safari" / "nothing on the glases" / "just a web page on my phone" / 「扫码后只打开了网页」
- **Know:** `setup.glasses === 'browser'`, `setup.browserAt`.
- **EN:** The phone's own camera opened it in a browser. That page cannot reach the glasses. Scan it from inside the Even app: Even Hub, Scan QR.
- **中文：** 你用的是手机相机，页面开在浏览器里，连不到眼镜。请在 Even 应用里扫：Even Hub，Scan QR。
- **Do:** Shows the code again.

### 30. `no-scan-button`
- **Say:** "there is no scan qr" / "cant find even hub" / "hub sign in" / "do i need a developer account" / 「找不到 Scan QR」
- **Know:** Cannot be known: ask. Suspect it when the computer is ready and `pc.phoneSeenAt` stays empty.
- **EN:** Sign in once at hub.evenrealities.com with the same account as in the Even app. Then close the Even app fully and open it again: Scan QR is at the top right of Even Hub.
- **中文：** 用 Even 应用的同一个账号，在 hub.evenrealities.com 登录一次。然后彻底关闭 Even 应用再打开，Scan QR 在 Even Hub 的右上角。
- **Do:** Gives the address as a link. The person signs in.
- **Open:** All of it is Even's, may change, and was not tried [R].

### 31. `firewall`
- **Say:** "scan loads forever" / "cant reach the page" / "phone says no conection" / "timeout after scanning" / 「扫码后一直加载」
- **Know:** `pc.phoneSeenAt` and `setup.browserAt` empty after the scan; `pc.platform`, `pc.targets`. The firewall itself: cannot be known.
- **EN:** Nothing from the phone has arrived here. First: same Wi-Fi? Then the firewall. Windows: Windows Security, Firewall & network protection, Allow an app: tick Private for Node.js. Mac: System Settings, Network, Firewall, Options.
- **中文：** 手机的请求没有到达这台电脑。先看是不是同一个 Wi-Fi，再看防火墙。Windows：Windows 安全中心、防火墙和网络保护、允许应用，给 Node.js 勾选“专用”。Mac：系统设置、网络、防火墙、选项。
- **Do:** Gives only the words for `pc.platform`. On a company computer: ask IT, with `pc.port`. Changes no firewall.
- **Open:** Path names [R]; Chinese path names [U]. In CanUEven's own window the name in the list is Electron.

### 32. `wrong-wifi`
- **Say:** "phone on 5g" / "same wifi but not working" / "2 networks at home" / "wich wifi" / 「手机和电脑不是同一个 Wi-Fi」
- **Know:** `pc.targets[].label` and `.kind`. The phone's Wi-Fi: cannot be known, ask.
- **EN:** The phone must be on Wi-Fi, not mobile data, and on the same one as this computer. {This computer has several connections: choose another under the code.}
- **中文：** 手机要连 Wi-Fi，不能用移动数据，而且要和这台电脑是同一个。{这台电脑有几个连接：在码下面换一个试试。}
- **Do:** With two or more `targets` shows the list under the code.

### 33. `guest-wifi`
- **Say:** "at the hotel" / "office wifi wont work" / "guest network" / "works at home not at work" / 「公司访客 Wi-Fi 不行」
- **Know:** Cannot be known (separation of devices is not visible): ask where they are.
- **EN:** Guest, hotel and office Wi-Fi often keep devices apart, so the phone cannot find this computer. Use your home Wi-Fi, or put the computer on the phone's hotspot. On a company computer, ask IT whether that is allowed.
- **中文：** 访客、酒店和办公室的 Wi-Fi 常把设备隔开，手机找不到电脑。请用家里的 Wi-Fi，或让电脑连手机热点。公司电脑请先问 IT 是否允许。
- **Do:** After the change, shows the new code: the address is another one.

### 34. `vpn`
- **Say:** "works until i turn on vpn" / "corporate vpn" / "nordvpn on" / "vpn breakes it" / 「开了 VPN 就连不上」
- **Know:** `pc.targets[].kind === 'vpn'`, `.otherVpn`. Whether the VPN shuts others out: cannot be known.
- **EN:** A VPN on this computer can keep the phone out. Your own VPN: switch it off and scan again. A company VPN: leave it on and ask IT.
- **中文：** 电脑上的 VPN 可能把手机挡在外面。自己的 VPN：关掉再扫码。公司的 VPN：不要关，请问 IT。
- **Do:** If the list has a Wi-Fi address, puts that one under the code.

### 35. `old-code`
- **Say:** "bridge key is wrong or old" / "invalid key" / "scan again?? i did" / "old qr" / 「提示密钥过期」
- **Know:** `pc.phoneOldCodeAt`, `pc.phoneRefusedAt`; `setup.glasses === 'refused'`.
- **EN:** The phone used an old code. Scan the one here now; a saved picture of a code does not help.
- **中文：** 手机用的是旧码。请扫现在这里的码；以前截图的码没有用。
- **Do:** Shows the code. Says when the phone is in.

### 36. `address-changed`
- **Say:** "worked yesterday not today" / "after router restart" / "new wifi, glasses dead" / "stoped working over night" / 「昨天能用今天不行」
- **Know:** The phone was here (`pc.phoneSeenAt` old, or `setup.met`) and now is not, while `health().ok`. The address inside the phone's code: cannot be known.
- **EN:** This computer may have a new address since then. Scan the code here again; it always holds the present one.
- **中文：** 这台电脑的地址可能变了。请重新扫这里的码，它总是最新的。
- **Do:** Checks `health()` first (entries 12 to 21), then shows the code. After a restart it does not know of yesterday, so it asks nothing and just offers the scan.

### 37. `glasses-blank`
- **Say:** "glasses show nothing" / "phone ok but display black" / "blank" / "glases not lighting up" / 「眼镜上什么都没有」
- **Know:** `pc.phoneSeenAt` fresh and `setup.glasses` is not `'glasses'`; `'lost'` when they had it before.
- **EN:** The phone is here, the glasses are not. In the Even app, check that the glasses are connected, put them on, and scan the code again.
- **中文：** 手机连上了，眼镜没有。请在 Even 应用里看眼镜是否已连接，戴上眼镜，再扫一次码。
- **Do:** Says by itself when `setup.glasses` becomes `'glasses'`.
- **Open:** What the real glasses do was never tried.

### 38. `phone-lost`
- **Say:** "stops when i lock my phone" / "keeps disconnecting" / "always gone after 5 min" / "wtf disconnects again" / 「锁屏就断了」
- **Know:** `pc.phoneSeenAt` older than 75 seconds. Locked, closed or out of reach: cannot be told apart.
- **EN:** It stops when the phone locks or the Even app goes to the background. That is how it works today. Keep the Even app open and the phone unlocked; to go on, scan the code again.
- **中文：** 手机锁屏或 Even 应用转到后台时就会停，目前就是这样。请让 Even 应用开着、手机不锁屏；要继续，就再扫一次码。
- **Do:** Shows the code.
- **Open:** What phones really do here [R].

### 39. `computer-sleeps`
- **Say:** "stops after 10 minutes" / "when i close the laptop lid" / "pc goes to sleep" / "does the pc have to stay on" / 「电脑睡眠就不能用了」
- **Know:** Cannot be known: neither sleep settings nor a sleep that just ended are read.
- **EN:** Yes, this computer has to stay awake: it does the answering. Windows: Settings, System, Power. Mac: System Settings, Energy, or Battery, Options. A company computer keeps its own setting.
- **中文：** 是的，电脑必须醒着，答案由它来算。Windows：设置、系统、电源。Mac：系统设置、能源；笔记本在“电池”的“选项”里。公司电脑请保持原设置。
- **Do:** Gives the words for `pc.platform`. Changes nothing.
- **Open:** Path names [R]; in Chinese [U]; the closed lid [U].

### 40. `from-anywhere`
- **Say:** "use it outside" / "on the go" / "can i use it on the train" / "tailscale" / "outdor use" / 「出门能用吗」
- **Know:** `settings.remoteUrl`, `pc.targets[].kind === 'remote'` or `'vpn'`, `pc.encryptedOnly`.
- **EN:** Yes, with a private network such as Tailscale on both the phone and this computer, and the computer left on. Settings, Away from this Wi-Fi, takes the address. Do not put CanUEven on a public address.
- **中文：** 可以：手机和这台电脑都装 Tailscale 这类私人网络，并让电脑开着。地址填在设置的“Away from this Wi-Fi”里。不要把它放到公开网址上。
- **Do:** Opens that part of Settings. The address must begin with https://. On a company computer: ask IT first.
- **Open:** Never tried over a real Tailscale network (README).

### 41. `no-code`
- **Say:** "there is no qr code" / "home shows no code" / "wheres the code??" / 「主页上没有二维码」
- **Know:** `pc.targets` empty, and `pc.localOnly` or `pc.encryptedOnly`.
- **EN:** No network: connect this computer to Wi-Fi. / Work IQ is on, and it needs an encrypted way in: a private network or an https address. / CanUEven was set to this computer only (HOST in the settings file).
- **中文：** 没有网络：请把电脑连上 Wi-Fi。/ Work IQ 开着，需要加密的连接：私人网络或 https 地址。/ 设置文件里限定了只在本机使用（HOST）。
- **Do:** Says only the one that is true. For Work IQ offers both: set up a private network, or switch Work IQ off.

### 42. `battery`
- **Say:** "battery drains fast" / "how long does it last" / "batery on g2" / "kills my phone battery" / 「很费电吗」
- **Know:** Cannot be known: no battery is read.
- **EN:** I do not know: nobody has measured it on real glasses. The phone has to stay unlocked with the Even app open, which uses its battery. Close CanUEven on the glasses when you do not need it.
- **中文：** 我不知道，还没有人在真眼镜上测过。手机要一直亮着并开着 Even 应用，会耗电。不用时在眼镜上关掉它。
- **Do:** Nothing. Names no number.
- **Open:** That closing it saves noticeable battery [U].

### 43. `no-glasses`
- **Say:** "i dont have the glasses yet" / "try without glasses" / "simulater" / "test first" / 「没有眼镜能试吗」
- **Know:** `pc.simulator.available`, `.open`.
- **EN:** Yes. Type a question here, or open the simulator: glasses on this screen, with your computer's microphone.
- **中文：** 可以。在这里打字提问，或打开模拟器：屏幕上的虚拟眼镜，用电脑的麦克风。
- **Do:** Opens the simulator when asked. When it is not available for this computer, says so and leaves it at typing.

---

## D. Hearing and Chinese (8)

### 44. `microphone`
- **Say:** "microphone didnt start" / "mic not working" / "it cant hear me" / "asks for microphone, i said no" / 「麦克风没反应」
- **Know:** `setup.asked === 'microphone'`.
- **EN:** The glasses did not get the microphone. On the phone, allow the microphone for the Even app in its settings. Then scan the code again.
- **中文：** 没有得到麦克风权限。请在手机设置里允许 Even 应用使用麦克风，然后重新扫码。
- **Do:** Says by itself when a question gets through.
- **Open:** Which permission the real app asks for [R]. In the simulator it is this computer's microphone.

### 45. `heard-nothing`
- **Say:** "i didn't hear anything" / "says it heard nothing" / "talked, nothing hapens" / 「说了话却没听到」
- **Know:** `setup.asked === 'silent'`; `health().stt.ok`.
- **EN:** The recording was silent. Tap, wait until it says it is listening, speak, then tap again.
- **中文：** 录到的是静音。请轻点一下，等它显示正在听，再说话，说完再点一下。
- **Do:** Checks `health().stt.ok` first; if false, entry 47.

### 46. `misheard`
- **Say:** "it writes nonsense" / "wrong words" / "never gets my name right" / "hears chinese when i speak english" / 「总是听错」
- **Know:** `settings.betterHearing`, `settings.language`, `settings.ownSpeech`, `health().stt.model`. What was misheard: ask.
- **EN:** Three things help. Choose only the language you speak. Add names under My words. Or switch on Hears better: 243 MB, once. Its licence is "for reference and learning purposes only".
- **中文：** 三个办法：只选你说的那种语言；把名字加到“My words”；或打开“听得更准”：下载一次，243 MB，它的许可写着“仅供参考和学习”。
- **Do:** Sets the language on a yes. Opens My words for a name. Hears better only by the person's press beside its licence note.

### 47. `speech-model`
- **Say:** "getting the speech model" / "speech not ready" / "hugginface blocked" / "typing works, talking doesnt" / 「语音模型下载失败」
- **Know:** `health().stt.loading`, `.note`, `.error` (words only).
- **EN:** Loading: "The speech model is on its way, 77 MB, once. Typing works already." / Failed: {error} It tries again by itself after five minutes, or at your next spoken question. If the network refused it, ask IT to allow huggingface.co.
- **中文：** 下载中：“语音模型正在下载，77 MB，只需一次。打字提问已经可以用。”/ 失败：没有下载成功。五分钟后或你下次说话时会再试。如果被公司网络拒绝，请让 IT 允许 huggingface.co。
- **Do:** Shows the percentage. No own retry button exists today.

### 48. `speak-chinese`
- **Say:** "can it do chinese" / "speak mandarin" / "cantonese?" / "change langauge" / 「能说中文吗？」
- **Know:** `settings.language`, `settings.betterHearing`.
- **EN:** Yes. English and Mandarin are both understood from the start, and it answers in the language you ask in. Cantonese, Japanese and Korean are better with Hears better on.
- **中文：** 可以。一开始就能听懂英语和普通话，用什么语言问就用什么语言答。粤语、日语、韩语建议打开“听得更准”。
- **Do:** For Mandarin only, sets `language` to `zh`; can be taken back.
- **Open:** Whether every model answers in good Chinese depends on the model.

### 49. `traditional`
- **Say:** "wrong characters" / "i want traditional" / "tradtional chinese" / 「我要繁體字」 / 「怎么变成繁体了」
- **Know:** `settings.chinese`.
- **EN:** Done: Chinese now appears in {Traditional/Simplified} characters.
- **中文：** 好了：中文现在显示为{繁体/简体}字。
- **Do:** Sets `settings {chinese}`; can be taken back. The computer's screens are in Simplified only.

### 50. `cut-off`
- **Say:** "stops listening too early" / "cuts me off" / "do i have to tap again" / "send when i stop talking" / 「没说完就停了」
- **Know:** `settings.sendAfterPause`, `health().stt.sendAfterPause` (true only when it works now), `settings.betterHearing`.
- **EN:** One recording is 30 seconds at most. {Send after a pause is on: about two seconds of quiet send it. I can switch it off.} / {You tap to send. I can have it sent after a pause instead; that needs Hears better.}
- **中文：** 一次最多录 30 秒。{“停顿后发送”开着，安静约两秒就会发出。我可以关掉。}/{现在要点一下才发送。可以改成停顿后自动发送，需要先打开“听得更准”。}
- **Do:** Switches `sendAfterPause`. Hears better only as in entry 46.

### 51. `chinese-screen`
- **Say:** "make this page chinese" / "menu in english please" / "why is settings english" / "screen languge" / 「界面能改成中文吗」
- **Know:** The page's own language buttons, English and 中文 (kept by the page).
- **EN:** Yes, with 中文 at the top of the menu. My things, Connectors and Settings are still in English.
- **中文：** 可以，点菜单上方的“中文”。“我的内容”“连接”和“设置”这三页目前还是英文。
- **Do:** Presses that button when asked. For the three English pages the chat explains in Chinese.

---

## E. Money and keys (5)

### 52. `cost`
- **Say:** "is it free" / "do i pay per question" / "hidden costs?" / "subscribtion" / 「要钱吗」
- **Know:** `health().llm.cloud`, `health().llm.provider`, `own.builder`, `settings.builds`.
- **EN:** Free with LM Studio: that is what you use now. / Your questions go to {company}, which charges your key for each one. Its website shows what you spent; I cannot see it.
- **中文：** 用 LM Studio 是免费的，你现在就是这样。/ 你的问题由 {company} 回答，按次从你的密钥收费。花了多少请看它的网站，我看不到。
- **Do:** Says the state of this computer first. Offers the way back to LM Studio if they want none of it. Work IQ has its own costs: entry 66.
- **Open:** Prices are [R] and dated; the chat gives no figure.

### 53. `use-cloud`
- **Say:** "use chatgpt" / "i have chatgpt plus" / "can i use claud" / "smarter ai please" / 「我想用 ChatGPT」
- **Know:** `settings.provider`, `settings.keys.openai`, `settings.keys.anthropic`.
- **EN:** You need an API key from OpenAI or Anthropic. A ChatGPT or Claude subscription is not one. Your questions then go to that company over the internet, and it charges for each.
- **中文：** 需要 OpenAI 或 Anthropic 的 API 密钥，ChatGPT 或 Claude 的会员不算。之后你的问题会通过互联网发给那家公司，并按次收费。
- **Do:** Opens a password field, the tick and "Use Claude" / "Use ChatGPT" with the full notice. The person ticks and presses. With Work IQ on: says first that it will be switched off.

### 54. `key-refused`
- **Say:** "key not accepted" / "401" / "out of credit" / "my key is right!!" / "invaild key" / 「密钥不对」
- **Know:** `health().llm.cloud` with `health().llm.error`; the code `'token'` comes for ChatGPT only, for Claude there are just the words; "Check the key" (`settings/models`).
- **EN:** {company} did not accept the key. Copy all of it again from its website. / {company} says: too many requests, or no credit left. That is settled on its website.
- **中文：** {company} 不接受这个密钥，请到它的网站重新完整复制。/ {company} 说请求太多或余额不足，需要到它的网站处理。
- **Do:** Opens the password field with "Check the key". Offers LM Studio meanwhile.

### 55. `key-in-chat`
- **Say:** "sk-..." / "here is my key sk-ant-..." / "my api key is ..." / 「我的密钥是 sk-…」
- **Know:** The text itself, before anything else sees it: `whoseKey()` in panel.js knows `sk-` and `sk-ant-`.
- **EN:** That looked like a key, so I did not send it on and do not show it again. Paste it in this field.
- **中文：** 这看起来是密钥，所以我没有发送，也不会再显示。请粘贴到这个输入框里。
- **Do:** Removes it from the field and the chat in the page itself, before any request; opens the password field of the right company, empty.
- **Open:** Other secrets (an LM Studio token, a calendar's secret address, a password) have no such mark. A calendar address can be known by `.ics` or its host; the rest cannot.

### 56. `remove-key`
- **Say:** "delete my key" / "stop using chatgpt" / "remove api key now" / "delte key" / 「删除密钥」
- **Know:** `settings.keys`, `settings.provider`, `settings.builds`; refusals of `keyRemoval()`.
- **EN:** I can remove it here. {It answers your questions now, so choose something else first.} {It builds your apps, so choose something else for that first.} At {company} it stays valid until you delete it there.
- **中文：** 可以从这里删除。{它现在负责回答问题，要先换别的。}{它现在负责做应用，要先换别的。}在 {company} 那边仍然有效，要到它的网站删除。
- **Do:** Offers "Remove this key". This cannot be taken back, so the person presses.

---

## F. Privacy (4)

### 57. `private`
- **Say:** "who can see my questions" / "is it listening all the time" / "do you save this" / "is my data sold" / "privat?" / 「我的问题会传出去吗」
- **Know:** `health().llm.cloud`, `.at`; `health().stt.at`; `health().services`; `pc.encryptedOnly`; `privacyOf()` in glasses/privacy.js already words this.
- **EN:** Your questions are answered {on this computer / by {company}, over the internet}. CanUEven saves and logs none. It listens only after your tap. On the way, the Even app carries them, and plain Wi-Fi is not encrypted. LM Studio keeps its own log.
- **中文：** 问题{在这台电脑上回答 / 由 {company} 通过互联网回答}。CanUEven 不保存也不记录。只有你点了才会听。途中经过 Even 应用，普通 Wi-Fi 不加密。LM Studio 自己有日志。
- **Do:** Fills in the present state; never says "nothing ever leaves". Links docs/security.md.
- **Open:** What Even's app keeps is not documented [R].

### 58. `forget`
- **Say:** "forget everything" / "delete my history" / "clear chat" / "forgett that" / 「忘掉刚才的对话」
- **Know:** Nothing to look up: the talk is in memory only. `kept.on` and `kept.items` for what was kept on purpose.
- **EN:** Forgotten. By itself I forget after ten quiet minutes. What you asked me to keep is still under My things{: {n} notes}.
- **中文：** 已经忘掉了。十分钟没有对话我也会自动忘记。你让我记住的内容还在“My things”里{：{n} 条}。
- **Do:** Does `reset` and clears the chat. Notes and papers only by the person's own press there.

### 59. `code-leaked`
- **Say:** "i posted the qr code" / "someone else scanned it" / "change the code" / "new qr pls" / 「二维码被别人看到了」
- **Know:** Cannot be known who has it.
- **EN:** Whoever has the code and can reach this computer on the network can use it. To make a new one: close CanUEven, delete the file `.bridge-token` in the folder `bridge`, start again and scan.
- **中文：** 拿到码又能连到这台电脑网络的人就能使用。换新码：关掉 CanUEven，删除 `bridge` 文件夹里的 `.bridge-token` 文件，重新启动再扫码。
- **Do:** No button exists today. The chat only tells the way by hand.
- **Open:** The file is hidden on a Mac: Cmd + Shift + . in Finder shows it [R].

### 60. `work-allowed`
- **Say:** "can i use this at work" / "is it gdpr ok" / "will IT see it" / "alowed on company laptop?" / 「公司允许用吗」
- **Know:** Cannot be known: a company's rules.
- **EN:** I cannot say: that is your company's decision. Ask IT before you put work matters in it. docs/security.md is written for them and lists what it downloads, opens and stores.
- **中文：** 这个我说不了，由你的公司决定。涉及工作内容前请先问 IT。docs/security.md 就是写给他们看的，列出了下载、连接和保存的内容。
- **Do:** Names the file. Gives no legal opinion.

---

## G. Calendar, services, Work IQ (7)

### 61. `connect-calendar`
- **Say:** "add my google calendar" / "show my meetings" / "outlook calender" / "apple calendar?" / 「连接我的日历」
- **Know:** `connect.list` (kind `'calendar'`), `connect.calendars`, `health().workIq.on`.
- **EN:** Google, Outlook.com or Apple? Each has a private address for your calendar. Paste it in this field, and I only read from it.
- **中文：** 是 Google、Outlook.com 还是 Apple？它们都有一个日历的私密地址。粘贴到这个输入框，我只读取，不会修改。
- **Do:** Opens Connectors with the steps for that one and its own field. The address counts as a secret: not in the chat. Offers "Try it with a made-up calendar".
- **Open:** Steps at Google, Microsoft and Apple [R]; no real account was tried.

### 62. `calendar-address`
- **Say:** "calendar address not working" / "thats a web page it says" / "no secret address in google" / "wrong adress" / 「日历地址不对」
- **Know:** The error of `pc/connect-calendar`, which tells apart the usual wrong addresses.
- **EN:** {error} In Google it is called Secret address in iCal format. If a work account does not show it, your company does not allow it, and I leave it at that.
- **中文：** 这个地址不是日历的私密地址。在 Google 里它叫“iCal 格式的私密地址”。工作账号里看不到，就是公司不允许，那就到此为止。
- **Do:** Shows the steps again for the service it recognises.
- **Open:** The English names [R]; the Chinese name at Google [U].

### 63. `calendar-stale`
- **Say:** "meeting is missing" / "shows old time" / "didnt update" / "calender is wrong!" / 「会议没更新」
- **Know:** `connect.list[].state`, `.kind` (`'example'` is the made-up one). The time of the last look: not in the status.
- **EN:** {This is the made-up calendar.} New meetings can take hours: Google or Microsoft decide when the address is renewed. Check the calendar itself for anything urgent.
- **中文：** {这是示例日历。}新会议可能要几个小时才出现，由 Google 或微软决定。急事请直接看日历。
- **Do:** For the made-up one offers "Disconnect" and the real one.
- **Open:** "Hours" [R].

### 64. `which-services`
- **Say:** "connect todoist" / "microsoft to do" / "spotify?" / "gmail" / "slak" / 「能连接微软待办吗」
- **Know:** `connect.services` for what is offered, `connect.list` for what is connected.
- **EN:** {name} can be connected: you sign in on its own page. / {name} cannot be connected today. These can: {list}.
- **中文：** 可以连接 {name}：在它自己的网页上登录。/ {name} 目前连不了。可以连接的有：{list}。
- **Do:** Offers "Connect" with the notice; the person signs in. Says the list from `connect.services`, never from a model.
- **Open:** No real account of any of them was tried.

### 65. `sign-in-again`
- **Say:** "todoist stopped working" / "says sign in again" / "conection lost to notion" / "why again??" / 「要重新登录」
- **Know:** `connect.list[].state === 'sign-in'`; during it `pc/connect-flow` with `state` and `error`.
- **EN:** {name} wants you to sign in again. That happens when a permission ends or a password was changed.
- **中文：** {name} 要求重新登录。授权到期或改过密码时会这样。
- **Do:** Offers "Sign in again". State `'ready'` but failing: the last error is not in the status, so it asks what the glasses said.
- **Open:** Why a service ends it [U].

### 66. `work-iq`
- **Say:** "what is work iq" / "connect teams and outlook at work" / "microsoft 365" / "workiq cost" / 「Work IQ 是什么」
- **Know:** `health().workIq`, `settings.workIq`, `health().llm.cloud`, `pc.encryptedOnly`.
- **EN:** It looks things up in your company's Microsoft 365, and only reads. It is off until you switch it on, works only with the model on this computer, needs an encrypted connection, and your company's go-ahead. Microsoft may bill the company for it.
- **中文：** 它在公司的 Microsoft 365 里查资料，只读不改。默认关闭，只能配合这台电脑上的模型，需要加密连接，也需要公司同意。微软可能向公司收费。
- **Do:** Opens Settings, Work IQ. The person ticks, accepts Microsoft's terms and signs in. The helper does none of the three.
- **Open:** Billing [R].

### 67. `work-iq-fails`
- **Say:** "work iq not working" / "needs encryption" / "eula" / "sign in to workiq faild" / 「Work IQ 用不了」
- **Know:** `health().workIq.error` (only on this computer), `pc.encryptedOnly` and `pc.phoneRefusedAt` (`needsEncryption` is told to the phone alone), `settings.workIq.via`, `lm.token`.
- **EN:** {error} / The phone came over plain Wi-Fi, and work answers travel only encrypted: use a private network or an https address.
- **中文：** Work IQ 没有就绪，原因写在设置里的 Work IQ 下面。/ 手机用的是普通 Wi-Fi，而工作内容只走加密连接：请用私人网络或 https 地址。
- **Do:** Opens that part of Settings. Terms, sign-in and token stay with the person. An answer with work content is never given to a cloud model.

---

## H. Apps (4)

### 68. `make-app`
- **Say:** "make me an app that counts pushups" / "build a game" / "can you make apps" / "i want a aplication for shopping" / 「帮我做个应用」
- **Know:** `own.builder`, `own.jobs`, `health().llm.ok`, `lm.model.context`, `lm.wantedContext`.
- **EN:** Yes. {who} builds it; this takes from minutes to more than ten. I tell you when it is on the glasses.
- **中文：** 可以。由 {who} 来做，要几分钟到十几分钟。做好了会告诉你。
- **Do:** Starts `pc/own-apps-build` with their words and shows it on Apps. With a cloud builder says that the wish goes to {company} and costs money. It can be deleted again.
- **Open:** Real times and costs with a paid service.

### 69. `build-failed`
- **Say:** "could not get this app to work" / "building failed again" / "ran out of room" / "app bild stuck" / 「应用做失败了」
- **Know:** `own.jobs[]` with `state: 'failed'` and its `error`; `apps[].error`; `lm.model.context` below `lm.wantedContext`.
- **EN:** {error} A small model on this computer often fails at this: one made 3 of 8 simple apps. A simpler wish, a bigger model, or Claude or ChatGPT with your own key helps.
- **中文：** 没有做成。电脑上的小模型常常做不好：测试时 8 个简单应用只成功 3 个。可以把要求说简单些，换大一点的模型，或用自己的 Claude、ChatGPT 密钥。
- **Do:** Too little room: offers "Load it again with room for ... tokens". Else "Choose the model that builds". Never moves to a cloud service by itself.

### 70. `app-broken`
- **Say:** "the app crashes" / "it was better before" / "undo that change" / "apps not workin" / "fix it!!" / 「应用坏了，改回去」
- **Know:** `glassapps.apps[].broken`, `.fault`, `.canUndo`; `apps[].canUndo`. Which app: ask, if more than one fits.
- **EN:** {name} stopped with an error. I can take back the last change, or have it repaired.
- **中文：** {name} 出错停了。我可以撤销上一次修改，或让 AI 修好它。
- **Do:** Offers "Undo the last change" first (quick, free, can be done again), then "Have it repaired".

### 71. `app-live-data`
- **Say:** "make a weather app" / "app with live scores" / "stock prices on glasses" / "app that takes fotos" / 「做一个天气应用」
- **Know:** Words of the wish; `own.has`, `own.connectors` for what an app may use.
- **EN:** Apps have no internet and no camera, so no live weather, scores or prices. They can use your calendar, your to-do list and what you connected.
- **中文：** 应用不能上网，也没有摄像头，所以做不了实时天气、比分或股价。可以用你的日历、待办和已连接的服务。
- **Do:** Says it before a build is started, and offers one that can work.

---

## I. Every day (3)

### 72. `timers`
- **Say:** "set an alarm for 7" / "timer didnt ring" / "remind me tomorow" / "no sound?" / 「定个七点的闹钟」
- **Know:** Nothing in the status: timers live on the phone's page. `setup.met` for whether it runs.
- **EN:** Say "remind me in 20 minutes" to the glasses: up to 24 hours, eight at once. There is no alarm for a time of day and no sound: the glasses blink. If the phone locks, timers stop. For anything important use the phone's own alarm.
- **中文：** 对眼镜说“二十分钟后提醒我”：最长 24 小时，最多八个。不能定几点的闹钟，也没有声音，只会闪。手机锁屏，计时就停。重要的事请用手机闹钟。
- **Do:** Sets none from this computer. Offers to show the sentences on What to say.

### 73. `notes`
- **Say:** "remember my locker code" / "where are my notes" / "it forgot what i told it" / "rember this" / 「帮我记住这个」
- **Know:** `kept.on`, `kept.items`, `kept.encryptedOnly`.
- **EN:** Keeping things is {on/off}. When it is on, say "remember that..." to the glasses and confirm with a tap. Notes are in a plain, unencrypted file on this computer, so no passwords. They do not remind you.
- **中文：** “记住”功能现在{开/关}着。打开后对眼镜说“记住……”，再点一下确认。内容存在这台电脑上，没有加密，所以不要存密码。它不会提醒你。
- **Do:** Off: shows the switch "Keep what I ask it to keep"; the person ticks it, since it saves something. Shows My things.

### 74. `papers-pictures`
- **Say:** "read my pdf" / "ask about a document" / "take a picture with the glasses" / "scaned file not working" / 「能看我的文件吗」
- **Know:** `papers.papers`; `health().off` holds `'photo'` when the model is not on this computer. Whether the model can see pictures: `provider.sees()` in providers.mjs knows, the status does not say.
- **EN:** Files: yes, PDF, Word (.docx) and text under My things. Scans without text cannot be read. Pictures: with the phone, since the glasses have no camera, and with a Vision model. Neither goes to a cloud service.
- **中文：** 文件可以：在“My things”里加 PDF、Word（.docx）和文本。没有文字的扫描件读不了。图片：用手机拍，眼镜没有摄像头，而且要用带 Vision 的模型。两者都不会发给云端。
- **Do:** Opens Papers on My things. For pictures without a fitting model: entry 25.

---

## J. Upkeep (4)

### 75. `update`
- **Say:** "is there a new version" / "update it" / "updaet" / "does it update itself" / 「有新版本吗」
- **Know:** `update.version`, `.ready`, `.busy`, `.checkout`; after the check `.latest`, `.newer`.
- **EN:** This is version {version}. I look only when you ask: one question to GitHub. / Version {latest} is there. / It is downloaded: close CanUEven and start it again.
- **中文：** 现在是 {version} 版。只有你要求时我才去 GitHub 查。/ 有新版本 {latest}。/ 已下载：关掉 CanUEven 再启动即可。
- **Do:** Checks when asked. Offers "Download version {latest}"; afterwards "Don't install it" takes it back. With `checkout`: `git pull`, no button.

### 76. `update-failed`
- **Say:** "update didnt work" / "still the old version" / "github not answering" / "updating brok it" / 「更新失败」
- **Know:** `update.failed.version`, `.why`; `update.ready` (then it only waits for a start); the error of the check.
- **EN:** Version {version} was not installed: {why}. Nothing was changed; the old one goes on. / It is waiting: close CanUEven, the start window too, and start it again.
- **中文：** {version} 版没有装上，什么都没有改变，旧版照常使用。/ 它在等重新启动：关掉 CanUEven 和启动窗口，再启动。
- **Do:** Offers the download again. GitHub blocked on a company network: say so, stop there.

### 77. `shortcut`
- **Say:** "put an icon on my desktop" / "start it easier" / "shortcut is ded" / "start with windows automatically" / 「放到桌面上」
- **Know:** `shortcut.offered`, `.platform`, `.state`.
- **EN:** Done: CanUEven is {on this desktop / in Applications / in the app menu}. / The shortcut starts another folder; I can point it here. / CanUEven has no switch for starting together with the computer.
- **中文：** 好了：CanUEven 已放到{桌面 / 应用程序 / 应用菜单}。/ 快捷方式指向另一个文件夹，我可以改到这里。/ CanUEven 没有随电脑自动启动的开关。
- **Do:** Does `pc/shortcut` make or point when asked; "Remove it" takes it back. When the computer refuses, says so and leaves it.

### 78. `uninstall`
- **Say:** "how do i delete this" / "remove everything" / "uninstal" / "get this off my pc" / 「怎么卸载」
- **Know:** `connect.list`, `shortcut.state`, `settings.keys`, for what to undo first.
- **EN:** {Disconnect {names} first.} {Remove the shortcut.} Close CanUEven and delete its folder. That is all of it; LM Studio and its models are a program of their own.
- **中文：** {先断开 {names}。}{移除快捷方式。}关掉 CanUEven，删除它的文件夹。这样就删干净了；LM Studio 和模型是另外的程序，要单独卸载。
- **Do:** Offers "Disconnect" and "Remove it" where something is left. The folder is the person's to delete; notes, papers and own apps go with it, and the chat says so.
- **Open:** The simulator and the Work IQ program keep small things elsewhere (README, "Where everything is kept"): name them if they were used.

---

## K. What it can and cannot do (2)

### 79. `what-can-you-do`
- **Say:** "help" / "what can you do" / "wat can u do" / "what is this even for" / 「你能做什么？」
- **Know:** `sayingsFor(health)` (glasses/sayings.js) and `helpGroups(ctx)` (features/touch.mjs): only what works now; `health().off`.
- **EN:** Here I set things up, find faults and change settings. On the glasses you can ask anything, set timers, take notes and use apps. What do you want to do first?
- **中文：** 在这里，我帮你设置、找问题、改设置。在眼镜上可以提问、计时、记事、用应用。先做什么？
- **Do:** Three choices at most, taken from what is ready on this computer. "What can I say?" opens the full list.

### 80. `cannot`
- **Say:** "whats the weather" / "play music" / "send an email" / "why cant it do ANYTHING" / "call my mom" / 「今天天气怎么样？」
- **Know:** A fixed list in the written help; `connect.list` for a service that might do it after all.
- **EN:** I cannot do that. No live weather, news or prices, no sound, no camera in the glasses, no calls, no sending mail by itself, no alarm at a time of day, and nothing while the phone is locked. {What comes closest: {one thing}.}
- **中文：** 这个我做不到。没有实时天气、新闻和价格，没有声音，眼镜没有摄像头，不能打电话，不会自己发邮件，不能定时闹钟，手机锁屏时也不能用。{最接近的办法：{一件事}。}
- **Do:** Names only the one asked for, not the whole list. Never lets a model answer with made-up weather.

---

## Facts a diagnosis needs and the status does not have today

| Missing | Today | Needed by |
| --- | --- | --- |
| A code for why LM Studio's server did not start (blocked, slow, not found, other computer) | English words in `lm.startWhy` | 5, 15 |
| A code for why the speech model is not here (offline, refused, disk full, not allowed) | English words in `health().stt.error` | 5, 7, 47 |
| Why the last question failed, and how long the last answers took | `setup.asked` says only `'failed'` | 23, 26 |
| Free disk space at any time | Only `lm.low`, while a model is offered | 7, 17 |
| Free memory now | Only all of it (`lm.memoryGb`) | 19, 23 |
| Whether the internet is reachable, and whether something stands in between | Learnt only by trying a download | 5, 6, 47, 76 |
| Whether something from outside this computer has ever reached this port | Only a page that opened | 31 to 34 |
| The address the phone used last, against the present ones | Not kept | 36 |
| Phone lost: locked, closed or out of reach | Silence only | 38 |
| Whether this computer was asleep a moment ago | Not noticed; a jump in the clock would show it | 39 |
| That the port moved at this start | Start window only | 8 |
| What the start window said before the page opened | Never reaches the page | 5, 6, 7 |
| A connected service's last error, and a calendar's last look | Only `'sign-in'` | 63, 65 |
| LM Studio's state while a cloud service is chosen | `lm` is only `{inUse: false}` | 52, 56 |
| Whether the chosen model can see pictures | `provider.sees()`, not in any status | 74 |
| A code for a refused Claude key or an empty account | Words in `health().llm.error`; ChatGPT gives the code `'token'`, Claude none | 54 |
| LM Studio's version | Only guessed from a refused download | 16 |
| Anything about yesterday | `setup` and `pc` begin anew at every start | 36 |

Cannot be known by any change here: the firewall's rules, separation of devices on a Wi-Fi, Even's
sign-in and permissions, the glasses' battery, a company's rules, what was spent at a cloud service.

## Contradictions between README, screens and code

Checked in the files on 2026-12-22. The chat follows the code.

1. **Removing a key.** README, "Where everything is kept" (row `bridge/.env`): "Settings can replace a key, not remove it". Settings has "Remove this key" (`keyRemoval()`).
2. **"Never leave this computer."** Settings, beside LM Studio: "Private. Questions and answers never leave this computer." They do go to the phone and Even's app, over unencrypted Wi-Fi unless a private network is used, and `LLM_URL` can name another computer.
3. **Choosing a model.** README's settings table ("Choosing one loads it") and Settings ("Choosing one loads it right away"): it is loaded only after "Save settings".
4. **"Start LM Studio's server" button.** README says that Home shows it when the start fails. `drawStatus()` hides it when LM Studio is missing or was never opened.
5. **"No internet connections by itself."** README, privacy part. Exceptions in the code: a speech model that is missing, damaged or failed is fetched again without a question (every five minutes at most); damaged parts are fetched at the next start; a chosen cloud service is asked for its model.
6. **"LM Studio does not have to be opened."** README, everyday use. True only after it was opened once (`lm.unopened`) and unless `START_LM_STUDIO=0`.
7. **"Let the model think."** The help text speaks of a model in LM Studio, but the box is offered with a cloud service and with Work IQ too, where the code does not read it. "Show the model's thinking" switches it on as well.
8. **"Only Where CanUEven opens waits for the next start."** Settings, first line. A downloaded update waits too, on the same screen, and so do lines changed by hand in the settings file.
9. **Double tap.** Home: "double tap to exit". On the glasses a double tap first closes what is open or asks.
10. **"In seven groups."** README on the screen What to say. docs/glasses.md says "up to seven" for Help on the glasses, because groups in which nothing works now are left out.
11. **Three names for one list.** README and docs/apps.md: "Pages on this computer" / "Pages on the computer". Screen: "Games and apps for this computer".
12. **Undo.** docs/apps.md: press "Undo" on Apps. The button says "Undo the last change".
13. **One look-up or several.** docs/security.md: one question is one look-up, and the code does that. The owner's newer decision on docs/lanes/board.md allows several. Until it is built, the chat must describe one.
14. **A gap, not a contradiction.** README tells people to delete `bridge/.bridge-token`, a hidden file on a Mac, for a new code. No screen offers it.
