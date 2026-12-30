# The written help of the chat

One passage for each thing people get stuck on, in English and Chinese side by side. help.mjs reads it.
No model writes any of it. Chinese has not been read by a native speaker; Traditional is made from it.

A passage starts with `## id`. Its lines: `when:` (preferred while true, left out while not), `ask:` and `问:`
(how people put it, parted by `;`), `en:` and `zh:` (the answer; a line that starts with two spaces goes on
as a new line), `place:`, `do:` (one chat action, offered as a button), `long: yes`.

## first-step
ask: help me get started; where do i start; how do i start; how do i set this up; setup; set it up; what do i do first; what should i do first; it is open now what; i am new here; what now; help me set up; getting started; first steps
问: 怎么开始用; 怎么开始; 从哪里开始; 怎么设置; 第一步做什么; 我应该先做什么; 打开了然后呢; 我是新用户; 现在该做什么
en: Four steps: this computer, the phone, the glasses, your first question. Home shows the next one.
zh: 一共四步：这台电脑、手机、眼镜、第一个问题。主页会显示下一步。
place: home.choose

## no-ai
when: ai=none
ask: why is there no answer; why do i get no answers; nothing answers; no ai; ai not set up; choose your ai; not chosen yet; why does it not answer
问: 为什么没有回答; 没有ai; 还没选ai; 为什么不回答
en: There is no AI yet. Choose where the answers come from: LM Studio on this computer, or Claude or ChatGPT with your own key.
zh: 还没有 AI。请选择由谁回答：这台电脑上的 LM Studio，或者用你自己的密钥使用 Claude 或 ChatGPT。
place: home.choose

## what-is-lm-studio
ask: what is lm studio; do i need lm studio; why do i need another program; lm studio; what is lmstudio for; do i have to install lm studio; where do i get lm studio; how do i download lm studio
问: lm studio 是什么; 一定要装 lm studio 吗; 为什么还要装别的程序; lm studio 有什么用; 在哪里下载 lm studio
en: A free program that runs the AI on this computer. Install it from lmstudio.ai and open it once. Or use Claude or ChatGPT with your own key, which costs money.
zh: 一个免费程序，让 AI 在这台电脑上运行。从 lmstudio.ai 安装后打开一次。也可以用自己的 Claude 或 ChatGPT 密钥，但要收费。
place: home.choose

## without-lm-studio
ask: can i use it without lm studio; does it work without lm studio; without lm studio; can i use canueven without lm studio
问: 不用 lm studio 可以吗; 没有 lm studio 能用吗; 不装 lm studio 可以吗; 我不想装 lm studio
en: Yes. Claude or ChatGPT can answer instead, with your own API key; the company charges for each question. Timers, lists and simple apps need no AI at all.
zh: 可以。用你自己的 API 密钥，可以改由 Claude 或 ChatGPT 回答，按次收费。计时、清单和简单的应用完全不需要 AI。

## lm-unopened
when: lm=unopened
ask: i installed lm studio and it still says no; lm studio installed but not working; i have lm studio; installed nothing happens; lm studio is installed
问: 装好了还是不行; 我装了 lm studio; lm studio 装了没反应
en: Open LM Studio once, like any program. Then CanUEven goes on.
zh: 像打开其他程序一样打开一次 LM Studio，CanUEven 就会继续。
place: home.model

## lm-server
when: lm=off
ask: lm studio server is off; server not running; cant reach lm studio; cannot connect to lm studio; model not ready; it worked yesterday; the server is off; how do i start the server
问: 服务器没开; 连不上 lm studio; 模型连不上; 模型没准备好; 昨天还能用; 怎么启动服务器
en: LM Studio's server is off. I can start it.
zh: LM Studio 的服务器没有开。我可以启动它。
place: home.model
do: lm.start

## lm-start-fails
ask: still not running; useless start button; the start button does nothing; server will not start; i pressed start and nothing happens; start does not work; still not running after start; server wont start
问: 按了启动没用; 服务器启动不了; 启动按钮没反应; 服务器起不来
en: Open LM Studio, go to the Developer tab and switch the server on. If a security setting blocks it on a company computer, ask IT.
zh: 请打开 LM Studio，进入 Developer 页，把服务器打开。公司电脑上如果被安全设置拦下，请咨询 IT 部门。
place: home.model

## lm-no-window
when: lm!=none, lm!=unopened
ask: i cant open lm studio; lm studio does not open; lm studio wont open; lm studio has no window; where is the lm studio window; lm studio is in task manager but there is no window
问: lm studio 打不开; 打不开 lm studio; lm studio 没有窗口; lm studio 的窗口在哪里
en: It may be running without its window. On Windows press Ctrl+Shift+Esc, choose LM Studio, press End task. On a Mac or Linux quit it. Then press Start LM Studio's server on Home.
zh: 它可能没有窗口地在运行。Windows：按 Ctrl+Shift+Esc，选 LM Studio，按“结束任务”。Mac 或 Linux：退出它。再在主页按“启动 LM Studio 的服务器”。
place: answers.model

## lm-model
when: lm=no-model
ask: no chat model; there is no model; which model do i download; model list is empty; no model in lm studio; how do i get a model
问: 没有模型; 没有聊天模型; 该下载哪一个模型; 模型列表是空的; 怎么下载模型
en: LM Studio has no chat model yet. Press the button on Home to get one: 4 to 8 GB, once.
zh: LM Studio 里还没有聊天模型。点主页上的按钮下载一个：4 到 8 GB，只需一次。
place: home.model

## model-download
ask: how long does this take; it stopped; download failed again; how long does the download take; download stuck; model download stopped; download failed; the model is downloading; download is slow
问: 下载要多久; 下载卡住了; 下载停了; 下载失败; 模型下载很慢
en: Home shows how far the download is. Paused in LM Studio: continue it there. Failed: check the internet and the free disk space, then press the button again.
zh: 主页会显示下载进度。在 LM Studio 里暂停了，就在那里继续。失败了，请检查网络和磁盘空间，再点一次按钮。
place: home.model

## lm-too-big
when: modelTooBig=yes
ask: out of memory error; model does not fit; needs more memory; out of memory; computer freezes; my computer cannot run the model; model too big; can my laptop run this; not enough ram
问: 内存不够; 模型太大; 电脑卡死了; 电脑带不动; 我的电脑能运行吗
en: This model needs more memory than this computer has. Choose a smaller one; Home or Settings shows which fits.
zh: 这个模型需要的内存比这台电脑的多。请换小一点的；主页或设置会显示哪个合适。
place: answers.model

