// Reads the text out of a Word file (.docx) without a package. A .docx is a ZIP file with the
// text in word/document.xml: this unpacks that part (and the numbering and notes that go with it)
// and walks through its marks. Numbers Word puts in front of clauses by itself ("3.1") are not in
// the text, so they are counted here the way Word counts them. Macros, pictures and links are left alone.
import zlib from 'node:zlib';

const MOST_PART = 40 * 1024 * 1024;       // bytes one part may unpack to
const broken = () => Object.assign(new Error('not a Word file'), { say: 'broken' });

/** The parts of a ZIP file: get(name) -> its bytes, or null. */
export function openZip(buf) {
  let end = buf.length - 22;
  while (end >= 0 && end > buf.length - 66000 && buf.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0 || buf.readUInt32LE(end) !== 0x06054b50) throw broken();
  const parts = new Map();
  let at = buf.readUInt32LE(end + 16);
  for (let i = buf.readUInt16LE(end + 10); i > 0 && at + 46 <= buf.length && buf.readUInt32LE(at) === 0x02014b50; i--) {
    const names = buf.readUInt16LE(at + 28), more = buf.readUInt16LE(at + 30), note = buf.readUInt16LE(at + 32);
    const name = buf.toString('utf8', at + 46, at + 46 + names).replace(/\\/g, '/');
    parts.set(name, { locked: buf.readUInt16LE(at + 8) & 1, how: buf.readUInt16LE(at + 10), size: buf.readUInt32LE(at + 20), at: buf.readUInt32LE(at + 42) });
    at += 46 + names + more + note;
  }
  return {
    names: [...parts.keys()],
    has: (name) => parts.has(name),
    get(name) {
      const p = parts.get(name);
      if (!p) return null;
      if (p.locked) throw Object.assign(new Error('locked'), { say: 'password' });
      if (p.at + 30 > buf.length || buf.readUInt32LE(p.at) !== 0x04034b50) throw broken();
      const from = p.at + 30 + buf.readUInt16LE(p.at + 26) + buf.readUInt16LE(p.at + 28), data = buf.subarray(from, from + p.size);
      if (p.how === 0) return data;
      if (p.how !== 8) throw broken();
      try { return zlib.inflateRawSync(data, { maxOutputLength: MOST_PART }); } catch (e) {
        throw e.code === 'ERR_BUFFER_TOO_LARGE' ? Object.assign(new Error('too big'), { say: 'tooBig' }) : broken();
      }
    },
  };
}

const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescape = (s) => s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(\w+));/gi, (all, hex, dec, name) => {
  if (name) return ENTITY[name] ?? all;
  const n = hex ? parseInt(hex, 16) : Number(dec);
  return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
});
/** Walks through XML: open(name, attribute reader), close(name), text(words). Names without their prefix. */
export function walkXml(xml, { open = () => {}, close = () => {}, text = () => {} }) {
  let at = 0;
  while (at < xml.length) {
    const lt = xml.indexOf('<', at);
    if (lt < 0) { text(unescape(xml.slice(at))); return; }
    if (lt > at) text(unescape(xml.slice(at, lt)));
    if (xml.startsWith('<!--', lt)) { const e = xml.indexOf('-->', lt); at = e < 0 ? xml.length : e + 3; continue; }
    if (xml.startsWith('<![CDATA[', lt)) { const e = xml.indexOf(']]>', lt), to = e < 0 ? xml.length : e; text(xml.slice(lt + 9, to)); at = to + 3; continue; }
    let gt = lt + 1;                                                       // a ">" may stand in a value
    for (let q = ''; gt < xml.length; gt++) { const c = xml[gt]; if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '>') break; }
    const tag = xml.slice(lt + 1, gt);
    at = gt + 1;
    if (tag[0] === '?' || tag[0] === '!') continue;
    if (tag[0] === '/') { close(tag.slice(1).trim().replace(/^.*:/, '')); continue; }
    const name = tag.match(/^[^\s/]+/)?.[0].replace(/^.*:/, '') ?? '';
    open(name, (key) => { const m = tag.match(new RegExp(`\\s(?:[\\w-]+:)?${key}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`)); return m ? unescape(m[1] ?? m[2]) : undefined; });
    if (tag.endsWith('/')) close(name);
  }
}

