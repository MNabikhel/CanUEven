// How to say it: pinyin for Mandarin, and the sounds in Latin letters for Japanese, Korean,
// Russian, Ukrainian and Greek. All of it is worked out here by rules and tables, not by a model,
// which would make some of it up. What cannot be worked out is left as it is written.
import TABLE from './pinyin-table.mjs';

let chars = null;
function pinyinOf(ch) {
  chars ??= new Map(TABLE.trim().split(/\s+/).flatMap((group) => {
    const at = [...group].findIndex((c) => /\p{Script=Han}/u.test(c)), all = [...group];
    return all.slice(at).map((c) => [c, all.slice(0, at).join('')]);
  }));
  return chars.get(ch) ?? null;
}

// Words in which a character is not read the usual way. Traditional ones only where they differ.
const WORDS = new Map(`
的 de|了 le|着 zhe|著 zhe|过 guo|過 guo|吗 ma|嗎 ma|呢 ne|吧 ba|地 de|得 de|还 hái|還 hái|都 dōu|会 huì|會 huì|谁 shéi|誰 shéi|这 zhè|這 zhè|那 nà|哪 nǎ|没 méi|沒 méi|给 gěi|給 gěi|和 hé|要 yào|只 zhǐ|長 cháng|长 cháng|好 hǎo|行 xíng|大 dà|为 wèi|為 wèi|种 zhǒng|種 zhǒng|吃 chī|喝 hē|说 shuō|說 shuō|分 fēn|少 shǎo|中 zhōng|间 jiān|間 jiān|教 jiāo|看 kàn|当 dāng|當 dāng|便 biàn|相 xiāng|更 gèng|重 zhòng|几 jǐ|幾 jǐ|差 chà|假 jià|量 liàng|空 kōng|少 shǎo|系 xì|着 zhe|似 sì|血 xuè|弹 tán|彈 tán|切 qiè|处 chù|處 chù|结 jié|結 jié|兴 xìng|興 xìng|应 yīng|應 yīng|干 gān|乾 gān|幹 gàn
什么 shén me|什麼 shén me|怎么 zěn me|怎麼 zěn me|这么 zhè me|這麼 zhè me|那么 nà me|那麼 nà me|多么 duō me|多麼 duō me|哪里 nǎ li|哪裡 nǎ li|哪裏 nǎ li|这里 zhè li|這裡 zhè li|那里 nà li|那裡 nà li|里面 lǐ miàn|哪儿 nǎr|哪兒 nǎr|这儿 zhèr|這兒 zhèr|那儿 nàr|那兒 nàr|一点儿 yì diǎnr|有点儿 yǒu diǎnr|一会儿 yí huìr|女儿 nǚ ér|女兒 nǚ ér|儿子 ér zi|兒子 ér zi
银行 yín háng|銀行 yín háng|行业 háng yè|行業 háng yè|行李 xíng li|排行 pái háng|旅行 lǚ xíng|觉得 jué de|覺得 jué de|睡觉 shuì jiào|睡覺 shuì jiào|午觉 wǔ jiào|记得 jì de|記得 jì de|得到 dé dào|获得 huò dé|得去 děi qù|值得 zhí dé|懂得 dǒng de|有空调 yǒu kōng tiáo|有空調 yǒu kōng tiáo|没空调 méi kōng tiáo|没收到 méi shōu dào|沒收到 méi shōu dào|没收拾 méi shōu shi|会计算 huì jì suàn|着凉 zháo liáng|著涼 zháo liáng|系好 jì hǎo|繫好 jì hǎo|系上 jì shàng|长得 zhǎng de|長得 zhǎng de|得了 dé le|认得 rèn de|舍得 shě de
地方 dì fang|地图 dì tú|地圖 dì tú|地铁 dì tiě|地鐵 dì tiě|地址 dì zhǐ|地点 dì diǎn|地點 dì diǎn|地上 dì shang|地下 dì xià|当地 dāng dì|當地 dāng dì|目的地 mù dì dì|目的 mù dì|的确 dí què|的士 dí shì|本地 běn dì|外地 wài dì|基地 jī dì|场地 chǎng dì|土地 tǔ dì|地区 dì qū|地區 dì qū|地球 dì qiú|了解 liǎo jiě|为了 wèi le|受不了 shòu bù liǎo|吃不了 chī bù liǎo|去不了 qù bù liǎo|来不了 lái bù liǎo
着急 zháo jí|著急 zháo jí|睡着 shuì zháo|睡著 shuì zháo|找着 zhǎo zháo|着火 zháo huǒ|著火 zháo huǒ|不过 bú guò|不過 bú guò|过去 guò qù|過去 guò qù|过敏 guò mǐn|過敏 guò mǐn|过来 guò lái|過來 guò lái|过期 guò qī|過期 guò qī|经过 jīng guò|經過 jīng guò|通过 tōng guò|通過 tōng guò|难过 nán guò|難過 nán guò|超过 chāo guò|超過 chāo guò|过境 guò jìng|过夜 guò yè|过年 guò nián|過年 guò nián|过马路 guò mǎ lù
首都 shǒu dū|成都 chéng dū|都市 dū shì|归还 guī huán|歸還 guī huán|还给 huán gěi|還給 huán gěi|退还 tuì huán|还钱 huán qián|還錢 huán qián|会计 kuài jì|會計 kuài jì|没收 mò shōu|淹没 yān mò|暖和 nuǎn huo|需要 xū yào|要求 yāo qiú|一只 yì zhī|两只 liǎng zhī
长大 zhǎng dà|長大 zhǎng dà|校长 xiào zhǎng|校長 xiào zhǎng|家长 jiā zhǎng|成长 chéng zhǎng|站长 zhàn zhǎng|市长 shì zhǎng|部长 bù zhǎng|经理 jīng lǐ|院长 yuàn zhǎng|爱好 ài hào|愛好 ài hào|好奇 hào qí|大夫 dài fu|因为 yīn wèi|因為 yīn wèi|认为 rèn wéi|認為 rèn wéi|以为 yǐ wéi|以為 yǐ wéi|成为 chéng wéi|成為 chéng wéi|作为 zuò wéi|行为 xíng wéi|种植 zhòng zhí|睡眠 shuì mián
音乐 yīn yuè|音樂 yīn yuè|乐器 yuè qì|快乐 kuài lè|快樂 kuài lè|重复 chóng fù|重複 chóng fù|重新 chóng xīn|重庆 chóng qìng|重慶 chóng qìng|中奖 zhòng jiǎng|中毒 zhòng dú|中间 zhōng jiān|房间 fáng jiān|教室 jiào shì|教育 jiào yù|教师 jiào shī|教堂 jiào táng|教授 jiào shòu|看护 kān hù|适当 shì dàng|适當 shì dàng|上当 shàng dàng|便宜 pián yi|相片 xiàng piàn|照相 zhào xiàng|相机 xiàng jī|相機 xiàng jī|照相机 zhào xiàng jī|照相機 zhào xiàng jī|更换 gēng huàn|更換 gēng huàn|更改 gēng gǎi|变更 biàn gēng
几乎 jī hū|幾乎 jī hū|茶几 chá jī|出差 chū chāi|差别 chā bié|差別 chā bié|差不多 chà bu duō|时差 shí chā|時差 shí chā|假如 jiǎ rú|假的 jiǎ de|真假 zhēn jiǎ|量体温 liáng tǐ wēn|测量 cè liáng|有空 yǒu kòng|空位 kòng wèi|空房 kòng fáng|没空 méi kòng|少年 shào nián|系统 xì tǒng|系安全带 jì ān quán dài|似的 shì de|流血 liú xuè|子弹 zǐ dàn|一切 yí qiè|切开 qiē kāi|切成 qiē chéng|处理 chǔ lǐ|處理 chǔ lǐ|结实 jiē shi|高兴 gāo xìng|高興 gāo xìng|兴奋 xīng fèn|興奮 xīng fèn|反应 fǎn yìng|反應 fǎn yìng|回应 huí yìng|适应 shì yìng|能干 néng gàn|干什么 gàn shén me|干嘛 gàn má|干活 gàn huó|干净 gān jìng|乾淨 gān jìng|饼干 bǐng gān
朋友 péng you|谢谢 xiè xie|謝謝 xiè xie|再见 zài jiàn|对不起 duì bu qǐ|對不起 duì bu qǐ|没关系 méi guān xi|沒關係 méi guān xi|关系 guān xi|關係 guān xi|不客气 bú kè qi|不客氣 bú kè qi|客气 kè qi|没事 méi shì|时候 shí hou|時候 shí hou|知道 zhī dào|东西 dōng xi|東西 dōng xi|意思 yì si|名字 míng zi|先生 xiān sheng|小姐 xiǎo jiě|太太 tài tai|爸爸 bà ba|妈妈 mā ma|媽媽 mā ma|哥哥 gē ge|姐姐 jiě jie|弟弟 dì di|妹妹 mèi mei|爷爷 yé ye|奶奶 nǎi nai|叔叔 shū shu|阿姨 ā yí|宝宝 bǎo bao|我们 wǒ men|你们 nǐ men|他们 tā men|她们 tā men|咱们 zán men|医生 yī shēng|学生 xué sheng|學生 xué sheng|护士 hù shi|大家 dà jiā
喜欢 xǐ huan|喜歡 xǐ huan|漂亮 piào liang|舒服 shū fu|麻烦 má fan|麻煩 má fan|告诉 gào su|告訴 gào su|认识 rèn shi|認識 rèn shi|明白 míng bai|清楚 qīng chu|休息 xiū xi|衣服 yī fu|头发 tóu fa|頭髮 tóu fa|眼睛 yǎn jing|耳朵 ěr duo|窗户 chuāng hu|钥匙 yào shi|鑰匙 yào shi|豆腐 dòu fu|馒头 mán tou|饅頭 mán tou|石头 shí tou|石頭 shí tou|骨头 gǔ tou|骨頭 gǔ tou|舌头 shé tou|舌頭 shé tou|里头 lǐ tou|消息 xiāo xi|事情 shì qing|关上 guān shàng|晚上 wǎn shang|早上 zǎo shang|早晨 zǎo chen|葡萄 pú tao|西瓜 xī guā|黄瓜 huáng gua|月亮 yuè liang|太阳 tài yáng|故事 gù shi|本事 běn shi|多少 duō shao|力气 lì qi|天气 tiān qì|脾气 pí qi|热闹 rè nao|熱鬧 rè nao|聪明 cōng ming|便利店 biàn lì diàn|方便 fāng biàn|随便 suí biàn|晕车 yùn chē|暈車 yùn chē|头晕 tóu yūn|頭暈 tóu yūn|发票 fā piào|發票 fā piào|发烧 fā shāo|發燒 fā shāo|理发 lǐ fà|理髮 lǐ fà|尽快 jǐn kuài|儘快 jǐn kuài|尽管 jǐn guǎn|调整 tiáo zhěng|空调 kōng tiáo|空調 kōng tiáo|强调 qiáng diào|调查 diào chá|数据 shù jù|数一数 shǔ yi shǔ|散步 sàn bù|扇子 shàn zi|供应 gōng yìng|创伤 chuāng shāng|宿舍 sù shè|住宿 zhù sù|模样 mú yàng|露台 lù tái|薄荷 bò he|厦门 xià mén|西藏 xī zàng|朝阳 cháo yáng|单身 dān shēn|姓单 xìng shàn|单 dān|單 dān|盛 chéng|曾经 céng jīng|曾經 céng jīng|传统 chuán tǒng|自传 zì zhuàn|提供 tí gōng|挣钱 zhèng qián|禁止 jìn zhǐ|请勿 qǐng wù|车 chē|車 chē|石 shí|不 bù|吐 tù|咳嗽 ké sou|澡堂 zǎo táng|堵塞 dǔ sè|塞车 sāi chē|塞車 sāi chē|倒 dào|摔倒 shuāi dǎo|倒闭 dǎo bì|答应 dā ying|答案 dá àn|降落 jiàng luò|投降 tóu xiáng|角色 jué sè|主角 zhǔ jué|人参 rén shēn|人參 rén shēn|参加 cān jiā|參加 cān jiā|勺子 sháo zi
`.trim().split(/[|\n]/).map((w) => { const at = w.indexOf(' '); return [w.slice(0, at), w.slice(at + 1).split(' ')]; }));
const LONGEST = Math.max(...[...WORDS.keys()].map((w) => w.length));
// "子" is said lightly at the end of a word (房子), not at its start (子女) nor in these
const FULL_ZI = /^(?:电子|電子|女子|男子|王子|孔子|原子|分子|亲子|親子|种子|父子|母子)$/;

