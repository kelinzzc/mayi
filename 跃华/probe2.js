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
    return { status: r.status, text: t.slice(0, 800), json: j };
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

    const links = [
      ['客户', '/enterprise/customer/list?pageNum=1&pageSize=200'],
      ['供应商', '/enterprise/supplier/list?pageNum=1&pageSize=200'],
      ['BOM', '/processmodel/bom/list?pageNum=1&pageSize=500'],
      ['工艺路线', '/processmodel/route/list?pageNum=1&pageSize=200'],
      ['工序', '/processmodel/process/list?pageNum=1&pageSize=200'],
      ['工作中心', '/processmodel/workCenter/list?pageNum=1&pageSize=100'],
      ['仓库', '/base/warehouse/list?pageNum=1&pageSize=100'],
      ['设备', '/equipment/equipment/list?pageNum=1&pageSize=100']
    ];
    const out = {};
    for (const [k, p] of links) {
      const r = await api(page, p);
      out[k] = { status: r.status, total: (r.json || {}).total, n: rowsOf(r).length, rows: rowsOf(r) };
      console.log(k, r.status, 'total=', (r.json || {}).total, 'rows=', rowsOf(r).length, r.status !== 200 ? r.text.slice(0, 120) : '');
    }
    fs.writeFileSync('D:/蚂蚁/跃华_probe2.json', JSON.stringify(out, null, 2));
    const show = (k, f) => console.log(k, JSON.stringify((out[k].rows || []).map(f).slice(0, 60)));
    show('客户', x => x.customerName || x.name);
    show('供应商', x => x.supplierName || x.name);
    show('BOM', x => ({ no: x.bomNo || x.code, name: x.bomName || x.name, mat: x.materialCode || x.productCode, ver: x.version }));
    show('工艺路线', x => ({ code: x.routeCode || x.code, name: x.routeName || x.name, mat: x.materialCode }));
    show('工序', x => ({ code: x.processCode || x.code, name: x.processName || x.name }));
  } finally { await browser.close(); }
})().catch(e => { console.error(e.stack || e.message); process.exit(1); });