// ---- the numbers Word writes by itself ----------------------------------------------------
// a damaged or hostile file can hold any number: Word has nine levels, and counts to 32767
const levelOf = (v) => (/^[0-8]$/.test(v ?? '') ? Number(v) : 0), startOf = (v) => (/^\d{1,5}$/.test(v ?? '') ? Number(v) : 1);
const roman = (n) => { if (n > 3999) return String(n); let out = ''; for (const [v, s] of [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]) while (n >= v) { out += s; n -= v; } return out; };
const letters = (n) => n < 1 ? '' : String.fromCharCode(97 + (n - 1) % 26).repeat(Math.min(5, Math.floor((n - 1) / 26) + 1));
const zhNumber = (n) => { const d = '零一二三四五六七八九'; return n < 10 ? d[n] : n < 20 ? `十${n % 10 ? d[n % 10] : ''}` : n < 100 ? `${d[Math.floor(n / 10)]}十${n % 10 ? d[n % 10] : ''}` : String(n); };
const written = (n, how) => ({ lowerLetter: () => letters(n), upperLetter: () => letters(n).toUpperCase(), lowerRoman: () => roman(n), upperRoman: () => roman(n).toUpperCase(), decimalZero: () => String(n).padStart(2, '0'),
  chineseCounting: () => zhNumber(n), chineseCountingThousand: () => zhNumber(n), japaneseCounting: () => zhNumber(n), taiwaneseCountingThousand: () => zhNumber(n), ideographTraditional: () => '甲乙丙丁戊己庚辛壬癸'[n - 1] ?? String(n) }[how] ?? (() => String(n)))();

function readNumbering(xml) {
  const kinds = new Map(), lists = new Map();
  let kind = null, level = null, list = null, over = null;
  if (xml) walkXml(xml, {
    open(name, a) {
      if (name === 'abstractNum') kinds.set(a('abstractNumId'), kind = { levels: [] });
      else if (name === 'num') lists.set(a('numId'), list = { kind: '', starts: {} });
      else if (name === 'abstractNumId' && list) list.kind = a('val');
      else if (name === 'lvlOverride') over = levelOf(a('ilvl'));
      else if (name === 'startOverride' && list && over !== null) list.starts[over] = startOf(a('val'));
      else if (name === 'lvl' && kind && !list) kind.levels[levelOf(a('ilvl'))] = level = { start: 1, how: 'decimal', text: '', style: '' };
      else if (level && !list) {
        if (name === 'start') level.start = startOf(a('val'));
        else if (name === 'numFmt') level.how = a('val');
        else if (name === 'lvlText') level.text = a('val') ?? '';
        else if (name === 'pStyle') level.style = a('val');
      }
    },
    close(name) { if (name === 'lvl') level = null; else if (name === 'abstractNum') kind = null; else if (name === 'num') list = null; else if (name === 'lvlOverride') over = null; },
  });
  const counts = new Map(), restarted = new Set();
  return {
    /** The number in front of the next paragraph of this list, or ''. */
    next(numId, depth) {
      const l = lists.get(numId), k = l && kinds.get(l.kind), lvl = k?.levels[depth];
      if (!lvl || lvl.how === 'none') return '';
      if (lvl.how === 'bullet') return '•';
      if (!counts.has(l.kind)) counts.set(l.kind, []);
      const n = counts.get(l.kind);
      if (l.starts[depth] !== undefined && !restarted.has(`${numId}/${depth}`)) { restarted.add(`${numId}/${depth}`); n.length = Math.min(n.length, depth); n[depth] = l.starts[depth]; }
      else n[depth] = n[depth] === undefined ? lvl.start : n[depth] + 1;
      n.length = depth + 1;
      for (let i = 0; i < depth; i++) n[i] ??= k.levels[i]?.start ?? 1;
      return lvl.text.replace(/%(\d)/g, (_, d) => (n[d - 1] === undefined ? '' : written(n[d - 1], k.levels[d - 1]?.how)));
    },
    levelOfStyle(style) { for (const [id, l] of lists) { const i = kinds.get(l.kind)?.levels.findIndex((x) => x?.style === style) ?? -1; if (i >= 0) return { numId: id, depth: i }; } return null; },
  };
}
function readStyles(xml) {
  const styles = new Map(); let now = null;
  if (xml) walkXml(xml, {
    open(name, a) {
      if (name === 'style') styles.set(a('styleId'), now = { based: '', numId: undefined, depth: undefined, heading: false });
      else if (!now) return;
      else if (name === 'basedOn') now.based = a('val');
      else if (name === 'numId') now.numId = a('val');
      else if (name === 'ilvl') now.depth = levelOf(a('val'));
      else if (name === 'outlineLvl') now.heading = Number(a('val')) < 9;
    },
    close(name) { if (name === 'style') now = null; },
  });
  /** What a style says, or the ones it is based on. */
  return (id, key) => { for (let i = 0, s = styles.get(id); s && i < 20; i++, s = styles.get(s.based)) if (s[key] !== undefined && s[key] !== false) return s[key]; return undefined; };
}

