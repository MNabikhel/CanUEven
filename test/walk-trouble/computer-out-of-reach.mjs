// The computer sleeps or is out of reach, as the network shows it: packets dropped ("drop"), or, for new connections, "no route to host" ("host").
import { execFileSync } from 'node:child_process'; import { lab, sleep } from './kit.mjs';
const how = process.argv[2], g = await lab();
const P = String(g.line.port), rules = how === 'drop' ? [['-p', 'tcp', '--dport', P, '-j', 'DROP'], ['-p', 'tcp', '--sport', P, '-j', 'DROP']]
  : [['-p', 'tcp', '--dport', P, '--syn', '-j', 'REJECT', '--reject-with', 'icmp-host-unreachable'], ['-p', 'tcp', '--dport', P, '-j', 'DROP'], ['-p', 'tcp', '--sport', P, '-j', 'DROP']];
const on = () => rules.toReversed().forEach((r) => execFileSync('iptables', ['-I', 'INPUT', ...r])), off = () => rules.forEach((r) => { try { execFileSync('iptables', ['-D', 'INPUT', ...r], { stdio: 'ignore' }); } catch {} });
process.on('exit', off); for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => process.exit(1));
try {
  const ph = await g.phone(); await ph.scan(); await ph.until(/Local AI ready/, 8000);
  await ph.say('Why is the sky blue'); await ph.until(/stand-in model/); await sleep(2000);
  on(); g.log('the computer is out of reach'); await sleep(2500);
  await ph.type('How tall is a giraffe'); const ok = await ph.until(/No connection/, 88000); await ph.shot('then');
  g.log('phone page:', (await ph.page.evaluate(() => document.body.innerText)).replace(/\s*\n\s*/g, ' | ').slice(0, 700)); g.log('c-llm:', await ph.page.evaluate(() => document.getElementById('c-llm').textContent));
  off(); await ph.until(/Connected again|stand-in model to/, 12000);
} finally { off(); await g.close(); } process.exit(0);
