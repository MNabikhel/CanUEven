// The page of the phone when something comes between a question and its answer (page.mjs): a timer that rings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mic, runPage } from './page.mjs';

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
