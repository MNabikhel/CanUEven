// The page on the phone: what is shown when, its words in Chinese, and the choice between the two languages. The page's
// own script (app.html) says what is going on by hiding a row or writing a line; here that becomes one of a few
// pictures of the page. It writes English and reads some of it back, so its status line stays as it is, out of sight,
// and its Chinese stands beside it. What the glasses show is not touched: that is in the language of the question.
import { pressGuard } from './sight.js';
import { wordsIn, pageLanguage, keepLanguage, inPlace } from './language.js';
import { paint, WIDTH, HEIGHT } from './paint.js';
import { sayingsFor, GROUPS } from './sayings.js';
import { ZH as PRIVACY } from './privacy.js';
import { COPILOT_ZH, COPILOT_FORMS } from './copilot-words.js';

const NO_COMPUTER = "Can't reach the computer. Is the app running there, is it awake, and is the phone on the same Wi-Fi?";
const withNames = ([en]) => en.includes('{'), goes = Object.entries(PRIVACY);
export const ZH = {
  ...COPILOT_ZH,
  ...Object.fromEntries(goes.filter((e) => !withNames(e))), 'Cloud model in use.': '正在使用云端模型。', 'Model on the internet.': '模型在互联网上。',
  'What the glasses show:': '眼镜上显示的内容：', 'The answer appears here, as it would on the glasses:': '答案会显示在这里，和眼镜上一样：',
  'CanUEven (cloud AI)': 'CanUEven（云端 AI）', 'CanUEven (local AI)': 'CanUEven（本地 AI）', 'CanUEven (local AI with Work IQ)': 'CanUEven（本地 AI 加 Work IQ）',
  // the way on from the phone's camera to the Even app
  'Connected. Now the glasses:': '已连上电脑。接下来是眼镜：', 'Sign in once at': '先在 ', 'with your Even account.': ' 用你的 Even 账号登录一次。',
  'Close the Even app fully and open it again.': '完全关闭 Even 应用，再重新打开。', 'In the Even app, open Even Hub, tap Scan QR and scan the same code.': '在 Even 应用里：打开 Even Hub，轻点 Scan QR，扫描同一个二维码。',
  // the buttons
  'Tell me more': '再多说一点', Shorter: '短一点', 'Explain it simply': '说得简单些', 'In Mandarin': '用中文说', 'In English': '用英文说', "That's not what I said": '我不是这么说的', 'New conversation': '新对话',
  'The answer': '答案', 'The tool on the glasses': '眼镜上的工具', 'Language of this page': '这个页面的语言',
  'Swipe up': '上滑', Tap: '轻点', 'Swipe down': '下滑', 'Double tap': '点两下', Send: '发送', "Don't": '不发',
  Talk: '说话', 'Tap to send': '轻点发送', Stop: '停止', Type: '输入', 'Talk instead': '改用说话', 'Ask something else': '问别的', 'Back to the touches': '回到触控按钮',
  'Type what you would say': '输入你想说的话', 'Say it': '发送', 'Pictures work only with LM Studio on your computer.': '只有用你电脑上的 LM Studio 时才能看图片。',
  'Type a question': '输入问题', 'Your question': '你的问题', Ask: '提问',
  Picture: '图片', 'Another picture': '换一张图片', 'Forget this picture': '不再用这张图片', 'The picture your questions are about': '你正在问的图片',
  // the touchpad
  'More to say': '还可以说', 'The touchpad': '触控板', 'Talk, then send': '说话，再点一次发送', Hold: '按住', 'Talk until you let go': '按住说话，松开发送', Swipe: '滑动', Move: '移动', 'Tap, then hold': '轻点，再按住', 'The menu': '菜单', Close: '关闭',
  // what is running
  'What is running': '运行情况', 'Everything works': '一切正常', 'What is not ready': '还没有就绪的', 'Model: checking...': '模型：正在检查……', 'Hearing: checking...': '语音识别：正在检查……', 'Glasses: checking...': '眼镜：正在检查……',
  'Hearing: ready': '语音识别：已就绪', 'Hearing: unknown': '语音识别：状态未知', 'Glasses: connected': '眼镜：已连接',
  'Glasses: the Even app is open, but the glasses did not take the page. Check in the Even app that the glasses are connected, then scan the code again.': '眼镜：Even 应用开着，但眼镜没有显示这个页面。请在 Even 应用里确认眼镜已连接，再扫一次二维码。',
  'Glasses: not connected. This is an ordinary browser, which is fine for a test. For the glasses, scan the QR code that the app on the computer shows, with the Even app.': '眼镜：未连接。这是普通浏览器，用来试一试没问题。要用眼镜，请用 Even 应用扫描电脑上显示的二维码。',
  'The date or time differs between the computer and this phone. Set both to set the time automatically, then look again.': '电脑和这部手机的日期或时间不一致。请把两边都设为自动设置时间，然后再看看。', 'Glasses: not showing CanUEven. Check in the Even app that they are connected, then scan the code again.': '眼镜：没有显示 CanUEven。请在 Even 应用里确认眼镜已连接，再扫一次二维码。', 'Glasses: not connected. To use them, scan the QR code on your computer with the Even app.': '眼镜：未连接。要用眼镜，请用 Even 应用扫描电脑上的二维码。',
  'Work IQ is on. Answers can hold company information from Microsoft 365. Each one ends with "(from Work IQ)" or "(not from Work IQ)".': 'Work IQ 已打开。答案里可能有来自 Microsoft 365 的公司内容。每个答案的结尾都会注明是否来自 Work IQ。',
  // the line that says how it goes
  'Starting...': '正在启动……', 'Ready.': '已就绪。', 'Listening.': '正在听。', 'Listening. Tap again to send.': '正在听。再轻点一下发送。', 'Listening. Let go to send.': '正在听。松开发送。',
  'Sending your question...': '正在发送你的问题……', 'Asking the model...': '正在问模型……', 'Answered.': '已回答。', 'Closed.': '已关闭。', 'New conversation.': '新对话。', 'Stopped.': '已停止。',
  'Local AI ready.': '本地 AI 已就绪。', 'Cloud AI ready.': '云端 AI 已就绪。', 'Local AI with Work IQ ready.': '本地 AI 和 Work IQ 已就绪。',
  'The glasses are not being worn. Tap once more to talk anyway.': '眼镜没有戴上。再轻点一下仍然可以说话。', 'You can ask your typed question now.': '现在可以提交你输入的问题了。',
  'The microphone went off because the time for speaking was up. What it heard was not sent. Tap to talk again.': '说话时间到了，麦克风已关闭。听到的内容没有发送。轻点重新说。',
  'That was too short. Hold the touchpad, speak, then let go.': '时间太短了。请按住触控板，说完再松开。', 'Voice needs the glasses or the simulator. Type a question instead.': '说话需要眼镜或模拟器。请改为输入问题。',
  "The microphone didn't start. Check the microphone permission in the Even app, then tap to try again.": '麦克风没有打开。请在 Even 应用里检查麦克风权限，再轻点一下重试。',
  'The glasses did not show that the microphone was on, so it was switched off. Nothing was sent. Tap to try again.': '眼镜没有显示麦克风已打开，所以已把它关闭。什么都没有发送。轻点重试。',
  'Wait a moment, then try again.': '请稍等，然后再试。', 'The microphone is on. Press "Tap to send", or tap the glasses, to send what you said first. Then ask your typed question.': '麦克风开着。请先按“轻点发送”或轻点眼镜，把说的话发出去，再提交输入的问题。',
  'The microphone is starting. Wait until the button says "Tap to send", speak, then press it. Ask your typed question after that.': '麦克风正在打开。等按钮显示“轻点发送”后再说话，说完按它，然后再提交输入的问题。',
  'Finish the sentence, then press Ask.': '把这句话写完，再按“提问”。', 'Put your question right, then press Ask.': '请改好问题，再按“提问”。', 'Recording stopped. Tap to talk.': '录音已停止。轻点说话。', 'Recording stopped. Nothing was sent.': '录音已停止，什么也没有发送。',
  'The glasses are out of reach, so the recording was stopped and thrown away.': '眼镜离得太远，录音已停止并丢弃。', 'The glasses were taken off, so the recording was stopped and thrown away.': '眼镜已摘下，录音已停止并丢弃。',
  // what can be wrong
  "Can't reach the computer. It may have been done: look before you say it again.": '连不上电脑。可能已经做了：再说一次之前先看一看。',
  'The computer does not answer. It may be asleep: wake it up. If an answer still comes, it is shown here.': '电脑没有回应，可能进入了睡眠：请唤醒它。如果之后还有回答，会显示在这里。',
  [NO_COMPUTER]: '连不上电脑。CanUEven 在电脑上开着吗？电脑没有睡眠吧？手机连的是同一个 Wi-Fi 吗？', "Can't reach the computer.": '连不上电脑。', "This code is old. Scan the one on CanUEven's Home screen.": '这个二维码已失效。请扫描电脑上 CanUEven“主页”里的二维码。',
  'The computer took too long to answer. It may still be loading the model.': '电脑太久没有回答。它可能还在加载模型。', 'The connection to the computer was lost. Try again.': '和电脑的连接断开了。请再试一次。',
  'Work IQ is on, and this connection is not encrypted. In CanUEven on the computer, open Home and scan the code again.': 'Work IQ 开着，但这个连接没有加密。请在电脑上的 CanUEven 里打开“主页”，再扫一次二维码。',
  'This connection is not encrypted: others on this Wi-Fi may be able to read along. In CanUEven on the computer, open Home and scan the code again.': '这个连接没有加密：这个 Wi-Fi 上的其他人可能看得到内容。请在电脑上的 CanUEven 里打开“主页”，再扫一次二维码。',
  'This code is old and will stop working. Scan the one on Home.': '这个二维码是旧的，以后会失效。请扫描电脑上 CanUEven“主页”里的二维码。',
  'This phone cannot hide what it sends, so nothing was sent. Scan the code again. If this stays, update the phone.': '这部手机没法隐藏它发送的内容，所以什么都没有发送。请再扫一次码。如果还是这样，请更新手机系统。',
  'This page did not load completely. Scan the code again.': '页面没有完整载入。请再扫一次码。',
  'No AI is chosen yet. Open Home and choose where the answers come from.': '还没有选择 AI。请打开“主页”，选择由谁来回答。',
  'That is too much for the model to read at once. Ask something shorter, or give the model a longer context length in LM Studio.': '内容太长，模型一次读不完。请问得短一点，或者在 LM Studio 里调大模型的上下文长度。',
  'The model server sent something that is not an answer. Try again. If it goes on, restart the model server.': '模型服务器发来的不是回答。请再试一次。如果一直这样，请重新启动模型服务器。',
  'The model server stopped in the middle of its reply.': '模型服务器回答到一半就停了。',
  'LM Studio put the model away before the answer was finished. Try again: CanUEven loads it again.': '回答还没写完，LM Studio 就把模型卸下了。请再试一次：CanUEven 会重新载入。',
  'The model in LM Studio stopped working. Try again. If it happens again, choose a smaller model in Settings.': 'LM Studio 里的模型停止工作了。请再试一次。如果还是这样，请在“设置”里换一个小一点的模型。',
  'LM Studio is not answering yet. It may be starting or updating. Wait a minute, then try again.': 'LM Studio 还没有回应。它可能正在启动或更新。请等一分钟再试。',
  'The model server is not answering yet. It may be starting or updating. Wait a minute, then try again.': '模型服务器还没有回应。它可能正在启动或更新。请等一分钟再试。',
  'OpenAI declined to answer that.': 'OpenAI 不愿意回答这个。', 'OpenAI declined to do that. The answer stays as it was.': 'OpenAI 不愿意这样做。原来的回答没有变。',
  'Claude declined to answer that.': 'Claude 不愿意回答这个。', 'Claude declined to do that. The answer stays as it was.': 'Claude 不愿意这样做。原来的回答没有变。',
  "LM Studio's server isn't answering on the computer. Press Start LM Studio's server on CanUEven's Home screen, or open LM Studio and switch the server on in its Developer tab.": '电脑上的 LM Studio 服务器没有回应。请在 CanUEven 的“主页”里按“启动 LM Studio 的服务器”，或者打开 LM Studio，在 Developer 页里打开服务器。',
  // what a model or a cloud service can fail with
  'The model wrote no answer this time. Try again.': '模型这次没有给出回答，请再试一次。', 'Anthropic is busy right now. Try again in a minute.': 'Anthropic 现在很忙，请过一分钟再试。',
  "Can't reach Anthropic. Check this PC's internet connection.": '连不上 Anthropic。请检查这台电脑的网络。', 'The model server lists no chat model. Load one in LM Studio.': '没有可用的对话模型。请在 LM Studio 里加载一个。',
  // the other reasons the computer gives for not being ready
  'The model is loading. You can ask already; the first answer takes longer.': '模型正在加载。现在已经可以提问，只是第一个回答要久一点。',
  'The Anthropic account is out of credit. Add credit at Anthropic, or choose LM Studio in Settings.': 'Anthropic 账户没有余额了。请到 Anthropic 充值，或者在“设置”里改用 LM Studio。', 'The Anthropic account is out of credit. Add credit at Anthropic, or choose LM Studio in Settings. After adding credit, ask your question again.': 'Anthropic 账户没有余额了。请到 Anthropic 充值，或者在“设置”里改用 LM Studio。充值后请把问题再问一次。', 'Anthropic stopped in the middle of its reply.': 'Anthropic 回答到一半就停了。', 'The OpenAI account is out of credit. Add credit at OpenAI, or choose LM Studio in Settings.': 'OpenAI 账户没有余额了。请到 OpenAI 充值，或者在“设置”里改用 LM Studio。', 'The OpenAI account is out of credit. Add credit at OpenAI, or choose LM Studio in Settings. After adding credit, ask your question again.': 'OpenAI 账户没有余额了。请到 OpenAI 充值，或者在“设置”里改用 LM Studio。充值后请把问题再问一次。', 'OpenAI stopped in the middle of its reply.': 'OpenAI 回答到一半就停了。', 'The model server stopped in the middle of its reply.': '模型服务器回答到一半就停了。', 'LM Studio is starting its server on the computer. This can take a minute. Ask again in a moment.': 'LM Studio 正在电脑上启动服务器。可能要一分钟。请过一会儿再问。',
  'LM Studio is starting its server on the computer. This can take a minute, and there is nothing to press.': 'LM Studio 正在电脑上启动服务器。可能要一分钟，不用按什么。',
  'The computer is still downloading the AI.': '电脑还在下载 AI。', 'The computer is still downloading the AI. Timers, lists and counters work now.': '电脑还在下载 AI。计时、清单和计数器现在就能用。',
  'LM Studio has no chat model yet. Home offers to download one; any chat model from LM Studio works too.': 'LM Studio 里还没有聊天模型。可以在“主页”页下载一个，也可以用 LM Studio 里的任何聊天模型。',
  'This computer has too little memory to run a model itself. You can use ChatGPT or Claude with your own key: choose it in Settings.': '这台电脑的内存太小，自己运行不了模型。可以用你自己的密钥使用 ChatGPT 或 Claude：在“设置”里选择。',
  'LM Studio did not accept the saved API token. Create a new one in LM Studio (Developer tab, Server Settings, Manage Tokens) and paste it in Settings, or switch Require Authentication off there.': 'LM Studio 不接受保存的 API 令牌。请在 LM Studio 里新建一个（Developer 页，Server Settings，Manage Tokens），粘贴到“设置”里；或者在那里关闭 Require Authentication。',
  'LM Studio asks for an API token, because Require Authentication is switched on in it. Switch that off in LM Studio (Developer tab, Server Settings), or create a token there (Manage Tokens) and paste it in Settings.': 'LM Studio 要求 API 令牌，因为里面打开了 Require Authentication。请在 LM Studio 里关闭它（Developer 页，Server Settings），或者在那里创建一个令牌（Manage Tokens），粘贴到“设置”里。',
  'That key has a character in it that no key has, often a quote mark from a chat or a document. Copy it again.': '这个密钥里有密钥不会有的字符，常常是从聊天或文档里带来的引号。请重新复制。',
  'That token has a character in it that no token has, often a quote mark from a chat or a document. Copy it again.': '这个令牌里有令牌不会有的字符，常常是从聊天或文档里带来的引号。请重新复制。',
  'The model took too long to answer.': '模型太久没有回答。',
  'Getting the speech model ready (a one-time download). Typed questions already work.': '正在准备语音识别模型（只需下载一次）。现在已经可以打字提问。',
};
/** Lines that come with something in them already. */
export const FORMS = {
  ...COPILOT_FORMS,
  'Not ready: {why}': '还没有就绪：{why}',   // first: a reason that begins with a name ({c} took too long) would take these words for the name
  ...Object.fromEntries(goes.filter(withNames)),
  'This network sent a web page of its own in place of {c}, as sign-in and block pages do. Open any website in your browser and sign in if it asks. On a company network, ask IT whether that service is allowed.': '这个网络代替 {c} 发来了它自己的网页，登录页面和拦截页面就是这样。请在浏览器里随便打开一个网站，如果要求登录就登录。在公司网络上，请问 IT 是否允许使用这项服务。',
  '{c} could not prove who it is, so nothing was sent. On hotel Wi-Fi, open any website in your browser and sign in. On a company network, ask IT.': '{c} 不能证明自己的身份，所以什么都没有发送。在酒店 Wi-Fi 上，请在浏览器里随便打开一个网站并登录。在公司网络上，请问 IT。',
  '{c} could not be reached safely: its certificate looks out of date to this computer. Check that the date and time on the computer are right (switch on automatic time), then try again.': '无法安全地连接 {c}：在这台电脑看来，它的证书已经过期或还没生效。请确认电脑的日期和时间正确（打开自动设置时间），然后再试。',
  '{c} sent something that is not an answer. Check the internet connection (a guest Wi-Fi may want you to sign in first), then try again.': '{c} 发来的不是回答。请检查网络连接（访客 Wi-Fi 可能要你先登录），然后再试。',
  '{c} says: too many requests, or the account is out of credit. Try again in a moment. If it goes on, look at your account at {d}.': '{c} 说：请求太多，或者账户余额用完了。请稍后再试。如果一直这样，请到 {d} 查看你的账户。',
  '{c} had a problem answering (error {d}). Try again in a minute.': '{c} 回答时出了问题（错误 {d}）。请一分钟后再试。',
  '{c} stopped in the middle of its reply.': '{c} 回答到一半就停了。',
  'That is too much for this {c} account to take at once. Ask something shorter.': '这个问题对这个 {c} 账户来说太长了。请问得短一些。',
  'That is too much for {c} to read at once. Ask something shorter.': '内容太长，{c} 一次读不完。请问得短一点。',
  'Getting the speech model ready (a one-time download of about {n} MB, {p}% done). Typed questions already work.': '正在准备语音识别模型（只需下载一次，约 {n} MB，已完成 {p}%）。现在已经可以打字提问。',
  'Getting the speech model ready (a one-time download of about {n} MB). Typed questions already work.': '正在准备语音识别模型（只需下载一次，约 {n} MB）。现在已经可以打字提问。',
  "Can't reach the speech-to-text server at {u}.": '连不上语音转文字服务器：{u}。', "Can't reach the model server at {u}. Check that it is running on that computer.": '连不上模型服务器：{u}。请确认它在那台电脑上开着。',
  'This network uses a proxy. CanUEven cannot use it for this yet. To use {c}, ask IT whether this computer may reach it without the proxy, or choose LM Studio in Settings.': '这个网络使用代理服务器。CanUEven 目前还不能通过它完成这件事。要使用 {c}，请问 IT 部门这台电脑能否不经过代理直接连接它，或者在“设置”里选择 LM Studio。',
  // the speech model did not come: the whole reason stands on Home
  'The speech model (about {n} MB) is downloaded once from huggingface.co, and that did not work: {w}. {r}': '语音识别模型没有下载成功。原因和解决办法写在电脑的“主页”上。现在仍然可以打字提问。',
  'The proxy on this network did not let CanUEven reach {c}, so nothing was sent. CanUEven does not go around it: IT decides. Once it is allowed, start CanUEven again.': '这个网络的代理服务器不让 CanUEven 连接 {c}，所以什么都没有发送。CanUEven 不会绕过它：由 IT 部门决定。得到允许后，请重新启动 CanUEven。',
  'The proxy on this network did not let CanUEven reach {c}, so nothing was sent. CanUEven does not go around it: IT decides. Once it is allowed, press Try again in Settings, under Hearing.': '这个网络的代理服务器不让 CanUEven 连接 {c}，所以什么都没有发送。CanUEven 不会绕过它：由 IT 部门决定。得到允许后，请在电脑上“设置”的“语音识别”里点“再试一次”。',
  'The proxy on this network did not let CanUEven reach {c}, so nothing was sent. CanUEven does not go around it: IT decides.': '这个网络的代理服务器不让 CanUEven 连接 {c}，所以什么都没有发送。CanUEven 不会绕过它：由 IT 部门决定。',
  'The proxy on this network asks for a name and a password before it lets CanUEven reach {c}, so nothing was sent. CanUEven does not go around it: ask IT how this computer signs in there. Once it is allowed, start CanUEven again.': '这个网络的代理服务器要求输入用户名和密码，才让 CanUEven 连接 {c}，所以什么都没有发送。CanUEven 不会绕过它：请问 IT 部门这台电脑怎样登录代理服务器。得到允许后，请重新启动 CanUEven。',
  'The proxy on this network asks for a name and a password before it lets CanUEven reach {c}, so nothing was sent. CanUEven does not go around it: ask IT how this computer signs in there. Once it is allowed, press Try again in Settings, under Hearing.': '这个网络的代理服务器要求输入用户名和密码，才让 CanUEven 连接 {c}，所以什么都没有发送。CanUEven 不会绕过它：请问 IT 部门这台电脑怎样登录代理服务器。得到允许后，请在“设置”的“语音识别”里点“再试一次”。',
  'The proxy on this network answered, but no connection to {c} came about through it. The proxy or this network may block that server: on a company computer, ask IT to allow it. CanUEven tries again in a few minutes or when you ask a spoken question.': '这个网络的代理服务器有回应，但没能通过它连上 {c}。可能是代理服务器或这个网络拦住了那个服务器：如果是公司电脑，请让 IT 部门允许访问它。CanUEven 会在几分钟后或你说话提问时再试。',
  'The proxy set on this computer did not answer, so {c} was not reached. Check the proxy setting, or ask IT.': '这台电脑设置的代理服务器没有回应，所以没有连上 {c}。请检查代理设置，或请问 IT 部门。',
  'The proxy address set on this computer cannot be read, so {c} was not reached. Check the proxy setting, or ask IT.': '这台电脑设置的代理服务器地址无法读取，所以没有连上 {c}。请检查代理设置，或请问 IT 部门。',
  "Can't reach {c}. Check this PC's internet connection.": '连不上 {c}。请检查这台电脑的网络连接。', '{c} took too long to answer.': '{c} 太久没有回答。', '{c} is busy right now. Try again in a minute.': '{c} 现在很忙。请一分钟后再试。', '{c} had a problem answering. Try again in a minute.': '{c} 回答时出了问题。请一分钟后再试。',
  '{c} says: too many requests right now. Try again in a moment.': '{c} 说：现在请求太多了。请稍后再试。',
  'The {c} account is out of credit. Add credit at {d}, or choose LM Studio in Settings.': '{c} 账户的余额用完了。请在 {d} 充值，或者在“设置”里选择 LM Studio。',
  'The {c} account is out of credit. Add credit at {d}, or choose LM Studio in Settings. After adding credit, ask your question again.': '{c} 账户的余额用完了。请在 {d} 充值，或者在“设置”里选择 LM Studio。充值后请把问题再问一次。',
  '{c} did not accept the API key. Check it in the settings.': '{c} 没有接受这个 API 密钥。请在设置里检查。',
  '{c} has no model called "{m}". Check the model name in the settings.': '{c} 没有名为“{m}”的模型。请在设置里检查模型的名称。',
  // the model in LM Studio: gone, not loaded, or it did not answer. Longer ones first
  "LM Studio no longer has {m}. Choose another model on CanUEven's Home screen on the computer.": 'LM Studio 里已经没有 {m}。请在电脑上 CanUEven 的“主页”换一个模型。',
  "{m} did not load. {o} may be taking the memory. See CanUEven's Home screen on the computer.": '没能加载 {m}。{o} 可能占着内存。请看电脑上 CanUEven 的“主页”。',
  "{m} did not load. Close some programs, or choose a smaller model on CanUEven's Home screen on the computer.": '没能加载 {m}。请关掉一些程序，或者在电脑上 CanUEven 的“主页”换一个小一点的模型。',
  "{m} could not answer this. Ask again. If it happens again, choose another model on CanUEven's Home screen on the computer.": '{m} 没能回答这个问题。请再问一次。如果再次发生，请在电脑上 CanUEven 的“主页”换一个模型。',
  "{m} stopped working. Try again. If it happens again, choose another model on CanUEven's Home screen on the computer.": '{m} 停止了工作。请再试一次。如果再次发生，请在电脑上 CanUEven 的“主页”换一个模型。',
  'Model: {m} (cloud: {c})': '模型：{m}（云端：{c}）', 'Model: {m}': '模型：{m}', 'Hearing: {m}': '语音识别：{m}', 'Something went wrong on the computer ({n}). Try again.': '电脑出错了（{n}）。请再试一次。',
};

