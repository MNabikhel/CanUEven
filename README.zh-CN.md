<p align="right"><a href="README.md">English</a></p>

<h1 align="center">CanUEven</h1>
<h3 align="center">在 Even Realities G2 眼镜上，看到下一件事，开口就能问。</h3>
<p align="center">CanUEven 是在你自己电脑上运行的程序。由电脑上的 AI 回答（通过免费的 LM Studio），你也可以选择 ChatGPT 或 Claude 这样的服务。</p>

<p align="center"><img src="docs/readme/front-day.png" width="520" alt="早上的眼镜画面：上午 9:12，下一件事是 10:30 给水管工打电话，还有 1 小时 18 分钟，今天的四个提醒排在一条线上（英文画面）"></p>

<p align="center"><b>这是测试版（beta）。还没有人在真的眼镜上用过。</b> 图片来自程序本身（图中文字为英文），数据是虚构的。<a href="#测试过什么没测过什么">测试过什么</a></p>

- **一眼看到今天。** 说“今天下午五点提醒我买花”，眼镜就会显示下一件事和还剩多少时间。
- **随身带上。** 在电脑上复制门禁码或一张短清单，在“主页”按 **Ctrl+V**（Mac 上按 **Cmd+V**）。它就出现在眼镜上，最晚保留到午夜。选好 AI 并连接眼镜后，“主页”就会提供这个功能。
- **用自己的话问。** “定一个十分钟的计时器”，“把牛奶加到清单”。也可以要一个自己的应用：“给我做一个数俯卧撑的应用”。

**最高级别的隐私只有 LM Studio。使用 ChatGPT、Claude 或任何其他网络服务时，请当作你说的话没有任何隐私。**  
最高等級的隱私只有 LM Studio。使用 ChatGPT、Claude 或任何其他網路服務時，請當作你說的話沒有任何隱私。

<p align="center"><a href="https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip"><b>下载（ZIP）</b></a> · <a href="#开始使用">怎么开始</a> · <a href="docs/guide.md">使用指南（英文）</a></p>

## 没有眼镜也能试

