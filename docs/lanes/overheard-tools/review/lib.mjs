import fs from 'node:fs'; import { createRequire } from 'node:module';
export const B='/home/user/CanUEven/bridge/';
const OpenCC = createRequire(B+'package.json')('opencc-js');
const convert = OpenCC.Converter({ from: 'tw', to: 'cn' }); export const simple = (t) => (/[\u3400-\u9fff]/.test(t) ? convert(t) : t);
import { takeApart } from '/home/user/CanUEven/bridge/papers/find.mjs';
import { overheard } from '/home/user/CanUEven/bridge/papers/overheard.mjs';
export const tune=JSON.parse(fs.readFileSync(B+'test/fixtures/overheard-tune.json'));
export const open=(ps)=>ps.map((p,i)=>takeApart({id:String(i),name:p.name,text:p.text},simple));
export const run=(papers,qs,label)=>{let hits=0;for(const q of qs){const r=overheard(papers,q,{simple});if(r.length){hits++;console.log(`[${label}] ${q}\n     -> ${r.map(x=>x.name+' p'+x.page+': '+x.key).join('\n     -> ')}`)}}console.log(`== ${label}: ${hits}/${qs.length} shown`)};
