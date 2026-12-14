// Work IQ: questions about the wearer's own work (their mail, calendar, meetings, files and
// chats in Microsoft 365), looked up through Microsoft's Work IQ server.
//
// CanUEven does not talk to Microsoft. LM Studio does: Work IQ is added to LM Studio's
// mcp.json and the person signs in to Microsoft there. For each question this bridge only
// tells LM Studio that the model may use that one server, and which of its tools. No
// Microsoft password, token or ID is ever held, seen or saved by this bridge.
//
// The rules. Each is enforced in code, here or in server.mjs, and has a test:
//   - Off unless it is switched on in the settings (WORK_IQ=1).
//   - Only with the local model: never with a cloud AI service, and only with an LM Studio
//     on this same computer.
//   - Read-only: the model is offered only the tools on a short list (default: "ask").
//     The Work IQ tools that change things cannot be put on that list, and a question is
//     stopped if LM Studio reports the use of any tool that is not on it.
//   - LM Studio is told not to keep the conversation ("store": false).
//   - Apps the AI builds never use it.
//   - With it on, answers go to another device only over an encrypted connection, and
//     questions and answers are never printed in the bridge's output (server.mjs).
import { splitReply, isLoopbackAddress } from './lib.mjs';

/** Work IQ's own tools that create, change, delete or send. CanUEven never offers them. */
export const WRITE_TOOLS = ['create_entity', 'update_entity', 'delete_entity', 'do_action'];
const NAME = /^[A-Za-z0-9][\w.-]{0,59}$/;

/** Added to the model's instructions when Work IQ may be used. */
export const WORK_IQ_SYSTEM = "You can look up the user's own work information (their mail, calendar, meetings, files and chats) "
  + 'with the Work IQ tool. Use it when the question is about their work, and only then; pass the question on in plain words. '
  + 'If it finds nothing or fails, say so. Never make up work information.';

/** What the wearer is told when a question arrives over a connection that is not encrypted. */
export const NEEDS_ENCRYPTION = 'Work IQ is on, so this computer only answers over an encrypted connection. '
  + 'In CanUEven on the computer, open Home and scan the code again.';

/** The Work IQ settings, checked. Returns null when it is off, or { server, tools }.
 *  Throws a sentence a person can act on. */
export function workIqConfig(env, { cloud, llmUrl }) {
  if (env.WORK_IQ !== '1') return null;
  if (cloud) {
    throw new Error('WORK_IQ=1 only works with LM Studio on this computer (PROVIDER=lmstudio).\n'
      + 'Company information is never sent to a cloud AI service.');
  }
  let host = '';
  try { host = new URL(llmUrl).hostname.replace(/^\[|\]$/g, ''); } catch { /* reported below */ }
  if (host !== 'localhost' && !isLoopbackAddress(host)) {
    throw new Error(`WORK_IQ=1 needs LM Studio on this same computer, and LLM_URL is ${llmUrl}.\n`
      + 'Company information would cross the network unencrypted on its way to the model.');
  }
  const server = (env.WORK_IQ_SERVER || 'workiq').trim();
  if (!NAME.test(server)) throw new Error(`WORK_IQ_SERVER is "${server}". Use the name Work IQ has in LM Studio's mcp.json, for example workiq.`);
  const tools = [...new Set((env.WORK_IQ_TOOLS || 'ask').split(/[\s,]+/).filter(Boolean))];
  if (!tools.length) throw new Error('WORK_IQ_TOOLS is empty. Leave it out to use the usual tool, "ask".');
  for (const tool of tools) {
    if (!NAME.test(tool)) throw new Error(`WORK_IQ_TOOLS has "${tool}", which is not a tool name.`);
    if (WRITE_TOOLS.includes(tool)) throw new Error(`WORK_IQ_TOOLS has "${tool}", a tool that changes things in Microsoft 365. CanUEven only reads.`);
  }
  return { server, tools };
}

/** The conversation as one piece of text. LM Studio's own chat address takes the question
 *  as text and would otherwise keep the conversation itself, which is switched off. */
