// Three Cards: 24 drawn cards, three of them face down: yesterday, today, tomorrow. A tap turns one.
// For yourself each has a kind line, for a friend a question to ask. At the end the model makes one
// playful reading of the three; a fixed one is always there. A game: it never foretells anything.
// The first three of a day are today's cards: they stay until midnight, and only they add to the 24.
const WORDS = {
  en: {
    days: ['Yesterday', 'Today', 'Tomorrow'], me: 'Three cards for you', friend: 'Read for a friend', fun: 'Just for fun', friendSay: 'A question on every card', met: '{n} of 24 met', none: '24 cards to meet', all: 'All 24 cards met', newCard: 'New',
    today: 'Your cards today', todayFriend: 'Cards of today', soon: 'Three new ones tomorrow', play: 'More cards, for play', playSay: 'These do not count',
    keys: 'Tap: turn a card   Swipe: read for a friend', keysFriend: 'Tap: turn a card   Swipe: only for me', keysBack: 'Tap: turn   Up: last cards   Down: for whom', keysToday: 'Tap: more, for play   Swipe: see them again', keysTurn: 'Tap: faster',
    keysNext: 'Tap: next card', keysMore: 'Tap: next card   Swipe: look back', keysLast: 'Tap: all three together   Swipe: look back', keysWait: 'Tap: do not wait', keysDone: 'Tap: new cards   Swipe: see each card',
    ask: 'Ask', together: 'The three together', aloud: 'Read this out', wait: 'They are putting their heads together...', turning: 'Turning...',
    fixed: ['Yesterday gave you {a}. Today holds {b}. Tomorrow leaves room for {c}.', '{a}, {b}, {c}: put side by side, they make a good little story. Which part will you tell first?', 'Take {a} from yesterday, add {b} today, and keep a chair free for {c} tomorrow.'],
  },
  zh: {
    days: ['昨天', '今天', '明天'], me: '给你的三张牌', friend: '为朋友翻牌', fun: '只是好玩', friendSay: '每张牌，问一个问题', met: '见过{n}张，共24张', none: '24张牌等你认识', all: '24张牌都见过了', newCard: '新牌',
    today: '你今天的牌', todayFriend: '今天的牌', soon: '明天再来三张', play: '再玩三张', playSay: '不算在24张里',
    keys: '轻点：翻牌   滑动：为朋友翻', keysToday: '轻点：再玩三张   滑动：再看一遍', keysFriend: '轻点：翻牌   滑动：只给自己', keysBack: '轻点：翻牌   上滑：刚才的牌   下滑：换人', keysTurn: '轻点：快一点',
    keysNext: '轻点：下一张', keysMore: '轻点：下一张   滑动：往回看', keysLast: '轻点：三张一起看   滑动：往回看', keysWait: '轻点：不等了', keysDone: '轻点：换新牌   滑动：逐张看',
    ask: '问一问', together: '三张一起看', aloud: '念给朋友听', wait: '三张牌正在商量……', turning: '正在翻……',
    fixed: ['昨天给了你{a}。今天有{b}。明天留着位置给{c}。', '{a}、{b}、{c}，放在一起就是一个小故事。你想先讲哪一段？', '带上昨天的{a}，加上今天的{b}，再为明天的{c}留一把椅子。'],
  },
};
const TRAD = Object.fromEntries([...'给张为问听点动换刚着个讲带阳来温谁让进没时么静选愿说许过桥后钥开经会门对变条缓灯笼够盏头这风树见长里帮儿阵顺锁难鸟调脑现轻们该满级计划铃铛还声响种从处养话题边写几伞撑筝纯间议稳鲸鱼总猫懒简体认识发兴欢晒远两试诀绕爱举别顿饭顶飞轮随烧缝请浇记钱万线觉飘转错雾气潜钟属于占'].map((c, i) => [c, '給張為問聽點動換剛著個講帶陽來溫誰讓進沒時麼靜選願說許過橋後鑰開經會門對變條緩燈籠夠盞頭這風樹見長裡幫兒陣順鎖難鳥調腦現輕們該滿級計劃鈴鐺還聲響種從處養話題邊寫幾傘撐箏純間議穩鯨魚總貓懶簡體認識發興歡曬遠兩試訣繞愛舉別頓飯頂飛輪隨燒縫請澆記錢萬線覺飄轉錯霧氣潛鐘屬於佔'[i]]));

// ---- the pictures: line art on a square from -50 to 50, the middle at 0,0
const L = (light, width, ...path) => ({ path, line: light, width });                       // straight strokes
const S = (light, width, ...path) => ({ path, line: light, width, smooth: true });         // soft strokes
const A = (fill, ...area) => ({ area, fill, line: 14, width: 2.2 });                       // a closed shape with an outline
const B = (fill, ...area) => ({ ...A(fill, ...area), smooth: true });
const O = (x, y, r, fill, line = 14) => ({ circle: [x, y, r], fill, line, width: 2.2 });
const dot = (x, y, r = 1.8, fill = 13) => ({ circle: [x, y, r], fill });
const spark = (x, y, r, fill = 13) => ({ area: [x, y - r, x + r * 0.2, y - r * 0.2, x + r, y, x + r * 0.2, y + r * 0.2, x, y + r, x - r * 0.2, y + r * 0.2, x - r, y, x - r * 0.2, y - r * 0.2], fill });
const round = (n, r1, r2, make, from = 0) => Array.from({ length: n }, (_, i) => { const a = ((from + (i * 360) / n) * Math.PI) / 180, s = Math.sin(a), c = -Math.cos(a); return make(s * r1, c * r1, s * r2, c * r2, i, a); });
const at = (x, y, group, scale = 1, turn = 0) => ({ group, at: [x, y], scale, turn });
const water = (y, light = 7) => [S(light, 1.8, -46, y, -34, y - 3, -22, y, -10, y + 3, 2, y, 14, y - 3, 26, y, 38, y + 3, 46, y)];