## model-gone
ask: the model is gone; model is not there anymore; i deleted a model in lm studio; chosen model missing; model no longer in lm studio
问: 模型不见了; 选的模型没了; 我在 lm studio 删了模型
en: If your model is gone from LM Studio, choose another on Home or in Settings.
zh: 如果你的模型已经不在 LM Studio 里，请在主页或设置里另选一个。
place: answers.model

## lm-token
ask: lm studio wants a token; lm studio wants a token; require authentication; api token needed; token refused; lm studio asks for a token
问: lm studio 要令牌; 需要令牌; 令牌被拒绝; require authentication 是什么
en: Require Authentication is on in LM Studio. Switch it off under Developer, Server Settings, or make a token there and paste it in Settings, never here.
zh: LM Studio 打开了 Require Authentication。在 Developer 页的 Server Settings 里关掉它，或在那里新建令牌，粘贴到设置里，不要粘贴在这里。
place: answers.model

## lm-old
ask: lm studio version; lm studio is too old; do i need to update lm studio; too old to download; lm studio version
问: lm studio 太旧; 要更新 lm studio 吗; lm studio 版本
en: An old LM Studio cannot download a model when asked. Update LM Studio, or get a chat model in its Discover tab.
zh: 旧版 LM Studio 不能替你下载模型。请更新它，或在它的 Discover 页里自己下载聊天模型。
place: home.model

## old-mac
ask: intel mac; lm studio will not install on my mac; does it work on an old mac; my macbook is old; macos 13; lm studio on intel
问: 老 mac 能用吗; intel 芯片的 mac; 旧苹果电脑能用吗; 系统太旧装不了
en: LM Studio needs a Mac with Apple silicon and macOS 14 or newer. On an Intel Mac, use Claude or ChatGPT with your own key; only typed questions work there.
zh: LM Studio 需要 Apple 芯片和 macOS 14 或更新的 Mac。Intel 芯片的 Mac 请用自己的 Claude 或 ChatGPT 密钥，而且只能打字提问。
place: home.choose

## slow
ask: why does it take a minute; slow, fix it; why is it so slow; it is slow; takes forever; answers take too long; slow answers; can it be faster; make it faster
问: 太慢了; 为什么这么慢; 回答很慢; 能不能快一点; 怎么才能更快
en: A model that is still loading is slow at first. Thinking, if it is on, makes answers much slower. A smaller model is quicker, with more mistakes.
zh: 模型还在载入时会慢。开着“思考”会慢很多。小一点的模型更快，但错误更多。
place: answers.think

## thinking
ask: what is thinking; what is let the model think; what does think first do; should i turn thinking on
问: 思考是什么; 让模型思考是什么意思; 要不要打开思考
en: Thinking makes a model reason before it answers: slower, and it can help with hard questions.
zh: “思考”让模型先推理再回答：更慢，难题上可能更好。
place: answers.think

## which-model
ask: which model do i download; which model is best; what is the best model; can i use another model; can i use my own model; how do i change the model; which model should i use; which model is good for chinese; what model is this
问: 该下载哪一个模型; 哪个模型最好; 用哪个模型; 怎么换模型; 中文用哪个模型; 现在是什么模型
en: Any chat model in LM Studio works; choose it on Home or in Settings, and it is always used. For Chinese, take one that is good at it; for pictures, one marked Vision.
zh: LM Studio 里的聊天模型都可以，在主页或设置里选，以后一直用它。中文请选中文好的；看图片要选标着 Vision 的。
place: answers.model

## wrong-answers
ask: made that up; wrong answer; the answer is wrong; it is lying; it made that up; wrong answer; stupid ai; can i trust the answers
问: 答案是错的; 回答不对; 它在瞎编; 答案可信吗
en: The AI can be wrong and sound sure. Check what matters: health, money, law, dates. A bigger model makes fewer mistakes, if the memory is enough.
zh: AI 可能答错，而且说得很肯定。重要的事请核对：健康、钱、法律、日期。内存够的话，大一点的模型错得少。
place: answers.model

## strange-answers
ask: the answers are strange; the glasses show weird text; strange answers; weird answers; the answers are weird; the answer is gibberish; the answers are nonsense; strange text on the glasses; it answers with symbols; the answers make no sense
问: 回答很奇怪; 答案很奇怪; 眼镜上显示奇怪的文字; 回答是乱码; 显示乱码; 回答看不懂
en: The model that answers may not be made for chatting, or it is not the one you think. Home says which one answers. Choose another one there or in Settings.
zh: 现在回答的模型可能不适合聊天，或者不是你想的那一个。主页上写着是哪个模型在回答。可以在主页或设置里换一个。
place: answers.model

## ai-elsewhere
ask: lm studio is on my other computer; use the model on another pc; use my gaming pc; can i use ollama; run the model on a server
问: 模型在另一台电脑上; 用另一台电脑的模型; 可以用 ollama 吗
en: Not from this page. The address of the model is a line, LLM_URL, in the settings file; bridge/.env.example shows how. Questions then travel over your network.
zh: 不能在这个页面上改。模型的地址是设置文件里的一行 LLM_URL，bridge/.env.example 里有说明。这样问题会经过你的网络。

## connect-phone
ask: how do i connect my glasses; how do i connect my phone; where is the qr code; pair my glasses; connect phone; connect g2; how to scan; how do i pair
问: 怎么连接眼镜; 怎么连接手机; 二维码在哪里; 怎么配对; 怎么扫码
en: Phone and computer on the same Wi-Fi. In the Even app, open Even Hub, press Scan QR and scan the code on Home.
zh: 手机和电脑连同一个 Wi-Fi。在 Even 应用里打开 Even Hub，点 Scan QR，扫主页上的二维码。
place: home.connect

## phone-camera
ask: i scanned it and it opens a website; it opened in safari; it opened in chrome on my phone; just a web page on my phone; scanned with the camera
问: 扫码后只打开了网页; 在浏览器里打开了; 用相机扫的
en: A browser cannot reach the glasses. Scan inside the Even app: Even Hub, Scan QR.
zh: 浏览器连不到眼镜。请在 Even 应用里扫：Even Hub，Scan QR。
place: home.connect

## no-scan-button
ask: there is no scan qr button; i cannot find even hub; hub sign in; do i need a developer account; scan qr is missing; no scan button in the even app
问: 找不到 scan qr; 找不到 even hub; 需要开发者账号吗; 没有扫码按钮
en: Sign in once at hub.evenrealities.com with the account of your Even app, close the app fully and open it again. Even says Scan QR is then on the Even Hub tab.
zh: 用和 Even 应用相同的账号在 hub.evenrealities.com 登录一次，再彻底关闭应用后打开。据 Even 介绍，Scan QR 会出现在 Even Hub 页上。
place: home.connect

