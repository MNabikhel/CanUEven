// Units: "how many ounces in 3 cups", "5 foot 11 in centimetres", "350 Fahrenheit in Celsius".
// Money is not a unit here: a rate is not something this computer knows. Units with two sizes
// say which one was taken (US cups); a US ton or a long ton, months and years are left to the model.
import { frac, add, sub, mul, div, less, same, isWhole, show, asFraction, fromDecimal, round, enNumber, zhNumber, ZERO } from './numbers.mjs';
import { first } from './sums.mjs';

const U = {};
/** key, kind, how many of the base unit, sign or words shown (one, many), Chinese, names said in English, in Chinese */
const unit = (key, kind, size, one, many, zh, en, cn = zh) => { U[key] = { key, kind, size: typeof size === 'string' ? fromDecimal(size) : size, one, many: many || one, zh, en: en.split('|'), cn: cn.split('|') }; };
unit('mm', 'length', '0.001', 'mm', '', '毫米', 'millimeter|millimeters|millimetre|millimetres|mm');
unit('cm', 'length', '0.01', 'cm', '', '厘米', 'centimeter|centimeters|centimetre|centimetres|cm|cms', '厘米|公分');
unit('m', 'length', '1', 'm', '', '米', 'meter|meters|metre|metres|m', '米|公尺');
unit('km', 'length', '1000', 'km', '', '公里', 'kilometer|kilometers|kilometre|kilometres|km|kms|k', '公里|千米');
unit('in', 'length', '0.0254', 'inch', 'inches', '英寸', 'inch|inches|in', '英寸|英吋');
unit('ft', 'length', '0.3048', 'foot', 'feet', '英尺', 'foot|feet|ft', '英尺|英呎');
// 码 is a shoe size and a speed as well, so it is not understood in Chinese
unit('yd', 'length', '0.9144', 'yard', 'yards', '码', 'yard|yards|yd|yds', '');
unit('mi', 'length', '1609.344', 'mile', 'miles', '英里', 'mile|miles|mi', '英里|英哩');
unit('nmi', 'length', '1852', 'nautical mile', 'nautical miles', '海里', 'nautical mile|nautical miles');
unit('mg', 'weight', '0.000001', 'mg', '', '毫克', 'milligram|milligrams|mg');
unit('g', 'weight', '0.001', 'g', '', '克', 'gram|grams|gramme|grammes|g|gm', '克|公克');
unit('kg', 'weight', '1', 'kg', '', '公斤', 'kilogram|kilograms|kilo|kilos|kg|kgs', '公斤|千克');
unit('t', 'weight', '1000', 'metric ton', 'metric tons', '吨', 'tonne|tonnes|metric ton|metric tons', '吨|公吨');
unit('oz', 'weight', '0.028349523125', 'ounce', 'ounces', '盎司', 'ounce|ounces|oz', '盎司');
unit('lb', 'weight', '0.45359237', 'pound', 'pounds', '磅', 'pound|pounds|lb|lbs');
unit('st', 'weight', '6.35029318', 'stone', '', '英石', 'stone|stones');
unit('jin', 'weight', '0.5', '斤', '', '斤', '', '斤|市斤');
unit('liang', 'weight', '0.05', '两', '', '两', '', '两');
unit('ml', 'volume', '0.001', 'ml', '', '毫升', 'milliliter|milliliters|millilitre|millilitres|ml|mls|cc');
unit('cl', 'volume', '0.01', 'cl', '', '厘升', 'centiliter|centiliters|centilitre|centilitres|cl');
unit('dl', 'volume', '0.1', 'dl', '', '分升', 'deciliter|deciliters|decilitre|decilitres|dl');
unit('l', 'volume', '1', 'L', '', '升', 'liter|liters|litre|litres|l', '升|公升');
unit('tsp', 'volume', '0.00492892159375', 'teaspoon', 'teaspoons', '茶匙', 'teaspoon|teaspoons|tsp|tsps|tea spoon|tea spoons', '茶匙|小勺');
unit('tbsp', 'volume', '0.01478676478125', 'tablespoon', 'tablespoons', '汤匙', 'tablespoon|tablespoons|tbsp|tbsps|table spoon|table spoons', '汤匙|大勺');
unit('floz', 'volume', '0.0295735295625', 'US fluid ounce', 'US fluid ounces', '美制液盎司', 'fluid ounce|fluid ounces|fl oz|us fluid ounce|us fluid ounces', '液盎司|液体盎司|流体盎司');
unit('cup', 'volume', '0.2365882365', 'US cup', 'US cups', '美制杯', 'cup|cups|us cup|us cups', '杯|量杯');
unit('pt', 'volume', '0.473176473', 'US pint', 'US pints', '美制品脱', 'pint|pints|us pint|us pints', '品脱');
unit('qt', 'volume', '0.946352946', 'US quart', 'US quarts', '美制夸脱', 'quart|quarts|us quart|us quarts', '夸脱');
unit('gal', 'volume', '3.785411784', 'US gallon', 'US gallons', '美制加仑', 'gallon|gallons|us gallon|us gallons', '加仑|美制加仑');
unit('ukfloz', 'volume', '0.0284130625', 'UK fluid ounce', 'UK fluid ounces', '英制液盎司', 'imperial fluid ounce|imperial fluid ounces|uk fluid ounce|uk fluid ounces');
unit('ukpt', 'volume', '0.56826125', 'UK pint', 'UK pints', '英制品脱', 'imperial pint|imperial pints|uk pint|uk pints|british pint|british pints');
unit('ukqt', 'volume', '1.1365225', 'UK quart', 'UK quarts', '英制夸脱', 'imperial quart|imperial quarts|uk quart|uk quarts');
unit('ukgal', 'volume', '4.54609', 'UK gallon', 'UK gallons', '英制加仑', 'imperial gallon|imperial gallons|uk gallon|uk gallons|british gallon|british gallons');
unit('sqcm', 'area', '0.0001', 'cm²', '', '平方厘米', 'square centimeter|square centimeters|square centimetre|square centimetres|sq cm', '平方厘米|平方公分');
unit('sqm', 'area', '1', 'm²', '', '平方米', 'square meter|square meters|square metre|square metres|sq m|sqm|m2|m²', '平方米|平米|平方公尺');
unit('sqkm', 'area', '1000000', 'km²', '', '平方公里', 'square kilometer|square kilometers|square kilometre|square kilometres|sq km|km2|km²');
unit('sqin', 'area', '0.00064516', 'square inch', 'square inches', '平方英寸', 'square inch|square inches|sq in');
unit('sqft', 'area', '0.09290304', 'square foot', 'square feet', '平方英尺', 'square foot|square feet|sq ft|sqft');
unit('sqyd', 'area', '0.83612736', 'square yard', 'square yards', '平方码', 'square yard|square yards|sq yd');
unit('sqmi', 'area', '2589988.110336', 'square mile', 'square miles', '平方英里', 'square mile|square miles|sq mi');
unit('acre', 'area', '4046.8564224', 'acre', 'acres', '英亩', 'acre|acres');
unit('ha', 'area', '10000', 'hectare', 'hectares', '公顷', 'hectare|hectares|ha');
unit('mu', 'area', frac(2000, 3), '亩', '', '亩', '', '亩');
unit('kmh', 'speed', frac(5, 18), 'km/h', '', '公里/小时', 'kilometers per hour|kilometres per hour|kilometer per hour|kilometre per hour|kilometers an hour|kilometres an hour|km/h|kmh|kph|km per hour|k p h', '公里每小时|千米每小时|公里/小时|km/h');
unit('mph', 'speed', '0.44704', 'mph', '', '英里/小时', 'miles per hour|mile per hour|miles an hour|mph|m p h', '英里每小时|英里/小时|mph');
unit('ms', 'speed', '1', 'm/s', '', '米/秒', 'meters per second|metres per second|meters a second|metres a second|m/s', '米每秒|米/秒');
unit('kn', 'speed', frac(463, 900), 'knot', 'knots', '节', 'knot|knots');
unit('psi', 'pressure', '6894.757293168', 'psi', '', 'psi', 'psi|pounds per square inch|p s i');
unit('bar', 'pressure', '100000', 'bar', '', '巴', 'bar|bars');
unit('kpa', 'pressure', '1000', 'kPa', '', '千帕', 'kilopascal|kilopascals|kpa', '千帕');
unit('s', 'time', '1', 'second', 'seconds', '秒', 'second|seconds|sec|secs', '秒|秒钟');
unit('min', 'time', '60', 'minute', 'minutes', '分钟', 'minute|minutes|min|mins', '分钟|分');
unit('h', 'time', '3600', 'hour', 'hours', '小时', 'hour|hours|hr|hrs', '小时|个小时|钟头|个钟头');
unit('d', 'time', '86400', 'day', 'days', '天', 'day|days', '天|日');
unit('wk', 'time', '604800', 'week', 'weeks', '周', 'week|weeks', '周|星期|个星期|礼拜|个礼拜');
unit('c', 'heat', '1', '°C', '', '°C', 'celsius|centigrade|degrees celsius|degree celsius|degrees centigrade|degrees c|°c|c|° c|°celsius|° celsius', '摄氏度|摄氏|度摄氏|℃|°c');
unit('f', 'heat', '1', '°F', '', '°F', 'fahrenheit|degrees fahrenheit|degree fahrenheit|degrees f|°f|f|° f|°fahrenheit|° fahrenheit', '华氏度|华氏|度华氏|℉|°f');
unit('kelvin', 'heat', '1', 'K', '', 'K', 'kelvin|kelvins|degrees kelvin', '开尔文|开氏度');
const EN = new Map(Object.values(U).flatMap((u) => u.en.filter(Boolean).map((n) => [n, u])));
const ZH = new Map(Object.values(U).flatMap((u) => u.cn.filter(Boolean).map((n) => [n, u])));
const UK = { floz: 'ukfloz', pt: 'ukpt', qt: 'ukqt', gal: 'ukgal' };
// The same Chinese word means another size in Taiwan and Hong Kong.
const MAINLAND = new Set(['jin', 'liang', 'mu']);

