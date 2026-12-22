// Every way a sign-in to a connected service goes wrong ends in one plain sentence for somebody who
// is not a developer: what happened, and what to do next. Everything runs against stand-ins
// (fixtures/connect-servers.mjs); no real service has been tried.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import dns from 'node:dns';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { makeConnectors } from '../connectors/index.mjs';
import { ask, guard } from '../connectors/web.mjs';
import { beginSignIn } from '../connectors/signin.mjs';
import { fakeService } from './fixtures/connect-servers.mjs';

const running = [], STRANGER = 'Zorb says: phone 555-0100';
after(() => { for (const s of running) s.close(); });
const service = async (twist = {}, o = {}) => { const s = await fakeService({ signIn: true, twist, ...o }); running.push(s); return s; };
const connectors = () => { const c = makeConnectors(fs.mkdtempSync(path.join(os.tmpdir(), 'connect-'))); running.push({ close: () => c.stop() }); return c; };
const failure = (p) => Promise.resolve(p).then((r) => assert.fail(`it did not go wrong: ${JSON.stringify(r)}`), (e) => { assert.ok(e.status, `not one of our sentences: ${e.stack}`); return e; });
const settled = async (c, flow) => { for (let i = 0; i < 200; i++) { const f = c.flow(flow); if (!['waiting', 'connecting'].includes(f.state)) return f; await new Promise((r) => setTimeout(r, 10)); } throw new Error('never settled'); };
const ended = async (c, flow) => { const f = await settled(c, flow); assert.equal(f.state, 'failed'); return { message: f.error }; };

/** Connecting fails at once. */
const refused = (twist, o = {}, more = {}) => async () => { const s = await service(twist, o), c = connectors(), e = await failure(c.addService({ address: s.address, name: 'Tasks', ...more })); assert.deepEqual(c.list(), []); return e; };
/** It fails after the browser: back(address) bends what the browser brings. */
const after1 = (twist, back = () => {}) => async () => {
  const s = await service(twist), c = connectors(), r = await c.addService({ address: s.address, name: 'Tasks' });
  await s.browser(r.url, { bend: (u) => { const x = new URL(u); back(x.searchParams); return x; } });
  const e = await ended(c, r.flow); assert.deepEqual(c.list(), []); return e;
};
const says = (error, about = STRANGER) => after1({}, (q) => { q.delete('code'); q.set('error', error); q.set('error_description', about); });
async function connected(twist = {}) {
  const s = await service(twist), c = connectors(), r = await c.addService({ address: s.address, name: 'Tasks' });
  await s.browser(r.url);
  const f = await settled(c, r.flow); assert.equal(f.state, 'done', f.error);
  return { s, c, id: f.id };
}
/** It was connected, and its key does not work any more: what the glasses say. state: how it then stands in the list. */
const later = (change, state) => async () => { const { s, c, id } = await connected(); s.keys.clear(); change(s); const e = await failure(c.call(id, 'find-tasks', { query: 'x' })); assert.equal(c.list()[0].state, state, e.message); return e; };
const auth = (at, ...answer) => ({ authSays: (p) => (p === at ? answer : null) });
const token = (...answer) => auth('/token', ...answer);
/** A name on the internet whose look-up ends like this; nothing leaves this computer. */
const network = (code) => async (t) => { const m = t.mock.method(dns, 'lookup', (h, o, done) => done(Object.assign(new Error(code), { code }))); try { return await failure(connectors().addService({ address: 'https://mcp.example.com/mcp?key=hidden-key', name: 'Tasks' })); } finally { m.mock.restore(); } };
const signedInBut = (...answer) => ({ webSays: (p, signed) => (p === '/mcp' && signed ? answer : null) });
const well = '/.well-known/oauth-authorization-server';

