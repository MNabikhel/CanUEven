// The map for the people and programs that work on CanUEven (.claude/skills/where) names no file and no function that is gone.
// That what it says about them is right, no check can tell: whoever moves a rule to another file changes its line there.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const bridge = new URL('../', import.meta.url);
const map = fs.readFileSync(new URL('../.claude/skills/where/SKILL.md', bridge), 'utf8').replaceAll('\r\n', '\n').replace(/^---\n[^]*?\n---\n/, '');
const ROUTES = ['ask-audio', 'ask-text', 'ask-again'];                      // addresses, not names in the code

test('every file and every name on the map is there', () => {
  const gone = []; let files = 0, names = 0;
  for (const line of map.split('\n')) {
    const marked = [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1].replace(/^bridge\//, '')), isFile = (x) => /^[\w./*-]+\.(?:mjs|js|html)$/.test(x);
    const texts = [];
    for (const x of marked.filter(isFile)) {
      files++;
      const folder = new URL(x.slice(0, x.lastIndexOf('/') + 1), bridge), name = new RegExp(`^${x.slice(x.lastIndexOf('/') + 1).replaceAll('.', '\\.').replace('*', '.*')}$`);
      if (!fs.existsSync(folder) || !fs.readdirSync(folder).some((n) => name.test(n))) gone.push(x);
      else if (!x.includes('*')) texts.push(fs.readFileSync(new URL(x, bridge), 'utf8'));
    }
    // a name has to be made or brought in by a file of its own line: the word alone also stands in comments
    for (const x of marked.filter((m) => /^[A-Za-z]\w+$/.test(m))) {
      names++;
      if (!texts.some((t) => new RegExp(`(?:function\\*?|const|let|class) ${x}\\b|^import \\{[^}]*\\b${x}\\b`, 'm').test(t))) gone.push(`${x} (${line.slice(0, 60)})`);
    }
    for (const x of marked.filter((m) => ROUTES.includes(m))) if (!texts.some((t) => t.includes(x))) gone.push(x);
  }
  assert.deepEqual(gone, [], 'on the map in .claude/skills/where/SKILL.md, but not in the code: correct the map');
  assert.ok(files > 60 && names > 25, `only ${files} files and ${names} names were found on the map`);
});
