// Spin It: a wheel that is spun, slows down and stops at one. Names said by voice, or a ready wheel.
// Where it stops is drawn by chance first, every slice alike; what is read out is always worked out
// from how the wheel stands, so the picture and the result cannot differ.
const WORDS = {
  en: {
    title: 'Spin It', wheels: { start: 'Who starts?', ask: 'Get talking', eat: 'What to eat?', dare: 'A small dare', names: 'Your names' },
    lines: { start: 'The wheel decides', ask: 'A friendly question for everyone', eat: 'Eight tasty answers', dare: 'Silly, short and harmless', names: '{n} on the wheel' },
    empty: 'Put your friends on the wheel', one: '{t} is on. One more, please', edit: 'New names?', editLine: 'Tap and say them, or "without {t}"', hintOff: 'Names, or "without {t}"', off: '{t} is off the wheel', notOn: 'No {t} on the wheel', listen: 'Say the names...', hint: 'Say "next" between names: Anna, next, Ben',
    heard: 'I heard {n}', none: 'I heard no name', noneLine: 'Like: Anna, next Ben, next Mia', kept: 'They are on the wheel', out: '{t} sits this out', spinning: 'Round and round', most: '12 names fit on the wheel',
    spin: 'Tap: spin   Swipe: other wheels', stop: 'Tap: slow it down', again: 'Tap: spin again   Swipe: other wheels', leave: 'Tap: spin again   Swipe: leave {t} out', back: 'Tap: spin   Swipe: everyone back in',
    say: 'Tap: say names   Swipe: other wheels', retry: 'Tap: try again   Swipe: back', add: 'Tap: add them   Swipe: only these', good: 'Tap: good   Swipe: undo',
  },
  zh: {
    title: '转一转', wheels: { start: '谁先来？', ask: '聊一聊', eat: '吃什么？', dare: '小挑战', names: '大家的名字' },
    lines: { start: '让转盘决定', ask: '每个人都来答一答', eat: '八种美味', dare: '好玩、简短、没有危险', names: '转盘上有{n}个人' },
    empty: '把朋友放上转盘', one: '{t}已经在了，再来一个', edit: '换名字？', editLine: '轻点说名字，或“去掉{t}”', hintOff: '说名字，或“去掉{t}”', off: '去掉了{t}', notOn: '转盘上没有{t}', listen: '请说名字……', hint: '名字之间说“下一个”：小明，下一个，小红',
    heard: '听到{n}个名字', none: '没有听到名字', noneLine: '像这样：小明，下一个，小红', kept: '都在转盘上了', out: '{t}先休息', spinning: '转呀转', most: '转盘最多放12个名字',
    spin: '轻点：转   滑动：别的转盘', stop: '轻点：慢下来', again: '轻点：再转   滑动：别的转盘', leave: '轻点：再转   滑动：{t}休息', back: '轻点：转   滑动：大家都回来',
    say: '轻点：说名字   滑动：别的转盘', retry: '轻点：再试一次   滑动：返回', add: '轻点：加上去   滑动：只要这些', good: '轻点：好   滑动：撤回',
  },
  'zh-Hant': {
    title: '轉一轉', wheels: { start: '誰先來？', ask: '聊一聊', eat: '吃什麼？', dare: '小挑戰', names: '大家的名字' },
    lines: { start: '讓轉盤決定', ask: '每個人都來答一答', eat: '八種美味', dare: '好玩、簡短、沒有危險', names: '轉盤上有{n}個人' },
    empty: '把朋友放上轉盤', one: '{t}已經在了，再來一個', edit: '換名字？', editLine: '輕點說名字，或「去掉{t}」', hintOff: '說名字，或「去掉{t}」', off: '去掉了{t}', notOn: '轉盤上沒有{t}', listen: '請說名字……', hint: '名字之間說「下一個」：小明，下一個，小紅',
    heard: '聽到{n}個名字', none: '沒有聽到名字', noneLine: '像這樣：小明，下一個，小紅', kept: '都在轉盤上了', out: '{t}先休息', spinning: '轉呀轉', most: '轉盤最多放12個名字',
    spin: '輕點：轉   滑動：別的轉盤', stop: '輕點：慢下來', again: '輕點：再轉   滑動：別的轉盤', leave: '輕點：再轉   滑動：{t}休息', back: '輕點：轉   滑動：大家都回來',
    say: '輕點：說名字   滑動：別的轉盤', retry: '輕點：再試一次   滑動：返回', add: '輕點：加上去   滑動：只要這些', good: '輕點：好   滑動：撤回',
  },
};
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);

