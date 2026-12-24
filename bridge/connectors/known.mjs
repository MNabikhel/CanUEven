// What services document about themselves and a tool's name does not say. Read on 22 December 2026 in their
// public pages and source (docs/other-services.md lists the help pages).
import { oneLine } from './rules.mjs';

const isThing = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** It only prepares a change: the service saves it after a press in its own app (Any.do). */
export const onlyPrepares = (tool) => /(?:^|[_-])preview$/i.test(tool?.name ?? '') && tool?.annotations?.readOnlyHint !== true;

/** A line that belongs under "Do this?" although it is no field: what this would do that nobody expects. '' when there is nothing. */
export function careful(tool, args = {}) {
  if (onlyPrepares(tool)) return 'This only prepares it. It is saved after a press in the service\'s own app.';
  if (/(?:^|_)HassTurnOff$/i.test(tool.name)) {
    // Home Assistant: turning a lock "off" opens it. Said unless it surely is about something else.
    const kinds = [].concat(args.domain ?? []).map((d) => String(d).toLowerCase());
    if (!kinds.length || kinds.includes('lock')) return 'Careful: for a lock, "off" means UNLOCK the door.';
  }
  // "on" locks a lock and opens a blind: "Turn on: Front door" says neither
  if (/(?:^|_)HassTurnOn$/i.test(tool.name)) {
    const kinds = [].concat(args.domain ?? []).map((d) => String(d).toLowerCase()), name = String(args.name ?? '');
    if (kinds.includes('lock') || (!kinds.length && /\block\b|door/i.test(name))) return 'For a lock, "on" means: lock it.';
    if (kinds.includes('cover') || (!kinds.length && /blind|curtain|shutter|garage|gate/i.test(name))) return 'For blinds and gates, "on" means: open.';
  }
  return '';
}

/** What an answer says that only looks like a yes: { why } when it was not done, { later: true } when it is not done yet, or null. */
export function notDone(data) {
  if (!isThing(data)) return null;
  const said = (v) => oneLine(typeof v === 'string' ? v : v?.message ?? v?.reason ?? v?.error ?? '', 200);
  if (data.object === 'async_task' || isThing(data.async_task)) { const t = data.async_task ?? data; return t.status === 'succeeded' ? null : t.status === 'failed' ? { why: said(t.error) } : { later: true }; }
  if (data.error) return { why: said(data.error) };
  if (data.success === false || data.ok === false) return { why: said(data.message ?? '') };
  if (Array.isArray(data.failures) && data.failures.length) return { why: said(data.failures[0]) };
  const failed = isThing(data.data) && Array.isArray(data.data.failed) ? data.data.failed.map((x) => x?.name).filter(Boolean).join(', ') : '';
  if (/^partial/.test(data.response_type ?? '') && failed) return { partly: oneLine(failed, 150) };
  if (Number(data.failureCount) > 0 || data.response_type === 'error') return { why: said(data.speech?.plain?.speech ?? '') };
  if (failed && /action_done$/.test(data.response_type ?? '')) return { partly: oneLine(failed, 150) };
  // Any.do: { message: "OK", data } or { message: <what went wrong>, data }
  if (typeof data.message === 'string' && Object.hasOwn(data, 'data') && Object.keys(data).length === 2 && !/^ok\b/i.test(data.message)) return { why: said(data.message) };
  return null;
}
/** Why a service refused, for a person: the sentence in its JSON, and none of what is for programs. */
export function whyNot(data, text) {
  let d = data; if (!isThing(d)) { try { d = JSON.parse(text); } catch { d = null; } }
  const v = isThing(d) ? d.error ?? d.message ?? d.reason ?? d.err : null, said = typeof v === 'string' ? v : v?.message ?? v?.reason ?? (/^\s*[{[]/.test(text ?? '') ? '' : text);
  if (/MatchFailed/.test(said ?? '')) return 'nothing there has that name';
  return oneLine(String(said ?? '').replace(/<[^<>]*>?/g, ' '), 300);
}
/** Words for a search that wants them in its own form. Intercom documents "object_type:conversations q:refund". */
export const searchWords = (tool, q) => (/object_type:conversations/.test(`${tool.about ?? tool.description ?? ''}`) ? `object_type:conversations q:${q}` : q);
