// A service on the web, over the open standard MCP: Streamable HTTP as of version 2026-07-28, which
// has no session, and the versions before it, which begin with "initialize". The newer way is tried
// first; the standard says how to tell that a server only knows the older one.
import { ask, guard } from './web.mjs';
import { challengeOf } from './signin.mjs';
import { plain } from './store.mjs';
import { oneLine } from './rules.mjs';

const NEW = ['2026-07-28'], OLD = ['2025-11-25', '2025-06-18', '2025-03-26'];
const ME = { name: 'CanUEven', version: '1' };
const MOST = 8 * 1024 * 1024, MOST_PAGES = 20;
const MOST_LINE = 8 * 1024 * 1024, MOST_REPLIES = 20;
const MODERN_ERRORS = [-32020, -32021, -32022];

/** The pieces of an event stream put together again: calls take(data) for each event's data. */
export function eventReader(take) {
  let rest = '', data = [], held = [], size = 0;
  return (piece) => {
    // a long line that comes in many pieces is put together once, when it ends
    if (!/[\r\n]/.test(piece) && !rest.endsWith('\r')) { held.push(piece); size += piece.length; if (size > MOST_LINE) throw plain('The service sent too much at once.', 'too-big', 502); return false; }
    rest += held.join('') + piece; held = []; size = 0;
    let end;
    while ((end = rest.search(/\r\n|\n|\r(?!$)/)) >= 0) {
      const line = rest.slice(0, end);
      rest = rest.slice(end + (rest.startsWith('\r\n', end) ? 2 : 1));
      if (line === '') { const all = data.join('\n'); data = []; if (all && take(all)) return true; } else if (/^data(?::|$)/.test(line)) data.push(line.slice(5).replace(/^ /, ''));
    }
    return false;
  };
}

const asHeader = (v) => { const s = String(v); return /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/.test(s) && !/^=\?base64\?/i.test(s) ? s : `=?base64?${Buffer.from(s).toString('base64')}?=`; };
/** Fields the tool wants repeated as headers: [{ path, header }], or null when it asks for something odd (the standard: leave such a tool out). */
export function headerFields(schema, path = [], found = [], depth = 0) {
  for (const [name, p] of Object.entries(schema?.properties ?? {})) {
    if (!p || typeof p !== 'object') continue;
    if (p['x-mcp-header'] !== undefined) {
      const h = p['x-mcp-header'];
      if (typeof h !== 'string' || !/^[A-Za-z0-9-]{1,60}$/.test(h) || !['string', 'number', 'integer', 'boolean'].includes(p.type) || found.some((f) => f.header.toLowerCase() === h.toLowerCase())) return null;
      found.push({ path: [...path, name], header: h });
    }
    if (depth < 5 && headerFields(p, [...path, name], found, depth + 1) === null) return null;
  }
  return found;
}

