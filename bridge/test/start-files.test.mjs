// The two start files people double-click. Neither can run here (no Windows, no Mac), so
// these checks read them as text and make sure the safeguards in them are still in place.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');

test('Windows: a Node.js that is still too old after a failed fetch stops the start before the app parts are downloaded', () => {
  const lines = read('windows-start.bat').split(/\r?\n/);
  const gates = lines.map((l, i) => [l.match(/^call node -e "([^"]+)" >nul 2>nul$/)?.[1], i]).filter(([g]) => g);
  const install = lines.findIndex((l) => /\bnpm install\b/.test(l));
  assert.ok(install > 0, 'the file still downloads the app parts');
  assert.ok(!lines.some((l) => /^call node --version\b/.test(l)), 'any Node.js at all is no longer enough to go on');
  assert.equal(gates.length, 2, 'the version is checked before and again after the fetch');
  assert.equal(gates[0][0], gates[1][0], 'both checks ask for the same version');
  const fetch = lines.findIndex((l) => /nodejs\.org\/dist/.test(l));
  assert.ok(gates[0][1] < fetch && fetch < gates[1][1] && gates[1][1] < install, 'the second check comes after the fetch and before the download of the app parts');
  assert.match(lines[gates[1][1] + 1], /^if errorlevel 1 \($/, 'a failed second check stops the start');

  // The check itself: run its expression against made-up Node.js versions.
  const passes = (version) => {
    let code;
    new Function('process', gates[0][0])({ versions: { node: version }, exit: (c) => { code = c; } });
    return code === 0;
  };
  for (const v of ['18.20.4', '20.16.0', '14.0.0']) assert.equal(passes(v), false, `${v} is too old`);
  for (const v of ['20.17.0', '20.18.1', '22.24.0', '24.0.0']) assert.equal(passes(v), true, `${v} is new enough`);
});
