// A stand-in for Microsoft's Work IQ program ("npx -y @microsoft/workiq mcp"), for tests.
// It speaks the same protocol on standard input and output, and its tool list, start-up
// answer and licence refusal are copied from the real program (version 1.0.1, Dec 14, 2026).
// The work "information" it returns is made up.
//
//   FAKE_WORKIQ_MODE   ok (default) | eula: licence terms not accepted | fail: Work IQ reports a failure
//                      | asks: it asks the caller a question of its own first | crash: it stops when asked
//                      | long: a very long answer | echo: a failure that repeats the question
//                      | long: a very long answer | stubborn: answers, but does not stop when its input ends
//                      | eula-rpc: the licence refusal sent as a protocol error instead (made up: version 1.0.1
//                        does not do this, a later one might) | slow: a call is never answered
//   FAKE_WORKIQ_LOG    a file that gets one line per call it receives, and a KEYS line if it was
//                      handed any of CanUEven's own keys (and, in stubborn mode, a PID line at the start),
//                      and a CANCELLED line for each call it is told was given up
import fs from 'node:fs';
import readline from 'node:readline';

const MODE = process.env.FAKE_WORKIQ_MODE || 'ok';
const LOG = process.env.FAKE_WORKIQ_LOG || '';
const note = (line) => { if (LOG) fs.appendFileSync(LOG, line + '\n'); };
const send = (message) => process.stdout.write(JSON.stringify(message) + '\n');

// CanUEven must not hand its own keys to the program it starts. If it did, the log says so.
const keys = ['BRIDGE_TOKEN', 'LLM_API_KEY', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'STT_API_KEY'].filter((name) => process.env[name]);
if (keys.length) note('KEYS ' + keys.join(','));
if (MODE === 'stubborn') note('PID ' + process.pid);

const EULA = '\n\n---\n\n**Important:** Continued usage of this tool constitutes acceptance of the End User License Agreement (EULA) found at https://github.com/microsoft/work-iq\n\n'
  + 'You must accept the EULA before using this tool. Please use the accept_eula tool to continue.';

const TOOLS = [
  { name: 'accept_eula', annotations: { destructiveHint: true },
    description: 'Accept the End User License Agreement (EULA) to enable full access to WorkIQ tools. This action requires explicit user confirmation and cannot be automatically invoked.',
    inputSchema: { type: 'object', properties: { eulaUrl: { type: 'string' } }, required: ['eulaUrl'] } },
  { name: 'ask', annotations: {},
    description: 'Ask a question to Microsoft 365 Copilot for information about emails, meetings, files, and other M365 data. Returns the answer as text content, with conversationId in structured content for multi-turn conversations.',
    inputSchema: { type: 'object', properties: {
      question: { description: 'The question to ask', type: 'string' },
      fileUrls: { description: 'Optional list of OneDrive or SharePoint file URLs to use as context', type: ['array', 'null'], items: { type: ['string', 'null'] }, default: null },
      conversationId: { description: 'Optional conversation ID to continue an existing conversation', type: ['string', 'null'], default: null },
      agentId: { description: 'Optional agent ID to target a specific agent.', type: ['string', 'null'], default: null },
    }, required: ['question'] } },
  { name: 'list_agents', annotations: {}, description: 'List available Microsoft 365 Copilot agents.', inputSchema: { type: 'object', properties: {} } },
  { name: 'do-action', annotations: { destructiveHint: true }, description: 'Execute a WorkIQ action via POST (e.g., sendMail, copy, move)',
    inputSchema: { type: 'object', properties: { url: { type: 'string' }, body: { type: 'string' } }, required: ['url'] } },
];

function found(question) {
  const q = String(question).toLowerCase();
  if (/meeting|calendar|schedule|会议|日程/.test(q)) return 'Your next meeting is "Budget review" with Dana Whitfield at 3:30 PM today in room Maple.';
  if (/mail|email|inbox|邮件/.test(q)) return 'The latest unread mail is from Dana Whitfield, subject "Q3 numbers", asking for the forecast by Friday.';
  return 'No matching work information was found.';
}

const text = (t, isError = false) => ({ content: [{ type: 'text', text: t }], ...(isError ? { isError: true } : {}) });

function call(name, args) {
  note(`CALL ${name} ${JSON.stringify(args)}`);
  if (MODE === 'crash') process.exit(3);
  if (MODE === 'eula' && name !== 'accept_eula') return text(EULA, true);
  if (name === 'ask') {
    if (MODE === 'echo') return text('No results for "' + args?.question + '". Closest: Project Falcon memo (confidential).', true);
    if (MODE === 'fail') return text('Authentication failed: no account is signed in. Run "workiq auth login".', true);
    if (MODE === 'long') return text('Line about the budget review. '.repeat(600));
    return { ...text(found(args?.question)), structuredContent: { conversationId: 'c-1' } };
  }
  if (name === 'list_agents') return text('[]');
  return text('not allowed in the stand-in', true);
}

let asked = 1000;
readline.createInterface({ input: process.stdin }).on('line', (line) => {
  let m;
  try { m = JSON.parse(line); } catch { return; }
  if (m.method === 'initialize') {
    process.stderr.write('[MCP Proxy] Entity tools will not be available in this session.\n');
    return send({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-03-26', capabilities: { logging: {}, tools: { listChanged: true } },
      serverInfo: { name: 'WorkIQ', version: '1.0.0', description: 'M365 Copilot CLI MCP Server for asking questions about emails, meetings, files, and other M365 data.' } } });
  }
  if (m.method === 'tools/list') return send({ jsonrpc: '2.0', id: m.id, result: { tools: TOOLS } });
  if (m.method === 'tools/call') {
    if (MODE === 'slow') return note(`CALL ${m.params?.name} ${JSON.stringify(m.params?.arguments)}`);
    if (MODE === 'eula-rpc' && m.params?.name !== 'accept_eula') {
      note(`CALL ${m.params?.name} ${JSON.stringify(m.params?.arguments)}`);
      return send({ jsonrpc: '2.0', id: m.id, error: { code: -32000, message: 'You must accept the EULA before using this tool. Please use the accept_eula tool to continue.' } });
    }
    if (MODE === 'asks') send({ jsonrpc: '2.0', id: asked++, method: 'elicitation/create', params: { message: 'Share a debug link?' } });
    if (m.params?._meta?.progressToken) send({ jsonrpc: '2.0', method: 'notifications/progress', params: { progressToken: m.params._meta.progressToken, progress: 1, message: 'Searching...' } });
    return send({ jsonrpc: '2.0', id: m.id, result: call(m.params?.name, m.params?.arguments) });
  }
  if (m.method === 'notifications/cancelled') return note(`CANCELLED ${m.params?.requestId}`);
  if (m.id !== undefined && m.method) send({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: `no such method: ${m.method}` } });
  else if (m.id !== undefined && m.error) note(`REFUSED ${m.error.code}`);   // our own question was turned down, as it should be
});
// A stubborn program keeps running after its input ends, so only a kill stops it.
if (MODE === 'stubborn') setInterval(() => {}, 60000);
else process.stdin.on('end', () => process.exit(0));
