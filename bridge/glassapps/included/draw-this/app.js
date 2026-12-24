// Draw This: a party game for two sides, Sun and Moon. The wearer sees a line drawing nobody else can
// see and describes it without naming it; a friend draws it on paper before the clock runs out.
const WORDS = {
  en: {
    title: 'Draw This', how: 'Describe it. Never name it. They draw it.', secs: '{n} seconds a turn', side: ['Sun', 'Moon'],
    draws: 'Team {s} draws', round: 'Round {n} of 3', ready: 'Pencil and paper ready?', never: 'Never say: {t}', got: 'Got it!', time: 'Time is up', wins: 'Team {s} wins!', even: 'A tie!', left: '{n} seconds left',
    home: 'Tap: start   Swipe: change the clock', homeOn: 'Tap: go on playing   Swipe: new game', go: 'Tap: show me the picture   Swipe: first page', play: 'Tap: they got it   Swipe: another one',
    next: 'Tap: next picture   Swipe: not yet', counts: 'Tap: go on   Swipe: the last one counts', not: 'Tap: go on   Swipe: it does not count', end: 'Tap: play again   Swipe: first page',
  },
  zh: {
    title: '你说我画', how: '说出样子，不说名字，让朋友画', secs: '每轮{n}秒', side: ['太阳队', '月亮队'],
    draws: '{s}来画', round: '第{n}轮，共3轮', ready: '纸和笔准备好了吗？', never: '不能说：{t}', got: '画对了！', time: '时间到', wins: '{s}赢了！', even: '平局！', left: '还剩{n}秒',
    home: '轻点：开始   滑动：改时间', homeOn: '轻点：接着玩   滑动：新游戏', go: '轻点：给我看图   滑动：首页', play: '轻点：画对了   滑动：换一张',
    next: '轻点：下一张   滑动：还没对', counts: '轻点：继续   滑动：最后一张也算', not: '轻点：继续   滑动：不算', end: '轻点：再玩一次   滑动：首页',
  },
  'zh-Hant': {
    title: '你說我畫', how: '說出樣子，不說名字，讓朋友畫', secs: '每輪{n}秒', side: ['太陽隊', '月亮隊'],
    draws: '{s}來畫', round: '第{n}輪，共3輪', ready: '紙和筆準備好了嗎？', never: '不能說：{t}', got: '畫對了！', time: '時間到', wins: '{s}贏了！', even: '平手！', left: '還剩{n}秒',
    home: '輕點：開始   滑動：改時間', homeOn: '輕點：接著玩   滑動：新遊戲', go: '輕點：給我看圖   滑動：首頁', play: '輕點：畫對了   滑動：換一張',
    next: '輕點：下一張   滑動：還沒對', counts: '輕點：繼續   滑動：最後一張也算', not: '輕點：繼續   滑動：不算', end: '輕點：再玩一次   滑動：首頁',
  },
};
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);

// ---- the pictures: about 240 x 176 dots around 0,0
const L = (...p) => ({ path: p, width: 3 }), S = (...p) => ({ path: p, smooth: true, width: 3 });                          // a line, a soft line
const A = (...p) => ({ area: p, fill: 1, line: 15, width: 3 }), B = (...p) => ({ ...A(...p), smooth: true });              // a shape, a soft shape
const O = (x, y, r, fill = 1) => ({ circle: [x, y, r], fill, line: 15, width: 3 }), D = (x, y, r = 5) => ({ circle: [x, y, r], fill: 15 });
const R = (x, y, w, h, round = 0, fill = 1) => ({ box: [x, y, w, h], round, fill, line: 15, width: 3 });
const K = (x, y, r, from, to) => ({ arc: [x, y, r, from, to], width: 3 });
const T = (at, turn, ...group) => ({ group, at, turn });
const flip = (s) => { const odd = (l) => l.map((v, i) => (i % 2 ? v : -v)); return s.path ? { ...s, path: odd(s.path) } : s.area ? { ...s, area: odd(s.area) } : s.circle ? { ...s, circle: [-s.circle[0], ...s.circle.slice(1)] }
  : s.box ? { ...s, box: [-s.box[0] - s.box[2], ...s.box.slice(1)] } : { ...s, arc: [-s.arc[0], s.arc[1], s.arc[2], 360 - s.arc[4], 360 - s.arc[3]] }; };
