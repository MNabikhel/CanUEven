// see.mjs : table of best candidate per typed tune question, sorted
import fs from 'node:fs';const B='/home/user/CanUEven/bridge/';
const { takeApart } = await import(B+'papers/find.mjs');const {overheard,coreOf}=await import(B+'papers/overheard.mjs');const { lastAsked } = await import(B+'features/captions.mjs');
const O=await import(B+'node_modules/opencc-js/dist/esm/full.js').catch(()=>import(B+'node_modules/opencc-js/dist/umd/full.js'));const conv=(O.Converter??O.default.Converter)({from:'tw',to:'cn'});const simple=(t)=>/[\u3400-\u9fff]/.test(t)?conv(t):t;
const {papers,asked}=JSON.parse(fs.readFileSync(`${B}test/fixtures/overheard-tune.json`));
const open=papers.map((p,i)=>takeApart({id:String(i),name:p.name,text:p.text},simple));const flat=(s)=>s.replace(/\s+/g,'');const rows=[];
for(const a of asked){const w=lastAsked([a.before,a.q,a.after].filter(Boolean).join(a.lang==='en'?' ':''));let t=null;const got=overheard(open,w,{simple,told:(x)=>{t=x;}});
 const good=(k)=>a.answer!==null&&[a.answer,a.also].flat().filter(Boolean).some((x)=>flat(k).includes(flat(x))||flat(x).includes(flat(k)));
 const b=t?.sized[0],r=b&&t.sized.find(p=>p!==b&&p.id===b.id);rows.push({id:a.id,ok:a.answer===null?'NEG':!b?'none':good(b.key)?'right':t.sized.some(x=>good(x.key))?'lower':'miss',shown:got.length,has:b?.has??0,own:b?.own??0,ahead:b&&r?(b.total-r.total):9,kind:t?.kind,w:t?t.wants:'GATED '+w,why:a.why??'',key:b?.key??'',un:b?b.why.words.filter(x=>Math.max(x.own,x.head)<.5).map(x=>x.word+(x.df?'':'*')).join(','):''});}
rows.sort((a,b)=>b.has-a.has);const only=process.argv[2];
for(const r of rows)if(!only||r.ok.match(only))console.log(`${r.shown?'##':'  '} ${r.ok} ${r.id} has ${r.has.toFixed(2)} own ${r.own.toFixed(2)} +${r.ahead.toFixed(2)} ${r.kind?'K':'-'} | ${r.w.slice(0,90)} | -[${r.un}] ${r.why.slice(0,1)} => ${r.key.replace(/\n/g,' / ').slice(0,110)}`);
