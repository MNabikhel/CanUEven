// Which of GitHub Copilot's models CanUEven offers, and which company is behind each. Imports nothing.
//
// Of OpenAI, Google and xAI that page speaks as companies, so a new model of theirs is offered too; of Anthropic it names
// models that are outside, so there each one is written down.
//
// GitHub passes a question on to the company that made the model. Its page
// https://docs.github.com/en/copilot/reference/ai-models/model-hosting (read on 2026-12-26) says with which of them
// it has agreed that they keep nothing. The list of models that the service sends does not say it, so it is written
// down here, and what is not known here is not offered.
export const READ_ON = '2026-12-26';
export const HOSTING_PAGE = 'https://docs.github.com/en/copilot/reference/ai-models/model-hosting';

/** One way to write a name: the service, its pages and a person write "Claude Opus 5.5", "claude-opus-5.5" and "claude-opus-5-5". */
const plain = (id) => String(id ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Anthropic keeps what is asked with these three, unless GitHub has agreed otherwise with a company.
const KEPT = /^claude-(?:fable-5-[12]|opus-5-6)(?:-|$)/;
// Those of Anthropic's that the page has under the agreement. A newer one is not offered before somebody has read about it.
const CLAUDE = /^claude-(?:haiku-(?:4-5|5-5)|opus-(?:4-8|5-5)|sonnet-(?:4-6|5|5-5|5-6))$/;
const MAKERS = [[/^(?:gpt-\d|o\d)/, 'OpenAI'], [CLAUDE, 'Anthropic'], [/^gemini(?:-|$)/, 'Google'], [/^grok(?:-|$)/, 'xAI']];

/** The company behind a model that may be used: 'OpenAI', 'Anthropic', 'Google', 'xAI'. '': not one CanUEven uses. */
export const makerOf = (id) => MAKERS.find(([form]) => form.test(plain(id)))?.[1] ?? '';
export const isKept = (id) => KEPT.test(plain(id));

/** Who gets the words: "GitHub and OpenAI". Until a model is chosen, GitHub alone can be named. */
export const whoGets = (id) => ['GitHub', makerOf(id)].filter(Boolean).join(' and ');

/** What the service listed, as { models: [{ id, name, by }], kept, off, other }. kept, off and other count what is left out:
 *  kept by the company behind it, switched off for this account, and not known here. */
export function offered(list) {
  const out = { models: [], kept: 0, off: 0, other: 0 };
  for (const m of Array.isArray(list) ? list : []) {
    if (!m || typeof m.id !== 'string' || (m.capabilities?.type && m.capabilities.type !== 'chat')) continue;
    if (isKept(m.id) || isKept(m.name)) out.kept += 1;
    else if (!makerOf(m.id)) out.other += 1;
    // not switched on by the person or their company at GitHub: saying yes to its terms is theirs to do, and there
    else if (m.policy?.state && m.policy.state !== 'enabled') out.off += 1;
    else out.models.push({ id: m.id, name: m.name || m.id, by: makerOf(m.id) });
  }
  return out;
}

const FIRST = { answer: ['gpt-6-3-astra', 'gpt-6-2-sol', 'claude-sonnet-5-6', 'claude-opus-5-5'], build: ['claude-opus-5-5', 'gpt-6-3-astra', 'claude-sonnet-5-6', 'gpt-6-2-sol'] };
/** The one to start with, of those that are there. */
export const firstOf = (ids, use = 'answer') => FIRST[use].map((want) => ids.find((id) => plain(id) === want)).find(Boolean) ?? ids[0] ?? '';

/** What is wrong with this key, or ''. A key with other rights cannot be told apart without trying them, so only its kind is looked at. */
export function keyProblem(key) {
  if (/^github_pat_\w{20,}$/.test(key)) return '';
  if (/^ghp_/.test(key)) return 'This is a classic GitHub key. Copilot does not take it, and it opens much more than Copilot. Make a fine-grained key with the one permission "Copilot Requests".';
  if (/^gh[ousr]_/.test(key)) return 'This is the sign-in of another program, not a key. Make a fine-grained key at GitHub with the one permission "Copilot Requests".';
  return 'This is not a key for GitHub Copilot, or not all of it was copied. A fine-grained key from GitHub begins with github_pat_.';
}
