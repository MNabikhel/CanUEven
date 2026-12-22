import {open,tune,simple} from './lib.mjs';import {overheard} from '/home/user/CanUEven/bridge/papers/overheard.mjs';
const L=(t,q)=>console.log(q,'=>',overheard(open([{name:'Rules.txt',text:t}]),q,{simple}).map(x=>x.key));
// is the modal verb "may" taken for the month?
const t=(v)=>`House rules\nThe drawings of the offer ${v} be passed on to suppliers.\nLunch is at noon.`;
for(const v of ['may','can'])L(t(v),'When does the offer of the drawings expire for suppliers?');
for(const v of ['may','can'])L(`Swimming\nParents ${v} watch the first lesson.\nBring a towel.`,'When do the parents pay for the first lesson?');
for(const v of ['may','can'])L(`House rules\nVisitors ${v} leave their coats at the reception.`,'When do visitors leave the reception?');
