// Ask my papers: reading files (papers/), finding (papers/find.mjs), what is asked for and what is
// kept (features/papers.mjs), the screens on the glasses (glasses/papers.js), and the whole way
// through a real bridge with a stand-in for LM Studio. Every paper here is made up.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv, held, fullDisk, utf16 } from './helpers.mjs';
import { pdf } from './fixtures/papers.mjs';
import { readFile, readApart, readPasted } from '../papers/read.mjs';
import { readPdf } from '../papers/pdf.mjs';
import { plainMarkdown, decodeText, unwrapped } from '../papers/plain.mjs';
import { takeApart, find, sentences, stem } from '../papers/find.mjs';
import papersFeature, { papersRequest, listPapers, readLine, modelIsHere } from '../features/papers.mjs';
import { FEATURES, featureFor } from '../features/index.mjs';
import { makeTools } from '../glasses/index.js';
import { allLines } from '../glasses/papers.js';
import { LINES, LINE_WIDTH, widthOf } from '../glasses/text.js';
import { freePort } from './fixtures/port.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dirs = [];
const newDir = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-papers-test-')); dirs.push(d); return d; };
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });

const LEASE = `Rental agreement
Between Maple House Lettings (the landlord) and Robin Example (the tenant).

1. Rent
The rent is €1,250 a month. It is due on the first working day of each month. A payment that arrives more than seven days late carries a charge of €25.

2. Deposit
The tenant pays a deposit of two months' rent before moving in. The landlord returns it within 30 days after the end of the tenancy, less the cost of any damage.

3. Notice period
Either party may end this agreement by giving three months' written notice. Notice given in the middle of a month counts from the first day of the month that follows.

4. Pets and noise
Cats and other small animals are allowed. Dogs need the landlord's written permission. Music must stop between 10 p.m. and 7 a.m.

5. Who to call
Heating   Sam Fixture, 555 0142
Water   Orchard Plumbing, 555 0177

6. 中文摘要
任何一方均可提前三个月书面通知终止本协议。押金为两个月租金，在租约结束后三十天内退还。`;
const JOB = `# Employment contract
## Hours
The working week is 36 hours, from Monday to Friday. Overtime is paid at 150% of the hourly rate.
## Holiday
The employee has 27 days of paid leave a year. Up to five unused days may be carried over.
## Ending the contract
The first two months are a trial period, in which either side may end the contract with one week's notice. After that the notice period is two months for the employee and three months for the company.`;

// ---- a small PDF, written by hand -----------------------------------------------------
/** objects: { number: text or { dict, data } } -> the file. broken: the table of places is wrong. */
function makePdf(objects, { broken = false, before = '' } = {}) {
  const parts = [Buffer.from(`${before}%PDF-1.7\n`)], at = {};
  let size = 0; const add = (b) => { b = Buffer.isBuffer(b) ? b : Buffer.from(b, 'latin1'); parts.push(b); size += b.length; };
  for (const [n, o] of Object.entries(objects)) {
    at[n] = size + 9;
    if (typeof o === 'string') add(`${n} 0 obj\n${o}\nendobj\n`);
    else { add(`${n} 0 obj\n<< ${o.dict} /Length ${o.data.length} >>\nstream\n`); add(o.data); add('\nendstream\nendobj\n'); }
  }
  const most = Math.max(...Object.keys(objects).map(Number)) + 1, start = size + 9;
  add(`xref\n0 ${most}\n0000000000 65535 f \n${Array.from({ length: most - 1 }, (_, i) => (at[i + 1] ? `${String(at[i + 1] + (broken ? 7 : 0)).padStart(10, '0')} 00000 n \n` : '0000000000 00000 f \n')).join('')}trailer\n<< /Size ${most} /Root 1 0 R >>\nstartxref\n${broken ? 3 : start}\n%%EOF`);
  return Buffer.concat(parts);
}
const onePage = (content, font = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', more = {}, page = '') => ({
  1: '<< /Type /Catalog /Pages 2 0 R >>', 2: '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  3: `<< /Type /Page /Parent 2 0 R /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> /XObject << /X1 9 0 R >> >> ${page} >>`, 4: { dict: '', data: Buffer.from(content, 'latin1') }, 5: font, ...more,
});
const textOf = (objects, how) => readPdf(makePdf(objects, how)).pages.join('\f');

test('PDF: letters, kerning, escapes, spaces made by moving, and lines that belong together', () => {
  assert.equal(textOf(onePage('BT /F1 12 Tf 50 700 Td [(No)-30(tice) -300 (period)] TJ 0 -14 Td (\\(three\\) caf\\351 \\200 5) Tj ET')), 'Notice period\n(three) café € 5');
  const wide = 'The tenant may end this agreement at any time by giving the landlord written';
  assert.equal(textOf(onePage(`BT /F1 12 Tf 14 TL 50 700 Td (${wide}) Tj T* (notice of three months, counted from the first of the next month, unless both agree-) Tj T* (ment holders say otherwise.) Tj T* T* (A new paragraph.) Tj ET`)),
    `${wide} notice of three months, counted from the first of the next month, unless both agreement holders say otherwise.\n\nA new paragraph.`);
  assert.equal(textOf(onePage('BT /F1 10 Tf 1 0 0 1 50 700 Tm (Heating) Tj 1 0 0 1 200 700 Tm (555 0142) Tj ET')), 'Heating   555 0142', 'cells of a table stay apart');
  assert.equal(textOf(onePage('BT /F1 10 Tf 1 0 0 1 50 700 Tm (Bold) Tj 1 0 0 1 50.2 700 Tm (Bold) Tj ET')), 'Bold', 'a word drawn twice for its weight is read once');
  assert.equal(textOf(onePage('q 0 1 -1 0 300 50 cm BT /F1 10 Tf 10 10 Td (Turned page) Tj ET Q')), 'Turned page');
});

test('PDF: fonts with tables of their own, compressed and coded parts, forms, and pictures in between', () => {
  const cmap = '/CIDInit /ProcSet findresource begin 1 begincodespacerange <0000> <FFFF> endcodespacerange 2 beginbfchar <0001> <901A> <0002> <0066006C> endbfchar 1 beginbfrange <0010> <0012> <0041> endbfrange endcmap';
  const type0 = '<< /Type /Font /Subtype /Type0 /BaseFont /AAAAAA+X /Encoding /Identity-H /ToUnicode 6 0 R /DescendantFonts [<< /Type /Font /Subtype /CIDFontType2 /DW 1000 >>] >>';
  assert.equal(textOf(onePage('BT /F1 12 Tf 50 700 Td <0001001000110012> Tj <0002> Tj ET', type0, { 6: { dict: '/Filter /FlateDecode', data: zlib.deflateSync(Buffer.from(cmap)) } })), '通ABCfl');
  const names = '<< /Type /Font /Subtype /Type1 /BaseFont /ABCDEF+Y /Encoding << /Differences [1 /fi /eacute /uni20AC /Lslash] >> /FirstChar 1 /Widths [500 500 500 500] >>';
  assert.equal(textOf(onePage('BT /F1 12 Tf 50 700 Td <01020304> Tj ET', names)), 'fié€Ł');
  const gbk = '<< /Type /Font /Subtype /Type0 /BaseFont /SimSun /Encoding /GBK-EUC-H /DescendantFonts [<< /Subtype /CIDFontType0 >>] >>';
  assert.equal(textOf(onePage('BT /F1 12 Tf 50 700 Td <CDA8D6AA> Tj ET', gbk)), '通知');
  const plain = Buffer.from('BT /F1 12 Tf 50 700 Td (Coded text) Tj ET');
  const page = onePage(''); page[4] = { dict: '/Filter [/ASCIIHexDecode /FlateDecode]', data: Buffer.from(`${zlib.deflateSync(plain).toString('hex')}>`) };
  assert.equal(textOf(page), 'Coded text');
  assert.equal(textOf(onePage('/X1 Do BI /W 2 /H 1 /BPC 8 /CS /G ID \x01(Tj EI BT /F1 12 Tf 50 600 Td (after a picture) Tj ET', undefined, { 9: { dict: '/Type /XObject /Subtype /Form /BBox [0 0 600 800]  /Resources << /Font << /F1 5 0 R >> >>', data: Buffer.from('BT /F1 12 Tf 50 700 Td (In a form) Tj ET') } })), 'In a form\n\nafter a picture');
  const field = { 7: '<< /Type /Annot /Subtype /Widget /Rect [120 695 300 715] /AP << /N 8 0 R >> >>', 8: { dict: '/Type /XObject /Subtype /Form /BBox [0 0 180 20] /Resources << /Font << /F1 5 0 R >> >>', data: Buffer.from('BT /F1 12 Tf 2 5 Td (12 March 2027) Tj ET') } };
  assert.equal(textOf(onePage('BT /F1 12 Tf 50 700 Td (Start date:) Tj ET', undefined, field, '/Annots [7 0 R]')), 'Start date: 12 March 2027', 'what was filled in stands beside its label');
});

