// node eval.mjs tune|held [-v kind] : how overheard() does on a set, as typed and as heard
import fs from 'node:fs';
const B='/home/user/CanUEven/bridge/';
const { takeApart } = await import(B+'papers/find.mjs'); const { overheard } = await import(B+'papers/overheard.mjs'); const { lastAsked } = await import(B+'features/captions.mjs');
const OpenCC = await import(B+'node_modules/opencc-js/dist/esm/full.js').catch(()=>import(B+'node_modules/opencc-js/dist/umd/full.js'));
const conv=(OpenCC.Converter??OpenCC.default.Converter)({from:'tw',to:'cn'}); const simple=(t)=>/[\u3400-\u9fff]/.test(t)?conv(t):t;
const set=process.argv[2], v=process.argv.includes('-v');
const {papers,asked}=JSON.parse(fs.readFileSync(`${B}test/fixtures/overheard-${set}.json`)); let heard={}; try{heard=JSON.parse(fs.readFileSync(`${B}test/fixtures/overheard-${set}-heard.json`));}catch{}
if(!Object.keys(heard).length)for(const x of ["s","w"])try{for(const [k,v] of Object.entries(JSON.parse(fs.readFileSync(`speech/out/${set}.${x}.json`))))(heard[k]??=[]).push(...v);}catch{}
const open=papers.map((p,i)=>takeApart({id:String(i),name:p.name,text:p.text},simple));
const flat=(s)=>s.replace(/\s+/g,'');
const tally={}, add=(g,k)=>{(tally[g]??={right:0,wrong:0,silent:0,'none ok':0,'none WRONG':0,'2nd wrong':0})[k]++;};
for(const a of asked){
  const all=[{by:'typed',sound:'',text:[a.before,a.q,a.after].filter(Boolean).join(a.lang==='en'?' ':'')},...(heard[a.id]??[])];
  for(const f of all){
    const words=lastAsked(f.text), got=words?overheard(open,words,{simple}):[], g=`${f.by} ${f.sound}`.trim();
    const good=(k)=>a.answer!==null&&[a.answer,a.also].flat().filter(Boolean).some((x)=>flat(k).includes(flat(x))||flat(x).includes(flat(k)));
    const k=a.answer===null?(got.length?'none WRONG':'none ok'):!got.length?'silent':good(got[0].key)?'right':'wrong';
    for (const x of [g, `${g} / ${a.lang}`]) add(x,k); if(got[1]&&!good(got[1].key)&&a.answer!==null) add(g,'2nd wrong');
    if(v&&k!=='right'&&k!=='none ok'&&(!process.argv[4]||g.startsWith(process.argv[4]))) console.log(`${k.toUpperCase()} ${a.id} ${a.why??''}\n   ${g}: ${words||`(no question in: ${f.text})`}\n   ${got[0]?`-> ${got[0].key.slice(0,200)}`:`   wanted: ${a.answer?.slice(0,160)}`}`);
  }
}
console.table(tally);
