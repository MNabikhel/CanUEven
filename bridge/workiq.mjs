// Work IQ: questions about the wearer's own work (their mail, calendar, meetings, files and
// chats in Microsoft 365), looked up through Microsoft's Work IQ server.
//
// CanUEven does not talk to Microsoft, and never holds, sees or saves a Microsoft password,
// token or ID. There are two ways to reach Work IQ (WORK_IQ_VIA):
//   program   CanUEven starts Microsoft's own Work IQ program on this computer, the same one
//             GitHub Copilot starts ("npx -y @microsoft/workiq mcp"). That program signs in
//             to Microsoft and keeps the sign-in. CanUEven hands it the question the model
//             wants looked up and gives the model what comes back.
//   lmstudio  Work IQ is in LM Studio's mcp.json and the person signs in to Microsoft there.
//             For each question this bridge only tells LM Studio that the model may use that
//             one server, and which of its tools.
//
// The rules. Each is enforced in code, here or in server.mjs, and has a test:
//   - Off unless it is switched on in the settings (WORK_IQ=1).
//   - Only with the local model: never with a cloud AI service, and only with an LM Studio
//     on this same computer.
//   - Read-only: the model is offered only the tools on a short list (default: "ask").
//     The Work IQ tools that change things cannot be put on that list, and a question is
//     stopped if the model uses, or LM Studio reports the use of, any tool that is not on it.
//   - With the program: only the question is passed on (no file addresses, no other agent),
//     at most two look-ups per question, and the licence terms are never accepted for you.
//   - LM Studio is told not to keep the conversation ("store": false).
//   - Apps the AI builds never use it.
//   - With it on, answers go to another device only over an encrypted connection, and
//     questions and answers are never printed in the bridge's output (server.mjs).
import { splitReply, isLoopbackAddress, parseCommand, replyBytes } from './lib.mjs';

/** Work IQ's own tools that create, change, delete or send, under the names its online server
 *  and its program give them, and the one that accepts licence terms. CanUEven never offers them. */
export const WRITE_TOOLS = ['create_entity', 'update_entity', 'delete_entity', 'do_action',
  'create', 'update', 'delete', 'do-action', 'accept_eula'];
/** A tool name without case, "-", "_" or ".", so that accept-eula, acceptEula and Do_Action
 *  count as the write tools they are. */
const plain = (name) => String(name).toLowerCase().replace(/[-_.]/g, '');
const WRITES = new Set(WRITE_TOOLS.map(plain));
const NAME = /^[A-Za-z0-9][\w.-]{0,59}$/;
/** Words in a tool's name that say it sends, deletes or changes something, also for a tool that is not on the list above. */
const CHANGES = new Set('send delete remove create update change edit write post reply forward move copy add set patch put upload share cancel accept decline invite schedule mark publish insert archive do draft respond rsvp book'.split(' '));
const writes = (tool) => WRITES.has(plain(tool)) || /^(?:send|delete|remove|create|update)/.test(plain(tool))
  || String(tool).split(/[-_.]|(?<=[a-z0-9])(?=[A-Z])/).some((word) => CHANGES.has(word.toLowerCase()));

/** How Microsoft documents starting its Work IQ program for an AI app. */
export const WORK_IQ_PROGRAM = ['npx', '-y', '@microsoft/workiq', 'mcp'];
/** The most look-ups one question may make. Each one is billed to the company. */
export const MOST_LOOKUPS = 2;
/** Told to the model once the look-ups are used up, so that it answers from what was found.
 *  It goes in as the person's words: some local chat templates refuse a system line mid-conversation. */
export const LOOKUPS_USED_UP = 'No more Work IQ look-ups are allowed for this question. Answer now from what was found.';
/** What the wearer is told when the model still wants another look-up after that. */
export const TOO_MANY_LOOKUPS = 'The model wanted more Work IQ look-ups than one question may use. Ask a narrower question.';

/** Added to the model's instructions when Work IQ may be used. */
export const WORK_IQ_SYSTEM = "You can look up the user's own work information (their mail, calendar, meetings, files and chats) "
  + 'with the Work IQ tool. Use it when the question is about their work, and only then; pass the question on in plain words. '
  + 'If it finds nothing or fails, say so. Never make up work information.';

/** What the wearer is told when a question arrives over a connection that is not encrypted. */
export const NEEDS_ENCRYPTION = 'Work IQ is on, so this computer only answers over an encrypted connection. '
  + 'In CanUEven on the computer, open Home and scan the code again.';

