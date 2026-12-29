// Home By, counted a second time: written from the rules alone, second by second, and held against
// every time the app shows, on many made-up days. A wrong time is the one fault the app may not have.
//
// The rules: count from the minute the clock shows. Meetings are fixed; those that overlap count once;
// all-day ones not at all. Every meeting that starts today counts; a later one only if you are still
// there when it starts. The tasks in this order: the started one, what came up, what was said, the
// to-dos due today or earlier. A task may be cut around meetings, but a free gap under 15 minutes takes
// no part of a task that is longer than the gap. A to-do of unknown length is 30 minutes. A started
// task counts its length less the time since Start, at least 5 minutes. Finished = the later of the
// last task's end and the last counted meeting's end, rounded up to the minute. A leaving time past
// midnight (24 * 60 and on) is tonight, also when midnight has gone by.
// An appointment said with a clock time is fixed like a meeting, on its own day only. A leaving time nobody
// said does not exist: nothing is before or past it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, clocksOf } from './fixtures/glassapp.mjs';

const SEC = 1000, MIN = 60 * SEC;
const minuteOf = (t) => Math.floor(t / MIN) * MIN;

// ---- the second calculation
const dayName = (t) => { const d = new Date(t); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };
const lasting = (s, now) => { if (s.leaveTs === undefined) s.leaveTs = leaveOf(now, s.leave); return s.leaveTs !== null && now > new Date(s.leaveTs).setHours(28, 0, 0, 0) ? null : s.leaveTs; };
const leaveOf = (now, m) => { if (m === null) return null; const d = new Date(now); if (m >= 24 * 60 && d.getHours() < 4) m -= 24 * 60; return +new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(m / 60), m % 60); };

/** The tasks of today in their order, from what is kept and what the to-do list says. */
function tasksOf(s, now) {
  const today = dayName(now);
  const own = s.own.filter((t) => t.at === undefined && t.moved !== today && (!t.came || t.day === today));
  const due = s.todos.filter((t) => !t.done && t.due && t.due.slice(0, 10) <= today && s.todo[t.id]?.done !== today && s.todo[t.id]?.skip !== today)
    .map((t) => ({ ref: t.id, name: t.text, min: s.todo[t.id]?.min ?? 30, guess: s.todo[t.id]?.min === undefined }));
  const all = [...own.filter((t) => t.came), ...own.filter((t) => !t.came), ...due].map((t) => ({ ...t, ms: t.min * MIN }));
  const going = s.run && dayName(s.run.since) === today ? all.find((t) => t.name === s.run.name) : null;
  if (!going) return all;
  going.ms = Math.max(5 * MIN, going.ms - (minuteOf(now) - s.run.since)); going.running = true;
  return [going, ...all.filter((t) => t !== going)];
}

/** The calendar, and today's appointments that were said: both stand where they are. */
const fixedOf = (s, now) => [...s.meetings, ...s.own.filter((t) => t.at !== undefined && t.day === dayName(now)).map((t) => ({ start: t.at, end: t.at + t.min * MIN, allDay: false, said: t.name }))];

