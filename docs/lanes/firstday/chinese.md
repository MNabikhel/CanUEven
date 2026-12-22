# chinese: UNFINISHED (stopped halfway by the coordinator)

Marks: RUN = started here; SEEN = text taken from the real page in Chromium (screenshots saved, not yet looked at); READ = code or README only; SUPPOSED.

## 1. The numbers
Not counted. No answer was reached: neither a) nor b).

## 2. What is in Chinese
| Text of the first day | State | How known |
|---|---|---|
| README.md | English only. One line holds any Chinese (the button name 中文, line 697). No way in for this person | READ |
| Start window, Linux, LANG=zh_CN.UTF-8 | English only, all of it | RUN |
| windows-start.bat, mac-start.command | English only | READ |
| Computer: Home, What to say, Try it, Apps, My things, Connectors, Settings; browser zh-CN, 1366x768, no LM Studio | Chinese without pressing anything. Left in Latin: product and button names (Scan QR, Even Hub, Click, API) and names of Google's own buttons, explained in Chinese | SEEN |
| Home and Settings, zh-TW | Traditional, by itself | SEEN |
| Phone page, zh-CN and zh-TW, 390x844 | Chinese / Traditional, by itself | SEEN |
| Glasses, first words | follow the phone's language (app.html:367); then the page's language when both languages are listened for (app.html:1339) | READ |
| Speech model could not be downloaded | Chinese exists (panel/settings-words.js:126-134); the start window's is English (lib.mjs:219-227) | READ |
| LM Studio's site and program | not checked | - |

What the program knows: the pages use the browser's language list (glasses/language.js, pageLanguage) by default. The start window ignores the system language (RUN). README 471-474: it listens for English or Mandarin and writes Simplified unless Traditional is chosen in Settings.

## 3. Doubts so far, worst first
1. README.md, all | cannot read how to begin | READ | stops, unless the browser translates it | a short Chinese part at the top (words below).
2. Start window | English lines; does not know that it must stay open or that a download is normal | RUN on Linux, READ for Windows and Mac | slows; stops when something fails | choose Chinese from the system language.
3. Speech model comes from huggingface.co | generally blocked in mainland China (general knowledge, not tested) | spoken questions, so the glasses, would then not work; typed ones still do, says the Chinese message | stops b) | say it before the download. No way round proposed.
4. A zh-TW person gets Traditional screens but, by README 474, Simplified answers | READ, not run | small | take the first value of "Write Chinese in" from the browser.
5. README 204 says to pick Qwen for Mandarin, while Home offers Gemma 4 (README 200) | READ | whether Home says so in Chinese: not checked | slows.
6. panel.html keeps `<html lang="en">` with Chinese on it (SEEN: "en"; the phone page changes to zh-Hans). The browser may offer to translate it (SUPPOSED) | small | set it as the phone page does.

## 4. Chinese in the Windows console (from general knowledge, not run)
- The .bat holds plain English letters now, so code page 936 shows it correctly.
- Chinese saved as UTF-8 in the .bat would be garbled under 936, and cmd may misread lines. `chcp 65001` before them is the usual cure; to be tried on a real PC.
- Node.js writes to a console in Unicode whatever the code page. Chinese is therefore safest in fetch-parts.mjs, launch.mjs, print.mjs and start.mjs; the .bat's few lines before Node.js exists can stay English.

## 5. Smallest set to put in Chinese (proposed; no native speaker has read it)
README, top:
- 中文说明：CanUEven 让 Even G2 眼镜用你自己电脑上的 AI 回答问题。
- 1. 下载 ZIP，右键点它，选“全部解压缩”。（Mac：双击 ZIP。）
- 2. 双击 windows-start.bat（Mac：mac-start.command）。第一次要下载一些文件，需要几分钟。
- 3. 浏览器会打开中文页面，照着上面的步骤做。启动窗口不要关。
- 语音识别模型要从 huggingface.co 下载。如果你的网络打不开这个网站，就不能用语音提问，但仍然可以打字提问。

Start window:
- Checking what is already on this computer... = 正在检查电脑上已有的内容……
- App parts: not here yet, downloading them = 应用组件：还没有，正在下载（只需一次，可能要几分钟）……
- App parts: downloaded. = 应用组件：已下载。
- LM Studio was not found on this computer... = 这台电脑上没有找到 LM Studio。请在打开的页面里选择由谁来回答。
- CanUEven is running. Its screen opens in your web browser. = CanUEven 已启动，页面会在浏览器里打开。
- Leave this window open: closing it stops CanUEven. = 请不要关闭这个窗口，关闭后 CanUEven 就会停止。
- No screen? Copy this address into a browser on this computer: = 没有看到页面？把这个地址复制到这台电脑的浏览器里：
- Keep that address to yourself: it holds the key to CanUEven. = 不要把这个地址给别人，里面有 CanUEven 的密钥。
- Speech-to-text: ready. = 语音识别：已就绪。
- huggingface.co could not be reached = 连不上 huggingface.co，语音识别模型没有下载。打字提问仍然可以用。

## 6. Faults
None confirmed.

## 7. Not reached
Looking at the screenshots; a Chinese question and answer under Try it; Home with LM Studio there; the glasses in the simulator; Mandarin speech; a refused speech download on screen; whether huggingface.co, nodejs.org, npm, GitHub or lmstudio.ai open in mainland China; the counts; a second screen size; Windows and Mac.

Left in p/chinese: shots/ (pictures and page texts), shoot.cjs, start1.log. The copy of the install was deleted.
