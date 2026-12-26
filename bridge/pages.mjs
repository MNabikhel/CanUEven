// The pages and their scripts, as the bridge sends them: small, few at a time, and never two versions mixed.
// Only files that come with CanUEven go through here. Answers never do: they are not compressed.
// The browser keeps none of it: every address has the bridge key in it.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const IMPORTS = /\b(?:from|import)\s*(\(?)\s*(['"])(\.\.?\/[\w./-]+\.js)\2/g;       // with "(": fetched only when it is needed

// libsodium's two files ask for each other by a name that only Node.js knows
export const asServed = (address, body) => (address === 'glasses/sodium.js' ? Buffer.from(body.toString().replace(/from\s*"libsodium"/, 'from"./sodium-core.js"')) : body);

/** fileOf: the file on disk behind an address such as "glasses/index.js", or undefined. */
export function makePages(fileOf) {
  const packed = new Map(), pages = new Map();             // address or page -> its bytes and their gzip; page -> the version last sent
  const read = (address) => { const file = fileOf(address); try { return file && asServed(address, fs.readFileSync(file)); } catch { return undefined; } };
  // Packed once, and again when the bytes are others: no trust in a file's date
  const pack = (name, body) => {
    let was = packed.get(name);
    if (!was?.body.equals(body)) packed.set(name, was = { body, gzip: zlib.gzipSync(body) });
    return was;
  };
  const answer = (req, { body, gzip }) => {
    const small = /\bgzip\b(?!\s*;\s*q=0(?:\.0*)?\s*(?:,|$))/i.test(req.headers['accept-encoding'] || '');
    return { body: small ? gzip : body, headers: { Vary: 'Accept-Encoding', ...(small ? { 'Content-Encoding': 'gzip' } : {}) } };
  };

  /** Every script a page can come to need, found by reading them; now: those it needs before it can start. */
  function scriptsOf(html) {
    const files = new Map(), now = new Set();
    const look = (address, needed) => {
      if (files.has(address) && (!needed || now.has(address))) return;
      const body = files.get(address) ?? read(address);
      if (!body) return;
      files.set(address, body);
      if (needed) now.add(address);
      for (const [, later, , to] of body.toString().matchAll(IMPORTS)) look(path.posix.join(path.posix.dirname(address), to), needed && !later);
    };
    for (const [, , address] of html.matchAll(OWN)) look(address, true);
    return { files, now };
  }
  const OWN = /(['"])(?:\.\/)?((?:[a-z]+\/)?[a-z][a-z-]*\.js)\1/g;

  return {
    /** head: more for the head of the page; {at} in it is where the scripts are.
     *  A page names its scripts by version, v/<version>/glasses/index.js: other bytes in any of them make another
     *  version, and with it other addresses. It also names all that it needs at
     *  once: a browser that only finds them import by import asks for them in five rounds, one after the other. */
    page(req, file, head = '') {
      const html = fs.readFileSync(file, 'utf8'), { files, now } = scriptsOf(html), sum = crypto.createHash('sha256');
      for (const [address, body] of files) sum.update(`${address} ${body.length}\n`).update(body);
      const version = sum.digest('hex').slice(0, 16), at = `v/${version}/`;
      pages.set(file, { version, files });
      const ahead = [...now].map((address) => `<link rel="modulepreload" href="${at}${address}">\n`).join('');
      const out = html.replace(OWN, (all, quote, address) => (files.has(address) ? `${quote}./${at}${address}${quote}` : all)).replace('</head>', () => `${ahead}</head>`);
      return answer(req, pack(file + head, Buffer.from(head ? out.replace('</head>', () => `${head.replaceAll('{at}', at)}</head>`) : out)));
    },
    /** A script. With the version of a page that was sent: exactly the bytes that page was sent with. Without
     *  one, or with one from before a restart: as it is on disk now. */
    script(req, address, version) {
      const mine = version && [...pages.values()].find((p) => p.version === version)?.files.get(address), body = mine || read(address);
      return body && answer(req, pack(address, body));
    },
  };
}