/** Walks the day a second at a time. tasks: [{ name, ms }] in order. */
function walk(at, leave, meetings, tasks) {
  const now = minuteOf(at), midnight = new Date(now).setHours(24, 0, 0, 0);
  const real = meetings.filter((m) => !m.allDay && m.end > m.start && m.end > now);
  let counted = real.filter((m) => m.start < midnight);
  for (;;) {
    const horizon = Math.ceil((Math.max(now, ...counted.map((m) => m.end)) - now + tasks.reduce((n, t) => n + t.ms, 0)) / SEC) + counted.length * 15 * 60 + 60;
    const busy = new Uint8Array(horizon), freeFor = new Int32Array(horizon + 1);
    for (const m of counted) busy.fill(1, Math.max(0, Math.round((m.start - now) / SEC)), Math.round((m.end - now) / SEC));
    for (let i = horizon - 1; i >= 0; i -= 1) freeFor[i] = busy[i] ? 0 : freeFor[i + 1] + 1;
    let t = 0, end = 0;
    const first = new Map(), spent = new Map();
    for (const task of tasks) {
      let left = Math.round(task.ms / SEC);
      while (left > 0) {
        if (busy[t]) { t += 1; continue; }
        const gap = freeFor[t], unlimited = t + gap >= horizon;
        if (!unlimited && gap < 15 * 60 && left > gap) { t += gap; continue; }
        const take = Math.min(left, unlimited ? left : gap);
        if (!first.has(task.name)) first.set(task.name, now + t * SEC);
        spent.set(task.name, (spent.get(task.name) ?? 0) + take);
        t += take; left -= take; end = t;
      }
    }
    const last = Math.max(now + end * SEC, ...counted.map((m) => m.end));
    const reached = real.filter((m) => !counted.includes(m) && m.start < last);
    if (reached.length) { counted = [...counted, ...reached]; continue; }
    const blocks = [];
    for (const m of [...counted].sort((a, b) => a.start - b.start)) {
      const b = blocks.at(-1);
      if (b && m.start <= b.end) { b.end = Math.max(b.end, m.end); b.all.push(m); } else blocks.push({ start: m.start, end: m.end, all: [m] });
    }
    return { finish: Math.ceil(last / MIN) * MIN, first, blocks, empty: !tasks.length && !counted.length };
  }
}

function truth(s, now) {
  const tasks = tasksOf(s, now), leave = lasting(s, now);
  return { ...walk(now, leave, fixedOf(s, now), tasks), tasks, leave };
}

/** What the choice does to what is kept. 0 Done, 1 Start, 2 longer, 3 shorter, 4 Not today. */
function chosen(s, now, name, i) {
  const n = structuredClone(s), today = dayName(now), t = tasksOf(s, now).find((x) => x.name === name);
  const own = () => n.own.find((x) => x.name === name);
  const minutes = (task, min, keepGuess) => {
    if (task.ref === undefined) { const o = n.own.find((x) => x.name === task.name); o.min = min; if (!keepGuess) o.guess = false; } else n.todo[task.ref] = { ...n.todo[task.ref], min };
  };
  const since = Math.floor(now / MIN) * MIN;
  if (i === 0 || i === 4) {
    if (t.ref !== undefined) n.todo[t.ref] = { ...n.todo[t.ref], [i ? 'skip' : 'done']: today };
    else if (i === 0) n.own = n.own.filter((x) => x.name !== name); else own().moved = today;
    if (n.run?.name === name) n.run = null;
  } else if (i === 1 && !t.running) {
    const before = tasksOf(s, now).find((x) => x.running);
    if (before) minutes(before, before.ms / MIN, true);
    n.run = { name, since };
  } else if (i === 2 || i === 3) {
    minutes(t, Math.max(5, t.ms / MIN + (i === 2 ? 15 : -15)), false);
    if (t.running) n.run = { name, since };
  }
  return n;
}

