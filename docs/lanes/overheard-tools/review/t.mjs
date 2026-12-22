import {tune,open,simple} from './lib.mjs';import {overheard} from '/home/user/CanUEven/bridge/papers/overheard.mjs';
overheard(open(tune.papers),process.argv[2],{simple,told:(t)=>console.log(t.core,'|',t.wants,'|',JSON.stringify(t.sized.slice(0,2).map(p=>[p.key,p.has,p.own,p.telling,p.why.words]),null,0))});