const LATER = /not working at the moment[^]*Try again/, BEFOREHAND = /approved beforehand[^]*support/, ADMIN = /has to allow CanUEven[^]*administrator/, STILL = /signed in, but Tasks[^]*plan[^]*administrator/, RUN_OUT = /sign-in to Tasks has run out[^]*Connectors[^]*Sign in again/;
const WAYS = [
  // the way there
  ['offline', network('EAI_AGAIN'), /offline[^]*internet connection/, 'unreachable'],
  ['the address is not found', network('ENOTFOUND'), /no such address[^]*Check the address/, 'unreachable'],
  ['the connection is refused', network('ECONNRESET'), /did not answer[^]*company network, ask/, 'unreachable'],
  ['a company network that looks into traffic', network('SELF_SIGNED_CERT_IN_CHAIN'), /nothing was sent[^]*company network, ask the IT department/, 'unreachable'],
  ['a certificate that has run out', network('CERT_HAS_EXPIRED'), /nothing was sent[^]*date and time/, 'unreachable'],
  ['a name that leads into the own network', async (t) => { const m = t.mock.method(dns, 'lookup', (h, o, done) => done(null, [{ address: '10.0.0.1', family: 4 }])); try { return await failure(ask('https://auth.example.com/?key=hidden-key')); } finally { m.mock.restore(); } }, /own network[^]*ask/, 'refused'],
  ['something at home that is switched off', async () => { const s = await fakeService(); s.close(); return failure(connectors().addService({ address: s.address })); }, /did not answer[^]*switched on/, 'unreachable'],
  ['no answer for too long', async () => { const s = net.createServer(() => {}); await new Promise((r) => s.listen(0, '127.0.0.1', r)); try { const u = new URL(`http://127.0.0.1:${s.address().port}/`); return await failure(ask(u, { allowed: guard(u), timeoutMs: 40 })); } finally { s.close(); } }, /too long[^]*Try again/, 'slow'],
  // the service
  ['the service is broken', refused({ webSays: () => [503, {}] }), LATER, 'unreachable'],
  ['the service is broken, with a page', refused({ webSays: () => [500, '<h1>Oops</h1>'] }), LATER, 'unreachable'],
  ['the service is asked too often', refused({ webSays: () => [429, {}] }), /too often[^]*try again/, 'too-many'],
  ['a web page', refused({ webSays: () => [200, '<h1>Hello</h1>'] }), /web page[^]*help pages/, 'failed'],
  ['nothing at the address', refused({ webSays: () => [404, {}] }), /no connector[^]*help pages/, 'not-found'],
  ['the service sends us on', refused({ webSays: () => [302, {}, { Location: 'https://login.example.com/?code=secret' }] }), /another address[^]*Check/, 'refused'],
  ['refused before any sign-in', refused({ webSays: () => [403, '<h1>Blocked</h1>'] }), /does not let you in[^]*administrator/, 'failed'],
  ['an error in words of its own', refused({ webSays: () => [200, { jsonrpc: '2.0', error: { code: -32000, message: STRANGER } }] }), /could not begin[^]*try again/, 'failed'],
  // where to sign in
  ['no sign-in found', refused({ noResource: true, authSays: () => [404, {}], challenge: 'Bearer' }), /offers none[^]*key/, 'no-sign-in'],
  ['no place to sign in is named', refused({ resource: { authorization_servers: [] } }), /offers none[^]*key/, 'no-sign-in'],
  ['the sign-in server is broken', refused({ authSays: () => [503, {}] }), LATER, 'unreachable'],
  ['the sign-in server is asked too often', refused({ authSays: () => [429, {}] }), LATER, 'unreachable'],
  ['the sign-in server answers with a page', refused({ authSays: () => [200, '<h1>Hello</h1>'] }), /offers none/, 'no-sign-in'],
  ['the description is broken', refused({ webSays: (p) => (p === '/mcp' ? null : [500, {}]), noResource: true }), LATER, 'unreachable'],
  ['about another address', refused({ resource: { resource: 'https://bank.example/mcp' } }), /another address[^]*support/, 'refused'],
  ['an address inside the home network', refused({ resource: { authorization_servers: ['https://192.168.1.1/?key=secret'] } }), /own network[^]*support/, 'refused'],
  ['an address without encryption', refused({ auth: { token_endpoint: 'http://auth.example.com/?code=secret' } }), /not encrypted[^]*support/, 'refused'],
  ['a server that says it is another', refused({ auth: { issuer: 'https://accounts.example.com' } }), /another one[^]*support/, 'refused'],
  ['a protection is missing', refused({ auth: { code_challenge_methods_supported: ['plain'] } }), /lacks a protection[^]*support/, 'refused'],
  // introducing CanUEven
  ['no way to introduce oneself', refused({ auth: { registration_endpoint: undefined } }), BEFOREHAND, 'not-admitted'],
  ...[400, 401, 403].map((n) => [`introduction refused (${n})`, refused(auth('/register', n, { error: 'invalid_client_metadata', error_description: STRANGER })), BEFOREHAND, 'not-admitted']),
  ['introduction refused by an administrator', refused(auth('/register', 403, { error: 'access_denied', error_description: 'Contact your workspace admin' })), ADMIN, 'not-admitted'],
  ...[429, 500, 503].map((n) => [`introduction not working (${n})`, refused(auth('/register', n, {})), LATER, 'unreachable']),
  ['introduction answered with a page', refused(auth('/register', 200, '<h1>Hello</h1>')), LATER, 'unreachable'],
  ['this computer opens no door', async (t) => {
    const s = await service(), m = t.mock.method(net.Server.prototype, 'listen', function listen() { process.nextTick(() => this.emit('error', Object.assign(new Error('EACCES'), { code: 'EACCES' }))); return this; });
    try { return await failure(connectors().addService({ address: s.address })); } finally { m.mock.restore(); }
  }, /did not let CanUEven wait[^]*IT department/, 'failed'],
  // the browser
  ['the browser is closed, or never comes back', async () => { const s = await service(); return failure((await beginSignIn(s.address, { waitMs: 20 })).done); }, /not finished in time[^]*Try again/, 'slow'],
  ['Cancel is pressed', says('access_denied'), /did not allow it[^]*Allow/],
  ['Cancel is pressed at Microsoft', says('access_denied', 'AADSTS65004: User declined to consent to access the app.'), /did not allow it/],
  ['Cancel, in words that name both', says('access_denied', 'The user or administrator denied the request'), /did not allow it/],
  ['an administrator has to allow it', says('access_denied', 'An Administrator must approve this app'), ADMIN],
  ['an administrator, under another name', says('admin_consent_required', ''), ADMIN],
  ['an administrator, at Microsoft', says('invalid_request', 'AADSTS90094: The grant requires permission.'), ADMIN],
  ['an administrator, by a rule', says('unauthorized_client', 'Blocked by your organization policy'), ADMIN],
  ['permissions that are not given', says('invalid_scope'), /what CanUEven asked for[^]*plan[^]*administrator/],
  ['a program that is not let in', says('unauthorized_client'), BEFOREHAND],
  ['not for the moment', says('temporarily_unavailable'), LATER],
  ['broken, and "ask your administrator" said to everybody', says('server_error', 'Something broke. Contact your administrator.'), LATER],
  ['an error nobody knows', says('zorb_error'), /ended the sign-in[^]*Try again[^]*support/],
  ['from another server', after1({}, (q) => q.set('iss', 'https://evil.example/?code=secret')), /another place[^]*Try again/],
  ['from no server', after1({}, (q) => q.delete('iss')), /another place[^]*Try again/],
  ['no code', after1({}, (q) => q.delete('code')), /not complete[^]*Try again/],
  // the key
  ['the code is refused', after1({}, (q) => q.set('code', 'old')), /did not accept the sign-in[^]*Try again/],
  ['the code is refused by an administrator', after1(token(400, { error: 'invalid_grant', error_description: 'AADSTS65001: The user or administrator has not consented' })), ADMIN],
  ['the key server is broken', after1(token(502, '<h1>Bad gateway</h1>')), LATER],
  ['the key server is asked too often', after1(token(429, {})), LATER],
  ['the key server says so in words', after1(token(400, { error: 'temporarily_unavailable' })), LATER],
  ['the key server answers with a page', after1(token(200, '<h1>Hello</h1>')), LATER],
  ['the key server sends us on', after1({ tokenRedirect: 'https://evil.example/token?code=secret' }), /another address[^]*support/],
  ['a key of an unknown kind', after1(token(200, { access_token: 'made-up', token_type: 'mac' })), /did not accept the sign-in[^]*Try again/],
  // signed in, and then
  ['signed in, and still asked to sign in', after1(signedInBut(401, {})), STILL],
  ['signed in, and refused', after1(signedInBut(403, { error: STRANGER })), /Tasks does not let you in[^]*plan[^]*administrator/],
  ['signed in, and too few permissions', after1(signedInBut(403, {}, { 'WWW-Authenticate': 'Bearer error="insufficient_scope", scope="more"' })), STILL],
  ['signed in, and still asked to, with a key that cannot be renewed', after1({ authSays: (p) => (p === '/token' ? [200, { access_token: 'made-up', token_type: 'Bearer' }] : null) }), STILL],
  ['signed in, and the service is broken', after1(signedInBut(503, {})), LATER],
  ['signed in, but nothing there', async () => { const s = await service({}, { tools: [] }), c = connectors(), r = await c.addService({ address: s.address, name: 'Tasks' }); await s.browser(r.url); return ended(c, r.flow); }, /offers nothing[^]*account/],
  ['signed in again, and still not let in', async () => { const { s, c, id } = await connected(), r = await c.signInAgain(id); Object.assign(s.twist, signedInBut(401, {})); await s.browser(r.url); const e = await ended(c, r.flow); assert.equal(c.list()[0].state, 'sign-in'); return e; }, STILL],
  ['signed in again, but nothing there', async () => { const { s, c, id } = await connected(), r = await c.signInAgain(id); s.tools = []; await s.browser(r.url); return ended(c, r.flow); }, /offers nothing[^]*account/],
  // later, on the glasses
  ['the key cannot be renewed any more', later((s) => s.refresh.clear(), 'sign-in'), RUN_OUT, 'sign-in'],
  ['the key had no renewal', async () => {
    const { s, c, id } = await connected({ authSays: (p, x) => { if (p !== '/token') return null; x.keys.add('made-up'); return [200, { access_token: 'made-up', token_type: 'Bearer', expires_in: 3600 }]; } });
    s.keys.clear(); return failure(c.call(id, 'find-tasks', { query: 'x' }));
  }, RUN_OUT, 'sign-in'],
  ['an administrator took it back', later((s) => Object.assign(s.twist, token(400, { error: 'invalid_grant', error_description: 'Revoked by an admin' })), 'sign-in'), /company has to allow[^]*administrator[^]*Connectors/, 'sign-in'],
  ...[[503, {}], [429, {}], [400, { error: 'server_error' }], [200, '<h1>Wi-Fi: accept our terms</h1>']].map(([n, body]) => [`renewing fails only for the moment (${n})`, later((s) => Object.assign(s.twist, token(n, body)), 'ready'), LATER, 'unreachable']),
  ['the key renewed, and refused all the same', later((s) => Object.assign(s.twist, { webSays: (p) => (p === '/mcp' ? [401, {}] : null) }), 'sign-in'), /Tasks wants you to sign in again[^]*Connectors/, 'sign-in'],
  // a pasted key
  ['a pasted key is refused', refused({}, {}, { key: 'secret-key' }), /did not accept that key[^]*Copy/, 'failed'],
  ['a pasted key is refused later', async () => { const s = await service(); s.keys.add('secret-key'); const c = connectors(), r = await c.addService({ address: s.address, name: 'Tasks', key: 'secret-key' }); s.keys.clear(); return failure(c.call(r.id, 'find-tasks', { query: 'x' })); }, /does not accept its key[^]*new key/, 'sign-in'],
  // stopped
  ['stopped', async () => { const s = await service(), r = await beginSignIn(s.address); r.stop(); return failure(r.done); }, /was stopped[^]*begin again/, 'stopped'],
  ['stopped, and asked how it stands', async () => { const s = await service(), c = connectors(), r = await c.addService({ address: s.address }); c.stopFlow(r.flow); return ended(c, r.flow); }, /is over[^]*begin again/],
];