// ---- reading what the app shows
/** "17:05" or "5:05 PM" -> minutes after midnight. */
function clockOf(said) {
  const m = /^(\d{1,2}):(\d\d)(?:\s*([AP])M)?$/.exec(String(said).trim());
  assert.ok(m, `no time: ${said}`);
  const h = m[3] ? (Number(m[1]) % 12) + (m[3] === 'P' ? 12 : 0) : Number(m[1]);
  return h * 60 + Number(m[2]);
}
const onClock = (t) => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
const TIME = String.raw`\d{1,2}:\d\d(?:\s*[AP]M)?`;
const minutesOf = (said) => { const h = /(\d+) h/.exec(said), m = /(\d+) min/.exec(said); return (h ? h[1] * 60 : 0) + (m ? Number(m[1]) : 0); };
/** "1 h 5 min over" -> 65, "20 min to spare" -> -20, "right on time" -> 0. */
const lateOf = (said) => (/right on time/.test(said) ? 0 : /over|too long/.test(said) ? 1 : -1) * minutesOf(said.split(/ (?:past|spare before|before) /)[0]) || 0;
const lateIn = (d, finish) => (d.leave === null ? 0 : Math.round((finish - d.leave) / MIN));
/** With no leaving time there is nothing before or past it anywhere. */
const sameMeans = (a, d, finish, why) => { if (d.leave === null) assert.equal(meansOf(a), undefined, where(a, d, `${why}: over or to spare with no leaving time said`)); else assert.equal(lateOf(meansOf(a)), lateIn(d, finish), where(a, d, `${why}: over or to spare`)); };
const big = (a) => {
  const s = a.screen.shapes, digits = s.find((x) => x.size === 112);
  if (!digits) return null;
  const half = s.find((x) => x.size === 36 && [112, 52].includes(x.at[1]) && /^[AP]M$/.test(x.text));
  return `${digits.text}${half ? ` ${half.text}` : ''}`;
};
const bottomLine = (a) => a.screen.shapes.find((s) => s.size === 20 && s.at?.[0] === 16 && s.at?.[1] === 238)?.text ?? '';
const asks = (line) => /: done\?$/.test(line);
// beside the big time it is "25 min past 6:50" or "20 min before 6:50", in one line or two; on a task's screen "over" or "to spare"
const meansOf = (a) => a.screen.shapes.filter((s) => s.at?.[0] === 560 && /over$|to spare$|right on time$| spare$|too long$|(?:past|before) \d|^\d+ (?:h|min)(?: \d+ min)?$/.test(s.text ?? '')).map((s) => s.text).join(' ') || undefined;
const nameOn = (line) => /^(?:(?:Now|First): |If you skip )?(N\d\d)\b/.exec(line)?.[1];

let compared = 0;
const where = (a, d, why) => `${why}\nnow ${new Date(a.now).toString()}\nshould finish ${new Date(d.finish).toString()} leave ${new Date(d.leave).toString()}\ntasks ${JSON.stringify(d.tasks.map((t) => [t.name, t.ms / MIN, t.came ? 'came' : t.ref ?? '', t.running ? 'running' : '']))}\nmeetings ${JSON.stringify(d.blocks.map((b) => [new Date(b.start).toString().slice(0, 21), new Date(b.end).toString().slice(0, 21)]))}\n${a.text}`;

/** The first screen: the big time and what it means. */
function sameHead(a, s, why) {
  const d = truth(s, a.now);
  compared += 1;
  if (d.empty) { assert.equal(big(a), null, where(a, d, `${why}: a time on an empty day`)); return d; }
  assert.ok(big(a), where(a, d, `${why}: no time`));
  assert.equal(clockOf(big(a)), onClock(d.finish), where(a, d, `${why}: the big time`));
  sameMeans(a, d, d.finish, why);
  return d;
}

/** Every piece in turn: the "without" time and a meeting's times; and the choices of some tasks. */
async function everyPiece(a, s, why, choicesFor) {
  const d = sameHead(a, s, why);
  if (d.empty) return;
  const seen = new Set();
  for (let i = 0; i < 40; i += 1) {
    const line = bottomLine(a), name = nameOn(line);
    if (name && asks(line)) seen.add(name);                                   // time up: the question stands there instead
    if (name && !seen.has(name)) {
      seen.add(name);
      const rest = tasksOf(s, a.now).filter((t) => t.name !== name), other = walk(a.now, d.leave, fixedOf(s, a.now), rest).finish;
      const said = new RegExp(`: done by (${TIME})$`).exec(line)?.[1];
      compared += 1;
      if (/^(?:Now|First): /.test(line)) assert.equal(said, undefined);  // the current thing is named, not what leaving it out gives
      else if (other === d.finish) assert.equal(said, undefined, where(a, d, `${why}: a "without" time where none moves: ${line}`));
      else { assert.ok(said, where(a, d, `${why}: no "without" time for ${name}, should be ${new Date(other)}`)); assert.equal(clockOf(said), onClock(other), where(a, d, `${why}: ${line}`)); }
      if (choicesFor(name)) {
        await a.tap();
        const about = a.screen.shapes.find((x) => x.size === 20 && x.at[1] === 74).text;
        const planned = new RegExp(`planned (${TIME})`).exec(about)?.[1];
        compared += 1;
        if (planned) assert.equal(clockOf(planned), onClock(d.first.get(name)), where(a, d, `${why}: planned for ${name}`));
        // what you said yourself has "Delete" above "Back"
        const mine = tasksOf(s, a.now).find((x) => x.name === name).ref === undefined, lines = mine ? [0, 1, 2, 3, 4, 'del', 'back'] : [0, 1, 2, 3, 4, 'back'];
        for (const [c, deed] of lines.entries()) {
          const next = deed === 'back' ? s : deed === 'del' ? { ...s, own: s.own.filter((x) => x.name !== name), run: s.run?.name === name ? null : s.run } : chosen(s, a.now, name, deed), after = walk(a.now, d.leave, fixedOf(next, a.now), tasksOf(next, a.now));
          const shown = a.screen.shapes.find((x) => x.size === 60).text;
          compared += 1;
          assert.equal(clockOf(shown), onClock(after.finish), where(a, d, `${why}: beside choice ${c} of ${name}, should be ${new Date(after.finish)}`));
          sameMeans(a, d, after.finish, `${why}: beside choice ${c} of ${name}`);
          await a.down();
        }
        for (let c = 0; c < 8 && !a.text.includes('> Back'); c += 1) await a.down();   // your own has one choice more
        await a.tap();   // Back
      }
    } else if (!name) {
      const times = new RegExp(`(${TIME}) - (${TIME})`).exec(line);
      if (times) {
        compared += 1;
        const block = d.blocks.find((b) => onClock(b.start) === clockOf(times[1]) && onClock(b.end) === clockOf(times[2]));
        assert.ok(block, where(a, d, `${why}: a meeting's times that are none: ${line}`));
      }
    }
    await a.down();
  }
}