// ---- small drawings of food, 100 x 100 dots around 0,0
const L = (...p) => ({ path: p }), S = (...p) => ({ path: p, smooth: true }), A = (...p) => ({ area: p, fill: 1, line: 15 }), O = (x, y, r, fill = 1) => ({ circle: [x, y, r], fill, line: 15 });
const R = (x, y, w, h, round = 0, fill = 1) => ({ box: [x, y, w, h], round, fill, line: 15 }), H = (x, y, r, from, to) => ({ arc: [x, y, r, from, to], fill: 1, line: 15 });
const steam = [S(-14, -22, -20, -32, -10, -40, -16, -50), S(12, -22, 6, -32, 16, -40, 10, -50)];
const FOOD = {
  pizza: [A(-40, -26, 40, -26, 0, 50), R(-46, -42, 92, 16, 8), O(-14, -10, 7, 6), O(15, -6, 7, 6), O(0, 16, 7, 6)],
  burger: [R(-42, 26, 84, 18, 8), R(-46, 12, 92, 12, 6, 6), S(-48, 6, -36, 14, -24, 5, -12, 14, 0, 5, 12, 14, 24, 5, 36, 14, 48, 6), H(0, 2, 44, 270, 450), L(-20, -14, -15, -12), L(0, -28, 5, -26), L(18, -14, 23, -12)],
  noodles: [L(16, -4, 46, -50), L(26, -4, 54, -44), S(-34, 0, -28, -16, -18, 0, -10, -18, 0, 0, 8, -16, 16, 0), H(0, 0, 44, 90, 270), L(-50, 0, 50, 0), L(-16, 46, 16, 46)],
  sushi: [R(-46, 2, 92, 32, 14), { ...A(-52, 6, -34, -24, 10, -30, 48, -14, 52, 8, 20, 0, -20, 2), smooth: true, fill: 5 }, S(-22, -20, -14, -10, -20, 0), S(2, -26, 10, -14, 4, -2), S(26, -22, 32, -12, 28, 0)],
  taco: [S(-40, 0, -36, -34, -22, -28, -12, -46, 2, -34, 16, -44, 24, -26, 38, -24, 40, 2), H(0, 26, 48, 270, 450), L(-22, 12, -18, 14), L(2, 0, 6, 2), L(20, 12, 24, 14)],
  soup: [...steam, H(0, -6, 46, 90, 270), L(-52, -6, 52, -6), L(-18, 42, 18, 42), S(-26, 10, 0, 20, 26, 10)],
  salad: [{ ...A(-40, 2, -46, -26, -22, -38, -10, -16), smooth: true }, { ...A(-14, 2, -16, -38, 6, -50, 14, -20, 10, 2), smooth: true }, L(-2, 0, 2, -36), O(28, -14, 16, 5), H(0, 0, 46, 90, 270), L(-52, 0, 52, 0), L(-16, 46, 16, 46)],
  eggs: [{ ...A(-44, -8, -20, -36, 8, -28, 36, -34, 48, -4, 34, 30, 4, 28, -24, 38), smooth: true }, O(-14, -2, 13, 7), O(20, -4, 13, 7)],
};
/** What is on the ready wheels: a drawing (an icon or a food), then the words in the three languages, one text for each way it can come out. */
const T = (en, zh, hant) => ({ en, zh, 'zh-Hant': hant ?? zh });
const READY = {
  start: [
    ['gift', T('Whose birthday is next', '下一个过生日的人', '下一個過生日的人')], ['clock', T('Whoever got here last', '最后到的人', '最後到的人')], ['sun', T('Who got up first today', '今天起得最早的人')], ['home', T('Who lives closest', '住得最近的人')],
    ['person', T('The person on your left', '你左边的人', '你左邊的人')], ['music', T('Who sang last', '最近唱过歌的人', '最近唱過歌的人')], ['people', T('The person on your right', '你右边的人', '你右邊的人')], ['star', T('You! Off you go', '就是你！开始吧', '就是你！開始吧')],
  ],
  ask: [
    ['music', T('Which song do you know by heart?', '哪首歌你能从头唱到尾？', '哪首歌你能從頭唱到尾？'), T('What was the first concert you went to?', '你看的第一场演唱会是谁的？', '你看的第一場演唱會是誰的？'), T('Which song makes you dance in the kitchen?', '哪首歌会让你在厨房里跳起来？', '哪首歌會讓你在廚房裡跳起來？')],
    ['sun', T('What does your perfect day off look like?', '你理想的休息日是什么样？', '你理想的休息日是什麼樣？'), T('Where would you go tomorrow, if you could?', '如果明天就能出发，你想去哪里？', '如果明天就能出發，你想去哪裡？'), T('What is your favourite thing within a short walk?', '走几步就到的地方，你最喜欢哪里？', '走幾步就到的地方，你最喜歡哪裡？')],
    ['gift', T('What is the best present you ever gave?', '你送过的最棒的礼物是什么？', '你送過的最棒的禮物是什麼？'), T('Which small thing made you smile this week?', '这周哪件小事让你笑了？', '這週哪件小事讓你笑了？'), T('What would you happily get every year?', '什么礼物你年年收到都开心？', '什麼禮物你年年收到都開心？')],
    ['cup', T('What do you order without reading the menu?', '不看菜单，你会点什么？', '不看菜單，你會點什麼？'), T('Who, from any time, would you have tea with?', '古今中外，你想和谁喝杯茶？', '古今中外，你想和誰喝杯茶？'), T('Which dish would you teach us to cook?', '你会教我们做哪道菜？', '你會教我們做哪道菜？')],
    ['star', T('What are you surprisingly good at?', '你有什么让人意外的本领？', '你有什麼讓人意外的本領？'), T('Who taught you something you still use?', '谁教过你至今还在用的本事？', '誰教過你至今還在用的本事？'), T('What are you a little proud of this year?', '今年你有什么小小的得意事？', '今年你有什麼小小的得意事？')],
    ['home', T('Where did you love to hide as a child?', '小时候你最爱躲在哪里？', '小時候你最愛躲在哪裡？'), T('Which smell takes you straight home?', '什么味道让你想起家？', '什麼味道讓你想起家？'), T('Which old thing will you never throw away?', '哪件旧东西你永远舍不得扔？', '哪件舊東西你永遠捨不得丟？')],
    ['cloud', T('What did you want to be when you were six?', '六岁时你想当什么？', '六歲時你想當什麼？'), T('If you could fly for an hour, where to?', '如果能飞一小时，你飞去哪儿？', '如果能飛一小時，你飛去哪兒？'), T('Which film could you watch again tonight?', '哪部电影你今晚还想再看一遍？', '哪部電影你今晚還想再看一遍？')],
    ['bolt', T('What would you learn in one night?', '如果一夜就能学会，你想学什么？', '如果一夜就能學會，你想學什麼？'), T('Which tiny superpower would you pick?', '你想要哪种小小的超能力？', '你想要哪種小小的超能力？'), T('What is the bravest thing you ever ordered?', '你点过的最大胆的一道菜是什么？', '你點過的最大膽的一道菜是什麼？')],
  ],
  eat: [['pizza', T('Pizza', '披萨', '披薩')], ['noodles', T('Noodles', '面条', '麵')], ['burger', T('Burgers', '汉堡', '漢堡')], ['sushi', T('Sushi', '寿司', '壽司')], ['taco', T('Tacos', '墨西哥卷饼', '墨西哥捲餅')], ['soup', T('Soup', '热汤', '熱湯')], ['salad', T('Salad', '沙拉')], ['eggs', T('Fried eggs', '煎蛋')]],
  dare: [
    ['music', T('Hum a song. The others guess it.', '哼一首歌，让大家猜。', '哼一首歌，讓大家猜。'), T('Sing your last message like an opera.', '用歌剧的调子唱出你最近的一条消息。', '用歌劇的調子唱出你最近的一則訊息。')], ['heart', T('Say something kind to the person on your left.', '对左边的人说句好话。', '對左邊的人說句好話。'), T('Thank a chair for all it has done.', '郑重地感谢一把椅子。', '鄭重地感謝一把椅子。')],
    ['leaf', T('Be a tree in the wind for ten seconds.', '扮十秒风中的树。', '扮十秒風中的樹。'), T('Move in slow motion until the next spin.', '用慢动作行动，直到下一转。', '用慢動作行動，直到下一轉。')], ['speech', T('Talk like a newsreader until the next spin.', '像新闻主播一样说话，直到下一转。', '像新聞主播一樣說話，直到下一轉。'), T('Say a sentence without using the letter E.', '说三句话，不能用“我”字。', '說三句話，不能用「我」字。')],
    ['person', T('Do your best penguin walk.', '学企鹅走几步。', '學企鵝走幾步。'), T('Be a statue. The others try to make you laugh.', '当一座雕像，让大家来逗你笑。', '當一座雕像，讓大家來逗你笑。')], ['moon', T('Yawn. See who catches it.', '打个哈欠，看谁会被传染。', '打個哈欠，看誰會被傳染。'), T('Tell a ghost story in one sentence.', '用一句话讲个鬼故事。', '用一句話講個鬼故事。')],
    ['people', T('Invent a handshake with someone.', '和一个人发明新的握手方式。', '和一個人發明新的握手方式。'), T('Copy someone here. The others guess who.', '模仿在场的一个人，让大家猜。', '模仿在場的一個人，讓大家猜。')], ['flag', T('Bow like you just won gold.', '像刚拿了金牌一样鞠躬。', '像剛拿了金牌一樣鞠躬。'), T('Comment on the room like a sports reporter.', '像体育解说员一样解说这个房间。', '像體育播報員一樣播報這個房間。')],
  ],
};
const PAGES = ['start', 'ask', 'eat', 'dare', 'names', 'edit'], MOST = 12;