/** address: where the service is. key({ again }): the key to send, or ''; again: the last one was refused. */
export function serviceClient(address, { key = async () => '', name = 'The service' } = {}) {
  const home = new URL(address), allowed = guard(home), broken = () => plain(`${name} is not working at the moment. Try again in a few minutes.`, 'unreachable', 502);
  let way = null, opening = null, nextId = 1, session = '', listed = null;       // way: { modern, version }

  async function post(message, { headers = {}, signal, timeoutMs = 60000, expect = true, replying = false } = {}) {
    let replies = 0;
    for (let again = false; ; again = true) {
      const token = await key({ again, signal });
      let kind = '', answer = null, whole = '';
      const take = (m) => {
        if (Array.isArray(m)) return m.some(take);
        if (!m || typeof m !== 'object') return false;
        if (m.id !== undefined && m.method) { if (way && !way.modern && !replying && ++replies <= MOST_REPLIES) reply(m, signal); return false; }        // the service asks us for something: we offer nothing
        if (m.id === message.id && ('result' in m || 'error' in m)) { answer = m; return true; }
        return false;
      };
      const events = eventReader((data) => { let m; try { m = JSON.parse(data); } catch { return false; } return take(m); });
      const r = await ask(home.href, {
        allowed, method: 'POST', signal, timeoutMs, most: MOST, body: JSON.stringify(message),
        headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        onHead: ({ status, headers: h }) => { kind = String(h['content-type'] ?? '').split(';')[0].trim().toLowerCase(); return kind === 'text/event-stream' && status === 200 ? events : null; },
      });
      whole = r.text;
      if (!answer && whole) { try { take(JSON.parse(whole)); } catch { /* not JSON: a web page, most likely */ } }
      // an error may come without the number of the question
      if (!answer && whole) try { const m = JSON.parse(whole); if (m?.error && (m.id === null || m.id === undefined)) answer = m; } catch { /* same */ }
      if (r.status === 401) {
        if (token && !again) continue;                                    // a new key, once
        throw Object.assign(plain(`${name} wants you to sign in${token ? ' again' : ''}, under Connectors on the computer.`, 'sign-in', 401), { challenge: challengeOf(r.headers['www-authenticate']), sent: false });
      }
      if (r.status === 403) {
        const c = challengeOf(r.headers['www-authenticate']);
        if (c.error === 'insufficient_scope') throw Object.assign(plain(`${name} needs a further permission for that. Sign in again under Connectors on the computer.`, 'sign-in', 403), { challenge: c, sent: false });
        // a tool may say in its own words why not; to everything else the answer is the account, the plan or the company
        if (expect && (!answer?.error || message.method !== 'tools/call')) throw Object.assign(plain(`${name} does not let you in here. Your plan may not include it, or your company has not allowed it: look in your account there, or ask your company's administrator.`, 'failed', 403), { sent: false });
      }
      if ([301, 302, 303, 307, 308].includes(r.status)) throw Object.assign(plain(`${name} sent CanUEven to another address. It was not followed, so your sign-in goes nowhere else. Check the address, or sign in to this network in your browser.`, 'refused', 502), { page: r.status !== 301 && r.status !== 308, unsure: true });   // 301, 308: the service moved for good
      if (r.status === 429) throw Object.assign(plain(`${name} is asked too often. Wait a few minutes, then try again.`, 'too-many', 429), { sent: false });
      if (expect && !answer && r.status >= 200 && r.status < 300) throw Object.assign(plain(/^text\/html/.test(kind) ? `There is a web page at ${home.host}, not a connector. Look in its help pages for "MCP" and paste that address. If it worked before, sign in to this network in your browser.` : `${name} gave no proper answer. Try again later.`, 'failed', 502), { sent: true, odd: true, unsure: true, page: /^text\/html/.test(kind) });
      return { status: r.status, headers: r.headers, answer };
    }
  }
  /** Older servers may ask the program things in between. */
  function reply(m, signal) {
    const body = m.method === 'ping' ? { result: {} } : { error: { code: -32601, message: 'not supported' } };
    post({ jsonrpc: '2.0', id: m.id, ...body }, { headers: oldHeaders(), signal, timeoutMs: 10000, expect: false, replying: true }).catch(() => {});
  }
  const oldHeaders = () => ({ 'MCP-Protocol-Version': way.version, ...(session ? { 'Mcp-Session-Id': session } : {}) });
  const newRequest = (method, params, version) => ({ message: { jsonrpc: '2.0', id: nextId++, method, params: { ...params, _meta: { 'io.modelcontextprotocol/protocolVersion': version, 'io.modelcontextprotocol/clientCapabilities': {}, 'io.modelcontextprotocol/clientInfo': ME } } }, headers: { 'MCP-Protocol-Version': version, 'Mcp-Method': method, ...(method === 'tools/call' ? { 'Mcp-Name': asHeader(params.name) } : {}) } });

  async function start(signal) {
    session = '';
    // the newer way: a question that changes nothing
    const probe = newRequest('server/discover', {}, NEW[0]);
    const r = await post(probe.message, { headers: probe.headers, signal, timeoutMs: 30000, expect: false }).catch((e) => { if (e.odd) return { status: 0, answer: null }; throw e; });
    const offers = r.answer?.result?.supportedVersions, wants = r.answer?.error?.data?.supported;
    if (r.status === 200 && Array.isArray(offers)) {
      const version = NEW.find((v) => offers.includes(v));
      if (version) { way = { modern: true, version }; return; }
    } else if (MODERN_ERRORS.includes(r.answer?.error?.code) && !(Array.isArray(wants) && wants.some((v) => OLD.includes(v)))) throw plain(`${name} speaks a newer version of the standard than CanUEven does. Look for an update of CanUEven.`, 'failed', 502);
    // the older one
    const id = nextId++;
    const first = await post({ jsonrpc: '2.0', id, method: 'initialize', params: { protocolVersion: OLD[0], capabilities: {}, clientInfo: ME } }, { signal, timeoutMs: 30000 });
    if (first.status === 404 || first.status === 405) throw plain(`There is no connector at that address of ${home.host}. Look in the help pages of the service for the word "MCP" and paste the address you find there.`, 'not-found', 502);
    if (first.status >= 500 && !first.answer?.result) throw broken();
    const version = first.answer?.result?.protocolVersion;
    if (!first.answer?.result) throw plain(`${name} could not begin. Check the address, and try again later. If it stays so, ask the support of the service.`, 'failed', 502);
    if (!OLD.includes(version)) throw plain(`${name} speaks a version of the standard that CanUEven does not know. Look for an update of CanUEven.`, 'failed', 502);
    const s = first.headers['mcp-session-id'];
    session = typeof s === 'string' && /^[\x21-\x7e]{1,1000}$/.test(s) ? s : '';
    way = { modern: false, version };
    await post({ jsonrpc: '2.0', method: 'notifications/initialized' }, { headers: oldHeaders(), signal, timeoutMs: 20000, expect: false });
  }
  // The beginning is shared, so no one caller's Stop ends it; each caller stops waiting by itself (it has its own time limits).
  const begin = async (signal) => {
    if (way) return;
    if (!opening) { opening = start(null).catch((e) => { way = null; e.sent = false; throw e; }).finally(() => { opening = null; }); opening.catch(() => {}); }
    const shared = opening;
    if (!signal) return shared;
    let off;
    const stopped = new Promise((_, no) => { const end = () => no(Object.assign(plain('Stopped.', 'stopped'), { sent: false })); if (signal.aborted) end(); signal.addEventListener('abort', end, { once: true }); off = () => signal.removeEventListener('abort', end); });
    try { await Promise.race([shared, stopped]); } finally { off(); }
  };

  async function request(method, params, { signal, timeoutMs, headers = {} } = {}) {
    for (let again = false; ; again = true) {
      await begin(signal);
      const modern = way.modern, q = modern ? newRequest(method, params, way.version) : { message: { jsonrpc: '2.0', id: nextId++, method, params }, headers: oldHeaders() };
      let r;
      try { r = await post(q.message, { headers: { ...q.headers, ...(modern ? headers : {}) }, signal, timeoutMs, expect: true }); }
      catch (e) { if (!modern && e.code === 'stopped') post({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: q.message.id } }, { headers: oldHeaders(), timeoutMs: 5000, expect: false }).catch(() => {}); throw e; }
      // The session is over: nothing was done, so begin again, once.
      if (!modern && session && !again && (r.status === 404 || (r.status === 400 && /session/i.test(r.answer?.error?.message ?? '')))) { way = null; continue; }
      const error = r.answer?.error;
      if (error && r.status >= 500 && method !== 'tools/call') throw broken();
      if (error && method !== 'tools/call') throw Object.assign(plain(`${name} could not say what it offers. Try again later. If it stays so, ask the support of the service.`, 'failed', 502), { rpc: error.code });
      if (error) throw Object.assign(plain(`${name} said no: ${oneLine(error.message, 200) || 'an error without words'}`, 'failed', 502), { rpc: error.code });
      const result = r.answer?.result;
      if (!result || typeof result !== 'object') throw r.status >= 500 ? broken() : Object.assign(plain(`${name} gave no proper answer. Try again later.`, 'failed', 502), { unsure: true });
      if (result.resultType !== undefined && result.resultType !== 'complete') throw plain(`${name} asked something back that CanUEven cannot answer.`, 'failed', 502);
      return result;
    }
  }

  return {
    async tools({ signal = null, fresh = false } = {}) {
      if (listed && !fresh) return listed;
      const all = [];
      let cursor;
      for (let i = 0; i < MOST_PAGES; i++) {
        const r = await request('tools/list', cursor === undefined ? {} : { cursor }, { signal, timeoutMs: 40000 });
        if (Array.isArray(r.tools)) all.push(...r.tools.filter((t) => t && typeof t === 'object'));
        if (typeof r.nextCursor !== 'string' || all.length > 1000) break;
        cursor = r.nextCursor;
      }
      listed = way.modern ? all.filter((t) => headerFields(t.inputSchema) !== null) : all;
      return listed;
    },
    async call(tool, args, { signal = null } = {}) {
      const headers = {};
      for (const f of headerFields((listed ?? []).find((t) => t.name === tool)?.inputSchema) ?? []) {
        const v = f.path.reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), args);
        if (v !== undefined && v !== null) headers[`Mcp-Param-${f.header}`] = asHeader(v);
      }
      return resultOf(await request('tools/call', { name: tool, arguments: args }, { signal, timeoutMs: 90000, headers }));
    },
    stop() {
      if (way && !way.modern && session) { const h = oldHeaders(); session = ''; key({ last: true }).then((t) => ask(home.href, { allowed, method: 'DELETE', headers: { ...h, ...(t ? { Authorization: `Bearer ${t}` } : {}) }, timeoutMs: 4000 })).catch(() => {}); }
      way = null; listed = null;
    },
    get version() { return way?.version ?? ''; },
  };
}

/** What a tool answered: { text, data, failed }. Pictures and sound are left out. */
export function resultOf(r) {
  const parts = Array.isArray(r?.content) ? r.content : [];
  const text = parts.map((c) => (c?.type === 'text' ? c.text : c?.type === 'resource' ? c.resource?.text : c?.type === 'resource_link' ? [c.title ?? c.name, c.uri].filter(Boolean).join(': ') : '')).filter((t) => typeof t === 'string' && t).join('\n').trim();
  let data = r?.structuredContent;
  if (data === undefined && /^[[{]/.test(text)) { try { data = JSON.parse(text); } catch { /* it is text */ } }
  return { text: text || (data === undefined ? '' : JSON.stringify(data)), data, failed: r?.isError === true };
}
