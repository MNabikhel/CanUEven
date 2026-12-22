// The menu, Home and Try it in the language chosen in the menu. Their English words stand in panel.html, panel.js,
// panel/setup.js and glasses/privacy.js, and are written again every few seconds; what is written is put in Chinese as
// it comes. The Chinese words are here, those shared with Apps and What to say in words.js. screens.test.mjs sees that
// none is missing.
import { ZH as SHARED, FORMS as SHARED_FORMS } from './words.js';
import { ZH as PRIVACY } from '../glasses/privacy.js';
import { wordsIn, inPlace, pageLanguage, keepLanguage } from '../glasses/language.js';

/** The menu keeps the English name beside the Chinese one: that is what the guide and the glasses call the screen. */
export const MENU = { Home: '主页 Home', 'What to say': '可以说什么 What to say', 'Try it': '试一试 Try it', Apps: '应用 Apps', 'My things': '我的内容 My things', Connectors: '连接 Connectors', Settings: '设置 Settings' };
export const ZH = {
  ...SHARED, ...PRIVACY,
  // the menu
  Menu: '菜单', 'Answers and your own apps for Even G2 glasses': 'Even G2 眼镜上的回答和你自己的应用', new: '有新内容', checking: '正在检查', ready: '已就绪', 'not ready': '还没有就绪',
  'Checking...': '正在检查……', 'Looking where your questions go.': '正在查看你的提问会发送到哪里。',
  'Language of this screen': '这个页面的语言', 'My things, Connectors and Settings are still in English.': '“我的内容”“连接”和“设置”还是英文。',
  // Try it
  'Try it without the glasses': '不戴眼镜也能试', 'Type a question. The black box shows what the glasses would show.': '输入一个问题。黑框里显示的就是眼镜上会显示的内容。', 'What can I say?': '可以说什么？',
  'What the glasses show': '眼镜上显示的内容', 'The tool on the glasses': '眼镜上的工具', 'On the glasses you swipe and tap for this:': '在眼镜上，用滑动和轻点来操作：', 'Swipe up': '上滑', 'Swipe down': '下滑',
  'Type a question': '输入问题', Question: '问题', Ask: '提问', 'Type what you would say': '输入你想说的话', 'Say it': '说出去', 'The app is listening. Type what you would say, then press Say it.': '应用正在听。输入你想说的话，再按“说出去”。',
  'Open Home': '打开 Home', 'Try talking, with virtual glasses': '用虚拟眼镜试着说话',
  "Even's simulator opens in its own window and shows the glasses display. Press": 'Even 的模拟器会在单独的窗口里打开，显示眼镜的画面。按 ', Click: 'Click', ", ask out loud into this computer's microphone, and press": '，对着这台电脑的麦克风提问，再按一次 ', 'again.': '。',
  'Double Click': 'Double Click', 'is the double tap that closes an app on the glasses. In the simulator the display then says so, and one': ' 就是点两下，在眼镜上会关闭应用。模拟器会在画面上说明，再按一次 ', 'opens the app again.': ' 就重新打开应用。', 'Open the simulator': '打开模拟器',
  'The question before it is still being answered. Press Ask when it is done.': '上一个问题还在回答。回答完再按“提问”。', 'That did not work. Home shows what is not ready.': '没有成功。Home 会显示哪里还没有就绪。', 'Wait a moment, then try again.': '请稍等，然后再试。',
  'The simulator is not installed for this kind of computer.': '这种电脑没有安装模拟器。', 'The simulator is already open. Look for its window.': '模拟器已经打开，请找一下它的窗口。', 'The simulator is opening in its own window.': '模拟器正在单独的窗口里打开。',
  'LM Studio is starting its server on the computer. This can take a minute, and there is nothing to press.': 'LM Studio 正在电脑上启动服务器。可能要一分钟，不用按什么。', 'Runs on another computer in your network.': '在你网络里的另一台电脑上运行。', 'Runs on this computer.': '在这台电脑上运行。', "Microsoft's Work IQ program": 'Microsoft 的 Work IQ 程序',
  // Home: the headline
  'Starting...': '正在启动……', 'Checking the model and the hearing.': '正在检查模型和听写。', 'CanUEven has stopped': 'CanUEven 已停止',
  'Double-click the start file again (mac-start.command on a Mac, windows-start.bat on Windows, linux-start.sh on Linux) and leave its window open. This screen notices by itself when it is back.': '请再双击启动文件（Mac 上是 mac-start.command，Windows 上是 windows-start.bat，Linux 上是 linux-start.sh），并让它的窗口开着。恢复后这个页面会自动更新。',
  'Getting a model': '正在下载模型', 'Nothing else needs doing: it is used as soon as it is here.': '不需要做别的：下载好就会用上。', 'Choose where the answers come from': '请选择由谁来回答',
  'CanUEven needs an AI model for its answers. There are two ways, and you can change your mind later in Settings.': 'CanUEven 需要一个 AI 模型来回答。有两种方式，以后可以在 Settings 里更改。',
  'Not ready: the model': '还没有就绪：模型', 'Under Model, below, it says why and what to do.': '下面的“模型”里写着原因和做法。', 'Getting the speech model': '正在下载听写模型', 'Nothing else needs doing. Under Hearing, below, it says how far it is.': '不需要做别的。下面的“听写”里写着进度。',
  'Not ready: the hearing': '还没有就绪：听写', 'Under Hearing, below, it says why and what to do.': '下面的“听写”里写着原因和做法。', 'Not ready: the phone is on plain Wi-Fi': '还没有就绪：手机用的是普通 Wi-Fi',
  'The phone is connected, the glasses are not': '手机已连接，眼镜还没有', 'First steps, on this screen, says what to do.': '这个页面上的“开始步骤”写着做法。', 'The phone is connected': '手机已连接', 'Waiting for the glasses. The display lights up when the page is open.': '正在等眼镜。页面打开后，眼镜会亮起来。',
  'Connected, but the last question did not work': '已连接，但上一个问题没有成功', 'Ready. The phone is connected.': '已就绪，手机已连接。', 'On the glasses: tap the touchpad to talk, tap again to send, double tap to exit.': '在眼镜上：轻点触控板说话，再轻点一下发送，点两下退出。',
  'Ready on this computer only': '只在这台电脑上就绪', "The phone can't reach this computer. See below.": '手机连不上这台电脑，见下面。', 'Ready, but the phone has no encrypted way in': '已就绪，但手机没有加密的连接方式',
  'Work IQ is on, so the phone must reach this computer over an encrypted connection. See below.': 'Work IQ 开着，所以手机必须通过加密连接连上这台电脑，见下面。', 'Ready for the glasses': '可以连接眼镜了', 'Scan the code below with the Even app to put the app on the glasses.': '用 Even 应用扫描下面的二维码，就能在眼镜上使用。',
  // Home: where the answers come from
  'Free and private': '免费而且私密', 'The AI runs on this computer, in a free program called LM Studio. Nothing you ask leaves it.': 'AI 在这台电脑上运行，用的是免费程序 LM Studio。你问的内容不会离开电脑。',
  'and install it.': '，然后安装。', 'Open it once.': '打开一次。', 'Come back here. This screen notices it, and says what is next.': '回到这里。这个页面会自动发现它，并告诉你下一步。',
  'Claude or ChatGPT, with your own key': 'Claude 或 ChatGPT，用你自己的密钥', 'Works at once and needs no strong computer. Your questions go to Anthropic or OpenAI, and the company charges your account for each one.': '马上能用，不需要性能强的电脑。你的问题会发送给 Anthropic 或 OpenAI，每个问题都会从你的账户收费。',
  'What app do you want on your glasses?': '想在眼镜上要一个什么应用？', 'Connect your calendar or to-do list': '连接日历或待办清单', 'Try a question': '试着问一个问题',
  // Home: what is running
  'What is running': '运行情况', Model: '模型', Hearing: '听写', 'Work IQ': 'Work IQ', Phone: '手机', 'CanUEven has stopped.': 'CanUEven 已停止。', 'Unknown.': '不清楚。', 'Connected.': '已连接。',
  'Not chosen yet. Choose above where the answers come from.': '还没有选择。请在上面选择由谁来回答。', "Can't connect: CanUEven listens only to this computer. See below.": '连不上：CanUEven 只接受这台电脑的连接，见下面。', 'Not connected yet. Scan the code with the Even app.': '还没有连接。请用 Even 应用扫描二维码。',
  'The phone reached this computer over plain Wi-Fi. With Work IQ on, it needs an encrypted connection: scan the code below again.': '手机通过普通 Wi-Fi 连上了这台电脑。Work IQ 开着时需要加密连接：请重新扫描下面的二维码。', 'The phone reached this computer over plain Wi-Fi. With Work IQ on, it needs an encrypted connection: none is set up yet. See below.': '手机通过普通 Wi-Fi 连上了这台电脑。Work IQ 开着时需要加密连接，但还没有设置，见下面。',
  'Get it from': '从这里下载：', "Start LM Studio's server": '启动 LM Studio 的服务器', 'Uses the command you set up.': '用你设置的命令。',
  'No AI is chosen yet. Open Home and choose where the answers come from.': '还没有选择 AI。请打开 Home，选择由谁来回答。', 'The answer was cut off. Try again.': '回答中断了。请再试一次。',
  // Home: why there is no hearing
  "Spoken questions can't be turned into text yet: this Mac has Apple silicon, but the Node.js that runs CanUEven is one for Intel chips. Typed questions on Try it still work. To put it right: install the LTS version of Node.js from https://nodejs.org, then close CanUEven, delete the folder node_modules inside the bridge folder, and start CanUEven again while connected to the internet (this takes a few minutes). If this message comes back: in Finder, select Terminal (Applications, Utilities), press Command-I, untick \"Open using Rosetta\" and start CanUEven again.": '现在还不能把说的话变成文字：这台 Mac 用的是 Apple 芯片，但运行 CanUEven 的 Node.js 是给 Intel 芯片用的。在 Try it 里打字提问仍然可以。解决方法：从 https://nodejs.org 安装 Node.js 的 LTS 版本，然后关闭 CanUEven，删除 bridge 文件夹里的 node_modules 文件夹，连上互联网，再启动 CanUEven（需要几分钟）。如果又看到这条消息：在 Finder 里选中“终端”（应用程序，实用工具），按 Command-I，取消勾选“使用 Rosetta 打开”，再启动 CanUEven。',
  'The speech model (about 77 MB) is downloaded once from huggingface.co, and that did not work: the disk is full. Free some space on the disk, and CanUEven tries again in a few minutes or when you ask a spoken question. Typed questions on Try it still work.': '听写模型（约 77 MB）只需从 huggingface.co 下载一次，但没有成功：磁盘已满。请先腾出一些空间，CanUEven 会在几分钟后或你说话提问时再试一次。在 Try it 里打字提问仍然可以。',
  'The speech model (about 77 MB) is downloaded once from huggingface.co, and that did not work: this computer did not let CanUEven save it in its folder. Move the CanUEven folder somewhere you can save files, such as Documents, then start CanUEven again. On a company computer, ask IT whether a security tool stopped it. Typed questions on Try it still work.': '听写模型（约 77 MB）只需从 huggingface.co 下载一次，但没有成功：这台电脑不让 CanUEven 把它保存在自己的文件夹里。请把 CanUEven 文件夹移到可以保存文件的地方，比如“文稿”或“文档”，然后再启动 CanUEven。如果是公司的电脑，请问 IT 是不是安全软件拦住了它。在 Try it 里打字提问仍然可以。',
  // Home: the code
  'Connect the phone and glasses': '连接手机和眼镜', 'Put the phone on the same Wi-Fi as this computer.': '让手机和这台电脑连同一个 Wi-Fi。', 'In the Even app, open the': '在 Even 应用里，打开 ', 'Even Hub': 'Even Hub', 'tab and tap': ' 页，然后轻点右上角的 ', 'Scan QR': 'Scan QR', 'at the top right.': '。', 'Give the phone an internet connection (and switch on the VPN, if this address needs one).': '让手机连上互联网（如果这个地址需要 VPN，也请打开）。', 'Switch on the VPN (for example Tailscale) on the phone. Any internet connection will do.': '在手机上打开 VPN（例如 Tailscale）。用任何网络都可以。',
  'Scan this code. The glasses show': '扫描这个二维码。眼镜上会显示', 'Local AI ready.': '“本机 AI 已就绪。”', 'Cloud AI ready.': '“云端 AI 已就绪。”', 'Local AI with Work IQ ready.': '“本机 AI 和 Work IQ 已就绪。”', 'what is not ready yet': '还有什么没就绪', 'and what to do next.': '和下一步该做什么。',
  "QR code with this computer's address, for the Even app to scan": '这台电脑地址的二维码，用 Even 应用扫描', 'How the phone reaches this computer': '手机怎样连上这台电脑', 'Keep this code to yourself: anyone who scans it can ask questions through this computer.': '请不要把二维码给别人：谁扫了它，谁就能通过这台电脑提问。', 'If it does not work': '如果不成功',
  "CanUEven listens only to this computer, so the phone can't reach it.": 'CanUEven 只接受这台电脑的连接，所以手机连不上。', 'Try it and the simulator still work. To use the glasses, use another computer, or ask IT whether a firewall rule for CanUEven can be added.': 'Try it 和模拟器仍然能用。要用眼镜，请换一台电脑，或问 IT 能否为 CanUEven 添加防火墙规则。',
  'This computer has no network connection.': '这台电脑没有连接网络。', 'Connect it to Wi-Fi; the code appears by itself.': '连上 Wi-Fi 后，二维码会自动出现。', 'Work IQ is on, so the phone needs an encrypted connection, and none is set up.': 'Work IQ 开着，所以手机需要加密连接，但还没有设置。',
  'Add an address under': '请在 Settings 里的 ', 'Away from this Wi-Fi': 'Away from this Wi-Fi', 'in Settings, or switch on Tailscale on this computer.': ' 添加一个地址，或者在这台电脑上打开 Tailscale。', 'The guide': '说明书', 'explains both. The code appears by itself.': '里有这两种做法。二维码会自动出现。',
  No: '在 Even 应用里找不到 ', 'button in the Even app? Sign in once at': ' 按钮？请先在这里登录一次：', "with the Even app's account, then close the Even app fully and open it again.": '，用 Even 应用的账号。然后完全关闭 Even 应用，再重新打开。',
  // Home: the first steps
  'First steps': '开始步骤', 'This computer is ready': '这台电脑已就绪', 'The phone opened CanUEven': '手机打开了 CanUEven', 'The glasses show it': '眼镜上显示了', 'Your first question was answered': '第一个问题得到了回答', '(done)': '（完成）', '(needs you)': '（需要你处理）', '(not yet)': '（还没有）',
  'Choose above where the answers come from.': '请在上面选择由谁来回答。', 'Almost: this takes a minute and needs nothing from you.': '快好了：需要一分钟左右，你不用做什么。', 'Something is missing. "What is running" on this screen says what, and what to do.': '还缺点什么。这个页面上的“运行情况”写着缺什么、怎么做。',
  'CanUEven listens only to this computer, so the phone cannot reach it. Next to the code it says what you can do.': 'CanUEven 只接受这台电脑的连接，所以手机连不上。二维码旁边写着做法。', 'It came over plain Wi-Fi. While Work IQ is on it needs an encrypted connection. Choose that way next to the code.': '它用的是普通 Wi-Fi。Work IQ 开着时需要加密连接，请在二维码旁边选择那种方式。',
  'A phone came with an old code. Scan the code on this screen.': '有手机用了旧的二维码。请扫描这个页面上的二维码。', 'It was connected before and is not now. The page stops when the phone locks: scan the code again.': '之前连接过，现在断开了。手机锁屏后页面会停止，请重新扫描二维码。',
  "Nothing has reached this computer yet. Check that the phone is on this computer's Wi-Fi (not a guest network, and not on mobile data). If it is, this computer's firewall is the usual reason: see the note under the code.": '还没有手机连上这台电脑。请确认手机连的是这台电脑的 Wi-Fi（不是访客网络，也不是移动数据）。如果没错，通常是这台电脑的防火墙挡住了，见二维码下面的说明。',
  'Nothing has reached this computer yet. Check which way in is chosen under the code, and that it is switched on at the phone too.': '还没有手机连上这台电脑。请看一下二维码下面选的是哪种连接方式，手机上也要打开它。', 'Scan the code on this screen with the Even app.': '用 Even 应用扫描这个页面上的二维码。',
  "The page is open in an ordinary browser, not in the Even app. The phone's camera does that. In the Even app, open Even Hub and tap Scan QR there.": '页面是在普通浏览器里打开的，不是在 Even 应用里。用手机相机扫描就会这样。请在 Even 应用里打开 Even Hub，在那里轻点 Scan QR。', 'The Even app has the page, but the glasses did not take it. Put the glasses on, check in the Even app that they are connected, then scan the code again.': 'Even 应用打开了页面，但眼镜没有显示。请戴上眼镜，在 Even 应用里确认已连接，再重新扫描二维码。',
  'The Even app lost the glasses. Take them out of the case and keep them near the phone. If they do not come back, scan the code again.': 'Even 应用和眼镜断开了。请把眼镜从盒子里拿出来，放在手机附近。如果没有恢复，请重新扫描二维码。', 'Put the glasses on. The display lights up when the page is open.': '戴上眼镜。页面打开后，眼镜会亮起来。',
  "The microphone did not start. Allow the microphone for the Even app in the phone's settings, then tap the touchpad again.": '麦克风没有打开。请在手机设置里允许 Even 应用使用麦克风，再轻点触控板。', 'The microphone worked, but heard nothing. Wait until the display says "Listening...", then speak at your normal volume.': '麦克风打开了，但什么也没听到。等画面显示“正在听”，再用平常的音量说话。',
  'The question got no answer. Ask one under "Try it" on this computer: if that works, ask again on the glasses. If not, it says what is wrong.': '问题没有得到回答。请在这台电脑的 Try it 里问一个：如果成功，再到眼镜上问一次；如果不成功，那里会写出原因。', 'Tap the touchpad, ask "Why is the sky blue?", and tap again.': '轻点触控板，问“天空为什么是蓝色的？”，再轻点一下。',
  'All set: the phone, the glasses and your first question work. Ask the glasses "What can you do?" to see more.': '都好了：手机、眼镜和第一个问题都没问题。对眼镜说“你能做什么？”，可以了解更多。',
  // Home: a model that works (LM Studio not opened yet, a key pasted there, a download that fits)
  'LM Studio is installed but has not been opened yet. Open it once, the way you open any program. CanUEven does the rest.': 'LM Studio 已经安装，但还没有打开过。请像打开别的程序那样打开它一次，其余的由 CanUEven 完成。',
  'Already opened it, and this stays here? In LM Studio, go to the Developer tab and switch the server on.': '已经打开过，但这里没有变化？请在 LM Studio 的 Developer 页里打开服务器。',
  'Download LM Studio for this computer': '下载适合这台电脑的 LM Studio', 'About 700 MB, from lmstudio.ai. You install it yourself.': '大约 700 MB，来自 lmstudio.ai。需要你自己安装。',
  'LM Studio does not run on a Mac with an Intel chip. Use Claude or ChatGPT with your own key.': 'LM Studio 不能在 Intel 芯片的 Mac 上运行。请用你自己的密钥使用 Claude 或 ChatGPT。', 'LM Studio needs macOS 14 or newer. Use Claude or ChatGPT with your own key.': 'LM Studio 需要 macOS 14 或更新的版本。请用你自己的密钥使用 Claude 或 ChatGPT。',
  'CanUEven needs an AI model for its answers. On this computer that is Claude or ChatGPT, with your own key.': 'CanUEven 需要一个 AI 模型来回答。在这台电脑上，可以用你自己的密钥使用 Claude 或 ChatGPT。',
  'Paste your API key': '粘贴你的 API 密钥', 'Use Claude': '使用 Claude', 'Use ChatGPT': '使用 ChatGPT', 'More choices in Settings': '在 Settings 里有更多选择',
  'No key yet? Make one here:': '还没有密钥？在这里创建：', 'Claude: platform.claude.com': 'Claude: platform.claude.com', 'ChatGPT: platform.openai.com': 'ChatGPT: platform.openai.com', 'A ChatGPT or Claude subscription is not a key.': 'ChatGPT 或 Claude 的订阅不是密钥。',
  'CanUEven does not recognise this key. Check that all of it was copied, or choose the service in Settings.': 'CanUEven 认不出这个密钥。请检查是否复制完整，或者在 Settings 里选择服务。',
  'Your papers never do, and your calendar and to-dos do not, unless you allow it under Connectors.': '你的文件绝不会发送；日历和待办也不会，除非你在 Connectors 里允许。', "Don't use it for company or confidential information unless that is approved.": '除非得到批准，请不要用于公司信息或机密信息。',
  'Speech is always turned into text on this computer: no audio is sent.': '语音总是在这台电脑上转成文字：不会发送声音。', 'Speech is turned into text by the command you set up (STT_CMD).': '语音由你设置的命令（STT_CMD）转成文字。', 'Speech is turned into text on another computer in your network.': '语音在你网络里的另一台电脑上转成文字。',
  'The disk is full. Free some space, then try again.': '磁盘已满。请先腾出一些空间，然后再试。', 'An API key has no spaces in it. Paste it again.': 'API 密钥里没有空格。请重新粘贴。', "The API key has characters that can't be used, or is too long.": 'API 密钥里有不能用的字符，或者太长。',
  'The settings were saved again from another window while this change was being checked, so this change was not saved. Reload this page to see the settings as they are now (or close it and open CanUEven again), then save again if something is still missing.': '检查这个更改时，另一个窗口又保存了设置，所以这个更改没有保存。请重新载入这个页面，查看现在的设置（或者关闭页面，再打开 CanUEven）。如果还缺什么，请再保存一次。',
};
/** Lines that come with something in them already. */
export const FORMS = {
  ...SHARED_FORMS,
  // Home: a model that works. 'Download anyway' stands before 'Download {m}', which would take it for a model's name
  'Download anyway ({n} GB)': '仍然下载（{n} GB）', 'Quicker, but makes more mistakes: {m} ({n} GB)': '更快，但错误更多：{m}（{n} GB）',
  'This computer has about {f} GB free, and {m} needs {n} GB. Free some space first, or take the smaller one.': '这台电脑大约还有 {f} GB 空间，而 {m} 需要 {n} GB。请先腾出一些空间，或者选较小的那个。',
  'This computer has about {f} GB free, and {m} needs {n} GB. Free some space first.': '这台电脑大约还有 {f} GB 空间，而 {m} 需要 {n} GB。请先腾出一些空间。',
  'This computer has about {f} GB free, and {m} needs {n} GB. That leaves too little for the computer itself. Free some space first, or take the smaller one.': '这台电脑大约还有 {f} GB 空间，而 {m} 需要 {n} GB，留给电脑自己的空间就太少了。请先腾出一些空间，或者选较小的那个。',
  'This computer has about {f} GB free, and {m} needs {n} GB. That leaves too little for the computer itself. Free some space first.': '这台电脑大约还有 {f} GB 空间，而 {m} 需要 {n} GB，留给电脑自己的空间就太少了。请先腾出一些空间。',
  'The model in LM Studio needs more memory than this computer has. {m} ({n} GB) fits.': 'LM Studio 里的模型需要的内存比这台电脑的多。{m}（{n} GB）合适。',
  'With this choice, questions for the AI and its answers go to {c} over the internet, and {d} charges your account for each one.': '选择这一项后，给 AI 的问题和它的回答会通过互联网发送给 {c}，每个问题都由 {d} 从你的账户收费。',
  'Tick the box to confirm that questions may be sent to {c}.': '请勾选方框，确认可以把问题发送给 {c}。', '{c} has no model called "{m}". Check the model name in the settings.': '{c} 没有名为“{m}”的模型。请在设置里检查模型的名称。',
  'This computer did not let CanUEven save in its folder ({f}). Move the CanUEven folder somewhere you can save files, such as Documents.': '这台电脑不允许 CanUEven 在它的文件夹（{f}）里保存。请把 CanUEven 文件夹移到可以保存文件的地方，例如“文档”。',
  'I understand. Send questions to {c}.': '我明白。把问题发送给 {c}。', 'Checking with {c}...': '正在向 {c} 核对……', 'Speech goes over the internet to {a} (STT_URL), to be turned into text.': '语音会通过互联网发送到 {a}（STT_URL），在那里转成文字。',
  'From anywhere: {a}': '在任何地方：{a}', 'From anywhere, with the VPN on: {a}': '在任何地方，打开 VPN：{a}', 'Same Wi-Fi: {a}': '同一个 Wi-Fi：{a}',
  'Version {v}': '版本 {v}', 'Try {n}': '试一试 {n}', 'Answered in {n} seconds.': '用了 {n} 秒。', 'Answered in {n} seconds, with Work IQ.': '用了 {n} 秒，查了 Work IQ。',
  'LM Studio is downloading {m}: {p}. It is loaded by itself when it is here.': 'LM Studio 正在下载 {m}：{p}。下载好会自动载入。', 'Download {m} ({n} GB)': '下载 {m}（{n} GB）',
  "A good fit for this computer's {n} GB of memory. LM Studio downloads it from its own catalogue, and CanUEven loads it when it is here. Any other chat model works too: download it in LM Studio's Discover tab.": '适合这台电脑的 {n} GB 内存。LM Studio 会从自己的目录下载，下载好后 CanUEven 会载入它。也可以在 LM Studio 的 Discover 页下载别的聊天模型。',
  '{m}. LM Studio on this computer.': '{m}。这台电脑上的 LM Studio。', '{m}. On another computer in your network.': '{m}。在你网络里的另一台电脑上。', '{m}. {c}, over the internet.': '{m}。{c}，通过互联网。',
  '{m}. LM Studio on this computer. LM Studio is loading it now, which can take a minute.': '{m}。这台电脑上的 LM Studio，正在载入，可能要一分钟。', '{m}. LM Studio on this computer. Not loaded yet: the first question will be slow while LM Studio loads it.': '{m}。这台电脑上的 LM Studio，还没有载入：第一个问题会慢一些。',
  'Listens for {l}. Runs on this computer.': '能听{l}。在这台电脑上运行。', 'Ready. Runs on this computer.': '已就绪。在这台电脑上运行。',
  'Listens for {l}. {r}': '能听{l}。{r}', 'Ready. {r}': '已就绪。{r}', 'Runs at {a}, over the internet.': '在 {a} 运行，通过互联网。',
  'The last question could not use it. {e}': '上一个问题没有用上它。{e}',
  'On. Questions about your work are looked up in Microsoft 365, through {p}. Every answer ends with "(from Work IQ)" or "(not from Work IQ)".': '已打开。关于工作的问题会通过 {p} 在 Microsoft 365 里查找。每个回答的结尾都会注明是否来自 Work IQ。',
  'Something went wrong (code {n}). Close this page and use the one the start file opens.': '出错了（代码 {n}）。请关闭这个页面，用启动文件打开的那个页面。',
  'Not connected now. It last reached this computer at {t}. If the app on the glasses has stopped, scan the code again.': '现在没有连接。上次连上是 {t}。如果眼镜上的应用停了，请重新扫描二维码。',
};
export const HEARD = { English: '英语', Mandarin: '普通话', 'English or Mandarin': '英语和普通话', 'any language': '任何语言' };

