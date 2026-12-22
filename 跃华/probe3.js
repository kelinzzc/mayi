const { chromium } = require('D:/蚂蚁/各种制度/MES跑数_宝润通/node_modules/playwright-core');
const fs = require('fs');
const BASE = 'http://mom.qzsmart.net';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(page, p) {
  return page.evaluate(async p => {
    const tok = localStorage.getItem('Admin-Token') || '';
    const fac = localStorage.getItem('currentFactoryCode') || '';
    const r = await fetch('/prod-api' + p, { headers: { accept: 'application/json', authorization: tok.startsWith('Bearer') ? tok : 'Bearer ' + tok, clientid: 'e5cd7e4891bf95d1d19206ce24a7b32e', 'factory-code': fac } });
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {}
    return { status: r.status, text: t.slice(0, 300), json: j };
  }, p);
}
const rowsOf = r => (r && r.json && r.json.rows) || [];
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: CHROME });
  const page = await browser.newPage();
  try {
    await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('input'); await sleep(1500);
    await page.evaluate(({ u, p }) => { const set = (el, v) => { const d = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value').set; d.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('blur', { bubbles: true })); }; const i = document.querySelectorAll('input'); set(i[0], u); set(i[1], p); }, { u: 'yhrladmin', p: 'yhrl@1234' });
    await sleep(600);
    await page.evaluate(() => { for (const b of document.querySelectorAll('button')) if (b.textContent.replace(/\s/g, '').includes('登录')) { b.click(); return; } });
    await sleep(9000);

    const cands = [
      ['标准工序', '/processmodel/standardProcess/list?pageNum=1&pageSize=100'],
      ['标准工艺', '/processmodel/standardCraft/list?pageNum=1&pageSize=100'],
      ['工艺路线', '/processmodel/processRoute/list?pageNum=1&pageSize=100'],
      ['工序', '/production/process/list?pageNum=1&pageSize=100'],
      ['仓库', '/basedata/warehouse/list?pageNum=1&pageSize=100'],
      ['车间', '/basedata/workshop/list?pageNum=1&pageSize=100'],
      ['客户', '/enterprise/customer/list?pageNum=1&pageSize=200'],
      ['供应商', '/enterprise/supplier/list?pageNum=1&pageSize=200'],
      ['设备', '/equipment/equipment/list?pageNum=1&pageSize=200'],
      ['销售订单', '/sale/order/list?pageNum=1&pageSize=5'],
      ['采购订单', '/purchase/order/list?pageNum=1&pageSize=5']
    ];
    const out = {};
    for (const [n, p] of cands) {
      const x = await api(page, p);
      const rs = rowsOf(x);
      out[n] = { status: x.status, total: (x.json || {}).total, rows: rs };
      console.log(`[${n}] st=${x.status} total=${(x.json || {}).total} n=${rs.length}`);
      rs.slice(0, 3).forEach(r => console.log('   ' + JSON.stringify(r).slice(0, 300)));
    }
    fs.writeFileSync('D:/蚂蚁/跃华_probe3.json', JSON.stringify(out, null, 2));
  } finally { await browser.close(); }
})().catch(e => { console.error(e.stack || e.message); process.exit(1); });