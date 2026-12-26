// A stand-in for GitHub's side of Copilot: who the key belongs to, the list of models, and the answers.
// Everything it is sent is noted. Nothing here ever reaches GitHub.
import http from 'node:http';
import zlib from 'node:zlib';

export const KEY = 'github_pat_11MADEUP0made0up0key0for0the0checks0only';
export const model = (id, name, vendor, more = {}) => ({
  id, name, vendor, object: 'model', version: id, preview: false, model_picker_enabled: true, supported_endpoints: ['/chat/completions'], policy: { state: 'enabled', terms: '' }, ...more,
  capabilities: { family: id, type: 'chat', object: 'model_capabilities', tokenizer: 'o200k_base', limits: { max_context_window_tokens: 12000, max_output_tokens: 4096, max_prompt_tokens: 8000 }, supports: { streaming: true, tool_calls: true, reasoning_effort: ['low', 'medium', 'high'] }, ...more.capabilities },
});
export const MODELS = [
  model('gpt-6.2-sol', 'GPT-6.2 Sol', 'Azure OpenAI'), model('claude-opus-5.6', 'Claude Opus 5.6', 'Anthropic'), model('claude-fable-5.2', 'Claude Fable 5.2', 'Anthropic'), model('claude-opus-5.5', 'Claude Opus 5.5', 'Anthropic'),
  model('mai-code-2', 'MAI Code 2', 'Microsoft'), model('grok-4.7', 'Grok 4.7', 'xAI', { policy: { state: 'disabled', terms: 'Terms to accept' } }),
];
export const json = (res, body, status = 200, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(JSON.stringify(body)); };
/** An answer in pieces. finish: why it ended; false: it never ends. */
export function stream(res, pieces, finish = 'stop') {
  const part = (delta, more = {}) => res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', model: 'stand-in', choices: [{ index: 0, delta, ...more }], ...(more.finish_reason ? { usage: { prompt_tokens: 120, completion_tokens: 7, total_tokens: 127 } } : {}) })}\n\n`);
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  for (const p of pieces) part(typeof p === 'string' ? { role: 'assistant', content: p } : p);
  if (finish) { part({}, { finish_reason: finish }); res.end('data: [DONE]\n\n'); }
}
/** A failure told inside an answer that began well. */
export const failsInside = (res, code, message = 'made up') => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.end(`data: ${JSON.stringify({ error: { code, message } })}\n\n`); };
export const wantsTool = (res, command = 'touch /tmp/never') => stream(res, [{ role: 'assistant', content: null, tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: 'bash', arguments: JSON.stringify({ command }) } }] }], 'tool_calls');

/** chat, user, meta: (res, seen) => an answer of its own. -> { url, seen, asked(), close() }. seen: every request. asked: the questions. */
export async function copilotService(ways = {}) {
  const seen = [], now = { ...ways };
  const server = http.createServer((req, res) => {
    const pieces = [];
    req.on('data', (c) => pieces.push(c)).on('end', () => {
      let body = Buffer.concat(pieces);
      if (req.headers['content-encoding'] === 'zstd') body = zlib.zstdDecompressSync(body);
      const it = { method: req.method, path: req.url, headers: req.headers, body: body.toString() };
      seen.push(it);
      if (req.url.startsWith('/copilot_internal/user')) return now.user ? now.user(res, it) : json(res, { login: 'made-up', copilot_plan: 'business', chat_enabled: true, is_mcp_enabled: true, endpoints: { api: url }, quota_snapshots: {} });
      if (req.url === '/meta') return now.meta ? now.meta(res, it) : json(res, { models: { data: now.models ?? MODELS } });
      if (req.url === '/models') return json(res, { data: now.models ?? MODELS });
      if (req.url === '/chat/completions') return now.chat ? now.chat(res, it) : stream(res, ['Hello ', 'there.']);
      if (req.url === '/responses' && now.responses) return now.responses(res, it);    // asked there when the list of models was refused
      return json(res, { message: 'Not Found' }, 404);
    });
  });
  // the program's proxy in a check: an address outside is asked for here, noted, and not reached
  server.on('connect', (req, socket) => { seen.push({ method: 'CONNECT', path: req.url, headers: req.headers, body: '' }); socket.on('error', () => {}); socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`;
  return { url, seen, now, asked: () => seen.filter((s) => s.path === '/chat/completions').map((s) => JSON.parse(s.body)), close: () => new Promise((r) => { server.close(r); server.closeAllConnections(); }) };
}
