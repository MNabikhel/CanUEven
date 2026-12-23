// "Build it with me" on the glasses (docs/lanes/build-with-me.md, piece 3): the card with the app's name and
// what one yes covers, the idea on the ready screen, the words that come back instead of a new version, and
// what a spoken yes or a next sentence is told the display shows. News and offers are made up here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTools } from '../glasses/index.js';
import { LINES, LINE_WIDTH, widthOf, pixelsOf } from '../glasses/text.js';

function glasses(news = [], answer = {}) {
  const drawn = [], pictures = [], posts = [], asks = []; let clock = 1e6;
  const tools = makeTools({
    draw: (t, full, picture) => { drawn.push(t); pictures.push(picture ?? null); },
    now: () => clock,
    get: async (route) => (route.startsWith('builder-news') ? (news.length > 1 ? news.shift() : news[0]) : {}),
    post: async (n, b) => { posts.push([n, b]); if (n === 'app-open') throw new Error('not in this check'); return answer[n] ?? {}; },
    ask: (t) => asks.push(t), hear: async () => false, deaf() {},
  });
  const pass = async (s) => { for (let i = 0; i < s; i++) { clock += 1000; tools.tick(); await new Promise((r) => setTimeout(r, 2)); } };
  return { tools, drawn, pictures, posts, asks, pass, on: () => drawn.at(-1) };
}
const fits = (screen, what, most = 6) => {
  const lines = screen.split('\n');
  assert.ok(lines.length <= LINES && lines.every((l) => widthOf(l) <= LINE_WIDTH), `${what} does not fit:\n${screen}`);
  assert.ok(lines.filter(Boolean).length <= most, `${what} has too many lines:\n${screen}`);
};
const offer = (more) => ({ kind: 'builder', do: 'offer', ticket: 't1', wish: 'count my push-ups', to: 'OpenAI', ask: 'count my push-ups', lang: 'en', ...more });
const COVERS = { en: /What you say about this app goes there/, zh: /这个应用的话也会发/, 'zh-Hant': /這個應用的話也會發/ };

test('the first card for a company says what one yes covers, and that it can be said', async () => {
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const g = glasses();
    g.tools.take(offer({ lang, covers: true }));
    assert.match(g.on().replace(/\n/g, lang === 'en' ? ' ' : ''), COVERS[lang], g.on());
    assert.match(g.on(), lang === 'en' ? /Tap or say yes {3}Double tap: just answer/ : lang === 'zh' ? /轻点或说“好的”/ : /輕點或說「好的」/);
    assert.match(g.on(), /OpenAI[^]*count my push-ups/);
    fits(g.on(), `the ${lang} card`);
    const words = g.pictures.at(-1)?.words;
    assert.ok(words && words === g.on().split('\n').filter(Boolean).join('\n'), 'the picture carries the same words');
    assert.ok(JSON.stringify(g.pictures.at(-1).shapes).includes(lang === 'en' ? 'until you close it' : lang === 'zh' ? '直到' : '直到'), 'and draws them');
  }
});

test('a card about an app says its name, and only the card that starts the consent says what it covers', async () => {
  const local = glasses();
  local.tools.take(offer({ to: '', name: 'Push-Ups', wish: 'Can you show how many days in a row?' }));
  assert.match(local.on(), /^For your app Push-Ups\?\n\nCan you show how many days in a row\?\n\nTap: yes {3}Double tap: just answer$/);
  const cloud = glasses();
  cloud.tools.take(offer({ name: 'Push-Ups' }));
  assert.match(cloud.on(), /^Send to OpenAI for Push-Ups\?/);
  assert.doesNotMatch(cloud.on(), /until you close/);
  assert.match(cloud.on(), /Tap: yes {3}Double tap: just answer/);
  for (const lang of ['zh', 'zh-Hant']) {
    const g = glasses(); g.tools.take(offer({ lang, name: '俯卧撑计数器很长很长的名字叫做这个样子的应用' }));
    fits(g.on(), `the ${lang} named card`);
    assert.match(g.on(), /OpenAI/);
  }
});

test('a long wish is read page by page before the tap counts, with what the yes covers, in 6 lines', async () => {
  const wish = 'count my push-ups every morning and evening, show how many days in a row I did them, and cheer when I reach the goal that I set for that day, and remind me gently when I have not';
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const g = glasses();
    g.tools.take(offer({ wish, lang, covers: true }));
    const read = [];
    for (let i = 0; i < 6; i++) {
      read.push(g.on()); fits(g.on(), `page ${i + 1} (${lang})`);
      await g.pass(1);
      if (g.posts.some(([n]) => n === 'builder-start')) break;
      g.tools.tap(); await g.pass(1);
    }
    assert.ok(g.posts.some(([n]) => n === 'builder-start'), 'the tap counts in the end');
    assert.match(read.join(' ').replace(/\n/g, lang === 'en' ? ' ' : ''), COVERS[lang], 'what the yes covers was shown before');
    assert.match(read.join(' '), /when I have/); assert.match(read.at(-2) ?? read.at(-1), /\bnot\b/);
  }
});