/** Why something failed, on a screen in lang: in Chinese where the list above has it, else as it came. */
export const failure = (lang, message) => (String(lang).startsWith('zh') ? wordsIn(lang, ZH, FORMS)(message) : message);

/** The 16 steps of light on the phone's own screen: painted one to one, the faint words of a picture could not be read there. Now
 *  they can (light 4: about 4.5 to 1 on black), and each step is still brighter than the one below. */
const onScreen = (level) => 15 * (level / 15) ** 0.45;
/** Paints the picture of an app, { shapes, bottom }, in the green of the glasses. Answers whether that worked. */
export function paintOn(canvas, { shapes, bottom = '' }) {
  const sharp = 2;
  try {
    canvas.width = WIDTH * sharp; canvas.height = HEIGHT * sharp;
    const c = canvas.getContext('2d');
    paint(c, [...shapes, { text: bottom, at: [16, 270], size: 20, light: 8, room: WIDTH - 32 }], { light: onScreen });
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'multiply'; c.fillStyle = getComputedStyle(canvas).color; c.fillRect(0, 0, canvas.width, canvas.height);
    return true;
  } catch { return false; }
}

const FIRST = [['open', 0], ['sums', 1], ['timer', 1], ['list', 1]];       // the four in view: an app, an answer, a reminder, a list
/** What stands on the page: { first: the four in view, more: [[group, sentences]] behind "More to say" }. A sentence is
 *  [the line of sayings.js, the words]. Nothing stands there twice. hour: the hour it is. */