// The way from the phone's camera to the Even app, and the connections of this computer
Object.assign(ZH, {
  "New here? Scan the code with the phone's camera first. The page it opens says what to do next.": '第一次用？先用手机的相机扫描二维码。打开的页面会告诉你下一步做什么。',
  'A VPN is on here. Some work VPNs keep other devices out. If the phone cannot connect, that may be why: ask IT.': '这台电脑开着 VPN。有些公司的 VPN 不让其他设备连进来。如果手机连不上，原因可能就在这里：请问 IT。',
  "Your phone's browser reached this computer, so the Wi-Fi and the firewall let it through. In the Even app, open Even Hub and scan the code there. On an iPhone, also check Settings, Privacy & Security, Local Network: the Even app must be allowed.": '手机的浏览器连上了这台电脑，所以 Wi-Fi 和防火墙都没有问题。请在 Even 应用里打开 Even Hub，在那里扫描二维码。如果是 iPhone，还要看看“设置”“隐私与安全性”“本地网络”：必须允许 Even 应用。',
  "Your phone's browser reached this computer, so the connection works. In the Even app, open Even Hub and scan the code there.": '手机的浏览器连上了这台电脑，所以连接没有问题。请在 Even 应用里打开 Even Hub，在那里扫描二维码。',
});
Object.assign(FORMS, {
  'Another connection, probably not for the phone: {a}': '另一个连接，手机多半用不了：{a}',
  "Phone can't open the page? This computer's firewall may be stopping it. CanUEven listens on port {p}. If you did not allow node or Electron when the Mac asked: System Settings, Network, Firewall, Options.": '手机打不开页面？可能是这台电脑的防火墙挡住了。CanUEven 使用端口 {p}。如果 Mac 询问时你没有允许 node 或 Electron：请打开“系统设置”“网络”“防火墙”“选项”。',
  "Phone can't open the page? This computer's firewall may be stopping it. CanUEven listens on port {p}. When Windows asks about Node.js or Electron (the programs CanUEven runs in), allow it for Private networks, and set the Wi-Fi to Private. If you pressed Cancel when Windows asked, it does not ask again: open Windows Security, Firewall & network protection, Allow an app through firewall, and tick Private for Node.js or Electron. On a company computer, IT may need to allow it.": '手机打不开页面？可能是这台电脑的防火墙挡住了。CanUEven 使用端口 {p}。Windows 询问 Node.js 或 Electron（CanUEven 用它们运行）时，请允许用于专用网络，并把 Wi-Fi 设为专用。如果当时按了“取消”，Windows 不会再问：请打开“Windows 安全中心”“防火墙和网络保护”“允许应用通过防火墙”，在 Node.js 或 Electron 那一行勾选“专用”。公司电脑可能需要 IT 来允许。',
  // after the longer ones, which begin with the same words
  "Phone can't open the page? This computer's firewall may be stopping it. CanUEven listens on port {p}.": '手机打不开页面？可能是这台电脑的防火墙挡住了。CanUEven 使用端口 {p}。',
});