test('while the card waits for a tap, what is said is told which card it is', async () => {
  const g = glasses();
  g.tools.take(offer({ covers: true }));
  g.tools.away();
  assert.deepEqual(g.tools.about, { kind: 'builder', offer: 't1' });
  const h = glasses(); h.tools.take(offer()); await h.pass(1); h.tools.tap(); await h.pass(1); h.tools.away();
  assert.notEqual(h.tools.about?.offer, 't1', 'a tapped card waits for nothing');
});

test('a double tap on the card still sends the sentence on to the AI', async () => {
  const g = glasses([], { 'builder-ask': { ok: true } });
  g.tools.take(offer({ name: 'Push-Ups', ask: 'What else could it do?' }));
  g.tools.close(); await g.pass(1);
  assert.deepEqual(g.asks, ['What else could it do?']);
  assert.deepEqual(g.posts.map(([n]) => n), ['builder-ask']);
});

const ready = (more) => ({ id: 'a', state: 'ready', name: 'Push-Ups', change: true, ...more });
const FIRST = { shapes: [{ text: 'Push-Ups', at: [20, 30], size: 30 }, { text: '0 of 20 today', at: [20, 110], size: 28 }] };

test('the ready screen may carry one idea; swipe down asks for it once, and a cloud builder shows its card', async () => {
  const g = glasses([ready({ idea: 'cheer at the goal' })], { 'builder-idea': { tool: offer({ ticket: 't2', name: 'Push-Ups', wish: 'cheer at the goal' }) } });
  g.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' }); await g.pass(1);
  assert.match(g.on(), /"Push-Ups" is changed\.[^]*Idea: cheer at the goal[^]*Tap: open {3}Down: try the idea/); fits(g.on(), 'the ready screen');
  g.tools.down(); g.tools.down(); await g.pass(1);
  assert.deepEqual(g.posts.filter(([n]) => n === 'builder-idea'), [['builder-idea', { id: 'a' }]]);
  assert.match(g.on(), /^Send to OpenAI for Push-Ups\?[^]*cheer at the goal/);
  // drawn: the idea stands over the app's own first picture, and the keys under it
  const d = glasses([ready({ idea: 'cheer at the goal', first: FIRST })]);
  d.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' }); await d.pass(1);
  const picture = d.pictures.at(-1);
  assert.match(JSON.stringify(picture.shapes), /0 of 20 today[^]*Idea: cheer at the goal/);
  assert.equal(picture.bottom, 'Tap: open   Down: try the idea');
});

test('with a local builder the idea is built at once, and a waiting change stands before an idea', async () => {
  const g = glasses([ready({ idea: 'add a goal' }), { id: 'b', state: 'building', step: 'writing', request: 'add a goal', change: true }], { 'builder-idea': { id: 'b' } });
  g.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' }); await g.pass(1);
  g.tools.down(); await g.pass(2);
  assert.match(g.on(), /Changing your app[^]*add a goal/);
  const t = glasses([ready({ idea: 'add a goal', then: 'bigger numbers' })]);
  t.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' }); await t.pass(1);
  assert.match(t.on(), /Then: bigger numbers/); assert.doesNotMatch(t.on(), /Idea:/);
  t.tools.down(); await t.pass(1); assert.ok(!t.posts.some(([n]) => n === 'builder-idea'));
});

const UNCHANGED = { en: 'Nothing was changed.', zh: '什么都没有改。', 'zh-Hant': '什麼都沒有改。' };
const SAY = 'It could show your best day, or count sit-ups too. It could also keep a total for the week and tell you when you beat it.';

test('words that come back instead of a new version: all of them, a line that nothing changed, an idea, a way out', async () => {
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const say = lang === 'en' ? SAY : '它可以显示你最好的一天，也可以数仰卧起坐。还可以记下一周的总数，超过了就告诉你，每组做完说一句好听的话。'.repeat(2), idea = lang === 'en' ? 'show my best day' : '显示最好的一天';
    for (const offered of [idea, '']) {
      const g = glasses([], { 'builder-idea': { id: 'b' } });
      g.tools.take({ kind: 'builder', do: 'said', id: 'a', name: 'Push-Ups', say, idea: offered, lang });
      const read = [];
      for (let page = 0; page < 6; page++) {
        fits(g.on(), `the ${lang} words, page ${page + 1}`);
        assert.ok(g.on().includes(UNCHANGED[lang]), g.on());
        read.push(g.on().split(`\n\n${UNCHANGED[lang]}`)[0]);
        if (!/Down: the rest|下滑：看下面/.test(g.on())) break;
        g.tools.down(); await g.pass(1);
      }
      assert.equal(read.join('').replace(/\s/g, ''), say.replace(/\s/g, ''), 'the answer whole');
      if (offered) assert.match(g.on(), lang === 'en' ? /Idea: show my best day\n\nDown: try it {3}Double tap: close/ : /建[议議]：.*\n\n下滑：[试試]/);
      else assert.match(g.on(), /(?:Double tap: close|点两下：关闭|點兩下：關閉)$/);
      assert.deepEqual(g.posts, [], 'reading asks the computer for nothing');
      g.tools.away(); assert.deepEqual(g.tools.about, { kind: 'builder', id: 'a' });
    }
  }
  const g = glasses([], { 'builder-idea': { id: 'b' } });
  g.tools.take({ kind: 'builder', do: 'said', id: 'a', name: 'Push-Ups', say: 'It is blank until you tap once.', idea: '', lang: 'en' });
  assert.match(g.on(), /^It is blank until you tap once\.\n\nNothing was changed\.\n\nDouble tap: close$/);
  g.tools.down(); await g.pass(1); assert.deepEqual(g.posts, []);
  g.tools.close(); assert.equal(g.tools.open, '');
});

