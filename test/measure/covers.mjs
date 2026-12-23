// How often does each included app's picture change when it is opened and left alone for an hour?
// A moved clock and the check's stand-in for the box (bridge/test/fixtures/glassapp.mjs): no speed in it.
// A change here is a picture the runner would send; it sends at most one a second.
// node test/measure/covers.mjs [app-folder ...]
import fs from 'node:fs';
import { open, INCLUDED } from '../../bridge/test/fixtures/glassapp.mjs';

const ids = process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync(INCLUDED);
const rows = [];
for (const id of ids) {
  const a = open(id); await a.start();
  const key = () => JSON.stringify([a.screen.shapes, a.screen.text]);
  let last = key(), first = 0, later = 0, at = 0;
  for (let s = 1; s <= 3600; s++) { await a.many('tick', 1); const k = key(); if (k !== last) { last = k; at = s; if (s <= 30) first++; else later++; } }
  rows.push({ id, 'changes 0-30 s': first, 'changes 30 s-1 h': later, 'last change at s': at });
}
console.table(rows.sort((a, b) => b['changes 30 s-1 h'] - a['changes 30 s-1 h']));
