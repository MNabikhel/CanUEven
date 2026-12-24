// Every request a connector makes goes through here. The addresses can come from a stranger (a
// service names its own sign-in server), so an address given by a service is only used when it is
// https and leads to the internet: never to this computer or the home network, where it could make
// CanUEven knock on the router's door for somebody else. Only the address the owner typed may be at
// home (Home Assistant is), and then its sign-in may be on the same machine.
//
// Not node's fetch: this needs the address that was checked to be the address that is used, no
// redirect followed unseen, and an end to answers that are too long or never finish.
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import { isLocalHost } from '../lib.mjs';
import { plain } from './store.mjs';

const NOT_PUBLIC = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 4], ['240.0.0.0', 4]]) NOT_PUBLIC.addSubnet(a, n, 'ipv4');
for (const [a, n] of [['::', 96], ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['100::', 64], ['2002::', 16], ['fc00::', 7], ['fe80::', 10], ['fec0::', 10], ['ff00::', 8]]) NOT_PUBLIC.addSubnet(a, n, 'ipv6');
/** An address on the internet, not on this computer or a private network. */
export function isPublicAddress(a) {
  const four = String(a).match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)?.[1] ?? a;
  if (net.isIPv4(four)) return !NOT_PUBLIC.check(four, 'ipv4');
  // ::ffff:7f00:1 is 127.0.0.1 written another way: nobody needs that form
  return net.isIPv6(a) && !NOT_PUBLIC.check(a, 'ipv6') && !/^(?:0*:)*:?ffff:/i.test(a);
}
const hostOf = (u) => u.hostname.replace(/^\[|\]$/g, '');

/** An address the owner typed or pasted, as a URL object; throws what to do about it. */
export function typedAddress(text) {
  let t = String(text ?? '').trim();
  if (!t || t.length > 2000 || /[\s\u0000-\u001f\u007f]/.test(t)) throw plain('Paste the whole address, with no spaces in it.', 'address');
  t = t.replace(/^webcals?:\/\//i, 'https://');
  if (!/[.:/]/.test(t) && !/^localhost$/i.test(t)) throw plain('That is not a web address. It should start with https://', 'address');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) t = `${isLocalHost(t.split(/[/:?#]/)[0]) ? 'http' : 'https'}://${t}`;
  let u;
  try { u = new URL(t); } catch { throw plain('That is not a web address. It should start with https://', 'address'); }
  if (!/^https?:$/.test(u.protocol)) throw plain('That is not a web address. It should start with https://', 'address');
  if (u.username || u.password) throw plain('Leave the name and password out of the address.', 'address');
  if (u.protocol === 'http:' && !isLocalHost(hostOf(u))) throw plain('The address has to start with https://, so that nobody on the way can read what it answers.', 'address');
  u.hash = '';
  return u;
}

/** What a service said was not safe to use. The address itself is not repeated: it can hold a key. */
export const unused = (what) => `${what} It was not used. Ask the support of the service about it.`;

/** home: the address the owner typed. A function that says whether a URL may be asked, or throws. */
export function guard(home = null) {
  const atHome = home && isLocalHost(hostOf(home));
  return (url) => {
    let u;
    try { u = new URL(url); } catch { throw plain(unused('The service gave an address that is not one.'), 'refused'); }
    if (u.username || u.password) throw plain(unused('The service gave an address with a password in it.'), 'refused');
    const own = Boolean(home) && (u.origin === home.origin || (atHome && u.hostname === home.hostname && /^https?:$/.test(u.protocol)));
    if (!own && u.protocol !== 'https:') throw plain(unused('The service gave an address that is not encrypted.'), 'refused');
    if (!own && (isLocalHost(hostOf(u)) || (net.isIP(hostOf(u)) && !isPublicAddress(hostOf(u))))) throw plain(unused('The service gave an address inside your own network.'), 'refused');
    return { url: u, own };
  };
}

function lookupPublic(host, options, done) {
  dns.lookup(host, { ...options, all: true }, (e, found) => {
    if (e) return done(e);
    if (!found.length || found.some((f) => !isPublicAddress(f.address))) return done(Object.assign(new Error('inside'), { code: 'INSIDE' }));
    return options.all ? done(null, found) : done(null, found[0].address, found[0].family);
  });
}

