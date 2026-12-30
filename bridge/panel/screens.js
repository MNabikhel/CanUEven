// All screens but Apps in the language chosen in the menu. Their English words stand in panel.html, panel.js,
// panel/setup.js and glasses/privacy.js, and are written again every few seconds; what is written is put in Chinese as
// it comes. The Chinese words are here, those of Settings, Connectors and My things in settings-words.js, and those shared
// with Apps in words.js. screens.test.mjs sees that
// none is missing.
import { ZH as SHARED, FORMS as SHARED_FORMS } from './words.js';
import { ZH as MORE, FORMS as MORE_FORMS } from './settings-words.js';
import { ZH as PRIVACY } from '../glasses/privacy.js';
import { wordsIn, inPlace, pageLanguage, keepLanguage } from '../glasses/language.js';
import { withoutTyped, FOR_IT } from './setup.js';

export const MENU = { Home: '主页', 'Try it': '试一试', Apps: '应用', 'My things': '我的内容', Connectors: '连接', Settings: '设置' };
export const ZH = {
  'Built by {m}.': '由 {m} 制作。',
  ...SHARED, ...PRIVACY, ...MORE, ...MENU,
  // the menu
  Menu: '菜单', new: '有新内容', 'Private, on this computer': '私密，只在这台电脑上', 'Work IQ is on. Its answers pass through the Even app.': 'Work IQ 已打开，它的回答会经过 Even 应用。',
  // Try it (its sentences are in glasses/sayings.js)
  'Ask in your own words, or press a sentence.': '用自己的话提问，或者点一句话。', 'The answer appears here.': '回答会显示在这里。', Thinking: '正在思考', 'What the glasses show': '眼镜上显示的内容',
  'Type a question': '输入问题', Question: '问题', Ask: '提问', 'Type what you would say': '输入你想说的话', 'Say it': '发送', 'The app is listening. Type what you would say, then press Say it.': '应用正在听。输入你想说的话，再按“发送”。', 'Open Home': '打开“主页”',
  'The touchpad': '触控板', Tap: '轻点', Swipe: '滑动', 'Swipe up': '上滑', 'Swipe down': '下滑', 'Double tap': '点两下', 'Talk, then send': '说话，再点一次发送', 'Move in a list or a quiz': '在清单或测验里移动', 'Close what is open, or leave CanUEven': '关闭打开的内容，或离开 CanUEven',
  'More to say': '还可以说', 'Timers, lists, steps, a quiz': '计时、清单、步骤、测验', 'Try it by voice': '用语音试试', "With Even's simulator": '用 Even 的模拟器', 'Open the simulator': '打开模拟器',
  Press: '按 ', Click: 'Click', ", ask out loud into this computer's microphone, and press": '，对着这台电脑的麦克风提问，再按一次 ', 'again.': '。',
  'Double Click': 'Double Click', 'is the double tap that closes an app on the glasses. The display then says so, and one': ' 就是点两下，在眼镜上会关闭应用。画面上会说明，再按一次 ', 'opens the app again.': ' 就重新打开应用。',
  'The answer was cut off. Try again.': '回答中断了，请再试一次。', 'The question before it is still being answered. Press Ask when it is done.': '上一个问题还在回答。回答完再按“提问”。', 'That needs an AI. Home has the choice.': '这需要 AI。请到“主页”选择。', 'That did not work. Home shows what is not ready.': '没有成功。“主页”会显示哪里还没有就绪。', 'Wait a moment, then try again.': '请稍等，然后再试。',
  'The simulator is not installed for this kind of computer.': '这种电脑没有安装模拟器。', 'The simulator is already open. Look for its window.': '模拟器已经打开，请找一下它的窗口。', 'The simulator is opening in its own window.': '模拟器正在单独的窗口里打开。',
  // Home: the title and the sentence under it, state by state
  'Starting...': '正在启动……', 'starting': '正在开始', 'paused in LM Studio': '在 LM Studio 里暂停了', 'Checking the model and the hearing.': '正在检查模型和语音识别。', 'Checking the phone and the glasses.': '正在检查手机和眼镜。', 'Looking for LM Studio...': '正在寻找 LM Studio……',
  'CanUEven has stopped': 'CanUEven 已停止', 'This screen comes back by itself.': '这个页面会自动恢复。', 'This screen goes on by itself.': '这个页面会自动继续。',
  'CanUEven is running again. If something did not work, try it once more.': 'CanUEven 又在运行了。如果刚才有什么没做成，请再做一次。', 'CanUEven is not answering': 'CanUEven 没有回应', 'Look at its start window. If text is marked there, press Enter in it. If nothing changes, close that window and double-click the start file again.': '请看看它的启动窗口。如果里面有选中的文字，在那个窗口里按回车键。如果还是没有变化，请关掉那个窗口，再次双击启动文件。',
  'To start it again, double-click windows-start.bat in the CanUEven folder and leave its window open.': '要重新启动，请双击 CanUEven 文件夹里的 windows-start.bat，并让它的窗口开着。', 'To start it again, double-click CanUEven on the desktop and leave its window open.': '要重新启动，请双击桌面上的 CanUEven，并让它的窗口开着。',
  'To start it again, double-click mac-start.command in the CanUEven folder and leave its window open.': '要重新启动，请双击 CanUEven 文件夹里的 mac-start.command，并让它的窗口开着。', 'To start it again, open CanUEven from Applications in your home folder and leave its window open.': '要重新启动，请从个人文件夹里的“应用程序”打开 CanUEven，并让它的窗口开着。',
  'To start it again, run linux-start.sh in the CanUEven folder and leave its window open.': '要重新启动，请运行 CanUEven 文件夹里的 linux-start.sh，并让它的窗口开着。', 'To start it again, open CanUEven from the app menu and leave its window open.': '要重新启动，请从应用菜单打开 CanUEven，并让它的窗口开着。',
  'Getting a model': '正在下载模型', 'It is used as soon as it is here.': '下载好就会用上。',
  'Almost ready': '马上就好', 'The model is loading.': '模型正在加载。', 'LM Studio is starting.': 'LM Studio 正在启动。',
  'One thing is missing: a model': '还缺一个模型', 'A model is missing': '缺一个模型', 'Download one here.': '在这里下载一个。', 'This model is too large': '这个模型太大了', 'The download did not work': '下载没有成功',
  'LM Studio is not answering': 'LM Studio 没有回应', 'Its server is off. The glasses wait until it is back.': '它的服务器没有开。恢复之前，眼镜会等待。', 'LM Studio asks for a token': 'LM Studio 需要令牌', 'The AI is not answering': 'AI 没有回应', 'The hearing is not ready': '语音识别还没有就绪', 'The hearing is not ready. Why?': '语音识别还没有就绪，为什么？',
  'Connect your glasses': '连接你的眼镜', 'This computer is ready.': '这台电脑已经准备好。', 'Ready for the glasses': '等待连接眼镜', 'The page stops when the phone locks. Scan the code again.': '手机锁屏后页面会停止。请再扫描一次二维码。',
  'Put your glasses on': '戴上眼镜', 'The phone is connected. Your glasses light up when CanUEven is open on it.': '手机已连接。在手机上打开 CanUEven 后，眼镜会亮起来。', 'Ask your first question': '问第一个问题', 'Tap the touchpad, ask “Why is the sky blue?”, and tap again.': '轻点触控板，问“天空为什么是蓝色的？”，再轻点一次。', 'The last question did not work': '上一个问题没有成功',
  Ready: '就绪', 'Tap the touchpad to talk, tap again to send.': '轻点触控板说话，再轻点发送。',
  "The phone can't connect yet": '手机还连不上', 'This computer accepts no connections from other devices.': '这台电脑不接受其他设备的连接。', 'For the glasses, take the HOST line out of the settings file (.env), then start CanUEven again. If it is there because of a firewall, ask your IT team to allow CanUEven first.': '要用眼镜，请删掉设置文件（.env）里的 HOST 那一行，然后重新启动 CanUEven。如果当初是因为防火墙才加的这一行，请先请 IT 部门放行 CanUEven。',
  'No network connection': '没有网络连接', 'Connect this computer to Wi-Fi. The code appears by itself.': '请把这台电脑连上 Wi-Fi，二维码会自动出现。',
  'The phone needs an encrypted way in': '手机需要加密连接', 'Work IQ is on, and no encrypted connection is set up.': 'Work IQ 开着，但还没有设置加密连接。', 'Open Settings': '打开“设置”',
  'Add an address under': '请在“设置”里的 ', 'Away from this Wi-Fi': '“不在同一个 Wi-Fi 时”', 'in Settings, or switch on Tailscale on this computer.': ' 添加一个地址，或者在这台电脑上打开 Tailscale。', 'The guide': '说明书', 'explains both. The code appears by itself.': '里有这两种做法。二维码会自动出现。',
  // Home: something to try while no AI is chosen (panel/try-first.js)
  'Try it now': '现在就试试', 'No glasses? Try it here': '没有眼镜？在这里试试', 'This is what the glasses show. No glasses and no AI needed.': '眼镜上显示的就是这样。不需要眼镜，也不需要 AI。',
  'Your glasses are connected': '眼镜已连接', 'Timers and lists work already. For questions, choose an AI.': '计时和清单已经可以用。要提问，请选择一个 AI。', 'For questions, choose an AI.': '要提问，请选择一个 AI。',
  'Choose an AI': '选择 AI', 'Ask it anything: choose an AI': '想问什么都行：选择一个 AI', 'I have the glasses: connect them': '我有眼镜：连接眼镜', 'Hide the choice': '收起选择',
  'That needs an AI, and none is chosen yet. Choose one here. The sentences above work without.': '这需要 AI，但还没有选择。请在这里选一个。上面的几句话不需要 AI。',
  // Home: which AI answers
  'This computer': '这台电脑', 'Free and private: what you ask is answered on this computer. It needs LM Studio.': '免费、私密：你问的内容在这台电脑上回答。需要 LM Studio。',
  'Download LM Studio': '下载 LM Studio', 'About 700 MB, from lmstudio.ai. Install it and open it once.': '约 700 MB，来自 lmstudio.ai。安装后打开一次。',
  'Get it from': '从这里下载：', 'and install it.': '，然后安装。', 'Open it once.': '打开一次。',
  'Claude or ChatGPT': 'Claude 或 ChatGPT', 'Works at once, also on a small computer. Your questions go to Anthropic or OpenAI, and the company charges you for each one.': '马上就能用，配置低的电脑也可以。你的问题会发送到 Anthropic 或 OpenAI，每次都由该公司向你收费。',
  'Paste your key': '粘贴你的密钥', 'A key is a long password for programs. A ChatGPT or Claude subscription is not a key.': '密钥是给程序用的长密码。ChatGPT 或 Claude 的订阅不是密钥。', 'Make one:': '在这里创建：',
  'Copy the text for IT': '复制给 IT 的文字', [FOR_IT]: '给 IT 部门看，第一次启动需要的全部网址，可以一次申请：nodejs.org（仅当电脑上没有 Node.js 时）、registry.npmjs.org（应用组件）、huggingface.co 和 *.hf.co（语音模型；发送文件的服务器会变，目前见过 us.aws.cdn.hf.co 和 us.gcp.cdn.hf.co）。',
  'Copy the answer': '复制回答', 'Copied.': '已复制。', 'Could not copy': '没有复制成功',
  'Use Claude': '使用 Claude', 'Use ChatGPT': '使用 ChatGPT', 'More choices in Settings': '在“设置”里有更多选择', 'No AI is chosen yet. Open Home and choose where the answers come from.': '还没有选择 AI。请打开“主页”，选择由谁来回答。',
  'LM Studio is installed but has not been opened yet. Open it once, the way you open any program. CanUEven does the rest.': 'LM Studio 已经安装，但还没有打开过。请像打开别的程序那样打开它一次，其余的由 CanUEven 完成。', 'Opened it already? In LM Studio, go to the Developer tab and switch the server on.': '已经打开过了？请在 LM Studio 的 Developer 页里打开服务器。',
  'LM Studio does not run on a Mac with an Intel chip. Use Claude or ChatGPT with your own key.': 'LM Studio 不能在 Intel 芯片的 Mac 上运行。请用你自己的密钥使用 Claude 或 ChatGPT。', 'LM Studio needs macOS 14 or newer. Use Claude or ChatGPT with your own key.': 'LM Studio 需要 macOS 14 或更新的版本。请用你自己的密钥使用 Claude 或 ChatGPT。',
  'CanUEven does not recognise this key. Check that all of it was copied, or choose the service in Settings.': 'CanUEven 认不出这个密钥。请检查是否复制完整，或者在“设置”里选择服务。',
  "Start LM Studio's server": '启动 LM Studio 的服务器', 'Or open LM Studio and switch the server on in its Developer tab.': '也可以打开 LM Studio，在 Developer 页里打开服务器。', 'LM Studio is starting its server on the computer. This can take a minute, and there is nothing to press.': 'LM Studio 正在电脑上启动服务器。可能要一分钟，不用按什么。',
  // Home: all is well
  'What app do you want on your glasses?': '想在眼镜上用什么应用？', 'Count my push-ups': '数俯卧撑', Example: '示例', 'Show the code for the phone': '显示手机用的二维码', 'Hide the code': '收起二维码', 'The QR code hides after the scan. If the phone locks, scan again.': '扫描后，二维码会收起。手机锁屏后，请重新扫描。',
  'Everything works': '一切正常', 'Everything else works': '其他一切正常', 'What is running': '运行情况', Model: '模型', Hearing: '语音识别', 'Work IQ': 'Work IQ', Phone: '手机', Glasses: '眼镜', Connected: '已连接', 'Connected, with an old code': '已连接，用的是旧二维码',
  'CanUEven could not open your settings file when it started. Another program may be using it. The usual settings apply for now, and your file was not changed. Close CanUEven and start it again.': 'CanUEven 启动时无法打开设置文件，可能有别的程序正在使用它。现在先用默认设置，你的文件没有改动。请关闭 CanUEven 再重新启动。',
  'Scan the code again with your phone. Until then, people on your Wi-Fi can read along. Timers and lists that are on the phone now end with the scan.': '请用手机再扫一次二维码。在那之前，同一个 Wi-Fi 上的人能看到你的问题和回答。手机上现有的计时器和清单会在扫码后结束。',
  'Connected on the same Wi-Fi, with an old code. Not encrypted: others on this network may be able to read along. Scan the code on Home again.': '已通过同一个 Wi-Fi 连接，用的是旧二维码。没有加密：这个网络上的其他人可能看得到内容。请重新扫描主页上的二维码。',
  'Connected on the same Wi-Fi. Hidden from people who only listen, not from someone who tampers with the network.': '已通过同一个 Wi-Fi 连接。只是监听的人看不到内容，但篡改网络的人仍然可以。',
  'Connected over an encrypted connection, with an old code that will stop working. Scan the code on Home again.': '已通过加密连接连上，但用的是旧二维码，它以后会失效。请再扫一次“主页”上的码。',
  'Connected over an encrypted connection.': '已通过加密连接连上。', 'No phone is connected now.': '现在没有手机连接。', 'Connected.': '已连接。', 'Showing CanUEven': '正在显示 CanUEven', 'Not ready': '还没有就绪', 'Not ready. The reason is further down.': '还没有就绪，原因在下面。',
  'Ready, on this computer': '就绪，在这台电脑上', 'Ready, by a program you set up': '就绪，由你设置的程序识别', 'by a program you set up': '由你设置的程序识别', 'Ready, on another computer in your network': '就绪，在你网络里的另一台电脑上', 'on this computer': '在这台电脑上', 'on another computer in your network': '在你网络里的另一台电脑上', "Microsoft's Work IQ program": 'Microsoft 的 Work IQ 程序',
  // Home: the code
  'Once: sign in at': '只需一次：请登录 ', 'Put the phone on the same Wi-Fi as this computer.': '让手机和这台电脑连接同一个 Wi-Fi。', 'In the Even app, open': '在 Even 应用里打开 ', 'Even Hub': 'Even Hub', ', tap': '，点 ', '.': '。', 'and scan this code.': '，扫描这个二维码。', 'Scan QR': 'Scan QR',
  'Give the phone an internet connection (and switch on the VPN, if this address needs one).': '让手机连上互联网（如果这个地址需要 VPN，也请打开）。', 'Switch on the VPN (for example Tailscale) on the phone. Any internet connection will do.': '在手机上打开 VPN（例如 Tailscale）。用任何网络都可以。',
  "QR code with this computer's address, for the Even app to scan": '这台电脑地址的二维码，用 Even 应用扫描', 'How the phone reaches this computer': '手机怎样连上这台电脑', 'Keep this code to yourself. Whoever scans it can ask questions here.': '不要把二维码给别人看：扫描它的人都能在这里提问。',
  'It does not connect': '连不上？', 'Is there no': '在 Even 应用里找不到 ', 'button? Sign in once at': ' 按钮？请先在这里登录一次：', 'with your Even account, then close the Even app fully and open it again.': '，用你的 Even 账号。然后完全关闭 Even 应用，再重新打开。',
  // Home: how far the phone and the glasses got, and what is stuck
  'This computer is ready': '这台电脑已就绪', 'The phone opened CanUEven': '手机打开了 CanUEven', 'The glasses show it': '眼镜上显示了', 'Your first question was answered': '第一个问题得到了回答',
  'CanUEven listens only to this computer, so the phone cannot reach it.': 'CanUEven 只接受这台电脑的连接，所以手机连不上。', 'It came over plain Wi-Fi. While Work IQ is on it needs an encrypted connection. Choose that way under the steps, then scan the code again.': '它用的是普通 Wi-Fi。Work IQ 开着时需要加密连接，请在步骤下面选择那种方式，再重新扫描二维码。',
  'The address has changed. Scan the code again on your phone.': '地址变了。请用手机重新扫描二维码。',
  'A phone came with an old code. Scan the code on this screen.': '有手机用了旧的二维码。请扫描这个页面上的二维码。', 'It was connected before and is not now. The page stops when the phone locks: scan the code again.': '之前连接过，现在断开了。手机锁屏后页面会停止，请重新扫描二维码。',
  "No phone has reached this computer yet. Check that the phone is on this computer's Wi-Fi (not a guest network, and not on mobile data). If it is, this computer's firewall is the usual reason: open \"It does not connect\".": '还没有手机连上这台电脑。请确认手机连的是这台电脑的 Wi-Fi（不是访客网络，也不是移动数据）。如果没错，通常是这台电脑的防火墙挡住了，请打开“连不上？”。',
  'No phone has reached this computer yet. Check which way in is chosen under the steps, and that it is switched on at the phone too.': '还没有手机连上这台电脑。请看一下步骤下面选的是哪种连接方式，手机上也要打开它。', 'Scan the code on this screen with the Even app.': '用 Even 应用扫描这个页面上的二维码。',
  "The page is open in an ordinary browser, not in the Even app. The phone's camera does that. In the Even app, open Even Hub and tap Scan QR there.": '页面是在普通浏览器里打开的，不是在 Even 应用里。用手机相机扫描就会这样。请在 Even 应用里打开 Even Hub，在那里轻点 Scan QR。', 'The Even app has the page, but the glasses did not take it. Put the glasses on, check in the Even app that they are connected, then scan the code again.': 'Even 应用打开了页面，但眼镜没有显示。请戴上眼镜，在 Even 应用里确认已连接，再重新扫描二维码。',
  'The Even app lost the glasses. Take them out of the case and keep them near the phone. If they do not come back, scan the code again.': 'Even 应用和眼镜断开了。请把眼镜从盒子里拿出来，放在手机附近。如果没有恢复，请重新扫描二维码。', 'Put the glasses on. They light up when the page is open.': '戴上眼镜。页面打开后，眼镜会亮起来。',
  "The microphone did not start. Allow the microphone for the Even app in the phone's settings, then tap the touchpad again.": '麦克风没有打开。请在手机设置里允许 Even 应用使用麦克风，再轻点触控板。', 'The microphone worked, but heard nothing. Wait until the display says "Listening...", then speak at your normal volume.': '麦克风打开了，但什么也没听到。等画面显示“正在听”，再用平常的音量说话。',
  'The question got no answer. Ask one under "Try it" on this computer: if that works, ask again on the glasses. If not, it says what is wrong.': '问题没有得到回答。请在这台电脑的“试一试”里问一个：如果成功，再到眼镜上问一次；如果不成功，那里会写出原因。', 'Tap the touchpad, ask "Why is the sky blue?", and tap again.': '轻点触控板，问“天空为什么是蓝色的？”，再轻点一下。',
  'Your papers never do, and your calendar and to-dos do not, unless you allow it under Connectors.': '你的文件绝不会发送；日历和待办也不会，除非你在“连接”里允许。', "Don't use it for company or confidential information unless that is approved.": '除非得到批准，请不要用于公司信息或机密信息。',
  'Speech is always turned into text on this computer: no audio is sent.': '语音总是在这台电脑上转成文字：不会发送声音。', 'Speech is turned into text by your own speech program.': '语音由你自己的语音识别程序转成文字。', 'Speech is turned into text on another computer in your network.': '语音在你网络里的另一台电脑上转成文字。',
  'The disk is full. Free some space, then try again.': '磁盘已满。请先腾出一些空间，然后再试。', 'An API key has no spaces in it. Paste it again.': 'API 密钥里没有空格。请重新粘贴。', 'That key has a character in it that no key has, often a quote mark from a chat or a document. Copy it again.': '这个密钥里有密钥不会有的字符，常常是从聊天或文档里带来的引号。请重新复制。', 'That token has a character in it that no token has, often a quote mark from a chat or a document. Copy it again.': '这个令牌里有令牌不会有的字符，常常是从聊天或文档里带来的引号。请重新复制。',
  "The API key has characters that can't be used, or is too long.": 'API 密钥里有不能用的字符，或者太长。',
  'The settings were saved again from another window while this change was being checked, so this change was not saved. Reload this page to see the settings as they are now (or close it and open CanUEven again), then save again if something is still missing.': '检查这个更改时，另一个窗口又保存了设置，所以这个更改没有保存。请重新加载这个页面，查看现在的设置（或者关闭页面，再打开 CanUEven）。如果还缺什么，请再保存一次。',
};
/** Lines that come with something in them already. */
export const FORMS = {
  // Home while the AI is on its way: what is going on, then what the phone can do
  '{a} Meanwhile, connect your glasses.': '{a}你可以先连接眼镜。', '{a} Your phone is connected: timers and lists work already.': '{a}手机已连接，计时和清单已经可以用。', '{a} Your phone is connected.': '{a}手机已连接。',
  // first: a form further down ("..., on {y}-{m}-{d}") takes "Ready, on ... speech-to-text ..." for a date
  'Ready, {w}. The last recording was not turned into text. {r}': '就绪，{w}。上一段录音没有转成文字。{r}', 'The last recording was not turned into text. {r}': '上一段录音没有转成文字。{r}',
  'Where it stopped: server {s}, code {c}, Node.js {v}.': '停在这里：服务器 {s}，代码 {c}，Node.js {v}。',
  ...MORE_FORMS, ...SHARED_FORMS,
  // Home: a model that works. 'Download anyway' stands before 'Download {m}', which would take it for a model's name
  'Download anyway ({n} GB)': '仍然下载（{n} GB）', 'Quicker, but makes more mistakes: {m} ({n} GB)': '更快，但错误更多：{m}（{n} GB）',
  'This computer has about {f} GB free, and {m} needs {n} GB. Free some space first, or take the smaller one.': '这台电脑大约还有 {f} GB 空间，而 {m} 需要 {n} GB。请先腾出一些空间，或者选较小的那个。',
  'This computer has about {f} GB free, and {m} needs {n} GB. Free some space first.': '这台电脑大约还有 {f} GB 空间，而 {m} 需要 {n} GB。请先腾出一些空间。',
  'This computer has about {f} GB free, and {m} needs {n} GB. That leaves too little for the computer itself. Free some space first, or take the smaller one.': '这台电脑大约还有 {f} GB 空间，而 {m} 需要 {n} GB，留给电脑自己的空间就太少了。请先腾出一些空间，或者选较小的那个。',
  'This computer has about {f} GB free, and {m} needs {n} GB. That leaves too little for the computer itself. Free some space first.': '这台电脑大约还有 {f} GB 空间，而 {m} 需要 {n} GB，留给电脑自己的空间就太少了。请先腾出一些空间。',
  'The model in LM Studio needs more memory than this computer has. {m} ({n} GB) fits.': 'LM Studio 里的模型需要的内存比这台电脑的多。{m}（{n} GB）合适。',
  'With this choice, questions for the AI and its answers go to {c} over the internet, and {d} charges your account for each one.': '选择这一项后，给 AI 的问题和它的回答会通过互联网发送给 {c}，每个问题都由 {d} 从你的账户收费。',
  'Tick the box to confirm that questions may be sent to {c}.': '请勾选方框，确认可以把问题发送给 {c}。', '{c} has no model called "{m}". Check the model name in the settings.': '{c} 没有名为“{m}”的模型。请在设置里检查模型的名称。',
  'This computer did not let CanUEven save in its folder ({f}). Move the CanUEven folder into your own user folder (not Documents or Desktop).': '这台电脑不允许 CanUEven 在它的文件夹（{f}）里保存。请把 CanUEven 文件夹移到你自己的用户文件夹里（不要放在“文档”或“桌面”）。',
  'I understand. Send questions to {c}.': '我明白。把问题发送给 {c}。', 'Checking with {c}...': '正在向 {c} 核对……', 'Speech goes over the internet to {a}, to be turned into text.': '语音会通过互联网发送到 {a}，在那里转成文字。',
  'From anywhere: {a}': '在任何地方：{a}', 'From anywhere, with the VPN on: {a}': '在任何地方，打开 VPN：{a}', 'Same Wi-Fi: {a}': '同一个 Wi-Fi：{a}',
  'Questions go to {c}': '问题会发送到 {c}', 'Try {n} on this computer': '在这台电脑上试用{n}', 'CanUEven has stopped. {h}': 'CanUEven 已停止。{h}',
  'LM Studio is downloading {m}: {p}. It is loaded by itself when it is here.': 'LM Studio 正在下载 {m}：{p}。下载好会自动加载。', 'LM Studio is downloading {m}: {p}': 'LM Studio 正在下载 {m}：{p}', 'Download {m} ({n} GB)': '下载 {m}（{n} GB）',
  // how far it is ({p} above, which has to stay above): the longer ones first
  '{g} of {t} GB, about {n} minutes left': '已下载 {g}，共 {t} GB，大约还要 {n} 分钟', '{g} of {t} GB, about a minute left': '已下载 {g}，共 {t} GB，大约还要 1 分钟', '{g} of {t} GB': '已下载 {g}，共 {t} GB',
  "A good fit for this computer's {n} GB of memory. LM Studio downloads it from its own catalogue, and CanUEven loads it when it is here. Any other chat model works too: download it in LM Studio's Discover tab.": '适合这台电脑的 {n} GB 内存。LM Studio 会从自己的目录下载，下载好后 CanUEven 会加载它。也可以在 LM Studio 的 Discover 页下载别的聊天模型。',
  'CanUEven is not answering. {h}': 'CanUEven 没有回应。{h}', "A good fit for this computer's {n} GB of memory. LM Studio downloads it, and CanUEven loads it by itself.": '适合这台电脑的 {n} GB 内存。由 LM Studio 下载，CanUEven 会自动载入。',
  // 'Ready, ...' of the model and of the hearing, with what comes after it
  'The speech-to-text server did not accept STT_API_KEY. Check it in bridge/.env.': '语音转文字服务器不接受 STT_API_KEY。请在 bridge/.env 里检查。', 'The speech-to-text server asks for a key. Put it in STT_API_KEY in bridge/.env.': '语音转文字服务器需要密钥。请把它写在 bridge/.env 的 STT_API_KEY 里。',
  'The speech-to-text server could not turn the recording into text (it answered {n}).': '语音转文字服务器没能把录音转成文字（它回应了 {n}）。', 'The speech-to-text server sent something that is not a transcript. Check STT_URL.': '语音转文字服务器发来的不是转写的文字。请检查 STT_URL。',
  'The speech-to-text server took more than a minute. Try a shorter question or a smaller speech model.': '语音转文字服务器超过一分钟没有回应。请说短一点，或者换一个小一点的语音识别模型。', "Can't reach the speech-to-text server at {u}.": '连不上语音转文字服务器：{u}。',
  "The speech-to-text server at {u} tried to pass the recording on to another address, so it was not sent. Set STT_URL to the speech server's own address.": '语音转文字服务器 {u} 想把录音转到另一个地址，所以没有发送。请把 STT_URL 设为语音服务器自己的地址。',
  'Ready, {w}. {r}': '就绪，{w}。{r}', 'Ready, at {c}, over the internet': '就绪，在 {c}，通过互联网',
  'The last question could not use it. {e}': '上一个问题没有用上它。{e}',
  'On. Questions about your work are looked up in Microsoft 365, through {p}. Every answer ends with "(from Work IQ)" or "(not from Work IQ)".': '已打开。关于工作的问题会通过 {p} 在 Microsoft 365 里查找。每个回答的结尾都会注明是否来自 Work IQ。',
  'Something went wrong (code {n}). Close this page and use the one the start file opens.': '出错了（代码 {n}）。请关闭这个页面，用启动文件打开的那个页面。',
};
// why nothing can be heard, as Home says it while no AI answers either (homeState in setup.js)
for (const list of [ZH, FORMS]) for (const [en, zh] of Object.entries(list)) if (withoutTyped(en) !== en) list[withoutTyped(en)] ??= withoutTyped(zh, true);
export const HEARD = { English: '英语', Mandarin: '普通话', 'English or Mandarin': '英语和普通话', 'any language': '任何语言' };