const plain = (s) => s.normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/g, '').normalize('NFC');
const tone = (s) => { const n = s.normalize('NFD'); return n.includes('\u0304') ? 1 : n.includes('\u0301') ? 2 : n.includes('\u030c') ? 3 : n.includes('\u0300') ? 4 : 0; };
const isHan = (c) => /\p{Script=Han}/u.test(c);

/** The reading of each character of a Chinese text: an array as long as its characters, null for
 *  what is not Chinese or not known. A word of a character less ("哪儿") leaves '' for the second. */
export function syllables(text, words = []) {
  const all = [...text], out = Array(all.length).fill(null), wordEnd = new Set(words);
  for (let i = 0; i < all.length;) {
    let len = Math.min(LONGEST, all.length - i);
    while (len > 0 && !WORDS.has(all.slice(i, i + len).join(''))) len--;
    if (!len) { if (isHan(all[i])) out[i] = pinyinOf(all[i]); i++; continue; }
    const said = WORDS.get(all.slice(i, i + len).join(''));
    for (let j = 0; j < len; j++) out[i + j] = said[j] ?? '';
    i += len;
  }
  all.forEach((c, i) => {
    if (c === '子' && i > 0 && isHan(all[i - 1]) && wordEnd.has(i + 1) && !wordEnd.has(i) && !FULL_ZI.test(all[i - 1] + c)) out[i] = 'zi';
    const next = out[i + 1], after = next ? tone(next) : -1;
    // "must", not the light 得: 我得走了, 我得到机场去, but 我得到了
    if (c === '得' && out[i] !== 'děi' && /[我你您他她们們咱]/u.test(all[i - 1] ?? '') && !/[了奖獎分]/u.test(all[i + 1] ?? '了') && (all[i + 1] !== '到' || /^到[^了].*去/u.test(all.slice(i + 1).join('')))) out[i] = 'děi';
    if (c === '到' && all[i - 1] === '得' && out[i - 1] === 'děi') out[i] = 'dào';
    if (c === '不' && plain(out[i] ?? '') === 'bu' && out[i] !== 'bu') out[i] = after === 4 ? 'bú' : 'bù';
    // "one" changes before a counted thing (一个 yí gè, 一杯 yì bēi), not in a number or a date
    if (c === '一' && out[i] === 'yī' && next && !/[第十百零〇一二三四五六七八九\d]/u.test(all[i - 1] ?? '') && !/[月号號日楼樓十零〇一二三四五六七八九\d]/u.test(all[i + 1])) {
      out[i] = after === 4 || all[i + 1] === '个' || all[i + 1] === '個' ? 'yí' : after > 0 ? 'yì' : 'yī';
    }
  });
  return out;
}
const joined = (sounds) => sounds.filter(Boolean).reduce((all, s) => all + (all && /^[aāáǎàoōóǒòeēéěè]/.test(s) ? '’' : '') + s, '');