const unreachable = (host, e) => {
  if (e.code === 'INSIDE') return plain(`${host} leads into your own network, so it was not used. Check the address. On a company network, ask the IT department.`, 'refused');
  // a company network that looks into the traffic shows a certificate of its own: only the company can put that right
  if (/CERT|SSL|TLS|SELF_SIGNED|ALTNAME|LEAF_SIGNATURE/i.test(e.code ?? '')) return plain(`The certificate of ${host} is not in order, so nothing was sent. On a company network, ask the IT department. On hotel Wi-Fi, sign in first. Or check the date and time.`, 'unreachable', 502);
  if (e.code === 'ENOTFOUND' || e.code === 'EAI_AGAIN') return plain(`${host} did not answer: no such address was found, or this computer is offline. Check the address and the internet connection, and try again.`, 'unreachable', 502);
  if (isLocalHost(host.replace(/:\d+$/, '').replace(/^\[|\]$/g, ''))) return plain(`${host} did not answer. Check that it is switched on and that the address is right, and try again.`, 'unreachable', 502);
  return plain(`${host} did not answer. Check the address and the internet connection, and try again. On a company network, ask the IT department whether it is allowed.`, 'unreachable', 502);
};

/** One request, no redirect followed. allowed: from guard().
 *  Resolves to { status, headers, url, text }, or with onText the pieces are handed over as they
 *  come, and onText answering true ends it. Times out after quietMs without a sign of life and after timeoutMs in all. */
export function ask(address, { allowed = guard(), method = 'GET', headers = {}, body = null, signal = null, timeoutMs = 30000, quietMs = timeoutMs, most = 1024 * 1024, onHead = null, onText = null } = {}) {
  return new Promise((resolve, reject) => {
    const { url, own } = allowed(address), host = url.host;
    if (signal?.aborted) return reject(plain('Stopped.', 'stopped'));
    let settled = false, res = null, sent = false;
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(hard); clearTimeout(quiet); signal?.removeEventListener('abort', gone);
      if (error) reject(Object.assign(error, { sent })); else resolve(value);
      req.destroy();
    };
    const late = () => finish(plain(`${host} took too long to answer. Try again in a few minutes.`, 'slow', 504)), gone = () => finish(plain('Stopped.', 'stopped'));
    const hard = setTimeout(late, timeoutMs);
    let quiet = setTimeout(late, quietMs);
    const alive = () => { clearTimeout(quiet); if (!settled) quiet = setTimeout(late, quietMs); };
    signal?.addEventListener('abort', gone, { once: true });
    const req = (url.protocol === 'https:' ? https : http).request(url, {
      method, agent: false, ...(own ? {} : { lookup: lookupPublic }),
      headers: { 'User-Agent': 'CanUEven', 'Accept-Encoding': 'identity', ...headers, ...(body === null ? {} : { 'Content-Length': Buffer.byteLength(body) }) },
    }, (r) => {
      res = r; alive();
      const head = { status: r.statusCode, headers: r.headers, url: url.href };
      const pieces = onHead ? onHead(head) : onText;
      const decoder = new TextDecoder();
      let text = '', size = 0;
      r.on('data', (chunk) => {
        if (settled) return;
        alive(); size += chunk.length;
        if (size > most) return finish(plain(`${host} sent far more than was asked for, so it was stopped. Check that the address is the right one.`, 'too-big', 502));
        const t = decoder.decode(chunk, { stream: true });
        if (!pieces) text += t;
        else { let done; try { done = pieces(t); } catch (e) { return finish(e); } if (done) finish(null, { ...head, text }); }
      });
      r.on('end', () => finish(null, { ...head, text: text + (pieces ? '' : decoder.decode()) }));
      r.on('error', (e) => finish(unreachable(host, e)));
      r.on('aborted', () => finish(plain(`The connection to ${host} was lost. Check the internet connection and try again.`, 'unreachable', 502)));
    });
    req.on('error', (e) => finish(unreachable(host, e)));
    req.on('finish', () => { sent = true; });
    req.end(body);
  });
}

/** A GET that follows a few redirects, each checked like the first. Nothing secret goes along.
 *  same: only within the same origin. */
export async function read(address, { allowed = guard(), hops = 3, same = false, ...options } = {}) {
  let at = String(address);
  for (let i = 0; ; i++) {
    // redirected: the address sent on to one that may not be used, which a network's sign-in page also does
    const r = await ask(at, { ...options, allowed }).catch((e) => { throw i && e.code === 'refused' ? Object.assign(e, { redirected: true }) : e; });
    if (![301, 302, 303, 307, 308].includes(r.status) || !r.headers.location) return r;
    let next;
    try { next = new URL(r.headers.location, at); } catch { throw plain(unused('The service pointed to an address that is not one.'), 'refused'); }
    if (i >= hops) throw plain('The address leads round in circles. Check that it is the right one.', 'refused');
    if (same && next.origin !== new URL(at).origin) throw plain(unused('The service pointed to another address.'), 'refused');
    at = next.href;
  }
}