// name, picture, a kind line, a question for a friend, a few words for the fixed reading; then the words in Chinese
const CARDS = [
  ['Sun', [...round(12, 27, 45, (x, y, u, v, i, a) => (i % 2 ? S(9, 2, x, y, (x + u) / 2 + Math.cos(a) * 3, (y + v) / 2 + Math.sin(a) * 3, u * 0.96, v * 0.96) : { area: [x - Math.cos(a) * 5, y - Math.sin(a) * 5, u * 1.05, v * 1.05, x + Math.cos(a) * 5, y + Math.sin(a) * 5], fill: 11 })), O(0, 0, 21, 1), S(13, 2, -11, -4, -7, -7, -3, -4), S(13, 2, 3, -4, 7, -7, 11, -4), S(13, 2, -9, 6, 0, 12, 9, 6)],
    'You bring more warmth than you think.', 'Who made you smile lately?', 'a warm light', '太阳', '你带来的温暖，比你想的多。', '最近谁让你笑了？', '一束暖光'],
  ['Moon', [B(1, 8, -42, -16, -36, -34, -14, -34, 14, -16, 36, 12, 42, 30, 32, 38, 20, 20, 24, 2, 16, -7, 0, -5, -18, 4, -32), S(12, 2, -27, -2, -22, 2, -16, -1), S(12, 2, -18, 17, -11, 21, -4, 18), spark(24, -10, 12), spark(38, 6, 5, 9), dot(-38, -34), dot(40, -36), dot(12, 2, 1.4, 9)],
    'Slow evenings count as progress too.', 'What do you do when nobody needs you?', 'a quiet hour', '月亮', '慢慢的夜晚，也是在前进。', '没人找你时，你做什么？', '一段安静时光'],
  ['Star', [spark(0, -12, 34, 14), at(0, -12, [spark(0, 0, 19, 8)], 1, 45), { circle: [0, -12, 6], fill: 0 }, dot(0, -12, 3, 15), spark(-34, -36, 6, 9), spark(36, -32, 7, 9), spark(-32, 10, 5, 9), S(8, 2, -46, 40, -20, 30, 8, 36, 28, 28, 46, 33), S(6, 1.8, -40, 48, -10, 40, 20, 45, 44, 40)],
    'Pick one small wish and say it aloud.', 'What did you wish for as a child?', 'one small wish', '星星', '选一个小小的愿望，说出来。', '小时候你许过什么愿？', '一个小愿望'],
  ['Bridge', [S(14, 2.6, -48, 8, -24, -8, 0, -14, 24, -8, 48, 8), S(14, 2.2, -48, 0, -24, -17, 0, -23, 24, -17, 48, 0), ...[-36, -24, -12, 0, 12, 24, 36].map((x) => L(9, 1.8, x, -21 + x * x * 0.0095, x, -13 + x * x * 0.0095)), { arc: [0, 22, 26, -88, 88], line: 12, width: 2.2 }, L(12, 2.2, -48, 9, -48, 24, -27, 22), L(12, 2.2, 48, 9, 48, 24, 27, 22), ...water(32), ...water(41, 5), O(28, -36, 7, 3, 10)],
    'Take the first step. The rest is a walk.', 'Who would you like to walk over to?', 'a step across', '桥', '先走一步，后面就是散步。', '你想走过去找谁？', '跨出去的一步'],
  ['Key', [at(0, 0, [O(0, -26, 17, 1), O(0, -26, 8, 0, 10), dot(0, -26, 2.5), A(4, -3.5, -9, 3.5, -9, 3.5, 40, -3.5, 40), A(4, 3.5, 22, 15, 22, 15, 28, 9, 28, 9, 33, 15, 33, 15, 39, 3.5, 39), ...round(3, 17, 23, (x, y) => O(x, y - 26, 3.2, 0, 11), -90).slice(0, 3)], 1, 28), spark(-30, 26, 7, 9), spark(34, -34, 5, 8), dot(-38, -8), dot(30, 38)],
    'You already have what opens this.', 'Which door would you open first?', 'the right key', '钥匙', '能打开它的，你已经有了。', '你会先打开哪扇门？', '那把对的钥匙'],
  ['River', [A(2, -48, -14, -24, -42, -10, -24, 8, -46, 34, -12, 48, -14), L(8, 1.8, -31, -34, -24, -28, -18, -34), L(8, 1.8, 0, -36, 8, -30, 15, -36), S(14, 2.4, -6, -13, 10, -4, -14, 8, -30, 22, -34, 48), S(14, 2.4, 4, -13, 24, -3, 10, 10, 4, 24, 20, 48), S(8, 1.8, 4, -4, 0, 6, -14, 18, -18, 32), S(8, 1.8, -8, 24, -8, 36, -2, 46), ...[[34, 14], [42, 26]].flatMap(([x, y]) => [L(9, 2, x, y, x, y + 12), B(3, x, y - 16, x + 7, y, x, y + 4, x - 7, y)])],
    'It moves, even where it looks still.', 'What has changed for you this year?', 'an easy flow', '河流', '看着不动的地方，也在流。', '今年你有什么变化？', '一条缓缓的河'],
  ['Lantern', [S(12, 2, -9, -36, 0, -49, 9, -36), A(4, -10, -36, 10, -36, 15, -27, -15, -27), B(2, -15, -27, 15, -27, 23, 2, 15, 28, -15, 28, -23, 2), A(4, -16, 28, 16, 28, 12, 36, -12, 36), B(12, 0, -13, 8, 4, 6, 15, 0, 18, -6, 15, -8, 4), B(0, 0, 4, 3, 11, 0, 15, -3, 11), ...round(10, 33, 43, (x, y, u, v, i) => (i % 5 ? L(7, 2, x, y, u, v) : dot(0, 0, 0, 0)), 0), L(9, 2, 0, 36, 0, 47)],
    'A little light is enough for the next step.', 'Who lights the way for you?', 'a small light', '灯笼', '一点点光，就够走下一步。', '谁为你照过路？', '一盏小灯'],
  ['Mountain', [O(20, -30, 11, 3, 10), A(1, -48, 34, -6, -34, 14, 0, 22, -10, 48, 34), A(5, -6, -34, -17, -14, -10, -18, -5, -11, 1, -18, 7, -12), S(10, 2, -14, 34, 2, 26, -12, 16, 0, 8, -6, 0), L(12, 2, -6, -34, -6, -46), A(12, -6, -46, 5, -43, -6, -39), L(8, 2, -48, 42, 48, 42), S(6, 1.8, 22, 12, 28, 22, 34, 28)],
    'Look back once. See how high you are.', 'What was a hard climb you are proud of?', 'a good view', '高山', '回头看看，你已经这么高了。', '哪次攀登让你自豪？', '一片好风景'],
  ['Tree', [B(2, -34, -6, -36, -26, -16, -44, 4, -46, 26, -36, 37, -16, 28, 2, 6, 4, -16, 6), S(13, 3, -7, 40, -3, 20, -2, -4), S(13, 3, 8, 40, 4, 20, 3, -4), S(11, 2, -2, 2, -12, -10, -20, -14), S(11, 2, 3, 0, 14, -12, 22, -16), S(11, 2, 0, -4, 1, -20, -4, -32), ...[[-24, -24], [-10, -34], [12, -34], [26, -24], [-26, -8], [10, -20], [-12, -20]].map(([x, y]) => dot(x, y, 2.6)), S(9, 2, -7, 40, -20, 44, -34, 43), S(9, 2, 8, 40, 20, 45, 36, 43), S(9, 2, 0, 38, 1, 48)],
    'You are growing below the ground too.', 'Where do you feel most at home?', 'deep roots', '大树', '看不见的根，也在生长。', '在哪里你最像在家？', '深深的根'],
  ['Boat', [L(14, 2.4, 0, -44, 0, 14), { ...A(1, 4, -40, 32, 8, 4, 8) }, { ...A(1, -4, -30, -26, 8, -4, 8) }, B(2, -38, 14, 0, 17, 40, 14, 26, 30, -22, 30), A(12, 0, -44, 12, -41, 0, -37), ...water(37), ...water(45, 5), S(9, 1.8, -42, -26, -37, -31, -33, -26, -28, -31, -24, -26)],
    'Let the wind do some of the work.', 'Where would you sail for one day?', 'a good wind', '小船', '有些路，让风来帮忙。', '能出航一天，你想去哪儿？', '一阵顺风'],
  ['Door', [{ ...A(1, -26, 42, -26, -20, 0, -46, 26, -20, 26, 42), smooth: false }, A(0, -16, 42, -16, -14, 0, -30, 16, -14, 16, 42), { area: [-16, 42, -16, -14, 0, -22, 0, 34], fill: 2, line: 14, width: 2.2 }, dot(-4, 12, 2.4), ...[[4, 42, 38], [9, 36, 30], [13, 26, 18]].map(([x, y]) => L(8, 1.8, x, 42, x, y - 34)), L(10, 2.2, -42, 42, 42, 42), spark(8, -6, 6), S(8, 1.8, -36, 42, -38, 28, -33, 18), S(8, 1.8, 36, 42, 38, 28, 33, 18), dot(-33, 16), dot(33, 16)],
    'It is not locked. Try the handle.', 'What would you start if it were easy?', 'an open door', '门', '门没有锁，推推看。', '如果不难，你想开始什么？', '一扇开着的门'],
  ['Bird', [B(1, -34, -4, -26, -14, -14, -12, 2, 0, 22, 8, 40, 22, 14, 22, -10, 16, -24, 6), B(2, -10, -2, 4, -30, 28, -42, 26, -20, 14, 6), S(9, 1.8, 0, -4, 10, -20, 22, -32), S(9, 1.8, 6, 2, 14, -10, 24, -20), dot(-25, -6, 2.2, 15), L(14, 2.2, -34, -7, -44, -3, -33, -1), S(8, 1.8, -44, 36, -30, 30, -14, 36, 0, 42, 14, 38), spark(-34, -36, 6, 8)],
    'Sing first. The tune comes on the way.', 'What song is in your head?', 'a light song', '小鸟', '先开口唱，调子会跟上。', '你脑子里现在是哪首歌？', '一首轻快的歌'],
  ['Cup', [B(2, -26, -10, 26, -10, 24, 12, 12, 30, -12, 30, -24, 12), B(0, -26, -10, -16, -5, 0, -3, 16, -5, 26, -10, 16, -15, 0, -17, -16, -15), S(13, 2.4, 25, -4, 41, -6, 38, 14, 20, 17), S(11, 2.2, -34, 36, 0, 42, 34, 36), S(9, 2, -10, -22, -15, -30, -8, -38, -12, -47), S(9, 2, 6, -22, 1, -30, 8, -38, 4, -47), S(8, 1.8, -14, 8, 0, 12, 14, 8)],
    'Pour one for yourself as well.', 'Who should we have tea with?', 'a full cup', '茶杯', '也给自己倒一杯。', '我们该和谁一起喝茶？', '满满一杯'],
  ['Ladder', [at(0, 4, [L(14, 2.4, -12, 42, -7, -40), L(14, 2.4, 12, 42, 7, -40), ...[34, 21, 8, -5, -18, -31].map((y) => L(12, 2.2, -8 - (y + 40) * 0.055, y, 8 + (y + 40) * 0.055, y))], 1, 14), B(1, 4, -30, 7, -39, 14, -39, 20, -47, 31, -45, 34, -38, 43, -37, 46, -29, 40, -24, 10, -24), spark(-28, -30, 7), spark(-36, -6, 4, 8), dot(-20, -44), L(8, 2, -46, 47, 46, 47)],
    'One rung is a fine plan for a day.', 'What is your next small step?', 'one more rung', '梯子', '一天一级，就是好计划。', '你的下一小步是什么？', '再上一级'],
  ['Bell', [S(12, 2.2, -6, -36, 0, -46, 6, -36), B(1, 0, -36, 15, -27, 20, 0, 30, 20, 0, 23, -30, 20, -20, 0, -15, -27), S(10, 2, -20, 4, 0, 8, 20, 4), O(0, 30, 6.5, 9), S(9, 2, 34, -22, 40, -8, 40, 4), S(9, 2, -34, -22, -40, -8, -40, 4), S(6, 2, 42, -30, 49, -10, 48, 8), S(6, 2, -42, -30, -49, -10, -48, 8), spark(0, -10, 8, 11)],
    'Good news likes to be told. Ring it.', 'What good news have you kept quiet?', 'a clear note', '铃铛', '好消息，就该说出来。', '有什么好消息还没说？', '一声清响'],
  ['Seed', [L(9, 2, -46, 10, -8, 10), L(9, 2, 8, 10, 46, 10), B(4, 0, 14, 11, 24, 7, 38, 0, 42, -7, 38, -11, 24), S(9, 1.8, 2, 20, 4, 28, 1, 35), S(14, 2.6, 0, 14, -2, 0, 2, -14, 0, -24), B(4, 0, -12, 12, -28, 30, -28, 20, -12), B(4, 0, -22, -10, -40, -28, -40, -18, -24), S(6, 1.8, -8, 40, -18, 44, -24, 48), S(6, 1.8, 8, 40, 18, 44, 24, 48), dot(-30, 24, 1.5, 7), dot(28, 22, 1.5, 7), dot(-22, 34, 1.5, 7), dot(34, 38, 1.5, 7), O(34, -40, 5, 9, 9)],
    'Small and slow is how forests begin.', 'What are you growing right now?', 'a small beginning', '种子', '森林也是从小处开始的。', '你现在正在培养什么？', '一个小小的开始'],
  ['Fire', [B(1, 4, -48, 9, -32, 18, -20, 21, -28, 28, -6, 24, 16, 8, 27, -10, 27, -25, 14, -26, -6, -18, -22, -13, -12, -4, -28), B(9, 4, -16, 13, 3, 10, 18, 1, 23, -9, 18, -10, 5, -4, 7), L(13, 3.4, -32, 42, 28, 28), L(13, 3.4, 32, 42, -28, 28), dot(-26, -30, 1.8, 10), dot(28, -34, 1.8, 10), dot(18, -44, 1.4, 8), dot(-36, -10, 1.4, 8)],
    'Come closer. There is room here.', 'What could you talk about all night?', 'a place by the fire', '篝火', '靠近一点，这里有位置。', '什么话题你能聊一整夜？', '火边的位置'],
  ['Letter', [at(0, 0, [A(1, -38, -24, 38, -24, 38, 26, -38, 26), L(9, 2, -38, 26, -10, 2), L(9, 2, 38, 26, 10, 2), L(14, 2.4, -38, -24, 0, 10, 38, -24), O(0, 9, 9, 5), { icon: 'heart', at: [0, 9.500], size: 10, light: 14, width: 1.5 }], 1, -8), S(8, 1.8, -44, 40, -28, 36, -14, 41, 2, 37), spark(36, -38, 6, 9), dot(-38, -38)],
    'Write three words to someone today.', 'Who would love a message from you?', 'a few kind words', '信', '今天给某人写三个字吧。', '谁会想收到你的消息？', '几句暖心话'],
  ['Umbrella', [S(13, 2.6, 0, -30, 0, 30, 5, 38, 13, 36, 14, 28), { area: [-40, 2, -34, -20, -16, -34, 0, -37, 16, -34, 34, -20, 40, 2, 27, -5, 13, 2, 0, -5, -13, 2, -27, -5], smooth: true, fill: 1, line: 14, width: 2.2 }, S(9, 1.8, 0, -36, -11, -18, -13, 1), S(9, 1.8, 0, -36, 11, -18, 13, 1), L(12, 2.2, 0, -37, 0, -45), ...[[-34, 16], [-24, 30], [-38, 38], [30, 14], [38, 30], [-14, 16], [26, 42]].map(([x, y]) => L(8, 2, x, y, x - 3, y + 8))],
    'Rain is a good reason to stand close.', 'Who would you share it with?', 'a dry corner', '雨伞', '下雨，是靠近一点的理由。', '你想和谁共撑一把伞？', '一处不淋雨的角落'],
  ['Kite', [at(8, -14, [A(1, 0, -30, 20, -4, 0, 28, -20, -4), L(9, 1.8, 0, -30, 0, 28), L(9, 1.8, -20, -4, 20, -4), dot(8, -10, 2.4), dot(-8, -10, 2.4), S(12, 1.8, -7, 5, 0, 10, 7, 5)], 1, 24), S(11, 1.8, -4, 12, -14, 24, -4, 34, -18, 42, -30, 48), ...[[-12, 22], [-7, 34], [-19, 42]].map(([x, y]) => A(5, x - 5, y - 3, x + 5, y + 3, x + 5, y - 3, x - 5, y + 3)), S(6, 1.8, -46, -30, -36, -34, -26, -30), S(6, 1.8, 22, 34, 32, 30, 44, 34)],
    'Hold on lightly. It wants to play.', 'What did you last do just for fun?', 'time to play', '风筝', '轻轻拉着，它想玩。', '上次纯粹为了好玩，你做了什么？', '玩耍的时间'],
  ['Lighthouse', [A(2, -9, -22, 9, -22, 14, 32, -14, 32), L(9, 2, -11, -4, 11, -4), L(9, 2, -12.5, 14, 12.5, 14), A(0, -7, -34, 7, -34, 7, -22, -7, -22), A(5, -10, -34, 0, -44, 10, -34), dot(0, -28, 3.5, 15), { area: [10, -29, 48, -42, 48, -18], fill: 1 }, { area: [-10, -29, -48, -42, -48, -18], fill: 1 }, S(12, 2.2, -34, 40, -18, 31, 0, 33, 20, 31, 34, 40), ...water(46, 6), A(4, -4, 32, -4, 24, 4, 24, 4, 32)],
    'Someone steers by you, quietly.', 'Whose advice do you trust?', 'a steady light', '灯塔', '有人悄悄看着你的光走。', '你信得过谁的建议？', '一束稳稳的光'],
  ['Whale', [B(1, -42, 2, -36, -14, -14, -22, 10, -16, 26, 0, 36, -4, 32, 12, 8, 24, -22, 22), B(3, 34, 2, 30, -14, 40, -18, 42, -8, 49, -14, 48, 0), S(9, 1.8, -41, 8, -26, 12, -10, 10), dot(-27, 0, 2.4, 15), S(10, 2, -14, -24, -16, -34, -24, -38), S(10, 2, -14, -24, -12, -34, -4, -38), dot(-26, -44, 1.6), dot(-2, -44, 1.6), S(8, 1.8, -8, 14, -2, 20, 6, 16), ...water(34), ...water(43, 5)],
    'Big things can move gently.', 'What big idea do you carry around?', 'a deep breath', '鲸鱼', '再大的事，也可以轻轻来。', '你心里有什么大想法？', '一口深呼吸'],
  ['Hourglass', [L(14, 3, -24, -42, 24, -42), L(14, 3, -24, 42, 24, 42), B(1, -19, -40, 19, -40, 17, -20, 3, 0, 17, 20, 19, 40, -19, 40, -17, 20, -3, 0, -17, -20), { area: [-12, -18, 12, -18, 0, -2], fill: 9 }, L(12, 1.8, 0, -2, 0, 28), { area: [-15, 38, -8, 30, 0, 25, 8, 30, 15, 38], smooth: true, fill: 9 }, L(8, 2, -28, -40, -28, 40), L(8, 2, 28, -40, 28, 40)],
    'There is time for one more look.', 'What do you never have enough time for?', 'an unhurried moment', '沙漏', '还来得及，再看一眼。', '什么事你总嫌时间不够？', '一刻不慌不忙'],
  ['Cat', [S(13, 2.6, 18, 34, 38, 32, 38, 12, 28, 6, 32, -4), B(1, -4, -12, 12, 0, 21, 20, 20, 38, -20, 38, -20, 18, -14, 0), { area: [-22, -14, -23, -40, -11, -31, 3, -31, 15, -40, 14, -14, 4, -4, -12, -4], fill: 1, line: 14, width: 2.2 }, S(13, 2, -15, -19, -11, -22, -7, -19), S(13, 2, -1, -19, 3, -22, 7, -19), A(12, -6, -14, -2, -14, -4, -11), L(8, 1.5, -18, -12, -30, -14), L(8, 1.5, -18, -9, -29, -7), L(8, 1.5, 10, -12, 22, -14), L(8, 1.5, 10, -9, 21, -7), S(10, 2, -8, 38, -9, 28, -6, 22), S(10, 2, 6, 38, 7, 28, 4, 22), L(8, 2, -44, 40, 44, 40)],
    'Resting is also doing something well.', 'What is your best way to do nothing?', 'a soft spot in the sun', '猫', '好好休息，也是一种本事。', '你最会怎么偷懒？', '阳光里的一角'],
];
/** Two more kind lines and one more question for each card, in the same order: they take turns, so that a card met again says something new. */
const MORE = [
  ['Shine first, plan later.', 'Someone is glad you came in today.', 'Where is your favourite sunny spot?', '先发光，再计划。', '今天有人因为你来了而高兴。', '你最喜欢在哪里晒太阳？'],
  ['Half of it is still the whole moon.', 'Let one thing wait until morning.', 'What keeps you awake in a good way?', '只见一半，也是整个月亮。', '有一件事，可以等到明早。', '什么事让你开心得睡不着？'],
  ['Small lights are seen from far away.', 'Look up once before you go in.', 'Who is a star in your eyes?', '小小的光，远处也看得见。', '进门前，抬头看一眼。', '谁是你心里的明星？'],
  ['Both sides are nearer than they look.', 'Stop in the middle. Enjoy the view.', 'Which two friends of yours should meet?', '两岸比看上去更近。', '在桥中间停一停，看看风景。', '你的哪两位朋友该认识一下？'],
  ['Try the small key first.', 'Some doors open with a kind word.', 'What is your secret for a good day?', '先试试那把小钥匙。', '有些门，一句好话就能打开。', '你过好一天的秘诀是什么？'],
  ['Go around the stone, not through it.', 'Even a river takes the scenic route.', 'Where do you like to walk by the water?', '遇到石头，绕过去就好。', '河流也爱走风景好的路。', '你喜欢在哪里的水边散步？'],
  ['Hold it a little higher. Others see too.', 'Warm light makes any table a feast.', 'What do you like most about evenings?', '举高一点，别人也看得见。', '暖暖的灯下，每顿饭都是大餐。', '夜晚你最喜欢什么？'],
  ['Rest is part of the way up.', 'Nobody climbs in a straight line.', 'What would you shout from the top?', '歇一歇，也是在往上走。', '没有人是直直地爬上去的。', '到了山顶，你会喊什么？'],
  ['Stand still. The birds come to you.', 'Last year is a ring inside you now.', 'What did you like to climb as a child?', '站着不动，小鸟会飞过来。', '去年，已经是你的一圈年轮。', '小时候你爱爬什么？'],
  ['A slow boat sees more fish.', 'You may turn around at any time.', 'Who would be in your boat?', '船慢一点，看见的鱼更多。', '随时都可以掉头。', '你的船上会有谁？'],
  ['Knock. Somebody is putting the kettle on.', 'Leave it open a little for a friend.', 'Whose door is always open for you?', '敲敲门，有人正在烧水泡茶。', '留一条缝，给朋友。', '谁的门总是为你开着？'],
  ['Your own voice is the right one.', 'Look at it once from above.', 'Where would you fly for lunch?', '你自己的声音，就是最好的。', '从高处再看一眼。', '你想飞到哪里吃午饭？'],
  ['Nothing is urgent until it is empty.', 'The best talks start with a cup.', 'What always warms you up?', '喝完之前，什么都不急。', '最好的聊天，从一杯茶开始。', '什么总能让你暖起来？'],
  ['The view gets better at step two.', 'Ask someone to hold it for you.', 'Who has held the ladder for you?', '到第二级，风景就更好了。', '请人帮你扶一下。', '谁帮你扶过梯子？'],
  ['Say it once, and say it clearly.', 'Time for a break. That was the bell.', 'What sound do you love?', '说一次，说清楚。', '该休息了，铃声响了。', '你最爱听什么声音？'],
  ['Water it, then leave it alone.', 'You planted more than you remember.', 'What would you plant for a friend?', '浇点水，然后让它自己长。', '你种下的，比你记得的多。', '你会为朋友种点什么？'],
  ['Add one log and tell one more story.', 'A small spark did all this.', 'What story do you always tell?', '添一根柴，再讲一个故事。', '这一切，都来自一点小火花。', '你总爱讲哪个故事？'],
  ['A short note is still a letter.', 'Say the nice thing you only thought.', 'What was the best message you ever got?', '短短几句，也是一封信。', '心里想的好话，说出来吧。', '你收到过的最好的消息是什么？'],
  ['Puddles are free. Pick a good one.', 'Take it along, just in case.', 'What do you like to do when it rains?', '水坑不要钱，挑一个踩踩。', '带上它，以防万一。', '下雨天你爱做什么？'],
  ['Give it more string than you think.', 'A little headwind is what lifts it.', 'What makes you feel light?', '线，可以再放长一点。', '有点逆风，才飞得起来。', '什么让你觉得轻飘飘的？'],
  ['Stay where you are. You are easy to find.', 'Turn slowly and miss nothing.', 'Who do you call when it gets foggy?', '待在原地，大家都找得到你。', '慢慢转，什么都不会错过。', '起雾的时候，你会找谁？'],
  ['Come up for air. Then dive again.', 'Sing low. Friends hear it far away.', 'What could you do for hours?', '上来换口气，再潜下去。', '轻轻地唱，朋友很远也听得见。', '什么事你能做上几个小时？'],
  ['Turn it over and start again.', 'One slow minute is worth ten fast ones.', 'Which hour of the day is yours?', '翻过来，重新开始。', '慢慢的一分钟，抵得上匆忙的十分钟。', '一天里哪个小时最属于你？'],
  ['Find the warm spot and defend it.', 'Curious first, careful second.', 'What would your cat say about you?', '找到暖和的地方，占住它。', '先好奇，再小心。', '你的猫会怎么说你？'],
];
const ROMAN = (n) => [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, '');
/** The words of a card; `turn` says which of its lines and questions is up. */
const wordsOf = (i, turn = 0) => { const c = CARDS[i], m = MORE[i], k = zh ? 1 : 0, t = (x) => (k ? turned(x).replace(/。$/, '') : x); return { name: t(c[k ? 5 : 0]), line: t([c[k ? 6 : 2], m[k * 3], m[k * 3 + 1]][turn % 3]), ask: t([c[k ? 7 : 3], m[k * 3 + 2]][turn % 2]), gift: t(c[k ? 8 : 4]) }; };