export function sentences(health, lang, hour = 0) {
  const all = sayingsFor(health, hour).filter((s) => s.needs !== 'picture');     // a picture has its own button
  const first = FIRST.flatMap(([id, n]) => all.filter((s) => s.id === id).map((s) => [s, s.words[lang].say[n] ?? s.words[lang].say[0]]));
  for (const s of all) if (first.length < FIRST.length && s.by !== 'apps' && !first.some(([x]) => x === s)) first.push([s, s.words[lang].say[0]]);
  const rest = all.map((s) => [s, s.words[lang].say.find((text) => !first.some(([, x]) => x === text))]).filter(([, text]) => text);
  return { first, more: GROUPS.map((g) => [g.words[lang][0], rest.filter(([s]) => s.group === g.id)]).filter(([, list]) => list.length) };
}


/** Which buttons stand at the thumb. where: 'glasses', 'browser', 'refused' or '' while that is not known; tool: one is
 *  on the display; asking: something else is to be asked than what a touch does; types: the box was asked for; words:
 *  the tool waits for words in it, or shows a picture to ask about; stops: a tap stops something (a ringing timer), so its
 *  button stands there also beside the box; picture: a picture can be sent. Without the glasses there is no microphone. */
export function buttonsFor({ where = '', tool = false, asking = false, types = false, words = false, stops = false, busy = false, hears = false, picture = true }) {
  const mic = where !== 'browser' && where !== 'refused', box = types || !mic;
  if (tool && (!asking || stops) && !busy && !hears) return words || (asking && box) ? 'touch type' : 'touch';
  if (busy || hears) return box ? 'type talk' : 'talk more';               // whatever else is there: the way to stop or to send
  return [box ? 'type' : 'talk', ...(mic || picture ? ['more'] : [])].join(' ');
}
/** Does the display say to type in the box? (a draft without a microphone, hintTyped in desk.js) Then the box is there. */
export const namesTheBox = (display) => /type "shorter" in the box|就在框[里裡](?:输|輸)入/.test(display.replace(/\s+/g, ' '));
/** Does the display say this already? Then it is not said once more above the buttons. still: it shows what it showed
 *  before the question, so nothing there says yet that an answer is on its way. */
