// The start window's words in the computer's language: English, or Chinese in either writing. What a first day
// shows, and the words of the app's own window: the starting screen and the two questions (app/main.cjs). A sentence with no Chinese here stays English. {0}, {1}: what is put in (an address, say).
import { traditional } from '../glasses/traditional.js';

export const ZH = {
  "LM Studio's server isn't running. Asking LM Studio to start it...": 'LM Studio 的服务器还没有运行，正在请 LM Studio 启动它……',
  'LM Studio is not in its usual folder, so it starts without its window. To see its window, open LM Studio yourself before CanUEven.': 'LM Studio 不在它通常的文件夹里，所以启动时没有窗口。想看到窗口，请在打开 CanUEven 之前自己先打开 LM Studio。',
  'LM Studio was already running, so CanUEven did not open it. If you do not see its window: press Ctrl+Shift+Esc, choose LM Studio, press "End task", then press "Start LM Studio\'s server" on CanUEven\'s Home screen.': 'LM Studio 已经在运行，所以 CanUEven 没有再打开它。如果看不到它的窗口：按 Ctrl+Shift+Esc，选择 LM Studio，按“结束任务”，然后在 CanUEven 的主页按“启动 LM Studio 的服务器”。',
  'LM Studio was already running, so CanUEven did not open it. If you do not see its window: quit LM Studio, then press "Start LM Studio\'s server" on CanUEven\'s Home screen.': 'LM Studio 已经在运行，所以 CanUEven 没有再打开它。如果看不到它的窗口：请退出 LM Studio，然后在 CanUEven 的主页按“启动 LM Studio 的服务器”。',
  'Opening LM Studio. You can minimise its window. If you close it, the answers can stop.': '正在打开 LM Studio。它的窗口可以最小化；如果关闭，可能就没有回答了。',
  'LM Studio is installed but has not been opened yet. The app screen says what to do.': 'LM Studio 已经安装，但还没有打开过。页面上写着该怎么做。',
  'LM Studio was not found on this computer. The app screen shows the ways to get answers.': '这台电脑上没有找到 LM Studio。请在打开的页面里选择由谁来回答。',
  'Starting CanUEven...': '正在启动 CanUEven……',
  'CanUEven is running. Its screen opens in your web browser.': 'CanUEven 已启动，页面会在浏览器里打开。',
  'One part is still coming: the speech model (about {0} MB). You can already set up the rest.': '还有一部分正在下载：语音模型（约 {0} MB）。别的现在就可以先设置。',
  'Speech-to-text: NOT READY. {0}': '语音识别：还不能用。{0}',
  'Nothing has arrived from {0} for a minute. CanUEven waits a few minutes more, and says here what comes of it.': '一分钟没有收到 {0} 发来的任何内容。CanUEven 会再等几分钟，结果会写在这里。',
  'CanUEven is looking among the certificates this computer trusts. On a company computer that can take some minutes.': 'CanUEven 正在这台电脑信任的证书里查找。在公司电脑上可能需要几分钟。',
  'For IT or a helper: server {0}, code {1}, Node.js {2}. Needed: huggingface.co and *.hf.co': '给 IT 或帮忙的人看：服务器 {0}，代码 {1}，Node.js {2}。需要允许：huggingface.co 和 *.hf.co',
  'The speech model is here. CanUEven is ready.': '语音模型下载好了，CanUEven 可以用了。',
  'Leave this window open: closing it stops CanUEven.': '请不要关闭这个窗口，关闭后 CanUEven 就会停止。',
  'Next time: open the folder {0} and double-click {1}.': '下次启动：打开文件夹 {0}，双击 {1}。',
  'Next time: open the folder {0} and start {1}.': '下次启动：打开文件夹 {0}，启动 {1}。',
  'No screen? Copy this address into a browser on this computer:': '没有看到页面？把这个地址复制到这台电脑的浏览器里：',
  'Keep that address to yourself: it holds the key to CanUEven.': '不要把这个地址给别人，里面有 CanUEven 的密钥。',
  'Windows may now ask whether Node.js may be reached over the network. That is CanUEven, for your phone.': 'Windows 现在可能会询问是否允许通过网络访问 Node.js。这就是 CanUEven，是给你的手机用的。',
  'On a computer from work: stop here and ask IT first. On your own, allow it for Private': '如果是工作单位的电脑：请到此为止，先问 IT 部门。自己的电脑请允许用于“专用网络”。',
  'networks. If you press Cancel, everything on this computer still works.': '按了“取消”，这台电脑上的功能照样能用。',
  "LM Studio's server is running.": 'LM Studio 的服务器已经在运行。',
  'The app will notice by itself when the server is on.': '服务器打开后，CanUEven 会自己发现。',
  'Getting LM Studio to load the model. This can take a minute...': '正在让 LM Studio 载入模型，可能要一分钟……',
  'The model is loaded.': '模型已载入。',
  // the app's own window
  'Starting CanUEven': '正在启动 CanUEven',
  'Getting the model and speech-to-text ready. The first start downloads a speech model, which can take a minute.': '正在准备模型和语音识别。第一次启动要下载语音模型，可能需要一分钟。',
  'Starting': '正在启动',
  'Try again': '再试一次',
  'Quit': '退出',
  "CanUEven couldn't start": 'CanUEven 启动失败',
  'Another copy seems to be running already, perhaps in a terminal window. Close it, then try again.': '似乎已经有一个 CanUEven 在运行，可能在某个终端窗口里。请关闭它，再试一次。',
  'CanUEven stopped.': 'CanUEven 停止运行了。',
  'Keep running': '继续运行',
  'Quit CanUEven?': '要退出 CanUEven 吗？',
  'The glasses stop getting answers until you start it again.': '退出后眼镜收不到回答，直到你再次启动。',
  'Leave without saving': '不保存并离开',
  'Go back': '返回',
  'Settings has a change that is not saved.': '设置里有改动还没有保存。',
  'Go back and press Save to keep it.': '要保留改动，请返回后按“保存”。',
  'AI model: not chosen yet. Choose on the Home screen where the answers come from.': 'AI 模型：还没有选择。请在“主页”上选择由谁来回答。',
  'CanUEven is already running. If its screen does not come back by itself, copy this address into a web browser on this computer:': 'CanUEven 已经在运行。如果页面没有自己打开，请把这个地址复制到这台电脑的浏览器里：',
  'CanUEven is already running in another window. To see its screen, copy this address into a web browser on this computer:': 'CanUEven 已经在另一个窗口里运行。要打开它的页面，请把这个地址复制到这台电脑的浏览器里：',
  'The new version is installed, but the copy that is running is still the old one. Close CanUEven (its start window too), then start it again.': '新版本已经装好，但正在运行的还是旧版本。请关闭 CanUEven（启动窗口也要关闭），然后重新启动。',
  '  App parts:   ': '  应用组件：',
  'not here yet, downloading them into this folder (one time, can take a few minutes)...': '还没有，正在下载到这个文件夹里（只需一次，可能要几分钟）……',
  '{0} MB so far': '已下载 {0} MB',
  '{0} MB so far, nothing has arrived for a minute, still trying': '已下载 {0} MB，已经一分钟没有收到新内容，仍在尝试',
  'another start is fetching them. Waiting for it...': '另一个启动窗口正在下载，请稍等……',
  'downloaded.': '已下载。',
  'already here, nothing to download': '已经有了，不用下载。',
  'For IT, everything the first start needs, in one request: nodejs.org (only if the computer has no Node.js), registry.npmjs.org (the app parts), huggingface.co and *.hf.co (the speech model; the servers its files come from change, so far us.aws.cdn.hf.co and us.gcp.cdn.hf.co).': '给 IT 部门看，第一次启动需要的全部网址，可以一次申请：nodejs.org（仅当电脑上没有 Node.js 时）、registry.npmjs.org（应用组件）、huggingface.co 和 *.hf.co（语音模型；发送文件的服务器会变，目前见过 us.aws.cdn.hf.co 和 us.gcp.cdn.hf.co）。',
};

export function startLanguage(locale = Intl.DateTimeFormat().resolvedOptions().locale) {
  if (!/^zh\b/i.test(String(locale))) return 'en';
  return /Hant|-(TW|HK|MO)\b/i.test(locale) ? 'zh-Hant' : 'zh';
}
let here = null;
export function say(english, lang = (here ??= startLanguage())) {
  const zh = lang !== 'en' && ZH[english];
  return !zh ? english : lang === 'zh-Hant' ? traditional(zh) : zh;
}