export function transcript(history) {
  const now = history.at(-1)?.content ?? '';
  const earlier = history.slice(0, -1);
  if (!earlier.length) return now;
  const said = earlier.map((m) => `${m.role === 'user' ? 'User' : 'You'}: ${m.content}`).join('\n');
  return `The conversation so far:\n${said}\n\nThe user now asks: ${now}`;
}

/** What is sent to LM Studio's chat address (POST /api/v1/chat) for a question that may use Work IQ. */
export function workIqRequest({ model, system, history, workIq, most, stream = true }) {
  return {
    model, system_prompt: `${system} ${WORK_IQ_SYSTEM}`, input: transcript(history),
    integrations: [{ type: 'plugin', id: `mcp/${workIq.server}`, allowed_tools: workIq.tools }],
    stream, store: false, temperature: 0.3, max_output_tokens: most || 1024,
  };
}

/** The same address, asked for one word: does LM Studio let this bridge use the server at all?
 *  One token is too short for the model to call a tool, so the check costs nothing at Microsoft. */
export function workIqCheck({ model, workIq }) {
  return {
    model, input: 'Hi', integrations: [{ type: 'plugin', id: `mcp/${workIq.server}`, allowed_tools: workIq.tools }],
    stream: false, store: false, max_output_tokens: 1,
  };
}

/** Why LM Studio refused, in words that say what to do about it. */
export function workIqProblem(status, text, workIq) {
  let error = null;
  try { error = JSON.parse(text).error; } catch { /* not JSON */ }
  const said = String(typeof error === 'string' ? error : error?.message ?? text ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 240);
  const type = (typeof error === 'object' && error?.type) || '';
  const lmSaid = said ? ` LM Studio said: ${said}` : '';
  if (status === 401 || (status === 403 && !/plugin/i.test(said))) {
    return 'LM Studio asks for an API token. Create one in LM Studio (Developer, Server Settings, Manage Tokens) and add it in Settings.';
  }
  if (status === 403) {
    return `LM Studio did not let CanUEven use Work IQ. In LM Studio's Server Settings, switch on "Require Authentication" and `
      + '"Allow calling servers from mcp.json", and use an API token that is allowed to use them.';
  }
  if (/unexpected endpoint/i.test(said) || (status === 404 && !type)) return 'This LM Studio is too old for Work IQ. Update LM Studio to version 0.4 or newer.';
  if (type === 'plugin_connection_error' || type === 'mcp_connection_error' || /plugin|mcp/i.test(said)) {
    return `LM Studio could not use the server "${workIq.server}" from its mcp.json. Check that Work IQ is listed there under that name, `
      + `is switched on, and is signed in.${lmSaid}`.slice(0, 420);
  }
  if (type === 'model_not_found') return `LM Studio does not have that model.${lmSaid}`;
  return `LM Studio answered ${status}.${lmSaid}`;
}

const nameOf = (ev) => String(ev.tool ?? ev.metadata?.tool_name ?? ev.tool_name ?? ev.name ?? '');

/** Read what LM Studio's chat address sent back as a finished result: the items of "output". */
export function fromOutput(output) {
  const items = Array.isArray(output) ? output : [];
  const lastCall = items.findLastIndex((i) => i.type === 'tool_call' || i.type === 'invalid_tool_call');
  const text = (type, from = 0) => items.slice(from).filter((i) => i.type === type).map((i) => i.content ?? '').join('\n');
  return {
    content: text('message', lastCall + 1),                              // what was said before a look-up is not the answer
    reasoning_content: text('reasoning'),
    used: items.filter((i) => i.type === 'tool_call').map(nameOf),
    failed: items.filter((i) => i.type === 'invalid_tool_call').map((i) => ({ tool: nameOf(i), reason: String(i.reason ?? '') })),
  };
}

/** Read LM Studio's reply as it arrives (server-sent events).
 *  onProgress({ thinking, answer }) as text arrives; while Work IQ is being asked, the thinking says so.
 *  allowed: the tool names the model may use. Any other tool stops the reading with an error,
 *  and onForbidden() is called so that the request can be cut off.
 *  Resolves to { content, reasoning_content, used: [tool names], failed: [{ tool, reason }] }. */
