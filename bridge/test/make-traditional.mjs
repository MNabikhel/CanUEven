// Writes glasses/traditional.js: the Traditional characters for the Chinese words of the screens, so that a
// browser needs no converter. Run it after a change to those words: node test/make-traditional.mjs
import fs from 'node:fs';
import * as OpenCC from 'opencc-js';
import { fileURLToPath, pathToFileURL } from 'node:url';

const at = (file) => fileURLToPath(new URL(`../${file}`, import.meta.url));
export const convert = OpenCC.Converter({ from: 'cn', to: 'tw' });
/** What the converter gets wrong for Traditional readers, or writes in the mainland's words: put right last, in this order, so a
 *  longer entry stands before the shorter one inside it. For the words of the screens only, never for an answer or a person's own
 *  notes. The words are Taiwan's. 文件 is changed only where it can only be a computer file: it is also a document. */
const TAIWAN = [
  ['臺', '台'], ['賬', '帳'], ['版本里', '版本裡'], ['Studio 里', 'Studio 裡'], ['加里面', '加裡面'], ['喂寶', '餵寶'], ['“', '「'], ['”', '」'],
  ['它的文件', '它的檔案'], ['某個文件', '某個檔案'], ['事的文件', '事的檔案'], ['卡片的文件', '卡片的檔案'], ['詞語的文件', '詞語的檔案'], ['演講的文件', '演講的檔案'], ['小文件', '小檔案'], ['普通文件', '普通檔案'], ['兩個文件', '兩個檔案'], ['版本的文件', '版本的檔案'], ['文件夾', '資料夾'], ['文件名', '檔名'], ['設置文件', '設定檔'], ['啟動文件', '啟動檔'], ['日誌文件', '記錄檔'], ['下載的文件', '下載的檔案'], ['下載裡的文件', '下載裡的檔案'], ['保存連接的文件', '儲存連接的檔案'],
  ['程序', '程式'], ['殺毒軟件', '防毒軟體'], ['軟件', '軟體'], ['寫代碼', '寫程式'], ['的代碼、', '的程式碼、'], ['和代碼', '和程式碼'], ['有代碼', '有程式碼'],
  ['移動數據', '行動網路'], ['互聯網', '網際網路'], ['局域網絡', '區域網路'], ['局域網', '區域網路'], ['本地網絡', '區域網路'], ['專用網絡', '私人網路'], ['防火牆和網絡保護', '防火牆與網路保護'], ['網絡訪問', '網路存取'], ['訪問 hugg', '存取 hugg'],
  ['網絡連接', '網路連線'], ['加密連接', '加密連線'], ['未連接', '未連線'], ['網絡', '網路'], ['數據', '資料'], ['服務器', '伺服器'], ['屏幕', '螢幕'], ['內存', '記憶體'], ['磁盤', '磁碟'], ['硬盤', '硬碟'], ['解壓縮包', '解壓縮檔'], ['壓縮包', '壓縮檔'], ['卸載', '解除安裝'], ['日曆', '行事曆'], ['俯臥撐', '伏地挺身'], ['命令行', '命令列'], ['當前', '目前'], ['獲取', '取得'],
  ['芯片', '晶片'], ['端口', '連接埠'], ['傳感器', '感測器'], ['設備', '裝置'], ['窗口', '視窗'], ['菜單', '選單'], ['字符', '字元'], ['鏈接', '連結'], ['信息', '資訊'], ['消息', '訊息'],
  ['密鑰', '金鑰'], ['令牌', '權杖'], ['登錄', '登入'], ['用戶名', '使用者名稱'], ['用戶', '使用者'], ['保存', '儲存'], ['設置', '設定'], ['加載', '載入'], ['粘貼', '貼上'], ['發送', '傳送'],
  ['添加', '新增'], ['創建', '建立'], ['查找', '搜尋'], ['搜索', '搜尋'], ['純文本', '純文字'], ['單詞', '單字'], ['語音識別', '語音辨識'], ['文檔', '文件'], ['聯繫', '聯絡'], ['撤銷', '復原'], ['重置', '重設'], ['共享', '共用'],
  ['通過', '透過'], ['透過防火牆', '通過防火牆'], ['運行', '執行'], ['合同', '合約'], ['許可條款', '授權條款'], ['許可寫明', '授權寫明'], ['鎖屏', '鎖定'], ['雲服務', '雲端服務'], ['重啟', '重新啟動'],
  ['攝像頭', '相機'], ['充值', '儲值'], ['套餐', '方案'], ['幻燈片', '投影片'], ['乒乓球', '桌球'], ['土豆', '馬鈴薯'], ['快捷方式', '捷徑'], ['個二維碼', '個 QR 碼'], ['描二維碼', '描 QR 碼'], ['次二維碼', '次 QR 碼'], ['的二維碼', '的 QR 碼'], ['把二維碼', '把 QR 碼'], ['起二維碼', '起 QR 碼'], ['有二維碼', '有 QR 碼'], ['示二維碼', '示 QR 碼'], ['到二維碼', '到 QR 碼'], ['二維碼', 'QR 碼'],
  ['示例', '範例'], ['後台', '背景'], ['記事功能', '筆記功能'], ['你的記事', '你的筆記'], ['開啟記事', '開啟筆記'], ['全部記事', '全部筆記'], ['儲存記事', '儲存筆記'], ['條記事', '條筆記'], ['（記事', '（筆記'], ['地址', '網址'], ['銀行卡', '金融卡'], ['每屏', '每個畫面'], ['普通話', '國語'], ['計劃', '計畫'],
  ['你的文件', '你的檔案'], ['應用的文件', '應用的檔案'], ['應用的一個文件', '應用的一個檔案'], ['應用的某個文件', '應用的某個檔案'], ['開關的文件', '開關的檔案'],
  ['隱私與安全性', '隱私權與安全性'], ['安全中心', '安全性'], ['聚焦', 'Spotlight'], ['廢紙簍', '垃圾桶'], ['終端機', '終端'], ['終端', '終端機'], ['實用工具', '工具程式'],
];
/** What glasses/traditional.js makes of a Simplified text of the screens. */
export const screenConvert = (text) => TAIWAN.reduce((x, [a, b]) => x.split(a).join(b), convert(text));
/** Every Simplified text that glasses/traditional.js has to be right for. */
export async function simplifiedTexts() {
  const { WORDS: CHAT } = await import('../panel/chat-words.js');
  const { ZH, FORMS } = await import('../panel/words.js'), phone = await import('../glasses/phone.js'), rest = await import('../panel/screens.js'), window = await import('../app/say.mjs');
  const apps = fs.readdirSync(at('glassapps/included')).map((id) => JSON.parse(fs.readFileSync(at(`glassapps/included/${id}/about.json`), 'utf8')).zh).filter(Boolean);
  // and what the apps' sample pictures say (sample.json)
  const said = (v) => (typeof v === 'string' ? (/[\u3400-\u9fff]/.test(v) ? [v] : []) : v && typeof v === 'object' ? Object.values(v).flatMap(said) : []);
  const pictures = fs.readdirSync(at('glassapps/included')).flatMap((id) => said(JSON.parse(fs.readFileSync(at(`glassapps/included/${id}/sample.json`), 'utf8')).zh));
  return [...[ZH, FORMS, phone.ZH, phone.FORMS, rest.ZH, rest.FORMS, rest.HEARD, rest.MENU, window.ZH, CHAT.zh].flatMap((l) => Object.values(l)), ...apps.flatMap((a) => [a.name, a.about]), ...pictures];
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = at('glasses/traditional.js');
  const write = (from, to, words) => fs.writeFileSync(file, `// Written by test/make-traditional.mjs: the Traditional characters for the words of the screens. Not by hand.\nconst FROM = '${from}';\nconst TO = '${to}';\nconst WORDS = ${JSON.stringify(words)};   // where one character has two forms\nexport const TAIWAN = ${JSON.stringify(TAIWAN)};   // words Taiwan has its own for\nconst MAP = new Map([...FROM].map((c, i) => [c, [...TO][i]]));\nexport const traditional = (text) => WORDS.reduce((t, [a, b]) => (t.includes(a) ? t.split(a).join(b) : t), [...String(text)].map((c) => MAP.get(c) ?? c).join(''));\n`);
  if (!fs.existsSync(file)) write('', '', []);
  const texts = await simplifiedTexts(), chars = new Map();
  for (const t of texts) { const a = [...t], b = [...convert(t)]; if (a.length === b.length) a.forEach((c, i) => { const n = chars.get(c) ?? new Map(); n.set(b[i], (n.get(b[i]) ?? 0) + 1); chars.set(c, n); }); }
  const best = new Map([...chars].map(([c, n]) => [c, [...n].sort((x, y) => y[1] - x[1])[0][0]]).filter(([c, d]) => c !== d));
  const words = [], now = (t) => words.reduce((x, [a, b]) => x.split(a).join(b), [...t].map((c) => best.get(c) ?? c).join(''));
  for (const t of texts) {
    const want = [...convert(t)];
    for (let turn = 0; turn < 9; turn++) { const have = [...now(t)], i = have.findIndex((c, k) => c !== want[k]); if (i < 0 || have.length !== want.length) break; const from = Math.max(0, i - 1); words.push([have.slice(from, from + 3).join(''), want.slice(from, from + 3).join('')]); }
    if (now(t) !== want.join('')) console.log('not the same:', t, now(t), want.join(''));
  }
  write([...best.keys()].join(''), [...best.values()].join(''), [...words, ...TAIWAN]);
  console.log(best.size, 'characters,', words.length, 'words');
}
