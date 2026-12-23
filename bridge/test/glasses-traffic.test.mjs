// What goes to the glasses, in the page's own runner (page.mjs): nothing is sent that nobody can see.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runPage } from './page.mjs';

/** The number of messages to the display so far (not the microphone, not what the phone keeps). */
const SENT = "(page) => page.calls('textContainerUpgrade').length + page.calls('rebuildPageContainer').length + page.calls('updateImageRawData').length";

// Nothing here may hang on how fast this computer is, or on the time of day. STILL waits until nothing more is on its way.
const STILL = `const still = async (page) => { for (let n = -1; n !== sent(page);) { n = sent(page); await page.wait(500); } };`;

test('glasses in the case: the clock of the first screen is not sent; out of the case it is there again', async () => {
  // The stand-in canvas has only a few shades, so two minutes can paint the same dots and then nothing is
  // sent: the clock is moved on a minute at a time, several times, not once.
  const r = await runPage({ paints: true, whileStarting: true, steps: `async (page) => {
    const sent = ${SENT}, Real = Date; let later = 0;   // a clock that can be moved on, before the page has taken it
    globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.now() + later])); } static now() { return Real.now() + later; } };
    ${STILL}
    const moves = async (minutes) => { const was = sent(page); for (let i = 0; i < minutes && sent(page) === was; i++) { later += 60e3; await page.wait(1100); } return sent(page) - was; };
    await page.until('the first screen', () => sent(page) > 1); await still(page);
    if (!await moves(8)) throw new Error('the clock of the first screen did not move at all');
    page.glassesAre({ isWearing: false, isInCase: true }); await still(page);
    const boxed = await moves(3);
    if (boxed) throw new Error('sent while in the case: ' + boxed);
    const was = sent(page); page.glassesAre({ isWearing: false, isInCase: false });
    if (sent(page) === was && !await moves(8)) throw new Error('the clock did not come back');
  }` });
  assert.deepEqual(r.errors, []);
});

test('glasses in the case: a timer that counts down is not sent; a touch or leaving the case brings it up to date', async () => {
  const r = await runPage({ tool: { kind: 'timer', do: 'start', seconds: 55, label: '', lang: 'en' }, steps: `async (page) => {
    const sent = ${SENT};
    ${STILL}
    await page.until('ready', () => sent(page) > 0); await askText('a timer'); await page.until('the timer', () => /Timer/.test(page.last()));
    let was = sent(page); await page.until('the timer counts', () => sent(page) > was);
    page.glassesAre({ isWearing: true, isInCase: true }); await page.wait(400); was = sent(page);   // what was on its way has gone
    await page.wait(2100);
    if (sent(page) !== was) throw new Error('sent while in the case: ' + (sent(page) - was));
    page.glassesAre({ isWearing: true, isInCase: false }); await page.until('the timer again', () => sent(page) > was);
    page.glassesAre({ isWearing: true, isInCase: true }); await page.wait(400); was = sent(page);
    await page.wait(1300); if (sent(page) !== was) throw new Error('sent while in the case again');
    page.swipeUp(); await page.until('a touch brings it', () => sent(page) > was);
  }` });
  assert.deepEqual(r.errors, []);
});
