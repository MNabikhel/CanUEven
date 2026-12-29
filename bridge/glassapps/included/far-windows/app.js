// Far Windows: "can I call Tokyo now?" Two skylines, here and there, each with its sun or moon. Windows are lit while
// people are up, and a bridge of light joins the two while both are. A swipe slides the hours and both skies change.
// All is worked out from the computer's clock and its time zones, so daylight saving is right.
const EN = {
  now: 'now', example: 'EXAMPLE', later: '{n} h later', earlier: '{n} h earlier', both: 'both up', min: '{m} min', hour: '{h}h', part: '{h}h {m}m', they: ['They\'re', 'asleep'], you: ['You\'d be', 'asleep'], wakes: 'wait {d}',
  hint: 'Which city? Like:\n"Tokyo" or "London"', nothing: 'Nothing heard. Tap to try again', failed: 'That did not work. Tap to try again', unknown: 'No city in "{t}". Tap again',
  keys: 'Tap: say a city   Swipe: hours', keysSlid: 'Tap: back to now   Swipe: hours', keysExample: 'Tap, then say a city, like "London"',
  awake: '{c} {t}. Both awake for {d}.', asleep: '{c} {t}. {who}. Both awake in {d}.', here: 'Here', days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};
const ZH = {
  now: '现在', example: '示例', later: '{n}小时后', earlier: '{n}小时前', both: '两边都醒着', min: '{m}分钟', hour: '{h}小时', part: '{h}时{m}分', they: ['对方', '在睡觉'], you: ['你那时', '在睡觉'], wakes: '还要{d}',
  hint: '想看哪个城市？比如：\n“东京”或者“伦敦”', nothing: '没有听到。轻点再试', failed: '没有成功。轻点再试', unknown: '“{t}”里没找到城市。轻点再试',
  keys: '轻点：说城市   滑动：拨时间', keysSlid: '轻点：回到现在   滑动：拨时间', keysExample: '轻点后说城市，比如“伦敦”',
  awake: '{c}{t}。两边都醒着，还有{d}。', asleep: '{c}{t}。{who}。{d}后两边都醒着。', here: '这里', days: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
};

