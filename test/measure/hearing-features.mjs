// Are the numbers whisperFeatures works out the same as the library's own? Prints how many differ, and by how much.
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const B = new URL('../../', import.meta.url).href;
const tf = await import(pathToFileURL(createRequire(B+'bridge/server.mjs').resolve('@huggingface/transformers')).href.replace('.cjs','.mjs'));
const { spoken } = await import(B+'test/measure/rig.mjs'); const { whisperFeatures, pcmToFloat32 } = await import(B+'bridge/lib.mjs');
const e=new tf.WhisperFeatureExtractor({feature_size:80,sampling_rate:16000,hop_length:160,chunk_length:30,n_fft:400,n_samples:480000,nb_max_frames:3000});
const all=pcmToFloat32(spoken('What is the capital of France, and how many people live there, and what then?'));
for(const n of [1000,9600,14000,16000,30000,32000,33000,36000,40000,50000,60000]){const x=all.subarray(0,n);const a=(await e(x)).input_features.data;const f=await whisperFeatures(e,x);const b=f.data;let d=[],m=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i]){d.push(`${Math.floor(i/3000)}:${i%3000}`);m=Math.max(m,Math.abs(a[i]-b[i]));}
console.log(n,n/160,d.length,m,d.slice(0,6).join(' '),f.dims.join());}
