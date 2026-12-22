// When no rule knows a sentence: is it for the assistant at all, which few deeds could be meant, and the one
// question to the model that chooses among them. The model sees the person's sentence and our short menu, never
// anything found. It answers in plain lines, which works with and without tool calls and with small models.
import { telling, shown, gapsOf, fill, plain, simple, HAN } from './phrases.mjs';
import { number, zhNumber } from '../features/said.mjs';

const MOST_MENU = 8, MOST_STEPS = 4;
// about the person's own things or an order; "how do I boil an egg" is neither
const OWN = /\b(?:my|mine|did i|have i|do i have|am i|i (?:just|promised|finished|did|need to|have to|called|met))\b/i, OWN_ZH = /我(?:的|刚|剛|答应|答應|今天|明天|这|這|有|上次|做|完成|还|還)/u;
const ORDER = /^(?:add|put|move|start|stop|pause|open|show|set|give me|take|mark|tick|finish|plan|note|log|count|remind|tell|delete|remove|clear|change|switch|find|look|check|skip|push|make|begin|end|write down|record|save)\b/i;
const ORDER_ZH = /^(?:把|给我|給我|加|打开|打開|开始|開始|停|移|放|记|記|标|標|完成|删|刪|查|看|找|安排|计划|計劃|提醒|告诉|告訴)/u;
const ASKS = /^(?:how (?:do|does|can|should|would|to)|why|who (?:is|was|were|invented|wrote)|what (?:is|are|was|were) (?:the|a|an)?\b(?! (?:on|in|left|next) )|explain|tell me (?:about|a|how|why|what)|write (?:me )?an?|is it|are there|should i|can i|give me (?:a|an|some|ideas|tips)|make (?:me )?an? (?:poem|story|joke))\b|怎么|怎麼|如何|为什么|為什麼|是什么意思|是什麼意思/iu;