// ---- made-up days
function dice(seed) {
  let x = seed >>> 0;
  const next = () => { x = (x + 0x6d2b79f5) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, int: (from, to) => from + Math.floor(next() * (to - from + 1)), pick: (list) => list[Math.floor(next() * list.length)], chance: (p) => next() < p };
}
const LENGTHS = [1, 3, 5, 10, 14, 15, 16, 20, 25, 30, 45, 60, 90, 240];

function makeDay(seed, date) {
  const r = dice(seed);
  const [y, mo, day] = date ?? [2026, 11, r.int(1, 28)];
  const hour = r.chance(0.6) ? r.int(8, 18) : r.int(0, 23);
  const now = +new Date(y, mo, day, hour, r.int(0, 59), r.chance(0.3) ? 0 : r.int(0, 59));
  const whole = Math.floor(now / MIN) * MIN;
  const leave = r.chance(0.2) ? null : r.chance(0.5) ? 18 * 60 : r.chance(0.2) ? 24 * 60 + r.int(0, 15) * 15 : r.int(16, 95) * 15;
  const meetings = [];
  for (let i = r.int(0, r.chance(0.2) ? 12 : 5); i > 0; i -= 1) {
    const near = r.chance(0.2) ? +new Date(y, mo, day, r.pick([22, 23, 24, 25]), r.pick([0, 30, 59])) : whole + r.int(-12, r.chance(0.2) ? 160 : 60) * 5 * MIN + (r.chance(0.3) ? r.int(-4, 4) * MIN : 0);
    meetings.push({ title: `M${i}`, start: near, end: near + r.pick([0, 5, 15, 25, 30, 45, 60, 90, 300]) * MIN, allDay: r.chance(0.08) });
  }
  if (r.chance(0.08)) meetings.push({ title: 'Later night', start: +new Date(y, mo, day + 1, 0, r.int(0, 59)), end: +new Date(y, mo, day + 1, r.int(1, 3), 0), allDay: false });
  if (r.chance(0.15)) meetings.push({ title: 'Night', start: +new Date(y, mo, day, 23, r.int(0, 59)), end: +new Date(y, mo, day + 1, r.int(0, 2), r.int(0, 59)), allDay: false });
  const many = r.chance(0.1) ? 20 : r.int(0, 6);
  const own = [], todos = [], todo = {};
  let n = 0;
  const name = () => `N${String((n += 1)).padStart(2, '0')}`;
  for (let i = many; i > 0; i -= 1) {
    const came = r.chance(0.2);
    own.push({ id: `s${i}`, name: name(), min: r.pick(LENGTHS), guess: r.chance(0.2), came, day: dayName(came && r.chance(0.2) ? now - 86400000 : now), ...(r.chance(0.08) ? { moved: dayName(now) } : {}) });
  }
  for (let i = r.chance(0.6) ? r.int(1, 4) : 0; i > 0; i -= 1) {
    const id = `d${i}`, due = r.pick([dayName(now), dayName(now), dayName(now - 3 * 86400000), dayName(now + 86400000), undefined, `${dayName(now)}T23:00:00`]);
    todos.push({ id, text: name(), ...(due ? { due } : {}), done: r.chance(0.1) });
    if (r.chance(0.3)) todo[id] = { min: r.pick(LENGTHS) };
  }
  // appointments said for today: now or later, today
  for (let i = r.chance(0.3) ? r.int(1, 2) : 0; i > 0; i -= 1) {
    const at = whole + r.int(0, 60) * 5 * MIN;
    if (dayName(at) === dayName(now)) own.push({ id: `a${i}`, name: `A${i}`, at, min: r.pick([15, 30, 60]), guess: false, day: dayName(now) });
  }
  let run = null;
  if (own.length && r.chance(0.3)) run = { name: r.pick(own.filter((t) => t.at === undefined).concat({ name: 'none' })).name, since: whole - r.int(0, 100) * MIN };
  return { r, now, state: { own, todos, todo, leave, meetings, run } };
}

