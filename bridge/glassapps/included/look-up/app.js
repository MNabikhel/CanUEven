// Look Up: which planets and bright stars are in the sky over your town, and where to look.
// Everything is worked out here from the time and the place: no internet, no model.
const WORDS = {
  en: {
    title: 'Look Up', where: ['Which planets are out tonight?', '', 'Say the big city nearest to you.', 'It is kept for next time.'], keysWhere: 'Tap: talk', hint: 'A big city near you, like: Madrid', deaf: 'I did not hear anything. Tap to try again.', keysDeaf: 'Tap: talk again', unknown: 'I don\'t know a city in "{t}". Try a bigger one nearby.', guess: 'Did you mean {p}?', keysGuess: 'Tap: yes   Swipe: no',
    winds: ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'], low: 'just above the ground', overhead: 'almost straight up', fist1: 'one fist up', fists: '{n} fists up', look: 'Look {d}, {h}',
    fist: 'Measure with a fist at arm\'s length.', notUp: '{n} is not up. It rises {t}.', sets: 'Sets {t}', allNight: 'Up until morning', near: 'Close to {o} right now', keys: 'Tap: another place   Swipe: next', keysLast: 'Tap: another place   Swipe: back',
    day: 'The sun is still up. It sets {t}.', dusk: 'Not dark enough yet.', tonight: 'Swipe: the sky {t} tonight', then1: 'This is the sky {t}.', at: '{t}', none: 'No planet is up. Swipe for the bright stars.', here: 'Up now: {l}', then: 'Up then: {l}', light: 'It does not get dark here tonight.', rise: 'The sun rises {t}.', bright: 'Too light for planets and stars.',
    atWord: 'at ', nowWord: 'now', inTime: 'in {h}:{m} h', place: 'Place: {p}', clouds: 'I can\'t see clouds, houses or trees.', phase: ['New moon', 'Growing crescent', 'Half moon, growing', 'Almost full, growing', 'Full moon', 'Just past full', 'Half moon, shrinking', 'Thin old crescent'], lit: '{n}% lit', more: 'and {n} more',
    names: { moon: 'The Moon', mercury: 'Mercury', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn' },
    tell: { mercury: 'A small steady light in the glow of the sun.', venus: 'The brightest light after the Moon. Pure white.', mars: 'Orange-red, and it does not twinkle.', jupiter: 'Very bright, creamy white, does not twinkle.', saturn: 'Quiet, yellowish, does not twinkle.' },
  },
  zh: {
    title: '抬头看', where: ['今晚能看到哪些行星？', '', '请说离你最近的大城市。', '下次会记得。'], keysWhere: '轻点：说话', hint: '你附近的大城市，比如：广州', deaf: '什么也没听到。轻点再试一次。', keysDeaf: '轻点：再说一次', unknown: '“{t}”里没有我认识的城市。请说附近更大的城市。', guess: '是{p}吗？', keysGuess: '轻点：是   滑动：不是',
    winds: ['北方', '东北方', '东方', '东南方', '南方', '西南方', '西方', '西北方'], low: '刚刚高过地面', overhead: '几乎在头顶', fist1: '高1拳', fists: '高{n}拳', look: '看{d}，{h}',
    fist: '伸直手臂，一个拳头就是一拳高。', notUp: '{n}还没升起，{t} 升起。', sets: '{t} 落下', allNight: '整夜可见', near: '现在就在{o}旁边', keys: '轻点：换地方   滑动：下一个', keysLast: '轻点：换地方   滑动：返回',
    day: '太阳还没下山，{t} 日落。', dusk: '天还不够黑。', tonight: '滑动：看今晚 {t} 的天空', then1: '这是 {t} 的天空。', at: '{t}', none: '现在没有行星。滑动看亮星。', here: '现在可见：{l}', then: '那时可见：{l}', light: '今晚这里天不会全黑。', rise: '{t} 日出。', bright: '太亮，看不到行星和星星。',
    atWord: '', nowWord: '现在', inTime: '{h}小时{m}分后', place: '地点：{p}', clouds: '有没有云或房子挡住，我看不到。', phase: ['新月', '娥眉月', '上弦月', '盈凸月', '满月', '亏凸月', '下弦月', '残月'], lit: '亮面{n}%', more: '还有{n}个',
    names: { moon: '月亮', mercury: '水星', venus: '金星', mars: '火星', jupiter: '木星', saturn: '土星' },
    tell: { mercury: '太阳余光里一点稳定的小光。', venus: '除月亮外最亮，纯白色。', mars: '橙红色，不闪烁。', jupiter: '很亮，乳白色，不闪烁。', saturn: '安静的淡黄色，不闪烁。' },
  },
};
// name, Chinese name, right ascension in hours, declination in degrees (J2000), brightness, what to say
const STARS = [
  ['Sirius', '天狼星', 6.7525, -16.716, -1.46, 'The brightest star of all. It flashes in all colours.', '最亮的恒星，闪着各种颜色。'], ['Canopus', '老人星', 6.3992, -52.696, -0.74, 'The second brightest star.', '第二亮的恒星。'],
  ['Alpha Centauri', '南门二', 14.6601, -60.834, -0.27, 'The nearest star you can see: 4 years away for light.', '肉眼可见最近的恒星，光要走4年。'], ['Arcturus', '大角星', 14.261, 19.182, -0.05, 'Orange. Follow the curved handle of the Plough to it.', '橙色。顺着北斗的斗柄弯过去。'],
  ['Vega', '织女星', 18.6156, 38.784, 0.03, 'Blue-white, one corner of the Summer Triangle.', '蓝白色，夏季大三角的一角。'], ['Capella', '五车二', 5.2782, 45.998, 0.08, 'Yellow-white. In truth four stars.', '黄白色，其实是四颗星。'],
  ['Rigel', '参宿七', 5.2423, -8.202, 0.13, 'Blue-white: the foot of Orion.', '蓝白色，猎户的脚。'], ['Procyon', '南河三', 7.655, 5.225, 0.34, 'A near neighbour, 11 years away for light.', '近邻，光要走11年。'],
  ['Achernar', '水委一', 1.6286, -57.237, 0.46, 'The end of the long river of stars, Eridanus.', '波江座长河的尽头。'], ['Betelgeuse', '参宿四', 5.9195, 7.407, 0.5, 'Red: the shoulder of Orion. The three stars in a row beside it are the belt.', '红色，猎户的肩。旁边三颗星是腰带。'],
  ['Altair', '牛郎星', 19.8464, 8.868, 0.77, 'White, one corner of the Summer Triangle.', '白色，夏季大三角的一角。'], ['Aldebaran', '毕宿五', 4.5987, 16.509, 0.86, 'Orange: the eye of the Bull.', '橙色，金牛的眼睛。'],
  ['Antares', '心宿二', 16.4901, -26.432, 1.0, 'Deep red: the heart of the Scorpion.', '深红色，天蝎的心脏。'], ['Spica', '角宿一', 13.4199, -11.161, 1.0, 'Blue-white, on its own in a dark part of the sky.', '蓝白色，独自在暗处。'],
  ['Pollux', '北河三', 7.7553, 28.026, 1.14, 'One of the Twins. The other, Castor, is right beside it.', '双子之一，旁边是北河二。'], ['Fomalhaut', '北落师门', 22.9608, -29.622, 1.16, 'The lonely star of autumn.', '秋天孤独的亮星。'],
  ['Deneb', '天津四', 20.6905, 45.28, 1.25, 'The tail of the Swan. One of the farthest stars you can see.', '天鹅的尾巴，肉眼可见最远的星之一。'], ['Regulus', '轩辕十四', 10.1395, 11.967, 1.35, 'The heart of the Lion.', '狮子的心脏。'],
  ['The Southern Cross', '南十字座', 12.45, -60.0, 1.3, 'Four stars in a small cross.', '四颗星组成的小十字。'], ['The Plough', '北斗七星', 12.1, 55.5, 1.8, 'Seven stars like a pan. Its outer edge points to the North Star.', '七颗星像勺子，勺口外沿指向北极星。'],
  ['The North Star', '北极星', 2.5303, 89.264, 1.97, 'Not very bright, but it never moves: that is north.', '不太亮，但从不移动：那里是正北。'],
];
// English name|Chinese name, latitude, longitude
const CITIES = `London|伦敦,51.5,-.1;Birmingham|伯明翰,52.5,-1.9;Manchester|曼彻斯特,53.5,-2.2;Leeds|利兹,53.8,-1.5;Bristol|布里斯托,51.5,-2.6;Newcastle|纽卡斯尔,55,-1.6;Edinburgh|爱丁堡,55.9,-3.2;Glasgow|格拉斯哥,55.9,-4.3;Cardiff|加的夫,51.5,-3.2;Belfast|贝尔法斯特,54.6,-5.9;Dublin|都柏林,53.3,-6.3;Cork|科克,51.9,-8.5;Paris|巴黎,48.9,2.4;Lyon|里昂,45.8,4.8;Marseille|马赛,43.3,5.4;Toulouse|图卢兹,43.6,1.4;Bordeaux|波尔多,44.8,-.6;Brussels|布鲁塞尔,50.8,4.4;Amsterdam|阿姆斯特丹,52.4,4.9;Rotterdam|鹿特丹,51.9,4.5;Luxembourg|卢森堡,49.6,6.1;Berlin|柏林,52.5,13.4;Hamburg|汉堡,53.6,10;Munich|慕尼黑,48.1,11.6;Cologne|科隆,50.9,7;Frankfurt|法兰克福,50.1,8.7;Stuttgart|斯图加特,48.8,9.2;Leipzig|莱比锡,51.3,12.4;Zurich|苏黎世,47.4,8.5;Geneva|日内瓦,46.2,6.1;Bern|伯尔尼,46.9,7.4;Vienna|维也纳,48.2,16.4;Salzburg|萨尔茨堡,47.8,13;Prague|布拉格,50.1,14.4;Warsaw|华沙,52.2,21;Krakow|克拉科夫,50.1,19.9;Budapest|布达佩斯,47.5,19;Bucharest|布加勒斯特,44.4,26.1;Sofia|索非亚,42.7,23.3;Belgrade|贝尔格莱德,44.8,20.5;Zagreb|萨格勒布,45.8,16;Ljubljana|卢布尔雅那,46.1,14.5;Athens|雅典,38,23.7;Istanbul|伊斯坦布尔,41,29;Ankara|安卡拉,39.9,32.9;Rome|罗马,41.9,12.5;Milan|米兰,45.5,9.2;Naples|那不勒斯,40.9,14.3;Turin|都灵,45.1,7.7;Florence|佛罗伦萨,43.8,11.3;Madrid|马德里,40.4,-3.7;Barcelona|巴塞罗那,41.4,2.2;Valencia|瓦伦西亚,39.5,-.4;Seville|塞维利亚,37.4,-6;Lisbon|里斯本,38.7,-9.1;Porto|波尔图,41.2,-8.6;Copenhagen|哥本哈根,55.7,12.6;Malmo|马尔默,55.6,13;Stockholm|斯德哥尔摩,59.3,18.1;Gothenburg|哥德堡,57.7,12;Oslo|奥斯陆,59.9,10.8;Bergen|卑尔根,60.4,5.3;Helsinki|赫尔辛基,60.2,24.9;Tallinn|塔林,59.4,24.8;Riga|里加,56.9,24.1;Vilnius|维尔纽斯,54.7,25.3;Reykjavik|雷克雅未克,64.1,-21.9;Kyiv|基辅,50.5,30.5;Moscow|莫斯科,55.8,37.6;Saint Petersburg|圣彼得堡,59.9,30.3;Tbilisi|第比利斯,41.7,44.8;Tel Aviv|特拉维夫,32.1,34.8;Jerusalem|耶路撒冷,31.8,35.2;Beirut|贝鲁特,33.9,35.5;Amman|安曼,31.9,35.9;Cairo|开罗,30,31.2;Tunis|突尼斯,36.8,10.2;Algiers|阿尔及尔,36.8,3.1;Casablanca|卡萨布兰卡,33.6,-7.6;Lagos|拉各斯,6.5,3.4;Accra|阿克拉,5.6,-.2;Dakar|达喀尔,14.7,-17.4;Nairobi|内罗毕,-1.3,36.8;Addis Ababa|亚的斯亚贝巴,9,38.8;Johannesburg|约翰内斯堡,-26.2,28;Cape Town|开普敦,-33.9,18.4;Durban|德班,-29.9,31;Dubai|迪拜,25.2,55.3;Riyadh|利雅得,24.7,46.7;Doha|多哈,25.3,51.5;Tehran|德黑兰,35.7,51.4;Karachi|卡拉奇,24.9,67;Lahore|拉合尔,31.5,74.3;Delhi|德里,28.6,77.2;Mumbai|孟买,19.1,72.9;Bangalore|班加罗尔,13,77.6;Chennai|金奈,13.1,80.3;Kolkata|加尔各答,22.6,88.4;Hyderabad|海得拉巴,17.4,78.5;Dhaka|达卡,23.8,90.4;Colombo|科伦坡,6.9,79.9;Kathmandu|加德满都,27.7,85.3;Bangkok|曼谷,13.8,100.5;Hanoi|河内,21,105.8;Ho Chi Minh City|胡志明市,10.8,106.7;Kuala Lumpur|吉隆坡,3.1,101.7;Singapore|新加坡,1.4,103.8;Jakarta|雅加达,-6.2,106.8;Manila|马尼拉,14.6,121;Hong Kong|香港,22.3,114.2;Macau|澳门,22.2,113.5;Taipei|台北,25,121.6;Kaohsiung|高雄,22.6,120.3;Taichung|台中,24.1,120.7;Beijing|北京,39.9,116.4;Shanghai|上海,31.2,121.5;Guangzhou|广州,23.1,113.3;Shenzhen|深圳,22.5,114.1;Chengdu|成都,30.7,104.1;Chongqing|重庆,29.6,106.6;Wuhan|武汉,30.6,114.3;Xi'an|西安,34.3,108.9;Hangzhou|杭州,30.3,120.2;Nanjing|南京,32.1,118.8;Tianjin|天津,39.1,117.2;Shenyang|沈阳,41.8,123.4;Harbin|哈尔滨,45.8,126.5;Qingdao|青岛,36.1,120.4;Kunming|昆明,25,102.7;Changsha|长沙,28.2,112.9;Urumqi|乌鲁木齐,43.8,87.6;Lhasa|拉萨,29.7,91.1;Seoul|首尔,37.6,127;Busan|釜山,35.2,129.1;Tokyo|东京,35.7,139.7;Osaka|大阪,34.7,135.5;Kyoto|京都,35,135.8;Sapporo|札幌,43.1,141.4;Fukuoka|福冈,33.6,130.4;Sydney|悉尼,-33.9,151.2;Melbourne|墨尔本,-37.8,145;Brisbane|布里斯班,-27.5,153;Perth|珀斯,-32,115.9;Adelaide|阿德莱德,-34.9,138.6;Auckland|奥克兰,-36.8,174.8;Wellington|惠灵顿,-41.3,174.8;Christchurch|基督城,-43.5,172.6;Honolulu|檀香山,21.3,-157.9;Anchorage|安克雷奇,61.2,-149.9;Seattle|西雅图,47.6,-122.3;Portland|波特兰,45.5,-122.7;San Francisco|旧金山,37.8,-122.4;San Jose|圣何塞,37.3,-121.9;Sacramento|萨克拉门托,38.6,-121.5;Los Angeles|洛杉矶,34.1,-118.2;San Diego|圣地亚哥市,32.7,-117.2;Las Vegas|拉斯维加斯,36.2,-115.1;Phoenix|凤凰城,33.4,-112.1;Salt Lake City|盐湖城,40.8,-111.9;Denver|丹佛,39.7,-105;Albuquerque|阿尔伯克基,35.1,-106.6;Dallas|达拉斯,32.8,-96.8;Houston|休斯敦,29.8,-95.4;Austin|奥斯汀,30.3,-97.7;San Antonio|圣安东尼奥,29.4,-98.5;Kansas City|堪萨斯城,39.1,-94.6;Saint Louis|圣路易斯,38.6,-90.2;Minneapolis|明尼阿波利斯,45,-93.3;Chicago|芝加哥,41.9,-87.6;Detroit|底特律,42.3,-83;Cleveland|克利夫兰,41.5,-81.7;Columbus|哥伦布,40,-83;Pittsburgh|匹兹堡,40.4,-80;Nashville|纳什维尔,36.2,-86.8;New Orleans|新奥尔良,30,-90.1;Atlanta|亚特兰大,33.7,-84.4;Miami|迈阿密,25.8,-80.2;Orlando|奥兰多,28.5,-81.4;Charlotte|夏洛特,35.2,-80.8;Washington|华盛顿,38.9,-77;Baltimore|巴尔的摩,39.3,-76.6;Philadelphia|费城,40,-75.2;New York|纽约,40.7,-74;Boston|波士顿,42.4,-71.1;Toronto|多伦多,43.7,-79.4;Ottawa|渥太华,45.4,-75.7;Montreal|蒙特利尔,45.5,-73.6;Quebec|魁北克,46.8,-71.2;Halifax|哈利法克斯,44.6,-63.6;Winnipeg|温尼伯,49.9,-97.1;Calgary|卡尔加里,51,-114.1;Edmonton|埃德蒙顿,53.5,-113.5;Vancouver|温哥华,49.3,-123.1;Hanover|汉诺威,52.4,9.7;Genoa|热那亚,44.4,8.9;Bologna|博洛尼亚,44.5,11.3;Nantes|南特,47.2,-1.6;Haifa|海法,32.8,35;Lusaka|卢萨卡,-15.4,28.3;Darwin|达尔文,-12.5,130.8;Santos|桑托斯,-24,-46.3;Mexico City|墨西哥城,19.4,-99.1;Guadalajara|瓜达拉哈拉,20.7,-103.3;Havana|哈瓦那,23.1,-82.4;Panama|巴拿马,9,-79.5;Bogota|波哥大,4.7,-74.1;Quito|基多,-.2,-78.5;Lima|利马,-12,-77;Caracas|加拉加斯,10.5,-66.9;Santiago|圣地亚哥,-33.4,-70.7;Buenos Aires|布宜诺斯艾利斯,-34.6,-58.4;Montevideo|蒙得维的亚,-34.9,-56.2;Sao Paulo|圣保罗,-23.6,-46.6;Rio de Janeiro|里约热内卢,-22.9,-43.2;Brasilia|巴西利亚,-15.8,-47.9`
  .split(';').map((c) => { const [names, lat, lon] = c.split(','), [en, cn] = names.split('|'); return { en, cn, lat: Number(lat), lon: Number(lon) }; });
// a city may be said in Traditional characters: each stands above its Simplified one
const OLD = '奧牙倫徹茲裡紐爾愛貝馬賽圖盧魯漢蘭萊錫蘇內維納薩華達亞羅靈奧陸輔聖開畢約買滿門臺廣慶陽濱島長烏齊東岡頓舊磯鳳鹽邁費溫諾熱', NEW = '奥牙伦彻兹里纽尔爱贝马赛图卢鲁汉兰莱锡苏内维纳萨华达亚罗灵奥陆辅圣开毕约买满门台广庆阳滨岛长乌齐东冈顿旧矶凤盐迈费温诺热';
/** The city in what was said: the longest name that is in it. */
function cityIn(text) {
  const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\u4e00-\u9fff]/g, (c) => NEW[OLD.indexOf(c)] ?? c).replace(/\bst\.? /g, 'saint ').replace(/[^a-z\u4e00-\u9fff]+/g, ' ').trim();
  const said = ` ${plain(text)} `.replace(/ munchen /, ' munich ').replace(/ (?:nyc|n y c) /, ' new york ').replace(/ la /, ' los angeles ').replace('雪梨', '悉尼').replace('杜拜', '迪拜').replace('纽奥良', '新奥尔良').replace('圣地牙哥', '圣地亚哥市').replace('旧金山', ' san francisco ').replace(/ koln /, ' cologne ').replace(/ wien /, ' vienna ').replace(/ kiev /, ' kyiv ');
  return CITIES.filter((c) => said.includes(` ${plain(c.en)} `) || said.includes(c.cn)).sort((a, b) => b.en.length + b.cn.length - a.en.length - a.cn.length)[0] ?? sounds(plain(text).replace(/ /g, ''), (c) => plain(c.en).replace(/ /g, ''));
}
/** A single word that was misheard ("Edin Borov"): the one city it is nearest to, if any is near. It is only a guess, and marked as one. */
function sounds(said, name) {
  if (said.length < 5 || said.length > 16) return null;
  const far = (a, b) => {
    let row = [...b, ''].map((_, i) => i);
    for (let i = 1; i <= a.length; i += 1) { const old = row; row = [i]; for (let j = 1; j <= b.length; j += 1) row[j] = Math.min(old[j] + 1, row[j - 1] + 1, old[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); }
    return row[b.length];
  };
  const [best, second] = CITIES.map((c) => ({ c, far: far(said, name(c)) / Math.max(said.length, name(c).length) })).sort((a, b) => a.far - b.far);
  return best.far <= 0.34 && best.far < second.far ? { ...best.c, guess: true } : null;
}

// ---- where things are. Angles in degrees; good to a fraction of a degree, a fist is ten.
const R = Math.PI / 180, MIN = 60000;
const sin = (d) => Math.sin(d * R), cos = (d) => Math.cos(d * R), atan2 = (y, x) => Math.atan2(y, x) / R, turn = (d) => ((d % 360) + 360) % 360;
/** Days since noon on 1 January 2000. */
const daysAt = (t) => (t - 946728000000) / 86400000;
const TILT = 23.4393;
// distance, oval, slope, mean longitude, closest point, node; then how each changes in a century (JPL, 1800 to 2050)
const ORBITS = {
  mercury: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  venus: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
  earth: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  mars: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  jupiter: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
};
/** Where a planet is, seen from the Sun: [x, y, z] in distances of the Earth. */
function aroundSun(name, d) {
  const o = ORBITS[name], c = d / 36525, [a, e, i, l, peri, node] = [0, 1, 2, 3, 4, 5].map((n) => o[n] + o[n + 6] * c), m = turn(l - peri);
  let E = m + (e / R) * sin(m);
  for (let n = 0; n < 6; n += 1) E -= (E - (e / R) * sin(E) - m) / (1 - e * cos(E));
  const x = a * (cos(E) - e), y = a * Math.sqrt(1 - e * e) * sin(E), w0 = peri - node;
  const u = x * cos(w0) - y * sin(w0), v = x * sin(w0) + y * cos(w0);
  return [u * cos(node) - v * cos(i) * sin(node), u * sin(node) + v * cos(i) * cos(node), v * sin(i)];
}
/** From the ecliptic (longitude and latitude of today) to right ascension and declination. */
const equator = (lon, lat) => ({ ra: turn(atan2(sin(lon) * cos(TILT) - Math.tan(lat * R) * sin(TILT), cos(lon))), dec: Math.asin(sin(lat) * cos(TILT) + cos(lat) * sin(TILT) * sin(lon)) / R });
const drift = (d) => d * 0.0000382;                                        // the ecliptic turns a little since 2000
function planet(name, d) {
  const p = aroundSun(name, d), s = aroundSun('earth', d), [x, y, z] = p.map((v, n) => v - s[n]);
  const far = Math.hypot(x, y, z), sun = Math.hypot(...p), lon = turn(atan2(y, x) + drift(d)), lat = Math.asin(z / far) / R;
  const angle = Math.acos((sun * sun + far * far - Math.hypot(...s) ** 2) / (2 * sun * far)) / R, base = { mercury: -0.4, venus: -4.4, mars: -1.5, jupiter: -9.4, saturn: -8.9 }[name];
  return { ...equator(lon, lat), mag: base + 5 * Math.log10(sun * far) + { mercury: 0.03, venus: 0.013, mars: 0.016, jupiter: 0.005, saturn: 0.03 }[name] * angle };
}
function sunAt(d) { const [x, y] = aroundSun('earth', d), lon = turn(atan2(-y, -x) + drift(d)); return { ...equator(lon, 0), lon }; }
function moonAt(d) {
  const L = 218.3164477 + 13.17639648 * d, D = 297.8501921 + 12.19074912 * d, M = 357.5291092 + 0.98560028 * d, A = 134.9633964 + 13.06499295 * d, F = 93.272095 + 13.22935024 * d;
  const lon = L + 6.289 * sin(A) + 1.274 * sin(2 * D - A) + 0.658 * sin(2 * D) + 0.214 * sin(2 * A) - 0.185 * sin(M) - 0.114 * sin(2 * F) + 0.059 * sin(2 * D - 2 * A) + 0.057 * sin(2 * D - M - A) + 0.053 * sin(2 * D + A) + 0.046 * sin(2 * D - M) - 0.041 * sin(M - A) - 0.035 * sin(D) - 0.03 * sin(M + A);
  const lat = 5.128 * sin(F) + 0.281 * sin(A + F) + 0.278 * sin(A - F) + 0.173 * sin(2 * D - F) + 0.055 * sin(2 * D - A + F) + 0.046 * sin(2 * D - A - F) + 0.033 * sin(2 * D + F);
  return { ...equator(lon, lat), lon: turn(lon) };
}
/** How high above the ground and in which direction (0 north, 90 east), from this place. */
function seen({ ra, dec }, t, at) {
  const angle = turn(280.46061837 + 360.98564736629 * daysAt(t) + at.lon) - ra;
  const high = Math.asin(sin(at.lat) * sin(dec) + cos(at.lat) * cos(dec) * cos(angle)) / R;
  return { high, wind: turn(atan2(-cos(dec) * sin(angle), sin(dec) * cos(at.lat) - cos(dec) * cos(angle) * sin(at.lat))) };
}
const PLANETS = ['venus', 'jupiter', 'mars', 'saturn', 'mercury'];
function find(id, t) { const d = daysAt(t); return id === 'sun' ? sunAt(d) : id === 'moon' ? moonAt(d) : planet(id, d); }
/** The Moon is near enough for the place on Earth to matter: up to one degree lower. */
function look(id, t, at) { const s = seen(typeof id === 'string' ? find(id, t) : id, t, at); return id === 'moon' ? { ...s, high: s.high - 0.95 * cos(s.high) } : s; }
/** The first moment after t, within a day, at which `is` becomes true; 0 when it does not. */
function first(t, is) {
  for (let a = t; a < t + 24 * 60 * MIN; a += 10 * MIN) if (is(a + 10 * MIN)) { let lo = a, hi = a + 10 * MIN; while (hi - lo > MIN / 2) { const mid = (lo + hi) / 2; if (is(mid)) hi = mid; else lo = mid; } return hi; }
  return 0;
}
const apart = (a, b) => Math.acos(Math.min(1, sin(a.dec) * sin(b.dec) + cos(a.dec) * cos(b.dec) * cos(a.ra - b.ra))) / R;
/** Everything worth looking at, at this moment from this place: the Moon, planets, then stars, the brightest first. */
function sky(t, at) {
  const sun = look('sun', t, at).high;
  const bodies = ['moon', ...PLANETS].map((id) => ({ id, ...find(id, t), ...look(id, t, at) }));
  const young = turn(find('moon', t).lon - find('sun', t).lon), lit = Math.round(50 * (1 - cos(young)));
  const planets = bodies.slice(1).filter((b) => b.high > (b.id === 'mercury' ? 6 : 4) && sun < (b.mag < -3 ? -1 : b.mag < -1.5 ? -4 : -7)).sort((a, b) => a.mag - b.mag);
  const stars = STARS.map(([name, cn, ra, dec, mag, en, zh]) => { const s = { ra: turn(ra * 15 + 0.0000128 * daysAt(t) * 1.2), dec }; return { id: 'star', name, cn, mag, en, zh, ...s, ...seen(s, t, at) }; })
    .filter((s) => s.high > (s.mag > 1.2 ? 20 : 10)).sort((a, b) => a.mag - b.mag);
  const north = stars.find((s) => s.name === 'The North Star'), chosen = stars.filter((s) => s !== north).slice(0, 5);
  return { moon: bodies[0].high > 3 && lit > 1 ? { ...bodies[0], young, lit } : null, planets, stars: sun < -8 ? [...chosen, ...(north ? [north] : [])] : [], bodies };
}

// ---- the map of the sky: every star down to brightness 3.6 and the lines of 32 constellations.
// From d3-celestial (c) 2015 Olaf Frohn, BSD licence: see LICENSE-d3-celestial.txt beside this file.
// right ascension and declination in tenths of a degree (J2000), brightness in tenths
const MAP = '1013 -167 -14,960 -527 -6,2139 192 0,2199 -608 0,2792 388 0,792 460 1,786 -82 2,1148 52 4,244 -572 5,888 74 5,2110 -604 6,2977 89 8,1866 -631 8,690 165 9,2013 -112 10,2474 -264 11,1163 280 12,3444 -296 12,1919 -597 13,3104 453 13,2199 -608 14,1521 120 14,1047 -290 15,1136 319 16,1878 -571 16,2634 -371 16,813 63 16,816 286 17,1383 -697 17,841 -12 17,3321 -470 17,852 -19 17,1224 -473 18,1935 560 18,511 499 18,2760 -344 18,1659 618 18,1071 -264 18,2069 493 19,1256 -595 19,2643 -430 19,899 449 19,2522 -690 19,994 164 19,1312 -547 19,3064 -567 19,380 893 20,957 -180 20,1419 -87 20,318 235 20,1550 198 20,109 -180 20,2838 -263 21,2117 -364 21,21 291 21,174 356 21,869 -97 21,2227 742 21,3407 -469 21,2637 126 21,470 410 21,310 423 21,1773 146 21,142 607 22,1904 -490 22,1209 -400 22,1393 -593 22,2337 267 22,1370 -434 22,2010 549 22,3056 403 22,101 565 22,2692 515 22,830 -3 23,23 591 23,2050 -535 23,2401 -226 23,2525 -343 23,2205 -474 23,2189 -422 23,1655 564 23,2212 271 24,3260 99 24,2656 -390 24,66 -423 24,1785 537 24,2576 -157 24,3459 281 24,1110 -293 25,3196 626 25,1405 -550 25,3116 340 25,3462 152 25,456 41 25,2493 -106 25,2089 -473 26,1685 205 26,2414 -198 26,832 -178 26,1821 -507 26,1840 -175 26,2857 -299 26,2293 -94 26,2361 64 26,287 208 26,849 -341 27,899 372 27,1886 -234 27,215 602 27,2087 184 27,2246 -431 27,742 332 27,1617 -494 27,1893 -691 27,2627 -373 27,1093 -371 27,2752 -298 27,2966 106 27,2436 -37 27,2460 615 27,1607 -644 27,1904 -14 27,839 -59 28,2001 -367 28,2227 -160 28,2659 46 28,770 -51 28,2476 215 28,2587 144 28,1838 -587 28,2626 523 28,2338 -412 28,821 -208 28,2503 316 28,64 -773 28,2490 -282 28,2770 -254 28,33 152 28,1219 -243 28,2388 -634 28,585 319 28,2613 -555 28,2630 -499 28,569 241 29,1955 110 29,3268 -161 29,297 -616 29,2962 451 29,957 225 29,2297 -687 29,3346 -603 29,446 -403 29,2874 -210 29,1118 83 29,1940 383 29,2397 -261 29,595 400 29,2453 -256 29,3229 -56 29,462 535 29,1468 -651 29,3408 302 29,1025 -506 29,1875 -165 29,3314 -3 30,595 -135 30,844 211 30,1465 238 30,2715 -304 30,1997 -232 30,2669 -401 30,2864 139 30,324 350 30,1674 445 30,2302 718 30,2530 -380 30,3285 -374 30,557 478 30,951 -301 30,1058 -238 30,1825 -226 30,755 438 30,1916 -681 30,2180 383 30,2927 280 31,3053 -148 31,1010 251 31,1556 415 31,2881 677 31,2744 -368 31,1338 59 31,1624 -162 31,1739 -630 31,3094 -473 31,877 -358 31,1348 480 31,2547 -560 31,2588 248 31,2248 -421 31,1403 344 31,1428 -570 32,2588 368 32,994 -432 32,1432 517 32,2572 657 32,2814 -270 32,766 412 32,2206 -650 32,725 70 32,764 -224 32,2544 94 32,2675 -370 32,3182 302 32,3548 776 32,2303 -406 32,2446 -47 32,2753 -29 32,3222 706 32,1020 -619 32,3028 -8 32,1123 -433 33,2116 -267 33,2260 -253 33,2847 327 33,568 -742 33,98 309 33,2605 -250 33,3437 -158 33,782 -162 33,1534 -700 33,2312 590 33,685 -550 33,1580 -617 33,937 225 33,2613 -564 33,165 -467 33,463 388 33,1839 570 33,2580 -432 33,2698 -98 33,2867 -277 33,636 -625 33,1686 154 33,1173 -249 33,286 637 34,811 -24 34,1013 129 34,1276 607 34,2914 31 34,2307 -447 34,1317 64 34,2037 -6 34,838 99 34,1543 -613 34,1939 34 34,3327 582 34,672 159 34,221 -433 34,602 125 34,2074 -417 34,2281 -521 34,3113 618 34,3404 108 34,283 296 34,2400 -384 34,2666 277 34,3112 -662 34,1377 -590 34,1542 234 34,2866 -49 34,1543 429 35,123 578 35,171 -102 35,1192 -530 35,2289 333 35,408 32 35,2074 -425 35,1518 168 35,2507 389 35,260 -159 35,1054 -279 35,1696 331 35,2255 404 35,2767 -460 35,3421 -513 35,1025 -325 35,1100 220 35,3424 662 35,2997 195 35,3425 246 35,558 -98 35,1453 99 35,1492 -546 35,2825 334 35,2844 -211 35,3325 62 35,672 192 35,1241 92 35,1733 -319 35,2374 -34 35,2644 -154 35,645 -338 36,867 -148 36,2149 -461 36,2753 727 36,3022 -662 36,49 -88 36,341 -515 36,1698 -148 36,2531 -380 36,1161 244 36,1359 472 36,2180 304 36,2305 -363 36,1095 165 36,3045 -125 36,245 486 36,794 -68 36,861 -224 36,1777 18 36,1853 -604 36,210 -82 36,1032 340 36,1301 -529 36,1427 -405 36,2343 -281 36,2628 -607 36'.split(',').map((x) => x.split(' ').map((n) => n / 10));
// English name|Chinese name|lines
const FIGURES = 'Orion|猎户座|919 148 886 203 910 201 930 142 906 96 888 74 813 63 737 102,746 17 736 24 728 56 725 70 727 89 737 102 741 135 761 154 774 156,786 -82 811 -24 830 -3 813 63 838 99 888 74 852 -19 869 -97,852 -19 841 -12 830 -3;Great Bear|大熊座|1839 570 1659 618 1655 564 1785 537 1839 570 1935 560 2010 549 2069 493,1785 537 1765 478 1696 331 1695 315,1765 478 1674 445 1556 415,1674 445 1543 429,1659 618 1429 631 1276 607 1477 590 1655 564,1655 564 1480 541 1432 517 1348 480,1359 472 1432 517;Little Bear|小熊座|2360 778 2444 758 2302 718 2227 742 2360 778 2515 820 2631 866 380 893;Cassiopeia|仙后座|286 637 215 602 142 607 101 565 23 591;Lion|狮子座|1521 120 1518 168 1550 198 1685 205 1773 146 1686 154 1521 120,1550 198 1542 234 1482 260 1465 238;Swan|天鹅座|3182 302 3116 340 3056 403 2962 451 2924 517 2893 534,3104 453 3056 403 2991 351 2927 280;Lyra|天琴座|2812 376 2811 396 2792 388 2812 376 2836 369 2847 327 2825 334 2812 376;Eagle|天鹰座|2966 106 2977 89 2988 64 3028 -8 2981 10 2914 31 2864 139 2977 89 2914 31 2866 -49;Twins|双子座|937 225 957 225 1010 251 1078 302 1136 319 1163 280 1140 269 1100 220 1060 206 994 164 1013 129,1100 220 1095 165;Bull|金牛座|844 211 690 165 672 159 649 156 657 175 672 192 816 286,649 156 602 125 518 97 608 60,518 97 512 90 542 4;Great Dog|大犬座|957 -180 1013 -167 1058 -238 1071 -264 1054 -279 1047 -290 951 -301,1110 -293 1071 -264,1013 -167 1040 -171 1059 -156 1035 -120 1040 -171;Scorpion|天蝎座|2397 -261 2401 -226 2414 -198,2401 -226 2453 -256 2474 -264 2490 -282 2525 -343 2530 -380 2536 -424 2580 -432 2643 -430 2669 -401 2656 -390 2634 -371;Archer|人马座|2744 -368 2760 -344 2752 -298 2770 -254 2734 -211,2907 -445 2910 -406 2857 -299 2814 -270 2770 -254,2988 -419 2999 -353 2990 -263 2942 -249 2913 -245 2889 -253 2838 -263 2814 -270 2752 -298 2715 -304 2760 -344 2857 -299 2867 -277 2838 -263 2862 -217 2874 -210 2894 -190 2904 -178 2904 -160,2862 -217 2844 -211 2835 -227 2838 -263;Herdsman|牧夫座|2068 175 2087 184 2139 192 2180 304 2180 383 2255 404 2289 333 2212 271 2139 192 2203 137,2180 383 2141 461 2134 518 2163 519 2141 461;Pegasus|飞马座|3325 332 3408 302 3459 281 21 291 33 152 3462 152 3417 122 3404 108 3325 62 3260 99,3462 152 3459 281 3425 246 3416 236 3318 253 3262 256;Andromeda|仙女座|310 423 174 356 98 309 21 291,143 234 118 243 96 293 98 309 92 337 3545 433 3455 423,3545 433 3551 443 3544 465,174 356 142 385 125 411 174 472 245 486,3551 443 3565 464;Virgin|室女座|1765 65 1777 18 1850 -7 1904 -14 1975 -55 2013 -112 2140 -60 2208 -57,1955 110 1939 34 1904 -14,1975 -55 2037 -6 2104 15 2216 19;Charioteer|御夫座|899 449 792 460 766 412 742 332 816 286 899 372 899 449 899 543 792 460 755 438 756 411;Cross|南十字座|1919 -597 1838 -587,1866 -631 1878 -571;Centaur|半人马座|1703 -545 1821 -507 1870 -502 1904 -490 2050 -535 2089 -473 2074 -425 2074 -417 2117 -364 2189 -422 2248 -421,2074 -417 2001 -367,2199 -608 2050 -535 2110 -604,1870 -502 1829 -524 1729 -594;Perseus|英仙座|561 323 585 319 597 358 595 400 563 426 557 478 541 482 511 499 462 535 427 559 436 528 473 496 474 449 470 410 478 396 463 388 447 397 449 410 470 410,616 504 637 484 622 477 557 478,473 496 410 492 259 507;Little Dog|小犬座|1148 52 1118 83;Crow|乌鸦座|1821 -247 1825 -226 1840 -175 1875 -165 1886 -234 1825 -226;Hercules|武仙座|2455 192 2476 215 2503 316 2507 389 2485 424 2449 463 2422 449 2382 425,2503 316 2551 309,2507 389 2588 368,2691 373 2609 371 2588 368 2551 309 2588 248 2666 277 2694 292 2719 288,2587 144 2476 215;Keel|船底座|994 -432 960 -527 1383 -697 1534 -700 1607 -644 1580 -617 1543 -613 1393 -593 1256 -595 1192 -530 1224 -473 1312 -547 1393 -593,1607 -644 1666 -624 1671 -619 1682 -603 1671 -590 1634 -589 1580 -617;Cepheus|仙王座|3074 630 3113 618 3196 626 3259 588 3338 570 3327 582 3373 584 3424 662 3548 776 3222 706 3196 626,3222 706 3424 662;Ram|白羊座|425 273 318 235 287 208 284 193;Northern Crown|北冕座|2332 314 2320 291 2337 267 2357 263 2374 261 2394 269 2404 299;Capricorn|摩羯座|3044 -125 3053 -148 3072 -178 3115 -253 3130 -269 3217 -224 3268 -161 3250 -167 3206 -168 3165 -172 3044 -125;Southern Fish|南鱼座|3402 -270 3444 -296 3440 -325 3431 -329 3379 -323 3321 -330 3262 -330 3269 -309 3321 -330 3402 -270;Crane|天鹤座|3452 -528 3421 -513 3407 -469 3374 -437 3321 -470 3407 -469,3373 -435 3339 -413 3315 -395 3285 -374;Dolphin|海豚座|3083 113 3094 146 3099 159 3117 161 3109 151 3094 146'
  .split(';').map((x) => { const [en, cn, lines] = x.split('|'); return { en, cn, lines: lines.split(',').map((l) => { const n = l.split(' ').map((v) => v / 10); return n.flatMap((_, i) => (i % 2 ? [] : [[n[i], n[i + 1]]])); }) }; });

// ---- the screens
const ms = (g) => g.now().getTime();
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const PLANET_WORDS = { moon: /\bmoon\b|月亮/i, mercury: /\bmercury\b|水星/i, venus: /\bvenus\b|金星/i, mars: /\bmars\b|火星/i, jupiter: /\bjupiter\b|木星/i, saturn: /\bsaturn\b|土星/i };
const planetIn = (t) => Object.entries(PLANET_WORDS).find(([, r]) => r.test(t))?.[0] ?? '';
let wanted = '', w, zh, sight = null, seenAt = 0, seenNow = 0, chosen = false, place = null, page = 0, cards = [], drawn = 0, wrong = '', busy = false, visit = false, guess = null;      // visit: shown for a moment, without swipes; guess: a city that was only guessed, not yet taken: { city, said }
/** Far from where the clock of the computer is: its time says nothing there, so "in 3:10 h" instead. */
const abroad = () => { const d = new Date(seenNow), gap = Math.abs(place.lon / 15 + d.getTimezoneOffset() / 60); return Math.min(gap, 24 - gap) > 3; };
const clock = (t) => { if (place && abroad()) { const m = Math.max(0, Math.round((t - seenNow) / MIN)); return m < 2 ? w.nowWord : say(w.inTime, { h: Math.floor(m / 60), m: String(m % 60).padStart(2, '0') }); } return `${w.atWord}${hour(t)}`; };
let hour = String;                         // g.time: the way the phone writes it
const nameOf = (b) => (b.id === 'star' ? (zh ? b.cn : b.name) : w.names[b.id]);
const height = (h) => (h < 8 ? w.low : h > 75 ? w.overhead : Math.round(h / 10) === 1 ? w.fist1 : say(w.fists, { n: Math.round(h / 10) }));
const direction = (b) => (b.high > 75 ? `${height(b.high)[0].toUpperCase()}${height(b.high).slice(1)}` : say(w.look, { d: w.winds[Math.round(b.wind / 45) % 8], h: height(b.high) }));
/** New, half and full are only a day wide; between them it grows or shrinks. */
const phaseOf = (young) => { const quarter = Math.round(young / 90), exact = Math.abs(young - quarter * 90) < 8; return exact ? (quarter * 2) % 8 : Math.floor(young / 90) * 2 + 1; };
function ends(b, t) {
  const at = first(t, (x) => look(b.id === 'star' ? b : b.id, x, place).high < 0), light = look('sun', t, place).high > -6, morning = light ? 0 : first(t, (x) => look('sun', x, place).high > -6);
  if (at && (b.id === 'moon' || light || !morning || at < morning)) return say(w.sets, { t: clock(at) });
  return light ? '' : w.allNight;
}
function build(t) {
  seenNow = t;
  const high = (x) => look('sun', x, place).high, sun = high(t), dark = (x) => high(x) < -9, first1 = (is) => first(t, is);
  let when = t; const intro = chosen ? [say(w.place, { p: zh ? place.cn : place.en })] : [];
  if (!dark(t)) {
    const night = first1(dark), rise = sun < -0.8 ? first1((x) => high(x) > -0.8) : 0;
    if (sun < -1 && rise && (!night || rise < night)) intro.push(say(w.rise, { t: clock(rise) }));   // early morning: what is up now
    else if (night) { when = night; const down = sun > -0.8 ? first1((x) => high(x) < -0.8) : 0; intro.push(down ? say(w.day, { t: clock(down) }) : w.dusk); } else {
      // no real night: the darkest moment there is
      for (let x = t; x < t + 24 * 60 * MIN; x += 10 * MIN) if (high(x) < high(when)) when = x;
      intro.push(w.light); if (high(when) > -4) { intro.push(w.bright); when = t; }
    }
  }
  const s = sky(when, place), up = [s.moon, ...s.planets].filter(Boolean), list = up.map(nameOf).join(zh ? '、' : ', ');
  intro.push(up.length ? say(when > t ? w.then : w.here, { l: list }) : s.stars.length ? (visit ? w.none.match(/^.+?[.。]/)[0] : w.none) : '');
  if (when > t) intro.push('', say(visit ? w.then1 : w.tonight, { t: clock(when) }));
  else if (up.length || s.stars.length) intro.push('', w.fist);
  const miss = wanted && !up.some((b) => b.id === wanted) ? first(when, (x) => look(wanted, x, place).high > 4) : 0;
  if (miss) intro.splice(chosen ? 1 : 0, 0, say(w.notUp, { n: w.names[wanted], t: clock(miss) }));
  const later = when > t ? ` ${say(w.at, { t: clock(when) })}` : '';
  seenAt = when; sight = { up, stars: s.stars, sun: look('sun', when, place), all: mapAt(when) };
  cards = [{ body: intro }, ...[...up, ...s.stars].map((b) => {
    const close = s.bodies.filter((o) => o.id !== b.id && o.high > 0 && (o.id !== 'moon' || s.moon) && b.id !== 'star' && apart(o, b) < 7)[0];
    const about = b.id === 'moon' ? `${w.phase[phaseOf(b.young)]}${zh ? '，' : ', '}${say(w.lit, { n: b.lit })}` : b.id === 'star' ? (zh ? b.zh : b.en) : w.tell[b.id];
    return { b, about, later, more: [direction(b), b.id === 'star' && b.name === 'The North Star' ? '' : ends(b, when)].filter(Boolean).join('  ·  '), body: [`${nameOf(b)}${later}`, direction(b), about, [b.id === 'star' && b.name === 'The North Star' ? '' : ends(b, when), close && when === t ? say(w.near, { o: nameOf(close).replace(/^The/, 'the') }) : ''].filter(Boolean).join('. ')].filter(Boolean) };
  }), { body: [say(w.place, { p: zh ? place.cn : place.en }), '', w.fist, w.clouds] }];
}
const T = (text, x, y, size = 22, more = {}) => ({ text: String(text), at: [x, y], size, ...more });
/** The picture, and the same screen in words: for a screen reader, and for glasses that take no pictures. */
const put = (g, { top, body, bottom }, shapes) => (g.draw ? g.draw({ shapes, bottom, words: [top, ...[body].flat()].filter((l) => l.trim()).join('\n') }) : g.show({ top, body, bottom }));
/** Every star of the map and every line, as height and direction at this moment. */
function mapAt(t) {
  if (look('sun', t, place).high > -5) return { stars: [], figures: [] };   // too light for them
  const shift = 0.0000128 * daysAt(t) * 1.2, put1 = ([ra, dec]) => seen({ ra: ra + shift, dec }, t, place);
  return { stars: MAP.map(([ra, dec, mag]) => ({ ...put1([ra, dec]), mag })), figures: FIGURES.map((f) => ({ ...f, lines: f.lines.map((l) => l.map(put1)) })) };
}
const dot = (x, y, mag, l = 15) => ({ circle: [Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.max(0.8, Math.round((3.4 - mag * 0.72) * 10) / 10)], fill: Math.max(5, Math.min(15, Math.round(l - mag * 2.4))) });
/** The lines of a constellation, broken where they leave the picture. */
function strokes(lines, at, line = 4) {
  const out = [];
  for (const l of lines) { let run = []; for (const p of [...l, null]) { const xy = p && at(p); if (xy) run.push(...xy.map((n) => Math.round(n))); else { if (run.length >= 4) out.push({ path: run, line, width: 1.5 }); run = []; } } }
  return out;
}
/** A direction in the sky as an arrow: east, north, up. */
const arrow = (p) => [cos(p.high) * sin(p.wind), cos(p.high) * cos(p.wind), sin(p.high)];
function body(b, x, y, big = 1, at = null) {
  if (b.id === 'moon') {
    // the lit side looks at the sun, wherever that is in this picture
    const r = 11 * big, k = Math.cos(b.young * R), edge = [], m = arrow(b), s = arrow(sight.sun), along = m[0] * s[0] + m[1] * s[1] + m[2] * s[2], step = m.map((n, i) => n + 0.02 * (s[i] - along * n) / Math.sqrt(1 - along * along || 1)), size = Math.hypot(...step);
    const to = at?.({ high: Math.asin(step[2] / size) / R, wind: turn(atan2(step[0], step[1])) }) ?? [x + 1, y];
    for (let a = 0; a <= 180; a += 15) edge.push(r * sin(a), -r * cos(a));
    for (let a = 180; a >= 0; a -= 15) edge.push(r * k * sin(a), -r * cos(a));
    return [{ circle: [x, y, r], fill: 2, line: 6, width: 1 }, { group: [{ area: edge.map((n) => Math.round(n * 10) / 10), fill: 15 }], at: [x, y], turn: Math.round(atan2(to[1] - y, to[0] - x)) }];
  }
  const r = (b.mag < -3 ? 6 : b.mag < -1 ? 5 : 4) * big;
  return [...(b.id === 'saturn' ? [{ path: [x - r * 2, y + r * 0.8, x + r * 2, y - r * 0.8], line: 12, width: 2 }] : []), { circle: [x, y, r], fill: 15 }, ...(b.mag < -1 ? [0, 90, 180, 270].map((a) => ({ path: [x + sin(a) * (r + 3), y + cos(a) * (r + 3), x + sin(a) * (r + 8), y + cos(a) * (r + 8)], line: 9, width: 2 })) : [])];
}
/** The whole sky as one looks straight up: north at the top, east on the left. */
function dome() {
  const cx = 128, cy = 128, r = 112, at = (p) => (p.high < 0 ? null : [cx - sin(p.wind) * r * Math.tan((90 - p.high) * R / 2), cy - cos(p.wind) * r * Math.tan((90 - p.high) * R / 2)]);
  const [n, e, s1, w1] = zh ? ['北', '东', '南', '西'] : ['N', 'E', 'S', 'W'], out = [{ circle: [cx, cy, r], line: 7, width: 2 }];
  for (const f of sight.all.figures) out.push(...strokes(f.lines, at, 3));
  for (const p of sight.all.stars) { const xy = at(p); if (xy && p.mag < 3.2) out.push(dot(...xy, p.mag, 13)); }
  if (sight.sun.high > 0) { const [x, y] = at(sight.sun).map(Math.round); out.push({ circle: [x, y, 15], fill: 0 }, { icon: 'sun', at: [x, y], size: 26 }); }
  for (const b of sight.up) { const [x, y] = at(b); out.push(...body(b, x, y, 0.85, at)); }
  [[n, cx, cy - r], [e, cx - r, cy], [s1, cx, cy + r], [w1, cx + r, cy]].forEach(([t, x, y]) => out.push({ circle: [x, y, 13], fill: 0 }, T(t, x, y, 20, { align: 'center', bold: true, light: 4 })));
  return out;
}
/** Out of the window: the part of the sky around one thing, with the ground, the compass and the lines. */
function view(b) {
  const W2 = 288, high = 172, scale = 4.6 * 57.3 / 2, up = Math.max(13, Math.min(82, b.high)), mid = b.high < 26 ? 88 + (26 - b.high) * 0.6 : 88;
  // seen from inside the sphere: the picture is flat around the middle (stereographic)
  const at = (p) => {
    const away = turn(p.wind - b.wind + 180) - 180, c = sin(up) * sin(p.high) + cos(up) * cos(p.high) * cos(away);
    if (c < 0.1) return null;
    const k = scale * 2 / (1 + c), x = W2 + k * cos(p.high) * sin(away), y = mid - k * (cos(up) * sin(p.high) - sin(up) * cos(p.high) * cos(away));
    return x < -40 || x > 616 || y < -30 || y > 200 || p.high < -3 ? null : [x, y];
  };
  const out = [], [x0, y0] = at(b) ?? [W2, mid], taken = [[x0, y0, 32, 32]];
  // a name is written only where nothing else is
  const name = (text, x, y, light) => { const half = [...text].reduce((n, c) => n + (c > '\u2e7f' ? 9 : 5), 4); x = Math.round(x); y = Math.round(y); if (x - half < 2 || x + half > 574 || y < 12 || y > high - 10 || taken.some(([a, c, d, e]) => Math.abs(a - x) < d + half && Math.abs(c - y) < e + 10)) return; taken.push([x, y, half, 10]); out.push(T(text, x, y, 20, { align: 'center', light })); };
  const names = [];
  for (const f of sight.all.figures) {
    out.push(...strokes(f.lines, at, 5));
    const pts = f.lines.flat().map((p) => (p.high > 2 ? at(p) : null)).filter(Boolean), all = f.lines.flat().length;
    if (pts.length < all * 0.6) continue;
    names.push([zh ? f.cn : f.en, pts.reduce((n, p) => n + p[0], 0) / pts.length, Math.max(...pts.map((p) => p[1])) + 14]);
  }
  for (const p of sight.all.stars) { const xy = p.high > 0 ? at(p) : null; if (xy && xy[1] < high) out.push(dot(...xy, p.mag)); }
  const ground = [], floor = (away) => { const k = scale * 2 / (1 + cos(up) * cos(away)); return [W2 + k * sin(away), mid + k * sin(up) * cos(away)]; }, line = Array.from({ length: 27 }, (_, i) => floor(i * 8 - 104));
  if (b.high < 66) for (const [x, y] of line) if (x > -500 && x < 1076) ground.push(Math.round(x), Math.round(Math.min(y, 400)));
  if (ground.length >= 4) {
    taken.push(...line.map(([x, y]) => [x, y + 10, 26, 14])); out.push({ area: [...ground, ground.at(-2), 420, ground[0], 420], fill: 1 }, { path: ground, line: 9, width: 2 });
    (zh ? ['北', '东北', '东', '东南', '南', '西南', '西', '西北'] : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']).forEach((t, i) => { const xy = at({ wind: i * 45, high: 0 }); if (xy && xy[0] > 16 && xy[0] < 560 && xy[1] < high - 24) out.push(T(t, Math.round(xy[0]), Math.round(xy[1]) + 13, 20, { align: 'center', bold: true, light: 15 })); });
  }
  for (const o of sight.up) if (o.id !== b.id) { const xy = at(o); if (xy && xy[1] < high) { out.push(...body(o, ...xy, 0.9, at)); taken.push([...xy, 10, 8]); names.unshift([nameOf(o), xy[0], xy[1] - 22, 11]); } }
  for (const [text, x, y, l = 6] of names) name(text, x, y, l);
  if (b.id !== 'star') out.push(...body(b, x0, y0, 1.3, at)); else out.push({ circle: [x0, y0, 5.5], fill: 15 });
  out.push(...[45, 135, 225, 315].map((a) => ({ arc: [x0, y0, 27, a - 24, a + 24], line: 15, width: 2 })));
  return [...out, { box: [-2, high, 580, 260], fill: 0 }];
}
function picture() {
  const c = cards[page];
  if (c.b) return [...view(c.b), T(`${nameOf(c.b)}${c.later}`, 12, 193, 36, { bold: true, room: 400 }), T(`${page} / ${cards.length - 2}`, 566, 193, 20, { align: 'right', light: 4 }), T(c.more, 12, 220, 20, { light: 15, room: 554 }), T(c.about, 12, 243, 20, { light: 4, room: 554 })];
  if (page) {
    // the fist: a hand at arm's length covers ten degrees
    const fist = (y, l) => ({ box: [92, y - 28, 84, 54], round: 16, line: l, width: 3, fill: 1 }), folds = (y, l) => [112, 134, 156].map((x) => ({ path: [x, y - 26, x, y - 2], line: l, width: 2 }));
    return [{ path: [20, 232, 250, 232], line: 9, width: 2 }, ...[[204, 14], [148, 9], [92, 5]].flatMap(([y, l], i) => [fist(y, l), ...folds(y, l), T(`${(i + 1) * 10}°`, 212, y, 20, { light: l })]), { icon: 'star', at: [134, 34], size: 30 }, T(c.body[0], 292, 50, 24, { bold: true, room: 276, lines: 2 }), T(w.fist, 292, 124, 20, { light: 15, room: 276, lines: 3 }), T(w.clouds, 292, 208, 20, { light: 4, room: 276, lines: 3 })];
  }
  const [head, ...rest] = c.body.filter(Boolean);
  return [...dome(), T(abroad() ? (seenAt - seenNow < MIN ? w.nowWord : clock(seenAt)) : hour(seenAt), 270, 40, abroad() ? (zh ? 25 : 34) : 52, { bold: true, room: 190 }), T(zh ? place.cn : place.en, 566, 46, 20, { align: 'right', light: 4, room: 150 }), T(chosen ? rest[0] ?? head : head, 270, 116, 24, { bold: true, room: 296, lines: 3 }), T((chosen ? rest.slice(1) : rest).map((l) => (/[.。！!]$/.test(l) ? l : `${l}${zh ? '。' : '.'}`)).join(zh ? '' : ' '), 270, 200, 20, { light: 4, room: 296, lines: 4 })];
}
const dark1 = () => [...[[60, 40, 3], [150, 90, 2], [250, 34, 4], [356, 70, 2], [446, 30, 3], [530, 84, 2], [98, 118, 2], [488, 128, 3]].map(([x, y, r]) => ({ circle: [x, y, r], fill: 9 })), { path: [150, 90, 250, 34, 356, 70, 446, 30], line: 4, width: 1.5 }, { icon: 'moon', at: [288, 92], size: 72, light: 13 }];
/** Takes a city, keeps it for next time, and turns to the planet that was named with it. */
function take(g, city, said) {
  place = CITIES.find((c) => c.en === city.en); chosen = true; cards = []; page = 0; wrong = '';
  wanted = planetIn(said); g.save('city', place.en);
}
function draw(g) {
  const t = ms(g);
  if (guess) { const ask = say(w.guess, { p: zh ? guess.city.cn : guess.city.en }); return put(g, { top: w.title, body: [ask], bottom: w.keysGuess }, [...dark1(), T(ask, 288, 186, 24, { align: 'center', bold: true, room: 550, lines: 2 })]); }
  if (!place) return put(g, { top: w.title, body: wrong ? [say(w.unknown, { t: wrong })] : w.where, bottom: w.keysWhere }, [...dark1(), T(wrong ? say(w.unknown, { t: wrong }) : w.where[0], 288, 166, 24, { align: 'center', bold: true, room: 550, lines: 3 }), ...(wrong ? [] : [T(`${w.where[2]} ${w.where[3]}`, 288, 224, 20, { align: 'center', light: 4, room: 550, lines: 2 })])]);
  if (!cards.length || Math.abs(t - drawn) > 60000) { build(t); drawn = t; if (wanted) page = Math.max(0, cards.findIndex((c) => c.b?.id === wanted)); wanted = ''; }
  page = Math.max(0, Math.min(cards.length - 1, page));
  return put(g, { top: `${w.title}   ${hour(t)}   ${page + 1}/${cards.length}`, body: cards[page].body, bottom: page === cards.length - 1 ? w.keysLast : w.keys }, picture());
}

app({
  start(g) {
    hour = (t) => g.time(t);
    zh = g.lang !== 'en'; w = g.lang === 'en' ? WORDS.en : WORDS.zh;
    place = CITIES.find((c) => c.en === g.load('city')) ?? null; guess = null;
    const asked = g.load('asked');                          // "where is Jupiter tonight", and then opened
    if (asked) wanted = Object.entries(PLANET_WORDS).find(([, r]) => r.test(asked))?.[0] ?? '';
    draw(g);
  },
  /** "What can I see in the sky tonight", with no app open. Only once it knows the place. */
  said(g, words) {
    visit = true;
    // a planet that was named is noted before the first screen: the sky is worked out once, not twice (a sentence has half a second)
    wanted = planetIn(words);
    this.start(g);
    if (!place) return false;
    return cards[page].body.filter((l) => l && l !== w.fist).map((l) => (/[.。]$/.test(l) ? l : `${l}${zh ? '。' : '.'}`)).join(zh ? '' : ' ');
  },
  async tap(g) {
    if (busy) return;
    if (guess) { take(g, guess.city, guess.said); guess = null; return draw(g); }
    busy = true;
    let text = '';
    try { text = String(await g.listen(w.hint) ?? '').trim(); } finally { busy = false; }
    const city = text ? cityIn(text) : null, asked = place && !city && planetIn(text);
    if (city?.guess) guess = { city, said: text }; else if (city) take(g, city, text); else if (asked) { wanted = asked; cards = []; } else if (text && !place) wrong = text.slice(0, 40);
    else if (text) return put(g, { top: w.title, body: [say(w.unknown, { t: text.slice(0, 40) })], bottom: w.keys }, [...dark1(), T(say(w.unknown, { t: text.slice(0, 40) }), 288, 186, 24, { align: 'center', bold: true, room: 540, lines: 3 })]);
    else if (!text) return put(g, { top: w.title, body: [w.deaf, '', w.hint], bottom: w.keysDeaf }, [...dark1(), T(w.deaf, 288, 166, 24, { align: 'center', bold: true, room: 550, lines: 2 }), T(w.hint, 288, 224, 20, { align: 'center', light: 4, room: 550 })]);
    draw(g);
  },
  up(g) { if (guess) guess = null; else page -= 1; draw(g); },
  down(g) { if (guess) guess = null; else page += 1; draw(g); },
  tick(g) { if (!busy && !guess && place && ms(g) - drawn > 60000) draw(g); },
});