// ---- the cards themselves, 140 x 228, the middle at 0,0
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const frame = (light, wide = 1) => [{ box: [-70 * wide, -114, 140 * wide, 228], round: 12 * wide, fill: 0, line: light, width: 2.5 }, ...(wide > 0.3 ? [{ box: [-63 * wide, -107, 126 * wide, 214], round: 7 * wide, line: Math.max(3, light - 8), width: 1.5 }] : [])];
function face(i, light = 14) {
  const curls = CORNERS.map(([a, b]) => S(8, 1.5, a * 57, b * 86, a * 55, b * 99, a * 42, b * 101));
  return [...frame(light), ...curls, { text: ROMAN(i + 1), at: [0, -88], size: 18, align: 'center', light: 11, bold: true }, at(0, 2, CARDS[i][1], 1.18), L(6, 1.5, -34, 86, -9, 86), L(6, 1.5, 9, 86, 34, 86), spark(0, 86, 6, 10)];
}
function back(light) {
  const soft = Math.max(4, light - 7);
  return [...frame(light), ...CORNERS.flatMap(([a, b]) => [{ arc: [a * 63, b * 107, 24, 0, 360], line: soft, width: 1.2 }]).map((s, i) => ({ ...s, arc: [...s.arc.slice(0, 3), [90, 180, 270, 0][i], [180, 270, 360, 90][i]] })),
    { area: [0, -78, 44, 0, 0, 78, -44, 0], fill: 1, line: soft, width: 1.5 }, ...round(16, 23, 31, (x, y, u, v) => L(soft, 1.5, x, y, u, v)), { circle: [0, 0, 19], fill: 0, line: light, width: 1.8 },
    S(light, 1.8, -13, 0, 0, -9, 13, 0), S(light, 1.8, -13, 0, 0, 9, 13, 0), { circle: [0, 0, 4.5], fill: light }, spark(0, -52, 8, light - 2), spark(0, 52, 8, light - 2)];
}