function begun({ now, state }, { hour12 }) {
  const world = state;
  const use = async (tool, args) => {
    if (tool === 'events') return { events: world.meetings };
    if (tool === 'todos') return { todos: world.todos };
    world.todos = world.todos.map((t) => (t.id === args.id ? { ...t, done: true } : t)); return { done: true };
  };
  // the app must not count as a sample day: it has a calendar
  const kept = { day: { own: state.own, todo: state.todo, leave: state.leave, run: state.run ? { id: state.own.find((t) => t.name === state.run.name)?.id, since: state.run.since } : null, done: '' } };
  return { a: open('home-by', { at: new Date(now), use, kept: structuredClone(kept), hour12 }), world };
}

/** The line for the first screen, as it was set at `at`. */
function sameHome(a, s, at, why) {
  const d = truth(s, at);
  if (d.empty || d.finish <= a.now) return;
  const m = new RegExp(`^(${TIME}) \\(counted (${TIME})\\)$`).exec(a.home?.text ?? '');
  compared += 1;
  assert.ok(m, `${why}: no line for the first screen: ${a.home?.text}`);
  assert.equal(clockOf(m[1]), onClock(d.finish), where(a, d, `${why}: the first screen's line ${a.home.text}`));
  assert.equal(clockOf(m[2]), onClock(at), where(a, d, `${why}: the first screen's "at" ${a.home.text}`));
}

/** One made-up day: looked through, and then lived: time passes, choices are made, a to-do is ticked off elsewhere. */
async function live(seed, { date, hour12 = seed % 2 === 0, steps = 5, later = 40 } = {}) {
  const made = makeDay(seed, date), { r } = made;
  const { a, world } = begun(made, { hour12 });
  let s = made.state;
  await a.start();
  sameHome(a, s, a.now, `seed ${seed} at the start`);
  const some = () => r.chance(s.own.length > 8 ? 0.15 : 0.6);
  await everyPiece(a, s, `seed ${seed}`, some);
  for (let step = 0; step < steps; step += 1) {
    const why = `seed ${seed} step ${step}`;
    const open1 = tasksOf(s, a.now), deed = r.pick(['wait', 'choose', 'choose', 'elsewhere']);
    if (deed === 'choose' && open1.length && !truth(s, a.now).empty) {
      const name = r.pick(open1).name;
      let c = r.pick([0, 1, 1, 2, 3, 4]);
      let found = false;
      for (let i = 0; i < 45 && !found; i += 1) { found = nameOn(bottomLine(a)) === name; if (!found) await a.down(); }
      assert.ok(found, `${why}: a swipe never reaches ${name}: ${a.text}`);
      if (asks(bottomLine(a))) c = 0;                                         // one tap is Done there
      else { await a.tap(); for (let k = 0; k < c; k += 1) await a.down(); }
      const at = a.now, todos = s.todos;
      s = chosen(s, at, name, c);
      await a.tap();
      if (c === 0) s.todos = todos.map((t) => (s.todo[t.id]?.done === dayName(at) ? { ...t, done: true } : t));
      if (!(c === 1 && open1.find((t) => t.name === name).running)) sameHome(a, s, at, `${why} after choice ${c}`);
      await a.wait(0.02);   // the picture on the way becomes the new one
    } else if (deed === 'elsewhere' && s.todos.some((t) => !t.done)) {
      const gone = r.pick(s.todos.filter((t) => !t.done)).id;
      s = { ...s, todos: s.todos.map((t) => (t.id === gone ? { ...t, done: true } : t)) };
      world.todos = s.todos;
      await a.wait(6);
      sameHome(a, s, a.now, `${why} after a to-do was finished elsewhere`);
    } else {
      const minutes = r.pick([0.5, 2, 6, 17, later]);
      await a.wait(minutes);
      if (minutes > 5) sameHome(a, s, a.now, `${why} after ${minutes} minutes`);
    }
    await everyPiece(a, s, why, (name) => some() && name.endsWith(String(step % 10)));
  }
  return a;
}