// The way from the phone's camera to the Even app, and the connections of this computer
Object.assign(ZH, {
  "New here? Scan the code with the phone's camera first. The page it opens says what to do next.": '第一次用？先用手机的相机扫描二维码。打开的页面会告诉你下一步做什么。',
  'A VPN is on here. Some work VPNs keep other devices out. If the phone cannot connect, that may be why: ask IT.': '这台电脑开着 VPN。有些公司的 VPN 不让其他设备连进来。如果手机连不上，原因可能就在这里：请咨询 IT 部门。',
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

// Home: which model in LM Studio answers (panel/model.js), and what the list says about each, also in Settings
Object.assign(ZH, {
  'Always use one model': '固定用一个模型', 'Choose another model': '换一个模型', 'Use this model': '使用这个模型', 'Choose a model': '选一个模型', 'Choose a model in the list first.': '请先在列表里选一个模型。',
  'CanUEven then always uses this one, whatever is loaded in LM Studio.': '以后 CanUEven 一直用这个模型，不管 LM Studio 里加载了哪个。',
  'CanUEven then uses the model that is loaded in LM Studio at that moment.': '以后 CanUEven 用 LM Studio 里当时加载的模型。',
  "This is the only chat model in LM Studio. You can get another in LM Studio's Discover tab. It then appears here.": 'LM Studio 里只有这一个聊天模型。可以在 LM Studio 的 Discover 页面再下载一个，下载后会出现在这里。',
  'There may be too little memory. Close some programs and try again, or choose a smaller model.': '内存可能不够。请关掉一些程序再试，或者换一个小一点的模型。',
  'Unload the other model': '卸下另一个模型', 'Unload the other models': '卸下其他模型',
  "Still not? Load it in LM Studio's own window. CanUEven then uses it.": '还是不行？请在 LM Studio 的窗口里加载它，CanUEven 会直接使用。',
  'LM Studio no longer has the chosen model. Choose another one in the list, then save.': 'LM Studio 里已经没有选好的模型。请在列表里另选一个，然后保存。',
});
Object.assign(FORMS, {
  'Your model: {m}': '你的模型：{m}', 'Answers come from {m}.': '现在由 {m} 回答。', '{m} answers, because it is loaded in LM Studio.': '现在由 {m} 回答，因为 LM Studio 加载了它。', 'No model is loaded. {m} would answer.': '还没有加载模型。下次会由 {m} 回答。',
  '{m} is loading.': '正在加载 {m}。', 'LM Studio no longer has {m}.': 'LM Studio 里已经没有 {m}。', '{m} did not load': '没能加载 {m}',
  '{o} is loaded too and may be taking the memory. Unloading it deletes nothing.': 'LM Studio 里还加载着 {o}，可能占着内存。卸下它不会删除任何东西。',
  '{o} are loaded too and may be taking the memory. Unloading them deletes nothing.': 'LM Studio 里还加载着 {o}，可能占着内存。卸下它们不会删除任何东西。',
  "This is the only chat model in LM Studio. To get another, search for “{g}” in LM Studio's Discover tab. It then appears here.": 'LM Studio 里只有这一个聊天模型。想换一个，请在 LM Studio 的 Discover 页面搜索“{g}”，下载后会出现在这里。',
  // the longer ones first
  '{m}, {n} GB, loaded now, suggested': '{m}，{n} GB，已加载，推荐', '{m}, {n} GB, suggested': '{m}，{n} GB，推荐', '{m}, {n} GB, loaded now': '{m}，{n} GB，已加载',
  '{m}, {n} GB, may be too large for this computer': '{m}，{n} GB，对这台电脑可能太大', '{m}, loaded now': '{m}，已加载', '{m}, {n} GB': '{m}，{n} GB',
});

// Home: a shortcut to CanUEven (panel/shortcut.js)
Object.assign(ZH, {
  'Start it more easily': '更方便地启动', 'No thanks': '不用了', 'Put it there': '放过去', 'Start CanUEven from the desktop': '从桌面启动 CanUEven', 'Start CanUEven from Applications': '从“应用程序”启动 CanUEven', 'Start CanUEven from the app menu': '从应用菜单启动 CanUEven', 'Remove it': '移除', 'Point it to this folder': '改为指向这个文件夹',
  'Put CanUEven on this desktop': '把 CanUEven 放到桌面上', 'Put CanUEven in Applications': '把 CanUEven 放进“应用程序”', 'Put CanUEven in the app menu': '把 CanUEven 放进应用菜单',
  'This saves one small file outside the CanUEven folder: the shortcut CanUEven on your desktop. You can remove it here at any time.': '这会在 CanUEven 文件夹之外保存一个小文件：桌面上的快捷方式 CanUEven。你随时可以在这里移除它。',
  'This saves one small file outside the CanUEven folder: CanUEven in Applications in your home folder. You can remove it here at any time.': '这会在 CanUEven 文件夹之外保存一个小文件：个人文件夹里“应用程序”中的 CanUEven。你随时可以在这里移除它。',
  'This saves one small file outside the CanUEven folder: canueven.desktop in the folder of your app menu. You can remove it here at any time.': '这会在 CanUEven 文件夹之外保存一个小文件：应用菜单文件夹里的 canueven.desktop。你随时可以在这里移除它。',
  'Done. Next time, double-click CanUEven on the desktop.': '好了。下次请双击桌面上的 CanUEven。',
  'Done. Next time, open CanUEven from Applications in your home folder, or search for it with Spotlight.': '好了。下次请从个人文件夹里的“应用程序”打开 CanUEven，或者用“聚焦”搜索它。',
  'Done. Next time, look for CanUEven in the app menu.': '好了。下次请在应用菜单里找 CanUEven。',
  'No': '不用',
  'The CanUEven shortcut points to another folder. Point it to this one?': 'CanUEven 的快捷方式指向另一个文件夹。要改为指向这个文件夹吗？',
  'There is a second copy of CanUEven on this computer, and the shortcut starts the other one. Point it to this one? The other copy keeps its own settings.': '这台电脑上还有另一份 CanUEven，快捷方式启动的是那一份。要改为启动这一份吗？那一份保留它自己的设置。',
  'This computer did not allow the shortcut. Nothing was changed. Start CanUEven from its folder, as before.': '这台电脑不允许创建快捷方式。什么都没有改变。请像以前一样从 CanUEven 的文件夹启动。',
  'There is already something called CanUEven there. Nothing was changed. Start CanUEven from its folder, as before.': '那里已经有一个叫 CanUEven 的东西。什么都没有改变。请像以前一样从 CanUEven 的文件夹启动。',
  'Removed. The CanUEven folder is as it was.': '已移除。CanUEven 文件夹和原来一样。', 'You can still do this in Settings.': '以后还可以在“设置”里这样做。',
  'This computer did not allow that, so the shortcut is still there. You can delete CanUEven from the desktop yourself.': '这台电脑不允许这样做，所以快捷方式还在。你可以自己从桌面上删除 CanUEven。',
  'This computer did not allow that, so the shortcut is still there. You can move CanUEven from Applications in your home folder to the Trash yourself.': '这台电脑不允许这样做，所以快捷方式还在。你可以自己把个人文件夹里“应用程序”中的 CanUEven 移到废纸篓。',
  'This computer did not allow that, so the shortcut is still there. You can delete the file canueven.desktop from the folder of your app menu yourself.': '这台电脑不允许这样做，所以快捷方式还在。你可以自己从应用菜单文件夹里删除 canueven.desktop 文件。',
  'This copy of CanUEven cannot make a shortcut.': '这份 CanUEven 不能创建快捷方式。',
});

/** Starts it: the button with the other language in the menu, and the words. $: an element by its id. t: the words for what the page's
 *  script puts together itself. */
export function makeScreens({ $, win = globalThis }) {
  // Not the black box, which has the language of the question, and not what stands in a frame.
  // What a person wrote and what a service calls itself is marked translate="no" and stays too.
  // The card "From your glasses" (#desk) writes its own words (panel/desk.js), and its texts keep their line breaks.
  // The display with its field and touches is named by itself as well: it stands on an app's own screen while that is open.
  const parts = () => [[$('menu'), true], [$('stopped')], [$('home')], [$('try')], [$('glasses')], [$('things')], [$('connectors')], [$('settings')], [$('say')]];
  const skip = (n) => Boolean($('lens').parentElement?.contains(n) && n !== $('lens')) || Boolean((n.nodeType === 1 ? n : n.parentElement)?.closest('#desk, [translate="no"]'));
  let lang = 'en', t = wordsIn('en', ZH, FORMS), menu = t;
  const put = (part, inMenu) => inPlace(part, inMenu ? menu : t, skip);
  function draw() {
    lang = pageLanguage(); t = wordsIn(lang, { ...ZH, ...HEARD }, FORMS); menu = wordsIn(lang, { ...ZH, ...MENU }, FORMS);
    for (const [part, inMenu] of parts()) { part.lang = lang === 'zh' ? 'zh-Hans' : lang; put(part, inMenu); }
    $('menu-en').hidden = lang === 'en'; $('menu-zh').hidden = lang !== 'en';             // the other language, as one word
  }
  const later = new win.MutationObserver((seen) => {
    if (lang === 'en') return;
    for (const m of seen) {
      const inMenu = $('menu').contains(m.target);
      for (const n of m.type === 'childList' ? m.addedNodes : [m.target]) if (n.isConnected && !skip(n)) put(n, inMenu);
    }
  });
  for (const [part] of parts()) later.observe(part, { childList: true, subtree: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'alt'] });
  for (const l of ['en', 'zh']) $(`menu-${l}`).onclick = () => { keepLanguage(l); win.dispatchEvent(new win.Event('page-language')); $(l === 'en' ? 'menu-zh' : 'menu-en').focus({ preventScroll: true }); };
  win.addEventListener('page-language', draw);
  draw();
  return { t: (text, values) => t(text, values), get lang() { return lang; } };
}
