// The screen Connectors as a person uses it (panel/connect.js), on a page of stand-ins (fixtures/dom.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mountConnect } from '../panel/connect.js';
import { CALENDARS, SERVICES } from '../connectors/catalog.mjs';
import { fakePage } from './fixtures/dom.mjs';

const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => { setImmediate(r); }); };
const until = async (what) => { for (let i = 0; i < 800; i++) { if (what()) return; await new Promise((r) => { setTimeout(r, 10); }); } assert.fail(`never came: ${what}`); };

/** The screen, with what is connected in it; answers holds what the computer says to each address. */
async function screen(t, list, answers = {}) {
  const was = { document: globalThis.document, window: globalThis.window }, page = fakePage(), box = page.createElement('div'), posts = [];
  globalThis.document = page; globalThis.window = { open: () => null };
  t.after(() => { answers['connect-flow'] = { state: 'failed', error: '' }; Object.assign(globalThis, was); });       // a sign-in still waited for ends too
  const all = { list, calendars: CALENDARS, services: SERVICES, todos: [], encryptedOnly: false, cloudOk: '', cloud: '', workIq: false };
  const say = async (name, body) => { const a = answers[name.split('?')[0]] ?? (name === 'connect' ? all : name.startsWith('connect-tools') ? { tools: [] } : {}), r = typeof a === 'function' ? a(body) : a; if (r instanceof Error) throw r; return r; };
  const open = mountConnect(box, { get: say, post: (name, body) => { posts.push([name, body]); return say(name, body); }, say() {}, tryIt() {} });
  const button = (words, inside = box) => inside.querySelectorAll('button').find((b) => b.textContent === words && page.seen(b, box));
  return { box, page, posts, all, answers, open, button, sees: (words) => box.querySelectorAll('p').concat(box.querySelectorAll('b'), box.querySelectorAll('h2')).some((e) => page.seen(e, box) && e.textContent.includes(words)) };
}
const NOTION = { id: 'notion', name: 'Notion', kind: 'web', service: 'notion', state: 'ready', where: 'mcp.notion.com' }, MINE = { id: 'mine', name: 'My calendar', kind: 'calendar', service: '', state: 'ready', where: '' };
const GONE = { ...NOTION, state: 'sign-in', again: true }, SIGN_IN = { state: 'sign-in', flow: 'f1', url: 'https://signin.example/', host: 'signin.example', at: 'signin.example' };

test('before the computer has answered, the screen says nothing about Work IQ or a cloud service', async (t) => {
  const s = await screen(t, [], { connect: () => new Error('CanUEven has stopped.') }); assert.equal(s.sees('Work IQ is on'), false);
  s.open(); await settle();
  assert.equal(s.sees('CanUEven has stopped.'), true); assert.equal(s.sees('Work IQ is on'), false); assert.equal(s.button('Connect'), undefined);
  delete s.answers.connect; s.open(); await settle(); assert.ok(s.button('Connect')); assert.equal(s.sees('CanUEven has stopped.'), false);
  // it stops later: what was there stays, with the reason under it
  s.answers.connect = () => new Error('CanUEven has stopped.'); s.open(); await settle(); assert.ok(s.button('Connect')); assert.equal(s.sees('CanUEven has stopped.'), true);
});

test('a sign-in that is waited for stays in view, with its Stop, while something else is opened', async (t) => {
  const s = await screen(t, [MINE, GONE], { 'connect-again': SIGN_IN, 'connect-flow': { state: 'waiting' } }); s.open(); await settle();
  s.button('Sign in again').press(); await settle(); assert.ok(s.button('Stop'));
  s.button('Change', s.box.querySelector('[data-id=mine]')).press(); await settle();
  assert.ok(s.button('Stop', s.box.querySelector('[data-id=notion]')), 'in its own row');
  s.open(); await settle(); assert.ok(s.button('Stop'), 'also after another screen was opened');
  s.button('Stop').press(); await settle(); assert.equal(s.button('Stop'), undefined); assert.deepEqual(s.posts.at(-1), ['connect-stop', { flow: 'f1' }]);
});