const DAYS = Number(process.env.HOME_BY_DAYS || 120);
let days = 0;

test('made-up days, looked through and lived, give the same times both ways', async () => {
  for (let seed = 1; seed <= DAYS; seed += 1) { await live(seed); days += 1; }
});

test('the app left open for four hours, a tick at a time', async () => {
  for (let seed = 1001; seed <= 1004; seed += 1) {
    const made = makeDay(seed), { a } = begun(made, { hour12: seed % 2 === 0 });
    await a.start();
    for (let i = 0; i < 80; i += 1) { await a.wait(3); sameHead(a, made.state, `seed ${seed} after ${(i + 1) * 3} minutes`); }
    days += 1;
  }
});

test('over midnight: what came up and "not today" are over, and the new day is counted', async () => {
  for (let seed = 2001; seed <= 2030; seed += 1) {
    const made = makeDay(seed);
    const d = new Date(made.now), late = +new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 40, 20);
    made.state.meetings = [...made.state.meetings.map((m) => ({ ...m, start: m.start + late - made.now, end: m.end + late - made.now }))];
    made.now = late; made.state.run = made.state.own.length && seed % 2 ? { name: made.state.own[0].name, since: late - 50 * SEC * 6 - 20 * SEC } : null;
    for (const t of made.state.own) t.day = dayName(late);
    const { a } = begun(made, { hour12: seed % 2 === 0 });
    await a.start();
    for (const minutes of [10, 9, 1, 6, 60]) { await a.wait(minutes); sameHead(a, made.state, `seed ${seed} +${minutes}`); }
    await everyPiece(a, made.state, `seed ${seed} next day`, () => false);
    days += 1;
  }
});

test('the days the clocks are changed', async () => {
  for (const [place, date] of [['Europe/Berlin', [2026, 2, 29]], ['Europe/Berlin', [2026, 9, 25]], ['America/New_York', [2026, 2, 8]], ['America/New_York', [2026, 10, 1]]]) {
    const back = clocksOf(place);
    try {
      for (let seed = 3001; seed <= 3008; seed += 1) { await live(seed, { date, steps: 3, later: 90 }); days += 1; }
      // from shortly after midnight, across the change
      const made = makeDay(3100, date);
      made.now = +new Date(date[0], date[1], date[2], 0, 30); made.state = { own: [{ id: 's1', name: 'N01', min: 240, guess: false, came: false, day: dayName(made.now) }], todos: [], todo: {}, leave: 9 * 60, meetings: [], run: null };
      const { a } = begun(made, { hour12: false });
      await a.start();
      for (let i = 0; i < 8; i += 1) { sameHead(a, made.state, `${place} ${date} step ${i}`); await a.wait(30); }
      days += 1;
    } finally { back(); }
  }
  console.log(`Home By, counted twice: ${days} days, ${compared} times compared`);
});
