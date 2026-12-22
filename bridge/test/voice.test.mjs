// The whole of CanUEven speaks with one voice: one word for a tap in Chinese, one style for the
// bottom line, and the same names on the glasses, the phone and the computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ZH, FORMS, MENU } from '../panel/screens.js';
import { wordsIn } from '../glasses/language.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TILES } from '../glasses/tiles.js';
import { LINE_WIDTH, widthOf } from '../glasses/text.js';
import { FEATURES, featureFor } from '../features/index.mjs';
import { helpGroups } from '../features/touch.mjs';
import { appWish } from '../features/glassapps.mjs';
import { eventsWindow, eventsAnswer } from '../connectors/events.mjs';
import { under, underIsCut } from '../glassapps/screen.mjs';
import { tryApp } from '../glassapps/trial.mjs';
import { aboutOf, codeOf, INCLUDED } from './fixtures/glassapp.mjs';

const at = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(at, file), 'utf8');
/** What a person or the building model reads: every file under these. */
const filesIn = (dir) => fs.readdirSync(path.join(at, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? filesIn(`${dir}/${d.name}`) : /\.(?:m?js|md|html|json)$/.test(d.name) ? [`${dir}/${d.name}`] : []));
const FILES = [...['glasses', 'features', 'glassapps', 'panel', 'builder', 'connectors', 'papers'].filter((d) => fs.existsSync(path.join(at, d))).flatMap(filesIn), 'app.html', 'panel.html', 'panel.js', 'server.mjs'];

test('Chinese has one word for a tap: 轻点, 輕點', () => {
  // builder/check.mjs reads what a model wrote, and that may be the older words
  for (const file of FILES.filter((f) => f !== 'builder/check.mjs')) for (const [i, line] of read(file).split('\n').entries()) {
    assert.doesNotMatch(line, /(?<![轻輕])[点點]一下|[点點]按|单击|單擊|触碰|觸碰/u, `${file}:${i + 1}`);
  }
});

/** The texts between quotes that are bottom lines: parts of "what: that", three spaces apart. */
const PART = /^(?:Tap|Swipe|Up|Down|Double tap|轻点|輕點|滑动|滑動|上滑|下滑|点两下|點兩下)(?:: |：)\S/u;
const ORDER = [/^(?:Tap|轻点|輕點)[:：]/u, /^(?:Swipe|滑动|滑動)[:：]/u, /^(?:Up|上滑)[:：]/u, /^(?:Down|下滑)[:：]/u, /^(?:Double tap|点两下|點兩下)[:：]/u];
function* bottomLines() {
  for (const file of FILES.filter((f) => /\.m?js$/.test(f) && f !== 'builder/check.mjs')) for (const m of read(file).matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) {
    const text = m[1] ?? m[2];
    if (PART.test(text) && / {2,}/.test(text)) yield { file, text, parts: text.split(/ {2,}/) };
  }
}

test('every bottom line has one style: tap, swipe, up, down, double tap, three spaces apart, and never too long', () => {
  let n = 0;
  for (const { file, text, parts } of bottomLines()) {
    if (!parts.every((p) => PART.test(p))) continue;                       // help in sentences, or a line with a place for more
    n++;
    const why = `${file}: ${text}`, places = parts.map((p) => ORDER.findIndex((o) => o.test(p)));
    assert.equal(text, parts.join('   '), why); assert.deepEqual(places, [...places].sort((a, b) => a - b), why); assert.equal(new Set(places).size, places.length, why);
    assert.ok(widthOf(text.replace(/\{\w+\}/g, '9')) <= LINE_WIDTH, `${widthOf(text)} ${why}`);
  }
  assert.ok(n > 250, `${n} lines`);
});

test('the same touch for the same thing has the same words', () => {
  const NOT = /(?:^| {3})(?:Swipe (?:up|down): |Tap: (?:speak|ask more|once more|retry|take it back)|Swipe: (?:choose|select)|(?:Up|Down): go back|Double tap: (?:exit|quit|leave|no$))|撤销|撤銷|復原|开启|開啟|重试|重試/u;
  // a paused talk is left, not closed: it waits on the first screen
  for (const { file, text } of bottomLines()) assert.doesNotMatch(file === 'glasses/stage.js' ? text.replace(/ {3}Double tap: leave$/, '') : text, NOT, `${file}: ${text}`);
});

test('an app that comes with CanUEven has a Chinese name, the one it shows, and opens by it', async () => {
  const ids = fs.readdirSync(INCLUDED, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name), apps = ids.map((id) => ({ id, ...aboutOf(id) }));
  for (const app of apps) {
    assert.match(app.zh?.name ?? '', /\p{Script=Han}/u, app.id); assert.match(app.zh.about, /\p{Script=Han}/u, app.id); for (const u of app.uses) assert.match(u.whyZh ?? '', /\p{Script=Han}/u, app.id);
    assert.equal(appWish(`打开${app.zh.name}`, apps)?.app?.id, app.id); assert.equal(appWish(`Open ${app.name}`, apps)?.app?.id, app.id);
    const code = codeOf(app.id), own = code.match(/(?:title|name): '([\u3400-\u9fff]+)'/u)?.[1];
    if (own) assert.equal(app.zh.name, own, `${app.id}: the list and the app say the same`);
  }
  assert.equal(new Set(apps.map((a) => a.zh.name)).size, apps.length);
});