const W = (...l) => [...l, ...l.map(flip)];                                                                               // the same on both sides
const smile = (x, y, r) => K(x, y, r, 115, 245);
const PICTURES = [
  ['a cat', '猫', '貓', W(A(-60, -20, -60, -84, -20, -56)), O(0, 4, 62), W(D(-24, -8, 7), K(-10, 22, 10, 90, 250), L(-34, 18, -92, 8), L(-34, 26, -92, 34)), D(0, 18, 6)],
  ['a snowman', '雪人', '', W(L(-38, 30, -86, 0), L(-72, 9, -84, 18)), O(0, 46, 42), O(0, -22, 32), R(-22, -86, 44, 34), L(-38, -52, 38, -52), W(D(-11, -28)), A(0, -20, 40, -12, 0, -8), D(0, 28), D(0, 48), D(0, 68)],
  ['a cactus', '仙人掌', '', S(-20, 20, -62, 18, -66, -28), S(20, 0, 60, -4, 64, -50), { ...S(-20, 20, -56, 16, -62, -26), width: 24 }, { ...S(20, 0, 54, -4, 60, -48), width: 24 }, { ...S(-20, 20, -56, 16, -62, -26), width: 18, line: 1 }, { ...S(20, 0, 54, -4, 60, -48), width: 18, line: 1 }, R(-24, -86, 48, 150, 24), ...[-60, -30, 0, 30].flatMap((y) => [L(-8, y, -8, y + 8), L(8, y + 14, 8, y + 22)]), A(-44, 50, 44, 50, 32, 88, -32, 88)],
  ['an umbrella', '雨伞', '雨傘', S(0, -10, 0, 66, 14, 82, 30, 72, 28, 62), { arc: [0, 0, 84, 270, 450], fill: 1, line: 15, width: 3 }, L(0, -84, 0, -92), S(0, -84, -34, -46, -30, 0), S(0, -84, 34, -46, 30, 0), W(K(-57, 0, 27, 270, 450)), K(0, 0, 30, 270, 450)],
  ['an ice cream', '冰淇淋', '冰淇淋', A(-36, 0, 36, 0, 0, 90), L(-24, 28, 12, 2), L(-13, 54, 26, 24), L(24, 28, -12, 2), L(13, 54, -26, 24), O(-24, -14, 28), O(24, -14, 28), O(0, -46, 28), D(6, -80, 8), S(6, -88, 12, -96, 20, -94)],
  ['a rocket', '火箭', '', B(-14, 58, 0, 92, 14, 58, 0, 52), W(A(-28, 20, -56, 60, -24, 54)), B(0, -92, 28, -46, 26, 54, -26, 54, -28, -46), O(0, -28, 14, 0), L(-25, 34, 25, 34), W(D(-88, -50, 3), D(-76, 14, 3), D(-62, -80, 2))],
  ['a sailing boat', '帆船', '', L(0, -88, 0, 34), A(8, -82, 74, 20, 8, 20), A(-8, -62, -54, 20, -8, 20), A(-86, 34, 90, 34, 62, 68, -60, 68), S(-116, 82, -88, 74, -58, 82, -29, 74, 0, 82, 29, 74, 58, 82, 88, 74, 116, 82)],
  ['a house', '房子', '', R(34, -78, 20, 40), A(-88, -14, 0, -84, 88, -14), R(-70, -14, 140, 98), R(-16, 28, 32, 56), D(8, 58, 3), W(R(-54, 8, 28, 28)), S(44, -84, 40, -92, 52, -98)],
  ['a fish', '鱼', '魚', A(52, 0, 104, -44, 92, 0, 104, 44), B(-92, 4, -40, -48, 30, -36, 62, 0, 30, 38, -40, 50), D(-56, -8, 7), K(-60, 2, 42, 50, 130), S(0, -14, 12, 0, 0, 14), S(24, -14, 36, 0, 24, 14), O(-104, -44, 5), O(-96, -66, 8)],
  ['a mushroom', '蘑菇', '', B(-22, 10, -26, 80, 0, 86, 26, 80, 22, 10), { arc: [0, 14, 88, 270, 450], fill: 1, line: 15, width: 3 }, O(-42, -16, 13, 0), O(4, -44, 16, 0), O(46, -12, 11, 0), D(-8, 40, 4), D(8, 40, 4), smile(0, 48, 9)],
  ['a hot air balloon', '热气球', '熱氣球', L(-34, 24, -14, 62), L(34, 24, 14, 62), B(0, -90, 58, -60, 56, 0, 20, 36, -20, 36, -56, 0, -58, -60), S(0, -90, -26, -26, -8, 36), S(0, -90, 26, -26, 8, 36), R(-18, 60, 36, 28, 4), S(-118, 12, -108, 4, -99, 14, -90, 4, -80, 12), S(78, -52, 88, -60, 97, -50, 106, -60, 116, -52)],
  ['a pair of glasses', '眼镜', '眼鏡', W(R(-96, -26, 78, 60, 22), S(-96, -10, -112, -30, -96, -64), L(-78, 10, -58, -10)), K(0, 4, 19, 290, 430)],
  ['a bicycle', '自行车', '腳踏車', O(-62, 34, 42, 0), O(62, 34, 42, 0), L(-62, 34, -32, -24, 34, -24, 2, 34, -62, 34), L(2, 34, -38, -38), L(-52, -40, -24, -40), L(62, 34, 28, -50, 50, -56), D(2, 34, 7), D(-62, 34, 4), D(62, 34, 4)],
  ['a slice of pizza', '一块披萨', '一片披薩', A(-66, -48, 66, -48, 0, 90), B(-76, -56, -60, -78, 0, -86, 60, -78, 76, -56, 60, -44, 0, -50, -60, -44), O(-24, -20, 13, 4), O(24, -14, 13, 4), O(0, 24, 13, 4)],
  ['a candle', '蜡烛', '蠟燭', R(-22, -26, 44, 90, 4), S(-22, -6, -12, 14, -4, -8, 6, 24, 14, -4, 22, 4), L(0, -26, 0, -40), B(0, -90, 16, -56, 0, -38, -16, -56), { ...B(-60, 64, 60, 64, 40, 84, -40, 84), smooth: false }, K(66, 66, 14, 0, 200), W(L(-34, -62, -54, -66), L(-28, -86, -44, -100))],
  ['a key', '钥匙', '鑰匙', O(-60, 0, 42), O(-60, 0, 20, 0), A(-19, -8, 104, -8, 104, 34, 86, 34, 86, 8, 70, 8, 70, 26, 52, 26, 52, 8, -19, 8)],
  ['a robot', '机器人', '機器人', L(0, -66, 0, -84), D(0, -88, 6), W(S(-42, 24, -74, 28, -74, 56), K(-74, 66, 11, 40, 320), R(-34, 66, 22, 22)), R(-42, 6, 84, 60, 6), R(-36, -66, 72, 62, 10), W(O(-16, -42, 10, 0), D(-16, -42, 4)), R(-20, -24, 40, 10), L(-7, -24, -7, -14), L(7, -24, 7, -14), D(-20, 26, 5), D(0, 26, 5), D(20, 26, 5), L(-24, 46, 24, 46)],
  ['a ghost', '鬼', '', { arc: [0, -28, 57, 270, 450], fill: 1, line: 15, width: 3 }, A(-57, -28, -57, 80, -38, 62, -19, 80, 0, 62, 19, 80, 38, 62, 57, 80, 57, -28), { box: [-55, -36, 110, 16], fill: 1 }, W(D(-20, -30, 9)), O(0, 2, 12, 0), S(56, 0, 84, -14, 80, -34), S(-56, 0, -84, -14, -80, -34)],
  ['a snail', '蜗牛', '蝸牛', B(-104, 34, -84, 14, -66, 40, -20, 52, 60, 54, 100, 74, 20, 80, -70, 80, -98, 62), L(-96, 22, -108, -16), L(-84, 18, -78, -20), D(-108, -20), D(-78, -24), O(16, 0, 56), S(16, 56, -26, 22, -16, -24, 24, -34, 46, -4, 28, 26, 0, 14, 4, -8, 18, -4), smile(-88, 40, 8)],
  ['a penguin', '企鹅', '企鵝', B(-34, 78, -54, 92, -8, 88), B(34, 78, 54, 92, 8, 88), W(B(-46, -20, -76, 34, -44, 28)), B(0, -90, 38, -62, 48, 20, 30, 80, -30, 80, -48, 20, -38, -62), { ...B(0, -36, 28, -10, 30, 40, 0, 72, -30, 40, -28, -10), fill: 0 }, W(D(-13, -60)), A(-11, -48, 11, -48, 0, -34)],
  ['an elephant', '大象', '', R(-8, 40, 26, 44, 4), R(56, 40, 26, 44, 4), B(-20, -40, 60, -46, 96, 0, 84, 56, 0, 60, -30, 20), S(94, -4, 108, 10, 104, 30), O(-46, -28, 42), { ...S(-78, -10, -98, 30, -90, 66, -72, 70), width: 22 }, { ...S(-78, -10, -98, 30, -90, 66, -72, 70), width: 16, line: 1 }, B(-30, -64, 14, -62, 18, -14, -16, 0, -32, -28), D(-62, -36), S(-60, 10, -62, 30, -78, 34)],
  ['a giraffe', '长颈鹿', '長頸鹿', L(-22, 40, -26, 88), L(-8, 40, -8, 88), L(44, 40, 46, 88), L(30, 40, 28, 88), S(56, 14, 70, 24, 68, 44), A(-58, -62, -34, -68, -4, -4, 56, 2, 58, 44, -26, 44), B(-88, -56, -64, -80, -34, -84, -34, -62, -62, -52), L(-52, -82, -54, -98), L(-40, -84, -38, -98), D(-54, -98, 4), D(-38, -98, 4), D(-56, -70, 4), O(-32, -40, 5, 9), O(-20, -14, 6, 9), O(-2, 18, 8, 9), O(26, 16, 7, 9), O(44, 28, 6, 9), O(-14, 32, 5, 9), O(12, 34, 5, 9)],
  ['a teapot', '茶壶', '茶壺', K(58, 8, 30, 0, 200), A(-50, 28, -104, -30, -90, -36, -44, -10), O(0, 16, 60), S(-38, -30, 0, -44, 38, -30), D(0, -56, 8), S(-108, -48, -116, -62, -104, -74, -112, -90), L(-34, 74, 34, 74)],
  ['a banana', '香蕉', '', B(-78, -58, -66, -66, -30, 0, 40, 26, 92, 6, 98, 20, 40, 68, -40, 44, -74, -6), S(-68, -40, -34, 22, 40, 48, 92, 16), R(-84, -76, 16, 16, 3, 9)],
  ['cherries', '樱桃', '櫻桃', S(-38, 24, -20, -40, 24, -84), S(46, 34, 42, -30, 24, -84), B(24, -84, 60, -96, 98, -70, 60, -62), S(30, -82, 60, -78, 84, -72), O(-40, 48, 34), O(48, 56, 32), K(-40, 48, 22, 290, 340), K(48, 56, 20, 290, 340)],
  ['an octopus', '章鱼', '章魚', ...[-1, 1].flatMap((k) => [S(k * 40, 10, k * 86, 12, k * 98, -18), S(k * 34, 26, k * 74, 46, k * 104, 30), S(k * 22, 34, k * 42, 70, k * 78, 74), S(k * 8, 36, k * 6, 70, k * 30, 88)].map((s) => ({ ...s, width: 7 }))), B(0, -88, 48, -56, 40, 24, 0, 40, -40, 24, -48, -56), W(O(-17, -26, 11, 0), D(-15, -24, 5)), smile(0, -4, 12)],
  ['a spider', '蜘蛛', '', L(0, -96, 0, -24), W(L(-26, -2, -62, -34, -84, 6), L(-28, 8, -78, -8, -104, 40), L(-28, 20, -70, 24, -86, 74), L(-22, 32, -48, 48, -50, 88)), O(0, 14, 38), W(O(-13, 8, 9, 0), D(-12, 10, 4)), smile(0, 24, 12)],
  ['a whale', '鲸鱼', '鯨魚', B(-96, 14, -84, -26, -36, -44, 20, -32, 54, 0, 76, -12, 82, -42, 97, -42, 100, 0, 82, 42, 40, 64, -20, 70, -72, 60, -94, 36), B(90, -40, 64, -46, 52, -70, 76, -72, 90, -58, 104, -72, 120, -70, 114, -46), D(-60, 6, 5), S(-94, 32, -64, 42, -46, 30), S(-34, -46, -34, -74, -58, -84, -66, -66), S(-34, -46, -34, -74, -10, -84, -2, -66)],
  ['a rubber duck', '小黄鸭', '黃色小鴨', B(-60, 20, -10, 14, 40, 14, 92, -14, 84, 50, 30, 76, -50, 72, -78, 44), O(-34, -26, 40), B(-70, -26, -106, -20, -100, -6, -68, -8), D(-44, -38, 6), S(-4, 36, 30, 60, 56, 26), S(-116, 82, -86, 74, -58, 82, -29, 74, 0, 82, 29, 74, 58, 82, 88, 74, 116, 82)],
  ['a rabbit', '兔子', '', W(B(-22, -30, -44, -88, -20, -96, -6, -36), S(-22, -46, -28, -72, -22, -80)), O(0, 14, 54), W(D(-20, 0, 6), K(-9, 26, 9, 90, 240), L(-30, 24, -76, 18), L(-30, 32, -76, 40)), D(0, 20, 6), R(-9, 36, 18, 16, 2, 0), L(0, 36, 0, 52)],
  ['an owl', '猫头鹰', '貓頭鷹', L(-96, 74, 96, 74), B(-50, -72, 0, -58, 50, -72, 54, 20, 30, 70, -30, 70, -54, 20), W(O(-22, -28, 21, 0), D(-20, -26, 9), S(-50, 0, -28, 30, -36, 58), L(-14, 66, -14, 82), L(-24, 66, -24, 82)), A(-8, -14, 8, -14, 0, 4), ...[[-12, 24], [12, 24], [0, 40]].map(([x, y]) => K(x, y, 8, 100, 260))],
  ['a crown', '皇冠', '', A(-78, 50, -92, -40, -46, 4, 0, -66, 46, 4, 92, -40, 78, 50), R(-78, 50, 156, 24, 4), D(-92, -48, 8), D(0, -76, 9), D(92, -48, 8), D(-44, 62, 5), D(0, 62, 5), D(44, 62, 5)],
  ['a light bulb', '灯泡', '燈泡', B(0, -78, 48, -54, 46, -6, 20, 34, -20, 34, -46, -6, -48, -54), R(-20, 34, 40, 34, 6), L(-20, 45, 20, 45), L(-20, 57, 20, 57), L(-10, 80, 10, 80), S(-12, 34, -16, -10, -6, -20, 0, -4, 6, -20, 16, -10, 12, 34), W(L(-68, -30, -92, -30), L(-62, -68, -80, -84), L(-60, 10, -78, 24))],
  ['a guitar', '吉他', '', T([0, 0], 45, R(-8, -108, 16, 90), R(-13, -126, 26, 26, 5), B(0, -28, 28, -20, 26, 8, 44, 40, 30, 80, 0, 86, -30, 80, -44, 40, -26, 8, -28, -20), O(0, 22, 14, 0), L(-14, 58, 14, 58), L(-3, -100, -3, 58), L(3, -100, 3, 58))],
  ['scissors', '剪刀', '', T([0, 0], 90, A(-22, 34, 20, -92, 30, -84, -10, 38), A(22, 34, -20, -92, -30, -84, 10, 38), O(-26, 52, 24), O(-26, 52, 12, 0), O(26, 52, 24), O(26, 52, 12, 0), D(0, -8, 5))],
  ['a toothbrush', '牙刷', '', T([0, 14], -12, R(-110, -4, 220, 18, 9), ...[0, 1, 2, 3, 4, 5].map((i) => R(-98 + i * 12, -30, 9, 26, 3)), B(-104, -36, -80, -58, -56, -46, -40, -64, -24, -36, -60, -30))],
  ['a burger', '汉堡', '漢堡', R(-74, 50, 148, 28, 12), R(-80, 30, 160, 20, 10, 5), S(-86, 20, -64, 32, -43, 18, -22, 32, 0, 18, 22, 32, 43, 18, 64, 32, 86, 20), { arc: [0, 14, 78, 270, 450], fill: 1, line: 15, width: 3 }, ...[[-44, -14], [-20, -42], [14, -30], [40, -14], [4, -4]].map(([x, y]) => L(x, y, x + 8, y + 4))],
  ['a flying saucer', '飞碟', '飛碟', { arc: [0, -20, 48, 270, 450], fill: 1, line: 15, width: 3 }, W(D(-14, -48, 5)), smile(0, -44, 12), B(-104, 4, -50, -22, 50, -22, 104, 4, 50, 28, -50, 28), D(-54, 4, 6), D(-18, 10, 6), D(18, 10, 6), D(54, 4, 6), { ...L(-34, 34, -66, 88), dash: [8, 8] }, { ...L(34, 34, 66, 88), dash: [8, 8] }, O(0, 48, 7), L(0, 55, 0, 72, -9, 88), L(0, 72, 9, 88), L(-14, 50, 0, 62, 14, 50)],
  ['a lighthouse', '灯塔', '燈塔', A(-22, -36, 22, -36, 34, 74, -34, 74), { ...A(-26, 0, 26, 0, 30, 34, -30, 34), fill: 3 }, R(-16, -66, 32, 30), A(-24, -66, 0, -90, 24, -66), D(0, -51, 6), L(-24, -52, -112, -74), L(-24, -46, -112, -28), L(24, -52, 112, -74), L(24, -46, 112, -28), B(-92, 86, -50, 66, 40, 70, 92, 86)],
  ['a desert island', '小岛', '小島', { ...S(0, 56, 4, 10, 22, -34), width: 9 }, ...[[-44, -52, -62, -22], [-16, -82, -34, -88], [62, -76, 82, -60], [66, -34, 78, -4]].map((p) => ({ ...S(22, -36, ...p), width: 6 })), D(16, -26, 6), D(28, -24, 6), B(-72, 66, -30, 48, 34, 46, 78, 66, 0, 72), S(-116, 82, -86, 74, -58, 82, -29, 74, 0, 82, 29, 74, 58, 82, 88, 74, 116, 82), O(-84, -60, 16)],
  ['a tent', '帐篷', '帳篷', A(-92, 66, 0, -62, 92, 66), { ...A(-28, 66, 0, -62, 28, 66), fill: 0 }, L(0, -62, -10, -78), L(0, -62, 10, -78), L(-116, 66, 116, 66), K(84, -62, 18, 20, 220), D(-70, -56, 3), D(-96, -20, 3), D(52, -80, 3)],
  ['a turtle', '乌龟', '烏龜', B(-66, 40, -92, 18, -112, 30, -104, 50, -76, 56), R(-52, 40, 26, 34, 9), R(30, 40, 26, 34, 9), A(74, 44, 100, 54, 70, 54), { arc: [0, 44, 76, 270, 450], fill: 1, line: 15, width: 3 }, L(-22, 44, -30, 4, 0, -18, 30, 4, 22, 44), L(0, -18, 0, -32), L(-30, 4, -58, -4), L(30, 4, 58, -4), D(-98, 32, 4)],
  ['a dinosaur', '恐龙', '恐龍', R(-20, 40, 24, 44, 6), R(36, 40, 24, 44, 6), B(-104, -70, -70, -88, -48, -66, -36, -18, 10, -30, 56, -8, 84, 34, 118, 44, 70, 60, 10, 62, -34, 52, -60, 10, -72, -44, -102, -50), ...[[-22, -26], [4, -32], [30, -26], [54, -12], [72, 8]].map(([x, y]) => A(x - 8, y + 4, x + 5, y - 18, x + 13, y + 5)), D(-78, -72, 4), smile(-94, -64, 9)],
  ['a butterfly', '蝴蝶', '', W(B(-6, -10, -40, -76, -98, -64, -82, -4, -8, 4), B(-8, 6, -72, 16, -66, 72, -24, 66), O(-60, -40, 13, 6), O(-46, 40, 9, 6), S(-3, -34, -10, -66, -26, -80)), R(-7, -36, 14, 88, 7)],
  ['a television', '电视', '電視', L(-6, -56, -36, -92), L(6, -56, 36, -92), R(-84, -56, 168, 112, 14), R(-72, -44, 112, 88, 12, 0), D(62, -28, 7), D(62, -4, 7), L(52, 22, 72, 22), L(52, 32, 72, 32), L(-56, 56, -66, 80), L(56, 56, 66, 80), D(-32, -10, 6), D(0, -10, 6), smile(-16, 2, 20)],
  ['a sock', '袜子', '襪子', B(-34, -80, 26, -80, 26, 0, 76, 40, 66, 76, 24, 76, -30, 34), R(-40, -86, 70, 24, 6), { ...S(-30, -36, 0, -32, 28, -36), width: 7, line: 8 }, { ...S(-30, -14, 0, -10, 28, -14), width: 7, line: 8 }, O(58, 60, 9, 0)],
  ['a very long dog', '一只超长的狗', '一隻超長的狗', S(106, -6, 120, -26, 114, -42), ...[-64, -46, 84, 102].map((x) => R(x - 7, 8, 14, 32, 6)), R(-78, -20, 192, 36, 18), B(-116, -26, -104, -46, -72, -58, -46, -40, -50, -10, -84, -8, -112, -12), B(-62, -54, -40, -50, -34, -6, -52, -8), D(-86, -36, 5), D(-116, -26, 6)],
  ['a fish in a top hat', '戴礼帽的鱼', '戴禮帽的魚', A(52, 22, 104, -14, 92, 24, 104, 62), B(-92, 28, -40, -18, 30, -10, 62, 24, 30, 60, -40, 72), D(-58, 16, 6), S(-86, 40, -70, 46, -60, 40), S(10, 10, 22, 24, 10, 38), T([-30, -20], -8, R(-24, -56, 48, 54), { ...R(-24, -20, 48, 14), fill: 9 }, L(-44, -2, 44, -2))],
  ['a cat in a box', '纸箱里的猫', '紙箱裡的貓', W(A(-42, -30, -44, -84, -12, -62)), O(0, -24, 46), W(D(-17, -32, 6), L(-26, -14, -70, -22), L(-26, -8, -70, -4)), D(0, -18, 5), A(-74, 10, -108, 34, -92, 42, -74, 26), A(74, 10, 108, 34, 92, 42, 74, 26), R(-74, 10, 148, 74), L(-20, 10, -20, 30, 20, 30, 20, 10)],
  ['an egg with legs', '长了腿的蛋', '長了腿的蛋', L(-16, 44, -20, 80, -38, 80), L(16, 44, 30, 70, 14, 80), S(-40, 6, -72, -10, -84, -36), S(40, 6, 70, 14, 88, -4), B(0, -86, 26, -72, 44, -20, 38, 26, 0, 50, -38, 26, -44, -20, -26, -72), W(O(-15, -16, 10, 0), D(-13, -14, 5)), smile(0, 6, 16)],
  ['a skateboarding snail', '玩滑板的蜗牛', '玩滑板的蝸牛', S(-112, 44, -94, 58, 94, 58, 112, 44), O(-62, 74, 12), O(62, 74, 12), B(-84, 18, -64, 2, -50, 26, 50, 36, 86, 52, 0, 56, -76, 54, -84, 36), L(-76, 8, -88, -20), L(-66, 6, -58, -22), D(-88, -24), D(-58, -26), O(14, -10, 44), S(14, 34, -16, 8, -8, -28, 24, -34, 40, -8, 20, 10, 4, 0, 14, -10), L(84, -30, 112, -30), L(76, -8, 104, -8)],
  ['a dancing banana', '跳舞的香蕉', '', L(4, 48, -20, 66, -10, 88), L(24, 44, 50, 60, 40, 84), S(4, -4, -44, -8, -58, -44), S(42, -2, 74, 12, 92, -14), B(-6, -90, 8, -90, 34, -54, 44, 0, 26, 54, -4, 58, -18, 50, 2, 6, 0, -50), D(16, -26, 5), D(32, -24, 5), smile(22, -14, 11), { icon: 'music', at: [-92, 10], size: 34 }, { icon: 'music', at: [96, -62], size: 34 }],
].map(([en, zh, hant, ...shapes]) => ({ en, zh, hant: hant || zh, shapes: shapes.flat() }));