/** The Work IQ settings, checked. Returns null when it is off, or
 *  { via: 'lmstudio', server, tools } or { via: 'program', command, tools }.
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
  const via = (env.WORK_IQ_VIA || 'lmstudio').trim().toLowerCase();
  if (via !== 'lmstudio' && via !== 'program') throw new Error(`WORK_IQ_VIA is "${env.WORK_IQ_VIA}". Use "program" or "lmstudio".`);
  const tools = [...new Set((env.WORK_IQ_TOOLS || 'ask').split(/[\s,]+/).filter(Boolean))];
  if (!tools.length) throw new Error('WORK_IQ_TOOLS is empty. Leave it out to use the usual tool, "ask".');
  for (const tool of tools) {
    if (!NAME.test(tool)) throw new Error(`WORK_IQ_TOOLS has "${tool}", which is not a tool name.`);
    if (writes(tool)) throw new Error(`WORK_IQ_TOOLS has "${tool}", a tool that changes things in Microsoft 365. CanUEven only reads.`);
  }
  if (via === 'program') {
    const command = env.WORK_IQ_CMD ? parseCommand(env.WORK_IQ_CMD) : WORK_IQ_PROGRAM;
    if (!command.length) throw new Error('WORK_IQ_CMD is empty. Leave it out to use Microsoft\'s usual command.');
    return { via, command, tools };
  }
  const server = (env.WORK_IQ_SERVER || 'workiq').trim();
  if (!NAME.test(server)) throw new Error(`WORK_IQ_SERVER is "${server}". Use the name Work IQ has in LM Studio's mcp.json, for example workiq.`);
  return { via, server, tools };
}

// ---- with Microsoft's Work IQ program (WORK_IQ_VIA=program) ---------------------------
// What the real program (@microsoft/workiq 1.0.1) answered on Dec 14, 2026 on a computer
// where its licence terms had not been accepted: an error whose text asks for "accept_eula".
const NO_LICENCE = /accept the EULA|accept_eula/i;
const LICENCE_NOTE = /\n*-{3,}\s*\*{0,2}Important:?\*{0,2}:? Continued usage of this tool constitutes acceptance[^\n]*\n*/gi;
export const LICENCE_FIRST = "Work IQ's licence terms have not been accepted on this computer. "
  + "Read Microsoft's terms for Work IQ at https://github.com/microsoft/work-iq and decide whether you accept them (on a company computer: ask IT). "
  + 'If you do, open a terminal there and run this command, which accepts them: npx -y @microsoft/workiq accept-eula';
/** The longest look-up result handed to the model, in characters. Small models have little room. */
const MOST_RESULT = 6000;
/** What the model is told when its request had no question in it. Nothing was asked of the
 *  program, so the answer must not be marked as coming from Work IQ (providers.mjs). */
export const NOTHING_ASKED = 'Nothing was looked up: the question was empty.';

/** What the model is told about a tool. For "ask", only the question: the real tool also takes
 *  file addresses, a conversation and another agent, and none of those is the model's to choose. */
function described(tool) {
  if (tool.name === 'ask') {
    return { name: 'ask', description: "Look something up in the user's own work information in Microsoft 365: their mail, calendar, meetings, files and chats. Returns the answer as text.",
      parameters: { type: 'object', properties: { question: { type: 'string', description: 'The question, in plain words' } }, required: ['question'] } };
  }
  return { name: tool.name, description: String(tool.description ?? '').slice(0, 600), parameters: tool.inputSchema ?? { type: 'object', properties: {} } };
}

/** The look-ups a question may make through the program. program: from mcp.mjs.
 *  offered({ signal }) -> the tools to tell the model about; only those on the list, and none marked as destructive
 *  call(name, args, { signal, onNote }) -> the text that came back; throws what to do if it failed
 *  check()    -> throws what to do if the program cannot be used as it is */
