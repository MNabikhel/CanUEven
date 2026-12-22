// TOON, a short way to write data that some services answer in instead of JSON (Attio): indentation as in YAML,
// and a list of like things as a table, "deals[2]{id,name}:" with a line for each. https://toonformat.dev
// Only read, never strictly: what does not look like it gives null, and the answer stays plain text.
const HEAD = /^((?:"(?:[^"\\]|\\.)*"|[\w.$-]+)?)\[#?(\d+)([|\t]?)\](?:\{([^}]*)\})?:(?: (.*))?$/;
const PAIR = /^("(?:[^"\\]|\\.)*"|[\w.$-]+):(?: (.*))?$/;

function value(s) {
  const t = String(s ?? '').trim();
  if (/^"(?:[^"\\]|\\.)*"$/.test(t)) { try { return JSON.parse(t); } catch { return t.slice(1, -1); } }
  if (t === 'null') return null;
  if (t === 'true' || t === 'false') return t === 'true';
  return /^-?(?:0|[1-9]\d{0,14})(?:\.\d+)?$/.test(t) ? Number(t) : t;
}
const name = (s) => String(value(s));
function cells(line, by) {
  const out = []; let one = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted && c === '\\') { one += c + (line[++i] ?? ''); continue; }
    if (c === '"') quoted = !quoted;
    if (c === by && !quoted) { out.push(one); one = ''; } else one += c;
  }
  return [...out, one].map(value);
}

/** The data in a text, or null when it is not TOON. A line or two of plain words before it do not matter. */
export function fromToon(text) {
  const lines = String(text ?? '').replace(/\r/g, '').split('\n').filter((l) => l.trim()).map((l) => ({ in: l.match(/^ */)[0].length, s: l.trim() }));
  const first = lines.findIndex((l) => HEAD.test(l.s) && l.in === 0);
  if (first < 0 || lines.length > 20000 || !lines.some((l) => { const m = l.s.match(HEAD); return m && (m[4] !== undefined || Number(m[2]) > 0 || m[1]); })) return null;
  let at = lines.slice(0, first).every((l) => PAIR.test(l.s)) ? 0 : first, odd = 0;
  const put = (o, k, v) => { if (k !== '__proto__') o[k] = v; };
  function list(m, inside) {
    const by = m[3] || ',', n = Number(m[2]), out = [];
    if (m[5]) return cells(m[5], by);
    const names = m[4] === undefined ? null : cells(m[4], by).map(String);
    while (at < lines.length && lines[at].in > inside && out.length < n) {
      const l = lines[at];
      if (names) { at++; const c = cells(l.s, by), o = {}; names.forEach((k, i) => put(o, k, c[i] ?? null)); out.push(o); continue; }
      if (!/^-(?: |$)/.test(l.s)) { odd++; at++; continue; }
      const rest = l.s.slice(1).trim(), h = rest.match(HEAD);
      if (h && !h[1]) { at++; out.push(list(h, l.in)); } else if (h || PAIR.test(rest)) { lines[at] = { in: l.in + 2, s: rest }; out.push(object(l.in + 1)); } else { at++; out.push(value(rest)); }
    }
    return out;
  }
  function object(least) {
    const o = {}, inside = lines[at]?.in ?? 0;
    while (at < lines.length && lines[at].in >= least && lines[at].in <= inside) {
      const l = lines[at], h = l.s.match(HEAD), p = h ? null : l.s.match(PAIR);
      if (h) { at++; const v = list(h, l.in); if (!h[1] && !Object.keys(o).length && at >= lines.length) return v; put(o, h[1] ? name(h[1]) : 'items', v); continue; }
      at++;
      if (!p) { odd++; continue; }
      put(o, name(p[1]), p[2] === undefined ? (at < lines.length && lines[at].in > l.in ? object(l.in + 1) : {}) : value(p[2]));
    }
    return o;
  }
  const out = object(0);
  return at >= lines.length && odd <= 2 ? out : null;
}
