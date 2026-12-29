// LM Studio is quit; a question is typed on the computer; LM Studio comes back.
// LM Studio is installed here (its command `lms` is in the made-up home folder), but CanUEven is not to start it itself.
import { lab, sleep } from './kit.mjs';
const g = await lab({ startLm: true, env: { START_LM_STUDIO: '0' } });
const says = async (pc, n) => { const t = (await pc.text()).replace(/\s*\n\s*/g, ' | '); g.log(n, t.slice(t.indexOf('中文') + 5, 900)); await pc.shot(n); };
const ask = async (pc, q, n) => { const b = pc.page.locator('textarea:visible, input[type=text]:visible').last(); g.log('placeholder', await b.getAttribute('placeholder')); await b.fill(q, { timeout: 4000 }); await b.press('Enter'); await sleep(3000); await says(pc, n); };
try {
  const pc = await g.computer(); await g.model.off(); await sleep(12000);
  await ask(pc, 'How tall is a giraffe?', 'while-quit');
  await g.model.on(); await sleep(14000); await says(pc, 'back');
} finally { await g.close(); } process.exit(0);
