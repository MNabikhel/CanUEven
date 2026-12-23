// Unfinished (speed-glasses). How many times the model is asked for one ordinary question (for the assistant of lane-assistant).
import { alone, standInModel, startBridge, sleep } from './rig.mjs';
await alone();
const seen = [];
const llm = await standInModel({ firstMs: (ask) => { seen.push(ask); return 0; }, wordMs: 0 });
const bridge = await startBridge({ llm: llm.url });
await sleep(4000);
const questions = ['What is the capital of France?', 'How do I boil an egg?', 'Why is the sky blue?', 'Tell me about the Roman empire', 'What should I cook tonight?', 'Give me a name for my cat', 'How long does it take to fly to Tokyo?', 'Can you explain what a black hole is?',
  'I need to order a pizza', 'How do I send an email to my boss?', 'What time does the sun set in summer?', 'Add up the pros and cons of a diesel car', 'Start a conversation about music', 'Remind me how vaccines work', 'What is a good book to read?', 'Is it better to run in the morning?', 'Who wrote Hamlet?', 'Translate good morning into French', 'Help me write a birthday message for mum', 'What does my dream about water mean?', 'Put my mind at ease about flying', 'Save me from boredom', 'Set out the rules of chess', 'Make sense of inflation for me', '法国的首都是什么？', '怎么煮鸡蛋？', '我想给妈妈写一段生日祝福'];
let extra = 0; const times = [];
for (const q of questions) {
  seen.length = 0; const t = performance.now();
  const r = await fetch(`${bridge.base}ask-text?stream=live&zone=UTC`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Tools': Buffer.from('{}').toString('base64') }, body: JSON.stringify({ text: q }) });
  const done = (await r.text()).trim().split('\n').at(-1); times.push(Math.round(performance.now() - t));
  if (seen.length !== 1) { extra++; console.log(seen.length, 'requests:', q, '|', done.slice(0, 120), JSON.stringify(seen.map((s) => String(s.messages[0].content).slice(0, 60)))); }
}
console.log('questions', questions.length, 'with other than one request', extra, 'ms', times.join(' '));
await bridge.stop(); llm.close();
