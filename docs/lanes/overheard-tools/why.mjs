// for each silent answerable typed question: what stops the right sentence
import fs from 'node:fs';const B='/home/user/CanUEven/bridge/';
const {takeApart}=await import(B+'papers/find.mjs');const {overheard}=await import(B+'papers/overheard.mjs');import {simple} from './review/lib.mjs';
const {papers,asked}=JSON.parse(fs.readFileSync(B+'test/fixtures/overheard-tune.json'));const open=papers.map((p,i)=>takeApart({id:String(i),name:p.name,text:p.text},simple));
const flat=s=>s.replace(/\s+/g,'');const c={};
for(const a of asked.filter(a=>a.answer)){let t=null;if(overheard(open,a.q,{simple,told:x=>t??=x}).length)continue;
 let why;if(!t)why='gate/kind';else{const i=t.sized.findIndex(p=>[a.answer,a.also].flat().filter(Boolean).some(x=>flat(p.key).includes(flat(x))||flat(x).includes(flat(p.key))));
 if(i<0)why='not found';else if(i>0)why='rank '+(i+1);else{const p=t.sized[0];why='best: '+[!p.whole&&'whole('+p.why.words.filter(w=>w.weight>=1&&Math.max(w.own,w.head,w.name)<.5).map(w=>w.word)+')',!p.about&&'about',p.other&&'other',`has ${p.has.toFixed(2)} own ${p.own.toFixed(2)} tell ${p.telling.length}`].filter(Boolean).join(' ');}}
 (c[why.split(/[:(]/)[0].slice(0,9)]??=[]).push(1);console.log(a.id,why,'|',t?.core??a.q,'|',a.answer.slice(0,110));}
console.log(Object.entries(c).map(([k,v])=>k+' '+v.length));
