// Written by test/make-traditional.mjs: the Traditional characters for the words of the screens. Not by hand.
const FROM = '说么问随计时单测验开应尽这台电脑设语试触轻点话发动里镜写个两关闭内离为对帮数卧撑页制现没运还启务从历办请连带来经游戏适会画图键盘过换别见后诉间继续钟题样选择载队虚构据处错给决吗删着复让节费损坏无读变销须击锁网约码编绝邮笔记称账户简强钥贴显创价钱荐输愿结钮装确认检双并云边调长络余额该订阅项机听张松况绪扫维浏览麦风拟权录远丢弃断联于转叠谁声专树种进周刚系习惯圆环喂宝药浇头议领谈几术忆满诺顿饭轮战们划横条医较暂乐东伦陈馆阵闲预学鸡鲸鱼报税';
const TO = '說麼問隨計時單測驗開應儘這臺電腦設語試觸輕點話發動裡鏡寫個兩關閉內離為對幫數臥撐頁製現沒運還啟務從曆辦請連帶來經遊戲適會畫圖鍵盤過換別見後訴間繼續鐘題樣選擇載隊虛構據處錯給決嗎刪著復讓節費損壞無讀變銷須擊鎖網約碼編絕郵筆記稱賬戶簡強鑰貼顯創價錢薦輸願結鈕裝確認檢雙並雲邊調長絡餘額該訂閱項機聽張鬆況緒掃維瀏覽麥風擬權錄遠丟棄斷聯於轉疊誰聲專樹種進週剛繫習慣圓環餵寶藥澆頭議領談幾術憶滿諾頓飯輪戰們劃橫條醫較暫樂東倫陳館陣閒預學雞鯨魚報稅';
const WORDS = [["會注明","會註明"],["次餵寶","次喂寶"]];   // where one character has two forms
const MAP = new Map([...FROM].map((c, i) => [c, [...TO][i]]));
export const traditional = (text) => WORDS.reduce((t, [a, b]) => t.split(a).join(b), [...String(text)].map((c) => MAP.get(c) ?? c).join(''));