// English name, Chinese name, IANA zone, other ways it is said. The first city of a zone gives that zone its name.
const CITIES = `
Shanghai,上海,Asia/Shanghai
Beijing,北京,Asia/Shanghai,peking
Shenzhen,深圳,Asia/Shanghai
Guangzhou,广州,Asia/Shanghai,canton
Chengdu,成都,Asia/Shanghai
Hangzhou,杭州,Asia/Shanghai
Nanjing,南京,Asia/Shanghai
Wuhan,武汉,Asia/Shanghai
Xi'an,西安,Asia/Shanghai,xian
Chongqing,重庆,Asia/Shanghai
Hong Kong,香港,Asia/Hong_Kong
Macau,澳门,Asia/Macau,macao
Taipei,台北,Asia/Taipei
Tokyo,东京,Asia/Tokyo,tokio
Osaka,大阪,Asia/Tokyo
Kyoto,京都,Asia/Tokyo
Seoul,首尔,Asia/Seoul
Singapore,新加坡,Asia/Singapore
Kuala Lumpur,吉隆坡,Asia/Kuala_Lumpur
Bangkok,曼谷,Asia/Bangkok
Hanoi,河内,Asia/Bangkok
Ho Chi Minh City,胡志明市,Asia/Ho_Chi_Minh,saigon|ho chi minh|西贡
Jakarta,雅加达,Asia/Jakarta
Manila,马尼拉,Asia/Manila
Delhi,德里,Asia/Kolkata,new delhi|新德里
Mumbai,孟买,Asia/Kolkata,bombay
Bangalore,班加罗尔,Asia/Kolkata,bengaluru
Kolkata,加尔各答,Asia/Kolkata,calcutta
Kathmandu,加德满都,Asia/Kathmandu
Karachi,卡拉奇,Asia/Karachi
Dhaka,达卡,Asia/Dhaka
Dubai,迪拜,Asia/Dubai
Abu Dhabi,阿布扎比,Asia/Dubai
Doha,多哈,Asia/Qatar
Riyadh,利雅得,Asia/Riyadh
Tehran,德黑兰,Asia/Tehran
Jerusalem,耶路撒冷,Asia/Jerusalem
Tel Aviv,特拉维夫,Asia/Jerusalem
Istanbul,伊斯坦布尔,Europe/Istanbul
Moscow,莫斯科,Europe/Moscow
Kyiv,基辅,Europe/Kyiv,kiev
London,伦敦,Europe/London
Manchester,曼彻斯特,Europe/London
Edinburgh,爱丁堡,Europe/London
Dublin,都柏林,Europe/Dublin
Lisbon,里斯本,Europe/Lisbon
Paris,巴黎,Europe/Paris
Berlin,柏林,Europe/Berlin
Munich,慕尼黑,Europe/Berlin
Frankfurt,法兰克福,Europe/Berlin
Hamburg,汉堡,Europe/Berlin
Madrid,马德里,Europe/Madrid
Barcelona,巴塞罗那,Europe/Madrid
Rome,罗马,Europe/Rome
Milan,米兰,Europe/Rome
Amsterdam,阿姆斯特丹,Europe/Amsterdam
Brussels,布鲁塞尔,Europe/Brussels
Zurich,苏黎世,Europe/Zurich
Geneva,日内瓦,Europe/Zurich
Vienna,维也纳,Europe/Vienna
Prague,布拉格,Europe/Prague
Warsaw,华沙,Europe/Warsaw
Budapest,布达佩斯,Europe/Budapest
Athens,雅典,Europe/Athens
Stockholm,斯德哥尔摩,Europe/Stockholm
Oslo,奥斯陆,Europe/Oslo
Copenhagen,哥本哈根,Europe/Copenhagen
Helsinki,赫尔辛基,Europe/Helsinki
Reykjavik,雷克雅未克,Atlantic/Reykjavik
Cairo,开罗,Africa/Cairo
Nairobi,内罗毕,Africa/Nairobi
Lagos,拉各斯,Africa/Lagos
Johannesburg,约翰内斯堡,Africa/Johannesburg
Cape Town,开普敦,Africa/Johannesburg
Casablanca,卡萨布兰卡,Africa/Casablanca
New York,纽约,America/New_York,nyc
Boston,波士顿,America/New_York
Washington,华盛顿,America/New_York
Miami,迈阿密,America/New_York
Atlanta,亚特兰大,America/New_York
Toronto,多伦多,America/Toronto
Montreal,蒙特利尔,America/Toronto
Chicago,芝加哥,America/Chicago
Houston,休斯敦,America/Chicago,休斯顿
Dallas,达拉斯,America/Chicago
Austin,奥斯汀,America/Chicago
Denver,丹佛,America/Denver
Phoenix,凤凰城,America/Phoenix
San Francisco,旧金山,America/Los_Angeles,san fran
Los Angeles,洛杉矶,America/Los_Angeles
Seattle,西雅图,America/Los_Angeles
San Jose,圣何塞,America/Los_Angeles
San Diego,圣迭戈,America/Los_Angeles,圣地亚哥
Las Vegas,拉斯维加斯,America/Los_Angeles
Vancouver,温哥华,America/Vancouver
Anchorage,安克雷奇,America/Anchorage
Honolulu,檀香山,Pacific/Honolulu,hawaii|夏威夷|火奴鲁鲁
Mexico City,墨西哥城,America/Mexico_City
Havana,哈瓦那,America/Havana
Bogota,波哥大,America/Bogota
Lima,利马,America/Lima
Santiago,圣地亚哥市,America/Santiago
Buenos Aires,布宜诺斯艾利斯,America/Argentina/Buenos_Aires
Sao Paulo,圣保罗,America/Sao_Paulo
Rio de Janeiro,里约热内卢,America/Sao_Paulo,rio|里约
Sydney,悉尼,Australia/Sydney
Melbourne,墨尔本,Australia/Melbourne
Brisbane,布里斯班,Australia/Brisbane
Perth,珀斯,Australia/Perth
Adelaide,阿德莱德,Australia/Adelaide
Auckland,奥克兰,Pacific/Auckland
`.trim().split('\n').map((line) => { const [en, zh, zone, more] = line.split(','); return { en, zh, zone, more: more ? more.split('|') : [] }; });