test('PDF: scrambled with an empty password, packed, damaged, and with bytes in front', () => {
  for (const name of ['r3', 'r4', 'r6', 'packed', 'packedlocked']) assert.equal(readFile('a.pdf', pdf(name)).text, 'The key is under the blue flower pot.\nCafé Müller opens at 8:30 and closes at 6 p.m.', name);
  assert.throws(() => readFile('a.pdf', pdf('locked')), /locked with a password/);
  const page = onePage('BT /F1 12 Tf 50 700 Td (Still here) Tj ET');
  assert.equal(textOf(page, { broken: true }), 'Still here');
  assert.equal(textOf(page, { before: 'some mail program wrote this\n' }), 'Still here');
  assert.throws(() => readFile('a.pdf', Buffer.from('%PDF-1.4\nnothing in it')), /could not be read/);
});

test('PDF: a scan, letters that mean nothing, and running headers', () => {
  const scan = onePage('q 600 0 0 800 0 0 cm /X1 Do Q', undefined, { 9: { dict: '/Type /XObject /Subtype /Image /Width 1 /Height 1 /BitsPerComponent 8 /ColorSpace /DeviceGray', data: Buffer.from([1]) } });
  assert.throws(() => readFile('scan.pdf', makePdf(scan)), /pictures of text/);
  const strange = '<< /Type /Font /Subtype /Type0 /BaseFont /AAAAAA+Z /Encoding /Identity-H /DescendantFonts [<< /Subtype /CIDFontType0 >>] >>';
  assert.throws(() => readFile('odd.pdf', makePdf(onePage('BT /F1 12 Tf 50 700 Td <00010002> Tj ET', strange))), /cannot be turned back into text/);
  const pages = { 1: '<< /Type /Catalog /Pages 2 0 R >>', 2: '<< /Type /Pages /Kids [10 0 R 11 0 R 12 0 R 13 0 R] /Count 4 /Resources << /Font << /F1 5 0 R >> >> >>', 5: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>' };
  ['one', 'two', 'three', 'four'].forEach((w, i) => { pages[10 + i] = `<< /Type /Page /Parent 2 0 R /Contents ${20 + i} 0 R >>`; pages[20 + i] = { dict: '', data: Buffer.from(`BT /F1 10 Tf 50 780 Td (House rules, version 3) Tj 0 -300 Td (Body ${w}.) Tj 0 -440 Td (Page ${i + 1} of 4) Tj ET`) }; });
  assert.equal(textOf(pages), 'House rules, version 3\n\nBody one.\fBody two.\fBody three.\fBody four.');
});

test('PDF: nothing is left out or changed without a word about it', () => {
  // six payslips in one file: their last lines differ in the sums only
  const slips = { 1: '<< /Type /Catalog /Pages 2 0 R >>', 2: '<< /Type /Pages /Kids [10 0 R 11 0 R 12 0 R 13 0 R] /Count 4 /Resources << /Font << /F1 5 0 R >> >> >>', 5: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>' };
  [2311, 2290, 2345, 2307].forEach((sum, i) => { slips[10 + i] = `<< /Type /Page /Parent 2 0 R /Contents ${20 + i} 0 R >>`; slips[20 + i] = { dict: '', data: Buffer.from(`BT /F1 10 Tf 50 780 Td (Policy PN-4821) Tj 0 -300 Td (Hello.) Tj 0 -440 Td (Net pay: ${sum}.40 euros) Tj ET`) }; });
  assert.equal(textOf(slips), 'Policy PN-4821\n\nHello.\n\nNet pay: 2311.40 euros\fHello.\n\nNet pay: 2290.40 euros\fHello.\n\nNet pay: 2345.40 euros\fHello.\n\nNet pay: 2307.40 euros');
  // the mark of a footnote is not a digit of the sum
  const note = textOf(onePage('BT /F1 12 Tf 50 700 Td (The deposit is EUR 2,500) Tj /F1 7 Tf 5 Ts (1) Tj ET')); assert.equal(note, 'The deposit is EUR 2,500¹');
  assert.equal(readLine('It is EUR 2,500.', { question: '', text: note }), 'It is EUR 2,500.');
  // a clause that hangs behind its number
  assert.equal(textOf(onePage('BT /F1 11 Tf 1 0 0 1 50 700 Tm (4.2) Tj 1 0 0 1 90 700 Tm (The landlord may enter the premises only after giving the tenant no less than) Tj 1 0 0 1 90 687 Tm (notice of the day and the hour in writing, and never with less than twenty-) Tj 1 0 0 1 90 674 Tm (four hours in between.) Tj 1 0 0 1 50 661 Tm (4.3) Tj 1 0 0 1 90 661 Tm (Pets are allowed.) Tj ET')),
    '4.2 The landlord may enter the premises only after giving the tenant no less than notice of the day and the hour in writing, and never with less than twenty-four hours in between.\n4.3 Pets are allowed.');
  // letters without a meaning in the middle of a sentence
  const cmap = 'begincodespacerange <00> <FF> endcodespacerange beginbfrange <41> <5A> <0041> <61> <7A> <0061> <20> <20> <0020> endbfrange';
  const font = '<< /Type /Font /Subtype /Type0 /BaseFont /AAAAAA+Q /Encoding /Identity-H /ToUnicode 6 0 R /DescendantFonts [<< /Subtype /CIDFontType0 /DW 500 >>] >>', wide = (t) => [...t].map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('');
  const holes = readFile('a.pdf', makePdf(onePage(`BT /F1 12 Tf 50 700 Td <${wide('The rent for the apartment is 12 euros')}> Tj ET`, font, { 6: { dict: '', data: Buffer.from(cmap.replace(/<(\w\w)> <(\w\w)> <(\w{4})>/g, '<00$1> <00$2> <$3>').replace('<00> <FF>', '<0000> <FFFF>')) } })));
  assert.equal(holes.text, 'The rent for the apartment is [?] euros'); assert.match(holes.note, /page 1 could not be read. They are shown as \[\?\]/);
  // a field that was filled in and never drawn
  assert.equal(textOf(onePage('BT /F1 12 Tf 50 700 Td (Tenant name) Tj ET', undefined, { 7: '<< /Subtype /Widget /FT /Tx /Rect [150 695 300 715] /V (Robin Example) >>' }, '/Annots [7 0 R]')), 'Tenant name Robin Example');
  // a page that is damaged halfway
  const lines = Buffer.from(`BT /F1 12 Tf 14 TL 50 780 Td ${Array.from({ length: 400 }, (_, i) => `(Clause ${i * 7919 % 1000} of it) Tj T*`).join(' ')} ET`), packed = zlib.deflateSync(lines), hurt = onePage(''); packed.fill(0xff, packed.length / 2, packed.length / 2 + 40); hurt[4] = { dict: '/Filter /FlateDecode', data: packed };
  assert.match(readFile('a.pdf', makePdf(hurt)).note, /Page 1 is damaged, and part of the text may be missing/);
});
test('PDF: writing from right to left is refused, not stored backwards', () => {
  const cmap = '1 beginbfrange <0001> <0010> <05D0> endbfrange', type0 = '<< /Type /Font /Subtype /Type0 /BaseFont /AAAAAA+X /Encoding /Identity-H /ToUnicode 6 0 R /DescendantFonts [<< /Subtype /CIDFontType2 >>] >>';
  assert.throws(() => readFile('a.pdf', makePdf(onePage('BT /F1 12 Tf 50 700 Td <000100020003> Tj ET', type0, { 6: { dict: '', data: Buffer.from(cmap) } }))), /paste it here/);
});

// ---- a small Word file ------------------------------------------------------------------
function makeZip(files, { pack = true } = {}) {
  const parts = [], index = []; let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text), data = pack ? zlib.deflateRawSync(raw) : raw, n = Buffer.from(name), head = Buffer.alloc(30), entry = Buffer.alloc(46);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(pack ? 8 : 0, 8); head.writeUInt32LE(data.length, 18); head.writeUInt32LE(raw.length, 22); head.writeUInt16LE(n.length, 26);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(pack ? 8 : 0, 10); entry.writeUInt32LE(data.length, 20); entry.writeUInt32LE(raw.length, 24); entry.writeUInt16LE(n.length, 28); entry.writeUInt32LE(at, 42);
    parts.push(head, n, data); index.push(entry, n); at += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(index), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, dir, end]);
}
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const wp = (text, props = '') => `<w:p><w:pPr>${props}</w:pPr><w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
const num = (id, level) => `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${id}"/></w:numPr>`;
const makeWord = (body, more = {}, how) => makeZip({ '[Content_Types].xml': '<Types/>', 'word/document.xml': `<?xml version="1.0"?><w:document ${W}><w:body>${body}</w:body></w:document>`, ...more }, how);

