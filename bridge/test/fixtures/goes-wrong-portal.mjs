// Passed to a bridge started by the checks ("node --import <this file> server.mjs"): a hotel network that has not let
// the person in yet. Every fetch of huggingface.co gets its sign-in page while the file PORTAL_FLAG exists, and
// "not working" once it is gone. Nothing leaves this computer. Never used outside the checks.
import fs from 'node:fs';

const real = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input?.url ?? input);
  if (url.hostname !== 'huggingface.co') return real(input, init);
  fs.appendFileSync(`${process.env.PORTAL_FLAG}.log`, `${url.pathname}\n`);
  if (!fs.existsSync(process.env.PORTAL_FLAG)) return new Response('down', { status: 503 });
  return new Response('<!DOCTYPE html><html><head><title>Sign in</title></head><body>Room number</body></html>', { status: 200, headers: { 'content-type': 'text/html' } });
};