// speech may come in traditional characters: these are read as the simplified ones
const FULL = '東廣漢慶門臺爾內亞雜達買羅紮葉薩倫敦愛馬蘭蘇維華爾達賓開諾約納蒙喬聖費灣鳳溫蓮裡長灘島現幾點嗎給電話', PLAIN = '东广汉庆门台尔内亚杂达买罗扎叶萨伦敦爱马兰苏维华尔达宾开诺约纳蒙乔圣费湾凤温莲里长滩岛现几点吗给电话';
const MORE_FULL = { 雞: '鸡', 紐: '纽', 盧: '卢', 邁: '迈', 磯: '矶', 舊: '旧', 會: '会', 貝: '贝', 庫: '库', 烏: '乌', 魯: '鲁', 濱: '滨', 寧: '宁', 連: '连', 陽: '阳', 歐: '欧', 麗: '丽', 學: '学', 興: '兴', 萊: '莱', 烈: '烈', 奧: '奥', 雅: '雅', 萬: '万' };
const simple = (s) => s.replace(/[\u3400-\u9fff]/g, (c) => MORE_FULL[c] ?? PLAIN[FULL.indexOf(c)] ?? c);
const tidy = (s) => simple(String(s ?? '')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z\u3400-\u9fff]+/g, ' ').trim();
const NAMES = CITIES.flatMap((c) => [c.en, c.zh, ...c.more].map((n) => ({ n: tidy(n), c })));