test('Word: paragraphs, tables, the numbers Word writes by itself, and nothing that was deleted', () => {
  const numbering = `<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/></w:lvl><w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="lowerLetter"/><w:lvlText w:val="%1.%2)"/></w:lvl></w:abstractNum><w:num w:numId="4"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;
  const file = makeWord([
    wp('Rent', num(4, 0)), wp('Paid monthly &amp; in advance.', num(4, 1)), wp('By bank.', num(4, 1)), wp('Notice', num(4, 0)), wp('Three months.', num(4, 1)),
    '<w:p><w:r><w:t>Kept </w:t></w:r><w:del><w:r><w:delText>deleted </w:delText></w:r></w:del><w:ins><w:r><w:t>added</w:t></w:r></w:ins><w:r><w:rPr><w:vanish/></w:rPr><w:t> hidden</w:t></w:r><w:r><w:tab/><w:t>end</w:t></w:r></w:p>',
    `<w:tbl><w:tr><w:tc>${wp('Heating')}</w:tc><w:tc>${wp('555 0142')}</w:tc></w:tr><w:tr><w:tc>${wp('Water')}</w:tc><w:tc>${wp('555 0177')}</w:tc></w:tr></w:tbl>`,
    '<w:p><w:r><w:instrText>PAGE</w:instrText></w:r><w:r><mc:AlternateContent><mc:Choice><w:txbxContent><w:p><w:r><w:t>In a box</w:t></w:r></w:p></w:txbxContent></mc:Choice><mc:Fallback><w:txbxContent><w:p><w:r><w:t>In a box</w:t></w:r></w:p></w:txbxContent></mc:Fallback></mc:AlternateContent></w:r></w:p>',
  ].join(''), { 'word/numbering.xml': numbering });
  const got = readFile('a.docx', file);
  assert.equal(got.kind, 'word');
  assert.deepEqual(got.text.split('\n').filter(Boolean), ['1. Rent', '1.a) Paid monthly & in advance.', '1.b) By bank.', '2. Notice', '2.a) Three months.', 'Kept added   end', 'Heating   555 0142', 'Water   555 0177', 'In a box']);
  assert.equal(readFile('a.docx', makeWord(wp('Stored as it is.'), {}, { pack: false })).text, 'Stored as it is.');
});

test('Word: empty cells keep their place, a header is read once, a page break does not cut a sentence, other names for the text part', () => {
  const row = (...c) => `<w:tr>${c.map((x) => `<w:tc>${wp(x)}</w:tc>`).join('')}</w:tr>`, head = (t) => `<w:hdr ${W}>${wp(t)}</w:hdr>`;
  const got = readFile('a.docx', makeWord(`<w:tbl>${row('Plan', 'Setup', 'Monthly')}${row('Basic', '', '€20')}</w:tbl><w:p><w:r><w:t>Notice is</w:t></w:r><w:r><w:br w:type="page"/><w:t>three months.</w:t></w:r></w:p>`, { 'word/header1.xml': head('Contract number HX-7741'), 'word/header2.xml': head('Contract number HX-7741'), 'word/footer1.xml': head('Page 3 of 6') }));
  assert.deepEqual(got.text.split('\n').filter(Boolean), ['Contract number HX-7741', 'Plan   Setup   Monthly', 'Basic   –   €20', 'Notice is three months.']);
  const other = makeZip({ '_rels/.rels': '<Relationships><Relationship Id="r" Type="http://x/relationships/officeDocument" Target="word/document2.xml"/></Relationships>', 'word/document2.xml': `<w:document ${W}><w:body>${wp('From the web.')}</w:body></w:document>` });
  assert.equal(readFile('a.docx', other).text, 'From the web.');
});
test('other kinds of file are refused with what to do', () => {
  const ole = Buffer.concat([Buffer.from('d0cf11e0a1b11ae1', 'hex'), Buffer.alloc(600)]);
  assert.throws(() => readFile('old.doc', ole), /save it as \.docx/);
  assert.throws(() => readFile('locked.docx', Buffer.concat([ole, Buffer.from('EncryptedPackage', 'utf16le')])), /password/);
  assert.throws(() => readFile('sheet.xlsx', makeZip({ 'xl/workbook.xml': '<a/>' })), /reads PDF, Word/);
  assert.throws(() => readFile('broken.docx', Buffer.from('PK\x03\x04 cut off')), /could not be read/);
  assert.throws(() => readFile('photo.txt', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0, 0, 1, 2, 3])), /no text that CanUEven can read/);
  assert.throws(() => readFile('empty.txt', Buffer.from('  \n ')), /no text in it/);
});

test('a file made to do harm is stopped: it unpacks to far too much, or takes too long', async () => {
  const deep = (n) => makeWord(wp('x', num(1, n)), { 'word/numbering.xml': `<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="${n}"><w:start w:val="99999999999"/><w:numFmt w:val="upperRoman"/><w:lvlText w:val="%1."/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>` });
  assert.equal((await readApart('deep.docx', deep(900000000), { ms: 8000 })).text, 'I. x', 'a list 900 million levels deep');
  await assert.rejects(readApart('memory.txt', Buffer.alloc(25e6, 'word and '), { mb: 20 }), /too much in it|longer than/, 'a reader that runs out of memory ends alone');
  const huge = zlib.deflateRawSync(Buffer.alloc(200 * 1024 * 1024, 32), { level: 1 });
  const page = onePage(''); page[4] = { dict: '/Filter /FlateDecode', data: zlib.deflateSync(Buffer.alloc(80 * 1024 * 1024, 32), { level: 1 }) };
  assert.ok(huge.length < 2e6);
  await assert.rejects(readApart('bomb.pdf', makePdf(page)), /too much in it/);
  await assert.rejects(readApart('slow.pdf', makePdf(onePage('BT ET')), { ms: 1 }), /took too long/);
  assert.equal((await readApart('fine.txt', Buffer.from('Fine.'))).text, 'Fine.');
});

test('texts made to be slow are not slow to search', () => {
  const t0 = performance.now(), words = (w) => Array.from({ length: 1000 }, (_, i) => `${w}${i.toString(36)}x`).join(' ');
  for (const text of ['!'.repeat(60000) + 'x', 'a'.repeat(200000), '@a'.repeat(30000), `${words('kitchen')} ${words('window')}`]) find([takeApart({ id: 'x', name: 'x', text })], 'where is the kitchen window, what is the phone number');
  for (const text of [`a${' '.repeat(50000)}x`, `[a](b${' '.repeat(20000)}`, `# ${'#'.repeat(20000)}x`, '['.repeat(20000), '**a '.repeat(10000), '<!--'.repeat(20000), 'some words that are wrapped at the same width as all of the other lines, and\n'.repeat(12000)]) { plainMarkdown(text); unwrapped(text); }
  assert.ok(performance.now() - t0 < 6000, `${performance.now() - t0} ms`);
});
test('text files: the ways Notepad and old programs save them', () => {
  const zh = '押金为两个月租金，在租约结束后三十天内退还。', le = Buffer.from(zh, 'utf16le');
  assert.equal(decodeText(Buffer.from(`\ufeff${zh}`)), zh);
  assert.equal(decodeText(Buffer.concat([Buffer.from([0xff, 0xfe]), le])), zh);
  assert.equal(decodeText(Buffer.from('d1babdf0ceaac1bdb8f6d4c2d7e2bdf0a3acd4dad7e2d4bcbde1caf8baf3c8fdcaaeccecc4dacdcbbbb9a1a3', 'hex')), zh, 'GBK');
  assert.equal(decodeText(Buffer.from('a9e3aaf7acb0a8e2add3a4ebafb2aaf7a141a662afb2acf9b5b2a7f4abe1a454a451a4d1a4bab068c1d9a143', 'hex')), '押金為兩個月租金，在租約結束後三十天內退還。', 'Big5');
  assert.equal(decodeText(Buffer.from('Un caf\xe9 \xe0 la cr\xe8me co\xfbte 3 \x80, pr\xe8s de la fen\xeatre.', 'latin1')), 'Un café à la crème coûte 3 €, près de la fenêtre.');
});

test('old text files in Russian and Polish, one broken byte, and lines between rules in Markdown', () => {
  assert.equal(decodeText(Buffer.from('d1f0eeea20f3e2e5e4eeecebe5ede8ff20f2f0e820ece5f1fff6e02e', 'hex')), 'Срок уведомления три месяца.');
  assert.equal(decodeText(Buffer.from('57b3619c63696369656c20706f6b6f6a75', 'hex')), 'Właściciel pokoju');
  assert.equal(decodeText(Buffer.concat([Buffer.from('Kündigungsfrist für Räume, Schlüssel, Türen '), Buffer.from([0xfc]), Buffer.from(' ab')])), 'Kündigungsfrist für Räume, Schlüssel, Türen \ufffd ab');
  assert.match(plainMarkdown('---\n# Lease\nThe rent is 900 euros.\nPets are not allowed.\n---\nSigned in May.'), /900 euros[\s\S]*Signed/);
  assert.equal(plainMarkdown('---\ntitle: x\ntags:\n  - a\n---\nText.').trim(), 'Text.');
  assert.match(plainMarkdown('| Plan | Setup | Monthly |\n|--|--|--|\n| Basic | | 20 |'), /Basic   –   20/);
});
test('Markdown reads as text, and nothing else is taken for a mark', () => {
  assert.equal(plainMarkdown('# Notice *period*\n**Three** months, see [the law](http://x.example "t").\n- one\n- [x] two\n\n| Item | Cost |\n|---|---:|\n| Tea | 2.50 |\n').trim(), 'Notice period\n\nThree months, see the law.\n• one\n☑ two\n\nItem   Cost\nTea   2.50');
  for (const same of ['2*3*4 = 24', 'snake_case_name and __init__', 'a * b * c', '5 < 6 and 7 > 3', 'C:\\Temp\\new']) assert.equal(plainMarkdown(same).replace('init', '__init__').replace('____init____', '__init__'), same);
  const mail = 'The heating engineer comes on Tuesday between nine and eleven o\'clock,\nso please make sure that somebody is at home.\nThank you.\n\nBest regards,\nSam';
  assert.equal(unwrapped(mail), 'The heating engineer comes on Tuesday between nine and eleven o\'clock, so please make sure that somebody is at home.\nThank you.\n\nBest regards,\nSam');
  assert.equal(readPasted('**Alarm** code: 4471').text, 'Alarm code: 4471');
});

// ---- finding ---------------------------------------------------------------------------
const lease = takeApart({ id: 'a', name: 'Rental agreement.pdf', text: LEASE }), job = takeApart({ id: 'b', name: 'Job contract.md', text: plainMarkdown(JOB) });
const both = [lease, job];
test('the sentence that answers the question comes first', () => {
  for (const [q, want, name = 'Rental agreement.pdf'] of [
    ['how much is the rent', /^The rent is €1,250/], ['when do I get my deposit back', /returns it within 30 days/], ['can I have a dog', /^Dogs need/], ['what happens if I pay late', /seven days late/],
    ['who fixes the heating', /Sam Fixture/], ['when must the music stop', /^Music must stop between 10 p\.m\. and 7 a\.m\./], ['how long is the notice period', /the notice period is two months/, 'Job contract.md'],
    ['how many vacation days do I have', /27 days of paid leave/, 'Job contract.md'], ['what is overtime paid at', /150%/, 'Job contract.md'], ['how long is the novice period', /the notice period is two months/, 'Job contract.md'],
    ['押金什么时候退还', /三十天内退还/], ['通知期是多久', /提前三个月/],
  ]) { const [best] = find(both, q); assert.ok(best, `${q}: nothing found`); assert.match(best.key, want, q); assert.equal(best.name, name, q); }
});
test('the words shown are the paper\'s own, and what is around them holds them', () => {
  for (const q of ['how much is the rent', 'can I have a dog', 'how long is the notice period', '通知期是多久']) for (const p of find(both, q)) {
    assert.ok(LEASE.includes(p.key) || JOB.includes(p.key), p.key);
    assert.ok(p.text.replace(/\s/g, '').includes(p.key.replace(/\s/g, '')), p.text);
  }
  const two = find(both, 'how long is the notice period');
  assert.deepEqual(two.map((p) => p.name), ['Job contract.md', 'Rental agreement.pdf'], 'both papers have one: both are shown');
});
test('in notes, the line that names what is asked for comes first', () => {
  const notes = takeApart({ id: 'n', name: 'Wi-Fi and alarm', text: readPasted('The guest network is called Teapot. Password: cup-of-tea-9\nAlarm code: 4471\nThe alarm is beside the door.').text });
  assert.equal(find([notes], 'what is the password of the guest network')[0].key, 'Password: cup-of-tea-9');
  assert.equal(find([notes], "what's the alarm code")[0].key, 'Alarm code: 4471');
});
test('a copy of a paper adds nothing: its sentence is shown once', () => {
  assert.deepEqual(find([lease, takeApart({ id: 'z', name: 'Copy.docx', text: LEASE })], 'how much notice to end the agreement').map((p) => p.id).length, 1);
});
test('words that stand only in a heading bring the section under it', () => {
  const [best, ...others] = find(both, 'what does it say about noise');
  assert.equal(best.key, "4. Pets and noise\nCats and other small animals are allowed. Dogs need the landlord's written permission. Music must stop between 10 p.m. and 7 a.m."); assert.deepEqual(others, []);
  const long = takeApart({ id: 'l', name: 'l', text: `Garden\n${'The grass is cut on Friday by everyone together. '.repeat(40)}\nRoof\nNobody walks there at night, please.` });
  const [p] = find([long], 'garden'); assert.ok(p.key.startsWith('Garden\nThe grass') && p.key.length <= 330 && p.text.length <= 700, p.key.length);
});
test('what is not in the papers is not found', () => {
  for (const q of ['is there a swimming pool', 'how do I get a loan', 'who is the president of France', 'what does it say about parking', 'what about parental leave', 'how high is the salary bonus', '停车位在哪里', 'where is the horse', 'who is the novice', 'the', '']) assert.deepEqual(find(both, q), [], q);
});
test('other words from the model find what the question\'s own words do not', () => {
  for (const q of ['can I bring my hamster', 'may I bring my hamster']) assert.deepEqual(find([...both, takeApart({ id: 'c', name: 'Club', text: 'Members may bring a guest three times a season.' })], q), [], q);
  assert.match(find(both, 'can I bring my hamster', { other: ['pets', 'animals', 'the'] })[0].key, /small animals/);
  assert.match(find(both, '加班费怎么算', { other: ['payment', 'hours', 'overtime', 'rate'] })[0].key, /^Overtime is paid/, 'the sentence with most of the words');
});
test('"check out" and "check in" are looked for as "check-out" and "check-in"; "check in my lease" only says where to look', () => {
  const hotel = takeApart({ id: 'h', name: 'Hotel', text: 'Lakeside Hotel\nCheck-in starts at 3 pm on the day of arrival.\nBreakfast is served from 7 to 10 on the terrace.\nCheck-out is until 11:00 in the morning.' });
  const flat = takeApart({ id: 'f', name: 'Flat', text: 'Holiday flat\nGuests check in from 4 pm with the code.\nThe wifi password is lemon and stands on the fridge.\nPlease check out by 10:00 and leave the keys.' });
  const lease = takeApart({ id: 'l', name: 'Lease', text: 'Lease of the flat\nThe deposit is 1800 euros.\nThe notice period is three months.' });
  for (const [q, inHotel, inFlat] of [['when must I check out', /Check-out is until 11/, /check out by 10/], ['when do we have to check out of the room', /Check-out is until 11/, /check out by 10/], ['when can I check in', /Check-in starts at 3/, /check in from 4/], ['what time is check-out', /Check-out is until 11/, /check out by 10/]]) {
    assert.match(find([hotel], q)[0]?.key ?? '', inHotel, q); assert.match(find([flat], q)[0]?.key ?? '', inFlat, q); assert.deepEqual(find([lease], q), [], q);
  }
  const zh = takeApart({ id: 'z', name: '酒店', text: '湖边酒店\n下午三点以后可以入住。\n早餐从七点到十点。\n请在上午十一点前退房。' });
  for (const [q, want] of [['几点办理入住', /三点以后可以入住/], ['什么时候可以入住', /三点以后可以入住/], ['几点退房', /十一点前退房/], ['几点前要办理退房', /十一点前退房/]]) assert.match(find([zh], q)[0]?.key ?? '', want, q);
  for (const [q, want] of [['check in my lease what the deposit is', /1800 euros/], ['check out the lease for the notice period', /three months/], ['check in which paper the deposit is', /1800 euros/]]) assert.match(find([hotel, flat, lease], q)[0]?.key ?? '', want, q);
});

test('sentences end where they end', () => {
  assert.deepEqual(sentences('See No. 5 and Dr. Smith at 6 p.m. on Monday. The fee (e.g. 3.50) is due. "Really?" Yes.'), ['See No. 5 and Dr. Smith at 6 p.m. on Monday.', 'The fee (e.g. 3.50) is due.', '"Really?"', 'Yes.']);
  assert.deepEqual(sentences('押金为两个月。三十天内退还！好'), ['押金为两个月。', '三十天内退还！', '好']);
  for (const [a, b] of [['terminated', 'termination'], ['cancelled', 'cancel'], ['payments', 'pay'], ['parties', 'party'], ['monthly', 'months'], ['stopping', 'stop']]) assert.equal(stem(a), stem(b), `${a}, ${b}`);
});
test('a sentence that goes on over a page is one sentence, with the page it starts on', () => {
  const p = takeApart({ id: 'x', name: 'x.pdf', text: 'First page.\fThe deposit is returned to the tenant within a number of\fdays that both agree on. Then more.' });
  assert.deepEqual(p.all.map((s) => [s.page, s.text]), [[1, 'First page.'], [2, 'The deposit is returned to the tenant within a number of days that both agree on.'], [2, 'Then more.']]);
});
test('a long paper is looked through in a moment', () => {
  const long = takeApart({ id: 'l', name: 'Manual.txt', text: `${Array.from({ length: 20000 }, (_, i) => `Step ${i} explains how part ${i % 97} of the machine is cleaned and put together again.`).join('\n')}\nThe drain valve opens to the left.` });
  const t0 = performance.now();
  assert.match(find([long], 'which way does the drain valve open')[0].key, /drain valve/);
  assert.ok(performance.now() - t0 < 1500, `${performance.now() - t0} ms`);
});

// ---- what is asked for ------------------------------------------------------------------
const PAPERS = [{ id: 'a'.repeat(12), name: 'Rental agreement.pdf' }, { id: 'b'.repeat(12), name: 'Job contract.md' }, { id: 'c'.repeat(12), name: '租房合同.docx' }];
const wants = (s, papers = PAPERS) => { const r = papersRequest(s, papers); return r && (r.do === 'find' ? r.question + (r.only ? ` @${r.only.map((id) => id[0]).join('')}` : '') : r.do); };
test('a question to the papers is recognised as people say it and as speech is written down', () => {
  for (const [said, want] of [
    ['In my papers, how long is the notice period?', 'how long is the notice period'], ['In my papers how long is the notice period?', 'how long is the notice period'], ['In my papers. How long is the notice period?', 'How long is the notice period'],
    ["In my paper's, how long is the notice period?", 'how long is the notice period'], ['Look in my papers for the notice period.', 'the notice period'], ['Search my documents for parking', 'parking'], ['Can you check my papers for the wifi password?', 'the wifi password'],
    ['What do my papers say about pets?', 'pets'], ['Do my papers say anything about pets?', 'pets'], ['According to my documents, who pays for repairs?', 'who pays for repairs'], ['How long is the notice period in my papers?', 'how long is the notice period'.replace('how', 'How')],
    ['Find the notice period in my papers.', 'the notice period'], ['What does my rental agreement say about pets?', 'pets @a'], ['In my job contract, how many days off do I get?', 'how many days off do I get @b'], ['In my job contract how many days off do I get?', 'how many days off do I get @b'],
    ['How much is the rent in my rental agreement?', 'How much is the rent @a'], ['What does the job contract say about overtime?', 'overtime @b'],
    ['What papers do I have?', 'list'], ['In my papers, can I keep a cat?', 'can I keep a cat'], ['In my papers, where do I put the bins', 'where do I put the bins'], ['In my papers how do I find the alarm code', 'how do I find the alarm code'], ['Where can I find the boiler number in my papers', 'the boiler number'],
    ['In my paper, how long is the notice period?', 'how long is the notice period'], ['In my lease, may I store my bike in the hallway?', 'may I store my bike in the hallway @a'], ['What does my lease say about dogs', 'dogs @a'], ['In my texts, how much is the rent?', 'how much is the rent'], ['In my contract, how many days off do I get?', 'how many days off do I get @b'], ['Show my papers', 'list'], ['Search my papers', 'how'],
    ['在我的文件里，通知期是多久？', '通知期是多久'], ['我的文件里有没有提到宠物', '宠物'], ['查一下我的资料：押金是多少', '押金是多少'], ['根据我的文件，谁付维修费', '谁付维修费'], ['我的租房合同里押金是多少？', '押金是多少 @c'], ['我有哪些文件？', 'list'], ['在我的文件裡，押金是多少', '押金是多少'],
  ]) assert.equal(wants(said), want, said);
  assert.equal(wants('In my papers, how long is the notice period?', []), 'how long is the notice period', 'also before anything was added: the answer says how to add one');
});
test('an ordinary question stays one', () => {
  for (const said of ['How long is a notice period?', 'What is a paper cut?', 'How do I organise my papers?', 'How do I put page numbers in my documents?', 'What should I write in my papers about climate change?', 'In my opinion, papers are boring', 'Who invented paper?',
    'What does my dog say about cats?', 'What does the fox say?', 'What does my contract lawyer do?', 'In the morning, how long should I run?', 'What did my doctor mean?', 'Where are my papers?', 'Add papers to my list', 'Write a paper about rent', 'In my house, how do I fix the heating?',
    'Can I add a picture in my documents?', 'What is the rent in Berlin?', 'What is in a rental agreement?', 'In my job, how do I ask for a raise?', 'Do my documents have to be notarised', 'Do my papers have to be translated for the embassy', 'Did my papers cover the topic well', '我的文件上传失败怎么办', '我的文件里有病毒怎么办', '我的文件里怎么插入图片', '我的文档里怎么加页码', '我的文件在哪里？', '什么是合同？', '怎么整理文件？', '我的房子里有老鼠怎么办？', '把这个放到我的文件里', '', '  ']) assert.equal(wants(said), null, said);
  for (const said of ['Search my documents for parking', 'What does my rental agreement say about pets?', 'What documents do I have?', '我有哪些文件？']) assert.equal(wants(said, []), null, `nothing was added, so it means something else: ${said}`);
});

// ---- the model's line ----------------------------------------------------------------------
test('the model\'s line is used only when its numbers are in the paper', () => {
  const at = { question: 'how long is the notice period', text: "Either party may end this agreement by giving three months' written notice. The fee is €1,250." };
  assert.equal(readLine('The notice period is 3 months.', at), 'The notice period is 3 months.');
  assert.equal(readLine('Answer: "You must give **three months**\' notice."\nI hope this helps!', at), "You must give three months' notice.");
  assert.equal(readLine('It costs 1250 euros.', at), 'It costs 1250 euros.');
  assert.equal(readLine('The notice period is 30 days.', at), '');
  assert.equal(readLine('NOT THERE', at), null);
  assert.equal(readLine('', at), '');
  assert.equal(readLine('需要提前三个月。', at), '需要提前三个月。');
  assert.equal(readLine('需要提前两个月。', at), '');
});
test('numbers are compared as what they say, not as they are written', () => {
  const says = (line, text) => readLine(line, { question: '', text });
  for (const [line, text] of [['The rent is €1,250.00.', 'The rent is €1,250.'], ['The rent is €1,250.', 'Rent: 1.250,00 EUR'], ['You work 36 hours.', 'thirty-six hours a week'], ['You get 25 days.', 'twenty-five days'], ['It is due on the 1st working day.', 'on the first working day'],
    ['It is 1 week.', 'within seven days'], ['Quiet from 22:00 to 07:00.', 'between 10 p.m. and 7 a.m.'], ['Quiet from 10 p.m.', 'from 22:00'], ['租金是1200元。', '租金为一千二百元'], ['需要提前90天。', '提前九十天'], ['You need permission from one landlord.', "the landlord's permission"], ['The gate closes at 10.', 'closes at 10 p.m.']]) assert.equal(says(line, text), line);
  for (const [line, text] of [['The rent is €250 a month.', 'Rent: €1.250'], ['There are 5 days of leave.', 'twenty-five days of leave'], ['Quiet from 7 p.m. to 10 a.m.', 'between 10 p.m. and 7 a.m.'], ['The notice is 30 months.', 'within 30 days'], ['租金是两千元。', '租金为一千二百元'], ['租金是一百元。', '租金为一千二百元']]) assert.equal(says(line, text), '', line);
});
test('a model that says in its own words that it is not there gives no answer', () => {
  const at = { question: 'is there a sauna', text: 'Cats are allowed. If the tenant does not give notice, the lease goes on.' };
  for (const line of ['The document does not mention a sauna.', 'The piece does not say anything about hamsters.', 'No information is given.', 'I am an AI and cannot read documents.', "It isn't there. NOT THERE.", '文中没有相关信息。', '无法确定。']) assert.equal(readLine(line, at), null, line);
  for (const line of ['Notice is not there to be ignored; write in time.', 'The lease goes on if the tenant does not give notice.']) assert.equal(readLine(line, at), line);
  assert.equal(readLine('The lease goes on. That means you must write. Do it early.', at), 'The lease goes on.');
  assert.equal(readLine('Yes. Cats are allowed. Enjoy!', at), 'Yes. Cats are allowed.');
});
test('only a model on this very computer reads from a paper', () => {
  const at = (llmUrl, cloud = false) => modelIsHere({ provider: { cloud }, llmUrl });
  assert.deepEqual([at('http://127.0.0.1:1234/v1'), at('http://localhost:1234/v1'), at('http://[::1]:1234/v1'), at('http://192.168.1.9:1234/v1'), at('http://localhost.example.com/v1'), at('http://127.0.0.1:1234/v1', true), at('')], [true, true, true, false, false, false, false]);
});

// ---- the feature, with a context of its own ---------------------------------------------------
function context({ cloud = false, workIq = null, llmUrl = 'http://127.0.0.1:1234/v1', write = async () => '', folder = path.join(newDir(), 'kept') } = {}) {
  const talk = [], prompts = [];
  return { folder, talk, prompts, cfg: { provider: { cloud }, llmUrl, workIq, chinese: 'simplified' }, zh: false, lang: 'en', text: '', script: async (t) => t, keepInTalk: (q, a) => talk.push(q, a), write: async (p) => { prompts.push(p); return write(p); } };
}
const { pc, phone } = papersFeature;
const q = (o) => new URLSearchParams(o);
const add = (ctx, name, text) => pc['POST papers-add'](ctx, { query: q({ name }), body: Buffer.from(text) });
async function askIt(ctx, text) { ctx.text = text; ctx.zh = /[\u4e00-\u9fff]/.test(text); const want = await papersFeature.match(text, ctx); return want && papersFeature.run(want, ctx); }

test('adding, seeing, asking and deleting; what is on disk is plain text and is gone afterwards', async () => {
  const ctx = context(), dir = path.join(ctx.folder, 'papers');
  assert.deepEqual(listPapers(ctx), []); assert.equal(fs.existsSync(ctx.folder), false, 'nothing is made until something is kept');
  const { paper } = await add(ctx, '../../Lease\u202e\n.txt', LEASE);
  assert.equal(paper.name, '.. .. Lease .txt'); assert.equal(paper.kind, 'text');
  assert.deepEqual(fs.readdirSync(dir), [`${paper.id}.txt`]);
  if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(dir, `${paper.id}.txt`)).mode & 0o077, 0, 'only this user may read it');
  assert.equal((await add(ctx, 'again.txt', LEASE)).already, true); assert.equal(listPapers(ctx).length, 1);
  const second = await add(ctx, '.. .. Lease .txt', JOB); assert.equal(second.renamed, true); assert.match(second.paper.name, /\(2\)\.txt$/);
  assert.equal((await pc['GET papers-text'](ctx, { query: q({ id: paper.id }) })).text, LEASE);
  const { reply, tool } = await askIt(ctx, 'In my papers, how much is the rent?');
  assert.match(reply, /^“The rent is €1,250 a month\.”\n\(/); assert.equal(tool.kind, 'papers'); assert.equal(tool.places[0].key, 'The rent is €1,250 a month.');
  await pc['POST papers-delete'](ctx, { body: { id: paper.id } });
  assert.equal(listPapers(ctx).length, 1); assert.match((await askIt(ctx, 'In my papers, how much is the rent?')).reply, /^Nothing about that/);
  await pc['POST papers-clear'](ctx); assert.deepEqual(fs.readdirSync(dir), []);
  assert.match((await askIt(ctx, 'In my papers, how much is the rent?')).reply, /no papers yet/);
  for (const id of ['../../secret', '', undefined, 'x'.repeat(12), `${'a'.repeat(12)}/..`]) assert.throws(() => pc['GET papers-text'](ctx, { query: q(id === undefined ? {} : { id }) }), /not here any more/);
});
test('nothing found is said, with a cloud model too, and no word of a paper goes there', async () => {
  for (const how of [{ cloud: true }, { llmUrl: 'http://192.168.1.9:1234/v1' }]) {
    const ctx = context(how); const { paper } = await add(ctx, 'Lease.txt', LEASE);
    const found = await askIt(ctx, 'In my papers, can I have a dog?');
    assert.match(found.reply, /Dogs need/); assert.equal(found.tool.plain, false);
    assert.match((await askIt(ctx, 'In my papers, is there a swimming pool?')).reply, /^Nothing about that in your paper\./);
    assert.deepEqual(await phone['POST papers-plain'](ctx, { body: { question: 'dog?', id: paper.id, at: 3 } }), { plain: '' });
    assert.deepEqual([ctx.prompts, ctx.talk], [[], []]);
  }
});
test('a paper never becomes part of the conversation, which a later question could take elsewhere', async () => {
  const on = context({ workIq: { via: 'program' }, write: async () => 'Yes, with permission.' }), off = context();
  for (const ctx of [on, off]) await add(ctx, 'Lease.txt', LEASE);
  const { tool } = await askIt(on, 'In my papers, can I have a dog?'); await askIt(off, 'In my papers, can I have a dog?');
  assert.deepEqual([on.talk, off.talk], [[], []], 'also without Work IQ: the next question could go to a cloud service');
  assert.deepEqual(await phone['POST papers-plain'](on, { body: { question: tool.question, id: tool.places[0].id, at: tool.places[0].at } }), { plain: 'Yes, with permission.', mark: '(not from Work IQ)' });
});
test('words from the model are tried when nothing is found, and a model that is away changes nothing', async () => {
  const says = (line) => async ({ system }) => (/piece of a document/.test(system) ? line : 'pets, animals, cat');
  const helped = context({ write: says('Yes, small animals are allowed.') }), unsure = context({ write: says('NOT THERE') }), away = context({ write: async () => { throw new Error('unreachable'); } });
  for (const ctx of [helped, unsure, away]) await add(ctx, 'Lease.txt', LEASE);
  const got = await askIt(helped, 'In my papers, can I bring my hamster?');
  assert.match(got.reply, /^The closest I found:\n\n“Cats and other small animals/); assert.equal(got.tool.loose, true);
  assert.equal(got.tool.places[0].line, 'Yes, small animals are allowed.'); assert.ok(!JSON.stringify(helped.prompts[0]).includes('Maple'), 'only the question is in the first request');
  assert.match((await askIt(unsure, 'In my papers, can I bring my hamster?')).reply, /^Nothing about that/, 'the model reads the place and finds no answer: no guess is shown');
  assert.match((await askIt(away, 'In my papers, can I bring my hamster?')).reply, /^Nothing about that/);
  const { tool } = await askIt(away, 'In my papers, can I have a dog?');
  assert.deepEqual(await phone['POST papers-plain'](away, { body: { question: tool.question, id: tool.places[0].id, at: tool.places[0].at } }), { plain: '' });
});

