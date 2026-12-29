// Score: swipe up for our point, down for theirs. It knows who serves, from which side, and when
// to change ends. The whole match is the list of points, worked out again after each one, so
// taking a point back is always right.
const WORDS = {
  en: {
    title: 'Score', pick: 'What are you playing?', sports: { table: 'Table tennis', tennis: 'Tennis or padel', badminton: 'Badminton', count: 'Just count' }, keysPick: 'Tap: choose   Swipe: move',
    first: 'Who serves first?', keysFirst: 'Up: we do   Down: they do', us: 'US', them: 'THEM', games: 'Games', sets: 'Sets', weServe: 'We serve', theyServe: 'They serve', right: 'from the right', left: 'from the left',
    keysStart: 'Tap: games   Up: our point   Down: theirs', keys: 'Tap: undo   Up: our point   Down: theirs', ends: '>> Change ends <<', deuce: 'Deuce', advUs: 'Advantage: us', advThem: 'Advantage: them', tie: 'Tie-break', gameUs: 'Game to us', gameThem: 'Game to them', setUs: 'Set to us', setThem: 'Set to them',
    fresh: 'Throw this match away?', keysFresh: 'Tap: yes, a new one   Up: play on', undo: 'Take back the last point ({p})?', ourPoint: 'ours', theirPoint: 'theirs', keysUndo: 'Tap: yes   Up: play on   Down: new match', won: 'We won!', lost: 'They won.', keysWon: 'Tap: undo   Swipe: next match', old: 'Go on with this match?', keysOld: 'Up: go on   Down: new match',
  },
  zh: {
    title: '记分板', pick: '打什么球？', sports: { table: '乒乓球', tennis: '网球或板式网球', badminton: '羽毛球', count: '只计数' }, keysPick: '轻点：选择   滑动：移动',
    first: '谁先发球？', keysFirst: '上滑：我们   下滑：对方', us: '我方', them: '对方', games: '局', sets: '盘', weServe: '我方发球', theyServe: '对方发球', right: '右区', left: '左区',
    keysStart: '轻点：换项目   上滑：我方得分   下滑：对方', keys: '轻点：撤回   上滑：我方得分   下滑：对方', ends: '>> 交换场地 <<', deuce: '平分', advUs: '我方占先', advThem: '对方占先', tie: '抢七', gameUs: '我方赢一局', gameThem: '对方赢一局', setUs: '我方赢一盘', setThem: '对方赢一盘',
    fresh: '不要这场比赛了吗？', keysFresh: '轻点：是，新比赛   上滑：继续', undo: '撤回上一分（{p}）？', ourPoint: '我方', theirPoint: '对方', keysUndo: '轻点：是   上滑：继续   下滑：新比赛', won: '我们赢了！', lost: '对方赢了。', keysWon: '轻点：撤回   滑动：下一场', old: '继续这场比赛吗？', keysOld: '上滑：继续   下滑：新比赛',
  },
};
const RULES = {
  table: { to: 11, best: 3, turn: 2, ends: 5 },                            // best: games needed; ends: in the last game change ends at this score
  badminton: { to: 21, best: 2, cap: 30, ends: 11 },
};
const SPORTS = ['table', 'tennis', 'badminton', 'count'];
const ms = (g) => g.now().getTime();
let w, match = null, view = 'pick', at = 0, last = 0, scored = '';         // scored: whose point was just said, in words (said)