## firewall
when: phone=never
ask: nothing happens after i scan; the phone does not connect; scan does nothing; phone cannot open the page; scanning loads forever; timeout after scanning; phone says no connection; firewall; how do i allow it in the firewall
问: 扫描后没有反应; 手机连不上; 扫码后一直加载; 手机打不开页面; 防火墙怎么设置
en: No phone has reached this computer yet. Is it on the same Wi-Fi? Then most often the firewall stops it: Home says what to allow. On a company computer, ask IT.
zh: 还没有手机连到这台电脑。手机是否在同一个 Wi-Fi？如果是，多半是防火墙拦住了：主页写着要允许什么。公司电脑请咨询 IT 部门。
place: home.connect-help

## old-code
ask: the code is old; bridge key is wrong; invalid key on the phone; old qr code; it says scan again; key expired
问: 提示密钥过期; 提示二维码过期了; 二维码过期了; 让我重新扫码; 手机说密钥不对
en: A phone with an old code is not let in. Scan the one on Home now, not a saved picture.
zh: 用旧码的手机连不上。请扫现在主页上的码，不要扫以前的截图。
place: home.connect

## phone-refused
when: phone=refused
ask: the phone is refused; phone came over plain wifi; needs encryption; phone gets no answers with work iq
问: 手机被拒绝; 需要加密连接; 开了 work iq 手机没有回答
en: The phone came over ordinary Wi-Fi, and only an encrypted way in is allowed now. Use a private network such as Tailscale, or an https address.
zh: 手机走的是普通 Wi-Fi，而现在只允许加密连接。请用 Tailscale 这类私人网络，或 https 地址。
place: home.connect

## wrong-wifi
ask: phone is on the wrong wifi; my phone is on a different wifi; does the phone need the same wifi; which wifi; phone is on 5g; phone is on mobile data; same wifi but not working; two networks at home
问: 手机要连哪个 wifi; 手机和电脑不是同一个 wifi; 手机用的是流量; 要同一个网络吗
en: The phone must be on the same Wi-Fi as this computer, not on mobile data. With several connections, choose another one under the code on Home.
zh: 手机要和这台电脑连同一个 Wi-Fi，不能用移动数据。如果有几个连接，请在主页的码下面换一个。
place: home.connect

## guest-wifi
ask: i use the guest network and it does not connect; guest wifi does not work; hotel wifi; office wifi does not work; works at home not at work; public wifi; company wifi blocks it
问: 访客 wifi 不行; 酒店 wifi; 公司 wifi 连不上; 家里能用公司不行
en: Guest, hotel and office Wi-Fi often keep devices apart. Use your home Wi-Fi or the phone's hotspot; on a company computer, ask IT first.
zh: 访客、酒店和办公室的 Wi-Fi 常把设备隔开。请用家里的 Wi-Fi 或手机热点；公司电脑请先问 IT。
place: home.connect-help

## vpn
ask: it stops when i turn on vpn; vpn breaks it; does it work with a vpn; corporate vpn; nordvpn is on; vpn
问: 开了 vpn 就连不上; vpn 影响吗; 公司 vpn
en: A VPN on this computer can keep the phone out. Your own VPN: switch it off and scan again. A company VPN: leave it on and ask IT.
zh: 电脑上的 VPN 可能把手机挡在外面。自己的 VPN：关掉再扫码。公司的 VPN：不要关，请咨询 IT 部门。
place: home.connect-help

## address-changed
ask: it worked yesterday not today; stopped working after router restart; new wifi and the glasses stopped; stopped working over night; worked before now the phone cannot connect
问: 昨天能用今天不行; 重启路由器后不行了; 换了 wifi 连不上了
en: This computer may have a new address since then. Scan the code on Home again; it always holds the present one.
zh: 这台电脑的地址可能变了。请重新扫主页上的二维码，它总是最新的。
place: home.connect

## phone-lost
ask: it stops when i lock my phone; keeps disconnecting; it disconnects again and again; stops after a while on the phone; does the even app have to stay open
问: 锁屏就断了; 总是断开; 老是掉线; even 应用要一直开着吗
en: It stops when the phone locks or the Even app is in the background. To go on, scan the code again.
zh: 手机锁屏或 Even 应用转到后台时就会停。要继续，就再扫一次码。
place: home.connect

## computer-sleeps
ask: stops after ten minutes; does the computer have to stay on; stops when i close the laptop lid; the computer goes to sleep; can i turn the computer off; does my pc need to be on
问: 电脑要一直开着吗; 电脑睡眠就不能用了; 合上盖子就停了; 可以关电脑吗
en: Yes, this computer has to stay on and awake: it does the answering. Set the time until sleep in your system settings; on a company computer keep what the company chose.
zh: 对。电脑要一直开着、不能睡眠，回答是在它上面生成的。睡眠时间在系统设置里改；公司电脑请保持公司的设置。

## from-anywhere
ask: outdoor use; can i use it outside; can i use it away from home; use it on the train; can i use it on mobile data; tailscale; outdoor use; on the go; use it from anywhere
问: 出门能用吗; 在外面能用吗; 用流量能用吗; tailscale 怎么用
en: Yes, with a private network such as Tailscale on the phone and this computer, and the computer left on. Do not put CanUEven on a public address.
zh: 可以：手机和这台电脑都装 Tailscale 这类私人网络，并让电脑开着。不要把 CanUEven 放到公开网址上。
place: away.address

## no-code
ask: there is no qr code; home shows no code; where is the code; the qr code is missing
问: 主页上没有二维码; 看不到二维码; 码不见了
en: There is no code without a network. With Work IQ on there is one only for an encrypted way in, such as a private network or an https address.
zh: 没有网络就没有码。开着 Work IQ 时，只有加密的连接（私人网络或 https 地址）才有码。
place: home.connect

## code-gone
when: phone=now
ask: the code disappeared; the qr code is gone; where did the qr code go; the code went away after the scan
问: 二维码不见了; 二维码去哪了; 扫完二维码就没了
en: The QR code hides after the scan. If the phone locks, scan again: "Show the code for the phone" on Home brings it back.
zh: 扫描后，二维码会收起。手机锁屏后，请重新扫描：点主页上的“显示手机用的二维码”，它就会回来。
place: home.connect