const nameOf = (p, lang) => (lang === 'zh-Hant' ? p.hant : lang.startsWith('zh') ? p.zh : p.en);
const dim = (list) => list.map((s) => (s.group ? { ...s, group: dim(s.group) } : { ...s, ...(s.icon ? { light: 6 } : s.line !== undefined || s.fill === undefined ? { line: Math.min(6, s.line ?? 6) } : {}), ...(s.fill > 6 ? { fill: 6 } : {}) }));
/** Where the pencil was when it had drawn this shape. */
const tip = (s) => (s.group ? s.at : s.path ? s.path.slice(-2) : s.area ? s.area.slice(0, 2) : s.box ? [s.box[0] + s.box[2], s.box[1] + s.box[3]] : s.circle ? [s.circle[0], s.circle[1] + s.circle[2]] : s.icon ? s.at : [s.arc[0], s.arc[1] + s.arc[2] / 2]);
const ICON = ['sun', 'moon'], ROUNDS = 3;
const text = (t, x, y, size, more) => ({ text: String(t), at: [x, y], size, ...more });
const RAYS = Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8, r = i % 2 ? 128 : 144; return { x: Math.sin(a), y: -Math.cos(a), r }; });
const rays = (x, y, from, to, line) => RAYS.map((q) => ({ path: [x + q.x * from, y + q.y * from, x + q.x * (to + q.r - 128), y + q.y * (to + q.r - 128)], line, width: 4 }));
const PENCIL = { group: [A(-9, -64, 9, -64, 9, 24, 0, 46, -9, 24), L(-9, 24, 9, 24), L(-9, -50, 9, -50), { area: [-4, 36, 4, 36, 0, 46], fill: 15 }], turn: 38 };

