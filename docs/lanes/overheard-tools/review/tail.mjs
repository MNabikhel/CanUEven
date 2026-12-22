const p=(...a)=>console.log(...a);const tick=settle;
{ // A: sentence arrives late, just before the two minutes
 let open; const g=await tapped({words:Q,after:'',places:[],late:true},{more:{'captions-places':()=>new Promise(r=>{open=r;})}});
 await g.hear(85000,ROOM); open({places:[LEASE]}); await tick(); const has=/six months/.test(flat(g)); let s=0; while(/six months/.test(flat(g))&&s<200){await g.hear(1000,ROOM);s++;} p('A late sentence shown',has,'stays seconds',s); }
{ // B: later question replaces while late pending
 let opens=[],n=0; const g=setUp({answer:{'captions-asked':({text})=>/Older/.test(text)?{words:'Who?',after:'',places:[],late:true}:{words:'Is it?',after:'',places:[],late:true},'captions-places':(b)=>new Promise(r=>opens.push([b.words,r]))}});
 await g.begin(true); for(let i=0;i<6;i++)await g.say('x',5000); const w=[];g.answerHear=()=>new Promise(ok=>w.push(ok));g.tools.tap();await tick();w[0]('Is it? Then go. Who?');await tick();w[1]('Older.');await tick();
 opens[0][1]({places:[OLD]});await tick();p('B',opens.map(o=>o[0]),/three months/.test(flat(g)),flat(g).slice(0,60)); opens[1]?.[1]({places:[LEASE]});await tick();p('B2',flat(g).slice(0,80)); }
{ // C: reading second paper, later question comes
 const g=setUp({answer:{'captions-asked':({text})=>/Older/.test(text)?{words:'Who?',after:'',places:[]}:{words:'Is it?',after:'',places:[LEASE,OLD]}}});
 await g.begin(true); for(let i=0;i<6;i++)await g.say('x',5000); const w=[];g.answerHear=()=>new Promise(ok=>w.push(ok));g.tools.tap();await tick();w[0]('Is it? Then go. Who?');await tick();g.tools.down();const b=flat(g);w[1]('Older.');await tick();p('C',b.slice(0,50),'->',flat(g).slice(0,50)); }
{ // D: swipe up while late, places come, then down
 let open; const g=await tapped({words:Q,after:'x',places:[],late:true},{more:{'captions-places':()=>new Promise(r=>{open=r;})}}); g.tools.up();const a=g.screen;open({places:[LEASE]});await tick();p('D moved',a!==g.screen);g.tools.down();p('D',/six months/.test(flat(g)),foot(g)); }
{ // E odd names
 for(const name of ['.pdf','','a'.repeat(300)+'.pdf','x\ny.pdf','עברית חוזה.pdf',undefined,'Lease.PDF']) for(const page of [0,12]){const g=await tapped({words:Q,after:'',places:[{name,page,key:LEASE.key}]});p('E',JSON.stringify(name)?.slice(0,20),page,JSON.stringify(g.screen.split('\n').slice(4,-1).filter(Boolean)).slice(-130), g.screen.split('\n').length);} }
{ // F: second look fails after first had no question / missing words
 let n=0;const g=await tapped({words:'',after:'',places:[LEASE]});p('F',foot(g));
 for(const key of ['',' ','\n',5]){try{const h=await tapped({words:Q,after:'',places:[{...LEASE,key}]});p('F key',JSON.stringify(key),JSON.stringify(flat(h)).slice(60),foot(h));}catch(e){p('F THROW',JSON.stringify(key),e.message)}} }
{ // G long wait: missed with many lines, width
 const g=setUp({answer:{'captions-missed':{lines:['a','b','c','d'],words:LONG_ONE,here:true,places:[{...LEASE,key:LONG_ONE}],mark:'(m)'}}});await g.begin();await g.say('Hello.');g.tools.tap();await tick();p('G\n'+g.screen);}
{ // H: long question alone with place, first words lost sign
 const g=await tapped({words:LONG_ONE,after:'',places:[LEASE]});p('H\n'+g.screen);const k=await tapped({words:LONG_ONE+LONG_ONE,after:'and '.repeat(80),places:[]});p('H2\n'+k.screen);}
