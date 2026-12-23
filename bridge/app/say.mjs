// The start window's words in the computer's language: English, or Chinese in either writing. Only what a first
// day shows. A sentence with no Chinese here stays English. {0}, {1}: what is put in (an address, say).
import { traditional } from '../glasses/traditional.js';

export const ZH = {
  "LM Studio's server isn't running. Asking LM Studio to start it...": 'LM Studio 的服务器还没有运行，正在请 LM Studio 启动它……',
  'LM Studio is installed but has not been opened yet. The app screen says what to do.': 'LM Studio 已经安装，但还没有打开过。页面上写着该怎么做。',
  'LM Studio was not found on this computer. The app screen shows the ways to get answers.': '这台电脑上没有找到 LM Studio。请在打开的页面里选择由谁来回答。',
  'Starting CanUEven...': '正在启动 CanUEven……',
  'CanUEven is running. Its screen opens in your web browser.': 'CanUEven 已启动，页面会在浏览器里打开。',
  'One part is still coming: the speech model (about {0} MB). You can already set up the rest.': '还有一部分正在下载：语音模型（约 {0} MB）。别的现在就可以先设置。',
  'The speech model is here. CanUEven is ready.': '语音模型下载好了，CanUEven 可以用了。',
  'Leave this window open: closing it stops CanUEven.': '请不要关闭这个窗口，关闭后 CanUEven 就会停止。',
  'No screen? Copy this address into a browser on this computer:': '没有看到页面？把这个地址复制到这台电脑的浏览器里：',
  'Keep that address to yourself: it holds the key to CanUEven.': '不要把这个地址给别人，里面有 CanUEven 的密钥。',
  'Windows may now ask whether Node.js may be reached over the network. That is CanUEven, for your phone.': 'Windows 现在可能会询问是否允许通过网络访问 Node.js。这就是 CanUEven，是给你的手机用的。',
  'Allow it for Private networks. On a company computer where you may not, press Cancel:': '请允许用于“专用网络”。如果是公司电脑、你没有权限，请按“取消”：',
  'everything on this computer still works.': '在这台电脑上的一切功能照常可用。',
  "LM Studio's server is running.": 'LM Studio 的服务器已经在运行。',
  'The app will notice by itself when the server is on.': '服务器打开后，应用会自己发现。',
  'Getting LM Studio to load the model. This can take a minute...': '正在让 LM Studio 载入模型，可能要一分钟……',
  'The model is loaded.': '模型已载入。',
  'AI model: not chosen yet. Choose on the Home screen where the answers come from.': 'AI 模型：还没有选择。请在“主页”上选择由谁来回答。',
  'CanUEven is already running. If its screen does not come back by itself, copy this address into a web browser on this computer:': 'CanUEven 已经在运行。如果页面没有自己打开，请把这个地址复制到这台电脑的浏览器里：',
  'CanUEven is already running in another window. To see its screen, copy this address into a web browser on this computer:': 'CanUEven 已经在另一个窗口里运行。要打开它的页面，请把这个地址复制到这台电脑的浏览器里：',
  '  App parts:   ': '  应用组件：',
  'not here yet, downloading them into this folder (one time, can take a few minutes)...': '还没有，正在下载到这个文件夹里（只需一次，可能要几分钟）……',
  'another start is fetching them. Waiting for it...': '另一个启动窗口正在下载，请稍等……',
  'downloaded.': '已下载。',
  'already here, nothing to download': '已经有了，不用下载。',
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