// Home: a shortcut to CanUEven (panel/shortcut.js)
Object.assign(ZH, {
  'Start it more easily next time': '下次更方便地启动', 'No, thanks': '不用了', 'Remove it': '移除', 'Point it to this folder': '改为指向这个文件夹',
  'Put CanUEven on this desktop': '把 CanUEven 放到桌面上', 'Put CanUEven in Applications': '把 CanUEven 放进“应用程序”', 'Put CanUEven in the app menu': '把 CanUEven 放进应用菜单',
  'This saves one small file outside the CanUEven folder: the shortcut CanUEven on your desktop. You can remove it here at any time.': '这会在 CanUEven 文件夹之外保存一个小文件：桌面上的快捷方式 CanUEven。你随时可以在这里移除它。',
  'This saves one small file outside the CanUEven folder: CanUEven in Applications in your home folder. You can remove it here at any time.': '这会在 CanUEven 文件夹之外保存一个小文件：个人文件夹里“应用程序”中的 CanUEven。你随时可以在这里移除它。',
  'This saves one small file outside the CanUEven folder: canueven.desktop in the folder of your app menu. You can remove it here at any time.': '这会在 CanUEven 文件夹之外保存一个小文件：应用菜单文件夹里的 canueven.desktop。你随时可以在这里移除它。',
  'Done. Next time, double-click CanUEven on the desktop.': '好了。下次请双击桌面上的 CanUEven。',
  'Done. Next time, open CanUEven from Applications in your home folder, or search for it with Spotlight.': '好了。下次请从个人文件夹里的“应用程序”打开 CanUEven，或者用“聚焦”搜索它。',
  'Done. Next time, look for CanUEven in the app menu.': '好了。下次请在应用菜单里找 CanUEven。',
  'The CanUEven shortcut points to another folder. Point it to this one?': 'CanUEven 的快捷方式指向另一个文件夹。要改为指向这个文件夹吗？',
  'This computer did not allow the shortcut. Nothing was changed. Start CanUEven from its folder, as before.': '这台电脑不允许创建快捷方式。什么都没有改变。请像以前一样从 CanUEven 的文件夹启动。',
  'There is already something called CanUEven there. Nothing was changed. Start CanUEven from its folder, as before.': '那里已经有一个叫 CanUEven 的东西。什么都没有改变。请像以前一样从 CanUEven 的文件夹启动。',
  'Removed. The CanUEven folder is as it was.': '已移除。CanUEven 文件夹和原来一样。', 'You can still do this in Settings.': '以后还可以在 Settings 里这样做。',
  'This computer did not allow that, so the shortcut is still there. You can delete CanUEven from the desktop yourself.': '这台电脑不允许这样做，所以快捷方式还在。你可以自己从桌面上删除 CanUEven。',
  'This computer did not allow that, so the shortcut is still there. You can move CanUEven from Applications in your home folder to the Trash yourself.': '这台电脑不允许这样做，所以快捷方式还在。你可以自己把个人文件夹里“应用程序”中的 CanUEven 移到废纸篓。',
  'This computer did not allow that, so the shortcut is still there. You can delete the file canueven.desktop from the folder of your app menu yourself.': '这台电脑不允许这样做，所以快捷方式还在。你可以自己从应用菜单文件夹里删除 canueven.desktop 文件。',
  'This copy of CanUEven cannot make a shortcut.': '这份 CanUEven 不能创建快捷方式。',
});