test('the screens of the computer are called what everything else calls them', () => {
  const page = read('panel.html'), screens = [...page.matchAll(/<button class="go" data-go="[a-z]+"[^>]*>([^<]+)/g)].map((m) => m[1].trim());
  for (const name of ['Apps', 'My things', 'Connectors', 'What to say', 'Settings']) assert.ok(screens.some((s) => s.startsWith(name)), `${name}: ${screens}`);
  // apps are deleted under Apps, notes, talks, cards and papers under My things
  for (const file of FILES) assert.doesNotMatch(read(file), /My Things|My apps screen|[Dd]elete (?:it|them|the app|an app)? ?(?:under|on) My things\.'[^\n]*apps/u, file);
  // a Chinese sentence names them as the Chinese menu does, not in English
  // (Home Assistant and LM Studio have "Settings" of their own)
  const inChinese = (text) => [...text.matchAll(/[^'`\n]{0,30}[\u3400-\u9fff][ “「：，]{1,2}(?:Connectors|My things|Apps|Settings|Home|Try it|What to say)(?=[ ”」，。]{0,2}[\u3400-\u9fff，。”」])/gu)].map((m) => m[0]).filter((x) => !/Home Assistant|LM Studio/.test(x));
  for (const file of [...FILES, 'lib.mjs', 'providers.mjs']) {
    assert.deepEqual(inChinese(read(file)), [], file);
    assert.doesNotMatch(read(file), /(?:电脑上的|電腦上的|打开|打開|进入|進入)(?:设置|設定|应用|應用|连接|連接|主页|主頁)(?:里|裡|页|頁)/u, `${file}: the name of a screen stands in quotes`);
  }
  const menu = wordsIn('zh', { ...ZH, ...MENU }, FORMS); assert.deepEqual(['Home', 'What to say', 'Try it', 'Apps', 'My things', 'Connectors', 'Settings'].map((x) => menu(x)), ['主页', '可以说什么', '试一试', '应用', '我的内容', '连接', '设置']);
  assert.match(read('features/glassapps.mjs'), /Delete under Apps\./); assert.doesNotMatch(read('features/glassapps.mjs'), /My things/);
});

test('api.md: what it says about a calendar is what the calendar does', () => {
  const now = new Date(2026, 11, 22, 15, 0).getTime(), day = (d, h = 0) => new Date(2026, 11, d, h).getTime();
  assert.deepEqual(eventsWindow({ days: 1 }, now), { from: now, to: day(23) }); assert.deepEqual(eventsWindow({ from: '2026-12-24', days: 1 }, now), { from: day(24), to: day(25) });
  const { events } = eventsAnswer([{ title: 'over', start: day(22, 9), end: day(22, 10) }, { title: 'on', start: day(22, 14), end: day(22, 16) }, { title: 'whole', start: day(22), end: day(23), allDay: true }, { title: 'later', start: day(23, 9), end: day(23, 10) }], { days: 1 }, { now });
  assert.deepEqual(events.map((e) => e.title), ['whole', 'on']); assert.equal(events[0].time, ''); assert.equal(events[0].end, day(23));
  const api = read('glassapps/api.md');
  assert.match(api, /`days: 1` is from now to midnight/); assert.match(api, /ends at midnight \*\*after\*\* its last day/);
  for (const code of new Set([...read('glassapps/runner.mjs').match(/const CODES = \{([^}]*)\}/)[1].matchAll(/: '([a-z-]+)'/g)].map((m) => m[1]))) assert.ok(api.includes(`'${code}'`), code);
  assert.deepEqual([[...new Set(TILES.map((t) => t.x))], [...new Set(TILES.map((t) => t.y))]], [[0, 288], [0, 144]]); assert.match(api, /edges at x 288 and y 144/);
  assert.match(read('glassapps/runner.mjs'), /DRAW_GAP_MS = 1000/); assert.match(api, /at most one a second/);
});

test('trying an app: a line that only ends in "..." is not a cut one, and "Sample" counts when the app has a connector', async () => {
  const app = (bottom) => `app({ start(g) { g.draw({ shapes: [{ circle: [288, 100, 40] }], words: 'A ring', bottom: ${JSON.stringify(bottom)} }); } });`;
  const uses = [{ connector: 'calendar', tools: ['events'], why: 'to show it' }], warned = async (bottom, more = {}) => (await tryApp({ code: app(bottom), about: { name: 'Ring', uses: more.uses ?? [] }, lang: more.lang ?? 'en', steps: [] })).warnings.join();
  // filled with the narrowest letter until the next one would not fit: a line is measured by its dots, not by its letters
  const fill = (start, end = '', before = '') => { let t = start; while (widthOf(`${before}${t}i${end}`) <= LINE_WIDTH) t += 'i'; return t + end; };
  const full = fill('Tap: start   Swipe: move   Double tap: close, w'), most = fill('Tap: start   Swipe: another day n', '', 'Sample   ');
  assert.equal(await warned(full), ''); assert.match(await warned(`${full}i`), /too long and is cut/); assert.match(await warned(full, { uses }), /cut when "Sample" stands before it/);
  assert.equal(await warned(most, { uses }), ''); assert.ok(!underIsCut(most, 'Sample') && under(most, '', 'Sample').endsWith(most.slice(-14))); assert.match(await warned(`${most}i`, { uses }), /cut when "Sample" stands before it/);
  const dots = fill('Tap: start   Swipe: move   Double tap: cl', '...');
  assert.equal(await warned('One moment...'), ''); assert.equal(await warned(dots), '', 'exactly as wide as the line');
  assert.match(await warned(`${full} and then some...`), /too long and is cut/, 'cut, although it ends in dots itself');
  assert.match(await warned(fill('轻点：开始   滑动：移动   点两下：关闭'), { uses, lang: 'zh' }), /示例/);
});