// Speech comes back with commas, with the word "next", or with neither: "Anna Ben Tom".
const HAN = '\\u4e00-\\u9fff', JOINS = '和跟与與', TITLE = /^(?:aunt|auntie|aunty|uncle|cousin|grandma|grandpa|granny|mr|mrs|ms|miss|dr|big|little|old|baby|captain|coach|sir|lady|saint|st|de|da|van|von|la|le)$/i;
const BREAK = /[,，、;；:：.。!！?？\n]+|(?:^|\s)\d+(?=[\s.)]|$)|\b(?:next(?: one| up| is)*|then|after that|also|plus|with|or|versus)\b|下一?[个個位](?:是)?|还有|還有|然后|然後|接着|接著|再来|再來|以及/i;
const AND = new RegExp(`\\s+and\\s+|\\s*&\\s*|(?<=[^\\s${JOINS}]{2}|我)[${JOINS}]|[${JOINS}](?=[^\\s${JOINS}]{2}|[我你他她])`, 'i');   // not inside a name such as 李和平
const LEAD = /^(?:(?:and|um+|uh+|er|okay|ok|so|well|yes|right|hi|hello|hey|please|add|put|the names are|the names|our names are|names are|my name is|we are|we're|we have|we've got|there(?:'s| is| are)|here(?:'s| is| are)|this is|that(?:'s| is)|it's|i'm|i am|just|my|our|first|second|third|fourth|fifth|last|finally|number \w+|\d+)\s+|(?:and|um+|uh+|okay|ok|first|last|finally)$|(?:嗯|那个|那個|我们有|我們有|我们是|我們是|名字是|这里有|這裡有|今天有|第[一二三四五六七八九十]个?|是(?=.)|有(?=.{2})))+/i;
/** Words that show that this was a sentence, not a name. */
const TALK = /\b(?:the|a|an|is|are|was|do|does|don't|not|no|know|what|who|how|why|it|that's|that|this|these|all|everyone|everybody|nobody|thanks|thank|you|wheel|names?|to|for|of|please|hm+)\b|什么|什麼|怎么|怎麼|知道|名字|没有|沒有|就这|就這|没了|沒了|好了|完了|谢谢|謝謝|个人|個人|大家|我们|我們|转盘|轉盤/i;
const SURNAME = '张張李王刘劉陈陳杨楊赵趙黄黃周吴吳徐孙孫胡朱高林何郭马馬罗羅梁宋郑鄭谢謝韩韓唐冯馮于董萧蕭程曹袁邓鄧许許傅沈曾彭吕呂苏蘇卢盧蒋蔣蔡贾賈丁魏薛叶葉阎閻余潘杜戴夏钟鐘汪田任姜范方石姚谭譚廖邹鄒熊金陆陸郝孔白崔康毛邱秦江史顾顧侯邵孟龙龍万萬段雷钱錢汤湯尹黎易常武乔喬贺賀赖賴龚龔文';
const PET = new RegExp(`^(?:[小阿老大][${HAN}]){2,}$`), FULL = new RegExp(`^(?:[${SURNAME}][^${SURNAME}\\s]{1,2}){2,}$`);
const ALONE = /^(?:an?|to|for|of|do|not|why|how)$/i;                         // An is a name too, when it stands alone
/** "Anna Ben Aunt May" -> three names; a title stays with the name after it. */
const wordsIn = (s) => s.split(/\s+/).reduce((out, t, i, all) => { if (i && TITLE.test(all[i - 1])) out.push(`${out.pop()} ${t}`); else out.push(t); return out; }, []);
/** Chinese names said without a pause: 小明小红小丽, 张伟李娜王芳. */
const apart = (s) => (PET.test(s) ? s.match(/../g) : FULL.test(s) ? s.split(new RegExp(`(?=[${SURNAME}])`)) : [s]);
/** The names in what was said. Two words stay one name where "next", a comma or a full stop stands between names. */
function namesIn(said) {
  const clean = said.replace(/["“”「」()]/g, ' ').replace(/[’‘]/g, "'").replace(/\b(mr|mrs|ms|dr|st)\./gi, '$1').replace(/^[\s,，.。!！?？]+|[\s,，、.。!！?？]+$/g, ''), bare = (s) => s.trim().replace(LEAD, '').trim();
  const split = clean.split(BREAK), marked = split.filter((s) => s.trim()).length > 1;
  let parts = split.flatMap((s) => bare(s).split(AND)).map(bare).filter((s) => /\p{L}/u.test(s) && (ALONE.test(s) || !TALK.test(s)));
  if (parts.length === 1 && TALK.test(clean) && clean.split(/\s+/).length > 4) return [];
  parts = parts.map(wordsIn);
  const run = !marked && (parts.length === 1 || (parts.at(-1)?.length === 1 && parts.some((p) => p.length > 1)));   // "Anna Ben and Tom"
  return tidy(parts.flatMap((p) => (run || p.length > 3 ? p : [p.join(' ')])).flatMap(apart).map((s) => clip(/[A-Z]/.test(s) ? s[0].toUpperCase() + s.slice(1) : s.replace(/(^|[\s-])(\p{L})/gu, (_, a, c) => a + c.toUpperCase()))));
}
/** As long as a name may be: 24 letters or 12 Chinese characters. */
const clip = (s) => { let n = 0; return [...s].filter((c) => (n += c > '\u2e7f' ? 2 : 1) <= 24).join('').trim(); };
const tidy = (names) => names.filter((n, i) => names.findIndex((m) => m.toLowerCase() === n.toLowerCase()) === i).slice(0, MOST);

/** Without "please" and "thanks" at the end and 加上 at the beginning: with them a name was lost, or they became part of one. 加文 is a name, so 加 alone goes only before 小, 阿 and the like. */
function plainly(said) {
  const s = said.replace(/(?:[\s,，.。!！]*(?:\b(?:please|thanks|thank you)\b|[谢謝]{2}[你您]?|吧))+[\s.。!！?？]*$/i, '').replace(/^[\s,，]*[请請]?(?:再?加上|再加|再?添加|加(?=[小阿老大][\u4e00-\u9fff]))(?:一[个個])?/, '');
  return /^[\s,，]*(?:yes|yeah|no|ok|okay|sure|是|好|对|對|不)?$/i.test(s) ? said : s;
}
const OFF = /^(?:(?:please|no|but|and) )*(?:without|remove|delete|erase|drop|not|leave out|take (?:off|out|away))\s+(.+)$|^(?:please )?(?:take|leave|cross) (.+?) (?:off|out|away)(?: the wheel| the list)?$|^[请請]?(?:去掉|拿掉|删掉|刪掉|删除|刪除|不要|除了|[没沒]有)(?:了)?(.+)$|^[请請]?把(.+?)(?:去掉|拿掉|删掉|刪掉|删除|刪除|删了|刪了)了?$/i;
/** "without Rhubarb", "take Ben off", 去掉小红: the names that go; null when it was not that. */
function offIn(said, on) {
  const m = OFF.exec(said.replace(/["“”「」]/g, '').replace(/[\s.。!！?？]+$/, '').replace(/^[\s,，]+/, '').trim()); if (!m) return null;
  const what = m.slice(1).find(Boolean).trim(), low = (s) => s.toLowerCase(), exact = on.filter((n) => low(n) === low(what));
  const words = exact.length ? [what] : namesIn(what), found = words.flatMap((t) => { const whole = on.filter((n) => low(n) === low(t)); return whole.length ? whole : on.filter((n) => low(n).split(/[\s-]/).includes(low(t))).slice(0, 1); });
  return { found: exact.length ? exact : found, said: words[0] ?? clip(what) };
}

// ---- the wheel
const X = 138, Y = 128, RIM = 108, POINTER = X + RIM + 24;
const ray = (deg, r) => [X + r * Math.sin((deg * Math.PI) / 180), Y - r * Math.cos((deg * Math.PI) / 180)];
const text = (t, x, y, size, more) => ({ text: String(t), at: [x, y], size, ...more });
/** About how wide a text is, in letters as wide as they are high. */
const wideOf = (t) => [...t].reduce((n, c) => n + (c > '\u2e7f' ? 1 : 0.6), 0);
/** A name as it fits on a slice, not more than eight letters (four in Chinese): the first part of it, May for "Aunt May", and "Mia Be" where there is another Mia. */
function short(name, all) {
  const words = (n) => { const list = n.split(/[\s-]/); return list.length > 1 && TITLE.test(list[0]) ? list.slice(1) : list; };
  const cut = (n) => { const [first] = words(n); return wideOf(first) <= 4.8 ? first : `${[...first].slice(0, first > '\u2e7f' ? 3 : 5).join('')}…`; };
  if (!all.some((n) => n !== name && cut(n) === cut(name))) return cut(name);
  const list = name.split(/[\s-]/), last = list.at(-1);
  return list.length > 1 ? `${list[0].slice(0, 5)} ${last.slice(0, 2)}` : wideOf(name) > 5 ? `${name.slice(0, name > '\u2e7f' ? 1 : 3)}…${name.slice(name > '\u2e7f' ? -2 : -3)}` : name;
}
/** Words as large as they fit in the 270 dots beside the wheel. */
const fit = (t, y, most, more) => {
  const wide = wideOf(t), size = Math.min(most, Math.max(36, 266 / wide)), two = wide * size > 290;
  return text(two ? t.replaceAll('-', '- ') : t, 432, y, size, { bold: true, align: 'center', room: 270, lines: two ? 2 : 1, ...more });
};

/** A food or an icon, `size` dots wide, with lines `width` dots thick. */
const picture = (name, x, y, size, width, light = 15) => (FOOD[name] ? { group: FOOD[name].map((s) => ({ ...s, line: light, width: (width * 100) / size })), at: [x, y], scale: size / 100 } : { icon: name, at: [x, y], size, width, light });
/** The slice under the pointer when the wheel is turned by `rot` degrees; slice 0 is there at 0. */
const under = (rot, n) => ((Math.round(-rot / (360 / n)) % n) + n) % n;

function wheel(items, rot, { won = false, speed = 0 } = {}) {
  const n = items.length, step = 360 / n, best = under(rot, n), shapes = [];
  const slice = (i) => {
    const mid = 90 + i * step + (rot % 360), hit = won && i === best, light = won && !hit ? 6 : speed > 1 ? 9 : 15;
    shapes.push({ arc: [X, Y, RIM, mid - step / 2, mid + step / 2], fill: hit ? (n > 7 ? 2 : 1) : won ? 0 : i % 2, line: hit ? 15 : 6, width: hit ? 4 : 1.5 });
    const name = items[i].pic ? '' : short(items[i].text, items.map((o) => o.text)), size = name === '?' ? 44 : Math.max(18, Math.min(n > 8 ? 18 : 22, 72 / wideOf(name)));
    const inside = items[i].pic ? picture(items[i].pic, 72, 0, 40, 2, light) : text(name, 62, 0, size, { align: 'center', room: 84, light, bold: hit });
    shapes.push({ group: [inside], at: [X, Y], turn: mid - 90 });
  };
  for (let i = 0; i < n; i++) if (i !== best) slice(i);
  slice(best);                                                       // last, so that its bright edge lies on top
  shapes.push({ circle: [X, Y, RIM + 4], line: 9, width: 4 });
  for (let i = 0; i < n; i++) shapes.push({ circle: [...ray(90 + (i + 0.5) * step + (rot % 360), RIM + 4), 4], fill: 15 });
  if (speed > 0.25) for (const a of [200, 290, 20]) shapes.push({ arc: [X, Y, RIM + 14, a, a + Math.min(60, 14 + speed * 30)], line: 8, width: 3 });
  // the pointer is a spring: each peg takes it along and lets it go
  const past = (((rot / step + 0.5) % 1) + 1) % 1;
  shapes.push({ circle: [X, Y, 17], fill: 0, line: 12, width: 3 }, { circle: [X, Y, 6], fill: 15 }, { group: [{ area: [-34, 0, 2, -13, 2, 13], fill: 15 }, { circle: [2, 0, 13], fill: 15 }, { circle: [2, 0, 5], fill: 0 }], at: [POINTER, Y], turn: speed ? -26 * past : 0 });
  return shapes;
}
/** Confetti on the right, a little lower each second; none of it on what is to be read (the box `free`). */
function confetti(age, [left, top, right, end]) {
  const shapes = [];
  for (let i = 0; i < 80; i++) {
    const x = 294 + ((i * i * 7 + i * 83) % 274), y = 6 + ((i * i * 11 + i * 57) % 241) + Math.min(age, 4) * (10 + (i % 5) * 5);
    if (y > 250 || (x > left && x < right && y > top && y < end)) continue;
    shapes.push({ group: [i % 4 ? { box: [-6, -3, 12, 6], fill: 5 + (i % 10) } : { circle: [0, 0, 4], fill: 6 + (i % 9) }], at: [x, y], turn: i * 41 + age * 50 });
  }
  return shapes;
}

app({
  start(g) {
    this.lang = WORDS[g.lang] ? g.lang : g.lang.startsWith('zh') ? 'zh' : 'en'; this.w = WORDS[this.lang];
    this.names = [g.load('names', [])].flat().filter((n) => n && typeof n === 'string'); this.out = []; this.rot = 0; this.busy = false; this.turns = { ...g.load('turns', {}) };
    const kept = g.load('page', 'start'); this.page = PAGES.includes(kept) && kept !== 'edit' ? kept : 'start';
    this.home(g);
  },
  // ---- what is on the wheel
  items() {
    if (this.page === 'edit' || this.page === 'names') {
      const on = this.names.filter((n) => !this.out.includes(n));
      return this.names.length < 2 ? [...this.names, ...'??????'].slice(0, 6).map((t) => ({ text: t })) : on.map((t) => ({ text: t }));
    }
    return READY[this.page].map(([pic, ...says]) => ({ pic, says: says.map((s) => s[this.lang]) }));
  },
  few() { return this.page === 'names' && this.names.length < 2; },

  // ---- the screens
  side(title, line, more = []) {
    const wide = wideOf(title) > (title > '\u2e7f' || /[\u4e00-\u9fff]/.test(title) ? 6.5 : 7.2);                                // a long title takes two lines
    return [text(title, 292, wide ? 80 : 88, 36, { bold: true, room: 276, lines: 2 }), text(line, 292, wide ? 172 : 152, 24, { light: 4, room: 270, lines: 2 }), ...more];
  },
  dots() { const all = this.names.length < 2 ? PAGES.slice(0, 5) : PAGES; return all.map((p, i) => ({ circle: [300 + i * 24, 226, p === this.page ? 7 : 4], fill: p === this.page ? 15 : 5 })); },
  home(g) {
    clearTimeout(this.timer); this.view = 'home';
    const { w, page } = this, edit = page === 'edit', items = this.items(), [first] = this.names;
    const title = edit ? w.edit : this.out.length ? say(w.out, { t: this.out.at(-1) }) : w.wheels[page], line = edit ? say(w.editLine, { t: short(this.names.at(-1), this.names) }) : this.few() ? (first ? say(w.one, { t: first }) : w.empty) : say(w.lines[page], { n: items.length });
    g.draw({ shapes: [...wheel(items, this.rot), ...this.side(title, line, this.dots())], bottom: edit || this.few() ? w.say : this.out.length ? w.back : w.spin, words: `${title}\n${line}` });
  },
  turning(g, rot, speed) {
    this.drawn = +g.now(); const { w } = this, items = this.items(), now = items[under(rot, items.length)];
    // fast: a question mark; slow enough to follow: whatever the pointer is on just now
    const hero = speed > 0.42 ? text('?', 430, 146, 150, { bold: true, align: 'center', light: 15 }) : now.pic ? picture(now.pic, 430, 146, 120, 4, 11) : fit(now.text, 146, 60, { light: 11 });
    g.draw({ shapes: [...wheel(items, rot, { speed }), text(w.wheels[this.page], 430, 44, 24, { light: 4, align: 'center', room: 270 }), hero], bottom: this.takes < 2000 ? '' : w.stop, words: `${w.spinning}...` });
  },
  result(g) {
    const { w, won } = this, age = Math.round((g.now() - this.since) / 1000), base = wheel(this.items(), this.rot, { won: true });
    let shapes, bottom = w.again; const half = Math.max(86, wideOf(this.told ?? '') * 21 + 14);
    if (this.page === 'names') {
      shapes = [...confetti(age, [0, 80, 600, 176]), fit(won.text, 128, 70)];
      bottom = this.items().length > 2 ? say(w.leave, { t: short(won.text, this.names) }) : this.out.length ? w.back : w.again;
    } else if (this.page === 'eat') shapes = [...confetti(age, [430 - half, 20, 430 + half, 240]), picture(won.pic, 430, 96, 136, 4), fit(this.told, 206, 42)];
    else shapes = [...confetti(age, [0, 94, 600, 234]).filter((s) => Math.abs(s.at[0] - 430) > 50 || s.at[1] > 200), picture(won.pic, 430, 46, 60, 4, 12), text(this.told, 432, 160, 24, { bold: true, align: 'center', room: 266, lines: 4 })];
    g.draw({ shapes: [...base, ...shapes], bottom, words: won.text ? `${won.text}!` : `${w.wheels[this.page]}\n${this.told}` });
  },
  /** A screen about names just said: the wheel shows them, and nothing turns. */
  about(g, view, names, title, line, bottom) {
    this.view = view; const items = (names.length ? names : [...'??????']).map((t) => ({ text: t }));
    if (items.length === 1) items.push({ text: '?' });
    g.draw({ shapes: [...wheel(items, 0), ...this.side(title, line)], bottom, words: `${title}\n${line}` });
  },

  // ---- the spin
  spin(g) {
    const n = this.items().length, step = 360 / n, pick = Math.floor(Math.random() * n), off = (Math.random() - 0.5) * 0.8;   // never right on a line
    this.view = 'spin'; this.from = this.rot - 10;                   // pulled back a little, then let go
    const end = (off - pick) * step; this.to = end + 360 * Math.ceil((this.from + 1620 - end) / 360);
    this.t0 = +g.now(); this.takes = 6500; this.turning(g, this.from, 0.5); this.next(g);
  },
  next(g) { clearTimeout(this.timer); this.timer = setTimeout(() => this.step(g), 250); },
  /** Where the wheel is now follows from the clock alone: with few pictures it stops at the same place and time. */
  step(g) {
    if (this.view !== 'spin') return;
    const t = (g.now() - this.t0) / this.takes;
    if (t >= 1) { clearTimeout(this.timer); return this.stopped(g); }
    const rest = (1 - t) ** 3; this.rot = this.to - (this.to - this.from) * rest;
    this.turning(g, this.rot, (3 * (this.to - this.from) * (1 - t) ** 2) / this.takes * 2.4); this.next(g);
  },
  brake(g) {
    if (this.takes < 2000) return this.step(g);
    this.from = this.rot; this.to -= 360 * Math.max(0, Math.floor((this.to - this.from - 60) / 360));
    this.t0 = +g.now() - 150; this.takes = 1900; this.step(g);
  },
  stopped(g) {
    const items = this.items(); this.rot = this.to % 360; this.won = items[under(this.rot, items.length)];
    if (this.won.says) {                                             // each slice goes through its texts in turn, also from one evening to the next
      const key = `${this.page}-${this.won.pic}`, turn = Number.isInteger(this.turns[key]) ? Math.abs(this.turns[key]) : 0;
      this.told = this.won.says[turn % this.won.says.length]; this.turns[key] = turn + 1; g.save('turns', this.turns);
    }
    this.view = 'result'; this.since = +g.now(); g.save('page', this.page); this.result(g);
  },

  // ---- names
  list(names) { return names.join(this.lang === 'en' ? ', ' : '、'); },
  async hear(g) {
    if (this.busy) return;
    this.busy = true; const { w } = this;
    const hint = this.names.length > 1 ? say(w.hintOff, { t: short(this.names.at(-1), this.names) }) : w.hint;
    this.about(g, 'listen', this.names, w.listen, w.noneLine, hint);
    let said = ''; try { said = await g.listen(hint); } catch { /* the same as nothing said */ } finally { this.busy = false; }
    said = plainly(String(said ?? ''));
    const off = this.names.length ? offIn(said, this.names) : null;
    if (off?.found.length) return this.put(g, this.names.filter((n) => !off.found.includes(n)), say(w.off, { t: this.list(off.found.slice(0, 2)) }));
    if (off) return this.about(g, 'none', this.names, say(w.notOn, { t: clip(off.said) }), this.list(this.names), w.retry);
    const heard = namesIn(said);
    if (!heard.length) return this.about(g, 'none', [], w.none, w.noneLine, w.retry);
    this.heard = heard;
    if (this.names.length < 2) return this.put(g, tidy([...this.names, ...heard]));
    this.about(g, 'heard', heard, say(w.heard, { n: heard.length }), this.list(heard), w.add);
  },
  put(g, names, title = '') {
    this.before = this.names; this.names = names; this.out = []; this.rot = 0; this.page = 'names'; g.save('names', names); g.save('page', 'names');
    this.about(g, 'kept', names, title || (names.length === MOST ? this.w.most : names.length > 1 ? this.w.kept : names[0]), names.length > 1 ? this.list(names) : names.length ? say(this.w.one, { t: names[0] }) : this.w.empty, this.w.good);
  },

  // ---- touches
  /** A touch meant to slow the wheel, made just as it stops, does not throw the result away. */
  tooSoon(g) { return this.view === 'result' && g.now() - this.since < 1000; },
  tap(g) {
    if (this.busy || this.tooSoon(g)) return;
    if (this.view === 'spin') return this.brake(g);
    if (this.view === 'heard') return this.put(g, tidy([...this.names, ...this.heard]));
    if (this.view === 'kept') return this.home(g);
    if (this.view === 'none' || this.page === 'edit' || this.few()) return this.hear(g);
    this.spin(g);
  },
  up(g) { this.swipe(g, -1); },
  down(g) { this.swipe(g, 1); },
  swipe(g, by) {
    if (this.busy || this.tooSoon(g)) return;
    if (this.view === 'spin') return this.brake(g);
    if (this.view === 'heard') return this.put(g, this.heard);
    if (this.view === 'kept') { this.names = this.before; g.save('names', this.names); return this.home(g); }
    if (this.view === 'none') return this.home(g);
    if (this.page === 'names' && this.view === 'result' && this.items().length > 2) { this.out.push(this.won.text); this.rot = 0; return this.home(g); }
    if (this.out.length) { this.out = []; this.rot = 0; return this.home(g); }
    const pages = this.names.length < 2 ? PAGES.slice(0, 5) : PAGES;
    this.page = pages[(pages.indexOf(this.page) + by + pages.length) % pages.length]; this.rot = 0; this.home(g);
  },
  tick(g) {
    if (this.view === 'spin' && g.now() - this.drawn >= 700) this.step(g);
    else if (this.view === 'result' && g.now() - this.since < 4500) this.result(g);
  },
});