// ---- Korean: Revised Romanization, with the sound changes between syllables --------------
const K_FIRST = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const K_VOWEL = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
//               none ㄱ ㄲ ㄳ ㄴ ㄵ ㄶ ㄷ ㄹ ㄺ ㄻ ㄼ ㄽ ㄾ ㄿ ㅀ ㅁ ㅂ ㅄ ㅅ ㅆ ㅇ ㅈ ㅊ ㅋ ㅌ ㅍ ㅎ
const K_LAST = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
//               what stays and what goes over to the next syllable when that starts with a vowel
const K_OVER = [['', ''], ['', 'g'], ['', 'kk'], ['k', 's'], ['', 'n'], ['n', 'j'], ['', 'n'], ['', 'd'], ['', 'r'], ['l', 'g'], ['l', 'm'], ['l', 'b'], ['l', 's'], ['l', 't'], ['l', 'p'], ['', 'r'],
  ['', 'm'], ['', 'b'], ['p', 's'], ['', 's'], ['', 'ss'], ['ng', ''], ['', 'j'], ['', 'ch'], ['', 'k'], ['', 't'], ['', 'p'], ['', '']];
const HAS_H = new Set([6, 15, 27]);
function hangul(text) {
  const all = [...text].map((c) => { const n = c.codePointAt(0) - 0xac00; return n >= 0 && n < 11172 ? { first: Math.floor(n / 588), vowel: Math.floor(n / 28) % 21, last: n % 28 } : c; });
  let out = '', over = null;                                              // over: how the next syllable starts, when this one changes it
  all.forEach((s, i) => {
    if (typeof s === 'string') { out += s; over = null; return; }
    const next = typeof all[i + 1] === 'object' ? all[i + 1] : null;
    out += (over ?? K_FIRST[s.first]) + K_VOWEL[s.vowel];
    over = null;
    let last = K_LAST[s.last];
    if (next && s.last) {
      const first = K_FIRST[next.first];
      if (next.first === 11) { [last, over] = K_OVER[s.last]; if (next.vowel === 20 && (s.last === 7 || s.last === 25)) over = s.last === 7 ? 'j' : 'ch'; if (s.last === 21) over = null; }
      else if (HAS_H.has(s.last) && 'gdj'.includes(first)) { last = s.last === 27 ? '' : last; over = { g: 'k', d: 't', j: 'ch' }[first]; }
      else if (next.first === 18 && 'ktp'.includes(last)) { over = last; last = ''; if ([22, 23].includes(s.last)) over = 'ch'; }
      else if (first === 'n' || first === 'm') last = { k: 'ng', t: 'n', p: 'm' }[last] ?? last;
      else if (HAS_H.has(s.last) && first === 's') last = s.last === 27 ? '' : last;
      if (first === 'n' && last === 'l') over = 'l';
      if (first === 'r') { if (last === 'l' || last === 'n') { last = 'l'; over = 'l'; } else if (last === 'm' || last === 'ng') over = 'n'; else if ('ktp'.includes(last)) { last = { k: 'ng', t: 'n', p: 'm' }[last]; over = 'n'; } }
    }
    out += last;
  });
  return out;
}