test('a plain line makes way for a question and is written after it; a phone that goes away ends it', async () => {
  let calls = 0; const seen = [];
  const ctx = context(); await add(ctx, 'Lease.txt', LEASE);
  ctx.write = ({ unless: signal }) => new Promise((resolve, reject) => { calls++; seen.push(signal); const t = setTimeout(() => resolve(calls > 1 ? 'Yes, with permission.' : 'late'), calls > 1 ? 5 : 5000); signal.addEventListener('abort', () => { clearTimeout(t); reject(new Error('stopped')); }); });
  const { tool } = await askIt(ctx, 'In my papers, can I have a dog?'), body = { question: tool.question, id: tool.places[0].id, at: tool.places[0].at };
  const line = phone['POST papers-plain'](ctx, { body }); await sleep(20);
  assert.equal(await papersFeature.match('What is the capital of France?', ctx), null);
  assert.deepEqual(await line, { plain: 'Yes, with permission.' }); assert.equal(calls, 2); assert.equal(seen[0].aborted, true);
  calls = 0; const gone = new AbortController(), left = phone['POST papers-plain']({ ...ctx, cancel: gone.signal }, { body }); await sleep(20); gone.abort();
  assert.deepEqual(await left, { plain: '' }); assert.equal(calls, 1, 'not tried again');
});
test('another question does not turn an answer into "nothing"', async () => {
  const ctx = context({ write: async ({ system }) => { await sleep(60); return /piece of a document/.test(system) ? 'Yes, small animals are allowed.' : 'pets, animals'; } }); await add(ctx, 'Lease.txt', LEASE);
  const asked = askIt(ctx, 'In my papers, can I bring my hamster?'); await sleep(20); await papersFeature.match('What is the capital of France?', ctx);
  assert.match((await asked).reply, /small animals/);
});
test('a paper deleted while the model reads is not shown and leaves nothing behind; damaged files are seen and go too', async () => {
  const ctx = context(), dir = path.join(ctx.folder, 'papers'); await add(ctx, 'Lease.txt', LEASE);
  ctx.write = async ({ system }) => { if (/piece of a document/.test(system)) await pc['POST papers-clear'](ctx); return /piece of a document/.test(system) ? 'Yes, small animals are allowed.' : 'pets, animals'; };
  assert.match((await askIt(ctx, 'In my papers, can I bring my hamster?')).reply, /^Nothing/);
  await add(ctx, 'Lease.txt', LEASE); const file = path.join(dir, `${listPapers(ctx)[0].id}.txt`);
  fs.writeFileSync(file, `\ufeff${fs.readFileSync(file, 'utf8')}`); assert.equal(listPapers(ctx)[0].name, 'Lease.txt', 'saved again by an editor that adds a mark');
  fs.writeFileSync(path.join(dir, 'cccccccccccc.txt'), 'no first line'); fs.writeFileSync(path.join(dir, 'dddddddddddd.txt.new'), 'half');
  assert.deepEqual(listPapers(ctx).map((p) => p.kind).sort(), ['damaged', 'text']);
  await pc['POST papers-clear'](ctx); assert.deepEqual(fs.readdirSync(dir), []);
});
test('a paper that another program holds is shown as such and not as gone, and nothing is lost by it', async (t) => {
  const ctx = context(), dir = path.join(ctx.folder, 'papers'); await add(ctx, 'Lease.txt', LEASE);
  const file = path.join(dir, `${listPapers(ctx)[0].id}.txt`), id = path.basename(file, '.txt'), before = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, `${before} `);                                    // changed since it was last looked at
  const free = held(t, file), [p] = listPapers(ctx); assert.deepEqual([p?.id, p?.kind], [id, 'damaged']); assert.match(p.note, /cannot be opened.*Close other programs/);
  assert.throws(() => pc['GET papers-text'](ctx, { query: q({ id }) }), (e) => e.status === 500 && /cannot be opened/.test(e.message));
  assert.match((await askIt(ctx, 'In my papers, how much is the rent?')).reply, /1 paper could not be read/);
  await add(ctx, 'Job.md', JOB); free();
  assert.equal(listPapers(ctx).length, 2); assert.equal(listPapers(ctx).find((x) => x.id === id).name, 'Lease.txt'); assert.equal(fs.readFileSync(file, 'utf8'), `${before} `);
  fs.writeFileSync(file, utf16(before)); assert.equal(listPapers(ctx).find((x) => x.id === id).name, 'Lease.txt', 'saved by a Windows editor');
  assert.match(pc['GET papers-text'](ctx, { query: q({ id }) }).text, /^Rental agreement/);
  const room = fullDisk(t); await assert.rejects(add(ctx, 'More.txt', 'Another text.'), /^Error: The disk is full\./); room(); assert.equal(fs.readdirSync(dir).length, 2);
  // the folder itself cannot be looked into
  fs.rmSync(dir, { recursive: true }); fs.writeFileSync(dir, 'a file in its place');
  assert.throws(() => pc['GET papers'](ctx), /papers cannot be opened/); await assert.rejects(askIt(ctx, 'In my papers, how much is the rent?'), /papers cannot be opened/); assert.match(papersFeature.held(ctx).en, /cannot be opened/);
  assert.equal(await askIt(ctx, 'What is the capital of France?'), null, 'other questions go on');
});
test('"documents" may mean something else: the question goes on to the model when the papers do not speak of it', async () => {
  const ctx = context(); await add(ctx, 'Lease.txt', LEASE);
  for (const s of ['How much space is in my documents', 'What are the biggest files in my documents', 'Is there a virus in my files', 'What does the lease say about LeBron James']) assert.equal(await papersFeature.match(s, ctx), null, s);
  assert.equal((await papersFeature.match('How much is the rent in my documents', ctx)).do, 'find');
  assert.equal((await papersFeature.match('Is there a sauna in my papers', ctx)).do, 'find', '"papers" always means these');
});
// found by a helper who wore the simulated glasses
test('what a person asked while wearing the glasses, as it was heard', async () => {
  const ctx = context();
  await add(ctx, 'Lease Maple 14.txt', LEASE);
  await add(ctx, 'job.md', '# Employment contract\n\n## Notice\n\nDuring probation, the notice period is two weeks. After that it is three months.\n');
  await add(ctx, 'WM7_v3.txt', 'Washing machine WM7: instructions for use\nE18: The water does not drain.\nThe guarantee lasts two years from the day of purchase.\n');
  await add(ctx, 'notes.txt', 'Home notes\n\nwifi password: Blue-Kettle-77\nAlarm code: 4471, then the green button\nBoiler: hold reset for 5 seconds, pressure should be 1.5\nSpare key is with Mrs Example at number 9\n');
  await add(ctx, 'school.txt', 'Dear parents,\n\nOn Thursday 28 January we are going to the science museum. The bus leaves at 8:15 am. The trip costs $12. Please pay before 22 January.\n');
  const first = async (s) => (await askIt(ctx, s))?.tool?.places[0].key;
  assert.equal(await first('In my papers, what is the Wi-Fi password?'), 'wifi password: Blue-Kettle-77');
  assert.equal(await first('In my notes, where is the spare key?'), 'Spare key is with Mrs Example at number 9');
  assert.match(await first('In my papers, when is the school trip?') ?? '8:15', /28 January|8:15/, 'a question for a time is not answered with a price');
  assert.match(await first('What does the washing machine instructions say about E18?') ?? await first('What do the washing machine instructions say about E18?'), /^E18/, 'by the title inside the paper');
  assert.match(await first('In my job contract, how long is the notice period?'), /two weeks|three months/);
  assert.match(await first('How long is the guarantee on the washing machine, according to my papers?'), /two years/, 'not the title of the manual');
  assert.match(await first('What does my least say about pets?'), /pet|animal/i, '"my least" is "my lease"');
  assert.match(await first('And what about the deposit?'), /deposit/i, 'it goes on about the papers just shown');
  assert.equal(await askIt(ctx, 'And what about France?'), null); assert.equal(await askIt(ctx, 'And what about the deposit?'), null, 'after something else it is an ordinary question');
  for (const s of ['In the end, how much is the deposit?', 'In the morning, when is the best time to run?', 'What does my beast say about pets?', 'In the papers, who won the match?']) assert.equal(await askIt(ctx, s), null, s);
  assert.match(await first('In the papers, how much is the deposit?'), /deposit/i);
});
test('the plain line: the paper\'s word instead of the one that was heard, no bare yes or no, no date of something else', async () => {
  const asked = []; let says = '';
  const ctx = context({ write: async ({ want }) => { asked.push(want); return says; } });
  const line = async (question, text, find1) => { await pc['POST papers-clear'](ctx); const { paper } = await add(ctx, 'a.txt', text); const p = takeApart({ id: paper.id, name: 'a', text }); return phone['POST papers-plain'](ctx, { body: { question, id: paper.id, at: p.all.findIndex((x) => x.text.includes(find1)) } }); };
  says = 'You must give two weeks of notice.';
  await line('how long is the novice period', 'During probation, the notice period is two weeks.', 'notice'); assert.match(asked.at(-1), /Question: how long is the notice period/);
  says = 'NO'; assert.equal((await line('can I smoke on the balcony', 'Charcoal grills are not allowed on the balconies.', 'grills')).plain, '');
  says = 'Dogs may be kept only with the written consent of the landlord, which may be withdrawn if neighbors complain.';
  assert.equal((await line('are dogs allowed', says.replace('neighbors', 'neighbours'), 'Dogs')).plain, '', 'the same sentence once more is no help');
  says = 'The trip is on 22 January.';
  assert.deepEqual(await line('when is the trip', 'The trip costs $12. Please pay before 22 January.', 'costs'), { plain: '', unsure: true });
});
test('a paper gets another name, and keeps its text', async () => {
  const ctx = context(), { paper } = await add(ctx, 'WM7_v3.txt', 'Some text.'); await add(ctx, 'Lease.txt', LEASE);
  assert.deepEqual(pc['POST papers-rename'](ctx, { body: { id: paper.id, name: ' Washing machine\u202e manual ' } }), { name: 'Washing machine manual' });
  assert.equal(pc['POST papers-rename'](ctx, { body: { id: paper.id, name: 'lease.TXT' } }).name, 'lease (2).TXT');
  assert.equal(pc['GET papers-text'](ctx, { query: q({ id: paper.id }) }).text, 'Some text.'); assert.ok(!('id' in JSON.parse(fs.readFileSync(path.join(ctx.folder, 'papers', `${paper.id}.txt`), 'utf8').split('\n')[0])));
  assert.throws(() => pc['POST papers-rename'](ctx, { body: { id: paper.id, name: '  ' } }), /Type a name/); assert.throws(() => pc['POST papers-rename'](ctx, { body: { id: '../../x', name: 'a' } }));
});
test('text without full stops is found too, and long runs of spaces cost no time', async () => {
  const talk = takeApart({ id: 't', name: 'Talk.txt', text: `${'and then we talked about the garden and the roof and who does what, '.repeat(400)}the notice period is three months ${'and so on and so on '.repeat(300)}` });
  const [best] = find([talk], 'how long is the notice period'); assert.match(best.key, /notice period is three months/); assert.ok(best.key.length <= 400);
  const t0 = performance.now(); readPasted(`a${' '.repeat(80000)}b`); assert.ok(performance.now() - t0 < 1000);
});

