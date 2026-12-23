// A button of the chat says the name its control has on the screen, never a word it is found by.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAP } from '../chat/map.mjs';
import { NAMES } from '../chat/names.mjs';

const text = (dir, wanted) => fs.readdirSync(new URL(`../${dir}`, import.meta.url)).filter(wanted).map((f) => fs.readFileSync(new URL(`../${dir}${f}`, import.meta.url), 'utf8')).join('\n');
const screens = (text('', (f) => f === 'panel.html' || f === 'panel.js') + text('panel/', (f) => f.endsWith('.js') && !f.startsWith('chat')) + text('glasses/', (f) => f.endsWith('.js')) + text('features/', (f) => f.endsWith('.mjs')))
  .replace(/&#39;|&apos;|\\'|’/g, "'").replace(/&amp;/g, '&');

test('every control of the map has a name, in both languages, that stands on a screen', () => {
  assert.deepEqual(MAP.map((e) => e.place).filter((p) => p && !NAMES[p]), []);
  assert.deepEqual(Object.values(NAMES).flat().map((n) => n.replace(/’/g, "'")).filter((n) => !screens.includes(n)), []);
});