// What Word keeps next to the text and does not show in it: deleted and moved-away words, the second copy of
// a drawing's text for old versions, field codes, and phonetic guides over Chinese characters.
const SKIP = new Set(['moveFrom', 'del', 'Fallback', 'instrText', 'delText', 'rt', 'pict_', 'sdtPr', 'sectPr']);

function readPart(xml, numbering, styleOf) {
  const out = [], outer = [];
  let p = null, skip = 0, inText = false, table = [], hidden = false, inRun = false;
  const target = () => table.at(-1)?.cell ?? out;
  walkXml(xml, {
    open(name, a) {
      if (skip) { if (SKIP.has(name)) skip++; return; }
      if (SKIP.has(name)) { skip = 1; return; }
      switch (name) {
        case 'tbl': table.push({ row: null, cell: null }); break;
        case 'tr': if (table.length) table.at(-1).row = []; break;
        case 'tc': if (table.length) table.at(-1).cell = []; break;
        case 'p': if (p) outer.push(p); p = { text: '', style: '', numId: undefined, depth: undefined, props: false }; break;   // a text box holds paragraphs inside one
        case 'pPr': if (p) p.props = true; break;
        case 'pStyle': if (p) p.style = a('val'); break;
        case 'numId': if (p?.props) p.numId = a('val'); break;
        case 'ilvl': if (p?.props) p.depth = levelOf(a('val')); break;
        case 'r': inRun = true; hidden = false; break;
        case 'vanish': if (inRun && !p?.props && a('val') !== '0' && a('val') !== 'false') hidden = true; break;
        case 't': inText = true; break;
        case 'tab': if (p && !p.props) p.text += '   '; break;
        case 'br': case 'cr': if (p) p.text += /^(?:page|column)$/.test(a('type') ?? '') ? ' ' : '\n'; break;
        case 'noBreakHyphen': if (p) p.text += '-'; break;
        case 'sym': if (p) { const c = parseInt(a('char') ?? '', 16); p.text += c >= 0xf000 ? ({ 0xf0fc: '✓', 0xf0fe: '☑', 0xf0a8: '☐', 0xf06f: '☐', 0xf0b7: '•' }[c] ?? '') : c ? String.fromCodePoint(c) : ''; } break;
        default:
      }
    },
    close(name) {
      if (skip) { if (SKIP.has(name)) skip--; return; }
      if (name === 't') inText = false;
      else if (name === 'r') { inRun = false; hidden = false; }
      else if (name === 'pPr') { if (p) p.props = false; }
      else if (name === 'p' && p) {
        const listed = p.numId !== undefined ? { numId: p.numId, depth: p.depth ?? 0 } : null;
        const fromStyle = !listed && p.style ? (styleOf(p.style, 'numId') !== undefined ? { numId: styleOf(p.style, 'numId'), depth: numbering.levelOfStyle(p.style)?.depth ?? styleOf(p.style, 'depth') ?? 0 } : null) : null;
        const l = listed ?? fromStyle, words = p.text.replace(/[ \u00a0]{4,}/g, '   ').replace(/\u00a0/g, ' ').replace(/[\u00ad\u200b-\u200d\ufeff]/g, '').trim();
        const mark = words && l && l.numId !== '0' ? numbering.next(l.numId, l.depth) : '';
        if (words) target().push({ text: mark ? `${mark} ${words}` : words, item: Boolean(mark) && words.length < 200, heading: Boolean(styleOf(p.style, 'heading')) || /^(?:heading|title|überschrift|titre|标题)/i.test(p.style) });
        p = outer.pop() ?? null;
      } else if (name === 'tc' && table.length) { const t = table.at(-1); t.row?.push(t.cell.map((x) => x.text).join(' ').replace(/\s*\n\s*/g, ' ')); t.cell = null; }
      else if (name === 'tr' && table.length) {
        const t = table.at(-1), cells = filled(t.row ?? []); t.row = null; t.cell = null;
        const up = table.at(-2)?.cell ?? out;
        if (cells.length) up.push({ text: cells.join('   '), row: true });
      } else if (name === 'tbl') table.pop();
    },
    text(words) { if (inText && !skip && p && !hidden) p.text += words; },
  });
  return out;
}