/** Table tennis and badminton: games of points. 0 is us, 1 is them. */
function rally(points, first, rule) {
  const s = { p: [0, 0], g: [0, 0], past: [], serve: first, ends: false, over: false, said: '' };
  let opens = first;
  for (const who of points) {
    s.p[who] += 1; s.ends = false; s.said = '';
    const [a, b] = s.p, high = Math.max(a, b), all = a + b, deciding = s.g[0] === rule.best - 1 && s.g[1] === rule.best - 1;
    if ((high >= rule.to && Math.abs(a - b) >= 2) || high === rule.cap) {
      s.g[who] += 1; s.past.push(`${a}-${b}`); s.p = [0, 0];
      opens = rule.turn ? 1 - opens : who; s.serve = opens;
      s.over = s.g[who] === rule.best; s.ends = !s.over; s.said = who ? 'gameThem' : 'gameUs';
      if (s.over) break;
      continue;
    }
    if (rule.turn) s.serve = (opens + (a >= rule.to - 1 && b >= rule.to - 1 ? all : Math.floor(all / rule.turn))) % 2;
    else s.serve = who;
    s.ends = deciding && high === rule.ends && s.p[who] === high && s.p[1 - who] < high;
  }
  s.right = !rule.turn && s.p[s.serve] % 2 === 0;
  return s;
}
/** Tennis: best of three sets, a tie-break to 7 at 6-6. */
function tennis(points, first) {
  const s = { p: [0, 0], g: [0, 0], sets: [0, 0], past: [], serve: first, ends: false, over: false, tie: false, said: '' };
  let opens = first;                                                       // who serves this game (or began this tie-break)
  for (const who of points) {
    s.p[who] += 1; s.ends = false; s.said = '';
    const [a, b] = s.p, all = a + b, need = s.tie ? 7 : 4;
    if (s.p[who] < need || Math.abs(a - b) < 2) {
      if (s.tie) { s.serve = (opens + Math.floor((all + 1) / 2)) % 2; s.ends = all % 6 === 0; }
      continue;
    }
    s.g[who] += 1; s.p = [0, 0]; opens = 1 - opens; s.serve = opens; s.said = who ? 'gameThem' : 'gameUs';
    const [x, y] = s.g, won = s.tie || (s.g[who] >= 6 && Math.abs(x - y) >= 2);
    s.ends = (x + y) % 2 === 1; s.tie = !won && x === 6 && y === 6;
    if (won) {
      s.sets[who] += 1; s.past.push(`${x}-${y}`); s.g = [0, 0]; s.said = who ? 'setThem' : 'setUs'; s.over = s.sets[who] === 2;
      if (s.over) { s.ends = false; break; }
    }
  }
  s.right = (s.p[0] + s.p[1]) % 2 === 0;
  return s;
}
const pointsOf = () => [...match.points].map(Number);
const work = () => (match.sport === 'tennis' ? tennis(pointsOf(), match.first) : match.sport === 'count' ? { p: [pointsOf().filter((x) => !x).length, pointsOf().filter(Boolean).length], past: [] } : rally(pointsOf(), match.first, RULES[match.sport]));
const over = () => match.sport !== 'count' && work().over;
function tennisPoints(s) {
  const [a, b] = s.p, name = (n) => ['0', '15', '30', '40'][n];
  if (s.tie) return [`${a}`, `${b}`, w.tie];
  if (a >= 3 && b >= 3) return ['40', '40', a === b ? w.deuce : a > b ? w.advUs : w.advThem];
  return [name(a), name(b), ''];
}
const T = (text, x, y, size = 22, more = {}) => ({ text: String(text), at: [x, y], size, ...more });
/** The picture, and the same screen in words: for a screen reader, and for glasses that take no pictures. */
const put = (g, { top, body, bottom }, shapes) => (g.draw ? g.draw({ shapes, bottom, words: [top, ...[body].flat()].filter((l) => l.trim()).join('\n') }) : g.show({ top, body, bottom }));
// the four things to play, drawn in a square of 80 around 0,0
const PICTURES = {
  table: (l) => [{ circle: [-6, -8, 24], line: l, width: 3 }, { path: [-23, 6, 12, 8], line: l, width: 2 }, { path: [-6, 17, -6, 36], line: l, width: 9 }, { circle: [27, 18, 6], fill: l }],
  tennis: (l) => [{ group: [{ circle: [0, 0, 22], line: l, width: 3 }, ...[-11, 0, 11].flatMap((d) => [{ path: [d, -18, d, 18], line: l / 2, width: 1 }, { path: [-18, d, 18, d], line: l / 2, width: 1 }]), { path: [0, 23, 0, 48], line: l, width: 6 }], at: [-6, -10], turn: 30 }, { circle: [25, 20, 7], fill: l }],
  badminton: (l) => [{ group: [{ area: [-7, 12, 7, 12, 18, -28, 9, -24, 0, -30, -9, -24, -18, -28], line: l, width: 2 }, { path: [-3, 12, -8, -24], line: l, width: 1 }, { path: [3, 12, 8, -24], line: l, width: 1 }, { arc: [0, 14, 10, 90, 270], fill: l }], at: [0, 2], turn: 35 }],
  count: (l) => [...[-22, -8, 6, 20].map((x) => ({ path: [x, -24, x, 24], line: l, width: 4 })), { path: [-32, 14, 30, -14], line: l, width: 4 }],
};
/** Two sides with huge figures, the net between them, and a ball with who serves. */
function court(s, a, b, { dim = false, won = -1 } = {}) {
  const l = dim ? 5 : 15, counts = match.sport === 'count', serving = counts || s.over ? -1 : s.serve, tennisNow = match.sport === 'tennis';
  const size = Math.max(a.length, b.length) > 2 ? 104 : 150, out = [];
  if (!counts) out.push({ box: [8, 6, 560, 244], round: 6, line: 3, width: 2 }, { path: [288, 6, 288, 250], line: 5, width: 2, dash: [5, 8] });
  [[a, w.us, 148, 0], [b, w.them, 428, 1]].forEach(([n, name, x, who]) => {
    out.push(T(name, x, 28, 24, { align: 'center', light: serving === who || won === who ? l : 7, bold: true }), T(n, x, 112, size, { align: 'center', bold: true, light: won >= 0 && won !== who ? 6 : l, room: 250 }));
    if (serving !== who) return;
    const side = match.sport === 'table' ? '' : s.right ? w.right : w.left, spot = side ? x - 62 : x;
    if (side) out.push(T(side, spot + 24, 193, 20, { light: l, room: 160 }));
    out.push({ circle: [spot, 192, 8], fill: l }, { circle: [spot, 192, 14], line: l / 2, width: 2 });
  });
  if (!counts) {
    // games won as dots, and in tennis the games of this set as figures
    const best = tennisNow ? 2 : RULES[match.sport].best, won2 = tennisNow ? s.sets : s.g;
    [0, 1].forEach((who) => { for (let n = 0; n < best; n += 1) { const x = who ? 552 - n * 18 : 24 + n * 18; out.push(n < won2[who] ? { circle: [x, 234, 6], fill: l } : { circle: [x, 234, 6], line: 5, width: 2 }); } });
    if (tennisNow) out.push({ box: [246, 12, 84, 36], round: 8, fill: 0, line: 5, width: 2 }, T(`${s.g[0]} - ${s.g[1]}`, 288, 31, 24, { align: 'center', light: l }));
  }
  return out;
}
/** A line in the middle of the net: a question, "Deuce", "Change ends". */
const band = (text, y = 222, size = 24, light = 15) => (text ? [{ box: [288 - 205, y - size + 3, 410, size * 2 - 6], round: 14, fill: 0 }, T(text, 288, y, size, { align: 'center', light, bold: true, room: 400 })] : []);
function draw(g) {
  if (view === 'pick') {
    const cards = SPORTS.flatMap((sport, i) => { const x = 78 + i * 140, on = i === at; return [{ box: [x - 62, on ? 58 : 72, 124, on ? 128 : 104], round: 16, line: on ? 15 : 4, width: on ? 3 : 2, fill: 0 }, { group: PICTURES[sport](on ? 15 : 6), at: [x, on ? 122 : 124], scale: on ? 1.15 : 0.85 }]; });
    return put(g, { top: w.title, body: [w.pick, '', ...SPORTS.map((s, i) => `${i === at ? '> ' : '   '}${w.sports[s]}`)], bottom: w.keysPick }, [T(w.pick, 288, 28, 24, { align: 'center', light: 4 }), ...cards, T(w.sports[SPORTS[at]], 288, 222, 36, { align: 'center', bold: true })]);
  }
  if (view === 'first') {
    return put(g, { top: w.sports[match.sport], body: ['', w.first], bottom: w.keysFirst }, [T(w.sports[match.sport], 288, 26, 24, { align: 'center', light: 4 }), T(w.first, 288, 78, 36, { align: 'center', bold: true }),
      { box: [40, 126, 230, 110], round: 14, line: 6, width: 2 }, { icon: 'up', at: [90, 180], size: 48 }, T(w.us, 180, 181, 36, { align: 'center', bold: true }), { box: [306, 126, 230, 110], round: 14, line: 6, width: 2 }, { icon: 'down', at: [356, 180], size: 48 }, T(w.them, 446, 181, 36, { align: 'center', bold: true, room: 150 })]);
  }
  const s = work(), isTennis = match.sport === 'tennis';
  const [a, b, more] = isTennis ? tennisPoints(s) : [`${s.p[0]}`, `${s.p[1]}`, ''];
  const mark = (who) => (match.sport !== 'count' && !s.over && s.serve === who ? '*' : ' ');
  const line = `${mark(0)} ${w.us}  ${a}  :  ${b}  ${w.them} ${mark(1)}`;
  const top = match.sport === 'count' ? w.sports.count : `${w.sports[match.sport]}   ${isTennis ? w.sets : w.games} ${(isTennis ? s.sets : s.g).join('-')}`;
  const ask = (question, bottom) => put(g, { top, body: ['', question, '', line], bottom }, [{ box: [40, 14, 496, 142], round: 18, line: 12, width: 3, fill: 1 }, T(question, 288, 86, 36, { align: 'center', bold: true, room: 460, lines: 2 }), T(`${w.us}  ${a} : ${b}  ${w.them}`, 288, 206, 36, { align: 'center', light: 4 })]);
  if (view === 'undo') return ask(w.undo.replace('{p}', match.points.endsWith('1') ? w.theirPoint : w.ourPoint), w.keysUndo);
  if (view === 'fresh') return ask(w.fresh, w.keysFresh);
  if (view === 'old') return ask(w.old, w.keysOld);
  if (s.over) {
    const [x, y] = isTennis ? s.sets : s.g, us = x > y, rays = us ? Array.from({ length: 16 }, (_, i) => { const r = (i * Math.PI) / 8, from = 92 + (i % 2) * 14; return { path: [288 + Math.sin(r) * from * 1.9, 92 + Math.cos(r) * from * 0.75, 288 + Math.sin(r) * (from + 24) * 1.9, 92 + Math.cos(r) * (from + 24) * 0.75], line: i % 2 ? 5 : 9, width: 3 }; }) : [];
    return put(g, { top, body: ['', us ? w.won : w.lost, s.past.join('   ')], bottom: w.keysWon }, [...rays, T(us ? w.won : w.lost, 288, 60, 36, { align: 'center', bold: true, room: 330 }), T(`${x} : ${y}`, 288, 126, 84, { align: 'center', bold: true }), T(s.past.join('  ·  '), 288, 222, 24, { align: 'center', light: 4, room: 540 })]);
  }
  const serve = match.sport === 'count' ? '' : `${s.serve ? w.theyServe : w.weServe}${match.sport === 'table' ? '' : `, ${s.right ? w.right : w.left}`}`;
  const others = [more, w[s.said], s.ends ? w.ends.replace(/[>< *]+$|^[>< *]+/g, '') : ''].filter(Boolean), point = s.said ? '' : scored, news = (point && others.length < 2 ? [point, ...others] : others).join('  ·  ');
  return put(g, { top, body: ['', line, isTennis ? `${s.past.length ? `${s.past.join(' ')}   ` : ''}${w.games} ${s.g.join('-')}` : s.past.join('   '), '', [serve, more].filter(Boolean).join('   '), [point, w[s.said], s.ends ? w.ends : ''].filter(Boolean).join('   ')], bottom: match.points ? w.keys : w.keysStart },
    [...court(s, a, b), ...(news ? band(news, 227, 22) : s.past.length ? band(s.past.join('  ·  '), 230, 18, 6) : [])]);
}
/** The kept match. Without a game and its points there is none; a wrong server or time is set right. */
function read(k) {
  if (!SPORTS.includes(k?.sport) || typeof k.points !== 'string') return null;
  return { sport: k.sport, first: k.first === 1 ? 1 : 0, points: k.points.replace(/[^01]/g, ''), at: Number.isFinite(k.at) ? k.at : 0 };       // no time: it asks whether to go on
}
const fresh = (g) => { match = null; view = 'pick'; at = Math.max(0, SPORTS.indexOf(g.load('sport'))); g.save('match', null); };
function point(g, who) {
  if (ms(g) - last < 700) return;                                        // one swipe that arrives twice
  if (over()) return;
  last = ms(g); match.points += who; match.at = last; g.save('match', match);
}
const swipe = (g, who) => {
  if (view === 'pick') at = Math.max(0, Math.min(SPORTS.length - 1, at + (who ? 1 : -1)));
  else if (view === 'first') { if (ms(g) - last < 700) return; match.first = who; view = 'play'; last = ms(g); g.save('match', match); }
  else if (view === 'play' && over()) {
    // the next match of the same game; a swipe too many right after the last point does not leave the win
    if (ms(g) - last >= 2000) { match = { sport: match.sport, first: 0, points: '', at: ms(g) }; view = 'first'; last = ms(g); }      // kept once the server is chosen: until then the won one stays
  } else if (view === 'undo' && who && over()) fresh(g);
  else if (view === 'undo' || view === 'old') { view = who ? 'fresh' : 'play'; last = ms(g); } else if (view === 'fresh') { if (!who) view = 'play'; last = ms(g); } else point(g, who);
  draw(g);
};

