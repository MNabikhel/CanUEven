// A made-up authority for the checks, as a company has one that checks encrypted connections: servers whose certificate it
// signed, on this computer. null where there is no openssl.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/** In the folder dir: { file (its certificate, as a file), sign(names, { days }) -> { key, cert } for a server }. */
export function authority(dir, name = 'Made-up authority') {
  const at = (file) => path.join(dir, `${name.replace(/\W/g, '-')}-${file}`), openssl = (...args) => execFileSync('openssl', args, { stdio: 'ignore' });
  try { openssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', `/CN=${name}`, '-keyout', at('ca.key'), '-out', at('ca.pem')); } catch { return null; }
  let n = 0;
  return {
    file: at('ca.pem'),
    sign(names, { days = 2 } = {}) {
      const [key, asked, more, cert] = ['key', 'csr', 'ext', 'pem'].map((end) => at(`${++n}.${end}`));
      openssl('req', '-newkey', 'rsa:2048', '-nodes', '-subj', `/CN=${names[0]}`, '-keyout', key, '-out', asked);
      fs.writeFileSync(more, `subjectAltName=${names.map((x) => `DNS:${x}`).join(',')}`);
      openssl('x509', '-req', '-in', asked, '-CA', at('ca.pem'), '-CAkey', at('ca.key'), '-set_serial', String(1000 + n), '-days', String(days), '-extfile', more, '-out', cert);
      return { key: fs.readFileSync(key), cert: Buffer.concat([fs.readFileSync(cert), fs.readFileSync(at('ca.pem'))]) };
    },
  };
}