// ---- the game
let w, zh, turned = (s) => s, friend = false, cards = [], open = 0, seen = [], news = [], look = 0, view = 'deal', reading = '', before = null, timer = null, step = 0, turnNo = 0;
// which line each card shows; the deal that counts today, and whether this is another one, for play
let lines = [], turns = {}, today = null, play = false, day = '';
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const any = (list) => list[Math.floor(Math.random() * list.length)];
const dayOf = (g) => g.now().toDateString();
const stop = () => { clearTimeout(timer); timer = null; };
/** New cards face down. The first of a day are today's, with a new face among them while there are any. */
function deal() {
  play = Boolean(today);
  const all = CARDS.map((_, i) => i).filter((i) => !cards.includes(i)), unmet = play ? [] : all.filter((i) => !seen.includes(i));
  cards = [];
  while (cards.length < 3) { const c = any(all.filter((i) => !cards.includes(i))); cards.push(c); }
  if (unmet.length && !cards.some((c) => unmet.includes(c))) cards[any([0, 1, 2])] = any(unmet);
  lines = []; open = 0; news = []; look = 0; view = 'deal'; reading = '';
}
/** Kept after each card, so that closing loses nothing: today's cards, and a round for play that is not over. */
function keep(g) {
  const now = { day, cards, open, lines, friend };
  if (!play) { today = now; g.save('today', now); } else g.save('table', now);
}
const put = (d) => { ({ cards, open, lines, friend } = d); reading = d.reading ?? ''; };
const isCard = (c) => Number.isInteger(c) && c >= 0 && c < CARDS.length;
/** A round that was kept, or null when it is damaged. */
const whole = (r) => (r && Array.isArray(r.cards) && r.cards.length === 3 && r.cards.every(isCard) && [1, 2, 3].includes(r.open) && Array.isArray(r.lines) && r.lines.length >= r.open && r.lines.every((n) => Number.isInteger(n) && n >= 0) ? r : null);
function newDay(g) {
  day = dayOf(g); before = null; cards = []; news = []; today = null; play = false; friend = g.load('friend', false);
  const kept = whole(g.load('today')), other = whole(g.load('table'));
  if (kept?.day === day) today = kept;
  if (!today) return deal();
  play = other?.day === day && other.open < 3; put(play ? other : today);
  look = open - 1; view = open < 3 ? 'card' : 'home'; if (!reading) reading = fixedReading();
}
const SPOTS = [[118, 116, -5], [288, 112, 0], [458, 116, 5]];

