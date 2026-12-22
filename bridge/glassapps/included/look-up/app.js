// Look Up: which planets and bright stars are in the sky over your town, and where to look.
// Everything is worked out here from the time and the place: no internet, no model.
const WORDS = {
  en: {
    title: 'Look Up', where: ['Which planets are out tonight?', '', 'Say the big city nearest to you.', 'It is kept for next time.'], keysWhere: 'Tap: speak', hint: 'A big city near you', unknown: 'I don\'t know a city in "{t}". Try a bigger one nearby.',
    winds: ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'], low: 'just above the ground', overhead: 'almost straight up', fist1: 'one fist up', fists: '{n} fists up', look: 'Look {d}, {h}',
    fist: 'A fist at arm\'s length is one fist up.', rises: 'Rises at {t}', sets: 'Sets at {t}', allNight: 'Up until morning', near: 'Close to {o} right now', keys: 'Swipe: next   Tap: another place', keysLast: 'Swipe: back   Tap: another place',
    day: 'The sun is still up. It sets at {t}.', dusk: 'Not dark enough yet.', tonight: 'Swipe: the sky at {t} tonight', at: 'at {t}', none: 'No planet is up. Swipe for the bright stars.', here: 'Up now: {l}', then: 'Up then: {l}', light: 'It does not get dark here tonight.', rise: 'The sun rises at {t}.', bright: 'Too light for planets and stars.',
    place: 'Place: {p}', clouds: 'I can\'t see clouds, houses or trees.', phase: ['New moon', 'Growing crescent', 'Half moon, growing', 'Almost full, growing', 'Full moon', 'Just past full', 'Half moon, shrinking', 'Thin old crescent'], lit: '{n}% lit', more: 'and {n} more',
    names: { moon: 'The Moon', mercury: 'Mercury', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn' },
    tell: { mercury: 'A small steady light in the glow of the sun.', venus: 'The brightest light after the Moon. Pure white.', mars: 'Orange-red, and it does not twinkle.', jupiter: 'Very bright, creamy white, does not twinkle.', saturn: 'Quiet, yellowish, does not twinkle.' },
  },
  zh: {
    title: '抬头看', where: ['今晚能看到哪些行星？', '', '请说离您最近的大城市。', '下次会记得。'], keysWhere: '点一下：说话', hint: '您附近的大城市', unknown: '“{t}”里没有我认识的城市。请说附近更大的城市。',
    winds: ['北方', '东北方', '东方', '东南方', '南方', '西南方', '西方', '西北方'], low: '刚刚高过地面', overhead: '几乎在头顶', fist1: '高1拳', fists: '高{n}拳', look: '看{d}，{h}',
    fist: '伸直手臂，一个拳头就是一拳高。', rises: '{t} 升起', sets: '{t} 落下', allNight: '整夜可见', near: '现在就在{o}旁边', keys: '滑动：下一个   点一下：换地方', keysLast: '滑动：返回   点一下：换地方',
    day: '太阳还没下山，{t} 日落。', dusk: '天还不够黑。', tonight: '滑动：看今晚 {t} 的天空', at: '{t}', none: '现在没有行星。滑动看亮星。', here: '现在可见：{l}', then: '那时可见：{l}', light: '今晚这里天不会全黑。', rise: '{t} 日出。', bright: '太亮，看不到行星和星星。',
    place: '地点：{p}', clouds: '我看不到云、房子和树。', phase: ['新月', '娥眉月', '上弦月', '盈凸月', '满月', '亏凸月', '下弦月', '残月'], lit: '亮面{n}%', more: '还有{n}个',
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
const CITIES = `London|伦敦,51.5,-.1;Birmingham|伯明翰,52.5,-1.9;Manchester|曼彻斯特,53.5,-2.2;Leeds|利兹,53.8,-1.5;Bristol|布里斯托,51.5,-2.6;Newcastle|纽卡斯尔,55,-1.6;Edinburgh|爱丁堡,55.9,-3.2;Glasgow|格拉斯哥,55.9,-4.3;Cardiff|加的夫,51.5,-3.2;Belfast|贝尔法斯特,54.6,-5.9;Dublin|都柏林,53.3,-6.3;Cork|科克,51.9,-8.5;Paris|巴黎,48.9,2.4;Lyon|里昂,45.8,4.8;Marseille|马赛,43.3,5.4;Toulouse|图卢兹,43.6,1.4;Bordeaux|波尔多,44.8,-.6;Brussels|布鲁塞尔,50.8,4.4;Amsterdam|阿姆斯特丹,52.4,4.9;Rotterdam|鹿特丹,51.9,4.5;Luxembourg|卢森堡,49.6,6.1;Berlin|柏林,52.5,13.4;Hamburg|汉堡,53.6,10;Munich|慕尼黑,48.1,11.6;Cologne|科隆,50.9,7;Frankfurt|法兰克福,50.1,8.7;Stuttgart|斯图加特,48.8,9.2;Leipzig|莱比锡,51.3,12.4;Zurich|苏黎世,47.4,8.5;Geneva|日内瓦,46.2,6.1;Bern|伯尔尼,46.9,7.4;Vienna|维也纳,48.2,16.4;Salzburg|萨尔茨堡,47.8,13;Prague|布拉格,50.1,14.4;Warsaw|华沙,52.2,21;Krakow|克拉科夫,50.1,19.9;Budapest|布达佩斯,47.5,19;Bucharest|布加勒斯特,44.4,26.1;Sofia|索非亚,42.7,23.3;Belgrade|贝尔格莱德,44.8,20.5;Zagreb|萨格勒布,45.8,16;Ljubljana|卢布尔雅那,46.1,14.5;Athens|雅典,38,23.7;Istanbul|伊斯坦布尔,41,29;Ankara|安卡拉,39.9,32.9;Rome|罗马,41.9,12.5;Milan|米兰,45.5,9.2;Naples|那不勒斯,40.9,14.3;Turin|都灵,45.1,7.7;Florence|佛罗伦萨,43.8,11.3;Madrid|马德里,40.4,-3.7;Barcelona|巴塞罗那,41.4,2.2;Valencia|瓦伦西亚,39.5,-.4;Seville|塞维利亚,37.4,-6;Lisbon|里斯本,38.7,-9.1;Porto|波尔图,41.2,-8.6;Copenhagen|哥本哈根,55.7,12.6;Malmo|马尔默,55.6,13;Stockholm|斯德哥尔摩,59.3,18.1;Gothenburg|哥德堡,57.7,12;Oslo|奥斯陆,59.9,10.8;Bergen|卑尔根,60.4,5.3;Helsinki|赫尔辛基,60.2,24.9;Tallinn|塔林,59.4,24.8;Riga|里加,56.9,24.1;Vilnius|维尔纽斯,54.7,25.3;Reykjavik|雷克雅未克,64.1,-21.9;Kyiv|基辅,50.5,30.5;Moscow|莫斯科,55.8,37.6;Saint Petersburg|圣彼得堡,59.9,30.3;Tbilisi|第比利斯,41.7,44.8;Tel Aviv|特拉维夫,32.1,34.8;Jerusalem|耶路撒冷,31.8,35.2;Beirut|贝鲁特,33.9,35.5;Amman|安曼,31.9,35.9;Cairo|开罗,30,31.2;Tunis|突尼斯,36.8,10.2;Algiers|阿尔及尔,36.8,3.1;Casablanca|卡萨布兰卡,33.6,-7.6;Lagos|拉各斯,6.5,3.4;Accra|阿克拉,5.6,-.2;Dakar|达喀尔,14.7,-17.4;Nairobi|内罗毕,-1.3,36.8;Addis Ababa|亚的斯亚贝巴,9,38.8;Johannesburg|约翰内斯堡,-26.2,28;Cape Town|开普敦,-33.9,18.4;Durban|德班,-29.9,31;Dubai|迪拜,25.2,55.3;Riyadh|利雅得,24.7,46.7;Doha|多哈,25.3,51.5;Tehran|德黑兰,35.7,51.4;Karachi|卡拉奇,24.9,67;Lahore|拉合尔,31.5,74.3;Delhi|德里,28.6,77.2;Mumbai|孟买,19.1,72.9;Bangalore|班加罗尔,13,77.6;Chennai|金奈,13.1,80.3;Kolkata|加尔各答,22.6,88.4;Hyderabad|海得拉巴,17.4,78.5;Dhaka|达卡,23.8,90.4;Colombo|科伦坡,6.9,79.9;Kathmandu|加德满都,27.7,85.3;Bangkok|曼谷,13.8,100.5;Hanoi|河内,21,105.8;Ho Chi Minh City|胡志明市,10.8,106.7;Kuala Lumpur|吉隆坡,3.1,101.7;Singapore|新加坡,1.4,103.8;Jakarta|雅加达,-6.2,106.8;Manila|马尼拉,14.6,121;Hong Kong|香港,22.3,114.2;Macau|澳门,22.2,113.5;Taipei|台北,25,121.6;Kaohsiung|高雄,22.6,120.3;Taichung|台中,24.1,120.7;Beijing|北京,39.9,116.4;Shanghai|上海,31.2,121.5;Guangzhou|广州,23.1,113.3;Shenzhen|深圳,22.5,114.1;Chengdu|成都,30.7,104.1;Chongqing|重庆,29.6,106.6;Wuhan|武汉,30.6,114.3;Xi'an|西安,34.3,108.9;Hangzhou|杭州,30.3,120.2;Nanjing|南京,32.1,118.8;Tianjin|天津,39.1,117.2;Shenyang|沈阳,41.8,123.4;Harbin|哈尔滨,45.8,126.5;Qingdao|青岛,36.1,120.4;Kunming|昆明,25,102.7;Changsha|长沙,28.2,112.9;Urumqi|乌鲁木齐,43.8,87.6;Lhasa|拉萨,29.7,91.1;Seoul|首尔,37.6,127;Busan|釜山,35.2,129.1;Tokyo|东京,35.7,139.7;Osaka|大阪,34.7,135.5;Kyoto|京都,35,135.8;Sapporo|札幌,43.1,141.4;Fukuoka|福冈,33.6,130.4;Sydney|悉尼,-33.9,151.2;Melbourne|墨尔本,-37.8,145;Brisbane|布里斯班,-27.5,153;Perth|珀斯,-32,115.9;Adelaide|阿德莱德,-34.9,138.6;Auckland|奥克兰,-36.8,174.8;Wellington|惠灵顿,-41.3,174.8;Christchurch|基督城,-43.5,172.6;Honolulu|檀香山,21.3,-157.9;Anchorage|安克雷奇,61.2,-149.9;Seattle|西雅图,47.6,-122.3;Portland|波特兰,45.5,-122.7;San Francisco|旧金山,37.8,-122.4;San Jose|圣何塞,37.3,-121.9;Sacramento|萨克拉门托,38.6,-121.5;Los Angeles|洛杉矶,34.1,-118.2;San Diego|圣地亚哥市,32.7,-117.2;Las Vegas|拉斯维加斯,36.2,-115.1;Phoenix|凤凰城,33.4,-112.1;Salt Lake City|盐湖城,40.8,-111.9;Denver|丹佛,39.7,-105;Albuquerque|阿尔伯克基,35.1,-106.6;Dallas|达拉斯,32.8,-96.8;Houston|休斯敦,29.8,-95.4;Austin|奥斯汀,30.3,-97.7;San Antonio|圣安东尼奥,29.4,-98.5;Kansas City|堪萨斯城,39.1,-94.6;Saint Louis|圣路易斯,38.6,-90.2;Minneapolis|明尼阿波利斯,45,-93.3;Chicago|芝加哥,41.9,-87.6;Detroit|底特律,42.3,-83;Cleveland|克利夫兰,41.5,-81.7;Columbus|哥伦布,40,-83;Pittsburgh|匹兹堡,40.4,-80;Nashville|纳什维尔,36.2,-86.8;New Orleans|新奥尔良,30,-90.1;Atlanta|亚特兰大,33.7,-84.4;Miami|迈阿密,25.8,-80.2;Orlando|奥兰多,28.5,-81.4;Charlotte|夏洛特,35.2,-80.8;Washington|华盛顿,38.9,-77;Baltimore|巴尔的摩,39.3,-76.6;Philadelphia|费城,40,-75.2;New York|纽约,40.7,-74;Boston|波士顿,42.4,-71.1;Toronto|多伦多,43.7,-79.4;Ottawa|渥太华,45.4,-75.7;Montreal|蒙特利尔,45.5,-73.6;Quebec|魁北克,46.8,-71.2;Halifax|哈利法克斯,44.6,-63.6;Winnipeg|温尼伯,49.9,-97.1;Calgary|卡尔加里,51,-114.1;Edmonton|埃德蒙顿,53.5,-113.5;Vancouver|温哥华,49.3,-123.1;Mexico City|墨西哥城,19.4,-99.1;Guadalajara|瓜达拉哈拉,20.7,-103.3;Havana|哈瓦那,23.1,-82.4;Panama|巴拿马,9,-79.5;Bogota|波哥大,4.7,-74.1;Quito|基多,-.2,-78.5;Lima|利马,-12,-77;Caracas|加拉加斯,10.5,-66.9;Santiago|圣地亚哥,-33.4,-70.7;Buenos Aires|布宜诺斯艾利斯,-34.6,-58.4;Montevideo|蒙得维的亚,-34.9,-56.2;Sao Paulo|圣保罗,-23.6,-46.6;Rio de Janeiro|里约热内卢,-22.9,-43.2;Brasilia|巴西利亚,-15.8,-47.9`
  .split(';').map((c) => { const [names, lat, lon] = c.split(','), [en, cn] = names.split('|'); return { en, cn, lat: Number(lat), lon: Number(lon) }; });
// a city may be said in Traditional characters: each stands above its Simplified one
const OLD = '奧牙倫徹茲裡紐爾愛貝馬賽圖盧魯漢蘭萊錫蘇內維納薩華達亞羅靈奧陸輔聖開畢約買滿門臺廣慶陽濱島長烏齊東岡頓舊磯鳳鹽邁費溫諾熱', NEW = '奥牙伦彻兹里纽尔爱贝马赛图卢鲁汉兰莱锡苏内维纳萨华达亚罗灵奥陆辅圣开毕约买满门台广庆阳滨岛长乌齐东冈顿旧矶凤盐迈费温诺热';
/** The city in what was said: the longest name that is in it. */
function cityIn(text) {
  const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\u4e00-\u9fff]/g, (c) => NEW[OLD.indexOf(c)] ?? c).replace(/\bst\.? /g, 'saint ').replace(/[^a-z\u4e00-\u9fff]+/g, ' ').trim();
  const said = ` ${plain(text)} `.replace(/ munchen /, ' munich ').replace(/ (?:nyc|n y c) /, ' new york ').replace(/ la /, ' los angeles ').replace('雪梨', '悉尼').replace('杜拜', '迪拜').replace('纽奥良', '新奥尔良').replace('圣地牙哥', '圣地亚哥市').replace('旧金山', ' san francisco ').replace(/ koln /, ' cologne ').replace(/ wien /, ' vienna ').replace(/ kiev /, ' kyiv ');
  return CITIES.filter((c) => said.includes(` ${plain(c.en)} `) || said.includes(c.cn)).sort((a, b) => b.en.length + b.cn.length - a.en.length - a.cn.length)[0] ?? sounds(plain(text).replace(/ /g, ''), (c) => plain(c.en).replace(/ /g, ''));
}
/** A single word that was misheard ("Edin Borov"): the one city it is nearest to, if any is near. */
function sounds(said, name) {
  if (said.length < 5 || said.length > 16) return null;
  const far = (a, b) => {
    let row = [...b, ''].map((_, i) => i);
    for (let i = 1; i <= a.length; i += 1) { const old = row; row = [i]; for (let j = 1; j <= b.length; j += 1) row[j] = Math.min(old[j] + 1, row[j - 1] + 1, old[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); }
    return row[b.length];
  };
  const [best, second] = CITIES.map((c) => ({ c, far: far(said, name(c)) / Math.max(said.length, name(c).length) })).sort((a, b) => a.far - b.far);
  return best.far <= 0.34 && best.far < second.far ? best.c : null;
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

// ---- the screens
const ms = (g) => g.now().getTime();
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
let w, zh, chosen = false, place = null, page = 0, cards = [], drawn = 0, wrong = '', busy = false;
const clock = (t) => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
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
  intro.push(up.length ? say(when > t ? w.then : w.here, { l: list }) : s.stars.length ? w.none : '');
  if (when > t) intro.push('', say(w.tonight, { t: clock(when) }));
  else if (up.length || s.stars.length) intro.push('', w.fist);
  const later = when > t ? ` ${say(w.at, { t: clock(when) })}` : '';
  cards = [{ body: intro }, ...[...up, ...s.stars].map((b) => {
    const close = s.bodies.filter((o) => o.id !== b.id && o.high > 0 && (o.id !== 'moon' || s.moon) && b.id !== 'star' && apart(o, b) < 7)[0];
    const about = b.id === 'moon' ? `${w.phase[phaseOf(b.young)]}, ${say(w.lit, { n: b.lit })}` : b.id === 'star' ? (zh ? b.zh : b.en) : w.tell[b.id];
    return { body: [`${nameOf(b)}${later}`, direction(b), about, [b.id === 'star' && b.name === 'The North Star' ? '' : ends(b, when), close && when === t ? say(w.near, { o: nameOf(close).replace(/^The/, 'the') }) : ''].filter(Boolean).join('. ')].filter(Boolean) };
  }), { body: [say(w.place, { p: zh ? place.cn : place.en }), '', w.fist, w.clouds] }];
}
function draw(g) {
  const t = ms(g);
  if (!place) return g.show({ top: w.title, body: wrong ? [say(w.unknown, { t: wrong })] : w.where, bottom: w.keysWhere });
  if (!cards.length || Math.abs(t - drawn) > 60000) { build(t); drawn = t; }
  page = Math.max(0, Math.min(cards.length - 1, page));
  g.show({ top: `${w.title}   ${clock(t)}   ${page + 1}/${cards.length}`, body: cards[page].body, bottom: page === cards.length - 1 ? w.keysLast : w.keys });
}

app({
  start(g) {
    zh = g.lang !== 'en'; w = g.lang === 'en' ? WORDS.en : WORDS.zh;
    place = CITIES.find((c) => c.en === g.load('city')) ?? null;
    draw(g);
  },
  async tap(g) {
    if (busy) return;
    busy = true;
    let text = '';
    try { text = String(await g.listen(w.hint) ?? '').trim(); } finally { busy = false; }
    const city = text ? cityIn(text) : null;
    if (city) { place = city; chosen = true; cards = []; page = 0; wrong = ''; g.save('city', city.en); } else if (text && !place) wrong = text.slice(0, 40);
    else if (text) return g.show({ top: w.title, body: [say(w.unknown, { t: text.slice(0, 40) })], bottom: w.keys });
    draw(g);
  },
  up(g) { page -= 1; draw(g); },
  down(g) { page += 1; draw(g); },
  tick(g) { if (!busy && place && ms(g) - drawn > 60000) draw(g); },
});