// ---- Japanese: kana by table, and the characters of everyday words ----------------------
const KANA = new Map(`あ a|い i|う u|え e|お o|か ka|き ki|く ku|け ke|こ ko|さ sa|し shi|す su|せ se|そ so|た ta|ち chi|つ tsu|て te|と to|な na|に ni|ぬ nu|ね ne|の no|は ha|ひ hi|ふ fu|へ he|ほ ho|ま ma|み mi|む mu|め me|も mo|や ya|ゆ yu|よ yo|ら ra|り ri|る ru|れ re|ろ ro|わ wa|を o|ん n|が ga|ぎ gi|ぐ gu|げ ge|ご go|ざ za|じ ji|ず zu|ぜ ze|ぞ zo|だ da|ぢ ji|づ zu|で de|ど do|ば ba|び bi|ぶ bu|べ be|ぼ bo|ぱ pa|ぴ pi|ぷ pu|ぺ pe|ぽ po|ゔ vu|ぁ a|ぃ i|ぅ u|ぇ e|ぉ o|ゃ ya|ゅ yu|ょ yo`.split('|').map((x) => x.split(' ')));
const KANJI = new Map(`日本人 にほんじん|中国人 ちゅうごくじん|何人 なんにん|私 わたし|何時 なんじ|何 なに|今日 きょう|明日 あした|昨日 きのう|今 いま|駅 えき|水 みず|お茶 おちゃ|東京 とうきょう|京都 きょうと|大阪 おおさか|日本語 にほんご|日本 にほん|英語 えいご|中国語 ちゅうごくご|中国 ちゅうごく|病院 びょういん|薬局 やっきょく|薬 くすり|警察 けいさつ|電話 でんわ|空港 くうこう|電車 でんしゃ|地下鉄 ちかてつ|切符 きっぷ|予約 よやく|部屋 へや|鍵 かぎ|荷物 にもつ|財布 さいふ|助けて たすけて|大丈夫 だいじょうぶ|大切 たいせつ|名前 なまえ|友達 ともだち|人 ひと|写真 しゃしん|時間 じかん|出口 でぐち|入口 いりぐち|右 みぎ|左 ひだり|近く ちかく|近い ちかい|一番 いちばん|遠い とおい|高い たかい|安い やすい|美味しい おいしい|辛い からい|食べ たべ|飲み のみ|飲む のむ|行き いき|行く いく|行っ いっ|来て きて|来ます きます|見せて みせて|見て みて|話し はなし|話せ はなせ|話す はなす|言って いって|言っ いっ|言い いい|教えて おしえて|待って まって|待っ まっ|使え つかえ|使っ つかっ|使い つかい|買い かい|買え かえ|開い あい|閉まり しまり|閉まる しまる|欲しい ほしい|好き すき|分かり わかり|分かる わかる|分から わから|痛い いたい|頭 あたま|お腹 おなか|朝 あさ|昼 ひる|夜 よる|朝食 ちょうしょく|夕食 ゆうしょく|昼食 ちゅうしょく|料理 りょうり|肉 にく|魚 さかな|卵 たまご|牛乳 ぎゅうにゅう|会計 かいけい|お金 おかね|現金 げんきん|道 みち|店 みせ|本 ほん|車 くるま|家 いえ|家族 かぞく|子供 こども|妻 つま|夫 おっと|医者 いしゃ|必要 ひつよう|少し すこし|多い おおい|大き おおき|小さ ちいさ|有難う ありがとう|失礼 しつれい|お願い おねがい|願い ねがい|申し訳 もうしわけ|手伝 てつだ|住所 じゅうしょ|場所 ばしょ|迷い まよい|迷っ まよっ|最寄り もより|下さい ください|一度 いちど`.split('|').map((x) => x.split(' ')));
// the last sound of a word made long, as a mark over the vowel: とうきょう -> tōkyō
const LONG = { a: 'ā', i: 'ī', u: 'ū', e: 'ē', o: 'ō' };
function kana(text) {
  const h = [...text.replace(/[ァ-ヴ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))];
  let out = '', double = false;
  h.forEach((c, i) => {
    if (c === 'っ') { double = true; return; }
    if (c === 'ー') { out = out.replace(/[aiueo]$/, (v) => LONG[v]); return; }
    let s = KANA.get(c);
    if (!s) { out += c; double = false; return; }
    if ('ゃゅょ'.includes(c) && /[^\W_]i$/.test(out)) { out = out.slice(0, -1) + (/(?:sh|ch|j)$/.test(out.slice(0, -1)) ? s.slice(1) : s); return; }
    if ('ぁぃぅぇぉ'.includes(c) && /[a-z]$/.test(out)) { out = out.replace(/[aiueo]$/, (v) => (/(?:sh|ch|j|f|v|t|d|ts)[aiueo]$/.test(out) ? '' : { u: 'w' }[v] ?? v)) + s; return; }
    if (double) { s = (s.startsWith('ch') ? 't' : s[0]) + s; double = false; }
    if ((c === 'う' && /[ou]$/.test(out)) && i > 0) { out = out.replace(/[ou]$/, (v) => LONG[v]); return; }
    if (c === 'お' && /(?:^|[^\W_])o$/.test(out) && i > 0 && h[i - 1] !== 'を') { out = `${out.slice(0, -1)}ō`; return; }
    out += s;
  });
  return out;
}
const PARTICLES = { では: 'dewa', には: 'niwa', とは: 'towa', は: 'wa', へ: 'e', を: 'o' };
function japanese(word, before = '', after = '') {
  if (word === '何' && /^(?:で|の|と|だ)/.test(after)) return 'nan';
  if (word === '人' && /(?:[ァ-ヴー]|国)$/u.test(before)) return 'jin';
  if (PARTICLES[word]) return PARTICLES[word];
  if (/^(?:こんにちは|こんばんは)$/.test(word)) return kana(word).replace(/ha$/, 'wa');
  const all = [...word];
  let out = '';
  for (let i = 0; i < all.length;) {
    let len = Math.min(5, all.length - i);
    while (len > 0 && !KANJI.has(all.slice(i, i + len).join(''))) len--;
    out += len ? KANJI.get(all.slice(i, i + len).join('')) : all[i];
    i += Math.max(1, len);
  }
  return /\p{Script=Han}/u.test(out) ? '' : kana(out);
}

