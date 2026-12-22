import fs from 'node:fs';const B='/home/user/CanUEven/bridge/';
const { takeApart,find } = await import(B+'papers/find.mjs');const {coreOf}=await import(B+'papers/overheard.mjs');const { lastAsked } = await import(B+'features/captions.mjs');
const O=await import(B+'node_modules/opencc-js/dist/esm/full.js').catch(()=>import(B+'node_modules/opencc-js/dist/umd/full.js'));const conv=(O.Converter??O.default.Converter)({from:'tw',to:'cn'});const simple=(t)=>/[\u3400-\u9fff]/.test(t)?conv(t):t;
const {papers,asked}=JSON.parse(fs.readFileSync(`${B}test/fixtures/overheard-tune.json`));
const open=papers.map((p,i)=>takeApart({id:String(i),name:p.name,text:p.text},simple));const flat=(s)=>s.replace(/\s+/g,'');
console.log(papers.map(p=>p.name+' '+p.text.length));
let gate=0,neg=0,negn=0;const r={};
for(const a of asked){const w=lastAsked([a.before,a.q,a.after].filter(Boolean).join(a.lang==='en'?' ':''));const core=coreOf(w,simple);
 if(a.answer===null){negn++;if(!core)neg++;continue;}
 if(!core){gate++;console.log('GATED',w);continue;}
 const got=find(open,core,{simple,why:true,enough:0.12,most:10});const at=got.findIndex(g=>[a.answer,a.also].flat().filter(Boolean).some(x=>flat(g.key).includes(flat(x))||flat(x).includes(flat(g.key))));
 const k=at<0?'none':at===0?'top':at<3?'2-3':'4-10';(r[a.lang]??={})[k]=(r[a.lang][k]??0)+1;}
console.log('gated answerable',gate,'gated unanswerable',neg,'of',negn,r);
