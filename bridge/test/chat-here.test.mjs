// Every reply that sends the reader to "the computer" reads right in the chat of that computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { here } from '../chat/here.mjs';

const AWAY = /on the computer|open CanUEven(?! on your phone)|在电脑上打开|请在电脑上/i;
const dir = (d) => fs.readdirSync(new URL(`../${d}/`, import.meta.url)).filter((f) => f.endsWith('.mjs')).map((f) => `${d}/${f}`);

test('no reply tells the person at this computer to go to the computer', () => {
  let seen = 0;
  for (const file of [...dir('features'), ...dir('assistant'), ...dir('connectors'), 'server.mjs']) {
    for (const line of fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').split('\n')) {
      if (/^\s*(?:\/\/|\/\*|\*)/.test(line)) continue;
      // the quoted texts of the line, not its comment
      for (const [, , said] of line.matchAll(/(['"`])((?:\\.|(?!\1).)*)\1/g)) {
        if (!AWAY.test(said)) continue;
        seen += 1;
        assert.doesNotMatch(here(said).text, AWAY, `${file}: ${said}`);
      }
    }
  }
  assert.ok(seen > 30, `only ${seen} found`);
});

test('the screen that is named is offered', () => {
  assert.deepEqual(here('That is done on the computer: open CanUEven, then Connectors.'), { text: 'That is done under Connectors.', place: 'connect.add' });
  assert.equal(here('No to-do list is connected yet.\n\nOn the computer, open CanUEven, go to Connectors and add one.').place, 'connect.add');
  assert.equal(here('请在电脑上打开“我的内容”并开启。').text, '请打开“我的内容”并开启。');
  // in traditional characters too, with the quotation marks of either
  assert.deepEqual(here('沒有設定：而筆記功能沒有打開。請在電腦上打開「我的內容」裡的「記事」並開啟，然後再說一遍。'), { text: '沒有設定：而筆記功能沒有打開。請打開「我的內容」裡的「記事」並開啟，然後再說一遍。', place: 'things.notes' });
  assert.deepEqual(here('請在電腦上打開 CanUEven，進入“連接”。'), { text: '請打開“連接”。', place: 'connect.add' });
  assert.deepEqual(here('Four.'), { text: 'Four.' });
});
