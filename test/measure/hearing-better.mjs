import { createRequire } from 'node:module';
const B=new URL('../../',import.meta.url).pathname;
const ort=createRequire(B+'bridge/server.mjs')('onnxruntime-node');
const { openModel, fbank, whereToCut } = await import(B+'bridge/speech.mjs');
const { spoken } = await import(B+'test/measure/rig.mjs');
const f32=(b)=>Float32Array.from({length:b.length>>1},(_,i)=>b.readInt16LE(i*2)/32768);
const T='What is the capital of France, and how many people live there? '; const L=T+'I would also like to know which rivers run through the city. Then tell me about the weather in spring, and what I should pack for a week. Is it easy to get around by train? And please say how much a good dinner costs near the station, for two people with one bottle of wine. Thank you very much.';
const long=f32(spoken(L)); console.log('long',long.length/16000);
for (const opt of [undefined,{intraOpNumThreads:2},{intraOpNumThreads:3}]) {
 const M=await openModel(process.env.MEASURE_MODELS+'/sensevoice-small',{Tensor:ort.Tensor,InferenceSession:{create:async f=>{const s=await ort.InferenceSession.create(f,opt);return{run:async x=>{const q=performance.now();const o=await s.run(x);run+=performance.now()-q;n++;return o;}}}}}); var run=0,n=0;
 await M.hear(new Float32Array(16000));
 for(const sec of [1,2,4.3,8,12,20,long.length/16000]){const a=long.subarray(0,sec*16000);const tot=[],r=[];let fb=0,o;for(let i=0;i<4;i++){run=0;n=0;const q=performance.now();o=await M.hear(a,{languages:['en','zh']});tot.push(Math.round(performance.now()-q));r.push(Math.round(run));}
 const q=performance.now();fbank(a);fb=performance.now()-q; console.log(JSON.stringify(opt)??'default',sec.toFixed(1),'total',tot.join(),'model',r.join(),'runs',n,'fbank',Math.round(fb)); if(!opt&&sec>19)console.log(o.text);}
}