/** All three on the table while the next one turns: narrow, on its edge, narrow with its picture. */
function drawTurn(g) {
  const shapes = [];
  cards.forEach((c, i) => {
    const [x, y, turn] = SPOTS[i], next = i === open;
    const group = i < open ? face(c, 11) : !next ? back(8) : [[...frame(15, 0.55), { area: [0, -78, 23, 0, 0, 78, -23, 0], fill: 1, line: 9, width: 1.5 }, { area: [-13, 0, 0, -20, 13, 0, 0, 20], smooth: true, fill: 0, line: 15, width: 1.8 }, { circle: [0, 0, 4], fill: 15 }, spark(0, -52, 7), spark(0, 52, 7)],
      [L(15, 5, 0, -112, 0, 112), ...round(14, 30, 58, (a, b, u, v, k) => (k % 7 ? L(k % 2 ? 6 : 10, 2, a, b * 1.5, k % 2 ? u * 0.8 : u, v * (k % 2 ? 1.2 : 1.5)) : dot(0, 0, 0, 0))), spark(-34, -84, 9, 12), spark(38, 74, 11, 12), spark(32, -92, 5, 9), spark(-38, 88, 5, 9)], [...frame(15, 0.55), { group: CARDS[c][1], at: [0, 2], scale: 0.5 }]][step];
    shapes.push(at(x, y, group, 0.86, turn));
    shapes.push({ text: w.days[i], at: [x, 234], size: 20, align: 'center', light: next ? 14 : 8, bold: next });
  });
  g.draw({ shapes, bottom: w.keysTurn, words: `${w.days[open]}\n${w.turning}` });
}
/** The first look: the cards fanned out, and whom they are for. Once today's are turned, they lie here until midnight. */
function drawDeal(g) {
  const home = view === 'home', met = !seen.length ? w.none : seen.length < CARDS.length ? say(w.met, { n: seen.length }) : w.all, names = cards.map((c) => wordsOf(c).name);
  const title = home ? (friend ? w.todayFriend : w.today) : friend ? w.friend : play ? w.play : w.me, line = home ? w.soon : play ? w.playSay : friend ? w.friendSay : w.days.join(' · ');
  const card = (i, light) => (home ? face(cards[i], light) : back(light === 14 ? 14 : 8));
  const shapes = [at(92, 138, card(0, 9), 0.78, -14), at(214, 138, card(2, 9), 0.78, 14), at(153, 128, card(1, 14), 0.9)];
  shapes.push({ icon: home ? 'star' : friend ? 'people' : 'person', at: [318, 32], size: 26, light: 9 }, { text: title, at: [304, zh ? 82 : 94], size: 34, bold: true, room: 250, lines: 2 },
    { text: line, at: [305, zh ? 124 : 155], size: 18, light: 10, room: 264 },
    ...CARDS.map((_, i) => ({ box: [306 + (i % 12) * 21, i < 12 ? 176 : 198, 12, 17], round: 2.5, line: seen.includes(i) ? 13 : 5, width: 1.5, ...(seen.includes(i) ? { fill: 6 } : {}) })),   // every card met so far
    { text: `${w.fun} · ${met}`, at: [305, 238], size: 18, light: 8, room: 264 });
  g.draw({ shapes, bottom: home ? w.keysToday : before ? w.keysBack : friend ? w.keysFriend : w.keys, words: `${title}\n${home ? `${names.join(', ')}. ${line}` : friend || play ? line : w.days.join(', ')}\n${w.fun}. ${met}` });
}
function drawCard(g) {
  const c = wordsOf(cards[look], lines[look]), shapes = [at(110, 127, face(cards[look], 15), 1.06)];
  shapes.push({ text: w.days[look], at: [218, 42], size: 20, light: 9 }, ...[0, 1, 2].map((i) => (i < open ? { circle: [512 + i * 18, 42, 4.5], fill: i === look ? 15 : 6 } : { circle: [512 + i * 18, 42, 4.5], line: 6, width: 1.5 })));
  if (news.includes(cards[look])) shapes.push(spark(zh ? 432 : 436, 42, 9, 15), { text: w.newCard, at: [492, 42], size: 18, align: 'right', light: 12 });
  shapes.push({ text: c.name, at: [217, 88], size: 46, bold: true, room: 340 }, L(4, 2, 219, 122, 556, 122));
  if (friend) shapes.push({ icon: 'speech', at: [230, 150], size: 22, light: 9 }, { text: w.ask, at: [248, 149], size: 20, light: 9 });
  shapes.push({ text: friend ? c.ask : c.line, at: [218, friend ? 200 : 178], size: 28, light: 14, room: 338, lines: 2 });
  const bottom = view === 'again' ? w.keysDone : open > 2 ? w.keysLast : open > 1 ? w.keysMore : w.keysNext;
  g.draw({ shapes, bottom, words: `${w.days[look]}: ${c.name}\n${friend ? `${w.ask}: ${c.ask}` : c.line}` });
}
/** The three fanned out, and what they say together. */
function drawReading(g) {
  const shapes = [at(70, 126, face(cards[0], 9), 0.62, -14), at(200, 126, face(cards[2], 9), 0.62, 14), at(135, 116, face(cards[1], 14), 0.72)];
  const size = reading.length > (zh ? 50 : 100) ? 20 : 23;
  shapes.push(...cards.map((c, i) => ({ text: wordsOf(c).name, at: [[52, 135, 218][i], 232], size: 18, light: 9, align: 'center', room: 86 })));
  shapes.push({ text: friend ? w.aloud : w.together, at: [290, 36], size: 20, light: 9 }, L(4, 2, 291, 56, 556, 56));
  if (reading) shapes.push({ text: reading, at: [290, 148], size, room: 278, lines: size > 20 ? 6 : 7 }, { text: w.fun, at: [290, 245], size: 18, light: 7 });
  else shapes.push(...[0, 1, 2].map((i) => spark(330 + i * 44, 116, i === step ? 18 : 9, i === step ? 15 : 7)), { text: w.wait, at: [290, 178], size: 22, light: 10, room: 270, lines: 2 });
  g.draw({ shapes, bottom: reading ? w.keysDone : w.keysWait, words: `${friend ? w.aloud : w.together}\n${cards.map((c) => wordsOf(c).name).join(', ')}\n${reading || w.wait}` });
}
const draw = (g) => ({ home: drawDeal, deal: drawDeal, turning: drawTurn, card: drawCard, again: drawCard, reading: drawReading })[view](g);

