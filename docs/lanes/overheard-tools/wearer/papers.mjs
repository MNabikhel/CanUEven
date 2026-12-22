import { createRequire } from 'node:module'; import fs from 'node:fs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/playwright/')('playwright');
const b = await chromium.launch(), p = await b.newPage();
const lease = (year, notice, rent) => `<h1>Office lease ${year}</h1><p>Between Harrow Lane Estates (made up) and Pinefold Studio (made up).</p>
<h2>1. The premises</h2><p>The landlord lets the office on the second floor of 14 Example Yard to the tenant. The office has four rooms and a kitchen.</p>
<h2>2. Rent</h2><p>The rent is ${rent} euros a month. It is due on the third working day of each month.</p>
<h2 style="page-break-before:always">3. Repairs</h2><p>The landlord repairs the roof, the outer walls and the boiler. The tenant repairs what the tenant has broken.</p>
<h2>4. Notice</h2><p>Either party may end this office lease by giving ${notice} months' written notice to the other party, sent by registered letter, and the notice always runs to the end of a calendar quarter.</p>
<h2>5. Deposit</h2><p>The deposit is two months' rent and is returned within thirty days after the keys are handed back.</p>`;
const make = async (name, html) => { await p.setContent(`<html><body style="font:14px 'WenQuanYi Zen Hei',sans-serif">${html}</body></html>`); await p.pdf({ path: `papers/${name}`, format: 'A4' }); };
await make('Office lease 2025.pdf', lease(2025, 'six', '2,450'));
await make('Office lease 2021.pdf', lease(2021, 'three', '1,980'));
fs.writeFileSync('papers/清洁服务合同.txt', '清洁服务合同\n\n第一条 服务内容\n乙方每周二和周五晚上打扫甲方的办公室，包括地面、窗台和厨房。\n\n第二条 费用\n清洁费每月八百元，每月十日前支付。\n\n第三条 终止\n任何一方终止清洁合同，应当提前四十五天书面通知对方。\n');
await b.close();
