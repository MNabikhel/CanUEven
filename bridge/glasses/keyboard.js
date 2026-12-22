// For people who use the keyboard or a screen reader, on the phone page and on the computer.

/** A button that is switched off while its work is done loses the keyboard, and the next Tab
 *  starts at the top of the page. This gives it back when the button is switched on again,
 *  unless the person has gone somewhere else meanwhile. */
export function keepKeyboard() {
  let lost = null;
  new MutationObserver((changes) => {
    for (const { target } of changes) {
      if (target.disabled) { if (target === document.activeElement) lost = target; }
      else if (target === lost) {
        lost = null;
        if (document.activeElement === document.body || document.activeElement === target) target.focus({ preventScroll: true });
      }
    }
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['disabled'] });
}

/** Text that is mostly Chinese, so that it is read with a Chinese voice (as markChinese in app.html). */
export function mostlyChinese(text) {
  const han = (text.match(/[\u3400-\u9fff\uf900-\ufaff]/g) || []).length, latin = (text.match(/[A-Za-z]/g) || []).length;
  return han > latin && !/[\u3040-\u30ff\uac00-\ud7a3]/.test(text);
}
