// CanUEven's own Chinese sentences for a Traditional reader: the characters, and the words Taiwan has of its own,
// as on the screens (glasses/traditional.js, whose character table only knows the screens' words). Never for an
// answer or for what a person wrote: what a sentence is filled in with only changes its characters.
import * as OpenCC from 'opencc-js';
import { TAIWAN } from '../glasses/traditional.js';

// The table for Traditional characters is large: 0.1 s and about 40 MB. It is made here only, for all who need it, and the
// first time somebody does.
let turn = null;
export const convert = (text) => (turn ??= OpenCC.Converter({ from: 'cn', to: 'tw' }))(text);
const HAN = /[\u3400-\u9fff]/;

/** A sentence, or what a function makes of its values: a Chinese value is set aside first. */
export function inTaiwan(make, ...values) {
  const kept = [];
  const aside = (v) => (typeof v === 'string' && HAN.test(v) ? `\u0001${kept.push(v) - 1}\u0001`
    : Array.isArray(v) ? v.map(aside) : v && Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, aside(x)])) : v);
  const said = typeof make === 'function' ? make(...values.map(aside)) : make;
  if (typeof said !== 'string') return said;
  return TAIWAN.reduce((t, [a, b]) => t.split(a).join(b), convert(said)).replace(/\u0001(\d+)\u0001/g, (all, i) => convert(kept[i]));
}
/** A table of sentences (strings and functions), each as inTaiwan says it. */
export const tableInTaiwan = (table) => Object.fromEntries(Object.entries(table).map(([key, v]) => [key,
  typeof v === 'string' ? inTaiwan(v) : typeof v === 'function' ? (...values) => inTaiwan(v, ...values) : v]));