## port
ask: another program is using; address in use; port 8787 is in use; address in use; another program is using the port; the port number changed
问: 端口被占用; 8787 被占用; 端口变了
en: If another program has the usual port, CanUEven may take another number, or not start and say what to change. Read the start window, then scan the code again.
zh: 常用端口被别的程序占了时，CanUEven 可能改用另一个端口号，或者不启动，并说明要改哪里。请看启动窗口，再重新扫码。

## glasses
when: glasses!=now
ask: the glasses show nothing; glasses stay dark; my glasses are blank; phone works but glasses do not; glasses not lighting up; nothing on the glasses; why do my glasses not answer
问: 眼镜上什么都没有; 眼镜不亮; 眼镜黑屏; 手机连上了眼镜没有; 眼镜没有显示
en: In the Even app, check that the glasses are connected, put them on, and scan the code on Home again. So far one person has tried CanUEven on real glasses; what worked is not known.
zh: 请在 Even 应用里看眼镜是否已连接，戴上眼镜，再扫一次主页上的码。目前只有一个人在真眼镜上试过 CanUEven，哪些部分能正常用，还不知道。
place: home.trouble

## real-glasses
ask: has it been tested on real glasses; does it work on the real g2; is it tested; which glasses work
问: 在真眼镜上测过吗; 支持哪些眼镜; 真的能在 g2 上用吗
en: It is made for Even Realities G2. So far one person has tried it on real glasses; what worked is not known. We test it with Even's simulator on Linux.
zh: 它是为 Even Realities G2 做的。目前只有一个人在真眼镜上试过，哪些部分能正常用，还不知道。我们是在 Linux 上用 Even 的模拟器测试的。

## touchpad
ask: how do i use the touchpad; how do i ask a question on the glasses; what does a double tap do; how do i stop an answer; how do i turn the page
问: 触控板怎么用; 怎么在眼镜上提问; 双击是什么; 点两下是什么; 怎么停止回答; 怎么翻页
en: Tap to start listening, tap again to send. Swipe down turns the page. A double tap goes one step back.
zh: 轻点开始听，再轻点一下发送。向下滑翻页。点两下返回上一步。

## battery
ask: battery drains fast; kills my phone battery; battery on g2; does it drain the battery; battery life; how long does the battery last; uses a lot of battery
问: 很费电吗; 耗电吗; 电池能用多久
en: I do not know: nobody has measured it on real glasses. The phone has to stay unlocked with the Even app open, which uses its battery.
zh: 我不知道，还没有人在真眼镜上量过耗电。手机要一直亮着并开着 Even 应用，会耗电。

## no-glasses
ask: i do not have the glasses yet; i dont have glasses; i do not have glasses; i have no glasses; can i try it without glasses; try without glasses; simulator; test it first
问: 没有眼镜能试吗; 我还没有眼镜; 我没有眼镜; 模拟器; 先试一下
en: Yes. Type a question here, or open the simulator: glasses on this screen, with your computer's microphone.
zh: 可以。在这里打字提问，或打开模拟器：屏幕上的虚拟眼镜，用电脑的麦克风。
place: glasses.virtual
do: try.simulator

## microphone
ask: the microphone did not start; mic not working; i said no to the microphone; it asks for the microphone; microphone permission
问: 麦克风没反应; 麦克风不能用; 我拒绝了麦克风权限; 麦克风权限
en: Allow the microphone for the Even app in the phone's settings, then scan the code again. In the simulator it is this computer's microphone.
zh: 请在手机设置里允许 Even 应用使用麦克风，再重新扫码。模拟器里用的是这台电脑的麦克风。

## heard-nothing
ask: i did not hear anything; it says it heard nothing; i talked and nothing happened; it heard nothing
问: 说了话却没听到; 显示没听到; 说话没反应
en: The recording was silent. Tap, speak while it is listening, then tap again.
zh: 录到的是静音。轻点一下，在它听的时候说话，再点一下。

## stt
when: hearing=trouble
ask: huggingface blocked; speech model failed; getting the speech model; speech is not ready; typing works but talking does not; speech model download failed; huggingface is blocked
问: 语音模型下载失败; 语音还没准备好; 打字可以说话不行
en: The speech model is not there yet or did not load. CanUEven tries again by itself; typing works meanwhile. The start window says why. If it names a server: ask IT to allow it, then start again.
zh: 语音模型还没下载好或没有载入。CanUEven 会自己再试，打字提问照常可用。启动窗口会写明原因。如果提到某个服务器，请让 IT 允许它，再重新启动。

## misheard
ask: it mishears me; wrong words; it writes nonsense; it never gets my name right; it hears chinese when i speak english; improve the hearing; it does not understand me
问: 总是听错; 听错字; 名字总听错; 我说英语它听成中文; 听得不准
en: Choose only the language you speak, add names under Names on My things, or set up Hears better in Settings with one press: 243 MB, once, with a licence of its own.
zh: 只选你说的那种语言；在“我的内容”的“让它听对人名”里添加名字；或在设置里一键设置“听得更准”：下载一次 243 MB，它有自己的许可。
place: hearing.better

## speak-chinese
ask: can it do chinese; does it speak mandarin; can i ask in chinese; does it understand cantonese; which languages does it understand
问: 能说中文吗; 支持普通话吗; 可以用中文提问吗; 能听懂粤语吗; 支持哪些语言
en: English and Mandarin are understood from the start, and the answer comes in your language. Hears better is better at Mandarin and also hears Cantonese, Japanese and Korean.
zh: 默认就能听懂英语和普通话，用什么语言问就用什么语言答。“听得更准”对普通话更好，还能听粤语、日语和韩语。
place: hearing.language

## speak-other
ask: can i speak german; does it understand french; does it speak spanish; does it understand other languages
问: 能说德语吗; 支持法语吗; 可以用日语吗; 其他语言
en: Settings offers English and Mandarin only. Another language is a line, STT_LANGUAGE, in the settings file; bridge/.env.example shows how.
zh: 设置里只有英语和普通话。其他语言要改设置文件里的 STT_LANGUAGE 一行，bridge/.env.example 里有说明。
place: hearing.language

## traditional
ask: i want traditional chinese; wrong characters; why is chinese in simplified; why is it traditional; change the chinese characters
问: 我要繁体字; 怎么变成繁体了; 字体不对; 怎么改成简体
en: Choose Simplified or Traditional characters under Settings, Hearing, or say which you want here.
zh: 在设置的语音识别部分选简体或繁体，也可以在这里告诉我要哪种。
place: hearing.chinese

