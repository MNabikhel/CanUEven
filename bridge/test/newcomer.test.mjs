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

test('on a narrow window the sentences stand before the display in the page itself, so Tab goes the way one reads', () => {
  const html = read('panel.html'), js = read('panel.js');
  assert.doesNotMatch(html, /#try-stage \{ display: contents|#try #glasses \{ order:/, 'nothing is put elsewhere by CSS');
  assert.match(js, /if \(narrow\.matches\) stage\.append\(said, glasses\); else stage\.append\(glasses, said\);/);
  assert.match(js, /\$\('try-stage'\)\.prepend\(\$\('glasses'\)\);\n\s+placeTry\(\);/, 'a display that comes back from an app is put in its place too');
});

test('after an answer, or what went wrong, the whole of the display and its buttons is brought above the chat', () => {
  const js = read('panel.js');
  assert.match(js, /const seeTry = \(\) => \{ if \(innerWidth <= 800\) setTimeout\(\(\) => \{ if \(!\$\('try'\)\.hidden\) \$\('glasses'\)\.scrollIntoView\(\{ block: 'nearest' \}\); \}, 150\); \};/);
  assert.match(js, /busy = false; \$\('ask'\)\.setAttribute\('aria-disabled', 'false'\);\n\s+seeTry\(\);/, 'also when it failed: the note and Open Home');
  assert.match(js, /lens\(`Q: \$\{said\}\\n\\n\$\{text\}`\);\n\s+seeTry\(\); \},/);
});

test('Connectors with nothing connected yet says nothing about a leaked address, nor about what a company may read', () => {
  const js = read('panel/connect.js');
  assert.match(js, /leak\.hidden = !c\.leak \|\| !has;/);
  assert.match(js, /cloudRow\.hidden = !all\.cloud \|\| !all\.list\.length;/);
});