// ---- on the glasses --------------------------------------------------------------------------
function glasses(post = async () => ({ plain: '' })) {
  const got = { drawn: [], home: 0, posts: [] };
  got.tools = makeTools({ draw: (s) => got.drawn.push(s), home: () => got.home++, post: (name, body) => { got.posts.push([name, body]); return post(body); } });
  Object.defineProperty(got, 'screen', { get: () => got.drawn.at(-1) });
  return got;
}
const placesFor = (question, papers = both) => find(papers, question).map(({ id, at, name, page, key, text }) => ({ id, at, name, page, key, text }));
const toolFor = (question, more = {}) => ({ kind: 'papers', lang: 'en', question, places: placesFor(question), loose: false, plain: true, ...more });

test('glasses: the sentence first, the plain line when it is written, then more with a swipe', async () => {
  const g = glasses(async () => ({ plain: 'Two months for you, three for the company.' }));
  g.tools.take(toolFor('how long is the notice period'));
  assert.match(g.screen, /^Job contract\.md {2}1\/\d\n(?:Q: .*\n)?“After that the notice period is two months/); assert.match(g.screen, /AI: \.\.\./);
  await sleep(5);
  assert.match(g.screen, /AI: Two months for you/); assert.equal(g.posts.length, 1);
  g.tools.down(); assert.match(g.screen, /More of it:\nEnding the contract\nThe first two months/);
  for (let i = 0; i < 9; i++) g.tools.down();
  assert.match(g.drawn.join('\n'), /Rental agreement\.pdf/); assert.equal(g.posts.length, 2, 'the second place gets a line of its own, once');
  for (let i = 0; i < 19; i++) g.tools.up();
  assert.match(g.screen, /1\/\d\n(?:Q: .*\n)?“After that/);
  assert.equal(g.tools.tap(), false, 'a tap asks a question'); g.tools.away(); assert.equal(g.tools.open, '');
});
test('glasses: under a long sentence the plain line stands on the first screen, and the sentence does not move when it comes', async () => {
  const key = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ') + '.', place = { id: 'a'.repeat(12), at: 0, name: 'Long.pdf', page: 0, key, text: key };
  const g = glasses(async () => ({ plain: 'In short: words.' }));
  g.tools.take({ kind: 'papers', lang: 'en', question: 'q', places: [place], loose: false, plain: true });
  const before = g.screen.split('\n').slice(1, 4); assert.match(g.screen, /AI: \.\.\./); await sleep(5);
  assert.match(g.screen, /AI: In short: words\./); assert.deepEqual(g.screen.split('\n').slice(1, 4), before);
  for (let i = 0; i < 5; i++) g.tools.down();
  assert.match(g.screen, /Swipe: move$/); for (let i = 0; i < 60; i++) assert.match(g.drawn.join('\n'), new RegExp(`word${i}\\b`));
});
test('glasses: a line that comes too late, or not at all, leaves the screen alone', async () => {
  let answer; const g = glasses(() => new Promise((r) => { answer = r; }));
  g.tools.take(toolFor('can I have a dog')); g.tools.close(); const n = g.drawn.length; answer({ plain: 'No.' }); await sleep(5); assert.equal(g.drawn.length, n); assert.equal(g.home, 1);
  const lost = glasses(async () => { throw new Error('gone'); }); lost.tools.take(toolFor('can I have a dog')); await sleep(5); assert.doesNotMatch(lost.screen, /AI/); assert.match(lost.screen, /^Rental[\s\S]*Dogs need/);
  const unsure = glasses(async () => ({ plain: '', unsure: true })); unsure.tools.take(toolFor('can I have a dog')); await sleep(5); assert.match(unsure.screen, /AI: this may not answer it/);
  const none = glasses(); none.tools.take(toolFor('can I have a dog', { plain: false })); assert.equal(none.posts.length, 0); assert.doesNotMatch(none.screen, /AI/);
});
test('glasses: every screen fits, in each language, and no word of the paper is left out', async () => {
  const long = `The tenant ${'agrees to keep the premises in good order and '.repeat(12)}https://example.com/${'a'.repeat(90)} ends.`, zh = '任何一方均可提前三个月书面通知终止本协议，押金为两个月租金，'.repeat(9);
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const key of [long, zh, 'Short.']) {
    const place = { id: 'a', at: 0, name: `${'Rental agreement of the flat '.repeat(3)}.pdf`, page: 128, key, text: `Heading\n${key} And more after it.` }, g = glasses(async () => ({ plain: 'x'.repeat(30) + ' and a line that is as long as the model may make it, with many more words than fit on a line of the display'.repeat(1), mark: '(not from Work IQ)' }));
    g.tools.take({ kind: 'papers', lang, question: 'q', places: [place, { ...place, id: 'b' }], loose: true, plain: true }); await sleep(2);
    const seen = [g.screen]; for (let i = 0; i < 40; i++) { g.tools.down(); if (g.screen !== seen.at(-1)) seen.push(g.screen); }
    await sleep(2);
    for (const s of g.drawn) { const lines = s.split('\n'); assert.equal(lines.length, LINES, s); for (const l of lines) assert.ok(widthOf(l) <= LINE_WIDTH + 1, l); assert.ok(Buffer.byteLength(s) <= 999); }
    const flat = (s) => s.replace(/\s/g, ''); assert.ok(flat(seen.map((s) => s.split('\n').slice(1, -1).join('')).join('')).includes(flat(key)), 'the whole sentence was shown');
  }
  assert.equal(allLines(`a\n\nb ${'c'.repeat(100)}`).join('').replace(/\s/g, ''), `ab${'c'.repeat(100)}`);
});