const DISPLAY_SAYS = /^(?:Starting\.\.\.|Ready\.|Answered\.|Listening\.|Sending your question|Asking the model|Stopped\.$|New conversation\.|Closed\.|Recording stopped\. Tap|I didn't hear anything)/;
export function saidTwice(status, display, t = (text) => text, still = false) {
  const plain = (text) => text.replace(/\s+/g, ' ').replace(/ Try again\.$|(?:请|請)再(?:试|試)一次。$/, '').trim(), all = plain(display), solid = all.replaceAll(' ', '');
  if (still && /^(?:Sending your question|Asking the model)/.test(status)) return false;
  return !plain(status) || DISPLAY_SAYS.test(status) || all.includes(plain(status)) || solid.includes(plain(t(status)).replaceAll(' ', ''));
}

/** What the page reads out, in the page's language: its own words, or a line that its status line says too (the reason it
 *  is not ready can have a number in it). An answer is left as it came. */
export const readOut = (said, status, t) => (Object.hasOwn(ZH, said) || said === status ? t(said) : said);

/** The parts of the page whose words are the page's own. Not the lens, what is typed, or the examples (look.js). */
const PARTS = ['next', 'title', 'hint', 'cloud', 'photo-off', 'photo-small', 'photo-done', 'answer-row', 'tool-ask', 'more-say', 'touch', 'running', 'tool-row', 'talk-row', 'typed', 'more-row'];
/** The box in place of the Talk button, for look.js: an example that is to be read once more before it is sent. */
export let toType = () => {};
function start() {
  const $ = (id) => document.getElementById(id), shown = document.createElement('p'), low = $('low'), middle = $('middle'), page = document.body, lens = $('lens');
  let t = (text) => text, lang = 'en', types = false, asking = false, before = null, last = $('lens').textContent, newest = 0;   // before: what the display showed when the question went out
  shown.id = 'st-zh'; shown.className = 'small soft'; shown.hidden = true; $('st').after(shown);
  const status = () => {
    const zh = lang !== 'en', text = $('st').textContent, twice = saidTwice(text, lens.textContent, t, lens.textContent === before);
    $('st').hidden = zh || twice; shown.hidden = !zh || twice; if (zh) shown.textContent = t(text);
  };

  // ---- what is shown when ----
  function layout() {
    const busy = lens.getAttribute('aria-busy') === 'true', hears = $('b').getAttribute('data-on') === 'true', where = low.dataset.glasses, open = !$('tool-row').hidden, tool = open && !busy && !hears;
    if (!open) asking = false;
    // the display can be marked busy and get the question in one go: what it showed before is what was seen last
    if (!busy) { before = null; last = lens.textContent; } else before ??= last;
    const show = buttonsFor({ where, tool, asking, types, words: $('typed').dataset.for === 'tool' || $('tool-row').dataset.tool === 'photo' || namesTheBox(lens.textContent), stops: $('t-tap').dataset.says === 'Stop', busy, hears, picture: !$('photo-take').hidden }), mic = where !== 'browser' && where !== 'refused';
    const was = page.dataset.view, view = tool ? 'tool' : !$('answer-row').hidden ? 'answer' : (busy || hears) && was !== 'rest' ? 'wait' : 'rest';
    const at = document.activeElement;
    low.dataset.show = show; low.dataset.now = busy ? 'busy' : hears ? 'hears' : 'rest';
    $('to-type').hidden = types || !mic; $('to-talk').hidden = !types || !mic;
    const other = asking ? 'Back to the touches' : 'Ask something else';
    if ($('tool-ask').dataset.says !== other) { $('tool-ask').dataset.says = other; $('tool-ask').textContent = t(other); }
    page.dataset.view = view;
    if (view !== was) middle.scrollTop = 0;
    // what was pressed has gone: the keyboard goes on from the button that matters now, or from the top of the middle
    if (at && at !== page && page.contains(at) && !at.getClientRects().length) ([$('t-tap'), $('b')].find((b) => b.getClientRects().length && !(b.id === 't-tap' && $('tool-row').dataset.tool === 'sight')) ?? middle).focus({ preventScroll: true });
  }
  toType = () => { if (!$('q').getClientRects().length) { types = true; layout(); } $('q').focus(); };
  $('to-type').onclick = toType;
  $('to-talk').onclick = () => { types = false; layout(); $('b').focus({ preventScroll: true }); };
  $('tool-ask').onclick = () => { asking = !asking; layout(); };
  // "Send" (sight.js): only a press that began once the question had stood a moment, and a held key is one press
  const guard = pressGuard();
  let since = null;
  const sends = (e) => e.target === $('t-tap') && $('tool-row').dataset.ask === 'yes';
  for (const type of ['keydown', 'pointerdown']) $('tool-row').addEventListener?.(type, (e) => guard.down(e), true);
  $('tool-row').addEventListener?.('click', (e) => { if (sends(e) && !guard.counts(since)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  // the line of the touches is the quiet one, and so is the question over its answer
  function dress() {
    const text = lens.textContent;
    // where a tap stops something (a build, a ringing timer), the button says so: nobody has to speak to stop it
    // "Send what your app holds?" (sight.js): the two buttons are Send and Don't, and nothing else
    const ask = $('tool-row').dataset.tool === 'sight' && /(?:Tap: send|轻点：发送|輕點：傳送)/m.test(text);
    const tap = $('t-tap'), does = /(?:Tap: stop|轻点：停止|輕點：停止)(?:\s|$)/m.test(text) ? 'Stop' : 'Tap', label = ask ? 'Send' : does;
    if (tap.dataset.says !== label) { tap.dataset.says = label; tap.textContent = t(label); }
    const not = $('t-close'), says = ask ? "Don't" : 'Double tap';
    if (not.dataset.says !== says) { not.dataset.says = says; not.textContent = t(says); }
    for (const id of ['t-up', 't-down']) $(id).hidden = ask;
    if (ask !== ($('tool-row').dataset.ask === 'yes')) { since = ask ? performance.now() : null; if (ask) $('tool-row').dataset.ask = 'yes'; else delete $('tool-row').dataset.ask; }
    if (ask && document.activeElement === tap) middle.focus({ preventScroll: true });
    if (!lens.firstElementChild && lens.className !== 'sr-only' && $('tool-row').hidden) {
      const [, asked = '', gap = '', rest] = /^(?:Q: ([^\n]+)(\n\n))?([^]*)$/.exec(text), [, said, touch = ''] = /^([^]*?)((?:\n(?:Tap to |轻点|輕點)[^\n]*)?)$/.exec(rest);
      const part = (name, words, hidden = false) => { const el = document.createElement('span'); el.className = name; el.textContent = words; el.hidden = hidden; return el; };
      if (asked || (touch && said)) lens.replaceChildren(...(asked ? [part('', 'Q: ', true), part('asked', asked), part('', gap, true)] : []), said, ...(touch ? [part('touches', touch)] : []));
      if (!asked || lens.dataset.asked !== asked) { lens.scrollTop = 0; lens.dataset.asked = asked; }                    // another answer starts at its top
      const from = asked ? Number(lens.dataset.from) || 0 : 0;                 // "Tell me more": to the part that has come
      if (from && from !== newest && lens.firstElementChild) {
        const place = document.createRange(), node = [...lens.childNodes].find((n) => n.nodeType === 3), at = from - 5 - asked.length;
        if (at <= node.length) { place.setStart(node, at); lens.scrollTop += place.getBoundingClientRect().top - lens.getBoundingClientRect().top - 8; }
      }
      newest = from;
    }
    if (lens.className !== 'sr-only' && lens.scrollHeight > lens.clientHeight + 1) lens.tabIndex = 0; else if (document.activeElement !== lens) lens.removeAttribute('tabindex');   // the keyboard can scroll it
  }
  // nothing while all is well. It opens by itself when something is not ready, and closes again after that. What the
  // display already says, all of it in view, is not said a second time
  let opened = false, not = false;
  function checks() {
    const all = [...$('checks').children], above = lens.className !== 'sr-only' && !(lens.scrollHeight > lens.clientHeight + 1) ? lens.textContent.replace(/\s+/g, ' ') : '';
    for (const el of all) el.hidden = el.className === 'bad' && above.includes(el.textContent.replace(/^(?:Model|Hearing|模型|语音识别)[:：]\s*/, ''));
    const bad = all.some((el) => el.className === 'bad' && !el.hidden), name = bad ? 'What is not ready' : 'What is running';
    const none = all.every((el) => el.className === 'ok' || el.hidden);
    if (none && $('running').contains(document.activeElement)) middle.focus({ preventScroll: true });   // the keyboard is not left on nothing
    $('running').hidden = none;
    if ($('running').dataset.says !== name) { $('running').dataset.says = name; $('running-head').textContent = t(name); }
    if (bad !== not) {                     // what is wrong comes first, above the sentences
      const line = $('running'), had = line.contains(document.activeElement) && document.activeElement;
      if (bad) $('rest').prepend(line); else $('lang-en').before(line);
      if (had) had.focus({ preventScroll: true });
      not = bad; if (bad) { opened = !$('running').open; $('running').open = true; } else if (opened) $('running').open = false;
    }
  }
  const watch = (el, does, what) => new MutationObserver(does).observe(el, what);
  watch(lens, () => { dress(); layout(); status(); checks(); }, { childList: true, attributes: true, attributeFilter: ['aria-busy', 'class'] });
  for (const id of ['tool-row', 'answer-row', 'talk-row', 'photo-take']) watch($(id), () => { layout(); if (id === 'tool-row') dress(); }, { attributes: true, attributeFilter: ['hidden', 'data-tool'] });
  watch($('b'), layout, { attributes: true, attributeFilter: ['data-on'] }); watch($('typed'), layout, { attributes: true, attributeFilter: ['data-for'] }); watch(low, layout, { attributes: true, attributeFilter: ['data-glasses'] });
  watch($('checks'), checks, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });

  function draw() {
    lang = pageLanguage(); t = wordsIn(lang, ZH, FORMS);
    document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang;
    for (const id of PARTS) inPlace($(id), t);
    for (const id of ['running', 'tool-ask', 't-tap', 't-close']) $(id).dataset.says = '';
    $('lang-en').hidden = lang === 'en'; $('lang-zh').hidden = lang !== 'en';
    checks(); dress(); layout(); status(); dispatchEvent(new Event('page-language'));
  }
  // what the page's script writes later is put in Chinese as it comes
  const later = new MutationObserver((seen) => {
    if (lang === 'en') return;
    for (const m of seen) for (const n of m.type === 'attributes' ? [] : m.addedNodes.length ? m.addedNodes : [m.target]) {
      if (n.nodeType === 3) inPlace(n, t);
    }
    inPlace($('q'), t);
  });
  for (const id of PARTS) later.observe($(id), { childList: true, subtree: true, attributes: true, attributeFilter: ['placeholder', 'aria-label'] });
  watch($('st'), status, { childList: true });
  watch($('say'), () => { const said = $('say').textContent, mine = lang === 'en' ? said : readOut(said, $('st').textContent, t); if (mine !== said) $('say').textContent = mine; }, { childList: true });
  $('lang-en').onclick = () => { keepLanguage('en'); draw(); $('lang-zh').focus({ preventScroll: true }); };
  $('lang-zh').onclick = () => { keepLanguage('zh'); draw(); $('lang-en').focus({ preventScroll: true }); };
  // the keyboard of the phone covers the page on some phones instead of making it smaller: then the page does that itself
  const seen = globalThis.visualViewport;
  seen?.addEventListener('resize', () => {
    const covered = seen.scale < 1.05 && innerHeight - seen.height > 80;
    page.style.height = covered ? `${seen.height}px` : ''; if (covered) scrollTo(0, 0);
  });
  if (globalThis.ResizeObserver) { new ResizeObserver(() => page.style.setProperty('--low', `${low.offsetHeight}px`)).observe(low); new ResizeObserver(() => { dress(); checks(); }).observe(lens); }
  draw(); if (lang !== 'en' && lens.textContent === 'Starting...') lens.textContent = t('Starting...');
}
if (globalThis.document?.getElementById?.('lang-zh')) start();