/** Letters changed, added or left out, to make one word of the other. */
function apart(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
/** A place of the same name that is somewhere else: the app does not know it, so it takes no city. */
const ELSEWHERE = /\b(?:london ontario|paris (?:texas|tennessee)|perth scotland|washington state|vancouver washington|melbourne florida|athens (?:georgia|ohio)|dublin (?:ohio|california)|rome (?:georgia|new york)|cairo illinois|moscow idaho)\b/;
/** The city in what was said: the longest name in it, else a name heard one letter wrong. */
function find(words) {
  let said = tidy(words);
  if (ELSEWHERE.test(said)) return undefined;
  // "London, not Paris": the one that is not wanted is taken out
  for (const { n } of NAMES) said = /[a-z]/.test(n) ? ` ${said} `.replace(` not ${n} `, ' ').trim() : said.replace(`不是${n}`, ' ');
  const padded = ` ${said} `;
  const exact = NAMES.filter(({ n }) => (/[a-z]/.test(n) ? padded.includes(` ${n} `) : said.includes(n))).sort((a, b) => b.n.length - a.n.length)[0];
  if (exact) return exact.c;
  const parts = said.split(' ').slice(0, 20);
  for (const size of [3, 2, 1]) for (let i = 0; i + size <= parts.length; i += 1) {
    const piece = parts.slice(i, i + size).join(' ');
    const near = piece.length > 4 && NAMES.find(({ n }) => n.length > 4 && n[0] === piece[0] && apart(n, piece) === 1);
    if (near) return near.c;
  }
  return undefined;
}
/** For a sentence said with no app open: the gap has to be a city and nothing else. */
const only = (words) => { const t = tidy(words).replace(/^(?:给|in )/, '').replace(/(?: (?:right )?now| today| tonight| there|那边|那里|的人)$/, ''); return NAMES.find(({ n }) => n === t)?.c; };

// ---- clocks. "Here" is the computer's own clock; another city is asked from Intl, moment by moment
const HOUR = 3600000, QUARTER = 900000, UP = 8, BED = 22;
const formats = {};
function wall(zone, at) {
  const d = new Date(at);
  if (!zone) return { day: d.getDay(), h: d.getHours(), m: d.getMinutes() };
  formats[zone] ??= new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
  const p = Object.fromEntries(formats[zone].formatToParts(d).map((x) => [x.type, Number(x.value)]));
  return { day: new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay(), h: p.hour % 24, m: p.minute };
}
const awake = (t) => t.h >= UP && t.h < BED;
const together = (zone, at) => awake(wall(null, at)) && awake(wall(zone, at));
/** How long both stay up from a moment, or how long until both are: { both, min }. */
function span(zone, at) {
  const both = together(zone, at);
  let t = Math.floor(at / QUARTER) * QUARTER + QUARTER;
  for (let i = 0; i < 100 && together(zone, t) === both; i += 1) t += QUARTER;
  return { both, min: Math.ceil((t - at) / 60000) };
}

// ---- the picture
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
let w = EN, there = CITIES[13], example = true, slid = 0, note = '', busy = false, shown = '';
const long = (min) => fill(min < 60 ? w.min : min % 60 ? w.part : w.hour, { h: Math.floor(min / 60), m: min % 60 });
const nameOf = (c) => (w === EN ? c.en : c.zh.replace(/市$/, '') || c.zh);
const wide = (s) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 1 : 0.58), 0);
/** The time of day as the phone writes it. A day in January: no clock is put forward then. */
const clock = (g, t) => { const all = g.time(new Date(2026, 0, 15, t.h, t.m)), digits = all.match(/\d{1,2}[:.]\d\d/)?.[0] ?? all; return { digits, rest: all.replace(digits, '').trim() }; };
function hereCity() {
  let zone = '';
  try { zone = new Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''; } catch { /* no name for it */ }
  const c = CITIES.find((x) => x.zone === zone);
  return { seed: zone || 'here', name: c ? nameOf(c) : w === EN && /\//.test(zone) && !/^Etc/.test(zone) ? zone.split('/').pop().replace(/_/g, ' ') : w.here, zone };
}
/** Numbers that are the same every time for the same city: its own skyline and stars. */
function dice(seed) {
  let n = [...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483647, 7) || 7;
  return (most) => { n = (n * 48271) % 2147483647; return n % most; };
}
const FOOT = 148, TOWER = 78;
/** One sky over one skyline, from x to x + 256. tower: where the bridge stands. */
function city(seed, t, x, tower) {
  const roll = dice(seed), sleeps = !awake(t), hour = t.h + t.m / 60, day = hour >= 6 && hour < 18;
  const turn = ((hour - (day ? 6 : 18) + 24) % 24) / 12, sx = Math.round(x + 26 + turn * 204), sy = Math.round(104 - Math.sin(Math.PI * turn) * 66);
  const out = [];
  for (let i = 0; i < 16; i += 1) { const s = { circle: [x + roll(256), 34 + roll(72), i % 5 ? 1.3 : 2.2], fill: i % 5 ? 5 : 10 }; if (!day) out.push(s); }
  if (day) out.push({ circle: [sx, sy, 25], line: 4, width: 3, dash: [2, 9] }, { circle: [sx, sy, 16], fill: 15 });
  else out.push({ circle: [sx, sy, 17], fill: 13 }, { circle: [sx + 9, sy - 6, 15], fill: 0 });
  // the houses, the tower of the bridge among them
  const houses = [];
  for (let left = x; left < x + 250;) {
    if (left < tower + 19 && left + 30 > tower - 19) { if (left < tower - 19 - 18) houses.push([left, tower - 21 - left, 30 + roll(24)]); left = tower + 21; continue; }
    const wideness = Math.min(26 + roll(16), x + 256 - left);
    if (wideness > 16) houses.push([left, wideness, 24 + roll(40)]);
    left += wideness + 4;
  }
  houses.push([tower - 18, 36, FOOT - TOWER]);
  let lamps = 0;
  houses.forEach(([left, wideness, high], i) => {
    const top = FOOT - high, cols = Math.max(1, Math.floor((wideness - 4) / 11)), start = left + (wideness - (cols * 11 - 5)) / 2;
    out.push({ box: [left, top, wideness, high], round: 3, fill: sleeps ? 2 : 3, line: sleeps ? 4 : 6, width: 1.5 });
    for (let row = 0; top + 8 + row * 14 < FOOT - 9; row += 1) for (let col = 0; col < cols; col += 1) {
      const dark = roll(9), one = sleeps && i % 4 === 1 && row === 1 && col === 0 && lamps++ < 2;
      out.push({ box: [Math.round(start + col * 11), top + 8 + row * 14, 6, 8], fill: one ? 9 : sleeps ? 0 : dark > 1 ? 14 : 6 });
    }
  });
  out.push({ path: [tower, TOWER, tower, TOWER - 8], line: 8, width: 3 }, { path: [x, FOOT + 2, x + 256, FOOT + 2], line: 5, width: 2 });
  if (sleeps) {
    // in the outer corner of its own sky; when the sun or the moon is there, on the other side, under the bridge's end
    const left = x < 200, spots = left ? [[x + 40, 46], [x + 222, 78]] : [[x + 216, 46], [x + 34, 78]];
    const at = spots.find(([zx, zy]) => Math.abs(zx - sx) > 56 || Math.abs(zy - sy) > 36) ?? spots[1];
    out.push({ text: 'z z z', at, size: 24, light: 9, align: 'center' });
  }
  return out;
}
/** The bridge of light from tower to tower; broken while one side sleeps. */
function bridge(both) {
  const at = (k) => [Math.round(146 + 284 * k), Math.round(70 - 4 * 27 * k * (1 - k))]; // low enough to stay under the word at the top
  const curve = (from, to) => Array.from({ length: 9 }, (_, i) => at(from + ((to - from) * i) / 8)).flat();
  if (!both) return [{ path: curve(0, 0.3), line: 6, width: 4, dash: [6, 10] }, { path: curve(0.7, 1), line: 6, width: 4, dash: [6, 10] }];
  return [{ path: curve(0, 1), line: 3, width: 20, smooth: true }, { path: curve(0, 1), line: 7, width: 11, smooth: true }, { path: curve(0, 1), line: 15, width: 5, smooth: true },
    ...[0.18, 0.34, 0.5, 0.66, 0.82].flatMap((k) => { const [px, py] = at(k); return [{ path: [px, py + 6, px, 74], line: 4, width: 1.5 }]; }),
    { circle: [...at(0), 6], fill: 15 }, { circle: [...at(1), 6], fill: 15 }];
}
/** A time and a name under a skyline, at the left or the right edge. */
function under(g, t, name, right, pin) {
  const { digits, rest } = clock(g, t), edge = right ? 560 : 16, size = wide(name) * 36 > (pin ? 170 : 198) ? 24 : 36;
  const out = [{ text: digits, at: [edge, 181], size: 60, bold: true, align: right ? 'right' : 'left', room: 180 }];
  // AM and PM stand beside the digits, towards the middle
  const length = [...digits].reduce((n, c) => n + (c === ':' || c === '.' ? 19 : c === '1' ? 28 : 38), 0);
  if (rest) out.push({ text: rest, at: [right ? edge - length - 8 : edge + length + 8, 191], size: 24, light: 9, align: right ? 'right' : 'left' });
  if (pin) out.push({ icon: 'pin', at: [26, 224], size: 26, light: 9 });
  out.push({ text: name, at: [pin ? 44 : edge, 225], size, bold: true, light: right ? 15 : 9, align: right ? 'right' : 'left', room: pin ? 186 : 214 });
  return out;
}
function picture(g) {
  const at = g.now().getTime() + slid * HOUR, home = hereCity(), mine = wall(null, at), theirs = wall(there.zone, at), { both, min } = span(there.zone, at);
  const name = nameOf(there), time = clock(g, theirs), when = `${time.digits}${time.rest ? ` ${time.rest}` : ''}`;
  const head = note || (slid ? fill(slid > 0 ? w.later : w.earlier, { n: Math.abs(slid) }) : example ? w.example : w.now);
  const who = awake(theirs) ? w.you : w.they;
  const shapes = [
    ...city(home.seed, mine, 16, 146), ...city(there.en, theirs, 304, 430), ...bridge(both),
    ...(note ? [] : [{ text: w.days[mine.day], at: [16, 15], size: 24, light: 6 }, { text: w.days[theirs.day], at: [560, 15], size: 24, light: theirs.day === mine.day ? 6 : 15, bold: theirs.day !== mine.day, align: 'right' }]),
    { text: head, at: [288, 15], size: 24, bold: Boolean(slid), light: note || slid ? 15 : 7, align: 'center', room: 552 },
    ...under(g, mine, home.name, false, true), ...under(g, theirs, name, true, false),
    // when they cannot talk, who is asleep is what matters most: that is the large part, the wait is under it
    ...(both ? [{ text: long(min), at: [288, 180], size: 32, bold: true, light: 15, align: 'center', room: 144 }, { text: w.both, at: [288, 218], size: 24, light: 11, align: 'center', room: 130 }]
      : [...who.map((text, i) => ({ text, at: [288, 165 + i * 34], size: 30, bold: true, light: 15, align: 'center', room: 144 })), { text: fill(w.wakes, { d: long(min) }), at: [288, 229], size: 20, light: 9, align: 'center', room: 140 }]),
  ];
  const said = fill(both ? w.awake : w.asleep, { c: name, t: when, d: long(min), who: who.join(w === EN ? ' ' : '') });
  const bottom = slid ? w.keysSlid : example ? w.keysExample : w.keys;
  return { shapes, bottom, words: `${note || head}\n${said}\n${home.name} ${clock(g, mine).digits}`, said };
}
/** Draws when the picture is another one than before, so that tick may ask for it every second. */
function draw(g) {
  const { shapes, bottom, words, said } = picture(g), key = JSON.stringify([shapes, bottom]);
  if (key !== shown) { shown = key; g.draw({ shapes, bottom, words }); }
  return said;
}
function load(g) {
  w = g.lang === 'en' ? EN : ZH;
  const kept = g.load('city', null), found = CITIES.find((c) => c.en === kept);
  example = !found;
  // the example is a city whose clock differs from the one here
  const now = g.now().getTime(), same = (c) => { const a = wall(c.zone, now), b = wall(null, now); return a.h === b.h && a.day === b.day; };
  there = found ?? CITIES.find((c) => c.en === (same(CITIES.find((x) => x.en === 'Tokyo')) ? 'London' : 'Tokyo'));
  slid = 0; note = ''; shown = '';
}
function slide(g, by) {
  if (busy) return;
  slid = Math.max(-24, Math.min(48, slid + by)); note = '';
  draw(g);
}
/** The words that were heard, as far as the line has room: a Chinese character is as wide as two letters. */
const cut = (s, most) => ([...s].length > most ? `${[...s].slice(0, most - 2).join('')}...` : s);

app({
  start(g) {
    load(g);
    const c = find(g.load('asked') ?? '');                  // "can I call Chengdu now", and then opened: that window, and the kept one stays kept
    if (c) { there = c; example = false; }
    draw(g);
  },
  up(g) { slide(g, 1); },
  down(g) { slide(g, -1); },
  async tap(g) {
    if (busy) return;
    if (slid) { slid = 0; note = ''; draw(g); return; }
    busy = true; note = '';
    let said = null;
    try { said = String((await g.listen(w.hint)) ?? '').trim(); if (!said) note = w.nothing; } catch { note = w.failed; }
    busy = false; shown = ''; // the question of the glasses stood over the picture
    const c = said ? find(said) : undefined;
    if (c) { there = c; example = false; g.save('city', c.en); }
    else if (said) note = fill(w.unknown, { t: cut(said, /[\u4e00-\u9fff]/.test(said) ? 12 : 18) });
    draw(g);
  },
  tick(g) { if (!busy) draw(g); },
  said(g, words, found) {
    const c = only(found.text);
    if (!c) return false;
    load(g);
    there = c; example = false;
    return draw(g);
  },
});