## cut-off
ask: it stops listening too early; it cuts me off; do i have to tap again; how long can i speak; can it send when i stop talking
问: 没说完就停了; 能说多长; 一定要再点一下吗; 说完能自动发送吗
en: One recording is 30 seconds at most. You tap to send; with Hears better on, it can send after a pause instead.
zh: 一次最多录 30 秒。要点一下才发送；打开“听得更准”后，可以改成停顿后自动发送。
place: hearing.pause

## chinese-screen
ask: can this page be in chinese; change the screen language; how do i get the menu in english; why is this page in chinese; page language
问: 界面能改成中文吗; 怎么改界面语言; 菜单怎么改成英文
en: Yes: press English or 中文 at the bottom of the menu.
zh: 可以：点菜单下方的 English 或“中文”。
place: page.language

## cost
ask: will i be charged; i am worried about the cost; am i paying for every question; stop it from spending money; subscription; is it free; what does it cost; do i pay per question; hidden costs; is there a subscription; how much money; price
问: 使用要花钱吗; 会不会扣费; 要钱吗; 收费吗; 免费吗; 多少钱; 按次收费吗; 需要订阅吗
en: CanUEven and LM Studio cost nothing. Claude or ChatGPT charges your own key for each question and app. Copilot uses up its allowance, then may charge. Work IQ is billed to your company.
zh: CanUEven 和 LM Studio 不收费。Claude 或 ChatGPT 每个提问、每个应用都向你的密钥收费。Copilot 先用额度，超出后可能收费。Work IQ 由微软向公司收费。
place: answers.from

## use-cloud
ask: can i use chatgpt; can i use claude; i have chatgpt plus; i have a claude subscription; i have a chatgpt subscription; i have a chatgpt subscription can i use it; do i need a chatgpt subscription; how do i get an api key; i want a smarter ai; how do i use my own key
问: 可以用 chatgpt 吗; 可以用 claude 吗; 我有 chatgpt 会员; 怎么获取 api 密钥; 我想用更聪明的 ai
en: With your own API key from OpenAI or Anthropic; a ChatGPT or Claude subscription is not one. Your questions then go to that company, and it charges for each.
zh: 需要 OpenAI 或 Anthropic 的 API 密钥，ChatGPT 或 Claude 会员不算。之后问题会发给那家公司，按次收费。
place: answers.cloud

## use-copilot
ask: can i use github copilot; can i use copilot; i have a copilot subscription; i have copilot at work; how do i use copilot; does github copilot work; set up copilot
问: 可以用 github copilot 吗; 可以用 copilot 吗; 我有 copilot 订阅; 公司有 copilot; 怎么用 copilot; 怎么设置 copilot
en: Yes, GitHub Copilot, not Microsoft's Copilot in Word or Teams. Choose it in Settings. Questions go to GitHub and the company that made the model, and use your allowance. At work, ask IT first.
zh: 可以用 GitHub Copilot，但不是 Word、Teams 里的微软 Copilot。在“设置”里选择它。问题会发给 GitHub 和制作模型的公司，并用掉你的额度。在公司请先问 IT。
place: answers.from

## key-refused
ask: the key is not accepted; invalid api key; my key does not work; out of credit; error 401; too many requests
问: 密钥不对; 密钥不能用; 余额不足; 请求太多
en: Copy the whole key again from the company's website and check it in Settings. Fix no credit or too many requests on that website.
zh: 请到那家公司的网站重新完整复制密钥，在设置里检查。余额不足或请求太多要到它的网站处理。
place: answers.key

## remove-key
ask: where is my key stored; how do i delete my key; how do i remove my api key; stop using my key; where is my key saved
问: 怎么删除密钥; 密钥保存在哪里; 不想用密钥了
en: Settings has Remove this key, once that key is not in use. It stays valid at the company until you delete it there.
zh: 密钥不在使用时，设置里可以删除。在那家公司那里它仍然有效，要到它的网站删除。
place: answers.key

## what-leaves
ask: do you save this; is it private; does anything leave this computer; who can see my questions; is it private; is it listening all the time; do you save my questions; is my data sold; where do my questions go; privacy; is it safe
问: 有内容会离开这台电脑吗; 我的问题会传出去吗; 谁能看到我的问题; 会一直在听吗; 会保存我的问题吗; 隐私; 安全吗
en: With LM Studio, questions are answered on this computer; Claude, ChatGPT or a connected service gets something only after you choose it.
  Answers go to the glasses through the Even app. On the same Wi-Fi, people who only listen cannot read them; someone who tampers with the network can. CanUEven saves and logs no questions; LM Studio may log them itself.
zh: 用 LM Studio 时，问题在这台电脑上回答；只有你选择了 Claude、ChatGPT 或连接了服务，才会发送内容。
  回答经过 Even 应用传到眼镜。在同一个 Wi-Fi 上，只是监听的人看不到内容，但篡改网络的人可以。CanUEven 不保存也不记录问题；LM Studio 可能记在自己的日志里。
long: yes

## kept-how-long
ask: how long is my question kept; when do you forget; how long do you remember the conversation; forget after how long
问: 我的问题会保存多久; 多久会忘记; 对话记多久
en: Questions are kept in memory only, and forgotten ten quiet minutes after the last one, unless the time was changed in the settings file.
zh: 问题只放在内存里，最后一次提问十分钟后忘掉（设置文件里可以改这个时间）。

## code-leaked
ask: how do i get a new code; new qr please; somebody else has my code; i posted the qr code; someone scanned my code; how do i get a new qr code; change the code
问: 二维码被别人看到了; 别人扫了我的码; 怎么换一个二维码
en: Whoever has the code and can reach this computer can use it. There is no button: close CanUEven, delete the file .bridge-token in the folder bridge, start again and scan.
zh: 别人只要拿到二维码、又能连到这台电脑，就能使用。没有按钮：关掉 CanUEven，删除 bridge 文件夹里的 .bridge-token 文件，重新启动再扫码。
place: home.connect

## work-allowed
ask: is it safe for company data; will it see my questions; will it department see it; allowed on company laptop; can i use this at work; am i allowed to use this at work; is it gdpr compliant; will it see what i do; is it allowed on a company laptop
问: 公司允许用吗; 工作中可以用吗; it 会看到吗; 符合公司规定吗
en: I cannot say: that is your company's decision. Ask IT before you put work matters in it. docs/security.md is written for them.
zh: 这个我说了不算，要由公司决定。涉及工作内容前请先问 IT。docs/security.md 就是写给他们看的。

