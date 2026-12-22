import {open,tune,run,simple} from './lib.mjs'; import {NEW} from './papers.mjs'; import assert from 'node:assert';
import {find as nf,takeApart as nt,lookFor} from '/home/user/CanUEven/bridge/papers/find.mjs'; import {find as of,takeApart as ot} from './base/papers/find.mjs';
import {overheard,coreOf} from '/home/user/CanUEven/bridge/papers/overheard.mjs';
const all=[...tune.papers,...NEW];const mk=t=>all.map((p,i)=>t({id:String(i),name:p.name,text:p.text},simple));const O=mk(ot),N=mk(nt);
let n=0;for(const {q} of tune.asked)for(const other of [[],['guarantee','deposit','押金']]){assert.deepEqual(nf(N,q,{simple,other}),of(O,q,{simple,other}));n++}
console.log('find same',n);
const T=open(tune.papers);let ok=0,wrong=0,miss=0,fp=0,nul=0;const b=s=>s.replace(/\s+/g,'');
for(const a of tune.asked){const r=overheard(T,a.q,{simple});if(a.answer){if(!r.length)miss++;else if(r.some(x=>b(x.key).includes(b(a.answer))))ok++;else {wrong++;console.log('W',a.q,'->',r[0].key)}}else{nul++;if(r.length){fp++;console.log('F',a.q,'->',r[0].key)}}}
console.log({ok,wrong,miss,nul,fp});
// may
const p=open([{name:'Rules.txt',text:'Visitors\nVisitors may leave their coats at the reception.\nThe garage\nCustomers may use the garage at the back.'}]);
for(const q of ['When do visitors leave the reception?','When does the garage open for customers?','What date do customers use the garage?'])console.log(q,overheard(p,q).map(x=>x.key));
