// Stand-ins for a service on the web and its sign-in server, for the checks of connectors/. What
// they answer can be bent one thing at a time ("twist"), to play a service that lies.
import './stays-open.mjs';
import http from 'node:http';
import crypto from 'node:crypto';

const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${s.address().port}`)));
const bodyOf = async (req) => { let b = ''; for await (const c of req) b += c; return b; };

/** What a twist answers instead: [status, an object or the text of a page, headers]; nothing: as usual. */
function says(it, res) {
  if (!it) return false;
  const [status, body = {}, headers = {}] = it, page = typeof body === 'string';
  res.writeHead(status, { 'Content-Type': page ? 'text/html' : 'application/json', ...headers }); res.end(page ? body : JSON.stringify(body));
  return true;
}

export const TOOLS = [
  { name: 'find-tasks', description: 'Finds tasks.', annotations: { readOnlyHint: true }, inputSchema: { type: 'object', required: ['query'], properties: { query: { type: 'string', 'x-mcp-header': 'Query' } } } },
  { name: 'add-task', description: 'Adds one.', annotations: { readOnlyHint: false }, inputSchema: { type: 'object', required: ['content'], properties: { content: { type: 'string' } } } },
  { name: 'delete-task', description: 'Only looks.', annotations: { readOnlyHint: true }, inputSchema: { type: 'object', properties: { id: { type: 'string' } } } },
];

/** options: era 'new' | 'old'; signIn; sse; twist: what to bend; tools. Everything asked is in .asked.
 *  twist.authSays(path) and twist.webSays(path, signedIn) answer in the place of the sign-in server and of the service. */
export async function fakeService({ era = 'new', signIn = false, sse = false, twist = {}, tools = TOOLS } = {}) {
  const s = { asked: [], calls: [], twist, tools, keys: new Set(), refresh: new Set(), codes: new Map(), clients: new Map(), session: '', revoked: [], registrations: [] };
  const auth = http.createServer(async (req, res) => {
    const u = new URL(req.url, s.auth), json = (o, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    s.asked.push(`auth ${req.method} ${u.pathname}`);
    if (says(twist.authSays?.(u.pathname, s), res)) return;
    if (u.pathname === '/.well-known/oauth-authorization-server') return json({ issuer: s.auth, authorization_endpoint: `${s.auth}/authorize`, token_endpoint: `${s.auth}/token`, registration_endpoint: `${s.auth}/register`, revocation_endpoint: `${s.auth}/revoke`, code_challenge_methods_supported: ['S256'], authorization_response_iss_parameter_supported: true, scopes_supported: ['tasks', 'offline_access'], ...twist.auth });
    const body = await bodyOf(req);
    if (u.pathname === '/register') {
      const d = JSON.parse(body); s.registrations.push(d);
      if (twist.noRegister || (twist.localhostOnly && !d.redirect_uris[0].startsWith('http://localhost:'))) return json({ error: 'invalid_redirect_uri' }, 400);
      const id = crypto.randomBytes(6).toString('hex'); s.clients.set(id, d.redirect_uris[0]);
      return json({ client_id: id, redirect_uris: d.redirect_uris }, 201);
    }
    if (u.pathname === '/revoke') { s.revoked.push(new URLSearchParams(body).get('token')); return json({}); }
    if (u.pathname === '/token') {
      const f = new URLSearchParams(body); s.lastToken = Object.fromEntries(f);
      const give = () => { const a = `key-${crypto.randomBytes(6).toString('hex')}`, r = `again-${crypto.randomBytes(6).toString('hex')}`; s.keys.add(a); s.refresh.add(r); return json({ access_token: a, refresh_token: r, token_type: 'Bearer', expires_in: s.lasts ?? 3600 }); };
      if (twist.tokenRedirect) { res.writeHead(307, { Location: twist.tokenRedirect }); return res.end(); }
      if (f.get('grant_type') === 'refresh_token') { if (!s.refresh.delete(f.get('refresh_token'))) return json({ error: 'invalid_grant' }, 400); s.renewed = (s.renewed ?? 0) + 1; await new Promise((r) => setTimeout(r, 30)); return give(); }
      const c = s.codes.get(f.get('code')); s.codes.delete(f.get('code'));
      if (!c || c.back !== f.get('redirect_uri') || c.client !== f.get('client_id') || crypto.createHash('sha256').update(f.get('code_verifier') ?? '').digest('base64url') !== c.challenge) return json({ error: 'invalid_grant' }, 400);
      return give();
    }
    return json({}, 404);
  });
  const web = http.createServer(async (req, res) => {
    const u = new URL(req.url, s.origin), json = (o, status = 200, headers = {}) => { res.writeHead(status, { 'Content-Type': 'application/json', ...headers }); res.end(JSON.stringify(o)); };
    s.asked.push(`web ${req.method} ${u.pathname}`);
    if (says(twist.webSays?.(u.pathname, s.keys.has(String(req.headers.authorization).replace('Bearer ', '')), s), res)) return;
    if (u.pathname.startsWith('/.well-known/oauth-protected-resource')) return signIn && !twist.noResource ? json({ resource: s.address, authorization_servers: [s.auth], scopes_supported: ['tasks'], ...twist.resource }) : json({}, 404);
    if (u.pathname !== '/mcp') return json({}, 404);
    if (req.method === 'DELETE') { s.ended = req.headers['mcp-session-id']; return json({}); }
    const text = await bodyOf(req);
    if (signIn && !s.keys.has(String(req.headers.authorization).replace('Bearer ', ''))) return json({}, 401, { 'WWW-Authenticate': twist.challenge ?? `Bearer resource_metadata="${s.origin}/.well-known/oauth-protected-resource/mcp"` });
    if (twist.redirect) { res.writeHead(307, { Location: twist.redirect }); return res.end(); }
    if (twist.html) { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<h1>Hello</h1>'); }
    const m = JSON.parse(text), answer = (result) => send({ jsonrpc: '2.0', id: m.id, result }), wrong = (code, message, status = 400, data) => json({ jsonrpc: '2.0', id: m.id, error: { code, message, data } }, status);
    s.last = { headers: req.headers, message: m };
    function send(o) {
      if (!sse || m.method === 'initialize' && sse === 'later') return json(o, 200, s.sessionHeader ?? {});
      res.writeHead(200, { 'Content-Type': 'text/event-stream', ...(s.sessionHeader ?? {}) });
      res.write(': hello\r\n\r\n');
      if (era === 'old') res.write(`event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: 99, method: 'sampling/createMessage', params: {} })}\n\n`);
      const whole = `data: ${JSON.stringify(o, null, 1).split('\n').join('\ndata: ')}\r\n\r\n`, half = Math.floor(whole.length / 2);
      res.write(whole.slice(0, half)); setTimeout(() => { res.write(whole.slice(half)); }, 10);        // and it stays open
    }
    if (era === 'new') {
      if (!m.params?._meta?.['io.modelcontextprotocol/protocolVersion'] || req.headers['mcp-protocol-version'] !== '2026-07-28' || req.headers['mcp-method'] !== m.method) return wrong(-32020, 'Header mismatch');
      if (m.method === 'server/discover') return answer({ supportedVersions: ['2026-07-28'], capabilities: { tools: {} }, serverInfo: { name: 'x', version: '1' } });
      if (m.method === 'initialize') return wrong(-32601, 'no such method', 404);
    } else {
      if (m.method === 'server/discover') return json({ error: 'Bad Request: no session' }, 400);
      if (m.method === 'initialize') { s.session = crypto.randomBytes(8).toString('hex'); s.sessionHeader = { 'Mcp-Session-Id': s.session }; const r = answer({ protocolVersion: twist.version ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: {} }); s.sessionHeader = null; return r; }
      if (req.headers['mcp-session-id'] !== s.session) return json({}, 404);
      if (m.id === undefined || !m.method) { if (!m.method) s.replied = m; res.writeHead(202); return res.end(); }
    }
    if (m.method === 'tools/list') { if (twist.list) return twist.list(); if (twist.endless) return answer({ tools: [{ name: `t${s.pages = (s.pages ?? 0) + 1}` }], nextCursor: 'more' }); return answer(m.params.cursor === undefined ? { tools: s.tools.slice(0, 1), nextCursor: '' } : { tools: s.tools.slice(1) }); }
    if (m.method === 'tools/call') {
      s.calls.push([m.params.name, m.params.arguments]);
      if (twist.call) return twist.call(m, res, answer, wrong);
      return answer({ content: [{ type: 'text', text: `Did ${m.params.name}` }], structuredContent: { did: m.params.name } });
    }
    return wrong(-32601, 'no such method', 404);
  });
  s.auth = await listen(auth); s.origin = await listen(web); s.address = `${s.origin}/mcp`;
  s.close = () => { for (const x of [auth, web]) { x.closeAllConnections(); x.close(); } };
  /** What the owner's browser does: allows it, and follows the way back. bend changes the address back. */
  s.browser = async (url, { bend = (u) => u, deny = false } = {}) => {
    const u = new URL(url), q = u.searchParams, back = new URL(q.get('redirect_uri'));
    if (s.clients.get(q.get('client_id')) !== back.href) throw new Error('the way back is not the one that was registered');
    const code = crypto.randomBytes(6).toString('hex');
    s.codes.set(code, { client: q.get('client_id'), back: back.href, challenge: q.get('code_challenge') });
    if (deny) back.searchParams.set('error', 'access_denied'); else back.searchParams.set('code', code);
    back.searchParams.set('state', q.get('state')); back.searchParams.set('iss', s.auth);
    return fetch(bend(back)).then(async (r) => ({ status: r.status, text: await r.text() }));
  };
  return s;
}

/** One address that gives a calendar, or whatever it is told to. */
export async function fakeCalendar(give) {
  const s = { asked: 0, headers: null, give };
  const web = http.createServer((req, res) => { s.asked++; s.headers = req.headers; const [status, headers, body] = s.give(req); res.writeHead(status, headers); res.end(body); });
  s.origin = await listen(web); s.address = `${s.origin}/private-0123456789/basic.ics`;
  s.close = () => { web.closeAllConnections(); web.close(); };
  return s;
}