## company
ask: this is a company computer; it is a work computer; my work laptop blocks it; company security blocked it; smart app control; admin rights needed; it blocked this; how do i get around the block
问: 这是公司的电脑; 公司电脑不让运行; 被公司拦截了; 需要管理员权限; it 部门不让装
en: Ask IT before you install anything. I do not go around what the company blocks. The first start needs nodejs.org, registry.npmjs.org, huggingface.co and *.hf.co. docs/security.md is written for IT.
zh: 安装前先问 IT。公司拦住的我不绕过。首次启动需要 nodejs.org、registry.npmjs.org、huggingface.co、*.hf.co。详见 docs/security.md。

## zip
when: ai=none
ask: nothing happens when i double click; the zip will not run; it says extract first; windows start flashes and is gone
问: 双击没反应; 压缩包打不开; 要先解压吗
en: Unpack the ZIP first: on Windows, right-click it and choose Extract All. Then double-click the start file in the new folder.
zh: 请先解压 ZIP：在 Windows 上右键选“全部解压缩”。然后在新文件夹里双击启动文件。

## windows-warning
ask: smartscreen blocks it; windows protected your pc; unknown publisher; is it a virus; smartscreen blocks it
问: windows 已保护你的电脑; 提示未知发布者; 是病毒吗
en: Windows says this about downloaded start files. If you got it from the project's own GitHub page: More info, then Run anyway. On a company computer, ask IT.
zh: Windows 对下载的启动文件会这样提示。如果来自本项目的 GitHub 页面，点“更多信息”再点“仍要运行”。公司电脑请咨询 IT 部门。

## mac-warning
ask: mac says it cannot be opened; apple could not verify; cannot open mac start command; mac wants to move it to the trash
问: mac 打不开启动文件; 苹果无法验证; mac 提示移到废纸篓
en: If you got it from the project's own page: System Settings, Privacy & Security, then Open Anyway. On a company Mac, ask IT.
zh: 如果来自本项目页面：打开“系统设置”的“隐私与安全性”，点“仍要打开”。公司的 Mac 请咨询 IT 部门。

## parts-refused
ask: stuck on downloading; downloading stuck at first start; proxy; stuck on downloading parts; npm error; getting the parts failed; first start fails to download; proxy blocks the download
问: 下载组件卡住; 下载组件失败; npm 报错; 第一次启动下载失败
en: The first start needs the internet, and the start window says why it stopped. If the network refuses, ask IT about nodejs.org, registry.npmjs.org, huggingface.co and *.hf.co.
zh: 第一次启动需要联网，启动窗口会写明停下的原因。如果被网络拒绝，请让 IT 放行 nodejs.org、registry.npmjs.org、huggingface.co 和 *.hf.co。

## disk-full
ask: there is no space left on my computer; delete some files to make space; free up space for me; disk is full; no space left; how big is it; how much disk space does it need; not enough storage
问: 硬盘满了; 空间不够; 需要多大空间; 占多少空间
en: CanUEven needs about 1.5 GB. An AI model is the big part, 4 to 8 GB or more. Free some space or take a smaller model; CanUEven deletes nothing of yours.
zh: CanUEven 大约需要 1.5 GB。占地方的是 AI 模型，4 到 8 GB 或更多。请腾出空间或选小一点的模型；CanUEven 不会删你的东西。

## page-gone
ask: i closed the tab how do i get it back; where did the page go; canueven has stopped; already running; how do i start it again
问: 网页关掉了怎么回来; 页面不见了; 怎么重新启动
en: Double-click the start file again. A running CanUEven shows its page; a stopped one starts. Keep the start window open.
zh: 再双击一次启动文件。正在运行就打开页面，停了就重新启动。启动窗口请保持打开。

## own-window
ask: can it be a real app not a browser tab; own window does not work; why does it open in the browser; why does it open in chrome
问: 能不能用单独的窗口打开; 为什么在浏览器里打开; 单独窗口打不开
en: Settings can open CanUEven in a window of its own from the next start: about 100 MB more, and many company computers block that program. The browser works just as well.
zh: 设置里可以让 CanUEven 从下次启动起用单独的窗口：要多下载约 100 MB，很多公司电脑会拦截这个程序。用浏览器功能完全一样。
place: window.own

## moved-folder
ask: i moved the folder and it broke; can i move the folder; can i put it on a usb stick; can i put it on onedrive or a network drive
问: 文件夹移动以后坏了; 可以移动文件夹吗; 能放在u盘上吗
en: Close CanUEven, move the folder, then start it from the new place. Keep it on this computer's own disk. A shortcut can then be pointed to the new folder.
zh: 先关掉 CanUEven，移动文件夹，再从新位置启动。请放在本机磁盘上。快捷方式可以重新指向新文件夹。
place: window.shortcut

## connect-calendar
ask: how do i connect my calendar; add my google calendar; show my meetings; outlook calendar; apple calendar
问: 怎么连接日历; 连接我的日历; 怎么看我的会议; 苹果日历
en: On Connectors, copy your calendar's private address from Google, Outlook.com or iCloud and paste it in its field there, never here. CanUEven only reads it.
zh: 在“连接”页里，从 Google、Outlook.com 或 iCloud 复制日历的私密地址，粘贴到那里的输入框，不要粘贴在这里。CanUEven 只读取。
place: connect.calendar

## calendar-address
ask: wrong address for calendar; wrong address; the calendar address does not work; no secret address in google; wrong calendar address; it says that is a web page
问: 日历地址不对; 找不到私密地址; 日历连不上
en: In Google it is the Secret address in iCal format. If a work account does not show it, your company does not allow it.
zh: 在 Google 里要用“iCal 格式的私密地址”。工作账号里看不到，就是公司不允许。
place: connect.calendar

## calendar-stale
ask: a meeting is missing; the calendar shows the old time; the calendar did not update; calendar is wrong
问: 会议没更新; 日历不对; 少了一个会议
en: New entries can take hours: Google or Microsoft decide when the address is renewed. Check the calendar itself for anything urgent.
zh: 新内容可能要几个小时才出现，由 Google 或微软决定。急事请直接看日历。
place: connect.list

## which-services
ask: what can i connect; can i connect todoist; can i connect microsoft to do; can i connect spotify; can i connect gmail; which services work
问: 能连接什么; 能连接待办吗; 可以连接哪些服务
en: A calendar by its address, Todoist, TickTick, Any.do, Notion, Fastmail, Home Assistant and more under Connectors, or a service by its own address. You sign in yourself. No real account was tried.
zh: 可以用地址连接日历，还有 Todoist、TickTick、Any.do、Notion、Fastmail、Home Assistant 等，或按地址连接其他服务。由你自己登录。还没用真实账号试过。
place: connect.add