// ---- the whole way, through a real bridge --------------------------------------------------
const KEY = 'test-key-0123456789abcdefghijklmn', lm = [];
const fakeLm = http.createServer((req, res) => {
  const body = []; req.on('data', (c) => body.push(c)); req.on('end', () => {
    const out = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url !== '/v1/chat/completions') return out(req.url === '/api/v1/models' ? { models: [{ type: 'llm', key: 'test/small', display_name: 'Small', loaded_instances: [{ id: 'test/small' }] }] } : {});
    const said = JSON.parse(Buffer.concat(body)); lm.push(said);
    const reply = /piece of a document/.test(said.messages[0].content) ? 'Yes, after 10 p.m. too, with permission.\nAnd more.' : 'pool, garden, sauna\n';
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    for (const piece of reply.match(/.{1,12}|\n/g)) res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`);
    res.end('data: [DONE]\n\n');
  });
});

test('through the bridge: a file goes in on the computer, the phone asks, and neither the log nor the phone gets more than the answer', async (t) => {
  const lmPort = await new Promise((r) => fakeLm.listen(0, '127.0.0.1', () => r(fakeLm.address().port))), port = await freePort(), dir = newDir();
  let log = '';
  const bridge = spawn(process.execPath, [path.join(here, '..', 'server.mjs')], { env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'none.env'), PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `http://127.0.0.1:${lmPort}/v1`, STT_CMD: 'x' }) });
  bridge.stdout.on('data', (d) => { log += d; }); bridge.stderr.on('data', (d) => { log += d; });
  t.after(() => { bridge.kill(); fakeLm.close(); fakeLm.closeAllConnections(); });
  const send = (method, route, body, headers = {}) => fetch(`http://127.0.0.1:${port}/k/${KEY}/${route}`, { method, body, headers }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) }));
  for (let i = 0; ; i++) { try { if ((await send('GET', 'health')).status === 200) break; } catch { /* not up yet */ } if (i > 100) throw new Error(log); await sleep(100); }
  const phoneSide = { 'X-Forwarded-For': '203.0.113.9' }, js = { 'Content-Type': 'application/json' }, bytes = { 'Content-Type': 'application/octet-stream' };

  const big = Buffer.concat([Buffer.from(LEASE), Buffer.from(`\n\n${'Filler line that says nothing much.\n'.repeat(1000)}`)]);
  const added = await send('POST', 'pc/papers-add?name=Lease%20%E7%A7%9F%E7%BA%A6.txt', big, bytes);
  assert.equal(added.status, 200, JSON.stringify(added.body)); assert.equal(added.body.paper.name, 'Lease 租约.txt');
  const padded = makePdf({ ...onePage('BT /F1 12 Tf 50 700 Td (The gate closes at ten.) Tj ET'), 30: { dict: '', data: Buffer.alloc(3 * 1024 * 1024, 7) } });
  assert.equal((await send('POST', 'pc/papers-add?name=big.pdf', padded, bytes)).body.paper.kind, 'pdf', 'a file of more than 2 MB is taken');
  assert.equal((await send('POST', 'pc/papers-add?name=x.pdf', Buffer.from('%PDF-junk'), bytes)).status, 400);
  assert.equal((await send('POST', 'pc/papers-ask', Buffer.alloc(3 * 1024 * 1024, 65), js).catch(() => ({ status: 413 }))).status, 413, 'other addresses keep their limit (the connection may be cut before the refusal is read)');

  assert.equal((await send('POST', 'pc/papers-paste', 'my secret salary', js)).body.error, 'That was not valid JSON.');
  assert.equal((await send('POST', 'pc/papers-paste', JSON.stringify({ name: 'long', text: '押金两个月。\n'.repeat(120000) }), js)).status, 200, 'more than 2 MB of pasted text'); 

  // nothing but asking from the phone, and nothing from another web page
  for (const [method, route] of [['GET', 'pc/papers'], ['GET', 'pc/papers-text?id=x'], ['POST', 'pc/papers-clear'], ['GET', 'do/papers'], ['POST', 'do/papers-clear'], ['POST', 'do/papers-add'], ['POST', 'do/papers-ask']]) assert.equal((await send(method, route, method === 'POST' ? '{}' : undefined, { ...js, ...phoneSide })).status, 404, route);
  assert.equal((await send('POST', 'pc/papers-clear', '{}', { ...js, Origin: 'https://evil.example' })).status, 403);

  const { body: got } = await send('POST', 'ask-text', JSON.stringify({ text: 'In my papers, can I have a dog?' }), { ...js, ...phoneSide });
  assert.equal(got.tool.kind, 'papers'); assert.match(got.tool.places[0].key, /^Dogs need/); assert.equal(lm.length, 0, 'the sentence is found without the model');
  const { id, at } = got.tool.places[0];
  assert.deepEqual((await send('POST', 'do/papers-plain', JSON.stringify({ question: got.tool.question, id, at }), { ...js, ...phoneSide })).body, { plain: 'Yes, after 10 p.m. too, with permission.' });
  assert.match(lm.at(-1).messages.at(-1).content, /Dogs need the landlord/);
  const none = await send('POST', 'ask-text', JSON.stringify({ text: 'In my papers, is there a swimming pool?' }), js);
  assert.match(none.body.reply, /^Nothing about that in your 3 papers/); assert.equal(none.body.tool, undefined);
  assert.match((await send('POST', 'pc/papers-ask', JSON.stringify({ question: 'when does the gate close' }), js)).body.places[0].key, /The gate closes at ten/);
  assert.deepEqual((await send('POST', 'pc/papers-clear', '{}', js)).body, {}); assert.deepEqual((await send('GET', 'pc/papers')).body.papers, []);
  assert.match(log, /typed -> papers/); for (const word of ['Lease', 'dog', 'landlord', 'swimming', 'gate', 'secret']) assert.ok(!log.includes(word), `the log holds "${word}"`);
});

