// node docs/lanes/repair-keeping-tools/fuzz.mjs app,app : damaged kept data for included apps; crashes are listed at the end
const base=new URL('../../../bridge/test/', import.meta.url).href;
const { open } = await import(base+'fixtures/glassapp.mjs');
import fs from 'node:fs';
const ids = process.argv[2]?.split(',') ?? fs.readdirSync(new URL('../../../bridge/glassapps/included', import.meta.url));
const YEAR=365*864e5, at=new Date(2026,11,22,17);
const PLAY={
 'ready-together':[['chicken 75, potatoes 40, beans 8','tap','tap','tap','tap']],
 'focus-tree':[['','tap'],['','tap','w2','tap','down','up','tap','w1','tap'],['','tap','w26','tap','tap']],
 'meeting-pilot':[['budget hiring dates','tap','tap','w3','tap','down','down'],['budget hiring dates','tap','tap','w3','tap','tap','tap','tap']],
 'fair-talk':[['Anna, Ben and Carla','tap','tap','tap','w1','down','w1','down','w1'],['4','tap','tap','tap','w1','down','w200','tap']],
 'look-up':[['London','tap']],
 'spin-it':[['Anna, Ben, Carla','tap','down','tap','tap','tap','w1','down','tap','tap','w1','tap']],
 'three-cards':[['','tap','tap','tap','tap','tap','tap','up','tap'],['will it rain','down','tap','tap','tap','tap','tap']],
 'mind-reader':[['14 June 1988','down','tap','tap','tap']],
 'draw-this':[['','tap','tap','w1','tap','tap','w2','tap','tap'],['','down','tap','tap']],
};
const touches=['tap','down','tap','up','up','tap','w1','tap','down','down','tap','w30','tap'];
const doit=async(a,x)=>x[0]==='w'?a.wait(+x.slice(1)):a[x]();
const seen=new Map(); let cur=''; process.on('unhandledRejection',(e)=>{const k=cur+' LOOSE '+String(e.message).slice(0,90); if(!seen.has(k)) seen.set(k,[]); seen.get(k).push('?');});
async function tryIt(id,kept,when,what){
  const k=JSON.parse(JSON.stringify(kept)); const a=open(id,{kept:k,at:when,says:Array(9).fill('Anna 5, Ben 6 and Carla 7')}); let step='start'; cur=id;
  try{ await a.start(); for(const t of touches){step=t; await doit(a,t);} }
  catch(e){ const key=`${id} | ${step==='start'?'START':'later'} | ${String(e.message).split('\n')[0].slice(0,110)}`; if(!seen.has(key)) seen.set(key,[]); seen.get(key).push(what); }
}
const BAD=[null,0,-1,5,'','x',true,[],{},[null],[{}],['x'],{a:1},1e15];
function* damage(v,path=[]){ for(const b of BAD) yield [path,b]; if(v&&typeof v==='object') for(const k of Object.keys(v).slice(0,14)) { yield* damage(v[k],[...path,k]); } }
const put=(o,path,b)=>{ const c=structuredClone(o); if(!path.length) return b; let x=c; for(const k of path.slice(0,-1)) x=x[k]; if(b===undefined) delete x[path.at(-1)]; else x[path.at(-1)]=b; return c; };
let n=0;
for(const id of ids){ const keptAll={}; const sets=[];
  for(const [say,...steps] of PLAY[id]??[['Anna 5, Ben 6 and Carla 7','tap','tap','tap','down','tap']]){ const a=open(id,{says:Array(9).fill(say),at}); await a.start(); sets.push(structuredClone(a.kept)); for(const s of steps){ try{await doit(a,s);}catch(e){console.log(id,'PLAY',e.message);break;} sets.push(structuredClone(a.kept)); } }
  const uniq=[...new Map(sets.map(s=>[JSON.stringify(s).replace(/\d{6,}/g,'#'),s])).values()].slice(-6);
  for(const kept of uniq){ for(const d of [-YEAR*3,-864e5,-36e5,0,36e5,864e5,YEAR*3]) {n++;await tryIt(id,kept,new Date(+at+d),'time '+d/36e5);}
    for(const key of Object.keys(kept)) { for(const [p,b] of damage(kept[key])) {n++;await tryIt(id,{...kept,[key]:put(kept[key],p,b)},new Date(+at+36e5*0+120000),`${key}.${p.join('.')}=${JSON.stringify(b)}`); if(p.length) {n++;await tryIt(id,{...kept,[key]:put(kept[key],p,undefined)},new Date(+at+120000),`${key}.${p.join('.')} gone`);} } } }
}
console.log(n,'tries'); for(const [k,v] of seen) console.log(k,'\n     ',v.length,[...new Set(v)].slice(0,7).join('  '));
