// The page of the phone when something comes between a question and its answer (page.mjs): a timer that rings.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { dir, mic, pageScript, replaceOnce, runPage } from './page.mjs';

const TEA = (seconds) => ({ kind: 'timer', do: 'start', seconds, label: 'tea', lang: 'en' });

// ---- a second tap, because the first seemed not to stop the ring ----
test('glasses: a second tap right after the one that stopped a ringing timer does not switch the microphone on', async () => {
  const ring = async (page) => {
    const lens = () => document.getElementById('lens').textContent, over = page.opts.over;
    await page.until('ready', () => lens().includes('Tap to talk'));
    window.askText('set a tea timer'); await page.until('the timer', () => lens().startsWith('Tea'));
    page.doubleTap(); await page.until('the timer runs on', () => lens().startsWith('Tea: up at '));
    if (over === 'an answer') { page.opts.tool = null; window.askText('what is two plus two'); await page.until('the answer', () => lens().includes('Four.')); }
    await page.until('the ring', () => lens().includes("Time's up")); await page.wait(900);
    page.tap(); await page.until('what was there before', () => !lens().includes("Time's up"));
    await page.wait(page.opts.gap); page.tap(); await page.wait(200);
  };
  const runs = [];
  for (const over of ['the first screen', 'an answer']) for (const gap of [350, 900]) runs.push(runPage({ over, gap, lateTaps: true, tool: TEA(2), steps: ring }).then((r) => [over, gap, mic(r)]));
  for (const [over, gap, on] of await Promise.all(runs)) assert.deepEqual(on, gap < 600 ? [] : [true], `${over}, a second tap after ${gap} ms`);
});

// ---- a timer that is up while an answer is worked out ----
/** The page with something put into its script. Every change has to find its place. */
const pageWith = (name, ...changes) => {
  const file = path.join(dir, `${name}.mjs`);
  fs.writeFileSync(file, changes.reduce((src, [from, to]) => replaceOnce(src, from, to), pageScript()));
  return pathToFileURL(file).href;
};
test('glasses: a timer that is up during a slow answer is named at once, before the first word and while the words come in', async () => {
  // dueNow stands in for what is up (glasses/index.js): '' until the scenario says so
  const pageUrl = pageWith('due', ['const tools = makeTools({', 'const tools = window.__tools = makeTools({'], ['let pictured = false;', "Object.defineProperty(tools, 'dueNow', { configurable: true, get: () => window.up ?? '' }); let pictured = false;"]);
  const Q = { heard: 'why is the sky blue', lang: 'en', turn: 't1' };
  await Promise.all([true, false].map((spoken) => runPage({ pageUrl, spoken, asks: [[...(spoken ? [[Q, 1500]] : []), [{ answer: 'The air' }, spoken ? 2500 : 4000], [{ done: true, ...Q, reply: 'The air scatters it.' }, 4000]]], steps: async (page) => {
      const low = () => page.screen().bottom;
      await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
      if (page.opts.spoken) { page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.audio([1, 2, 3]); page.tap(); } else window.askText('why is the sky blue');
      await page.until('thinking', () => page.drawn().at(-1).includes('Thinking...')); if (low() !== 'Tap: stop') throw new Error(low());
      window.up = 'Pasta is up'; await page.until('its name while it thinks', () => low() === 'Pasta is up   Tap: stop');
      await page.wait(1200);
      window.up = ''; await page.until('the first words', () => page.screen().main === 'The air'); if (low() !== 'Tap: stop') throw new Error(low());
      window.up = 'Pasta is up'; await page.until('its name while the words come in', () => low() === 'Pasta is up   Tap: stop');
      await page.wait(1200);
      await page.until('the answer', () => page.screen().main === 'The air scatters it.'); await page.wait(100);
      if (/Pasta/.test(low())) throw new Error('it stays under the finished answer: ' + low());
    } })));
});
