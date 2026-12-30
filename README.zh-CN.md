<p align="right"><a href="README.md">English</a></p>

<h1 align="center">CanUEven</h1>
<h3 align="center">在 Even Realities G2 眼镜上，看到下一件事，开口就能问。</h3>
<p align="center">在你自己电脑上运行的免费程序。由这台电脑上的 AI 回答你，通过免费的 LM Studio。<br>你也可以选择 ChatGPT 或 Claude 这样的服务。</p>

<p align="center"><img src="docs/readme/front-day.png" width="520" alt="早上的眼镜画面：上午 9:12，下一件事是 10:30 给水管工打电话，还有 1 小时 18 分钟，今天的四个提醒排在一条线上（英文画面）"></p>

<p align="center"><b>这是测试版（beta）。目前只有一个人在真的眼镜上试过，哪些部分能正常用，我们还不知道。</b> 图片来自程序本身（图中文字为英文），数据是虚构的。<a href="#测试过什么没测过什么">测试过什么</a></p>

- **一眼看到今天。** 说“今天下午五点提醒我买花”，眼镜就会显示下一件事和还剩多少时间。
- **随身带上。** 在电脑上复制门禁码或一张短清单，在“主页”按 **Ctrl+V**（Mac 上按 **Cmd+V**）。它就出现在眼镜上，最晚保留到午夜。选好 AI 并连接眼镜后，“主页”就会提供这个功能。[详情（英文）](docs/glasses.md#take-it-along)
- **用自己的话问。** “定一个十分钟的计时器”，“把牛奶加到清单”。也可以要一个自己的应用：“给我做一个数俯卧撑的应用”。

**最高级别的隐私只有 LM Studio。使用 ChatGPT、Claude 或任何其他网络服务时，请当作你说的话没有任何隐私。**  
最高等級的隱私只有 LM Studio。使用 ChatGPT、Claude 或任何其他網路服務時，請當作你說的話沒有任何隱私。

<p align="center"><a href="#开始使用"><b>没有眼镜也能试</b></a> · <a href="https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip">下载（ZIP）</a> · <a href="docs/guide.md">完整指南（英文）</a></p>

## 它能做什么

<p align="center">
<img src="docs/readme/assistant.webp" width="410" alt="一句话说三件事：给意面定十分钟计时器，把牛奶加到清单，五点提醒我给 Priya 打电话。眼镜显示三件都已完成。（英文画面）">
<img src="docs/readme/front-along.png" width="410" alt="随身带着的一张卡片：B2.14 房间，门禁码 0917#，号码用大字显示（英文画面）">
</p>

- **轻点，说话，再轻点，** 可以用英语或普通话。它常常听错词，房间吵的时候更多；在“设置”里打开“听得更准”会好一些（[测量结果（英文）](docs/tested.md#on-the-glasses)）。[可以说的所有话（英文）](docs/glasses.md)
- **最后由你决定。** 说“撤销”可以撤回计时器或清单的改动。发送、花钱、删除应用或笔记，以及对已连接服务的任何改动，都要等你轻点确认。
- **其他各种问题**需要 AI。AI 可能出错：看病、合同和紧急情况不要依赖它。
- **自带 28 个应用。** 例如**几点下班**（Home By）告诉你今天几点能真正下班。[全部应用（英文）](docs/apps.md)
- **你自己的应用。** 简单的计数应用马上就能做好。其他愿望大多要由 AI 来写，电脑上的小模型常常做不成（我们的测试里 8 个简单愿望做对了 3 个）。ChatGPT 和 Claude 还没有试过。

<p align="center"><a href="docs/apps.md"><picture><source media="(max-width: 600px)" srcset="docs/readme/apps-tall.png"><img src="docs/readme/apps.png" width="830" alt="八个自带应用的示例画面：Next Meeting、Time Plan、Speaking Time、Day Board、Friend Sky、Focus Tree、Look Up 和 Spin It"></picture></a></p>

## 开始使用

> [!IMPORTANT]
> **如果是工作单位的电脑，在下载或粘贴任何东西之前，请先问 IT 部门。** 指南里有[一份 IT 需要放行的清单（英文）](docs/guide.md#on-a-company-computer)。如果那里有什么被拒绝或拦截，请停下来问 IT。文件被拒绝时，不要改用一行命令绕过去；反过来也一样。

已经有 CanUEven？不用重新下载：在 CanUEven 里打开“设置”，再到“更新”。

### 1. 先运行起来

需要约 1.5 GB 可用空间。粘贴适合你电脑的那一行，按回车。它会从 GitHub 把 CanUEven 下载到你的用户文件夹并启动。如果 CanUEven 还开着，请先关闭。

已经下载了 ZIP，或者这一行在你自己的电脑上不管用？请打开下面的**手动启动**。

<details open>
<summary><b>Windows</b>（10 或 11）</summary>

按 Windows 键，输入**终端**（Windows 10 上输入 **PowerShell**），按回车，然后粘贴：

```
cmd /c "cd /d %USERPROFILE% && curl -fL https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip -o CanUEven.zip && tar -xf CanUEven.zip && CanUEven-main\windows-start.bat"
```
</details>
<details open>
<summary><b>Mac</b>（Apple 芯片，macOS 14 或更新）</summary>

按 Command 和空格键，输入**终端**，按回车，然后粘贴：

```
cd ~ && curl -fL https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip -o CanUEven.zip && unzip -oq CanUEven.zip && bash CanUEven-main/mac-start.command
```
</details>
<details>
<summary><b>Linux</b>：点击展开</summary>

打开终端并粘贴。这一行需要 `curl` 和 `unzip`；如果缺少其中一个，请手动启动。

```
cd ~ && curl -fL https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip -o CanUEven.zip && unzip -oq CanUEven.zip && bash CanUEven-main/linux-start.sh
```
</details>
<details>
<summary><b>手动启动</b>（用 ZIP）：点击展开</summary>

1. [下载 ZIP](https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip)，解压到你自己的用户文件夹，不要放在“文档”（Mac 上叫“文稿”）或“桌面”：它们常常会同步到网上。在 Windows 上，右键点它，选“全部解压缩”。
2. 打开新文件夹（如果里面还有一个文件夹，也打开它）。双击 `windows-start.bat`，Mac 上双击 `mac-start.command`。在 Linux 上，右键点 `linux-start.sh`，选“作为程序运行”（或输入 `bash linux-start.sh`）。
3. 你自己的电脑第一次可能不让打开。如果是工作单位的电脑不让打开，请到此为止，先问 IT 部门。
   - Windows：点“更多信息”，再点“仍要运行”。没有这个按钮？在[指南（英文）](docs/guide.md#step-2-start-canueven)里打开 **First start on Windows**。
   - Mac：点“完成”，再到“系统设置”、“隐私与安全性”、“仍要打开”。
</details>

第一次启动要几分钟。启动窗口请一直开着：关掉它，CanUEven 就停止了。CanUEven 使用 Node.js 20.17 或更新版本，没有的话会自己下载一份。电脑可能会问是否允许 **Node.js**（Mac 上叫 **node**）接受连接。手机需要它：在你自己的电脑上，请允许它在专用网络上接受连接。如果是工作单位的电脑，请先问 IT 部门。

**浏览器会打开“主页”。点三句话中的一句。** 这些不需要眼镜、账号，也不需要 AI。什么都没打开，或者窗口里显示错误？[怎么办（英文）](docs/guide.md#if-something-doesnt-work)

<p align="center"><img src="docs/readme/front-home.png" width="720" alt="电脑上的“主页”，标题是“现在就试试”：眼镜画面显示俯卧撑计数 12，下面是触碰按钮和三句可以点的话（英文画面）"></p>

### 2. 选择由谁回答

在“主页”上点“想问什么都行：选择一个 AI”。拿不准就选 LM Studio。

- **LM Studio：免费，也最保护隐私。** 从 [lmstudio.ai](https://lmstudio.ai) 安装（它有自己的条款），打开一次，再到“主页”点按钮，下载它推荐的模型。只需下载一次，4 到 8 GB。如果 LM Studio 里有好几个模型，由已加载的那个回答。想固定用一个，就在“主页”点“固定用一个模型”。请选聊天模型，不要选只用来识别图片中文字的模型。
- **ChatGPT 或 Claude：没有隐私。** 你需要 API 密钥，按问题付费（[OpenAI 密钥](https://platform.openai.com/api-keys)，[Claude 密钥](https://platform.claude.com/settings/keys)）。聊天订阅不是密钥。
- **GitHub Copilot：没有隐私。** 你需要付费订阅和一个 [Copilot 密钥](https://github.com/settings/personal-access-tokens/new?name=CanUEven&expires_in=30&user_copilot_requests=read)。如果是你个人的订阅，GitHub 可能用你发送的内容训练它的 AI，除非你在 GitHub 那里关掉这一项。还没有人用真实的密钥试过。[请先读这里（英文）](docs/guide.md#use-github-copilot-instead-cloud)

### 3. 连接眼镜

你需要 G2 眼镜，以及装了 Even 应用的手机。手机和电脑要在同一个 Wi-Fi 上。

1. 只需一次：用 Even 应用的账号登录 [hub.evenrealities.com](https://hub.evenrealities.com)。然后彻底关闭 Even 应用再打开。
2. “主页”上还没有二维码？点那里的“我有眼镜：连接眼镜”或“显示手机用的二维码”，看到哪个就点哪个。
3. 在 Even 应用里：**Even Hub**、**Scan QR**，扫“主页”上的二维码。扫描后二维码会收起，这是正常的。允许使用麦克风。在 iPhone 上，还要允许它查找本地网络上的设备。
4. 眼镜上显示“轻点提问”。轻点，提问，再轻点。双击返回。

连不上？[常见原因（英文）](docs/guide.md#if-something-doesnt-work)。

**以后每天：** 双击 CanUEven 文件夹里的启动文件，再扫码。如果当时是粘贴一行命令启动的，这个文件夹就是你用户文件夹里的 `CanUEven-main`。在眼镜上问过第一个问题后，“主页”会提供一个快捷方式。电脑别睡眠，手机保持解锁并开着 Even 应用。如果手机锁屏了，请重新扫码。“主页”上没有二维码？点“显示手机用的二维码”。

### 随处使用

离开自己的 Wi-Fi 也想用眼镜，就在电脑和手机上都装 [Tailscale](https://tailscale.com) 并打开，再在二维码下面选“在任何地方，打开 VPN”（[步骤（英文）](docs/guide.md#from-anywhere)）。公司的设备请先问 IT。不要用公开隧道服务：那会把 CanUEven 暴露在公网上。

在同一个 Wi-Fi 上，只是监听的人看不到你说的话，但篡改网络的人可以。所以请用你信任的网络（[详情（英文）](docs/security.md#the-same-wi-fi)）。

## 默认保护隐私

- **什么留在电脑上：** 你的声音在你的电脑上变成文字；用 LM Studio 时，也由电脑上的 AI 回答。CanUEven 不记录也不保存问题和回答。LM Studio 会在你的电脑上保留它自己的日志。
- **什么会离开电脑：** 用 ChatGPT 或 Claude 时，问题会发给那家公司；用 GitHub Copilot 时，会发给 GitHub 和制作模型的公司。你连接的服务或 Work IQ（工作邮件和日历）通过互联网查询。
- **应用里保存的内容**留在电脑上，除非你打开相应的开关，并且每次都点“发送”。即使这样，你的笔记、文件、演讲稿，以及 CanUEven 自己的计时器、提醒和清单绝不会一起发出（应用自己保存的内容里可能有这类字句）。应用自己问 AI 时，问的话总会发出去，其中可能包含它保存的内容。[具体规则（英文）](docs/security.md#the-apps-switch-an-app-after-a-tap)
- **我们无法保证的：** 声音和文字经过 Even 应用，而 Even 没有说明它会转发什么。公司信息经过眼镜之前请先问 IT。[完整说明（英文）](docs/security.md)

## 测试过什么，没测过什么

**在真的眼镜上：** 有一个人用 G2 眼镜试过 CanUEven，但感到困惑：LM Studio 里正在使用一个视觉模型（能看图片的模型），让人觉得 CanUEven 坏了；二维码也不见了。我们不知道那是哪个模型，也不知道哪些部分能正常用：显示、轻点、麦克风，还是回答。从 0.7.4 版起，如果 LM Studio 里有好几个模型，“主页”会说明由哪个回答，也会说明怎样让二维码回来。这些改动还没有人在真的眼镜上试过。

**据我们所知，还没有人试过：**

- 在 Mac 上从启动到得到语音提问的回答的全过程
- ChatGPT 或 Claude 的付费密钥，或 GitHub Copilot 的真实密钥
- 真实的日历或其他账号，或真实的微软登录
- “随处使用”所需的真实 VPN
- 有自己的代理或证书的真实公司网络
- 在自己的 Windows 电脑上粘贴“开始使用”里的那一行
- 故意攻破应用所在的隔离环境

中文文字没有母语者读过。

**试过的：** 有一个人于 2026 年 12 月 29 日在 Windows 电脑上用真的 LM Studio 用过 0.7.0 版。问题得到了回答。一天后，在那台电脑上通过**设置**里的**更新**装上了 0.7.3 版。那是平常使用，不是逐项测试。其余部分很多由自动检查覆盖，大多在 Linux 上进行，用替身代替 AI、手机和眼镜。GitHub 设置为在 Windows 和 Mac 机器上也运行这些检查，结果见本页底部的徽章。眼镜画面的一部分在 Even 的模拟器里试过。

**可以期待什么：** 像本页这样简单的指令不需要 AI。如果说得很随意，小模型常常会弄错，或者什么都不做。[详情（英文）](docs/tested.md) · [已知问题（英文）](docs/known-faults.md)

## 更新 CanUEven

打开“设置”里的“更新”，点“检查更新”，再点“下载版本 …”。然后关闭 CanUEven（不只是浏览器里的页面，启动窗口也要关），再重新启动。你的东西都保留。[更多（英文）](docs/guide.md#updating-canueven)

从 0.6.0 或更早的版本更新？出门前，每部手机都要重新扫描二维码；手机上的计时器和清单会随之结束。[先做什么（英文）](docs/guide.md#new-after-an-update-from-060-or-earlier)

## 帮助与更多（英文）

[出了问题](docs/guide.md#if-something-doesnt-work) · [怎么做……？](docs/guide.md#how-do-i-) · [完整指南](docs/guide.md) · [眼镜](docs/glasses.md) · [应用](docs/apps.md) · [连接服务](docs/connect.md) · [隐私与安全](docs/security.md) · [Work IQ](docs/work-iq.md) · [他人的作品](docs/licences.md) · [更新内容](CHANGELOG.md)

<details>
<summary>你的文件，以及如何删除 CanUEven</summary>

要删除 CanUEven：先断开已连接的服务；如果做过快捷方式，在“设置”里点“移除”；然后删掉文件夹。下面是文件夹里属于你的东西。[详情](docs/guide.md#where-everything-is-kept)。

| CanUEven 文件夹里 | 是什么 |
| --- | --- |
| `bridge/.env` | 你的设置和密钥 |
| `bridge/.bridge-token` | 这份 CanUEven 的密钥 |
| `bridge/.bridge-seal` | 手机二维码里的口令 |
| `bridge/apps/` | 你的应用，以及应用保存的内容 |
| `bridge/kept/remembered.json` | 你让它记住的事 |
| `bridge/kept/reminders.json` | 其他日子的提醒 |
| `bridge/kept/papers/` | 你添加的资料文字 |
| `bridge/kept/talks/` | 你的演讲稿 |
| `bridge/kept/cards/` | 记忆卡片 |
| `bridge/kept/my-words.txt` | 需要听准的名字 |
| `bridge/kept/assistant.json` | 你为助手关掉的项目 |
| `bridge/kept/connectors.json` | 你连接过的服务及其登录信息 |
| `bridge/kept/forgot-at` | 你上次说“忘掉一切”的时间，别无其他 |

</details>

[![检查](https://github.com/MNabikhel/CanUEven/actions/workflows/checks.yml/badge.svg)](https://github.com/MNabikhel/CanUEven/actions/workflows/checks.yml)
