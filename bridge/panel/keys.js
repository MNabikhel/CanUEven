// Where a person creates a key: one address for each company, for the screens Settings and Apps.
// GitHub's own way to fill the form in: one permission, and a key that ends by itself after 30 days.
export const KEYS_AT = { anthropic: 'https://platform.claude.com/settings/keys', openai: 'https://platform.openai.com/api-keys',
  copilot: 'https://github.com/settings/personal-access-tokens/new?name=CanUEven&expires_in=30&user_copilot_requests=read' };
// Where credit is added, as each company's own help names it. Under the name the health answer has for the company.
export const CREDIT_AT = { Anthropic: 'https://platform.claude.com/spending/billing', OpenAI: 'https://platform.openai.com/account/billing' };
// Which key is for what: the addresses alone do not say it.
export const KEY_FOR = { anthropic: 'Claude (platform.claude.com)', openai: 'ChatGPT (platform.openai.com)' };
