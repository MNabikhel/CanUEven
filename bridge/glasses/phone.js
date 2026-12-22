// The phone page in Chinese, and the choice between the two languages. The page's own script writes English and
// reads some of it back, so its status line stays as it is, out of sight, and its Chinese stands beside it. What
// the glasses show is not touched: that is in the language of the question.
import { wordsIn, pageLanguage, keepLanguage, inPlace } from './language.js';
import { ZH as PRIVACY } from './privacy.js';

const NO_COMPUTER = "Can't reach the computer. Is the app running there, is it awake, and is the phone on the same Wi-Fi?";
const withNames = ([en]) => en.includes('{'), goes = Object.entries(PRIVACY);
export const ZH = {
  ...Object.fromEntries(goes.filter((e) => !withNames(e))), 'Cloud model in use.': '正在使用云端模型。', 'Model on the internet.': '模型在互联网上。',
  'What the glasses show:': '眼镜上显示的内容：', 'The answer appears here, as it would on the glasses:': '答案会显示在这里，和眼镜上一样：',
  'CanUEven (cloud AI)': 'CanUEven（云端 AI）', 'CanUEven (local AI)': 'CanUEven（本地 AI）', 'CanUEven (local AI with Work IQ)': 'CanUEven（本地 AI 加 Work IQ）',
  // the way on from the phone's camera to the Even app
  'This phone reaches your computer. Now the glasses:': '这部手机能连上你的电脑。接下来是眼镜：', 'Sign in once at': '先在 ', 'with your Even account.': ' 用你的 Even 账号登录一次。',
  'Close the Even app fully and open it again.': '完全关闭 Even 应用，再重新打开。', 'In the Even app: Even Hub, Scan QR. Scan the same code.': '在 Even 应用里：打开 Even Hub，轻点 Scan QR，扫描同一个二维码。', 'Then close this page.': '然后关闭这个页面。',
  // the buttons
  More: '更多', Shorter: '短一点', 'Explain simply': '说简单点', 'In Mandarin': '用中文说', 'In English': '用英文说', "That's not what I said": '我说的不是这个', 'New conversation': '新对话',
  'The answer': '答案', 'The tool on the glasses': '眼镜上的工具', 'Language of this page': '这个页面的语言',
  'Swipe up': '上滑', Tap: '轻点', 'Swipe down': '下滑', 'Double tap': '点两下',
  'Talk (tap again to send)': '说话（再轻点一下发送）', 'Listening. Tap to send': '正在听。轻点发送', Stop: '停止',
  'Type what you would say': '输入你想说的话', 'Say it': '发送', 'Pictures work only with LM Studio on your computer.': '只有用你电脑上的 LM Studio 时才能看图片。',
  'Type a question': '输入问题', 'Your question': '你的问题', Ask: '提问',
  'Take or choose a picture': '拍照或选图片', 'Another picture': '换一张图片', 'Forget this picture': '不再用这张图片', 'The picture your questions are about': '你正在问的图片',
  // the touchpad
  "On the glasses' touchpad": '眼镜的触控板', 'Talk. Tap again to send.': '说话。再轻点一下发送。', Hold: '按住', 'Talk while you hold. Let go to send.': '按住说话，松开发送。',
  Swipe: '滑动', 'Turn the page of an answer. On its last page: hear more. Move in a list or a quiz.': '翻页。在最后一页：听更多。在列表或测验里移动。',
  'Move: the pages of an answer, a list, a quiz. On the last page, down tells you more. On the first screen, down opens what is running, or your apps. "Up" and "Down" on the glasses mean a swipe that way.': '移动：翻看回答、列表和测验。在回答的最后一页，下滑会说得更多。在首页，下滑打开正在运行的内容，或者你的应用。眼镜上写的“上滑”和“下滑”，就是往那个方向滑。',
  'Tap, then hold': '轻点，再按住', 'The menu: make the answer shorter, simpler or Mandarin.': '菜单：让答案短一点、简单一点，或者用中文。', 'Close what is open, or leave the app.': '关闭打开的内容，或退出应用。',
  // what is running
  'What is running': '运行情况', 'Model: checking...': '模型：正在检查……', 'Hearing: checking...': '语音识别：正在检查……', 'Glasses: checking...': '眼镜：正在检查……',
  'Hearing: ready': '语音识别：已就绪', 'Hearing: unknown': '语音识别：状态未知', 'Glasses: connected': '眼镜：已连接',
  'Glasses: the Even app is open, but the glasses did not take the page. Check in the Even app that the glasses are connected, then scan the code again.': '眼镜：Even 应用开着，但眼镜没有显示这个页面。请在 Even 应用里确认眼镜已连接，再扫一次二维码。',
  'Glasses: not connected. This is an ordinary browser, which is fine for a test. For the glasses, scan the QR code that the app on the computer shows, with the Even app.': '眼镜：未连接。这是普通浏览器，用来试一试没问题。要用眼镜，请用 Even 应用扫描电脑上显示的二维码。',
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
  'Wait a moment, then try again.': '请稍等，然后再试。', 'The microphone is on. Tap "Listening. Tap to send" or the glasses to send what you said first, then ask your typed question.': '麦克风开着。请先点“正在听。轻点发送”按钮，或轻点眼镜，把说的话发出去，再提交输入的问题。',
  'The microphone is starting. Wait until the button says Listening, speak, then tap it to send; ask your typed question after that.': '麦克风正在打开。等按钮显示“正在听”后再说话，轻点发送，然后再提交输入的问题。',
  'Finish the sentence, then press Ask.': '把这句话写完，再按“提问”。', 'Put your question right, then press Ask.': '请改好问题，再按“提问”。', 'Recording stopped. Tap to talk.': '录音已停止。轻点说话。', 'Recording stopped. Nothing was sent.': '录音已停止，什么也没有发送。',
  'The glasses are out of reach, so the recording was stopped and thrown away.': '眼镜离得太远，录音已停止并丢弃。', 'The glasses were taken off, so the recording was stopped and thrown away.': '眼镜已摘下，录音已停止并丢弃。',
  // what can be wrong
  [NO_COMPUTER]: '连不上电脑。CanUEven 在电脑上开着吗？电脑没有睡眠吧？手机连的是同一个 Wi-Fi 吗？', "Can't reach the computer.": '连不上电脑。', "This code is old. Scan the one on CanUEven's Home screen.": '这个二维码已失效。请扫描电脑上 CanUEven“主页”里的二维码。',
  'The computer took too long to answer. It may still be loading the model.': '电脑太久没有回答。它可能还在载入模型。', 'The connection to the computer was lost. Try again.': '和电脑的连接断开了。请再试一次。',
  'Work IQ is on, and this connection is not encrypted. In CanUEven on the computer, open Home and scan the code again.': 'Work IQ 开着，但这个连接没有加密。请在电脑上的 CanUEven 里打开“主页”，再扫一次二维码。',
  'No AI is chosen yet. Open Home and choose where the answers come from.': '还没有选择 AI。请打开“主页”，选择由谁来回答。',
  'That is too much for the model to read at once. Ask something shorter, or give the model a longer context length in LM Studio.': '内容太长，模型一次读不完。请问得短一点，或者在 LM Studio 里调大模型的上下文长度。',
  'Claude declined to answer that.': 'Claude 拒绝回答这个问题。', 'Claude declined to do that. The answer stays as it was.': 'Claude 拒绝这样改。原来的回答没有变。',
  "LM Studio's server isn't answering on the computer. Press Start LM Studio's server on CanUEven's Home screen, or open LM Studio and switch the server on in its Developer tab.": '电脑上的 LM Studio 服务器没有回应。请在 CanUEven 的“主页”里按“启动 LM Studio 的服务器”，或者打开 LM Studio，在“开发者”（Developer）页里打开服务器。',
  // what a model or a cloud service can fail with
  'The model wrote no answer this time. Try again.': '模型这次没有给出回答，请再试一次。', 'Anthropic is busy right now. Try again in a minute.': 'Anthropic 现在很忙，请过一分钟再试。',
  "Can't reach Anthropic. Check this PC's internet connection.": '连不上 Anthropic。请检查这台电脑的网络。', 'The model server lists no chat model. Load one in LM Studio.': '没有可用的对话模型。请在 LM Studio 里载入一个。',
};
/** Lines that come with something in them already. */
export const FORMS = {
  ...Object.fromEntries(goes.filter(withNames)),
  'That is too much for {c} to read at once. Ask something shorter.': '内容太长，{c} 一次读不完。请问得短一点。',
  'The {c} account is out of credit. Add credit at {d}, or choose LM Studio in Settings.': '{c} 账户余额不足。请到 {d} 充值，或在“设置”里改选 LM Studio。',
  'LM Studio no longer has the model chosen in Settings ({m}). Choose another one in Settings.': 'LM Studio 里已经没有“设置”中选的模型了（{m}）。请在“设置”里另选一个。',
  'Model: {m} (cloud: {c})': '模型：{m}（云端：{c}）', 'Model: {m}': '模型：{m}', 'Hearing: {m}': '语音识别：{m}', 'Not ready: {why}': '还没有就绪：{why}', 'Something went wrong on the computer ({n}). Try again.': '电脑出错了（{n}）。请再试一次。',
};