## sign-in-again
ask: todoist stopped working; it says sign in again; connection to notion lost
问: 要重新登录; 服务断开了
en: A service asks for a new sign-in when its permission ends or the password changed. Connectors shows which, with a button.
zh: 授权到期或改过密码时，服务会要求重新登录。“连接”页会显示是哪一个，并有按钮。
place: connect.list

## work-iq
ask: what is work iq; connect teams and outlook at work; microsoft 365; can it read my work email
问: work iq 是什么; 能看公司邮件吗; 连接 microsoft 365
en: It looks things up in your company's Microsoft 365, and only reads. It is off until you switch it on, needs your company's yes, the local model and an encrypted connection.
zh: 它在公司的 Microsoft 365 里查资料，只读不改。默认关闭，需要公司同意、本机模型和加密连接。
place: work.iq

## work-iq-fails
ask: work iq not working; work iq does not work; work iq error; eula; workiq sign in failed
问: work iq 用不了; work iq 报错; work iq 登录失败
en: Settings, Work IQ, says what is missing. Accepting Microsoft's terms and signing in are yours to do, with the steps in docs/work-iq.md.
zh: 设置的 Work IQ 部分会写明缺什么。接受微软条款和登录要你自己做，步骤见 docs/work-iq.md。
place: work.iq

## make-app
ask: i want an app for shopping; i want an application; can you make apps; how do i make an app; how do i build my own app; can it write a game
问: 帮我做个应用; 帮我做一个应用; 能做应用吗; 怎么做应用; 可以自己做小应用吗
en: Yes. Say what it should do, for example "Make me a push-up counter". A simple one like that is there at once; others take a few minutes.
zh: 可以。说出想要什么，例如“帮我做一个俯卧撑计数器”。这样简单的马上就有；其他的需要几分钟。
place: apps.build

## build-failed
ask: could not get this app to work; app build stuck; the app could not be built; building failed; it could not get this app to work; app build stuck
问: 应用做失败了; 做应用失败; 应用没做成
en: A small model on this computer often fails at apps. Ask for something simpler, take a bigger model, or let Claude or ChatGPT build with your own key.
zh: 电脑上的小模型做应用常常失败。把要求说简单些，换大一点的模型，或用自己的 Claude、ChatGPT 密钥来做。
place: apps.build

## app-broken
ask: apps not working; fix the app; the app crashes; the app is broken; it was better before; my app does not work; how do i undo a change to an app
问: 应用坏了; 应用出错; 改坏了怎么办; 怎么撤销应用的修改
en: On Apps you can undo the last change of an app, or have it repaired.
zh: 在“应用”页里可以撤回上一次修改，或让 AI 修好它。
place: apps.list

## app-live-data
ask: make a weather app; app with live scores; app with stock prices; an app that takes photos; can apps use the internet
问: 做一个天气应用; 应用能上网吗; 应用能拍照吗
en: Apps have no internet and no camera, so no live weather, scores or prices. They can use what you connected, such as your calendar or to-dos.
zh: 应用不能上网，也没有摄像头，所以做不了实时天气、比分或股价。可以用你连接的日历、待办等。
place: apps.build

## timers
ask: can i set an alarm; the timer did not ring; can it remind me; there is no sound; do timers make a sound
问: 能定闹钟吗; 计时器没响; 可以提醒我吗; 没有声音
en: Say "remind me in 20 minutes" or "remind me at three to call home" to the glasses. They make no sound, only blink, and stop when the phone locks: use the phone's alarm for what matters.
zh: 对眼镜说“二十分钟后提醒我”或“三点提醒我打电话回家”。没有声音，只会闪；手机锁屏就停。重要的事请用手机闹钟。

## notes
ask: where are my notes; it forgot what i told it; how do i make it remember things; can it take notes
问: 我记的东西在哪里; 它忘了我说的话; 怎么让它记住
en: Switch keeping on under My things, then say "remember that ..." and tap to confirm. It is a plain file on this computer: keep no passwords there.
zh: 在“我的内容”里打开记事，然后说“记住……”再点一下确认。内容是这台电脑上的普通文件，不要存密码。
place: things.notes

## papers
ask: can it read my pdf; ask about a document; read my files; take a picture with the glasses; my scanned file does not work
问: 能看我的文件吗; 能读 pdf 吗; 能拍照吗
en: Add PDF, Word or text files under My things; scans without text cannot be read. The glasses have no camera: pictures are sent from the phone, to a model that can see.
zh: 在“我的内容”里添加 PDF、Word 或文本；没有文字的扫描件读不了。眼镜没有摄像头，图片用手机发给能看图的模型。
place: things.papers

## update
ask: how do i update; does it update itself; which version is this; how to get the new version
问: 怎么更新; 会自动更新吗; 现在是什么版本
en: This is version {version}. CanUEven looks for a new one only when you ask, at GitHub. A downloaded one is installed at the next start.
zh: 现在是 {version} 版。只有你要求时 CanUEven 才去 GitHub 查新版本。下载后下次启动时安装。
place: update
do: update.check

## update-failed
ask: update did not work; the update did not work; still the old version; updating broke it; github is not answering
问: 更新失败; 还是旧版本; github 连不上
en: Settings, Updates, says why. A downloaded version waits until CanUEven and its start window are closed and started again. A blocked GitHub stays blocked: ask IT.
zh: 设置的更新部分会写原因。已下载的版本要关掉 CanUEven 和启动窗口后重新启动才装上。GitHub 被拦截请咨询 IT 部门。
place: update

## shortcut
ask: start it easier; shortcut is dead; is there a shortcut; how do i start it more easily; can it start with windows automatically; start automatically with the computer
问: 有快捷方式吗; 怎么更方便地启动; 能开机自动启动吗
en: CanUEven can put a shortcut on the desktop, in Applications or in the app menu. It has no switch for starting together with the computer.
zh: CanUEven 可以在桌面、应用程序或应用菜单里放一个快捷方式。没有开机自动启动的开关。
place: window.shortcut

## uninstall
ask: how do i delete canueven; remove it from my computer; uninstall; how do i uninstall; how do i remove canueven; delete everything from my computer; get this off my pc; how do i get rid of it
问: 我不想用了,怎么删掉; 怎么卸载; 怎么删除 canueven; 怎么从电脑上去掉
en: First disconnect your services and remove the shortcut. Then close CanUEven and delete its folder; your notes, papers and apps go with it. LM Studio is removed separately.
zh: 先断开服务、移除快捷方式。再关掉 CanUEven 删除它的文件夹；记事、文件和应用会一起删掉。LM Studio 要单独卸载。

