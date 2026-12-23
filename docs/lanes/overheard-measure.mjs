// node docs/lanes/overheard-measure.mjs <set.json> [whisper|sensevoice]: what the check shows for a question set, with a model
// served at 127.0.0.1:18999 (OpenAI-style). For a Qwen3 model add " /no_think" to the question and cut the think block out.
import fs from 'node:fs';
const B=new URL('../../bridge/',import.meta.url).href;
const { takeApart } = await import(B+'papers/find.mjs'); const { overheard } = await import(B+'papers/overheard.mjs'); const { lastAsked } = await import(B+'features/captions.mjs'); const { confirmed } = await import(B+'papers/confirm.mjs');
const conv=(await import(B+'node_modules/opencc-js/dist/umd/full.js')).default.Converter({from:'tw',to:'cn'});
const set=JSON.parse(fs.readFileSync(process.argv[2])); const by=process.argv[3];
const heard=by?JSON.parse(fs.readFileSync(process.argv[2].replace(/\.json$/,'-heard.json'))):null;
const open=set.papers.map((p,i)=>takeApart({id:String(i),name:p.name,text:p.text},conv));
let calls=0;
const write=async({system,want,unless})=>{calls++;const r=await fetch('http://127.0.0.1:18999/v1/chat/completions',{method:'POST',signal:unless,headers:{'content-type':'application/json'},body:JSON.stringify({temperature:0,max_tokens:4,messages:[{role:'system',content:system},{role:'user',content:want}]})});return (await r.json()).choices[0].message.content;};
const flat=(s)=>s.replace(/\s+/g,''), tally={}, wrongs=[];
for(const a of set.asked){
  const typed=[a.before,a.q,a.after].filter(Boolean).join(a.lang==='en'?' ':'');
  const texts=by?(heard[a.id]??[]).filter(f=>f.by===by).map(f=>[f.sound,f.text]):[['typed',typed]];
  for(const [sound,text] of texts){
    const q=lastAsked(text); const near=q?overheard(open,q,{simple:conv,loose:true}):[];
    const got=await confirmed(write,q,near,30000);
    const wanted=[a.answer,a.also].flat().filter(Boolean), good=(k)=>wanted.some(x=>flat(k).includes(flat(x))||flat(x).includes(flat(k)));
    const k=a.answer===null?(got.length?'none WRONG':'none ok'):!got.length?'silent':good(got[0].key)?'right':'wrong';
    (tally[sound]??={right:0,wrong:0,silent:0,'none ok':0,'none WRONG':0})[k]++;
    if(got[1]){ tally.second??={right:0,wrong:0}; tally.second[good(got[1].key)?'right':'wrong']++; if(!good(got[1].key)) wrongs.push('SECOND '+a.id+' '+q+' -> '+got[1].key.slice(0,200)); }
    if(k.includes('wrong')||k.includes('WRONG')) wrongs.push(`${a.id} ${q} -> ${got[0].key.slice(0,200)}`);
  }
}
console.log(JSON.stringify(tally), 'calls', calls); for(const w of wrongs) console.log('  ',w);
