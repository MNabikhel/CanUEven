// A connector that is a program on this computer (MCP over standard input and output). It runs with
// everything the owner's account may do, so it is started only after the owner has seen the whole
// command and said yes to it (features/connect.mjs). Nothing a person or a model says is ever on
// its command line, and it is started without CanUEven's own keys.
import { toolProgram } from '../mcp.mjs';
import { resultOf } from './service.mjs';
import { plain } from './store.mjs';
import { oneLine } from './rules.mjs';

export function programDriver({ connection }) {
  const WORDS = { the: 'the program', stopped: 'The program was stopped, because it was disconnected.', needs: '', late: 'The program did not start in time. Its first start may download something. Try again.' };
  let program = null;
  const it = () => (program ??= toolProgram(connection.secret.command, { startMs: 180000, words: WORDS, everyPage: true }));
  // what it printed as an error can hold anything: cut short, and only text. The command can hold a key: only its first word is named.
  const told = (e) => { const gone = /program (?:stopped|ended|closed)/i.test(e.message); throw Object.assign(plain(oneLine(e.message.replaceAll(connection.secret.command.join(' '), connection.secret.command[0]), 300), /cancelled/.test(e.message) ? 'stopped' : /too long|in time/.test(e.message) ? 'slow' : 'failed', 502), gone ? { unsure: true, gone: true } : {}); };     // it ended while working: a change may have been made
  return {
    async tools({ signal = null, fresh = false } = {}) { if (fresh) { program?.stop(); program = null; } return it().tools({ signal }).catch(told); },
    call: (name, args, { signal = null } = {}) => it().call(name, args, { signal, timeoutMs: 90000 }).then((r) => resultOf(r.result), told),
    stop(o) { program?.stop(o); program = null; },
  };
}