test('the button to sign in again is there while the row is open, and disconnecting ends the wait', async (t) => {
  const s = await screen(t, [GONE], { 'connect-again': SIGN_IN, 'connect-flow': { state: 'waiting' } }); s.open(); await settle();
  s.button('Change').press(); await settle(); assert.ok(s.button('Close')); s.button('Sign in again').press(); await settle(); assert.ok(s.button('Stop'));
  s.button('Disconnect').press(); await settle(); s.all.list = []; s.button('Disconnect').press(); await settle();
  assert.deepEqual(s.posts.slice(-2).map(([name]) => name), ['connect-stop', 'connect-remove']); assert.equal(s.button('Stop'), undefined); assert.equal(s.sees('It is disconnected'), true);
});

test('a service that was given no name is called what it is called in the list', async (t) => {
  const s = await screen(t, [], { 'connect-service': SIGN_IN, 'connect-flow': { state: 'done', id: 'linear' } }); s.open(); await settle();
  assert.equal(s.button('Connect', s.box.querySelector('#connect-other-in')), undefined, 'four lines at first, and closed');
  [...s.box.querySelectorAll('button')].find((b) => /^Show all \d+$/.test(b.textContent)).press(); s.box.querySelector('#connect-other summary').press(); s.box.querySelector('#connect-address').value = 'https://mcp.linear.example/mcp';
  s.all.list = [{ ...NOTION, id: 'linear', name: 'mcp.linear.example', service: '' }];
  s.button('Connect', s.box.querySelector('#connect-other-in')).press(); await until(() => s.sees('is connected.'));
  assert.equal(s.sees('mcp.linear.example is connected.'), true); assert.equal(s.sees('Say: in mcp.linear.example, find ...'), true);
});

test('Enter that ends a word in a Chinese keyboard does not save the name yet', async (t) => {
  const s = await screen(t, [NOTION]); s.open(); await settle(); s.button('Change').press(); await settle(); s.button('Rename').press(); await settle();
  const field = s.box.querySelector('[data-name=field]'); field.value = '笔记'; const saved = () => s.posts.filter(([name]) => name === 'connect-rename').length;
  field.say('keydown', { key: 'Enter', isComposing: true }); field.say('keydown', { key: 'Enter', keyCode: 229 }); field.say('keydown', { key: 'Escape', isComposing: true }); await settle();
  assert.equal(saved(), 0); assert.ok(s.box.querySelector('[data-name=field]'), 'and the field stays');
  field.say('keydown', { key: 'Enter' }); await settle(); assert.equal(saved(), 1);
});

test('the day on the first screen: a tick that is not set beforehand, only with a calendar of one\'s own', async (t) => {
  let on = false; const set = (body) => { on = body.on; return { on }; };
  const s = await screen(t, [{ ...MINE, id: 'example', name: 'Sample', kind: 'example' }, NOTION], { 'day-show': (body) => (body ? set(body) : { on }) }), tick = () => s.box.querySelector('#connect-day'), seen = () => s.page.seen(tick(), s.box);
  s.open(); await settle(); assert.equal(seen(), false, 'the made-up calendar is never shown there');
  s.all.list.unshift(MINE); s.open(); await settle(); assert.deepEqual([seen(), tick().checked, s.posts], [true, false, []]); assert.equal(s.sees('titles travel over the Wi-Fi') || /titles travel over the Wi-Fi/.test(s.box.textContent), true);
  tick().checked = true; tick().say('change'); await settle(); assert.deepEqual(s.posts, [['day-show', { on: true }]]); assert.ok(s.sees('Your day is shown on the first screen'));
  on = false; s.open(); await settle(); assert.equal(tick().checked, false, 'taken back on the glasses meanwhile');
  s.answers['day-show'] = (body) => (body ? new Error('The disk is full.') : { on: false }); tick().checked = true; tick().say('change'); await settle(); assert.equal(tick().checked, false, 'not saved: not ticked'); assert.ok(s.sees('The disk is full.'));
});
