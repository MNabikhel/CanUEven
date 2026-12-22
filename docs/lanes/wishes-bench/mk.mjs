import fs from 'node:fs'; import {execFileSync} from 'node:child_process';
const [name, bridge, ...ids]=process.argv.slice(2); fs.mkdirSync(name,{recursive:true});
const all=fs.readFileSync(process.env.WISHES??'wishes.txt','utf8').trim().split('\n').map(l=>{const [id,s,say,x]=l.split('|');return{id,say,sample:s==='s',lang:/[\u4e00-\u9fff]/.test(say)?'zh':'en',imp:x==='imp'}}).filter(w=>!ids.length||ids.includes(w.id));
fs.writeFileSync(`${name}/round.json`,JSON.stringify({bridge,small:!!process.env.SMALL,wishes:all},null,1));
for(const w of all) console.log(w.id, execFileSync('node',['run.mjs',name,w.id]).toString().trim().slice(0,60));