## what-can-glasses
ask: what can my glasses do; what can i ask; what is this for; what features are there; what can i do with it
问: 我的眼镜能做什么; 这个有什么用; 有什么功能; 能用来干什么
en: Answer questions, keep time and lists, translate, show steps, keep notes and open apps. See Try it, More to say.
zh: 回答问题、计时、列清单、翻译、一步步带你做、记事，还能打开应用。请看“试一试”里的“更多说法”。
place: home.sayings

## what-can-you-do
ask: what is this even for; help; what can you do; who are you; what is canueven; how can you help me; i need help
问: 帮助; 你能做什么; 你是谁; canueven 是什么; 我需要帮助
en: Here I help set things up, find faults and change settings. On the glasses you can ask questions, set timers, take notes and use apps.
zh: 在这里，我帮你设置、找问题、改设置。在眼镜上可以提问、计时、记事、用应用。

## cannot
ask: why can it not do anything; call my mom; can it play music; can it send email; can it make calls; can it show the weather; what is the weather; can it browse the internet; why can it not do anything
问: 能放音乐吗; 能打电话吗; 能发邮件吗; 今天天气怎么样; 能上网查吗
en: Not by itself: no live weather, news or prices, no sound, no calls. A connected service can do some things, after your tap.
zh: 它自己做不到：没有实时天气、新闻和价格，没有声音，不能打电话。连接的服务可以做一些事，要你点一下确认。

## not-yet
en: That is not built yet.
zh: 这个功能还没有做出来。

## lm-setup
ask: how do i set up lm studio; how to install lm studio; help me with lm studio; walk me through lm studio
问: 怎么安装 lm studio; 怎么设置 lm studio
en: Get LM Studio from lmstudio.ai, install it and open it once. Home then shows the next step, which is getting a model: one button. I can point, you press.
zh: 从 lmstudio.ai 下载 LM Studio，装好后打开一次。主页会显示下一步：下载一个模型，只要按一个按钮。
place: home.choose

## model-size
ask: how much memory do i need; how big is the model download; how big a model can i run
问: 多大内存能用; 模型有多大
en: A model has to fit in this computer's memory, and a download is usually 4 to 8 GB. Home and Settings offer ones that fit; more memory allows bigger, better ones.
zh: 模型要能放进这台电脑的内存，下载通常是 4 到 8 GB。主页和设置会推荐放得下的；内存越大，能用越大、越好的模型。
place: answers.model

## api-key
ask: how do i get an api key; where do i get a key; where is the api key from; make an api key
问: 怎么弄到密钥; 密钥在哪里拿
en: Make a key on the company's website for developers: platform.claude.com/settings/keys or platform.openai.com/api-keys. Add credit there. Paste it in Settings, never here.
zh: 到公司开发者网站建密钥并充值：platform.claude.com/settings/keys 或 platform.openai.com/api-keys。只粘贴到设置里。
place: answers.key

## key-safe
ask: is my key safe; is it safe to put my api key here; who can see my key
问: 密钥安全吗; 密钥可以填在这里吗
en: Not here: type a key only in its own field in Settings. It is saved on this computer only and is never shown again.
zh: 不要填在这里：密钥只填在设置里它自己的输入框。它只保存在这台电脑上，以后不会再显示。
place: answers.key

## two-phones
ask: can two phones use it; more than one phone; can my partner use it too
问: 两个手机可以一起用吗; 另一个手机能用吗
en: Every phone that scans the code can use this computer, so show it only to people you trust.
zh: 扫过这个码的手机都能使用这台电脑，所以只给你信任的人看。
place: home.connect

## scan-again
ask: do i have to scan every time; must i scan again; i need to scan again; scan the code again each time
问: 每次都要重新扫码吗; 还要再扫一次吗; 我要重新扫码
en: After the phone locked or the Even app was closed, scan the code on Home again. It changes a little after a scan, so use the one on the screen, not a saved picture.
zh: 手机锁屏或关掉 Even 应用之后，请再扫一次主页上的码。每次扫过后码会有一点变化，所以请扫屏幕上的，不要用保存的图片。
place: home.connect

## code-hard-to-scan
ask: the camera cannot read the code; the code is too small; the qr code will not scan
问: 二维码扫不出来; 二维码太小; 扫不上二维码
en: Make the code bigger by zooming the browser (Ctrl and +, or Command and +), turn the screen bright, and scan from inside the Even app: Even Hub, Scan QR.
zh: 放大浏览器（Ctrl 加 +，或 Command 加 +），把屏幕调亮，再在 Even 应用里扫：Even Hub，Scan QR。
place: home.connect

## cable
ask: the computer is on a cable; does it work with ethernet; wired computer; my pc is not on wifi
问: 电脑插网线可以吗; 台式机没有 Wi-Fi
en: A computer on a network cable is fine if it is on the same home network as the phone's Wi-Fi. If the phone cannot reach it, try the other connection under the code on Home.
zh: 电脑插网线也可以，只要和手机的 Wi-Fi 在同一个家庭网络。手机连不上时，换主页码下面的另一个连接试试。
place: home.connect

## no-internet
ask: does it work without internet; can i use it offline; no internet; offline use
问: 没有网络能用吗; 离线能用吗; 不联网能用吗
en: With LM Studio, answers need no internet, but the phone and computer still need one network between them. Claude, ChatGPT and updates need the internet.
zh: 用 LM Studio 回答不需要上网，但手机和电脑仍要在同一个网络里。Claude、ChatGPT 和更新需要上网。
place: answers.from

## cannot-see
ask: can you see my screen; do you see what is on my computer; can you watch my screen
问: 你能看到我的屏幕吗; 你能看见我的电脑吗
en: No. I see only what you type here, and what CanUEven itself is set to. I cannot see your screen, your mouse or other programs.
zh: 看不到。我只看得到你在这里打的字，以及 CanUEven 自己的设置。看不到你的屏幕、鼠标和其他程序。

## apps-cloud
ask: can claude see what is in my apps; can chatgpt read my apps; does the cloud see my app data
问: claude 能看到我应用里的内容吗; chatgpt 会读我的应用吗; 应用里的东西会发到云端吗
en: Only if you switch it on in Settings, under “What the assistant may use”. Then a question that names an app asks you first, and only your tap on Send sends it. An app’s own question goes anyway.
zh: 要你自己在电脑的“设置”里“助手可以使用的内容”下打开开关。之后点名某个应用的问题会先问你，你点“发送”才发过去。应用自己问 AI 时照样会发。
place: apps.list
