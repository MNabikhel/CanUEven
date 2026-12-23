// What the wearer is warned about (features/desk-facts.mjs): the same number or time in other words is no invention,
// and another number or time is one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { invented } from '../features/desk-facts.mjs';

/** [said, a faithful draft] */
const faithful = [
  ['come on the third', 'Come on the 3rd.'], ['come on the 3rd', 'Come on the third.'], ['the twenty-third', 'The 23rd.'], ['March 23rd', 'the twenty third of March'],
  ['the thirty first', 'the 31st'], ['三号见', 'See you on the 3rd'], ['the second of May', '5月2日'], ['my third visit', '我第三次来'],
  ['quarter to eight', 'At 7:45.'], ['quarter to eight', '7:45 pm'], ['quarter to eight', '19:45'], ['at 7:45', 'quarter to eight'], ['at 19:45', 'a quarter to 8'],
  ['quarter past nine', '9:15'], ['half past nine', 'half nine'], ['half nine', '9:30'], ['ten to eight', '7:50'], ['twenty past seven', '7:20'],
  ['seven forty-five', '7:45'], ['seven thirty', 'half past seven'], ['7 pm', '19:00'], ['eight o\'clock', '8:00'], ['at eight', '8 p.m.'], ['7.45pm', '19:45'],
  ['meet at noon', 'Meet at 12:00.'], ['meet at noon', 'Meet at 12 pm.'], ['meet at 12:00', 'Meet at noon.'], ['until midnight', 'until 00:00'], ['until midnight', 'until 12:00'], ['中午见', 'See you at noon'], ['noon', '中午12点'],
  ['a dozen eggs', '12 eggs'], ['12 eggs', 'a dozen eggs'], ['half a dozen', '6'], ['two dozen', '24'],
  ['half an hour', '30 minutes'], ['30 minutes', 'half an hour'], ['a quarter of an hour', '15 minutes'], ['a couple of days', '2 days'], ['a week', '1 week'], ['one week', 'a week'], ['an hour', '1 hour'],
  ['three thousand', '3000'], ['3,000', 'three thousand'], ['thirty thousand', '30,000'], ['three hundred and fifty', '350'], ['a hundred', '100'], ['5k', '5,000'], ['2 million', '2,000,000'],
  ['三千', '3000'], ['三万', '30000'], ['三万', '30,000'], ['30000', '三万块'], ['3万', 'thirty thousand'], ['三百五十', '350'], ['三百五', '350'], ['两万五', '25000'], ['一百零五', '105'], ['350', '三百五十元'],
  ['半个小时', '30分钟'], ['30分钟', '半小时'], ['半个小时', 'half an hour'], ['一刻钟', '15 minutes'], ['15分钟', '一刻钟'], ['一个星期', '1 week'],
  ['差一刻八点', '7:45'], ['七点三刻', 'quarter to eight'], ['7:45', '七点四十五分'], ['八点半', '8:30'], ['晚上八点', '20:00'], ['下午三点二十', '3:20 pm'], ['中午', '12:00'],
  ['yes', '好的，下午三点一起'.replace('下午三点', '')], ['yes', '千万别忘了，万一有事，十分感谢，一下就好'], ['yes', 'Thanks a million, one of us will. Wait a second. First, the couple agreed.'], ['三点', '下午三点一起吃饭'],
  ['from five to eight people', '5 to 8 people'],
];
/** [said, draft, what is named] */
const added = [
  ['yes', 'Come on the 3rd.', ['3rd']], ['yes', 'Come on the third.', ['third']], ['the third', 'the 4th', ['4th']], ['the twenty-third', 'the twenty-fourth', ['twenty-fourth']],
  ['quarter to eight', '8:45', ['8:45']], ['quarter to eight', '7:15', ['7:15']], ['at eight', 'quarter to eight', ['quarter to eight']], ['at eight', '8:30', ['8:30']], ['7 pm', '7:00 am', ['7:00 am']],
  ['yes', 'Meet at noon.', ['noon']], ['noon', 'midnight', ['midnight']], ['yes', 'half past six', ['half past six']], ['yes', 'at 3pm', ['3pm']],
  ['yes', 'a dozen', ['a dozen']], ['a dozen', '20', ['20']], ['yes', 'Give me half an hour.', ['half an hour']], ['half an hour', '20 minutes', ['20']],
  ['yes', 'three thousand', ['three thousand']], ['three thousand', '30000', ['30000']], ['thirty thousand', 'three thousand', ['three thousand']], ['yes', 'a hundred dollars', ['a hundred']], ['3 people', '15 people', ['15']],
  ['yes', '给你三千', ['三千']], ['三千', '三万', ['三万']], ['三万', '3000', ['3000']], ['三百五十', '305', ['305']], ['yes', '我们五个人', ['五']], ['yes', '半个小时后到', ['半个小时']],
  ['yes', '等一刻钟', ['一刻钟']], ['八点', '八点半', ['八点半']], ['yes', '晚上8点见', ['8点']], ['差一刻八点', '8:15', ['8:15']], ['yes', '三号见', ['三号']],
];

test('the same fact in other words is not warned about', () => {
  assert.deepEqual(faithful.map(([said, draft]) => [said, draft, invented(said, draft)]).filter((x) => x[2].length), []);
});

test('a number or a time nobody said is named', () => {
  assert.deepEqual(added.map(([said, draft]) => [said, draft, invented(said, draft)]), added);
});