app({
  start(g) {
    this.w = WORDS[g.lang] ?? (g.lang.startsWith('zh') ? WORDS.zh : WORDS.en);
    this.secs = g.load('secs', 60); if (![45, 60, 90].includes(this.secs)) this.secs = 60;
    this.deck = [g.load('deck', [])].flat().filter((i) => Number.isInteger(i) && PICTURES[i]);                                  // the pictures not seen yet, so that the next party gets new ones
    const kept = g.load('game');
    const count = (n) => Number.isInteger(n) && n >= 0, whole = kept && kept.round > 0 && kept.round <= ROUNDS && [kept.round, kept.side, kept.add ?? 0].every(count) && kept.side < 2 && Array.isArray(kept.score) && kept.score.length === 2 && kept.score.every(count);
    this.game = whole && Math.abs(g.now() - kept.when) < 6 * 3600e3 ? kept : null;                    // a damaged one is none
    this.ticks = 9; this.face = Math.floor(Math.random() * PICTURES.length);
    if (typeof this.game?.add !== 'number') return this.go(g, this.game ? 'ready' : 'home');
    this.endTurn(g, this.game.add);                                  // closed while the pictures of a turn were up
  },
  go(g, view) { this.view = view; this.since = +g.now(); this[view](g); },
  draw(g, shapes, bottom, words) { g.draw({ shapes, bottom: this.w[bottom], words }); },

  // ---- the screens
  /** A picture is drawn before your eyes: a part of it with each second, then it stays for a while. */
  home(g) {
    const { w } = this, all = PICTURES[this.face].shapes, part = all.slice(0, Math.ceil((all.length * this.ticks) / 5)), [x, y] = this.ticks < 5 ? tip(part.at(-1)) : [120, 113];
    this.draw(g, [{ group: part, at: [128, 120], scale: 0.94 }, { ...PENCIL, at: [Math.min(218, 128 + x * 0.94) + 28, 120 + y * 0.94 - 34], scale: 0.9 },
      text(w.title, 300, 76, 36, { bold: true, room: 262 }), text(w.how, 300, 142, 24, { light: 4, room: 250, lines: 2 }),
      { icon: 'clock', at: [312, 208], size: 26, light: 9 }, text(say(w.secs, { n: this.secs }), 334, 208, 20, { light: 4, room: 226 })],
    this.game && !this.fresh ? 'homeOn' : 'home', `${w.title}\n${w.how}\n${say(w.secs, { n: this.secs })}`);
  },
  ready(g) {
    const { w, game } = this, s = w.side[game.side];
    this.draw(g, [{ circle: [134, 128, 104], line: 4, width: 2 }, { icon: 'pencil', at: [134, 134], size: 128, width: 5, fill: 1 }, { icon: ICON[game.side], at: [214, 46], size: 44, width: 3, fill: 1 },
      text(say(w.draws, { s }), 268, 74, 36, { bold: true, room: 294 }), text(w.ready, 268, 124, 24, { light: 4, room: 290 }),
      ...this.scoreAt(268, 180, game.score), text(say(w.round, { n: game.round }), 268, 228, 20, { light: 4 })],
    'go', `${say(w.draws, { s })}. ${say(w.round, { n: game.round })}\n${w.side[0]} ${game.score[0]}, ${w.side[1]} ${game.score[1]}`);
  },
  scoreAt(x, y, score) {
    return [0, 1].flatMap((i) => [{ icon: ICON[i], at: [x + 17 + i * 124, y], size: 34, light: 9 }, text(score[i], x + 46 + i * 124, y, 36, { bold: true })]);
  },
  play(g) {
    const { w } = this, left = Math.ceil(this.left / 1000), p = PICTURES[this.seen.at(-1).i], name = nameOf(p, g.lang), late = left <= 10;
    this.draw(g, [{ group: p.shapes, at: [288, 116], scale: 1.08 }, ...this.corner(),
      { circle: [524, 46, 34], line: 3, width: late ? 8 : 5 }, { arc: [524, 46, 34, 0, (360 * this.left) / (this.secs * 1000)], line: 15, width: late ? 8 : 5 },
      text(left, 524, 47, late ? 38 : 30, { bold: true, align: 'center' }), text(say(w.never, { t: name }), 288, 238, 20, { light: 4, align: 'center', room: 540 })],
    'play', `${say(w.never, { t: name })}\n${say(w.left, { n: left })}`);
  },
  corner() { return [{ icon: ICON[this.game.side], at: [36, 36], size: 34, light: 9 }, text(this.points(), 64, 37, 36, { bold: true })]; },
  points() { return this.seen.filter((s) => s.got).length; },
  got(g) {
    const p = PICTURES[this.seen.at(-1).i], name = nameOf(p, g.lang);
    this.draw(g, [...rays(288, 116, 124, 138, 9).filter((_, i) => i < 7 || i > 9), { group: dim(p.shapes), at: [288, 116], scale: 0.9 }, { icon: 'check', at: [288, 112], size: 190, width: 14 }, ...this.corner(),
      text(this.w.got, 288, 238, 24, { bold: true, align: 'center' })], 'next', `${this.w.got} ${name}`);
  },
  over(g) {
    const { w, game } = this, shown = this.seen.slice(-12), n = shown.length, cols = n < 5 ? n : n < 9 ? 4 : 6, rows = Math.ceil(n / cols), wide = 552 / cols, high = 186 / rows, scale = Math.min((wide - 24) / 244, (high - 14) / 186);
    const score = game.score.map((v, i) => v + (i === game.side ? this.points() : 0));
    this.draw(g, [text(w.time, 16, 34, 36, { bold: true, room: 290 }), ...this.scoreAt(334, 34, score),
      ...shown.flatMap((s, k) => {
        const row = Math.floor(k / cols), inRow = Math.min(cols, n - row * cols), x = 288 + ((k % cols) - (inRow - 1) / 2) * wide, y = 66 + (row + 0.5) * high, p = PICTURES[s.i], mark = [x + Math.min(wide / 2 - 16, 116 * scale), y + 78 * scale];
        return [{ group: s.got ? p.shapes : dim(p.shapes), at: [x, y], scale }, { circle: [...mark, 15], fill: 0 }, { icon: s.got ? 'check' : 'cross', at: mark, size: 28, light: s.got ? 15 : 7, width: 3 }];
      })],
    this.seen.at(-1).got ? 'not' : 'counts', `${w.time}. ${w.side[game.side]}: ${this.points()}\n${shown.map((s) => nameOf(PICTURES[s.i], g.lang) + (s.got ? ' +1' : '')).join(', ')}`);
  },
  end(g) {
    const { w, final } = this, [a, b] = final, best = a === b ? -1 : a > b ? 0 : 1, title = best < 0 ? w.even : say(w.wins, { s: w.side[best] });
    this.draw(g, [...rays(146, 128, 90, 100, 12), { circle: [146, 128, 78], line: 4, width: 2 },
      ...(best < 0 ? [{ icon: 'sun', at: [112, 128], size: 74, width: 4 }, { icon: 'moon', at: [184, 128], size: 70, width: 4 }] : [{ icon: ICON[best], at: [146, 128], size: 124, width: 6, fill: 1 }]),
      ...Array.from({ length: 34 }, (_, i) => ({ group: [i % 3 ? { box: [-5, -3, 10, 6], fill: 5 + (i % 9) } : { circle: [0, 0, 4], fill: 5 + (i % 8) }], at: [286 + ((i * 97) % 280), i % 2 ? 10 + ((i * 29) % 48) : 206 + ((i * 17) % 44)], turn: i * 47 })),
      text(title, 300, 98, 36, { bold: true, room: 264 }), ...this.scoreAt(306, 160, final)], 'end', `${title} ${w.side[0]} ${a}, ${w.side[1]} ${b}`);
  },

  // ---- what happens
  keep(g, add) { g.save('game', this.game && { ...this.game, add, when: +g.now() }); },
  newGame(g) { this.fresh = false; this.game = { round: 1, side: 0, score: [0, 0] }; this.keep(g); this.go(g, 'ready'); },
  nextPicture(g) {
    if (!this.deck.length) this.deck = PICTURES.map((_, i) => i).filter((i) => i !== this.seen.at(-1)?.i);
    this.seen.push({ i: this.deck.splice(Math.floor(Math.random() * this.deck.length), 1)[0], got: false });
    g.save('deck', this.deck); this.go(g, 'play');
  },
  /** The clock runs only while a picture is up. When the glasses showed something else for a while, that time is given back. */
  clock(g) {
    const now = +g.now(), gone = now - this.last; this.last = now;
    this.left -= gone > 5000 ? 1000 : Math.max(0, gone);
    if (this.left > 0) return true;
    this.keep(g, this.points()); this.go(g, 'over'); return false;
  },
  endTurn(g, points = this.points()) {
    const { game } = this; delete game.add; game.score[game.side] += points;
    if (game.side === 0) game.side = 1; else { game.side = 0; game.round++; }
    if (game.round > ROUNDS) { this.final = game.score; this.game = null; this.keep(g); this.go(g, 'end'); } else { this.keep(g); this.go(g, 'ready'); }
  },
  tap(g) {
    if (this.view === 'home' && this.game && !this.fresh) return this.go(g, 'ready');
    if (this.view === 'home' || this.view === 'end') return this.newGame(g);
    if (this.view === 'ready') { this.seen = []; this.left = this.secs * 1000; this.last = +g.now(); return this.nextPicture(g); }
    if (this.view === 'play') { if (!this.clock(g)) return; this.seen.at(-1).got = true; this.keep(g, this.points()); return this.go(g, 'got'); }   // kept at once: closing the app loses no point
    if (this.view === 'got') { this.last = +g.now(); return this.nextPicture(g); }
    if (g.now() - this.since > 700) this.endTurn(g);                 // a tap meant for the last picture does not skip this screen
  },
  up(g) { this.swipe(g); },
  down(g) { this.swipe(g); },
  swipe(g) {
    if (this.view === 'home') {
      this.since = +g.now();                               // touched: the pencil draws again
      if (this.game && !this.fresh) { this.fresh = true; return this.home(g); }   // the old game stays until the new one starts
      this.secs = { 60: 90, 90: 45 }[this.secs] ?? 60; g.save('secs', this.secs); return this.home(g);
    }
    if (this.view === 'play') return this.clock(g) && this.nextPicture(g);
    if (this.view === 'got') { this.seen.at(-1).got = false; this.keep(g, this.points() || undefined); this.last = +g.now(); return this.go(g, 'play'); }
    if (this.view === 'over') { const s = this.seen.at(-1); s.got = !s.got; this.keep(g, this.points()); return this.over(g); }
    this.fresh = false; this.ticks = 9; this.go(g, 'home');
  },
  tick(g) {
    if (this.view === 'play') { if (this.clock(g)) this.play(g); } else if (this.view === 'got') { if (g.now() - this.since >= 3000) this.tap(g); }
    else if (this.view === 'home') {
      if (this.ticks >= 6 && g.now() - this.since >= 20000) return;   // left alone: the pencil rests, on a drawing that is finished
      if (++this.ticks > 12) { this.ticks = 1; this.face = (this.face + 7) % PICTURES.length; }
      if (this.ticks <= 6) this.home(g);                             // the sixth lays the pencil aside
    }
  },
});