/** The parts of the page whose words are the page's own. Not the lens, what is typed, or the examples (look.js). */
const PARTS = ['next', 'title', 'hint', 'cloud', 'answer-row', 'tool-row', 'talk-row', 'q', 's', 'photo-row', 'photo-small', 'touch', 'running', 'langs'];
function start() {
  const $ = (id) => document.getElementById(id), shown = document.createElement('p');
  let t = (text) => text, lang = 'en';
  shown.id = 'st-zh'; shown.hidden = true; $('st').after(shown);
  const status = () => { const zh = lang !== 'en'; $('st').hidden = zh; shown.hidden = !zh; if (zh) shown.textContent = t($('st').textContent); };
  function draw() {
    lang = pageLanguage(); t = wordsIn(lang, ZH, FORMS);
    document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang;
    for (const id of PARTS) inPlace($(id), t);
    $('lang-en').setAttribute('aria-pressed', String(lang === 'en')); $('lang-zh').setAttribute('aria-pressed', String(lang !== 'en'));
    status(); dispatchEvent(new Event('page-language'));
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
  new MutationObserver(status).observe($('st'), { childList: true });
  new MutationObserver(() => { if (lang !== 'en' && Object.hasOwn(ZH, $('say').textContent)) $('say').textContent = t($('say').textContent); }).observe($('say'), { childList: true });
  $('lang-en').onclick = () => { keepLanguage('en'); draw(); };
  $('lang-zh').onclick = () => { keepLanguage('zh'); draw(); };
  draw();
}
if (globalThis.document?.getElementById('lang-zh')) start();
