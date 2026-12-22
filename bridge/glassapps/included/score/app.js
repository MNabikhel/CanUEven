// Score: swipe up for our point, down for theirs. It knows who serves, from which side, and when
// to change ends. The whole match is the list of points, worked out again after each one, so
// taking a point back is always right.
const WORDS = {
  en: {
    title: 'Score', pick: 'What are you playing?', sports: { table: 'Table tennis', tennis: 'Tennis or padel', badminton: 'Badminton', count: 'Just count' }, keysPick: 'Tap: choose   Swipe: move',
    first: 'Who serves first?', keysFirst: 'Up: we do   Down: they do', us: 'WE', them: 'THEY', games: 'Games', sets: 'Sets', weServe: 'We serve', theyServe: 'They serve', right: 'from the right', left: 'from the left',
    keys: 'Up: our point   Down: theirs   Tap: undo', ends: '>> Change ends <<', deuce: 'Deuce', advUs: 'Advantage: we', advThem: 'Advantage: they', tie: 'Tie-break', gameUs: 'Game to us', gameThem: 'Game to them', setUs: 'Set to us', setThem: 'Set to them',
    fresh: 'Throw this match away?', keysFresh: 'Tap: yes, a new one   Up: play on', undo: 'Take back the last point ({p})?', ourPoint: 'ours', theirPoint: 'theirs', keysUndo: 'Tap: yes   Up: play on   Down: new match', won: 'We won!', lost: 'They won.', keysWon: 'Tap: undo or new match', old: 'Go on with this match?', keysOld: 'Up: go on   Down: new match',
  },
  zh: {
    title: '记分', pick: '打什么球？', sports: { table: '乒乓球', tennis: '网球或板网球', badminton: '羽毛球', count: '只计数' }, keysPick: '点一下：选择   滑动：移动',
    first: '谁先发球？', keysFirst: '上滑：我们   下滑：对方', us: '我方', them: '对方', games: '局', sets: '盘', weServe: '我方发球', theyServe: '对方发球', right: '右区', left: '左区',
    keys: '上滑：我方得分   下滑：对方   点一下：撤回', ends: '>> 交换场地 <<', deuce: '平分', advUs: '我方占先', advThem: '对方占先', tie: '抢七', gameUs: '我方赢一局', gameThem: '对方赢一局', setUs: '我方赢一盘', setThem: '对方赢一盘',
    fresh: '不要这场比赛了吗？', keysFresh: '点一下：是，新比赛   上滑：继续', undo: '撤回上一分（{p}）？', ourPoint: '我方', theirPoint: '对方', keysUndo: '点一下：是   上滑：继续   下滑：新比赛', won: '我们赢了！', lost: '对方赢了。', keysWon: '点一下：撤回或新比赛', old: '继续这场比赛吗？', keysOld: '上滑：继续   下滑：新比赛',
  },
};
const RULES = {
  table: { to: 11, best: 3, turn: 2, ends: 5 },                            // best: games needed; ends: in the last game change ends at this score
  badminton: { to: 21, best: 2, cap: 30, ends: 11 },
};
const SPORTS = ['table', 'tennis', 'badminton', 'count'];
const ms = (g) => g.now().getTime();
let w, match = null, view = 'pick', at = 0, last = 0;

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
function tennisPoints(s) {
  const [a, b] = s.p, name = (n) => ['0', '15', '30', '40'][n];
  if (s.tie) return [`${a}`, `${b}`, w.tie];
  if (a >= 3 && b >= 3) return ['40', '40', a === b ? w.deuce : a > b ? w.advUs : w.advThem];
  return [name(a), name(b), ''];
}
function draw(g) {
  if (view === 'pick') return g.show({ top: w.title, body: [w.pick, '', ...SPORTS.map((s, i) => `${i === at ? '> ' : '   '}${w.sports[s]}`)], bottom: w.keysPick });
  if (view === 'first') return g.show({ top: w.sports[match.sport], body: ['', w.first], bottom: w.keysFirst });
  const s = work(), isTennis = match.sport === 'tennis';
  const [a, b, more] = isTennis ? tennisPoints(s) : [s.p[0], s.p[1], ''];
  const mark = (who) => (match.sport !== 'count' && !s.over && s.serve === who ? '*' : ' ');
  const line = `${mark(0)} ${w.us}  ${a}  :  ${b}  ${w.them} ${mark(1)}`;
  const top = match.sport === 'count' ? w.sports.count : `${w.sports[match.sport]}   ${isTennis ? w.sets : w.games} ${(isTennis ? s.sets : s.g).join('-')}`;
  if (view === 'undo') return g.show({ top, body: ['', w.undo.replace('{p}', match.points.endsWith('1') ? w.theirPoint : w.ourPoint), '', line], bottom: w.keysUndo });
  if (view === 'fresh') return g.show({ top, body: ['', w.fresh, '', line], bottom: w.keysFresh });
  if (view === 'old') return g.show({ top, body: ['', w.old, '', line], bottom: w.keysOld });
  if (s.over) return g.show({ top, body: ['', (isTennis ? s.sets : s.g)[0] > (isTennis ? s.sets : s.g)[1] ? w.won : w.lost, s.past.join('   ')], bottom: w.keysWon });
  const serve = match.sport === 'count' ? '' : `${s.serve ? w.theyServe : w.weServe}${match.sport === 'table' ? '' : `, ${s.right ? w.right : w.left}`}`;
  g.show({ top, body: ['', line, isTennis ? `${s.past.length ? `${s.past.join(' ')}   ` : ''}${w.games} ${s.g.join('-')}` : s.past.join('   '), '', [serve, more].filter(Boolean).join('   '), [w[s.said], s.ends ? w.ends : ''].filter(Boolean).join('   ')], bottom: w.keys });
}
const fresh = (g) => { match = null; view = 'pick'; at = Math.max(0, SPORTS.indexOf(g.load('sport'))); g.save('match', null); };
function point(g, who) {
  if (ms(g) - last < 700) return;                                        // one swipe that arrives twice
  if (match.sport !== 'count' && work().over) return;
  last = ms(g); match.points += who; match.at = last; g.save('match', match);
}
const swipe = (g, who) => {
  if (view === 'pick') at = Math.max(0, Math.min(SPORTS.length - 1, at + (who ? 1 : -1)));
  else if (view === 'first') { match.first = who; view = 'play'; last = ms(g); g.save('match', match); }
  else if (view === 'undo' || view === 'old') { view = who ? 'fresh' : 'play'; last = ms(g); } else if (view === 'fresh') { if (!who) view = 'play'; last = ms(g); } else point(g, who);
  draw(g);
};

app({
  start(g) {
    w = g.lang === 'en' ? WORDS.en : WORDS.zh;
    match = g.load('match') ?? null;
    if (match) view = ms(g) - match.at > 2 * 3600000 ? 'old' : 'play'; else fresh(g);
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