export function programLookUp(program, workIq) {
  const allowed = (name) => workIq.tools.includes(name) && !writes(name);
  async function offered({ signal } = {}) {
    const all = await program.tools({ signal });
    const mine = all.filter((t) => allowed(t.name) && t.annotations?.destructiveHint !== true);
    if (!mine.length) {
      throw new Error(`The Work IQ program has no tool called "${workIq.tools.join('" or "')}". It offers: ${all.map((t) => t.name).join(', ') || 'nothing'}.`);
    }
    return mine.map(described);
  }
  async function call(name, args, options = {}) {
    // The same rule as offered(): a tool the model was not told about is never run, even when
    // it is named in a request written out as text, perhaps prompted by a mail a look-up found.
    // program.tools() is kept after its first use, so this asks the program nothing new.
    const tool = allowed(name) ? (await program.tools({ signal: options.signal })).find((t) => t.name === name) : null;
    if (!tool || tool.annotations?.destructiveHint === true) {
      throw Object.assign(new Error(`The question was stopped: the model asked for "${name}", which is not on the list of Work IQ tools it may use.`), { stopped: true });
    }
    const sent = name === 'ask' ? { question: String(args?.question ?? '').slice(0, 2000) } : (args ?? {});
    if (name === 'ask' && !sent.question.trim()) return NOTHING_ASKED;
    // Version 1.0.1 refuses with a failed result; a refusal sent as a protocol error is read the same way.
    const { text, failed } = await program.call(name, sent, options).catch((e) => {
      throw NO_LICENCE.test(e.message) ? Object.assign(new Error(LICENCE_FIRST), { stopped: true }) : e;
    });
    if (failed) {
      if (NO_LICENCE.test(text)) throw Object.assign(new Error(LICENCE_FIRST), { stopped: true });
      throw Object.assign(new Error(`Work IQ could not answer. It said: ${text.replace(LICENCE_NOTE, ' ').replace(/\s+/g, ' ').trim().slice(0, 300) || 'nothing'}`), { stopped: true });
    }
    const clean = text.replace(LICENCE_NOTE, '\n').trim();
    return clean.length > MOST_RESULT ? `${clean.slice(0, MOST_RESULT)}\n[The rest was cut off.]` : clean || 'Work IQ found nothing.';
  }
  /** Before Work IQ is switched on: does the program start, does it have the tool, are its terms accepted?
   *  Asks Work IQ nothing about the person's work. */
  async function check() {
    await offered();
    const all = await program.tools();
    if (!all.some((t) => t.name === 'list_agents')) return;
    const probe = await program.call('list_agents', {}, { timeoutMs: 120000 }).catch((e) => {
      if (NO_LICENCE.test(e.message)) throw new Error(LICENCE_FIRST);                 // the refusal, sent as a protocol error
      return null;                                                                     // a sign-in window may open; that is not a refusal
    });
    if (probe?.failed && NO_LICENCE.test(probe.text)) throw new Error(LICENCE_FIRST);
  }
  return { offered, call, check };
}

/** A tool request the model wrote out as text, read back: { name, args }, or null. */
export function readWrittenCall(text) {
  const body = String(text ?? '').match(/\{[\s\S]*\}/)?.[0];
  if (!body || !writtenToolCall(text)) return null;
  for (const candidate of [body, body.slice(0, body.lastIndexOf('}', body.length - 2) + 1)]) {
    try {
      const o = JSON.parse(candidate);
      if (typeof o?.name === 'string') return { name: o.name, args: (typeof o.arguments === 'string' ? JSON.parse(o.arguments) : o.arguments ?? o.parameters) ?? {} };
    } catch { /* try the next reading */ }
  }
  return null;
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
export async function readToolStream(body, { onProgress = null, allowed = [], onForbidden = null, signal = null } = {}) {
  const decoder = new TextDecoder();
  let buffer = '', content = '', reasoning = '', waiting = '', result = null, failure = null, forbidden = '', ended = false;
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
      case 'chat.end': ended = true; result = ev.result ?? null; return;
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
    for await (const chunk of replyBytes(body, signal)) {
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
  // LM Studio ends every reply with chat.end: one that stops before it is not the whole answer
  if (!ended) throw Object.assign(new Error('The reply ended early.'), { said: '' });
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

/** The last line of every answer while Work IQ is on: whether it was looked up, or is the model's own
 *  words. Only CanUEven writes that line; one the model wrote itself is taken out first, also in
 *  Traditional characters (the answer is already in the chosen characters here), with a full stop
 *  or in square brackets. Only a bracketed mark is taken: words about Work IQ in a sentence stay. */
const OWN_MARK = /[（(\[［]\s*(?:(?:not\s+)?from|来自|來自|未使用|未從|未从|没有使用|沒有使用)\s*Work\s*IQ\s*[.。]?\s*[)）\]］]/gi;
export function withSource(reply, tools, on = Boolean(tools)) {
  if (!on) return reply;
  const own = reply.replace(OWN_MARK, '').trim() || '(empty reply)';
  const chinese = /[㐀-鿿]/.test(own);
  if (tools?.used?.length) return `${own}\n${chinese ? '（来自 Work IQ）' : '(from Work IQ)'}`;
  return `${own}\n${chinese ? '（未使用 Work IQ）' : '(not from Work IQ)'}`;
}