1. [下载](https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip)并解压到你自己的用户文件夹。如果是工作单位的电脑，请先问 IT 部门。
2. 双击 `windows-start.bat`，Mac 上双击 `mac-start.command`。第一次启动要几分钟。如果系统不让打开，请看[开始使用](#开始使用)，Linux 也在那里。
3. 浏览器会打开“主页”。点三句话中的一句，或输入你自己的话。这些不需要眼镜、账号，也不需要 AI。

<p align="center"><img src="docs/readme/front-home.png" width="720" alt="电脑上的“主页”，标题是“现在就试试”：眼镜画面显示俯卧撑计数 12，下面是触碰按钮和三句可以点的话（英文画面）"></p>

## 它能做什么

<p align="center">
<img src="docs/readme/assistant.webp" width="410" alt="一句话说三件事：给意面定十分钟计时器，把牛奶加到清单，五点提醒我给 Priya 打电话。眼镜显示三件都已完成。（英文画面）">
<img src="docs/readme/front-along.png" width="410" alt="随身带着的一张卡片：B2.14 房间，门禁码 0917#，号码用大字显示（英文画面）">
</p>

- **轻点，说话，再轻点，** 可以用英语或普通话。问“你能做什么？”了解其余功能，或看[这一页（英文）](docs/glasses.md)。
- **最后由你决定。** 说“撤销”可以撤回计时器或清单的改动。发送、花钱、删除应用或笔记，以及对已连接服务的任何改动，都要等你轻点确认。
- **其他各种问题**需要 AI：你自己电脑上的，或 ChatGPT、Claude 这样的服务。AI 可能出错：看病、合同和紧急情况不要依赖它。
- **自带 28 个应用。** **几点下班**（Home By）告诉你今天几点能真正下班。[全部应用（英文）](docs/apps.md)
- **你自己的应用：** 像上面那样的计数应用马上就能做好。其他愿望大多要由 AI 来写，电脑上的小模型常常做不成（我们的测试里 8 个简单愿望做对了 3 个）；ChatGPT 和 Claude 还没有试过。

<p align="center"><a href="docs/apps.md"><picture><source media="(max-width: 600px)" srcset="docs/readme/apps-tall.png"><img src="docs/readme/apps.png" width="830" alt="八个自带应用的示例画面：Next Meeting、Time Plan、Speaking Time、Day Board、Friend Sky、Focus Tree、Look Up 和 Spin It"></picture></a></p>

## 开始使用

你需要 G2 眼镜、装了 Even 应用的手机、一台电脑，约 1.5 GB 可用空间，外加放 AI 模型的空间。**用公司电脑？[请先读这里（英文）](docs/guide.md#on-a-company-computer)。**

已经有 CanUEven？不用重新下载：在 CanUEven 里打开“设置”，在“更新”里获取最新版本。

<details open>
<summary><b>Windows</b></summary>

1. [下载](https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip)，然后“全部解压缩”到你自己的用户文件夹（不要放在“文档”或“桌面”，它们常常会同步到网上）。
2. 双击 `windows-start.bat`。如果 Windows 提示已保护你的电脑：点“更多信息”，再点“仍要运行”。如果是工作单位的电脑：请到此为止，先问 IT 部门。没有这个按钮？看[指南（英文）](docs/guide.md#step-2-start-canueven)。
3. 浏览器会打开。选择由谁回答，然后连接手机。

也可以只用一行命令：从“开始”菜单打开**终端**（或 PowerShell），粘贴后按**回车**。它会把 CanUEven 下载到你的用户文件夹并启动。如果 CanUEven 还开着，请先关闭。公司的电脑，请先问 IT 再粘贴。

```
cmd /c "cd /d %USERPROFILE% && curl -fL https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip -o CanUEven.zip && tar -xf CanUEven.zip && CanUEven-main\windows-start.bat"
```
下次启动时，打开用户文件夹里的 `CanUEven-main` 文件夹，双击 `windows-start.bat`。
</details>
<details open>
<summary><b>Mac</b>（Apple 芯片，macOS 14 或更新）</summary>

1. [下载](https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip)并解压到你自己的用户文件夹（不要放在“文稿”或“桌面”）。
2. 双击 `mac-start.command`。如果 Mac 不让打开：点“完成”，再到“系统设置”、“隐私与安全性”、“仍要打开”。如果是工作单位的电脑：请到此为止，先问 IT 部门。
3. 浏览器会打开。选择由谁回答，然后连接手机。

也可以只用一行命令：打开**终端**，粘贴后按**回车**。它会把 CanUEven 下载到你的用户文件夹并启动。如果 CanUEven 还开着，请先关闭。公司的电脑，请先问 IT 再粘贴。

```
cd ~ && curl -fL https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip -o CanUEven.zip && unzip -oq CanUEven.zip && bash CanUEven-main/mac-start.command
```
下次启动时，打开用户文件夹里的 `CanUEven-main` 文件夹，双击 `mac-start.command`。
</details>
<details>
<summary><b>Linux</b>：点击展开</summary>

1. [下载](https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip)并解压到你自己的用户文件夹。
2. 右键点 `linux-start.sh`，选“作为程序运行”（或输入 `bash linux-start.sh`）。
3. 浏览器会打开。选择由谁回答，然后连接手机。

也可以只用一行命令：打开**终端**，粘贴后按**回车**。它会把 CanUEven 下载到你的用户文件夹并启动。如果 CanUEven 还开着，请先关闭。

```
cd ~ && curl -fL https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip -o CanUEven.zip && unzip -oq CanUEven.zip && bash CanUEven-main/linux-start.sh
```
下次启动时，打开用户文件夹里的 `CanUEven-main` 文件夹，右键点 `linux-start.sh`，选“作为程序运行”。
</details>

第一次启动要几分钟。小的启动窗口请一直开着。CanUEven 使用 Node.js 20.17 或更新版本，没有的话会自己下载一份。如果系统询问，请允许 **Node.js** 在你的专用网络上接受连接。如果是工作单位的电脑：请到此为止，先问 IT 部门。

**谁来回答？** 安装 [LM Studio](https://lmstudio.ai)（免费，有它自己的条款），打开一次，再按下载推荐模型的按钮。也可以用你自己的 API 密钥使用 ChatGPT 或 Claude，按问题收费（[OpenAI 密钥](https://platform.openai.com/api-keys)，[Claude 密钥](https://platform.claude.com/settings/keys)）。聊天订阅不是密钥。如果你有付费的 GitHub Copilot 订阅，也可以用它（[Copilot 密钥](https://github.com/settings/personal-access-tokens/new?name=CanUEven&expires_in=30&user_copilot_requests=read)，[步骤（英文）](docs/guide.md#use-github-copilot-instead-cloud)）；还没有人用真实的密钥试过。

**连接手机**（与电脑同一个 Wi-Fi）：
1. 只需一次：用 Even 应用的账号登录 [hub.evenrealities.com](https://hub.evenrealities.com)，然后彻底关闭应用再打开。
2. 在 Even 应用里：**Even Hub**、**Scan QR**，扫电脑上的二维码，并允许使用麦克风。
3. 眼镜上显示“轻点提问”。轻点，提问，再轻点。双击返回。

以后每天：双击启动文件，再扫码。电脑别睡眠，手机保持解锁并开着 Even 应用。

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/computer-dark.png">
  <img src="docs/readme/computer-light.png" alt="电脑上的 Apps 页面，三个应用按眼镜上的样子显示" width="830">
</picture></p>

### 随处使用
在同一个 Wi-Fi 上，只是监听的人看不到你说的话，但篡改网络的人仍然可以。所以请用你信任的网络（[详情（英文）](docs/security.md#the-same-wi-fi)）。要在任何网络上使用，就在电脑和手机上都装 [Tailscale](https://tailscale.com) 并打开，再扫标着“在任何地方，打开 VPN”的二维码。不要用公开隧道服务：那会把 CanUEven 暴露在公网上。公司的设备请先问 IT。[步骤（英文）](docs/guide.md#from-anywhere)。

## 默认保护隐私

- **默认情况：** 你的声音在你的电脑上变成文字，由电脑上的 AI 回答。CanUEven 不记录也不保存问题和回答。LM Studio 会在你的电脑上保留它自己的日志。语音部分本会向 Microsoft 发送使用情况报告；CanUEven 把它关掉了，Windows 上也一样。
- **什么会离开电脑：** 用 ChatGPT 或 Claude 时，问题会发给那家公司。用 GitHub Copilot 时，问题会发给 GitHub 和制作你所选模型的公司。应用里保存的内容留在电脑上：相应的开关一开始是关着的。即使打开了，点名某个应用的问题在你点“发送”之前什么都不会发出，每次都要点，只发那一个应用（应用里没有保存任何东西时例外：这句话会像平常一样处理，应用里的任何内容都不会一起发出）；你的笔记、文件、演讲稿，以及 CanUEven 自己的计时器、提醒和清单绝不会一起发出（应用自己保存的内容里可能有这类字句）。能改动这台电脑上 CanUEven 文件的人（或程序）可以手动把开关打开。应用自己问 AI 时，问的话总会发出去，其中可能包含它保存的内容。你连接的服务或 Work IQ（工作邮件和日历），设置好之后会通过互联网查询。
- **使用代理时：** 更新、语音模型和云端服务经由电脑上设置的代理；其他都不经过，除非电脑上设置了 `NODE_USE_ENV_PROXY`（这时 Node.js 会让 `NO_PROXY` 之外的一切都经过代理）。首次启动的下载另有自己的规则。只用替身代理试过，从未在公司网络上试过。[详情（英文）](docs/guide.md#on-a-company-computer)。
- **我们无法保证的：** 声音和文字经过 Even 应用，而 Even 没有说明它会转发什么。公司信息经过眼镜之前请先问 IT。[完整说明（英文）](docs/security.md)。

## 测试过什么，没测过什么

**对着眼镜说话做应用**只用替身 AI、Even 的模拟器和虚构的句子检查过。没有人在真的眼镜上试过，也没有人用真的 ChatGPT、Claude 或 GitHub Copilot 密钥试过。应用还在制作时说的话只用替身检查过，没有在模拟器里试过。

**同一个 Wi-Fi 上防监听**的功能只在 Linux 上检查过：一个程序记下浏览器和 CanUEven 之间的全部内容，里面读不出问题、回答、声音或密钥。没有人在真手机或真的 Even 应用里试过，也没有项目以外的人审查过。它挡不住篡改网络的人。

**电脑上显示的眼镜画面**和发给眼镜的图片位置相同、文字相同，有一项检查会比较两者。只在 Linux 上的 Chromium 里试过；没有人和真的眼镜比较过，也没有人在 Safari、Windows 或 Mac 上试过。

**有一个人在 Windows 电脑上用真的 LM Studio 用过 0.7.0 版，**时间是 2026 年 12 月 29 日。问题得到了回答；LM Studio 自己的窗口没有打开。那是平常使用，不是逐项测试。用 0.7.1 的测试版时，窗口在那台电脑上打开了。0.7.1 的其他新内容只用替身检查过，LM Studio 的窗口还在 Linux 上用真的 LM Studio 试过。

用模拟程序做的自动检查在 Linux 上运行过。GitHub 设置为在它自己的 Linux、Windows 和 Mac 机器上也运行这些检查，结果见本页底部的徽章。眼镜画面的一部分在 Linux 上用 Even 的模拟器试过，最新版本没有整体试过。**没有人试过：** 真的 G2 眼镜或真手机上的 Even 应用、在 Mac 上亲手使用 CanUEven、在 Mac 上和 CanUEven 一起使用 LM Studio 自己的窗口、真实的 VPN、付费的云端密钥、真实的日历或其他账号、真实的微软登录，也没有人故意攻击过应用所在的隔离环境。中文文字没有母语者读过。用一个真实的小模型（Qwen3 4B）试过：更早的版本，随意说出的指令（有些一句里有几个要求）大约三句里做对一句，大约四句里做错一句。现在更多时候会给出一行可以轻点的指令：60 句新的单个指令（计时、提醒、清单）里，43 句做对了或给对了，1 句做错了，5 句只给出了错的一行。评判的是一个 AI 助手，不是人，也没有用 LM Studio 本身测过。像本页这样简单的指令不需要模型。[详情（英文）](docs/tested.md) · [已知问题（英文）](docs/known-faults.md)。

## 更新 CanUEven

打开“设置”里的“更新”，点“检查更新”，再点“下载版本 …”。然后关闭 CanUEven（启动窗口也要关，不只是页面），再启动。你的东西都保留。从 0.6.0 或更早的版本更新后，请在出门前用每部手机重新扫描主页上的二维码；手机上的计时器和清单会随之结束（[先做什么（英文）](docs/guide.md#new-after-an-update-from-060-or-earlier)）。[更多（英文）](docs/guide.md#updating-canueven)。

## 帮助与更多（英文）

[出了问题](docs/guide.md#if-something-doesnt-work) · [怎么做……？](docs/guide.md#how-do-i-) · [完整指南](docs/guide.md) · [眼镜](docs/glasses.md) · [应用](docs/apps.md) · [连接服务](docs/connect.md) · [隐私与安全](docs/security.md) · [Work IQ](docs/work-iq.md) · [他人的作品](docs/licences.md) · [更新内容](CHANGELOG.md)

<details>
<summary>你的文件，以及如何删除 CanUEven</summary>

要删除 CanUEven：先断开已连接的服务；如果做过快捷方式，在“设置”里点“移除”；然后删掉文件夹。下面是文件夹里属于你的东西。[详情（英文）](docs/guide.md#where-everything-is-kept)。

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