// What a cup (237 ml) of it weighs, in grams: the values usual in American kitchens.
const CUP_OF = { __proto__: null, flour: 125, 'all purpose flour': 125, 'plain flour': 125, sugar: 200, 'white sugar': 200, 'granulated sugar': 200, 'brown sugar': 220, 'powdered sugar': 120, 'icing sugar': 120,
  butter: 227, honey: 340, milk: 244, water: 236.6, rice: 185, 'white rice': 185, oats: 80, 'rolled oats': 80, 'cocoa powder': 85, cocoa: 85, 'olive oil': 216, 'vegetable oil': 218, oil: 218 };
const ZH_FOOD = { 面粉: 'flour', 糖: 'sugar', 白糖: 'sugar', 白砂糖: 'sugar', 红糖: 'brown sugar', 糖粉: 'powdered sugar', 黄油: 'butter', 蜂蜜: 'honey', 牛奶: 'milk', 水: 'water', 燕麦: 'oats', 可可粉: 'cocoa powder', 橄榄油: 'olive oil', 植物油: 'oil', 油: 'oil' };

const enUnit = (s) => EN.get(s.replace(/^(?:the|full|whole) /, '').replace(/^(feet) and inches$|^(pounds) and ounces$|^(hours) and minutes$|^(stones?) and pounds$/, '$1$2$3$4')) ?? null;
/** "3 cups", "5 foot 11", "6 pounds 3 ounces", "half a cup", "a cup and a half": { parts: [{ n, unit, said }] } or null. */
function enQuantity(text) {
  let s = text.replace(/^(?:the |about |a full )/, '').trim(), m;
  if ((m = s.match(/^(\d+)\s?'\s?(\d+(?:\.\d+)?)?\s?(?:"|'')?$/))) return pair(m[1], 'ft', m[2], 'in');
  if ((m = s.match(/^(.+) (foot|feet|ft) (?:and )?([a-z\d.]+)$/))) return pair(m[1], 'ft', m[3], 'in');
  if ((m = s.match(/^(.+) (stone|pounds?|lbs?) ([a-z\d.]+)$/))) return m[2] === 'stone' ? pair(m[1], 'st', m[3], 'lb') : pair(m[1], 'lb', m[3], 'oz');
  if ((m = s.match(/^(.+?) (feet|foot|ft|pounds?|lbs?|stones?|hours?|minutes?|days?|weeks?) (?:and )?(.+) (inch|inches|in|ounces?|oz|pounds?|lbs?|minutes?|seconds?|hours?|days?)$/)) && enUnit(m[2]) && enUnit(m[4])) return pair(m[1], enUnit(m[2]).key, m[3], enUnit(m[4]).key);
  // "a cup and a half", "half a cup", "half cup", "three quarters of a cup"
  if ((m = s.match(/^(?:an?|one) (.+?) and (an? half|an? quarter|three quarters)$/)) && enUnit(m[1])) return amount(`one and ${m[2]}`, m[1]);
  if ((m = s.match(/^(half|quarter) (?:of )?(?:an? )?(.+)$/)) && enUnit(m[2])) return amount(`a ${m[1]}`, m[2]);
  if ((m = s.match(/^(.+?) (?:of )?an? (.+)$/)) && enUnit(m[2]) && /half|quarter|third|fifth|tenth|eighth|\/|[½¼¾⅓⅔⅛]/.test(m[1])) return amount(m[1], m[2]);
  if ((m = s.match(/^(an?|one single) (.+)$/)) && enUnit(m[2])) return amount('one', m[2]);
  if ((m = s.match(/^((?:minus |negative |-)?\d[\d,.]*)\s?([a-z°²/ ]+\d?)$/)) && enUnit(m[2])) return amount(m[1], m[2]);
  const words = s.split(' ');
  for (let i = 1; i < words.length; i++) {                                 // the longest unit wins: "nautical miles", not "miles"
    const u = words.slice(i).join(' '), n = words.slice(0, i).join(' ');
    if (enUnit(u) && enNumber(n)) return amount(n, u);
  }
  return null;
}
function amount(n, name) {
  const value = enNumber(n), u = enUnit(name);
  if (!value || !u || (value.n < 0n && u.kind !== 'heat')) return null;
  // one letter is a unit only right after a figure: "5 m", not "five m"
  if (/^[a-z]$/.test(name) && !/\d$/.test(n)) return null;
  return { value, unit: u, parts: [[value, u]] };
}
const SMALLER = { ft: { in: 12 }, lb: { oz: 16 }, st: { lb: 14 }, h: { min: 60, s: 3600 }, min: { s: 60 }, d: { h: 24, min: 1440 }, wk: { d: 7, h: 168 } };
function pair(a, big, b, small) {
  const x = enNumber(a === 'a' || a === 'an' ? 'one' : a), y = b === undefined ? ZERO : enNumber(b);
  if (!x || !y || !isWhole(x) || x.n < 0n || y.n < 0n || !SMALLER[big]?.[small] || !less(y, frac(SMALLER[big][small]))) return null;
  return { value: add(x, div(y, frac(SMALLER[big][small]))), unit: U[big], parts: b === undefined ? [[x, U[big]]] : [[x, U[big]], [y, U[small]]] };
}
function zhQuantity(s) {
  let m;
  if ((m = s.match(/^零下(.+)$/))) return /氏/.test(m[1]) ? zhQuantity(m[1].replace(/^(华氏|摄氏)?/, '$1负')) : zhQuantity(`摄氏负${m[1]}`);
  if ((m = s.match(/^([一二两1-9])米([一二三四五六七八九]|\d{1,2})$/))) { const v = zhNumber(m[2]), value = add(zhNumber(m[1]), div(v, frac(m[2].length > 1 ? 100 : 10))); return m[2] === '0' ? null : { value, unit: U.m, parts: [[value, U.m]] }; }
  if ((m = s.match(/^(华氏|摄氏)(?:温度)?(.+?)度?$/))) { const value = zhNumber(m[2]); return value && { value, unit: ZH.get(m[1]), parts: [[value, ZH.get(m[1])]] }; }
  if ((m = s.match(/^(.+?)英尺(.+?)(?:英寸|英吋)?$/)) && zhNumber(m[1]) && zhNumber(m[2])) return pair(show(zhNumber(m[1])).text, 'ft', show(zhNumber(m[2])).text, 'in');
  if ((m = s.match(/^半(?:个)?(.+)$/)) && ZH.get(m[1])) return { value: frac(1, 2), unit: ZH.get(m[1]), parts: [[frac(1, 2), ZH.get(m[1])]] };
  if ((m = s.match(/^(.+?)(?:个)?半(.+)$/)) && ZH.get(m[2]) && zhNumber(m[1]) && isWhole(zhNumber(m[1]))) { const value = add(zhNumber(m[1]), frac(1, 2)); return { value, unit: ZH.get(m[2]), parts: [[value, ZH.get(m[2])]] }; }
  for (let i = s.length - 1; i > 0; i--) {
    const u = ZH.get(s.slice(i).toLowerCase()), value = u && zhNumber(s.slice(0, i));
    if (value && s.slice(0, i) !== '半' && (value.n >= 0n || u.kind === 'heat')) return longest(s, i, value, u);
  }
  return null;
}
/** 平方米 rather than 米, when the longer name is there as well. */
function longest(s, i, value, u) {
  for (let j = 1; j < i; j++) { const v = ZH.get(s.slice(j).toLowerCase()), n = v && zhNumber(s.slice(0, j)); if (n) return { value: n, unit: v, parts: [[n, v]] }; }
  return { value, unit: u, parts: [[value, u]] };
}

// ---- working it out -------------------------------------------------------------------------
const COOKING = new Set(['cup', 'tsp', 'tbsp', 'pt', 'qt', 'gal', 'floz', 'in']);
function count(n, u) {
  const third = n.d === 3n || n.d === 6n, small = n.d === 2n || n.d === 4n || n.d === 8n;
  return third || (small && COOKING.has(u.key)) ? asFraction(n) : show(n).text;
}
const named = (n, u, text, zh) => `${text}${zh ? (/^[°K]/.test(u.zh) ? '' : ' ') : /^°/.test(u.one) ? '' : ' '}${zh ? u.zh : same(n, frac(1)) || (n.n > 0n && !less(frac(1), n) && !text.includes('.')) ? u.one : u.many}`;
const shown = (parts, zh) => parts.map(([n, u]) => named(n, u, count(n, u), zh)).join(' ');
/** The number to show: whole numbers and short decimals as they are, others with four figures. */
function result(q, heat) {
  if (heat) { const r = show(round(q, 1)); return { ...r, exact: same(round(q, 1), q) }; }
  const plain = show(q, { places: 3 });
  if (plain.exact && plain.text.replace(/\D/g, '').length <= 8) return plain;
  const r = round(q, 0);
  return less(frac(1000), q) ? { text: show(r).text, exact: same(r, q) } : show(q, { digits: 4 });
}
function heat(value, from, to) {
  const c = from === 'c' ? value : from === 'f' ? mul(sub(value, frac(32)), frac(5, 9)) : sub(value, fromDecimal('273.15'));
  if (less(c, frac(-27315, 100))) return null;                            // colder than is possible
  return to === 'c' ? c : to === 'f' ? add(mul(c, frac(9, 5)), frac(32)) : add(c, fromDecimal('273.15'));
}
function convert(q, to, { zh, taiwan }) {
  let from = q.unit;
  if (!to || (taiwan && (MAINLAND.has(from.key) || MAINLAND.has(to.key)))) return null;
  // an ounce is a fluid ounce where the other side is a volume
  if (from.key === 'oz' && to.kind === 'volume') { from = U.floz; q = { ...q, unit: from, parts: q.parts.map(([n]) => [n, U.floz]) }; }
  if (to.key === 'oz' && from.kind === 'volume') to = from.key.startsWith('uk') ? U.ukfloz : U.floz;
  if (from.kind !== to.kind || (from.key === to.key && q.parts.length === 1)) return null;
  if (from.kind === 'heat') {
    const v = heat(q.value, from.key, to.key);
    if (!v) return null;
    const r = result(v, true);
    return `${shown(q.parts, zh)} ${r.exact ? '=' : '≈'} ${r.text}${/^[°]/.test(to.zh) ? '' : ' '}${to.zh}`;
  }
  const value = div(mul(q.value, from.size), to.size), r = result(value);
  if (!less(value, frac(10n ** 15n)) || less(value, frac(1, 1000000)) && value.n) return null;
  const lines = [`${shown(q.parts, zh)} ${r.exact ? '=' : '≈'} ${named(value, to, COOKING.has(to.key) && r.exact ? count(value, to) : r.text, zh)}`];
  // what a person would say: 5 feet 11 inches, 2 pounds 3 ounces, 14 weeks 2 days, 1 hour 30 minutes
  const small = { ft: 'in', lb: 'oz', st: 'lb', wk: 'd', h: 'min', d: 'h', min: 's' }[to.key];
  if (small && !isWhole(value) && less(value, frac(10000))) {
    const per = BigInt(SMALLER[to.key][small]), exact = frac(value.n * per, value.d), places = to.kind === 'time' ? 0 : 1, all = round(exact, places);
    const big = all.n / (all.d * per), rest = sub(all, frac(big * per));
    const text = !big || !rest.n ? '' : [big ? named(frac(big), to, show(frac(big)).text, zh) : '', rest.n ? named(rest, U[small], show(rest).text, zh) : ''].filter(Boolean).join(' ');
    if (text && to.key === 'ft') lines.unshift(`${shown(q.parts, zh)} ${same(all, exact) ? '=' : '≈'} ${text}`, `${r.exact ? '=' : '≈'} ${lines.pop().split(/ [=≈] /)[1]}`);     // nobody is 5.906 feet tall
    else if (text) lines.push(`${same(all, exact) ? '=' : '≈'} ${text}`);
  }
  // pints and gallons are bigger in Britain
  if ((UK[from.key] || UK[to.key]) && !from.key.startsWith('uk') && !to.key.startsWith('uk') && ![from, to].some((u) => ['cup', 'tsp', 'tbsp'].includes(u.key))) {
    const f = U[UK[from.key]] ?? from, t = U[UK[to.key]] ?? to, v = div(mul(q.value, f.size), t.size);
    if (!same(v, value)) { const x = result(v); lines.push(`${shown([[q.value, f]], zh)} ${x.exact ? '=' : '≈'} ${named(v, t, x.text, zh)}`); }
  }
  return lines.join('\n');
}
/** "2 cups of flour in grams": no exact answer, and it says so. */
function food(q, name, to, { zh }) {
  const cup = CUP_OF[name];
  if (!cup || !to || !['volume', 'weight'].includes(q.unit.kind) || q.parts.length !== 1) return null;
  const oz = [q.unit.key, to.key].some((k) => k === 'oz' || k === 'floz');
  if (oz || q.unit.kind === to.kind || !['volume', 'weight'].includes(to.kind)) return null;
  const perLitre = div(div(fromDecimal(String(cup)), frac(1000)), U.cup.size);
  const value = q.unit.kind === 'volume' ? div(mul(mul(q.value, q.unit.size), perLitre), to.size) : div(div(mul(q.value, q.unit.size), perLitre), to.size);
  const text = to.key === 'g' || to.key === 'ml' ? (() => { const step = less(value, frac(300)) ? 1n : 5n; return show(mul(round(div(value, frac(step)), 0), frac(step))).text; })() : show(value, { digits: 2 }).text;
  if (text === '0') return null;
  const food = zh ? Object.keys(ZH_FOOD).find((k) => ZH_FOOD[k] === name) : name;
  return zh ? `${shown(q.parts, zh)}${food} ≈ ${text} ${to.zh}\n（按一杯约 ${cup} 克算）` : `${shown(q.parts, zh)} of ${food} ≈ ${named(value, to, text, false)}\n(at about ${cup} g a cup)`;
}

/** An English sentence without its "what is"; null when it is not about units. */
export function enUnits(s, ctx = {}) {
  const now = (q, u, of) => { const quantity = enQuantity(q), to = enUnit(u); return quantity && to && (of ? food(quantity, of, to, ctx) : convert(quantity, to, ctx)); };
  let m;
  if ((m = first(s, 'how many (?<to>[a-z° ]+?) (?:of (?<of>[a-z -]+?) )?(?:are |is |go |fit )?(?:there |that )?(?:in|into|to|make|makes|make up) (?<q>.+?)(?: of (?<of2>[a-z -]+))?', 'how many (?<to>[a-z° ]+?) (?:is|are|equals?|does) (?<q>.+?)(?: of (?<of2>[a-z -]+?))?(?: equal| make)?', 'how many (?<to>[a-z° ]+?) does (?<q>.+?) have'))) {
    if (m.of && m.of2) return null;
    const of = (m.of ?? m.of2)?.replace('-', ' ');
    if (/^degrees?$/.test(m.to)) return null;
    const hit = now(m.q, m.to, of);
    if (hit) return hit;
  }
  // 100 degrees in Celsius can only have been Fahrenheit
  if ((m = first(s, '(?:convert )?(?<n>.+?)(?: degrees?|°) (?:in|to|into|as) (?:degrees )?(?<to>celsius|centigrade|fahrenheit|c|f)'))) {
    const n = enNumber(m.n), to = enUnit(m.to);
    if (n) return convert({ value: n, unit: to.key === 'c' ? U.f : U.c, parts: [[n, to.key === 'c' ? U.f : U.c]] }, to, ctx);
  }
  if ((m = first(s, '(?:how do (?:you|i) convert |how (?:much|long|far|tall|heavy|hot|cold|fast|big) (?:is|are) |convert |change |turn )?(?<q>.+?)(?: of (?<of>[a-z -]+?))? (?:in|to|into|as|equals how many|is how many|equal to how many) (?<to>[a-z°²/ ]+\\d?)'))) {
    const hit = now(m.q, m.to, m.of?.replace('-', ' '));
    if (hit) return hit;
  }
  if ((m = first(s, '(?:convert |change )?(?<q>.+) in (?<to>[a-z°²/ ]+)'))) return now(m.q, m.to);      // "5 in in cm"
  return null;
}
/** A Chinese sentence (simplified), whole. */
export function zhUnits(text, ctx = {}) {
  const s = text.replace(/\s+/g, '').replace(/(华氏|摄氏)(多少|几)度$/, '$2$1度'), m = first(s, '(?:把)?(?<q>.+?)(?:是|等于|有|合|换算成|换成|转换成|转成|相当于|=)(?:多少|几)?(?:个)?(?<to>[^\\d多少几]+)', '(?<q>.+?)(?:多少|几)(?:个)?(?<to>[^\\d多少几]+)');
  if (!m) return null;
  const to = ZH.get(m.to.toLowerCase());
  if (!to) return null;
  const q = zhQuantity(m.q);
  if (q) return convert(q, to, { ...ctx, zh: true });
  for (const name of Object.keys(ZH_FOOD).sort((a, b) => b.length - a.length)) if (m.q.endsWith(name)) { const x = zhQuantity(m.q.slice(0, -name.length).replace(/的$/, '')); return x && food(x, ZH_FOOD[name], to, { ...ctx, zh: true }); }
  return null;
}