for (const [what, how, words, code] of WAYS) {
  test(`a sign-in that goes wrong: ${what}`, async (t) => {
    const e = await how(t), said = e.message.replace(/127\.0\.0\.1(?::\d+)?/g, 'the service');
    assert.match(said, words);
    if (code) assert.equal(e.code, code, said);
    assert.match(said, /\b(?:try|ask|check|look|copy|begin|sign in again|connect it again)\b/i, `no next step: ${said}`);
    assert.ok(said.length <= 200, `${said.length} characters: ${said}`);
    assert.doesNotMatch(said, /oauth|token|\b[1-5]\d\d\b|pkce|redirect|null|undefined|AADSTS|_|secret|hidden|zorb|evil|\?|\bget around\b/i);
    assert.match(said, /^[A-Z\d][^]*\.$/i);
  });
}

test('a wrong or a missing mark does not end a sign-in, and the page says what to do', async () => {
  const s = await service(), c = connectors(), r = await c.addService({ address: s.address });
  for (const bend of [(q) => q.set('state', 'guess'), (q) => q.delete('state')]) {
    const page = await s.browser(r.url, { bend: (u) => { const x = new URL(u); bend(x.searchParams); return x; } });
    assert.equal(page.status, 404); assert.match(page.text, /Go back to CanUEven[^]*Stop[^]*try again/);
    assert.equal(c.flow(r.flow).state, 'waiting');
  }
  await s.browser(r.url);
  assert.equal((await settled(c, r.flow)).state, 'done');
});

