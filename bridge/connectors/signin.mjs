// Signing in to a service in the owner's own browser (OAuth 2.1 as the MCP standard asks for it,
// version 2026-07-28). CanUEven never sees the password: the service sends the browser back to an
// address on this computer with a code, and CanUEven swaps that for a key of its own, which only
// opens this one service and which the owner can take back there.
//
// What is checked, and why, stands beside each step. Everything the service says is a claim.
import http from 'node:http';
import crypto from 'node:crypto';
import { ask, read, guard, unused } from './web.mjs';
import { plain } from './store.mjs';
import { oneLine } from './rules.mjs';
import { tokenOk } from '../lib.mjs';

const WAIT_MS = 10 * 60000;                // how long the browser may take
const EARLY_MS = 60000;                    // a key this near its end is renewed first
const text = (v, most = 4000) => (typeof v === 'string' && v.length <= most && /^[\x21-\x7e]+$/.test(v) ? v : '');
const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
const parse = (r) => { try { const o = JSON.parse(r.text); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch { return null; } };

// ---- why it did not work, for the person at the screen ----
const LATER = 'The sign-in of this service is not working at the moment. Nothing is wrong on your side. Try again in a few minutes.';
const SAY = {
  later: [LATER, 'unreachable', 502],
  no: ['You did not allow it in the browser, so CanUEven was not let in. If you want it after all, try again and choose Allow there.', 'said-no'],
  admin: ['Your company has to allow CanUEven at this service first. Ask the administrator there, and sign in again once it is allowed.', 'not-admitted'],
  rights: ['This service does not give your account what CanUEven asked for. Look there whether your plan includes connecting an AI, or ask your company\'s administrator.', 'sign-in'],
  program: ['This service does not let CanUEven in. It may accept only programs it has approved beforehand. Ask its support, or, if it gives out keys, connect it with a key.', 'not-admitted'],
};
const MOMENT = (status) => status >= 500 || status === 429 || status === 408;
// Microsoft gives every reason a number: these are the ones only an administrator can put right.
const ADMIN = /(?:^|[^a-z])admin(?:s|istrators?)?(?![a-z])|\borgani[sz]ation\b.{0,40}(?:polic|allow|block|approv)|AADSTS(?:65001|6500[56]\d|700016|9009\d+|50105|50020|53\d{3,4}|500011)(?!\d)/i;
/** Which case an error is: a name in SAY, or ''. What the service writes only helps to recognise it; it is a stranger's text and is never shown. */
function caseOf(error, about) {
  const e = typeof error === 'string' ? error.slice(0, 100) : '', all = `${e} ${typeof about === 'string' ? about.slice(0, 1000) : ''}`;
  if (/^(?:temporarily_unavailable|server_error|slow_down)$/.test(e)) return 'later';       // "contact your administrator" is said to everybody there
  if (e === 'access_denied' && /AADSTS65004|\bor (?:an? |the )?admin\w* (?:has )?(?:denied|declined|cancell?ed)/i.test(all)) return 'no';
  if (ADMIN.test(all)) return 'admin';
  return { access_denied: 'no', invalid_scope: 'rights', insufficient_scope: 'rights', unauthorized_client: 'program', invalid_client: 'program' }[e] ?? '';
}

/** The fields of a "WWW-Authenticate: Bearer a="b", c=d" answer. */
export function challengeOf(header) {
  const out = {}, all = Array.isArray(header) ? header.join(', ') : String(header ?? ''), bearer = all.match(/(?:^|,)\s*Bearer\b(.*)$/is)?.[1] ?? '';
  for (const m of bearer.slice(0, 8000).matchAll(/([a-z_]+)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([^\s,"]+))/gi)) if (!Object.hasOwn(out, m[1].toLowerCase())) out[m[1].toLowerCase()] = m[2] !== undefined ? m[2].replace(/\\(.)/g, '$1') : m[3];
  return out;
}

const samePlace = (a, b) => a.replace(/\/$/, '') === b.replace(/\/$/, '');
/** Is `resource` the address itself, or a part of the same site it lies in? */
function covers(resource, address) {
  let r; try { r = new URL(resource); } catch { return false; }
  const a = new URL(address), dir = (p) => (p.endsWith('/') ? p : `${p}/`);
  return r.origin === a.origin && !r.hash && dir(a.pathname).startsWith(dir(r.pathname));
}

async function document(url, allowed, signal) {
  const r = await read(url, { allowed, same: true, signal, timeoutMs: 15000, most: 200000, headers: { Accept: 'application/json' } });
  if (MOMENT(r.status)) throw plain(...SAY.later);
  return r.status === 200 ? parse(r) : null;
}

/** Who gives out the keys for this address: { issuer, authorize, token, register, revoke, issAlways, resource, scope }. */
export async function findSignIn(address, challenge = {}, { signal = null } = {}) {
  const home = new URL(address), allowed = guard(home), none = () => plain('This address asks for a sign-in, but offers none that CanUEven can use. Check the address, or, if the service gives out keys, connect it with a key.', 'no-sign-in');
  // 1. the service names its sign-in servers
  const path = home.pathname.replace(/\/$/, '');
  const places = challenge.resource_metadata ? [challenge.resource_metadata]
    : [...new Set([`${home.origin}/.well-known/oauth-protected-resource${path}`, `${home.origin}/.well-known/oauth-protected-resource`])];
  let about = null, trouble = null;                                       // trouble: not there for the moment, which is not the same as not there
  for (const place of places) {
    const d = await document(place, allowed, signal).catch((e) => { if (e.code === 'stopped' || (challenge.resource_metadata && e.message !== LATER)) throw e; if (['unreachable', 'slow'].includes(e.code)) trouble = e; return null; });
    if (!d) continue;
    // A page that speaks for another address could have a key for that one made and sent here.
    if (!covers(d.resource, address)) throw plain(unused('What the service says about signing in is about another address.'), 'refused');
    about = d; break;
  }
  const issuers = about ? list(about.authorization_servers) : [home.origin];
  if (!issuers.length) throw none();
  // 2. the sign-in server says how it works
  let last = null;
  for (const issuer of issuers.slice(0, 3)) {
    let i;
    try { i = allowed(issuer).url; } catch (e) { last = e; continue; }
    const p = i.pathname.replace(/\/$/, '');
    const docs = p ? [`${i.origin}/.well-known/oauth-authorization-server${p}`, `${i.origin}/.well-known/openid-configuration${p}`, `${i.origin}${p}/.well-known/openid-configuration`]
      : [`${i.origin}/.well-known/oauth-authorization-server`, `${i.origin}/.well-known/openid-configuration`];
    for (const place of docs) {
      const d = await document(place, allowed, signal).catch((e) => { if (e.code === 'stopped') throw e; last = e; return null; });
      if (!d) continue;
      // The document has to be the one of the server that was named: otherwise one server could pass itself off as another.
      if (typeof d.issuer !== 'string' || !samePlace(d.issuer, issuer)) { last = plain(unused('The sign-in server says it is another one than the service named.'), 'refused'); break; }
      if (!list(d.code_challenge_methods_supported).includes('S256')) { last = plain(unused('The sign-in of this service lacks a protection that CanUEven insists on.'), 'refused'); break; }
      try { for (const f of ['authorization_endpoint', 'token_endpoint']) allowed(d[f]); for (const f of ['registration_endpoint', 'revocation_endpoint']) if (d[f] !== undefined) allowed(d[f]); } catch (e) { last = e; break; }
      const can = list(d.scopes_supported), wanted = String(challenge.scope ?? '').split(/\s+/).filter(Boolean), scope = wanted.length ? wanted : list(about?.scopes_supported);
      if (scope.length && can.includes('offline_access') && !scope.includes('offline_access')) scope.push('offline_access');   // otherwise the owner would have to sign in every hour
      return {
        issuer: d.issuer, authorize: d.authorization_endpoint, token: d.token_endpoint, register: d.registration_endpoint ?? '', revoke: d.revocation_endpoint ?? '',
        issAlways: d.authorization_response_iss_parameter_supported === true, resource: about ? about.resource : address, scope: scope.filter((s) => /^[\x21\x23-\x5b\x5d-\x7e]{1,200}$/.test(s)).slice(0, 60).join(' '),
      };
    }
  }
  throw last ?? trouble ?? none();
}

/** CanUEven introduces itself to the sign-in server, for this one sign-in and this one address back. */
async function introduce(server, back, allowed, signal, address) {
  // Home Assistant knows a program by the address it is sent back to; there is nobody to introduce oneself to.
  if (!server.register && /\/api\/mcp(?:\/|$)/.test(new URL(address).pathname)) return { id: `${new URL(back).origin}/` };
  if (!server.register) throw plain(...SAY.program);
  const r = await ask(server.register, {
    allowed, method: 'POST', signal, timeoutMs: 20000, most: 100000, headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ client_name: 'CanUEven', application_type: 'native', redirect_uris: [back], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', ...(server.scope ? { scope: server.scope } : {}) }),
  });
  const d = parse(r), id = text(d?.client_id);
  // only a clear no is a no: overloaded, broken or a web page is something that passes
  if (MOMENT(r.status) || ((r.status === 201 || r.status === 200) && !id)) throw plain(...SAY.later);
  if (r.status !== 201 && r.status !== 200) throw plain(...SAY[{ later: 'later', admin: 'admin' }[caseOf(d?.error, d?.error_description)] ?? 'program']);
  const secret = text(d.client_secret);
  return { id, ...(secret ? { secret, how: d.token_endpoint_auth_method === 'client_secret_basic' ? 'basic' : 'post' } : {}) };
}

const runOut = (name) => plain(`The sign-in to ${name} has run out. On the computer, open Connectors and press "Sign in again".`, 'sign-in');
/** Asks the sign-in server for keys; before: the old ones, when they are renewed. Resolves to { access, refresh, until, scope }. */
async function keys(server, client, fields, { allowed, signal = null, before = null, name = 'this service' }) {
  const form = new URLSearchParams({ ...fields, client_id: client.id, resource: server.resource }), headers = { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' };
  if (client.secret && client.how === 'basic') headers.Authorization = `Basic ${Buffer.from(`${encodeURIComponent(client.id)}:${encodeURIComponent(client.secret)}`).toString('base64')}`;
  else if (client.secret) form.set('client_secret', client.secret);
  const r = await ask(server.token, { allowed, method: 'POST', signal, headers, body: form.toString(), timeoutMs: 30000, most: 200000 }), d = parse(r), access = text(d?.access_token, 20000);
  if (r.status !== 200 || !access || !/^bearer$/i.test(d.token_type ?? '')) {
    // refused for good, or only not working at the moment: a page instead of an answer comes from something in between
    const why = MOMENT(r.status) || (!d && ([200, 403].includes(r.status) || (before && r.status >= 300 && r.status < 400))) ? 'later' : caseOf(d?.error, d?.error_description);
    if (why === 'later') throw before ? plain(`The sign-in to ${name} is not working at the moment. Try again in a few minutes.`, 'unreachable', 502) : plain(...SAY.later);
    if (before) throw why === 'admin' ? plain(`Your company has to allow CanUEven for ${name} again. Ask its administrator, then sign in again under Connectors on the computer.`, 'sign-in') : runOut(name);
    if (r.status >= 300 && r.status < 400) throw plain(unused('The sign-in pointed to another address.'), 'refused');
    throw plain(...(SAY[why] ?? ['The service did not accept the sign-in: it may have taken too long. Try again. If it happens again, ask the support of the service.', 'sign-in', 502]));
  }
  const seconds = Number(d.expires_in);
  return { access, refresh: text(d.refresh_token, 20000) || before?.refresh || '', until: seconds > 0 ? Date.now() + Math.min(seconds, 10 * 365 * 86400) * 1000 : 0, scope: typeof d.scope === 'string' ? d.scope.slice(0, 4000) : before?.scope ?? server.scope };
}

const page = (title, words) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><style>:root{color-scheme:light dark}body{font:18px/1.5 system-ui,sans-serif;max-width:32em;margin:18vh auto;padding:0 20px}</style><h1>${title}</h1><p>${words}</p></html>`;
const PAGE_HEADERS = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'", Connection: 'close' };

/** Begins a sign-in (name: how the service wants this computer called): { url, host, done, stop }. url is for the owner's browser; done resolves to
 *  { server, client, keys } once the browser has come back. */
export async function beginSignIn(address, { challenge = {}, signal = null, waitMs = WAIT_MS, name = '127.0.0.1' } = {}) {
  const allowed = guard(new URL(address)), server = await findSignIn(address, challenge, { signal });
  const state = crypto.randomBytes(32).toString('base64url'), verifier = crypto.randomBytes(48).toString('base64url');
  let settle, over = false;
  const done = new Promise((resolve, reject) => { settle = { resolve, reject }; });
  done.catch(() => {});                                                    // told to whoever waits; nobody may be waiting yet
  let client = null, back = '';
  // The address the browser comes back to: only on this computer, only for these minutes, a new port each time.
  const door = http.createServer(async (req, res) => {
    const nothing = () => { res.writeHead(404, PAGE_HEADERS); res.end(page('Nothing here', 'This page belongs to a sign-in that is over, or its answer was not complete. Go back to CanUEven. If it still waits there, press Stop and try again.')); };
    let u;
    try { u = new URL(req.url, back); } catch { return nothing(); }
    const q = u.searchParams, one = (n) => (q.getAll(n).length === 1 ? q.get(n) : '');
    // Only an answer to this very sign-in counts. Anything else on this computer that knocks is turned away, and does not end it.
    if (over || req.method !== 'GET' || req.headers.host !== new URL(back).host || u.pathname !== new URL(back).pathname || !tokenOk(one('state'), state)) return nothing();
    // Which server is it an answer from? Without this, one service could get hold of the code meant for another (RFC 9207).
    if (q.has('iss') ? one('iss') !== server.issuer : server.issAlways) return fail(plain('The answer to the sign-in came from another place than expected, so it was not used. Try again. If it happens again, ask the support of the service.', 'refused'));
    if (q.has('error')) return fail(plain(...(SAY[caseOf(q.get('error'), q.get('error_description'))] ?? ['The service ended the sign-in without letting CanUEven in. Try again. If it happens again, ask the support of the service.', 'sign-in'])));
    const code = text(one('code'));
    if (!code) return fail(plain('The answer of the service was not complete, so CanUEven was not let in. Try again. If it happens again, ask the support of the service.', 'sign-in'));
    over = true;
    try {
      const k = await keys(server, client, { grant_type: 'authorization_code', code, redirect_uri: back, code_verifier: verifier }, { allowed });
      res.writeHead(200, PAGE_HEADERS); res.end(page('Signed in', 'Go back to CanUEven. You can close this page.'));
      end(); settle.resolve({ server, client, keys: k });
    } catch (e) { fail(e); }
    function fail(e) { over = true; res.writeHead(200, PAGE_HEADERS); res.end(page('Not connected', 'Go back to CanUEven: it says why.')); end(); settle.reject(e); }
  });
  const timer = setTimeout(() => stop(plain('The sign-in was not finished in time. Try again, and leave the page in the browser open until it says "Signed in".', 'slow')), waitMs);
  timer.unref();
  function end() { over = true; clearTimeout(timer); door.close(); setTimeout(() => door.closeAllConnections?.(), 1000).unref(); }
  function stop(why = plain('The sign-in was stopped. To connect the service, begin again under Connectors.', 'stopped')) { if (!over) { end(); settle.reject(why); } }
  try {
    await new Promise((resolve, reject) => { door.once('error', reject); door.listen(0, '127.0.0.1', resolve); });
    door.unref();
    // 127.0.0.1 is what the standard asks for; some servers only know the name "localhost" for the same place
    const names = name === 'localhost' ? ['localhost', '127.0.0.1'] : ['127.0.0.1', 'localhost'];
    for (const n of names) {
      back = `http://${n}:${door.address().port}/callback`;
      try { client = await introduce(server, back, allowed, signal, address); break; } catch (e) { if (e.code !== 'not-admitted' || !server.register || n === names[1]) throw e; }
    }
  } catch (e) { stop(e); throw e.status ? e : plain('This computer did not let CanUEven wait for the answer to the sign-in. Close CanUEven, open it and try again. On a company computer, ask the IT department whether it is allowed.', 'failed'); }
  const url = new URL(server.authorize);
  url.hash = '';
  for (const [k, v] of Object.entries({ response_type: 'code', client_id: client.id, redirect_uri: back, state, code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', resource: server.resource, ...(server.scope ? { scope: server.scope } : {}) })) url.searchParams.set(k, v);
  if (/\boffline_access\b/.test(server.scope) && !url.searchParams.has('prompt')) url.searchParams.set('prompt', 'consent');
  return { url: url.href, host: oneLine(url.host, 100), done, stop };
}

export const stale = (k) => Boolean(k?.until) && Date.now() > k.until - EARLY_MS;
/** New keys from the old ones. auth: { server, client, keys } as it was saved; name: what the owner calls the service. */
export async function renew(address, auth, { name } = {}) {
  try {
    if (!auth.keys.refresh) throw runOut(name ?? 'this service');
    return await keys(auth.server, auth.client, { grant_type: 'refresh_token', refresh_token: auth.keys.refresh }, { allowed: guard(new URL(address)), before: auth.keys, name });
  } catch (e) { throw Object.assign(e, { sent: false }); }                  // the service itself was asked nothing yet
}
/** Tells the service that the keys are not used any more. It is forgotten here whatever comes of it. */
export async function giveBack(address, auth) {
  const token = auth?.keys?.refresh || auth?.keys?.access;
  if (!auth?.server?.revoke || !token) return false;
  const form = new URLSearchParams({ token, token_type_hint: auth.keys.refresh ? 'refresh_token' : 'access_token', client_id: auth.client.id });
  if (auth.client.secret) form.set('client_secret', auth.client.secret);
  try { return (await ask(auth.server.revoke, { allowed: guard(new URL(address)), method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form.toString(), timeoutMs: 6000, most: 50000 })).status === 200; } catch { return false; }
}