/** Starts it: the two buttons in the menu, and the words. $: an element by its id. t: the words for what the page's
 *  script puts together itself. */
export function makeScreens({ $, win = globalThis }) {
  // Not the black box, which has the language of the question, and not what stands in a frame.
  const parts = () => [[$('menu'), true], [$('home')], [$('try')], [$('say')]], skip = (n) => Boolean($('lens').parentElement?.contains(n) && n !== $('lens'));
  let lang = 'en', t = wordsIn('en', ZH, FORMS), menu = t;
  const put = (part, inMenu) => inPlace(part, inMenu ? menu : t, skip);
  function draw() {
    lang = pageLanguage(); t = wordsIn(lang, { ...ZH, ...HEARD }, FORMS); menu = wordsIn(lang, { ...ZH, ...MENU }, FORMS);
    for (const [part, inMenu] of parts()) { part.lang = lang === 'zh' ? 'zh-Hans' : lang; put(part, inMenu); }
    $('menu-en').setAttribute('aria-pressed', String(lang === 'en')); $('menu-zh').setAttribute('aria-pressed', String(lang !== 'en'));
    $('menu-rest').hidden = lang === 'en';
  }
  const later = new win.MutationObserver((seen) => {
    if (lang === 'en') return;
    for (const m of seen) {
      const inMenu = $('menu').contains(m.target);
      for (const n of m.type === 'childList' ? m.addedNodes : [m.target]) if (n.isConnected && !skip(n)) put(n, inMenu);
    }
  });
  for (const [part] of parts()) later.observe(part, { childList: true, subtree: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'alt'] });
  for (const l of ['en', 'zh']) $(`menu-${l}`).onclick = () => { keepLanguage(l); win.dispatchEvent(new win.Event('page-language')); };
  win.addEventListener('page-language', draw);
  draw();
  return { t: (text, values) => t(text, values), get lang() { return lang; } };
}
