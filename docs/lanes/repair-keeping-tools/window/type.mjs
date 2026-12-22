// finds the page through the debugging port, types into a field, says what is there
const port = process.argv[2]; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let page; for (let i = 0; i < 60 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((p) => p.type === 'page' && p.url.startsWith('http')); } catch {} await wait(500); }
if (!page) { console.log('no page'); process.exit(1); }
console.log('page', page.url.replace(/\/k\/[^/]+/, '/k/...'));
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; }); let id = 0; const open = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); open.get(d.id)?.(d.result ?? d.error); };
const send = (method, params = {}) => new Promise((r) => { open.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.value;
await wait(3000);
console.log(await ev(`(() => { const f = [...document.querySelectorAll('textarea,input:not([type]),input[type=text]')].map((e) => [e.tagName, e.id, e.offsetParent !== null]); let t = document.querySelector('#probe') || document.createElement('textarea'); t.id = 'probe'; t.spellcheck = true; t.style = 'position:fixed;top:0;left:0;z-index:99999;width:300px;height:100px'; document.body.append(t); t.focus(); return JSON.stringify([f, document.activeElement.id, navigator.language, navigator.languages]); })()`));
for (const ch of 'Helo wrld thiss iz a tesst. ') { await send('Input.dispatchKeyEvent', { type: 'keyDown', text: ch, key: ch }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch }); }
for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: 20, y: 10, button: 'right', clickCount: 1 });
console.log('typed', await ev('document.querySelector("#probe").value'));
await ev('(() => { const a = document.createElement("a"); a.href = "https://hover-probe.example/"; a.textContent = "link"; a.style = "position:fixed;top:200px;left:0;z-index:99999;font-size:40px"; document.body.append(a); })()');
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 20, y: 220 }); await wait(1500); await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 20, y: 220, button: 'left', clickCount: 1 }); await wait(1000); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 300, y: 600, button: 'left', clickCount: 1 });
process.exit(0);