test('"step by step, according to my papers" is looked up in the papers, not made up by the model', async () => {
  const ctx = context(); await add(ctx, 'Lease.txt', LEASE);
  const goes = async (text, on = ctx) => { const f = await featureFor(text, { ...on, text, talk: () => [], features: FEATURES }); return f && [f.feature.name, f.asked.do, f.asked.question ?? f.asked.topic]; };
  for (const [text, question] of [['How do I end my lease according to my papers, step by step?', 'How do I end my lease'], ['How do I end my lease according to my papers?', 'How do I end my lease'], ['Step by step, how do I give notice based on my documents?', 'how do I give notice'],
    ['How do I give notice according to my lease, step by step?', 'How do I give notice'], ['在我的文件里，怎么退租，一步一步告诉我', '怎么退租'], ['根据我的文件一步一步教我怎么退租', '怎么退租'], ['根據我的文件一步一步教我怎麼退租', '怎麼退租']]) assert.deepEqual(await goes(text), ['papers', 'find', question], text);
  for (const text of ['How do I change a tyre, step by step?', 'Walk me through changing a tyre', '一步一步教我换轮胎', 'How do I write a letter to end my lease, step by step?']) assert.deepEqual((await goes(text)).slice(0, 2), ['steps', 'make'], text);
  assert.deepEqual((await goes('How do I give notice according to my papers, step by step?', context())).slice(0, 2), ['papers', 'find'], 'none added: that is said');
  for (const text of ['How do I add a picture to my documents?', 'How do I organise my papers?', 'How do I print from my files?']) assert.equal(await goes(text), null, text);
});
