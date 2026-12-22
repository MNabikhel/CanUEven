// where the heard forms of what is found typed get lost
import fs from 'node:fs';const B='/home/user/CanUEven/bridge/';
const {takeApart}=await import(B+'papers/find.mjs');const {overheard,coreOf}=await import(B+'papers/overheard.mjs');const {lastAsked}=await import(B+'features/captions.mjs');
import {simple} from './review/lib.mjs';
const {papers,asked}=JSON.parse(fs.readFileSync(B+'test/fixtures/overheard-tune.json'));
const heard={};for(const x of ['s','w'])try{for(const [k,v] of Object.entries(JSON.parse(fs.readFileSync(`speech/out/tune.${x}.json`))))(heard[k]??=[]).push(...v);}catch{}
const open=papers.map((p,i)=>takeApart({id:String(i),name:p.name,text:p.text},simple));
for(const a of asked.filter(a=>a.answer)){const f=[a.before,a.q,a.after].filter(Boolean).join(a.lang==='en'?' ':'');if(!overheard(open,lastAsked(f)||'',{simple}).length)continue;
 console.log(a.id,a.q);for(const h of heard[a.id]??[]){const w=lastAsked(h.text);const n=w?overheard(open,w,{simple}).length:0;console.log('  ',h.by[0],h.sound[0],n?'OK':w?'silent':'NO QUESTION',n?'':'| '+(w||h.text));}}
