import test from 'node:test';
import assert from 'node:assert/strict';
import { open, hears } from './fixtures/glassapp.mjs';

const at = new Date(2026, 11, 22, 14, 0);
/** What the app keeps after a sentence said in it: ['name/minutes', ...] and the leaving time as 'h:mm'. */
async function after(said, lang = 'zh') {
  const a = open('home-by', { lang, at }); await a.start(); await a.tap(); await a.say(said);                // the first tap on the sample day is its own
  const day = a.kept.day;
  return [...day.own.map((x) => `${x.name}/${x.min}${x.guess ? '?' : ''}`), day.leave === null ? 'unsaid' : `${Math.floor(day.leave / 60)}:${String(day.leave % 60).padStart(2, '0')}`];
}

test('one Chinese sentence fills the day, with commas or without, in either script', async () => {
  for (const [said, want] of [
    ['预算45分钟，邮件20分钟，六点下班', ['预算/45', '邮件/20', '18:00']],
    ['预算45分钟邮件20分钟六点下班', ['预算/45', '邮件/20', '18:00']],
    ['预算四十五分钟邮件二十分钟下班', ['预算/45', '邮件/20', 'unsaid']],
    ['预算半小时邮件一个半小时下午五点半走', ['预算/30', '邮件/90', '17:30']],
    ['預算四十五分鐘，郵件二十分鐘，六點下班', ['預算/45', '郵件/20', '18:00']],
    ['临时有事30分钟', ['临时有事/30', 'unsaid']],
    ['写报告六点下班', ['unsaid']],                    // something is left over, so the time is asked
    ['一小时十五分钟预算', ['预算/75', 'unsaid']],
    ['一个半小时的幻灯片', ['幻灯片/90', 'unsaid']],
    ['开会前准备要半小时还有邮件十分钟', ['开会前准备/30', '邮件/10', 'unsaid']],
    ['帮我加一个任务预算30分钟', ['预算/30', 'unsaid']],
    ['花30分钟回邮件', ['回邮件/30', 'unsaid']],
    ['30分钟的会议纪要', ['会议纪要/30', 'unsaid']],
    ['下班前回邮件20分钟', ['下班前回邮件/20', 'unsaid']],
    ['预算45分钟，邮件20分钟左右', ['预算/45', '邮件/20', 'unsaid']],
    ['我今天七点下班', ['19:00']],
  ]) assert.deepEqual(await after(said), want, said);
});

test('closed: a note or a question is answered, never with a home time', async () => {
  for (const [said, title] of [
    ['几点能下班', '几点能下班？'],
    ['我今天几点可以下班？', '几点能下班？'],
    ['预算要花45分钟', '已加上：预算，45分钟'],
    ['我需要20分钟回邮件', '已加上：邮件，20分钟'],
    ['临时有事三十分钟', '已加上：临时有事，30分钟'],
    ['我今天下午五点半走', '记下了：打算下午5:30走'],
  ]) {
    const r = await hears('home-by', said, { at });
    assert.ok(r?.mine, said);
    assert.equal(r.text.split('\n')[0], title, said);
  }
  for (const said of ['煮鸡蛋要10分钟', '我今天不想下班', '我几点走的']) assert.ok(!(await hears('home-by', said, { at }))?.mine, said);
});

test('traditional characters on the screen', async () => {
  const a = open('home-by', { lang: 'zh-Hant', at }); await a.start(); await a.tap(); await a.say('預算45分鐘，郵件20分鐘');
  await a.wait(1);
  assert.doesNotMatch(a.text, /[预邮钟时点会议项计划说轻还约数余话确来么几]/);
});