test('two sign-ins to one service at once: each ends for itself, and one that is stopped connects nothing', async () => {
  const s = await service(), c = connectors(), [a, b] = [await c.addService({ address: s.address, name: 'Tasks' }), await c.addService({ address: s.address, name: 'Tasks' })];
  await s.browser(b.url);
  assert.equal((await settled(c, b.flow)).state, 'done');
  c.stopFlow(a.flow);
  await assert.rejects(s.browser(a.url), 'the door is shut');
  assert.equal(c.list().length, 1);
  // stopped when the browser is back already, and the service is still being asked
  const d = await c.addService({ address: s.address, name: 'Tasks' });
  let go; const asked = new Promise((ok) => { go = ok; });
  s.twist.webSays = (p, signed) => { if (signed) go(); return null; };
  await s.browser(d.url); await asked; c.stopFlow(d.flow);
  await new Promise((ok) => { setTimeout(ok, 150); });
  assert.equal(c.list().length, 1, 'the screen said that nothing is connected');
});

test('two that end in the same moment: the second is told that it is there already', async () => {
  const s = await service(), c = connectors(), both = [await c.addService({ address: s.address }), await c.addService({ address: s.address })];
  await Promise.all(both.map((r) => s.browser(r.url)));
  const ends = await Promise.all(both.map((r) => settled(c, r.flow)));
  assert.deepEqual(ends.map((f) => f.state).sort(), ['done', 'failed']);
  assert.match(ends.find((f) => f.state === 'failed').error, /just connected[^]*Look/);
  assert.equal(c.list().length, 1);
});

test('a change that was asked for: only when it may have been sent is that said, and never "try again"', async () => {
  const { s, c, id } = await connected(), add = () => failure(c.call(id, 'add-task', { content: 'x' }, { confirm: async () => true }));
  s.twist.call = (m, res) => { res.writeHead(503); res.end(); };
  const e = await add(); assert.match(e.message, /may have been done[^]*look in Tasks/i); assert.doesNotMatch(e.message, /try again/i);
  s.keys.clear(); Object.assign(s.twist, token(503, {}));
  assert.doesNotMatch((await add()).message, /may have been done/, 'without a key nothing was done');
});