// ---- a sentence while the app is not open ----
/** Whose point it is, from what was said: 0 ours, 1 theirs, -1 for somebody this app does not know. */
function whose(words, name) {
  const s = (name ?? words.match(/^(?:I|we|they|my|our|their)\b|^(?:我们|我們|我方|我|咱们|咱們|对方|對方|对手|對手|他们|他們)/i)?.[0] ?? '').toLowerCase().replace(/^the /, '').replace(/[又再]$/, '');
  const us = /^(?:i|me|us|we|my|our|myself|my team|our team|our side|my side|home|我|我们|我們|我方|咱们|咱們|我们队|我們隊|我队|我隊)$/.test(s), them = /^(?:they|them|their|other side|other team|others|opponents?|my opponents?|our opponents?|their team|their side|away|对方|對方|对手|對手|对面|對面|他们|他們|她们|她們)$/.test(s);
  return us || them ? (us === /\blost\b|输|輸|丢|丟|失/.test(words) ? 1 : 0) : -1;
}

app({
  /** "Point for us", "what's the score", with the app not open: only while a match is going on, and not for one that start() would ask about. */
  said(g, words, found) {
    w = g.lang === 'en' ? WORDS.en : WORDS.zh; match = g.load('match') ?? null; view = 'play';
    if (!match || ms(g) - match.at > 2 * 3600000 || over()) return false;
    const who = whose(words, found.name);
    if (!found.ask) { if (who < 0) return false; point(g, who); scored = (g.lang === 'en' ? ['Point to us', 'Point to them'] : ['我方得一分', '对方得一分'])[who]; }
    draw(g);
    return true;
  },
  start(g) {
    w = g.lang === 'en' ? WORDS.en : WORDS.zh;
    match = read(g.load('match'));
    const old = match && ms(g) - match.at > 2 * 3600000;
    if (!match || (old && over())) fresh(g); else view = old ? 'old' : 'play';      // nobody goes on with a match that was won hours ago
    draw(g);
  },
  tap(g) {
    if (view === 'pick') { match = { sport: SPORTS[at], first: 0, points: '', at: ms(g) }; g.save('sport', match.sport); view = match.sport === 'count' ? 'play' : 'first'; }
    else if (view === 'old') view = 'play';
    else if (view === 'fresh') fresh(g);
    else if (view === 'play') { if (match.points) view = 'undo'; else fresh(g); }
    else if (view === 'undo') { match.points = match.points.slice(0, -1); view = 'play'; last = 0; g.save('match', match); }
    draw(g);
  },
  up: (g) => swipe(g, 0),
  down: (g) => swipe(g, 1),
});
