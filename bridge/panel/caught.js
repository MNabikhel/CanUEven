// A key pasted where it does not belong. The chat's field asks this as the person types, and the computer asks
// it again for every sentence: what is caught is not sent on, kept or logged. One file for the browser and the
// server, so it imports nothing. A key of an unknown shape is not caught: it cannot be.

const ANTHROPIC = /(?<![A-Za-z0-9])sk-ant-[A-Za-z0-9_-]{4,}/i;
const LM_STUDIO = /(?<![A-Za-z0-9])sk-lm-[A-Za-z0-9_:-]{6,}/i;
const OPENAI = /(?<![A-Za-z0-9])sk-(?:(?:proj|svcacct|admin)-[A-Za-z0-9_-]{6,}|[A-Za-z0-9_-]{16,}|(?=[A-Za-z_-]*\d)[A-Za-z0-9_-]{8,})/i;
const OTHER = [
  /(?<![A-Za-z0-9])(?:gh[opsur]_|github_pat_|xox[abprs]-|AIza|ya29\.|hf_|glpat-|secret_|ntn_)[A-Za-z0-9_\-.]{16,}/,
  /(?<![A-Za-z0-9])eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\./,          // a signed token
  /\bwebcals?:\/\/\S{8,}/i,                                              // a calendar to subscribe to
  /https?:\/\/\S*\/private-[A-Za-z0-9]{8,}/i,                            // Google's secret address
  /https?:\/\/\S*[A-Za-z0-9_=-]{20,}\S*\.ics\b/i,                        // any calendar file behind a long secret
  /https?:\/\/\S*\/calendar\S*\.ics\b/i,
  /\/k\/[A-Za-z0-9_-]{8,}/,                                              // CanUEven's own code for the phone
];
// "my key is ...", "密码是……": what follows counts when it has a digit in it, so "my key is not working" does not
const TOLD = /(?:\b(?:api[ -]?key|key|token|password|passcode|secret)\b\s*(?:is|=|:|：)|(?:密钥|密鑰|令牌|密码|密碼)\s*(?:是|为|為|=|:|：))\s*["'“]?(?=[A-Za-z_\-.+/=!@#$%^&*]*\d)[A-Za-z0-9_\-.+/=!@#$%^&*]{8,}/i;

/** A long run of letters and digits that no word looks like. */
function longRun(text) {
  for (const [run] of text.matchAll(/[A-Za-z0-9_+=-]{32,}/g)) {
    // the name of a model or a file is long too, and is made of short parts
    if (run.split(/[_+=-]/).some((part) => part.length >= 20 && /\d/.test(part) && /[a-z]/i.test(part))) return true;
    if (run.length >= 40 && /[a-z]/.test(run) && /[A-Z]/.test(run) && /\d.*\d.*\d/.test(run) && run.split(/[_+=-]/).some((part) => part.length >= 12)) return true;
  }
  return /(?<![A-Za-z0-9-])[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![A-Za-z0-9-])/i.test(text);
}

/** Is there a key in this text, and whose: '' (none), 'anthropic', 'openai' or 'other'. */
export function caught(text) {
  // full-width letters, as a Chinese input method can write them, and marks that cannot be seen
  const s = String(text ?? '').normalize('NFKC').replace(/[\u200b-\u200d\u2060\ufeff]/g, '');
  if (ANTHROPIC.test(s)) return 'anthropic';
  if (LM_STUDIO.test(s)) return 'other';
  if (OPENAI.test(s)) return 'openai';
  return OTHER.some((r) => r.test(s)) || TOLD.test(s) || longRun(s) ? 'other' : '';
}
