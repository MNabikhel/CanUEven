// A list on the glasses, CanUEven closed and opened ("restart") or not ("control"), the code scanned so many seconds later. Is the list still there?
import { lab, sleep } from './kit.mjs';
const [restart, wait] = [process.argv[2] === 'restart', Number(process.argv[3])];
const g = await lab();
try {
  const ph = await g.phone(); await ph.scan(); await ph.until(/Local AI ready/, 8000);
  await ph.type('shopping list with milk, eggs and bread'); await ph.until(/milk/i, 6000); await sleep(6000);
  if (restart) { await g.stop(); await sleep(2000); await g.start(); }
  for (let i = 0; i < wait; i++) await sleep(1000); g.log('BEFORE THE SCAN:', ph.screen().replaceAll('\n', ' | '));
  await ph.scan(); await sleep(5000); g.log('AFTER THE SCAN:', ph.screen().replaceAll('\n', ' | ')); await ph.shot('after');
} finally { await g.close(); } process.exit(0);