/** A card turns in three pictures; a tap goes straight to its face. */
function turnCard(g) {
  stop(); view = 'turning'; step = 0; draw(g);
  const more = () => { if (step < 2) { step++; draw(g); timer = setTimeout(more, 300); } else show(g); };
  timer = setTimeout(more, 300);
}
function show(g) {
  const c = cards[open], key = `${friend ? 'ask' : 'line'}${c}`;
  if (!play && !seen.includes(c)) { news.push(c); seen.push(c); g.save('seen', seen); }
  lines[open] = Number.isInteger(turns[key]) ? Math.abs(turns[key]) : 0; turns[key] = lines[open] + 1; g.save('turns', turns);
  stop(); look = open; open++; view = 'card'; before = null; keep(g); draw(g);
}

function fixedReading() {
  const [a, b, c] = cards.map((i) => wordsOf(i).gift), text = say(w.fixed[(cards[0] + cards[1] + cards[2]) % 3], { a, b, c });
  return text.charAt(0).toUpperCase() + text.slice(1).replace(/。$/, '');
}
const NOT_HERE = /\b(?:die|dies|dying|dead|deaths?|kill\w*|ill|illness\w*|sick\w*|disease\w*|health\w*|cancer|doctor|pregnan\w*|money|rich|wealth\w*|debts?|invest\w*|lottery|salary|fortune)\b|死|病|健康|医|醫|钱|錢|财|財|投资|投資|彩票|怀孕|懷孕/i;
/** The model's words, when they fit the display and the game; '' when they do not. */
function tidy(answer) {
  let text = String(answer).replace(/[*_#`>]|\p{Extended_Pictographic}/gu, '').replace(/\s+/g, ' ').replace(/^["“'\s]+|["”'\s]+$/g, '').trim();
  const most = zh ? 78 : 170;
  if (text.length > most) text = /^.*[.!?。！？]/.exec(text.slice(0, most))?.[0] ?? '';
  return text.length > 15 && !NOT_HERE.test(text) ? text.replace(/。$/, '') : '';
}
async function readAll(g) {
  const mine = ++turnNo, late = () => mine !== turnNo;
  stop(); view = 'reading'; reading = ''; step = 0; draw(g);
  timer = setTimeout(() => { if (!late()) finish(g, ''); }, 25000);
  const list = cards.map((c, i) => { const o = wordsOf(c, friend ? 0 : lines[i]); return `${w.days[i]}: ${o.name} (${o.line})`; }).join('\n');
  const inWords = { zh: '用简体中文，最多50个字', 'zh-Hant': '用繁體中文，最多50個字' }[g.lang] ?? 'In English, at most 28 words';
  try {
    const answer = await g.ask(`A light party game with three picture cards, not real fortune telling. Write ONE playful, warm little reading that links the three pictures into one tiny story${friend ? ', to be read aloud to a friend' : ''}, speaking to "you". ${inWords}. Two or three short sentences, plain text only, no title, no list. Do not predict anything. Never mention health, illness, death, money, luck in love, or bad things.\n\n${list}`);
    if (!late()) finish(g, tidy(answer));
  } catch { if (!late()) finish(g, ''); }
}
function finish(g, text) { stop(); turnNo++; reading = text || fixedReading(); if (!play) today = { ...today, reading }; draw(g); }   // the cards are kept, the model's words only until it is closed
function newCards(g) {
  if (day !== dayOf(g)) newDay(g); else { before = { cards, open, lines, reading, friend, play }; friend = g.load('friend', false); deal(); }
  draw(g);
}
function swipe(g, by) {
  if (view === 'deal') {
    if (by < 0 && before) { put(before); play = before.play; before = null; news = []; view = play ? 'reading' : 'home'; return draw(g); }
    friend = !friend; g.save('friend', friend); return draw(g);
  }
  if (view === 'home') { if (by < 0) view = 'reading'; else { view = 'again'; look = 0; } return draw(g); }
  if (view === 'turning') return show(g);
  if (view === 'reading') { if (!reading) return finish(g, ''); view = 'again'; look = by > 0 ? 0 : 2; return draw(g); }
  if (open < 2) return turnCard(g);                                        // only one is turned: a swipe goes on, like a tap
  look += by;
  if (view === 'again' && (look < 0 || look > 2)) { view = 'reading'; return draw(g); }
  look = (look + open) % open; draw(g);
}

app({
  start(g) {
    zh = g.lang.startsWith('zh'); w = zh ? WORDS.zh : WORDS.en;
    turned = g.lang === 'zh-Hant' ? (s) => [...s].map((c) => TRAD[c] ?? c).join('') : (s) => s;
    w = JSON.parse(turned(JSON.stringify(w))); seen = [g.load('seen', [])].flat().filter((c, i, all) => isCard(c) && all.indexOf(c) === i); turns = { ...g.load('turns', {}) };
    newDay(g); draw(g);
  },
  tap(g) {
    if (view === 'deal') return turnCard(g);
    if (view === 'turning') return show(g);
    if (view === 'card') return open > 2 ? readAll(g) : turnCard(g);
    if (view === 'reading' && !reading) return finish(g, '');
    newCards(g);
  },
  up(g) { swipe(g, -1); },
  down(g) { swipe(g, 1); },
  tick(g) {
    if (view === 'reading' && !reading) { step = (step + 1) % 3; draw(g); }                     // the three sparks while the model thinks
    else if (day !== dayOf(g) && (view === 'home' || view === 'deal')) { newDay(g); draw(g); }   // midnight: new cards
  },
});
