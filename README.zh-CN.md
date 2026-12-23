<p align="right"><a href="README.md">English</a></p>
<h1 align="center">对着眼镜问，什么都行。</h1>

<p align="center">CanUEven 在你的 <b>Even Realities G2</b> 眼镜上回答问题，默认由<b>你自己电脑上</b>的 AI 来答。</p>

<p align="center"><a href="https://github.com/MNabikhel/CanUEven/archive/HEAD.zip"><b>下载（ZIP）</b></a>
&nbsp;·&nbsp; <a href="#开始使用">怎么开始</a>
&nbsp;·&nbsp; <a href="docs/guide.md">使用指南（英文）</a></p>

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.png">
  <img src="docs/readme/hero-light.png" alt="问题“我今天日历上有什么”和它的回答，左边是眼镜，右边是电脑。模拟画面，日历是虚构的" width="100%">
</picture></p>

**还没有人在真的眼镜上试过。** 它是用 Even 官方的模拟器试的，这里的图片都是模拟画面。[测试过什么](#测试过什么没测过什么)。

<!-- moving picture -->

## 轻点，说话，再轻点

用你自己的话说想做什么，一句话里说几件事也行：“Put milk on my list and give me ten minutes for the pasta.” 眼镜会显示做了什么，向上滑动即可撤销。发送、删除、花钱，以及对已连接服务的任何改动，都要等你轻点确认。

<p align="center"><img src="docs/readme/say-1.png" alt="眼镜屏幕上的一个问题和回答" width="640"><br>“Explain inflation in simple words”。可以用英语或普通话提问。</p>

<p align="center"><img src="docs/readme/say-2.png" alt="眼镜屏幕上用一张小图回答“雨是怎么形成的”" width="640"><br>“How does rain form?” 回答是一张可以滑动翻看的图。</p>

<p align="center"><img src="docs/readme/say-5.png" alt="眼镜屏幕上根据日历列出的空闲时间，数据是虚构的" width="640"><br><a href="docs/connect.md">连接日历</a>之后，问“When can we meet?”。</p>

<details>
<summary><b>更多：计时器、应用、字幕</b></summary>

<p align="center"><img src="docs/readme/say-3.png" alt="眼镜屏幕上正在走的计时器" width="640"><br>“Set a timer for ten minutes”</p>

<p align="center"><img src="docs/readme/say-4.png" alt="眼镜屏幕上的 Time Plan 应用：三件事和各自所需的时间" width="640"><br>“Open Time Plan”。自带 19 个<a href="docs/apps.md">应用</a>。说“Make me an app that counts my push-ups”，让 AI 写一个；小模型常常写不成。</p>

<p align="center"><img src="docs/readme/say-6.png" alt="眼镜屏幕上把一句西班牙语显示成英语" width="640"><br>“Interpret Spanish”，或“Start captions”。先征得对方同意。</p>

</details>

问 **“What can you do?”** 了解其余功能，或看[眼镜能做的所有事](docs/glasses.md)。AI 可能出错。看病、合同和紧急情况不要依赖它。

## 开始使用

你需要 G2 眼镜、装了 Even 应用的手机、一台电脑，约 1.5 GB 可用空间，外加放 AI 模型的空间。**用公司电脑？[请先读这里](docs/guide.md#on-a-company-computer)。**

**Windows**
1. [下载](https://github.com/MNabikhel/CanUEven/archive/HEAD.zip)，然后“全部解压缩”到你自己的用户文件夹（不要放在“文档”或“桌面”，它们常常会同步到网上）。
2. 双击 `windows-start.bat`。如果 Windows 提示已保护你的电脑：点“更多信息”，再点“仍要运行”。没有这个按钮？看[指南](docs/guide.md#step-2-start-canueven)。
3. 浏览器会打开。选择由谁回答，然后连接手机。

**Mac**（Apple 芯片，macOS 14 或更新）
1. [下载](https://github.com/MNabikhel/CanUEven/archive/HEAD.zip)并解压到你自己的用户文件夹（不要放在“文稿”或“桌面”）。
2. 双击 `mac-start.command`。如果 Mac 不让打开：点“完成”，再到“系统设置”、“隐私与安全性”、“仍要打开”。
3. 浏览器会打开。选择由谁回答，然后连接手机。

**Linux**
1. [下载](https://github.com/MNabikhel/CanUEven/archive/HEAD.zip)并解压到你自己的用户文件夹。
2. 右键点 `linux-start.sh`，选“作为程序运行”（或输入 `bash linux-start.sh`）。
3. 浏览器会打开。选择由谁回答，然后连接手机。

第一次启动要几分钟。小的启动窗口请一直开着。CanUEven 使用 Node.js 20.17 或更新版本，没有的话会自己下载一份。如果系统询问，请允许 **Node.js** 在你的专用网络上接受连接。

**谁来回答？** 安装 [LM Studio](https://lmstudio.ai)（免费，有它自己的条款），打开一次，再按下载推荐模型的按钮。也可以用你自己的 API 密钥使用 ChatGPT 或 Claude，按问题收费（[OpenAI 密钥](https://platform.openai.com/api-keys)，[Claude 密钥](https://platform.claude.com/settings/keys)）。聊天订阅不是密钥。

**连接手机**（与电脑同一个 Wi-Fi）：
1. 只需一次：用 Even 应用的账号登录 [hub.evenrealities.com](https://hub.evenrealities.com)，然后彻底关闭应用再打开。
2. 在 Even 应用里：**Even Hub**、**Scan QR**，扫电脑上的二维码，并允许使用麦克风。
3. 眼镜上显示“本地 AI 已就绪。”。轻点，提问，再轻点。双击返回。

以后每天：双击启动文件，再扫码。电脑别睡眠，手机保持解锁并开着 Even 应用。

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/computer-dark.png">
  <img src="docs/readme/computer-light.png" alt="电脑屏幕：三个步骤和手机要扫的二维码（图中已打码）" width="640">
</picture></p>

### 随处使用
同一个 Wi-Fi 上的连接没有加密，所以请用你信任的网络。要在任何网络上使用，就在电脑和手机上都装 [Tailscale](https://tailscale.com) 并打开，再扫标着“在任何地方，打开 VPN”的二维码。不要用公开隧道服务：那会把 CanUEven 暴露在公网上。公司的设备请先问 IT。[步骤](docs/guide.md#from-anywhere)。

## 默认保护隐私

- **默认情况：** 你的声音在你的电脑上变成文字，由电脑上的 AI 回答。CanUEven 不记录也不保存问题和回答。LM Studio 会在你的电脑上保留它自己的日志。
- **什么会离开电脑：** 用 ChatGPT 或 Claude 时，问题会发给那家公司。你连接的服务或 Work IQ（工作邮件和日历），设置好之后会通过互联网查询。
- **我们无法保证的：** 声音和文字经过 Even 应用，而 Even 没有说明它会转发什么。公司信息经过眼镜之前请先问 IT。[完整说明](docs/security.md)。

## 测试过什么，没测过什么

用模拟程序做的自动检查在 Linux、Windows 和 macOS 上运行。眼镜部分只在 Linux 上用 Even 的模拟器试过。**没有人试过：** 真的 G2 眼镜或真手机上的 Even 应用、在 Mac 或 Windows 电脑上亲手使用 CanUEven、LM Studio 自己的窗口、真实的 VPN、付费的云端密钥、真实的日历或其他账号、真实的微软登录，也没有人故意攻击过应用所在的隔离环境。中文文字没有母语者读过。[详情](docs/tested.md)。

## 更新 CanUEven

打开“设置”里的“更新”，点“检查更新”，再点“下载版本 …”。然后关闭 CanUEven 再启动。你的东西都保留。[更多](docs/guide.md#updating-canueven)。

## 帮助与更多（英文）

[出了问题](docs/guide.md#if-something-doesnt-work) · [怎么做……？](docs/guide.md#how-do-i-) · [完整指南](docs/guide.md) · [眼镜](docs/glasses.md) · [应用](docs/apps.md) · [连接服务](docs/connect.md) · [隐私与安全](docs/security.md) · [Work IQ](docs/work-iq.md) · [他人的作品](docs/licences.md) · [更新内容](CHANGELOG.md)

<details>
<summary>你的文件，以及如何删除 CanUEven</summary>

要删除 CanUEven：先断开已连接的服务；如果做过快捷方式，在“设置”里点“移除”；然后删掉文件夹。下面是文件夹里属于你的东西。[详情](docs/guide.md#where-everything-is-kept)。

| CanUEven 文件夹里 | 是什么 |
| --- | --- |
| `bridge/.env` | 你的设置和密钥 |
| `bridge/.bridge-token` | 手机二维码里的访问口令 |
| `bridge/apps/` | 你的应用，以及应用保存的内容 |
| `bridge/kept/remembered.json` | 你让它记住的事 |
| `bridge/kept/papers/` | 你添加的资料文字 |
| `bridge/kept/talks/` | 你的演讲稿 |
| `bridge/kept/cards/` | 记忆卡片 |
| `bridge/kept/my-words.txt` | 需要听准的名字 |
| `bridge/kept/assistant.json` | 你为助手关掉的项目 |
| `bridge/kept/connectors.json` | 你连接过的服务及其登录信息 |

</details>

[![检查](https://github.com/MNabikhel/CanUEven/actions/workflows/checks.yml/badge.svg)](https://github.com/MNabikhel/CanUEven/actions/workflows/checks.yml)
