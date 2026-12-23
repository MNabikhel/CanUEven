// What goes to the glasses, in the page's own runner (page.mjs): nothing is sent that nobody can see.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runPage } from './page.mjs';

/** The number of messages to the display so far (not the microphone, not what the phone keeps). */
const SENT = "(page) => page.calls('textContainerUpgrade').length + page.calls('rebuildPageContainer').length + page.calls('updateImageRawData').length";

test('glasses in the case: the clock of the first screen is not sent; out of the case it is there again', async () => {
  const r = await runPage({ paints: true, whileStarting: true, steps: `async (page) => {
    const sent = ${SENT}, Real = Date; let later = 0;   // a clock that can be moved on, before the page has taken it
    globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.now() + later])); } static now() { return Real.now() + later; } };
    await page.until('the first screen', () => sent(page) > 1); await page.wait(1300);
    let was = sent(page); later = 61e3; await page.wait(1300);
    if (sent(page) === was) throw new Error('the clock of the first screen did not move at all');
    page.glassesAre({ isWearing: false, isInCase: true }); await page.wait(100); was = sent(page);
    later = 122e3; await page.wait(1300); later = 183e3; await page.wait(1300);
    if (sent(page) !== was) throw new Error('sent while in the case: ' + (sent(page) - was));
    page.glassesAre({ isWearing: false, isInCase: false }); await page.until('the clock again', () => sent(page) > was);
  }` });
  assert.deepEqual(r.errors, []);
});

test('glasses in the case: a timer that counts down is not sent; a touch or leaving the case brings it up to date', async () => {
  const r = await runPage({ tool: { kind: 'timer', do: 'start', seconds: 40, label: '', lang: 'en' }, steps: `async (page) => {
    const sent = ${SENT};
    await page.until('ready', () => sent(page) > 0); await askText('a timer'); await page.until('the timer', () => /Timer/.test(page.last())); await page.wait(1200);
    let was = sent(page); await page.wait(1300);
    if (sent(page) === was) throw new Error('the timer did not count at all');
    page.glassesAre({ isWearing: true, isInCase: true }); await page.wait(200); was = sent(page);
    await page.wait(2500);
    if (sent(page) !== was) throw new Error('sent while in the case: ' + (sent(page) - was));
    page.glassesAre({ isWearing: true, isInCase: false }); await page.until('the timer again', () => sent(page) > was);
    page.glassesAre({ isWearing: true, isInCase: true }); await page.wait(200); was = sent(page);
    await page.wait(1300); page.swipeUp(); await page.until('a touch brings it', () => sent(page) > was);
  }` });
  assert.deepEqual(r.errors, []);
});
