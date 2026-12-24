// The first minutes of somebody new on the computer: what stands on the screen, and what does not any more.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('Home, a key pasted: one short line, since the screen before the company says the rest', () => {
  const js = read('panel.js');
  assert.match(js, /const said = \[cloudWarning\(SERVICES\[p\]\.company\)\[2\]\], warn = \$\('home-key-warn'\);/);
  assert.match(js, /"Don't use it for company or confidential information unless that is approved\."/);
});

test('a made-up calendar puts the address field away, like any calendar', () => {
  assert.match(read('panel/connect.js'), /has = all\.list\.some\(\(x\) => x\.kind === 'calendar' \|\| x\.kind === 'example'\);/);
});

test('once a company is chosen the chat asks the computer again at once, so LM Studio is not asked about', () => {
  const js = read('panel.js');
  assert.match(js, /cloudOk: true \}\);\n\s+forgetHomeKey\(\); note\('home-key-note', ''\);\n\s+chat\?\.screen\(\);/);
  assert.match(js, /if \(switching\) chat\?\.screen\(\);/);
});

test('on a narrow window Try it\'s display stands at the foot, beside the line one types in, and is brought into view', () => {
  assert.match(read('panel.html'), /#try:not\(\[hidden\]\) \{ display: flex; flex-direction: column; \}\n\s+#try-stage \{ display: contents; \}\n\s+#try #glasses \{ order: 1;/);
  assert.match(read('panel.js'), /if \(innerWidth <= 800\) \$\('lens'\)\.parentElement\.scrollIntoView\(\{ block: 'nearest' \}\); \},/);
});

test('Connectors with nothing connected yet says nothing about a leaked address, nor about what a company may read', () => {
  const js = read('panel/connect.js');
  assert.match(js, /leak\.hidden = !c\.leak \|\| !has;/);
  assert.match(js, /cloudRow\.hidden = !all\.cloud \|\| !all\.list\.length;/);
});