test('words that arrive as news are shown the same way', async () => {
  const g = glasses([{ id: 'a', state: 'said', name: 'Push-Ups', say: 'It counts to your goal and starts again.', idea: 'show my best day' }]);
  g.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' }); await g.pass(2);
  assert.match(g.on(), /^It counts to your goal and starts again\.\n\nNothing was changed\.\nIdea: show my best day\n\nDown: try it/);
});

test('a failed build still says which app it was about, so that the next sentence can follow it', async () => {
  for (const change of [true, false]) {
    const g = glasses([{ id: 'a', state: 'failed', why: 'The model wrote nothing.', change }]);
    g.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' }); await g.pass(1);
    g.tools.away(); assert.deepEqual(g.tools.about, { kind: 'builder', id: 'a' });
  }
});

test('a ready app that carries words is no new version: the words are shown', async () => {
  const g = glasses([ready({ say: 'It counts to your goal and starts again.', idea: 'show my best day' })]);
  g.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' }); await g.pass(2);
  assert.match(g.on(), /^It counts to your goal and starts again\.\n\nNothing was changed\.\nIdea: show my best day\n\nDown: try it/);
  assert.doesNotMatch(g.on(), /is changed/);
});

test('an idea that needed no model opens at once, and a spoken yes shows the words it builds', async () => {
  const g = glasses([ready({ idea: 'goal 30' })], { 'builder-idea': { made: true, id: 'a', name: 'Push-Ups' } });
  g.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' }); await g.pass(1);
  g.tools.down(); await g.pass(1);
  assert.deepEqual(g.posts.find(([n]) => n === 'app-open')?.[1].id, 'a');
  const y = glasses([{ id: 'b', state: 'building', step: 'writing' }]);
  y.tools.take(offer()); y.tools.take({ kind: 'builder', do: 'watch', id: 'b', lang: 'en', request: 'count my push-ups', change: false });
  assert.match(y.on(), /^Building your app\n\ncount my push-ups/);
});

test('nothing that would leave is cut off on the drawn card', () => {
  const g = glasses();
  g.tools.take(offer({ covers: true, wish: 'count my push-ups every morning and evening, show how many days in a row' }));
  assert.equal(g.pictures.at(-1), null, 'two lines of words and what the yes covers are read as text');
  assert.match(g.on().replace(/\n/g, ' '), /days in a row[^]*until you close it/);
});

const LONGEST = 'Training Days and every single push-up!!';
test('the company and the question are whole on a card, however long the app is called', async () => {
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    for (const to of ['OpenAI', 'Anthropic', '']) {
      for (const name of ['Training Days', LONGEST, '每天早晚做俯卧撑和仰卧起坐的记录应用还有目标和连续天数加油打气提醒功能']) {
        for (const covers of to ? [false, true] : [false]) {
          const g = glasses();
          g.tools.take(offer({ lang, to, name, covers, wish: lang === 'en' ? 'show my best day' : '显示最好的一天' }));
          const [title] = g.on().split('\n');
          assert.ok(title.includes(to) && /[?？]$/.test(title), `${lang}: ${title}`);
          fits(g.on(), `${lang} ${to} ${name}`);
          const texts = (g.pictures.at(-1)?.shapes ?? []).filter((s) => s.text !== undefined);
          assert.ok(texts.length, 'drawn');
          for (const s of texts) if (s.text !== texts.at(-1).text || !covers) assert.ok((pixelsOf(s.text) * s.size * (s.bold ? 1.1 : 1)) / 17.5 <= s.room * (s.lines ?? 1), `${lang}: cut when drawn: ${s.text}`);
          assert.ok(texts[0].text.includes(to) && /[?？]$/.test(texts[0].text), `drawn title: ${texts[0].text}`);
          if (!texts[0].text.includes(name)) assert.ok(texts.some((s) => s.text.includes(name.slice(0, 13))), `the name is on the card: ${texts.map((s) => s.text)}`);
        }
      }
    }
  }
});

test('a change says "Changing" from its first screen on', async () => {
  const g = glasses([{ id: 'a', state: 'building', step: 'writing', change: true }], { 'builder-start': { id: 'a' } });
  g.tools.take(offer({ name: 'Push-Ups', to: '' })); await g.pass(1); g.tools.tap();
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(!g.drawn.some((t) => /Building your app/.test(t)), g.drawn.join('\n---\n'));
  assert.match(g.on(), /Changing your app/);
});