/** The word finder cuts some everyday Japanese into bits that nobody would say apart. */
const WHOLE = ['ございます', 'ください', '下さい', '待って', '助けて', '見せて', '教えて', '来て', '見て', '言って', '迷って', 'すみません', 'もう一度', 'どうやって', 'ありません'];
function joinUp(words) {
  for (let i = 0; i < words.length; i++) {
    for (let n = Math.min(5, words.length - i); n > 1; n--) if (WHOLE.includes(words.slice(i, i + n).join(''))) { words.splice(i, n, words.slice(i, i + n).join('')); break; }
  }
}

// ---- Cyrillic and Greek, letter by letter -------------------------------------------------
const RU = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
const UK = { ...RU, г: 'h', ґ: 'g', е: 'e', є: 'ye', и: 'y', і: 'i', ї: 'yi' };
const EL = { α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o' };
const letters = (table) => (word) => [...word.toLowerCase()].map((c) => table[c] ?? c).join('');
const russian = (word) => (/^(?:не)?(?:много|дорого|строго|долго|убого)$/iu.test(word) ? letters(RU)(word) : /^сегодня/iu.test(word) ? letters(RU)(word).replace('g', 'v') : letters(RU)(word.replace(/([аое])го$/iu, '$1во').replace(/(^|[аеёиоуыэюяъь])е/giu, '$1йэ')));   // его "yevo", at the start and after a vowel "ye"
function greek(word) {
  const accent = word.normalize('NFD');
  const s = accent.replace(/(?<=[Α-Ωα-ω])\u0301/g, '\u0001').normalize('NFC').toLowerCase()
    .replace(/ο(\u0001?)υ(\u0001?)/g, 'U$1$2').replace(/([αε])υ(\u0001?)(?=[θκξπσςτφχψ]|$)/g, '$1$2φ').replace(/([αε])υ(\u0001?)/g, '$1$2β').replace(/αι/g, 'ε').replace(/[εο]ι/g, 'ι')
    .replace(/γ(?=[γκ])/g, 'Ng').replace(/Ng[γκ]/g, 'Ng').replace(/^μπ/, 'B').replace(/μπ/g, 'mB').replace(/^ντ/, 'D').replace(/ντ/g, 'nD').replace(/υ/g, 'ι');
  return [...s].map((c) => ({ U: 'ou', N: 'n', B: 'b', D: 'd' }[c] ?? EL[c] ?? c)).join('').replace(/([aeiou])\u0001/g, (_, v) => `${v}\u0301`).replace(/\u0001/g, '').replace(/ou\u0301/g, 'oú').normalize('NFC');
}
// Words the word finder tears apart ("火车 | 站在 | 哪里")
const ONE_WORD = /(火车站|火車站|汽车站|汽車站|地铁站|地鐵站|公交站|捷运站|捷運站|加油站|车站|車站|洗手间|洗手間|卫生间|衛生間|出租车|出租車|计程车|計程車|便利店|身份证|身份證|信用卡|充电器|充電器|停车场|停車場|火车票|火車票|菜单|菜單|买单|買單|埋单|花生|过敏|過敏|多少钱|多少錢)/u;
const BY_WORD = { ko: hangul, ru: russian, uk: letters(UK), el: greek };
const segmenter = {};

/** A sentence in pieces that can be read aloud one after another: [{ text, say }]. say is how the
 *  piece sounds, '' where that is not known or not needed. Punctuation stays with the piece before it. */
export function pieces(text, language) {
  const s = String(text ?? '').trim();
  if (language === 'zh' || language === 'ja') {
    segmenter[language] ??= new Intl.Segmenter(language, { granularity: 'word' });
    const cut = (part) => [...segmenter[language].segment(part)].map((w) => w.segment);
    const words = language === 'zh' ? s.split(ONE_WORD).flatMap((part, i) => (i % 2 ? [part] : cut(part))) : cut(s);
    if (language === 'ja') joinUp(words);
    let at = 0;
    const ends = words.map((w) => (at += [...w].length));
    const sounds = language === 'zh' ? syllables(s, ends) : null, out = [];
    words.forEach((w, i) => {
      const n = [...w].length, from = ends[i] - n;
      if (!/[\p{L}\p{N}]/u.test(w)) { if (out.length && w.trim()) out.at(-1).text += w; return; }
      const say = sounds ? ([...w].every((c, j) => !isHan(c) || sounds[from + j] !== null) ? joined([...w].map((c, j) => (isHan(c) ? sounds[from + j] : c))) : '') : japanese(w, words[i - 1], words[i + 1]);
      out.push({ text: w, say });
    });
    return out;
  }
  return s.split(/\s+/).filter(Boolean).map((w) => {
    const say = BY_WORD[language]?.(w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')) ?? '';
    return { text: w, say };
  });
}
/** Is anything gained by showing how it sounds? Not for a language in Latin letters. */
export const hasReading = (language) => language === 'zh' || language === 'ja' || language in BY_WORD;