const wordsOf = (s) => (HAN.test(s) ? [...String(s).matchAll(/\p{Script=Han}{2}/gu)].map((m) => m[0]).concat([...String(s).slice(1).matchAll(/\p{Script=Han}{2}/gu)].map((m) => m[0])) : String(s).toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []);
const stem = (w) => w.replace(/(?:'s|ing|ed|es|s)$/, '');
/** The deeds that could be meant, the likeliest first, or [] when the sentence is an ordinary question. */
export async function likely(text, deeds) {
  const s = plain(text), low = (await simple(s)).toLowerCase(), zh = HAN.test(s);
  if (s.length > 300 || s.length < 3) return [];
  const said = new Set(wordsOf(low).map(stem));
  const about = zh ? OWN_ZH.test(s) : OWN.test(s), order = (zh ? ORDER_ZH : ORDER).test(s);
  const out = [];
  for (const d of deeds) {
    if (d.lang !== (zh ? 'zh' : 'en')) continue;
    const names = [d.of.name, d.of.zh].filter(Boolean).map((n) => n.toLowerCase()), named = names.some((n) => n.length > 1 && (HAN.test(n) ? low.includes(n) : new RegExp(`(?<![\\p{L}\\p{N}])${n.replace(/[^\p{L}\p{N} ]/gu, '.')}(?![\\p{L}\\p{N}])`, 'iu').test(low)));
    const tell = new Set(telling(d.say).flatMap(wordsOf).map(stem)), hits = [...tell].filter((w) => said.has(w)).length;
    const score = (named ? 5 : 0) + Math.min(3, hits) * 2 + (gapsOf(d.say).includes('number') && /\d|\b(?:two|three|five|ten|twenty|thirty)\b|[二三五十]/i.test(low) ? 1 : 0);
    if (named || hits) out.push({ d, score, named, hits });
  }
  const best = out.sort((a, b) => b.score - a.score);
  if (!best.length || (ASKS.test(s) && !best[0].named)) return [];
  if (!best[0].named && !((about || order) && best[0].score >= 2)) return [];
  const each = new Map();
  return best.filter(({ d }) => { const n = each.get(d.of.id) ?? 0; each.set(d.of.id, n + 1); return n < 4; }).slice(0, MOST_MENU).map((x) => x.d);
}

const SYSTEM = 'You turn one request into steps. Pick only the numbered lines that are needed, at most 4. For each write USE and its number, then one line for each {gap} in it, as "gap: value". '
  + 'Use only words from the request. Never invent a name, a number or a day. You do not answer the request. If no line fits, write only NONE.';
export const menu = (deeds) => deeds.map((d, i) => `${i + 1}. ${d.of.kind === 'own' ? '' : `${d.of.name}: `}${shown(d.say)}`).join('\n');
const EXAMPLE = 'Example of a reply:\nUSE 2\ntext: the report\nUSE 5\nnumber: 25';

/** The model's reply as steps: [{ deed, values }]. [] for NONE, null when it cannot be read. A tool call written out as text counts too. */
export function readSteps(reply, deeds) {
  const raw = String(reply ?? '').replace(/[*`#]/g, '');
  const calls = [...raw.matchAll(/\{[^{}]*"(?:name|use|tool)"\s*:\s*"?(?:use_?)?(\d+)"?[^{}]*(?:\{([^{}]*)\})?[^{}]*\}/gi)];
  const lines = calls.length ? calls.flatMap((m) => [`USE ${m[1]}`, ...[...(m[2] ?? m[0]).matchAll(/"(text|name|number)"\s*:\s*"?([^",}]+)"?/gi)].filter((x) => m[2] || !/^\d+$/.test(x[2]) || x[1].toLowerCase() === 'number').map((x) => `${x[1]}: ${x[2]}`)]) : raw.split('\n');
  const steps = [];
  let read = false;
  for (const line of lines.map((l) => l.trim()).filter(Boolean)) {
    const use = /^(?:[-•]\s*)?use\s*[:#]?\s*(?:line\s*)?(\d+)\b/i.exec(line) ?? (steps.length ? null : /^(\d+)[.)]?\s*$/.exec(line));
    if (use) { const deed = deeds[Number(use[1]) - 1]; read = true; if (deed && steps.length < MOST_STEPS) steps.push({ deed, values: {} }); continue; }
    if (/^(?:use\s+)?none\b/i.test(line)) { read = true; continue; }
    const v = /^(?:[-•]\s*)?\{?(text|name|number)\}?\s*[:=]\s*(.+)$/i.exec(line);
    if (v && steps.length) steps.at(-1).values[v[1].toLowerCase()] = v[2].trim().replace(/^["'“{]+|["'”}.]+$/g, '');
  }
  return read ? steps : null;
}

/** Only what the person said: a value whose words are not in the sentence is thrown out. null: a needed one is missing. */
export async function honest(step, text) {
  const said = (await simple(plain(text))).toLowerCase(), words = new Set(wordsOf(said).map(stem)), values = {};
  for (const gap of gapsOf(step.deed.say)) {
    const v = step.values[gap];
    if (v === undefined) return null;
    if (gap === 'number') {
      const n = Number(/^[\d.]+/.exec(String(v))?.[0] ?? (HAN.test(v) ? zhNumber(v) : number(v)));
      const all = said.match(/\d+(?:\.\d+)?|[a-z]+|[零〇一二两三四五六七八九十百]+/gi) ?? [], one = (w) => (HAN.test(w) ? zhNumber(w) : number(w));
      const there = all.some((w, k) => one(w) === n || (k + 1 < all.length && !HAN.test(w) && number(`${w} ${all[k + 1]}`) === n));
      if (!Number.isFinite(n) || !there) return null;
      values.number = n;
    } else {
      const flat = (await simple(v)).toLowerCase(), ok = HAN.test(flat) ? said.includes(flat.replace(/\s/g, '')) : wordsOf(flat).every((w) => words.has(stem(w)));
      if (!ok || !flat.trim() || [...flat].length > 60) return null;
      values[gap] = v;
    }
  }
  return { deed: step.deed, values };
}

/** One question to the model, and one more try when its reply cannot be read: [{ deed, values, sentence }]. [] when none fits. */
export async function choose(text, deeds, ctx) {
  let hint = '';
  for (let i = 0; i < 2; i++) {
    const reply = await ctx.write({ system: SYSTEM, want: `${menu(deeds)}\n\n${EXAMPLE}\n\nRequest: ${text}${hint}`, most: 200, asIs: true });
    const steps = readSteps(reply, deeds);
    if (steps) {
      const good = [];
      for (const s of steps) { const ok = await honest(s, text); if (!ok) { good.length = 0; break; } good.push({ ...ok, sentence: fill(ok.deed.say, ok.values, ok.deed.lang) }); }
      if (!steps.length || good.length) return good;
      hint = '\nYour last reply used words that are not in the request, or left out a gap. Try once more.';
    } else hint = '\nStart with USE and a number, or write NONE.';
  }
  return [];
}
