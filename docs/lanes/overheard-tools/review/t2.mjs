import {overheard} from '/home/user/CanUEven/bridge/papers/overheard.mjs';import {open,tune,simple} from './lib.mjs';import captions from '/home/user/CanUEven/bridge/features/captions.mjs';
const T=open(tune.papers);
for(const v of ['do you all still even just ','take a thing ','so then we went on and the lease was there and how much ','Aa ','twenty ','哪天合同','然后我们就说那个合同'])for(const n of [600,1500,6000]){const q=('how much notice '+v.repeat(3000)).slice(0,n-1)+'?';const a=performance.now();overheard(T,q,{simple});const d=performance.now()-a;if(d>50)console.log(JSON.stringify(v),n,d.toFixed(0)+'ms')}
// blocking with a big library, second search (already opened)
const big=open(Array.from({length:20},(_,i)=>({name:`Paper ${i}.txt`,text:tune.papers.map(p=>p.text.replace(/notice/g,'notice'+(i%3?'':'s'))).join('\n')})));
for(const q of ['Do you remember how much notice we have to give on the office?','How long is the warranty?','你还记得押金是多少吗？']){const a=performance.now();overheard(big,q,{simple});console.log('20x55kB papers',q,(performance.now()-a).toFixed(0)+'ms')}