export async function readToolStream(body, { onProgress = null, allowed = [], onForbidden = null } = {}) {
  const decoder = new TextDecoder();
  let buffer = '', content = '', reasoning = '', waiting = '', result = null, failure = null, forbidden = '';
  const used = [], failed = [];
  const check = (tool) => { if (tool && !allowed.includes(tool) && !forbidden) { forbidden = tool; onForbidden?.(tool); } };
  const tell = () => {
    const now = splitReply(content, reasoning, { partial: true });
    const request = /^\W{0,12}(?:(?:tool_call|json)\W{0,6})?\{/.test(content.trim());       // a request being written out as text is not shown
    onProgress?.({ thinking: [now.thinking, waiting].filter(Boolean).join('\n'), answer: waiting || request ? '' : now.answer });
  };
  const event = (ev) => {
    switch (ev?.type) {
      case 'message.delta': content += ev.content ?? ''; break;
      case 'reasoning.delta': reasoning += ev.content ?? ''; break;
      case 'tool_call.start': case 'tool_call.arguments':
        check(nameOf(ev)); content = ''; waiting = 'Asking Work IQ...'; break;             // what was said before the look-up is not the answer
      case 'tool_call.success': check(nameOf(ev)); used.push(nameOf(ev)); waiting = ''; break;
      case 'tool_call.failure': failed.push({ tool: nameOf(ev), reason: String(ev.reason ?? '') }); waiting = ''; break;
      case 'error': failure = ev.error ?? { message: 'unknown error' }; return;
      case 'chat.end': result = ev.result ?? null; return;
      default: return;
    }
    tell();
  };
  const line = (l) => {
    if (!l.startsWith('data:')) return;
    const data = l.slice(5).trim();
    if (!data || data === '[DONE]') return;
    try { event(JSON.parse(data)); } catch { /* not for us */ }
  };
  try {
    for await (const chunk of body) {
      buffer += decoder.decode(chunk, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop();
      lines.forEach((l) => line(l.trimEnd()));
      if (forbidden) break;
    }
    if (!forbidden) line(buffer.trimEnd());
  } catch (e) {
    if (!forbidden) throw e;                                              // cutting the request off ends the reading with an error of its own
  }
  const final = result ? fromOutput(result.output) : null;
  for (const tool of final?.used ?? []) check(tool);                     // the finished result is checked as well
  if (forbidden) {
    throw new Error(`The question was stopped: the model used "${forbidden}", which is not on the list of Work IQ tools it may use.`);
  }
  if (failure) throw Object.assign(new Error(String(failure.message ?? 'unknown error')), { lmStudio: failure });
  if (!final) return { content, reasoning_content: reasoning, used, failed };
  return {
    content: final.content || content, reasoning_content: final.reasoning_content || reasoning,
    used: final.used.length ? final.used : used, failed: final.failed.length ? final.failed : failed,
  };
}

/** Some models write a tool request out as text instead of making it, so the "answer" is a
 *  line like {"name": "ask", "arguments": {...}}. True for a reply that is such a line. */
export function writtenToolCall(text) {
  return /^\W{0,12}(?:(?:tool_call|json)\W{0,6})?\{\s*"name"\s*:\s*"[\w.-]+"\s*,\s*"(?:arguments|parameters)"\s*:/.test(String(text ?? '').trim());
}

/** What the wearer is told then. */
export const WROTE_IT_OUT = 'The model tried to use Work IQ but wrote the request out as text instead of making it. '
  + 'Choose another model in Settings: this one does not handle tools well.';

/** The line under an answer that came from Work IQ, so the wearer can tell it from the model's own words. */
export function withSource(reply, tools) {
  if (!tools?.used?.length) return reply;
  return `${reply}\n${/[㐀-鿿]/.test(reply) ? '（来自 Work IQ）' : '(from Work IQ)'}`;
}
