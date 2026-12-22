// old and new hear(), taken as text from server.mjs (HEAD base and the working tree), on the same recordings
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const B=new URL('../../',import.meta.url).pathname;
const tf = await import(pathToFileURL(createRequire(B+'bridge/server.mjs').resolve('@huggingface/transformers')).href.replace('.cjs','.mjs'));
const { spoken } = await import(B+'test/measure/rig.mjs'); const { likeliest, whisperFeatures, pcmToFloat32 } = await import(B+'bridge/lib.mjs');
tf.env.cacheDir=process.env.MEASURE_MODELS; tf.env.allowRemoteModels=false;
const fn=(src,name)=>{const i=src.search(new RegExp(`^(async )?function ${name}\\(`,'m')); if(i<0) return ''; return src.slice(i,src.indexOf('\n}\n',i)+3);};
const make=(src)=>{const i=src.indexOf('    async hear(audio, {'); const h=src.slice(i,src.indexOf('\n    },\n',i)+7);
 return (asr)=>new Function('tf','asr','likeliest','whisperFeatures',`const NAMES_HELP=['en'],MOST_NAME_TOKENS=100;\n${fn(src,'withNames')}${fn(src,'languageGuess')}${fn(src,'readOnce')}\nreturn {${h}};`)(tf,asr,likeliest,whisperFeatures);};
const oldS=execFileSync('git',['-C',B,'show','4f31a8d:bridge/server.mjs'],{encoding:'utf8',maxBuffer:1<<28}), newS=fs.readFileSync(B+'bridge/server.mjs','utf8');
const a1=await tf.pipeline('automatic-speech-recognition','Xenova/whisper-base',{dtype:'q8'});
const older=make(oldS)(a1), newer=make(newS)(a1);
const part=process.argv[2];
const EN=['What time is it?','Set a timer for ten minutes.','What is the capital of France, and how many people live there?','Call Priya and tell Siobhan that the meeting moved to Thursday at half past three.','I would like to know which rivers run through the city, what the weather is like in spring, and what I should pack for a week. Is it easy to get around by train?'];
const LONG=EN.join(' ')+' And please say how much a good dinner costs near the station, for two people with one bottle of wine. Thank you very much for all of your help today.';
const ZH=['现在几点','法国的首都是哪里？','帮我设一个十分钟的计时器，然后告诉我明天的天气怎么样。','我想知道这个城市有哪些河流，春天的天气怎么样，一个星期的旅行应该带什么东西，坐火车方便吗？'];
const W=[{word:'Priya'},{word:'Siobhan'},{word:'杨幼萍'}];
const noisy=(p,k)=>{const o=Buffer.from(p);let s=7;for(let i=0;i<o.length;i+=2){s=(s*1103515245+12345)&0x7fffffff;o.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(o.readInt16LE(i)*k+(s/0x7fffffff-.5)*1600))),i);}return o;};
const cases=[];const add=(n,p,o)=>cases.push([n,p,o]);
if(part==='1'){for(const v of ['en-us','en-gb','en-us+f3'])for(const s of EN.slice(0,4))add(`${v} ${s.slice(0,20)}`,spoken(s,v),{languages:['en','zh']});}
if(part==='2'){for(const v of ['cmn','cmn+f2'])for(const s of ZH)add(`${v} ${s.slice(0,8)}`,spoken(s,v),{languages:['en','zh']});for(const s of ZH.slice(1,3))add(`zh only ${s.slice(0,8)}`,spoken(s,'cmn'),{languages:['zh']});}
if(part==='3'){for(const s of [EN[0],EN[3],EN[4]]){add(`names ${s.slice(0,12)}`,spoken(s),{languages:['en','zh'],words:W});add(`en only ${s.slice(0,12)}`,spoken(s),{languages:['en']});}add('names, zh',spoken(ZH[2],'cmn'),{languages:['en','zh'],words:W});}
if(part==='4'){const l=spoken(LONG);console.log('long s',l.length/32000);for(const sec of [12,20,28,29.95])add(`${sec} s`,Buffer.concat([l,Buffer.alloc(32000*30)]).subarray(0,Math.round(sec*16000)*2),{languages:['en','zh']});add('30.0',Buffer.concat([l,l,l]).subarray(0,960000),{languages:['en','zh']});add('30.9',Buffer.concat([l,l,l]).subarray(0,32000*30.9),{languages:['en','zh']});}
if(part==='5'){add('silence',Buffer.alloc(64000),{languages:['en','zh']});add('any language',spoken(EN[1]),{languages:[]});add('de/fr voice',spoken('Wie spät ist es in Berlin?','de'),{languages:['de','fr']});for(const s of EN.slice(1,3)){add('noisy '+s.slice(0,9),noisy(spoken(s),.5),{languages:['en','zh']});add('soft '+s.slice(0,9),noisy(spoken(s),.05),{languages:['en','zh']});}add('odd length',spoken(EN[1]).subarray(0,32000*1+862),{languages:['en','zh']});add('tiny',spoken(EN[0]).subarray(0,9600),{languages:['en','zh']});}
let bad=0;const to=[],tn=[];
await newer.hear(new Float32Array(16000),{languages:['en','zh']});
for(const [n,p,o] of cases){const x=pcmToFloat32(p);
 const f1=(await a1.processor(x)).input_features,f2=await whisperFeatures(a1.processor.feature_extractor,x); const same=Buffer.compare(Buffer.from(f1.data.buffer),Buffer.from(f2.data.buffer))===0&&f1.dims.join()===f2.dims.join();
 let q=performance.now();const r1=await older.hear(x,o);const m1=performance.now()-q;q=performance.now();const r2=await newer.hear(x,o);const m2=performance.now()-q;to.push(m1);tn.push(m2);
 const ok=JSON.stringify(r1)===JSON.stringify(r2)&&r1.ahead===r2.ahead&&same;if(!ok)bad++;
 console.log(ok?'same':'DIFFERENT',same,n,(x.length/16000).toFixed(1)+'s',Math.round(m1),'->',Math.round(m2),JSON.stringify(r2.text).slice(0,90),r2.language,ok?'':JSON.stringify(r1));}
console.log('part',part,'cases',cases.length,'different',bad);
