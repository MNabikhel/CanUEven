// Captions and listening along: what is asked for and what is not (features/captions.mjs), how sound
// is cut into phrases (glasses/phrases.js), what the display shows (glasses/captions.js), and that the
// microphone is on exactly while the display says so.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cleanEnv, stopped } from '/home/user/CanUEven/bridge/test/helpers.mjs';
import captions, { captionsRequest, worthHolding, looped, lastAsked, readMissed, madeUpNumber } from '/home/user/CanUEven/bridge/features/captions.mjs';
import { makePhrases, BYTES_A_SECOND, MOST_WAITING } from '/home/user/CanUEven/bridge/glasses/phrases.js';
import { LONGEST_ON, QUIET_OFF } from '/home/user/CanUEven/bridge/glasses/captions.js';
import { makeTools } from '/home/user/CanUEven/bridge/glasses/index.js';
import { LINES, LINE_WIDTH, widthOf } from '/home/user/CanUEven/bridge/glasses/text.js';
import { freePort } from '/home/user/CanUEven/bridge/test/fixtures/port.mjs';
function sound(ms, level) {
  const n = Math.round(ms * 16), out = new Int16Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.round((Math.sin(i / 7) + Math.sin(i / 3.1)) * 16384 * level * (level === VOICE && i % 4000 > 3300 ? 0.03 : 1));
  return new Uint8Array(out.buffer);
}
const VOICE = 0.1, ROOM = 0.001;
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
/** The tools with a clock, a microphone and a computer of their own. */
function setUp({ mic = true, answer = {}, free = () => true } = {}) {
  const g = { t: 1_000_000, drawn: [], aloud: [], signals: [], posts: [], gets: 0, micOn: false, starts: 0, home: 0, words: 'Hello everybody.', down: false, slow: 0, gate: null };
  let onSound = null;
  g.tools = makeTools({
    draw: (s) => g.drawn.push(s), say: (s) => g.aloud.push(s), home: () => { g.home++; g.drawn.push('HOME'); }, current: () => g.drawn.at(-1) ?? '', now: () => g.t, free,
    hear: async (fn) => { g.starts++; onSound = fn; if (g.gate) await g.gate; const on = typeof mic === 'function' ? mic() : mic; if (!on || onSound !== fn) return false; g.micOn = true; return true; },
    deaf: () => { onSound = null; g.micOn = false; },
    get: async () => { g.gets++; if (g.down) throw new Error("Can't reach the computer."); return { ok: true }; },
    post: async (name, body, signal) => {
      if (signal) g.signals.push(signal);
      g.posts.push({ name, body });
      if (g.hold) await g.hold;
      g.t += g.slow;
      if (g.down || g.fail > 0 || g.posts.length > (g.failFrom ?? Infinity)) { g.fail--; throw new Error("Can't reach the computer."); }
      if (name.startsWith('captions-hear')) { const text = g.answerHear ? await g.answerHear() : g.words; return { text, lang: 'en', held: worthHolding(text) }; }
      const known = answer[name]; return (typeof known === 'function' ? await known(body) : known) ?? { lines: [], here: true, words: '', after: '' };
    },
  });
  Object.defineProperty(g, 'screen', { get: () => g.drawn.at(-1) });
  /** The lines between the top and the bottom one, as running text. */
  Object.defineProperty(g, 'text', { get: () => g.screen.split('\n').slice(1, -1).join(' ').trim() });
  Object.defineProperty(g, 'hears', { get: () => g.posts.filter((p) => p.name.startsWith('captions-hear')).length });
  /** So much sound, in tenths of a second as the glasses send it, with the clock and the page's own seconds. */
  g.hear = async (ms, level) => { for (let i = 0; i < ms; i += 100) { onSound?.(sound(100, level)); g.t += 100; if (i % 1000 === 900) g.tools.tick(); await settle(); } };
  g.pass = async (ms) => { for (let i = 0; i < ms; i += 1000) { g.t += 1000; g.tools.tick(); await settle(); } };
  g.say = async (words, ms = 2000) => { g.words = words; await g.hear(ms, VOICE); await g.hear(1200, ROOM); };
  g.begin = async (listen = false, lang = 'en') => { g.tools.take({ kind: 'captions', do: 'start', listen, lang }); g.tools.tap(); await settle(); await g.hear(500, ROOM); };
  return g;
}
const ON=/^● MIC ON/;
const Q = 'Do you remember how much notice we have to give on the office?', LEASE = { name: 'Office lease.pdf', page: 4, key: 'Either party may end this lease with six months of notice.' }, OLD = { name: 'Lease 2023.docx', page: 2, key: 'The notice is three months.' };
const LONG_ONE = 'Either party may end this lease at the end of a quarter, provided that the other party has received the notice in writing at least six months before that day, and that all rent and all costs that are due up to then have been paid in full to the account named in section nine.';
const foot = (g) => g.screen.split('\n').at(-1), flat = (g) => g.text.replace(/\s+/g, ' '), asks = (g) => g.posts.filter((p) => p.name === 'captions-asked').length;
/** Listening along, with this said and a tap made. */
async function tapped(asked, { said = [Q], more = {}, lang = 'en' } = {}) {
  const g = setUp({ answer: { 'captions-asked': asked, ...more } }); await g.begin(true, lang);
  for (const x of said) await g.say(x, 5000);
  let n = said.length; g.answerHear = () => said[--n]; g.tools.tap(); await settle(); return g;
}
/** What a touch does from here: the touches so far are made again on fresh glasses, so that none depends on another. */
const after = async (make, touches) => { const g = await make(); for (const x of touches) { g.tools[x](); await settle(); } assert.match(g.screen, ON, touches.join()); assert.ok(g.micOn); return g; };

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
