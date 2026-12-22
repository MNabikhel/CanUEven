import fs from 'node:fs';const B='/home/user/CanUEven/bridge/';const set=process.argv[2];
const { takeApart } = await import(B+'papers/find.mjs');const {overheard}=await import(B+'papers/overheard.mjs');const { lastAsked } = await import(B+'features/captions.mjs');
const O=await import(B+'node_modules/opencc-js/dist/esm/full.js').catch(()=>import(B+'node_modules/opencc-js/dist/umd/full.js'));const conv=(O.Converter??O.default.Converter)({from:'tw',to:'cn'});const simple=(t)=>/[\u3400-\u9fff]/.test(t)?conv(t):t;
const {papers,asked}=JSON.parse(fs.readFileSync(`${B}test/fixtures/overheard-${set}.json`));let heard={};try{heard=JSON.parse(fs.readFileSync(`${B}test/fixtures/overheard-${set}-heard.json`));}catch{}
const open=papers.map((p,i)=>takeApart({id:String(i),name:p.name,text:p.text},simple));const flat=(s)=>s.replace(/\s+/g,'');let n=0,bad=0;
for(const a of asked.filter(a=>a.answer)){const has=(p)=>[a.answer,a.also].flat().filter(Boolean).some(x=>flat(p.text).includes(flat(x)));const rest=open.filter((_,i)=>!has(papers[i])&&!(/lease/i.test(papers[i].name)&&/lease/i.test(a.paper)));
 for(const t of [[a.before,a.q,a.after].filter(Boolean).join(a.lang==='en'?' ':''),...(heard[a.id]??[]).map(h=>h.text)]){const w=lastAsked(t);const g=w?overheard(rest,w,{simple}):[];n++;if(g.length){bad++;if(process.argv[3])console.log(a.id,w,'\n   =>',g[0].name,g[0].key.slice(0,200));}}}
console.log('without the paper:',n,'asked,',bad,'shown');