/** The cells of a row; an empty one between others is marked, so that a sum stays under its heading. */
export const filled = (row) => { const last = row.findLastIndex(Boolean); return row.slice(0, last + 1).map((c) => c || '–'); };
/** The text of a Word file, a paragraph on each line and an empty line before headings and after them. */
export function readWord(buf) {
  if (buf.length > 8 && buf.readUInt32BE(0) === 0xd0cf11e0) {              // an old .doc, or a .docx with a password: both are wrapped like this
    throw Object.assign(new Error('old or locked'), { say: buf.includes(Buffer.from('EncryptedPackage', 'utf16le')) ? 'password' : 'oldWord' });
  }
  const zip = openZip(buf), xml = (name) => zip.get(name)?.toString('utf8') ?? '';
  // the main part is called word/document.xml, or what the file says it is called
  const main = zip.has('word/document.xml') ? 'word/document.xml' : (xml('_rels/.rels').match(/<Relationship\b[^>]{0,2000}\/officeDocument"[^>]{0,2000}>/)?.[0].match(/Target="\/?([^"]{1,300})"/)?.[1] ?? '');
  if (!zip.has(main)) throw Object.assign(new Error('no text part'), { say: 'broken' });
  const numbering = readNumbering(xml('word/numbering.xml')), styleOf = readStyles(xml('word/styles.xml'));
  const lines = readPart(xml(main), numbering, styleOf);
  // headers and footers once each: a contract number often stands nowhere else
  const edges = new Set(zip.names.filter((n) => /^word\/(?:header|footer)\d*\.xml$/.test(n)).slice(0, 30).flatMap((n) => readPart(xml(n), numbering, styleOf)).map((l) => l.text).filter((t) => /\p{L}{2}/u.test(t) && !/^(?:page|seite|第)?[\s\d/|–-]*(?:of|von|页|頁)?[\s\d/|–-]*$/iu.test(t)));
  lines.unshift(...[...edges].map((text) => ({ text, item: true })));
  for (const notes of ['word/footnotes.xml', 'word/endnotes.xml']) lines.push(...readPart(xml(notes), numbering, styleOf));
  return lines.map((l, i) => {
    const row = (l.row && lines[i - 1]?.row) || (l.item && lines[i - 1]?.item);
    return `${i && !row ? (l.heading || !lines[i - 1].heading ? '\n\n' : '\n') : i ? '\n' : ''}${l.text}`;
  }).join('');
}
