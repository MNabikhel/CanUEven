import v8 from 'node:v8';import fs from 'node:fs';import {makePictures} from '/home/user/CanUEven/bridge/glasses/display.js';import {askedScene,askedParts} from '/home/user/CanUEven/bridge/glasses/scenes.js';
const ok={rebuildPageContainer:async()=>true,textContainerUpgrade:async()=>true,updateImageRawData:async()=>'success'};
globalThis.P=makePictures({bridge:()=>ok,page:()=>({textObject:[]})});
const m=(a,b)=>a+b; // the marker is only ever built at run time
await (async()=>{const key=['ZQX','PAPER','SENTENCE',process.pid].join('-');const s=askedScene({top:'● MIC ON',asked:'ZQX-QUESTION?',place:true,part:askedParts(key)[0],source:'x',keys:'Tap: back',words:['● MIC ON',key,'Tap: back']});for(const p of s.pictures)p.draw=()=>({w:p.w,h:p.h,light:new Uint8Array(p.w*p.h)});console.log('shown',await P.show(s));})();
P.gone();const mark=['ZQX','PAPER','SENTENCE',process.pid].join('-');await new Promise(r=>setTimeout(r,50));globalThis.gc?.();
const f=v8.writeHeapSnapshot('h.heapsnapshot');const j=JSON.parse(fs.readFileSync(f));console.log('strings still held after gone():',j.strings.filter(x=>x.includes(mark)).map(x=>x.slice(0,110)));fs.rmSync(f);
