// The Traditional Chinese that the converter alone gets wrong is put right on the screens (glasses/traditional.js; the answers are
// checked in server.test.mjs), and the Taiwan word for a calendar is understood.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { traditional } from '../glasses/traditional.js';
import { calendarRequest } from '../features/connect.mjs';
import { Converter } from 'opencc-js';
import { convert } from '../features/taiwan.mjs';

test('the screens say it as Traditional readers write it', () => {
  for (const [from, to] of [
    ['这台电脑上的账号', '這台電腦上的帳號'],
    ['新版本里没有', '新版本裡沒有'],
    ['请添加里面的文件', '請新增裡面的文件'],
    ['“{n}”做好了', '「{n}」做好了'],
    ['文件夹里的程序和设置文件', '資料夾裡的程式和設定檔'],
    ['在我的文件里', '在我的文件裡'],
    ['扫描这个二维码', '掃描這個 QR 碼'],
    ['通过网络发送，允许应用通过防火墙', '透過網路傳送，允許應用通過防火牆'],
    ['阿里巴巴', '阿里巴巴'],
  ]) assert.equal(traditional(from), to, from);
});

test('a calendar is found by the word Taiwan has for it', () => {
  for (const [taiwan, plain] of [['我明天行事曆上有什麼', '我明天日历上有什么'], ['我明天行事历上有什么', '我明天日历上有什么']]) {
    assert.ok(calendarRequest(plain)); assert.deepEqual(calendarRequest(taiwan), calendarRequest(plain), taiwan);
  }
});

test("Taiwan's words for an example, a web address, a bank card and a plan", () => {
  for (const [from, to] of [['示例', '範例'], ['这个地址', '這個網址'], ['银行卡号', '金融卡號'], ['每屏', '每個畫面'], ['只听普通话', '只聽國語'], ['两小时计划', '兩小時計畫'], ['看不到你的文件', '看不到你的檔案']]) assert.equal(traditional(from), to, from);
});

// Each start of CanUEven asks this for 20,992 single characters (chat/understand.mjs). Looking first whether a word is there at
// all made that 0.6 s into 0.04 s; it may change no result.
test('looking first whether a word is there changes no result, for any character or any text of ours', async () => {
  const file = new URL('../glasses/traditional.js', import.meta.url), now = fs.readFileSync(file, 'utf8');
  const parts = now.split('(t.includes(a) ? t.split(a).join(b) : t)');
  assert.equal(parts.length, 2, 'glasses/traditional.js looks first whether a word is there (written by test/make-traditional.mjs)');
  const { traditional: plain } = await import(`data:text/javascript;charset=utf-8,${encodeURIComponent(parts.join('t.split(a).join(b)'))}`);
  const different = [], same = (text) => { if (traditional(text) !== plain(text)) different.push(text); };
  for (let code = 0x3000; code <= 0x9fff; code++) same(String.fromCharCode(code));
  let lines = 0;
  const { simplifiedTexts } = await import('./make-traditional.mjs');
  for (const text of [...await simplifiedTexts(), ...['../app.html', '../lib.mjs', '../chat/help.md', '../panel/words.js', '../panel/screens.js', '../panel/settings-words.js', '../../README.zh-CN.md']
    .flatMap((f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8').split('\n'))]) { same(text); lines++; }
  assert.ok(lines > 4000, `only ${lines} texts were compared`);
  assert.deepEqual(different, []);
});

// Making the converter takes a quarter of a second, so the answers, the chat and our own sentences share one (features/taiwan.mjs).
test('the converter that is shared writes what one of its own would', async () => {
  const own = Converter({ from: 'cn', to: 'tw' }), { simplifiedTexts } = await import('./make-traditional.mjs'), texts = [...await simplifiedTexts(), '', 'Only English.', '头发发出，后面的皇后', '台湾的软件里面'];
  assert.ok(texts.length > 1000);
  assert.deepEqual(texts.filter((text) => convert(text) !== own(text)), []);
});
